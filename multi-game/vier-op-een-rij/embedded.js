/**
 * embedded.js — Room-shell iframe entry for Vier op een Rij.
 */

import {
  runEmbeddedGame,
  watchSessionEnd,
} from "../js/bridge/embedded-bootstrap.js";
import {
  stripEmbeddedChrome,
  hideEmbeddedLeaveButtons,
  applySpectatorMode,
} from "../js/shell/embedded-chrome.js";
import { VierEngine } from "./engine.js";
import { VierUI } from "./ui.js";

const GAME_ID = "vier-op-een-rij";

runEmbeddedGame({
  gameId: GAME_ID,

  prepareUI() {
    stripEmbeddedChrome();
    hideEmbeddedLeaveButtons();
  },

  async start(ctx) {
    const app = document.getElementById("app");
    if (!app) {
      console.error("#app element not found in embedded mode");
      return;
    }

    // Determine if this peer is a spectator (no seat assigned yet).
    const isSpectator = !ctx.playerId;
    applySpectatorMode(isSpectator);

    // Create room engine with host commit support.
    const roomEngine = VierEngine.createRoomEngine({
      onStateChange(snapshot) {
        ui.update(snapshot);
      },
    });

    // Bind this peer if we have a playerId.
    if (ctx.playerId && ctx.sendIntent) {
      roomEngine.bindPeer(ctx.peerId || "self", ctx.playerId);
    }

    const ui = VierUI({
      root: app,
      onDrop(col) {
        if (isSpectator) return;

        // Send intent to host via bridge transport.
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "drop", col });
        }
      },
      onRestart() {
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "restart" });
        }
      },
      onTimeout() {
        // Timeout is handled by host only.
      },
    });

    // Watch for session end (win/draw/quit).
    const checkFinished = watchSessionEnd(
      () => {
        const snap = roomEngine.snapshot;
        return Boolean(snap.winner || snap.isDraw);
      },
      () => {
        const snap = roomEngine.snapshot;
        if (snap.winner) {
          return {
            reason: "finished",
            winnerName: `Speler ${snap.winner}`,
            summary: `Speler ${snap.winner} heeft gewonnen!`,
          };
        }
        if (snap.isDraw) {
          return {
            reason: "draw",
            summary: "Gelijkspel!",
          };
        }
        return { reason: "finished" };
      }
    );

    // Handle incoming messages from host/peers.
    if (ctx.onMessage) {
      ctx.onMessage((msg) => {
        if (msg.type === "log" || msg.type === "state") {
          // Host broadcast — adopt the packet.
          roomEngine.adoptPacket(msg.payload);
        } else if (msg.type === "intent" && msg.payload?.type === "drop") {
          // Peer intent — host processes it.
          const result = roomEngine.handleIntent(msg.fromPeerId || "peer", msg.payload);
          if (result.ok && ctx.sendState) {
            // Broadcast updated state to all peers.
            ctx.sendState({ type: "log", payload: roomEngine.log });
          }
        } else if (msg.type === "intent" && msg.payload?.type === "restart") {
          roomEngine.handleRestart();
          ui.reset();
          if (ctx.sendState) {
            ctx.sendState({ type: "log", payload: roomEngine.log });
          }
        }
      });
    }

    // Initial render.
    ui.update(roomEngine.snapshot);

    // Check for session end after each state change.
    const originalUpdate = ui.update;
    ui.update = function (snapshot) {
      originalUpdate(snapshot);
      checkFinished();
    };
  },
});
