// multi-game/bot-arena/program.js — Visual program interpreter

export const CONDITIONS = [
  'always',
  'enemy_close',
  'enemy_far',
  'enemy_in_range',
  'self_low_hp',
  'enemy_low_hp',
  'module_ready',
  'in_hazard',
];

export const ACTIONS = [
  'attack',
  'rush',
  'kite',
  'strafe',
  'take_cover',
  'use_module',
  'evade_hazard',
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
];

/**
 * Sanitize a rules array, filtering invalid conditions/actions.
 * @param {Array} rules
 * @returns {Array} valid rules only
 */
export function sanitizeRules(rules) {
  if (!Array.isArray(rules)) return [];
  return rules.filter((r) => r && CONDITIONS.includes(r.condition) && ACTIONS.includes(r.action));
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
  if (!raw.weapon || !['plasma', 'railgun', 'sawblade', 'rocket'].includes(raw.weapon)) {
    errors.push('Ongeldig wapen');
  }
  if (!raw.module || !['shield', 'turbo', 'repair', 'emp'].includes(raw.module)) {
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
 * Evaluate the first matching rule for a bot in combat.
 * @param {object} bot - current bot state {hp, maxHp, energy, moduleCooldown, x, y}
 * @param {object} enemy - enemy state {hp, maxHp, x, y}
 * @param {object} arena - arena with hazards/obstacles
 * @param {object} weapon - weapon spec with range
 * @param {object} moduleSpec - module spec with cooldown
 * @returns {{ruleIndex:number, condition:string, action:string, label:string}}
 */
export function evaluateProgram(bot, enemy, arena, weapon, moduleSpec) {
  const program = bot.program || [];
  
  for (let i = 0; i < program.length; i++) {
    const rule = program[i];
    if (checkCondition(rule.condition, bot, enemy, arena, weapon, moduleSpec)) {
      return {
        ruleIndex: i,
        condition: rule.condition,
        action: rule.action,
        label: getActionLabel(rule.action),
      };
    }
  }
  
  // Fallback
  return { ruleIndex: -1, condition: 'always', action: 'attack', label: 'Val aan' };
}

function checkCondition(condition, bot, enemy, arena, weapon, moduleSpec) {
  const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
  
  switch (condition) {
    case 'always':
      return true;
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
    default:
      return false;
  }
}

function getActionLabel(action) {
  const labels = {
    attack: 'Val aan',
    rush: 'Storm aan',
    kite: 'Houd afstand',
    strafe: 'Draai om',
    take_cover: 'Neem dekking',
    use_module: 'Gebruik module',
    evade_hazard: 'Ontsnap gevaar',
  };
  return labels[action] || action;
}
