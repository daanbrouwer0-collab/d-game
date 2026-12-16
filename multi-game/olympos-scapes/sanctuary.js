// multi-game/olympos-scapes/sanctuary.js
// Olympos Scapes — sanctuary meta-progression, restoration choices & persistence.

import {
  RENOVATION_TASKS,
  LANDMARKS,
  CHAPTERS,
  STYLES,
  BOOSTERS,
  TEMPLE_STAGES,
  BUILDABLE_STRUCTURES,
  SANCTUARY_PLOTS,
  getTask,
  getChapter,
  getStyle,
  getBooster,
  getTempleStage,
  getPlot,
  getStructure
} from './mythology.js';

export const STORAGE_KEY = 'olympos_scapes_v1';

const DAILY_BLESSING_COOLDOWN_MS = 20 * 60 * 60 * 1000; // 20 hours

/**
 * Create a fresh initial progress state.
 */
export function createInitialProgress() {
  return {
    version: 1,
    stars: 1,
    coins: 150,
    lives: 5,
    maxLives: 5,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    levelStars: {},
    completedTasks: [],
    landmarkStage: {},
    landmarkStyles: {},
    claimedChapters: [],
    boosters: { hammer: 2, whirlwind: 2, bolt_start: 1 },
    totalMatches: 0,
    lastDailyClaim: null,
    templeStage: 0,
    templeStyle: 'doric_gold',
    placements: {}
  };
}

/**
 * Load progress from storage. Graceful no-op if storage is missing or throws.
 */
export function loadProgress(storage) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw == null) return null;
    const progress = JSON.parse(raw);
    
    // Safe normalization for older saves
    if (progress.templeStage === undefined) progress.templeStage = 0;
    if (progress.templeStyle === undefined) progress.templeStyle = 'doric_gold';
    if (progress.placements === undefined) progress.placements = {};
    
    return progress;
  } catch {
    return null;
  }
}

/**
 * Save progress to storage. Graceful no-op if storage is missing or throws.
 */
export function saveProgress(progress, storage) {
  if (!progress || !storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota / serialization errors
  }
}

/**
 * Record a level win. Returns updated progress plus summary.
 */
export function recordLevelWin(progress, levelId, starsEarned, coinsEarned) {
  const prevStars = progress.levelStars[levelId] || 0;
  const isFirstClear = prevStars === 0;

  let newStars = 0;
  if (isFirstClear) {
    newStars = Math.max(1, starsEarned);
  } else {
    newStars = Math.max(0, starsEarned - prevStars);
  }

  const coinsAdded = Math.max(0, coinsEarned | 0);

  const updated = {
    ...progress,
    stars: progress.stars + newStars,
    coins: progress.coins + coinsAdded,
    levelStars: {
      ...progress.levelStars,
      [levelId]: Math.max(prevStars, starsEarned)
    },
    highestUnlockedLevel: Math.max(progress.highestUnlockedLevel, levelId + 1),
    currentLevel: Math.max(progress.currentLevel, levelId + 1)
  };

  const levelUnlocked = !isFirstClear ? false : true;

  return { progress: updated, newStars, coinsAdded, levelUnlocked };
}

/**
 * Record a level loss. Decrements lives (min 0).
 */
export function recordLevelLoss(progress) {
  return {
    ...progress,
    lives: Math.max(0, progress.lives - 1)
  };
}

/**
 * Refill lives to max if coins allow. Returns updated progress.
 */
export function refillLives(progress, costCoins = 40) {
  if (progress.lives >= progress.maxLives) return progress;
  if (progress.coins < costCoins) return progress;

  return {
    ...progress,
    lives: progress.maxLives,
    coins: progress.coins - costCoins
  };
}

/**
 * Return the next 1–2 available tasks based on completed prerequisites.
 */
export function getAvailableTasks(progress) {
  const completed = new Set(progress.completedTasks);
  const sorted = [...RENOVATION_TASKS].sort((a, b) => a.order - b.order);

  const available = [];
  for (const task of sorted) {
    if (completed.has(task.id)) continue;
    // prerequisite is order-1
    const prereq = sorted.find((t) => t.order === task.order - 1);
    if (!prereq || completed.has(prereq.id)) {
      available.push(task);
      if (available.length >= 2) break;
    }
  }
  return available;
}

/**
 * Check whether a task can currently be completed.
 */
