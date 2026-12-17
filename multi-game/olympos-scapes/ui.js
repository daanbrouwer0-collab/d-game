// multi-game/olympos-scapes/ui.js
// Olympos Scapes — Main UI controller integrating all game modules.

import {
  GEMS, POWERUPS, OBSTACLES, STYLES, LANDMARKS, CHAPTERS,
  RENOVATION_TASKS, BOOSTERS, DELPHIC_MAXIMS, TEMPLE_STAGES,
  getGem, getLandmark, getStyle, getTask, getChapter, getBooster, getTempleStage,
  SANCTUARY_REGIONS, SANCTUARY_PLOTS, BUILDABLE_STRUCTURES, getPlot, getStructure
} from './mythology.js';

import {
  createBoard, findValidMoves, findHint, canSwap, applySwap,
  checkGoalsComplete, calculateStars, calculateCoins, useBooster, activatePowerUpAt
} from './match3.js';

import { LEVELS, getLevel } from './levels.js';

import {
  STORAGE_KEY, createInitialProgress, loadProgress, saveProgress,
  recordLevelWin, recordLevelLoss, refillLives, getAvailableTasks,
  canCompleteTask, completeTask, setLandmarkStyle, buyBooster,
  consumeBooster, getSanctuaryCompletionPct, claimDailyBlessing,
  canBuildTempleStage, buildNextTempleStage, setTempleStyle,
  getUnplacedStructures, placeStructureOnPlot, upgradePlotStructure,
  setPlotStyle, movePlotStructure, getSanctuaryWorldProgress
} from './sanctuary.js';

import { createAudio } from './audio.js';
import { createBoardRenderer } from './board-renderer.js';
import { createSanctuaryRenderer } from './sanctuary-renderer.js';

/**
 * Mount the Olympos Scapes UI into the given root element.
 * @param {{ root: HTMLElement }} opts
 */

// Helper functions for mentor portrait and dialogue
function getMentorPortrait(progress) {
  const tasks = getAvailableTasks(progress);
  if (tasks.length > 0) {
    const task = tasks[0];
    return task.mentor === 'athena' ? './assets/mentor-athena.jpg' : './assets/mentor-daedalus.jpg';
  }
  // Default to Daedalus for chapter 1, Athena for later
  const pct = getSanctuaryCompletionPct(progress);
  return pct >= 30 ? './assets/mentor-athena.jpg' : './assets/mentor-daedalus.jpg';
}

function getMentorName(progress) {
  const tasks = getAvailableTasks(progress);
  if (tasks.length > 0) {
    return tasks[0].mentor === 'athena' ? 'Athena' : 'Daedalus';
  }
  const pct = getSanctuaryCompletionPct(progress);
  return pct >= 30 ? 'Athena' : 'Daedalus';
}

function getMentorDialogue(progress) {
  const wp = getSanctuaryWorldProgress(progress);
  if (wp.builtStages === 0) {
    return 'Sleep langs de kust & tik om te bouwen!';
  }
  if (wp.pct >= 100) {
    return 'Je hele eiland en haven stralen!';
  }
  return `${wp.builtStages}/${wp.totalStages} stappen — tik op een plek!`;
}

function getCurrentChapterNum(progress) {
  const tasks = getAvailableTasks(progress);
  if (tasks.length > 0) return tasks[0].chapter;
  return CHAPTERS[CHAPTERS.length - 1]?.id || 3;
}

function getTaskProgressPct(progress) {
  const total = RENOVATION_TASKS.length || 12;
  const done = (progress.completedTasks || []).length;
  return Math.min(100, Math.round((done / total) * 100));
}

