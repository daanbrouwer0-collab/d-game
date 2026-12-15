import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createEventLog,
  appendEvent,
  getMissingSince,
  encodeSyncPacket,
  parseSyncPacket,
  applySyncPacket,
  adoptHostPacket,
  replaceFromHostPacket,
  coerceEventLog,
  tipSeq,
  tipEventId,
} from "./event-log.js";

// ── helpers ────────────────────────────────────────────────────────────────

function buildLog(gameId = "g1", count = 3) {
  let log = createEventLog(gameId);
  for (let i = 0; i < count; i++) {
    const r = appendEvent(log, `t${i}`, { i });
    assert.ok(r.ok);
    log = r.log;
  }
  return log;
}

// ── createEventLog ─────────────────────────────────────────────────────────

test("createEventLog returns empty log with correct gameId", () => {
  const log = createEventLog("tic-tac-toe");
  assert.equal(log.gameId, "tic-tac-toe");
  assert.deepEqual(log.events, []);
});

// ── appendEvent ────────────────────────────────────────────────────────────

test("appendEvent rejects empty type", () => {
  const log = createEventLog("g1");
  const r = appendEvent(log, "");
  assert.equal(r.ok, false);
  assert.ok(typeof r.reason === "string");
});

test("appendEvent assigns sequential seq and chains prevId", () => {
  let log = createEventLog("g1");

  const r1 = appendEvent(log, "a");
  assert.ok(r1.ok);
  assert.equal(r1.event.seq, 1);
  assert.equal(r1.event.prevId, null);
  log = r1.log;

  const r2 = appendEvent(log, "b", { x: 1 });
  assert.ok(r2.ok);
  assert.equal(r2.event.seq, 2);
  assert.equal(r2.event.prevId, r1.event.id);
  log = r2.log;

  const r3 = appendEvent(log, "c");
  assert.ok(r3.ok);
  assert.equal(r3.event.seq, 3);
  assert.equal(r3.event.prevId, r2.event.id);
});

test("appendEvent does not mutate original log", () => {
  const log = createEventLog("g1");
  const r = appendEvent(log, "x");
  assert.ok(r.ok);
  assert.equal(log.events.length, 0);
  assert.equal(r.log.events.length, 1);
});

// ── getMissingSince ────────────────────────────────────────────────────────

test("getMissingSince returns events after given seq", () => {
  const log = buildLog("g1", 5);
  const missing = getMissingSince(log, 3);
  assert.equal(missing.length, 2);
  assert.equal(missing[0].seq, 4);
  assert.equal(missing[1].seq, 5);
});

test("getMissingSince with seq=0 returns all events", () => {
  const log = buildLog("g1", 3);
  assert.equal(getMissingSince(log, 0).length, 3);
});

test("getMissingSince beyond tip returns empty", () => {
  const log = buildLog("g1", 2);
  assert.deepEqual(getMissingSince(log, 99), []);
});

// ── encodeSyncPacket / parseSyncPacket ─────────────────────────────────────

test("encodeSyncPacket + parseSyncPacket round-trip", () => {
  const log = buildLog("g1", 3);
  const packet = encodeSyncPacket(log, 1);
  assert.equal(packet.v, 1);
  assert.equal(packet.gameId, "g1");
  assert.equal(packet.fromSeq, 1);
  assert.equal(packet.events.length, 2);

  const json = JSON.stringify(packet);
  const parsed = parseSyncPacket(json);
  assert.ok(parsed);
  assert.equal(parsed.v, 1);
  assert.equal(parsed.gameId, "g1");
  assert.equal(parsed.events.length, 2);
});

test("parseSyncPacket accepts object directly", () => {
  const log = buildLog("g1", 2);
  const packet = encodeSyncPacket(log, 0);
  const parsed = parseSyncPacket(packet);
  assert.ok(parsed);
  assert.equal(parsed.events.length, 2);
});

test("parseSyncPacket rejects invalid JSON string", () => {
  assert.equal(parseSyncPacket("{not json"), null);
});