export function canCompleteTask(progress, taskId) {
  const task = getTask(taskId);
  if (!task) return false;
  if (progress.completedTasks.includes(taskId)) return false;

  // prerequisite must be completed
  const sorted = [...RENOVATION_TASKS].sort((a, b) => a.order - b.order);
  const prereq = sorted.find((t) => t.order === task.order - 1);
  if (prereq && !progress.completedTasks.includes(prereq.id)) return false;

  if (progress.stars < task.costStars) return false;

  return true;
}

/**
 * Complete a renovation task.
 */
export function completeTask(progress, taskId, styleId = null) {
  if (!canCompleteTask(progress, taskId)) {
    return { ok: false, reason: 'Taak is niet beschikbaar of onvoldoende sterren.', progress };
  }

  const task = getTask(taskId);

  // Validate style choice when granted
  let chosenStyle = null;
  if (task.grantsChoice) {
    if (styleId == null) {
      chosenStyle = 'doric_gold';
    } else {
      const style = getStyle(styleId);
      if (!style) {
        return { ok: false, reason: 'Ongeldige bouwstijl gekozen.', progress };
      }
      chosenStyle = styleId;
    }
  }

  let coinsAdded = task.rewardCoins;
  const completedTasks = [...progress.completedTasks, taskId];
  const landmarkStage = {
    ...progress.landmarkStage,
    [task.landmarkId]: task.stageGranted
  };
  const landmarkStyles = { ...progress.landmarkStyles };
  if (chosenStyle) landmarkStyles[task.landmarkId] = chosenStyle;

  // Check chapter completion bonus
  let chapterCompleted = false;
  const claimedChapters = [...progress.claimedChapters];
  const chapter = getChapter(task.chapter);
  if (chapter && !claimedChapters.includes(chapter.id)) {
    const allRestored = chapter.landmarkIds.every(
      (id) => landmarkStage[id] >= 2
    );
    if (allRestored) {
      claimedChapters.push(chapter.id);
      coinsAdded += chapter.rewardCoins;
      chapterCompleted = true;
    }
  }

  const updated = {
    ...progress,
    stars: progress.stars - task.costStars,
    coins: progress.coins + coinsAdded,
    completedTasks,
    landmarkStage,
    landmarkStyles,
    claimedChapters
  };

  return { ok: true, task, chapterCompleted, progress: updated };
}

/**
 * Allow free restyling of a restored landmark (stage >= 2).
 */
export function setLandmarkStyle(progress, landmarkId, styleId) {
  if ((progress.landmarkStage[landmarkId] || 0) < 2) {
    return { ok: false, reason: 'Landmerk is nog niet volledig hersteld.', progress };
  }
  const style = getStyle(styleId);
  if (!style) {
    return { ok: false, reason: 'Ongeldige bouwstijl.', progress };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      landmarkStyles: {
        ...progress.landmarkStyles,
        [landmarkId]: styleId
      }
    }
  };
}

/**
 * Buy a booster with coins.
 */
export function buyBooster(progress, boosterId) {
  const booster = getBooster(boosterId);
  if (!booster) return { ok: false, reason: 'Onbekende booster.', progress };
  if (progress.coins < booster.costCoins) {
    return { ok: false, reason: 'Niet genoeg Drachmen.', progress };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      coins: progress.coins - booster.costCoins,
      boosters: {
        ...progress.boosters,
        [boosterId]: (progress.boosters[boosterId] || 0) + 1
      }
    }
  };
}

/**
 * Consume one unit of a booster.
 */
export function consumeBooster(progress, boosterId) {
  const current = progress.boosters[boosterId] || 0;
  if (current <= 0) return { ok: false, reason: 'Geen boosters meer.', progress };

  return {
    ok: true,
    progress: {
      ...progress,
      boosters: {
        ...progress.boosters,
        [boosterId]: current - 1
      }
    }
  };
}

/**
 * Return sanctuary completion percentage (0..100 integer).
 */
export function getSanctuaryCompletionPct(progress) {
  const total = LANDMARKS.length; // 6
  let restored = 0;
  for (const lm of LANDMARKS) {
    if ((progress.landmarkStage[lm.id] || 0) >= 2) restored++;
  }
  return Math.round((restored / total) * 100);
}

/**
 * Claim the daily blessing once per 20 hours.
 */
export function claimDailyBlessing(progress, nowMs = Date.now()) {
  const last = progress.lastDailyClaim;
  if (last != null && nowMs - last < DAILY_BLESSING_COOLDOWN_MS) {
    return { ok: false, reason: 'Dagelijkse zegen is nog niet beschikbaar.', progress };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      coins: progress.coins + 75,
      boosters: {
        ...progress.boosters,
        hammer: (progress.boosters.hammer || 0) + 1
      },
      lastDailyClaim: nowMs
    }
  };
}

