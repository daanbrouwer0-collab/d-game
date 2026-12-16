/**
 * main.js — Standalone entry for Memory Duel.
 */

import { mountShellNav } from "../js/shell/nav.js";
import { readPlayersIntentFromUrl } from "../js/shell/site-url.js";
import { setupStandaloneLocalGame } from "../js/shell/room-only-multiplayer.js";
import { MemoryEngine } from "./engine.js";
import { MemoryUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
setupStandaloneLocalGame();

const root = document.getElementById("app");
if (root) {
  // Honor ?players=N from Home single-device launch.
  const wantedPlayers = readPlayersIntentFromUrl();
  const initialPlayers =
    wantedPlayers != null && wantedPlayers >= 1 && wantedPlayers <= 4
      ? wantedPlayers
      : 1;

  let ui = null;
  const engine = MemoryEngine({
    boardSize: "small",
    playerCount: initialPlayers,
    onStateChange(snapshot) {
      ui?.update(snapshot);
    },
  });

  ui = MemoryUI({
    root,
    onFlip(cardIndex) {
      engine.flipCard(cardIndex);
    },
    onRestart(boardSize, playerCount) {
      engine.restart(boardSize, playerCount);
    },
    onModeChange(_mode, playerCount, boardSize) {
      engine.restart(boardSize, playerCount);
    },
  });

  ui.update(engine.getState());
}
