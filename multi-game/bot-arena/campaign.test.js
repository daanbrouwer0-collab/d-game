// ─── Bot Arena 2.0 — Campaign & Bot Code Tests ─────────────────────────────
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { CAMPAIGN_BOSSES, CAMPAIGN_STORAGE_KEY, loadCampaign, saveCampaign, recordCampaignResult, getMaxUpgradePointsForCampaign, resetCampaign } from './campaign.js';
import { CHASSIS, WEAPONS, MODULES, DRIVETRAINS, SHIELDS, getChassis, getWeapon, getModule, getDrivetrain, getShield } from './parts.js';
import { ARENAS } from './arenas.js';
import { CONDITIONS, ACTIONS } from './program.js';
import { exportBotCode, importBotCode, createStarterBots } from './roster.js';

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Minimal in-memory storage mock */
function memStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
}

const VALID_CHASSIS_IDS = new Set(CHASSIS.map(c => c.id));
const VALID_WEAPON_IDS = new Set(WEAPONS.map(w => w.id));
const VALID_MODULE_IDS = new Set(MODULES.map(m => m.id));
const VALID_DRIVETRAIN_IDS = new Set(DRIVETRAINS.map(d => d.id));
const VALID_SHIELD_IDS = new Set(SHIELDS.map(s => s.id));
const VALID_ARENA_IDS = new Set(ARENAS.map(a => a.id));
const VALID_CONDITIONS = new Set(CONDITIONS);
const VALID_ACTIONS = new Set(ACTIONS);

// ── 1. Boss Data Integrity ──────────────────────────────────────────────────

describe('CAMPAIGN_BOSSES — structure & data integrity', () => {
  it('has exactly 10 bosses', () => {
    assert.equal(CAMPAIGN_BOSSES.length, 10);
  });

  it('bosses are ordered 1–10 with unique ids', () => {
    const ids = new Set();
    for (let i = 0; i < CAMPAIGN_BOSSES.length; i++) {
      const boss = CAMPAIGN_BOSSES[i];
      assert.equal(boss.order, i + 1, `Boss at index ${i} has order ${boss.order}`);
      assert.ok(!ids.has(boss.id), `Duplicate id: ${boss.id}`);
      ids.add(boss.id);
    }
  });

  it('each boss has required fields (id, order, tier, title, quote, arenaId, rewardScrap, hint, bot)', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(typeof boss.id === 'string' && boss.id.length > 0, `${boss.id}: missing id`);
      assert.equal(typeof boss.order, 'number');
      assert.ok(['brons', 'zilver', 'goud', 'kampioen'].includes(boss.tier), `${boss.id}: invalid tier ${boss.tier}`);
      assert.ok(typeof boss.title === 'string' && boss.title.length > 0, `${boss.id}: missing title`);
      assert.ok(typeof boss.quote === 'string' && boss.quote.length > 0, `${boss.id}: missing quote`);
      assert.ok(typeof boss.arenaId === 'string', `${boss.id}: missing arenaId`);
      assert.equal(typeof boss.rewardScrap, 'number');
      assert.ok(boss.rewardScrap > 0, `${boss.id}: rewardScrap must be positive`);
      assert.ok(typeof boss.hint === 'string' && boss.hint.length > 0, `${boss.id}: missing hint`);
      assert.equal(typeof boss.bot, 'object');
    }
  });

  it('tier distribution: Brons 1–3, Zilver 4–6, Goud 7–9, Kampioen 10', () => {
    const tierMap = {};
    for (const b of CAMPAIGN_BOSSES) {
      if (!tierMap[b.tier]) tierMap[b.tier] = [];
      tierMap[b.tier].push(b.order);
    }
    assert.deepEqual(tierMap.brons, [1, 2, 3]);
    assert.deepEqual(tierMap.zilver, [4, 5, 6]);
    assert.deepEqual(tierMap.goud, [7, 8, 9]);
    assert.deepEqual(tierMap.kampioen, [10]);
  });

  it('boss 10 is "De Architect"', () => {
    const champ = CAMPAIGN_BOSSES.find(b => b.order === 10);
    assert.equal(champ.title, 'De Architect');
    assert.equal(champ.tier, 'kampioen');
  });
});

// ── 2. Boss Hardware Validity ───────────────────────────────────────────────

