// ─── Bot Arena 2.0 — 10-Boss Campaign Ladder ──────────────────────────────
// Pure logic module: zero DOM dependencies, injectable storage.

import { normalizeBotHardware } from './parts.js';
import { validateBotConfig } from './program.js';

export const CAMPAIGN_STORAGE_KEY = 'dgame.bot-arena.campaign.v1';

/**
 * 10 handcrafted Dutch Boss Bots across 4 tiers:
 *   Brons (1–3), Zilver (4–6), Goud (7–9), Kampioen (10 — De Architect)
 * Collectively uses all 6 weapons, 4 drivetrains, 4 shields, and mines.
 */
export const CAMPAIGN_BOSSES = [
  // ── BRONS TIER (1–3) ────────────────────────────────────────────────
  {
    id: 'boss-01',
    order: 1,
    tier: 'brons',
    title: 'Rostige Robby',
    quote: 'Ik roest langzaam... maar jij sneller!',
    arenaId: 'colosseum',
    rewardScrap: 15,
    hint: 'Hou afstand — zijn sawblade werkt alleen op close range.',
    bot: {
      id: 'boss-01-bot',
      name: 'Rostige Robby',
      chassis: 'scout',
      drivetrain: 'wheels',
      sensors: ['radar'],
      weapon: 'sawblade',
      shield: 'energy_shield',
      module: 'turbo',
      accentColor: '#c47f17',
      upgrades: { hp: 0, speed: 0, damage: 0, energy: 0 },
      program: [
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'enemy_far', action: 'rush' },
        { condition: 'self_low_hp', action: 'use_module' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },
  {
    id: 'boss-02',
    order: 2,
    tier: 'brons',
    title: 'Giga-Grond',
    quote: 'De grond onder je voeten is mijn terrein.',
    arenaId: 'lava',
    rewardScrap: 20,
    hint: 'Blijf uit de hittezones — gebruik turbo om te ontsnappen.',
    bot: {
      id: 'boss-02-bot',
      name: 'Giga-Grond',
      chassis: 'tank',
      drivetrain: 'treads',
      sensors: ['radar', 'lidar'],
      weapon: 'rocket',
      shield: 'reactive_armor',
      module: 'mine',
      accentColor: '#d46a6a',
      upgrades: { hp: 1, speed: 0, damage: 1, energy: 0 },
      program: [
        { condition: 'in_hazard', action: 'evade_hazard' },
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'pickup_nearby', action: 'grab_pickup' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },
  {
    id: 'boss-03',
    order: 3,
    tier: 'brons',
    title: 'Neon-Ninja',
    quote: 'Je ziet me niet tot het te laat is.',
    arenaId: 'neon',
    rewardScrap: 25,
    hint: 'Volg hem met radar — zijn phase cloak duurt eindig.',
    bot: {
      id: 'boss-03-bot',
      name: 'Neon-Ninja',
      chassis: 'striker',
      drivetrain: 'hover',
      sensors: ['lidar', 'threat'],
      weapon: 'plasma',
      shield: 'phase_cloak',
      module: 'emp',
      accentColor: '#a855f7',
      upgrades: { hp: 0, speed: 2, damage: 1, energy: 1 },
      program: [
        { condition: 'enemy_shield_up', action: 'use_module' },
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'incoming_fire', action: 'dodge_dash' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },

  // ── ZILVER TIER (4–6) ───────────────────────────────────────────────
  {
    id: 'boss-04',
    order: 4,
    tier: 'zilver',
    title: 'IJzeren Ida',
    quote: 'Mijn pantser is sterker dan jouw excuses.',
    arenaId: 'dome',
    rewardScrap: 35,
    hint: 'Gebruik EMP om haar schild te breken, dan vol vuur!',
    bot: {
      id: 'boss-04-bot',
      name: 'IJzeren Ida',
      chassis: 'tank',
      drivetrain: 'treads',
      sensors: ['radar', 'diag'],
      weapon: 'flamethrower',
      shield: 'reactive_armor',
      module: 'repair',
      accentColor: '#94a3b8',
      upgrades: { hp: 2, speed: 0, damage: 1, energy: 0 },
      program: [
        { condition: 'self_low_hp', action: 'use_module' },
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'shield_broken', action: 'rush' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },
  {
    id: 'boss-05',
    order: 5,
    tier: 'zilver',
    title: 'Sneeuw-Slijmer',
    quote: 'Op dit ijs ben ik de baas — glijdend en gevaarlijk.',
    arenaId: 'ice',
    rewardScrap: 40,
    hint: 'Pas op met ijpads — hij uses terrain_slow om te kite.',
    bot: {
      id: 'boss-05-bot',
      name: 'Sneeuw-Slijmer',
      chassis: 'sniper',
      drivetrain: 'hover',
      sensors: ['radar', 'lidar', 'threat'],
      weapon: 'railgun',
      shield: 'energy_shield',
      module: 'mine',
      accentColor: '#6eb5ff',
      upgrades: { hp: 1, speed: 1, damage: 2, energy: 0 },
      program: [
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'in_hazard', action: 'evade_hazard' },
        { condition: 'enemy_close', action: 'kite' },
        { condition: 'always', action: 'use_module' }
      ]
    }
  },
  {
    id: 'boss-06',
    order: 6,
    tier: 'zilver',
    title: 'Moeras-Machientje',
    quote: 'In het moeras ben ik onverslaanbaar.',
    arenaId: 'swamp',
    rewardScrap: 45,
    hint: 'Vermijd modderplassen — hij plant mijnen in trage zones.',
    bot: {
      id: 'boss-06-bot',
      name: 'Moeras-Machientje',
      chassis: 'striker',
      drivetrain: 'jumpjets',
      sensors: ['lidar', 'threat'],
      weapon: 'sawblade',
      shield: 'nano_hull',
      module: 'mine',
      accentColor: '#4ade80',
      upgrades: { hp: 1, speed: 2, damage: 1, energy: 1 },
      program: [
        { condition: 'in_hazard', action: 'evade_hazard' },
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'pickup_nearby', action: 'grab_pickup' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },

  // ── GOUD TIER (7–9) ────────────────────────────────────────────────
  {
    id: 'boss-07',
    order: 7,
    tier: 'goud',
    title: 'Gouden Golem',
    quote: 'Goud is geen metaal — het is een levensstijl.',
    arenaId: 'colosseum',
    rewardScrap: 60,
    hint: 'Blijf mobiel! Zijn rocket splash schaadt alles op afstand.',
    bot: {
      id: 'boss-07-bot',
      name: 'Gouden Golem',
      chassis: 'tank',
      drivetrain: 'treads',
      sensors: ['radar', 'lidar', 'diag'],
      weapon: 'rocket',
      shield: 'nano_hull',
      module: 'shield',
      accentColor: '#f59e0b',
      upgrades: { hp: 3, speed: 0, damage: 2, energy: 1 },
      program: [
        { condition: 'self_low_hp', action: 'use_module' },
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'enemy_close', action: 'strafe' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },
  {
    id: 'boss-08',
    order: 8,
    tier: 'goud',
    title: 'Bliksem-Botsy',
    quote: 'Eén flits en jij bent uitgeschakeld.',
    arenaId: 'neon',
    rewardScrap: 65,
    hint: 'EMP zijn turbo — zonder snelheid is hij een makkelijk doel.',
    bot: {
      id: 'boss-08-bot',
      name: 'Bliksem-Botsy',
      chassis: 'striker',
      drivetrain: 'hover',
      sensors: ['radar', 'threat'],
      weapon: 'emp_cannon',
      shield: 'phase_cloak',
      module: 'turbo',
      accentColor: '#facc15',
      upgrades: { hp: 0, speed: 3, damage: 2, energy: 2 },
      program: [
        { condition: 'incoming_fire', action: 'dodge_dash' },
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'pickup_nearby', action: 'grab_pickup' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },
  {
    id: 'boss-09',
    order: 9,
    tier: 'goud',
    title: 'Plasma-Prijs',
    quote: 'Mijn prijs op je hoofd? Oneindig.',
    arenaId: 'lava',
    rewardScrap: 75,
    hint: 'Gebruik cover — zijn plasma raakt je alleen in het open veld.',
    bot: {
      id: 'boss-09-bot',
      name: 'Plasma-Prijs',
      chassis: 'sniper',
      drivetrain: 'jumpjets',
      sensors: ['lidar', 'threat', 'diag'],
      weapon: 'plasma',
      shield: 'energy_shield',
      module: 'emp',
      accentColor: '#f97316',
      upgrades: { hp: 1, speed: 2, damage: 3, energy: 1 },
      program: [
        { condition: 'cover_available', action: 'take_cover' },
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'enemy_shield_up', action: 'use_module' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  },

  // ── KAMPIOEN TIER (10) ─────────────────────────────────────────────
  {
    id: 'boss-10',
    order: 10,
    tier: 'kampioen',
    title: 'De Architect',
    quote: 'Ik heb deze arena ontworpen. Jij bent slechts een variabele in mijn formule.',
    arenaId: 'dome',
    rewardScrap: 150,
    hint: 'Hij past zich aan — wissel van strategie en gebruik het terrein!',
    bot: {
      id: 'boss-10-bot',
      name: 'De Architect',
      chassis: 'scout',
      drivetrain: 'jumpjets',
      sensors: ['radar', 'lidar', 'threat'],
      weapon: 'railgun',
      shield: 'phase_cloak',
      module: 'mine',
      accentColor: '#e8ecf4',
      upgrades: { hp: 2, speed: 3, damage: 3, energy: 2 },
      program: [
        { condition: 'enemy_close', action: 'dodge_dash' },
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'in_hazard', action: 'evade_hazard' },
        { condition: 'always', action: 'roam_attack' }
      ]
    }
  }
];

// ── Tier → bonus upgrade point mapping ──────────────────────────────────────
const TIER_BONUS = { brons: 0, zilver: 1, goud: 2, kampioen: 3 };
const BASE_MAX_UPGRADE_POINTS = 5;
const MAX_BONUS_POINTS = 3;

// ── Default progress shape ──────────────────────────────────────────────────
function createDefaultProgress() {
  return { defeatedIds: [], scrap: 0, wins: 0, losses: 0 };
}

// ── Storage helpers (injectable, zero DOM) ──────────────────────────────────
function readStorage(storage) {
  if (storage && typeof storage.getItem === 'function') {
    try { return storage.getItem(CAMPAIGN_STORAGE_KEY); } catch { /* noop */ }
  }
  return null;
}

function writeStorage(storage, value) {
  if (storage && typeof storage.setItem === 'function') {
    try { storage.setItem(CAMPAIGN_STORAGE_KEY, value); } catch { /* noop */ }
  }
}

function removeStorage(storage) {
  if (storage && typeof storage.removeItem === 'function') {
    try { storage.removeItem(CAMPAIGN_STORAGE_KEY); } catch { /* noop */ }
  }
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Load campaign progress from storage, or return fresh default.
 * @param {{ getItem: Function, setItem?: Function }} [storage]
 * @returns {{ defeatedIds: string[], scrap: number, wins: number, losses: number }}
 */
export function loadCampaign(storage = undefined) {
  const raw = readStorage(storage);
  if (!raw) return createDefaultProgress();
  try {
    const parsed = JSON.parse(raw);
    return {
      defeatedIds: Array.isArray(parsed.defeatedIds) ? [...parsed.defeatedIds] : [],
      scrap: typeof parsed.scrap === 'number' ? parsed.scrap : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      losses: typeof parsed.losses === 'number' ? parsed.losses : 0
    };
  } catch {
    return createDefaultProgress();
  }
}

/**
 * Save campaign progress to storage.
 * @param {object} progress
 * @param {{ setItem?: Function }} [storage]
 */
export function saveCampaign(progress, storage = undefined) {
  writeStorage(storage, JSON.stringify(progress));
}

/**
 * Record a battle result and update progression.
 * @param {object} progress  Current progress object (mutated in place & returned).
 * @param {string} bossId    One of the CAMPAIGN_BOSSES ids.
 * @param {boolean} won      Whether the player won.
 * @param {{ setItem?: Function }} [storage]
 * @returns {object} Updated progress.
 */
export function recordCampaignResult(progress, bossId, won, storage = undefined) {
  const boss = CAMPAIGN_BOSSES.find(b => b.id === bossId);
  if (!boss) return progress;

  if (won) {
    const alreadyDefeated = progress.defeatedIds.includes(bossId);
    if (!alreadyDefeated) {
      progress.defeatedIds.push(bossId);
      progress.scrap += boss.rewardScrap;
    }
    progress.wins += 1;
  } else {
    progress.losses += 1;
  }

  saveCampaign(progress, storage);
  return progress;
}

/**
 * Calculate maximum upgrade points available based on campaign tier defeats.
 * Base = 5 (from parts.js MAX_UPGRADE_POINTS), plus bonus up to 3 from tiers.
 * @param {object} progress
 * @returns {number}  5–8
 */
export function getMaxUpgradePointsForCampaign(progress) {
  let bestTierBonus = 0;
  for (const bossId of progress.defeatedIds) {
    const boss = CAMPAIGN_BOSSES.find(b => b.id === bossId);
    if (boss && TIER_BONUS[boss.tier] > bestTierBonus) {
      bestTierBonus = TIER_BONUS[boss.tier];
    }
  }
  return BASE_MAX_UPGRADE_POINTS + Math.min(bestTierBonus, MAX_BONUS_POINTS);
}

/**
 * Calculate the budget (in Credits) available for a campaign bot,
 * based on the highest tier boss defeated.
 * @param {object} progress - Campaign progress object with defeatedIds array
 * @returns {number} Budget in Credits (100–120)
 */
export function getBudgetForCampaign(progress) {
  const defeated = Array.isArray(progress?.defeatedIds) ? progress.defeatedIds.length : 0;
  
  // Tier bonuses based on total defeats:
  // 0-2 defeats: base (100 Cr)
  // 3-5 defeats: zilver tier (+5 Cr = 105)
  // 6-8 defeats: goud tier (+12 Cr = 112)
  // 9+ defeats: kampioen tier (+20 Cr = 120)
  
  if (defeated >= 9) return 120; // kampioen tier
  if (defeated >= 6) return 112; // goud tier
  if (defeated >= 3) return 105; // zilver tier
  return 100; // brons / base
}

/**
 * Reset all campaign progress and clear storage.
 * @param {{ removeItem?: Function }} [storage]
 * @returns {object} Fresh default progress.
 */
export function resetCampaign(storage = undefined) {
  removeStorage(storage);
  return createDefaultProgress();
}