import { SYMBOLS, BOARD_SIZES } from "./game.js";
import { playTap, playMatch, playWin, isMuted, toggleMute } from "../js/core/sfx.js";

/**
 * Inline SVG icons for all 10 symbols.
 */
const ICONS = {
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L3 14h7v8l10-12h-7V2z"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-2 4-6 6-6 10a6 6 0 0012 0c0-4-4-6-6-10z"/></svg>`,
  diamond: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L2 12l10 10 10-10L12 2z"/></svg>`,
  anchor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="3"/><line x1="12" y1="8" x2="12" y2="21"/><path d="M5 12H2a10 10 0 0020 0h-3"/></svg>`,
  leaf: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg>`,
  rocket: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5s4.5 2 4.5 9c0 2.5-1 4.5-1 4.5H8.5S7.5 14 7.5 11.5c0-7 4.5-9 4.5-9zM9 18h6l1 3H8l1-3z"/></svg>`,
  music: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 109 17V7h6V3h-3z"/></svg>`
};

/**
 * Memory Duel UI renderer.
 */
export function MemoryUI({ root, onFlip, onRestart, onModeChange }) {
  let state = null;
  let mode = "solo"; // solo | hotseat
  let boardSize = "small";
  let playerCount = 1;

  const app = document.createElement("div");
  app.className = "memory-app";
  root.appendChild(app);

  function render() {
    if (!state) return;

    const matchedCount = state.cards.filter(c => c.matchedBy !== null).length;
    const totalPairs = state.cards.length / 2;
    const pairsFound = matchedCount / 2;

    app.innerHTML = `
      <header class="memory-header">
        <div class="hud-row">
          <div class="turn-banner ${state.status !== 'playing' ? 'finished' : ''}">
            ${state.status === 'playing' 
              ? `Speler ${state.turn + 1} aan zet` 
              : state.status === 'won' 
                ? `Speler ${state.winners[0] + 1} wint!` 
                : 'Gelijkspel!'}
          </div>
          <button class="mute-btn" aria-label="Geluid aan/uit">${isMuted() ? '🔇' : '🔊'}</button>
        </div>
        
        <div class="score-row">
          ${Array.from({ length: state.playerCount }, (_, i) => {
            const streak = state.streaks[i];
            const score = state.scores[i];
            const isCurrentTurn = i === state.turn && state.status === 'playing';
            return `
              <div class="score-badge ${isCurrentTurn ? 'active' : ''}">
                <span class="player-name">Speler ${i + 1}</span>
                <span class="score-value">${score}</span>
                ${streak >= 2 ? `<span class="streak-badge">Streak ×${streak}!</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>

        ${state.status === 'playing' && state.bestMoves !== null ? `
          <div class="best-score-badge">
            Beste score: ${state.bestMoves} beurten
            ${state.newRecord ? '<span class="new-record">🎉 Nieuw record!</span>' : ''}
          </div>
        ` : ''}

        <div class="progress-info">
          ${pairsFound}/${totalPairs} paren gevonden
        </div>
      </header>

      <main class="memory-board" data-cols="${BOARD_SIZES[boardSize].cols}">
        ${state.cards.map((card, idx) => {
          const isRevealed = state.revealed.includes(idx);
          const isMatched = card.matchedBy !== null;
          const symbol = SYMBOLS.find(s => s.id === card.symbolId);
          
          return `
            <div class="card ${isRevealed || isMatched ? 'flipped' : ''} ${isMatched ? 'matched' : ''}" 
                 data-index="${idx}"
                 role="button"
                 tabindex="0"
                 aria-label="Kaart ${idx + 1}"
                 style="--player-color: ${isMatched ? ['#3d9a7a', '#6eb5ff', '#f0b45a', '#e8a0bf'][card.matchedBy] : 'transparent'}">
              <div class="card-inner">
                <div class="card-front"></div>
                <div class="card-back" style="color: ${symbol.color}">
                  ${ICONS[symbol.id]}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </main>

      <footer class="memory-footer">
        <div class="controls-row">
          <select class="mode-select" aria-label="Spelmodus">
            <option value="solo" ${mode === 'solo' ? 'selected' : ''}>Solo</option>
            <option value="hotseat-2" ${mode === 'hotseat-2' ? 'selected' : ''}>2 Spelers</option>
            <option value="hotseat-3" ${mode === 'hotseat-3' ? 'selected' : ''}>3 Spelers</option>
            <option value="hotseat-4" ${mode === 'hotseat-4' ? 'selected' : ''}>4 Spelers</option>
          </select>
          
          <select class="board-select" aria-label="Bordgrootte">
            <option value="small" ${boardSize === 'small' ? 'selected' : ''}>4×4 Snel</option>
            <option value="large" ${boardSize === 'large' ? 'selected' : ''}>4×5 Uitdaging</option>
          </select>
          
          <button class="restart-btn">Opnieuw</button>
        </div>

        <details class="rules-toggle">
          <summary>?</summary>
          <div class="rules-content">
            <p><strong>Spelregels:</strong></p>
            <ul>
              <li>Draai twee kaarten per beurt om paren te vinden.</li>
              <li>Bij een match blijf je aan zet en verdien je een punt.</li>
              <li>Bij een mismatch gaat de beurt verder.</li>
              <li>De speler met de meeste paren wint!</li>
            </ul>
          </div>
        </details>
      </footer>
    `;

    // Attach event listeners
    app.querySelectorAll('.card:not(.matched):not(.flipped)').forEach(card => {
      card.addEventListener('click', () => {
        const idx = parseInt(card.dataset.index);
        playTap();
        onFlip(idx);
      });
    });

    app.querySelector('.mute-btn').addEventListener('click', () => {
      toggleMute();
      render();
    });

    app.querySelector('.mode-select').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'solo') {
        mode = 'solo';
        playerCount = 1;
      } else {
        mode = 'hotseat';
        playerCount = parseInt(val.split('-')[1]);
      }
      onModeChange(mode, playerCount, boardSize);
    });

    app.querySelector('.board-select').addEventListener('change', (e) => {
      boardSize = e.target.value;
      onModeChange(mode, playerCount, boardSize);
    });

    app.querySelector('.restart-btn').addEventListener('click', () => {
      playTap();
      onRestart(boardSize, playerCount);
    });
  }

  function update(newState) {
    state = newState;
    render();

    // Play sounds for match/win
    if (state.status === 'won' && state.moves > 0) {
      playWin();
    }
  }

  return { update, render };
}
