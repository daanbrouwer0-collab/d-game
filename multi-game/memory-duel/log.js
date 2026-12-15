import { createDeck, createInitialState, applyFlip, clearMismatch } from "./game.js";

/**
 * Replay Memory Duel from a light event chain.
 * @param {import('../js/sync/event-log.js').EventLog} log
 * @returns {ReturnType<typeof createInitialState>}
 */
export function replayMemory(log) {
  let state = createInitialState();
  
  for (const ev of log.events || []) {
    if (ev.type === "restart") {
      const payload = /** @type {{ deck?: string[], playerCount?: number }} */ (ev.payload || {});
      
      // Host provides the shuffled deck per Rule R12
      let deck = payload.deck;
      if (!deck) {
        // Fallback: create default deck if not provided (shouldn't happen in proper host flow)
        const pairCount = payload.playerCount ? Math.ceil((payload.playerCount * 4) / 2) : 8;
        deck = createDeck(pairCount);
      }
      
      state = createInitialState({ 
        deck,
        playerCount: payload.playerCount || 2 
      });
      continue;
    }
    
    if (ev.type === "timeout") {
      const payload = /** @type {{ player?: number }} */ (ev.payload || {});
      if (typeof payload.player !== "number") continue;
      
      // On timeout, auto-advance turn (or could implement random flip)
      state = clearMismatch(state);
      continue;
    }
    
    if (ev.type === "clear_mismatch") {
      state = clearMismatch(state);
      continue;
    }
    
    if (ev.type !== "flip") continue;
    
    const payload = /** @type {{ player?: number, cardIndex?: number }} */ (ev.payload || {});
    if (typeof payload.player !== "number" || typeof payload.cardIndex !== "number") continue;
    
    const result = applyFlip(state, payload.cardIndex, payload.player);
    if (result.ok) state = result.state;
  }
  
  return state;
}

/**
 * @typedef {{ playerId: string, name: string }} SeatHolder
 * @typedef {{ [playerIndex: number]: SeatHolder | null }} SeatMap
 */

/**
 * Latest seat claim per player from the event chain.
 * @param {import('../js/sync/event-log.js').EventLog} log
 * @returns {SeatMap}
 */
export function seatsFromLog(log) {
  /** @type {SeatMap} */
  const seats = {};
  
  for (const ev of log.events || []) {
    if (ev.type !== "seat") continue;
    
    const p = /** @type {{ player?: number, playerId?: string, name?: string }} */ (ev.payload || {});
    if (typeof p.player !== "number" || p.player < 0 || p.player > 3) continue;
    
    const playerId = String(p.playerId || "");
    const name = String(p.name || "").trim();
    
    if (playerId) {
      // Remove this playerId from any other seat it might have claimed
      for (const key of Object.keys(seats)) {
        const idx = parseInt(key, 10);
        if (idx !== p.player && seats[idx]?.playerId === playerId) {
          seats[idx] = null;
        }
      }
    }
    
    seats[p.player] = { playerId, name };
  }
  
  return seats;
}

/**
 * @param {SeatMap} seats
 * @param {string} playerId
 * @param {string} name
 * @returns {number|null}
 */
export function seatForPlayer(seats, playerId, name) {
  const id = String(playerId || "");
  const nm = String(name || "").trim().toLowerCase();
  
  // First try to match by playerId
  for (const key of Object.keys(seats)) {
    const idx = parseInt(key, 10);
    const seat = seats[idx];
    if (id && seat?.playerId && seat.playerId === id) return idx;
  }
  
  // Then try to match by name (case-insensitive)
  if (nm) {
    const hits = [];
    for (const key of Object.keys(seats)) {
      const idx = parseInt(key, 10);
      const seatName = seats[idx]?.name;
      if (seatName && seatName.trim().toLowerCase() === nm) {
        hits.push(idx);
      }
    }
    // Only return if exactly one match
    if (hits.length === 1) return hits[0];
  }
  
  return null;
}

/**
 * @param {ReturnType<typeof createInitialState>} state
 */
export function memorySummary(state) {
  if (!state) return "Leeg bord";
  
  if (state.status === "won") {
    const maxScore = Math.max(...state.scores);
    const winnerNames = state.winners.map(w => `Speler ${w + 1}`);
    if (winnerNames.length === 1) {
      return `${winnerNames[0]} wint met ${maxScore} paren!`;
    } else {
      return `Gelijkspel tussen ${winnerNames.join(" en ")} met ${maxScore} paren!`;
    }
  }
  
  if (state.status === "draw") {
    return "Gelijkspel";
  }
  
  const matchedCount = state.cards.filter(c => c.matchedBy !== null).length;
  const totalCards = state.cards.length;
  const pairsFound = matchedCount / 2;
  const totalPairs = totalCards / 2;
  
  if (!matchedCount) {
    return `Nieuw bord · ${state.playerCount} spelers · Speler ${state.turn + 1} aan zet`;
  }
  
  return `${pairsFound}/${totalPairs} paren gevonden · Speler ${state.turn + 1} aan zet`;
}
