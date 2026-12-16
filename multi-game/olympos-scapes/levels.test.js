// multi-game/olympos-scapes/levels.test.js
import test from 'node:test';
import assert from 'node:assert/strict';

import { LEVELS, getLevel, getLevelsByChapter } from './levels.js';
import { createBoard, findValidMoves, findHint, applySwap } from './match3.js';

// ---------- Level structure tests ----------

test('LEVELS array has exactly 20 levels', () => {
  assert.equal(LEVELS.length, 20);
});

test('all levels have IDs 1..20 in order', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    assert.equal(LEVELS[i].id, i + 1, `Level at index ${i} should have id ${i + 1}`);
  }
});

test('all levels have required properties', () => {
  for (const level of LEVELS) {
    assert.ok(level.id, `Level missing id`);
    assert.ok(level.chapter >= 1 && level.chapter <= 3, `Level ${level.id} has invalid chapter`);
    assert.ok(level.title && typeof level.title === 'string', `Level ${level.id} missing title`);
    assert.ok(level.moves > 0, `Level ${level.id} has invalid moves`);
    assert.equal(level.rows, 8, `Level ${level.id} rows must be 8`);
    assert.equal(level.cols, 8, `Level ${level.id} cols must be 8`);
    assert.ok(Array.isArray(level.gemTypes) && level.gemTypes.length >= 3, `Level ${level.id} needs at least 3 gem types`);
    assert.ok(Array.isArray(level.goals) && level.goals.length > 0, `Level ${level.id} needs at least one goal`);
    assert.ok(Array.isArray(level.layout) && level.layout.length === 8, `Level ${level.id} layout must have 8 rows`);
    assert.ok(level.tip && typeof level.tip === 'string', `Level ${level.id} missing tip`);
  }
});

test('all layouts are 8x8', () => {
  for (const level of LEVELS) {
    assert.equal(level.layout.length, 8, `Level ${level.id} layout must have 8 rows`);
    for (let r = 0; r < 8; r++) {
      assert.equal(level.layout[r].length, 8, `Level ${level.id} row ${r} must have 8 characters`);
    }
  }
});

test('all gemTypes are valid gem IDs', () => {
  const validGems = ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'];
  for (const level of LEVELS) {
    for (const gem of level.gemTypes) {
      assert.ok(validGems.includes(gem), `Level ${level.id} has invalid gem type: ${gem}`);
    }
  }
});

test('all goals have valid structure', () => {
  const validKinds = ['gem', 'crate', 'vines', 'marble_floor', 'relic'];
  for (const level of LEVELS) {
    for (const goal of level.goals) {
      assert.ok(validKinds.includes(goal.kind), `Level ${level.id} has invalid goal kind: ${goal.kind}`);
      assert.ok(goal.count > 0, `Level ${level.id} goal count must be positive`);
      if (goal.kind === 'gem') {
        assert.ok(level.gemTypes.includes(goal.gem), `Level ${level.id} gem goal references gem not in level's gemTypes`);
      }
    }
  }
});

// ---------- Obstacle goal count validation ----------

test('crate goals do not exceed crate count in layout', () => {
  for (const level of LEVELS) {
    const crateCount = level.layout.join('').split(/[12]/).length - 1;
    for (const goal of level.goals) {
      if (goal.kind === 'crate') {
        assert.ok(goal.count <= crateCount, `Level ${level.id} crate goal (${goal.count}) exceeds layout crates (${crateCount})`);
      }
    }
  }
});

test('vines goals do not exceed vines count in layout', () => {
  for (const level of LEVELS) {
    const vinesCount = level.layout.join('').split('V').length - 1;
    for (const goal of level.goals) {
      if (goal.kind === 'vines') {
        assert.ok(goal.count <= vinesCount, `Level ${level.id} vines goal (${goal.count}) exceeds layout vines (${vinesCount})`);
      }
    }
  }
});