test("parseSyncPacket rejects wrong version", () => {
  const raw = JSON.stringify({ v: 2, gameId: "g1", events: [] });
  assert.equal(parseSyncPacket(raw), null);
});

test("parseSyncPacket rejects missing fields", () => {
  assert.equal(parseSyncPacket(JSON.stringify({ v: 1 })), null);
  assert.equal(parseSyncPacket(JSON.stringify({ v: 1, gameId: "g" })), null);
});

test("parseSyncPacket rejects non-object input", () => {
  assert.equal(parseSyncPacket(null), null);
  assert.equal(parseSyncPacket(42), null);
});

// ── applySyncPacket ────────────────────────────────────────────────────────

test("applySyncPacket applies valid incremental events", () => {
  const hostLog = buildLog("g1", 3);
  const guestLog = createEventLog("g1");
  const packet = encodeSyncPacket(hostLog, 0);
  const result = applySyncPacket(guestLog, packet);

  assert.ok(result.ok);
  assert.equal(result.applied, 3);
  assert.equal(tipSeq(result.log), 3);
});

test("applySyncPacket is idempotent for duplicate event ids", () => {
  const log = buildLog("g1", 2);
  const packet = encodeSyncPacket(log, 0);
  // Apply same packet twice — second time should apply 0 new events
  const r1 = applySyncPacket(createEventLog("g1"), packet);
  assert.ok(r1.ok);
  assert.equal(r1.applied, 2);

  const r2 = applySyncPacket(r1.log, packet);
  assert.ok(r2.ok);
  assert.equal(r2.applied, 0);
});

test("applySyncPacket rejects wrong gameId", () => {
  const log = createEventLog("g1");
  const packet = encodeSyncPacket(buildLog("other", 1), 0);
  const result = applySyncPacket(log, packet);
  assert.equal(result.ok, false);
});

test("applySyncPacket rejects seq gap", () => {
  const log = buildLog("g1", 2); // seq 1, 2
  // Craft a packet with a jump: seq 1 then seq 4 (gap)
  const ev1 = log.events[0];
  const fakeEv = { id: "fake", prevId: ev1.id, seq: 4, type: "x", payload: null, ts: Date.now() };
  const packet = { v: 1, gameId: "g1", fromSeq: 0, events: [ev1, fakeEv] };
  // ev1 already exists so it's skipped; fakeEv hits the gap check
  const result = applySyncPacket(log, packet);
  assert.equal(result.ok, false);
  assert.ok(result.reason.includes("Gap"));
});

test("applySyncPacket rejects prevId mismatch", () => {
  const log = buildLog("g1", 1); // seq 1
  const lastEv = log.events[0];
  // Event with correct seq but wrong prevId
  const bad = { id: "bad1", prevId: "wrong_prev", seq: 2, type: "x", payload: null, ts: Date.now() };
  const packet = { v: 1, gameId: "g1", fromSeq: 0, events: [bad] };
  const result = applySyncPacket(log, packet);
  assert.equal(result.ok, false);
  assert.ok(result.reason.includes("prevId"));
});

test("applySyncPacket rejects first event with seq != 1", () => {
  const log = createEventLog("g1");
  const bad = { id: "b1", prevId: null, seq: 5, type: "x", payload: null, ts: Date.now() };
  const packet = { v: 1, gameId: "g1", fromSeq: 0, events: [bad] };
  const result = applySyncPacket(log, packet);
  assert.equal(result.ok, false);
});

test("applySyncPacket rejects invalid event (missing type)", () => {
  const log = createEventLog("g1");
  const bad = { id: "b1", prevId: null, seq: 1, type: "", payload: null, ts: Date.now() };
  const packet = { v: 1, gameId: "g1", fromSeq: 0, events: [bad] };
  const result = applySyncPacket(log, packet);
  assert.equal(result.ok, false);
});

// ── adoptHostPacket ────────────────────────────────────────────────────────

