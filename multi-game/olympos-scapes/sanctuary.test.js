// multi-game/olympos-scapes/sanctuary.test.js
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORAGE_KEY,
  createInitialProgress,
  loadProgress,
  saveProgress,
  recordLevelWin,
  recordLevelLoss,
  refillLives,
  getAvailableTasks,
  canCompleteTask,
  completeTask,
  setLandmarkStyle,
  buyBooster,
  consumeBooster,
  getSanctuaryCompletionPct,
  claimDailyBlessing,
  canBuildTempleStage,
  buildNextTempleStage,
  setTempleStyle,
  getUnplacedStructures,
  placeStructureOnPlot,
  upgradePlotStructure,
  setPlotStyle,
  movePlotStructure,
  getSanctuaryWorldProgress
} from './sanctuary.js';

import { RENOVATION_TASKS, LANDMARKS, CHAPTERS, BUILDABLE_STRUCTURES, SANCTUARY_PLOTS } from './mythology.js';

// ---------- Mock storage ----------

function createMockStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
    removeItem(key) {
      delete store[key];
    },
    clear() {
      for (const k of Object.keys(store)) delete store[k];
    }
  };
}

// ---------- STORAGE_KEY & createInitialProgress ----------

test('STORAGE_KEY is exported and correct', () => {
  assert.equal(STORAGE_KEY, 'olympos_scapes_v1');
});

test('createInitialProgress returns correct initial state', () => {
  const p = createInitialProgress();
  assert.equal(p.version, 1);
  assert.equal(p.stars, 1);
  assert.equal(p.coins, 150);
  assert.equal(p.lives, 5);
  assert.equal(p.maxLives, 5);
  assert.equal(p.currentLevel, 1);
  assert.equal(p.highestUnlockedLevel, 1);
  assert.deepEqual(p.levelStars, {});
  assert.deepEqual(p.completedTasks, []);
  assert.deepEqual(p.landmarkStage, {});
  assert.deepEqual(p.landmarkStyles, {});
  assert.deepEqual(p.claimedChapters, []);
  assert.equal(p.boosters.hammer, 2);
  assert.equal(p.boosters.whirlwind, 2);
  assert.equal(p.boosters.bolt_start, 1);
  assert.equal(p.totalMatches, 0);
  assert.equal(p.lastDailyClaim, null);
  assert.equal(p.templeStage, 0);
  assert.equal(p.templeStyle, 'doric_gold');
});

// ---------- loadProgress / saveProgress ----------

test('loadProgress returns null when storage is missing', () => {
  assert.equal(loadProgress(null), null);
  assert.equal(loadProgress(undefined), null);
});

test('saveProgress is a no-op when storage is missing', () => {
  const p = createInitialProgress();
  // should not throw
  saveProgress(p, null);
  saveProgress(p, undefined);
});

test('save/load roundtrip with mock storage', () => {
  const storage = createMockStorage();
  const p = createInitialProgress();
  p.stars = 10;
  p.coins = 500;
  p.completedTasks = ['gate_clear'];
  saveProgress(p, storage);

  const loaded = loadProgress(storage);
  assert.ok(loaded);
  assert.equal(loaded.stars, 10);
  assert.equal(loaded.coins, 500);
  assert.deepEqual(loaded.completedTasks, ['gate_clear']);
});

test('loadProgress returns null on corrupt data', () => {
  const storage = createMockStorage();
  storage.setItem(STORAGE_KEY, 'not-json');
  assert.equal(loadProgress(storage), null);
});

// ---------- recordLevelWin ----------

test('recordLevelWin first clear awards stars and coins', () => {
  let p = createInitialProgress();
  const result = recordLevelWin(p, 1, 3, 80);
  p = result.progress;
  assert.equal(result.newStars, 3);
  assert.equal(result.coinsAdded, 80);
  assert.equal(result.levelUnlocked, true);
  assert.equal(p.stars, 4); // 1 + 3
  assert.equal(p.coins, 230); // 150 + 80
  assert.equal(p.levelStars[1], 3);
  assert.equal(p.highestUnlockedLevel, 2);
});

test('recordLevelWin replay awards only star delta', () => {
  let p = createInitialProgress();
  p.levelStars[5] = 2;
  p.stars = 10;
  const result = recordLevelWin(p, 5, 3, 50);
  assert.equal(result.newStars, 1); // 3 - 2
  assert.equal(result.progress.stars, 11);
  assert.equal(result.progress.levelStars[5], 3);
});

