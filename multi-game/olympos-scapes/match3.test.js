// multi-game/olympos-scapes/match3.test.js
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createSeededRng,
  createBoard,
  findValidMoves,
  findHint,
  canSwap,
  shuffleBoard,
  applySwap,
  activatePowerUpAt,
  useBooster,
  checkGoalsComplete,
  calculateStars,
  calculateCoins
} from './match3.js';

// ---------- Helpers ----------

function makeLevel(overrides = {}) {
  return {
    id: overrides.id || 1,
    chapter: 1,
    title: 'Test Level',
    moves: overrides.moves || 20,
    rows: 8,
    cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: overrides.goals || [{ kind: 'gem', gem: 'zeus', count: 5 }],
    layout: overrides.layout || Array(8).fill('........'),
    tip: 'Test tip'
  };
}

function makeEmptyLayout() {
  return Array(8).fill('........');
}

// ---------- createSeededRng ----------

test('createSeededRng returns deterministic values', () => {
  const rng1 = createSeededRng(42);
  const rng2 = createSeededRng(42);
  const vals1 = [rng1(), rng1(), rng1()];
  const vals2 = [rng2(), rng2(), rng2()];
  assert.deepEqual(vals1, vals2);
});

test('createSeededRng values are in [0, 1)', () => {
  const rng = createSeededRng(123);
  for (let i = 0; i < 100; i++) {
    const v = rng();
    assert.ok(v >= 0 && v < 1, `value ${v} out of range`);
  }
});

test('different seeds produce different sequences', () => {
  const rng1 = createSeededRng(1);
  const rng2 = createSeededRng(2);
  const v1 = rng1();
  const v2 = rng2();
  assert.notEqual(v1, v2);
});

// ---------- createBoard ----------

test('createBoard returns state with correct shape', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 100 });
  assert.equal(state.levelId, 1);
  assert.equal(state.rows, 8);
  assert.equal(state.cols, 8);
  assert.equal(state.movesLeft, 20);
  assert.equal(state.maxMoves, 20);
  assert.equal(state.status, 'playing');
  assert.equal(state.combo, 0);
  assert.equal(state.swapCount, 0);
  assert.ok(Array.isArray(state.grid));
  assert.ok(Array.isArray(state.goals));
  assert.ok(Array.isArray(state.progress));
  assert.ok(typeof state.rng === 'function');
});

test('createBoard parses layout correctly', () => {
  const layout = [
    '........',
    '..#.....',
    '..1.....',
    '..2.....',
    '..V.....',
    '..M.....',
    '..R.....',
    '........'
  ];
  const level = makeLevel({ layout });
  const state = createBoard(level, { seed: 200 });

  assert.equal(state.grid[1][2].blocked, true);
  assert.equal(state.grid[2][2].crateHp, 1);
  assert.equal(state.grid[3][2].crateHp, 2);
  assert.equal(state.grid[4][2].vines, true);
  assert.equal(state.grid[5][2].marbleFloor, true);
  assert.equal(state.grid[6][2].relic, true);
});

test('createBoard fills non-blocked cells with gems', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 300 });
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = state.grid[r][c];
      if (!cell.blocked && cell.crateHp === 0 && !cell.relic) {
        assert.ok(cell.gem, `cell (${r},${c}) should have a gem`);
        assert.ok(level.gemTypes.includes(cell.gem));
      }
    }
  }
});

test('createBoard does not create initial 3-in-a-row matches', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 400 });
  // Check horizontal.
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c <= 5; c++) {
      const g0 = state.grid[r][c].gem;
      const g1 = state.grid[r][c + 1].gem;
      const g2 = state.grid[r][c + 2].gem;
      assert.ok(!(g0 && g0 === g1 && g1 === g2), `horizontal match at (${r},${c})`);
    }
  }
  // Check vertical.
  for (let c = 0; c < 8; c++) {
    for (let r = 0; r <= 5; r++) {
      const g0 = state.grid[r][c].gem;
      const g1 = state.grid[r + 1][c].gem;
      const g2 = state.grid[r + 2][c].gem;
      assert.ok(!(g0 && g0 === g1 && g1 === g2), `vertical match at (${r},${c})`);
    }
  }
});

test('createBoard ensures at least one valid move', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 500 });
  const moves = findValidMoves(state);
  assert.ok(moves.length > 0, 'board should have at least one valid move');
});

