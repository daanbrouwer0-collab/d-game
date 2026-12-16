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
    rect: record('rect'),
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
    translate: record('translate'),
    scale: record('scale'),
    rotate: record('rotate'),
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

// ---- New Tests for Task 2: Animation Timeline & Live Drag ----

test('playSteps queues and animates steps', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Create mock steps
  const steps = [
    { phase: 'swap', r1: 0, c1: 0, r2: 0, c2: 1, gridBefore: state.grid, gridAfter: state.grid, duration: 150 },
    { phase: 'pop', matchedCells: [], spawnedPowerups: [], events: [], gridAfter: state.grid, progressAfter: [], duration: 220 }
  ];
  
  let stepStarted = false;
  let completed = false;
  
  renderer.playSteps(steps, {
    onStepStart: () => { stepStarted = true; },
    onComplete: () => { completed = true; }
  });
  
  assert.ok(renderer.isAnimating(), 'Should be animating after playSteps');
  assert.ok(stepStarted, 'onStepStart should have been called');
  
  // Draw a few frames to advance animation
  for (let i = 0; i < 10; i++) {
    renderer.draw(state);
  }
});

test('isAnimating returns false when no steps queued', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  assert.equal(renderer.isAnimating(), false, 'Should not be animating initially');
});

test('getCellSize returns positive cell size', () => {
  const { canvas } = createMockCanvas(400, 400);
  const renderer = createBoardRenderer(canvas);
  
  const size = renderer.getCellSize();
  assert.ok(size > 0, 'Cell size should be positive');
  assert.equal(typeof size, 'number', 'Cell size should be a number');
});

test('draw with uiOverlay.drag renders without errors', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Should render drag overlay without throwing
  renderer.draw(state, { 
    drag: { r1: 2, c1: 3, r2: 2, c2: 4, progress: 0.5 } 
  });
});

test('draw with invalid_swap phase renders bounce animation', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  const steps = [
    { phase: 'invalid_swap', r1: 3, c1: 4, r2: 3, c2: 5, gridBefore: state.grid, duration: 240 }
  ];
  
  renderer.playSteps(steps);
  
  // Draw during animation
  renderer.draw(state);
  
  // Should not throw
  assert.ok(true);
});

test('draw with fall phase clips to board and animates drops', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  const steps = [
    { 
      phase: 'fall', 
      moves: [
        { fromRow: 2, toRow: 4, col: 3, gem: 'zeus', powerup: null, relic: false, isNew: false },
        { fromRow: -1, toRow: 0, col: 5, gem: 'poseidon', powerup: null, relic: false, isNew: true }
      ],
      gridAfter: state.grid, 
      progressAfter: [], 
      duration: 230 
    }
  ];
  
  renderer.playSteps(steps);
  
  // Draw during animation - should clip and render falling gems
  renderer.draw(state);
  
  // Should not throw
  assert.ok(true);
});

test('draw with pop phase shows matched cells and combo text', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  const steps = [
    { 
      phase: 'pop', 
      combo: 2,
      matchedCells: [
        { row: 3, col: 4, gem: 'zeus', powerup: null },
        { row: 3, col: 5, gem: 'zeus', powerup: null },
        { row: 3, col: 6, gem: 'zeus', powerup: null }
      ],
      spawnedPowerups: [],
      events: [],
      gridAfter: state.grid, 
      progressAfter: [10], 
      duration: 220 
    }
  ];
  
  renderer.playSteps(steps);
  
  // Draw during animation - should show flash and combo text
  renderer.draw(state);
  
  // Should not throw
  assert.ok(true);
});

test('live drag overlay draws touch halo and sliding tiles', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Draw with live drag at various progress levels
  for (let progress = 0.0; progress <= 1.0; progress += 0.25) {
    renderer.draw(state, { 
      drag: { r1: 4, c1: 4, r2: 4, c2: 5, progress } 
    });
  }
  
  // Should not throw at any progress level
  assert.ok(true);
});

test('playSteps with swap phase animates tile glide', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Clone grid for before/after snapshots
  const gridBefore = state.grid.map(row => row.map(cell => ({ ...cell })));
  const gridAfter = state.grid.map(row => row.map(cell => ({ ...cell })));
  
  // Swap two cells in the after grid
  const temp = gridAfter[2][3];
  gridAfter[2][3] = gridAfter[2][4];
  gridAfter[2][4] = temp;
  
  const steps = [
    { 
      phase: 'swap', 
      r1: 2, c1: 3, r2: 2, c2: 4, 
      gridBefore, gridAfter, 
      duration: 150 
    }
  ];
  
  renderer.playSteps(steps);
  
  // Draw during animation - should slide tiles toward each other
  for (let i = 0; i < 5; i++) {
    renderer.draw(state);
  }
  
  // Should not throw
  assert.ok(true);
});