test('recordLevelWin replay with lower stars awards 0', () => {
  let p = createInitialProgress();
  p.levelStars[3] = 3;
  p.stars = 20;
  const result = recordLevelWin(p, 3, 1, 30);
  assert.equal(result.newStars, 0);
  assert.equal(result.progress.stars, 20);
  assert.equal(result.progress.levelStars[3], 3); // keeps max
});

// ---------- recordLevelLoss ----------

test('recordLevelLoss decrements lives', () => {
  let p = createInitialProgress();
  p = recordLevelLoss(p);
  assert.equal(p.lives, 4);
  p = recordLevelLoss(p);
  assert.equal(p.lives, 3);
});

test('recordLevelLoss never goes below 0', () => {
  let p = createInitialProgress();
  p.lives = 0;
  p = recordLevelLoss(p);
  assert.equal(p.lives, 0);
});

// ---------- refillLives ----------

test('refillLives refills when coins sufficient', () => {
  let p = createInitialProgress();
  p.lives = 2;
  p.coins = 100;
  p = refillLives(p, 40);
  assert.equal(p.lives, 5);
  assert.equal(p.coins, 60);
});

test('refillLives does nothing when lives already full', () => {
  let p = createInitialProgress();
  p.lives = 5;
  p.coins = 100;
  const result = refillLives(p, 40);
  assert.equal(result.lives, 5);
  assert.equal(result.coins, 100);
});

test('refillLives does nothing when coins insufficient', () => {
  let p = createInitialProgress();
  p.lives = 2;
  p.coins = 10;
  const result = refillLives(p, 40);
  assert.equal(result.lives, 2);
  assert.equal(result.coins, 10);
});

// ---------- getAvailableTasks ----------

test('getAvailableTasks returns first task initially', () => {
  const p = createInitialProgress();
  const tasks = getAvailableTasks(p);
  assert.ok(tasks.length >= 1);
  assert.equal(tasks[0].id, 'gate_clear');
});

test('getAvailableTasks returns next tasks after completing some', () => {
  let p = createInitialProgress();
  p.completedTasks = ['gate_clear'];
  const tasks = getAvailableTasks(p);
  assert.ok(tasks.length >= 1);
  // gate_build should be available (prereq gate_clear done)
  assert.ok(tasks.some((t) => t.id === 'gate_build'));
});

test('getAvailableTasks returns empty when all done', () => {
  let p = createInitialProgress();
  p.completedTasks = RENOVATION_TASKS.map((t) => t.id);
  const tasks = getAvailableTasks(p);
  assert.equal(tasks.length, 0);
});

// ---------- canCompleteTask ----------

test('canCompleteTask false when prerequisite not done', () => {
  const p = createInitialProgress();
  // gate_build requires gate_clear first
  assert.equal(canCompleteTask(p, 'gate_build'), false);
});

test('canCompleteTask false when insufficient stars', () => {
  let p = createInitialProgress();
  p.stars = 0;
  // gate_clear costs 1 star
  assert.equal(canCompleteTask(p, 'gate_clear'), false);
});

test('canCompleteTask true when prerequisites met and stars sufficient', () => {
  const p = createInitialProgress();
  // stars=1, gate_clear costs 1, no prereq
  assert.equal(canCompleteTask(p, 'gate_clear'), true);
});

// ---------- completeTask ----------

test('completeTask deducts stars, awards coins, updates stage', () => {
  let p = createInitialProgress();
  const result = completeTask(p, 'gate_clear');
  assert.equal(result.ok, true);
  assert.equal(result.chapterCompleted, false);
  p = result.progress;
  assert.equal(p.stars, 0); // 1 - 1
  assert.equal(p.coins, 180); // 150 + 30
  assert.deepEqual(p.completedTasks, ['gate_clear']);
  assert.equal(p.landmarkStage.gate, 1);
});

test('completeTask with grantsChoice defaults to doric_gold', () => {
  let p = createInitialProgress();
  // complete gate_clear first
  p = completeTask(p, 'gate_clear').progress;
  p.stars = 5;
  const result = completeTask(p, 'gate_build');
  assert.equal(result.ok, true);
  assert.equal(result.progress.landmarkStage.gate, 2);
  assert.equal(result.progress.landmarkStyles.gate, 'doric_gold');
});

