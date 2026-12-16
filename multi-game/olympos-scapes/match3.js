// multi-game/olympos-scapes/match3.js
// Olympos Scapes — pure deterministic Match-3 engine (zero DOM).

import { POWERUPS } from './mythology.js';

/**
 * Create a seeded pseudo-random number generator.
 * @param {number} seed
 * @returns {() => number} function returning [0, 1)
 */
export function createSeededRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a new board state from a level definition.
 * @param {object} levelDef - Level object with id, rows, cols, gemTypes, layout string[8], goals, moves.
 * @param {{ seed?: number }} opts
 * @returns {object} state
 */
export function createBoard(levelDef, { seed = 1337 } = {}) {
  const rng = createSeededRng(seed);
  const rows = levelDef.rows;
  const cols = levelDef.cols;
  const gemTypes = [...levelDef.gemTypes];

  // Parse layout into grid cells.
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    const layoutRow = levelDef.layout[r] || '';
    for (let c = 0; c < cols; c++) {
      const ch = layoutRow[c] || '.';
      let blocked = false;
      let crateHp = 0;
      let vines = false;
      let marbleFloor = false;
      let relic = false;

      switch (ch) {
        case '#':
          blocked = true;
          break;
        case '1':
          crateHp = 1;
          break;
        case '2':
          crateHp = 2;
          break;
        case 'V':
          vines = true;
          break;
        case 'M':
          marbleFloor = true;
          break;
        case 'R':
          relic = true;
          break;
        default:
          // normal cell
          break;
      }

      row.push({
        row: r,
        col: c,
        gem: null,
        powerup: null,
        crateHp,
        vines,
        marbleFloor,
        relic,
        blocked
      });
    }
    grid.push(row);
  }

  // Fill non-blocked, non-crate, non-relic cells with gems without creating initial matches.
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.blocked || cell.crateHp > 0 || cell.relic) continue;

      // Try to pick a gem that does not create an immediate match.
      let chosen = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = gemTypes[Math.floor(rng() * gemTypes.length)];
        if (!wouldCreateMatch(grid, r, c, candidate)) {
          chosen = candidate;
          break;
        }
      }

      // Fallback: first gem type that is safe.
      if (!chosen) {
        for (const g of gemTypes) {
          if (!wouldCreateMatch(grid, r, c, g)) {
            chosen = g;
            break;
          }
        }
      }

      // Absolute fallback: just pick one.
      if (!chosen) chosen = gemTypes[0];

      cell.gem = chosen;
    }
  }

  const goals = levelDef.goals.map((g) => ({ ...g }));
  const progress = goals.map(() => 0);

  const state = {
    levelId: levelDef.id,
    rows,
    cols,
    gemTypes,
    grid,
    movesLeft: levelDef.moves,
    maxMoves: levelDef.moves,
    score: 0,
    goals,
    progress,
    status: 'playing',
    combo: 0,
    swapCount: 0,
    events: [],
    seed,
    rng
  };

  // Ensure at least one valid move exists.
  if (findValidMoves(state).length === 0) {
    shuffleBoard(state);
  }

  return state;
}

/**
 * Check if placing a gem at (r,c) would create an immediate match of 3 or more.
 */
function wouldCreateMatch(grid, r, c, gem) {
  const rows = grid.length;
  const cols = grid[0].length;

  // Horizontal: check left two and right two.
  if (c >= 2 && grid[r][c - 1].gem === gem && grid[r][c - 2].gem === gem) return true;
  if (c >= 1 && c < cols - 1 && grid[r][c - 1].gem === gem && grid[r][c + 1].gem === gem) return true;
  if (c < cols - 2 && grid[r][c + 1].gem === gem && grid[r][c + 2].gem === gem) return true;

  // Vertical.
  if (r >= 2 && grid[r - 1][c].gem === gem && grid[r - 2][c].gem === gem) return true;
  if (r >= 1 && r < rows - 1 && grid[r - 1][c].gem === gem && grid[r + 1][c].gem === gem) return true;
  if (r < rows - 2 && grid[r + 1][c].gem === gem && grid[r + 2][c].gem === gem) return true;

  return false;
}

/**
 * Find all valid swaps on the board.
 * @param {object} state
 * @returns {Array<{r1:number,c1:number,r2:number,c2:number}>}
 */
export function findValidMoves(state) {
  const moves = [];
  const rows = state.rows;
  const cols = state.cols;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Try right.
      if (c + 1 < cols) {
        if (canSwap(state, r, c, r, c + 1)) {
          moves.push({ r1: r, c1: c, r2: r, c2: c + 1 });
        }
      }
      // Try down.
      if (r + 1 < rows) {
        if (canSwap(state, r, c, r + 1, c)) {
          moves.push({ r1: r, c1: c, r2: r + 1, c2: c });
        }
      }
    }
  }

  return moves;
}

/**
 * Return a hint (first valid move) or null.
 */
export function findHint(state) {
  const moves = findValidMoves(state);
  return moves.length > 0 ? moves[0] : null;
}

/**
 * Check if swapping two adjacent cells is possible.
 */
