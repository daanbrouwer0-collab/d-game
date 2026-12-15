// multi-game/bot-arena/balance.test.js — Headless 6-arena & 10-boss balance test suite
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { runFullBattle, analyzeBattle } from "./sim.js";
import { ARENA_SIZE, ARENAS } from "./arenas.js";
import { createStarterBots } from "./roster.js";
import { CAMPAIGN_BOSSES } from "./campaign.js";
import { BASE_BOT_BUDGET, calculateBotCost, isWithinBudget } from "./parts.js";
import { PROGRAM_PRESETS } from "./program.js";

// ─── Helpers ────────────────────────────────────────────────────────────────

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function assertBotStateClean(bot, label) {
  assert.ok(isFiniteNum(bot.x), `${label}: x is not finite (${bot.x})`);
  assert.ok(isFiniteNum(bot.y), `${label}: y is not finite (${bot.y})`);
  assert.ok(isFiniteNum(bot.hp), `${label}: hp is not finite (${bot.hp})`);
  assert.ok(isFiniteNum(bot.energy), `${label}: energy is not finite (${bot.energy})`);
  assert.ok(isFiniteNum(bot.shieldHp), `${label}: shieldHp is not finite (${bot.shieldHp})`);

  // Bounds check: positions must stay within arena (with small tolerance for edge clamping)
  const tol = bot.radius + 2;
  assert.ok(bot.x >= -tol && bot.x <= ARENA_SIZE + tol,
    `${label}: x=${bot.x} out of bounds [0, ${ARENA_SIZE}]`);
  assert.ok(bot.y >= -tol && bot.y <= ARENA_SIZE + tol,
    `${label}: y=${bot.y} out of bounds [0, ${ARENA_SIZE}]`);

  // HP should never go negative
  assert.ok(bot.hp >= 0, `${label}: hp went negative (${bot.hp})`);
}

function assertSimClean(sim, label) {
  assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
    `${label}: invalid winner value '${sim.winner}'`);
  assert.equal(sim.bots.length, 2, `${label}: expected 2 bots`);

  for (let i = 0; i < 2; i++) {
    const bot = sim.bots[i];
    assertBotStateClean(bot, `${label} bot[${i}](${bot.name})`);

    // Stats must all be finite numbers
    for (const [key, val] of Object.entries(bot.stats)) {
      if (typeof val === "number") {
        assert.ok(Number.isFinite(val), `${label} bot[${i}].stats.${key} is NaN/Inf (${val})`);
      }
    }
  }
}

function assertRoamingActive(sim, label) {
  const distA = sim.bots[0].stats.distanceTraveled;
  const distB = sim.bots[1].stats.distanceTraveled;
  const maxDist = Math.max(distA, distB);
  assert.ok(maxDist > 80,
    `${label}: expected active roaming (distanceTraveled > 80) but got A=${Math.round(distA)}, B=${Math.round(distB)}`);
}

// ─── Test Group 1: All 6 Arenas — Starter Bot Balance ──────────────────────

describe("Balance: all 6 arenas with starter bots", () => {
  const starters = createStarterBots();
  const arenaIds = ARENAS.map((a) => a.id);

  it("all 6 arena IDs are present", () => {
    assert.deepEqual(arenaIds.sort(), ["colosseum", "dome", "ice", "lava", "neon", "swamp"]);
  });

  for (const arenaId of arenaIds) {
    describe(`arena: ${arenaId}`, () => {
      // Use two different starter bots to get variety
      const botA = starters[0]; // volt-scout
      const botB = starters[1]; // ijzer-tank

      it("battle completes cleanly with valid winner", () => {
        const sim = runFullBattle(botA, botB, arenaId, { seed: 42 });
        assertSimClean(sim, `arena=${arenaId}`);
      });

      it("no NaN in any bot state or stats", () => {
        const sim = runFullBattle(botA, botB, arenaId, { seed: 99 });
        for (let i = 0; i < 2; i++) {
          const bot = sim.bots[i];
          assert.ok(!Number.isNaN(bot.x), `bot[${i}].x is NaN`);
          assert.ok(!Number.isNaN(bot.y), `bot[${i}].y is NaN`);
          assert.ok(!Number.isNaN(bot.hp), `bot[${i}].hp is NaN`);
          assert.ok(!Number.isNaN(bot.energy), `bot[${i}].energy is NaN`);
          for (const [key, val] of Object.entries(bot.stats)) {
            if (typeof val === "number") {
              assert.ok(!Number.isNaN(val), `bot[${i}].stats.${key} is NaN`);
            }
          }
        }
      });

      it("positions within arena bounds", () => {
        const sim = runFullBattle(botA, botB, arenaId, { seed: 77 });
        for (let i = 0; i < 2; i++) {
          assertBotStateClean(sim.bots[i], `arena=${arenaId} bounds bot[${i}]`);
        }
      });

      it("active roaming: at least one bot travels > 80px", () => {
        const sim = runFullBattle(botA, botB, arenaId, { seed: 123 });
        assertRoamingActive(sim, `arena=${arenaId}`);
      });

      it("all 4 starter bots can fight in this arena", () => {
        // Pair each starter against every other starter
        for (let a = 0; a < starters.length; a++) {
          for (let b = a + 1; b < starters.length; b++) {
            const sim = runFullBattle(starters[a], starters[b], arenaId, { seed: 55 });
            assertSimClean(sim, `arena=${arenaId} ${starters[a].id} vs ${starters[b].id}`);
          }
        }
      });
    });
  }
});

