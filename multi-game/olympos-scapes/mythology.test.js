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
  getGem,
  getLandmark,
  getStyle,
  getTask,
  getChapter,
  getBooster,
  getTempleStage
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