/**
 * embedded.js — Room-shell iframe entry for Kamertje Verhuren.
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
import { KamertjeEngine } from "./engine.js";
import { KamertjeUI } from "./ui.js";

const GAME_ID = "kamertje-verhuren";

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
    const roomEngine = KamertjeEngine.createRoomEngine({
      onStateChange(snapshot) {
        ui.update(snapshot);
      },
    });

    // Bind this peer if we have a playerId.
    if (ctx.playerId && ctx.sendIntent) {
      roomEngine.bindPeer(ctx.peerId || "self", ctx.playerId);
    }

    const ui = KamertjeUI({
      root: app,
      showControls: false,
      onMove(kind, index) {
        if (isSpectator) return;

        // Send intent to host via bridge transport.
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "move", kind, index });
        }
      },
      onRestart() {
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "restart" });
        }
      },
    });

    // Watch for session end (win/draw/quit).
    const checkFinished = watchSessionEnd(
      () => {
        const snap = roomEngine.snapshot;
        return Boolean(snap.status === "won" || snap.status === "draw");
      },
      () => {
        const snap = roomEngine.snapshot;
        if (snap.status === "won" && snap.winners?.length) {
          const names = snap.winners.map((w) => `Speler ${w + 1}`).join(" en ");
          return {
            reason: "finished",
            winnerName: names,
            summary: `${names} wint!`,
          };
        }
        if (snap.status === "draw") {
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
        } else if (msg.type === "intent" && msg.payload?.type === "edge") {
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