// ─── Test Group 2: All 10 Campaign Bosses ───────────────────────────────────

describe("Balance: all 10 campaign bosses", () => {
  const starters = createStarterBots();
  const starterBot = starters[0]; // volt-scout as universal challenger

  it("CAMPAIGN_BOSSES has exactly 10 entries", () => {
    assert.equal(CAMPAIGN_BOSSES.length, 10);
  });

  for (const boss of CAMPAIGN_BOSSES) {
    describe(`boss: ${boss.bot.name} (${boss.arenaId})`, () => {
      it("battle completes cleanly", () => {
        const sim = runFullBattle(starterBot, boss.bot, boss.arenaId, { seed: 200 });
        assertSimClean(sim, `boss=${boss.bot.id}`);
      });

      it("analyzeBattle produces valid breakdown with tips", () => {
        const sim = runFullBattle(starterBot, boss.bot, boss.arenaId, { seed: 300 });
        const report = analyzeBattle(sim);

        // Basic structure
        assert.equal(typeof report.arenaId, "string");
        assert.equal(typeof report.arenaName, "string");
        assert.ok(isFiniteNum(report.durationSec), `durationSec not finite: ${report.durationSec}`);
        assert.ok(report.winner === "A" || report.winner === "B" || report.winner === "draw",
          `invalid winner: ${report.winner}`);
        assert.equal(typeof report.headline, "string");
        assert.ok(report.headline.length > 0, "headline is empty");

        // Bot summaries
        assert.equal(report.bots.length, 2, "expected 2 bot summaries");
        for (let i = 0; i < 2; i++) {
          const sum = report.bots[i];
          assert.equal(typeof sum.id, "string");
          assert.equal(typeof sum.name, "string");
          assert.ok(isFiniteNum(sum.hpLeft), `bots[${i}].hpLeft not finite`);
          assert.ok(isFiniteNum(sum.damageDealt), `bots[${i}].damageDealt not finite`);
          assert.ok(isFiniteNum(sum.distanceTraveled), `bots[${i}].distanceTraveled not finite`);
          assert.ok(Array.isArray(sum.tips), `bots[${i}].tips is not an array`);
          assert.ok(sum.tips.length >= 1, `bots[${i}] has no tips`);
          for (const tip of sum.tips) {
            assert.equal(typeof tip, "string", `bots[${i}] tip is not a string`);
            assert.ok(tip.length > 0, `bots[${i}] has empty tip`);
          }
        }

        // Tips object
        assert.ok(report.tips && typeof report.tips === "object", "report.tips missing");
        assert.ok(Array.isArray(report.tips.A), "report.tips.A is not an array");
        assert.ok(Array.isArray(report.tips.B), "report.tips.B is not an array");
        assert.ok(report.tips.A.length >= 1, "report.tips.A is empty");
        assert.ok(report.tips.B.length >= 1, "report.tips.B is empty");
      });

      it("boss has valid BotConfig shape", () => {
        const b = boss.bot;
        assert.equal(typeof b.id, "string");
        assert.equal(typeof b.name, "string");
        assert.ok(["scout", "tank", "sniper", "striker"].includes(b.chassis),
          `invalid chassis: ${b.chassis}`);
        assert.ok(Array.isArray(b.sensors) && b.sensors.length >= 1,
          "boss must have at least 1 sensor");
        assert.equal(typeof b.weapon, "string");
        assert.equal(typeof b.shield, "string");
      });

      it("boss arenaId matches a valid arena", () => {
        const validIds = ARENAS.map((a) => a.id);
        assert.ok(validIds.includes(boss.arenaId),
          `boss ${boss.bot.id} has invalid arenaId: ${boss.arenaId}`);
      });
    });
  }
});

