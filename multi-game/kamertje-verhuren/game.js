export const GAME_ID = "kamertje-verhuren";

export const PLAYER_COLORS = ['#6eb5ff', '#f0b45a', '#7dcea0', '#e8a0bf'];
export const BOARD_PRESETS = { small: 3, medium: 4, large: 5 };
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
  CHECKPOINT: "checkpoint",
});

/**
 * Create initial state for Kamertje Verhuren (Dots & Boxes).
 * @param {{ size?: number, playerCount?: number }} opts
 */
export function createInitialState({ size = 4, playerCount = 2 } = {}) {
  const hEdges = Array((size + 1) * size).fill(null);
  const vEdges = Array(size * (size + 1)).fill(null);
  const boxes = Array(size * size).fill(null);
  const scores = Array(playerCount).fill(0);

  return {
    size,
    playerCount,
    hEdges,
    vEdges,
    boxes,
    scores,
    turn: 0,
    status: 'playing',
    winners: [],
    lastEdge: null,
    lastClaimedBoxes: [],
    comboCount: 0,
  };
}

/**
 * Total number of edges for a given board size.
 * @param {number} size
 */
export function edgeCount(size) {
  return 2 * (size + 1) * size;
}

/**
 * Get all available edges that are not yet claimed.
 * @param {ReturnType<typeof createInitialState>} state
 * @returns {{ kind: 'h'|'v', index: number }[]}
 */
export function availableEdges(state) {
  const edges = [];
  
  for (let i = 0; i < state.hEdges.length; i++) {
    if (state.hEdges[i] === null) {
      edges.push({ kind: 'h', index: i });
    }
  }
  
  for (let i = 0; i < state.vEdges.length; i++) {
    if (state.vEdges[i] === null) {
      edges.push({ kind: 'v', index: i });
    }
  }
  
  return edges;
}

/**
 * Get the four boxes adjacent to an edge.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {'h'|'v'} kind
 * @param {number} index
 * @returns {number[]} array of box indices (some may be out of bounds)
 */
function getAdjacentBoxes(state, kind, index) {
  const { size } = state;
  const boxes = [];
  
  if (kind === 'h') {
    // Horizontal edge at row r, column c
    // hEdges layout: (size+1) rows of size edges each
    // Edge i is at row floor(i/size), col i%size
    const r = Math.floor(index / size);
    const c = index % size;
    
    // Box above: (r-1, c) and box below: (r, c)
    if (r > 0) boxes.push((r - 1) * size + c);
    if (r < size) boxes.push(r * size + c);
  } else {
    // Vertical edge at row r, column c  
    // vEdges layout: size rows of (size+1) edges each
    // Edge i is at row floor(i/(size+1)), col i%(size+1)
    const r = Math.floor(index / (size + 1));
    const c = index % (size + 1);
    
    // Box left: (r, c-1) and box right: (r, c)
    if (c > 0 && c - 1 < size) boxes.push(r * size + (c - 1));
    if (c < size) boxes.push(r * size + c);
  }
  
  return boxes.filter(b => b >= 0 && b < state.boxes.length);
}

/**
 * Count how many edges of a box are already claimed.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {number} boxIndex
 */
function countBoxEdges(state, boxIndex) {
  const { size, boxes } = state;
  if (boxes[boxIndex] !== null) return 4; // Already owned
  
  const r = Math.floor(boxIndex / size);
  const c = boxIndex % size;
  
  let count = 0;
  
  // Top edge: hEdge at row r, column c
  if (state.hEdges[r * size + c] !== null) count++;
  // Bottom edge: hEdge at row r+1, column c
  if (state.hEdges[(r + 1) * size + c] !== null) count++;
  // Left edge: vEdge at row r, column c
  if (state.vEdges[r * (size + 1) + c] !== null) count++;
  // Right edge: vEdge at row r, column c+1
  if (state.vEdges[r * (size + 1) + (c + 1)] !== null) count++;
  
  return count;
}

/**
 * Apply an edge move to the state.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {'h'|'v'} kind
 * @param {number} index
 * @param {number} playerIndex
 */
