// multi-game/olympos-scapes/mythology.js
// Olympos Scapes — mythology data: gems, power-ups, obstacles, styles, landmarks, chapters, tasks & helpers.

export const GEMS = [
  { id: 'zeus', name: 'Bliksem', god: 'Zeus', color: '#f6c945', accent: '#fff2a6', symbol: '⚡', sprite: './assets/tile-coin.png', artifactName: 'Gouden Munt' },
  { id: 'poseidon', name: 'Drietand', god: 'Poseidon', color: '#38b6ff', accent: '#b3e5ff', symbol: '🔱', sprite: './assets/tile-statue.png', artifactName: 'Godenbeeldje' },
  { id: 'athena', name: 'Olijfblad', god: 'Athena', color: '#43c778', accent: '#b8f5cf', symbol: '🌿', sprite: './assets/tile-laurel.png', artifactName: 'Olijfkrans' },
  { id: 'apollo', name: 'Zonnemunt', god: 'Apollo', color: '#ff8c42', accent: '#ffd5ad', symbol: '☀️', sprite: './assets/tile-vase.png', artifactName: 'Griekse Vaas' },
  { id: 'dionysus', name: 'Amfora', god: 'Dionysus', color: '#c864ff', accent: '#ecc4ff', symbol: '🏺', sprite: './assets/tile-lyre.png', artifactName: 'Griekse Lier' },
  { id: 'artemis', name: 'Maanuil', god: 'Artemis', color: '#ff5c8a', accent: '#ffc2d4', symbol: '🦉', sprite: './assets/tile-helmet.png', artifactName: 'Griekse Helm' }
];

export const POWERUPS = {
  zeus_bolt_h: {
    id: 'zeus_bolt_h',
    name: 'Bliksemschicht',
    god: 'Zeus',
    description: 'Een lichtsnel bliksemstraal die de hele rij verwoest.'
  },
  zeus_bolt_v: {
    id: 'zeus_bolt_v',
    name: 'Bliksemschicht',
    god: 'Zeus',
    description: 'Een lichtsnel bliksemstraal die de hele kolom verwoest.'
  },
  hephaestus_bomb: {
    id: 'hephaestus_bomb',
    name: 'Smedesbom van Hephaestus',
    god: 'Hephaestus',
    description: 'Een explosieve bom die alles in de omgeving doet springen.'
  },
  artemis_arrow: {
    id: 'artemis_arrow',
    name: 'Maanpijl van Artemis',
    god: 'Artemis',
    description: 'Een scherpzinnige pijl die twee doelen op het bord raakt.'
  },
  apollo_sun: {
    id: 'apollo_sun',
    name: 'Zonnestraal van Apollo',
    god: 'Apollo',
    description: 'Verdampt alle edelstenen van één kleur met heilig zonnelicht.',
    sprite: './assets/pu-sun.png'
  }
};

export const OBSTACLES = {
  crate: {
    id: 'crate',
    name: 'Olijfkist',
    description: 'Een oude kist vol puin. Maak er edelstenen naast om hem te breken.',
    sprite: './assets/obs-crate.png'
  },
  vines: {
    id: 'vines',
    name: 'Wilde Ranken',
    description: 'Betwaaierde ranken die de heilige stenen bedekken. Match ze weg om te ontraden.'
  },
  marble_floor: {
    id: 'marble_floor',
    name: 'Marmeren Plaat',
    description: 'Een vergulde marmeren vloerplaat. Reinig hem met matches erop.'
  },
  relic: {
    id: 'relic',
    name: 'Heilig Reliek',
    description: 'Laat het heilige reliek naar de onderkant van het bord glijden om het te verzamelen.',
    sprite: './assets/obs-relic.png'
  }
};