describe('CAMPAIGN_BOSSES — hardware validity', () => {
  it('every boss bot has a valid chassis', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_CHASSIS_IDS.has(boss.bot.chassis), `${boss.id}: invalid chassis ${boss.bot.chassis}`);
    }
  });

  it('every boss bot has a valid weapon', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_WEAPON_IDS.has(boss.bot.weapon), `${boss.id}: invalid weapon ${boss.bot.weapon}`);
    }
  });

  it('every boss bot has a valid module', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_MODULE_IDS.has(boss.bot.module), `${boss.id}: invalid module ${boss.bot.module}`);
    }
  });

  it('every boss bot has a valid drivetrain', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_DRIVETRAIN_IDS.has(boss.bot.drivetrain), `${boss.id}: invalid drivetrain ${boss.bot.drivetrain}`);
    }
  });

  it('every boss bot has a valid shield', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_SHIELD_IDS.has(boss.bot.shield), `${boss.id}: invalid shield ${boss.bot.shield}`);
    }
  });

  it('every boss bot has a valid accentColor', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(typeof boss.bot.accentColor === 'string' && boss.bot.accentColor.startsWith('#'), `${boss.id}: invalid accentColor`);
    }
  });

  it('every boss bot has valid upgrades object', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      const up = boss.bot.upgrades;
      assert.equal(typeof up, 'object');
      for (const key of ['hp', 'speed', 'damage', 'energy']) {
        assert.equal(typeof up[key], 'number', `${boss.id}: upgrades.${key} is not a number`);
        assert.ok(up[key] >= 0, `${boss.id}: upgrades.${key} is negative`);
      }
    }
  });

  it('collectively uses all 6 weapons', () => {
    const usedWeapons = new Set(CAMPAIGN_BOSSES.map(b => b.bot.weapon));
    for (const w of VALID_WEAPON_IDS) {
      assert.ok(usedWeapons.has(w), `Weapon "${w}" not used by any boss`);
    }
  });

  it('collectively uses all 4 drivetrains', () => {
    const usedDrives = new Set(CAMPAIGN_BOSSES.map(b => b.bot.drivetrain));
    for (const d of VALID_DRIVETRAIN_IDS) {
      assert.ok(usedDrives.has(d), `Drivetrain "${d}" not used by any boss`);
    }
  });

  it('collectively uses all 4 shields', () => {
    const usedShields = new Set(CAMPAIGN_BOSSES.map(b => b.bot.shield));
    for (const s of VALID_SHIELD_IDS) {
      assert.ok(usedShields.has(s), `Shield "${s}" not used by any boss`);
    }
  });

  it('at least one boss uses the mine module', () => {
    const hasMine = CAMPAIGN_BOSSES.some(b => b.bot.module === 'mine');
    assert.ok(hasMine, 'No boss uses the mine module');
  });
});

// ── 3. Arena & Program Validity ─────────────────────────────────────────────

describe('CAMPAIGN_BOSSES — arena & program validity', () => {
  it('every boss has a valid arenaId', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      assert.ok(VALID_ARENA_IDS.has(boss.arenaId), `${boss.id}: invalid arenaId ${boss.arenaId}`);
    }
  });

  it('all 6 arenas are used across bosses', () => {
    const usedArenas = new Set(CAMPAIGN_BOSSES.map(b => b.arenaId));
    for (const a of VALID_ARENA_IDS) {
      assert.ok(usedArenas.has(a), `Arena "${a}" not used by any boss`);
    }
  });

  it('every boss program has valid conditions and actions', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      const prog = boss.bot.program;
      assert.ok(Array.isArray(prog), `${boss.id}: program is not an array`);
      assert.ok(prog.length >= 2, `${boss.id}: program has fewer than 2 rules`);
      for (const rule of prog) {
        assert.ok(VALID_CONDITIONS.has(rule.condition), `${boss.id}: invalid condition "${rule.condition}"`);
        assert.ok(VALID_ACTIONS.has(rule.action), `${boss.id}: invalid action "${rule.action}"`);
      }
    }
  });

  it('every boss program includes at least one of: roam_attack, evade_hazard, grab_pickup', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      const actions = boss.bot.program.map(r => r.action);
      const hasV2Action = actions.some(a => ['roam_attack', 'evade_hazard', 'grab_pickup'].includes(a));
      assert.ok(hasV2Action, `${boss.id}: program lacks v2 actions (roam_attack/evade_hazard/grab_pickup)`);
    }
  });
});

// ── 4. Campaign Progression Flow ────────────────────────────────────────────

describe('Campaign progression flow', () => {
  it('loadCampaign returns fresh default when no storage data', () => {
    const p = loadCampaign(memStorage());
    assert.deepEqual(p, { defeatedIds: [], scrap: 0, wins: 0, losses: 0 });
  });

  it('saveCampaign + loadCampaign round-trips correctly', () => {
    const s = memStorage();
    const progress = { defeatedIds: ['boss-01'], scrap: 15, wins: 1, losses: 0 };
    saveCampaign(progress, s);
    const loaded = loadCampaign(s);
    assert.deepEqual(loaded, progress);
  });

  it('recordCampaignResult adds defeated boss, scrap, and win', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', true);
    assert.ok(p.defeatedIds.includes('boss-01'));
    assert.equal(p.scrap, 15);
    assert.equal(p.wins, 1);
    assert.equal(p.losses, 0);
  });

  it('recordCampaignResult tracks losses on defeat', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', false);
    assert.ok(!p.defeatedIds.includes('boss-01'));
    assert.equal(p.scrap, 0);
    assert.equal(p.wins, 0);
    assert.equal(p.losses, 1);
  });

  it('recordCampaignResult does not double-count scrap on re-win', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', true);
    recordCampaignResult(p, 'boss-01', true);
    assert.equal(p.scrap, 15); // only once
    assert.equal(p.wins, 2);   // but wins still count
  });

  it('recordCampaignResult ignores unknown bossId', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'nonexistent-boss', true);
    assert.equal(p.scrap, 0);
    assert.equal(p.wins, 0);
  });

  it('scrap accumulates across multiple wins', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', true); // 15
    recordCampaignResult(p, 'boss-02', true); // +20 = 35
    recordCampaignResult(p, 'boss-03', true); // +25 = 60
    assert.equal(p.scrap, 60);
    assert.equal(p.defeatedIds.length, 3);
  });

  it('resetCampaign clears everything', () => {
    const s = memStorage();
    const p = loadCampaign(s);
    recordCampaignResult(p, 'boss-01', true, s);
    assert.ok(p.scrap > 0);
    const fresh = resetCampaign(s);
    assert.deepEqual(fresh, { defeatedIds: [], scrap: 0, wins: 0, losses: 0 });
    // Storage should be empty now
    const reloaded = loadCampaign(s);
    assert.deepEqual(reloaded, { defeatedIds: [], scrap: 0, wins: 0, losses: 0 });
  });
});

