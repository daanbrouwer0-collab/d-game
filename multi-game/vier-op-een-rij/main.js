/**
 * main.js — Standalone entry for Vier op een Rij.
 */

import { mountShellNav } from "../js/shell/nav.js";
import { getPlayerId, playerLabel } from "../js/core/storage.js";
import { readModeIntentFromUrl, readPlayersIntentFromUrl } from "../js/shell/site-url.js";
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

  // Honor ?players=N / ?mode=... from Home single-device launch.
  const wantedPlayers = readPlayersIntentFromUrl();
  const wantedMode = readModeIntentFromUrl();
  const initialMode =
    wantedPlayers === 2 || wantedMode === "hotseat" ? "hotseat" : "solo-smart";

  const engine = VierEngine({
    mode: initialMode,
    onStateChange(snapshot) {
      ui?.update(snapshot);
    },
  });
  engine.bindLocal(playerId, playerName);

  ui = VierUI({
    root: app,
    showModes: true,
    showTimer: false,
    initialMode,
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