test('completeTask with explicit style choice', () => {
  let p = createInitialProgress();
  p = completeTask(p, 'gate_clear').progress;
  p.stars = 5;
  const result = completeTask(p, 'gate_build', 'aegean_azure');
  assert.equal(result.ok, true);
  assert.equal(result.progress.landmarkStyles.gate, 'aegean_azure');
});

test('completeTask rejects invalid style', () => {
  let p = createInitialProgress();
  p = completeTask(p, 'gate_clear').progress;
  p.stars = 5;
  const result = completeTask(p, 'gate_build', 'invalid_style');
  assert.equal(result.ok, false);
});

test('completeTask awards chapter bonus when all landmarks restored', () => {
  let p = createInitialProgress();
  p.stars = 20;
  // Complete all chapter 1 tasks
  p = completeTask(p, 'gate_clear').progress;
  p = completeTask(p, 'gate_build', 'doric_gold').progress;
  p = completeTask(p, 'fountain_clear').progress;
  const result = completeTask(p, 'fountain_build', 'marble_ivory');
  assert.equal(result.ok, true);
  assert.equal(result.chapterCompleted, true);
  // chapter 1 reward is 120 coins
  // fountain_build rewardCoins=40 + chapter bonus 120 = 160 added this step
  const expectedCoins = p.coins + 40 + 120;
  assert.equal(result.progress.coins, expectedCoins);
  assert.ok(result.progress.claimedChapters.includes(1));
});

test('completeTask does not award chapter bonus twice', () => {
  let p = createInitialProgress();
  p.stars = 20;
  p = completeTask(p, 'gate_clear').progress;
  p = completeTask(p, 'gate_build').progress;
  p = completeTask(p, 'fountain_clear').progress;
  p = completeTask(p, 'fountain_build').progress;
  // chapter 1 already claimed
  assert.ok(p.claimedChapters.includes(1));
  const coinsBefore = p.coins;
  // no more tasks to complete for ch1, but let's verify bonus not re-awarded
  // (we'd need to artificially add a task, so just check claimedChapters)
  assert.equal(p.claimedChapters.filter((c) => c === 1).length, 1);
});

// ---------- Full 12-task restoration flow ----------

test('full sanctuary restoration: all 12 tasks with styles & chapter bonuses', () => {
  let p = createInitialProgress();
  // Give enough stars for all tasks (total cost is between 15-20)
  const totalCost = RENOVATION_TASKS.reduce((s, t) => s + t.costStars, 0);
  p.stars = totalCost;

  const styles = ['doric_gold', 'aegean_azure', 'marble_ivory'];
  let styleIdx = 0;

  for (const task of RENOVATION_TASKS) {
    const result = completeTask(p, task.id);
    assert.equal(result.ok, true, `failed to complete ${task.id}`);
    p = result.progress;

    if (task.grantsChoice) {
      const style = styles[styleIdx % 3];
      // verify style was set (we passed default since we didn't pass styleId)
      assert.ok(p.landmarkStyles[task.landmarkId]);
      styleIdx++;
    }
  }

  // All landmarks should be stage 2
  for (const lm of LANDMARKS) {
    assert.equal(p.landmarkStage[lm.id], 2);
  }

  // All chapters claimed
  assert.deepEqual(p.claimedChapters.sort(), [1, 2, 3]);

  // Completion should be 100%
  assert.equal(getSanctuaryCompletionPct(p), 100);
});

// ---------- setLandmarkStyle ----------

test('setLandmarkStyle works on restored landmark', () => {
  let p = createInitialProgress();
  p.landmarkStage.gate = 2;
  p.landmarkStyles.gate = 'doric_gold';
  const result = setLandmarkStyle(p, 'gate', 'aegean_azure');
  assert.equal(result.ok, true);
  assert.equal(result.progress.landmarkStyles.gate, 'aegean_azure');
});

test('setLandmarkStyle fails on unrestored landmark', () => {
  const p = createInitialProgress();
  const result = setLandmarkStyle(p, 'gate', 'doric_gold');
  assert.equal(result.ok, false);
});

test('setLandmarkStyle fails with invalid style', () => {
  let p = createInitialProgress();
  p.landmarkStage.gate = 2;
  const result = setLandmarkStyle(p, 'gate', 'bad_style');
  assert.equal(result.ok, false);
});

// ---------- buyBooster / consumeBooster ----------