export const STYLES = [
  {
    id: 'doric_gold',
    name: 'Dorisch Goud',
    order: 'dorisch',
    color: '#e8b84b',
    accent: '#fff3c9',
    description: 'Stevige zuilen en warm goudkleurig zandsteen, zoals de tempel van Zeus te Olympia.'
  },
  {
    id: 'aegean_azure',
    name: 'Egeïsch Azuur',
    order: 'ionisch',
    color: '#38b6ff',
    accent: '#d9f2ff',
    description: 'Witte muren en azurblonde zeeën, vol Ionische kronkelingen en mariene mozaïeken.'
  },
  {
    id: 'marble_ivory',
    name: 'Korinthisch Ivoor',
    order: 'korinthisch',
    color: '#f2e7d5',
    accent: '#ffffff',
    description: 'Verfilmd acanthusloof en parelwit Pentelisch marmer, weelderig en licht.'
  }
];

export const LANDMARKS = [
  {
    id: 'gate',
    name: 'Poort van Athene',
    god: 'Athena',
    chapter: 1,
    zone: { x: 0.22, y: 0.80, rx: 0.21, ry: 0.16 },
    description: 'De oude poort van het heiligdom, verzakt onder puin en wildgroei.'
  },
  {
    id: 'fountain',
    name: 'Fontein van Poseidon',
    god: 'Poseidon',
    chapter: 1,
    zone: { x: 0.27, y: 0.57, rx: 0.18, ry: 0.14 },
    description: 'Een verzwegen bron die ooit zoet water schonk aan pelgrims.'
  },
  {
    id: 'olive_grove',
    name: 'Olijfgaard van Demeter',
    god: 'Demeter',
    chapter: 2,
    zone: { x: 0.21, y: 0.30, rx: 0.21, ry: 0.16 },
    description: 'De heilige olijfgaard, overwoekerd door doornige struiken.'
  },
  {
    id: 'oracle',
    name: 'Orakelbron van Delphi',
    god: 'Apollo',
    chapter: 2,
    zone: { x: 0.77, y: 0.45, rx: 0.20, ry: 0.16 },
    description: 'De dampende orakelbron waar de Pythia wordsprekend advies schonk.'
  },
  {
    id: 'amphitheater',
    name: 'Amfitheater van Dionysus',
    god: 'Dionysus',
    chapter: 3,
    zone: { x: 0.73, y: 0.75, rx: 0.23, ry: 0.17 },
    description: 'Het amfitheater waar tragedies en hymnen weer galmen moeten.'
  },
  {
    id: 'temple',
    name: 'Tempel van Zeus',
    god: 'Zeus',
    chapter: 3,
    zone: { x: 0.61, y: 0.18, rx: 0.24, ry: 0.16 },
    description: 'De verheven tempel op de bergtop, het pronkstuk van Olympos.'
  }
];

export const CHAPTERS = [
  {
    id: 1,
    title: 'Het Ontwaakte Heiligdom',
    subtitle: 'Herstel de poort en de fontein aan de voet van de berg.',
    mentor: 'daedalus',
    rewardCoins: 120,
    landmarkIds: ['gate', 'fountain']
  },
  {
    id: 2,
    title: 'De Wijze Helling',
    subtitle: 'De olijfgaard en het orakel eisen hun oude glorie terug.',
    mentor: 'athena',
    rewardCoins: 180,
    landmarkIds: ['olive_grove', 'oracle']
  },
  {
    id: 3,
    title: 'Glorie van Olympos',
    subtitle: 'Amfitheater en tempel stralen de goddelijke pracht weer uit.',
    mentor: 'athena',
    rewardCoins: 250,
    landmarkIds: ['amphitheater', 'temple']
  }
];

