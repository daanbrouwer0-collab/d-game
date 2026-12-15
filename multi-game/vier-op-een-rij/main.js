/**
 * main.js — Standalone entry for Vier op een Rij.
 */

import { mountShellNav } from "../js/shell/nav.js";
import { getPlayerId, playerLabel } from "../js/core/storage.js";
import { setupStandaloneLocalGame } from "../js/shell/room-only-multiplayer.js";
import { VierEngine } from "./engine.js";
import { VierUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
setupStandaloneLocalGame();

const app = document.getElementById("app");
if (app) {
  const playerId = getPlayerId();
  const playerName = playerLabel();

  let ui = null;
  const engine = VierEngine({
    mode: "solo-smart",
    onStateChange(snapshot) {
      ui?.update(snapshot);
    },
  });
  engine.bindLocal(playerId, playerName);

  ui = VierUI({
    root: app,
    showModes: true,
    showTimer: false,
    initialMode: "solo-smart",
    onDrop(col) {
      engine.drop(playerId, col);
    },
    onRestart() {
      engine.restart();
    },
    onModeChange(mode) {
      engine.setMode(mode);
    },
    onTimeout() {
      engine.timeout();
    },
  });

  ui.update(engine.snapshot);
}
