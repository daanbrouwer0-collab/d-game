// multi-game/bot-arena/parts.js — Chassis, weapons, modules, sensors, drivetrains, shields catalog

export const BASE_BOT_BUDGET = 100;
export const UPGRADE_POINT_COST = 5;

export const BUDGET_TIERS = [
  { id: 'light', label: 'Licht (85 Cr)', budget: 85 },
  { id: 'standard', label: 'Standaard (100 Cr)', budget: 100 },
  { id: 'heavy', label: 'Zwaar (125 Cr)', budget: 125 },
];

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
    cost: 18,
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
    cost: 30,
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
    cost: 22,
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
    cost: 24,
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
    cost: 14,
    maxAmmo: 18,
    ammoCost: 1,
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
    cost: 22,
    maxAmmo: 7,
    ammoCost: 1,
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
    cost: 10,
    maxAmmo: null,
    ammoCost: 0,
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
    cost: 24,
    maxAmmo: 6,
    ammoCost: 1,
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
    cost: 16,
    maxAmmo: 24,
    ammoCost: 1,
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
    cost: 18,
    maxAmmo: 10,
    ammoCost: 1,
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
    cost: 14,
  },
  {
    id: 'turbo',
    name: 'Turbo Boost',
    description: 'Verhoogde snelheid voor korte tijd.',
    cooldown: 6,
    duration: 3.0,
    energyCost: 25,
    power: 1.8,
    cost: 10,
  },
  {
    id: 'repair',
    name: 'Herstel Module',
    description: 'Herstelt HP over tijd.',
    cooldown: 10,
    duration: 4.0,
    energyCost: 35,
    power: 8,
    cost: 12,
  },
  {
    id: 'emp',
    name: 'EMP Golf',
    description: 'Vertraagt de tegenstander.',
    cooldown: 12,
    duration: 2.0,
    energyCost: 40,
    power: 0.5,
    cost: 16,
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
    cost: 14,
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
    cost: 8,
  },
  {
    id: 'lidar',
    name: 'Lidar-Scanner',
    description: 'Detecteert terrein, muren en dekkingspunten.',
    rangeBonus: 0,
    unlocks: ['in_hazard', 'terrain_slow', 'near_wall', 'cover_available', 'behind_cover'],
    cost: 8,
  },
  {
    id: 'threat',
    name: 'Dreigingsdetector',
    description: 'Detecteert projectielen en actieve schilden.',
    rangeBonus: 0,
    unlocks: ['incoming_fire', 'enemy_shield_up'],
    cost: 10,
  },
  {
    id: 'diag',
    name: 'Diagnostiek-Chip',
    description: 'Scan eigen HP, schild en power-ups.',
    rangeBonus: 0,
    unlocks: ['self_low_hp', 'shield_broken', 'pickup_nearby', 'low_ammo', 'low_battery', 'supply_nearby', 'upgrade_nearby'],
    cost: 10,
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
    canReverse: false,
    canStrafe: false,
    canDash: false,
    cost: 8,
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
    canReverse: true,
    canStrafe: false,
    canDash: false,
    cost: 14,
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
    canReverse: false,
    canStrafe: false,
    canDash: true,
    dashCooldown: 4.5,
    dashDistance: 115,
    cost: 16,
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
    canReverse: true,
    canStrafe: true,
    canDash: false,
    cost: 22,
  },
];

export const MOBILITY_EXTRAS = [
  { id: 'reverse_gear', name: 'Achteruit-Versnelling', description: 'Maakt achteruit rijden mogelijk met elke aandrijving.', cost: 6, grants: 'canReverse' },
  { id: 'strafe_thrusters', name: 'Zij-Thrusters', description: 'Maakt zijwaarts bewegen (strafe) mogelijk tijdens het richten.', cost: 10, grants: 'canStrafe' },
];

export function getMobilityExtra(id) {
  return MOBILITY_EXTRAS.find((e) => e.id === id) || null;
}

/**
 * Compute effective mobility capabilities for a bot config.
 * Merges drivetrain base capabilities with purchased mobility extras.
 * @param {{drivetrain?: string, mobilityExtras?: string[]}} botConfig
 * @returns {{ canReverse: boolean, canStrafe: boolean, canDash: boolean }}
 */