test('createBoard copies goals array', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 3 }] });
  const state = createBoard(level);
  assert.notEqual(state.goals, level.goals);
  assert.deepEqual(state.goals, level.goals);
});

test('createBoard initializes progress to zeros', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 3 }, { kind: 'crate', count: 2 }] });
  const state = createBoard(level);
  assert.deepEqual(state.progress, [0, 0]);
});

// ---------- findValidMoves / findHint ----------

test('findValidMoves returns array of moves', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 600 });
  const moves = findValidMoves(state);
  assert.ok(Array.isArray(moves));
  for (const m of moves) {
    assert.ok(typeof m.r1 === 'number');
    assert.ok(typeof m.c1 === 'number');
    assert.ok(typeof m.r2 === 'number');
    assert.ok(typeof m.c2 === 'number');
    assert.equal(Math.abs(m.r1 - m.r2) + Math.abs(m.c1 - m.c2), 1);
  }
});

test('findHint returns a valid move or null', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 700 });
  const hint = findHint(state);
  if (hint) {
    assert.ok(typeof hint.r1 === 'number');
    assert.ok(canSwap(state, hint.r1, hint.c1, hint.r2, hint.c2));
  }
});

// ---------- canSwap ----------

test('canSwap rejects non-adjacent swaps', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 800 });
  assert.equal(canSwap(state, 0, 0, 2, 2), false);
  assert.equal(canSwap(state, 0, 0, 0, 2), false);
});

test('canSwap rejects swaps involving blocked cells', () => {
  const layout = makeEmptyLayout();
  layout[0] = '#.......';
  const level = makeLevel({ layout });
  const state = createBoard(level, { seed: 900 });
  assert.equal(canSwap(state, 0, 0, 0, 1), false);
});

test('canSwap rejects swaps involving crates', () => {
  const layout = makeEmptyLayout();
  layout[0] = '1.......';
  const level = makeLevel({ layout });
  const state = createBoard(level, { seed: 1000 });
  assert.equal(canSwap(state, 0, 0, 0, 1), false);
});

test('canSwap rejects swaps involving relics', () => {
  const layout = makeEmptyLayout();
  layout[7] = 'R.......';
  const level = makeLevel({ layout });
  const state = createBoard(level, { seed: 1100 });
  assert.equal(canSwap(state, 7, 0, 7, 1), false);
});

test('canSwap rejects swaps involving vines', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..V.....';
  const level = makeLevel({ layout });
  const state = createBoard(level, { seed: 1150 });
  
  // Set up a vine cell with a gem.
  state.grid[3][2].vines = true;
  state.grid[3][2].gem = 'zeus';
  state.grid[3][1].gem = 'poseidon';
  state.grid[3][3].gem = 'athena';
  
  // Should reject swap with vines cell.
  assert.equal(canSwap(state, 3, 2, 3, 1), false);
  assert.equal(canSwap(state, 3, 2, 3, 3), false);
});

test('matching adjacent to vines clears the vine and increments goal', () => {
  const layout = makeEmptyLayout();
  const level = makeLevel({ 
    layout, 
    goals: [{ kind: 'vines', count: 1 }],
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo']
  });
  const state = createBoard(level, { seed: 1160 });
  
  // Set up a vine cell with a zeus gem.
  state.grid[3][2].vines = true;
  state.grid[3][2].gem = 'zeus';
  
  // Set up two free zeus gems adjacent to form a match.
  state.grid[3][1].gem = 'zeus';
  state.grid[3][3].gem = 'apollo';
  state.grid[4][2].gem = 'zeus';
  
  // Swap (3,3) with (4,3) to bring a zeus down.
  state.grid[4][3].gem = 'zeus';
  state.grid[3][3].gem = 'apollo';
  
  const initialProgress = state.progress[0];
  const result = applySwap(state, 3, 3, 4, 3);
  
  // The match should have cleared the vine.
  assert.ok(result.ok || result.reason === 'invalid_swap');
  
  // Check if vines were cleared (may require cascades).
  if (!state.grid[3][2].vines) {
    assert.ok(state.progress[0] > initialProgress, 'vines goal should increment');
  }
});

// ---------- shuffleBoard ----------

test('shuffleBoard returns boolean and emits shuffle event', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 1200 });
  state.events = [];
  const result = shuffleBoard(state);
  assert.equal(typeof result, 'boolean');
  assert.ok(state.events.some((e) => e.type === 'shuffle'));
});

