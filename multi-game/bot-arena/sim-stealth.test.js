// multi-game/bot-arena/sim-stealth.test.js — Tests for forward-only steering, buyable reverse/strafe, vision cones & searching

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBattle, stepBattle } from './sim.js';

function makeBot(overrides = {}) {
  return {
    name: overrides.name || 'Bot',
    chassis: overrides.chassis || 'scout',
    drivetrain: overrides.drivetrain || 'wheels',
    mobilityExtras: overrides.mobilityExtras || [],
    sensors: overrides.sensors ?? ['lidar'],
    weapon: overrides.weapon || 'plasma',
    shield: overrides.shield || 'energy_shield',
    module: overrides.module || 'turbo',
    upgrades: overrides.upgrades || { hp: 0, speed: 0, damage: 0, energy: 0 },
    program: overrides.program || [{ condition: 'always', action: 'attack' }],
  };
}

describe('Bot Arena 4.0 — Realistic Tank Steering & Buyable Reverse/Strafe', () => {
  it('basic wheels bot has no reverse or strafe and moves forward along heading', () => {
    const basic = makeBot({ drivetrain: 'wheels', mobilityExtras: [], program: [{ condition: 'always', action: 'kite' }] });
    const sim = createBattle(basic, makeBot(), 'colosseum', { seed: 501, enablePickups: false });
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 320; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    for (let i = 0; i < 45; i++) stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].mobility.canReverse, false);
    assert.equal(sim.bots[0].mobility.canStrafe, false);
    assert.equal(sim.bots[0].stats.reverseMoves, 0, 'Wheels without reverse_gear must not reverse');
    assert.equal(sim.bots[0].stats.strafeMoves, 0, 'Wheels without strafe_thrusters must not strafe');
  });

  it('reverse_gear upgrade enables backward kiting while facing opponent', () => {
    const revBot = makeBot({ drivetrain: 'wheels', mobilityExtras: ['reverse_gear'], program: [{ condition: 'always', action: 'kite' }] });
    const sim = createBattle(revBot, makeBot(), 'colosseum', { seed: 502, enablePickups: false });
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 320; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    for (let i = 0; i < 30; i++) stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].mobility.canReverse, true);
    assert.ok(sim.bots[0].stats.reverseMoves > 10, `Expected reverseMoves > 10, got ${sim.bots[0].stats.reverseMoves}`);
  });

  it('strafe_thrusters or hover enables lateral strafing while aiming', () => {
    const strafeBot = makeBot({ drivetrain: 'wheels', mobilityExtras: ['strafe_thrusters'], program: [{ condition: 'always', action: 'strafe' }] });
    const sim = createBattle(strafeBot, makeBot(), 'colosseum', { seed: 503, enablePickups: false });
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 320; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    for (let i = 0; i < 30; i++) stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].mobility.canStrafe, true);
    assert.ok(sim.bots[0].stats.strafeMoves > 10, `Expected strafeMoves > 10, got ${sim.bots[0].stats.strafeMoves}`);
  });

  it('treads drivetrain natively grants reverse capability', () => {
    const tank = makeBot({ chassis: 'tank', drivetrain: 'treads', program: [{ condition: 'always', action: 'kite' }] });
    const sim = createBattle(tank, makeBot(), 'colosseum', { seed: 504, enablePickups: false });
    assert.equal(sim.bots[0].mobility.canReverse, true);
    assert.equal(sim.bots[0].mobility.canStrafe, false);
  });
});

describe('Bot Arena 4.0 — Vision Cones, Losing Sight & Active Searching', () => {
  it('obstacles block vision so bots cannot see or shoot enemies hidden behind cover', () => {
    const a = makeBot({ sensors: ['lidar'], program: [{ condition: 'always', action: 'attack' }] });
    const b = makeBot({ sensors: ['lidar'], program: [{ condition: 'always', action: 'ambush_hide' }] });
    const sim = createBattle(a, b, 'colosseum', { seed: 505, enablePickups: false });
    // Pillar at (220, 300, r=28) sits directly between (150, 300) and (290, 300)
    sim.bots[0].x = 150; sim.bots[0].y = 300; sim.bots[0].angle = 0;
    sim.bots[1].x = 290; sim.bots[1].y = 300; sim.bots[1].angle = Math.PI;
    sim.bots[0].enemyVisible = false;
    stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].enemyVisible, false, 'Obstacle should block vision');
    assert.equal(sim.bots[0].stats.shotsFired, 0, 'Bot must not shoot an unseen enemy behind solid cover');
  });

  it('bot loses sight when enemy moves behind its back past grace timer', () => {
    const sim = createBattle(makeBot({ sensors: ['lidar'] }), makeBot({ sensors: ['lidar'] }), 'colosseum', { seed: 506, enablePickups: false });
    // Start seeing each other
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 300; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].enemyVisible, true);

    // Move enemy behind Bot A's back and hold for > 0.85s
    for (let i = 0; i < 65; i++) {
      sim.bots[0].angle = 0;
      sim.bots[1].x = 60;
      sim.bots[1].y = 240;
      stepBattle(sim, 1 / 60);
    }
    assert.equal(sim.bots[0].enemyVisible, false, 'Bot should lose sight after 0.85s out of vision cone');
    assert.ok(sim.bots[0].stats.timesLostEnemy >= 1);
  });

  it('lost bot investigates lastKnownEnemy and then patrols waypoints to search', () => {
    const hunter = makeBot({
      program: [
        { condition: 'enemy_lost', action: 'search_sweep' },
        { condition: 'always', action: 'attack' },
      ],
    });
    const sim = createBattle(hunter, makeBot(), 'neon', { seed: 507, enablePickups: false });
    sim.bots[0].enemyVisible = false;
    sim.bots[0].lastKnownEnemy = { x: 450, y: 120, time: 0 };
    sim.bots[1].x = 80; sim.bots[1].y = 520; // Hidden far away in opposite corner

    stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].searchState, 'investigating', 'Should investigate lastKnownEnemy first');

    // Once lastKnownEnemy expires or is reached, switches to patrolling
    sim.bots[0].lastKnownEnemy = null;
    for (let i = 0; i < 60; i++) stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].searchState, 'patrolling', 'Should switch to patrolling waypoints');
    assert.ok(sim.bots[0].distanceTraveled > 40, 'Searching bot should actively drive around arena');
  });

  it('ambush_hide runs cleanly behind cover without NaN', () => {
    const a = makeBot({ program: [{ condition: 'always', action: 'ambush_hide' }] });
    const b = makeBot({ program: [{ condition: 'always', action: 'search_sweep' }] });
    const sim = createBattle(a, b, 'colosseum', { seed: 508 });
    for (let i = 0; i < 180 && !sim.winner; i++) stepBattle(sim, 1 / 60);
    for (const bot of sim.bots) {
      assert.ok(!Number.isNaN(bot.x) && !Number.isNaN(bot.y) && !Number.isNaN(bot.angle));
    }
  });
});