export function getBotMobility(botConfig) {
  const dt = getDrivetrain(botConfig?.drivetrain);
  let canReverse = dt?.canReverse || false;
  let canStrafe = dt?.canStrafe || false;
  let canDash = dt?.canDash || false;

  if (Array.isArray(botConfig?.mobilityExtras)) {
    for (const extraId of botConfig.mobilityExtras) {
      const extra = getMobilityExtra(extraId);
      if (extra && extra.grants === 'canReverse') canReverse = true;
      if (extra && extra.grants === 'canStrafe') canStrafe = true;
    }
  }

  return { canReverse, canStrafe, canDash };
}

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
    cost: 18,
  },
  {
    id: 'reactive_armor',
    name: 'Reactief Pantser',
    description: 'Extra pantser en reflecteert close-combat schade.',
    shieldMax: 25,
    armorBonus: 4,
    meleeReflect: 8,
    cost: 14,
  },
  {
    id: 'phase_cloak',
    name: 'Fase-Schild',
    description: 'Maakt de bot tijdelijk onzichtbaar en sneller.',
    shieldMax: 35,
    dodgeChance: 0.22,
    speedBonus: 0.08,
    cost: 16,
  },
  {
    id: 'nano_hull',
    name: 'Nano-Romp',
    description: 'Zelfherstellend pantser met kleine schild.',
    shieldMax: 20,
    hpRegen: 4.5,
    cost: 10,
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
  
  const sensors = Array.isArray(raw.sensors)
    ? raw.sensors.filter((s) => SENSORS.some((spec) => spec.id === s)).slice(0, MAX_SENSORS)
    : ['radar', 'lidar'];

  const drivetrain = getDrivetrain(raw.drivetrain) ? raw.drivetrain : 'wheels';
  const shield = getShield(raw.shield) ? raw.shield : 'energy_shield';

  const mobilityExtras = Array.isArray(raw.mobilityExtras)
    ? raw.mobilityExtras.filter((id) => MOBILITY_EXTRAS.some((e) => e.id === id))
    : [];

  return {
    id: raw.id || `bot-${Math.random().toString(36).slice(2, 9)}`,
    name: typeof raw.name === 'string' ? raw.name : 'Nieuwe Bot',
    chassis,
    drivetrain,
    sensors,
    weapon,
    shield,
    module,
    mobilityExtras,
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

/**
 * Calculate total credits cost for a bot configuration.
 * @param {object} botConfig - Bot configuration with hardware and upgrades
 * @returns {{ total: number, breakdown: object }} Cost summary
 */
export function calculateBotCost(botConfig) {
  const chassis = getChassis(botConfig.chassis);
  const weapon = getWeapon(botConfig.weapon);
  const drivetrain = getDrivetrain(botConfig.drivetrain);
  const shield = getShield(botConfig.shield);
  const module = getModule(botConfig.module);

  if (!chassis || !weapon || !drivetrain || !shield || !module) {
    return { total: 0, breakdown: { chassis: 0, drivetrain: 0, weapon: 0, shield: 0, module: 0, sensors: 0, upgrades: 0, mobilityExtras: 0 } };
  }

  const chassisCost = chassis.cost || 0;
  const drivetrainCost = drivetrain.cost || 0;
  const weaponCost = weapon.cost || 0;
  const shieldCost = shield.cost || 0;
  const moduleCost = module.cost || 0;

  let sensorsCost = 0;
  if (Array.isArray(botConfig.sensors)) {
    for (const sensorId of botConfig.sensors) {
      const sensor = getSensor(sensorId);
      if (sensor && sensor.cost) sensorsCost += sensor.cost;
    }
  }

  let upgradesCost = 0;
  if (botConfig.upgrades) {
    const upg = normalizeUpgrades(botConfig.upgrades);
    const totalPoints = upg.hp + upg.speed + upg.damage + upg.energy;
    upgradesCost = totalPoints * UPGRADE_POINT_COST;
  }

  let mobilityExtrasCost = 0;
  if (Array.isArray(botConfig.mobilityExtras)) {
    for (const extraId of botConfig.mobilityExtras) {
      const extra = getMobilityExtra(extraId);
      if (extra && extra.cost) mobilityExtrasCost += extra.cost;
    }
  }

  const total = chassisCost + drivetrainCost + weaponCost + shieldCost + moduleCost + sensorsCost + upgradesCost + mobilityExtrasCost;

  return {
    total,
    breakdown: {
      chassis: chassisCost,
      drivetrain: drivetrainCost,
      weapon: weaponCost,
      shield: shieldCost,
      module: moduleCost,
      sensors: sensorsCost,
      upgrades: upgradesCost,
      mobilityExtras: mobilityExtrasCost,
    },
  };
}

/**
 * Check if a bot configuration is within budget.
 * @param {object} botConfig - Bot configuration
 * @param {number} maxBudget - Maximum allowed budget (default BASE_BOT_BUDGET)
 * @returns {{ ok: boolean, total: number, maxBudget: number, remaining: number, overBy: number }}
 */
export function isWithinBudget(botConfig, maxBudget = BASE_BOT_BUDGET) {
  const { total } = calculateBotCost(botConfig);
  const ok = total <= maxBudget;
  return {
    ok,
    total,
    maxBudget,
    remaining: Math.max(0, maxBudget - total),
    overBy: Math.max(0, total - maxBudget),
  };
}

/**
 * Automatically trim bot configuration to fit within budget.
 * Strategy: remove expensive sensors first, then downgrade weapon/drivetrain if needed.
 * @param {object} botConfig - Bot configuration
 * @param {number} maxBudget - Maximum allowed budget (default BASE_BOT_BUDGET)
 * @returns {object} New valid bot config cloned and trimmed until within budget
 */
export function autoFitBudget(botConfig, maxBudget = BASE_BOT_BUDGET) {
  const out = JSON.parse(JSON.stringify(botConfig)); // Deep clone

  let safety = 0;
  while (safety < 20) {
    const { total } = calculateBotCost(out);
    if (total <= maxBudget) break;
    safety++;

    // Step 1: Remove sensors one by one (most expensive first)
    if (Array.isArray(out.sensors) && out.sensors.length > 0) {
      let maxCost = -1;
      let maxIdx = -1;
      for (let i = 0; i < out.sensors.length; i++) {
        const sensor = getSensor(out.sensors[i]);
        if (sensor && sensor.cost > maxCost) {
          maxCost = sensor.cost;
          maxIdx = i;
        }
      }
      if (maxIdx >= 0) {
        out.sensors.splice(maxIdx, 1);
        continue;
      }
    }

    // Step 1b: Remove expensive mobility extras (most expensive first)
    if (Array.isArray(out.mobilityExtras) && out.mobilityExtras.length > 0) {
      let maxCost = -1;
      let maxIdx = -1;
      for (let i = 0; i < out.mobilityExtras.length; i++) {
        const extra = getMobilityExtra(out.mobilityExtras[i]);
        if (extra && extra.cost > maxCost) {
          maxCost = extra.cost;
          maxIdx = i;
        }
      }
      if (maxIdx >= 0) {
        out.mobilityExtras.splice(maxIdx, 1);
        continue;
      }
    }

    // Step 2: Downgrade weapon to cheaper alternative
    const currentWeapon = getWeapon(out.weapon);
    if (currentWeapon && currentWeapon.cost > 10) {
      const sortedWeapons = [...WEAPONS].sort((a, b) => (a.cost || 0) - (b.cost || 0));
      for (const w of sortedWeapons) {
        if ((w.cost || 0) < currentWeapon.cost) {
          out.weapon = w.id;
          break;
        }
      }
      continue;
    }

    // Step 3: Downgrade drivetrain to cheaper alternative
    const currentDrivetrain = getDrivetrain(out.drivetrain);
    if (currentDrivetrain && currentDrivetrain.cost > 8) {
      const sortedDrivetrains = [...DRIVETRAINS].sort((a, b) => (a.cost || 0) - (b.cost || 0));
      for (const d of sortedDrivetrains) {
        if ((d.cost || 0) < currentDrivetrain.cost) {
          out.drivetrain = d.id;
          break;
        }
      }
      continue;
    }

    // Step 4: Reduce upgrades (remove most expensive category first)
    if (out.upgrades) {
      const upg = normalizeUpgrades(out.upgrades);
      const keys = ['hp', 'speed', 'damage', 'energy'];
      let maxVal = -1;
      let maxKey = null;
      for (const k of keys) {
        if (upg[k] > maxVal) {
          maxVal = upg[k];
          maxKey = k;
        }
      }
      if (maxKey && maxVal > 0) {
        out.upgrades[maxKey] = Math.max(0, out.upgrades[maxKey] - 1);
        continue;
      }
    }

    // Step 5: Downgrade shield to cheaper alternative
    const currentShield = getShield(out.shield);
    if (currentShield && currentShield.cost > 10) {
      const sortedShields = [...SHIELDS].sort((a, b) => (a.cost || 0) - (b.cost || 0));
      for (const s of sortedShields) {
        if ((s.cost || 0) < currentShield.cost) {
          out.shield = s.id;
          break;
        }
      }
      continue;
    }

    // Step 6: Downgrade module to cheaper alternative
    const currentModule = getModule(out.module);
    if (currentModule && currentModule.cost > 10) {
      const sortedModules = [...MODULES].sort((a, b) => (a.cost || 0) - (b.cost || 0));
      for (const m of sortedModules) {
        if ((m.cost || 0) < currentModule.cost) {
          out.module = m.id;
          break;
        }
      }
      continue;
    }

    // Step 7: Downgrade chassis to cheapest available
    const currentChassis = getChassis(out.chassis);
    if (currentChassis && currentChassis.cost > 18) {
      out.chassis = 'scout'; // Cheapest chassis
      continue;
    }

    break; // No more trimming possible
  }

  return out;
}