export function canSwap(state, r1, c1, r2, c2) {
  // Adjacent?
  const dr = Math.abs(r1 - r2);
  const dc = Math.abs(c1 - c2);
  if (dr + dc !== 1) return false;

  const cellA = state.grid[r1][c1];
  const cellB = state.grid[r2][c2];

  // Reject swapping vines-locked cells.
  if (cellA.vines || cellB.vines) return false;

  // Both must be non-blocked and not crates/relics.
  if (cellA.blocked || cellB.blocked) return false;
  if (cellA.crateHp > 0 || cellB.crateHp > 0) return false;
  if (cellA.relic || cellB.relic) return false;

  // Power-up + anything is always allowed (power-ups can be swapped with gems or other power-ups).
  if (cellA.powerup || cellB.powerup) {
    return true;
  }

  // Normal gem swap: must create a match.
  // Temporarily swap.
  const gemA = cellA.gem;
  const gemB = cellB.gem;
  if (!gemA || !gemB) return false;

  cellA.gem = gemB;
  cellB.gem = gemA;

  const match = hasMatchAt(state, r1, c1) || hasMatchAt(state, r2, c2);

  // Swap back.
  cellA.gem = gemA;
  cellB.gem = gemB;

  return match;
}

/**
 * Check if there is a match involving (r,c).
 */
function hasMatchAt(state, r, c) {
  const rows = state.rows;
  const cols = state.cols;
  const cell = state.grid[r][c];
  const gem = cell.gem;
  if (!gem) return false;

  // Horizontal.
  let count = 1;
  for (let cc = c - 1; cc >= 0 && state.grid[r][cc].gem === gem; cc--) count++;
  for (let cc = c + 1; cc < cols && state.grid[r][cc].gem === gem; cc++) count++;
  if (count >= 3) return true;

  // Vertical.
  count = 1;
  for (let rr = r - 1; rr >= 0 && state.grid[rr][c].gem === gem; rr--) count++;
  for (let rr = r + 1; rr < rows && state.grid[rr][c].gem === gem; rr++) count++;
  if (count >= 3) return true;

  return false;
}

/**
 * Shuffle the board cleanly: no immediate matches and at least one valid move.
 * @param {object} state
 * @returns {boolean} success
 */
