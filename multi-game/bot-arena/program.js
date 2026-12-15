// multi-game/bot-arena/program.js — Visual program interpreter

import { getSensor, getDrivetrain, getBotMobility } from './parts.js';
import { ARENA_SIZE } from './arenas.js';

export const CONDITIONS = [
  'always',
  'enemy_close',
  'enemy_far',
  'enemy_in_range',
  'self_low_hp',
  'enemy_low_hp',
  'module_ready',
  'in_hazard',
  // Nieuwe condities:
  'near_wall',
  'cover_available',
  'terrain_slow',
  'incoming_fire',
  'enemy_shield_up',
  'shield_broken',
  'pickup_nearby',
  // Resource & cover condities:
  'ammo_empty',
  'low_ammo',
  'low_battery',
  'supply_nearby',
  'upgrade_nearby',
  'behind_cover',
  // Vision condities:
  'enemy_visible',
  'enemy_lost'
];

export const ACTIONS = [
  'attack',
  'rush',
  'kite',
  'strafe',
  'take_cover',
  'use_module',
  'evade_hazard',
  // Nieuwe acties:
  'roam_attack',
  'patrol',
  'dodge_dash',
  'grab_pickup',
  'drop_mine',
  // Resource & cover acties:
  'seek_ammo',
  'seek_battery',
  'seek_upgrade',
  'peek_cover',
  'ram_melee',
  // Vision & search acties:
  'search_sweep',
  'ambush_hide'
];

export const PROGRAM_PRESETS = [
  {
    id: 'sniper_kite',
    name: 'Sniper Kite',
    description: 'Houd afstand en schiet van ver.',
    rules: [
      { condition: 'enemy_far', action: 'attack' },
      { condition: 'enemy_close', action: 'kite' },
      { condition: 'always', action: 'strafe' },
    ],
  },
  {
    id: 'berserker_ram',
    name: 'Berserker Ram',
    description: 'Storm naar voren en vecht dichtbij.',
    rules: [
      { condition: 'enemy_close', action: 'attack' },
      { condition: 'enemy_far', action: 'rush' },
      { condition: 'always', action: 'rush' },
    ],
  },
  {
    id: 'fort_tank',
    name: 'Fort Tank',
    description: 'Neem dekking en herstel wanneer nodig.',
    rules: [
      { condition: 'self_low_hp', action: 'take_cover' },
      { condition: 'module_ready', action: 'use_module' },
      { condition: 'enemy_in_range', action: 'attack' },
      { condition: 'always', action: 'strafe' },
    ],
  },
  {
    id: 'allround',
    name: 'Allround',
    description: 'Balanceer aanval en verdediging.',
    rules: [
      { condition: 'in_hazard', action: 'evade_hazard' },
      { condition: 'enemy_in_range', action: 'attack' },
      { condition: 'enemy_close', action: 'strafe' },
      { condition: 'always', action: 'rush' },
    ],
  },
  {
    id: 'mine_trap',
    name: 'Mijnen-Valstrik',
    description: 'Laat mijnen achter en lok de vijand naar binnen.',
    rules: [
      { condition: 'enemy_far', action: 'patrol' },
      { condition: 'enemy_close', action: 'drop_mine' },
      { condition: 'always', action: 'kite' },
    ],
  },
  {
    id: 'powerup_hunter',
    name: 'Power-up Jager',
    description: 'Zoek en pak power-ups op de kaart.',
    rules: [
      { condition: 'pickup_nearby', action: 'grab_pickup' },
      { condition: 'enemy_in_range', action: 'attack' },
      { condition: 'always', action: 'roam_attack' },
    ],
  },
  {
    id: 'voorraad_jager',
    name: 'Voorraad-Jager',
    description: 'Zoek munitie, batterijen en upgrades op de kaart.',
    rules: [
      { condition: 'ammo_empty', action: 'seek_ammo' },
      { condition: 'low_battery', action: 'seek_battery' },
      { condition: 'supply_nearby', action: 'seek_ammo' },
      { condition: 'upgrade_nearby', action: 'seek_upgrade' },
      { condition: 'enemy_in_range', action: 'attack' },
      { condition: 'always', action: 'roam_attack' },
    ],
  },
  {
    id: 'dekking_schutter',
    name: 'Dekking-Schutter',
    description: 'Gebruik dekking en pik rond de hoeken.',
    rules: [
      { condition: 'behind_cover', action: 'peek_cover' },
      { condition: 'cover_available', action: 'take_cover' },
      { condition: 'enemy_in_range', action: 'attack' },
      { condition: 'always', action: 'strafe' },
    ],
  },
  {
    id: 'spook_jager',
    name: 'Spook-Jager',
    description: 'Zoek de vijand op en val aan uit het niets.',
    rules: [
      { condition: 'enemy_lost', action: 'search_sweep' },
      { condition: 'ammo_empty', action: 'seek_ammo' },
      { condition: 'enemy_visible', action: 'peek_cover' },
      { condition: 'always', action: 'roam_attack' },
    ],
  },
];

