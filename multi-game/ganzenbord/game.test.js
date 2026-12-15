import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./game.js";

test("normalizeColors", () => {
  // Valid hex
  const valid = game.normalizeColors({ head: "#123ABC", body: "#000000", legs: "#ffffff" });
  assert.equal(valid.head, "#123abc");
  assert.equal(valid.body, "#000000");
  assert.equal(valid.legs, "#ffffff");

  // Invalid fallback
  const invalid = game.normalizeColors({ head: "red", body: "#12345", legs: null }, 1);
  assert.equal(invalid.head, game.FALLBACK_COLORS[1].head);
  assert.equal(invalid.body, game.FALLBACK_COLORS[1].body);
  assert.equal(invalid.legs, game.FALLBACK_COLORS[1].legs);

  // Fallback wrap-around
  const wrap = game.normalizeColors({}, 6);
  assert.equal(wrap.head, game.FALLBACK_COLORS[0].head);
});

test("zigzag geometry squareRowCol and squareAt", () => {
  for (let i = 0; i <= game.BOARD_SIZE; i++) {
    const { row, col } = game.squareRowCol(i);
    assert.equal(game.squareAt(row, col), i, `Roundtrip failed for square ${i}`);
  }
});

test("zigzag geometry squareBelow", () => {
  // Row 0 (cols 0..5) -> Row 1 (cols 5..0 reversed)
  // Square 0 is row 0 col 0. Below is row 1 col 0, which is squareAt(1, 0) = 1 * 6 + (6 - 1 - 0) = 11.
  assert.equal(game.squareBelow(0), 11);

  // Square 5 is row 0 col 5. Below is row 1 col 5, which is squareAt(1, 5) = 1 * 6 + (6 - 1 - 5) = 6.
  assert.equal(game.squareBelow(5), 6);

  // Square 11 is row 1 col 0. Below is row 2 col 0, which is squareAt(2, 0) = 2 * 6 + 0 = 12.
  assert.equal(game.squareBelow(11), 12);

  // Edge case: last row or out of bounds
  // BOARD_SIZE is 63. Row = 63 / 6 = 10. Col = 63 % 6 = 3. Below is row 11 col 3, which is squareAt(11, 3) -> null since 11 * 6 + (6-1-3) = 71 > 63.
  assert.equal(game.squareBelow(63), null);
});

test("createLobbyState and addPlayer", () => {
  let state = game.createLobbyState("p1", "Alice");
  assert.equal(state.players.length, 1);
  assert.equal(state.phase, "lobby");

  // Add p2
  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  assert.ok(res2.ok);
  state = res2.state;
  assert.equal(state.players.length, 2);

  // Duplicate player
  const dup = game.addPlayer(state, { id: "p2", name: "Bob" });
  assert.equal(dup.ok, false);

  // Add up to max players
  for (let i = 3; i <= game.MAX_PLAYERS; i++) {
    const res = game.addPlayer(state, { id: `p${i}`, name: `P${i}` });
    assert.ok(res.ok);
    state = res.state;
  }
  assert.equal(state.players.length, game.MAX_PLAYERS);

  // Exceed max players
  const over = game.addPlayer(state, { id: "p7", name: "P7" });
  assert.equal(over.ok, false);
});

test("removePlayer and canStart", () => {
  let state = game.createLobbyState("p1", "Alice");
  assert.equal(game.canStart(state), false); // needs min 2 players

  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  state = res2.state;
  assert.equal(game.canStart(state), true);

  const removed = game.removePlayer(state, "p1");
  assert.equal(removed.players.length, 1);
  assert.equal(game.canStart(removed), false);
});

test("startGame", () => {
  let state = game.createLobbyState("p1", "Alice");
  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  state = res2.state;

  // Min players check
  const failStart = game.startGame(game.removePlayer(state, "p2"));
  assert.equal(failStart.ok, false);

  // Success start
  const okStart = game.startGame(state);
  assert.ok(okStart.ok);
  assert.equal(okStart.state.phase, "playing");
  assert.equal(okStart.state.players.length, 2);
});