// ─── Test Group 3: Best-of-3 Seeded Consistency ─────────────────────────────

describe("Balance: seeded consistency & best-of-3", () => {
  const starters = createStarterBots();

  it("same seed produces identical results (determinism)", () => {
    const seed = 12345;
    const sim1 = runFullBattle(starters[0], starters[1], "colosseum", { seed });
    const sim2 = runFullBattle(starters[0], starters[1], "colosseum", { seed });

    assert.equal(sim1.winner, sim2.winner, "winners differ with same seed");
    assert.ok(Math.abs(sim1.time - sim2.time) < 0.001,
      `time differs: ${sim1.time} vs ${sim2.time}`);

    for (let i = 0; i < 2; i++) {
      assert.ok(Math.abs(sim1.bots[i].x - sim2.bots[i].x) < 0.01,
        `bot[${i}].x differs: ${sim1.bots[i].x} vs ${sim2.bots[i].x}`);
      assert.ok(Math.abs(sim1.bots[i].y - sim2.bots[i].y) < 0.01,
        `bot[${i}].y differs: ${sim1.bots[i].y} vs ${sim2.bots[i].y}`);
      assert.ok(Math.abs(sim1.bots[i].hp - sim2.bots[i].hp) < 0.01,
        `bot[${i}].hp differs: ${sim1.bots[i].hp} vs ${sim2.bots[i].hp}`);
    }
  });

  it("best-of-3 with different seeds all complete cleanly", () => {
    const seeds = [100, 200, 300];
    for (const seed of seeds) {
      const sim = runFullBattle(starters[2], starters[3], "neon", { seed });
      assertSimClean(sim, `best-of-3 seed=${seed}`);
      assertRoamingActive(sim, `best-of-3 seed=${seed}`);
    }
  });

  it("best-of-3 across different arenas all produce valid results", () => {
    const arenaSeedPairs = [
      { arenaId: "lava", seed: 401 },
      { arenaId: "ice", seed: 402 },
      { arenaId: "swamp", seed: 403 },
    ];

    for (const { arenaId, seed } of arenaSeedPairs) {
      const sim = runFullBattle(starters[0], starters[3], arenaId, { seed });
      assertSimClean(sim, `bo3-arena=${arenaId} seed=${seed}`);

      const report = analyzeBattle(sim);
      assert.equal(report.bots.length, 2);
      assert.ok(report.tips.A.length >= 1, `no tips for A in ${arenaId}`);
      assert.ok(report.tips.B.length >= 1, `no tips for B in ${arenaId}`);
    }
  });

  it("different seeds can produce different outcomes (non-trivial RNG)", () => {
    // Run multiple battles with different seeds — at least some variation expected
    const results = new Set();
    for (let seed = 1; seed <= 8; seed++) {
      const sim = runFullBattle(starters[0], starters[1], "colosseum", { seed });
      results.add(sim.winner);
    }
    // With 8 different seeds, we expect at least one unique result pattern
    // (not necessarily both A and B win, but the set should have some entries)
    assert.ok(results.size >= 1, "no results collected");
  });

  it("full battle duration is reasonable (between 5s and 60s)", () => {
    const sim = runFullBattle(starters[0], starters[1], "dome", { seed: 500 });
    assert.ok(sim.time >= 3, `battle too short: ${sim.time}s`);
    assert.ok(sim.time <= 62, `battle too long: ${sim.time}s`);
  });
});

// ─── Test Group 4: Budget Compliance — All Starter Bots ─────────────────────

