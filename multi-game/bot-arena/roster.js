// multi-game/bot-arena/roster.js — Persistent bot roster management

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
      weapon: 'plasma',
      module: 'turbo',
      accentColor: '#3d9a7a',
      program: [
        { condition: 'enemy_far', action: 'rush' },
        { condition: 'enemy_close', action: 'strafe' },
        { condition: 'module_ready', action: 'use_module' },
        { condition: 'always', action: 'attack' },
      ],
    },
    {
      id: 'ijzer-tank',
      name: 'IJzer-Tank',
      chassis: 'tank',
      weapon: 'rocket',
      module: 'shield',
      accentColor: '#f0b45a',
      program: [
        { condition: 'enemy_in_range', action: 'attack' },
        { condition: 'self_low_hp', action: 'take_cover' },
        { condition: 'module_ready', action: 'use_module' },
        { condition: 'always', action: 'rush' },
      ],
    },
    {
      id: 'schaduw-sniper',
      name: 'Schaduw-Sniper',
      chassis: 'sniper',
      weapon: 'railgun',
      module: 'emp',
      accentColor: '#6eb5ff',
      program: [
        { condition: 'enemy_far', action: 'attack' },
        { condition: 'enemy_close', action: 'kite' },
        { condition: 'module_ready', action: 'use_module' },
        { condition: 'always', action: 'strafe' },
      ],
    },
    {
      id: 'vuur-striker',
      name: 'Vuur-Striker',
      chassis: 'striker',
      weapon: 'sawblade',
      module: 'repair',
      accentColor: '#d46a6a',
      program: [
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'self_low_hp', action: 'take_cover' },
        { condition: 'module_ready', action: 'use_module' },
        { condition: 'always', action: 'rush' },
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
    
    // Validate each bot has required fields
    const valid = parsed.every((bot) => 
      bot && 
      typeof bot.id === 'string' && 
      typeof bot.name === 'string' &&
      typeof bot.chassis === 'string' &&
      typeof bot.weapon === 'string' &&
      typeof bot.module === 'string'
    );
    
    return valid ? parsed : createStarterBots();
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
