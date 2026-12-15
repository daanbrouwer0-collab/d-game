/**
 * Engine: host-authoritative room/hotseat/solo-bot for Vier op een Rij.
 */

import {
  COLS,
  GAME_ID,
  applyDrop,
  chooseAiColumn,
  findWinner,
} from "./game.js";
import { replayVier } from "./log.js";
import {
  adoptHostPacket,
  appendEvent,
  createEventLog,
  replaceFromHostPacket,
} from "../js/sync/event-log.js";
import { createHostCommit } from "../js/sync/host-commit.js";

/**
 * @typedef {"hotseat"|"solo-smart"|"solo-normal"} EngineMode
 */

function enrichSnapshot(state, mode = "hotseat", botThinking = false) {
  const win = state.status === "won" ? findWinner(state.board) : null;
  return {
    ...state,
    isDraw: state.status === "draw",
    winLine: win ? win.cells : null,
    mode,
    botThinking,
  };
}

/**
 * @param {{
 *   mode?: EngineMode,
 *   onStateChange?: (snapshot: ReturnType<typeof enrichSnapshot>) => void,
 * }} [opts]
 */
export function VierEngine(opts = {}) {
  let mode = opts.mode || "solo-smart";
  const notify = opts.onStateChange || (() => {});

  let log = createEventLog(GAME_ID);
  let botTimer = null;
  let botThinking = false;
  let snapshot = enrichSnapshot(replayVier(log), mode, false);
  let localPlayer = { playerId: "local", name: "Jij" };

  function clearBot() {
    if (botTimer) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    botThinking = false;
  }

  function emit() {
    snapshot = enrichSnapshot(replayVier(log), mode, botThinking);
    notify(snapshot);
  }

  function pushEvent(type, payload) {
    const res = appendEvent(log, type, payload);
    if (res.ok) log = res.log;
  }

  return {
    get mode() { return mode; },
    get log() { return log; },
    get snapshot() { return snapshot; },
    get localPlayer() { return localPlayer; },

    bindLocal(playerId, name) {
      localPlayer = {
        playerId: String(playerId || "local"),
        name: String(name || "Jij"),
      };
    },

    setMode(nextMode) {
      if (nextMode !== "hotseat" && nextMode !== "solo-smart" && nextMode !== "solo-normal") {
        return;
      }
      clearBot();
      mode = nextMode;
      log = createEventLog(GAME_ID);
      emit();
    },

    newGame() {
      clearBot();
      log = createEventLog(GAME_ID);
      emit();
    },

    drop(_playerId, col) {
      if (botThinking) return { ok: false, reason: "Bot is aan het denken" };
      const state = replayVier(log);
      if (state.status !== "playing") return { ok: false, reason: "Spel is afgelopen" };

      const expectedPlayer = state.turn;
      if ((mode === "solo-smart" || mode === "solo-normal") && expectedPlayer !== 1) {
        return { ok: false, reason: "Wacht op de bot" };
      }

      const result = applyDrop(state, col, expectedPlayer);
      if (!result.ok) return { ok: false, reason: result.reason || "Ongeldige zet" };

      pushEvent("drop", { col, player: expectedPlayer });
      const after = replayVier(log);

      if ((mode === "solo-smart" || mode === "solo-normal") && after.status === "playing") {
        botThinking = true;
        emit();
        const level = mode === "solo-smart" ? "smart" : "normal";
        botTimer = setTimeout(() => {
          botTimer = null;
          const cur = replayVier(log);
          if (cur.status !== "playing") {
            botThinking = false;
            emit();
            return;
          }
          const botCol = chooseAiColumn(cur, 2, level);
          botThinking = false;
          if (botCol >= 0 && botCol < COLS) {
            const botRes = applyDrop(cur, botCol, 2);
            if (botRes.ok) {
              pushEvent("drop", { col: botCol, player: 2 });
            }
          }
          emit();
        }, 320);
      } else {
        emit();
      }

      return { ok: true };
    },

    timeout() {
      const state = replayVier(log);
      if (state.status !== "playing") return;
      pushEvent("timeout", { player: state.turn, col: 0 });
      emit();
    },

    restart() {
      clearBot();
      pushEvent("restart", {});
      emit();
    },

    destroy() {
      clearBot();
    },
  };
}

/**
 * Create a room-capable engine with createHostCommit (host-authoritative).
 */
export function createRoomEngine({ onStateChange } = {}) {
  const hostCommit = createHostCommit({ gameId: GAME_ID });
  let log = createEventLog(GAME_ID);
  let snapshot = enrichSnapshot(replayVier(log), "room", false);
  const peers = new Map();

  function emit() {
    snapshot = enrichSnapshot(replayVier(log), "room", false);
    if (onStateChange) onStateChange(snapshot);
  }

  return {
    hostCommit,
    get log() { return log; },
    get snapshot() { return snapshot; },
    peers,

    bindPeer(peerId, playerId) {
      hostCommit.bindPeer(peerId, playerId);
      peers.set(String(peerId), String(playerId));
    },

    handleIntent(fromPeerId, payload) {
      const playerId = hostCommit.playerForPeer(fromPeerId);
      if (!playerId) return { ok: false, reason: "unbound" };

      const result = hostCommit.acceptBoundIntent({
        log,
        fromPeerId,
        intentId: payload?.intentId || `d_${Date.now()}_${Math.random()}`,
        actorPlayerId: playerId,
        apply(currentLog) {
          const snap = replayVier(currentLog);
          if (snap.status !== "playing") return { ok: false, reason: "finished" };
          const col = Number(payload?.col);
          const dropResult = applyDrop(snap, col, snap.turn);
          if (!dropResult.ok) return { ok: false, reason: dropResult.reason || "invalid" };
          return hostCommit.commit(currentLog, "drop", { col, player: snap.turn });
        },
      });

      if (result.ok) {
        log = result.log;
        emit();
      }
      return result;
    },

    handleRestart() {
      const committed = hostCommit.commit(log, "restart", {});
      if (committed.ok) {
        log = committed.log;
        emit();
      }
    },

    adoptPacket(packet) {
      const adopted = adoptHostPacket(log, packet);
      if (adopted.ok) {
        log = adopted.log;
        emit();
      }
      return adopted;
    },

    replaceFromPacket(packet) {
      const replaced = replaceFromHostPacket(GAME_ID, packet);
      if (replaced.ok) {
        log = replaced.log;
        emit();
      }
      return replaced;
    },

    encodeSince(fromSeq = 0) {
      return hostCommit.encodeSince(log, fromSeq);
    },
  };
}

VierEngine.createRoomEngine = createRoomEngine;