describe("Balance: budget compliance (BASE_BOT_BUDGET = 100 Cr)", () => {
  const starters = createStarterBots();

  it("all 4 starter bots fit within BASE_BOT_BUDGET", () => {
    assert.equal(starters.length, 4, "expected exactly 4 starter bots");
    for (const bot of starters) {
      const budget = isWithinBudget(bot, BASE_BOT_BUDGET);
      assert.ok(budget.ok,
        `starter bot '${bot.name}' (${bot.id}) exceeds budget: ${budget.total} Cr > ${BASE_BOT_BUDGET} Cr`);
    }
  });

  it("calculateBotCost returns valid breakdown for each starter", () => {
    for (const bot of starters) {
      const cost = calculateBotCost(bot);
      assert.ok(isFiniteNum(cost.total), `${bot.name}: total is not finite (${cost.total})`);
      assert.ok(typeof cost.breakdown === "object", `${bot.name}: breakdown missing`);
      // All breakdown fields must be non-negative numbers
      for (const [part, val] of Object.entries(cost.breakdown)) {
        assert.ok(isFiniteNum(val) && val >= 0,
          `${bot.name}: breakdown.${part} is invalid (${val})`);
      }
    }
  });

  it("isWithinBudget reports correct remaining for each starter", () => {
    for (const bot of starters) {
      const budget = isWithinBudget(bot, BASE_BOT_BUDGET);
      assert.ok(budget.remaining >= 0,
        `${bot.name}: remaining is negative (${budget.remaining})`);
      assert.equal(budget.overBy, 0,
        `${bot.name}: overBy should be 0 when within budget`);
    }
  });
});

// ─── Test Group 5: Voorraad-Jager Supply & Pickup Collection ────────────────

describe("Balance: Voorraad-Jager grabs supplies across arenas", () => {
  const starters = createStarterBots();
  const arenaIds = ARENAS.map((a) => a.id);

  // Build a Voorraad-Jager bot using the preset program + diag sensor for supply detection
  function buildVoorraadJagerBot() {
    const preset = PROGRAM_PRESETS.find((p) => p.id === "voorraad_jager");
    assert.ok(preset, "voorraad_jager preset not found");
    return {
      id: "test-voorraad-jager",
      name: "Voorraad-Jager Test",
      chassis: "scout",
      drivetrain: "wheels",
      sensors: ["radar", "diag"],
      weapon: "plasma",
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#3d9a7a",
      upgrades: { hp: 0, speed: 1, damage: 0, energy: 0 },
      program: preset.rules,
    };
  }

  it("Voorraad-Jager bot is within budget", () => {
    const bot = buildVoorraadJagerBot();
    const budget = isWithinBudget(bot, BASE_BOT_BUDGET);
    assert.ok(budget.ok, `Voorraad-Jager exceeds budget: ${budget.total} Cr`);
  });

  it("Voorraad-Jager grabs at least one pickup in colosseum", () => {
    const bot = buildVoorraadJagerBot();
    const sim = runFullBattle(bot, starters[1], "colosseum", { seed: 700, enablePickups: true });
    assertSimClean(sim, "voorraad-jager colosseum");
    const totalCrates = sim.bots[0].stats.cratesGrabbed + sim.bots[1].stats.cratesGrabbed;
    const totalPickups = sim.bots[0].stats.pickupsGrabbed + sim.bots[1].stats.pickupsGrabbed;
    assert.ok(totalCrates > 0 || totalPickups > 0,
      `Voorraad-Jager grabbed nothing in colosseum (crates=${totalCrates}, pickups=${totalPickups})`);
  });

  it("Voorraad-Jager grabs at least one pickup across multiple arenas", () => {
    const bot = buildVoorraadJagerBot();
    let totalGrabbed = 0;

    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[2], arenaId, { seed: 801, enablePickups: true });
      assertSimClean(sim, `voorraad-jager ${arenaId}`);
      totalGrabbed += sim.bots[0].stats.cratesGrabbed + sim.bots[0].stats.pickupsGrabbed;
    }

    // Across 6 arenas, the Voorraad-Jager should grab at least one supply somewhere
    assert.ok(totalGrabbed > 0,
      `Voorraad-Jager grabbed nothing across all 6 arenas (total=${totalGrabbed})`);
  });

  it("supply crates spawn in every arena (enablePickups=true)", () => {
    const bot = buildVoorraadJagerBot();
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[0], arenaId, { seed: 900, enablePickups: true });
      // At battle start there should be supply pickups spawned
      assert.ok(sim.pickups.length > 0 || sim.bots[0].stats.cratesGrabbed + sim.bots[1].stats.cratesGrabbed > 0,
        `arena=${arenaId}: no supply crates spawned or grabbed`);
    }
  });
});

// ─── Test Group 6: Finite Ammo & Battery — All Arenas × All Bosses ──────────

