import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { isRoomPlayable } from "../bridge/embedded-contract.js";
import { GAMES, gamesForPlayerCount, getGame, resolveGameImageUrl, roomReadyGames } from "./catalog.js";

const MULTI_GAME_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("game catalog integrity", () => {
  it("has unique game IDs and valid player bounds", () => {
    assert.ok(GAMES.length >= 8);
    const ids = GAMES.map((g) => g.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const g of GAMES) {
      assert.ok(g.title.trim().length > 0);
      assert.ok(g.minPlayers >= 1 && g.maxPlayers >= g.minPlayers);
    }
  });

  it("getGame, gamesForPlayerCount, and roomReadyGames filter accurately", () => {
    assert.equal(getGame("tic-tac-toe")?.id, "tic-tac-toe");
    assert.equal(getGame("vier-op-een-rij")?.id, "vier-op-een-rij");
    assert.equal(getGame("kamertje-verhuren")?.id, "kamertje-verhuren");
    assert.equal(getGame("memory-duel")?.id, "memory-duel");
    assert.equal(getGame("bot-arena")?.id, "bot-arena");
    assert.equal(getGame("non-existent"), undefined);

    const for1 = gamesForPlayerCount(1).map((g) => g.id);
    assert.ok(for1.includes("neon-racer"));
    assert.ok(for1.includes("tower-defense"));
    assert.ok(for1.includes("bot-arena"));

    const for2 = gamesForPlayerCount(2).map((g) => g.id);
    assert.ok(for2.includes("tic-tac-toe"));
    assert.ok(for2.includes("vier-op-een-rij"));
    assert.ok(for2.includes("kamertje-verhuren"));
    assert.ok(for2.includes("memory-duel"));

    const for6 = gamesForPlayerCount(6).map((g) => g.id);
    assert.deepEqual(for6, ["ganzenbord"]);

    for (const g of roomReadyGames(2)) {
      assert.equal(isRoomPlayable(g.embedded), true);
    }
  });

  it("every catalog path, image, and embedded entry exists on disk under multi-game/", () => {
    for (const g of GAMES) {
      const gameDir = path.join(MULTI_GAME_ROOT, g.path);
      const indexFile = path.join(gameDir, "index.html");
      assert.ok(fs.existsSync(indexFile), `Missing index.html for ${g.id}: ${indexFile}`);
      if (g.image) {
        const imgFile = path.join(MULTI_GAME_ROOT, resolveGameImageUrl(g, ""));
        assert.ok(fs.existsSync(imgFile), `Missing image for ${g.id}: ${imgFile}`);
      }
      if (g.embedded?.entry) {
        const entryFile = path.join(gameDir, g.embedded.entry);
        assert.ok(fs.existsSync(entryFile), `Missing embedded entry for ${g.id}: ${entryFile}`);
      }
    }
  });
});
