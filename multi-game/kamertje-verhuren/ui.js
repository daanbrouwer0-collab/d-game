/**
 * ui.js — Mobile-first DOM renderer & touch controller for Kamertje Verhuren (Dots & Boxes).
 */

import { PLAYER_COLORS } from "./game.js";
import { haptic, isMuted, playDrop, playMatch, playTap, playWin, toggleMute } from "../js/core/sfx.js";

export function KamertjeUI(opts) {
  const {
    root,
    onMove,
    onRestart,
    onConfigure,
    showControls = true,
  } = opts;

  let currentMode = "solo-smart";
  let currentSize = 4;
  let currentPlayers = 2;
  let prevClaimedTotal = 0;
  let prevStatus = "playing";

  root.innerHTML = `
    <div class="kamertje-app">
      <header class="kamertje-header">
        <h1 class="kamertje-title">Kamertje Verhuren</h1>
        <div class="kamertje-header-actions">
          <button type="button" class="kamertje-icon-btn" data-action="rules" aria-label="Spelregels">?</button>
          <button type="button" class="kamertje-icon-btn" data-action="mute" aria-label="Geluid aan/uit">${isMuted() ? "🔇" : "🔊"}</button>
        </div>
      </header>

      <div class="kamertje-rules-panel hidden" data-rules>
        <p>Tik op een stippellijn tussen twee stippen. Maak je een vakje dicht? Dan scoor je een punt én mag je nog een keer!</p>
      </div>

      ${showControls ? `
      <div class="kamertje-selectors">
        <div class="kamertje-pill-row" role="tablist" aria-label="Spelmodus">
          <button type="button" class="k-pill is-active" data-mode="solo-smart">Slimme Bot</button>
          <button type="button" class="k-pill" data-mode="hotseat-2">2 Spelers</button>
          <button type="button" class="k-pill" data-mode="hotseat-3">3 Spelers</button>
          <button type="button" class="k-pill" data-mode="hotseat-4">4 Spelers</button>
        </div>
        <div class="kamertje-pill-row" role="tablist" aria-label="Bordgrootte">
          <button type="button" class="k-pill" data-size="3">3×3 Snel</button>
          <button type="button" class="k-pill is-active" data-size="4">4×4 Standaard</button>
          <button type="button" class="k-pill" data-size="5">5×5 Groot</button>
        </div>
      </div>
      ` : ""}

      <div class="kamertje-status-bar">
        <div class="kamertje-turn-banner" data-turn role="status" aria-live="polite">Jouw beurt</div>
        <div class="kamertje-combo hidden" data-combo></div>
      </div>

      <div class="kamertje-score-pills" data-scores></div>

      <div class="kamertje-board-wrap">
        <div class="kamertje-grid" data-grid aria-label="Kamertje Verhuren bord"></div>
      </div>

      <div class="kamertje-footer">
        <button type="button" class="btn btn-primary kamertje-restart-btn" data-action="restart">Nieuw potje</button>
      </div>
    </div>
  `;

  const gridEl = root.querySelector("[data-grid]");
  const turnEl = root.querySelector("[data-turn]");
  const comboEl = root.querySelector("[data-combo]");
  const scoresEl = root.querySelector("[data-scores]");
  const rulesEl = root.querySelector("[data-rules]");
  const muteBtn = root.querySelector('[data-action="mute"]');

  muteBtn.addEventListener("click", () => {
    const muted = toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
    playTap();
  });

  root.querySelector('[data-action="rules"]').addEventListener("click", () => {
    rulesEl.classList.toggle("hidden");
    playTap();
  });

  root.querySelector('[data-action="restart"]').addEventListener("click", () => {
    playTap();
    onRestart?.();
  });

  root.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-mode");
      root.querySelectorAll("[data-mode]").forEach((b) =>
        b.classList.toggle("is-active", b === btn)
      );
      if (val === "solo-smart") {
        currentMode = "solo-smart";
        currentPlayers = 2;
      } else {
        currentMode = "hotseat";
        currentPlayers = Number(val.split("-")[1]) || 2;
      }
      playTap();
      onConfigure?.({ mode: currentMode, size: currentSize, playerCount: currentPlayers });
    });
  });

  root.querySelectorAll("[data-size]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = Number(btn.getAttribute("data-size"));
      if (!s) return;
      currentSize = s;
      root.querySelectorAll("[data-size]").forEach((b) =>
        b.classList.toggle("is-active", b === btn)
      );
      playTap();
      onConfigure?.({ mode: currentMode, size: currentSize, playerCount: currentPlayers });
    });
  });

  function playerName(idx, mode) {
    if (mode === "solo-smart") return idx === 0 ? "Jij" : "Bot";
    return `Speler ${idx + 1}`;
  }

  function playerShort(idx, mode) {
    if (mode === "solo-smart") return idx === 0 ? "J" : "B";
    return `S${idx + 1}`;
  }

  function renderBoard(snapshot) {
    const size = snapshot.size;
    const cols = size * 2 + 1;
    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = Array.from({ length: cols }, (_, i) =>
      i % 2 === 0 ? "14px" : "1fr"
    ).join(" ");
    gridEl.style.gridTemplateRows = Array.from({ length: cols }, (_, i) =>
      i % 2 === 0 ? "14px" : "1fr"
    ).join(" ");

    const last = snapshot.lastEdge;
    const lastBoxes = new Set(snapshot.lastClaimedBoxes || []);

    for (let gr = 0; gr < cols; gr++) {
      for (let gc = 0; gc < cols; gc++) {
        const isDotRow = gr % 2 === 0;
        const isDotCol = gc % 2 === 0;

        if (isDotRow && isDotCol) {
          const dot = document.createElement("div");
          dot.className = "k-dot";
          gridEl.appendChild(dot);
        } else if (isDotRow && !isDotCol) {
          const r = gr / 2;
          const c = (gc - 1) / 2;
          const idx = r * size + c;
          const owner = snapshot.hEdges[idx];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "k-edge k-edge-h";
          btn.setAttribute("aria-label", `Horizontale lijn ${r + 1},${c + 1}`);
          if (owner !== null) {
            btn.classList.add("is-claimed");
            btn.style.setProperty("--edge-color", PLAYER_COLORS[owner]);
            btn.disabled = true;
          }
          if (last && last.kind === "h" && last.index === idx) {
            btn.classList.add("is-last");
          }
          btn.addEventListener("click", () => {
            if (snapshot.status !== "playing" || snapshot.botThinking || owner !== null) return;
            haptic(10);
            playDrop();
            onMove?.("h", idx);
          });
          gridEl.appendChild(btn);
        } else if (!isDotRow && isDotCol) {
          const r = (gr - 1) / 2;
          const c = gc / 2;
          const idx = r * (size + 1) + c;
          const owner = snapshot.vEdges[idx];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "k-edge k-edge-v";
          btn.setAttribute("aria-label", `Verticale lijn ${r + 1},${c + 1}`);
          if (owner !== null) {
            btn.classList.add("is-claimed");
            btn.style.setProperty("--edge-color", PLAYER_COLORS[owner]);
            btn.disabled = true;
          }
          if (last && last.kind === "v" && last.index === idx) {
            btn.classList.add("is-last");
          }
          btn.addEventListener("click", () => {
            if (snapshot.status !== "playing" || snapshot.botThinking || owner !== null) return;
            haptic(10);
            playDrop();
            onMove?.("v", idx);
          });
          gridEl.appendChild(btn);
        } else {
          const r = (gr - 1) / 2;
          const c = (gc - 1) / 2;
          const boxIdx = r * size + c;
          const owner = snapshot.boxes[boxIdx];
          const box = document.createElement("div");
          box.className = "k-box";
          if (owner !== null) {
            box.classList.add("is-claimed");
            if (lastBoxes.has(boxIdx)) box.classList.add("is-fresh");
            box.style.setProperty("--box-color", PLAYER_COLORS[owner]);
            box.textContent = playerShort(owner, snapshot.mode || currentMode);
          }
          gridEl.appendChild(box);
        }
      }
    }
  }

  function renderHUD(snapshot) {
    const mode = snapshot.mode || currentMode;
    const claimedTotal = snapshot.boxes.filter((b) => b !== null).length;

    if (claimedTotal > prevClaimedTotal && snapshot.status === "playing") {
      playMatch();
      haptic(18);
    }
    if (snapshot.status === "won" && prevStatus !== "won") {
      playWin();
      haptic(30);
    }
    prevClaimedTotal = claimedTotal;
    prevStatus = snapshot.status;

    if (snapshot.status === "playing") {
      if (snapshot.botThinking) {
        turnEl.textContent = "Slimme Bot denkt…";
      } else {
        turnEl.textContent = `Aan zet: ${playerName(snapshot.turn, mode)}`;
      }
      turnEl.style.borderColor = PLAYER_COLORS[snapshot.turn];
    } else if (snapshot.status === "won") {
      const names = snapshot.winners.map((w) => playerName(w, mode)).join(" & ");
      turnEl.textContent = `${names} wint!`;
      turnEl.style.borderColor = PLAYER_COLORS[snapshot.winners[0]] || "var(--accent)";
    } else {
      turnEl.textContent = "Gelijkspel!";
      turnEl.style.borderColor = "var(--accent)";
    }

    if (snapshot.comboCount > 0 && snapshot.status === "playing") {
      comboEl.textContent = `Combo ×${snapshot.comboCount}! Nog een keer!`;
      comboEl.classList.remove("hidden");
    } else {
      comboEl.classList.add("hidden");
    }

    scoresEl.innerHTML = "";
    for (let i = 0; i < snapshot.playerCount; i++) {
      const pill = document.createElement("div");
      pill.className = "k-score-pill";
      if (i === snapshot.turn && snapshot.status === "playing") {
        pill.classList.add("is-active");
      }
      pill.style.setProperty("--p-color", PLAYER_COLORS[i]);
      pill.innerHTML = `<span class="k-score-name">${playerName(i, mode)}</span><strong class="k-score-val">${snapshot.scores[i]}</strong>`;
      scoresEl.appendChild(pill);
    }
  }

  return {
    update(snapshot) {
      renderBoard(snapshot);
      renderHUD(snapshot);
    },
    reset() {
      prevClaimedTotal = 0;
      prevStatus = "playing";
    },
  };
}
