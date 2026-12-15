// multi-game/bot-arena/renderer.test.js — Headless mock-canvas smoke test for renderer.js

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createArenaRenderer, createBotPreviewRenderer, drawVisionCone } from './renderer.js';
import { createBattle, stepBattle } from './sim.js';

// ---------------------------------------------------------------------------
// Lightweight Mock Canvas + 2D Context (zero DOM dependency)
// ---------------------------------------------------------------------------

function createMockContext() {
  const calls = [];

  function record(name) {
    return (...args) => { calls.push({ name, args }); };
  }

  // Gradient stubs
  function makeGradient() {
    return { addColorStop: () => {} };
  }

  const ctx = {
    // Canvas properties
    canvas: null,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    globalAlpha: 1,

    // State stack
    save: record('save'),
    restore: record('restore'),

    // Transforms
    translate: record('translate'),
    rotate: record('rotate'),
    scale: record('scale'),
    setTransform: record('setTransform'),
    resetTransform: record('resetTransform'),

    // Paths
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    arcTo: record('arcTo'),
    ellipse: record('ellipse'),
    rect: record('rect'),
    roundRect: record('roundRect'),
    quadraticCurveTo: record('quadraticCurveTo'),
    bezierCurveTo: record('bezierCurveTo'),

    // Drawing
    fill: record('fill'),
    stroke: record('stroke'),
    clip: record('clip'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    clearRect: record('clearRect'),

    // Text
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    measureText: () => ({ width: 10 }),

    // Gradients & patterns
    createRadialGradient: (...args) => { calls.push({ name: 'createRadialGradient', args }); return makeGradient(); },
    createLinearGradient: (...args) => { calls.push({ name: 'createLinearGradient', args }); return makeGradient(); },
    createPattern: () => null,

    // Images
    drawImage: record('drawImage'),

    // Dashes
    setLineDash: record('setLineDash'),
    getLineDash: () => [],

    // Misc
    putImageData: record('putImageData'),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    createImageData: () => ({ data: new Uint8ClampedArray(4) }),

    // Expose calls for assertions
    _calls: calls,
  };

  return ctx;
}

function createMockCanvas(width = 600, height = 600) {
  const mockCtx = createMockContext();
  const canvas = {
    width,
    height,
    style: {},
    isConnected: true,
    parentElement: {
      getBoundingClientRect: () => ({ width: 340, height: 340 }),
    },
    getContext(type) {
      if (type === '2d') return mockCtx;
      return null;
    },
    addEventListener() {},
    removeEventListener() {},
    _ctx: mockCtx,
  };
  return canvas;
}

// ---------------------------------------------------------------------------
// Global stubs for browser APIs used by renderer.js
// ---------------------------------------------------------------------------

// Stub window (renderer uses window.devicePixelRatio, window.addEventListener)
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {},
  };
}

// Stub performance.now if not available
if (typeof globalThis.performance === 'undefined') {
  globalThis.performance = { now: () => Date.now() };
}

// Stub requestAnimationFrame / cancelAnimationFrame
if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
}

// Stub Image constructor (used by loadImage in preloadAllAssets)
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = class {
    constructor() {
      this.onload = null;
      this.onerror = null;
      this.src = '';
    }
  };
}

// ---------------------------------------------------------------------------
// Helper: build a rich sim with all v3 features for rendering
// ---------------------------------------------------------------------------