export function shuffleBoard(state) {
  const movable = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.blocked && cell.crateHp === 0 && !cell.relic && !cell.powerup && !cell.vines && cell.gem) {
        movable.push(cell);
      }
    }
  }

  if (movable.length < 4) {
    // Not enough movable cells to safely construct a guaranteed valid move.
    state.events.push({ type: 'shuffle' });
    return false;
  }

  let success = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    // Fisher-Yates shuffle of gems among movable cells.
    for (let i = movable.length - 1; i > 0; i--) {
      const j = Math.floor(state.rng() * (i + 1));
      [movable[i].gem, movable[j].gem] = [movable[j].gem, movable[i].gem];
    }

    if (!hasAnyMatch(state) && findValidMoves(state).length > 0) {
      success = true;
      break;
    }
  }

  if (!success) {
    // Last resort: force-place a guaranteed valid move.
    const typeA = state.gemTypes[0];
    const typeB = state.gemTypes[1] || state.gemTypes[0];

    // Find two adjacent movable cells to form the swap pattern.
    let foundPattern = false;
    for (let r = 0; r < state.rows && !foundPattern; r++) {
      for (let c = 0; c < state.cols - 3 && !foundPattern; c++) {
        const cells = [
          state.grid[r][c],
          state.grid[r][c + 1],
          state.grid[r][c + 2],
          state.grid[r][c + 3]
        ];

        if (cells.every(cell => movable.includes(cell))) {
          // Set up a pattern where swapping (r,c+1) with (r+1,c+1) creates a match.
          cells[0].gem = typeA;
          cells[1].gem = typeB;
          cells[2].gem = typeA;
          cells[3].gem = typeA;

          // Check if cell below cells[1] is movable and set it to typeB.
          if (r + 1 < state.rows) {
            const belowCell = state.grid[r + 1][c + 1];
            if (movable.includes(belowCell)) {
              belowCell.gem = typeB;

              // Verify no immediate match exists in this configuration.
              if (!hasAnyMatch(state) && canSwap(state, r, c + 1, r + 1, c + 1)) {
                success = true;
                break;
              }
            }
          }
        }
      }
    }

    // If horizontal pattern failed, try vertical.
    if (!success) {
      for (let c = 0; c < state.cols && !success; c++) {
        for (let r = 0; r < state.rows - 3 && !success; r++) {
          const cells = [
            state.grid[r][c],
            state.grid[r + 1][c],
            state.grid[r + 2][c],
            state.grid[r + 3][c]
          ];

          if (cells.every(cell => movable.includes(cell))) {
            cells[0].gem = typeA;
            cells[1].gem = typeB;
            cells[2].gem = typeA;
            cells[3].gem = typeA;

            // Check if cell to the right of cells[1] is movable and set it to typeB.
            if (c + 1 < state.cols) {
              const rightCell = state.grid[r + 1][c + 1];
              if (movable.includes(rightCell)) {
                rightCell.gem = typeB;

                if (!hasAnyMatch(state) && canSwap(state, r + 1, c, r + 1, c + 1)) {
                  success = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
  }

  state.events.push({ type: 'shuffle' });
  return success && findValidMoves(state).length > 0;
}

/**
 * Check if the board has any immediate match.
 */
function hasAnyMatch(state) {
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (hasMatchAt(state, r, c)) return true;
    }
  }
  return false;
}

/**
 * Apply a swap and resolve matches, cascades, power-ups, etc.
 * @param {object} state
 * @param {number} r1
 * @param {number} c1
 * @param {number} r2
 * @param {number} c2
 * @returns {{ok:boolean, reason?:string, events:Array, cascades:number, movesLeft:number, status:string, score:number}}
 */
export function applySwap(state, r1, c1, r2, c2) {
  if (state.status !== 'playing') {
    return { ok: false, reason: 'game_over', events: [], steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  if (!canSwap(state, r1, c1, r2, c2)) {
    return {
      ok: false,
      reason: 'invalid_swap',
      events: [],
      steps: [{ phase: 'invalid_swap', r1, c1, r2, c2, gridBefore: cloneGridSnapshot(state.grid), duration: 240 }],
      cascades: 0,
      movesLeft: state.movesLeft,
      status: state.status,
      score: state.score
    };
  }

  const cellA = state.grid[r1][c1];
  const cellB = state.grid[r2][c2];

  // Capture pre-swap snapshot.
  const gridBeforeSwap = cloneGridSnapshot(state.grid);

  // Swap.
  const gemA = cellA.gem;
  const powerupA = cellA.powerup;
  const gemB = cellB.gem;
  const powerupB = cellB.powerup;

  cellA.gem = gemB;
  cellA.powerup = powerupB;
  cellB.gem = gemA;
  cellB.powerup = powerupA;

  state.events.push({ type: 'swap', r1, c1, r2, c2 });
  state.swapCount++;
  state.movesLeft--;

  const gridAfterSwap = cloneGridSnapshot(state.grid);

  // Add swap step to timeline.
  const steps = [];
  steps.push({
    phase: 'swap',
    r1, c1, r2, c2,
    gridBefore: gridBeforeSwap,
    gridAfter: gridAfterSwap,
    duration: 150
  });

  // Handle power-up combos first.
  if (powerupA || powerupB) {
    const result = handlePowerUpCombo(state, r1, c1, r2, c2);
    if (!result || !result.ok) {
      // Swap back.
      cellA.gem = gemA;
      cellA.powerup = powerupA;
      cellB.gem = gemB;
      cellB.powerup = powerupB;
      return { ok: false, reason: 'invalid_powerup', events: state.events, steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
    }
    steps.push({
      phase: 'pop',
      combo: 1,
      matchedCells: [],
      spawnedPowerups: [],
      events: state.events.slice(),
      gridAfter: cloneGridSnapshot(state.grid),
      progressAfter: [...state.progress],
      duration: 220
    });
    runGravityAndPushFallStep(state, steps);
  }

  // Find and resolve matches.
  let cascades = 0;
  let hadMatch = true;

  while (hadMatch && cascades < 25) {
    const matches = findAllMatches(state);
    if (matches.length === 0) break;
    hadMatch = true;
    cascades++;
    state.combo = cascades;

    // Collect matched cells before clearing.
    const matchedCells = [];
    for (const m of matches) {
      for (const cell of m.cells) {
        matchedCells.push({ row: cell.row, col: cell.col, gem: m.gem });
      }
    }

    // Capture grid before pop for animation.
    const gridBeforePop = cloneGridSnapshot(state.grid);

    // Emit match event with cells.
    state.events.push({ type: 'match', combo: cascades, gem: matches[0].gem, cells: matchedCells.map(c => ({ row: c.row, col: c.col })) });

    resolveMatches(state, matches);
    
    const gridAfterPop = cloneGridSnapshot(state.grid);
    const progressAfterPop = [...state.progress];
    const spawnedPowerups = state.events.filter(e => e.type === 'spawn_powerup').map(e => ({ row: e.row, col: e.col, powerup: e.powerup }));

    steps.push({
      phase: 'pop',
      combo: cascades,
      matchedCells,
      spawnedPowerups,
      events: state.events.slice(),
      gridBefore: gridBeforePop,
      gridAfter: gridAfterPop,
      progressAfter: progressAfterPop,
      duration: 220
    });

    // Capture grid before gravity/refill to track fall movements.
    const gridBeforeGravity = cloneGridSnapshot(state.grid);
    
    applyGravity(state);
    refillBoard(state);
    checkRelicCollection(state);

    const gridAfterFall = cloneGridSnapshot(state.grid);
    const progressAfterFall = [...state.progress];
    
    // Track fall movements for animation.
    const fallMoves = [];
    for (let c = 0; c < state.cols; c++) {
      let spawnOffset = -1;
      for (let r = 0; r < state.rows; r++) {
        const beforeCell = gridBeforeGravity[r][c];
        const afterCell = gridAfterFall[r][c];
        
        // Check if cell was empty before and has content now (newly spawned).
        if (!beforeCell.gem && !beforeCell.powerup && !beforeCell.relic && 
            (afterCell.gem || afterCell.powerup || afterCell.relic)) {
          fallMoves.push({
            fromRow: spawnOffset,
            toRow: r,
            col: c,
            gem: afterCell.gem,
            powerup: afterCell.powerup,
            relic: afterCell.relic,
            isNew: true
          });
          spawnOffset--;
        } else if (beforeCell.gem || beforeCell.powerup || beforeCell.relic) {
          // Check if this cell moved down.
          let found = false;
          for (let checkR = r + 1; checkR < state.rows && !found; checkR++) {
            const checkBefore = gridBeforeGravity[checkR][c];
            if ((checkBefore.gem || checkBefore.powerup || checkBefore.relic) &&
                checkBefore.gem === afterCell.gem &&
                checkBefore.powerup === afterCell.powerup &&
                checkBefore.relic === afterCell.relic) {
              fallMoves.push({
                fromRow: checkR,
                toRow: r,
                col: c,
                gem: afterCell.gem,
                powerup: afterCell.powerup,
                relic: afterCell.relic,
                isNew: false
              });
              found = true;
            }
          }
        }
      }
    }
    
    steps.push({
      phase: 'fall',
      moves: fallMoves,
      gridAfter: gridAfterFall,
      progressAfter: progressAfterFall,
      duration: 230
    });
  }

  state.combo = 0;

  // Check win/loss.
  if (checkGoalsComplete(state)) {
    state.status = 'won';
    state.events.push({ type: 'win' });
  } else if (state.movesLeft <= 0) {
    state.status = 'lost';
    state.events.push({ type: 'lose' });
  } else if (findValidMoves(state).length === 0) {
    shuffleBoard(state);
  }

  return {
    ok: true,
    events: state.events,
    steps,
    cascades,
    movesLeft: state.movesLeft,
    status: state.status,
    score: state.score
  };
}

/**
 * Handle a power-up combo or single activation.
 */
function handlePowerUpCombo(state, r1, c1, r2, c2) {
  const cellA = state.grid[r1][c1];
  const cellB = state.grid[r2][c2];
  const puA = cellA.powerup;
  const puB = cellB.powerup;

  // Single power-up activation (no swap match required).
  if (!puB) {
    const result = activatePowerUp(state, r1, c1, puA);
    return result || { ok: true };
  }
  if (!puA) {
    const result = activatePowerUp(state, r2, c2, puB);
    return result || { ok: true };
  }

  // Power-up + power-up combo.
  const comboKey = [puA, puB].sort().join('+');

  switch (comboKey) {
    case 'apollo_sun+apollo_sun':
      return clearBoard(state);

    case 'apollo_sun+hephaestus_bomb':
    case 'apollo_sun+zeus_bolt_h':
    case 'apollo_sun+zeus_bolt_v':
    case 'apollo_sun+artemis_arrow':
      // Sun + any other power-up: clear all of one color + trigger the other.
      return comboSunWithPowerUp(state, r1, c1, r2, c2, puA, puB);

    case 'artemis_arrow+artemis_arrow':
      return clearBoard(state);

    case 'hephaestus_bomb+hephaestus_bomb':
      return blast5x5(state, r1, c1) || { ok: true };

    case 'hephaestus_bomb+zeus_bolt_h':
    case 'hephaestus_bomb+zeus_bolt_v':
      return blast3WideCross(state, r1, c1) || { ok: true };

    case 'zeus_bolt_h+zeus_bolt_h':
    case 'zeus_bolt_h+zeus_bolt_v':
    case 'zeus_bolt_v+zeus_bolt_v':
      return crossBeam(state, r1, c1) || { ok: true };

    default:
      // Fallback: trigger both.
      activatePowerUp(state, r1, c1, puA);
      activatePowerUp(state, r2, c2, puB);
      return { ok: true };
  }
}

/**
 * Activate a single power-up at (r,c).
 */
function activatePowerUp(state, r, c, powerupId) {
  const cell = state.grid[r][c];
  if (!powerupId || cell.powerup !== powerupId) return { ok: false };

  cell.powerup = null;
  state.events.push({ type: 'powerup_trigger', row: r, col: c, powerup: powerupId });

  switch (powerupId) {
    case 'zeus_bolt_h':
      beamRow(state, r);
      break;
    case 'zeus_bolt_v':
      beamColumn(state, c);
      break;
    case 'hephaestus_bomb':
      blast3x3(state, r, c);
      break;
    case 'artemis_arrow':
      arrowFly(state, r, c);
      break;
    case 'apollo_sun':
      clearAllOfColor(state, cell.gem);
      break;
    default:
      return { ok: false };
  }

  return { ok: true };
}

/**
 * Sun + power-up combo.
 */
function comboSunWithPowerUp(state, r1, c1, r2, c2, puA, puB) {
  // Determine which is sun and which is the other.
  const sunPos = puA === 'apollo_sun' ? [r1, c1] : [r2, c2];
  const otherPu = puA === 'apollo_sun' ? puB : puA;

  // Clear all of one color (random or first).
  const colors = state.gemTypes;
  const targetColor = colors[Math.floor(state.rng() * colors.length)];
  clearAllOfColor(state, targetColor);

  // Trigger the other power-up.
  activatePowerUp(state, sunPos[0], sunPos[1], otherPu);

  return { ok: true };
}

/**
 * Clear the entire board.
 */
function clearBoard(state) {
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.blocked && cell.crateHp === 0 && !cell.relic) {
        hitCell(state, r, c);
      }
    }
  }
  return { ok: true };
}

/**
 * Beam across a row.
 */
function beamRow(state, row) {
  state.events.push({ type: 'beam', orientation: 'horizontal', index: row });
  for (let c = 0; c < state.cols; c++) {
    hitCell(state, row, c);
  }
}

/**
 * Beam across a column.
 */
function beamColumn(state, col) {
  state.events.push({ type: 'beam', orientation: 'vertical', index: col });
  for (let r = 0; r < state.rows; r++) {
    hitCell(state, r, col);
  }
}

/**
 * 3x3 blast.
 */
function blast3x3(state, r, c) {
  state.events.push({ type: 'explosion', row: r, col: c, radius: 1 });
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < state.rows && cc >= 0 && cc < state.cols) {
        hitCell(state, rr, cc);
      }
    }
  }
}

/**
 * 5x5 blast.
 */
function blast5x5(state, r, c) {
  state.events.push({ type: 'explosion', row: r, col: c, radius: 2 });
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < state.rows && cc >= 0 && cc < state.cols) {
        hitCell(state, rr, cc);
      }
    }
  }
}

