import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  GAMES,
  singleDeviceGames,
  p2pGames,
  needsPlayerPicker,
  buildGameLaunch,
} from "./catalog.js";

import {
  readGameIntentFromUrl,
  readPlayersIntentFromUrl,
  readModeIntentFromUrl,
} from "../shell/site-url.js";

describe("Catalog singleDevice & p2p helpers", () => {
  it("singleDeviceGames filters beta/gamma by default and returns all when enabled", () => {
    const regular = singleDeviceGames();
    assert.ok(Array.isArray(regular));
    assert.equal(regular.length, 7);
    assert.ok(!regular.some((g) => g.beta || g.gamma));
    assert.ok(regular.some((g) => g.id === "d-mine"));

    const withBeta = singleDeviceGames({ betaEnabled: true });
    assert.equal(withBeta.length, 9);
    assert.ok(withBeta.some((g) => g.id === "ganzenbord"));
    assert.ok(withBeta.some((g) => g.id === "vis-3d"));

    const all = singleDeviceGames({ betaEnabled: true, gammaEnabled: true });
    assert.equal(all.length, GAMES.length);
    for (const game of all) {
      assert.notEqual(game.singleDevice?.supported, false);
    }
  });

  it("p2pGames returns only roomReady games respecting beta/gamma", () => {
    const regular = p2pGames();
    assert.ok(Array.isArray(regular));
    for (const game of regular) {
      assert.equal(game.embedded?.roomReady, true);
      assert.ok(!game.beta && !game.gamma);
    }

    const ids = regular.map((g) => g.id);
    assert.ok(ids.includes("robotrun"));
    assert.ok(ids.includes("tic-tac-toe"));
    assert.ok(!ids.includes("neon-racer"));

    const allP2p = p2pGames({ betaEnabled: true, gammaEnabled: true });
    assert.equal(allP2p.length, 6);
  });

  it("needsPlayerPicker returns true if playerOptions.length > 1", () => {
    // robotrun has 4 options -> true
    const robotrun = GAMES.find((g) => g.id === "robotrun");
    assert.equal(needsPlayerPicker(robotrun), true);

    // neon-racer has 1 option -> false
    const neonRacer = GAMES.find((g) => g.id === "neon-racer");
    assert.equal(needsPlayerPicker(neonRacer), false);

    // null/undefined game -> false
    assert.equal(needsPlayerPicker(null), false);
  });

  it("buildGameLaunch handles p2p mode correctly", () => {
    const game = GAMES.find((g) => g.id === "tic-tac-toe");
    const result = buildGameLaunch(game, "p2p");
    assert.deepEqual(result, {
      path: "room/",
      params: { as: "host", game: "tic-tac-toe" },
    });
  });

  it("buildGameLaunch handles single device with explicit option", () => {
    const game = GAMES.find((g) => g.id === "vier-op-een-rij");
    const option = { players: 2, label: "2 spelers (Hotseat)", mode: "hotseat" };

    const result = buildGameLaunch(game, "single", option);
    assert.equal(result.path, "vier-op-een-rij/");
    assert.deepEqual(result.params, {
      players: "2",
      mode: "hotseat",
      autostart: "1",
    });
  });

  it("buildGameLaunch handles single device with exactly one option (no explicit option passed)", () => {
    const game = GAMES.find((g) => g.id === "neon-racer");
    // neon-racer has only 1 playerOption
    const result = buildGameLaunch(game, "single", null);
    assert.equal(result.path, "neon-racer/");
    assert.deepEqual(result.params, {
      players: "1",
      autostart: "1",
    });
  });

  it("buildGameLaunch handles single device with multiple options but no option passed", () => {
    const game = GAMES.find((g) => g.id === "ganzenbord");
    // ganzenbord has multiple playerOptions, but we pass null for option
    const result = buildGameLaunch(game, "single", null);
    assert.equal(result.path, "ganzenbord/");
    // Should just return empty params if no option is provided and length !== 1
    assert.deepEqual(result.params, {});
  });
});

describe("URL intent readers", () => {
  it("readGameIntentFromUrl parses ?game=...", () => {
    assert.equal(readGameIntentFromUrl("?game=robotrun"), "robotrun");
    assert.equal(readGameIntentFromUrl("?game=tic-tac-toe&other=1"), "tic-tac-toe");
    assert.equal(readGameIntentFromUrl("?game=%20ganzenbord%20"), "ganzenbord");
    assert.equal(readGameIntentFromUrl("?foo=bar"), null);
    assert.equal(readGameIntentFromUrl("?game="), null);
  });

  it("readPlayersIntentFromUrl parses ?players=...", () => {
    assert.equal(readPlayersIntentFromUrl("?players=2"), 2);
    assert.equal(readPlayersIntentFromUrl("?players=4&mode=hotseat"), 4);
    assert.equal(readPlayersIntentFromUrl("?players=0"), null);
    assert.equal(readPlayersIntentFromUrl("?players=-1"), null);
    assert.equal(readPlayersIntentFromUrl("?players=abc"), null);
    assert.equal(readPlayersIntentFromUrl("?foo=bar"), null);
  });

  it("readModeIntentFromUrl parses ?mode=...", () => {
    assert.equal(readModeIntentFromUrl("?mode=solo-smart"), "solo-smart");
    assert.equal(readModeIntentFromUrl("?players=2&mode=%20hotseat%20"), "hotseat");
    assert.equal(readModeIntentFromUrl("?foo=bar"), null);
    assert.equal(readModeIntentFromUrl("?mode="), null);
  });
});