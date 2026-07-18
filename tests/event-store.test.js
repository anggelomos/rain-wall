import assert from "node:assert/strict";
import test from "node:test";

import { createEventRecord, createEventStore, LOCAL_EVENTS_KEY } from "../shared/event-store.js";

function createStorage(initial = {}) {
  let value = structuredClone(initial);
  return {
    async get() { return structuredClone(value); },
    async set(next) { value = { ...value, ...structuredClone(next) }; },
    snapshot() { return structuredClone(value); }
  };
}

test("creates a pending local event with the canonical delivery fields", () => {
  const record = createEventRecord({
    eventId: "event-1",
    eventType: "craving_logged",
    timestamp: 1,
    site: { hostname: "reddit.com", normalizedDomain: "reddit.com", category: "distraction" }
  });
  assert.equal(record.payload.schemaVersion, 1);
  assert.equal(record.payload.source, "rainwall-extension");
  assert.equal(record.payload.eventId, "event-1");
  assert.equal(record.payload.logType, "distraction");
  assert.equal(record.payload.reflection.logNote, null);
  assert.deepEqual(record.payload.tab.closedTabs, []);
  assert.equal(record.delivery.eventStatus, "pending");
  assert.equal(record.delivery.attemptCount, 0);
  assert.equal(record.delivery.discardAt, 30 * 24 * 60 * 60 * 1000 + 1);
});

test("serializes local event appends without losing either entry", async () => {
  const storage = createStorage();
  let id = 0;
  const events = createEventStore(storage, { now: () => 100, createId: () => `event-${++id}` });
  await Promise.all([
    events.append({ eventType: "craving_logged", site: { normalizedDomain: "reddit.com" } }),
    events.append({ eventType: "session_started", site: { normalizedDomain: "reddit.com" } })
  ]);

  assert.deepEqual(storage.snapshot()[LOCAL_EVENTS_KEY].map((event) => event.payload.eventId), ["event-1", "event-2"]);
  assert.deepEqual((await events.list()).map((event) => event.payload.eventType), ["craving_logged", "session_started"]);
});

test("upgrades legacy flat records without losing their identity", async () => {
  const storage = createStorage({ [LOCAL_EVENTS_KEY]: [{ eventId: "legacy", eventType: "craving_logged", timestamp: 10, eventStatus: "pending", site: null }] });
  const events = createEventStore(storage);
  const [record] = await events.list();
  assert.equal(record.payload.eventId, "legacy");
  assert.equal(record.delivery.eventStatus, "pending");
});

test("copies the session mode to the root logType field", () => {
  const record = createEventRecord({
    eventId: "productive",
    eventType: "session_started",
    timestamp: 10,
    session: { id: "session-1", mode: "productive" }
  });
  assert.equal(record.payload.logType, "productive");
});

test("classifies sessionless log-and-close events as distraction", () => {
  const record = createEventRecord({
    eventId: "log-and-close",
    eventType: "craving_logged",
    timestamp: 10,
    reflection: { logNote: "I chose to leave instead." }
  });
  assert.equal(record.payload.session, null);
  assert.equal(record.payload.logType, "distraction");
});