/**
 * 3-wide cross (row + column).
 */
function blast3WideCross(state, r, c) {
  beamRow(state, r);
  beamColumn(state, c);
  // Also hit the 3x3 around.
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < state.rows && cc >= 0 && cc < state.cols) {
        hitCell(state, rr, cc);
      }
    }
  }
}

/**
 * Cross beam (both row and column).
 */
function crossBeam(state, r, c) {
  beamRow(state, r);
  beamColumn(state, c);
}

/**
 * Artemis arrow: fly to two random targets.
 */
function arrowFly(state, r, c) {
  state.events.push({ type: 'arrow_fly', fromRow: r, fromCol: c });

  // Pick two random non-blocked cells as targets.
  const candidates = [];
  for (let rr = 0; rr < state.rows; rr++) {
    for (let cc = 0; cc < state.cols; cc++) {
      if (!state.grid[rr][cc].blocked) candidates.push([rr, cc]);
    }
  }

  // Shuffle and pick two.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  if (candidates.length > 0) hitCell(state, candidates[0][0], candidates[0][1]);
  if (candidates.length > 1) hitCell(state, candidates[1][0], candidates[1][1]);
}

/**
 * Clear all gems of a given color.
 */
function clearAllOfColor(state, color) {
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.blocked && cell.gem === color && !cell.relic) {
        hitCell(state, r, c);
      }
    }
  }
}