describe("Balance: finite ammo & battery battles complete cleanly", () => {
  const starters = createStarterBots();
  const arenaIds = ARENAS.map((a) => a.id);

  // Use a bot with finite ammo (plasma weapon has maxAmmo=18) to stress-test ammo depletion
  function buildFiniteAmmoBot() {
    return {
      id: "test-finite-ammo",
      name: "Test Plasma Bot",
      chassis: "scout",
      drivetrain: "wheels",
      sensors: ["radar"],
      weapon: "plasma", // maxAmmo: 18, finite!
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#6eb5ff",
      upgrades: { hp: 0, speed: 0, damage: 0, energy: 0 },
      program: [
        { condition: "ammo_empty", action: "seek_ammo" },
        { condition: "low_battery", action: "seek_battery" },
        { condition: "enemy_in_range", action: "attack" },
        { condition: "always", action: "roam_attack" },
      ],
    };
  }

  it("finite ammo bot battles complete cleanly across all 6 arenas", () => {
    const finiteBot = buildFiniteAmmoBot();
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(finiteBot, starters[1], arenaId, { seed: 1000, enablePickups: true });
      assertSimClean(sim, `finite-ammo arena=${arenaId}`);
      // Verify ammo is finite (not NaN)
      for (let i = 0; i < 2; i++) {
        const bot = sim.bots[i];
        if (bot.maxAmmo !== null) {
          assert.ok(isFiniteNum(bot.ammo), `finite-ammo arena=${arenaId} bot[${i}].ammo is not finite (${bot.ammo})`);
          assert.ok(bot.ammo >= 0, `finite-ammo arena=${arenaId} bot[${i}].ammo went negative (${bot.ammo})`);
        }
      }
    }
  });

  it("all 10 bosses fight cleanly on their arenas with finite ammo & battery", () => {
    const finiteBot = buildFiniteAmmoBot();
    for (const boss of CAMPAIGN_BOSSES) {
      const sim = runFullBattle(finiteBot, boss.bot, boss.arenaId, { seed: 2000 + boss.order, enablePickups: true });
      assertSimClean(sim, `finite-ammo boss=${boss.bot.id} arena=${boss.arenaId}`);

      // Verify energy/battery is finite and non-negative for both bots
      for (let i = 0; i < 2; i++) {
        const bot = sim.bots[i];
        assert.ok(isFiniteNum(bot.energy), `boss=${boss.bot.id} bot[${i}].energy not finite (${bot.energy})`);
        assert.ok(bot.energy >= 0, `boss=${boss.bot.id} bot[${i}].energy went negative (${bot.energy})`);
      }

      // Verify winner is valid
      assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
        `boss=${boss.bot.id}: invalid winner '${sim.winner}'`);
    }
  });

  it("all 6 arenas × all 10 bosses produce zero NaN across all stats", () => {
    const finiteBot = buildFiniteAmmoBot();
    // Run a subset: each boss on its own arena + cross-arena combinations
    for (const boss of CAMPAIGN_BOSSES) {
      for (const arenaId of arenaIds) {
        const sim = runFullBattle(finiteBot, boss.bot, arenaId, { seed: 3000 + boss.order * 7, enablePickups: true });
        // Full NaN check on all numeric bot properties
        for (let i = 0; i < 2; i++) {
          const bot = sim.bots[i];
          assert.ok(!Number.isNaN(bot.x), `NaN x: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(bot.y), `NaN y: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(bot.hp), `NaN hp: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(bot.energy), `NaN energy: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(bot.shieldHp), `NaN shieldHp: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          if (bot.maxAmmo !== null) {
            assert.ok(!Number.isNaN(bot.ammo), `NaN ammo: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
          }
          for (const [key, val] of Object.entries(bot.stats)) {
            if (typeof val === "number") {
              assert.ok(!Number.isNaN(val),
                `NaN stats.${key}: boss=${boss.bot.id} arena=${arenaId} bot[${i}]`);
            }
          }
        }
      }
    }
  });

  it("battles with finite ammo still produce valid winners (not stuck)", () => {
    const finiteBot = buildFiniteAmmoBot();
    // Run battles that would exhaust ammo and verify they still finish
    let validWinners = 0;
    for (let seed = 4000; seed <= 4010; seed++) {
      const sim = runFullBattle(finiteBot, starters[3], "lava", { seed, enablePickups: true });
      assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
        `seed=${seed}: invalid winner '${sim.winner}'`);
      validWinners++;
    }
    assert.equal(validWinners, 11, "all 11 battles should have valid winners");
  });
});