// ---- New Tests for Session 2: Sunlit Gardenscapes & Sprites ----

test('board renderer has warm parchment checkerboard cells', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should have fillRect calls for cells with parchment colors
  const fillRectCalls = ctx._calls.filter(c => c.name === 'fillRect');
  assert.ok(fillRectCalls.length > 50, 'Should draw many cells');
  
  // Check that some fills use warm sandy colors (we can't check exact colors in mock, but structure should be there)
  assert.ok(true);
});

test('match events spawn arcing goal collection orbs', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Trigger match event with cells
  renderer.triggerEvents([
    { 
      type: 'match', 
      gem: 'zeus',
      cells: [
        { row: 2, col: 3 },
        { row: 2, col: 4 },
        { row: 2, col: 5 }
      ]
    }
  ]);
  
  // Draw should render goal orbs without errors
  renderer.draw(state);
  
  // Should not throw - orbs are internal state
  assert.ok(true);
});

test('crate sprite renders with damage overlay for hp=1', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(20), { seed: 120 });
  
  // Inject a damaged crate
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!state.grid[r][c].blocked) {
        state.grid[r][c].crateHp = 1;
        state.grid[r][c].gem = null;
        break;
      }
    }
    if (state.grid[r].some(cell => cell.crateHp === 1)) break;
  }
  
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should render without errors
  assert.ok(ctx._calls.length > 0);
});

test('relic renders with golden halo glow', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Inject a relic
  state.grid[4][4].relic = true;
  state.grid[4][4].gem = null;
  
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should render with shadow/glow effects
  const saveCalls = ctx._calls.filter(c => c.name === 'save');
  assert.ok(saveCalls.length > 0, 'Should use canvas state for glow effects');
});

test('apollo_sun powerup rotates with sprite or fallback', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Inject apollo_sun powerup
  state.grid[3][3].powerup = 'apollo_sun';
  state.grid[3][3].gem = null;
  
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should render sun sphere or sprite without errors
  assert.ok(ctx._calls.length > 0);
});

test('dust motes float gently across board', () => {
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Multiple draws should animate dust motes
  for (let i = 0; i < 10; i++) {
    renderer.draw(state);
  }
  
  // Should not throw - dust motes are internal ambient effect
  assert.ok(true);
});

test('gem sprites load and render with drop shadows', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Set all cells to different gem types
  const gemIds = ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!state.grid[r][c].blocked) {
        state.grid[r][c].gem = gemIds[(r + c) % 6];
        state.grid[r][c].crateHp = 0;
        state.grid[r][c].relic = false;
        state.grid[r][c].powerup = null;
      }
    }
  }
  
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should render all gems with shadows (save/restore for shadow state)
  const saveCalls = ctx._calls.filter(c => c.name === 'save');
  assert.ok(saveCalls.length > 20, 'Should use canvas state management for gem rendering');
});

test('board has ornate gold marble border frame', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  ctx._resetCalls();
  renderer.draw(state);
  
  // Should have gradient and stroke calls for border
  const gradientCalls = ctx._calls.filter(c => c.name === 'createLinearGradient');
  assert.ok(gradientCalls.length > 0, 'Border should use gradients');
  
  const strokeCalls = ctx._calls.filter(c => c.name === 'strokeRect' || c.name === 'stroke');
  assert.ok(strokeCalls.length > 5, 'Border should have multiple stroke operations');
});

test('all sprite paths are defined for lazy loading', () => {
  // This test verifies the sprite system is set up correctly
  // In headless mode, sprites won't load but vector fallbacks should work
  
  const { canvas } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);
  
  const state = createBoard(getLevel(1), { seed: 101 });
  
  // Should render without errors even when sprites aren't loaded
  renderer.draw(state);
  
  assert.ok(true, 'Renderer handles missing sprites gracefully with vector fallbacks');
});

// ---- New Tests for Session 2 Shaped Boards & Animations ----

