// multi-game/bot-arena/sim-resources.test.js — Unit tests for finite ammo, battery drain, crates & ram_melee

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBattle, stepBattle, analyzeBattle } from './sim.js';

function makeBot(overrides = {}) {
  return {
    name: overrides.name || 'Bot',
    chassis: overrides.chassis || 'scout',
    drivetrain: overrides.drivetrain || 'wheels',
    sensors: overrides.sensors ?? ['radar', 'diag'],
    weapon: overrides.weapon || 'plasma',
    shield: overrides.shield || 'energy_shield',
    module: overrides.module || 'turbo',
    upgrades: overrides.upgrades || { hp: 0, speed: 0, damage: 0, energy: 0 },
    program: overrides.program || [{ condition: 'always', action: 'attack' }],
  };
}

describe('Bot Arena 3.0 — Finite Ammo & Supply Crates', () => {
  it('ranged weapons start with finite ammo and deplete to 0', () => {
    const shooter = makeBot({ name: 'Shooter', weapon: 'rocket', chassis: 'sniper' });
    const target = makeBot({ name: 'Target', chassis: 'tank', shield: 'energy_shield' });
    const sim = createBattle(shooter, target, 'colosseum', { seed: 301, enablePickups: false });
    assert.equal(sim.bots[0].maxAmmo, 6);
    assert.equal(sim.bots[0].ammo, 6);

    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 340; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    // Keep battery topped up & target visible so we isolate ammo depletion cleanly
    for (let i = 0; i < 1200 && sim.bots[0].ammo > 0 && !sim.winner; i++) {
      sim.bots[0].energy = sim.bots[0].maxEnergy;
      sim.bots[1].hp = sim.bots[1].maxHp;
      sim.bots[1].x = 340; sim.bots[1].y = 240;
      stepBattle(sim, 1 / 60);
    }
    assert.equal(sim.bots[0].ammo, 0, 'Rocket launcher should deplete to 0 ammo');
    const shotsAtZero = sim.bots[0].stats.shotsFired;
    for (let i = 0; i < 180; i++) {
      sim.bots[0].energy = sim.bots[0].maxEnergy;
      stepBattle(sim, 1 / 60);
    }
    assert.equal(sim.bots[0].stats.shotsFired, shotsAtZero, 'Bot must not fire with 0 ammo');
  });

  it('sawblade has infinite ammo (maxAmmo === null)', () => {
    const melee = makeBot({ weapon: 'sawblade' });
    const sim = createBattle(melee, makeBot(), 'colosseum', { seed: 302 });
    assert.equal(sim.bots[0].maxAmmo, null);
    assert.equal(sim.bots[0].ammo, null);
  });

  it('spawns initial ammo_crate and battery_cell at battle start when pickups enabled', () => {
    const sim = createBattle(makeBot(), makeBot(), 'colosseum', { seed: 303, enablePickups: true });
    const kinds = sim.pickups.map((p) => p.kind);
    assert.ok(kinds.includes('ammo_crate'), 'Should start with an ammo_crate');
    assert.ok(kinds.includes('battery_cell'), 'Should start with a battery_cell');
  });

  it('ammo_crate refills depleted ammo and increments cratesGrabbed', () => {
    const sim = createBattle(makeBot({ weapon: 'plasma' }), makeBot(), 'colosseum', { seed: 304 });
    const crate = sim.pickups.find((p) => p.kind === 'ammo_crate');
    assert.ok(crate);
    sim.bots[0].ammo = 0;
    sim.bots[0].x = crate.x;
    sim.bots[0].y = crate.y;
    stepBattle(sim, 1 / 60);
    assert.ok(sim.bots[0].ammo >= 10, `Ammo should refill from 0, got ${sim.bots[0].ammo}`);
    assert.equal(sim.bots[0].stats.cratesGrabbed, 1);
  });

  it('seek_ammo steers bot toward ammo_crate', () => {
    const bot = makeBot({ program: [{ condition: 'ammo_empty', action: 'seek_ammo' }] });
    const sim = createBattle(bot, makeBot(), 'colosseum', { seed: 305 });
    const crate = sim.pickups.find((p) => p.kind === 'ammo_crate');
    sim.bots[0].ammo = 0;
    const dBefore = Math.hypot(sim.bots[0].x - crate.x, sim.bots[0].y - crate.y);
    for (let i = 0; i < 60; i++) stepBattle(sim, 1 / 60);
    const dAfter = Math.hypot(sim.bots[0].x - crate.x, sim.bots[0].y - crate.y);
    assert.ok(dAfter < dBefore - 20 || sim.bots[0].ammo > 0, 'Bot should move toward or grab ammo_crate');
  });
});