test('marble_floor goals do not exceed marble count in layout', () => {
  for (const level of LEVELS) {
    const marbleCount = level.layout.join('').split('M').length - 1;
    for (const goal of level.goals) {
      if (goal.kind === 'marble_floor') {
        assert.ok(goal.count <= marbleCount, `Level ${level.id} marble_floor goal (${goal.count}) exceeds layout marble (${marbleCount})`);
      }
    }
  }
});

test('relic goals do not exceed relic count in layout', () => {
  for (const level of LEVELS) {
    const relicCount = level.layout.join('').split('R').length - 1;
    for (const goal of level.goals) {
      if (goal.kind === 'relic') {
        assert.ok(goal.count <= relicCount, `Level ${level.id} relic goal (${goal.count}) exceeds layout relics (${relicCount})`);
      }
    }
  }
});

// ---------- Relic path validation ----------

test('relics have clear downward path and are not on bottom row', () => {
  for (const level of LEVELS) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (level.layout[r][c] === 'R') {
          // Relic should not be on the bottom row.
          assert.ok(r < 7, `Level ${level.id} has relic at bottom row (${r},${c})`);

          // Check that there is a clear path downward (no blocked cells below).
          for (let checkR = r + 1; checkR < 8; checkR++) {
            const cellBelow = level.layout[checkR][c];
            assert.notEqual(cellBelow, '#', `Level ${level.id} relic at (${r},${c}) has blocked path at (${checkR},${c})`);
          }
        }
      }
    }
  }
});

// ---------- Board creation and solvability tests ----------

test('createBoard succeeds for all levels with seed 100 + id', () => {
  for (const level of LEVELS) {
    const state = createBoard(level, { seed: 100 + level.id });
    assert.ok(state, `Level ${level.id} failed to create board`);
    assert.equal(state.levelId, level.id);
    assert.equal(state.rows, 8);
    assert.equal(state.cols, 8);
    assert.equal(state.status, 'playing');
  }
});

test('all levels have at least one valid move after board creation', () => {
  for (const level of LEVELS) {
    const state = createBoard(level, { seed: 100 + level.id });
    const moves = findValidMoves(state);
    assert.ok(moves.length > 0, `Level ${level.id} has no valid moves`);
  }
});

test('findHint returns a valid move for all levels', () => {
  for (const level of LEVELS) {
    const state = createBoard(level, { seed: 100 + level.id });
    const hint = findHint(state);
    assert.ok(hint, `Level ${level.id} findHint returned null`);
    assert.ok(typeof hint.r1 === 'number' && typeof hint.c1 === 'number');
    assert.ok(typeof hint.r2 === 'number' && typeof hint.c2 === 'number');
  }
});

// ---------- Chapter distribution tests ----------

test('levels are distributed correctly across chapters', () => {
  const ch1 = getLevelsByChapter(1);
  const ch2 = getLevelsByChapter(2);
  const ch3 = getLevelsByChapter(3);

  assert.equal(ch1.length, 7, 'Chapter 1 should have 7 levels');
  assert.equal(ch2.length, 7, 'Chapter 2 should have 7 levels');
  assert.equal(ch3.length, 6, 'Chapter 3 should have 6 levels');

  // Check ID ranges.
  assert.ok(ch1.every(l => l.id >= 1 && l.id <= 7));
  assert.ok(ch2.every(l => l.id >= 8 && l.id <= 14));
  assert.ok(ch3.every(l => l.id >= 15 && l.id <= 20));
});

// ---------- Helper function tests ----------

test('getLevel returns correct level or undefined', () => {
  assert.equal(getLevel(1).id, 1);
  assert.equal(getLevel(10).id, 10);
  assert.equal(getLevel(20).id, 20);
  assert.equal(getLevel(99), undefined);
});

test('getLevelsByChapter returns correct levels', () => {
  const ch1 = getLevelsByChapter(1);
  assert.ok(Array.isArray(ch1));
  assert.equal(ch1.length, 7);
  assert.ok(ch1.every(l => l.chapter === 1));

  const ch4 = getLevelsByChapter(4);
  assert.equal(ch4.length, 0);
});