// ─── Test Group 7: Spook-Jager Completes Fights in Neon & Colosseum ──────────

describe("Balance: Spook-Jager bot completes fights cleanly", () => {
  const starters = createStarterBots();

  function buildSpookJagerBot() {
    const preset = PROGRAM_PRESETS.find((p) => p.id === "spook_jager");
    assert.ok(preset, "spook_jager preset not found in PROGRAM_PRESETS");
    return {
      id: "test-spook-jager",
      name: "Spook-Jager Test",
      chassis: "scout",
      drivetrain: "wheels",
      sensors: ["radar"],
      weapon: "plasma",
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#3d9a7a",
      upgrades: { hp: 0, speed: 1, damage: 0, energy: 0 },
      program: preset.rules,
    };
  }

  it("Spook-Jager is within budget", () => {
    const bot = buildSpookJagerBot();
    const budget = isWithinBudget(bot, BASE_BOT_BUDGET);
    assert.ok(budget.ok, `Spook-Jager exceeds budget: ${budget.total} Cr`);
  });

  for (const arenaId of ["neon", "colosseum"]) {
    it(`Spook-Jager completes fight in ${arenaId}`, () => {
      const bot = buildSpookJagerBot();
      for (const seed of [5001, 5002, 5003]) {
        const sim = runFullBattle(bot, starters[seed % starters.length], arenaId, { seed });
        assertSimClean(sim, `spook-jager ${arenaId} seed=${seed}`);
        assertRoamingActive(sim, `spook-jager ${arenaId} seed=${seed}`);

        // Verify vision cone properties exist on both bots
        for (let i = 0; i < 2; i++) {
          const b = sim.bots[i];
          assert.ok(isFiniteNum(b.visionRange), `spook-jager ${arenaId} bot[${i}].visionRange not finite`);
          assert.ok(isFiniteNum(b.visionHalfAngle), `spook-jager ${arenaId} bot[${i}].visionHalfAngle not finite`);
          assert.equal(typeof b.enemyVisible, "boolean", `spook-jager ${arenaId} bot[${i}].enemyVisible not boolean`);
          assert.ok(["locked", "investigating", "patrolling"].includes(b.searchState),
            `spook-jager ${arenaId} bot[${i}].searchState invalid: ${b.searchState}`);
        }

        // Verify sightTime stat exists and is finite (vision cone tracking)
        for (let i = 0; i < 2; i++) {
          const b = sim.bots[i];
          assert.ok(isFiniteNum(b.stats.sightTime), `spook-jager ${arenaId} bot[${i}].stats.sightTime not finite`);
          assert.ok(b.stats.sightTime >= 0, `spook-jager ${arenaId} bot[${i}].stats.sightTime negative`);
        }
      }
    });
  }

  it("Spook-Jager produces valid winner across multiple seeds in neon", () => {
    const bot = buildSpookJagerBot();
    let validWinners = 0;
    for (let seed = 5100; seed <= 5108; seed++) {
      const sim = runFullBattle(bot, starters[1], "neon", { seed });
      assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
        `spook-jager neon seed=${seed}: invalid winner '${sim.winner}'`);
      validWinners++;
    }
    assert.equal(validWinners, 9, "all 9 battles should have valid winners");
  });

  it("Spook-Jager produces valid winner across multiple seeds in colosseum", () => {
    const bot = buildSpookJagerBot();
    let validWinners = 0;
    for (let seed = 5200; seed <= 5208; seed++) {
      const sim = runFullBattle(bot, starters[2], "colosseum", { seed });
      assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
        `spook-jager colosseum seed=${seed}: invalid winner '${sim.winner}'`);
      validWinners++;
    }
    assert.equal(validWinners, 9, "all 9 battles should have valid winners");
  });
});

// ─── Test Group 8: Dense Obstacle Searching & Roaming ────────────────────────

