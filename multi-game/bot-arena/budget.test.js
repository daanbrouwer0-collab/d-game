// multi-game/bot-arena/budget.test.js — Tests for Credits Budget Economy & Ammo Specs

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BASE_BOT_BUDGET,
  UPGRADE_POINT_COST,
  BUDGET_TIERS,
  CHASSIS,
  DRIVETRAINS,
  WEAPONS,
  SHIELDS,
  MODULES,
  SENSORS,
  MOBILITY_EXTRAS,
  getChassis,
  getDrivetrain,
  getWeapon,
  getShield,
  getModule,
  getSensor,
  getMobilityExtra,
  getBotMobility,
  calculateBotCost,
  isWithinBudget,
  autoFitBudget,
} from './parts.js';

import { createStarterBots } from './roster.js';
import { getBudgetForCampaign, CAMPAIGN_BOSSES } from './campaign.js';

// ─── Constants ──────────────────────────────────────────────────────────────

describe('Budget constants', () => {
  it('BASE_BOT_BUDGET is 100', () => {
    assert.equal(BASE_BOT_BUDGET, 100);
  });

  it('UPGRADE_POINT_COST is 5', () => {
    assert.equal(UPGRADE_POINT_COST, 5);
  });

  it('BUDGET_TIERS has 3 tiers with correct budgets', () => {
    assert.equal(BUDGET_TIERS.length, 3);
    assert.deepEqual(BUDGET_TIERS.map(t => t.id), ['light', 'standard', 'heavy']);
    assert.deepEqual(BUDGET_TIERS.map(t => t.budget), [85, 100, 125]);
  });

  it('BUDGET_TIERS have labels in Dutch', () => {
    for (const tier of BUDGET_TIERS) {
      assert.ok(typeof tier.label === 'string');
      assert.ok(tier.label.includes('Cr'));
    }
  });
});

// ─── Part Costs ─────────────────────────────────────────────────────────────

describe('CHASSIS costs', () => {
  const expectedCosts = { scout: 18, tank: 30, sniper: 22, striker: 24 };

  it('every chassis has a numeric cost', () => {
    for (const c of CHASSIS) {
      assert.equal(typeof c.cost, 'number', `chassis ${c.id} missing cost`);
      assert.ok(c.cost > 0, `chassis ${c.id} cost must be positive`);
    }
  });

  it('chassis costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const chassis = getChassis(id);
      assert.ok(chassis, `chassis ${id} not found`);
      assert.equal(chassis.cost, expected, `chassis ${id}: expected ${expected}, got ${chassis.cost}`);
    }
  });
});

describe('DRIVETRAINS costs', () => {
  const expectedCosts = { wheels: 8, treads: 14, jumpjets: 16, hover: 22 };

  it('every drivetrain has a numeric cost', () => {
    for (const d of DRIVETRAINS) {
      assert.equal(typeof d.cost, 'number', `drivetrain ${d.id} missing cost`);
      assert.ok(d.cost > 0, `drivetrain ${d.id} cost must be positive`);
    }
  });

  it('drivetrain costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const dt = getDrivetrain(id);
      assert.ok(dt, `drivetrain ${id} not found`);
      assert.equal(dt.cost, expected, `drivetrain ${id}: expected ${expected}, got ${dt.cost}`);
    }
  });
});

describe('WEAPONS costs & ammo', () => {
  const expectedCosts = { sawblade: 10, plasma: 14, flamethrower: 16, emp_cannon: 18, railgun: 22, rocket: 24 };
  const expectedAmmo = {
    sawblade: { maxAmmo: null, ammoCost: 0 },
    plasma: { maxAmmo: 18, ammoCost: 1 },
    flamethrower: { maxAmmo: 24, ammoCost: 1 },
    emp_cannon: { maxAmmo: 10, ammoCost: 1 },
    railgun: { maxAmmo: 7, ammoCost: 1 },
    rocket: { maxAmmo: 6, ammoCost: 1 },
  };

  it('every weapon has a numeric cost', () => {
    for (const w of WEAPONS) {
      assert.equal(typeof w.cost, 'number', `weapon ${w.id} missing cost`);
      assert.ok(w.cost > 0, `weapon ${w.id} cost must be positive`);
    }
  });

  it('weapon costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const weapon = getWeapon(id);
      assert.ok(weapon, `weapon ${id} not found`);
      assert.equal(weapon.cost, expected, `weapon ${id}: expected ${expected}, got ${weapon.cost}`);
    }
  });

  it('every weapon has maxAmmo and ammoCost', () => {
    for (const w of WEAPONS) {
      assert.ok('maxAmmo' in w, `weapon ${w.id} missing maxAmmo`);
      assert.ok('ammoCost' in w, `weapon ${w.id} missing ammoCost`);
      if (w.id === 'sawblade') {
        assert.equal(w.maxAmmo, null, 'sawblade maxAmmo should be null');
        assert.equal(w.ammoCost, 0, 'sawblade ammoCost should be 0');
      } else {
        assert.equal(typeof w.maxAmmo, 'number', `${w.id} maxAmmo should be number`);
        assert.ok(w.maxAmmo > 0, `${w.id} maxAmmo must be positive`);
        assert.equal(w.ammoCost, 1, `${w.id} ammoCost should be 1`);
      }
    }
  });

  it('weapon ammo specs match spec', () => {
    for (const [id, expected] of Object.entries(expectedAmmo)) {
      const weapon = getWeapon(id);
      assert.equal(weapon.maxAmmo, expected.maxAmmo, `weapon ${id} maxAmmo`);
      assert.equal(weapon.ammoCost, expected.ammoCost, `weapon ${id} ammoCost`);
    }
  });
});

