/**
 * Per-game localStorage memory inspection and selective reset.
 * Allows wiping a single game's saved progress (e.g. Olympos Scapes)
 * without touching other games or the user's profile.
 */

import { GAMES } from "./catalog.js";

const EVENT_LOGS_KEY = "dgame.eventLogs";
const RECENT_KEY = "dgame.rooms.recent";

/**
 * Storage key rules per game ID.
 * @type {Record<string, { exact: string[], prefixes: string[] }>}
 */
export const GAME_STORAGE_RULES = Object.freeze({
  "olympos-scapes": {
    exact: ["olympos_scapes_v1"],
    prefixes: ["olympos_scapes_", "dgame.olympos-scapes."],
  },
  "bot-arena": {
    exact: ["dgame.bot-arena.campaign.v1", "dgame.bot-arena.roster.v1"],
    prefixes: ["dgame.bot-arena."],
  },
  "neon-racer": {
    exact: ["racing_track_settings", "racing_control_settings"],
    prefixes: ["game:NeonRacer:", "dgame.neon-racer."],
  },
  "tower-defense": {
    exact: [],
    prefixes: ["game:DTowerDefense:", "dgame.tower-defense."],
  },
  "d-mine": {
    exact: [],
    prefixes: ["dgame.d-mine."],
  },
  "vis-3d": {
    exact: [],
    prefixes: ["dgame.vis-3d."],
  },
  robotrun: {
    exact: [
      "dgame-robotrun-sessions",
      "dgame-robotrun-character",
      "dgame-robotrun-players",
      "dgame-robotrun-p2p-active",
    ],
    prefixes: ["dgame-robotrun-", "dgame.robotrun."],
  },
  "memory-duel": {
    exact: [],
    prefixes: ["dgame.memory-duel."],
  },
  "tic-tac-toe": {
    exact: [],
    prefixes: ["dgame.ttt.", "dgame.tic-tac-toe."],
  },
  ganzenbord: {
    exact: [],
    prefixes: ["dgame.ganzenbord."],
  },
  "vier-op-een-rij": {
    exact: [],
    prefixes: ["dgame.vier-op-een-rij."],
  },
  "kamertje-verhuren": {
    exact: [],
    prefixes: ["dgame.kamertje-verhuren."],
  },
});

/**
 * @param {Storage | undefined} [storage]
 * @returns {Storage | null}
 */
function resolveStorage(storage) {
  if (storage) return storage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

/**
 * @param {string} gameId
 * @param {string} key
 * @returns {boolean}
 */
function matchesGameKey(gameId, key) {
  const rule = GAME_STORAGE_RULES[gameId];
  if (!rule) return key.startsWith(`dgame.${gameId}.`);
  if (rule.exact.includes(key)) return true;
  return rule.prefixes.some((p) => key.startsWith(p));
}

/**
 * @param {Storage} store
 * @returns {string[]}
 */
function allStorageKeys(store) {
  const keys = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k != null) keys.push(k);
  }
  return keys;
}

/**
 * @param {Storage} store
 * @returns {Record<string, unknown>}
 */