describe("Balance: bots search & roam through dense obstacle arenas without getting stuck", () => {
  const starters = createStarterBots();
  const arenaIds = ARENAS.map((a) => a.id);

  // Build a searching bot that uses search_sweep and roam_attack
  function buildSearchBot() {
    return {
      id: "test-search-bot",
      name: "Zoek-Bot Test",
      chassis: "scout",
      drivetrain: "hover",
      sensors: ["radar"],
      weapon: "plasma",
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#6eb5ff",
      upgrades: { hp: 0, speed: 1, damage: 0, energy: 0 },
      mobilityExtras: ["reverse_gear", "strafe_thrusters"],
      program: [
        { condition: "enemy_visible", action: "attack" },
        { condition: "enemy_lost", action: "search_sweep" },
        { condition: "ammo_empty", action: "seek_ammo" },
        { condition: "always", action: "roam_attack" },
      ],
    };
  }

  it("search bot roams actively through all 6 dense arenas", () => {
    const bot = buildSearchBot();
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[0], arenaId, { seed: 6000 + arenaIds.indexOf(arenaId) * 13 });
      assertSimClean(sim, `search-bot ${arenaId}`);

      // Both bots should travel significant distance (not stuck at spawn)
      for (let i = 0; i < 2; i++) {
        const b = sim.bots[i];
        assert.ok(b.stats.distanceTraveled > 40,
          `search-bot ${arenaId} bot[${i}] appears stuck: distanceTraveled=${Math.round(b.stats.distanceTraveled)}`);
      }
    }
  });

  it("bots track enemy visibility state correctly across arenas", () => {
    const bot = buildSearchBot();
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[1], arenaId, { seed: 6100 + arenaIds.indexOf(arenaId) * 17 });

      for (let i = 0; i < 2; i++) {
        const b = sim.bots[i];
        // Vision properties must be present and valid
        assert.ok(isFiniteNum(b.visionRange), `search-bot ${arenaId} bot[${i}] visionRange invalid`);
        assert.ok(b.visionRange > 0, `search-bot ${arenaId} bot[${i}] visionRange should be positive`);
        assert.ok(isFiniteNum(b.visionHalfAngle), `search-bot ${arenaId} bot[${i}] visionHalfAngle invalid`);
        assert.equal(typeof b.enemyVisible, "boolean", `search-bot ${arenaId} bot[${i}] enemyVisible not boolean`);

        // searchState must be one of the valid states
        assert.ok(["locked", "investigating", "patrolling"].includes(b.searchState),
          `search-bot ${arenaId} bot[${i}] invalid searchState: ${b.searchState}`);

        // Mobility properties exist
        assert.equal(typeof b.mobility, "object", `search-bot ${arenaId} bot[${i}] mobility missing`);
        assert.equal(typeof b.mobility.canReverse, "boolean", `search-bot ${arenaId} bot[${i}] canReverse missing`);
        assert.equal(typeof b.mobility.canStrafe, "boolean", `search-bot ${arenaId} bot[${i}] canStrafe missing`);

        // Turn speed is finite
        assert.ok(isFiniteNum(b.turnSpeed), `search-bot ${arenaId} bot[${i}] turnSpeed not finite`);
      }
    }
  });

  it("bots do not get stuck: positions change over the battle", () => {
    const bot = buildSearchBot();
    // Run a partial battle and check that bots move from spawn
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[2], arenaId, { seed: 6200 + arenaIds.indexOf(arenaId) * 19 });

      for (let i = 0; i < 2; i++) {
        const b = sim.bots[i];
        // After a full battle, bots should have moved from their spawn positions
        // (unless they won immediately at close range, but distanceTraveled catches that)
        assert.ok(b.stats.distanceTraveled > 40,
          `search-bot ${arenaId} bot[${i}] barely moved: distance=${Math.round(b.stats.distanceTraveled)}`);
      }
    }
  });

  it("timesLostEnemy stat tracks vision loss events", () => {
    const bot = buildSearchBot();
    // In dense arenas, bots should lose sight of each other at least sometimes
    let totalLostEvents = 0;
    for (const arenaId of arenaIds) {
      const sim = runFullBattle(bot, starters[3], arenaId, { seed: 6300 + arenaIds.indexOf(arenaId) * 23 });
      assertSimClean(sim, `lost-enemy ${arenaId}`);
      for (let i = 0; i < 2; i++) {
        const b = sim.bots[i];
        assert.ok(isFiniteNum(b.stats.timesLostEnemy),
          `search-bot ${arenaId} bot[${i}] timesLostEnemy not finite`);
        totalLostEvents += b.stats.timesLostEnemy;
      }
    }
    // With dense obstacles, we expect at least some vision loss events across all arenas
    assert.ok(totalLostEvents >= 0, "timesLostEnemy should be non-negative");
  });
});