function buildRichSim(arenaId) {
  const botA = {
    name: 'Alpha',
    chassis: 'scout',
    drivetrain: 'hover',
    weapon: 'plasma',
    module: 'shield',
    shield: 'light',
    sensors: ['basic'],
    accentColor: '#6eb5ff',
    upgrades: {},
  };
  const botB = {
    name: 'Beta',
    chassis: 'tank',
    drivetrain: 'treads',
    weapon: 'sawblade',
    module: 'shield',
    shield: 'heavy',
    sensors: ['basic'],
    accentColor: '#f0b45a',
    upgrades: {},
  };

  const sim = createBattle(botA, botB, arenaId, { seed: 42, maxTime: 30 });

  // Inject v3 features into the sim for thorough rendering coverage
  // Mines
  sim.mines.push({ x: 150, y: 150, armed: true, owner: 'A', life: 10 });
  sim.mines.push({ x: 400, y: 300, armed: false, owner: 'B', life: 8 });

  // Supply crates & battery cells
  sim.pickups.push({ kind: 'ammo_crate', x: 200, y: 250 });
  sim.pickups.push({ kind: 'battery_cell', x: 350, y: 400 });

  // Temp upgrade pods
  sim.pickups.push({ kind: 'rapid_fire', x: 100, y: 350 });
  sim.pickups.push({ kind: 'heavy_armor', x: 450, y: 200 });
  sim.pickups.push({ kind: 'vampiric', x: 300, y: 150 });

  // Keep existing tactical pickups (medkit, overdrive, shield_cell)
  sim.pickups.push({ kind: 'medkit', x: 250, y: 450 });
  sim.pickups.push({ kind: 'overdrive', x: 380, y: 120 });
  sim.pickups.push({ kind: 'shield_cell', x: 170, y: 480 });

  // Ensure destructible & reflector obstacles exist
  const hasDestructible = sim.obstacles.some(o => o.kind === 'destructible');
  if (!hasDestructible) {
    sim.obstacles.push({ x: 280, y: 280, w: 40, h: 30, kind: 'destructible', hp: 50, maxHp: 70 });
  }
  const hasReflector = sim.obstacles.some(o => o.kind === 'reflector');
  if (!hasReflector) {
    sim.obstacles.push({ x: 420, y: 350, r: 18, kind: 'reflector' });
  }

  // Add a destroyed obstacle to test skip logic
  sim.obstacles.push({ x: 50, y: 50, w: 30, h: 30, kind: 'destructible', hp: 0, maxHp: 70, destroyed: true });

  // Damage one destructible so crack lines + HP bar render
  const destObs = sim.obstacles.find(o => o.kind === 'destructible' && !o.destroyed);
  if (destObs) {
    destObs.hp = Math.floor(destObs.maxHp * 0.4); // 40% HP → cracks visible
  }

  // Set bot temp upgrades for visual testing
  sim.bots[0].tempUpgrades = { rapid_fire: 5, heavy_armor: 3, vampiric: 2 };
  sim.bots[1].tempUpgrades = { rapid_fire: 0, heavy_armor: 0, vampiric: 0 };

  // Set low ammo on bot A
  if (sim.bots[0].maxAmmo !== null) {
    sim.bots[0].ammo = 0;
  }

  // Set low battery on bot B
  sim.bots[1].lowBattery = true;

  // Add some projectiles, beams, particles, etc.
  sim.projectiles.push({ x: 200, y: 200, vx: 100, vy: 50, color: '#4df0c0', life: 1 });
  sim.beams.push({ x1: 100, y1: 100, x2: 300, y2: 300, color: '#6eb5ff', life: 0.2 });
  sim.particles.push({ x: 250, y: 250, vx: 10, vy: -20, life: 0.8, color: '#f0b45a' });
  sim.floatingTexts.push({ x: 300, y: 200, text: '-15', color: '#ef5350', life: 0.9 });
  sim.shockwaves.push({ x: 300, y: 300, r: 20, maxLife: 0.5, life: 0.3, color: '#ff6a33' });
  sim.flashes.push({ x: 200, y: 150, r: 30, color: '#ffffff', life: 0.1 });

  // Screen shake
  sim.screenShake = 2;

  return sim;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('renderer.js — headless mock-canvas smoke test', () => {

  const arenaIds = ['colosseum', 'lava', 'neon', 'dome', 'ice', 'swamp'];

  for (const arenaId of arenaIds) {
    it(`createArenaRenderer().draw() runs without error on arena "${arenaId}"`, () => {
      const canvas = createMockCanvas();
      const renderer = createArenaRenderer(canvas);
      const sim = buildRichSim(arenaId);

      // Step the sim a bit so state evolves
      stepBattle(sim, 0.1);
      stepBattle(sim, 0.1);

      // Draw with sensors on
      assert.doesNotThrow(() => {
        renderer.draw(sim, { showSensors: true });
      }, `draw() should not throw for arena ${arenaId}`);

      // Verify some draw calls were made
      const callNames = canvas._ctx._calls.map(c => c.name);
      assert.ok(callNames.length > 50, `Expected many draw calls, got ${callNames.length}`);
      assert.ok(callNames.includes('fill'), 'Expected fill() calls');
      assert.ok(callNames.includes('arc'), 'Expected arc() calls');

      renderer.destroy();
    });
  }

  it('createArenaRenderer().draw() handles empty sim gracefully', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);

    // Null sim should not throw
    assert.doesNotThrow(() => renderer.draw(null));
    assert.doesNotThrow(() => renderer.draw(undefined));

    // Sim with empty arrays
    const emptySim = {
      arenaId: 'colosseum',
      obstacles: [],
      terrains: [],
      hazards: [],
      waypoints: [],
      pickupSpawns: [],
      supplySpawns: [],
      mines: [],
      pickups: [],
      projectiles: [],
      beams: [],
      particles: [],
      shockwaves: [],
      flashes: [],
      floatingTexts: [],
      bots: [],
      screenShake: 0,
    };
    assert.doesNotThrow(() => renderer.draw(emptySim));

    renderer.destroy();
  });

  it('createArenaRenderer().draw() handles bot with all temp upgrades active', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);
    const sim = buildRichSim('neon');

    // Ensure both bots have all temp upgrades
    for (const bot of sim.bots) {
      bot.tempUpgrades = { rapid_fire: 5, heavy_armor: 5, vampiric: 5 };
      bot.lowBattery = true;
      if (bot.maxAmmo !== null) bot.ammo = 0;
    }

    assert.doesNotThrow(() => renderer.draw(sim, { showSensors: true }));
    renderer.destroy();
  });

  it('createBotPreviewRenderer() runs without error', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    // Set a bot config
    const botConfig = {
      chassis: 'scout',
      drivetrain: 'hover',
      weapon: 'plasma',
      module: 'shield',
      sensors: ['basic', 'lidar'],
      accentColor: '#6eb5ff',
    };

    assert.doesNotThrow(() => preview.setBot(botConfig));

    // Let one frame render (synchronous check — the rAF callback runs once)
    // We can't easily test async rAF in sync tests, but setBot should not throw
    preview.destroy();
  });

  it('createBotPreviewRenderer() handles null bot gracefully', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    assert.doesNotThrow(() => preview.setBot(null));
    assert.doesNotThrow(() => preview.setBot(undefined));

    preview.destroy();
  });

  it('createArenaRenderer returns expected API shape', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);

    assert.equal(typeof renderer.draw, 'function');
    assert.equal(typeof renderer.render, 'function');
    assert.equal(typeof renderer.preloadAssets, 'function');
    assert.equal(typeof renderer.resize, 'function');
    assert.equal(typeof renderer.destroy, 'function');

    renderer.destroy();
  });

  it('createBotPreviewRenderer returns expected API shape', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    assert.equal(typeof preview.setBot, 'function');
    assert.equal(typeof preview.destroy, 'function');

    preview.destroy();
  });

  // ---------------------------------------------------------------------------
  // drawVisionCone tests
  // ---------------------------------------------------------------------------

  it('drawVisionCone renders without error for enemy-visible bot', () => {
    const ctx = createMockContext();
    const bot = { x: 200, y: 300, angle: 1.2, hp: 80, visionRange: 330, visionHalfAngle: 1.95, enemyVisible: true };
    assert.doesNotThrow(() => drawVisionCone(ctx, bot, false));
    // Should have drawn fill + arc calls
    const names = ctx._calls.map(c => c.name);
    assert.ok(names.includes('arc'), 'Expected arc() for vision cone');
    assert.ok(names.includes('fill'), 'Expected fill() for vision cone');
  });

  it('drawVisionCone renders without error for searching bot (no enemy)', () => {
    const ctx = createMockContext();
    const bot = { x: 150, y: 200, angle: 0.5, hp: 60, visionRange: 225, visionHalfAngle: 1.05, enemyVisible: false };
    assert.doesNotThrow(() => drawVisionCone(ctx, bot, true));
    // With showSensors=true, should have dashed arc border
    const names = ctx._calls.map(c => c.name);
    assert.ok(names.includes('setLineDash'), 'Expected setLineDash for sensor mode');
  });

  it('drawVisionCone skips dead bots', () => {
    const ctx = createMockContext();
    const bot = { x: 100, y: 100, angle: 0, hp: 0 };
    drawVisionCone(ctx, bot, false);
    // No drawing calls should have been made for a dead bot (only save/restore from guard)
    const fillCalls = ctx._calls.filter(c => c.name === 'fill');
    assert.equal(fillCalls.length, 0, 'Dead bot should not produce fill calls');
  });

  it('drawVisionCone handles null/undefined bot gracefully', () => {
    const ctx = createMockContext();
    assert.doesNotThrow(() => drawVisionCone(ctx, null));
    assert.doesNotThrow(() => drawVisionCone(ctx, undefined));
  });

  // ---------------------------------------------------------------------------
  // Lost-enemy '?' marker rendering (via arena renderer)
  // ---------------------------------------------------------------------------

  it('arena renderer draws lost-enemy ? marker when bot has lastKnownEnemy', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);
    const sim = buildRichSim('colosseum');

    // Set up bot A as having lost sight of enemy
    sim.bots[0].enemyVisible = false;
    sim.bots[0].lastKnownEnemy = { x: 350, y: 250, time: 1.5 };
    sim.bots[1].enemyVisible = true;

    assert.doesNotThrow(() => renderer.draw(sim, { showSensors: false }));

    // Verify fillText was called with '?' somewhere
    const textCalls = canvas._ctx._calls.filter(c => c.name === 'fillText');
    const qCall = textCalls.find(c => c.args[0] === '?');
    assert.ok(qCall, 'Expected a "?" fillText call for lost-enemy marker');
    assert.equal(qCall.args[1], 350, '? marker should be at lastKnownEnemy.x');
    assert.equal(qCall.args[2], 250, '? marker should be at lastKnownEnemy.y');

    renderer.destroy();
  });

  it('arena renderer does NOT draw ? marker when enemy is visible', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);
    const sim = buildRichSim('neon');

    // Both bots see each other
    sim.bots[0].enemyVisible = true;
    sim.bots[0].lastKnownEnemy = { x: 350, y: 250, time: 1.0 };
    sim.bots[1].enemyVisible = true;

    renderer.draw(sim, { showSensors: false });

    const textCalls = canvas._ctx._calls.filter(c => c.name === 'fillText');
    const qCall = textCalls.find(c => c.args[0] === '?');
    assert.ok(!qCall, 'Should NOT draw ? marker when enemy is visible');

    renderer.destroy();
  });

  it('arena renderer does NOT draw ? marker when lastKnownEnemy is null', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);
    const sim = buildRichSim('lava');

    sim.bots[0].enemyVisible = false;
    sim.bots[0].lastKnownEnemy = null;
    sim.bots[1].enemyVisible = true;

    renderer.draw(sim, { showSensors: false });

    const textCalls = canvas._ctx._calls.filter(c => c.name === 'fillText');
    const qCall = textCalls.find(c => c.args[0] === '?');
    assert.ok(!qCall, 'Should NOT draw ? marker when lastKnownEnemy is null');

    renderer.destroy();
  });

  // ---------------------------------------------------------------------------
  // Vision cone rendered in arena context (integrated)
  // ---------------------------------------------------------------------------

  it('arena renderer draws vision cones for live bots', () => {
    const canvas = createMockCanvas();
    const renderer = createArenaRenderer(canvas);
    const sim = buildRichSim('ice');

    // Ensure bots have vision properties set by sim
    for (const bot of sim.bots) {
      if (!bot.visionRange) bot.visionRange = 225;
      if (!bot.visionHalfAngle) bot.visionHalfAngle = 1.05;
    }

    assert.doesNotThrow(() => renderer.draw(sim, { showSensors: true }));

    // Vision cone should produce arc calls (from both the cone and the dashed border)
    const arcCalls = canvas._ctx._calls.filter(c => c.name === 'arc');
    assert.ok(arcCalls.length > 0, 'Expected arc() calls from vision cones');

    renderer.destroy();
  });

  // ---------------------------------------------------------------------------
  // Preview renderer with mobilityExtras thruster puffs
  // ---------------------------------------------------------------------------

  it('createBotPreviewRenderer renders reverse_gear thruster puffs without error', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    const botConfig = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      module: null,
      sensors: ['basic'],
      accentColor: '#6eb5ff',
      mobilityExtras: ['reverse_gear'],
    };

    assert.doesNotThrow(() => preview.setBot(botConfig));
    preview.destroy();
  });

  it('createBotPreviewRenderer renders strafe_thrusters puffs without error', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    const botConfig = {
      chassis: 'striker',
      drivetrain: 'hover',
      weapon: 'sawblade',
      module: 'shield',
      sensors: ['basic'],
      accentColor: '#f0b45a',
      mobilityExtras: ['strafe_thrusters'],
    };

    assert.doesNotThrow(() => preview.setBot(botConfig));
    preview.destroy();
  });

  it('createBotPreviewRenderer renders both thruster types together without error', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    const botConfig = {
      chassis: 'tank',
      drivetrain: 'treads',
      weapon: 'railgun',
      module: 'turbo',
      sensors: ['basic', 'lidar'],
      accentColor: '#d46a6a',
      mobilityExtras: ['reverse_gear', 'strafe_thrusters'],
    };

    assert.doesNotThrow(() => preview.setBot(botConfig));
    preview.destroy();
  });

  it('createBotPreviewRenderer handles empty mobilityExtras gracefully', () => {
    const canvas = createMockCanvas(300, 300);
    const preview = createBotPreviewRenderer(canvas);

    const botConfig = {
      chassis: 'sniper',
      drivetrain: 'jumpjets',
      weapon: 'plasma',
      module: null,
      sensors: [],
      accentColor: '#6eb5ff',
      mobilityExtras: [],
    };

    assert.doesNotThrow(() => preview.setBot(botConfig));
    preview.destroy();
  });
});