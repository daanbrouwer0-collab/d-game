// multi-game/bot-arena/parts.js — Chassis, weapons, modules, sensors, drivetrains, shields catalog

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
  {
    id: 'flamethrower',
    name: 'Vlammenwerper',
    description: 'Korte-middellange vuurkegel met brandschade.',
    damage: 9,
    range: 125,
    cooldown: 0.32,
    energyCost: 6,
    projectileSpeed: 0,
    splashRadius: 0,
    burnDps: 8,
    burnDuration: 2.5,
    kind: 'flame',
    color: '#ff7b29',
  },
  {
    id: 'emp_cannon',
    name: 'EMP-Kanon',
    description: 'Elektrische schil die schilden zwaar beschadigt en vertraagt.',
    damage: 11,
    range: 260,
    cooldown: 1.15,
    energyCost: 14,
    projectileSpeed: 520,
    splashRadius: 0,
    shieldDamageMult: 2.5,
    slowDuration: 1.4,
    kind: 'emp_bolt',
    color: '#b388ff',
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
  {
    id: 'mine',
    name: 'Mijnenlegger',
    description: 'Plaatst een mijn die explodeert bij aanraking.',
    cooldown: 6.5,
    energyCost: 22,
    damage: 38,
    radius: 48,
    kind: 'mine',
  },
];

export function getModule(id) {
  return MODULES.find((m) => m.id === id) || null;
}

export const MAX_SENSORS = 3;

export const SENSORS = [
  {
    id: 'radar',
    name: 'Radar-Scanner',
    description: 'Detecteert vijanden op lange afstand.',
    rangeBonus: 0.15,
    unlocks: ['enemy_close', 'enemy_far', 'enemy_low_hp'],
  },
  {
    id: 'lidar',
    name: 'Lidar-Scanner',
    description: 'Detecteert terrein, muren en dekkingspunten.',
    rangeBonus: 0,
    unlocks: ['in_hazard', 'terrain_slow', 'near_wall', 'cover_available'],
  },
  {
    id: 'threat',
    name: 'Dreigingsdetector',
    description: 'Detecteert projectielen en actieve schilden.',
    rangeBonus: 0,
    unlocks: ['incoming_fire', 'enemy_shield_up'],
  },
  {
    id: 'diag',
    name: 'Diagnostiek-Chip',
    description: 'Scan eigen HP, schild en power-ups.',
    rangeBonus: 0,
    unlocks: ['self_low_hp', 'shield_broken', 'pickup_nearby'],
  },
];

export function getSensor(id) {
  return SENSORS.find((s) => s.id === id) || null;
}

export const DRIVETRAINS = [
  {
    id: 'wheels',
    name: 'Snelle Wielen',
    description: 'Balans tussen snelheid en wendbaarheid op droog terrein.',
    speedMult: 1.15,
    turnMult: 1.2,
    iceGrip: 0.45,
    mudResist: 0.15,
    lavaResist: 0,
    canDash: false,
  },
  {
    id: 'treads',
    name: 'Rupsbanden',
    description: 'Zwaar en stabiel, met goede grip op glad terrein.',
    speedMult: 0.9,
    turnMult: 0.85,
    iceGrip: 0.9,
    mudResist: 0.95,
    lavaResist: 0.1,
    armorBonus: 2,
    canDash: false,
  },
  {
    id: 'hover',
    name: 'Hover-Thrusters',
    description: 'Zweeft boven het terrein, immuun voor modder en hitte.',
    speedMult: 1.08,
    turnMult: 1.1,
    iceGrip: 0.85,
    mudResist: 1.0,
    lavaResist: 0.65,
    armorBonus: -1,
    canDash: false,
  },
  {
    id: 'jumpjets',
    name: 'Spring-Poten',
    description: 'Kan over hindernissen en heeft een dash-vaardigheid.',
    speedMult: 1.0,
    turnMult: 1.05,
    iceGrip: 0.7,
    mudResist: 0.6,
    lavaResist: 0.2,
    canDash: true,
    dashCooldown: 4.5,
    dashDistance: 115,
  },
];

export function getDrivetrain(id) {
  return DRIVETRAINS.find((d) => d.id === id) || null;
}