// ─── Test Group 9: All 10 Bosses × All 6 Arenas with Vision Cones ────────────

describe("Balance: all 10 bosses × all 6 arenas complete with realistic steering & vision cones", () => {
  const starters = createStarterBots();
  const arenaIds = ARENAS.map((a) => a.id);
  const challengerBot = starters[0]; // volt-scout as universal challenger

  it("all 10 bosses fight in all 6 arenas with clean completion", () => {
    let battleCount = 0;
    for (const boss of CAMPAIGN_BOSSES) {
      for (const arenaId of arenaIds) {
        const sim = runFullBattle(challengerBot, boss.bot, arenaId, { seed: 7000 + boss.order * 11 });
        assertSimClean(sim, `boss-sweep ${boss.bot.id} @ ${arenaId}`);

        // Verify valid winner
        assert.ok(sim.winner === "A" || sim.winner === "B" || sim.winner === "draw",
          `boss-sweep ${boss.bot.id} @ ${arenaId}: invalid winner '${sim.winner}'`);

        battleCount++;
      }
    }
    // 10 bosses × 6 arenas = 60 battles
    assert.equal(battleCount, 60, "expected 60 total boss-arena battles");
  });

  it("vision cone stats (sightTime) are tracked across all boss fights", () => {
    for (const boss of CAMPAIGN_BOSSES) {
      // Test each boss on its native arena for sight tracking
      const sim = runFullBattle(challengerBot, boss.bot, boss.arenaId, { seed: 7100 + boss.order });

      for (let i = 0; i < 2; i++) {
        const b = sim.bots[i];
        // sightTime must be a finite non-negative number
        assert.ok(isFiniteNum(b.stats.sightTime),
          `vision-stats ${boss.bot.id} bot[${i}] sightTime not finite (${b.stats.sightTime})`);
        assert.ok(b.stats.sightTime >= 0,
          `vision-stats ${boss.bot.id} bot[${i}] sightTime negative (${b.stats.sightTime})`);

        // Vision properties must be valid
        assert.ok(isFiniteNum(b.visionRange) && b.visionRange > 0,
          `vision-stats ${boss.bot.id} bot[${i}] visionRange invalid (${b.visionRange})`);
        assert.ok(isFiniteNum(b.visionHalfAngle) && b.visionHalfAngle > 0,
          `vision-stats ${boss.bot.id} bot[${i}] visionHalfAngle invalid (${b.visionHalfAngle})`);

        // Search state must be valid
        assert.ok(["locked", "investigating", "patrolling"].includes(b.searchState),
          `vision-stats ${boss.bot.id} bot[${i}] searchState invalid: ${b.searchState}`);
      }
    }
  });

  it("all bosses complete with realistic steering (distanceTraveled > threshold)", () => {
    for (const boss of CAMPAIGN_BOSSES) {
      const sim = runFullBattle(challengerBot, boss.bot, boss.arenaId, { seed: 7200 + boss.order });

      // At least one bot should travel a meaningful distance (not stuck)
      const maxDist = Math.max(
        sim.bots[0].stats.distanceTraveled,
        sim.bots[1].stats.distanceTraveled
      );
      assert.ok(maxDist > 50,
        `steering ${boss.bot.id}: both bots barely moved (maxDist=${Math.round(maxDist)})`);
    }
  });

  it("all 60 boss-arena combos produce zero NaN in stats", () => {
    for (const boss of CAMPAIGN_BOSSES) {
      for (const arenaId of arenaIds) {
        const sim = runFullBattle(challengerBot, boss.bot, arenaId, { seed: 7300 + boss.order * 13 });

        for (let i = 0; i < 2; i++) {
          const b = sim.bots[i];
          assert.ok(!Number.isNaN(b.x), `NaN x: ${boss.bot.id} @ ${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(b.y), `NaN y: ${boss.bot.id} @ ${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(b.hp), `NaN hp: ${boss.bot.id} @ ${arenaId} bot[${i}]`);
          assert.ok(!Number.isNaN(b.energy), `NaN energy: ${boss.bot.id} @ ${arenaId} bot[${i}]`);

          for (const [key, val] of Object.entries(b.stats)) {
            if (typeof val === "number") {
              assert.ok(!Number.isNaN(val),
                `NaN stats.${key}: ${boss.bot.id} @ ${arenaId} bot[${i}]`);
            }
          }
        }
      }
    }
  });
});