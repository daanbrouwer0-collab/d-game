/**
 * Game catalog — Single device & P2P metadata.
 * @typedef {import('../bridge/embedded-contract.js').EmbeddedManifest} EmbeddedManifest
 * @typedef {{
 *   players: number,
 *   label: string,
 *   mode?: string,
 * }} PlayerOption
 *
 * @typedef {{
 *   supported: boolean,
 *   playerOptions: PlayerOption[],
 * }} SingleDeviceConfig
 *
 * @typedef {{
 *   id: string,
 *   title: string,
 *   path: string,
 *   image: string,
 *   minPlayers: number,
 *   maxPlayers: number,
 *   blurb: string,
 *   tags?: string[],
 *   rating?: number,
 *   beta?: boolean,
 *   gamma?: boolean,
 *   unlockNames?: string[],
 *   embedded?: EmbeddedManifest,
 *   singleDevice?: SingleDeviceConfig,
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
    rating: 5,
    embedded: {
      entry: "js/embedded.js",
      syncProfile: "snapshot",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 2, label: "2 spelers" },
        { players: 3, label: "3 spelers" },
        { players: 4, label: "4 spelers" },
        { players: 5, label: "5 spelers" }
      ]
    }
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
    rating: 5,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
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
    rating: 3,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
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
    rating: 2,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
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
    rating: 5,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
  },
  {
    id: "d-mine",
    title: "D-Mine",
    path: "d-mine/",
    image: "d-mine/img/D-Mine.png",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: "Bouw en breek blokken in een 3D voxelwereld.",
    tags: ["voxel", "solo"],
    rating: 1,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
  },
  {
    id: "vis-3d",
    title: "Vis 3D",
    path: "vis-3d/",
    image: "vis-3d/img/D-Vis.jpg",
    minPlayers: 1,
    maxPlayers: 1,
    blurb: "Hengelen, magneet en net in een 3D viswater.",
    tags: ["3d", "solo"],
    beta: true,
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler" }
      ]
    }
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
    beta: true,
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 2, label: "2 spelers" },
        { players: 3, label: "3 spelers" },
        { players: 4, label: "4 spelers" },
        { players: 5, label: "5 spelers" },
        { players: 6, label: "6 spelers" }
      ]
    }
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
    rating: 1,
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 2, label: "2 spelers" }
      ]
    }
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
    rating: 1,
    gamma: true,
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler (vs Bot)", mode: "solo-smart" },
        { players: 2, label: "2 spelers (Hotseat)", mode: "hotseat" }
      ]
    }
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
    gamma: true,
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler (vs Bot)", mode: "solo-smart" },
        { players: 2, label: "2 spelers", mode: "hotseat" },
        { players: 3, label: "3 spelers", mode: "hotseat" },
        { players: 4, label: "4 spelers", mode: "hotseat" }
      ]
    }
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
    gamma: true,
    embedded: {
      entry: "embedded.js",
      syncProfile: "event-log",
      roomReady: true,
    },
    singleDevice: {
      supported: true,
      playerOptions: [
        { players: 1, label: "1 speler (Solo)" },
        { players: 2, label: "2 spelers" },
        { players: 3, label: "3 spelers" },
        { players: 4, label: "4 spelers" }
      ]
    }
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

/**
 * Bepaal of een spel zichtbaar is op basis van Beta/Gamma-toggles en (optioneel) spelersnaam.
 * - Gewone spellen zijn altijd zichtbaar.
 * - Beta-spellen (`beta: true`, wel speelbaar maar niet af) zijn zichtbaar wanneer
 *   `betaEnabled` aan staat of wanneer de spelersnaam "beta" bevat.
 * - Gamma-spellen (`gamma: true`, nog niet speelbaar) zijn zichtbaar wanneer
 *   `gammaEnabled` aan staat of wanneer de spelersnaam "gamma" bevat.
 * - Spellen met `unlockNames` zijn zichtbaar wanneer de spelersnaam overeenkomt.
 * @param {GameEntry} game
 * @param {{ betaEnabled?: boolean, gammaEnabled?: boolean, displayName?: string }} [opts]
 * @returns {boolean}
 */