export function OlymposScapesUI({ root }) {
  // ─── State ──────────────────────────────────────────────────────────────
  let progress = loadProgress(localStorage) || createInitialProgress();
  let audio = createAudio();
  let currentView = 'sanctuary'; // 'sanctuary' | 'puzzle'
  let currentLevelId = null;
  let boardState = null;
  let boardRenderer = null;
  let sanctuaryRenderer = null;
  let selectedCell = null;
  let armedBooster = null;
  let activeHint = null;
  let previewStyle = null;
  let previewTempleStyle = null;
  let hintTimer = null;
  let animFrame = null;
  
  // Drag state for Gardenscapes-style touch interaction
  let dragStart = null;      // { row, col, clientX, clientY }
  let liveDrag = null;       // { r1, c1, r2, c2, progress }

  // ─── DOM Setup ──────────────────────────────────────────────────────────
  root.innerHTML = `
    <div class="os-app" data-view="${currentView}">
      <!-- Top Resource Bar -->
      <header class="os-topbar">
        <h1 class="os-title">Olympos Scapes</h1>
        <div class="os-resources">
          <div class="os-resource">
            <span class="os-resource-icon">⭐</span>
            <span class="os-resource-value" data-res="stars">${progress.stars}</span>
          </div>
          <div class="os-resource">
            <span class="os-resource-icon">🪙</span>
            <span class="os-resource-value" data-res="coins">${progress.coins}</span>
          </div>
          <div class="os-resource">
            <span class="os-resource-icon">❤️</span>
            <span class="os-resource-value" data-res="lives">${progress.lives}/${progress.maxLives}</span>
          </div>
          <button type="button" class="os-mute-btn" data-action="toggle-mute">
            ${audio.isMuted() ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      <!-- Sanctuary View -->
      <section class="os-view is-active" data-view-panel="sanctuary">
        <div class="os-sanctuary-canvas-wrap">
          <canvas class="os-sanctuary-canvas"></canvas>
          
          <!-- Daedalus Mini-Banner overlay at top -->
          <div class="os-sanctuary-hud-top">
            <img class="os-hud-portrait" src="${getMentorPortrait(progress)}" alt="${getMentorName(progress)}" />
            <div class="os-hud-text">${getMentorDialogue(progress)}</div>
            <div class="os-hud-progress">${getSanctuaryWorldProgress(progress).pct}%</div>
          </div>

          <!-- Pan Edge Chevrons -->
          <button type="button" class="os-pan-arrow is-hidden" data-pan-dir="left" aria-label="Naar links">‹</button>
          <button type="button" class="os-pan-arrow" data-pan-dir="right" aria-label="Naar rechts">›</button>
          
          <!-- Region Quick-Jump Pills overlay at bottom -->
          <div class="os-region-pills">
            ${SANCTUARY_REGIONS.map(r => `
              <button type="button" class="os-region-pill${r.id === 'courtyard' ? ' is-active' : ''}" data-region="${r.id}">
                ${r.icon} ${r.name}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="os-action-bar">
          <button type="button" class="os-btn os-btn-secondary" data-action="open-build-overview">
            🏗️ Bouwen
          </button>
          <button type="button" class="os-btn os-btn-secondary" data-action="open-shop">
            🛍️ Winkel
          </button>
          <button type="button" class="os-btn os-btn-primary" data-action="play-level">
            ▶ Level ${progress.currentLevel}
          </button>
        </div>
      </section>

      <!-- Puzzle View -->
      <section class="os-view" data-view-panel="puzzle">
        <div class="os-puzzle-header">
          <button type="button" class="os-back-btn" data-action="back-to-sanctuary">← Heiligdom</button>
          <div class="os-level-title"></div>
          <div class="os-moves-badge" data-res="moves">0</div>
        </div>

        <div class="os-goals-bar"></div>

        <div class="os-board-wrap">
          <canvas class="os-board-canvas"></canvas>
        </div>

        <div class="os-booster-bar">
          ${BOOSTERS.map(b => `
            <button type="button" class="os-booster-btn" data-booster="${b.id}">
              <span class="os-booster-icon">${b.icon}</span>
              <span class="os-booster-count" data-booster-count="${b.id}">${progress.boosters[b.id] || 0}</span>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Modal Container -->
      <div class="os-modal-overlay" hidden></div>
    </div>
  `;

  const appEl = root.querySelector('.os-app');
  const sanctuaryCanvas = root.querySelector('.os-sanctuary-canvas');
  const boardCanvas = root.querySelector('.os-board-canvas');
  const modalOverlay = root.querySelector('.os-modal-overlay');

  // ─── Renderers ──────────────────────────────────────────────────────────
  sanctuaryRenderer = createSanctuaryRenderer(sanctuaryCanvas);
  boardRenderer = createBoardRenderer(boardCanvas);

  // Start camera centered on courtyard region
  setTimeout(() => {
    sanctuaryRenderer.scrollToRegion('courtyard');
  }, 150);

  // ─── Sanctuary Panoramic Panning State ──────────────────────────────────
  let sanctuaryDragStart = null;
  let sanctuaryTotalDrag = 0;
  let sanctuaryVelocity = 0;
  let inertiaFrame = null;
  let lastActiveRegion = null;

  function syncRegionPills() {
    const cam = sanctuaryRenderer.getCamera();
    if (!cam.worldScale || !cam.width) return;
    const centerWorldX = (cam.scrollX + cam.width * 0.5) / cam.worldScale;
    
    // Update Pan Arrows visibility based on scroll edges
    const leftArrow = root.querySelector('.os-pan-arrow[data-pan-dir="left"]');
    const rightArrow = root.querySelector('.os-pan-arrow[data-pan-dir="right"]');
    if (leftArrow) leftArrow.classList.toggle('is-hidden', cam.scrollX <= 6);
    if (rightArrow) rightArrow.classList.toggle('is-hidden', cam.scrollX >= cam.maxScrollX - 6);

    let activeRegion = 'courtyard';
    if (centerWorldX < 460) {
      activeRegion = 'harbor';
    } else if (centerWorldX >= 860) {
      activeRegion = 'acropolis';
    }
    
    if (activeRegion === lastActiveRegion) return;
    lastActiveRegion = activeRegion;
    root.querySelectorAll('.os-region-pill').forEach(p => {
      p.classList.toggle('is-active', p.getAttribute('data-region') === activeRegion);
    });
  }

  // ─── Sanctuary Rendering Loop ───────────────────────────────────────────
  function renderSanctuary() {
    sanctuaryRenderer.draw(progress, { previewStyle, previewTempleStyle });
    syncRegionPills();
    animFrame = requestAnimationFrame(renderSanctuary);
  }
  renderSanctuary();

  // ─── Update Resource Bar & Sanctuary Chrome ─────────────────────────────
  function updateSanctuaryChrome() {
    const worldProgress = getSanctuaryWorldProgress(progress);
    
    // Update HUD progress chip
    const hudProgress = root.querySelector('.os-hud-progress');
    if (hudProgress) hudProgress.textContent = `${worldProgress.pct}%`;
    
    // Update HUD portrait and dialogue
    const hudPortrait = root.querySelector('.os-hud-portrait');
    if (hudPortrait) {
      hudPortrait.src = getMentorPortrait(progress);
      hudPortrait.alt = getMentorName(progress);
    }
    const hudText = root.querySelector('.os-hud-text');
    if (hudText) hudText.textContent = getMentorDialogue(progress);

    const playBtn = root.querySelector('[data-action="play-level"]');
    if (playBtn) playBtn.textContent = `▶ Level ${progress.currentLevel}`;
  }

  function updateResources() {
    root.querySelector('[data-res="stars"]').textContent = progress.stars;
    root.querySelector('[data-res="coins"]').textContent = progress.coins;
    root.querySelector('[data-res="lives"]').textContent = `${progress.lives}/${progress.maxLives}`;
    updateSanctuaryChrome();
  }
  updateSanctuaryChrome();

  // ─── Switch View ────────────────────────────────────────────────────────
  function switchView(view) {
    currentView = view;
    appEl.setAttribute('data-view', view);

    root.querySelectorAll('.os-view').forEach(el => {
      el.classList.toggle('is-active', el.getAttribute('data-view-panel') === view);
    });

    if (view === 'sanctuary') {
      cancelAnimationFrame(animFrame);
      renderSanctuary();
    } else if (view === 'puzzle' && boardState) {
      startBoardLoop();
    }
  }

  // ─── Start Level ────────────────────────────────────────────────────────
  function startLevel(levelId) {
    const level = getLevel(levelId);
    if (!level) return;

    currentLevelId = levelId;
    boardState = createBoard(level, { seed: 100 + levelId });
    selectedCell = null;
    armedBooster = null;

    // Update UI
    root.querySelector('.os-level-title').textContent = level.title;
    updateMovesBadge();
    updateGoalsBar();
    updateBoosterCounts();

    switchView('puzzle');
    boardRenderer.resize();
    boardRenderer.playSteps([]); // Clear any running animations cleanly
    startBoardLoop();
  }

  // ─── Board Render Loop ──────────────────────────────────────────────────
  function startBoardLoop() {
    if (animFrame) cancelAnimationFrame(animFrame);

    function loop() {
      if (!boardState || currentView !== 'puzzle') return;
      boardRenderer.draw(boardState, {
        selected: selectedCell,
        activeBooster: armedBooster,
        hint: activeHint,
        drag: liveDrag,
      });
      animFrame = requestAnimationFrame(loop);
    }
    loop();
  }

  // ─── Update Moves Badge ─────────────────────────────────────────────────
  function updateMovesBadge() {
    if (!boardState) return;
    root.querySelector('[data-res="moves"]').textContent = boardState.movesLeft;
  }

  // ─── Update Goals Bar ───────────────────────────────────────────────────
  function updateGoalsBar() {
    if (!boardState) return;
    const goalsBar = root.querySelector('.os-goals-bar');
    goalsBar.innerHTML = boardState.goals.map((goal, i) => {
      const done = boardState.progress[i] >= goal.count;
      
      let iconHtml = '🎯';
      if (goal.kind === 'gem') {
        const sprite = getGem(goal.gem)?.sprite;
        iconHtml = sprite ? `<img class="os-goal-icon-img" src="${sprite}" alt="${goal.gem}" />` : (getGem(goal.gem)?.symbol || '💎');
      } else if (goal.kind === 'crate') {
        iconHtml = `<img class="os-goal-icon-img" src="./assets/obs-crate.png" alt="crate" />`;
      } else if (goal.kind === 'vines') {
        iconHtml = '🌿';
      } else if (goal.kind === 'marble_floor') {
        // Golden marble tile SVG swatch for cohesive goal pills
        iconHtml = `<svg class="os-goal-icon-img" viewBox="0 0 24 24" width="22" height="22">
          <rect x="3" y="3" width="18" height="18" rx="2" fill="#ffe49c" stroke="#cfa036" stroke-width="2"/>
          <path d="M7 7 L17 7 M7 12 L17 12 M7 17 L17 17" stroke="#b8860b" stroke-width="1.5" opacity="0.6"/>
        </svg>`;
      } else if (goal.kind === 'relic') {
        iconHtml = `<img class="os-goal-icon-img" src="./assets/obs-relic.png" alt="relic" />`;
      }

      return `<div class="os-goal-pill${done ? ' is-complete' : ''}">
        <span>${iconHtml}</span>
        <span>${boardState.progress[i]}/${goal.count}</span>
      </div>`;
    }).join('');
  }

  // ─── Update Booster Counts ──────────────────────────────────────────────
  function updateBoosterCounts() {
    BOOSTERS.forEach(b => {
      const el = root.querySelector(`[data-booster-count="${b.id}"]`);
      if (el) el.textContent = progress.boosters[b.id] || 0;
    });
  }

  // ─── Handle Board Interaction (Gardenscapes-style touch drag) ──────────
  
  boardCanvas.addEventListener('pointerdown', (e) => {
    if (!boardState || boardState.status !== 'playing') return;
    if (boardRenderer.isAnimating()) return; // Don't start drag while animating
    
    e.preventDefault();
    
    const hit = boardRenderer.hitTest(e.clientX, e.clientY);
    if (!hit) return;

    // If hammer armed, use it immediately
    if (armedBooster === 'hammer') {
      useHammerAt(hit.row, hit.col);
      return;
    }

    // Capture pointer for smooth drag
    boardCanvas.setPointerCapture?.(e.pointerId);
    
    // Record drag start position
    dragStart = { 
      row: hit.row, 
      col: hit.col, 
      clientX: e.clientX, 
      clientY: e.clientY 
    };
    
    resetHintTimer();
  });

  boardCanvas.addEventListener('pointermove', (e) => {
    if (!boardState || !dragStart) return;
    
    const dx = e.clientX - dragStart.clientX;
    const dy = e.clientY - dragStart.clientY;
    const dist = Math.hypot(dx, dy);
    
    // Once moved >= 6px, lock dominant axis and start live drag
    if (dist >= 6) {
      const cellSize = boardRenderer.getCellSize();
      
      // Lock to horizontal or vertical based on dominant axis
      let r2 = dragStart.row;
      let c2 = dragStart.col;
      
      if (Math.abs(dx) >= Math.abs(dy)) {
        // Horizontal - move left or right
        c2 += dx > 0 ? 1 : -1;
      } else {
        // Vertical - move up or down  
        r2 += dy > 0 ? 1 : -1;
      }
      
      // Check if target is in bounds and movable
      if (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8) {
        const axisDelta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
        const progress = Math.min(1, Math.abs(axisDelta) / cellSize);
        
        liveDrag = { 
          r1: dragStart.row, 
          c1: dragStart.col, 
          r2, 
          c2, 
          progress 
        };
        
        // Trigger swap immediately when progress >= 0.35
        if (progress >= 0.35) {
          executeSwap(dragStart.row, dragStart.col, r2, c2, progress);
          dragStart = null;
          liveDrag = null;
        }
      }
    }
  });

  boardCanvas.addEventListener('pointerup', (e) => {
    if (!boardState) return;
    
    // If we had a live drag with sufficient progress, complete the swap
    if (liveDrag && liveDrag.progress >= 0.22) {
      executeSwap(liveDrag.r1, liveDrag.c1, liveDrag.r2, liveDrag.c2, liveDrag.progress);
    } else if (dragStart) {
      // Clean tap - handle selection/powerup activation
      const hit = boardRenderer.hitTest(e.clientX, e.clientY);
      if (hit) {
        handleTap(hit.row, hit.col);
      }
    }
    
    dragStart = null;
    liveDrag = null;
  });

  boardCanvas.addEventListener('pointercancel', () => {
    dragStart = null;
    liveDrag = null;
  });

  // ─── Execute Swap with Animation Timeline ──────────────────────────────
  function executeSwap(r1, c1, r2, c2, startProgress = 0) {
    if (!boardState || boardState.status !== 'playing') return;
    
    const result = applySwap(boardState, r1, c1, r2, c2);
    
    if (!result.ok && result.reason === 'invalid_swap') {
      // Invalid swap - play wobble sound and animate bounce-back
      audio.playInvalidSwap();
      boardRenderer.playSteps(result.steps);
      return;
    }
    
    if (!result.ok) return;
    
    // Valid swap - decrement moves immediately (like Gardenscapes!)
    updateMovesBadge();
    audio.playSwap();
    
    // Animate all steps with goal updates (no falling/cascade sound spam)
    boardRenderer.playSteps(result.steps, {
      onStepStart: (step) => {
        if (step.phase === 'fall') return;
        if (step.phase === 'pop') {
          if ((step.combo || 1) === 1) {
            audio.playMatch(1);
          }
          updateGoalsBar();
        } else if (step.events) {
          playEventSounds(step.events);
        }
      },
      onComplete: () => {
        // Check win/loss after all animations complete
        if (boardState.status === 'won') {
          setTimeout(() => showVictoryModal(), 300);
        } else if (boardState.status === 'lost') {
          setTimeout(() => showLoseModal(), 300);
        }
      }
    });
  }

  // ─── Handle Tap for Selection & Powerup Activation ─────────────────────
  function handleTap(row, col) {
    const cell = boardState.grid[row][col];
    
    // Double-tap powerup activation
    if (selectedCell && selectedCell.row === row && selectedCell.col === col && cell.powerup) {
      executePowerUpTap(row, col);
      selectedCell = null;
      return;
    }
    
    // Adjacent tap - try swap
    if (selectedCell) {
      const dr = Math.abs(selectedCell.row - row);
      const dc = Math.abs(selectedCell.col - col);
      if (dr + dc === 1) {
        executeSwap(selectedCell.row, selectedCell.col, row, col, 0);
        selectedCell = null;
        return;
      }
    }
    
    // Otherwise select this cell
    selectedCell = { row, col };
  }

  // ─── Execute Powerup Tap Activation ────────────────────────────────────
  function executePowerUpTap(row, col) {
    if (!boardState || boardState.status !== 'playing') return;
    
    const result = activatePowerUpAt(boardState, row, col);
    if (!result.ok) return;
    
    updateMovesBadge();
    
    // Animate powerup activation steps (no falling/cascade sound spam)
    boardRenderer.playSteps(result.steps, {
      onStepStart: (step) => {
        if (step.phase === 'fall') return;
        if (step.phase === 'pop') {
          if ((step.combo || 1) === 1) {
            audio.playMatch(1);
          }
          updateGoalsBar();
        } else if (step.events) {
          playEventSounds(step.events);
        }
      },
      onComplete: () => {
        if (boardState.status === 'won') {
          setTimeout(() => showVictoryModal(), 300);
        } else if (boardState.status === 'lost') {
          setTimeout(() => showLoseModal(), 300);
        }
      }
    });
  }

  // ─── Play Event Sounds ──────────────────────────────────────────────────
  function playEventSounds(events) {
    for (const ev of events) {
      if (ev.type === 'spawn_powerup') audio.playPowerup(ev.powerup);
      else if (ev.type === 'obstacle_hit') audio.playObstacleBreak();
    }
  }

  // ─── Use Hammer Booster ─────────────────────────────────────────────────
  function useHammerAt(row, col) {
    if (!boardState || boardState.status !== 'playing') return;
    if ((progress.boosters.hammer || 0) <= 0) return;

    const result = useBooster(boardState, 'hammer', { row, col });
    if (!result.ok) return;

    const consumed = consumeBooster(progress, 'hammer');
    if (consumed.ok) progress = consumed.progress;
    saveProgress(progress, localStorage);
    armedBooster = null;
    activeHint = null;
    root.querySelectorAll('.os-booster-btn').forEach(b => b.classList.remove('is-armed'));
    updateResources();
    updateGoalsBar();
    updateBoosterCounts();

    // Animate hammer steps (no falling/cascade sound spam)
    boardRenderer.playSteps(result.steps, {
      onStepStart: (step) => {
        if (step.phase === 'fall') return;
        if (step.phase === 'pop') {
          if ((step.combo || 1) === 1) {
            audio.playMatch(1);
          }
          updateGoalsBar();
        } else if (step.events) {
          playEventSounds(step.events);
        }
      },
      onComplete: () => {
        if (boardState.status === 'won') {
          setTimeout(() => showVictoryModal(), 300);
        }
      }
    });
  }

  // ─── Hint Timer ─────────────────────────────────────────────────────────
  function resetHintTimer() {
    activeHint = null;
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      if (!boardState || boardState.status !== 'playing') return;
      activeHint = findHint(boardState);
    }, 4000);
  }

  // ─── Show Victory Modal ─────────────────────────────────────────────────
  function showVictoryModal() {
    const stars = calculateStars(boardState);
    const coins = calculateCoins(boardState);

    // Record win
    const result = recordLevelWin(progress, currentLevelId, stars, coins);
    progress = result.progress;
    saveProgress(progress, localStorage);
    updateResources();

    audio.playWin();

    const maxim = DELPHIC_MAXIMS[Math.floor(Math.random() * DELPHIC_MAXIMS.length)];

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">Overwinning!</h2>
        <div class="os-modal-body">
          <div class="os-result-stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
          <div class="os-result-coins">+${coins} 🪙</div>
          <div class="os-delphic-maxim">"${maxim}"</div>
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-sanctuary">
            🏛️ Naar Heiligdom
          </button>
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-next-level">
            ▶ Volgend Level
          </button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;
  }

  // ─── Show Lose Modal ────────────────────────────────────────────────────
  function showLoseModal() {
    progress = recordLevelLoss(progress);
    saveProgress(progress, localStorage);
    updateResources();

    audio.playLose();

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">Geen Zetten Meer</h2>
        <div class="os-modal-body">
          <p>Probeer het opnieuw of keer terug naar het heiligdom.</p>
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-sanctuary">
            🏛️ Naar Heiligdom
          </button>
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-retry">
            🔄 Opnieuw
          </button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;
  }

  // ─── Show Tasks Modal ───────────────────────────────────────────────────
  function showTasksModal() {
    const tasks = getAvailableTasks(progress);
    if (tasks.length === 0) {
      modalOverlay.innerHTML = `
        <div class="os-modal">
          <h2 class="os-modal-title">Taken</h2>
          <div class="os-modal-body">
            <p>Alle taken zijn voltooid. Speel levels om sterren te verdienen!</p>
          </div>
          <div class="os-modal-actions">
            <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-close">Sluiten</button>
          </div>
        </div>
      `;
      modalOverlay.hidden = false;
      return;
    }

    const task = tasks[0];
    const landmark = getLandmark(task.landmarkId);
    const mentorName = task.mentor === 'daedalus' ? 'Daedalus' : 'Athena';
    const canDo = canCompleteTask(progress, task.id);

    let styleButtons = '';
    if (task.grantsChoice) {
      // Default to doric_gold for initial selection
      const defaultStyle = 'doric_gold';
      styleButtons = `
        <div class="os-style-picker">
          ${STYLES.map(s => `
            <button type="button" class="os-style-btn${s.id === defaultStyle ? ' is-selected' : ''}" data-style="${s.id}">
              <div class="os-style-swatch" style="background: ${s.color}"></div>
              <div>${s.name}</div>
            </button>
          `).join('')}
        </div>
      `;
    }

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">Herstel Taak</h2>
        <div class="os-modal-body">
          <div class="os-task-card">
            <div class="os-task-title">${task.title}</div>
            <div class="os-task-meta">
              <span>⭐ ${task.costStars} ${task.costStars === 1 ? 'ster' : 'sterren'}</span>
              <span>🪙 ${task.rewardCoins} drachmen</span>
            </div>
            <div class="os-task-dialogue">${task.dialogueBefore}</div>
            ${styleButtons}
          </div>
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Annuleren</button>
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="complete-task" data-task-id="${task.id}" ${canDo ? '' : 'disabled'}>
            ✨ Herbouw!
          </button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;

    // Style selection handler with live preview on sanctuary
    let selectedStyle = task.grantsChoice ? 'doric_gold' : null;
    if (task.grantsChoice) {
      previewStyle = { landmarkId: task.landmarkId, styleId: selectedStyle };
    }
    modalOverlay.querySelectorAll('.os-style-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modalOverlay.querySelectorAll('.os-style-btn').forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        selectedStyle = btn.getAttribute('data-style');
        previewStyle = { landmarkId: task.landmarkId, styleId: selectedStyle };
      });
    });

    // Complete task handler
    const completeBtn = modalOverlay.querySelector('[data-action="complete-task"]');
    if (completeBtn) {
      completeBtn.addEventListener('click', () => {
        const result = completeTask(progress, task.id, selectedStyle);
        if (result.ok) {
          progress = result.progress;
          previewStyle = null;
          saveProgress(progress, localStorage);
          updateResources();

          // Trigger restore burst and sound
          sanctuaryRenderer.triggerRestoreBurst(task.landmarkId);
          audio.playRestore();

          modalOverlay.hidden = true;
        }
      });
    }
  }

  // ─── Show Temple Modal ──────────────────────────────────────────────────
  function showTempleModal() {
    const currentStage = progress.templeStage || 0;
    const canBuild = canBuildTempleStage(progress);
    const nextStageObj = canBuild.nextStage;

    let stepsHtml = `
      <div class="os-temple-steps">
        ${[1, 2, 3, 4].map(s => {
          const isDone = currentStage >= s;
          const isCurrent = currentStage + 1 === s && canBuild.ok;
          let icon = '❓';
          if (s === 1) icon = '🧱';
          else if (s === 2) icon = '🏛️';
          else if (s === 3) icon = '📐';
          else if (s === 4) icon = '⚡';

          return `
            <div class="os-temple-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}">
              <div class="os-temple-step-icon">${isDone ? '✓' : icon}</div>
              <div class="os-temple-step-label">${s === 1 ? 'Fundament' : s === 2 ? 'Zuilen' : s === 3 ? 'Dak' : 'Zeus'}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    let mentorHtml = '';
    let actionHtml = '';

    if (currentStage < 4) {
      const stageDef = TEMPLE_STAGES[currentStage]; // 0-indexed array for next stage
      const mentorName = stageDef.mentor === 'daedalus' ? 'Daedalus' : 'Athena';
      const mentorImg = stageDef.mentor === 'daedalus' ? './assets/mentor-daedalus.jpg' : './assets/mentor-athena.jpg';

      mentorHtml = `
        <div class="os-mentor-banner" style="margin-bottom: 1rem;">
          <img class="os-mentor-portrait" src="${mentorImg}" alt="${mentorName}" />
          <div class="os-mentor-content">
            <div class="os-mentor-name">${mentorName}</div>
            <div class="os-mentor-dialogue">${stageDef.description}</div>
          </div>
        </div>
      `;

      let styleHtml = '';
      if (stageDef.grantsChoice) {
        styleHtml = `
          <div class="os-style-picker" style="margin-top: 1rem;">
            ${STYLES.map(s => `
              <button type="button" class="os-style-btn${s.id === (progress.templeStyle || 'doric_gold') ? ' is-selected' : ''}" data-temple-style="${s.id}">
                <div class="os-style-swatch" style="background: ${s.color}"></div>
                <div>${s.name}</div>
              </button>
            `).join('')}
          </div>
        `;
      }

      actionHtml = `
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Annuleren</button>
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="build-temple-stage" ${canBuild.ok ? '' : 'disabled'}>
            🏛️ Bouw Stap ${currentStage + 1}! (${stageDef.costStars} ⭐)
          </button>
        </div>
        ${styleHtml}
      `;
    } else {
      mentorHtml = `<p style="text-align: center; font-weight: bold; color: var(--os-gold-dark);">De tempel van Zeus staat klaar in al zijn glorie!</p>`;
      
      let selectedStyle = progress.templeStyle || 'doric_gold';
      actionHtml = `
        <div class="os-style-picker" style="margin-top: 1rem;">
          ${STYLES.map(s => `
            <button type="button" class="os-style-btn${s.id === selectedStyle ? ' is-selected' : ''}" data-temple-style="${s.id}">
              <div class="os-style-swatch" style="background: ${s.color}"></div>
              <div>${s.name}</div>
            </button>
          `).join('')}
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-close">Sluiten</button>
        </div>
      `;
    }

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">🏛️ Tempel Bouwen</h2>
        <div class="os-modal-body">
          ${stepsHtml}
          ${mentorHtml}
          ${actionHtml}
        </div>
      </div>
    `;
    modalOverlay.hidden = false;

    // Live preview for style selection
    modalOverlay.querySelectorAll('[data-temple-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        modalOverlay.querySelectorAll('[data-temple-style]').forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        const styleId = btn.getAttribute('data-temple-style');
        
        if (currentStage >= 4) {
          // Apply restyle immediately
          const res = setTempleStyle(progress, styleId);
          if (res.ok) {
            progress = res.progress;
            saveProgress(progress, localStorage);
            previewTempleStyle = null;
            updateResources();
          }
        } else {
          // Just preview
          previewTempleStyle = styleId;
        }
      });
    });

    // Build button handler
    const buildBtn = modalOverlay.querySelector('[data-action="build-temple-stage"]');
    if (buildBtn) {
      let selectedStyle = progress.templeStyle || 'doric_gold';
      
      // Track style selection for next stage
      modalOverlay.querySelectorAll('[data-temple-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedStyle = btn.getAttribute('data-temple-style');
        });
      });

      buildBtn.addEventListener('click', () => {
        const res = buildNextTempleStage(progress, selectedStyle);
        if (res.ok) {
          progress = res.progress;
          saveProgress(progress, localStorage);
          previewTempleStyle = null;
          
          sanctuaryRenderer.triggerRestoreBurst('temple');
          audio.playTempleBuild(res.stageBuilt);
          
          modalOverlay.hidden = true;
          updateResources();
        }
      });
    }
  }

  // ─── Show Shop Modal ────────────────────────────────────────────────────
  function showShopModal() {
    const dailyAvailable = claimDailyBlessing(progress).ok;

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">Winkel</h2>
        <div class="os-modal-body">
          <div class="os-shop-section">
            <div class="os-shop-title">Dagelijkse Zegen</div>
            <button type="button" class="os-btn os-btn-primary" data-action="claim-daily" ${dailyAvailable ? '' : 'disabled'}>
              🎁 Claim +75 🪙 & +1 🔨
            </button>
          </div>

          <div class="os-shop-section">
            <div class="os-shop-title">Boosters</div>
            ${BOOSTERS.map(b => `
              <div class="os-booster-shop-item">
                <span class="os-booster-shop-icon">${b.icon}</span>
                <div class="os-booster-shop-info">
                  <div class="os-booster-shop-name">${b.name}</div>
                  <div class="os-booster-shop-desc">${b.description}</div>
                </div>
                <button type="button" class="os-booster-shop-buy" data-buy-booster="${b.id}" ${progress.coins >= b.costCoins ? '' : 'disabled'}>
                  ${b.costCoins} 🪙
                </button>
              </div>
            `).join('')}
          </div>

          <div class="os-shop-section">
            <div class="os-shop-title">Levels</div>
            <div class="os-level-grid">
              ${LEVELS.map(l => {
                const unlocked = l.id <= progress.highestUnlockedLevel;
                const completed = (progress.levelStars[l.id] || 0) > 0;
                return `<div class="os-level-cell${unlocked ? ' is-unlocked' : ' is-locked'}${completed ? ' is-completed' : ''}" data-level="${l.id}">
                  ${l.id}
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-close">Sluiten</button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;

    // Daily blessing handler
    const dailyBtn = modalOverlay.querySelector('[data-action="claim-daily"]');
    if (dailyBtn) {
      dailyBtn.addEventListener('click', () => {
        const result = claimDailyBlessing(progress);
        if (result.ok) {
          progress = result.progress;
          saveProgress(progress, localStorage);
          updateResources();
          showShopModal(); // Refresh
        }
      });
    }

    // Buy booster handlers
    modalOverlay.querySelectorAll('[data-buy-booster]').forEach(btn => {
      btn.addEventListener('click', () => {
        const boosterId = btn.getAttribute('data-buy-booster');
        const result = buyBooster(progress, boosterId);
        if (result.ok) {
          progress = result.progress;
          saveProgress(progress, localStorage);
          updateResources();
          showShopModal(); // Refresh
        }
      });
    });

    // Level cell handlers
    modalOverlay.querySelectorAll('.os-level-cell.is-unlocked').forEach(cell => {
      cell.addEventListener('click', () => {
        const levelId = parseInt(cell.getAttribute('data-level'));
        modalOverlay.hidden = true;
        startLevel(levelId);
      });
    });
  }

  // ─── Relocate Structure Picker ──────────────────────────────────────────
  function showRelocateModal(sourcePlot, placement, structure) {
    const emptyTargets = SANCTUARY_PLOTS.filter(
      p => p.plotType === sourcePlot.plotType && p.id !== sourcePlot.id && !progress.placements?.[p.id]
    );

    const targetsHtml = emptyTargets.length === 0
      ? '<p>Er zijn geen andere lege plekken vrij voor dit type bouwwerk.</p>'
      : emptyTargets.map(target => `
          <div class="os-task-card">
            <div class="os-task-title">📍 ${target.name}</div>
            <div class="os-task-meta">
              <span>${target.plotType === 'water' ? '⚓ Waterplek' : '🏛️ Landplek'}</span>
              <span>Gratis verplaatsen</span>
            </div>
            <button type="button" class="os-btn os-btn-primary" data-move-to-plot="${target.id}">
              ↔️ Verplaats hierheen
            </button>
          </div>
        `).join('');

    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">↔️ Verplaats ${structure.name}</h2>
        <div class="os-modal-body">
          <p>Kies een nieuwe lege plek (huidige plek: <strong>${sourcePlot.name}</strong>):</p>
          ${targetsHtml}
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Annuleren</button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;

    modalOverlay.querySelectorAll('[data-move-to-plot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const destPlotId = btn.getAttribute('data-move-to-plot');
        const destPlot = getPlot(destPlotId);
        const result = movePlotStructure(progress, sourcePlot.id, destPlotId);
        if (result.ok) {
          progress = result.progress;
          saveProgress(progress, localStorage);
          if (destPlot) {
            sanctuaryRenderer.scrollToRegion(destPlot.region);
            sanctuaryRenderer.triggerPlotBurst(destPlot.id);
          }
          audio.playClick();
          updateResources();
          modalOverlay.hidden = true;
        }
      });
    });
  }

  // ─── Show Plot Modal (Free-Choice Building) ─────────────────────────────
  function showPlotModal(plot) {
    const placement = progress.placements?.[plot.id];
    const hasEmptySameType = SANCTUARY_PLOTS.some(
      p => p.plotType === plot.plotType && p.id !== plot.id && !progress.placements?.[p.id]
    );
    
    if (!placement) {
      // Empty plot - show unplaced structures matching plot type
      const unplaced = getUnplacedStructures(progress, plot.plotType);
      
      let cardsHtml = '';
      if (unplaced.length === 0) {
        cardsHtml = '<p>Alle structuren voor dit type plek zijn al gebouwd!</p>';
      } else {
        cardsHtml = unplaced.map(structure => {
          const stage1 = structure.stages[0];
          const canAfford = progress.stars >= stage1.costStars;
          
          return `
            <div class="os-task-card">
              <img class="os-struct-thumb" src="${structure.sprite}" alt="${structure.name}" />
              <div class="os-task-title">${structure.icon} ${structure.name}</div>
              <div class="os-task-meta">
                <span>Stap 1: ${stage1.title}</span>
                <span>⭐ ${stage1.costStars} ster</span>
              </div>
              <button type="button" class="os-btn os-btn-primary" data-place-structure="${structure.id}" ${canAfford ? '' : 'disabled'}>
                🔨 Bouw Fundering
              </button>
            </div>
          `;
        }).join('');
      }
      
      modalOverlay.innerHTML = `
        <div class="os-modal">
          <h2 class="os-modal-title">🏗️ ${plot.name}</h2>
          <div class="os-modal-body">
            <p>Kies een structuur om te bouwen op deze ${plot.plotType === 'water' ? 'waterplek' : 'landplek'}:</p>
            ${cardsHtml}
          </div>
          <div class="os-modal-actions">
            <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Sluiten</button>
          </div>
        </div>
      `;
      modalOverlay.hidden = false;
      
      // Place structure handlers
      modalOverlay.querySelectorAll('[data-place-structure]').forEach(btn => {
        btn.addEventListener('click', () => {
          const structureId = btn.getAttribute('data-place-structure');
          const result = placeStructureOnPlot(progress, plot.id, structureId);
          
          if (result.ok) {
            progress = result.progress;
            saveProgress(progress, localStorage);
            sanctuaryRenderer.triggerPlotBurst(plot.id);
            audio.playTempleBuild(1);
            updateResources();
            modalOverlay.hidden = true;
          }
        });
      });
      
    } else if (placement.stage < 3) {
      // Partially built - show upgrade options + relocate option
      const structure = getStructure(placement.structureId);
      const nextStageSpec = structure.stages[placement.stage];
      const canAfford = progress.stars >= nextStageSpec.costStars;
      
      let styleHtml = '';
      if (placement.stage === 2) {
        // Stage 3 grants style choice
        styleHtml = `
          <div class="os-style-picker" style="margin-top: 1rem;">
            ${STYLES.map(s => `
              <button type="button" class="os-style-btn${s.id === placement.styleId ? ' is-selected' : ''}" data-plot-style="${s.id}">
                <div class="os-style-swatch" style="background: ${s.color}"></div>
                <div>${s.name}</div>
              </button>
            `).join('')}
          </div>
        `;
      }
      
      modalOverlay.innerHTML = `
        <div class="os-modal">
          <h2 class="os-modal-title">${structure.icon} ${structure.name}</h2>
          <div class="os-modal-body">
            <img class="os-struct-thumb" src="${structure.sprite}" alt="${structure.name}" />
            <div class="os-temple-steps">
              ${[1, 2, 3].map(s => {
                const isDone = placement.stage >= s;
                const isCurrent = placement.stage + 1 === s && canAfford;
                return `
                  <div class="os-temple-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}">
                    <div class="os-temple-step-icon">${isDone ? '✓' : s}</div>
                    <div class="os-temple-step-label">${s === 1 ? 'Fundering' : s === 2 ? 'Opbouw' : 'Voltooien'}</div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="os-task-card">
              <div class="os-task-title">Stap ${placement.stage + 1}: ${nextStageSpec.title}</div>
              <div class="os-task-meta">
                <span>Kost: ⭐ ${nextStageSpec.costStars} ster</span>
                <span>Beloning: 🪙 ${nextStageSpec.rewardCoins}</span>
              </div>
            </div>
            ${styleHtml}
          </div>
          <div class="os-modal-actions">
            <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Sluiten</button>
            ${hasEmptySameType ? '<button type="button" class="os-modal-btn os-modal-btn-secondary" data-relocate-plot>↔️ Verplaats</button>' : ''}
            <button type="button" class="os-modal-btn os-modal-btn-primary" data-upgrade-plot ${canAfford ? '' : 'disabled'}>
              ✨ Bouw Stap ${placement.stage + 1}
            </button>
          </div>
        </div>
      `;
      modalOverlay.hidden = false;
      
      // Track selected style for stage 3
      let selectedStyle = placement.styleId || 'doric_gold';
      modalOverlay.querySelectorAll('[data-plot-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          modalOverlay.querySelectorAll('[data-plot-style]').forEach(b => b.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          selectedStyle = btn.getAttribute('data-plot-style');
        });
      });

      const relocateBtn = modalOverlay.querySelector('[data-relocate-plot]');
      if (relocateBtn) {
        relocateBtn.addEventListener('click', () => {
          showRelocateModal(plot, placement, structure);
        });
      }
      
      // Upgrade handler
      const upgradeBtn = modalOverlay.querySelector('[data-upgrade-plot]');
      if (upgradeBtn) {
        upgradeBtn.addEventListener('click', () => {
          const result = upgradePlotStructure(progress, plot.id, selectedStyle);
          
          if (result.ok) {
            progress = result.progress;
            saveProgress(progress, localStorage);
            sanctuaryRenderer.triggerPlotBurst(plot.id);
            audio.playTempleBuild(result.stageBuilt);
            updateResources();
            modalOverlay.hidden = true;
          }
        });
      }
      
    } else {
      // Completed (stage 3) - show style switcher and relocate option
      const structure = getStructure(placement.structureId);
      
      modalOverlay.innerHTML = `
        <div class="os-modal">
          <h2 class="os-modal-title">${structure.icon} ${structure.name}</h2>
          <div class="os-modal-body">
            <img class="os-struct-thumb" src="${structure.sprite}" alt="${structure.name}" />
            <p>Deze structuur is volledig voltooid! Kies een bouwstijl of verplaats hem naar een andere plek:</p>
            <div class="os-style-picker">
              ${STYLES.map(s => `
                <button type="button" class="os-style-btn${s.id === placement.styleId ? ' is-selected' : ''}" data-plot-style="${s.id}">
                  <div class="os-style-swatch" style="background: ${s.color}"></div>
                  <div>${s.name}</div>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="os-modal-actions">
            <button type="button" class="os-modal-btn os-modal-btn-secondary" data-action="modal-close">Sluiten</button>
            ${hasEmptySameType ? '<button type="button" class="os-modal-btn os-modal-btn-secondary" data-relocate-plot>↔️ Verplaats</button>' : ''}
          </div>
        </div>
      `;
      modalOverlay.hidden = false;

      const relocateBtn = modalOverlay.querySelector('[data-relocate-plot]');
      if (relocateBtn) {
        relocateBtn.addEventListener('click', () => {
          showRelocateModal(plot, placement, structure);
        });
      }
      
      // Style switcher handlers
      modalOverlay.querySelectorAll('[data-plot-style]').forEach(btn => {
        btn.addEventListener('click', () => {
          const styleId = btn.getAttribute('data-plot-style');
          const result = setPlotStyle(progress, plot.id, styleId);
          
          if (result.ok) {
            progress = result.progress;
            saveProgress(progress, localStorage);
            sanctuaryRenderer.triggerPlotBurst(plot.id);
            audio.playClick();
            modalOverlay.querySelectorAll('[data-plot-style]').forEach(b => b.classList.remove('is-selected'));
            btn.classList.add('is-selected');
          }
        });
      });
    }
  }

  // ─── Show Build Overview Modal ──────────────────────────────────────────
  function showBuildOverviewModal() {
    const worldProgress = getSanctuaryWorldProgress(progress);
    
    let structuresHtml = BUILDABLE_STRUCTURES.map(structure => {
      // Find if this structure is placed and on which plot
      let placedPlotId = null;
      let placement = null;
      
      for (const [plotId, entry] of Object.entries(progress.placements || {})) {
        if (entry.structureId === structure.id) {
          placedPlotId = plotId;
          placement = entry;
          break;
        }
      }
      
      const plot = placedPlotId ? getPlot(placedPlotId) : null;
      const statusText = placement ? `Stage ${placement.stage}/3` : 'Niet gebouwd';
      
      return `
        <div class="os-task-card">
          <img class="os-struct-thumb" src="${structure.sprite}" alt="${structure.name}" />
          <div class="os-task-title">${structure.icon} ${structure.name}</div>
          <div class="os-task-meta">
            <span>${structure.god}</span>
            <span>${statusText}</span>
          </div>
          ${plot ? `
            <button type="button" class="os-btn os-btn-secondary" data-view-plot="${plot.id}">
              📍 Bekijk plek
            </button>
          ` : ''}
        </div>
      `;
    }).join('');
    
    modalOverlay.innerHTML = `
      <div class="os-modal">
        <h2 class="os-modal-title">🏗️ Bouwoverzicht</h2>
        <div class="os-modal-body">
          <div class="os-completion-text" style="margin-bottom: 1rem;">
            Voortgang: ${worldProgress.builtStages}/${worldProgress.totalStages} stappen (${worldProgress.pct}%)
          </div>
          ${structuresHtml}
        </div>
        <div class="os-modal-actions">
          <button type="button" class="os-modal-btn os-modal-btn-primary" data-action="modal-close">Sluiten</button>
        </div>
      </div>
    `;
    modalOverlay.hidden = false;
    
    // View plot handlers - pan to the plot
    modalOverlay.querySelectorAll('[data-view-plot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const plotId = btn.getAttribute('data-view-plot');
        const plot = getPlot(plotId);
        
        if (plot) {
          // Scroll to the region containing this plot
          sanctuaryRenderer.scrollToRegion(plot.region);
          modalOverlay.hidden = true;
        }
      });
    });
  }

  // ─── Global Click Handlers ──────────────────────────────────────────────
  appEl.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;

    const action = target.getAttribute('data-action');

    switch (action) {
      case 'toggle-mute':
        audio.setMuted(!audio.isMuted());
        target.textContent = audio.isMuted() ? '🔇' : '🔊';
        break;

      case 'open-tasks':
        showTasksModal();
        break;

      case 'open-temple':
        showTempleModal();
        break;

      case 'open-shop':
        showShopModal();
        break;

      case 'open-build-overview':
        showBuildOverviewModal();
        break;

      case 'play-level':
        startLevel(progress.currentLevel);
        break;

      case 'back-to-sanctuary':
        switchView('sanctuary');
        break;

      case 'modal-close':
        previewStyle = null;
        previewTempleStyle = null;
        modalOverlay.hidden = true;
        break;

      case 'modal-sanctuary':
        modalOverlay.hidden = true;
        switchView('sanctuary');
        break;

      case 'modal-next-level':
        modalOverlay.hidden = true;
        startLevel(progress.currentLevel);
        break;

      case 'modal-retry':
        modalOverlay.hidden = true;
        startLevel(currentLevelId);
        break;
    }
  });

  // ─── Booster Bar Handlers ───────────────────────────────────────────────
  root.querySelectorAll('[data-booster]').forEach(btn => {
    btn.addEventListener('click', () => {
      const boosterId = btn.getAttribute('data-booster');
      if ((progress.boosters[boosterId] || 0) <= 0) return;

      if (boosterId === 'hammer') {
        armedBooster = armedBooster === 'hammer' ? null : 'hammer';
        root.querySelectorAll('.os-booster-btn').forEach(b => b.classList.remove('is-armed'));
        if (armedBooster) btn.classList.add('is-armed');
      } else {
        // Use immediately
        const result = useBooster(boardState, boosterId);
        if (result.ok) {
          const consumed = consumeBooster(progress, boosterId);
          if (consumed.ok) progress = consumed.progress;
          saveProgress(progress, localStorage);
          activeHint = null;
          updateResources();
          updateGoalsBar();
          updateBoosterCounts();

          // Animate booster steps (no falling/cascade sound spam)
          boardRenderer.playSteps(result.steps, {
            onStepStart: (step) => {
              if (step.phase === 'fall') return;
              if (step.phase === 'pop') {
                if ((step.combo || 1) === 1) {
                  audio.playMatch(1);
                }
                updateGoalsBar();
              } else if (step.events) {
                playEventSounds(step.events);
              }
            },
            onComplete: () => {
              if (boardState.status === 'won') {
                setTimeout(() => showVictoryModal(), 300);
              }
            }
          });
        }
      }
    });
  });

  // ─── Sanctuary Canvas Panoramic Panning with Inertia ────────────────────
  sanctuaryCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sanctuaryCanvas.setPointerCapture?.(e.pointerId);
    
    const rect = sanctuaryCanvas.getBoundingClientRect();
    sanctuaryDragStart = {
      clientX: e.clientX,
      clientY: e.clientY,
      localX: e.clientX - rect.left,
      localY: e.clientY - rect.top,
      time: Date.now()
    };
    sanctuaryTotalDrag = 0;
    sanctuaryVelocity = 0;
    
    if (inertiaFrame) {
      cancelAnimationFrame(inertiaFrame);
      inertiaFrame = null;
    }
  });

  sanctuaryCanvas.addEventListener('pointermove', (e) => {
    if (!sanctuaryDragStart) return;
    
    e.preventDefault();
    const dx = e.clientX - sanctuaryDragStart.clientX;
    sanctuaryTotalDrag += Math.abs(dx);
    
    // Once dragged >= 8px, pan horizontally
    if (sanctuaryTotalDrag >= 8) {
      sanctuaryRenderer.panBy(-dx);
      
      // Record velocity for inertia
      const now = Date.now();
      const dt = now - sanctuaryDragStart.time;
      if (dt > 0) {
        sanctuaryVelocity = -dx / dt * 16; // pixels per frame at 60fps
      }
      
      sanctuaryDragStart.clientX = e.clientX;
      sanctuaryDragStart.clientY = e.clientY;
      sanctuaryDragStart.time = now;
    }
  });

  sanctuaryCanvas.addEventListener('pointerup', (e) => {
    if (!sanctuaryDragStart) return;
    
    // If total drag < 8px, treat as clean tap -> hit test plot
    if (sanctuaryTotalDrag < 8) {
      const rect = sanctuaryCanvas.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      
      const plot = sanctuaryRenderer.hitTestPlot(localX, localY);
      if (plot) {
        showPlotModal(plot);
      }
    } else {
      // Start inertia coasting
      startSanctuaryInertia();
    }
    
    sanctuaryDragStart = null;
  });

  sanctuaryCanvas.addEventListener('pointercancel', () => {
    sanctuaryDragStart = null;
    if (inertiaFrame) {
      cancelAnimationFrame(inertiaFrame);
      inertiaFrame = null;
    }
  });

  function startSanctuaryInertia() {
    if (Math.abs(sanctuaryVelocity) < 0.5) return;
    
    function coast() {
      sanctuaryRenderer.panBy(sanctuaryVelocity);
      sanctuaryVelocity *= 0.92; // friction
      
      if (Math.abs(sanctuaryVelocity) >= 0.5) {
        inertiaFrame = requestAnimationFrame(coast);
      } else {
        inertiaFrame = null;
      }
    }
    
    coast();
  }

  // ─── Region Quick-Jump Pill Handlers ────────────────────────────────────
  root.querySelectorAll('.os-region-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      if (inertiaFrame) {
        cancelAnimationFrame(inertiaFrame);
        inertiaFrame = null;
      }
      const regionId = pill.getAttribute('data-region');
      sanctuaryRenderer.scrollToRegion(regionId);
      
      // Update active state
      root.querySelectorAll('.os-region-pill').forEach(p => p.classList.remove('is-active'));
      pill.classList.add('is-active');
    });
  });

  // ─── Pan Arrow Handlers ──────────────────────────────────────────────────
  root.querySelectorAll('.os-pan-arrow').forEach(arrow => {
    arrow.addEventListener('click', () => {
      if (inertiaFrame) {
        cancelAnimationFrame(inertiaFrame);
        inertiaFrame = null;
      }
      const dir = arrow.getAttribute('data-pan-dir');
      sanctuaryRenderer.panBy(dir === 'left' ? -260 : 260);
      arrow.blur();
    });
  });

  // ─── Resize Handlers ────────────────────────────────────────────────────
  window.addEventListener('resize', () => {
    sanctuaryRenderer.resize();
    boardRenderer.resize();
  });

  // Initial resize
  setTimeout(() => {
    sanctuaryRenderer.resize();
    boardRenderer.resize();
  }, 100);
}