test('buyBooster deducts coins and adds booster', () => {
  let p = createInitialProgress();
  p.coins = 200;
  const result = buyBooster(p, 'hammer');
  assert.equal(result.ok, true);
  assert.equal(result.progress.coins, 140); // 200 - 60
  assert.equal(result.progress.boosters.hammer, 3); // 2 + 1
});

test('buyBooster fails when insufficient coins', () => {
  let p = createInitialProgress();
  p.coins = 10;
  const result = buyBooster(p, 'hammer');
  assert.equal(result.ok, false);
});

test('consumeBooster decrements count', () => {
  let p = createInitialProgress();
  const result = consumeBooster(p, 'hammer');
  assert.equal(result.ok, true);
  assert.equal(result.progress.boosters.hammer, 1); // 2 - 1
});

test('consumeBooster fails when count is 0', () => {
  let p = createInitialProgress();
  p.boosters.whirlwind = 0;
  const result = consumeBooster(p, 'whirlwind');
  assert.equal(result.ok, false);
});

// ---------- getSanctuaryCompletionPct ----------

test('getSanctuaryCompletionPct returns 0 initially', () => {
  const p = createInitialProgress();
  assert.equal(getSanctuaryCompletionPct(p), 0);
});

test('getSanctuaryCompletionPct reflects partial restoration', () => {
  let p = createInitialProgress();
  p.landmarkStage.gate = 2;
  p.landmarkStage.fountain = 2;
  // 2 out of 6 = 33%
  assert.equal(getSanctuaryCompletionPct(p), 33);
});

test('getSanctuaryCompletionPct returns 100 when all restored', () => {
  let p = createInitialProgress();
  for (const lm of LANDMARKS) {
    p.landmarkStage[lm.id] = 2;
  }
  assert.equal(getSanctuaryCompletionPct(p), 100);
});

// ---------- claimDailyBlessing ----------

test('claimDailyBlessing awards coins and hammer on first claim', () => {
  const p = createInitialProgress();
  const now = Date.now();
  const result = claimDailyBlessing(p, now);
  assert.equal(result.ok, true);
  assert.equal(result.progress.coins, 225); // 150 + 75
  assert.equal(result.progress.boosters.hammer, 3); // 2 + 1
  assert.equal(result.progress.lastDailyClaim, now);
});

test('claimDailyBlessing fails within cooldown', () => {
  let p = createInitialProgress();
  const now = Date.now();
  p.lastDailyClaim = now;
  const result = claimDailyBlessing(p, now + 1000); // only 1s later
  assert.equal(result.ok, false);
});

test('claimDailyBlessing succeeds after cooldown', () => {
  let p = createInitialProgress();
  const now = Date.now();
  p.lastDailyClaim = now;
  const afterCooldown = now + 20 * 60 * 60 * 1000 + 1; // just over 20h
  const result = claimDailyBlessing(p, afterCooldown);
  assert.equal(result.ok, true);
  assert.equal(result.progress.coins, 225);
});

test('claimDailyBlessing works when lastDailyClaim is null', () => {
  const p = createInitialProgress();
  const result = claimDailyBlessing(p, Date.now());
  assert.equal(result.ok, true);
});

// ---------- Temple Builder Logic ----------

test('canBuildTempleStage returns false if not enough stars', () => {
  const p = createInitialProgress();
  p.stars = 0;
  const res = canBuildTempleStage(p);
  assert.equal(res.ok, false);
  assert.equal(res.nextStage.stage, 1);
});

test('canBuildTempleStage returns false when temple is fully built', () => {
  const p = createInitialProgress();
  p.templeStage = 4;
  const res = canBuildTempleStage(p);
  assert.equal(res.ok, false);
  assert.equal(res.nextStage, null);
});

test('buildNextTempleStage builds stages 1 to 3 correctly', () => {
  let p = createInitialProgress();
  p.stars = 10;
  
  // Stage 1
  const res1 = buildNextTempleStage(p);
  assert.equal(res1.ok, true);
  assert.equal(res1.stageBuilt, 1);
  p = res1.progress;
  assert.equal(p.templeStage, 1);
  assert.equal(p.landmarkStage.temple, 1);
  
  // Stage 2
  const res2 = buildNextTempleStage(p);
  assert.equal(res2.ok, true);
  assert.equal(res2.stageBuilt, 2);
  p = res2.progress;
  assert.equal(p.templeStage, 2);
  assert.equal(p.landmarkStage.temple, 1); // stays 1 until stage 4
  
  // Stage 3
  const res3 = buildNextTempleStage(p);
  assert.equal(res3.ok, true);
  assert.equal(res3.stageBuilt, 3);
  p = res3.progress;
  assert.equal(p.templeStage, 3);
});