export const CONDITION_META = {
  always: { id: 'always', label: 'Altijd', sensor: 'basic' },
  enemy_close: { id: 'enemy_close', label: 'Vijand dichtbij', sensor: 'radar' },
  enemy_far: { id: 'enemy_far', label: 'Vijand ver', sensor: 'radar' },
  enemy_in_range: { id: 'enemy_in_range', label: 'Vijand in bereik', sensor: 'radar' },
  self_low_hp: { id: 'self_low_hp', label: 'Zelf weinig HP', sensor: 'diag' },
  enemy_low_hp: { id: 'enemy_low_hp', label: 'Vijand weinig HP', sensor: 'radar' },
  module_ready: { id: 'module_ready', label: 'Module klaar', sensor: 'basic' },
  in_hazard: { id: 'in_hazard', label: 'In gevaar', sensor: 'lidar' },
  near_wall: { id: 'near_wall', label: 'Dichtbij muur', sensor: 'lidar' },
  cover_available: { id: 'cover_available', label: 'Dekking beschikbaar', sensor: 'lidar' },
  terrain_slow: { id: 'terrain_slow', label: 'Terrein vertraagt', sensor: 'lidar' },
  incoming_fire: { id: 'incoming_fire', label: 'Vuur inkomend', sensor: 'threat' },
  enemy_shield_up: { id: 'enemy_shield_up', label: 'Vijandschild actief', sensor: 'threat' },
  shield_broken: { id: 'shield_broken', label: 'Schild kapot', sensor: 'diag' },
  pickup_nearby: { id: 'pickup_nearby', label: 'Pakje in buurt', sensor: 'diag' },
  ammo_empty: { id: 'ammo_empty', label: 'Munitie op', sensor: 'basic' },
  low_ammo: { id: 'low_ammo', label: 'Munitie laag', sensor: 'diag' },
  low_battery: { id: 'low_battery', label: 'Batterij laag', sensor: 'diag' },
  supply_nearby: { id: 'supply_nearby', label: 'Voorraad in buurt', sensor: 'diag' },
  upgrade_nearby: { id: 'upgrade_nearby', label: 'Upgrade in buurt', sensor: 'diag' },
  behind_cover: { id: 'behind_cover', label: 'Achter dekking', sensor: 'lidar' },
  enemy_visible: { id: 'enemy_visible', label: 'Vijand in zicht', sensor: 'basic' },
  enemy_lost: { id: 'enemy_lost', label: 'Vijand kwijt', sensor: 'basic' },
};

