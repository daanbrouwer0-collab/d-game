/**
 * embedded.js — Room-shell iframe entry for Memory Duel.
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
import { createRoomEngine } from "./engine.js";
import { MemoryUI } from "./ui.js";

const GAME_ID = "memory-duel";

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
    const roomEngine = createRoomEngine({
      onStateChange(snapshot) {
        ui.update(snapshot);
      },
    });

    // Bind this peer if we have a playerId.
    if (ctx.playerId && ctx.sendIntent) {
      roomEngine.bindPeer(ctx.peerId || "self", ctx.playerId, ctx.playerName || "Speler");
    }

    const ui = MemoryUI({
      root: app,
      onFlip(cardIndex) {
        if (isSpectator) return;

        // Send intent to host via bridge transport.
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "flip", cardIndex });
        }
      },
      onRestart(boardSize, playerCount) {
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "restart", boardSize, playerCount });
        }
      },
      onModeChange(mode, playerCount, boardSize) {
        // In room mode, mode changes trigger restart with new settings.
        if (ctx.sendIntent) {
          ctx.sendIntent({ type: "restart", boardSize, playerCount });
        }
      }
    });

    // Watch for session end (win/draw/quit).
    const checkFinished = watchSessionEnd(
      () => {
        const snap = roomEngine.state();
        return Boolean(snap.status === "won" || snap.status === "draw");
      },
      () => {
        const snap = roomEngine.state();
        if (snap.status === "won") {
          return {
            reason: "finished",
            winnerName: `Speler ${snap.winners[0] + 1}`,
            summary: `Speler ${snap.winners[0] + 1} heeft gewonnen!`,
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
        } else if (msg.type === "intent" && msg.payload?.type === "flip") {
          // Peer intent — host processes it.
          const result = roomEngine.handlePeerFlip(
            msg.fromPeerId || "peer",
            ctx.playerId,
            msg.payload.cardIndex
          );
          if (result.ok && ctx.sendState) {
            // Broadcast updated state to all peers.
            ctx.sendState({ type: "log", payload: roomEngine.getLog() });
          }
        } else if (msg.type === "intent" && msg.payload?.type === "restart") {
          roomEngine.restart(msg.payload);
          ui.render();
          if (ctx.sendState) {
            ctx.sendState({ type: "log", payload: roomEngine.getLog() });
          }
        }
      });
    }

    // Initial render.
    ui.update(roomEngine.state());

    // Check for session end after each state change.
    const originalUpdate = ui.update;
    ui.update = function (snapshot) {
      originalUpdate(snapshot);
      checkFinished();
    };
  },
});
