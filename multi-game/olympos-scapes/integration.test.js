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
  setTempleStyle
} from './sanctuary.js';

import { TEMPLE_STAGES } from './mythology.js';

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

  it('should have all 15 asset files on disk', () => {
    const assetsDir = path.join(__dirname, 'assets');
    const expectedAssets = [
      // 6 existing JPEGs
      'cover.jpg',
      'sanctuary-ruins.jpg',
      'sanctuary-restored.jpg',
      'mentor-daedalus.jpg',
      'mentor-athena.jpg',
      'board-bg.jpg',
      // 9 new transparent PNG sprites
      'tile-coin.png',
      'tile-statue.png',
      'tile-laurel.png',
      'tile-vase.png',
      'tile-lyre.png',
      'tile-helmet.png',
      'obs-crate.png',
      'obs-relic.png',
      'pu-sun.png'
    ];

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