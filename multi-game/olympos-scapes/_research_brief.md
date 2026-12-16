# Olympos Scapes — Pre-Production Research Brief

## 1. Gardenscapes Core Gameplay Loop

### Match-3 Mechanics
Gardenscapes uses a standard match-three tile-matching system where players swap two adjacent items on a grid to create horizontal or vertical lines of three or more matching tiles. When a match is made, the tiles disappear and new tiles cascade down from above to fill the gaps. The core loop combines this puzzle gameplay with narrative progression and estate restoration.

### Power-Ups & Special Tiles
- **Match 4 in a row**: Creates a striped candy (rocket) that clears an entire row or column when matched
- **Match 5 in an L or T shape**: Creates a bundle (bomb) that explodes and clears surrounding tiles
- **Match 5 in a straight line**: Creates a color bomb/rainbow that clears all tiles of one color on the board
- **Combining power-ups**: When two special tiles are swapped together, they create enhanced combo effects (e.g., two rockets clear both row and column; rocket + bomb clears a 3x3 area plus the row/column)

### Obstacles & Blockers
Gardenscapes features various obstacles that block gameplay:
- **Locked boxes/crates**: Must be adjacent-matched to break
- **Vines/ivy**: Spread each turn if not cleared
- **Fountain/water tiles**: Require multiple hits to clear
- **Rocks/stones**: Multi-layered blockers requiring repeated matches nearby

### Star-to-Restoration Progression
After completing each level, players earn stars (1-3 stars based on performance/moves remaining). Stars are spent to restore different zones of the dilapidated garden. The key innovation is that after clearing a zone, players choose from **3 cosmetic decoration styles** for that area, giving agency over the garden's aesthetic. The narrative is driven by Austin the Butler who provides dialogue and story progression as the estate is restored.

### Narrative Structure
Every ~20 levels introduces a new garden zone with a cutscene featuring Austin (the butler/mentor character). Story beats are delivered through light dialogue, building emotional investment in restoring the estate. Mini-games (like pin-pulling puzzles) appear periodically for variety.

---

## 2. Greek Mythology Adaptation

### Mentor Character: Daedalus
Instead of Austin the Butler, **Daedalus** — the legendary master architect and craftsman of ancient Greece — serves as the mentor/narrator. Historically attributed as the inventor of carpentry tools, sails, and the Labyrinth, Daedalus guides the player through restoring a sacred estate on Mount Olympus. His character embodies wisdom, cunning craftsmanship, and the tragedy of hubris (his son Icarus), giving him emotional depth. He speaks with the authority of someone who has built for gods and mortals alike.

### God-Themed Garden Zones
Each garden zone maps to one of the Olympian gods, with their domain reflected in the environment:

| God/Goddess | Zone Theme | Relic/Landmark | Match-3 Tile Symbols |
|---|---|---|---|
| **Zeus** | Thundering summit garden | Altar of Zeus, lightning-struck oak | Clouds, lightning bolts, eagles |
| **Poseidon** | Coastal grotto & fountain | Temple of Poseidon at Sounion, trident fountain | Waves, dolphins, tridents, shells |
| **Athena** | Olive grove & wisdom garden | Parthenon courtyard, sacred olive tree | Owls, olives, shields, aegis |
| **Apollo** | Sunlit music terrace | Temple of Apollo at Delphi, lyre garden | Lyres, laurel, sun rays, crows |
| **Artemis** | Moonlit hunting forest | Temple of Artemis at Ephesus | Deer, moons, arrows, cypress |
| **Hephaestus** | Volcanic forge garden | Forge workshops, magma channels | Hammers, anvils, fire, gears |
| **Demeter** | Sacred agricultural fields | Eleusinian Mysteries temple grounds | Wheat, poppies, torches, grain |
| **Dionysus** | Vineyard & theatre terrace | Theatre of Dionysus, grape trellises | Grapes, wine amphorae, ivy, masks |

### Oracle of Delphi Mechanic
The Oracle of Delphi (the Pythia) serves as a special event/wisdom system — periodically offering prophetic hints or bonus challenges. The Delphic maxims ("Know Thyself," "Nothing in Excess") can appear as loading-screen tips or level-complete messages.

### Mount Olympus Sanctuary
The overall estate is set on the slopes of Mount Olympus — the mythical home of the gods and the highest mountain in Greece. The sanctuary setting justifies divine architecture and allows for cloud/mist visual effects at higher elevations.

---

## 3. Architectural Styles (3 Choices per Landmark)

Each restored zone offers three authentic Greek architectural style choices, drawing from the three canonical orders of ancient Greek architecture:

