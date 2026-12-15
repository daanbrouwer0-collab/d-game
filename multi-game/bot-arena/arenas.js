// multi-game/bot-arena/arenas.js — Arena definitions

export const ARENA_SIZE = 600;

export const ARENAS = [
  {
    id: 'colosseum',
    name: 'Staal-Colosseum',
    description: 'Klassiek arena-vechtchap met vier zuilen en twee turbo banen.',
    floor: './assets/arena-colosseum.jpg',
    obstacles: [
      { x: 150, y: 150, r: 40 },
      { x: 450, y: 150, r: 40 },
      { x: 150, y: 450, r: 40 },
      { x: 450, y: 450, r: 40 },
    ],
    terrains: [
      { kind: 'boost', shape: 'rect', x: 280, y: 100, w: 40, h: 400 },
      { kind: 'boost', shape: 'rect', x: 360, y: 100, w: 40, h: 400 },
    ],
    hazards: [],
    spawns: [
      { x: 80, y: 300, angle: 0 },
      { x: 520, y: 300, angle: Math.PI },
    ],
    waypoints: [
      { x: 100, y: 100 }, { x: 500, y: 100 }, { x: 100, y: 500 }, { x: 500, y: 500 }
    ],
    pickupSpawns: [
      { x: 300, y: 300 }, { x: 200, y: 400 }
    ]
  },
  {
    id: 'lava',
    name: 'Lava-Smelterij',
    description: 'Gevaarlijke lavakern in het midden met hoekdekking en turbo strips.',
    floor: './assets/arena-lava.jpg',
    obstacles: [
      { x: 80, y: 80, r: 35 },
      { x: 520, y: 80, r: 35 },
      { x: 80, y: 520, r: 35 },
      { x: 520, y: 520, r: 35 },
    ],
    terrains: [
      { kind: 'lava', shape: 'circle', x: 300, y: 300, r: 92, dps: 20 },
      { kind: 'boost', shape: 'rect', x: 50, y: 280, w: 100, h: 40 },
      { kind: 'boost', shape: 'rect', x: 450, y: 280, w: 100, h: 40 },
    ],
    hazards: [
      { x: 300, y: 300, r: 92, dps: 20, kind: 'lava' }
    ],
    spawns: [
      { x: 180, y: 300, angle: 0 },
      { x: 420, y: 300, angle: Math.PI },
    ],
    waypoints: [
      { x: 150, y: 150 }, { x: 450, y: 150 }, { x: 150, y: 450 }, { x: 450, y: 450 }
    ],
    pickupSpawns: [
      { x: 300, y: 150 }, { x: 300, y: 450 }
    ]
  },
  {
    id: 'neon',
    name: 'Neon-Labyrint',
    description: 'Strakke gangen en nauwe doorgangen met twee energie pads.',
    floor: './assets/arena-neon.jpg',
    obstacles: [
      { x: 120, y: 200, w: 80, h: 20 },
      { x: 400, y: 200, w: 80, h: 20 },
      { x: 120, y: 380, w: 80, h: 20 },
      { x: 400, y: 380, w: 80, h: 20 },
      { x: 260, y: 120, w: 20, h: 80 },
      { x: 260, y: 400, w: 20, h: 80 },
    ],
    terrains: [
      { kind: 'energy', shape: 'circle', x: 150, y: 300, r: 40, energyPerSec: 10 },
      { kind: 'energy', shape: 'circle', x: 450, y: 300, r: 40, energyPerSec: 10 },
    ],
    hazards: [],
    spawns: [
      { x: 300, y: 80, angle: Math.PI / 2 },
      { x: 300, y: 520, angle: -Math.PI / 2 },
    ],
    waypoints: [
      { x: 100, y: 100 }, { x: 500, y: 100 }, { x: 100, y: 500 }, { x: 500, y: 500 }, { x: 300, y: 300 }
    ],
    pickupSpawns: [
      { x: 300, y: 250 }, { x: 300, y: 350 }
    ]
  },
  {
    id: 'dome',
    name: 'Magneet-Koepel',
    description: 'Centraal oplaadpunt met energie-herstelzone en glibberende ijsbanen.',
    floor: './assets/arena-dome.jpg',
    obstacles: [
      { x: 100, y: 250, w: 30, h: 100 },
      { x: 470, y: 250, w: 30, h: 100 },
    ],
    terrains: [
      { kind: 'energy', shape: 'circle', x: 300, y: 300, r: 96, energyPerSec: 24, healPerSec: 4 },
      { kind: 'ice', shape: 'rect', x: 50, y: 100, w: 80, h: 400 },
      { kind: 'ice', shape: 'rect', x: 470, y: 100, w: 80, h: 400 },
    ],
    hazards: [
      { x: 300, y: 300, r: 96, energyPerSec: 24, healPerSec: 4, kind: 'energy' }
    ],
    spawns: [
      { x: 80, y: 150, angle: Math.PI / 4 },
      { x: 520, y: 450, angle: -3 * Math.PI / 4 },
    ],
    waypoints: [
      { x: 150, y: 150 }, { x: 450, y: 150 }, { x: 150, y: 450 }, { x: 450, y: 450 }
    ],
    pickupSpawns: [
      { x: 300, y: 150 }, { x: 300, y: 450 }
    ]
  },
  {
    id: 'ice',
    name: 'IJs-Kloof',
    description: 'Gladde ijsvlaktes met rotsblokken als dekking en een centrale turbo brug.',
    floor: './assets/arena-ice.jpg',
    obstacles: [
      { x: 150, y: 150, r: 30 },
      { x: 450, y: 150, r: 30 },
      { x: 150, y: 450, r: 30 },
      { x: 450, y: 450, r: 30 },
    ],
    terrains: [
      { kind: 'ice', shape: 'rect', x: 50, y: 50, w: 200, h: 500 },
      { kind: 'ice', shape: 'rect', x: 350, y: 50, w: 200, h: 500 },
      { kind: 'boost', shape: 'rect', x: 280, y: 250, w: 40, h: 100 },
    ],
    hazards: [],
    spawns: [
      { x: 300, y: 100, angle: Math.PI / 2 },
      { x: 300, y: 500, angle: -Math.PI / 2 },
    ],
    waypoints: [
      { x: 100, y: 300 }, { x: 500, y: 300 }, { x: 300, y: 150 }, { x: 300, y: 450 }
    ],
    pickupSpawns: [
      { x: 200, y: 300 }, { x: 400, y: 300 }
    ]
  },
  {
    id: 'swamp',
    name: 'Moeras-Fabriek',
    description: 'Dikke modderplassen vertragen je, maar staal blokken bieden solide dekking.',
    floor: './assets/arena-swamp.jpg',
    obstacles: [
      { x: 100, y: 100, w: 40, h: 40 },
      { x: 460, y: 100, w: 40, h: 40 },
      { x: 100, y: 460, w: 40, h: 40 },
      { x: 460, y: 460, w: 40, h: 40 },
    ],
    terrains: [
      { kind: 'mud', shape: 'circle', x: 200, y: 200, r: 60, speedMult: 0.5 },
      { kind: 'mud', shape: 'circle', x: 400, y: 200, r: 60, speedMult: 0.5 },
      { kind: 'mud', shape: 'circle', x: 300, y: 400, r: 80, speedMult: 0.5 },
      { kind: 'energy', shape: 'circle', x: 300, y: 150, r: 50, energyPerSec: 15 },
    ],
    hazards: [],
    spawns: [
      { x: 80, y: 300, angle: 0 },
      { x: 520, y: 300, angle: Math.PI },
    ],
    waypoints: [
      { x: 150, y: 150 }, { x: 450, y: 150 }, { x: 150, y: 450 }, { x: 450, y: 450 }, { x: 300, y: 300 }
    ],
    pickupSpawns: [
      { x: 200, y: 400 }, { x: 400, y: 400 }
    ]
  }
];

export function getArena(id) {
  return ARENAS.find((a) => a.id === id) || null;
}

export function getTerrainEffectsAt(arena, x, y) {
  let onIce = false;
  let inMud = false;
  let onBoost = false;
  let inLava = false;
  let onEnergy = false;
  let lavaDps = 0;
  let energyPerSec = 0;

  if (!arena || !arena.terrains) {
    return { onIce, inMud, onBoost, inLava, onEnergy, lavaDps, energyPerSec };
  }

  for (const t of arena.terrains) {
    let isInside = false;
    if (t.shape === 'circle') {
      const dist = Math.hypot(x - t.x, y - t.y);
      isInside = dist <= t.r;
    } else if (t.shape === 'rect') {
      isInside = x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h;
    }

    if (isInside) {
      switch (t.kind) {
        case 'ice':
          onIce = true;
          break;
        case 'mud':
          inMud = true;
          break;
        case 'boost':
          onBoost = true;
          break;
        case 'lava':
          inLava = true;
          lavaDps += t.dps || 0;
          break;
        case 'energy':
          onEnergy = true;
          energyPerSec += t.energyPerSec || 0;
          break;
      }
    }
  }

  return { onIce, inMud, onBoost, inLava, onEnergy, lavaDps, energyPerSec };
}
