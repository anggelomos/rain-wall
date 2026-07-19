import assert from "node:assert/strict";
import test from "node:test";

import { formatSummaryMinutes, startOfLocalDay, summarizeToday } from "../shared/today-summary.js";

test("summarizes only today's canonical entry and session events", () => {
  const now = new Date(2026, 6, 16, 12).getTime();
  const today = startOfLocalDay(now);
  const summary = summarizeToday([
    { timestamp: today - 1, eventType: "craving_logged" },
    { timestamp: today + 1, eventType: "craving_logged" },
    { timestamp: today + 2, eventType: "productive_session_logged" },
    { timestamp: today + 3, eventType: "session_started", session: { mode: "productive", durationMinutes: 30 } },
    { timestamp: today + 4, eventType: "session_started", session: { mode: "distraction", durationMinutes: 15 } },
    { timestamp: today + 5, eventType: "session_extended", session: { mode: "productive", durationMinutes: 20 } }
  ], now);

  assert.deepEqual(summary, { cravingsLogged: 1, productiveSessions: 1, distractionSessions: 1, productiveMinutes: 50, distractionMinutes: 15 });
});

test("returns an empty summary for invalid input", () => {
  assert.deepEqual(summarizeToday(null), { cravingsLogged: 0, productiveSessions: 0, distractionSessions: 0, productiveMinutes: 0, distractionMinutes: 0 });
});

test("formats dashboard minutes without floating-point noise", () => {
  assert.equal(formatSummaryMinutes(20 / 60), "0.3 min");
  assert.equal(formatSummaryMinutes(30), "30 min");
  assert.equal(formatSummaryMinutes(Number.NaN), "0 min");
});