### Style Option A: Doric Gold
- **Historical basis**: The Doric order is the oldest and simplest of the three Greek orders — sturdy, masculine, unadorned
- **Visual elements**: Fluted columns with no base, simple capital (echinus + abacus), triglyph-and-metope frieze, warm golden limestone palette
- **Decorative touches**: Gold-leaf acroteria (roof peak ornaments), bronze detailing, sun-warmed sandstone textures
- **Representative building**: The Temple of Zeus at Olympia

### Style Option B: Aegean Azure
- **Historical basis**: Inspired by Cycladic and Minoan maritime culture — the Aegean island tradition with whitewashed walls and blue accents
- **Visual elements**: Slender fluted columns, Ionic volutes (spiral scrolls), continuous frieze with relief sculptures, deep blue and white color scheme
- **Decorative touches**: Sea-motif mosaics, dolphin frescoes, azure tile work, marble in blue-grey from Parian marble
- **Representative building**: The Erechtheion on the Acropolis (with its caryatids)

### Style Option C: Marble Ivory
- **Historical basis**: The Corinthian order — the most ornate and elaborate, with acanthus-leaf capitals representing luxury and botanical beauty
- **Visual elements**: Ornate Corinthian columns with acanthus leaf capitals, elaborate sculptural decoration, polished white Pentelic marble, ivory-cream palette
- **Decorative touches**: Intricate foliate carvings, ivory-toned statuary, delicate relief work, pearl-white luminosity
- **Representative building**: The Temple of Apollo Epikourios at Bassae (transitional Doric-to-Corinthian)

### Authenticity Notes
- Greek temples were originally painted in bright colors (not bare marble as commonly assumed)
- Columns exhibited "entasis" — a slight convex curvature to correct optical illusion
- Temples were oriented to capture prevailing light and were placed on high ground for visual impact
- White marble from Paros and Naxos islands was prized for its fine grain and translucency

---

## 4. Mobile UX & Retention Lessons

### Move Tension Design
- **Limited moves per level**: Creates urgency without punishing — typically 20-30 moves for standard levels
- **Near-miss psychology**: Levels designed so players feel they "almost" succeeded, driving retry behavior
- **Gradual difficulty curve**: First 5 levels are tutorial-easy (guaranteed matches near objectives), then difficulty ramps gradually over 20 levels before a narrative reward zone

### Juicy Feedback
- **Cascading combos**: Chain reactions from falling tiles create dopamine hits with escalating visual/audio feedback
- **Screen shake & particles**: Special tile activations trigger satisfying explosions, sparkles, and screen effects
- **Progress indicators**: Clear visual bars showing how close the player is to completing objectives
- **Sound design**: Ascending musical notes for cascades; triumphant fanfare for level completion

### Clear Goal Communication
- **Objectives displayed prominently**: "Clear 20 vines in 25 moves" shown at top of screen
- **Move counter**: Large, visible countdown creates tension
- **Pre-level preview**: Players see the board layout and obstacles before starting, allowing mental strategy

### Gentle Difficulty Curve (20-Level Arc)
- **Levels 1-5**: Introduction phase — simple matches, few blockers, generous move counts
- **Levels 6-12**: Building complexity — introduce new obstacle types one at a time
- **Levels 13-17**: Challenge peak — combine multiple mechanics, tighter move limits
- **Levels 18-19**: Wind-down — slightly easier levels to build anticipation
- **Level 20**: Boss/challenge level → completion triggers narrative cutscene + garden restoration choice

### Retention Hooks
- **Daily bonuses**: Login streaks with escalating rewards
- **Star collection**: Ongoing motivation to replay levels for more stars
- **Narrative cliffhangers**: Story beats end with questions that drive progression
- **Collection element**: God relics and artifacts to discover as zones are restored
- **Social features**: Leaderboards, helping friends (sending/receiving power-ups)

---

## 5. Sources

- https://en.wikipedia.org/wiki/Gardenscapes — Gardenscapes: New Acres gameplay overview, match-3 + city-building mechanics, star system, Austin the Butler narrative, commercial performance
- https://en.wikipedia.org/wiki/Ancient_Greek_architecture — Three architectural orders (Doric, Ionic, Corinthian), temple construction, materials (Pentelic/Parian marble), optical refinements, cultural context
- https://en.wikipedia.org/wiki/Poseidon — Greek god of the sea, Olympian pantheon structure, sacred sites, temples, symbols (trident, dolphin, horse, bull)
- https://en.wikipedia.org/wiki/Daedalus — Daedalus as master architect/craftsman, inventor of tools and Labyrinth, Athenian heritage, cultural significance as symbol of wisdom and skill
- https://en.wikipedia.org/wiki/Match-three_game — Match-3 genre mechanics, history from Bejeweled to Candy Crush, power-up systems, board variations, level design principles
- https://en.wikipedia.org/wiki/Apollo — Apollo as Olympian deity, domains of healing/prophecy/music/light, Delphi connection