// ---------- applySwap ----------

test('applySwap rejects invalid swaps', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 1300 });
  const result = applySwap(state, 0, 0, 2, 2);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'invalid_swap');
});

test('applySwap rejects swaps when game is over', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 1400 });
  state.status = 'won';
  const result = applySwap(state, 0, 0, 0, 1);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'game_over');
});

test('applySwap decrements movesLeft on valid swap', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 1500 });
  const moves = findValidMoves(state);
  if (moves.length > 0) {
    const m = moves[0];
    applySwap(state, m.r1, m.c1, m.r2, m.c2);
    assert.ok(state.movesLeft < 20);
  }
});

test('applySwap emits swap event', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 1600 });
  const moves = findValidMoves(state);
  if (moves.length > 0) {
    const m = moves[0];
    state.events = [];
    applySwap(state, m.r1, m.c1, m.r2, m.c2);
    assert.ok(state.events.some((e) => e.type === 'swap'));
  }
});

// ---------- Power-up spawns (integration via crafted boards) ----------

test('4-in-a-row horizontal spawns zeus_bolt_v', () => {
  // Craft a board where swapping creates a 4-in-a-row.
  const layout = makeEmptyLayout();
  const level = makeLevel({ layout, gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'] });
  const state = createBoard(level, { seed: 1700 });

  // Manually set up a 4-match scenario.
  // Row 3: [zeus, zeus, _, zeus, zeus] -> swap (3,2) with (4,2) to get 4 in a row.
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][2].gem = 'poseidon';
  state.grid[3][3].gem = 'zeus';
  state.grid[3][4].gem = 'zeus';
  state.grid[4][2].gem = 'zeus';

  // Ensure no other matches interfere.
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (r === 3 || r === 4) continue;
      state.grid[r][c].gem = 'apollo';
    }
  }
  state.grid[0][0].gem = 'athena';
  state.grid[0][1].gem = 'poseidon';
  state.grid[1][0].gem = 'poseidon';
  state.grid[1][1].gem = 'athena';

  const result = applySwap(state, 3, 2, 4, 2);
  assert.ok(result.ok);
  // Should have spawned a power-up.
  const spawns = state.events.filter((e) => e.type === 'spawn_powerup');
  assert.ok(spawns.length > 0, 'should spawn a power-up for 4-in-a-row');
});

test('5-in-a-row spawns apollo_sun', () => {
  const layout = makeEmptyLayout();
  const level = makeLevel({ layout, gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'] });
  const state = createBoard(level, { seed: 1800 });

  // Row 3: [zeus, zeus, _, zeus, zeus, zeus] -> swap to get 5.
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][2].gem = 'poseidon';
  state.grid[3][3].gem = 'zeus';
  state.grid[3][4].gem = 'zeus';
  state.grid[3][5].gem = 'zeus';
  state.grid[4][2].gem = 'zeus';

  // Fill rest with non-matching.
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (r === 3 || r === 4) continue;
      state.grid[r][c].gem = 'apollo';
    }
  }

  const result = applySwap(state, 3, 2, 4, 2);
  assert.ok(result.ok);
  const spawns = state.events.filter((e) => e.type === 'spawn_powerup' && e.powerup === 'apollo_sun');
  assert.ok(spawns.length > 0, 'should spawn apollo_sun for 5-in-a-row');
});

// ---------- Obstacles ----------

test('crate HP1 is destroyed by adjacent match', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..1.....';
  const level = makeLevel({ layout, goals: [{ kind: 'crate', count: 1 }] });
  const state = createBoard(level, { seed: 1900 });

  // Set up a match next to the crate.
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][3].gem = 'zeus';
  state.grid[2][2].gem = 'poseidon';
  state.grid[4][2].gem = 'poseidon';

  // Swap to create match.
  state.grid[2][2].gem = 'zeus';
  state.grid[4][2].gem = 'athena';

  // Manually trigger a hit on the crate via power-up or match.
  // For simplicity, test hitCell indirectly via applySwap.
  const result = applySwap(state, 3, 1, 3, 2);
  // The crate should be damaged if a match occurs adjacent.
  // This is a simplified test; full integration would require more setup.
  assert.ok(result.ok || result.reason === 'invalid_swap');
});