export const SHIELDS = [
  {
    id: 'energy_shield',
    name: 'Energieschild',
    description: 'Standaard energiebarrière die langzaam regeneraat.',
    shieldMax: 55,
    shieldRegen: 9,
    regenDelay: 3.0,
  },
  {
    id: 'reactive_armor',
    name: 'Reactief Pantser',
    description: 'Extra pantser en reflecteert close-combat schade.',
    shieldMax: 25,
    armorBonus: 4,
    meleeReflect: 8,
  },
  {
    id: 'phase_cloak',
    name: 'Fase-Schild',
    description: 'Maakt de bot tijdelijk onzichtbaar en sneller.',
    shieldMax: 35,
    dodgeChance: 0.22,
    speedBonus: 0.08,
  },
  {
    id: 'nano_hull',
    name: 'Nano-Romp',
    description: 'Zelfherstellend pantser met kleine schild.',
    shieldMax: 20,
    hpRegen: 4.5,
  },
];

export function getShield(id) {
  return SHIELDS.find((s) => s.id === id) || null;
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
 * Normalize a raw bot config into a complete hardware loadout with safe defaults.
 * @param {Record<string, unknown>} raw
 * @returns {object} Complete bot configuration
 */
export function normalizeBotHardware(raw) {
  const chassis = getChassis(raw.chassis) ? raw.chassis : 'scout';
  const weapon = getWeapon(raw.weapon) ? raw.weapon : 'plasma';
  const module = getModule(raw.module) ? raw.module : 'shield';
  
  let sensors = Array.isArray(raw.sensors) 
    ? raw.sensors.filter((s) => SENSORS.some((spec) => spec.id === s)).slice(0, MAX_SENSORS)
    : [];
  if (sensors.length === 0) {
    sensors = ['radar', 'lidar'];
  }

  const drivetrain = getDrivetrain(raw.drivetrain) ? raw.drivetrain : 'wheels';
  const shield = getShield(raw.shield) ? raw.shield : 'energy_shield';

  return {
    id: raw.id || `bot-${Math.random().toString(36).slice(2, 9)}`,
    name: typeof raw.name === 'string' ? raw.name : 'Nieuwe Bot',
    chassis,
    drivetrain,
    sensors,
    weapon,
    shield,
    module,
    accentColor: raw.accentColor || '#3d9a7a',
    upgrades: normalizeUpgrades(raw.upgrades),
    program: Array.isArray(raw.program) ? raw.program : [],
  };
}

/**
 * Compute normalized 0-100 stat bars for a bot config.
 * @param {{chassis: string, weapon: string, drivetrain?: string, shield?: string, upgrades?: object}} config
 * @returns {{hp:number,speed:number,firepower:number,range:number,defense:number, raw: object}}
 */
export function computeBotStats(config) {
  const chassis = getChassis(config.chassis);
  const weapon = getWeapon(config.weapon);
  if (!chassis || !weapon) throw new Error(`Invalid config: ${JSON.stringify(config)}`);

  const drivetrain = getDrivetrain(config.drivetrain) || DRIVETRAINS[0];
  const shield = getShield(config.shield) || SHIELDS[0];
  
  const upg = normalizeUpgrades(config.upgrades);
  
  // Base stats from chassis
  let effHp = chassis.maxHp * (1 + upg.hp * 0.15);
  let effSpeed = chassis.speed * drivetrain.speedMult * (1 + upg.speed * 0.08);
  let effDamage = weapon.damage * (1 + upg.damage * 0.12);
  
  // Apply shield and drivetrain modifiers to defense
  let armor = chassis.armor;
  if (drivetrain.armorBonus) armor += drivetrain.armorBonus;
  if (shield.armorBonus) armor += shield.armorBonus;
  
  // Phase cloak speed bonus
  if (shield.speedBonus) effSpeed *= (1 + shield.speedBonus);

  // Normalize each stat to 0-100 range based on catalog extremes
  const hpRange = { min: 80, max: 220 };
  const speedRange = { min: 70, max: 185 };
  const firepowerRange = { min: 8, max: 45 }; // damage / cooldown approx
  const rangeRange = { min: 40, max: 350 };
  const defenseRange = { min: 2, max: 15 }; // Expanded for armor bonuses

  const norm = (val, range) => Math.max(15, Math.min(100, (val / range.max) * 100));

  const firepower = norm(effDamage / weapon.cooldown, firepowerRange);
  const rangeVal = norm(weapon.range, rangeRange);
  const hpVal = norm(effHp, hpRange);
  const speedVal = norm(effSpeed, speedRange);
  const defenseVal = norm(armor + (shield.shieldMax || 0) * 0.5, defenseRange);

  return {
    hp: Math.round(hpVal),
    speed: Math.round(speedVal),
    firepower: Math.round(Math.max(0, Math.min(100, firepower))),
    range: Math.round(rangeVal),
    defense: Math.round(defenseVal),
    raw: { chassis, weapon, drivetrain, shield, upgrades: upg },
  };
}
