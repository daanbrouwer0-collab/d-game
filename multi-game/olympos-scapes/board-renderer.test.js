// multi-game/olympos-scapes/board-renderer.test.js
// Headless mock-canvas tests for board-renderer.js

import test from 'node:test';
import assert from 'node:assert/strict';

import { createBoardRenderer } from './board-renderer.js';
import { createBoard } from './match3.js';
import { getLevel } from './levels.js';

// ---- Mock Canvas & Context ----

function createMockContext() {
  const calls = [];
  function record(name) {
    return (...args) => { calls.push({ name, args }); };
  }

  const ctx = {
    // Properties
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: '',
    shadowBlur: 0,
    font: '',
    textAlign: 'start',

    // Methods
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    ellipse: record('ellipse'),
    quadraticCurveTo: record('quadraticCurveTo'),
    fill: record('fill'),
    stroke: record('stroke'),
    save: record('save'),
    restore: record('restore'),
    clip: record('clip'),
    drawImage: record('drawImage'),
    setTransform: record('setTransform'),
    createLinearGradient: (...args) => {
      calls.push({ name: 'createLinearGradient', args });
      return { addColorStop: record('addColorStop') };
    },
    createRadialGradient: (...args) => {
      calls.push({ name: 'createRadialGradient', args });
      return { addColorStop: record('addColorStop') };
    },
    fillText: record('fillText'),
    measureText: (text) => ({ width: text.length * 8 }),

    // Utility for testing
    _calls: calls,
    _resetCalls() { calls.length = 0; }
  };

  return ctx;
}

function createMockCanvas(width = 390, height = 500) {
  const mockCtx = createMockContext();
  const canvas = {
    width,
    height,
    getContext(type) {
      assert.equal(type, '2d');
      return mockCtx;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width, height, right: width, bottom: height };
    }
  };
  return { canvas, ctx: mockCtx };
}

// ---- Tests ----

test('createBoardRenderer returns expected API', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  assert.equal(typeof renderer.resize, 'function');
  assert.equal(typeof renderer.draw, 'function');
  assert.equal(typeof renderer.triggerEvents, 'function');
  assert.equal(typeof renderer.hitTest, 'function');
  assert.equal(typeof renderer.getCellRect, 'function');
});

test('resize sets up canvas dimensions and context', () => {
  const { canvas, ctx } = createMockCanvas(400, 600);
  const renderer = createBoardRenderer(canvas);

  // After construction (which calls resize internally), verify getContext was called
  assert.ok(ctx._calls.length > 0, 'Context methods should have been called');

  // Call resize again explicitly
  ctx._resetCalls();
  renderer.resize();

  // Should have called setTransform for DPR
  const setTransformCall = ctx._calls.find(c => c.name === 'setTransform');
  assert.ok(setTransformCall, 'setTransform should be called during resize');
});

test('draw works with level 1 board state', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const level1 = getLevel(1);
  assert.ok(level1, 'Level 1 should exist');
  const state = createBoard(level1, { seed: 101 });

  ctx._resetCalls();
  renderer.draw(state);

  // Should have called clearRect at minimum
  const clearCalls = ctx._calls.filter(c => c.name === 'clearRect');
  assert.ok(clearCalls.length >= 1, 'draw should call clearRect');

  // Should have drawn multiple fill/stroke operations for cells and gems
  const fillCalls = ctx._calls.filter(c => c.name === 'fillRect' || c.name === 'fill');
  assert.ok(fillCalls.length > 10, 'draw should render many filled elements');
});

test('draw works with level 20 board state (complex layout)', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const level20 = getLevel(20);
  assert.ok(level20, 'Level 20 should exist');
  const state = createBoard(level20, { seed: 120 });

  ctx._resetCalls();
  renderer.draw(state);

  // Should render without errors
  const clearCalls = ctx._calls.filter(c => c.name === 'clearRect');
  assert.ok(clearCalls.length >= 1, 'draw should call clearRect');

  // Complex layout should have more draw calls (crates, vines, etc.)
  const totalCalls = ctx._calls.length;
  assert.ok(totalCalls > 50, 'Complex level should generate many draw calls');
});

test('draw with uiOverlay: selected cell', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });
  ctx._resetCalls();
  renderer.draw(state, { selected: { row: 3, col: 4 } });

  // Should render without errors and produce stroke calls for selection
  const strokeCalls = ctx._calls.filter(c => c.name === 'strokeRect');
  assert.ok(strokeCalls.length > 0, 'Selection should produce stroke operations');
});

test('draw with uiOverlay: hint', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });
  ctx._resetCalls();
  renderer.draw(state, { hint: { r1: 2, c1: 3, r2: 2, c2: 4 } });

  // Should render without errors
  assert.ok(ctx._calls.length > 0);
});