// ---------- Difficulty progression tests ----------

test('moves generally increase across chapters', () => {
  const avgMovesCh1 = getLevelsByChapter(1).reduce((sum, l) => sum + l.moves, 0) / 7;
  const avgMovesCh2 = getLevelsByChapter(2).reduce((sum, l) => sum + l.moves, 0) / 7;
  const avgMovesCh3 = getLevelsByChapter(3).reduce((sum, l) => sum + l.moves, 0) / 6;

  assert.ok(avgMovesCh1 < avgMovesCh2, 'Chapter 1 should have fewer moves on average than Chapter 2');
  assert.ok(avgMovesCh2 < avgMovesCh3, 'Chapter 2 should have fewer moves on average than Chapter 3');
});

test('gem types increase across chapters', () => {
  const ch1GemCounts = getLevelsByChapter(1).map(l => l.gemTypes.length);
  const ch3GemCounts = getLevelsByChapter(3).map(l => l.gemTypes.length);

  const avgCh1 = ch1GemCounts.reduce((a, b) => a + b, 0) / ch1GemCounts.length;
  const avgCh3 = ch3GemCounts.reduce((a, b) => a + b, 0) / ch3GemCounts.length;

  assert.ok(avgCh1 <= avgCh3, 'Chapter 3 should have at least as many gem types on average');
});

// ---------- Shaped board, variety & full 20-level playtest ----------

test('every level has a distinct non-square Greek board shape (no consecutive duplicates)', () => {
  let prevMask = null;
  for (const level of LEVELS) {
    const mask = level.layout.map(row => [...row].map(ch => (ch === '#' ? '#' : '.')).join('')).join('|');
    assert.ok(mask.includes('#'), `Level ${level.id} should have a non-square shaped cutout (#)`);
    assert.notEqual(mask, prevMask, `Level ${level.id} must have a distinct shape from Level ${level.id - 1}`);
    const playableCells = [...mask].filter(ch => ch === '.').length;
    assert.ok(playableCells >= 36, `Level ${level.id} has too few playable cells (${playableCells})`);
    prevMask = mask;
  }
});

test('Level 1, 3, and 4 include Griekse Vazen (apollo)', () => {
  assert.ok(getLevel(1).gemTypes.includes('apollo'), 'Level 1 should include apollo (Griekse Vaas)');
  assert.ok(getLevel(3).gemTypes.includes('apollo'), 'Level 3 should include apollo (Griekse Vaas)');
  assert.ok(getLevel(4).gemTypes.includes('apollo'), 'Level 4 should include apollo (Griekse Vaas)');
});

test('all 20 levels play smoothly with zero deadlocks, zero blank cells, and realistic pacing', () => {
  for (const level of LEVELS) {
    const state = createBoard(level, { seed: 100 + level.id });
    let movesPlayed = 0;
    while (state.status === 'playing' && movesPlayed < level.moves) {
      const hint = findHint(state);
      assert.ok(hint, `Level ${level.id} deadlocked after ${movesPlayed} moves`);
      const res = applySwap(state, hint.r1, hint.c1, hint.r2, hint.c2);
      assert.equal(res.ok, true, `Level ${level.id} hint swap failed: ${res.reason}`);
      movesPlayed++;

      // Ensure zero blank cells ever remain on any active tile
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const cell = state.grid[r][c];
          if (!cell.blocked && cell.crateHp === 0 && !cell.relic) {
            assert.ok(cell.gem || cell.powerup, `Level ${level.id} left blank cell (${r},${c}) on move ${movesPlayed}`);
          }
        }
      }
    }

    if (level.id === 1 || level.id === 4) {
      assert.ok(movesPlayed >= 3, `Level ${level.id} finished too fast (${movesPlayed} moves)`);
    }
  }
});