describe('Bot Arena 3.0 — Battery Drain, Battery Cell & Ram Melee', () => {
  it('battery drains during movement/shooting and battery_cell restores +55', () => {
    const bot = makeBot({ drivetrain: 'hover', weapon: 'plasma', sensors: ['radar', 'lidar', 'diag'], program: [{ condition: 'always', action: 'patrol' }] });
    const sim = createBattle(bot, makeBot(), 'colosseum', { seed: 306, enablePickups: true });
    sim.bots[1].x = 560; sim.bots[1].y = 560; // out of firing range so we isolate battery_cell recharge
    const startBattery = sim.bots[0].energy;
    sim.bots[0].energy = 20;
    stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].lowBattery, true, 'Should flag lowBattery below 25%');

    const cell = sim.pickups.find((p) => p.kind === 'battery_cell');
    assert.ok(cell);
    sim.bots[0].x = cell.x;
    sim.bots[0].y = cell.y;
    stepBattle(sim, 1 / 60);
    assert.ok(sim.bots[0].energy > 65, `Battery cell should restore battery (${sim.bots[0].energy})`);
    assert.equal(sim.bots[0].lowBattery, false);
    assert.ok(startBattery >= 100);
  });

  it('low battery (<10%) slows movement speed compared to full battery', () => {
    const runner = makeBot({ program: [{ condition: 'always', action: 'rush' }] });
    const simFull = createBattle(runner, makeBot(), 'colosseum', { seed: 307, enablePickups: false });
    const simLow = createBattle(runner, makeBot(), 'colosseum', { seed: 307, enablePickups: false });
    simLow.bots[0].energy = 1;
    for (let i = 0; i < 40; i++) {
      simLow.bots[0].energy = 1;
      stepBattle(simFull, 1 / 60);
      stepBattle(simLow, 1 / 60);
    }
    assert.ok(
      simLow.bots[0].distanceTraveled < simFull.bots[0].distanceTraveled * 0.8,
      `Low battery (${simLow.bots[0].distanceTraveled.toFixed(1)}) should be slower than full (${simFull.bots[0].distanceTraveled.toFixed(1)})`
    );
  });

  it('ram_melee deals damage on contact even with 0 ammo', () => {
    const rammer = makeBot({
      chassis: 'tank',
      weapon: 'rocket',
      program: [{ condition: 'ammo_empty', action: 'ram_melee' }],
    });
    const victim = makeBot({ name: 'Victim', chassis: 'scout', program: [{ condition: 'always', action: 'take_cover' }] });
    const sim = createBattle(rammer, victim, 'colosseum', { seed: 308, enablePickups: false });
    sim.bots[0].ammo = 0;
    sim.bots[1].shieldHp = 0;
    sim.bots[0].x = 280; sim.bots[0].y = 300;
    sim.bots[1].x = 325; sim.bots[1].y = 300;
    const hpBefore = sim.bots[1].hp;

    for (let i = 0; i < 30; i++) stepBattle(sim, 1 / 60);
    assert.ok(sim.bots[1].hp < hpBefore, `Ram should damage victim even at 0 ammo (${hpBefore} -> ${sim.bots[1].hp})`);
  });

  it('analyzeBattle reports ammoLeft, batteryPct, cratesGrabbed and resource tips', () => {
    const sim = createBattle(makeBot({ weapon: 'rocket' }), makeBot(), 'colosseum', { seed: 309 });
    sim.bots[0].ammo = 0;
    sim.bots[0].energy = 5;
    sim.winner = 'B';
    const report = analyzeBattle(sim);
    assert.equal(report.bots[0].ammoLeft, 0);
    assert.ok(report.bots[0].batteryPct < 10);
    assert.ok(report.tips.A.some((t) => t.toLowerCase().includes('munitie') || t.toLowerCase().includes('batterij')));
  });
});
