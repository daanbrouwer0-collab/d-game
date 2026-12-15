import { BOARD_SIZES, GAME_ID, applyFlip, clearMismatch, createDeck, createInitialState } from "./game.js";
import { replayMemory } from "./log.js";
import { createHostCommit } from "../js/sync/host-commit.js";
import { appendEvent, adoptHostPacket, replaceFromHostPacket } from "../js/sync/event-log.js";

const BEST_KEY_PREFIX = "dgame.memory-duel.best.";

function bestKey(boardSize) {
  return `${BEST_KEY_PREFIX}${boardSize}`;
}

function readBestMoves(boardSize) {
  try {
    const raw = localStorage.getItem(bestKey(boardSize));
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeBestMoves(boardSize, moves) {
  try {
    localStorage.setItem(bestKey(boardSize), String(moves));
  } catch {
    // ignore storage errors (private mode etc.)
  }
}

export function MemoryEngine(opts = {}) {
  let boardSize = opts.boardSize ?? "small";
  let playerCount = opts.playerCount ?? 1;
  const onStateChange = opts.onStateChange ?? (() => {});
  let soloMode = playerCount === 1;

  let state = createInitialState({ deck: createDeck(BOARD_SIZES[boardSize].pairs), playerCount });
  let bestMoves = soloMode ? readBestMoves(boardSize) : null;
  let newRecord = false;
  let clearTimer = null;

  function snapshot() {
    return { ...state, boardSize, bestMoves, newRecord };
  }

  function emit() {
    onStateChange(snapshot());
  }

  function scheduleClearMismatch() {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearTimer = null;
      state = clearMismatch(state);
      // After clearing, check if the new turn also has a pending mismatch
      // (can happen in theory if two mismatches stack — not possible with current rules, but safe)
      emit();
    }, 850);
  }

  function flipCard(cardIndex) {
    if (clearTimer) return; // wait for mismatch to clear before next input
    const result = applyFlip(state, cardIndex, state.turn);
    if (!result.ok) return;
    state = result.state;

    if (state.status === "won" && soloMode) {
      // Solo: check best moves
      if (bestMoves === null || state.moves < bestMoves) {
        bestMoves = state.moves;
        newRecord = true;
        writeBestMoves(boardSize, state.moves);
      } else {
        newRecord = false;
      }
    }

    if (state.pendingHide) {
      scheduleClearMismatch();
    }

    emit();
  }

  function restart(newBoardSize, newPlayerCount) {
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
    boardSize = newBoardSize ?? boardSize;
    playerCount = newPlayerCount ?? playerCount;
    soloMode = playerCount === 1;
    state = createInitialState({ deck: createDeck(BOARD_SIZES[boardSize].pairs), playerCount });
    bestMoves = soloMode ? readBestMoves(boardSize) : null;
    newRecord = false;
    emit();
  }

  function getState() {
    return snapshot();
  }

  // Force-clear any pending mismatch (used when switching modes mid-game)
  function cancelPendingClear() {
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
  }

  emit();

  return { flipCard, restart, getState, cancelPendingClear };
}

// ─── Room engine ──────────────────────────────────────────────────────────────

export function createRoomEngine({ onStateChange } = {}) {
  const commit = createHostCommit({ gameId: GAME_ID });
  let log = null;
  let boardSize = "small";
  let isHost = false;
  let timerInterval = null;
  let turnDeadline = null;
  let clearTimer = null;

  function state() {
    if (!log) return createInitialState({ deck: createDeck(BOARD_SIZES[boardSize].pairs), playerCount: 2 });
    return replayMemory(log);
  }

  function emit() {
    onStateChange?.(state());
  }

  function startTurnTimer(seconds = 25) {
    stopTurnTimer();
    turnDeadline = Date.now() + seconds * 1000;
    timerInterval = setInterval(() => {
      if (Date.now() >= turnDeadline) {
        stopTurnTimer();
        // Host auto-clears on timeout
        const s = state();
        if (s.status === "playing" && s.pendingHide) {
          log = appendEvent(log, "clear_mismatch", {});
          emit();
        }
      }
    }, 500);
  }

  function stopTurnTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    turnDeadline = null;
  }

  function scheduleHostClearMismatch() {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearTimer = null;
      const s = state();
      if (s.status === "playing" && s.pendingHide) {
        log = appendEvent(log, "clear_mismatch", {});
        emit();
      }
    }, 850);
  }

  function restart(payload = {}) {
    const bs = payload.boardSize ?? boardSize;
    boardSize = bs;
    const deck = createDeck(BOARD_SIZES[bs].pairs);
    log = appendEvent(log, "restart", { deck, playerCount: payload.playerCount ?? 2 });
    emit();
    startTurnTimer();
  }

  function flipCard(playerIndex, cardIndex) {
    const s = state();
    if (s.status !== "playing" || s.pendingHide) return false;
    const result = applyFlip(s, cardIndex, playerIndex);
    if (!result.ok) return false;
    // Apply the flip to the log
    log = appendEvent(log, "flip", { player: playerIndex, cardIndex });
    emit();

    const after = state();
    if (after.pendingHide) {
      scheduleHostClearMismatch();
    } else {
      startTurnTimer();
    }
    return true;
  }

  function handlePeerFlip(peerId, actorPlayerId, cardIndex) {
    // Find the player index for this peer
    const seats = state().seats ?? [];
    // We need to find the player index from the log's seat events
    let playerIndex = -1;
    if (log) {
      for (const ev of log.events) {
        if (ev.type === "seat" && ev.payload.playerId === actorPlayerId) {
          playerIndex = ev.payload.player;
        }
      }
    }
    if (playerIndex < 0) return false;

    return commit.acceptBoundIntent({
      log,
      fromPeerId: peerId,
      actorPlayerId,
      apply(l) {
        const s = replayMemory(l);
        if (s.status !== "playing" || s.pendingHide) return l;
        const result = applyFlip(s, cardIndex, playerIndex);
        if (!result.ok) return l;
        return appendEvent(l, "flip", { player: playerIndex, cardIndex });
      },
    });
  }

  function bindPeer(peerId, playerId, name) {
    commit.bindPeer(peerId, playerId);
    log = appendEvent(log ?? createLog(), "seat", { player: seatsCount(log), playerId, name });
    emit();
  }

  function createLog() {
    // Lazy import to avoid circular
    const { createEventLog } = require("../js/sync/event-log.js");
    return createEventLog(GAME_ID);
  }

  function seatsCount(l) {
    if (!l) return 0;
    const seats = new Set();
    for (const ev of l.events) {
      if (ev.type === "seat") seats.add(ev.payload.player);
    }
    return seats.size;
  }

  function adoptPacket(packet) {
    const result = adoptHostPacket(log, packet);
    if (result.ok) {
      log = result.log;
      emit();
    }
    return result;
  }

  function replaceFromPacket(packet) {
    const result = replaceFromHostPacket(log, packet);
    if (result.ok) {
      log = result.log;
      emit();
    }
    return result;
  }

  function setLog(newLog) {
    log = newLog;
    emit();
  }

  function getLog() {
    return log;
  }

  function setIsHost(v) {
    isHost = v;
  }

  function getIsHost() {
    return isHost;
  }

  function destroy() {
    stopTurnTimer();
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
  }

  return {
    restart,
    flipCard,
    handlePeerFlip,
    bindPeer,
    adoptPacket,
    replaceFromPacket,
    setLog,
    getLog,
    setIsHost,
    getIsHost,
    destroy,
    state,
  };
}