describe('SHIELDS costs', () => {
  const expectedCosts = { nano_hull: 10, reactive_armor: 14, phase_cloak: 16, energy_shield: 18 };

  it('every shield has a numeric cost', () => {
    for (const s of SHIELDS) {
      assert.equal(typeof s.cost, 'number', `shield ${s.id} missing cost`);
      assert.ok(s.cost > 0, `shield ${s.id} cost must be positive`);
    }
  });

  it('shield costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const shield = getShield(id);
      assert.ok(shield, `shield ${id} not found`);
      assert.equal(shield.cost, expected, `shield ${id}: expected ${expected}, got ${shield.cost}`);
    }
  });
});

describe('MODULES costs', () => {
  const expectedCosts = { turbo: 10, repair: 12, mine: 14, shield: 14, emp: 16 };

  it('every module has a numeric cost', () => {
    for (const m of MODULES) {
      assert.equal(typeof m.cost, 'number', `module ${m.id} missing cost`);
      assert.ok(m.cost > 0, `module ${m.id} cost must be positive`);
    }
  });

  it('module costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const mod = getModule(id);
      assert.ok(mod, `module ${id} not found`);
      assert.equal(mod.cost, expected, `module ${id}: expected ${expected}, got ${mod.cost}`);
    }
  });
});

describe('SENSORS costs', () => {
  const expectedCosts = { radar: 8, lidar: 8, threat: 10, diag: 10 };

  it('every sensor has a numeric cost', () => {
    for (const s of SENSORS) {
      assert.equal(typeof s.cost, 'number', `sensor ${s.id} missing cost`);
      assert.ok(s.cost > 0, `sensor ${s.id} cost must be positive`);
    }
  });

  it('sensor costs match spec', () => {
    for (const [id, expected] of Object.entries(expectedCosts)) {
      const sensor = getSensor(id);
      assert.ok(sensor, `sensor ${id} not found`);
      assert.equal(sensor.cost, expected, `sensor ${id}: expected ${expected}, got ${sensor.cost}`);
    }
  });
});

// ─── calculateBotCost() ─────────────────────────────────────────────────────

describe('calculateBotCost()', () => {
  it('returns zero for invalid config', () => {
    const result = calculateBotCost({});
    assert.equal(result.total, 0);
  });

  it('calculates a simple bot correctly', () => {
    // scout(18) + wheels(8) + plasma(14) + nano_hull(10) + turbo(10) + radar(8) + 0 upgrades = 68
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
    };
    const result = calculateBotCost(config);
    assert.equal(result.total, 68);
    assert.equal(result.breakdown.chassis, 18);
    assert.equal(result.breakdown.drivetrain, 8);
    assert.equal(result.breakdown.weapon, 14);
    assert.equal(result.breakdown.shield, 10);
    assert.equal(result.breakdown.module, 10);
    assert.equal(result.breakdown.sensors, 8);
    assert.equal(result.breakdown.upgrades, 0);
  });

  it('calculates upgrades cost correctly', () => {
    // scout(18) + wheels(8) + plasma(14) + nano_hull(10) + turbo(10) + radar(8) + 2 upgrade points * 5 = 78
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: { hp: 1, speed: 1, damage: 0, energy: 0 },
    };
    const result = calculateBotCost(config);
    assert.equal(result.breakdown.upgrades, 10); // 2 points * 5
    assert.equal(result.total, 78);
  });

  it('calculates multiple sensors cost correctly', () => {
    // radar(8) + lidar(8) = 16
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar', 'lidar'],
      upgrades: {},
    };
    const result = calculateBotCost(config);
    assert.equal(result.breakdown.sensors, 16);
    assert.equal(result.total, 76);
  });

  it('breakdown sums to total', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar', 'threat', 'diag'],
      upgrades: { hp: 2, damage: 1 },
    };
    const result = calculateBotCost(config);
    const sum = Object.values(result.breakdown).reduce((a, b) => a + b, 0);
    assert.equal(sum, result.total);
  });
});

