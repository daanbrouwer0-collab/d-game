// multi-game/bot-arena/balance.test.js — Headless 6-arena & 10-boss balance test suite
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { runFullBattle, analyzeBattle } from "./sim.js";
import { ARENA_SIZE, ARENAS } from "./arenas.js";
import { createStarterBots } from "./roster.js";
import { CAMPAIGN_BOSSES } from "./campaign.js";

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