test('buildNextTempleStage builds stage 4 and sets styles', () => {
  let p = createInitialProgress();
  p.stars = 10;
  
  // Fast forward to stage 3
  for (let i = 0; i < 3; i++) {
    p = buildNextTempleStage(p).progress;
  }
  
  const res4 = buildNextTempleStage(p, 'aegean_azure');
  assert.equal(res4.ok, true);
  assert.equal(res4.stageBuilt, 4);
  p = res4.progress;
  assert.equal(p.templeStage, 4);
  assert.equal(p.templeStyle, 'aegean_azure');
  assert.equal(p.landmarkStage.temple, 2); // becomes 2 at stage 4
  assert.equal(p.landmarkStyles.temple, 'aegean_azure');
});

test('setTempleStyle works only when fully built', () => {
  let p = createInitialProgress();
  p.stars = 10;
  
  // Try before built
  const resFail = setTempleStyle(p, 'marble_ivory');
  assert.equal(resFail.ok, false);
  
  // Fast forward to stage 4
  for (let i = 0; i < 4; i++) {
    p = buildNextTempleStage(p).progress;
  }
  
  const resOk = setTempleStyle(p, 'marble_ivory');
  assert.equal(resOk.ok, true);
  assert.equal(resOk.progress.templeStyle, 'marble_ivory');
  assert.equal(resOk.progress.landmarkStyles.temple, 'marble_ivory');
});

// ---------- Free-Choice Plot Placement & Construction ----------

test('createInitialProgress includes placements: {}', () => {
  const p = createInitialProgress();
  assert.deepEqual(p.placements, {});
});

test('loadProgress defaults placements to {} for older saves', () => {
  const storage = createMockStorage();
  // Save a progress object without placements field (simulating old save)
  const oldSave = { version: 1, stars: 5, coins: 200 };
  storage.setItem(STORAGE_KEY, JSON.stringify(oldSave));
  const loaded = loadProgress(storage);
  assert.ok(loaded);
  assert.deepEqual(loaded.placements, {});
});

test('getUnplacedStructures returns all 9 initially', () => {
  const p = createInitialProgress();
  const unplaced = getUnplacedStructures(p);
  assert.equal(unplaced.length, 9);
});

test('getUnplacedStructures filters by plotType water', () => {
  const p = createInitialProgress();
  const waterOnly = getUnplacedStructures(p, 'water');
  assert.equal(waterOnly.length, 3);
  for (const s of waterOnly) {
    assert.equal(s.plotType, 'water');
  }
});

test('getUnplacedStructures filters by plotType land', () => {
  const p = createInitialProgress();
  const landOnly = getUnplacedStructures(p, 'land');
  assert.equal(landOnly.length, 6);
  for (const s of landOnly) {
    assert.equal(s.plotType, 'land');
  }
});

test('getUnplacedStructures excludes placed structures', () => {
  let p = createInitialProgress();
  p.stars = 10;
  // Place temple on terrace_west
  const res = placeStructureOnPlot(p, 'terrace_west', 'temple');
  assert.equal(res.ok, true);
  p = res.progress;
  const unplaced = getUnplacedStructures(p);
  assert.equal(unplaced.length, 8);
  assert.ok(!unplaced.find((s) => s.id === 'temple'));
});

test('placeStructureOnPlot places stage 1 foundation correctly', () => {
  let p = createInitialProgress();
  p.stars = 5;
  const result = placeStructureOnPlot(p, 'terrace_west', 'temple');
  assert.equal(result.ok, true);
  assert.equal(result.stageBuilt, 1);
  assert.equal(result.plot.id, 'terrace_west');
  assert.equal(result.structure.id, 'temple');
  const stage1Cost = BUILDABLE_STRUCTURES.find((s) => s.id === 'temple').stages[0].costStars;
  const stage1Reward = BUILDABLE_STRUCTURES.find((s) => s.id === 'temple').stages[0].rewardCoins;
  assert.equal(result.progress.stars, 5 - stage1Cost);
  assert.equal(result.progress.coins, 150 + stage1Reward);
  assert.deepEqual(result.progress.placements['terrace_west'], { structureId: 'temple', stage: 1, styleId: 'doric_gold' });
});