// ── 5. Bonus Upgrade Cap ────────────────────────────────────────────────────

describe('getMaxUpgradePointsForCampaign', () => {
  it('returns base 5 when no bosses defeated', () => {
    const p = loadCampaign();
    assert.equal(getMaxUpgradePointsForCampaign(p), 5);
  });

  it('returns 5 after defeating brons bosses (tier bonus 0)', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', true);
    recordCampaignResult(p, 'boss-02', true);
    recordCampaignResult(p, 'boss-03', true);
    assert.equal(getMaxUpgradePointsForCampaign(p), 5);
  });

  it('returns 6 after defeating a zilver boss (tier bonus +1)', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-04', true);
    assert.equal(getMaxUpgradePointsForCampaign(p), 6);
  });

  it('returns 7 after defeating a goud boss (tier bonus +2)', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-07', true);
    assert.equal(getMaxUpgradePointsForCampaign(p), 7);
  });

  it('returns 8 after defeating the kampioen boss (tier bonus +3, capped)', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-10', true);
    assert.equal(getMaxUpgradePointsForCampaign(p), 8);
  });

  it('returns max tier bonus even if lower tiers also defeated', () => {
    const p = loadCampaign();
    recordCampaignResult(p, 'boss-01', true); // brons +0
    recordCampaignResult(p, 'boss-04', true); // zilver +1
    recordCampaignResult(p, 'boss-07', true); // goud +2
    recordCampaignResult(p, 'boss-10', true); // kampioen +3
    assert.equal(getMaxUpgradePointsForCampaign(p), 8);
  });
});

// ── 6. Export/Import Bot Code Round-Trip ────────────────────────────────────

describe('exportBotCode / importBotCode round-trip', () => {
  it('round-trips a starter bot correctly', () => {
    const bots = createStarterBots();
    for (const bot of bots) {
      const code = exportBotCode(bot);
      assert.ok(typeof code === 'string');
      assert.ok(code.startsWith('BA2:'), `Code should start with BA2:, got: ${code.slice(0, 10)}`);
      const imported = importBotCode(code);
      assert.equal(imported.id, bot.id);
      assert.equal(imported.name, bot.name);
      assert.equal(imported.chassis, bot.chassis);
      assert.equal(imported.weapon, bot.weapon);
      assert.equal(imported.module, bot.module);
      assert.equal(imported.drivetrain, bot.drivetrain);
      assert.equal(imported.shield, bot.shield);
    }
  });

  it('round-trips a campaign boss bot', () => {
    for (const boss of CAMPAIGN_BOSSES) {
      const code = exportBotCode(boss.bot);
      const imported = importBotCode(code);
      assert.equal(imported.id, boss.bot.id);
      assert.equal(imported.name, boss.bot.name);
      assert.equal(imported.chassis, boss.bot.chassis);
      assert.equal(imported.weapon, boss.bot.weapon);
    }
  });

  it('rejects code without BA2: prefix', () => {
    assert.throws(() => importBotCode('invalid-prefix-data'), /BA2:/);
  });

  it('rejects empty string', () => {
    assert.throws(() => importBotCode(''), /BA2:/);
  });

  it('rejects garbage after BA2: prefix', () => {
    assert.throws(() => importBotCode('BA2:not-valid-base64!!!'), Error);
  });

  it('rejects valid base64 that decodes to invalid bot config', () => {
    // Encode {"foo": "bar"} as base64 with BA2: prefix
    const fakeJson = JSON.stringify({ foo: 'bar' });
    const b64 = Buffer.from(fakeJson).toString('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    assert.throws(() => importBotCode(`BA2:${b64}`), Error);
  });

  it('rejects null/undefined input', () => {
    assert.throws(() => importBotCode(null));
    assert.throws(() => importBotCode(undefined));
  });
});

// ── 7. CAMPAIGN_STORAGE_KEY constant ────────────────────────────────────────

describe('CAMPAIGN_STORAGE_KEY', () => {
  it('is the expected string', () => {
    assert.equal(CAMPAIGN_STORAGE_KEY, 'dgame.bot-arena.campaign.v1');
  });
});