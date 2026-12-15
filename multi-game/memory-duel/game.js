export const GAME_ID = "memory-duel";

export const SYMBOLS = [
  { id: "star", label: "Ster", color: "#f0b45a" },
  { id: "bolt", label: "Bliksem", color: "#ffd93d" },
  { id: "moon", label: "Maan", color: "#c7ceea" },
  { id: "flame", label: "Vlam", color: "#ff6b6b" },
  { id: "diamond", label: "Diamant", color: "#4ecdc4" },
  { id: "anchor", label: "Anker", color: "#95afc0" },
  { id: "leaf", label: "Blad", color: "#7dcea0" },
  { id: "crown", label: "Kroon", color: "#f39c12" },
  { id: "rocket", label: "Raket", color: "#6eb5ff" },
  { id: "music", label: "Muziek", color: "#e8a0bf" }
];

export const BOARD_SIZES = {
  small: { cols: 4, rows: 4, pairs: 8 },
  large: { cols: 4, rows: 5, pairs: 10 }
};

export const TURN_SECONDS = 25;

export const GameMsg = Object.freeze({
  MOVE: "move",
  STATE: "state",
  RESTART: "restart",
  LOG: "log",
  TIMEOUT: "timeout",
  INTENT: "intent",
  ACK: "ack",
  REJECT: "reject",
  RESYNC: "resync",
  CHECKPOINT: "checkpoint"
});

/**
 * Create a shuffled deck of symbol IDs using Fisher-Yates.
 * @param {number} pairCount 
 * @param {() => number} rng 
 */
export function createDeck(pairCount = 8, rng = Math.random) {
  const ids = SYMBOLS.slice(0, pairCount).map(s => s.id);
  const deck = [...ids, ...ids]; // Duplicate for pairs
  
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  
  return deck;
}

/**
 * Create initial state for Memory Duel.
 * @param {{ deck?: string[], playerCount?: number }} opts
 */
export function createInitialState({ deck, playerCount = 2 } = {}) {
  if (!deck) {
    // Default to small board size if no deck provided
    deck = createDeck(BOARD_SIZES.small.pairs);
  }

  const cards = deck.map((symbolId, index) => ({
    index,
    symbolId,
    matchedBy: null
  }));

  return {
    cards,
    revealed: [], // Currently flipped indices (0, 1, or 2)
    pendingHide: false, // True when 2 mismatched cards are face-up waiting to flip back
    scores: Array(playerCount).fill(0),
    streaks: Array(playerCount).fill(0),
    moves: 0,
    turn: 0,
    status: 'playing', // 'playing' | 'won' | 'draw'
    winners: [],
    playerCount
  };
}

/**
 * Explicitly clear a mismatched pair and advance turn.
 * @param {ReturnType<typeof createInitialState>} state
 */
export function clearMismatch(state) {
  if (state.status !== 'playing') return state;
  if (!state.pendingHide) return state;

  const next = {
    ...state,
    revealed: [],
    pendingHide: false,
    streaks: [...state.streaks],
    turn: (state.turn + 1) % state.playerCount
  };

  // Reset streak for current player on mismatch
  next.streaks[state.turn] = 0;

  return next;
}

/**
 * Apply a card flip to the state.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {number} cardIndex
 * @param {number} playerIndex
 */
export function applyFlip(state, cardIndex, playerIndex) {
  if (state.status !== 'playing') {
    return { ok: false, reason: "Spel is al afgelopen" };
  }

  // If there's a pending hide from previous mismatch, clear it first
  let currentState = state;
  if (state.pendingHide) {
    currentState = clearMismatch(state);
  }

  // Check turn
  if (playerIndex !== currentState.turn) {
    return { ok: false, reason: "Niet jouw beurt" };
  }

  // Validate card index
  const card = currentState.cards[cardIndex];
  if (!card) {
    return { ok: false, reason: "Ongeldige kaart" };
  }

  // Check if already matched or revealed
  if (card.matchedBy !== null) {
    return { ok: false, reason: "Deze kaart is al gematcht" };
  }
  if (currentState.revealed.includes(cardIndex)) {
    return { ok: false, reason: "Deze kaart is al omgedraaid" };
  }

  // Clone state
  const next = {
    ...currentState,
    cards: currentState.cards.map(c => ({ ...c })),
    revealed: [...currentState.revealed],
    scores: [...currentState.scores],
    streaks: [...currentState.streaks]
  };

  // Flip the card
  next.revealed.push(cardIndex);

  // If this is the first card, we're done (waiting for second)
  if (next.revealed.length === 1) {
    return { ok: true, state: next };
  }

  // Second card flipped - check for match
  next.moves++;
  const [firstIdx, secondIdx] = next.revealed;
  const firstCard = next.cards[firstIdx];
  const secondCard = next.cards[secondIdx];

  if (firstCard.symbolId === secondCard.symbolId) {
    // Match found!
    firstCard.matchedBy = playerIndex;
    secondCard.matchedBy = playerIndex;
    
    next.scores[playerIndex]++;
    next.streaks[playerIndex]++;
    
    // Clear revealed cards
    next.revealed = [];
    next.pendingHide = false;
    
    // Check if game is over (all cards matched)
    const unmatchedCount = next.cards.filter(c => c.matchedBy === null).length;
    if (unmatchedCount === 0) {
      // Find winner(s)
      const maxScore = Math.max(...next.scores);
      const winners = next.scores
        .map((score, idx) => ({ score, idx }))
        .filter(x => x.score === maxScore)
        .map(x => x.idx);

      if (winners.length === 1 || winners.length < next.playerCount) {
        next.status = 'won';
        next.winners = winners;
      } else {
        // All players tied
        next.status = 'draw';
        next.winners = [];
      }
    }
    // If match found, same player continues (turn doesn't change)

  } else {
    // Mismatch - set pending hide and advance turn
    next.pendingHide = true;
    // Note: streak reset happens in clearMismatch or at start of next applyFlip
  }

  return { ok: true, state: next };
}
