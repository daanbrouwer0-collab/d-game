import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGameVisible } from "./catalog.js";
import {
  getGameRating,
  isBetaEnabled,
  isGammaEnabled,
  setBetaEnabled,
  setGameRating,
  setGammaEnabled,
} from "./prefs.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
  };
}

describe("Beta/Gamma preferences, visibility & star ratings", () => {
  it("defaults beta and gamma to false and persists toggles on/off", () => {
    const store = createMemoryStorage();
    assert.equal(isBetaEnabled(store), false);
    assert.equal(isGammaEnabled(store), false);

    setBetaEnabled(true, store);
    setGammaEnabled(true, store);
    assert.equal(isBetaEnabled(store), true);
    assert.equal(isGammaEnabled(store), true);

    setBetaEnabled(false, store);
    setGammaEnabled(false, store);
    assert.equal(isBetaEnabled(store), false);
    assert.equal(isGammaEnabled(store), false);
  });

  it("shows normal games regardless of beta/gamma toggles", () => {
    const normal = { id: "demo", title: "Demo", path: "demo/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "" };
    assert.equal(isGameVisible(normal, { betaEnabled: false, gammaEnabled: false, displayName: "" }), true);
    assert.equal(isGameVisible(normal, { betaEnabled: true, gammaEnabled: true, displayName: "" }), true);
  });

  it("hides beta games (playable, unfinished) when beta is off and shows when beta is on", () => {
    const betaGame = { id: "proto", title: "Proto", path: "proto/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "", beta: true };
    assert.equal(isGameVisible(betaGame, { betaEnabled: false, gammaEnabled: true, displayName: "Daan" }), false);
    assert.equal(isGameVisible(betaGame, { betaEnabled: true, gammaEnabled: false, displayName: "Daan" }), true);
    assert.equal(isGameVisible(betaGame, { betaEnabled: false, displayName: "BetaTester" }), true);
  });

  it("hides gamma games (not yet playable) when gamma is off and shows when gamma is on", () => {
    const gammaGame = { id: "wip", title: "WIP", path: "wip/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "", gamma: true };
    assert.equal(isGameVisible(gammaGame, { betaEnabled: true, gammaEnabled: false, displayName: "Daan" }), false);
    assert.equal(isGameVisible(gammaGame, { betaEnabled: false, gammaEnabled: true, displayName: "Daan" }), true);
    assert.equal(isGameVisible(gammaGame, { betaEnabled: false, gammaEnabled: false, displayName: "gamma-user" }), true);
  });

  it("supports future unlockNames gating", () => {
    const namedGame = { id: "secret", title: "Secret", path: "secret/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "", unlockNames: ["Milo", "Matthijs"] };
    assert.equal(isGameVisible(namedGame, { betaEnabled: true, gammaEnabled: true, displayName: "Daan" }), false);
    assert.equal(isGameVisible(namedGame, { betaEnabled: false, displayName: "milo" }), true);
    assert.equal(isGameVisible(namedGame, { betaEnabled: false, displayName: "Matthijs 123" }), true);
  });

  it("reads default star rating and persists 1-5 local overrides", () => {
    const store = createMemoryStorage();
    assert.equal(getGameRating("olympos-scapes", 4, store), 4);
    assert.equal(getGameRating("olympos-scapes", 0, store), 0);

    setGameRating("olympos-scapes", 5, store);
    assert.equal(getGameRating("olympos-scapes", 2, store), 5);

    // Clamps out-of-range values
    setGameRating("bot-arena", 9, store);
    assert.equal(getGameRating("bot-arena", 0, store), 5);

    // Resetting to 0 removes override and falls back to default
    setGameRating("olympos-scapes", 0, store);
    assert.equal(getGameRating("olympos-scapes", 3, store), 3);
  });
});
