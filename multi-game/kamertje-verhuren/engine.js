/**
 * Engine: host-authoritative room/hotseat/solo-bot for Kamertje Verhuren (Dots & Boxes).
 */

import { GAME_ID, applyEdge, chooseAiEdge, createInitialState } from "./game.js";
import { replayKamertje } from "./log.js";
import {
  adoptHostPacket,
  appendEvent,
  createEventLog,
  replaceFromHostPacket,
} from "../js/sync/event-log.js";
import { createHostCommit } from "../js/sync/host-commit.js";

/**
 * @param {{
 *   mode?: "solo-smart"|"hotseat",
 *   size?: number,
 *   playerCount?: number,
 *   onStateChange?: (snapshot: ReturnType<typeof replayKamertje> & { mode: string, botThinking: boolean }) => void,
 * }} [opts]
 */
export function KamertjeEngine(opts = {}) {
  let mode = opts.mode || "solo-smart";
  let size = opts.size || 4;
  let playerCount = mode === "solo-smart" ? 2 : (opts.playerCount || 2);
  const notify = opts.onStateChange || (() => {});

  let log = createEventLog(GAME_ID);
  let botTimer = null;
  let botThinking = false;
  let localPlayer = { playerId: "local", name: "Jij" };

  function pushEvent(type, payload) {
    const res = appendEvent(log, type, payload);
    if (res.ok) log = res.log;
  }

  function clearBot() {
    if (botTimer) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    botThinking = false;
  }

  function resetLog() {
    log = createEventLog(GAME_ID);
    pushEvent("restart", { size, playerCount });
  }

  resetLog();

  function getSnapshot() {
    return {
      ...replayKamertje(log),
      mode,
      botThinking,
    };
  }

  let snapshot = getSnapshot();

  function emit() {
    snapshot = getSnapshot();
    notify(snapshot);
  }

  function scheduleBotStep() {
    clearBot();
    const cur = replayKamertje(log);
    if (mode !== "solo-smart" || cur.status !== "playing" || cur.turn === 0) {
      emit();
      return;
    }
    botThinking = true;
    emit();
    botTimer = setTimeout(() => {
      botTimer = null;
      const s = replayKamertje(log);
      if (s.status !== "playing" || s.turn === 0) {
        botThinking = false;
        emit();
        return;
      }
      const botEdge = chooseAiEdge(s);
      if (!botEdge) {
        botThinking = false;
        emit();
        return;
      }
      const res = applyEdge(s, botEdge.kind, botEdge.index, s.turn);
      if (res.ok) {
        pushEvent("move", { kind: botEdge.kind, index: botEdge.index, player: s.turn });
      }
      const next = replayKamertje(log);
      if (next.status === "playing" && next.turn !== 0) {
        scheduleBotStep();
      } else {
        botThinking = false;
        emit();
      }
    }, 280);
  }

  return {
    get mode() { return mode; },
    get size() { return size; },
    get playerCount() { return playerCount; },
    get log() { return log; },
    get snapshot() { return snapshot; },
    get localPlayer() { return localPlayer; },

    bindLocal(playerId, name) {
      localPlayer = {
        playerId: String(playerId || "local"),
        name: String(name || "Jij"),
      };
    },

    configure({ mode: nextMode, size: nextSize, playerCount: nextPlayers } = {}) {
      clearBot();
      if (nextMode === "solo-smart" || nextMode === "hotseat") mode = nextMode;
      if (nextSize === 3 || nextSize === 4 || nextSize === 5) size = nextSize;
      if (mode === "solo-smart") {
        playerCount = 2;
      } else if (nextPlayers >= 2 && nextPlayers <= 4) {
        playerCount = nextPlayers;
      }
      resetLog();
      emit();
    },

    newGame(newSize, newPlayerCount) {
      clearBot();
      if (newSize) size = newSize;
      if (newPlayerCount) playerCount = mode === "solo-smart" ? 2 : newPlayerCount;
      resetLog();
      emit();
    },

    move(kind, index) {
      if (botThinking) return { ok: false, reason: "Bot denkt nog" };
      const snap = replayKamertje(log);
      if (snap.status !== "playing") return { ok: false, reason: "Spel afgelopen" };

      const playerIndex = snap.turn;
      if (mode === "solo-smart" && playerIndex !== 0) {
        return { ok: false, reason: "Wacht op de bot" };
      }

      const result = applyEdge(snap, kind, index, playerIndex);
      if (!result.ok) return { ok: false, reason: result.reason || "Ongeldige zet" };

      pushEvent("move", { kind, index, player: playerIndex });
      const after = replayKamertje(log);

      if (mode === "solo-smart" && after.status === "playing" && after.turn !== 0) {
        scheduleBotStep();
      } else {
        emit();
      }
      return { ok: true };
    },

    restart() {
      clearBot();
      resetLog();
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
  let snapshot = createInitialState();
  const peers = new Map();

  function emit() {
    snapshot = replayKamertje(log);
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
        intentId: payload?.intentId || `k_${Date.now()}_${Math.random()}`,
        actorPlayerId: playerId,
        apply(currentLog) {
          const snap = replayKamertje(currentLog);
          if (snap.status !== "playing") return { ok: false, reason: "finished" };
          const kind = payload?.kind;
          const index = Number(payload?.index);
          if (kind !== "h" && kind !== "v") return { ok: false, reason: "invalid" };
          const moveResult = applyEdge(snap, kind, index, snap.turn);
          if (!moveResult.ok) return { ok: false, reason: moveResult.reason || "invalid" };
          return hostCommit.commit(currentLog, "move", {
            kind,
            index,
            player: snap.turn,
          });
        },
      });

      if (result.ok) {
        log = result.log;
        emit();
      }
      return result;
    },

    handleRestart(size = 4, playerCount = 2) {
      const committed = hostCommit.commit(log, "restart", { size, playerCount });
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

KamertjeEngine.createRoomEngine = createRoomEngine;