// ─── isWithinBudget() ───────────────────────────────────────────────────────

describe('isWithinBudget()', () => {
  it('returns ok=true when under budget', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
    };
    const result = isWithinBudget(config, 100);
    assert.equal(result.ok, true);
    assert.ok(result.remaining > 0);
    assert.equal(result.overBy, 0);
  });

  it('returns ok=false when over budget', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar', 'threat', 'diag'],
      upgrades: { hp: 3, damage: 2 },
    };
    const result = isWithinBudget(config, 50);
    assert.equal(result.ok, false);
    assert.equal(result.remaining, 0);
    assert.ok(result.overBy > 0);
  });

  it('returns ok=true when exactly at budget', () => {
    // Build a config that costs exactly 100
    // tank(30) + treads(14) + plasma(14) + reactive_armor(14) + repair(12) + radar(8) + lidar(8) = 100
    const config = {
      chassis: 'tank',
      drivetrain: 'treads',
      weapon: 'plasma',
      shield: 'reactive_armor',
      module: 'repair',
      sensors: ['radar', 'lidar'],
      upgrades: {},
    };
    const result = isWithinBudget(config, 100);
    assert.equal(result.total, 100);
    assert.equal(result.ok, true);
    assert.equal(result.remaining, 0);
  });

  it('uses BASE_BOT_BUDGET as default', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'sawblade',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: [],
      upgrades: {},
    };
    const result = isWithinBudget(config);
    assert.equal(result.maxBudget, BASE_BOT_BUDGET);
  });
});

// ─── autoFitBudget() ────────────────────────────────────────────────────────

describe('autoFitBudget()', () => {
  it('returns config unchanged if already within budget', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'sawblade',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
    };
    const result = autoFitBudget(config, 100);
    assert.equal(result.chassis, 'scout');
    assert.equal(result.weapon, 'sawblade');
    assert.ok(calculateBotCost(result).total <= 100);
  });

  it('trims over-budget config to fit', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar', 'threat', 'diag'],
      upgrades: { hp: 3, damage: 2 },
    };
    const result = autoFitBudget(config, 100);
    const cost = calculateBotCost(result).total;
    assert.ok(cost <= 100, `autoFitBudget result costs ${cost}, expected <= 100`);
  });

  it('does not mutate original config', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar', 'threat'],
      upgrades: { hp: 2 },
    };
    const original = JSON.parse(JSON.stringify(config));
    autoFitBudget(config, 50);
    assert.deepEqual(config, original);
  });

  it('respects custom budget limits', () => {
    const config = {
      chassis: 'striker',
      drivetrain: 'jumpjets',
      weapon: 'flamethrower',
      shield: 'phase_cloak',
      module: 'mine',
      sensors: ['radar', 'lidar'],
      upgrades: { speed: 1 },
    };
    const result = autoFitBudget(config, 85);
    assert.ok(calculateBotCost(result).total <= 85);
  });
});

// ─── Starter Bot Budget Compliance ──────────────────────────────────────────

describe('Starter bots budget compliance', () => {
  it('all 4 starter bots cost <= 100 Credits', () => {
    const bots = createStarterBots();
    for (const bot of bots) {
      const { total } = calculateBotCost(bot);
      assert.ok(
        total <= BASE_BOT_BUDGET,
        `Starter bot "${bot.name}" (${bot.id}) costs ${total} Cr, exceeds ${BASE_BOT_BUDGET} Cr budget`
      );
    }
  });

  it('each starter bot passes isWithinBudget check', () => {
    const bots = createStarterBots();
    for (const bot of bots) {
      const result = isWithinBudget(bot, BASE_BOT_BUDGET);
      assert.equal(result.ok, true, `Bot ${bot.id} over budget by ${result.overBy} Cr`);
    }
  });
});

// ─── MOBILITY_EXTRAS ────────────────────────────────────────────────────────