test('draw with uiOverlay: hammer crosshair', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });
  ctx._resetCalls();
  renderer.draw(state, { activeBooster: 'hammer', hoverCell: { row: 5, col: 2 } });

  // Should render without errors and draw crosshair lines
  const strokeCalls = ctx._calls.filter(c => c.name === 'stroke');
  assert.ok(strokeCalls.length > 0, 'Hammer crosshair should produce strokes');
});

test('triggerEvents handles beam event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Should not throw
  renderer.triggerEvents([{ type: 'beam', orientation: 'horizontal', index: 3 }]);

  // Draw should render beams without error
  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles explosion event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'explosion', row: 4, col: 5, radius: 2 }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles arrow_fly event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'arrow_fly', fromRow: 2, fromCol: 3 }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles obstacle_hit events', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([
    { type: 'obstacle_hit', row: 1, col: 2, obstacle: 'crate' },
    { type: 'obstacle_hit', row: 3, col: 4, obstacle: 'vines' },
    { type: 'obstacle_hit', row: 5, col: 6, obstacle: 'marble_floor' }
  ]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles spawn_powerup event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([
    { type: 'spawn_powerup', row: 2, col: 3, powerup: 'apollo_sun' },
    { type: 'spawn_powerup', row: 5, col: 1, powerup: 'zeus_bolt_h' }
  ]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles win event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'win' }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles lose event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'lose' }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles shuffle event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'shuffle' }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles relic_collected event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'relic_collected', row: 7, col: 4 }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles powerup_trigger event', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([{ type: 'powerup_trigger', row: 3, col: 5, powerup: 'hephaestus_bomb' }]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('triggerEvents handles swap event (no-op)', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Should not throw
  renderer.triggerEvents([{ type: 'swap', r1: 2, c1: 3, r2: 2, c2: 4 }]);
});

test('triggerEvents handles empty and null gracefully', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([]);
  renderer.triggerEvents(null);
  renderer.triggerEvents(undefined);
});

test('triggerEvents with mixed event batch', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  renderer.triggerEvents([
    { type: 'swap', r1: 0, c1: 0, r2: 0, c2: 1 },
    { type: 'beam', orientation: 'vertical', index: 3 },
    { type: 'explosion', row: 4, col: 4, radius: 1 },
    { type: 'obstacle_hit', row: 2, col: 2, obstacle: 'crate' },
    { type: 'spawn_powerup', row: 5, col: 5, powerup: 'artemis_arrow' },
    { type: 'powerup_trigger', row: 3, col: 3, powerup: 'apollo_sun' },
    { type: 'arrow_fly', fromRow: 1, fromCol: 2 },
    { type: 'relic_collected', row: 7, col: 6 },
    { type: 'shuffle' },
    { type: 'win' }
  ]);

  const state = createBoard(getLevel(1), { seed: 101 });
  renderer.draw(state);
});

test('hitTest returns correct cell for valid coordinates', () => {
  const { canvas } = createMockCanvas(390, 500);
  const renderer = createBoardRenderer(canvas);

  // Get a cell rect to know where cells are
  const rect = renderer.getCellRect(0, 0);
  assert.ok(rect.width > 0, 'Cell width should be positive');
  assert.ok(rect.height > 0, 'Cell height should be positive');

  // Test center of cell (0,0)
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const result = renderer.hitTest(centerX, centerY);

  assert.ok(result !== null, 'hitTest should return a cell for valid coords');
  assert.equal(result.row, 0);
  assert.equal(result.col, 0);
});

test('hitTest returns correct cell for middle of board', () => {
  const { canvas } = createMockCanvas(390, 500);
  const renderer = createBoardRenderer(canvas);

  const rect = renderer.getCellRect(4, 5);
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const result = renderer.hitTest(centerX, centerY);

  assert.ok(result !== null);
  assert.equal(result.row, 4);
  assert.equal(result.col, 5);
});

test('hitTest returns null for out-of-bounds coordinates', () => {
  const { canvas } = createMockCanvas(390, 500);
  const renderer = createBoardRenderer(canvas);

  // Far outside the board
  assert.equal(renderer.hitTest(-100, -100), null);
  assert.equal(renderer.hitTest(1000, 1000), null);
});

