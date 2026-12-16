/**
 * main.js — Standalone entry for Kamertje Verhuren.
 */

import { mountShellNav } from "../js/shell/nav.js";
import { getPlayerId, playerLabel } from "../js/core/storage.js";
import { readModeIntentFromUrl, readPlayersIntentFromUrl } from "../js/shell/site-url.js";
import { setupStandaloneLocalGame } from "../js/shell/room-only-multiplayer.js";
import { KamertjeEngine } from "./engine.js";
import { KamertjeUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
setupStandaloneLocalGame();

const root = document.getElementById("app");
if (root) {
  // Honor ?players=N / ?mode=... from Home single-device launch.
  const wantedPlayers = readPlayersIntentFromUrl();
  const wantedMode = readModeIntentFromUrl();
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  let initialMode = "solo-smart";
  let playerCount = 2;
  if (wantedPlayers >= 2 || wantedMode === "hotseat") {
    initialMode = "hotseat";
    playerCount = clamp(wantedPlayers || 2, 2, 4);
  } else if (wantedPlayers === 1 || wantedMode === "solo-smart") {
    initialMode = "solo-smart";
    playerCount = 2;
  }

  let ui = null;
  const engine = KamertjeEngine({
    mode: initialMode,
    size: 4,
    playerCount,
    onStateChange(snapshot) {
      ui?.update(snapshot);
    },
  });
  engine.bindLocal(getPlayerId(), playerLabel());

  ui = KamertjeUI({
    root,
    showControls: true,
    onMove(kind, index) {
      engine.move(kind, index);
    },
    onRestart() {
      ui?.reset();
      engine.restart();
    },
    onConfigure(cfg) {
      ui?.reset();
      engine.configure(cfg);
    },
  });

  ui.update(engine.snapshot);
}