export const ACTION_META = {
  attack: { id: 'attack', label: 'Val aan', requiresActuator: null },
  rush: { id: 'rush', label: 'Storm aan', requiresActuator: null },
  kite: { id: 'kite', label: 'Houd afstand', requiresActuator: null },
  strafe: { id: 'strafe', label: 'Draai om (Strafe)', requiresActuator: { field: 'mobility', value: 'strafe_thrusters' } },
  take_cover: { id: 'take_cover', label: 'Neem dekking', requiresActuator: null },
  use_module: { id: 'use_module', label: 'Gebruik module', requiresActuator: null },
  evade_hazard: { id: 'evade_hazard', label: 'Ontsnap gevaar', requiresActuator: null },
  roam_attack: { id: 'roam_attack', label: 'Roam & Val aan', requiresActuator: null },
  patrol: { id: 'patrol', label: 'Patrouilleer', requiresActuator: null },
  dodge_dash: { 
    id: 'dodge_dash', 
    label: 'Dodge Dash', 
    requiresActuator: { field: 'drivetrain', value: 'jumpjets' } 
  },
  grab_pickup: { id: 'grab_pickup', label: 'Pak op', requiresActuator: null },
  drop_mine: { 
    id: 'drop_mine', 
    label: 'Laat mijn vallen', 
    requiresActuator: { field: 'module', value: 'mine' } 
  },
  seek_ammo: { id: 'seek_ammo', label: 'Zoek munitie', requiresActuator: null },
  seek_battery: { id: 'seek_battery', label: 'Zoek batterij', requiresActuator: null },
  seek_upgrade: { id: 'seek_upgrade', label: 'Pak upgrade', requiresActuator: null },
  peek_cover: { id: 'peek_cover', label: 'Dekking & Piek', requiresActuator: null },
  ram_melee: { id: 'ram_melee', label: 'Nood-ram', requiresActuator: null },
  search_sweep: { id: 'search_sweep', label: 'Zoek & Verken', requiresActuator: null },
  ambush_hide: { id: 'ambush_hide', label: 'Hinderlaag', requiresActuator: null },
};

/**
 * Sanitize a rules array, filtering invalid conditions/actions.
 * @param {Array} rules
 * @returns {Array} valid rules only
 */
export function sanitizeRules(rules) {
  if (!Array.isArray(rules)) return [];
  const valid = rules.filter((r) => r && CONDITIONS.includes(r.condition) && ACTIONS.includes(r.action));
  return valid.slice(0, 12); // Cap at 12 rules
}

/**
 * Validate a bot config object.
 * @param {{name:string, chassis:string, weapon:string, module:string, program:Array}} raw
 * @returns {{valid:boolean, errors:string[], config:object|null}}
 */
export function validateBotConfig(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Config moet een object zijn'], config: null };
  }
  if (!raw.name || typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push('Naam is verplicht');
  }
  if (!raw.chassis || !['scout', 'tank', 'sniper', 'striker'].includes(raw.chassis)) {
    errors.push('Ongeldig chassis');
  }
  if (!raw.weapon || !['plasma', 'railgun', 'sawblade', 'rocket', 'flamethrower', 'emp_cannon'].includes(raw.weapon)) {
    errors.push('Ongeldig wapen');
  }
  if (!raw.module || !['shield', 'turbo', 'repair', 'emp', 'mine'].includes(raw.module)) {
    errors.push('Ongeldige module');
  }
  const program = sanitizeRules(raw.program);
  if (program.length === 0) {
    errors.push('Programma moet minimaal één geldige regel bevatten');
  }
  return {
    valid: errors.length === 0,
    errors,
    config: errors.length === 0 ? { ...raw, program } : null,
  };
}

/**
 * Get all unlocked conditions for a bot based on its sensors.
 * @param {object} botConfig - Bot configuration with sensors array
 * @returns {string[]} List of unlocked condition IDs
 */
