import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearAllGamesMemory,
  clearGameMemory,
  getGameMemoryKeys,
  getGameMemorySummary,
  listGamesMemory,
} from "./game-memory.js";
import { GAMES } from "./catalog.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
  };
}

describe("game-memory", () => {
  it("lists memory summaries for all games in catalog", () => {
    const store = createMemoryStorage({
      olympos_scapes_v1: JSON.stringify({ level: 5, stars: 12 }),
    });
    const list = listGamesMemory(store);
    assert.equal(list.length, GAMES.length);
    const olympos = list.find((item) => item.game.id === "olympos-scapes");
    assert.ok(olympos);
    assert.equal(olympos.hasData, true);
    assert.equal(olympos.keyCount, 1);
    assert.ok(olympos.totalBytes > 20);
  });

  it("clears only Olympos Scapes without affecting other games or profile", () => {
    const store = createMemoryStorage({
      olympos_scapes_v1: JSON.stringify({ level: 12, stars: 40 }),
      "dgame.bot-arena.campaign.v1": JSON.stringify({ boss: 4 }),
      "dgame.bot-arena.roster.v1": JSON.stringify([{ name: "Volt" }]),
      "game:NeonRacer:sessions": JSON.stringify([{ best: 42 }]),
      "dgame.displayName": "Daan",
    });

    const result = clearGameMemory("olympos-scapes", store);
    assert.equal(result.removedKeys, 1);
    assert.equal(store.getItem("olympos_scapes_v1"), null);
    assert.equal(getGameMemorySummary("olympos-scapes", store).hasData, false);

    // Other games and profile remain untouched
    assert.ok(store.getItem("dgame.bot-arena.campaign.v1"));
    assert.ok(store.getItem("dgame.bot-arena.roster.v1"));
    assert.ok(store.getItem("game:NeonRacer:sessions"));
    assert.equal(store.getItem("dgame.displayName"), "Daan");
  });

  it("clears multi-key games (Bot Arena, Neon Racer, RobotRun, Memory Duel)", () => {
    const store = createMemoryStorage({
      "dgame.bot-arena.campaign.v1": "{}",
      "dgame.bot-arena.roster.v1": "[]",
      "game:NeonRacer:sessions": "[]",
      racing_track_settings: "{}",
      "dgame-robotrun-sessions": "[]",
      "dgame-robotrun-players": "[]",
      "dgame.memory-duel.best.small": "12",
      "dgame.memory-duel.best.large": "24",
    });

    assert.equal(clearGameMemory("bot-arena", store).removedKeys, 2);
    assert.equal(clearGameMemory("neon-racer", store).removedKeys, 2);
    assert.equal(clearGameMemory("robotrun", store).removedKeys, 2);
    assert.equal(clearGameMemory("memory-duel", store).removedKeys, 2);
    assert.equal(store.length, 0);
  });

  it("removes matching game event-logs and recent rooms without touching others", () => {
    const store = createMemoryStorage({
      "dgame.eventLogs": JSON.stringify({
        "tic-tac-toe:ABCD": { savedAt: 1, log: [] },
        "ganzenbord:EFGH": { savedAt: 2, log: [] },
      }),
      "dgame.rooms.recent": JSON.stringify([
        { gameId: "tic-tac-toe", code: "ABCD" },
        { gameId: "ganzenbord", code: "EFGH" },
      ]),
      "dgame.ttt.mark.ABCD": "X",
    });

    const summary = getGameMemorySummary("tic-tac-toe", store);
    assert.equal(summary.keyCount, 1);
    assert.equal(summary.eventLogCount, 1);
    assert.equal(summary.recentRoomCount, 1);

    const res = clearGameMemory("tic-tac-toe", store);
    assert.equal(res.removedKeys, 1);
    assert.equal(res.removedLogs, 1);
    assert.equal(res.removedRooms, 1);

    const remainingLogs = JSON.parse(store.getItem("dgame.eventLogs"));
    assert.deepEqual(Object.keys(remainingLogs), ["ganzenbord:EFGH"]);
    const remainingRooms = JSON.parse(store.getItem("dgame.rooms.recent"));
    assert.equal(remainingRooms.length, 1);
    assert.equal(remainingRooms[0].gameId, "ganzenbord");
  });

  it("clearAllGamesMemory wipes all game keys while preserving profile", () => {
    const store = createMemoryStorage({
      olympos_scapes_v1: "{}",
      "game:DTowerDefense:sessions": "[]",
      "dgame.displayName": "Speler 1",
    });
    clearAllGamesMemory(store);
    assert.deepEqual(getGameMemoryKeys("olympos-scapes", store), []);
    assert.deepEqual(getGameMemoryKeys("tower-defense", store), []);
    assert.equal(store.getItem("dgame.displayName"), "Speler 1");
  });
});
