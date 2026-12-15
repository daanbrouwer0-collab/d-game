// multi-game/bot-arena/roster.js — Persistent bot roster management

import { normalizeBotHardware } from './parts.js';
import { validateBotConfig } from './program.js';

export const ROSTER_STORAGE_KEY = 'dgame.bot-arena.roster.v1';

/**
 * Create 4 distinct, fun starter bots with tailored Dutch programs.
 * @returns {Array} Array of 4 bot configurations
 */
export function createStarterBots() {
  return [
    {
      id: 'volt-scout',
      name: 'Volt-Scout',
      chassis: 'scout',
      drivetrain: 'wheels',
      sensors: ['radar', 'lidar'],
      weapon: 'plasma',
      shield: 'energy_shield',
      module: 'turbo',
      accentColor: '#3d9a7a',
      upgrades: { hp: 0, speed: 1, damage: 0, energy: 0 },
      program: [
        { condition: 'enemy_far', action: 'rush' },
        { condition: 'enemy_close', action: 'strafe' },
        { condition: 'in_hazard', action: 'evade_hazard' },
        { condition: 'module_ready', action: 'use_module' },
      ],
    },
    {
      id: 'ijzer-tank',
      name: 'IJzer-Tank',
      chassis: 'tank',
      drivetrain: 'treads',
      sensors: ['radar', 'diag'],
      weapon: 'rocket',
      shield: 'reactive_armor',
      module: 'shield',
      accentColor: '#f0b45a',
      upgrades: { hp: 2, speed: 0, damage: 0, energy: 0 },
      program: [
        { condition: 'enemy_in_range', action: 'attack' },
        { condition: 'self_low_hp', action: 'take_cover' },
        { condition: 'module_ready', action: 'use_module' },
        { condition: 'always', action: 'roam_attack' },
      ],
    },
    {
      id: 'schaduw-sniper',
      name: 'Schaduw-Sniper',
      chassis: 'sniper',
      drivetrain: 'hover',
      sensors: ['radar', 'threat'],
      weapon: 'railgun',
      shield: 'phase_cloak',
      module: 'emp',
      accentColor: '#6eb5ff',
      upgrades: { hp: 0, speed: 0, damage: 1, energy: 1 },
      program: [
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'enemy_close', action: 'kite' },
        { condition: 'incoming_fire', action: 'evade_hazard' },
        { condition: 'module_ready', action: 'use_module' },
      ],
    },
    {
      id: 'vuur-striker',
      name: 'Vuur-Striker',
      chassis: 'striker',
      drivetrain: 'jumpjets',
      sensors: ['radar', 'lidar', 'diag'],
      weapon: 'sawblade',
      shield: 'nano_hull',
      module: 'repair',
      accentColor: '#d46a6a',
      upgrades: { hp: 1, speed: 0, damage: 1, energy: 0 },
      program: [
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'pickup_nearby', action: 'grab_pickup' },
        { condition: 'self_low_hp', action: 'take_cover' },
        { condition: 'module_ready', action: 'use_module' },
      ],
    },
  ];
}

/**
 * Load roster from localStorage, or return starter bots if empty.
 * @param {Storage|undefined} storage - Optional storage object (defaults to globalThis.localStorage)
 * @returns {Array} Array of bot configurations
 */
export function loadRoster(storage = undefined) {
  const store = storage || (typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined);
  
  if (!store || typeof store.getItem !== 'function') {
    return createStarterBots();
  }
  
  try {
    const raw = store.getItem(ROSTER_STORAGE_KEY);
    if (!raw) {
      return createStarterBots();
    }
    
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createStarterBots();
    }
    
    // Validate each bot has required fields, then normalize to ensure v2 hardware exists
    const valid = parsed.every((bot) => 
      bot && 
      typeof bot.id === 'string' && 
      typeof bot.name === 'string' &&
      typeof bot.chassis === 'string' &&
      typeof bot.weapon === 'string' &&
      typeof bot.module === 'string'
    );
    
    if (!valid) return createStarterBots();
    
    // Auto-normalize older v1 bots to have full v2 hardware fields
    return parsed.map(bot => normalizeBotHardware(bot));
  } catch (err) {
    console.warn('Failed to load roster from storage:', err);
    return createStarterBots();
  }
}

/**
 * Save roster to localStorage.
 * @param {Array} bots - Array of bot configurations
 * @param {Storage|undefined} storage - Optional storage object (defaults to globalThis.localStorage)
 * @returns {boolean} Success status
 */
export function saveRoster(bots, storage = undefined) {
  const store = storage || (typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined);
  
  if (!store || typeof store.setItem !== 'function') {
    return false;
  }
  
  try {
    store.setItem(ROSTER_STORAGE_KEY, JSON.stringify(bots));
    return true;
  } catch (err) {
    console.warn('Failed to save roster to storage:', err);
    return false;
  }
}

