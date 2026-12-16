// multi-game/olympos-scapes/levels.js
// Olympos Scapes — 20 handcrafted levels across 3 chapters.

export const LEVELS = [
  // --- Chapter 1: De Vervallen Voorhof (Levels 1-7) ---
  {
    id: 1, chapter: 1, title: 'De Eerste Steen', moves: 25, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'gem', gem: 'zeus', count: 10 }],
    layout: [
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........'
    ],
    tip: 'Match drie of meer edelstenen van dezelfde kleur om ze te verzamelen.'
  },
  {
    id: 2, chapter: 1, title: 'Het Oude Plaveisel', moves: 25, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'artemis'],
    goals: [{ kind: 'marble_floor', count: 5 }],
    layout: [
      '........',
      '........',
      '...M....',
      '..MMM...',
      '...M....',
      '........',
      '........',
      '........'
    ],
    tip: 'Maak matches op de marmeren vloerplaten om ze te reinigen.'
  },
  {
    id: 3, chapter: 1, title: 'Vergeten Kisten', moves: 25, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'crate', count: 4 }],
    layout: [
      '........',
      '..1..1..',
      '........',
      '........',
      '........',
      '..1..1..',
      '........',
      '........'
    ],
    tip: 'Olijfkisten breken als je naast ze matches maakt.'
  },
  {
    id: 4, chapter: 1, title: 'De Overwoekerde Boog', moves: 25, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'vines', count: 6 }],
    layout: [
      '........',
      '..VVVV..',
      '..V..V..',
      '..VVVV..',
      '........',
      '........',
      '........',
      '........'
    ],
    tip: 'Verwijder de wilde ranken door er edelstenen te matchen.'
  },
  {
    id: 5, chapter: 1, title: 'Het Smalle Pad', moves: 28, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'dionysus', 'artemis'],
    goals: [{ kind: 'gem', gem: 'poseidon', count: 15 }, { kind: 'crate', count: 2 }],
    layout: [
      '...##...',
      '..#..#..',
      '.#....#.',
      '.1....1.',
      '.#....#.',
      '..#..#..',
      '...##...',
      '........'
    ],
    tip: 'Gebruik de ruimte rondom de kisten slim om ze te bereiken.'
  },
  {
    id: 6, chapter: 1, title: 'De Verwaarloosde Tuin', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'vines', count: 8 }, { kind: 'marble_floor', count: 4 }],
    layout: [
      '..VVVV..',
      '..VMMV..',
      '..VM.M..',
      '..VVVV..',
      '........',
      '........',
      '........',
      '........'
    ],
    tip: 'Combineer matches om zowel ranken als vloeren tegelijk aan te pakken.'
  },
  {
    id: 7, chapter: 1, title: 'Poort van Athene', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'crate', count: 6 }, { kind: 'gem', gem: 'athena', count: 20 }],
    layout: [
      '........',
      '..1..1..',
      '.1....1.',
      '........',
      '........',
      '.1....1.',
      '..1..1..',
      '........'
    ],
    tip: 'Verzamel de Olijfbladen van Athena terwijl je de kisten breekt.'
  },

  // --- Chapter 2: De Bronnen van Wijsheid (Levels 8-14) ---
  {
    id: 8, chapter: 2, title: 'Het Pad van Delphi', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'relic', count: 1 }],
    layout: [
      '........',
      '........',
      '...R....',
      '........',
      '........',
      '........',
      '........',
      '........'
    ],
    tip: 'Laat het heilige reliek naar beneden glijden door de openingen.'
  },
  {
    id: 9, chapter: 2, title: 'De Zware Kist', moves: 30, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'crate', count: 4 }],
    layout: [
      '........',
      '..2..2..',
      '........',
      '........',
      '........',
      '..2..2..',
      '........',
      '........'
    ],
    tip: 'Dubbele kisten hebben twee hits nodig. Wees geduldig!'
  },
  {
    id: 10, chapter: 2, title: 'Mozaïek van Poseidon', moves: 32, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'marble_floor', count: 10 }, { kind: 'gem', gem: 'poseidon', count: 25 }],
    layout: [
      'MMMM....',
      'MMMM....',
      '........',
      '........',
      '....MMMM',
      '....MMMM',
      '........',
      '........'
    ],
    tip: 'Focus op de blauwe Drietanden terwijl je het mozaïek reinigt.'
  },
  {
    id: 11, chapter: 2, title: 'Het Labyrint', moves: 35, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo'],
    goals: [{ kind: 'crate', count: 2 }, { kind: 'vines', count: 2 }],
    layout: [
      '#..#..#.',
      '.1....V.',
      '..#..#..',
      '........',
      '........',
      '..#..#..',
      '.V....1.',
      '.#..#..#'
    ],
    tip: 'Navigeer door het labyrint om alle obstakels te bereiken.'
  },
  {
    id: 12, chapter: 2, title: 'Twee Bronnen', moves: 35, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'relic', count: 2 }],
    layout: [
      '..R..R..',
      '........',
      '...##...',
      '...#....',
      '...#....',
      '...##...',
      '........',
      '........'
    ],
    tip: 'Beide relieken moeten de onderkant van het bord bereiken.'
  },
  {
    id: 13, chapter: 2, title: 'De Wijze Odysseus', moves: 35, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus'],
    goals: [{ kind: 'gem', gem: 'apollo', count: 30 }, { kind: 'crate', count: 4 }],
    layout: [
      '........',
      '.1....1.',
      '..#..#..',
      '........',
      '........',
      '..#..#..',
      '.1....1.',
      '........'
    ],
    tip: 'Verzeld de Zonnemunten van Apollo, maar let op de kisten!'
  },
  {
    id: 14, chapter: 2, title: 'Orakel van Delphi', moves: 38, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'artemis'],
    goals: [{ kind: 'relic', count: 1 }, { kind: 'marble_floor', count: 8 }],
    layout: [
      '...R....',
      '..MMM...',
      '.M...M..',
      '........',
      '........',
      '.M...M..',
      '..MMM...',
      '........'
    ],
    tip: 'Laat het reliek zakken terwijl je het orakel reinigt.'
  },

  // --- Chapter 3: Het Heiligdom van Zeus (Levels 15-20) ---
  {
    id: 15, chapter: 3, title: 'De Trap naar Olympos', moves: 38, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'crate', count: 6 }, { kind: 'vines', count: 6 }],
    layout: [
      '..VVVV..',
      '.1....1.',
      '..V..V..',
      '.1....1.',
      '..V..V..',
      '.1....1.',
      '..VVVV..',
      '........'
    ],
    tip: 'Klim de trap op door zowel kisten als ranken te verwijderen.'
  },
  {
    id: 16, chapter: 3, title: 'De Bliksemstorm', moves: 40, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'gem', gem: 'zeus', count: 50 }],
    layout: [
      '........',
      '..####..',
      '..#..#..',
      '..#..#..',
      '..####..',
      '........',
      '........',
      '........'
    ],
    tip: 'Verzamel veel Bliksemschichten van Zeus in deze beperkte ruimte.'
  },
  {
    id: 17, chapter: 3, title: 'Het Amfitheater', moves: 40, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'marble_floor', count: 12 }, { kind: 'crate', count: 4 }],
    layout: [
      '........',
      '.MMMMMM.',
      '.M....M.',
      '.M.11.M.',
      '.M.11.M.',
      '.M....M.',
      '.MMMMMM.',
      '........'
    ],
    tip: 'Het amfitheater vereist precisie om alle niveaus te reinigen.'
  },
  {
    id: 18, chapter: 3, title: 'De Oase', moves: 42, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'gem', gem: 'athena', count: 40 }, { kind: 'vines', count: 10 }],
    layout: [
      '..VVVV..',
      '.V....V.',
      'V......V',
      '........',
      '........',
      'V......V',
      '.V....V.',
      '..VVVV..'
    ],
    tip: 'Een rustpunt in je reis. Geniet van de overvloed van Demeter.'
  },
  {
    id: 19, chapter: 3, title: 'De Wacht van Athena', moves: 42, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'relic', count: 1 }, { kind: 'crate', count: 4 }],
    layout: [
      '...R....',
      '..2.2...',
      '........',
      '........',
      '........',
      '........',
      '..2.2...',
      '........'
    ],
    tip: 'De laatste proef voor de tempel. Wees wijs als Athena.'
  },
  {
    id: 20, chapter: 3, title: 'De Kroon van Olympos', moves: 45, rows: 8, cols: 8,
    gemTypes: ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis'],
    goals: [{ kind: 'crate', count: 8 }, { kind: 'vines', count: 8 }, { kind: 'marble_floor', count: 12 }],
    layout: [
      '..VVVV..',
      '.2....2.',
      'V.MMMM.V',
      '.M.22.M.',
      '.M.22.M.',
      'V.MMMM.V',
      '.2....2.',
      '..VVVV..'
    ],
    tip: 'Het finale level! Herstel de kroon van Olympos zelf.'
  }
];

export function getLevel(id) {
  return LEVELS.find(l => l.id === id);
}

export function getLevelsByChapter(chapterId) {
  return LEVELS.filter(l => l.chapter === chapterId);
}