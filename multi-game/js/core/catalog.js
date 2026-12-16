/**
 * Game catalog — no Single/Multi modes.
 * @typedef {import('../bridge/embedded-contract.js').EmbeddedManifest} EmbeddedManifest
 * @typedef {{
 *   id: string,
 *   title: string,
 *   path: string,
 *   image: string,
 *   minPlayers: number,
 *   maxPlayers: number,
 *   blurb: string,
 *   tags?: string[],
 *   embedded?: EmbeddedManifest,
 * }} GameEntry
 */

/** @type {GameEntry[]} */
export const GAMES = [
  {
    id: "robotrun",
    title: "RobotRun",
    path: "robotrun/",
    image: "robotrun/img/D-RobotRally.jpg",
    minPlayers: 2,
    maxPlayers: 5,
    blurb: "RoboRally — programmeer je robot over de checkpoints. Race live tegen elkaar!",
    tags: ["bordspel", "tactisch", "populair"],
    embedded: {
      entry: "js/embedded.js",
      syncProfile: "snapshot",
      roomReady: true,
    },
  },
  {
    id: "neon-racer",
    title: "Neon Racer",
    path: "neon-racer/",
    image: "neon-racer/img/D-Racer.jpg",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: "Synthwave 3D racer — scheur over neonbanen en zet toptijden neer.",
    tags: ["arcade", "solo", "3d"],
  },
  {
    id: "bot-arena",
    title: "Bot Arena",
    path: "bot-arena/",
    image: "bot-arena/assets/cover.jpg",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: 'Bouw je droomrobot binnen het bouwbudget, uitgerust met zichtkegels & radar om vijanden te vinden achter obstakels! Koop achteruit- en zijwaartse-upgrades voor realistische besturing. Beheer munitie & batterij, verken 6 terrein-arena\'s vol obstakels en versla 10 bazen in het kampioenschap!',
    tags: ["arena", "solo", "tactisch"],
  },
  {
    id: "olympos-scapes",
    title: "Olympos Scapes",
    path: "olympos-scapes/",
    image: "olympos-scapes/assets/cover.jpg",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: "Los op in Match-3 puzzels met goddelijke power-ups! Herover 20 levels vol mythologische obstakels en herbouw het Griekse heiligdom samen met Daedalus & Athena.",
    tags: ["puzzel", "match-3", "solo"],
  },
  {
    id: "tower-defense",
    title: "D-Tower",
    path: "tower-defense/",
    image: "tower-defense/img/D-Tower.jpg",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: "Hex tower defense — verdedig je kasteel met torens en upgrades.",
    tags: ["defense", "solo", "tactisch"],
  },
  {
    id: "ganzenbord",
    title: "Ganzenbord",
    path: "ganzenbord/",
    image: "assets/games/ganzenbord.svg",
    minPlayers: 2,
    maxPlayers: 6,
    blurb: "Klassiek spiraalbord (63 vakjes) — tot 6 spelers via room of hotseat.",
    tags: ["bordspel", "lobby"],
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
  },
  {
    id: "tic-tac-toe",
    title: "Tic Tac Toe",
    path: "tic-tac-toe/",
    image: "assets/games/tic-tac-toe.svg",
    minPlayers: 2,
    maxPlayers: 2,
    blurb: "4×4 met geblokkeerde vakjes — 3 op rij of kolom. Snel en tactisch.",
    tags: ["snel", "2 spelers"],
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
  },
  {
    id: "vier-op-een-rij",
    title: "Vier op een Rij",
    path: "vier-op-een-rij/",
    image: "assets/games/vier-op-een-rij.svg",
    minPlayers: 2,
    maxPlayers: 2,
    blurb: "7×6 zwaartekracht-duel tegen Slimme Bot, hotseat of via een room.",
    tags: ["tactisch", "2 spelers"],
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
  },
  {
    id: "kamertje-verhuren",
    title: "Kamertje Verhuren",
    path: "kamertje-verhuren/",
    image: "assets/games/kamertje-verhuren.svg",
    minPlayers: 2,
    maxPlayers: 4,
    blurb: "Dots & Boxes met combo-kettingen — tegen Slimme Bot, hotseat of room.",
    tags: ["bordspel", "combo"],
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
  },
  {
    id: "memory-duel",
    title: "Memory Duel",
    path: "memory-duel/",
    image: "assets/games/memory-duel.svg",
    minPlayers: 2,
    maxPlayers: 4,
    blurb: "3D-kaarten met streak-bonussen — solo, hotseat of multiplayer in room.",
    tags: ["geheugen", "snel"],
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
  },
];

/**
 * @param {GameEntry} game
 * @param {string} [base]
 * @returns {string}
 */
export function resolveGameImageUrl(game, base = "") {
  if (!game || !game.image) return "";
  const prefix = base.endsWith("/") || base === "" ? base : `${base}/`;
  return `${prefix}${game.image}`;
}

/**
 * @param {string} id
 * @returns {GameEntry | undefined}
 */
export function getGame(id) {
  return GAMES.find((g) => g.id === id);
}

/**
 * @param {number} count
 * @returns {GameEntry[]}
 */
export function gamesForPlayerCount(count) {
  const n = Math.max(0, Math.floor(count));
  return GAMES.filter((g) => n >= g.minPlayers && n <= g.maxPlayers);
}

/**
 * Spellen die in de room gestart kunnen worden (embedded klaar).
 * @param {number} count
 * @returns {GameEntry[]}
 */
export function roomReadyGames(count) {
  return gamesForPlayerCount(count).filter((g) => g.embedded?.roomReady === true);
}