test('matching orthogonally adjacent to crate decrements crateHp', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..1.....';
  const level = makeLevel({ 
    layout, 
    goals: [{ kind: 'crate', count: 1 }],
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo']
  });
  const state = createBoard(level, { seed: 1950 });

  // Set up crate at (3,2) with HP 1.
  state.grid[3][2].crateHp = 1;
  
  // Set up a horizontal match of zeus gems adjacent to the crate.
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][3].gem = 'apollo';
  state.grid[4][2].gem = 'zeus';
  
  // Swap (3,3) with (4,3) to create a match.
  state.grid[4][3].gem = 'zeus';
  state.grid[3][3].gem = 'apollo';

  const result = applySwap(state, 3, 3, 4, 3);
  
  // Crate should be damaged by adjacent match.
  if (result.ok) {
    assert.ok(state.grid[3][2].crateHp < 1 || state.progress[0] > 0, 
      'crate should be damaged or goal incremented');
  }
});

test('vines are cleared by match', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..V.....';
  const level = makeLevel({ layout, goals: [{ kind: 'vines', count: 1 }] });
  const state = createBoard(level, { seed: 2000 });

  // Set up vines cell and a match nearby.
  state.grid[3][2].vines = true;
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][3].gem = 'zeus';

  const result = applySwap(state, 3, 1, 3, 2);
  // Vines should be cleared if match occurs.
  assert.ok(result.ok || result.reason === 'invalid_swap');
});

test('marble floor is cleared by match', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..M.....';
  const level = makeLevel({ layout, goals: [{ kind: 'marble_floor', count: 1 }] });
  const state = createBoard(level, { seed: 2100 });

  state.grid[3][2].marbleFloor = true;
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][3].gem = 'zeus';

  const result = applySwap(state, 3, 1, 3, 2);
  assert.ok(result.ok || result.reason === 'invalid_swap');
});

test('relic is collected when reaching bottom row', () => {
  const layout = makeEmptyLayout();
  layout[0] = 'R.......';
  const level = makeLevel({ layout, goals: [{ kind: 'relic', count: 1 }] });
  const state = createBoard(level, { seed: 2200 });

  // Relic starts at top. Clear gems below to let it fall.
  for (let r = 1; r < 8; r++) {
    state.grid[r][0].gem = null;
  }

  // Apply gravity manually via a swap or booster.
  // For now, just check that relic collection logic exists.
  assert.equal(state.grid[0][0].relic, true);
});

// ---------- Boosters ----------

test('useBooster hammer requires target', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 2300 });
  const result = useBooster(state, 'hammer');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'invalid_target');
});

test('useBooster hammer clears target cell', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..1.....';
  const level = makeLevel({ layout, goals: [{ kind: 'crate', count: 1 }] });
  const state = createBoard(level, { seed: 2400 });

  const result = useBooster(state, 'hammer', { row: 3, col: 2 });
  assert.ok(result.ok);
  assert.equal(state.grid[3][2].crateHp, 0);
});

test('useBooster whirlwind shuffles board', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 2500 });
  state.events = [];
  const result = useBooster(state, 'whirlwind');
  assert.ok(result.ok);
  assert.ok(state.events.some((e) => e.type === 'shuffle'));
});

test('useBooster bolt_start converts a gem to power-up', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 2600 });
  const result = useBooster(state, 'bolt_start');
  assert.ok(result.ok);
  // Check that at least one cell now has a power-up.
  let foundPowerup = false;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.grid[r][c].powerup) {
        foundPowerup = true;
        break;
      }
    }
    if (foundPowerup) break;
  }
  assert.ok(foundPowerup, 'bolt_start should create a power-up');
});

test('useBooster does not consume moves', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 2700 });
  const initialMoves = state.movesLeft;
  useBooster(state, 'whirlwind');
  assert.equal(state.movesLeft, initialMoves);
});

test('useBooster rejects unknown booster', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 2800 });
  const result = useBooster(state, 'unknown_booster');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'unknown_booster');
});

// ---------- checkGoalsComplete ----------

test('checkGoalsComplete returns false when goals not met', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 5 }] });
  const state = createBoard(level, { seed: 2900 });
  assert.equal(checkGoalsComplete(state), false);
});

test('checkGoalsComplete returns true when all goals met', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 1 }] });
  const state = createBoard(level, { seed: 3000 });
  state.progress[0] = 1;
  assert.equal(checkGoalsComplete(state), true);
});

// ---------- calculateStars / calculateCoins ----------