export function canBuildTempleStage(progress) {
  const nextStageNum = (progress.templeStage || 0) + 1;
  if (nextStageNum > 4) {
    return { ok: false, reason: 'Tempel is al volledig voltooid.', nextStage: null };
  }

  const nextStage = getTempleStage(nextStageNum);
  if (!nextStage) {
    return { ok: false, reason: 'Onbekende tempelstage.', nextStage: null };
  }

  if (progress.stars < nextStage.costStars) {
    return { ok: false, reason: 'Niet genoeg sterren.', nextStage };
  }

  return { ok: true, nextStage };
}

export function buildNextTempleStage(progress, styleId = null) {
  const check = canBuildTempleStage(progress);
  if (!check.ok) {
    return { ok: false, reason: check.reason, progress };
  }

  const nextStage = check.nextStage;
  
  let chosenStyle = progress.templeStyle || 'doric_gold';
  if (nextStage.grantsChoice) {
    if (styleId != null) {
      const style = getStyle(styleId);
      if (!style) {
        return { ok: false, reason: 'Ongeldige bouwstijl.', progress };
      }
      chosenStyle = styleId;
    } else {
      chosenStyle = 'doric_gold'; // default fallback
    }
  }

  const newTempleStage = (progress.templeStage || 0) + 1;
  
  const updatedLandmarkStage = { ...progress.landmarkStage };
  if (newTempleStage === 4) {
    updatedLandmarkStage.temple = 2;
  } else {
    updatedLandmarkStage.temple = Math.max(updatedLandmarkStage.temple || 0, 1);
  }

  const updatedLandmarkStyles = { ...progress.landmarkStyles };
  if (newTempleStage === 4) {
    updatedLandmarkStyles.temple = chosenStyle;
  }

  return {
    ok: true,
    stageBuilt: newTempleStage,
    progress: {
      ...progress,
      stars: progress.stars - nextStage.costStars,
      coins: progress.coins + nextStage.rewardCoins,
      templeStage: newTempleStage,
      templeStyle: chosenStyle,
      landmarkStage: updatedLandmarkStage,
      landmarkStyles: updatedLandmarkStyles
    }
  };
}

export function setTempleStyle(progress, styleId) {
  if ((progress.templeStage || 0) < 4) {
    return { ok: false, reason: 'Tempel is nog niet volledig.', progress };
  }

  const style = getStyle(styleId);
  if (!style) {
    return { ok: false, reason: 'Ongeldige bouwstijl.', progress };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      templeStyle: styleId,
      landmarkStyles: {
        ...progress.landmarkStyles,
        temple: styleId
      }
    }
  };
}

// ---------- Free-Choice Plot Placement & Multi-Stage Construction ----------

/**
 * Returns BUILDABLE_STRUCTURES not yet placed in progress.placements.
 * Optionally filtered by plotType ('water' or 'land').
 */
export function getUnplacedStructures(progress, plotType = null) {
  const placedIds = new Set(
    Object.values(progress.placements || {}).map((p) => p.structureId)
  );
  return BUILDABLE_STRUCTURES.filter((s) => {
    if (placedIds.has(s.id)) return false;
    if (plotType && s.plotType !== plotType) return false;
    return true;
  });
}

/**
 * Place a structure on a plot (Stage 1 foundation).
 * Validates plot/structure existence, type match, uniqueness, and star cost.
 */
export function placeStructureOnPlot(progress, plotId, structureId) {
  const plot = getPlot(plotId);
  if (!plot) return { ok: false, reason: 'Plot bestaat niet.', progress };

  const structure = getStructure(structureId);
  if (!structure) return { ok: false, reason: 'Structuur bestaat niet.', progress };

  if (plot.plotType !== structure.plotType) {
    return { ok: false, reason: 'Structuur past niet op dit type plot.', progress };
  }

  const placements = progress.placements || {};
  if (placements[plotId]) {
    return { ok: false, reason: 'Plot is al bezet.', progress };
  }

  // Check structure not already placed elsewhere
  for (const entry of Object.values(placements)) {
    if (entry.structureId === structureId) {
      return { ok: false, reason: 'Structuur is al geplaatst op een andere plek.', progress };
    }
  }

  const costStars = structure.stages[0].costStars;
  if (progress.stars < costStars) {
    return { ok: false, reason: 'Niet genoeg sterren.', progress };
  }

  const rewardCoins = structure.stages[0].rewardCoins;
  const newPlacements = {
    ...placements,
    [plotId]: { structureId, stage: 1, styleId: 'doric_gold' }
  };

  return {
    ok: true,
    plot,
    structure,
    stageBuilt: 1,
    progress: {
      ...progress,
      stars: progress.stars - costStars,
      coins: progress.coins + rewardCoins,
      placements: newPlacements
    }
  };
}

