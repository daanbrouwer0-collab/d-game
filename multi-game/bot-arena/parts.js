// multi-game/bot-arena/parts.js — Chassis, weapons, modules catalog

export const CHASSIS = [
  {
    id: 'scout',
    name: 'Verkenner',
    description: 'Snel en wendbaar verkenningschassis met lage energiebehoefte.',
    sprite: './assets/bot-scout.png',
    maxHp: 80,
    speed: 140,
    turnSpeed: 4.5,
    radius: 16,
    armor: 2,
    energyMax: 100,
    energyRegen: 12,
    defaultColor: '#3d9a7a',
  },
  {
    id: 'tank',
    name: 'Pantser',
    description: 'Zwaar gevechtschassis met hoge levens en bescherming.',
    sprite: './assets/bot-tank.png',
    maxHp: 160,
    speed: 70,
    turnSpeed: 2.0,
    radius: 24,
    armor: 8,
    energyMax: 80,
    energyRegen: 8,
    defaultColor: '#f0b45a',
  },
  {
    id: 'sniper',
    name: 'Scherpschutter',
    description: 'Precisiegeweer op lange afstand met lage mobiliteit.',
    sprite: './assets/bot-sniper.png',
    maxHp: 90,
    speed: 90,
    turnSpeed: 2.8,
    radius: 18,
    armor: 3,
    energyMax: 110,
    energyRegen: 14,
    defaultColor: '#6eb5ff',
  },
  {
    id: 'striker',
    name: 'Aanvaller',
    description: 'Balans tussen snelheid en vuurkracht voor alle richtingen.',
    sprite: './assets/bot-striker.png',
    maxHp: 110,
    speed: 110,
    turnSpeed: 3.5,
    radius: 20,
    armor: 4,
    energyMax: 95,
    energyRegen: 10,
    defaultColor: '#d46a6a',
  },
];

export function getChassis(id) {
  return CHASSIS.find((c) => c.id === id) || null;
}

export const WEAPONS = [
  {
    id: 'plasma',
    name: 'Plasma Kanon',
    description: 'Standaard projectiel met goede cooldown.',
    damage: 12,
    range: 200,
    cooldown: 0.6,
    energyCost: 8,
    projectileSpeed: 400,
    splashRadius: 0,
    kind: 'projectile',
    color: '#3d9a7a',
  },
  {
    id: 'railgun',
    name: 'Railgeweer',
    description: 'Hoge schade op lange afstand met trage cooldown.',
    damage: 28,
    range: 350,
    cooldown: 1.8,
    energyCost: 22,
    projectileSpeed: 900,
    splashRadius: 0,
    kind: 'projectile',
    color: '#6eb5ff',
  },
  {
    id: 'sawblade',
    name: 'Zaagblad',
    description: 'Dichtbijgevechtswapen met continue schade.',
    damage: 8,
    range: 40,
    cooldown: 0.25,
    energyCost: 4,
    projectileSpeed: 0,
    splashRadius: 0,
    kind: 'melee',
    color: '#f0b45a',
  },
  {
    id: 'rocket',
    name: 'Raketwerper',
    description: 'Explosieve raket met splash-schade.',
    damage: 35,
    range: 280,
    cooldown: 2.4,
    energyCost: 28,
    projectileSpeed: 250,
    splashRadius: 60,
    kind: 'rocket',
    color: '#d46a6a',
  },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || null;
}

export const MODULES = [
  {
    id: 'shield',
    name: 'Energie Scherm',
    description: 'Tijdelijke onkwetsbaarheid.',
    cooldown: 8,
    duration: 2.5,
    energyCost: 30,
    power: 1.0,
  },
  {
    id: 'turbo',
    name: 'Turbo Boost',
    description: 'Verhoogde snelheid voor korte tijd.',
    cooldown: 6,
    duration: 3.0,
    energyCost: 25,
    power: 1.8,
  },
  {
    id: 'repair',
    name: 'Herstel Module',
    description: 'Herstelt HP over tijd.',
    cooldown: 10,
    duration: 4.0,
    energyCost: 35,
    power: 8,
  },
  {
    id: 'emp',
    name: 'EMP Golf',
    description: 'Vertraagt de tegenstander.',
    cooldown: 12,
    duration: 2.0,
    energyCost: 40,
    power: 0.5,
  },
];

export function getModule(id) {
  return MODULES.find((m) => m.id === id) || null;
}

export const MAX_UPGRADE_POINTS = 5;

/**
 * Sanitize bot upgrade allocation (total capped at MAX_UPGRADE_POINTS).
 * @param {Record<string, unknown> | undefined} raw
 * @returns {{ hp: number, speed: number, damage: number, energy: number }}
 */
export function normalizeUpgrades(raw) {
  const keys = ['hp', 'speed', 'damage', 'energy'];
  const out = { hp: 0, speed: 0, damage: 0, energy: 0 };
  if (!raw || typeof raw !== 'object') return out;
  let remaining = MAX_UPGRADE_POINTS;
  for (const k of keys) {
    const v = Math.max(0, Math.min(remaining, Math.floor(Number(raw[k]) || 0)));
    out[k] = v;
    remaining -= v;
  }
  return out;
}

/**
 * Compute normalized 0-100 stat bars for a bot config.
 * @param {{chassis: string, weapon: string, upgrades?: object}} config
 * @returns {{hp:number,speed:number,firepower:number,range:number,defense:number, raw: object}}
 */
export function computeBotStats(config) {
  const chassis = getChassis(config.chassis);
  const weapon = getWeapon(config.weapon);
  if (!chassis || !weapon) throw new Error(`Invalid config: ${JSON.stringify(config)}`);

  const upg = normalizeUpgrades(config.upgrades);
  const effHp = chassis.maxHp * (1 + upg.hp * 0.15);
  const effSpeed = chassis.speed * (1 + upg.speed * 0.08);
  const effDamage = weapon.damage * (1 + upg.damage * 0.12);

  // Normalize each stat to 0-100 range based on catalog extremes
  const hpRange = { min: 80, max: 220 };
  const speedRange = { min: 70, max: 185 };
  const firepowerRange = { min: 8, max: 45 }; // damage / cooldown approx
  const rangeRange = { min: 40, max: 350 };
  const defenseRange = { min: 2, max: 8 };

  const norm = (val, range) => Math.max(15, Math.min(100, (val / range.max) * 100));

  const firepower = norm(effDamage / weapon.cooldown, firepowerRange);
  const rangeVal = norm(weapon.range, rangeRange);
  const hpVal = norm(effHp, hpRange);
  const speedVal = norm(effSpeed, speedRange);
  const defenseVal = norm(chassis.armor, defenseRange);

  return {
    hp: Math.round(hpVal),
    speed: Math.round(speedVal),
    firepower: Math.round(Math.max(0, Math.min(100, firepower))),
    range: Math.round(rangeVal),
    defense: Math.round(defenseVal),
    raw: { chassis, weapon, upgrades: upg },
  };
}