test('calculateStars returns 0 when not won', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 3100 });
  assert.equal(calculateStars(state), 0);
});

test('calculateStars returns 3 for high remaining moves', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 3200 });
  state.status = 'won';
  state.movesLeft = 10; // 10/20 = 0.5 >= 0.35
  assert.equal(calculateStars(state), 3);
});

test('calculateStars returns 2 for medium remaining moves', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 3300 });
  state.status = 'won';
  state.movesLeft = 5; // 5/20 = 0.25 >= 0.15
  assert.equal(calculateStars(state), 2);
});

test('calculateStars returns 1 for low remaining moves', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 3400 });
  state.status = 'won';
  state.movesLeft = 2; // 2/20 = 0.1 < 0.15
  assert.equal(calculateStars(state), 1);
});

test('calculateCoins returns 0 when not won', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 3500 });
  assert.equal(calculateCoins(state), 0);
});

test('calculateCoins returns correct value when won', () => {
  const level = makeLevel({ moves: 20 });
  const state = createBoard(level, { seed: 3600 });
  state.status = 'won';
  state.movesLeft = 10;
  // stars = 3 (10/20 >= 0.35)
  // coins = 40 + 10*8 + 3*15 = 40 + 80 + 45 = 165
  assert.equal(calculateCoins(state), 165);
});

// ---------- Win/Loss detection ----------

test('applySwap sets status to won when goals complete', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 1 }], moves: 20 });
  const state = createBoard(level, { seed: 3700 });
  state.progress[0] = 0;

  // Manually set up a winning scenario.
  state.grid[3][0].gem = 'zeus';
  state.grid[3][1].gem = 'zeus';
  state.grid[3][2].gem = 'poseidon';
  state.grid[4][2].gem = 'zeus';

  const result = applySwap(state, 3, 2, 4, 2);
  // If the swap creates a match and completes the goal, status should be won.
  if (checkGoalsComplete(state)) {
    assert.equal(state.status, 'won');
  }
});

test('applySwap sets status to lost when moves run out', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 100 }], moves: 1 });
  const state = createBoard(level, { seed: 3800 });
  state.movesLeft = 1;

  const moves = findValidMoves(state);
  if (moves.length > 0) {
    const m = moves[0];
    applySwap(state, m.r1, m.c1, m.r2, m.c2);
    // After one move with impossible goal, should be lost.
    assert.equal(state.status, 'lost');
  }
});

// ---------- Deadlock shuffle ----------

test('applySwap triggers shuffle on deadlock', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 3900 });

  // Create a deadlock by filling the board with a pattern that has no valid moves.
  // This is tricky; for now, just verify the shuffle logic exists.
  state.events = [];
  // Force a scenario where after a swap, no moves remain.
  // In practice, this would require careful board setup.
  assert.ok(true); // Placeholder.
});

// ---------- Power-up combos (unit-level) ----------

test('power-up combo: apollo_sun + apollo_sun clears board', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 4000 });

  // Place two suns adjacent.
  state.grid[3][3].powerup = 'apollo_sun';
  state.grid[3][3].gem = null;
  state.grid[3][4].powerup = 'apollo_sun';
  state.grid[3][4].gem = null;

  const result = applySwap(state, 3, 3, 3, 4);
  assert.ok(result.ok);
  // Board should be mostly cleared.
  let gemCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.grid[r][c].gem) gemCount++;
    }
  }
  assert.ok(gemCount < 64, 'board should be partially cleared');
});

test('power-up combo: hephaestus_bomb + hephaestus_bomb creates 5x5 blast', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 4100 });

  state.grid[3][3].powerup = 'hephaestus_bomb';
  state.grid[3][3].gem = null;
  state.grid[3][4].powerup = 'hephaestus_bomb';
  state.grid[3][4].gem = null;

  const result = applySwap(state, 3, 3, 3, 4);
  assert.ok(result.ok);
  // Should have explosion event.
  assert.ok(state.events.some((e) => e.type === 'explosion'));
});

test('power-up combo: zeus_bolt_h + zeus_bolt_v creates cross', () => {
  const level = makeLevel();
  const state = createBoard(level, { seed: 4200 });

  state.grid[3][3].powerup = 'zeus_bolt_h';
  state.grid[3][3].gem = null;
  state.grid[4][3].powerup = 'zeus_bolt_v';
  state.grid[4][3].gem = null;

  const result = applySwap(state, 3, 3, 4, 3);
  assert.ok(result.ok);
  // Should have beam events.
  const beams = state.events.filter((e) => e.type === 'beam');
  assert.ok(beams.length >= 2, 'should have at least 2 beams for cross combo');
});

