// multi-game/bot-arena/sim-obstacles.test.js — Unit tests for destructible barricades, reflectors, peek_cover & temp upgrades

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBattle, stepBattle, hasLineOfSight } from './sim.js';

function makeBot(overrides = {}) {
  return {
    name: overrides.name || 'Bot',
    chassis: overrides.chassis || 'striker',
    drivetrain: overrides.drivetrain || 'wheels',
    sensors: overrides.sensors ?? ['radar', 'lidar', 'diag'],
    weapon: overrides.weapon || 'plasma',
    shield: overrides.shield || 'energy_shield',
    module: overrides.module || 'turbo',
    upgrades: overrides.upgrades || { hp: 0, speed: 0, damage: 0, energy: 0 },
    program: overrides.program || [{ condition: 'always', action: 'attack' }],
  };
}

describe('Bot Arena 3.0 — Destructible Barricades & Reflector Pillars', () => {
  it('destructible barricade takes damage, breaks, clears LOS, and drops a supply crate', () => {
    const sim = createBattle(makeBot({ weapon: 'railgun' }), makeBot(), 'colosseum', { seed: 401, enablePickups: true });
    const bar = sim.obstacles.find((o) => o.kind === 'destructible');
    assert.ok(bar, 'Colosseum should have a destructible barricade');
    const bx = bar.r !== undefined ? bar.x : bar.x + bar.w / 2;
    const by = bar.r !== undefined ? bar.y : bar.y + bar.h / 2;

    // Place Bot A & Bot B on opposite sides of the destructible barricade
    sim.bots[0].x = bx - 85; sim.bots[0].y = by;
    sim.bots[1].x = bx + 85; sim.bots[1].y = by;
    assert.equal(hasLineOfSight(sim.bots[0].x, sim.bots[0].y, sim.bots[1].x, sim.bots[1].y, sim.obstacles), false);

    const pickupsBefore = sim.pickups.length;
    bar.hp = 20; // One railgun shot breaks it
    sim.bots[0].cooldowns.weapon = 0;
    sim.bots[0].energy = sim.bots[0].maxEnergy;
    stepBattle(sim, 1 / 60);

    assert.equal(bar.destroyed, true, 'Destructible barricade should break when hp reaches 0');
    assert.equal(hasLineOfSight(sim.bots[0].x, sim.bots[0].y, sim.bots[1].x, sim.bots[1].y, sim.obstacles), true);
    assert.ok(sim.bots[0].stats.barricadesBroken >= 1, 'Should increment barricadesBroken');
    assert.ok(sim.pickups.length > pickupsBefore, 'Breaking a barricade should drop a supply crate');
  });

  it('reflector pillar bounces plasma projectiles and increments ricochets', () => {
    const sim = createBattle(makeBot(), makeBot(), 'neon', { seed: 402, enablePickups: false });
    const ref = sim.obstacles.find((o) => o.kind === 'reflector');
    assert.ok(ref, 'Neon arena should have a reflector obstacle');
    const rx = ref.r !== undefined ? ref.x : ref.x + ref.w / 2;
    const ry = ref.r !== undefined ? ref.y : ref.y + ref.h / 2;

    // Inject a projectile flying directly into the reflector from the left
    sim.projectiles.push({
      owner: 'A',
      ownerName: sim.bots[0].name,
      x: rx - (ref.r ?? ref.w / 2) - 4,
      y: ry,
      vx: 400,
      vy: 0,
      damage: 12,
      color: '#3d9a7a',
      kind: 'projectile',
      splashRadius: 0,
      shieldDamageMult: 1,
      slowDuration: 0,
      bouncesLeft: 1,
      life: 2.0,
    });

    stepBattle(sim, 1 / 60);
    assert.equal(sim.bots[0].stats.ricochets, 1, 'Projectile should ricochet off reflector');
    assert.equal(sim.projectiles.length, 1, 'Reflected projectile should keep flying');
    assert.ok(sim.projectiles[0].vx < 0, `Reflected vx should reverse (<0), got ${sim.projectiles[0].vx}`);
  });
});