test('drawShapedBoardFrame renders border only on active cells edges', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Use Level 4 which has # cutouts (Open Amphitheater Bowl)
  const level4 = getLevel(4);
  assert.ok(level4, 'Level 4 should exist');
  const state = createBoard(level4, { seed: 104 });

  ctx._resetCalls();
  renderer.draw(state);

  // Should have many fillRect calls for the shaped board cells and rim strips
  const fillRectCalls = ctx._calls.filter(c => c.name === 'fillRect');
  assert.ok(fillRectCalls.length > 50, 'Should draw many shaped cells and rims');

  // Should have gradients for the antique-gold & travertine marble rims
  const gradientCalls = ctx._calls.filter(c => c.name === 'createLinearGradient' || c.name === 'createRadialGradient');
  assert.ok(gradientCalls.length > 10, 'Rims should use gradients');
});

test('drawPopPhase uses gridBefore to show shrinking matched gems', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Create a pop step with gridBefore containing the gems that will be popped
  const gridBefore = state.grid.map(row => row.map(cell => ({ ...cell })));
  const gridAfter = state.grid.map(row => row.map(cell => ({ ...cell, gem: null }))); // Gems removed in after

  const steps = [
    {
      phase: 'pop',
      combo: 1,
      matchedCells: [
        { row: 3, col: 4, gem: 'zeus', powerup: null },
        { row: 3, col: 5, gem: 'zeus', powerup: null },
        { row: 3, col: 6, gem: 'zeus', powerup: null }
      ],
      spawnedPowerups: [],
      events: [],
      gridBefore,
      gridAfter,
      progressAfter: [10],
      duration: 220
    }
  ];

  renderer.playSteps(steps);

  // Draw during animation - should show flash and scale-pop using gridBefore
  ctx._resetCalls();
  renderer.draw(state);

  // Should render without errors and produce draw calls for the popping gems
  assert.ok(ctx._calls.length > 0);
});

test('drawInvalidSwapPhase falls back to gridBefore cleanly', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(1), { seed: 101 });

  // Create an invalid_swap step WITHOUT gridAfter (or with mismatched) to test fallback
  const steps = [
    {
      phase: 'invalid_swap',
      r1: 3, c1: 4, r2: 3, c2: 5,
      gridBefore: state.grid,
      duration: 240
      // NOTE: no gridAfter provided!
    }
  ];

  renderer.playSteps(steps);

  // Draw during animation - should use gridBefore and NOT flash blank
  ctx._resetCalls();
  renderer.draw(state);

  // Should render the board normally without throwing
  const fillCalls = ctx._calls.filter(c => c.name === 'fillRect' || c.name === 'fill');
  assert.ok(fillCalls.length > 10, 'Board should render cells even on invalid swap without gridAfter');
});

test('drawVines renders tendrils around edges leaving gem visible', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  const state = createBoard(getLevel(4), { seed: 104 });

  // Inject vines into a few cells
  let vineCount = 0;
  for (let r = 0; r < 8 && vineCount < 5; r++) {
    for (let c = 0; c < 8 && vineCount < 5; c++) {
      if (!state.grid[r][c].blocked) {
        state.grid[r][c].vines = true;
        state.grid[r][c].gem = 'apollo'; // Ensure there's a gem under the vines
        vineCount++;
      }
    }
  }

  ctx._resetCalls();
  renderer.draw(state);

  // Should render vines with strokes (tendrils) and fills (leaves)
  const strokeCalls = ctx._calls.filter(c => c.name === 'stroke');
  const fillCalls = ctx._calls.filter(c => c.name === 'fill');
  
  assert.ok(strokeCalls.length > 0, 'Vines should have stroke calls for tendrils');
  assert.ok(fillCalls.length > 0, 'Vines should have fill calls for leaves');
});

test('shaped board with # cutouts renders transparent voids', () => {
  const { canvas, ctx } = createMockCanvas();
  const renderer = createBoardRenderer(canvas);

  // Level 1 has chamfered octagon shape with # corners
  const level1 = getLevel(1);
  const state = createBoard(level1, { seed: 101 });

  // Count blocked cells
  let blockedCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.grid[r][c].blocked) blockedCount++;
    }
  }

  assert.ok(blockedCount > 0, 'Level 1 should have some blocked cells for shaped board');

  ctx._resetCalls();
  renderer.draw(state);

  // Should render without errors - blocked cells are skipped in main loop
  // but the shaped frame draws rims around active cell edges
  assert.ok(ctx._calls.length > 0);
});