// multi-game/olympos-scapes/mythology.test.js
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GEMS,
  POWERUPS,
  OBSTACLES,
  STYLES,
  LANDMARKS,
  CHAPTERS,
  RENOVATION_TASKS,
  BOOSTERS,
  DELPHIC_MAXIMS,
  TEMPLE_STAGES,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  SANCTUARY_REGIONS,
  SANCTUARY_PLOTS,
  BUILDABLE_STRUCTURES,
  getGem,
  getLandmark,
  getStyle,
  getTask,
  getChapter,
  getBooster,
  getTempleStage,
  getPlot,
  getStructure
} from './mythology.js';

// ---------- GEMS ----------

test('GEMS has exactly 6 gems with correct ids', () => {
  assert.equal(GEMS.length, 6);
  const ids = GEMS.map((g) => g.id);
  assert.deepEqual(ids, ['zeus', 'poseidon', 'athena', 'apollo', 'dionysus', 'artemis']);
});

test('each gem has required fields with correct types', () => {
  for (const gem of GEMS) {
    assert.equal(typeof gem.id, 'string');
    assert.equal(typeof gem.name, 'string');
    assert.equal(typeof gem.god, 'string');
    assert.match(gem.color, /^#[0-9a-fA-F]{6}$/);
    assert.match(gem.accent, /^#[0-9a-fA-F]{6}$/);
    assert.equal(typeof gem.symbol, 'string');
    assert.ok(gem.symbol.length > 0);
    assert.equal(typeof gem.sprite, 'string');
    assert.ok(gem.sprite.includes('.png'));
    assert.equal(typeof gem.artifactName, 'string');
    assert.ok(gem.artifactName.length > 0);
  }
});

test('gem ids are unique', () => {
  const ids = GEMS.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length);
});

// ---------- POWERUPS ----------

test('POWERUPS has exactly 5 entries with correct keys', () => {
  const keys = Object.keys(POWERUPS);
  assert.equal(keys.length, 5);
  assert.deepEqual(keys.sort(), ['apollo_sun', 'artemis_arrow', 'hephaestus_bomb', 'zeus_bolt_h', 'zeus_bolt_v']);
});

test('each powerup has id, name, god, description', () => {
  for (const pu of Object.values(POWERUPS)) {
    assert.equal(typeof pu.id, 'string');
    assert.ok(pu.id.length > 0);
    assert.equal(typeof pu.name, 'string');
    assert.ok(pu.name.length > 0);
    assert.equal(typeof pu.god, 'string');
    assert.equal(typeof pu.description, 'string');
    if (pu.id === 'apollo_sun') {
      assert.equal(typeof pu.sprite, 'string');
      assert.ok(pu.sprite.includes('.png'));
    }
  }
});

// ---------- OBSTACLES ----------

test('OBSTACLES has exactly 4 entries with correct keys', () => {
  const keys = Object.keys(OBSTACLES);
  assert.equal(keys.length, 4);
  assert.deepEqual(keys.sort(), ['crate', 'marble_floor', 'relic', 'vines']);
});

test('each obstacle has id, name, description', () => {
  for (const obs of Object.values(OBSTACLES)) {
    assert.equal(typeof obs.id, 'string');
    assert.ok(obs.id.length > 0);
    assert.equal(typeof obs.name, 'string');
    assert.equal(typeof obs.description, 'string');
    if (obs.id === 'crate' || obs.id === 'relic') {
      assert.equal(typeof obs.sprite, 'string');
      assert.ok(obs.sprite.includes('.png'));
    }
  }
});

// ---------- STYLES ----------

test('STYLES has exactly 3 styles with correct ids', () => {
  assert.equal(STYLES.length, 3);
  const ids = STYLES.map((s) => s.id);
  assert.deepEqual(ids, ['doric_gold', 'aegean_azure', 'marble_ivory']);
});

test('each style has required fields', () => {
  for (const style of STYLES) {
    assert.equal(typeof style.id, 'string');
    assert.equal(typeof style.name, 'string');
    assert.equal(typeof style.order, 'string');
    assert.match(style.color, /^#[0-9a-fA-F]{6}$/);
    assert.match(style.accent, /^#[0-9a-fA-F]{6}$/);
    assert.equal(typeof style.description, 'string');
  }
});

test('style ids are unique', () => {
  const ids = STYLES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

// ---------- LANDMARKS ----------

test('LANDMARKS has exactly 6 landmarks with correct ids', () => {
  assert.equal(LANDMARKS.length, 6);
  const ids = LANDMARKS.map((l) => l.id);
  assert.deepEqual(ids, ['gate', 'fountain', 'olive_grove', 'oracle', 'amphitheater', 'temple']);
});

test('each landmark has required fields and valid zone bounds', () => {
  for (const lm of LANDMARKS) {
    assert.equal(typeof lm.id, 'string');
    assert.equal(typeof lm.name, 'string');
    assert.equal(typeof lm.god, 'string');
    assert.ok([1, 2, 3].includes(lm.chapter));
    assert.equal(typeof lm.description, 'string');

    const z = lm.zone;
    assert.equal(typeof z, 'object');
    assert.equal(typeof z.x, 'number');
    assert.equal(typeof z.y, 'number');
    assert.equal(typeof z.rx, 'number');
    assert.equal(typeof z.ry, 'number');

    // zone must be within [0,1]
    assert.ok(z.x >= 0 && z.x <= 1, `landmark ${lm.id} x out of bounds: ${z.x}`);
    assert.ok(z.y >= 0 && z.y <= 1, `landmark ${lm.id} y out of bounds: ${z.y}`);
    assert.ok(z.rx > 0 && z.rx <= 1, `landmark ${lm.id} rx invalid: ${z.rx}`);
    assert.ok(z.ry > 0 && z.ry <= 1, `landmark ${lm.id} ry invalid: ${z.ry}`);
  }
});

test('landmark ids are unique', () => {
  const ids = LANDMARKS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
});

// ---------- CHAPTERS ----------

test('CHAPTERS has exactly 3 chapters with correct ids', () => {
  assert.equal(CHAPTERS.length, 3);
  const ids = CHAPTERS.map((c) => c.id);
  assert.deepEqual(ids, [1, 2, 3]);
});

test('each chapter has required fields', () => {
  for (const ch of CHAPTERS) {
    assert.ok([1, 2, 3].includes(ch.id));
    assert.equal(typeof ch.title, 'string');
    assert.ok(ch.title.length > 0);
    assert.equal(typeof ch.subtitle, 'string');
    assert.ok(['daedalus', 'athena'].includes(ch.mentor));
    assert.equal(typeof ch.rewardCoins, 'number');
    assert.ok(ch.rewardCoins > 0);
    assert.ok(Array.isArray(ch.landmarkIds));
    assert.ok(ch.landmarkIds.length >= 2);
  }
});

test('every landmark id appears in exactly one chapter', () => {
  const allChapterLandmarks = CHAPTERS.flatMap((c) => c.landmarkIds);
  const landmarkIds = LANDMARKS.map((l) => l.id);
  assert.equal(allChapterLandmarks.length, landmarkIds.length);
  for (const id of landmarkIds) {
    assert.ok(allChapterLandmarks.includes(id), `landmark ${id} missing from chapters`);
  }
});

// ---------- RENOVATION_TASKS ----------

test('RENOVATION_TASKS has exactly 12 tasks', () => {
  assert.equal(RENOVATION_TASKS.length, 12);
});

test('tasks have correct order 1..12 with no gaps', () => {
  const orders = RENOVATION_TASKS.map((t) => t.order).sort((a, b) => a - b);
  for (let i = 0; i < 12; i++) {
    assert.equal(orders[i], i + 1, `expected order ${i + 1} at index ${i}`);
  }
});

test('each task has required fields', () => {
  for (const task of RENOVATION_TASKS) {
    assert.equal(typeof task.id, 'string');
    assert.ok(task.id.length > 0);
    assert.equal(typeof task.order, 'number');
    assert.ok([1, 2, 3].includes(task.chapter));
    assert.equal(typeof task.landmarkId, 'string');
    assert.ok([1, 2].includes(task.stageGranted));
    assert.equal(typeof task.title, 'string');
    assert.equal(typeof task.costStars, 'number');
    assert.ok(task.costStars >= 1);
    assert.equal(typeof task.grantsChoice, 'boolean');
    assert.ok(['daedalus', 'athena'].includes(task.mentor));
    assert.equal(typeof task.dialogueBefore, 'string');
    assert.equal(typeof task.dialogueAfter, 'string');
    assert.equal(typeof task.rewardCoins, 'number');
  }
});

test('task ids are unique', () => {
  const ids = RENOVATION_TASKS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('2 tasks per landmark (stageGranted 1 and 2)', () => {
  for (const lm of LANDMARKS) {
    const lmTasks = RENOVATION_TASKS.filter((t) => t.landmarkId === lm.id);
    assert.equal(lmTasks.length, 2, `landmark ${lm.id} should have 2 tasks`);
    const stages = lmTasks.map((t) => t.stageGranted).sort();
    assert.deepEqual(stages, [1, 2]);
  }
});

test('stageGranted=2 tasks have grantsChoice=true; stageGranted=1 have grantsChoice=false', () => {
  for (const task of RENOVATION_TASKS) {
    if (task.stageGranted === 2) {
      assert.equal(task.grantsChoice, true, `task ${task.id} stage 2 must grant choice`);
    } else {
      assert.equal(task.grantsChoice, false, `task ${task.id} stage 1 must not grant choice`);
    }
  }
});

test('total costStars across all 12 tasks is between 15 and 20', () => {
  const total = RENOVATION_TASKS.reduce((sum, t) => sum + t.costStars, 0);
  assert.ok(total >= 15 && total <= 20, `total costStars=${total} not in [15,20]`);
});

test('each task landmarkId exists in LANDMARKS', () => {
  const landmarkIds = new Set(LANDMARKS.map((l) => l.id));
  for (const task of RENOVATION_TASKS) {
    assert.ok(landmarkIds.has(task.landmarkId), `task ${task.id} references unknown landmark ${task.landmarkId}`);
  }
});

test('each task chapter matches the landmark chapter', () => {
  const lmChapter = Object.fromEntries(LANDMARKS.map((l) => [l.id, l.chapter]));
  for (const task of RENOVATION_TASKS) {
    assert.equal(task.chapter, lmChapter[task.landmarkId], `task ${task.id} chapter mismatch`);
  }
});

// ---------- BOOSTERS ----------

test('BOOSTERS has exactly 3 boosters with correct ids', () => {
  assert.equal(BOOSTERS.length, 3);
  const ids = BOOSTERS.map((b) => b.id);
  assert.deepEqual(ids, ['hammer', 'whirlwind', 'bolt_start']);
});

test('each booster has required fields', () => {
  for (const booster of BOOSTERS) {
    assert.equal(typeof booster.id, 'string');
    assert.equal(typeof booster.name, 'string');
    assert.equal(typeof booster.god, 'string');
    assert.equal(typeof booster.icon, 'string');
    assert.equal(typeof booster.costCoins, 'number');
    assert.ok(booster.costCoins > 0);
    assert.equal(typeof booster.description, 'string');
    assert.equal(typeof booster.needsTarget, 'boolean');
  }
});

// ---------- DELPHIC_MAXIMS ----------

test('DELPHIC_MAXIMS has at least 6 entries', () => {
  assert.ok(Array.isArray(DELPHIC_MAXIMS));
  assert.ok(DELPHIC_MAXIMS.length >= 6);
});

test('all maxims are non-empty strings', () => {
  for (const m of DELPHIC_MAXIMS) {
    assert.equal(typeof m, 'string');
    assert.ok(m.length > 5);
  }
});

// ---------- Lookup helpers ----------

test('getGem returns correct gem or undefined', () => {
  assert.equal(getGem('zeus').id, 'zeus');
  assert.equal(getGem('artemis').name, 'Maanuil');
  assert.equal(getGem('nonexistent'), undefined);
});

test('getLandmark returns correct landmark or undefined', () => {
  assert.equal(getLandmark('gate').god, 'Athena');
  assert.equal(getLandmark('temple').chapter, 3);
  assert.equal(getLandmark('unknown'), undefined);
});

test('getStyle returns correct style or undefined', () => {
  assert.equal(getStyle('doric_gold').order, 'dorisch');
  assert.equal(getStyle('marble_ivory').color, '#f2e7d5');
  assert.equal(getStyle('nope'), undefined);
});

test('getTask returns correct task or undefined', () => {
  assert.equal(getTask('gate_clear').stageGranted, 1);
  assert.equal(getTask('temple_build').grantsChoice, true);
  assert.equal(getTask('fake'), undefined);
});

test('getChapter returns correct chapter or undefined', () => {
  assert.equal(getChapter(1).mentor, 'daedalus');
  assert.equal(getChapter(3).landmarkIds.length, 2);
  assert.equal(getChapter(99), undefined);
});

test('getBooster returns correct booster or undefined', () => {
  assert.equal(getBooster('hammer').needsTarget, true);
  assert.equal(getBooster('bolt_start').god, 'Zeus');
  assert.equal(getBooster('fake'), undefined);
});

// ---------- TEMPLE STAGES ----------

test('TEMPLE_STAGES has exactly 4 stages', () => {
  assert.equal(TEMPLE_STAGES.length, 4);
  for (let i = 0; i < 4; i++) {
    assert.equal(TEMPLE_STAGES[i].stage, i + 1);
  }
});

test('each temple stage has required fields', () => {
  for (const stage of TEMPLE_STAGES) {
    assert.equal(typeof stage.id, 'string');
    assert.equal(typeof stage.title, 'string');
    assert.equal(typeof stage.costStars, 'number');
    assert.ok(stage.costStars > 0);
    assert.equal(typeof stage.rewardCoins, 'number');
    assert.ok(stage.rewardCoins > 0);
    assert.equal(typeof stage.grantsChoice, 'boolean');
    assert.ok(['daedalus', 'athena'].includes(stage.mentor));
    assert.equal(typeof stage.description, 'string');
  }
});

test('getTempleStage returns correct stage or undefined', () => {
  assert.equal(getTempleStage(1).id, 'temple_foundation');
  assert.equal(getTempleStage(4).grantsChoice, true);
  assert.equal(getTempleStage(5), undefined);
});

// ---------- WORLD CONSTANTS ----------

test('WORLD_WIDTH and WORLD_HEIGHT are correct', () => {
  assert.equal(WORLD_WIDTH, 1344);
  assert.equal(WORLD_HEIGHT, 756);
});

// ---------- SANCTUARY_REGIONS ----------

test('SANCTUARY_REGIONS has exactly 3 regions with correct ids', () => {
  assert.equal(SANCTUARY_REGIONS.length, 3);
  const ids = SANCTUARY_REGIONS.map((r) => r.id);
  assert.deepEqual(ids, ['harbor', 'courtyard', 'acropolis']);
});

test('each region has required fields', () => {
  for (const region of SANCTUARY_REGIONS) {
    assert.equal(typeof region.id, 'string');
    assert.ok(['harbor', 'courtyard', 'acropolis'].includes(region.id));
    assert.equal(typeof region.name, 'string');
    assert.ok(region.name.length > 0);
    assert.equal(typeof region.icon, 'string');
    assert.ok(region.icon.length > 0);
    assert.equal(typeof region.scrollX, 'number');
    assert.ok(region.scrollX >= 0 && region.scrollX < WORLD_WIDTH);
  }
});

test('region ids are unique', () => {
  const ids = SANCTUARY_REGIONS.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

// ---------- SANCTUARY_PLOTS ----------

test('SANCTUARY_PLOTS has exactly 9 plots', () => {
  assert.equal(SANCTUARY_PLOTS.length, 9);
});

test('each plot has required fields with correct types', () => {
  for (const plot of SANCTUARY_PLOTS) {
    assert.equal(typeof plot.id, 'string');
    assert.ok(plot.id.length > 0);
    assert.equal(typeof plot.name, 'string');
    assert.ok(plot.name.length > 0);
    assert.ok(['harbor', 'courtyard', 'acropolis'].includes(plot.region));
    assert.ok(['water', 'land'].includes(plot.plotType));
    assert.equal(typeof plot.x, 'number');
    assert.equal(typeof plot.y, 'number');
    // coordinates within world bounds
    assert.ok(plot.x >= 0 && plot.x <= WORLD_WIDTH);
    assert.ok(plot.y >= 0 && plot.y <= WORLD_HEIGHT);
  }
});

test('plot ids are unique', () => {
  const ids = SANCTUARY_PLOTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('there are exactly 3 water plots and 6 land plots', () => {
  const waterPlots = SANCTUARY_PLOTS.filter((p) => p.plotType === 'water');
  const landPlots = SANCTUARY_PLOTS.filter((p) => p.plotType === 'land');
  assert.equal(waterPlots.length, 3);
  assert.equal(landPlots.length, 6);
});

test('all water plots are in harbor region', () => {
  const waterPlots = SANCTUARY_PLOTS.filter((p) => p.plotType === 'water');
  for (const plot of waterPlots) {
    assert.equal(plot.region, 'harbor');
  }
});

test('all land plots are in courtyard or acropolis region', () => {
  const landPlots = SANCTUARY_PLOTS.filter((p) => p.plotType === 'land');
  for (const plot of landPlots) {
    assert.ok(['courtyard', 'acropolis'].includes(plot.region));
  }
});

// ---------- BUILDABLE_STRUCTURES ----------

test('BUILDABLE_STRUCTURES has exactly 9 structures', () => {
  assert.equal(BUILDABLE_STRUCTURES.length, 9);
});

test('each structure has required fields with correct types', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(typeof struct.id, 'string');
    assert.ok(struct.id.length > 0);
    assert.equal(typeof struct.name, 'string');
    assert.ok(struct.name.length > 0);
    assert.equal(typeof struct.god, 'string');
    assert.ok(['water', 'land'].includes(struct.plotType));
    assert.equal(typeof struct.icon, 'string');
    assert.ok(struct.icon.length > 0);
    assert.equal(typeof struct.description, 'string');
    assert.ok(Array.isArray(struct.stages));
    assert.equal(struct.stages.length, 3);
    
    // Sprite and renderSize assertions
    assert.equal(typeof struct.sprite, 'string');
    assert.ok(struct.sprite.length > 0, `structure ${struct.id} missing sprite`);
    assert.match(struct.sprite, /^\.\/assets\/struct-[a-z-]+\.png$/, `invalid sprite path for ${struct.id}`);
    
    assert.equal(typeof struct.renderSize, 'number');
    assert.ok(struct.renderSize > 0, `structure ${struct.id} renderSize must be > 0`);
  }
});

test('structure ids are unique', () => {
  const ids = BUILDABLE_STRUCTURES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('there are exactly 3 water and 6 land structures', () => {
  const waterStructs = BUILDABLE_STRUCTURES.filter((s) => s.plotType === 'water');
  const landStructs = BUILDABLE_STRUCTURES.filter((s) => s.plotType === 'land');
  assert.equal(waterStructs.length, 3);
  assert.equal(landStructs.length, 6);
});

test('each structure has 3 stages with correct fields', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    for (let i = 0; i < struct.stages.length; i++) {
      const stage = struct.stages[i];
      assert.equal(stage.stage, i + 1);
      assert.equal(typeof stage.title, 'string');
      assert.ok(stage.title.length > 0);
      assert.equal(typeof stage.costStars, 'number');
      assert.ok(stage.costStars >= 1);
      assert.equal(typeof stage.rewardCoins, 'number');
      assert.ok(stage.rewardCoins > 0);
      assert.equal(typeof stage.grantsChoice, 'boolean');
    }
  }
});

test('stage 3 of every structure has grantsChoice=true', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(struct.stages[2].grantsChoice, true, `structure ${struct.id} stage 3 must grant choice`);
  }
});

test('stage 1 and 2 have grantsChoice=false', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(struct.stages[0].grantsChoice, false, `structure ${struct.id} stage 1 must not grant choice`);
    assert.equal(struct.stages[1].grantsChoice, false, `structure ${struct.id} stage 2 must not grant choice`);
  }
});

test('expected structure ids are present', () => {
  const ids = BUILDABLE_STRUCTURES.map((s) => s.id);
  const expected = ['harbor_pier', 'fishing_boat', 'trireme', 'temple', 'fountain', 'amphitheater', 'gate', 'olive_grove', 'oracle'];
  for (const id of expected) {
    assert.ok(ids.includes(id), `missing structure: ${id}`);
  }
});

// ---------- getPlot / getStructure helpers ----------

test('getPlot returns correct plot or undefined', () => {
  assert.equal(getPlot('harbor_dock').name, 'Havenkade');
  assert.equal(getPlot('acropolis_peak').region, 'acropolis');
  assert.equal(getPlot('nonexistent'), undefined);
});

test('getStructure returns correct structure or undefined', () => {
  assert.equal(getStructure('temple').god, 'Zeus');
  assert.equal(getStructure('harbor_pier').plotType, 'water');
  assert.equal(getStructure('fake'), undefined);
});

// ---------- Z-INDEX & STAGE SPRITES (v6 spec) ----------

test('every plot has numeric zIndex', () => {
  for (const plot of SANCTUARY_PLOTS) {
    assert.equal(typeof plot.zIndex, 'number', `plot ${plot.id} missing numeric zIndex`);
    assert.ok(plot.zIndex >= 0, `plot ${plot.id} zIndex must be >= 0`);
  }
});

test('every structure has stageSprites with stage3 entry', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(typeof struct.stageSprites, 'object', `structure ${struct.id} missing stageSprites`);
    assert.ok(struct.stageSprites !== null, `structure ${struct.id} stageSprites is null`);
    assert.equal(typeof struct.stageSprites.stage3, 'string', `structure ${struct.id} missing stageSprites.stage3`);
    assert.ok(struct.stageSprites.stage3.length > 0, `structure ${struct.id} stageSprites.stage3 is empty`);
    assert.match(struct.stageSprites.stage3, /^\.\/assets\//, `structure ${struct.id} stageSprites.stage3 path invalid`);
  }
});

test('all structures define stageSprites.stage2 and stageSprites.stage3', () => {
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(typeof struct.stageSprites, 'object', `structure ${struct.id} missing stageSprites`);
    assert.ok(struct.stageSprites !== null, `structure ${struct.id} stageSprites is null`);
    assert.equal(typeof struct.stageSprites.stage2, 'string', `structure ${struct.id} missing stageSprites.stage2`);
    assert.match(struct.stageSprites.stage2, /^\.\/assets\//, `structure ${struct.id} stageSprites.stage2 path invalid`);
    assert.equal(typeof struct.stageSprites.stage3, 'string', `structure ${struct.id} missing stageSprites.stage3`);
    assert.match(struct.stageSprites.stage3, /^\.\/assets\//, `structure ${struct.id} stageSprites.stage3 path invalid`);
  }
});

test('temple, fountain, and gate structures define stageSprites.stage1', () => {
  const idsWithStage1 = ['temple', 'fountain', 'gate'];
  for (const id of idsWithStage1) {
    const struct = BUILDABLE_STRUCTURES.find(s => s.id === id);
    assert.ok(struct, `structure ${id} not found`);
    assert.equal(typeof struct.stageSprites.stage1, 'string', `structure ${id} missing stageSprites.stage1`);
    assert.match(struct.stageSprites.stage1, /^\.\/assets\//, `structure ${id} stageSprites.stage1 path invalid`);
  }
});

test('renderSize values match spec (temple:175, harbor_pier:175, fountain:155, amphitheater:185, gate:145, olive_grove:160, oracle:148, fishing_boat:135, trireme:175)', () => {
  const expected = {
    temple: 175,
    harbor_pier: 175,
    fountain: 155,
    amphitheater: 185,
    gate: 145,
    olive_grove: 160,
    oracle: 148,
    fishing_boat: 135,
    trireme: 175
  };
  for (const struct of BUILDABLE_STRUCTURES) {
    assert.equal(struct.renderSize, expected[struct.id], `structure ${struct.id} renderSize mismatch`);
  }
});

test('plot coordinates match spec exactly', () => {
  const expected = {
    harbor_dock: { x: 295, y: 495, zIndex: 495 },
    cove_west: { x: 145, y: 575, zIndex: 575 },
    cove_east: { x: 312, y: 622, zIndex: 622 },
    terrace_west: { x: 520, y: 275, zIndex: 275 },
    plaza_center: { x: 772, y: 435, zIndex: 435 },
    garden_south: { x: 825, y: 642, zIndex: 642 },
    cliff_mid: { x: 872, y: 232, zIndex: 232 },
    acropolis_peak: { x: 1118, y: 138, zIndex: 138 },
    acropolis_east: { x: 1102, y: 535, zIndex: 535 }
  };
  for (const plot of SANCTUARY_PLOTS) {
    const exp = expected[plot.id];
    assert.ok(exp, `unexpected plot id: ${plot.id}`);
    assert.equal(plot.x, exp.x, `plot ${plot.id} x mismatch`);
    assert.equal(plot.y, exp.y, `plot ${plot.id} y mismatch`);
    assert.equal(plot.zIndex, exp.zIndex, `plot ${plot.id} zIndex mismatch`);
  }
});