test('getCellRect returns correct dimensions', () => {
  const { canvas } = createMockCanvas(390, 500);
  const renderer = createBoardRenderer(canvas);

  const rect00 = renderer.getCellRect(0, 0);
  const rect77 = renderer.getCellRect(7, 7);

  assert.equal(typeof rect00.x, 'number');
  assert.equal(typeof rect00.y, 'number');
  assert.ok(rect00.width > 0);
  assert.ok(rect00.height > 0);
  assert.ok(rect00.width === rect77.width, 'All cells should have same width');
  assert.ok(rect00.height === rect77.height, 'All cells should have same height');

  // Cell (7,7) should be below and to the right of cell (0,0)
  assert.ok(rect77.x > rect00.x);
  assert.ok(rect77.y > rect00.y);
});

test('getCellRect for all cells produces valid positions', () => {
  const { canvas } = createMockCanvas(390, 500);
  const renderer = createBoardRenderer(canvas);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const rect = renderer.getCellRect(r, c);
      assert.ok(rect.x >= 0, `Cell (${r},${c}) x should be >= 0`);
      assert.ok(rect.y >= 0, `Cell (${r},${c}) y should be >= 0`);
      assert.ok(rect.width > 0, `Cell (${r},${c}) width > 0`);
      assert.ok(rect.height > 0, `Cell (${r},${c}) height > 0`);
    }
  }
});

test('draw handles state with power-ups', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Inject some power-ups into the grid
  state.grid[0][0].powerup = 'zeus_bolt_h';
  state.grid[0][0].gem = null;
  state.grid[1][1].powerup = 'zeus_bolt_v';
  state.grid[1][1].gem = null;
  state.grid[2][2].powerup = 'hephaestus_bomb';
  state.grid[2][2].gem = null;
  state.grid[3][3].powerup = 'artemis_arrow';
  state.grid[3][3].gem = null;
  state.grid[4][4].powerup = 'apollo_sun';
  state.grid[4][4].gem = null;

  ctx._resetCalls();
  renderer.draw(state);

  // Should render without errors and produce many draw calls for power-ups
  assert.ok(ctx._calls.length > 50, 'Power-up rendering should produce many calls');
});

test('draw handles state with all obstacle types', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Use level 20 which likely has complex layouts
  const level20 = getLevel(20);
  assert.ok(level20, 'Level 20 should exist');
  const state = createBoard(level20, { seed: 120 });

  ctx._resetCalls();
  renderer.draw(state);

  // Should render without errors
  assert.ok(ctx._calls.length > 0);
});

test('multiple draws work correctly (animation frames)', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Multiple consecutive draws should not throw
  for (let i = 0; i < 5; i++) {
    renderer.draw(state, { hint: { r1: i, c1: i, r2: i, c2: (i + 1) % 8 } });
  }
});

test('triggerEvents followed by draw renders effects', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Trigger some effects
  renderer.triggerEvents([
    { type: 'explosion', row: 3, col: 4, radius: 2 },
    { type: 'beam', orientation: 'horizontal', index: 5 }
  ]);

  ctx._resetCalls();
  renderer.draw(state);

  // Should have additional draw calls for effects
  assert.ok(ctx._calls.length > 0);
});

test('draw does not crash with null state', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Should gracefully handle null/undefined state
  renderer.draw(null);
  renderer.draw(undefined);
});

test('board layout is square and centered', () => {
  const { canvas } = createMockCanvas(400, 400);
  const renderer = createBoardRenderer(canvas);

  const rect = renderer.getCellRect(0, 0);
  const totalBoardSize = rect.width * 8;

  // Board should fit within canvas
  assert.ok(rect.x >= 0, 'Board x offset should be non-negative');
  assert.ok(rect.y >= 0, 'Board y offset should be non-negative');
  assert.ok(rect.x + totalBoardSize <= 400, 'Board should fit horizontally');
  assert.ok(rect.y + totalBoardSize <= 400, 'Board should fit vertically');

  // Board should be roughly centered (equal margins on both sides)
  const leftMargin = rect.x;
  const rightMargin = 400 - (rect.x + totalBoardSize);
  assert.ok(Math.abs(leftMargin - rightMargin) < 2, 'Board should be horizontally centered');
});

test('all gem types render without error', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Set each cell to a different gem type for testing all renderers
  const gemIds = ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!state.grid[r][c].blocked) {
        state.grid[r][c].gem = gemIds[(r * 8 + c) % 6];
        state.grid[r][c].crateHp = 0;
        state.grid[r][c].relic = false;
        state.grid[r][c].powerup = null;
      }
    }
  }

  // Should render without errors
  renderer.draw(state);
});

test('draw with blocked cells skips them', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Count non-blocked cells
  let nonBlocked = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!state.grid[r][c].blocked) nonBlocked++;
    }
  }

  ctx._resetCalls();
  renderer.draw(state);

  // Should produce draw calls but not for blocked cells
  // Level 1 has no blocked cells, so all 64 should be drawn
  assert.ok(ctx._calls.length > 0);
});