/**
 * Upgrade a placed structure to the next stage (1->2 or 2->3).
 */
export function upgradePlotStructure(progress, plotId, styleId = null) {
  const placements = progress.placements || {};
  const entry = placements[plotId];
  if (!entry) return { ok: false, reason: 'Geen structuur op deze plek.', progress };
  if (entry.stage >= 3) return { ok: false, reason: 'Structuur is al volledig voltooid.', progress };

  const structure = getStructure(entry.structureId);
  if (!structure) return { ok: false, reason: 'Structuur onbekend.', progress };

  const nextStageSpec = structure.stages[entry.stage]; // stages[1] for stage 2, stages[2] for stage 3
  if (!nextStageSpec) return { ok: false, reason: 'Volgende fase onbekend.', progress };

  if (progress.stars < nextStageSpec.costStars) {
    return { ok: false, reason: 'Niet genoeg sterren.', progress };
  }

  // Validate styleId if provided
  let chosenStyle = entry.styleId || 'doric_gold';
  if (styleId != null) {
    const style = getStyle(styleId);
    if (!style) return { ok: false, reason: 'Ongeldige bouwstijl.', progress };
    chosenStyle = styleId;
  }

  const plot = getPlot(plotId);
  const newPlacements = {
    ...placements,
    [plotId]: { structureId: entry.structureId, stage: entry.stage + 1, styleId: chosenStyle }
  };

  return {
    ok: true,
    plot,
    structure,
    stageBuilt: entry.stage + 1,
    progress: {
      ...progress,
      stars: progress.stars - nextStageSpec.costStars,
      coins: progress.coins + nextStageSpec.rewardCoins,
      placements: newPlacements
    }
  };
}

/**
 * Change the style of a completed (stage 3) structure.
 */
export function setPlotStyle(progress, plotId, styleId) {
  const placements = progress.placements || {};
  const entry = placements[plotId];
  if (!entry || entry.stage < 3) {
    return { ok: false, reason: 'Structuur is nog niet voltooid.', progress };
  }

  const style = getStyle(styleId);
  if (!style) return { ok: false, reason: 'Ongeldige bouwstijl.', progress };

  return {
    ok: true,
    progress: {
      ...progress,
      placements: {
        ...placements,
        [plotId]: { ...entry, styleId }
      }
    }
  };
}

/**
 * Move a placed structure from one plot to another (free relocation).
 */
export function movePlotStructure(progress, fromPlotId, toPlotId) {
  if (fromPlotId === toPlotId) {
    return { ok: false, reason: 'Van en naar dezelfde plek.', progress };
  }

  const placements = progress.placements || {};
  const entry = placements[fromPlotId];
  if (!entry) return { ok: false, reason: 'Geen structuur op bronplek.', progress };

  const toPlot = getPlot(toPlotId);
  if (!toPlot) return { ok: false, reason: 'Bestemming bestaat niet.', progress };

  if (placements[toPlotId]) {
    return { ok: false, reason: 'Bestemming is al bezet.', progress };
  }

  const fromPlot = getPlot(fromPlotId);
  if (!fromPlot) return { ok: false, reason: 'Bron bestaat niet.', progress };

  if (fromPlot.plotType !== toPlot.plotType) {
    return { ok: false, reason: 'Plottypen komen niet overeen.', progress };
  }

  const newPlacements = { ...placements };
  delete newPlacements[fromPlotId];
  newPlacements[toPlotId] = entry;

  return {
    ok: true,
    progress: {
      ...progress,
      placements: newPlacements
    }
  };
}

/**
 * Returns overall world build progress across all structures and stages.
 */
export function getSanctuaryWorldProgress(progress) {
  const totalStages = BUILDABLE_STRUCTURES.length * 3; // 27
  const placements = progress.placements || {};
  let builtStages = 0;
  for (const entry of Object.values(placements)) {
    builtStages += entry.stage; // stage is 1, 2, or 3
  }
  const placedCount = Object.keys(placements).length;
  const totalStructures = BUILDABLE_STRUCTURES.length;
  const pct = totalStages > 0 ? Math.round((builtStages / totalStages) * 100) : 0;

  return { builtStages, totalStages, pct, placedCount, totalStructures };
}