describe('MOBILITY_EXTRAS', () => {
  it('has exactly 2 mobility extras', () => {
    assert.equal(MOBILITY_EXTRAS.length, 2);
  });

  it('contains reverse_gear and strafe_thrusters with correct properties', () => {
    const rg = getMobilityExtra('reverse_gear');
    assert.ok(rg, 'reverse_gear not found');
    assert.equal(rg.id, 'reverse_gear');
    assert.equal(rg.name, 'Achteruit-Versnelling');
    assert.equal(rg.cost, 6);
    assert.equal(rg.grants, 'canReverse');

    const st = getMobilityExtra('strafe_thrusters');
    assert.ok(st, 'strafe_thrusters not found');
    assert.equal(st.id, 'strafe_thrusters');
    assert.equal(st.name, 'Zij-Thrusters');
    assert.equal(st.cost, 10);
    assert.equal(st.grants, 'canStrafe');
  });

  it('getMobilityExtra returns null for unknown id', () => {
    assert.equal(getMobilityExtra('nonexistent'), null);
    assert.equal(getMobilityExtra(undefined), null);
  });
});

// ─── getBotMobility() ────────────────────────────────────────────────────────

describe('getBotMobility()', () => {
  it('wheels: no reverse, no strafe, no dash', () => {
    const m = getBotMobility({ drivetrain: 'wheels' });
    assert.deepEqual(m, { canReverse: false, canStrafe: false, canDash: false });
  });

  it('treads: reverse yes, no strafe, no dash', () => {
    const m = getBotMobility({ drivetrain: 'treads' });
    assert.deepEqual(m, { canReverse: true, canStrafe: false, canDash: false });
  });

  it('jumpjets: no reverse, no strafe, dash yes', () => {
    const m = getBotMobility({ drivetrain: 'jumpjets' });
    assert.deepEqual(m, { canReverse: false, canStrafe: false, canDash: true });
  });

  it('hover: reverse yes, strafe yes, no dash', () => {
    const m = getBotMobility({ drivetrain: 'hover' });
    assert.deepEqual(m, { canReverse: true, canStrafe: true, canDash: false });
  });

  it('wheels + reverse_gear: gains canReverse', () => {
    const m = getBotMobility({ drivetrain: 'wheels', mobilityExtras: ['reverse_gear'] });
    assert.deepEqual(m, { canReverse: true, canStrafe: false, canDash: false });
  });

  it('wheels + strafe_thrusters: gains canStrafe', () => {
    const m = getBotMobility({ drivetrain: 'wheels', mobilityExtras: ['strafe_thrusters'] });
    assert.deepEqual(m, { canReverse: false, canStrafe: true, canDash: false });
  });

  it('jumpjets + both extras: gains reverse and strafe, keeps dash', () => {
    const m = getBotMobility({ drivetrain: 'jumpjets', mobilityExtras: ['reverse_gear', 'strafe_thrusters'] });
    assert.deepEqual(m, { canReverse: true, canStrafe: true, canDash: true });
  });

  it('handles missing/invalid config gracefully', () => {
    const m = getBotMobility({});
    assert.deepEqual(m, { canReverse: false, canStrafe: false, canDash: false });
    const m2 = getBotMobility(null);
    assert.deepEqual(m2, { canReverse: false, canStrafe: false, canDash: false });
  });

  it('ignores invalid mobility extra ids', () => {
    const m = getBotMobility({ drivetrain: 'wheels', mobilityExtras: ['fake_extra'] });
    assert.deepEqual(m, { canReverse: false, canStrafe: false, canDash: false });
  });
});

// ─── Mobility Extras Cost Breakdown ──────────────────────────────────────────

describe('calculateBotCost() with mobilityExtras', () => {
  it('includes mobilityExtras cost in total and breakdown', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
      mobilityExtras: ['reverse_gear', 'strafe_thrusters'],
    };
    const result = calculateBotCost(config);
    // scout(18) + wheels(8) + plasma(14) + nano_hull(10) + turbo(10) + radar(8) + extras(6+10=16) = 84
    assert.equal(result.breakdown.mobilityExtras, 16);
    assert.equal(result.total, 84);
  });

  it('empty mobilityExtras array adds zero cost', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
      mobilityExtras: [],
    };
    const result = calculateBotCost(config);
    assert.equal(result.breakdown.mobilityExtras, 0);
    assert.equal(result.total, 68);
  });

  it('breakdown still sums to total with extras', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar'],
      upgrades: { hp: 1 },
      mobilityExtras: ['reverse_gear'],
    };
    const result = calculateBotCost(config);
    const sum = Object.values(result.breakdown).reduce((a, b) => a + b, 0);
    assert.equal(sum, result.total);
  });
});

