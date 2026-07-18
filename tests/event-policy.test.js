import test from "node:test";
import assert from "node:assert/strict";
import { eventsForLogAndClose, eventsForSessionStart } from "../shared/event-policy.js";

const site = {
  hostname: "youtube.com",
  normalizedDomain: "youtube.com",
  category: "dual-use"
};

test("declining a distraction session creates exactly one distraction log", () => {
  const events = eventsForLogAndClose({
    site,
    logNote: "I will do something else instead.",
    reflection: { nurtureIntention: "Take a walk" }
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, "craving_logged");
  assert.equal(events[0].session, undefined);
  assert.equal(events[0].reflection.logNote, "I will do something else instead.");
});

test("an actual distraction session emits its log and lifecycle event", () => {
  const events = eventsForSessionStart({
    site,
    session: { id: "session-1", mode: "distraction", scope: "tab" },
    durationMinutes: 20,
    reflection: { logNote: "I am choosing this intentionally." }
  });

  assert.deepEqual(events.map((event) => event.eventType), [
    "craving_logged",
    "session_started"
  ]);
});