export const RENOVATION_TASKS = [
  {
    id: 'gate_clear',
    order: 1,
    chapter: 1,
    landmarkId: 'gate',
    stageGranted: 1,
    title: 'Ruim de Poort op',
    costStars: 1,
    grantsChoice: false,
    mentor: 'daedalus',
    dialogueBefore: 'Welkom, jonge sterveling! De poort van Athene is verzakt onder puin en wildgroei. Breng eerst orde in de chaos — dan volgt de schoonheid.',
    dialogueAfter: 'Goed gedaan! Het pad is weer vrij. Nu kan de poort haar oude majesteit herpakken.',
    rewardCoins: 30
  },
  {
    id: 'gate_build',
    order: 2,
    chapter: 1,
    landmarkId: 'gate',
    stageGranted: 2,
    title: 'Herbouw de Poort van Athene',
    costStars: 1,
    grantsChoice: true,
    mentor: 'daedalus',
    dialogueBefore: 'De poort staat blank en klaar. Kies een bouwstijl, want zelfs Athena houdt van een eigen uitstraling.',
    dialogueAfter: 'Zie je? De poort straalt weer als een echte metgezel van de wijde godin. Het heiligdom ontwaakt!',
    rewardCoins: 40
  },
  {
    id: 'fountain_clear',
    order: 3,
    chapter: 1,
    landmarkId: 'fountain',
    stageGranted: 1,
    title: 'Leeg de Fontein',
    costStars: 1,
    grantsChoice: false,
    mentor: 'daedalus',
    dialogueBefore: 'De fontein van Poseidon is verstopt met modder en algen. Ruim hem op — stilstaand water verliest zijn kracht.',
    dialogueAfter: 'De bron is weer open! Je hoort het water al fluisteren naar de oude bakken.',
    rewardCoins: 30
  },
  {
    id: 'fountain_build',
    order: 4,
    chapter: 1,
    landmarkId: 'fountain',
    stageGranted: 2,
    title: 'Herstel de Fontein van Poseidon',
    costStars: 1,
    grantsChoice: true,
    mentor: 'daedalus',
    dialogueBefore: 'Kies een stijl voor de fontein. De zee zelf kan getoond worden in goud, azuur of ivoor — de golven kiezen jouw kleur.',
    dialogueAfter: 'Prachtig! De fontein zingt weer het lied van Poseidon. Het heiligdom ademt.',
    rewardCoins: 40
  },
  {
    id: 'olive_grove_clear',
    order: 5,
    chapter: 2,
    landmarkId: 'olive_grove',
    stageGranted: 1,
    title: 'Kap de Olijfgaard Vrij',
    costStars: 1,
    grantsChoice: false,
    mentor: 'athena',
    dialogueBefore: 'De heilige olijfbomen van Demeter zijn overwoekerd. Snoei de wilde takken weg met inzicht en geduld.',
    dialogueAfter: 'De bomen ademen weer vrij. Demeter zal je danken — en ik ook.',
    rewardCoins: 45
  },
  {
    id: 'olive_grove_build',
    order: 6,
    chapter: 2,
    landmarkId: 'olive_grove',
    stageGranted: 2,
    title: 'Herstel de Olijfgaard van Demeter',
    costStars: 1,
    grantsChoice: true,
    mentor: 'athena',
    dialogueBefore: 'Een heilige gaard verdient een waardige omgeving. Kies een stijl die past bij wijsheid en overvloed.',
    dialogueAfter: 'De olijfgaard staat er weer als een kroon op de helling. Wijsheid groeit hier weer.',
    rewardCoins: 55
  },
  {
    id: 'oracle_clear',
    order: 7,
    chapter: 2,
    landmarkId: 'oracle',
    stageGranted: 1,
    title: 'Reinig de Orakelbron',
    costStars: 1,
    grantsChoice: false,
    mentor: 'athena',
    dialogueBefore: 'De orakelbron van Delphi is bedekt met as en bladeren. Zuiver haar — het waarheidswoord mag niet verstikt raken.',
    dialogueAfter: 'De bron dampt weer heilig. De Pythia kan haar spreekuur hervatten.',
    rewardCoins: 45
  },
  {
    id: 'oracle_build',
    order: 8,
    chapter: 2,
    landmarkId: 'oracle',
    stageGranted: 2,
    title: 'Herstel het Orakel van Delphi',
    costStars: 1,
    grantsChoice: true,
    mentor: 'athena',
    dialogueBefore: 'Een orakel moet een podium waardig zijn. Kies de stijl waarin Apollo zijn waarheid wil spreken.',
    dialogueAfter: 'Het orakel glinstert in het zonnelicht. Wie kent er nu niet de weg naar waarheid?',
    rewardCoins: 55
  },
  {
    id: 'amphitheater_clear',
    order: 9,
    chapter: 3,
    landmarkId: 'amphitheater',
    stageGranted: 1,
    title: 'Ruim het Amfitheater op',
    costStars: 2,
    grantsChoice: false,
    mentor: 'daedalus',
    dialogueBefore: 'Het amfitheater van Dionysus is ingestort onder puin en wijnranken. Maar zelf de beste architect kan niet bouwen op rommel.',
    dialogueAfter: 'De trappen staan weer vrij. Ik hoor het feestgedruis al door de kolonnaden klinken.',
    rewardCoins: 60
  },
  {
    id: 'amphitheater_build',
    order: 10,
    chapter: 3,
    landmarkId: 'amphitheater',
    stageGranted: 2,
    title: 'Herstel het Amfitheater van Dionysus',
    costStars: 2,
    grantsChoice: true,
    mentor: 'daedalus',
    dialogueBefore: 'Tijd voor de finale van het toneel. Kies een stijl waarin de tragicus en de komedie samen kunnen dansen.',
    dialogueAfter: 'Het amfitheater straal als een kroning! De kunsten van Dionysus leven weer.',
    rewardCoins: 70
  },
  {
    id: 'temple_clear',
    order: 11,
    chapter: 3,
    landmarkId: 'temple',
    stageGranted: 1,
    title: 'Vrij de Tempelplatform',
    costStars: 2,
    grantsChoice: false,
    mentor: 'daedalus',
    dialogueBefore: 'De tempel van Zeus staat op de bergtop, maar haar fundamenten verdragen zich onder puin. Ruim haar vrij — de god zelf let op.',
    dialogueAfter: 'Het platform is rein. De bliksem zelf zegen jou, mortel.',
    rewardCoins: 60
  },
  {
    id: 'temple_build',
    order: 12,
    chapter: 3,
    landmarkId: 'temple',
    stageGranted: 2,
    title: 'Herstel de Tempel van Zeus',
    costStars: 2,
    grantsChoice: true,
    mentor: 'daedalus',
    dialogueBefore: 'De laatste en grootste klus. Kies een stijl die de bliksem zelf waardig is — want dit is het pronkstuk van Olympos.',
    dialogueAfter: 'De tempel van Zeus gloort boven de wolken. Het heiligdom is hersteld — en jij bent nu een echte bouwer van goden.',
    rewardCoins: 80
  }
];