test("applyRoll basic and wrong turn", () => {
  let state = game.createLobbyState("p1", "Alice");
  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  const start = game.startGame(res2.state);
  state = start.state;

  // Wrong turn
  const wrongTurn = game.applyRoll(state, "p2", 3);
  assert.equal(wrongTurn.ok, false);

  // Valid move
  const validMove = game.applyRoll(state, "p1", 3);
  assert.ok(validMove.ok);
  assert.equal(validMove.state.positions["p1"], 3);
  assert.equal(validMove.state.turnIndex, 1); // Next player is p2

  // Invalid roll
  const invalidRoll = game.applyRoll(validMove.state, "p2", 7);
  assert.equal(invalidRoll.ok, false);
});

test("applyRoll winning condition", () => {
  let state = game.createLobbyState("p1", "Alice");
  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  const start = game.startGame(res2.state);
  state = start.state;

  // Put p1 at 60. Roll 3 -> bounce to 61. Wait, pos=60, roll=3 -> next=63. No bounce.
  state.positions["p1"] = 60;
  const win = game.applyRoll(state, "p1", 3);
  assert.ok(win.ok);
  assert.equal(win.state.phase, "finished");
  assert.equal(win.state.winnerId, "p1");
});

test("applyRoll special squares (bridge, deka, sloot)", () => {
  // Bridge at 6: squareRowCol(6) = row 1, col 5 (odd row reversed).
  // squareBelow(6) = squareAt(2, 5): row 2 is even, i=col=5, square=2*6+5=17.
  let state = game.createLobbyState("p1", "Alice");
  const res2 = game.addPlayer(state, { id: "p2", name: "Bob" });
  let start = game.startGame(res2.state);
  state = start.state;

  // p1 at 4 (not a bankje), roll 2 -> lands on 6 (bridge) -> goes to 17.
  state.positions["p1"] = 4;
  const bridgeRes = game.applyRoll(state, "p1", 2);
  assert.ok(bridgeRes.ok);
  assert.equal(bridgeRes.state.positions["p1"], 17);

  // Deka at 19 -> skips 1 turn.
  start = game.startGame(res2.state); // reset to p1's turn
  state = start.state;
  // p1 at 16 (not a bankje square), roll 3 -> lands on 19 (deka).
  state.positions["p1"] = 16;
  const dekaRes = game.applyRoll(state, "p1", 3);
  assert.ok(dekaRes.ok);
  assert.equal(dekaRes.state.positions["p1"], 19);
  assert.equal(dekaRes.state.skipTurns["p1"], 1);

  // Sloot at 31 -> trapped.
  start = game.startGame(res2.state);
  state = start.state;
  // p1 at 28 (not a bankje square), roll 3 -> lands on 31 (sloot).
  state.positions["p1"] = 28;
  const slootRes = game.applyRoll(state, "p1", 3);
  assert.ok(slootRes.ok);
  assert.equal(slootRes.state.positions["p1"], 31);
  assert.equal(slootRes.state.trapped["p1"], "sloot");

  // Put it back on p1's turn to test trapped behavior.
  let stateTrapped = slootRes.state;
  stateTrapped.turnIndex = 0; // p1's turn

  // Roll 3 while in sloot -> stays trapped (need 4 or 5).
  const stayInSloot = game.applyRoll(stateTrapped, "p1", 3);
  assert.ok(stayInSloot.ok);
  assert.equal(stayInSloot.state.positions["p1"], 31);
  assert.equal(stayInSloot.state.trapped["p1"], "sloot");

  // Roll 4 to get out: moves 4 steps from 31 -> 35.
  const outOfSloot = game.applyRoll(stateTrapped, "p1", 4);
  assert.ok(outOfSloot.ok);
  assert.equal(outOfSloot.state.positions["p1"], 35);
  assert.equal(outOfSloot.state.trapped["p1"], undefined);
});

test("squareInfo", () => {
  assert.deepEqual(game.squareInfo(0), { id: "start", label: "Start" });
  assert.deepEqual(game.squareInfo(63), { id: "finish", label: "Finish" });
  assert.deepEqual(game.squareInfo(6), { id: "bridge", label: "Brug" });
  assert.deepEqual(game.squareInfo(19), { id: "deka", label: "Deka" });
  assert.deepEqual(game.squareInfo(31), { id: "sloot", label: "Sloot" });
  assert.equal(game.squareInfo(1), null);
});