export function getUnlockedConditions(botConfig) {
  if (!botConfig || !Array.isArray(botConfig.sensors)) {
    // Legacy mode: return all conditions for backward compatibility
    return [...CONDITIONS];
  }
  
  const unlocked = new Set(['always', 'module_ready']); // Basic conditions always available
  
  for (const sensorId of botConfig.sensors) {
    const sensor = getSensor(sensorId);
    if (sensor && Array.isArray(sensor.unlocks)) {
      sensor.unlocks.forEach(cond => unlocked.add(cond));
    }
  }
  
  return Array.from(unlocked);
}

/**
 * Get all unlocked actions for a bot based on its actuators.
 * @param {object} botConfig - Bot configuration with drivetrain and module
 * @returns {string[]} List of unlocked action IDs
 */
export function getUnlockedActions(botConfig) {
  if (!botConfig) return [...ACTIONS]; // Legacy mode
  
  const unlocked = new Set([
    'attack', 'rush', 'kite', 'take_cover', 
    'use_module', 'evade_hazard', 'roam_attack', 'patrol', 'grab_pickup',
    'seek_ammo', 'seek_battery', 'seek_upgrade', 'peek_cover', 'ram_melee'
  ]);
  
  // Check drivetrain for dodge_dash (supports both config string and runtime bot object)
  const driveId = typeof botConfig.drivetrain === 'string' ? botConfig.drivetrain : botConfig.drivetrain?.id;
  if (driveId === 'jumpjets') {
    unlocked.add('dodge_dash');
  }
  
  // Check module for drop_mine (supports both config string and runtime bot object)
  const modId = typeof botConfig.module === 'string' ? botConfig.module : botConfig.module?.id;
  if (modId === 'mine') {
    unlocked.add('drop_mine');
  }

  // Strafe gating: only unlock if canStrafe mobility is available
  if (driveId) {
    const mob = getBotMobility(botConfig);
    if (mob.canStrafe) unlocked.add('strafe');
  } else {
    // Legacy mode (no drivetrain defined) — strafe always unlocked
    unlocked.add('strafe');
  }

  return Array.from(unlocked);
}

/**
 * Check if a rule is unlocked for a bot.
 * @param {object} rule - Rule with condition and action
 * @param {object} botConfig - Bot configuration
 * @returns {{unlocked: boolean, missingSensor?: string, missingActuator?: string}}
 */
export function isRuleUnlocked(rule, botConfig) {
  if (!rule || !botConfig) return { unlocked: false };
  
  const result = { unlocked: true };
  
  // Check condition sensor requirement
  const condMeta = CONDITION_META[rule.condition];
  if (condMeta && condMeta.sensor !== 'basic') {
    const unlockedConds = getUnlockedConditions(botConfig);
    if (!unlockedConds.includes(rule.condition)) {
      result.unlocked = false;
      result.missingSensor = condMeta.sensor;
    }
  }
  
  // Check action actuator requirement
  const actMeta = ACTION_META[rule.action];
  if (actMeta && actMeta.requiresActuator) {
    const unlockedActs = getUnlockedActions(botConfig);
    if (!unlockedActs.includes(rule.action)) {
      result.unlocked = false;
      result.missingActuator = `${actMeta.requiresActuator.field}:${actMeta.requiresActuator.value}`;
    }
  }
  
  return result;
}

/**
 * Evaluate the first matching rule for a bot in combat.
 * @param {object} bot - current bot state {hp, maxHp, energy, moduleCooldown, x, y}
 * @param {object} enemy - enemy state {hp, maxHp, x, y}
 * @param {object} arenaOrSim - arena with hazards/obstacles or sim object with pickups
 * @param {object} weapon - weapon spec with range
 * @param {object} moduleSpec - module spec with cooldown
 * @returns {{ruleIndex:number, condition:string, action:string, label:string}}
 */