export function applyEdge(state, kind, index, playerIndex) {
  if (state.status !== 'playing') {
    return { ok: false, reason: "Spel is al afgelopen" };
  }
  
  if (playerIndex !== state.turn) {
    return { ok: false, reason: "Niet jouw beurt" };
  }
  
  // Check if edge is valid and available
  const edges = kind === 'h' ? state.hEdges : state.vEdges;
  if (index < 0 || index >= edges.length) {
    return { ok: false, reason: "Ongeldige zet" };
  }
  
  if (edges[index] !== null) {
    return { ok: false, reason: "Die lijn is al bezet" };
  }
  
  // Clone state
  const next = {
    ...state,
    hEdges: [...state.hEdges],
    vEdges: [...state.vEdges],
    boxes: [...state.boxes],
    scores: [...state.scores],
    winners: [...state.winners],
    lastClaimedBoxes: [],
  };
  
  // Mark edge as claimed by this player
  if (kind === 'h') {
    next.hEdges[index] = playerIndex;
  } else {
    next.vEdges[index] = playerIndex;
  }
  
  next.lastEdge = { kind, index, player: playerIndex };
  
  // Check which boxes are now complete
  const adjacentBoxes = getAdjacentBoxes(next, kind, index);
  let completedBoxes = [];
  
  for (const boxIdx of adjacentBoxes) {
    if (next.boxes[boxIdx] === null && countBoxEdges(next, boxIdx) === 4) {
      next.boxes[boxIdx] = playerIndex;
      next.scores[playerIndex]++;
      completedBoxes.push(boxIdx);
    }
  }
  
  next.lastClaimedBoxes = completedBoxes;
  
  // If player completed at least one box, they go again
  if (completedBoxes.length > 0) {
    next.comboCount++;
    // Same turn continues
  } else {
    next.comboCount = 0;
    next.turn = (next.turn + 1) % next.playerCount;
  }
  
  // Check if game is over (all boxes claimed)
  const unclaimedBoxes = next.boxes.filter(b => b === null).length;
  if (unclaimedBoxes === 0) {
    // Find winner(s) - highest score
    const maxScore = Math.max(...next.scores);
    const winners = next.scores
      .map((score, idx) => ({ score, idx }))
      .filter(x => x.score === maxScore)
      .map(x => x.idx);
    
    // If there's a clear winner (one player with highest score), it's 'won'
    // Otherwise if all scores are equal, it's a draw
    if (winners.length === 1 || winners.length < next.playerCount) {
      next.status = 'won';
      next.winners = winners;
    } else {
      // All players tied - this is a draw
      next.status = 'draw';
      next.winners = [];
    }
  }
  
  return { ok: true, state: next };
}

/**
 * Apply a timeout edge (random or specified).
 * @param {ReturnType<typeof createInitialState>} state
 * @param {number} playerIndex
 * @param {'h'|'v'} kind
 * @param {number} index
 * @param {() => number} rng
 */
export function applyTimeoutEdge(state, playerIndex, kind, index, rng = Math.random) {
  const available = availableEdges(state);
  
  if (available.length === 0) {
    return { ok: false, reason: "Geen beschikbare lijnen" };
  }
  
  // Use provided edge if valid, otherwise pick random
  let chosenKind = kind;
  let chosenIndex = index;
  
  const isValid = available.some(e => e.kind === kind && e.index === index);
  if (!isValid) {
    const randomEdge = available[Math.floor(rng() * available.length)];
    chosenKind = randomEdge.kind;
    chosenIndex = randomEdge.index;
  }
  
  return applyEdge(state, chosenKind, chosenIndex, playerIndex);
}

/**
 * AI bot: choose an edge to play.
 * Strategy:
 * 1. Claim any edge that completes a box immediately
 * 2. Prefer safe edges (don't leave 3-sided boxes for opponent)
 * 3. Fallback: minimize giveaway risk
 * @param {ReturnType<typeof createInitialState>} state
 * @param {() => number} rng
 */
export function chooseAiEdge(state, rng = Math.random) {
  const available = availableEdges(state);
  
  if (available.length === 0) return null;
  
  // Step 1: Find edges that complete a box immediately
  for (const edge of available) {
    const adjacentBoxes = getAdjacentBoxes(state, edge.kind, edge.index);
    
    for (const boxIdx of adjacentBoxes) {
      if (state.boxes[boxIdx] === null && countBoxEdges(state, boxIdx) === 3) {
        // This edge completes a box! Take it.
        return edge;
      }
    }
  }
  
  // Step 2: Find safe edges (don't create 3-sided boxes for opponent)
  const safeEdges = [];
  
  for (const edge of available) {
    // Simulate placing this edge
    const tempState = {
      ...state,
      hEdges: [...state.hEdges],
      vEdges: [...state.vEdges],
      boxes: [...state.boxes],
      scores: [...state.scores],
    };
    
    if (edge.kind === 'h') {
      tempState.hEdges[edge.index] = state.turn;
    } else {
      tempState.vEdges[edge.index] = state.turn;
    }
    
    // Check if this creates any 3-sided boxes for opponent
    const adjacentBoxes = getAdjacentBoxes(tempState, edge.kind, edge.index);
    let createsDanger = false;
    
    for (const boxIdx of adjacentBoxes) {
      if (tempState.boxes[boxIdx] === null && countBoxEdges(tempState, boxIdx) === 3) {
        createsDanger = true;
        break;
      }
    }
    
    if (!createsDanger) {
      safeEdges.push(edge);
    }
  }
  
  // If we have safe edges, pick one randomly
  if (safeEdges.length > 0) {
    return safeEdges[Math.floor(rng() * safeEdges.length)];
  }
  
  // Step 3: Fallback - pick edge that minimizes giving away boxes
  let bestEdge = available[0];
  let minRisk = Infinity;
  
  for (const edge of available) {
    const tempState = {
      ...state,
      hEdges: [...state.hEdges],
      vEdges: [...state.vEdges],
      boxes: [...state.boxes],
      scores: [...state.scores],
    };
    
    if (edge.kind === 'h') {
      tempState.hEdges[edge.index] = state.turn;
    } else {
      tempState.vEdges[edge.index] = state.turn;
    }
    
    // Count how many 3-sided boxes this creates
    const adjacentBoxes = getAdjacentBoxes(tempState, edge.kind, edge.index);
    let riskCount = 0;
    
    for (const boxIdx of adjacentBoxes) {
      if (tempState.boxes[boxIdx] === null && countBoxEdges(tempState, boxIdx) === 3) {
        riskCount++;
      }
    }
    
    if (riskCount < minRisk) {
      minRisk = riskCount;
      bestEdge = edge;
    }
  }
  
  return bestEdge;
}