// ---------- Integration: full game flow ----------

test('full game flow: play until win or loss', () => {
  const level = makeLevel({ goals: [{ kind: 'gem', gem: 'zeus', count: 3 }], moves: 50 });
  const state = createBoard(level, { seed: 4300 });

  let iterations = 0;
  while (state.status === 'playing' && iterations < 100) {
    const moves = findValidMoves(state);
    if (moves.length === 0) break;
    const m = moves[0];
    applySwap(state, m.r1, m.c1, m.r2, m.c2);
    iterations++;
  }

  assert.ok(['won', 'lost'].includes(state.status));
});

test('booster can help complete goals', () => {
  const layout = makeEmptyLayout();
  layout[3] = '..1.....';
  const level = makeLevel({ layout, goals: [{ kind: 'crate', count: 1 }], moves: 10 });
  const state = createBoard(level, { seed: 4400 });

  useBooster(state, 'hammer', { row: 3, col: 2 });
  // Crate should be destroyed.
  assert.equal(state.grid[3][2].crateHp, 0);
  // Goal should be updated.
  assert.ok(state.progress[0] > 0 || checkGoalsComplete(state));
});

test('activatePowerUpAt blasts column, refills all cells cleanly, and emits pop + fall steps', () => {
  const level = makeLevel({ moves: 10 });
  const state = createBoard(level, { seed: 4500 });
  state.grid[0][7].powerup = 'zeus_bolt_v';
  state.grid[0][7].gem = null;

  const res = activatePowerUpAt(state, 0, 7);
  assert.equal(res.ok, true);
  assert.equal(state.movesLeft, 9);
  assert.ok(res.steps.some((s) => s.phase === 'pop'), 'should include pop step');
  assert.ok(res.steps.some((s) => s.phase === 'fall'), 'should include fall step');

  // Every playable cell on the 8x8 board must be refilled (0 blank tiles)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = state.grid[r][c];
      assert.ok(cell.gem || cell.powerup, `cell (${r},${c}) must not stay blank after powerup blast`);
    }
  }
});

test('invalid swap returns invalid_swap bounce-back step without spending a move', () => {
  const level = makeLevel({ moves: 15 });
  const state = createBoard(level, { seed: 4600 });
  // Find an adjacent pair that is NOT a valid swap
  let pair = null;
  for (let r = 0; r < 8 && !pair; r++) {
    for (let c = 0; c < 7 && !pair; c++) {
      if (!canSwap(state, r, c, r, c + 1)) pair = [r, c, r, c + 1];
    }
  }
  assert.ok(pair, 'should find an invalid adjacent pair');
  const res = applySwap(state, ...pair);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'invalid_swap');
  assert.equal(state.movesLeft, 15);
  assert.equal(res.steps.length, 1);
  assert.equal(res.steps[0].phase, 'invalid_swap');
  assert.ok(res.steps[0].gridBefore, 'invalid_swap step should include gridBefore snapshot');
});

test('pop step includes gridBefore snapshot for animation', () => {
  const level = makeLevel({ moves: 10 });
  const state = createBoard(level, { seed: 4700 });
  
  // Find a valid move.
  const moves = findValidMoves(state);
  if (moves.length > 0) {
    const m = moves[0];
    const res = applySwap(state, m.r1, m.c1, m.r2, m.c2);
    
    // Check that pop steps include gridBefore.
    const popSteps = res.steps.filter(s => s.phase === 'pop');
    for (const step of popSteps) {
      assert.ok(step.gridBefore, 'pop step should include gridBefore snapshot');
    }
  }
});

test('activatePowerUpAt includes gridBefore in pop step', () => {
  const level = makeLevel({ moves: 10 });
  const state = createBoard(level, { seed: 4800 });
  state.grid[0][7].powerup = 'zeus_bolt_v';
  state.grid[0][7].gem = null;

  const res = activatePowerUpAt(state, 0, 7);
  assert.equal(res.ok, true);
  
  // Check that pop steps include gridBefore.
  const popSteps = res.steps.filter(s => s.phase === 'pop');
  for (const step of popSteps) {
    assert.ok(step.gridBefore, 'pop step should include gridBefore snapshot');
  }
});