export function evaluateProgram(bot, enemy, arenaOrSim, weapon, moduleSpec) {
  const program = bot.program || [];
  
  // Determine if we're in legacy mode (no sensors defined)
  const isLegacyMode = !bot.sensors || !Array.isArray(bot.sensors);
  
  for (let i = 0; i < program.length; i++) {
    const rule = program[i];
    
    // In non-legacy mode, check if rule is unlocked before evaluating condition
    if (!isLegacyMode) {
      const unlockCheck = isRuleUnlocked(rule, bot);
      if (!unlockCheck.unlocked) continue;
    }
    
    if (checkCondition(rule.condition, bot, enemy, arenaOrSim, weapon, moduleSpec)) {
      return {
        ruleIndex: i,
        condition: rule.condition,
        action: rule.action,
        label: ACTION_META[rule.action]?.label || rule.action,
      };
    }
  }
  
  // Fallback
  return { ruleIndex: -1, condition: 'always', action: 'attack', label: 'Val aan' };
}

function checkCondition(condition, bot, enemy, arenaOrSim, weapon, moduleSpec) {
  // Handle 'always' condition first, as it doesn't require enemy or other state
  if (condition === 'always') return true;

  // Vision conditions — check bot.enemyVisible, no enemy object needed
  if (condition === 'enemy_visible') return bot.enemyVisible !== false;
  if (condition === 'enemy_lost') return bot.enemyVisible === false;

  // If enemy is null/undefined, conditions that depend on it will fail
  if (!enemy) return false;
  
  const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
  
  // Extract sim if passed as arenaOrSim
  const sim = arenaOrSim && arenaOrSim.pickups !== undefined ? arenaOrSim : null;
  const arena = arenaOrSim;
  
  switch (condition) {
    case 'enemy_close':
      return dist < 100;
      
    case 'enemy_far':
      return dist > 250;
      
    case 'enemy_in_range':
      return dist <= weapon.range;
      
    case 'self_low_hp':
      return bot.hp / bot.maxHp < 0.3;
      
    case 'enemy_low_hp':
      return enemy.hp / enemy.maxHp < 0.3;
      
    case 'module_ready':
      return bot.moduleCooldown <= 0 && bot.energy >= moduleSpec.energyCost;
      
    case 'in_hazard':
      return arena.hazards.some((h) => {
        const d = Math.hypot(bot.x - h.x, bot.y - h.y);
        return d < h.r;
      });
      
    case 'near_wall':
      // Within 55px of arena edge (assuming ARENA_SIZE x ARENA_SIZE)
      const margin = 55;
      return bot.x < margin || 
             bot.x > ARENA_SIZE - margin || 
             bot.y < margin || 
             bot.y > ARENA_SIZE - margin;
             
    case 'cover_available':
      // Check if there are obstacles nearby (simplified: just check if any exist)
      return arena.obstacles && arena.obstacles.length > 0;
      
    case 'terrain_slow':
      // Check if in mud and mudResist < 0.7
      const drivetrain = getDrivetrain(bot.drivetrain);
      const mudResist = drivetrain ? drivetrain.mudResist : 0;
      if (mudResist >= 0.7) return false; // Immune to mud
      
      // Check if bot is in a mud terrain
      if (arena.terrains) {
        for (const t of arena.terrains) {
          if (t.kind !== 'mud') continue;
          
          let isInside = false;
          if (t.shape === 'circle') {
            const d = Math.hypot(bot.x - t.x, bot.y - t.y);
            isInside = d <= t.r;
          } else if (t.shape === 'rect') {
            isInside = bot.x >= t.x && bot.x <= t.x + t.w && 
                       bot.y >= t.y && bot.y <= t.y + t.h;
          }
          
          if (isInside) return true;
        }
      }
      return false;
      
    case 'incoming_fire':
      // Check for enemy projectiles heading near bot
      // Simplified: assume sim.projectiles exists and check distance to bot
      if (sim && Array.isArray(sim.projectiles)) {
        return sim.projectiles.some(p => {
          const d = Math.hypot(bot.x - p.x, bot.y - p.y);
          return d < 80; // Projectile within 80px
        });
      }
      return false;
      
    case 'enemy_shield_up':
      // Check if enemy has active shield
      return (enemy.shieldHp && enemy.shieldHp > 0) || 
             (enemy.activeModules && enemy.activeModules.shield);
             
    case 'shield_broken':
      // Bot has a shield but it's depleted
      return bot.maxShieldHp > 0 && (!bot.shieldHp || bot.shieldHp <= 0);
      
    case 'pickup_nearby':
      // Check for pickups in sim within range
      if (sim && Array.isArray(sim.pickups)) {
        return sim.pickups.some(p => {
          const d = Math.hypot(bot.x - p.x, bot.y - p.y);
          return d < 60; // Pickup within 60px
        });
      }
      return false;

    case 'ammo_empty':
      return bot.maxAmmo !== null && bot.maxAmmo !== undefined && bot.ammo <= 0;

    case 'low_ammo':
      return bot.maxAmmo > 0 && bot.ammo / bot.maxAmmo < 0.35;

    case 'low_battery':
      return bot.maxEnergy > 0 && bot.energy / bot.maxEnergy < 0.30;

    case 'supply_nearby': {
      if (!sim || !Array.isArray(sim.pickups)) return false;
      const supplyKinds = ['ammo_crate', 'battery_cell'];
      return sim.pickups.some(p => {
        if (!supplyKinds.includes(p.kind)) return false;
        const d = Math.hypot(bot.x - p.x, bot.y - p.y);
        return d <= 190;
      });
    }

    case 'upgrade_nearby': {
      if (!sim || !Array.isArray(sim.pickups)) return false;
      const upgradeKinds = ['overdrive', 'rapid_fire', 'heavy_armor', 'vampiric', 'medkit', 'shield_cell'];
      return sim.pickups.some(p => {
        if (!upgradeKinds.includes(p.kind)) return false;
        const d = Math.hypot(bot.x - p.x, bot.y - p.y);
        return d <= 190;
      });
    }

    case 'behind_cover': {
      // Bot has an active obstacle within 70px that breaks line-of-sight to enemy or shields bot
      if (!arena || !Array.isArray(arena.obstacles)) return false;
      const obstacles = arena.obstacles.filter(o => !o.destroyed);
      for (const obs of obstacles) {
        // Check if obstacle is within 70px of bot
        let obsDist;
        if (obs.r !== undefined) {
          obsDist = Math.hypot(bot.x - obs.x, bot.y - obs.y) - obs.r;
        } else if (obs.w !== undefined && obs.h !== undefined) {
          // Rectangle obstacle — distance to nearest edge
          const cx = Math.max(obs.x - obs.w / 2, Math.min(bot.x, obs.x + obs.w / 2));
          const cy = Math.max(obs.y - obs.h / 2, Math.min(bot.y, obs.y + obs.h / 2));
          obsDist = Math.hypot(bot.x - cx, bot.y - cy);
        } else {
          obsDist = Math.hypot(bot.x - obs.x, bot.y - obs.y) - (obs.r || 15);
        }
        if (obsDist > 70) continue;

        // Check if obstacle blocks line-of-sight to enemy
        // Simple check: does the line segment from bot to enemy pass near/through the obstacle?
        const dx = enemy.x - bot.x;
        const dy = enemy.y - bot.y;
        const len = Math.hypot(dx, dy);
        if (len === 0) continue;

        // Project obstacle center onto bot->enemy line
        const t = ((obs.x - bot.x) * dx + (obs.y - bot.y) * dy) / (len * len);
        if (t < 0 || t > 1) continue; // Obstacle is behind bot or past enemy

        const projX = bot.x + t * dx;
        const projY = bot.y + t * dy;
        const perpDist = Math.hypot(obs.x - projX, obs.y - projY);
        const obsRadius = obs.r || Math.max((obs.w || 30) / 2, (obs.h || 30) / 2);

        if (perpDist <= obsRadius + bot.radius) {
          return true; // Obstacle blocks line of sight
        }
      }
      return false;
    }
      
    default:
      return false;
  }
}
