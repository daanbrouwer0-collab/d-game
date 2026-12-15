import { applyDrop, applyTimeoutMove, createInitialState } from "./game.js";

/**
 * Replay Connect-4 from a light event chain (drop / restart / timeout).
 * @param {import('../js/sync/event-log.js').EventLog} log
 * @returns {ReturnType<typeof createInitialState>}
 */
export function replayVier(log) {
  let state = createInitialState();
  for (const ev of log.events || []) {
    if (ev.type === "restart") {
      state = createInitialState();
      continue;
    }
    if (ev.type === "timeout") {
      const payload = /** @type {{ col?: number, player?: number }} */ (
        ev.payload || {}
      );
      if (payload.player !== 1 && payload.player !== 2) continue;
      if (typeof payload.col !== "number") continue;
      const timed = applyTimeoutMove(state, /** @type {1|2} */ (payload.player), payload.col);
      if (timed.ok) state = timed.state;
      continue;
    }
    if (ev.type !== "drop") continue;
    const payload = /** @type {{ col?: number, player?: number }} */ (
      ev.payload || {}
    );
    if (payload.player !== 1 && payload.player !== 2) continue;
    if (typeof payload.col !== "number") continue;
    const result = applyDrop(state, payload.col, /** @type {1|2} */ (payload.player));
    if (result.ok) state = result.state;
  }
  return state;
}

/**
 * @param {ReturnType<typeof createInitialState>} state
 */
export function vierSummary(state) {
  if (!state) return "Leeg bord";
  if (state.status === "won") return `Speler ${state.winner} wint`;
  if (state.status === "draw") return "Gelijkspel";
  const n = state.board.flat().filter(Boolean).length;
  if (!n) return "Nieuw bord · Speler 1 aan zet";
  return `${n} zetten · Speler ${state.turn} aan zet`;
}

/**
 * @typedef {{ playerId: string, name: string }} SeatHolder
 * @typedef {{ 1: SeatHolder | null, 2: SeatHolder | null }} SeatMap
 */

/**
 * Latest seat claim per player from the event chain.
 * @param {import('../js/sync/event-log.js').EventLog} log
 * @returns {SeatMap}
 */
export function seatsFromLog(log) {
  /** @type {SeatMap} */
  const seats = { 1: null, 2: null };
  for (const ev of log.events || []) {
    if (ev.type !== "seat") continue;
    const p = /** @type {{ player?: number, playerId?: string, name?: string }} */ (
      ev.payload || {}
    );
    if (p.player !== 1 && p.player !== 2) continue;
    const playerId = String(p.playerId || "");
    const name = String(p.name || "").trim();
    if (playerId) {
      for (const pl of /** @type {const} */ ([1, 2])) {
        if (pl !== p.player && seats[pl]?.playerId === playerId) seats[pl] = null;
      }
    }
    seats[/** @type {1|2} */ (p.player)] = { playerId, name };
  }
  return seats;
}

/**
 * @param {SeatMap} seats
 * @param {string} playerId
 * @param {string} name
 * @returns {1|2|null}
 */
export function seatForPlayer(seats, playerId, name) {
  const id = String(playerId || "");
  const nm = String(name || "").trim().toLowerCase();
  for (const pl of /** @type {const} */ ([1, 2])) {
    const seat = seats[pl];
    if (id && seat?.playerId && seat.playerId === id) return pl;
  }
  if (nm) {
    const hits = /** @type {const} */ ([1, 2]).filter(
      (p) => seats[p]?.name && seats[p].name.trim().toLowerCase() === nm,
    );
    if (hits.length === 1) return hits[0];
  }
  return null;
}
