import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appendEvent, createEventLog } from "../js/sync/event-log.js";
import {
  BOARD_SIZE,
  GAME_ID,
  LINES,
  applyMove,
  applyTimeoutMove,
  createInitialState,
  freeCells,
  normalizeBlocked,
  pickBlocked,
} from "./game.js";
import { markForPlayer, replayTtt, seatsFromLog, tttSummary } from "./log.js";

describe("tic-tac-toe rules", () => {
  it("LINES contains 16 horizontal/vertical 3-in-a-row lines and no diagonals", () => {
    assert.equal(LINES.length, 16);
    for (const [a, b, c] of LINES) {
      const sameRow =
        Math.floor(a / 4) === Math.floor(b / 4) &&
        Math.floor(b / 4) === Math.floor(c / 4);
      const sameCol = a % 4 === b % 4 && b % 4 === c % 4;
      assert.ok(sameRow || sameCol, `Unexpected diagonal line: ${[a, b, c]}`);
    }
  });

  it("pickBlocked returns sorted unique cells using custom rng", () => {
    const cells = pickBlocked(3, () => 0);
    assert.equal(cells.length, 3);
    assert.equal(new Set(cells).size, 3);
    assert.deepEqual(cells, [...cells].sort((a, b) => a - b));
    for (const c of cells) assert.ok(c >= 0 && c < BOARD_SIZE);
  });

  it("normalizeBlocked filters invalid values, deduplicates, and sorts", () => {
    assert.deepEqual(normalizeBlocked([15, -1, 16, 3.5, "2", 4, 4, 0]), [0, 4, 15]);
    assert.deepEqual(normalizeBlocked(null), []);
  });

  it("rejects out-of-turn, blocked, occupied, and out-of-range moves", () => {
    let s = createInitialState([0, 5, 10]);
    assert.equal(freeCells(s).length, 13);
    assert.equal(applyMove(s, 0, "X").ok, false);
    assert.equal(applyMove(s, 1, "O").ok, false);
    assert.equal(applyMove(s, 99, "X").ok, false);

    const r1 = applyMove(s, 1, "X");
    assert.equal(r1.ok, true);
    s = r1.state;
    assert.equal(s.turn, "O");
    assert.equal(applyMove(s, 1, "O").ok, false);
  });

  it("detects horizontal and vertical wins, but NOT diagonal 3-in-a-row", () => {
    // Diagonal 0, 5, 10 does NOT win
    let diag = createInitialState([]);
    for (const [idx, mark] of [
      [0, "X"],
      [1, "O"],
      [5, "X"],
      [2, "O"],
      [10, "X"],
    ]) {
      const r = applyMove(diag, idx, mark);
      assert.equal(r.ok, true);
      diag = r.state;
    }
    assert.equal(diag.status, "playing");
    assert.equal(diag.winner, null);

    // Horizontal win: 0, 1, 2
    let horiz = createInitialState([]);
    for (const [idx, mark] of [
      [0, "X"],
      [4, "O"],
      [1, "X"],
      [5, "O"],
      [2, "X"],
    ]) {
      horiz = applyMove(horiz, idx, mark).state;
    }
    assert.equal(horiz.status, "won");
    assert.equal(horiz.winner, "X");
    assert.deepEqual(horiz.winningLine, [0, 1, 2]);

    // Vertical win: 3, 7, 11
    let vert = createInitialState([]);
    for (const [idx, mark] of [
      [3, "X"],
      [0, "O"],
      [7, "X"],
      [1, "O"],
      [11, "X"],
    ]) {
      vert = applyMove(vert, idx, mark).state;
    }
    assert.equal(vert.status, "won");
    assert.equal(vert.winner, "X");
    assert.deepEqual(vert.winningLine, [3, 7, 11]);
  });

  it("detects draw when all non-blocked cells are filled without a winner", () => {
    let s = createInitialState([0, 5, 10]);
    const moves = [
      [1, "X"],
      [2, "O"],
      [3, "X"],
      [4, "O"],
      [6, "X"],
      [7, "O"],
      [8, "X"],
      [9, "O"],
      [11, "X"],
      [12, "O"],
      [13, "X"],
      [15, "O"],
      [14, "X"],
    ];
    for (let i = 0; i < moves.length; i++) {
      const [idx, mark] = moves[i];
      const r = applyMove(s, idx, mark);
      assert.equal(r.ok, true);
      s = r.state;
      if (i < moves.length - 1) {
        assert.equal(s.status, "playing");
      }
    }
    assert.equal(s.status, "draw");
    assert.equal(s.winner, null);
    assert.equal(tttSummary(s), "Gelijkspel");
  });

  it("applyTimeoutMove places mark on specified free cell or deterministic rng fallback", () => {
    const s = createInitialState([0]);
    const r = applyTimeoutMove(s, "X", 2);
    assert.equal(r.ok, true);
    assert.equal(r.state.board[2], "X");

    const fallback = applyTimeoutMove(s, "X", 0, () => 0);
    assert.equal(fallback.ok, true);
    assert.equal(fallback.state.board[1], "X");
  });
});

describe("tic-tac-toe log replay and seats", () => {
  it("replays restart, move, and timeout events and tracks seats", () => {
    let log = createEventLog(GAME_ID);
    log = appendEvent(log, "seat", { mark: "X", playerId: "p1", name: "Alice" }).log;
    log = appendEvent(log, "seat", { mark: "O", playerId: "p2", name: "Bob" }).log;
    log = appendEvent(log, "restart", { blocked: [0, 5, 10] }).log;
    log = appendEvent(log, "move", { index: 1, mark: "X" }).log;
    log = appendEvent(log, "timeout", { index: 2, mark: "O" }).log;
    log = appendEvent(log, "move", { index: 99, mark: "X" }).log; // invalid ignored

    const state = replayTtt(log);
    assert.deepEqual(state.blocked, [0, 5, 10]);
    assert.equal(state.board[1], "X");
    assert.equal(state.board[2], "O");
    assert.equal(state.turn, "X");
    assert.equal(tttSummary(state), "2 zetten · X aan zet");

    const seats = seatsFromLog(log);
    assert.equal(markForPlayer(seats, "p1", ""), "X");
    assert.equal(markForPlayer(seats, "", "bob"), "O");
    assert.equal(markForPlayer(seats, "unknown", "nobody"), null);
  });
});