export const BOOSTERS = [
  {
    id: 'hammer',
    name: 'Hamer',
    god: 'Hephaestus',
    icon: '🔨',
    costCoins: 60,
    description: 'Slaat één obstakel of edelsteen weg zonder een zet te gebruiken.',
    needsTarget: true
  },
  {
    id: 'whirlwind',
    name: 'Wervelwind',
    god: 'Aeolus',
    icon: '🌪️',
    costCoins: 80,
    description: 'Hussel het hele bord opnieuw, zonder een zet te gebruiken.',
    needsTarget: false
  },
  {
    id: 'bolt_start',
    name: 'Bliksem',
    god: 'Zeus',
    icon: '⚡',
    costCoins: 100,
    description: 'Zet een willekeurige edelsteen om in een bliksemschicht.',
    needsTarget: false
  }
];

export const DELPHIC_MAXIMS = [
  'Leer jezelf kennen — dan begrijp je de goden.',
  'Te veel van alles is geen deugd, maar een gebrek.',
  'Als twee wegen samenkomen, vraag dan het orakel.',
  'De tempel van Apollo stond op de richel tussen twee hellingen: ken je grens en blijf daar boven.',
  'Wat Ulysses was, weet alleen zijn meester; wie zichzelf kent, kent alles.',
  'Vertraag wanneer je wint, want het noodlot slaat tweemaal toe.',
  'De maat houden is het allerbeste (Metron Ariston).',
  'Zelfbeheersing is het eerste versierstuk van de mens.'
];

// ---------- Lookup helpers ----------