/**
 * Hit a single cell: clear gem, damage crate/vines/marble, update goals.
 */
function hitCell(state, r, c) {
  const cell = state.grid[r][c];
  if (cell.blocked || cell.relic) return;

  // Crate?
  if (cell.crateHp > 0) {
    cell.crateHp--;
    state.events.push({ type: 'obstacle_hit', row: r, col: c, obstacle: 'crate' });
    if (cell.crateHp === 0) {
      updateGoal(state, 'crate');
    }
    return;
  }

  // Vines?
  if (cell.vines) {
    cell.vines = false;
    state.events.push({ type: 'obstacle_hit', row: r, col: c, obstacle: 'vines' });
    updateGoal(state, 'vines');
  }

  // Marble floor?
  if (cell.marbleFloor) {
    cell.marbleFloor = false;
    state.events.push({ type: 'obstacle_hit', row: r, col: c, obstacle: 'marble_floor' });
    updateGoal(state, 'marble_floor');
  }

  // Clear gem/powerup.
  if (cell.gem || cell.powerup) {
    state.score += 10;
    const gem = cell.gem;
    cell.gem = null;
    cell.powerup = null;
    
    // Update gem goal per-gem cleared.
    if (gem) {
      updateGemGoal(state, gem);
    }
  }
}

/**
 * Update goal progress for a given kind.
 */
function updateGoal(state, kind) {
  for (let i = 0; i < state.goals.length; i++) {
    if (state.goals[i].kind === kind) {
      state.progress[i]++;
      break;
    }
  }
}

/**
 * Find all matches on the board.
 */
function findAllMatches(state) {
  const matches = [];
  const rows = state.rows;
  const cols = state.cols;
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));

  // Horizontal runs of 3+.
  for (let r = 0; r < rows; r++) {
    let runStart = 0;
    for (let c = 1; c <= cols; c++) {
      const gem = c < cols ? state.grid[r][c].gem : null;
      const prevGem = state.grid[r][c - 1].gem;
      if (gem !== prevGem || c === cols) {
        const runLen = c - runStart;
        if (runLen >= 3 && prevGem) {
          matches.push({
            type: 'horizontal',
            row: r,
            col: runStart,
            length: runLen,
            gem: prevGem,
            cells: Array.from({ length: runLen }, (_, i) => ({ row: r, col: runStart + i }))
          });
        }
        runStart = c;
      }
    }
  }

  // Vertical runs of 3+.
  for (let c = 0; c < cols; c++) {
    let runStart = 0;
    for (let r = 1; r <= rows; r++) {
      const gem = r < rows ? state.grid[r][c].gem : null;
      const prevGem = state.grid[r - 1][c].gem;
      if (gem !== prevGem || r === rows) {
        const runLen = r - runStart;
        if (runLen >= 3 && prevGem) {
          matches.push({
            type: 'vertical',
            row: runStart,
            col: c,
            length: runLen,
            gem: prevGem,
            cells: Array.from({ length: runLen }, (_, i) => ({ row: runStart + i, col: c }))
          });
        }
        runStart = r;
      }
    }
  }

  return matches;
}