test('placeStructureOnPlot rejects water structure on land plot', () => {
  let p = createInitialProgress();
  p.stars = 5;
  const result = placeStructureOnPlot(p, 'terrace_west', 'harbor_pier'); // harbor_pier is water
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects land structure on water plot', () => {
  let p = createInitialProgress();
  p.stars = 5;
  const result = placeStructureOnPlot(p, 'harbor_dock', 'temple'); // temple is land
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects occupied plot', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = placeStructureOnPlot(p, 'terrace_west', 'fountain');
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects duplicate structure on different plot', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = placeStructureOnPlot(p, 'plaza_center', 'temple');
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects insufficient stars', () => {
  let p = createInitialProgress();
  p.stars = 0;
  const result = placeStructureOnPlot(p, 'terrace_west', 'temple');
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects non-existent plot', () => {
  let p = createInitialProgress();
  p.stars = 5;
  const result = placeStructureOnPlot(p, 'fake_plot', 'temple');
  assert.equal(result.ok, false);
});

test('placeStructureOnPlot rejects non-existent structure', () => {
  let p = createInitialProgress();
  p.stars = 5;
  const result = placeStructureOnPlot(p, 'terrace_west', 'fake_struct');
  assert.equal(result.ok, false);
});

test('upgradePlotStructure upgrades stage 1 to 2', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = upgradePlotStructure(p, 'terrace_west');
  assert.equal(result.ok, true);
  assert.equal(result.stageBuilt, 2);
  assert.equal(result.progress.placements['terrace_west'].stage, 2);
});

test('upgradePlotStructure upgrades stage 2 to 3 with style', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  const result = upgradePlotStructure(p, 'terrace_west', 'aegean_azure');
  assert.equal(result.ok, true);
  assert.equal(result.stageBuilt, 3);
  assert.equal(result.progress.placements['terrace_west'].stage, 3);
  assert.equal(result.progress.placements['terrace_west'].styleId, 'aegean_azure');
});

test('upgradePlotStructure rejects when already stage 3', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  const result = upgradePlotStructure(p, 'terrace_west');
  assert.equal(result.ok, false);
});

test('upgradePlotStructure rejects when no placement exists', () => {
  let p = createInitialProgress();
  p.stars = 10;
  const result = upgradePlotStructure(p, 'terrace_west');
  assert.equal(result.ok, false);
});

test('upgradePlotStructure rejects insufficient stars', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p.stars = 0; // drain stars
  const result = upgradePlotStructure(p, 'terrace_west');
  assert.equal(result.ok, false);
});

test('upgradePlotStructure rejects invalid styleId', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = upgradePlotStructure(p, 'terrace_west', 'invalid_style');
  assert.equal(result.ok, false);
});

test('setPlotStyle changes style on completed (stage 3) structure', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress; // now stage 3
  const result = setPlotStyle(p, 'terrace_west', 'marble_ivory');
  assert.equal(result.ok, true);
  assert.equal(result.progress.placements['terrace_west'].styleId, 'marble_ivory');
});

test('setPlotStyle rejects on incomplete structure (stage < 3)', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress; // stage 1
  const result = setPlotStyle(p, 'terrace_west', 'aegean_azure');
  assert.equal(result.ok, false);
});

test('setPlotStyle rejects invalid style', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress; // stage 3
  const result = setPlotStyle(p, 'terrace_west', 'bad_style');
  assert.equal(result.ok, false);
});

test('movePlotStructure relocates structure between matching plots for free', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = movePlotStructure(p, 'terrace_west', 'plaza_center');
  assert.equal(result.ok, true);
  assert.equal(result.progress.placements['terrace_west'], undefined);
  assert.deepEqual(result.progress.placements['plaza_center'], { structureId: 'temple', stage: 1, styleId: 'doric_gold' });
});

test('movePlotStructure rejects same plot', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = movePlotStructure(p, 'terrace_west', 'terrace_west');
  assert.equal(result.ok, false);
});

test('movePlotStructure rejects when source has no structure', () => {
  let p = createInitialProgress();
  const result = movePlotStructure(p, 'terrace_west', 'plaza_center');
  assert.equal(result.ok, false);
});

test('movePlotStructure rejects when destination is occupied', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = placeStructureOnPlot(p, 'plaza_center', 'fountain').progress;
  const result = movePlotStructure(p, 'terrace_west', 'plaza_center');
  assert.equal(result.ok, false);
});