export function getGem(id) {
  return GEMS.find((g) => g.id === id);
}

export function getLandmark(id) {
  return LANDMARKS.find((l) => l.id === id);
}

export function getStyle(id) {
  return STYLES.find((s) => s.id === id);
}

export function getTask(id) {
  return RENOVATION_TASKS.find((t) => t.id === id);
}

export function getChapter(id) {
  return CHAPTERS.find((c) => c.id === id);
}

export function getBooster(id) {
  return BOOSTERS.find((b) => b.id === id);
}

export const TEMPLE_STAGES = [
  { stage: 1, id: 'temple_foundation', title: 'Marmeren Fundament & Trappen', costStars: 1, rewardCoins: 40, grantsChoice: false, mentor: 'daedalus', description: 'Leg de witte Pentelische marmerplint en brede tempeltrappen op de heuveltop.' },
  { stage: 2, id: 'temple_columns', title: 'Dorische Zuilengalerij', costStars: 1, rewardCoins: 60, grantsChoice: false, mentor: 'daedalus', description: 'Richt de hoge gegroefde marmeren zuilen op met klassieke bouwsteigers.' },
  { stage: 3, id: 'temple_roof', title: 'Gouden Fronton & Dak', costStars: 2, rewardCoins: 85, grantsChoice: false, mentor: 'athena', description: 'Bekroon de tempel met vergulde balken, driehoekig fronton en marmeren dakpannen.' },
  { stage: 4, id: 'temple_statue', title: 'Troon van Zeus & Stijlkeuze', costStars: 2, rewardCoins: 150, grantsChoice: true, mentor: 'athena', description: 'Plaats het gouden beeld van Zeus, ontsteek de tempelvlammen en kies jouw bouwstijl!' }
];

export function getTempleStage(stageNum) {
  return TEMPLE_STAGES.find((s) => s.stage === stageNum);
}

// ---------- Panoramic World Constants ----------

export const WORLD_WIDTH = 1344;
export const WORLD_HEIGHT = 756;

export const SANCTUARY_REGIONS = [
  { id: 'harbor', name: 'Haven', icon: '⚓', scrollX: 0 },
  { id: 'courtyard', name: 'Voorhof', icon: '🌿', scrollX: 460 },
  { id: 'acropolis', name: 'Akropolis', icon: '🏛️', scrollX: 840 }
];

export const SANCTUARY_PLOTS = [
  // Water plots (harbor region)
  { id: 'harbor_dock', name: 'Havenkade', region: 'harbor', plotType: 'water', x: 295, y: 495, zIndex: 495 },
  { id: 'cove_west', name: 'Egeïsche Baai', region: 'harbor', plotType: 'water', x: 145, y: 575, zIndex: 575 },
  { id: 'cove_east', name: 'Ankerplaats', region: 'harbor', plotType: 'water', x: 312, y: 622, zIndex: 622 },
  // Land plots (courtyard region)
  { id: 'terrace_west', name: 'Olijfterras', region: 'courtyard', plotType: 'land', x: 520, y: 275, zIndex: 275 },
  { id: 'plaza_center', name: 'Heilige Voorhof', region: 'courtyard', plotType: 'land', x: 772, y: 435, zIndex: 435 },
  { id: 'garden_south', name: 'Zuidelijke Tuin', region: 'courtyard', plotType: 'land', x: 825, y: 642, zIndex: 642 },
  // Land plots (acropolis region)
  { id: 'cliff_mid', name: 'Klif-Uitzicht', region: 'acropolis', plotType: 'land', x: 872, y: 232, zIndex: 232 },
  { id: 'acropolis_peak', name: 'Akropolis-Top', region: 'acropolis', plotType: 'land', x: 1118, y: 138, zIndex: 138 },
  { id: 'acropolis_east', name: 'Zonneplateau', region: 'acropolis', plotType: 'land', x: 1102, y: 535, zIndex: 535 }
];