/**
 * Resolve matches: clear cells, spawn power-ups, update goals.
 */
function resolveMatches(state, matches) {
  // Group by gem to detect T/L and square shapes.
  const byGem = {};
  for (const m of matches) {
    if (!byGem[m.gem]) byGem[m.gem] = [];
    byGem[m.gem].push(m);
  }

  // Clear all matched cells.
  const cleared = new Set();
  for (const m of matches) {
    for (const cell of m.cells) {
      const key = `${cell.row},${cell.col}`;
      if (!cleared.has(key)) {
        cleared.add(key);
        hitCell(state, cell.row, cell.col);
      }
    }
  }

  // Damage adjacent crates (Gardenscapes-style).
  const adjacentCrates = new Set();
  for (const m of matches) {
    for (const cell of m.cells) {
      const neighbors = [
        { row: cell.row - 1, col: cell.col },
        { row: cell.row + 1, col: cell.col },
        { row: cell.row, col: cell.col - 1 },
        { row: cell.row, col: cell.col + 1 }
      ];
      
      for (const n of neighbors) {
        if (n.row >= 0 && n.row < state.rows && n.col >= 0 && n.col < state.cols) {
          const neighborCell = state.grid[n.row][n.col];
          if (neighborCell.crateHp > 0) {
            const key = `${n.row},${n.col}`;
            if (!adjacentCrates.has(key)) {
              adjacentCrates.add(key);
              hitCell(state, n.row, n.col);
            }
          }
        }
      }
    }
  }

  // Detect power-up spawns.
  for (const [gem, gemMatches] of Object.entries(byGem)) {
    // 5-in-a-row -> apollo_sun.
    const five = gemMatches.find((m) => m.length >= 5);
    if (five) {
      spawnPowerUp(state, five.row, five.col, 'apollo_sun');
      continue;
    }

    // T/L intersecting -> hephaestus_bomb.
    const horiz = gemMatches.filter((m) => m.type === 'horizontal');
    const vert = gemMatches.filter((m) => m.type === 'vertical');
    for (const h of horiz) {
      for (const v of vert) {
        // Check intersection.
        if (v.col >= h.col && v.col < h.col + h.length && h.row >= v.row && h.row < v.row + v.length) {
          spawnPowerUp(state, h.row, h.col, 'hephaestus_bomb');
          break;
        }
      }
    }

    // 4-in-a-row -> zeus_bolt_h or zeus_bolt_v.
    const four = gemMatches.find((m) => m.length === 4);
    if (four) {
      const powerup = four.type === 'horizontal' ? 'zeus_bolt_v' : 'zeus_bolt_h';
      spawnPowerUp(state, four.row, four.col, powerup);
    }

    // 2x2 square -> artemis_arrow.
    if (gemMatches.length >= 4) {
      // Check for 2x2 by looking at all cells.
      const cellSet = new Set();
      for (const m of gemMatches) {
        for (const cell of m.cells) {
          cellSet.add(`${cell.row},${cell.col}`);
        }
      }
      // Look for 2x2 pattern.
      for (const key of cellSet) {
        const [r, c] = key.split(',').map(Number);
        if (cellSet.has(`${r},${c + 1}`) && cellSet.has(`${r + 1},${c}`) && cellSet.has(`${r + 1},${c + 1}`)) {
          spawnPowerUp(state, r, c, 'artemis_arrow');
          break;
        }
      }
    }
  }

  // Update gem goals per-gem cleared (handled in hitCell now).
}

/**
 * Spawn a power-up at (r,c).
 */
function spawnPowerUp(state, r, c, powerupId) {
  const cell = state.grid[r][c];
  if (!cell.blocked && cell.crateHp === 0 && !cell.relic) {
    cell.powerup = powerupId;
    cell.gem = null; // Power-ups replace gems.
    state.events.push({ type: 'spawn_powerup', row: r, col: c, powerup: powerupId });
  }
}

/**
 * Update goal progress for a gem color.
 */
function updateGemGoal(state, gem) {
  for (let i = 0; i < state.goals.length; i++) {
    if (state.goals[i].kind === 'gem' && state.goals[i].gem === gem) {
      state.progress[i]++;
      break;
    }
  }
}

/**
 * Apply gravity: drop gems and relics down.
 */
