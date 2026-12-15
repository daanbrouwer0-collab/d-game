// multi-game/bot-arena/arenas.js — Arena definitions

export const ARENA_SIZE = 600;

export const ARENAS = [
  {
    id: 'colosseum',
    name: 'Staal-Colosseum',
    description: 'Klassiek arena-vechtchap met vier zuilen.',
    floor: './assets/arena-colosseum.jpg',
    obstacles: [
      { x: 150, y: 150, r: 40 },
      { x: 450, y: 150, r: 40 },
      { x: 150, y: 450, r: 40 },
      { x: 450, y: 450, r: 40 },
    ],
    hazards: [],
    spawns: [
      { x: 80, y: 300, angle: 0 },
      { x: 520, y: 300, angle: Math.PI },
    ],
  },
  {
    id: 'lava',
    name: 'Lava-Smelterij',
    description: 'Gevaarlijke lavakern in het midden met hoekdekking.',
    floor: './assets/arena-lava.jpg',
    obstacles: [
      { x: 80, y: 80, r: 35 },
      { x: 520, y: 80, r: 35 },
      { x: 80, y: 520, r: 35 },
      { x: 520, y: 520, r: 35 },
    ],
    hazards: [
      { x: 300, y: 300, r: 92, dps: 20, kind: 'lava' },
    ],
    spawns: [
      { x: 180, y: 300, angle: 0 },
      { x: 420, y: 300, angle: Math.PI },
    ],
  },
  {
    id: 'neon',
    name: 'Neon-Labyrint',
    description: 'Strakke gangen en nauwe doorgangen.',
    floor: './assets/arena-neon.jpg',
    obstacles: [
      { x: 120, y: 200, w: 80, h: 20 },
      { x: 400, y: 200, w: 80, h: 20 },
      { x: 120, y: 380, w: 80, h: 20 },
      { x: 400, y: 380, w: 80, h: 20 },
      { x: 260, y: 120, w: 20, h: 80 },
      { x: 260, y: 400, w: 20, h: 80 },
    ],
    hazards: [],
    spawns: [
      { x: 300, y: 80, angle: Math.PI / 2 },
      { x: 300, y: 520, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'dome',
    name: 'Magneet-Koepel',
    description: 'Centraal oplaadpunt met energie-herstelzone.',
    floor: './assets/arena-dome.jpg',
    obstacles: [
      { x: 100, y: 250, w: 30, h: 100 },
      { x: 470, y: 250, w: 30, h: 100 },
    ],
    hazards: [
      { x: 300, y: 300, r: 96, energyPerSec: 24, healPerSec: 4, kind: 'energy' },
    ],
    spawns: [
      { x: 80, y: 150, angle: Math.PI / 4 },
      { x: 520, y: 450, angle: -3 * Math.PI / 4 },
    ],
  },
];

export function getArena(id) {
  return ARENAS.find((a) => a.id === id) || null;
}