// ─── autoFitBudget() with mobilityExtras ─────────────────────────────────────

describe('autoFitBudget() trims mobilityExtras', () => {
  it('removes expensive extras when over budget', () => {
    // scout(18) + wheels(8) + plasma(14) + nano_hull(10) + turbo(10) + radar(8) = 68
    // + strafe_thrusters(10) + reverse_gear(6) = 84
    // Budget of 75 should force removing strafe_thrusters (10 Cr) first
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
      mobilityExtras: ['reverse_gear', 'strafe_thrusters'],
    };
    const result = autoFitBudget(config, 75);
    assert.ok(calculateBotCost(result).total <= 75);
    // After removing strafe_thrusters(10): 84-10=74 ≤ 75 ✓
    assert.ok(!result.mobilityExtras.includes('strafe_thrusters'));
    assert.ok(result.mobilityExtras.includes('reverse_gear'));
  });

  it('removes all extras if still over budget', () => {
    const config = {
      chassis: 'tank',
      drivetrain: 'hover',
      weapon: 'rocket',
      shield: 'energy_shield',
      module: 'emp',
      sensors: ['radar'],
      upgrades: {},
      mobilityExtras: ['reverse_gear', 'strafe_thrusters'],
    };
    // tank(30) + hover(22) + rocket(24) + energy_shield(18) + emp(16) + radar(8) + extras(16) = 134
    const result = autoFitBudget(config, 70);
    assert.ok(calculateBotCost(result).total <= 70);
    assert.equal(result.mobilityExtras.length, 0);
  });

  it('does not mutate original config mobilityExtras', () => {
    const config = {
      chassis: 'scout',
      drivetrain: 'wheels',
      weapon: 'plasma',
      shield: 'nano_hull',
      module: 'turbo',
      sensors: ['radar'],
      upgrades: {},
      mobilityExtras: ['reverse_gear', 'strafe_thrusters'],
    };
    const original = JSON.parse(JSON.stringify(config));
    autoFitBudget(config, 70);
    assert.deepEqual(config, original);
  });
});

// ─── getBudgetForCampaign() ─────────────────────────────────────────────────

describe('getBudgetForCampaign()', () => {
  it('returns 100 for no defeats (brons tier)', () => {
    const progress = { defeatedIds: [] };
    assert.equal(getBudgetForCampaign(progress), 100);
  });

  it('returns 100 for 1-2 defeats (still brons)', () => {
    assert.equal(getBudgetForCampaign({ defeatedIds: ['boss-01'] }), 100);
    assert.equal(getBudgetForCampaign({ defeatedIds: ['boss-01', 'boss-02'] }), 100);
  });

  it('returns 105 for 3-5 defeats (zilver tier)', () => {
    // Need at least 3 total defeats to reach zilver budget bonus
    const allBosses = CAMPAIGN_BOSSES.map(b => b.id);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 3) }), 105);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 4) }), 105);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 5) }), 105);
  });

  it('returns 112 for 6-8 defeats (goud tier)', () => {
    // Need at least 6 total defeats to reach goud budget bonus
    const allBosses = CAMPAIGN_BOSSES.map(b => b.id);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 6) }), 112);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 7) }), 112);
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 8) }), 112);
  });

  it('returns 120 for 9+ defeats (kampioen tier)', () => {
    const kampioenBoss = CAMPAIGN_BOSSES.find(b => b.tier === 'kampioen');
    const allOthers = CAMPAIGN_BOSSES.filter(b => b.id !== kampioenBoss.id).map(b => b.id);
    assert.equal(getBudgetForCampaign({ defeatedIds: [...allOthers, kampioenBoss.id] }), 120);
  });

  it('handles missing/invalid progress gracefully', () => {
    assert.equal(getBudgetForCampaign(null), 100);
    assert.equal(getBudgetForCampaign(undefined), 100);
    assert.equal(getBudgetForCampaign({}), 100);
    assert.equal(getBudgetForCampaign({ defeatedIds: null }), 100);
  });

  it('scales correctly with progressive defeats', () => {
    const allBosses = CAMPAIGN_BOSSES.map(b => b.id);
    // Progressive test: add bosses one by one and check budget tiers
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 3) }), 105); // zilver
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 6) }), 112); // goud
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses.slice(0, 9) }), 120); // kampioen
    assert.equal(getBudgetForCampaign({ defeatedIds: allBosses }), 120); // all 10
  });
});