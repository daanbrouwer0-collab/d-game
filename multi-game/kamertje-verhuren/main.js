/**
 * main.js — Standalone entry for Kamertje Verhuren.
 */

import { mountShellNav } from "../js/shell/nav.js";
import { getPlayerId, playerLabel } from "../js/core/storage.js";
import { setupStandaloneLocalGame } from "../js/shell/room-only-multiplayer.js";
import { KamertjeEngine } from "./engine.js";
import { KamertjeUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
setupStandaloneLocalGame();

const root = document.getElementById("app");
if (root) {
  let ui = null;
  const engine = KamertjeEngine({
    mode: "solo-smart",
    size: 4,
    playerCount: 2,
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
