/**
 * UI: Mobile-first DOM renderer & touch controller for Vier op een Rij.
 */

import { COLS, ROWS, TURN_SECONDS } from "./game.js";
import { haptic, isMuted, playDrop, playError, playTap, playWin, toggleMute } from "../js/core/sfx.js";

export function VierUI(opts) {
  const {
    root,
    onDrop,
    onRestart,
    onModeChange,
    onTimeout,
    showModes = false,
    showTimer = false,
    initialMode = "solo-smart",
  } = opts;

  let currentSnapshot = null;
  let timerInterval = null;
  let timerSeconds = TURN_SECONDS;
  let rulesOpen = false;
  let activeMode = initialMode;

  const modesHtml = showModes
    ? `
      <div class="vier-modes" role="tablist" aria-label="Spelmodus">
        <button type="button" class="mode-pill ${activeMode === "solo-smart" ? "is-active" : ""}" data-mode="solo-smart">Slimme Bot</button>
        <button type="button" class="mode-pill ${activeMode === "solo-normal" ? "is-active" : ""}" data-mode="solo-normal">Normale Bot</button>
        <button type="button" class="mode-pill ${activeMode === "hotseat" ? "is-active" : ""}" data-mode="hotseat">2 Spelers</button>
      </div>
    `
    : "";

  root.innerHTML = `
    <div class="vier-app">
      <header class="vier-header">
        <h1 class="vier-title">Vier op een Rij</h1>
        <button type="button" class="vier-rules-toggle" aria-label="Spelregels">?</button>
        <button type="button" class="vier-mute-toggle" aria-label="Geluid aan/uit">${isMuted() ? "🔇" : "🔊"}</button>
      </header>

      ${modesHtml}

      <div class="vier-scoreboard">
        <div class="score-item score-p1">
          <span class="score-label" data-label="p1">Jij</span>
          <span class="score-value" data-score="p1">0</span>
        </div>
        <div class="score-item score-draws">
          <span class="score-label">Gelijk</span>
          <span class="score-value" data-score="draws">0</span>
        </div>
        <div class="score-item score-p2">
          <span class="score-label" data-label="p2">Bot</span>
          <span class="score-value" data-score="p2">0</span>
        </div>
      </div>

      <div class="vier-turn-banner" role="status" aria-live="polite">
        <span class="turn-text">Jouw beurt</span>
        <span class="turn-timer" data-timer></span>
      </div>

      <div class="vier-board-container">
        <div class="vier-board" role="grid" aria-label="Speelbord 7 kolommen, 6 rijen">
          ${Array.from({ length: ROWS }, (_, row) =>
            Array.from(
              { length: COLS },
              (_, col) =>
                `<div class="cell" data-row="${row}" data-col="${col}" role="gridcell" aria-label="Rij ${row + 1}, kolom ${col + 1}"></div>`
            ).join("")
          ).join("")}
        </div>
        <div class="vier-column-zones">
          ${Array.from(
            { length: COLS },
            (_, col) =>
              `<button type="button" class="column-zone" data-col="${col}" aria-label="Drop in kolom ${col + 1}"></button>`
          ).join("")}
        </div>
      </div>

      <div class="vier-controls">
        <button type="button" class="btn btn-primary btn-restart">Nieuw potje</button>
      </div>

      <div class="vier-rules-sheet" aria-hidden="true">
        <h2>Spelregels</h2>
        <p>Tik op een kolom om je schijf te laten vallen. De eerste speler met vier op een rij (horizontaal, verticaal of diagonaal) wint!</p>
        <button type="button" class="btn btn-primary btn-close-rules">Sluiten</button>
      </div>
    </div>
  `;

  const boardEl = root.querySelector(".vier-board");
  const turnTextEl = root.querySelector(".turn-text");
  const timerEl = root.querySelector("[data-timer]");
  const rulesSheet = root.querySelector(".vier-rules-sheet");
  const muteBtn = root.querySelector(".vier-mute-toggle");
  const restartBtn = root.querySelector(".btn-restart");
  const labelP1 = root.querySelector('[data-label="p1"]');
  const labelP2 = root.querySelector('[data-label="p2"]');

  let scores = { p1: 0, p2: 0, draws: 0 };

  function playerNames(mode) {
    if (mode === "solo-smart") return { p1: "Jij", p2: "Slimme Bot" };
    if (mode === "solo-normal") return { p1: "Jij", p2: "Bot" };
    return { p1: "Speler 1", p2: "Speler 2" };
  }

  muteBtn.addEventListener("click", () => {
    const muted = toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
    playTap();
  });

  root.querySelector(".vier-rules-toggle").addEventListener("click", () => {
    rulesOpen = !rulesOpen;
    rulesSheet.classList.toggle("is-open", rulesOpen);
    rulesSheet.setAttribute("aria-hidden", String(!rulesOpen));
    playTap();
  });

  root.querySelector(".btn-close-rules").addEventListener("click", () => {
    rulesOpen = false;
    rulesSheet.classList.remove("is-open");
    rulesSheet.setAttribute("aria-hidden", "true");
    playTap();
  });

  root.querySelectorAll(".mode-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-mode");
      if (!next || next === activeMode) return;
      activeMode = next;
      scores = { p1: 0, p2: 0, draws: 0 };
      root.querySelectorAll(".mode-pill").forEach((b) =>
        b.classList.toggle("is-active", b.getAttribute("data-mode") === activeMode)
      );
      playTap();
      onModeChange?.(activeMode);
    });
  });

  restartBtn.addEventListener("click", () => {
    playTap();
    onRestart?.();
  });

  root.querySelectorAll(".column-zone").forEach((btn) => {
    btn.addEventListener("click", () => {
      const col = Number(btn.getAttribute("data-col"));
      if (currentSnapshot && currentSnapshot.status === "playing" && !currentSnapshot.botThinking) {
        haptic(10);
        playDrop();
        onDrop?.(col);
      } else {
        playError();
      }
    });
  });

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerEl.textContent = "";
  }

  function startTimer() {
    if (!showTimer) return;
    stopTimer();
    timerSeconds = TURN_SECONDS;
    timerEl.textContent = `${timerSeconds}s`;
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      timerEl.textContent = `${timerSeconds}s`;
      if (timerSeconds <= 0) {
        stopTimer();
        onTimeout?.();
      }
    }, 1000);
  }

  function renderBoard(snapshot) {
    const cells = boardEl.querySelectorAll(".cell");
    cells.forEach((cell) => {
      const row = Number(cell.getAttribute("data-row"));
      const col = Number(cell.getAttribute("data-col"));
      const val = snapshot.board[row]?.[col] || 0;
      cell.classList.remove("disc-1", "disc-2", "win", "last-move");
      if (val === 1) cell.classList.add("disc-1");
      else if (val === 2) cell.classList.add("disc-2");

      if (snapshot.lastMove && snapshot.lastMove.row === row && snapshot.lastMove.col === col) {
        cell.classList.add("last-move");
      }
      if (snapshot.winner && snapshot.winLine) {
        if (snapshot.winLine.some(([r, c]) => r === row && c === col)) {
          cell.classList.add("win");
        }
      }
    });
  }

  function renderTurn(snapshot) {
    const names = playerNames(snapshot.mode || activeMode);
    labelP1.textContent = names.p1;
    labelP2.textContent = names.p2;

    if (snapshot.winner) {
      const wName = snapshot.winner === 1 ? names.p1 : names.p2;
      turnTextEl.textContent = `${wName} wint!`;
      stopTimer();
      playWin();
      haptic(30);
    } else if (snapshot.isDraw || snapshot.status === "draw") {
      turnTextEl.textContent = "Gelijkspel!";
      stopTimer();
    } else if (snapshot.botThinking) {
      turnTextEl.textContent = `${names.p2} denkt…`;
    } else {
      const tName = snapshot.turn === 1 ? names.p1 : names.p2;
      turnTextEl.textContent = `Aan zet: ${tName}`;
      startTimer();
    }
  }

  function renderScores() {
    root.querySelector('[data-score="p1"]').textContent = String(scores.p1);
    root.querySelector('[data-score="p2"]').textContent = String(scores.p2);
    root.querySelector('[data-score="draws"]').textContent = String(scores.draws);
  }

  return {
    update(snapshot) {
      const prevStatus = currentSnapshot?.status;
      currentSnapshot = snapshot;

      if (snapshot.status === "won" && prevStatus !== "won") {
        if (snapshot.winner === 1) scores.p1 += 1;
        else if (snapshot.winner === 2) scores.p2 += 1;
      } else if (snapshot.status === "draw" && prevStatus !== "draw") {
        scores.draws += 1;
      }

      renderBoard(snapshot);
      renderTurn(snapshot);
      renderScores();
    },

    reset() {
      currentSnapshot = null;
      stopTimer();
      boardEl.querySelectorAll(".cell").forEach((c) => {
        c.classList.remove("disc-1", "disc-2", "win", "last-move");
      });
    },

    destroy() {
      stopTimer();
    },
  };
}