export const BUILDABLE_STRUCTURES = [
  // Water structures
  {
    id: 'harbor_pier',
    name: 'Griekse Haven & Vuurtoren',
    god: 'Poseidon',
    plotType: 'water',
    icon: '⚓',
    description: 'Een drukke Griekse haven met marmeren vuurtoren.',
    sprite: './assets/struct-lighthouse.png',
    renderSize: 175,
    stageSprites: { stage2: './assets/struct-lighthouse-stage2.png', stage3: './assets/struct-lighthouse.png' },
    stages: [
      { stage: 1, title: 'Stenen Golfbreker', costStars: 1, rewardCoins: 40, grantsChoice: false },
      { stage: 2, title: 'Houten Havensteiger', costStars: 1, rewardCoins: 55, grantsChoice: false },
      { stage: 3, title: 'Pharos Vuurtoren & Kade', costStars: 2, rewardCoins: 90, grantsChoice: true }
    ]
  },
  {
    id: 'fishing_boat',
    name: 'Egeïsche Vissersboot',
    god: 'Poseidon',
    plotType: 'water',
    icon: '⛵',
    description: 'Een klassieke Griekse vissersboot met gestreept zeil.',
    sprite: './assets/struct-fishing-boat.png',
    renderSize: 135,
    stageSprites: { stage2: './assets/struct-fishing-boat-stage2.png', stage3: './assets/struct-fishing-boat.png' },
    stages: [
      { stage: 1, title: 'Houten Kiel op Hellinkje', costStars: 1, rewardCoins: 35, grantsChoice: false },
      { stage: 2, title: 'Beschilderde Romp & Riemen', costStars: 1, rewardCoins: 50, grantsChoice: false },
      { stage: 3, title: 'Zeilklaar op de Baai', costStars: 1, rewardCoins: 75, grantsChoice: true }
    ]
  },
  {
    id: 'trireme',
    name: 'Koninklijke Trireem',
    god: 'Athena',
    plotType: 'water',
    icon: '🛶',
    description: 'Majestueuze Griekse trireem met bronsram en riemen.',
    sprite: './assets/struct-trireme.png',
    renderSize: 175,
    stageSprites: { stage2: './assets/struct-trireme-stage2.png', stage3: './assets/struct-trireme.png' },
    stages: [
      { stage: 1, title: 'Scheepswerf & Cederkiel', costStars: 1, rewardCoins: 40, grantsChoice: false },
      { stage: 2, title: 'Bronzen Ram & Riemen', costStars: 1, rewardCoins: 60, grantsChoice: false },
      { stage: 3, title: 'Volle Zeilen & Schilden', costStars: 2, rewardCoins: 95, grantsChoice: true }
    ]
  },
  // Land structures
  {
    id: 'temple',
    name: 'Tempel van Zeus',
    god: 'Zeus',
    plotType: 'land',
    icon: '🏛️',
    description: 'De verheven tempel op de bergtop, het pronkstuk van Olympos.',
    sprite: './assets/struct-temple.png',
    renderSize: 175,
    stageSprites: { stage1: './assets/struct-temple-stage1.png', stage2: './assets/struct-temple-stage2.png', stage3: './assets/struct-temple.png' },
    stages: [
      { stage: 1, title: 'Marmeren Fundering & Trappen', costStars: 1, rewardCoins: 40, grantsChoice: false },
      { stage: 2, title: 'Dorische Zuilengalerij', costStars: 1, rewardCoins: 60, grantsChoice: false },
      { stage: 3, title: 'Gouden Fronton & Beeld', costStars: 2, rewardCoins: 100, grantsChoice: true }
    ]
  },
  {
    id: 'fountain',
    name: 'Fontein van Poseidon',
    god: 'Poseidon',
    plotType: 'land',
    icon: '⛲',
    description: 'Een bron die zoet water schonk aan pelgrims.',
    sprite: './assets/struct-fountain.png',
    renderSize: 155,
    stageSprites: { stage1: './assets/struct-fountain-stage1.png', stage2: './assets/struct-fountain-stage2.png', stage3: './assets/struct-fountain.png' },
    stages: [
      { stage: 1, title: 'Marmeren Bassin-Fundering', costStars: 1, rewardCoins: 35, grantsChoice: false },
      { stage: 2, title: 'Beeldhouwwerk & Bogen', costStars: 1, rewardCoins: 50, grantsChoice: false },
      { stage: 3, title: 'Stromende Bron & Drietand', costStars: 1, rewardCoins: 80, grantsChoice: true }
    ]
  },
  {
    id: 'amphitheater',
    name: 'Amfitheater van Dionysus',
    god: 'Dionysus',
    plotType: 'land',
    icon: '🎭',
    description: 'Het amfitheater waar tragedies en hymnen galmen.',
    sprite: './assets/struct-amphitheater.png',
    renderSize: 185,
    stageSprites: { stage2: './assets/struct-amphitheater-stage2.png', stage3: './assets/struct-amphitheater.png' },
    stages: [
      { stage: 1, title: 'Stenen Fundament-Boog', costStars: 1, rewardCoins: 40, grantsChoice: false },
      { stage: 2, title: 'Marmeren Zittrappen', costStars: 1, rewardCoins: 60, grantsChoice: false },
      { stage: 3, title: 'Podium & Feestbanieren', costStars: 2, rewardCoins: 95, grantsChoice: true }
    ]
  },
  {
    id: 'gate',
    name: 'Poort van Athene',
    god: 'Athena',
    plotType: 'land',
    icon: '⛩️',
    description: 'De oude poort van het heiligdom.',
    sprite: './assets/struct-gate.png',
    renderSize: 145,
    stageSprites: { stage1: './assets/struct-gate-stage1.png', stage2: './assets/struct-gate-stage2.png', stage3: './assets/struct-gate.png' },
    stages: [
      { stage: 1, title: 'Poort-Fundering & Plint', costStars: 1, rewardCoins: 35, grantsChoice: false },
      { stage: 2, title: 'Marmeren Poortzuilen', costStars: 1, rewardCoins: 50, grantsChoice: false },
      { stage: 3, title: 'Gouden Boog & Vuurkorven', costStars: 1, rewardCoins: 80, grantsChoice: true }
    ]
  },
  {
    id: 'olive_grove',
    name: 'Olijfgaard van Demeter',
    god: 'Demeter',
    plotType: 'land',
    icon: '🌿',
    description: 'De heilige olijfgaard, kroon op de helling.',
    sprite: './assets/struct-olive-grove.png',
    renderSize: 160,
    stageSprites: { stage2: './assets/struct-olive-grove-stage2.png', stage3: './assets/struct-olive-grove.png' },
    stages: [
      { stage: 1, title: 'Aangelegde Marmerpaden', costStars: 1, rewardCoins: 35, grantsChoice: false },
      { stage: 2, title: 'Jonge Olijfbomen', costStars: 1, rewardCoins: 50, grantsChoice: false },
      { stage: 3, title: 'Volgroeide Gaard & Beeld', costStars: 1, rewardCoins: 80, grantsChoice: true }
    ]
  },
  {
    id: 'oracle',
    name: 'Orakelbron van Delphi',
    god: 'Apollo',
    plotType: 'land',
    icon: '🔮',
    description: 'De dampende orakelbron waar de Pythia wordsprekend advies schonk.',
    sprite: './assets/struct-oracle.png',
    renderSize: 148,
    stageSprites: { stage2: './assets/struct-oracle-stage2.png', stage3: './assets/struct-oracle.png' },
    stages: [
      { stage: 1, title: 'Heilige Bron-Fundering', costStars: 1, rewardCoins: 40, grantsChoice: false },
      { stage: 2, title: 'Ronde Zuilenkring', costStars: 1, rewardCoins: 60, grantsChoice: false },
      { stage: 3, title: 'Gouden Drievoet & Orakel', costStars: 2, rewardCoins: 95, grantsChoice: true }
    ]
  }
];

export function getPlot(id) {
  return SANCTUARY_PLOTS.find((p) => p.id === id);
}

export function getStructure(id) {
  return BUILDABLE_STRUCTURES.find((s) => s.id === id);
}