import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGameVisible } from "./catalog.js";
import { isBetaEnabled, setBetaEnabled } from "./prefs.js";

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

describe("Beta preference & game visibility", () => {
  it("defaults beta to false and persists toggle on/off", () => {
    const store = createMemoryStorage();
    assert.equal(isBetaEnabled(store), false);
    setBetaEnabled(true, store);
    assert.equal(isBetaEnabled(store), true);
    setBetaEnabled(false, store);
    assert.equal(isBetaEnabled(store), false);
  });

  it("shows normal games regardless of beta toggle", () => {
    const normal = { id: "demo", title: "Demo", path: "demo/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "" };
    assert.equal(isGameVisible(normal, { betaEnabled: false, displayName: "" }), true);
    assert.equal(isGameVisible(normal, { betaEnabled: true, displayName: "" }), true);
  });

  it("hides beta games when toggle is off and shows them when toggle is on or name contains beta", () => {
    const betaGame = { id: "proto", title: "Proto", path: "proto/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "", beta: true };
    assert.equal(isGameVisible(betaGame, { betaEnabled: false, displayName: "Daan" }), false);
    assert.equal(isGameVisible(betaGame, { betaEnabled: true, displayName: "Daan" }), true);
    assert.equal(isGameVisible(betaGame, { betaEnabled: false, displayName: "BetaTester" }), true);
  });

  it("supports future unlockNames gating", () => {
    const namedGame = { id: "secret", title: "Secret", path: "secret/", image: "", minPlayers: 1, maxPlayers: 1, blurb: "", unlockNames: ["Milo", "Matthijs"] };
    assert.equal(isGameVisible(namedGame, { betaEnabled: true, displayName: "Daan" }), false);
    assert.equal(isGameVisible(namedGame, { betaEnabled: false, displayName: "milo" }), true);
    assert.equal(isGameVisible(namedGame, { betaEnabled: false, displayName: "Matthijs 123" }), true);
  });
});