/**
 * Insert or update a bot in the roster.
 * @param {Array} bots - Current roster array
 * @param {object} bot - Bot configuration to upsert
 * @returns {Array} New roster array with bot inserted/updated
 */
export function upsertBot(bots, bot) {
  if (!bot || typeof bot.id !== 'string') {
    return [...bots];
  }
  
  const index = bots.findIndex((b) => b.id === bot.id);
  
  if (index >= 0) {
    // Update existing bot
    const updated = [...bots];
    updated[index] = { ...bot };
    return updated;
  } else {
    // Insert new bot
    return [...bots, { ...bot }];
  }
}

/**
 * Duplicate a bot with a new unique ID.
 * @param {Array} bots - Current roster array
 * @param {string} id - ID of bot to duplicate
 * @returns {Array|null} New roster array with duplicated bot appended, or null if not found
 */
export function duplicateBot(bots, id) {
  const source = bots.find((b) => b.id === id);
  
  if (!source) {
    return null;
  }
  
  // Generate new unique ID
  let newId = `${id}-copy`;
  let counter = 1;
  while (bots.some((b) => b.id === newId)) {
    newId = `${id}-copy-${counter}`;
    counter++;
  }
  
  const duplicate = {
    ...source,
    id: newId,
    name: `${source.name} (Kopie)`,
  };
  
  return [...bots, duplicate];
}

/**
 * Delete a bot from the roster, preventing deletion below 2 bots.
 * @param {Array} bots - Current roster array
 * @param {string} id - ID of bot to delete
 * @returns {Array|null} New roster array without the bot, or null if would go below 2 bots
 */
export function deleteBot(bots, id) {
  // Prevent deleting below 2 bots so player can always fight!
  if (bots.length <= 2) {
    return null;
  }
  
  const index = bots.findIndex((b) => b.id === id);
  
  if (index < 0) {
    return [...bots]; // Bot not found, return unchanged
  }
  
  const filtered = bots.filter((_, i) => i !== index);
  return filtered;
}

/**
 * Reset roster to starter bots and clear storage.
 * @param {Storage|undefined} storage - Optional storage object (defaults to globalThis.localStorage)
 * @returns {Array} Fresh starter bots array
 */
export function resetRoster(storage = undefined) {
  const store = storage || (typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined);
  
  if (store && typeof store.removeItem === 'function') {
    try {
      store.removeItem(ROSTER_STORAGE_KEY);
    } catch (err) {
      console.warn('Failed to clear roster from storage:', err);
    }
  }
  
  return createStarterBots();
}

/**
 * Compact, URL-safe base64 export of a bot config with 'BA2:' prefix.
 * @param {object} bot - A valid v2 BotConfig object.
 * @returns {string} Export code string (e.g. "BA2:eyJpZCI6...")
 */
export function exportBotCode(bot) {
  if (!bot || typeof bot !== 'object') throw new Error('Ongeldige bot voor export.');
  const json = JSON.stringify(bot);
  let b64;
  if (typeof btoa === 'function') {
    b64 = btoa(unescape(encodeURIComponent(json)));
  } else {
    b64 = Buffer.from(json, 'utf-8').toString('base64');
  }
  // Make URL-safe: replace +/= with -/_ and strip padding
  const safe = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `BA2:${safe}`;
}

/**
 * Import a bot from an export code string. Validates structure strictly.
 * @param {string} code - The export code (must start with 'BA2:').
 * @returns {object} Validated and normalized BotConfig object.
 * @throws {Error} If code is invalid or bot config fails validation.
 */
export function importBotCode(code) {
  if (typeof code !== 'string' || !code.startsWith('BA2:')) {
    throw new Error('Ongeldige code: moet beginnen met BA2:');
  }
  let b64 = code.slice(4);
  // Restore URL-safe chars and padding
  b64 = b64.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';

  let json;
  if (typeof atob === 'function') {
    json = decodeURIComponent(escape(atob(b64)));
  } else {
    json = Buffer.from(b64, 'base64').toString('utf-8');
  }

  let bot;
  try {
    bot = JSON.parse(json);
  } catch {
    throw new Error('Ongeldige code: kon JSON niet parsen.');
  }

  if (!bot || typeof bot !== 'object') {
    throw new Error('Ongeldige code: geen geldig bot-object.');
  }

  // Strict validation using program.js validateBotConfig
  const result = validateBotConfig(bot);
  if (!result.valid) {
    throw new Error(`Ongeldige code: ${result.errors.join(', ')}`);
  }

  return normalizeBotHardware(result.config);
}