function applyGravity(state) {
  for (let c = 0; c < state.cols; c++) {
    let writeRow = state.rows - 1;
    for (let r = state.rows - 1; r >= 0; r--) {
      const cell = state.grid[r][c];
      if (cell.blocked || cell.crateHp > 0 || cell.vines) {
        writeRow = r - 1;
        continue;
      }
      if (cell.gem || cell.powerup || cell.relic) {
        while (
          writeRow > r &&
          (state.grid[writeRow][c].blocked ||
            state.grid[writeRow][c].crateHp > 0 ||
            state.grid[writeRow][c].vines)
        ) {
          writeRow--;
        }
        if (writeRow !== r) {
          const target = state.grid[writeRow][c];
          target.gem = cell.gem;
          target.powerup = cell.powerup;
          target.relic = cell.relic;
          cell.gem = null;
          cell.powerup = null;
          cell.relic = false;
        }
        writeRow--;
      }
    }
  }
}

/**
 * Refill empty cells with new gems.
 */
function refillBoard(state) {
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.blocked && cell.crateHp === 0 && !cell.relic && !cell.gem && !cell.powerup) {
        // Pick a random gem type.
        const gem = state.gemTypes[Math.floor(state.rng() * state.gemTypes.length)];
        cell.gem = gem;
      }
    }
  }
}

/**
 * Check if any relic has reached the bottom-most non-blocked row in its column and collect it.
 */
function checkRelicCollection(state) {
  let collected = false;
  for (let c = 0; c < state.cols; c++) {
    // Find the bottom-most non-blocked row.
    let bottomRow = -1;
    for (let r = state.rows - 1; r >= 0; r--) {
      if (!state.grid[r][c].blocked) {
        bottomRow = r;
        break;
      }
    }
    if (bottomRow === -1) continue;

    // Check if a relic is at that row.
    const cell = state.grid[bottomRow][c];
    if (cell.relic) {
      cell.relic = false;
      state.events.push({ type: 'relic_collected', row: bottomRow, col: c });
      updateGoal(state, 'relic');
      collected = true;
    }
  }
  if (collected) {
    applyGravity(state);
    refillBoard(state);
  }
}

/**
 * Check if all goals are complete.
 */
export function checkGoalsComplete(state) {
  for (let i = 0; i < state.goals.length; i++) {
    if (state.progress[i] < state.goals[i].count) return false;
  }
  return true;
}

/**
 * Calculate stars earned.
 */
export function calculateStars(state) {
  if (state.status !== 'won') return 0;
  const ratio = state.movesLeft / state.maxMoves;
  if (ratio >= 0.35) return 3;
  if (ratio >= 0.15) return 2;
  return 1;
}

/**
 * Calculate coins earned.
 */
export function calculateCoins(state) {
  if (state.status !== 'won') return 0;
  return 40 + state.movesLeft * 8 + calculateStars(state) * 15;
}

/**
 * Use a booster without consuming a move.
 */
export function useBooster(state, boosterId, target = null) {
  if (state.status !== 'playing') {
    return { ok: false, reason: 'game_over', events: [], steps: [], status: state.status };
  }

  state.events = [];

  switch (boosterId) {
    case 'hammer':
      if (!target || typeof target.row !== 'number' || typeof target.col !== 'number') {
        return { ok: false, reason: 'invalid_target', events: [], steps: [], status: state.status };
      }
      if (target.row < 0 || target.row >= state.rows || target.col < 0 || target.col >= state.cols) {
        return { ok: false, reason: 'invalid_target', events: [], steps: [], status: state.status };
      }
      const cell = state.grid[target.row][target.col];
      if (cell.blocked) {
        return { ok: false, reason: 'blocked', events: [], steps: [], status: state.status };
      }
      // Damage crate/vines/marble or clear gem (and count gem goal if applicable).
      if (cell.gem && cell.crateHp === 0 && !cell.vines) {
        updateGemGoal(state, cell.gem);
      }
      hitCell(state, target.row, target.col);
      state.events.push({ type: 'explosion', row: target.row, col: target.col, radius: 1 });
      applyGravity(state);
      refillBoard(state);
      checkRelicCollection(state);
      break;

    case 'whirlwind':
      shuffleBoard(state);
      break;

    case 'bolt_start': {
      // Convert a random movable normal gem into zeus_bolt_h or zeus_bolt_v.
      const candidates = [];
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const cell = state.grid[r][c];
          if (!cell.blocked && cell.crateHp === 0 && !cell.relic && cell.gem && !cell.powerup) {
            candidates.push({ r, c });
          }
        }
      }
      if (candidates.length === 0) {
        return { ok: false, reason: 'no_candidates', events: [], steps: [], status: state.status };
      }
      const pick = candidates[Math.floor(state.rng() * candidates.length)];
      const cell = state.grid[pick.r][pick.c];
      cell.powerup = state.rng() < 0.5 ? 'zeus_bolt_h' : 'zeus_bolt_v';
      cell.gem = null;
      state.events.push({ type: 'spawn_powerup', row: pick.r, col: pick.c, powerup: cell.powerup });
      break;
    }

    default:
      return { ok: false, reason: 'unknown_booster', events: [], steps: [], status: state.status };
  }

  // Check win/loss after booster.
  if (checkGoalsComplete(state)) {
    state.status = 'won';
    state.events.push({ type: 'win' });
  } else if (state.movesLeft <= 0) {
    state.status = 'lost';
    state.events.push({ type: 'lose' });
  } else if (findValidMoves(state).length === 0) {
    shuffleBoard(state);
  }

  return { ok: true, events: state.events, steps: [], status: state.status };
}

