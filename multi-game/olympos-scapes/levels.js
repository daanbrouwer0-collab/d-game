// multi-game/olympos-scapes/levels.js
// Olympos Scapes — 20 handcrafted levels with distinct Ancient Greek board shapes across 3 chapters.

const ALL_SIX = ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'];

export const LEVELS = [
  // --- Chapter 1: De Vervallen Voorhof (Levels 1-7) ---
  {
    id: 1, chapter: 1, title: 'De Eerste Steen', moves: 24, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'gem', gem: 'zeus', count: 28 }],
    // Shape: Chamfered Octagon
    layout: [
      '#......#',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '#......#'
    ],
    tip: 'Sleep stenen met je vinger om 3 of meer Gouden Munten te combineren!'
  },
  {
    id: 2, chapter: 1, title: 'Het Oude Plaveisel', moves: 25, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'artemis'],
    goals: [{ kind: 'marble_floor', count: 10 }, { kind: 'gem', gem: 'zeus', count: 18 }],
    // Shape: Greek Temple Pediment Arch
    layout: [
      '##....##',
      '#......#',
      '..MMMM..',
      '.MM..MM.',
      '.MM..MM.',
      '..MMMM..',
      '........',
      '........'
    ],
    tip: 'Maak matches op de gouden marmertegels om het oude plaveisel te reinigen.'
  },
  {
    id: 3, chapter: 1, title: 'Vergeten Kisten', moves: 26, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'crate', count: 8 }, { kind: 'gem', gem: 'apollo', count: 20 }],
    // Shape: Corinthian Cross Courtyard
    layout: [
      '##....##',
      '##....##',
      '..1..1..',
      '.1....1.',
      '.1....1.',
      '..1..1..',
      '##....##',
      '##....##'
    ],
    tip: 'Maak matches pal naast de Griekse kisten om ze open te breken en verzamel Griekse vazen!'
  },
  {
    id: 4, chapter: 1, title: 'De Overwoekerde Boog', moves: 26, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'vines', count: 8 }, { kind: 'gem', gem: 'apollo', count: 24 }],
    // Shape: Open Amphitheater Bowl (accessible open vines + Griekse Vazen & Helmen!)
    layout: [
      '#......#',
      '..V..V..',
      '.V....V.',
      '..V..V..',
      '.V....V.',
      '..V..V..',
      '#......#',
      '##....##'
    ],
    tip: 'Combineer twee vrije stenen met een begroeide steen van dezelfde soort om de klimop weg te snoeien!'
  },
  {
    id: 5, chapter: 1, title: 'Het Smalle Pad', moves: 28, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'dionysus', 'artemis'],
    goals: [{ kind: 'gem', gem: 'poseidon', count: 28 }, { kind: 'crate', count: 6 }],
    // Shape: Hourglass Courtyard
    layout: [
      '........',
      '........',
      '#..11..#',
      '##....##',
      '##1..1##',
      '#..11..#',
      '........',
      '........'
    ],
    tip: 'Gebruik de brede boven- en onderkant voor bliksem-power-ups door de smalle doorgang!'
  },
  {
    id: 6, chapter: 1, title: 'De Verwaarloosde Tuin', moves: 28, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'marble_floor', count: 10 }, { kind: 'crate', count: 6 }],
    // Shape: Stepped Acropolis Terrace
    layout: [
      '###.....',
      '##.1..1.',
      '#.MMMM..',
      '..M11M..',
      '..MMMM..',
      '..1..1.#',
      '......##',
      '.....###'
    ],
    tip: 'Ruim eerst de middelste kisten op zodat je de marmertegels eromheen vrij kunt spelen.'
  },
  {
    id: 7, chapter: 1, title: 'Poort van Athene', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'vines', count: 8 }, { kind: 'gem', gem: 'athena', count: 28 }],
    // Shape: Twin Archway Columns
    layout: [
      '#......#',
      '..V..V..',
      '..#..#..',
      '.V#..#V.',
      '.V#..#V.',
      '..V..V..',
      '........',
      '#......#'
    ],
    tip: 'De dubbele zuilen verdelen de poort — gebruik bommen om beide kanten tegelijk te raken.'
  },

  // --- Chapter 2: De Bronnen van Wijsheid (Levels 8-14) ---
  {
    id: 8, chapter: 2, title: 'Het Pad van Delphi', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'relic', count: 2 }, { kind: 'gem', gem: 'apollo', count: 24 }],
    // Shape: Sacred Oracle Corridor (clean drop columns 2 & 5)
    layout: [
      '#.R..R.#',
      '........',
      '#......#',
      '........',
      '#......#',
      '........',
      '#......#',
      '........'
    ],
    tip: 'Speel stenen weg onder de Gouden Uilen zodat ze helemaal tot de onderste rij zakken!'
  },
  {
    id: 9, chapter: 2, title: 'De Zware Kist', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'crate', count: 6 }, { kind: 'gem', gem: 'zeus', count: 26 }],
    // Shape: Diamond Courtyard
    layout: [
      '##....##',
      '#......#',
      '..2..2..',
      '..1..1..',
      '..1..1..',
      '..2..2..',
      '#......#',
      '##....##'
    ],
    tip: 'Verstevigde kisten hebben twee treffers nodig — maak 4-op-een-rij bliksems!'
  },
  {
    id: 10, chapter: 2, title: 'Mozaïek van Poseidon', moves: 32, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'marble_floor', count: 12 }, { kind: 'gem', gem: 'poseidon', count: 28 }],
    // Shape: Trident Harbor Basin
    layout: [
      '.#.##.#.',
      '........',
      '.MMMMMM.',
      '.M....M.',
      '.M....M.',
      '.MMMMMM.',
      '........',
      '#......#'
    ],
    tip: 'Reinig het hele mozaïek van Poseidon en verzamel Saffieren Godenbeeldjes.'
  },
  {
    id: 11, chapter: 2, title: 'Het Labyrint', moves: 34, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'crate', count: 6 }, { kind: 'vines', count: 6 }],
    // Shape: Minoan Pillared Courtyard
    layout: [
      '........',
      '.#1..V#.',
      '..V..1..',
      '.1....V.',
      '.V....1.',
      '..1..V..',
      '.#V..1#.',
      '........'
    ],
    tip: 'Gebruik de open middenhal om grote power-up combo’s te bouwen.'
  },
  {
    id: 12, chapter: 2, title: 'Twee Bronnen', moves: 34, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'relic', count: 2 }, { kind: 'gem', gem: 'poseidon', count: 26 }],
    // Shape: Twin Waterfall Channels
    layout: [
      '.R.##.R.',
      '...##...',
      '........',
      '...##...',
      '...##...',
      '........',
      '...##...',
      '........'
    ],
    tip: 'Beide relikwieën dalen links en rechts van de middenmuur af naar de bodem.'
  },
  {
    id: 13, chapter: 2, title: 'De Wijze Odysseus', moves: 35, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'gem', gem: 'apollo', count: 32 }, { kind: 'crate', count: 6 }],
    // Shape: Aegean Trireme Hull
    layout: [
      '........',
      '.1....1.',
      '..1..1..',
      '........',
      '#......#',
      '#.1..1.#',
      '##....##',
      '###..###'
    ],
    tip: 'Het bord loopt spits toe als een Grieks schip — richt power-ups omlaag!'
  },
  {
    id: 14, chapter: 2, title: 'Orakel van Delphi', moves: 36, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'relic', count: 2 }, { kind: 'marble_floor', count: 10 }],
    // Shape: Circular Sanctuary Ring
    layout: [
      '##R..R##',
      '#......#',
      '..MMMM..',
      '.MM..MM.',
      '.MM..MM.',
      '..MMMM..',
      '#......#',
      '##....##'
    ],
    tip: 'Laat de twee orakel-uilen zakken terwijl je de marmeren vloer reinigt.'
  },

  // --- Chapter 3: Het Heiligdom van Zeus (Levels 15-20) ---
  {
    id: 15, chapter: 3, title: 'De Trap naar Olympos', moves: 38, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'crate', count: 8 }, { kind: 'vines', count: 8 }],
    // Shape: Ascending Marble Staircase
    layout: [
      '....####',
      '.1V...##',
      '.V1..1V#',
      '..1V.V1.',
      '.V1..1V.',
      '#1V..V1.',
      '##...1V.',
      '####....'
    ],
    tip: 'Alle 6 Griekse schatten doen mee! Combineer power-ups voor maximale kettingreacties.'
  },
  {
    id: 16, chapter: 3, title: 'De Bliksemstorm', moves: 38, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'gem', gem: 'zeus', count: 40 }, { kind: 'marble_floor', count: 8 }],
    // Shape: Temple Colonnade Courtyard (2x2 center altar)
    layout: [
      '........',
      '.MM..MM.',
      '.M....M.',
      '...##...',
      '...##...',
      '.M....M.',
      '.MM..MM.',
      '........'
    ],
    tip: 'Speel rondom het centrale altaar en verzamel 40 Gouden Munten van Zeus!'
  },
  {
    id: 17, chapter: 3, title: 'Het Amfitheater', moves: 40, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'marble_floor', count: 12 }, { kind: 'crate', count: 6 }],
    // Shape: Grand Semicircle Theater
    layout: [
      '##....##',
      '#.MMMM.#',
      '.MM11MM.',
      '.M1..1M.',
      '.M1..1M.',
      '.MMMMMM.',
      '........',
      '........'
    ],
    tip: 'Breek het hart van het amfitheater open om alle marmeren trappen te bereiken.'
  },
  {
    id: 18, chapter: 3, title: 'De Oase', moves: 40, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'gem', gem: 'athena', count: 36 }, { kind: 'vines', count: 10 }],
    // Shape: Olive Leaf Shield
    layout: [
      '###..###',
      '#.V..V.#',
      '.V.VV.V.',
      '........',
      '........',
      '.V.VV.V.',
      '#.V..V.#',
      '###..###'
    ],
    tip: 'Snoei alle klimop op het olijfschild weg en verzamel Heilige Olijfkransen.'
  },
  {
    id: 19, chapter: 3, title: 'De Wacht van Athena', moves: 42, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'relic', count: 2 }, { kind: 'crate', count: 6 }],
    // Shape: Fortress Bastion
    layout: [
      '#.R..R.#',
      '..2..2..',
      '........',
      '#1....1#',
      '#1....1#',
      '........',
      '........',
      '##....##'
    ],
    tip: 'Breek de buitenste kisten en laat beide gouden uilen veilig beneden aankomen.'
  },
  {
    id: 20, chapter: 3, title: 'De Kroon van Olympos', moves: 45, rows: 8, cols: 8,
    gemTypes: ALL_SIX,
    goals: [{ kind: 'crate', count: 8 }, { kind: 'vines', count: 8 }, { kind: 'marble_floor', count: 12 }],
    // Shape: Crown of Mount Olympus
    layout: [
      '.#.##.#.',
      '.V2..2V.',
      'V.MMMM.V',
      '.M1..1M.',
      '.M1..1M.',
      'V.MMMM.V',
      '#V2..2V#',
      '##....##'
    ],
    tip: 'De grote finale op de top van Olympos! Gebruik alle goddelijke combo’s voor de kroon.'
  }
];

export function getLevel(id) {
  return LEVELS.find(l => l.id === id);
}

export function getLevelsByChapter(chapterId) {
  return LEVELS.filter(l => l.chapter === chapterId);
}