test("adoptHostPacket adopts into empty local log", () => {
  const hostLog = buildLog("g1", 3);
  const packet = encodeSyncPacket(hostLog, 0);
  const localLog = createEventLog("g1");
  const result = adoptHostPacket(localLog, packet);
  assert.ok(result.ok);
  assert.equal(tipSeq(result.log), 3);
});

test("adoptHostPacket extends local log when chains match", () => {
  // Build a shared base event manually so local and host agree on ids
  const baseEvent = { id: "shared1", prevId: null, seq: 1, type: "start", payload: null, ts: 1000 };
  const localLog = { gameId: "g1", events: [baseEvent] };

  // Host has the same first event plus more
  const ev2 = { id: "host2", prevId: "shared1", seq: 2, type: "move", payload: null, ts: 2000 };
  const ev3 = { id: "host3", prevId: "host2", seq: 3, type: "end", payload: null, ts: 3000 };
  const packet = { v: 1, gameId: "g1", fromSeq: 0, events: [baseEvent, ev2, ev3] };

  const result = adoptHostPacket(localLog, packet);
  assert.ok(result.ok);
  assert.equal(tipSeq(result.log), 3);
  // baseEvent was already present (idempotent skip), so applied 2 new events
});

test("adoptHostPacket rejects wrong gameId", () => {
  const localLog = createEventLog("g1");
  const packet = encodeSyncPacket(buildLog("other", 1), 0);
  const result = adoptHostPacket(localLog, packet);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "gameId");
});

test("adoptHostPacket rejects null packet", () => {
  const localLog = createEventLog("g1");
  const result = adoptHostPacket(localLog, /** @type {any} */ (null));
  assert.equal(result.ok, false);
});

// ── replaceFromHostPacket ──────────────────────────────────────────────────

test("replaceFromHostPacket creates fresh log from packet", () => {
  const hostLog = buildLog("g1", 4);
  const packet = encodeSyncPacket(hostLog, 0);
  const result = replaceFromHostPacket("g1", packet);
  assert.ok(result.ok);
  assert.equal(result.applied, 4);
  assert.equal(tipSeq(result.log), 4);
});

test("replaceFromHostPacket rejects wrong gameId", () => {
  const hostLog = buildLog("other", 2);
  const packet = encodeSyncPacket(hostLog, 0);
  const result = replaceFromHostPacket("g1", packet);
  assert.equal(result.ok, false);
});

test("replaceFromHostPacket rejects null packet", () => {
  const result = replaceFromHostPacket("g1", /** @type {any} */ (null));
  assert.equal(result.ok, false);
});

// ── coerceEventLog ─────────────────────────────────────────────────────────

test("coerceEventLog accepts valid log object", () => {
  const log = buildLog("g1", 2);
  const result = coerceEventLog(log);
  assert.ok(result);
  assert.equal(result.gameId, "g1");
});

test("coerceEventLog rejects null / non-object", () => {
  assert.equal(coerceEventLog(null), null);
  assert.equal(coerceEventLog(42), null);
  assert.equal(coerceEventLog(undefined), null);
});

test("coerceEventLog rejects missing fields", () => {
  assert.equal(coerceEventLog({ events: [] }), null);
  assert.equal(coerceEventLog({ gameId: "g" }), null);
});

test("coerceEventLog rejects mismatched gameId when expected", () => {
  const log = buildLog("g1", 1);
  assert.equal(coerceEventLog(log, "other"), null);
  assert.ok(coerceEventLog(log, "g1"));
});

// ── tipSeq ─────────────────────────────────────────────────────────────────

test("tipSeq returns 0 for empty log", () => {
  assert.equal(tipSeq(createEventLog("g1")), 0);
});

test("tipSeq returns last event seq", () => {
  const log = buildLog("g1", 5);
  assert.equal(tipSeq(log), 5);
});

// ── tipEventId ─────────────────────────────────────────────────────────────

test("tipEventId returns null for empty log", () => {
  assert.equal(tipEventId(createEventLog("g1")), null);
});

test("tipEventId returns last event id", () => {
  const log = buildLog("g1", 3);
  assert.equal(tipEventId(log), log.events[2].id);
});