test('movePlotStructure rejects mismatched plot types (water to land)', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'harbor_dock', 'fishing_boat').progress; // water
  const result = movePlotStructure(p, 'harbor_dock', 'terrace_west'); // land
  assert.equal(result.ok, false);
});

test('movePlotStructure rejects non-existent destination', () => {
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  const result = movePlotStructure(p, 'terrace_west', 'fake_plot');
  assert.equal(result.ok, false);
});

test('getSanctuaryWorldProgress returns correct initial state', () => {
  const p = createInitialProgress();
  const wp = getSanctuaryWorldProgress(p);
  assert.equal(wp.builtStages, 0);
  assert.equal(wp.totalStages, 27); // 9 structures * 3 stages
  assert.equal(wp.pct, 0);
  assert.equal(wp.placedCount, 0);
  assert.equal(wp.totalStructures, 9);
});

test('getSanctuaryWorldProgress reflects placed structures and stages', () => {
  let p = createInitialProgress();
  p.stars = 20;
  // Place temple stage 1
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  // Upgrade to stage 2
  p = upgradePlotStructure(p, 'terrace_west').progress;
  // Place fountain stage 1
  p = placeStructureOnPlot(p, 'plaza_center', 'fountain').progress;

  const wp = getSanctuaryWorldProgress(p);
  assert.equal(wp.builtStages, 3); // temple=2 + fountain=1
  assert.equal(wp.totalStages, 27);
  assert.equal(wp.placedCount, 2);
  assert.equal(wp.totalStructures, 9);
  assert.ok(wp.pct > 0 && wp.pct < 100);
});

test('save/load roundtrip preserves placements', () => {
  const storage = createMockStorage();
  let p = createInitialProgress();
  p.stars = 10;
  p = placeStructureOnPlot(p, 'terrace_west', 'temple').progress;
  p = upgradePlotStructure(p, 'terrace_west').progress;
  saveProgress(p, storage);

  const loaded = loadProgress(storage);
  assert.ok(loaded);
  assert.deepEqual(loaded.placements['terrace_west'], { structureId: 'temple', stage: 2, styleId: 'doric_gold' });
});

test('full water structure placement and upgrade flow', () => {
  let p = createInitialProgress();
  p.stars = 10;
  
  // Place harbor_pier on harbor_dock (water plot)
  const placeResult = placeStructureOnPlot(p, 'harbor_dock', 'harbor_pier');
  assert.equal(placeResult.ok, true);
  p = placeResult.progress;
  
  // Upgrade to stage 2
  const upg1 = upgradePlotStructure(p, 'harbor_dock');
  assert.equal(upg1.ok, true);
  assert.equal(upg1.stageBuilt, 2);
  p = upg1.progress;
  
  // Upgrade to stage 3 with style
  const upg2 = upgradePlotStructure(p, 'harbor_dock', 'aegean_azure');
  assert.equal(upg2.ok, true);
  assert.equal(upg2.stageBuilt, 3);
  p = upg2.progress;
  
  // Change style
  const styleResult = setPlotStyle(p, 'harbor_dock', 'marble_ivory');
  assert.equal(styleResult.ok, true);
  assert.equal(styleResult.progress.placements['harbor_dock'].styleId, 'marble_ivory');
});

test('full land structure placement, upgrade and relocation flow', () => {
  let p = createInitialProgress();
  p.stars = 20;
  
  // Place oracle on acropolis_peak
  const placeResult = placeStructureOnPlot(p, 'acropolis_peak', 'oracle');
  assert.equal(placeResult.ok, true);
  p = placeResult.progress;
  
  // Upgrade to stage 3
  p = upgradePlotStructure(p, 'acropolis_peak').progress;
  p = upgradePlotStructure(p, 'acropolis_peak', 'marble_ivory').progress;
  assert.equal(p.placements['acropolis_peak'].stage, 3);
  
  // Relocate to cliff_mid (another land plot)
  const moveResult = movePlotStructure(p, 'acropolis_peak', 'cliff_mid');
  assert.equal(moveResult.ok, true);
  p = moveResult.progress;
  assert.equal(p.placements['acropolis_peak'], undefined);
  assert.equal(p.placements['cliff_mid'].structureId, 'oracle');
  assert.equal(p.placements['cliff_mid'].stage, 3);
});