describe('Bot Arena 3.0 — Temporary Upgrades & Cover Actions', () => {
  it('rapid_fire pod halves weapon cooldown and decays over time', () => {
    const sim = createBattle(makeBot({ weapon: 'plasma' }), makeBot(), 'colosseum', { seed: 403 });
    sim.pickups.push({ id: 'test-rf', kind: 'rapid_fire', x: 200, y: 240, r: 18, spawnTime: 0 });
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 300; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    stepBattle(sim, 1 / 60);
    assert.ok(sim.bots[0].tempUpgrades.rapid_fire > 5.5, 'rapid_fire timer should activate');
    assert.ok(sim.bots[0].stats.upgradesGrabbed >= 1);
    assert.ok(sim.bots[0].cooldowns.weapon <= 0.31, `Weapon cooldown should be halved (~0.3s), got ${sim.bots[0].cooldowns.weapon}`);
  });

  it('heavy_armor pod reduces incoming damage significantly', () => {
    const simNormal = createBattle(makeBot({ weapon: 'railgun' }), makeBot({ chassis: 'tank' }), 'colosseum', { seed: 404, enablePickups: false });
    const simArmor = createBattle(makeBot({ weapon: 'railgun' }), makeBot({ chassis: 'tank' }), 'colosseum', { seed: 404, enablePickups: false });
    simNormal.bots[1].shieldHp = 0;
    simArmor.bots[1].shieldHp = 0;
    simArmor.bots[1].tempUpgrades.heavy_armor = 6.0;
    simNormal.bots[0].x = 200; simNormal.bots[0].y = 240; simNormal.bots[0].angle = 0; simNormal.bots[1].x = 340; simNormal.bots[1].y = 240;
    simArmor.bots[0].x = 200; simArmor.bots[0].y = 240; simArmor.bots[0].angle = 0; simArmor.bots[1].x = 340; simArmor.bots[1].y = 240;

    const hpN0 = simNormal.bots[1].hp;
    const hpA0 = simArmor.bots[1].hp;
    stepBattle(simNormal, 1 / 60);
    stepBattle(simArmor, 1 / 60);

    const lostNormal = hpN0 - simNormal.bots[1].hp;
    const lostArmor = hpA0 - simArmor.bots[1].hp;
    assert.ok(lostArmor < lostNormal * 0.5, `heavy_armor loss (${lostArmor}) should be < 50% of normal (${lostNormal})`);
  });

  it('vampiric pod heals attacker for 40% of weapon damage dealt', () => {
    const sim = createBattle(makeBot({ weapon: 'railgun' }), makeBot({ chassis: 'tank' }), 'colosseum', { seed: 405, enablePickups: false });
    sim.bots[0].hp = 50;
    sim.bots[0].tempUpgrades.vampiric = 6.0;
    sim.bots[0].x = 200; sim.bots[0].y = 240; sim.bots[0].angle = 0;
    sim.bots[1].x = 340; sim.bots[1].y = 240; sim.bots[1].angle = Math.PI;
    stepBattle(sim, 1 / 60);
    assert.ok(sim.bots[0].hp > 58, `Vampiric railgun shot should heal attacker: 50 -> ${sim.bots[0].hp}`);
  });

  it('peek_cover and seek_upgrade actions run cleanly without NaN', () => {
    const a = makeBot({ program: [{ condition: 'always', action: 'peek_cover' }] });
    const b = makeBot({ program: [{ condition: 'always', action: 'seek_upgrade' }] });
    const sim = createBattle(a, b, 'colosseum', { seed: 406, enablePickups: true });
    sim.pickups.push({ id: 'test-up', kind: 'rapid_fire', x: 300, y: 300, r: 18, spawnTime: 0 });
    for (let i = 0; i < 180 && !sim.winner; i++) stepBattle(sim, 1 / 60);
    for (const bot of sim.bots) {
      assert.ok(!Number.isNaN(bot.x) && !Number.isNaN(bot.y) && !Number.isNaN(bot.hp));
      assert.ok(bot.distanceTraveled > 30);
    }
  });
});