function readEventLogsObject(store) {
  try {
    const raw = store.getItem(EVENT_LOGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * @param {Storage} store
 * @returns {Array<Record<string, unknown>>}
 */
function readRecentRoomsArray(store) {
  try {
    const raw = store.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * @param {string} logKey
 * @param {string} gameId
 * @returns {boolean}
 */
function matchesEventLogKey(logKey, gameId) {
  return (
    logKey === gameId ||
    logKey.startsWith(`${gameId}:`) ||
    logKey.startsWith(`${gameId}/`) ||
    logKey.startsWith(`${gameId}.`)
  );
}

/**
 * Return all matching localStorage keys currently stored for a game.
 * @param {string} gameId
 * @param {Storage} [storage]
 * @returns {string[]}
 */
export function getGameMemoryKeys(gameId, storage) {
  const store = resolveStorage(storage);
  if (!store) return [];
  return allStorageKeys(store).filter((k) => matchesGameKey(gameId, k));
}

/**
 * Inspect saved memory statistics for a single game.
 * @param {string} gameId
 * @param {Storage} [storage]
 * @returns {{ gameId: string, keyCount: number, eventLogCount: number, recentRoomCount: number, totalBytes: number, hasData: boolean }}
 */
export function getGameMemorySummary(gameId, storage) {
  const store = resolveStorage(storage);
  if (!store) {
    return {
      gameId,
      keyCount: 0,
      eventLogCount: 0,
      recentRoomCount: 0,
      totalBytes: 0,
      hasData: false,
    };
  }

  const keys = getGameMemoryKeys(gameId, store);
  let totalBytes = 0;
  for (const k of keys) {
    const val = store.getItem(k) || "";
    totalBytes += k.length + val.length;
  }

  const logs = readEventLogsObject(store);
  let eventLogCount = 0;
  for (const [k, v] of Object.entries(logs)) {
    if (matchesEventLogKey(k, gameId)) {
      eventLogCount += 1;
      try {
        totalBytes += k.length + JSON.stringify(v).length;
      } catch {
        /* ignore */
      }
    }
  }

  const recent = readRecentRoomsArray(store);
  const recentRoomCount = recent.filter((r) => r && r.gameId === gameId).length;

  const hasData = keys.length > 0 || eventLogCount > 0 || recentRoomCount > 0;
  return {
    gameId,
    keyCount: keys.length,
    eventLogCount,
    recentRoomCount,
    totalBytes,
    hasData,
  };
}

/**
 * Return memory summary for every game in the catalog.
 * @param {Storage} [storage]
 */
export function listGamesMemory(storage) {
  return GAMES.map((game) => ({
    game,
    ...getGameMemorySummary(game.id, storage),
  }));
}

/**
 * Wipe all saved progress / settings / logs for a single game only.
 * @param {string} gameId
 * @param {Storage} [storage]
 * @returns {{ removedKeys: number, removedLogs: number, removedRooms: number }}
 */
export function clearGameMemory(gameId, storage) {
  const store = resolveStorage(storage);
  if (!store) {
    return { removedKeys: 0, removedLogs: 0, removedRooms: 0 };
  }

  const keys = getGameMemoryKeys(gameId, store);
  for (const k of keys) {
    try {
      store.removeItem(k);
    } catch {
      /* ignore */
    }
  }

  let removedLogs = 0;
  const logs = readEventLogsObject(store);
  const nextLogs = {};
  for (const [k, v] of Object.entries(logs)) {
    if (matchesEventLogKey(k, gameId)) {
      removedLogs += 1;
    } else {
      nextLogs[k] = v;
    }
  }
  if (removedLogs > 0) {
    try {
      if (Object.keys(nextLogs).length === 0) store.removeItem(EVENT_LOGS_KEY);
      else store.setItem(EVENT_LOGS_KEY, JSON.stringify(nextLogs));
    } catch {
      /* ignore */
    }
  }

  let removedRooms = 0;
  const recent = readRecentRoomsArray(store);
  const nextRecent = recent.filter((r) => {
    if (r && r.gameId === gameId) {
      removedRooms += 1;
      return false;
    }
    return true;
  });
  if (removedRooms > 0) {
    try {
      if (nextRecent.length === 0) store.removeItem(RECENT_KEY);
      else store.setItem(RECENT_KEY, JSON.stringify(nextRecent));
    } catch {
      /* ignore */
    }
  }

  return {
    removedKeys: keys.length,
    removedLogs,
    removedRooms,
  };
}

/**
 * Wipe saved data for every known game.
 * @param {Storage} [storage]
 */
export function clearAllGamesMemory(storage) {
  for (const game of GAMES) {
    clearGameMemory(game.id, storage);
  }
}