export function isGameVisible(game, opts = {}) {
  if (!game) return false;
  const betaEnabled = Boolean(opts?.betaEnabled);
  const gammaEnabled = Boolean(opts?.gammaEnabled);
  const nameLower = String(opts?.displayName || "").trim().toLowerCase();
  const hasBetaName = nameLower.includes("beta");
  const hasGammaName = nameLower.includes("gamma");

  const hasUnlockNames =
    Array.isArray(game.unlockNames) && game.unlockNames.length > 0;
  const matchesUnlockName =
    hasUnlockNames &&
    nameLower.length > 0 &&
    game.unlockNames.some((n) => {
      const target = String(n || "").trim().toLowerCase();
      return target.length > 0 && nameLower.includes(target);
    });

  if (game.gamma === true) {
    return gammaEnabled || hasGammaName || matchesUnlockName;
  }
  if (game.beta === true) {
    return betaEnabled || hasBetaName || matchesUnlockName;
  }
  if (hasUnlockNames) {
    return matchesUnlockName;
  }
  return true;
}

/**
 * Rangorde per spelstatus: regulier (0) → beta (1) → gamma (2).
 * @param {GameEntry} game
 * @returns {number}
 */
export function gameStatusTier(game) {
  if (game?.gamma === true) return 2;
  if (game?.beta === true) return 1;
  return 0;
}

/**
 * Sorteer spellen eerst op status (regulier → beta → gamma),
 * en binnen elke groep op hoogste sterren bovenaan.
 * @param {GameEntry[]} games
 * @param {(game: GameEntry) => number} [ratingResolver]
 * @returns {GameEntry[]}
 */
export function sortGamesForDisplay(
  games,
  ratingResolver = (g) => Number(g?.rating) || 0,
) {
  return [...games].sort((a, b) => {
    const tierDiff = gameStatusTier(a) - gameStatusTier(b);
    if (tierDiff !== 0) return tierDiff;
    const ratingDiff = (Number(ratingResolver(b)) || 0) - (Number(ratingResolver(a)) || 0);
    return ratingDiff;
  });
}

/**
 * Spellen die op single device (lokaal) gespeeld kunnen worden.
 * @param {{ betaEnabled?: boolean, gammaEnabled?: boolean, displayName?: string }} [opts]
 * @returns {GameEntry[]}
 */
export function singleDeviceGames(opts = {}) {
  return GAMES.filter(
    (g) => g.singleDevice?.supported !== false && isGameVisible(g, opts),
  );
}

/**
 * Spellen die peer-to-peer in een room gestart kunnen worden.
 * @param {{ betaEnabled?: boolean, gammaEnabled?: boolean, displayName?: string }} [opts]
 * @returns {GameEntry[]}
 */
export function p2pGames(opts = {}) {
  return GAMES.filter(
    (g) => g.embedded?.roomReady === true && isGameVisible(g, opts),
  );
}

/**
 * Check of de speler het aantal spelers handmatig moet kiezen via een modal.
 * @param {GameEntry} game
 * @returns {boolean}
 */
export function needsPlayerPicker(game) {
  return Array.isArray(game?.singleDevice?.playerOptions) && game.singleDevice.playerOptions.length > 1;
}

/**
 * Bouw het navigatiepad en de parameters voor het starten van een spel.
 * @param {GameEntry} game
 * @param {"single" | "p2p"} tabMode
 * @param {PlayerOption | null} [option]
 * @returns {{ path: string, params: Record<string, string> }}
 */
export function buildGameLaunch(game, tabMode, option = null) {
  if (tabMode === "p2p") {
    return { path: "room/", params: { as: "host", game: game.id } };
  }

  // single device mode
  const params = {};
  if (option) {
    params.players = String(option.players);
    if (option.mode) params.mode = option.mode;
    params.autostart = "1";
  } else if (game.singleDevice?.playerOptions?.length === 1) {
    // Optioneel: als er maar één optie is en die is niet expliciet meegegeven,
    // dan kunnen we die standaard alsnog invullen voor een soepele launch.
    const opt = game.singleDevice.playerOptions[0];
    params.players = String(opt.players);
    if (opt.mode) params.mode = opt.mode;
    params.autostart = "1";
  }

  return { path: game.path, params };
}
