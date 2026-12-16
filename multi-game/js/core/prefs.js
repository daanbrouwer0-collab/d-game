/**
 * Global sandbox preferences (localStorage).
 */

const PREFERRED_KEY = "dgame.preferredTransport";
const BETA_KEY = "dgame.betaMode";
const GAMMA_KEY = "dgame.gammaMode";
const RATINGS_KEY = "dgame.gameRatings";

/**
 * @param {Storage} [storage]
 * @returns {boolean}
 */
export function isBetaEnabled(storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store) return false;
    return store.getItem(BETA_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * @param {boolean} enabled
 * @param {Storage} [storage]
 */
export function setBetaEnabled(enabled, storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store) return;
    if (enabled) store.setItem(BETA_KEY, "1");
    else store.removeItem(BETA_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * @param {Storage} [storage]
 * @returns {boolean}
 */
export function isGammaEnabled(storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store) return false;
    return store.getItem(GAMMA_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * @param {boolean} enabled
 * @param {Storage} [storage]
 */
export function setGammaEnabled(enabled, storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store) return;
    if (enabled) store.setItem(GAMMA_KEY, "1");
    else store.removeItem(GAMMA_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Clamp a star rating to integer 0..5.
 * @param {unknown} value
 * @returns {number}
 */
function clampRating(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(5, Math.round(n)));
}

/**
 * Read all locally saved star ratings (gameId -> 1..5).
 * @param {Storage} [storage]
 * @returns {Record<string, number>}
 */
export function getAllGameRatings(storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store) return {};
    const raw = store.getItem(RATINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Get effective star rating (0..5) for a game: local override if set, else catalog default.
 * @param {string} gameId
 * @param {number} [defaultRating]
 * @param {Storage} [storage]
 * @returns {number}
 */
export function getGameRating(gameId, defaultRating = 0, storage) {
  const all = getAllGameRatings(storage);
  if (Object.prototype.hasOwnProperty.call(all, gameId)) {
    return clampRating(all[gameId]);
  }
  return clampRating(defaultRating);
}

/**
 * Save a star rating (0..5) for a game.
 * @param {string} gameId
 * @param {number} rating
 * @param {Storage} [storage]
 */
export function setGameRating(gameId, rating, storage) {
  try {
    const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
    if (!store || !gameId) return;
    const all = getAllGameRatings(store);
    const val = clampRating(rating);
    if (val <= 0) delete all[gameId];
    else all[gameId] = val;
    if (Object.keys(all).length === 0) store.removeItem(RATINGS_KEY);
    else store.setItem(RATINGS_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

/** @typedef {'p2p'} PreferredTransport */

const ALLOWED = new Set(["p2p"]);

/**
 * @returns {PreferredTransport}
 */
export function getPreferredTransport() {
  try {
    const v = localStorage.getItem(PREFERRED_KEY);
    if (v && ALLOWED.has(v)) return /** @type {PreferredTransport} */ (v);
    if (v === "local" || v === "qr") {
      localStorage.setItem(PREFERRED_KEY, "p2p");
    }
  } catch {
    /* ignore */
  }
  return "p2p";
}

/**
 * @param {PreferredTransport} transport
 */
export function setPreferredTransport(transport) {
  if (!ALLOWED.has(transport)) {
    throw new Error(`Ongeldige voorkeur: ${transport}`);
  }
  try {
    localStorage.setItem(PREFERRED_KEY, transport);
  } catch {
    /* ignore */
  }
}

/**
 * @returns {{ id: string, label: string, status: string, blurb: string }[]}
 */
export function listTransportMeta() {
  return [
    {
      id: "p2p",
      label: "P2P",
      status: "ready",
      blurb: "Live via PeerJS/WebRTC. Deellink of QR-scan om te joinen.",
    },
    {
      id: "matrix",
      label: "Matrix",
      status: "stub",
      blurb: "Zelfde Room API; login/homeserver komt later.",
    },
  ];
}