/**
 * Clone grid snapshot for animation timeline.
 */
function cloneGridSnapshot(grid) {
  return grid.map(row => 
    row.map(cell => ({
      gem: cell.gem,
      powerup: cell.powerup,
      crateHp: cell.crateHp,
      vines: cell.vines,
      marbleFloor: cell.marbleFloor,
      relic: cell.relic,
      blocked: cell.blocked
    }))
  );
}

function runGravityAndPushFallStep(state, steps) {
  const gridBeforeGravity = cloneGridSnapshot(state.grid);
  applyGravity(state);
  refillBoard(state);
  checkRelicCollection(state);
  const gridAfterFall = cloneGridSnapshot(state.grid);
  const progressAfterFall = [...state.progress];

  const fallMoves = [];
  for (let c = 0; c < state.cols; c++) {
    let spawnOffset = -1;
    for (let r = 0; r < state.rows; r++) {
      const beforeCell = gridBeforeGravity[r][c];
      const afterCell = gridAfterFall[r][c];
      if (
        !beforeCell.gem &&
        !beforeCell.powerup &&
        !beforeCell.relic &&
        (afterCell.gem || afterCell.powerup || afterCell.relic)
      ) {
        fallMoves.push({
          fromRow: spawnOffset,
          toRow: r,
          col: c,
          gem: afterCell.gem,
          powerup: afterCell.powerup,
          relic: afterCell.relic,
          isNew: true
        });
        spawnOffset--;
      }
    }
  }

  steps.push({
    phase: 'fall',
    moves: fallMoves,
    gridAfter: gridAfterFall,
    progressAfter: progressAfterFall,
    duration: 230
  });
}

/**
 * Activate a power-up directly at (row, col) via double-tap.
 */
export function activatePowerUpAt(state, row, col) {
  if (state.status !== 'playing') {
    return { ok: false, reason: 'game_over', events: [], steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  if (row < 0 || row >= state.rows || col < 0 || col >= state.cols) {
    return { ok: false, reason: 'out_of_bounds', events: [], steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  const cell = state.grid[row][col];
  if (!cell.powerup) {
    return { ok: false, reason: 'no_powerup', events: [], steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  if (cell.crateHp > 0 || cell.vines) {
    return { ok: false, reason: 'blocked_cell', events: [], steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  state.events = [];
  state.movesLeft--;

  // Capture grid before activation for animation.
  const gridBeforeActivation = cloneGridSnapshot(state.grid);

  // Activate the power-up.
  const result = activatePowerUp(state, row, col, cell.powerup);

  if (!result || !result.ok) {
    return { ok: false, reason: 'activation_failed', events: state.events, steps: [], cascades: 0, movesLeft: state.movesLeft, status: state.status, score: state.score };
  }

  const steps = [];
  steps.push({
    phase: 'pop',
    combo: 1,
    matchedCells: [{ row, col, gem: null }],
    spawnedPowerups: [],
    events: state.events.slice(),
    gridBefore: gridBeforeActivation,
    gridAfter: cloneGridSnapshot(state.grid),
    progressAfter: [...state.progress],
    duration: 220
  });
  runGravityAndPushFallStep(state, steps);

  // Resolve any resulting cascade matches.
  let cascades = 0;
  let hadMatch = true;

  while (hadMatch && cascades < 25) {
    const matches = findAllMatches(state);
    if (matches.length === 0) break;
    hadMatch = true;
    cascades++;
    state.combo = cascades;

    const matchedCells = [];
    for (const m of matches) {
      for (const mCell of m.cells) {
        matchedCells.push({ row: mCell.row, col: mCell.col, gem: m.gem });
      }
    }

    // Capture grid before pop for animation.
    const gridBeforePop = cloneGridSnapshot(state.grid);

    state.events.push({ type: 'match', combo: cascades, gem: matches[0].gem, cells: matchedCells.map(c => ({ row: c.row, col: c.col })) });
    resolveMatches(state, matches);

    const gridAfterPop = cloneGridSnapshot(state.grid);
    const progressAfterPop = [...state.progress];
    const spawnedPowerups = state.events.filter(e => e.type === 'spawn_powerup').map(e => ({ row: e.row, col: e.col, powerup: e.powerup }));

    steps.push({
      phase: 'pop',
      combo: cascades,
      matchedCells,
      spawnedPowerups,
      events: state.events.slice(),
      gridBefore: gridBeforePop,
      gridAfter: gridAfterPop,
      progressAfter: progressAfterPop,
      duration: 220
    });

    runGravityAndPushFallStep(state, steps);
  }

  state.combo = 0;

  // Check win/loss.
  if (checkGoalsComplete(state)) {
    state.status = 'won';
    state.events.push({ type: 'win' });
  } else if (state.movesLeft <= 0) {
    state.status = 'lost';
    state.events.push({ type: 'lose' });
  } else if (findValidMoves(state).length === 0) {
    shuffleBoard(state);
  }

  return {
    ok: true,
    events: state.events,
    steps,
    cascades,
    movesLeft: state.movesLeft,
    status: state.status,
    score: state.score
  };
}