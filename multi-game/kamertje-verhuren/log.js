import { applyEdge, applyTimeoutEdge, createInitialState } from "./game.js";

/**
 * Replay Kamertje Verhuren (Dots & Boxes) from a light event chain.
 * @param {import('../js/sync/event-log.js').EventLog} log
 * @returns {ReturnType<typeof createInitialState>}
 */
export function replayKamertje(log) {
  let state = createInitialState();
  
  for (const ev of log.events || []) {
    if (ev.type === "restart") {
      const payload = /** @type {{ size?: number, playerCount?: number }} */ (ev.payload || {});
      state = createInitialState({ 
        size: payload.size || 4, 
        playerCount: payload.playerCount || 2 
      });
      continue;
    }
    
    if (ev.type === "timeout") {
      const payload = /** @type {{ player?: number, kind?: 'h'|'v', index?: number }} */ (ev.payload || {});
      if (typeof payload.player !== "number") continue;
      const timed = applyTimeoutEdge(state, payload.player, payload.kind, payload.index);
      if (timed.ok) state = timed.state;
      continue;
    }
    
    if (ev.type !== "move") continue;
    
    const payload = /** @type {{ player?: number, kind?: 'h'|'v', index?: number }} */ (ev.payload || {});
    if (typeof payload.player !== "number") continue;
    if (!payload.kind || typeof payload.index !== "number") continue;
    
    const result = applyEdge(state, payload.kind, payload.index, payload.player);
    if (result.ok) state = result.state;
  }
  
  return state;
}

/**
 * @param {ReturnType<typeof createInitialState>} state
 */
export function kamertjeSummary(state) {
  if (!state) return "Leeg bord";
  
  if (state.status === "won") {
    const maxScore = Math.max(...state.scores);
    const winnerNames = state.winners.map(w => `Speler ${w + 1}`);
    if (winnerNames.length === 1) {
      return `${winnerNames[0]} wint met ${maxScore} kamers!`;
    } else {
      return `Gelijkspel tussen ${winnerNames.join(" en ")} met ${maxScore} kamers!`;
    }
  }
  
  if (state.status === "draw") {
    return "Gelijkspel";
  }
  
  const claimedBoxes = state.boxes.filter(b => b !== null).length;
  const totalBoxes = state.size * state.size;
  
  if (!claimedBoxes) {
    return `Nieuw bord · ${state.playerCount} spelers · Speler ${state.turn + 1} aan zet`;
  }
  
  return `${claimedBoxes}/${totalBoxes} kamers verdeeld · Speler ${state.turn + 1} aan zet`;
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
