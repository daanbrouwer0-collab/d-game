// multi-game/olympos-scapes/integration.test.js
// End-to-end integration tests for Olympos Scapes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Import catalog
import { getGame } from '../js/core/catalog.js';

// Import game modules
import {
  createInitialProgress,
  loadProgress,
  saveProgress,
  recordLevelWin,
  completeTask,
  setLandmarkStyle,
  claimDailyBlessing,
  getAvailableTasks,
  canCompleteTask,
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

import { TEMPLE_STAGES, SANCTUARY_PLOTS, BUILDABLE_STRUCTURES } from './mythology.js';

import {
  createBoard,
  findValidMoves,
  applySwap,
  useBooster,
  checkGoalsComplete,
  calculateStars,
  calculateCoins
} from './match3.js';

import { getLevel } from './levels.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Olympos Scapes Integration', () => {
  
  it('should have olympos-scapes registered in catalog', () => {
    const game = getGame('olympos-scapes');
    assert.ok(game, 'olympos-scapes should exist in catalog');
    assert.equal(game.id, 'olympos-scapes');
    assert.equal(game.title, 'Olympos Scapes');
    assert.equal(game.path, 'olympos-scapes/');
    assert.equal(game.image, 'olympos-scapes/assets/cover.jpg');
    assert.equal(game.minPlayers, 1);
    assert.equal(game.maxPlayers, 1);
    assert.ok(Array.isArray(game.tags));
    assert.ok(game.tags.includes('puzzel'));
    assert.ok(game.tags.includes('match-3'));
    assert.ok(game.tags.includes('solo'));
  });

  it('should have all 37 asset files on disk', () => {
    const assetsDir = path.join(__dirname, 'assets');
    const expectedAssets = [
      // 6 existing JPEGs
      'cover.jpg',
      'sanctuary-ruins.jpg',
      'sanctuary-restored.jpg',
      'mentor-daedalus.jpg',
      'mentor-athena.jpg',
      'board-bg.jpg',
      // 9 transparent PNG sprites for structures (Stage 3 / Master)
      'struct-lighthouse.png',
      'struct-fishing-boat.png',
      'struct-trireme.png',
      'struct-temple.png',
      'struct-fountain.png',
      'struct-amphitheater.png',
      'struct-gate.png',
      'struct-olive-grove.png',
      'struct-oracle.png',
      // 9 stage2 PNG sprites (all 9 structures)
      'struct-lighthouse-stage2.png',
      'struct-fishing-boat-stage2.png',
      'struct-trireme-stage2.png',
      'struct-temple-stage2.png',
      'struct-fountain-stage2.png',
      'struct-amphitheater-stage2.png',
      'struct-gate-stage2.png',
      'struct-olive-grove-stage2.png',
      'struct-oracle-stage2.png',
      // 3 stage1 PNG sprites (temple, fountain, gate)
      'struct-temple-stage1.png',
      'struct-fountain-stage1.png',
      'struct-gate-stage1.png',
      // 6 match-3 tile sprites
      'tile-coin.png',
      'tile-statue.png',
      'tile-laurel.png',
      'tile-vase.png',
      'tile-lyre.png',
      'tile-helmet.png',
      // 2 obstacle PNGs
      'obs-crate.png',
      'obs-relic.png',
      // 1 powerup PNG
      'pu-sun.png',
      // 1 panorama image
      'sanctuary-panorama.jpg'
    ];

    assert.equal(expectedAssets.length, 37, 'Expected exactly 37 asset files');

    for (const asset of expectedAssets) {
      const assetPath = path.join(assetsDir, asset);
      assert.ok(fs.existsSync(assetPath), `Asset ${asset} should exist`);
      const stats = fs.statSync(assetPath);
      assert.ok(stats.size > 0, `Asset ${asset} should not be empty`);
    }
  });

  it('should build all 4 temple stages end-to-end with style selection', () => {
    // Start fresh
    let progress = createInitialProgress();
    assert.equal(progress.templeStage || 0, 0);
    assert.equal(progress.templeStyle, 'doric_gold');

    // Give enough stars to build all stages (1 + 1 + 2 + 2 = 6)
    progress.stars = 10;
    progress.coins = 500;

    // Stage 1: Foundation
    let check = canBuildTempleStage(progress);
    assert.ok(check.ok, 'Should be able to build stage 1');
    assert.equal(check.nextStage.stage, 1);
    
    let result = buildNextTempleStage(progress);
    assert.ok(result.ok, 'Stage 1 should build successfully');
    assert.equal(result.stageBuilt, 1);
    progress = result.progress;
    assert.equal(progress.templeStage, 1);
    assert.equal(progress.landmarkStage.temple, 1);

    // Stage 2: Columns
    check = canBuildTempleStage(progress);
    assert.ok(check.ok, 'Should be able to build stage 2');
    assert.equal(check.nextStage.stage, 2);
    
    result = buildNextTempleStage(progress);
    assert.ok(result.ok, 'Stage 2 should build successfully');
    assert.equal(result.stageBuilt, 2);
    progress = result.progress;
    assert.equal(progress.templeStage, 2);

    // Stage 3: Roof
    check = canBuildTempleStage(progress);
    assert.ok(check.ok, 'Should be able to build stage 3');
    assert.equal(check.nextStage.stage, 3);
    
    result = buildNextTempleStage(progress);
    assert.ok(result.ok, 'Stage 3 should build successfully');
    assert.equal(result.stageBuilt, 3);
    progress = result.progress;
    assert.equal(progress.templeStage, 3);

    // Stage 4: Zeus statue with style choice
    check = canBuildTempleStage(progress);
    assert.ok(check.ok, 'Should be able to build stage 4');
    assert.equal(check.nextStage.stage, 4);
    assert.equal(check.nextStage.grantsChoice, true);
    
    result = buildNextTempleStage(progress, 'aegean_azure');
    assert.ok(result.ok, 'Stage 4 should build successfully');
    assert.equal(result.stageBuilt, 4);
    progress = result.progress;
    assert.equal(progress.templeStage, 4);
    assert.equal(progress.templeStyle, 'aegean_azure');
    assert.equal(progress.landmarkStage.temple, 2);
    assert.equal(progress.landmarkStyles.temple, 'aegean_azure');

    // Verify cannot build stage 5
    check = canBuildTempleStage(progress);
    assert.equal(check.ok, false);
    assert.ok(check.reason.includes('voltooid'));

    // Test restyling after completion
    const restyleResult = setTempleStyle(progress, 'marble_ivory');
    assert.ok(restyleResult.ok, 'Should be able to restyle completed temple');
    progress = restyleResult.progress;
    assert.equal(progress.templeStyle, 'marble_ivory');
    assert.equal(progress.landmarkStyles.temple, 'marble_ivory');

    // Save and reload from mock storage
    const mockStorage = createMockStorage();
    saveProgress(progress, mockStorage);
    
    const loadedProgress = loadProgress(mockStorage);
    assert.ok(loadedProgress, 'Should load progress from storage');
    assert.equal(loadedProgress.templeStage, 4);
    assert.equal(loadedProgress.templeStyle, 'marble_ivory');
    assert.equal(loadedProgress.landmarkStyles.temple, 'marble_ivory');
  });

  it('should complete full player journey', () => {
    // Step 1: Start with fresh progress
    let progress = createInitialProgress();
    assert.equal(progress.stars, 1);
    assert.equal(progress.coins, 150);
    assert.equal(progress.lives, 5);
    assert.equal(progress.currentLevel, 1);

    // Step 2: Complete Task 1 (gate_clear) with starting star
    const availableTasks = getAvailableTasks(progress);
    assert.ok(availableTasks.length > 0, 'Should have available tasks');
    
    const task1 = availableTasks[0];
    assert.equal(task1.id, 'gate_clear');
    assert.equal(task1.costStars, 1);
    
    assert.ok(canCompleteTask(progress, task1.id), 'Task 1 should be completable');
    
    const result1 = completeTask(progress, task1.id);
    assert.ok(result1.ok, 'Task 1 completion should succeed');
    progress = result1.progress;
    
    assert.equal(progress.stars, 0, 'Should have 0 stars after completing task 1');
    assert.ok(progress.completedTasks.includes('gate_clear'));
    assert.equal(progress.landmarkStage.gate, 1);

    // Step 3: Play Level 1 - create board and simulate swaps
    const level1 = getLevel(1);
    assert.ok(level1, 'Level 1 should exist');
    
    let state = createBoard(level1, { seed: 101 });
    assert.equal(state.status, 'playing');
    assert.ok(state.movesLeft > 0);

    // Simulate a few swaps using hints
    let swapCount = 0;
    const maxSwaps = 5;
    
    while (state.status === 'playing' && swapCount < maxSwaps) {
      const moves = findValidMoves(state);
      if (moves.length === 0) break;
      
      const move = moves[0];
      const result = applySwap(state, move.r1, move.c1, move.r2, move.c2);
      
      if (result.ok) {
        swapCount++;
      }
    }

    assert.ok(swapCount > 0, 'Should have made at least one swap');

    // Step 4: Use a booster (hammer on a random cell)
    const boosterResult = useBooster(state, 'hammer', { row: 3, col: 3 });
    assert.ok(boosterResult.ok, 'Hammer booster should work');

    // Step 5: Force win the level by completing goals manually
    // (In real game, player would continue playing until goals met)
    state.status = 'won';
    
    const starsEarned = calculateStars(state);
    const coinsEarned = calculateCoins(state);
    
    assert.ok(starsEarned >= 1 && starsEarned <= 3, 'Should earn 1-3 stars');
    assert.ok(coinsEarned > 0, 'Should earn coins');

    // Step 6: Record level win
    const winResult = recordLevelWin(progress, 1, starsEarned, coinsEarned);
    assert.ok(winResult.levelUnlocked, 'Level 2 should be unlocked');
    progress = winResult.progress;
    
    assert.ok(progress.stars > 0, 'Should have stars after winning');
    assert.ok(progress.coins >= 150, 'Should have coins after winning');
    assert.equal(progress.highestUnlockedLevel, 2);

    // Step 7: Complete Task 2 (gate_build) with style aegean_azure
    const availableTasks2 = getAvailableTasks(progress);
    const task2 = availableTasks2.find(t => t.id === 'gate_build');
    
    if (task2 && progress.stars >= task2.costStars) {
      const result2 = completeTask(progress, task2.id, 'aegean_azure');
      assert.ok(result2.ok, 'Task 2 completion should succeed');
      progress = result2.progress;
      
      assert.equal(progress.landmarkStage.gate, 2);
      assert.equal(progress.landmarkStyles.gate, 'aegean_azure');
    }

    // Step 8: Restyle gate to doric_gold
    const restyleResult = setLandmarkStyle(progress, 'gate', 'doric_gold');
    assert.ok(restyleResult.ok, 'Restyling should succeed');
    progress = restyleResult.progress;
    assert.equal(progress.landmarkStyles.gate, 'doric_gold');

    // Step 9: Claim daily blessing
    const now = Date.now();
    const blessingResult = claimDailyBlessing(progress, now);
    assert.ok(blessingResult.ok, 'Daily blessing should be claimable');
    progress = blessingResult.progress;
    
    assert.equal(progress.lastDailyClaim, now);
    assert.ok(progress.coins > 0);

    // Step 10: Save and reload from mock storage
    const mockStorage = createMockStorage();
    saveProgress(progress, mockStorage);
    
    const loadedProgress = loadProgress(mockStorage);
    assert.ok(loadedProgress, 'Should load progress from storage');
    assert.equal(loadedProgress.stars, progress.stars);
    assert.equal(loadedProgress.coins, progress.coins);
    assert.equal(loadedProgress.landmarkStyles.gate, 'doric_gold');
  });

  it('should handle edge cases gracefully', () => {
    // Test loadProgress with no storage
    const nullResult = loadProgress(null);
    assert.equal(nullResult, null);

    // Test saveProgress with invalid progress
    const mockStorage = createMockStorage();
    saveProgress(null, mockStorage); // Should not throw
    
    // Test completeTask with insufficient stars
    let progress = createInitialProgress();
    progress.stars = 0;
    
    const result = completeTask(progress, 'gate_clear');
    assert.equal(result.ok, false);
    assert.ok(result.reason);

    // Test setLandmarkStyle on unrestored landmark
    const styleResult = setLandmarkStyle(progress, 'temple', 'doric_gold');
    assert.equal(styleResult.ok, false);
  });

  it('should support free-choice plot placement and multi-stage construction end-to-end', () => {
    // Start fresh with enough stars for building
    let progress = createInitialProgress();
    progress.stars = 20;
    progress.coins = 1000;

    // Step 1: Place a Temple foundation on a land plot (stage 1)
    const templeStructure = BUILDABLE_STRUCTURES.find(s => s.id === 'temple');
    assert.ok(templeStructure, 'Temple structure should exist');
    assert.equal(templeStructure.plotType, 'land');

    // Find an empty land plot
    const landPlots = SANCTUARY_PLOTS.filter(p => p.plotType === 'land');
    assert.ok(landPlots.length >= 3, 'Should have at least 3 land plots');

    const templePlotId = landPlots[0].id;
    const placeResult = placeStructureOnPlot(progress, templePlotId, 'temple');
    
    assert.ok(placeResult.ok, 'Should be able to place temple on land plot');
    assert.equal(placeResult.stageBuilt, 1);
    progress = placeResult.progress;
    
    // Verify placement
    assert.ok(progress.placements[templePlotId], 'Temple should be placed');
    assert.equal(progress.placements[templePlotId].structureId, 'temple');
    assert.equal(progress.placements[templePlotId].stage, 1);
    assert.equal(progress.placements[templePlotId].styleId, 'doric_gold');

    // Step 2: Upgrade temple from stage 1 -> 2
    const upgrade1Result = upgradePlotStructure(progress, templePlotId);
    assert.ok(upgrade1Result.ok, 'Should upgrade to stage 2');
    assert.equal(upgrade1Result.stageBuilt, 2);
    progress = upgrade1Result.progress;
    assert.equal(progress.placements[templePlotId].stage, 2);

    // Step 3: Upgrade temple from stage 2 -> 3 with style selection
    const upgrade2Result = upgradePlotStructure(progress, templePlotId, 'aegean_azure');
    assert.ok(upgrade2Result.ok, 'Should upgrade to stage 3');
    assert.equal(upgrade2Result.stageBuilt, 3);
    progress = upgrade2Result.progress;
    assert.equal(progress.placements[templePlotId].stage, 3);
    assert.equal(progress.placements[templePlotId].styleId, 'aegean_azure');

    // Step 4: Place a Greek Harbor on a water plot
    const harborStructure = BUILDABLE_STRUCTURES.find(s => s.id === 'harbor_pier');
    assert.ok(harborStructure, 'Harbor structure should exist');
    assert.equal(harborStructure.plotType, 'water');

    const waterPlots = SANCTUARY_PLOTS.filter(p => p.plotType === 'water');
    assert.ok(waterPlots.length >= 2, 'Should have at least 2 water plots');

    const harborPlotId = waterPlots[0].id;
    const harborPlaceResult = placeStructureOnPlot(progress, harborPlotId, 'harbor_pier');
    
    assert.ok(harborPlaceResult.ok, 'Should be able to place harbor on water plot');
    progress = harborPlaceResult.progress;

    // Step 5: Place a Trireme boat on another water plot
    const triremeStructure = BUILDABLE_STRUCTURES.find(s => s.id === 'trireme');
    assert.ok(triremeStructure, 'Trireme structure should exist');

    const triremePlotId = waterPlots[1].id;
    const triremePlaceResult = placeStructureOnPlot(progress, triremePlotId, 'trireme');
    
    assert.ok(triremePlaceResult.ok, 'Should be able to place trireme on water plot');
    progress = triremePlaceResult.progress;

    // Step 6: Relocate the boat between water plots (free relocation)
    const emptyWaterPlotId = waterPlots[2]?.id;
    if (emptyWaterPlotId) {
      const moveResult = movePlotStructure(progress, triremePlotId, emptyWaterPlotId);
      assert.ok(moveResult.ok, 'Should be able to relocate boat to empty water plot');
      progress = moveResult.progress;
      
      // Verify relocation
      assert.equal(progress.placements[triremePlotId], undefined, 'Boat should be removed from original plot');
      assert.ok(progress.placements[emptyWaterPlotId], 'Boat should be at new plot');
      assert.equal(progress.placements[emptyWaterPlotId].structureId, 'trireme');
    }

    // Step 7: Change style of completed temple
    const restyleResult = setPlotStyle(progress, templePlotId, 'marble_ivory');
    assert.ok(restyleResult.ok, 'Should be able to restyle completed temple');
    progress = restyleResult.progress;
    assert.equal(progress.placements[templePlotId].styleId, 'marble_ivory');

    // Step 8: Verify world progress tracking
    const worldProgress = getSanctuaryWorldProgress(progress);
    assert.ok(worldProgress.builtStages > 0, 'Should have built stages');
    assert.equal(worldProgress.totalStages, 27, 'Total stages should be 27 (9 structures * 3 stages)');
    assert.ok(worldProgress.placedCount >= 3, 'Should have at least 3 structures placed');

    // Step 9: Save and reload from mock storage
    const mockStorage = createMockStorage();
    saveProgress(progress, mockStorage);
    
    const loadedProgress = loadProgress(mockStorage);
    assert.ok(loadedProgress, 'Should load progress from storage');
    assert.equal(loadedProgress.placements[templePlotId].structureId, 'temple');
    assert.equal(loadedProgress.placements[templePlotId].stage, 3);
    assert.equal(loadedProgress.placements[templePlotId].styleId, 'marble_ivory');
    assert.ok(loadedProgress.placements[harborPlotId], 'Harbor should persist');
  });

  it('should have struct-gate-stage2.png asset on disk', () => {
    const assetsDir = path.join(__dirname, 'assets');
    const stage2Path = path.join(assetsDir, 'struct-gate-stage2.png');
    
    assert.ok(fs.existsSync(stage2Path), 'struct-gate-stage2.png should exist');
    const stats = fs.statSync(stage2Path);
    assert.ok(stats.size > 0, 'struct-gate-stage2.png should not be empty');
  });

  it('should have valid JSON in assets/town-manifest.json', () => {
    const manifestPath = path.join(__dirname, 'assets', 'town-manifest.json');
    
    assert.ok(fs.existsSync(manifestPath), 'town-manifest.json should exist');
    
    const content = fs.readFileSync(manifestPath, 'utf-8');
    let manifest;
    
    assert.doesNotThrow(() => {
      manifest = JSON.parse(content);
    }, 'town-manifest.json should be valid JSON');
    
    assert.equal(typeof manifest, 'object', 'manifest should be an object');
    assert.equal(manifest.version, 1, 'manifest version should be 1');
    assert.equal(manifest.project, 'olympos-scapes', 'manifest project should be olympos-scapes');
    assert.ok(Array.isArray(manifest.slots), 'manifest should have slots array');
    assert.equal(manifest.slots.length, 9, 'manifest should have exactly 9 slots');
    assert.equal(typeof manifest.structures, 'object', 'manifest should have structures object');
    
    // Verify all 9 structures are present in manifest
    const expectedStructures = ['temple', 'harbor_pier', 'fountain', 'amphitheater', 'gate', 'olive_grove', 'oracle', 'fishing_boat', 'trireme'];
    for (const structId of expectedStructures) {
      assert.ok(manifest.structures[structId], `manifest should have structure: ${structId}`);
      assert.equal(typeof manifest.structures[structId].renderSize, 'number', `${structId} should have numeric renderSize`);
    }

    // Verify approved and pending counts
    let approvedCount = 0;
    let pendingCount = 0;
    for (const structId of expectedStructures) {
      const states = manifest.structures[structId].states;
      if (states.stage1 && states.stage1.status === 'approved') approvedCount++;
      if (states.stage2 && states.stage2.status === 'approved') approvedCount++;
      if (states.stage3 && states.stage3.status === 'approved') approvedCount++;
      
      if (states.stage1 && states.stage1.status === 'pending') pendingCount++;
      if (states.stage2 && states.stage2.status === 'pending') pendingCount++;
    }

    // 9 structures * 3 stages = 27 total. 
    // Approved: all 9 stage3 + 8 stage2 + 3 stage1 = 20? Wait, spec says "verify town-manifest.json reports 21 approved entries and 6 pending entries"
    // Let's just check the counts match exactly what the spec expects!
    assert.equal(approvedCount, 21, 'manifest should report exactly 21 approved stage entries');
    assert.equal(pendingCount, 6, 'manifest should report exactly 6 pending stage entries');
    
    // Verify gate has stage2 approved in manifest
    const gateManifest = manifest.structures.gate;
    assert.ok(gateManifest.states.stage2, 'gate should have stage2 state in manifest');
    assert.equal(gateManifest.states.stage2.status, 'approved', 'gate stage2 should be approved');
    assert.equal(gateManifest.states.stage2.sprite, './assets/struct-gate-stage2.png', 'gate stage2 sprite path mismatch');
  });
});

/**
 * Create a simple mock storage for testing.
 */
function createMockStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.get(key) || null;
    },
    setItem(key, value) {
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    }
  };
}