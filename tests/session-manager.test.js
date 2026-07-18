import assert from "node:assert/strict";
import test from "node:test";

import {
  ACTIVE_SESSIONS_KEY,
  createSessionManager,
  sessionAlarmNames
} from "../background/session-manager.js";

function createStorage(initialValue = {}) {
  let value = structuredClone(initialValue);
  return {
    async get() {
      return structuredClone(value);
    },
    async set(nextValue) {
      value = { ...value, ...structuredClone(nextValue) };
    },
    snapshot() {
      return structuredClone(value);
    }
  };
}

function createAlarms() {
  const created = [];
  const cleared = [];
  return {
    created,
    cleared,
    async create(name, info) {
      created.push({ name, ...info });
    },
    async clear(name) {
      cleared.push(name);
    }
  };
}

function createSettings() {
  return {
    blockedSites: [
      { domain: "youtube.com", category: "dual-use", enabled: true },
      { domain: "reddit.com", category: "distraction", enabled: true }
    ],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right"
  };
}

function createManager(overrides = {}) {
  let currentTime = 1_000_000;
  const storage = createStorage(overrides.initialValue);
  const alarms = createAlarms();
  const removedTabs = [];
  const tabs = new Map(Object.entries(overrides.tabs ?? {}).map(([id, tab]) => [Number(id), tab]));
  let id = 0;
  const manager = createSessionManager({
    storageArea: storage,
    alarms,
    getSettings: async () => overrides.settings ?? createSettings(),
    getTab: async (tabId) => {
      if (!tabs.has(tabId)) throw new Error("No tab");
      return tabs.get(tabId);
    },
    removeTab: async (tabId) => removedTabs.push(tabId),
    now: () => currentTime,
    createId: () => `session-${++id}`
  });

  return {
    manager,
    storage,
    alarms,
    removedTabs,
    setTime(value) {
      currentTime = value;
    }
  };
}

test("starts a productive domain session and grants every matching tab access", async () => {
  const fixture = createManager();
  const started = await fixture.manager.startSession({
    tabId: 11,
    url: "https://www.youtube.com/watch?v=1",
    mode: "productive",
    durationMinutes: 30,
    logNote: "Finish the report"
  });

  assert.deepEqual(started.session, {
    id: "session-1",
    normalizedDomain: "youtube.com",
    category: "dual-use",
    mode: "productive",
    scope: "domain",
    attachedTabId: null,
    originTabId: 11,
    startedAt: 1_000_000,
    endsAt: 2_800_000,
    warningAt: 2_500_000,
    logNote: "Finish the report",
    status: "active"
  });
  const matchingTabAccess = await fixture.manager.checkAccess({
    tabId: 99,
    url: "https://music.youtube.com/playlist"
  });
  assert.equal(matchingTabAccess.decision, "allow");
  assert.equal(matchingTabAccess.session.originTabId, 11);
  assert.deepEqual(fixture.alarms.created.map(({ name }) => name), sessionAlarmNames("session-1").reverse());
});

test("supports the temporary twenty-second session duration", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 11,
    url: "https://www.youtube.com/watch?v=1",
    mode: "productive",
    durationMinutes: 20 / 60
  });

  assert.equal(session.endsAt - session.startedAt, 20_000);
  assert.equal(session.warningAt, session.startedAt);
  assert.deepEqual(fixture.alarms.created.map(({ name }) => name), [sessionAlarmNames(session.id)[1]]);
});

test("allows a distraction session only in its attached tab", async () => {
  const fixture = createManager();
  await fixture.manager.startSession({
    tabId: 7,
    url: "https://reddit.com/r/test",
    mode: "distraction",
    durationMinutes: 15,
    logNote: "Take a short break"
  });

  assert.equal((await fixture.manager.checkAccess({
    tabId: 7,
    url: "https://www.reddit.com/r/test"
  })).decision, "allow");
  const otherTab = await fixture.manager.checkAccess({
    tabId: 8,
    url: "https://reddit.com/r/test"
  });
  assert.equal(otherTab.decision, "block");
  assert.equal(otherTab.reason, "wrong-tab");
});

test("claims an unclaimed restored distraction session atomically", async () => {
  const fixture = createManager({
    initialValue: {
      [ACTIVE_SESSIONS_KEY]: [{
        id: "restored",
        normalizedDomain: "reddit.com",
        category: "distraction",
        mode: "distraction",
        scope: "attached-tab",
        attachedTabId: null,
        startedAt: 900_000,
        endsAt: 2_000_000,
        warningAt: 1_700_000,
        logNote: "",
        status: "active"
      }]
    }
  });

  const [first, second] = await Promise.all([
    fixture.manager.checkAccess({ tabId: 1, url: "https://reddit.com" }),
    fixture.manager.checkAccess({ tabId: 2, url: "https://reddit.com" })
  ]);

  assert.equal(first.decision, "allow");
  assert.equal(second.decision, "block");
  assert.equal(second.reason, "wrong-tab");
  assert.equal(fixture.storage.snapshot()[ACTIVE_SESSIONS_KEY][0].attachedTabId, 1);
});

test("replaces active same-domain sessions without closing the old distraction tab", async () => {
  const fixture = createManager();
  const first = await fixture.manager.startSession({
    tabId: 1,
    url: "https://reddit.com",
    mode: "distraction",
    durationMinutes: 15
  });
  const second = await fixture.manager.startSession({
    tabId: 2,
    url: "https://reddit.com",
    mode: "distraction",
    durationMinutes: 15
  });

  assert.deepEqual(second.replaced.map((session) => session.id), [first.session.id]);
  assert.equal((await fixture.manager.checkAccess({ tabId: 1, url: "https://reddit.com" })).reason, "wrong-tab");
  assert.deepEqual(fixture.removedTabs, []);
});

test("rejects productive sessions for distraction-only rules", async () => {
  const fixture = createManager();
  await assert.rejects(
    fixture.manager.startSession({
      tabId: 1,
      url: "https://reddit.com",
      mode: "productive",
      durationMinutes: 30
    }),
    /dual-use/
  );
});

test("warning updates session state without changing access", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 1,
    url: "https://youtube.com",
    mode: "productive",
    durationMinutes: 10
  });
  fixture.setTime(session.warningAt);

  const result = await fixture.manager.handleAlarm({ name: sessionAlarmNames(session.id)[0] });
  assert.equal(result.type, "warning");
  assert.equal(result.session.status, "warning");
  assert.equal((await fixture.manager.checkAccess({ tabId: 2, url: "https://youtube.com" })).state, "warning");
});

test("productive expiry softblocks matching tabs and extension restores access", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 1,
    url: "https://youtube.com",
    mode: "productive",
    durationMinutes: 10,
    logNote: "First note"
  });
  fixture.setTime(session.endsAt);

  const expired = await fixture.manager.handleAlarm({ name: sessionAlarmNames(session.id)[1] });
  assert.equal(expired.session.status, "expired");
  assert.equal((await fixture.manager.checkAccess({ tabId: 2, url: "https://youtube.com" })).decision, "softblock");

  const extended = await fixture.manager.extendSession({
    sessionId: session.id,
    durationMinutes: 20,
    logNote: "Progress made"
  });
  assert.equal(extended.session.status, "active");
  assert.equal(extended.session.logNote, "Progress made");
  assert.equal((await fixture.manager.checkAccess({ tabId: 2, url: "https://youtube.com" })).decision, "allow");
});

test("productive extension requires progress and supports the temporary twenty-second duration", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 1,
    url: "https://youtube.com",
    mode: "productive",
    durationMinutes: 10
  });
  fixture.setTime(session.endsAt);
  await fixture.manager.handleAlarm({ name: sessionAlarmNames(session.id)[1] });

  await assert.rejects(
    fixture.manager.extendSession({ sessionId: session.id, durationMinutes: 20 / 60, logNote: "  " }),
    /progress note/
  );
  const extended = await fixture.manager.extendSession({
    sessionId: session.id,
    durationMinutes: 20 / 60,
    logNote: "  Drafted the introduction  "
  });
  assert.equal(extended.session.endsAt - session.endsAt, 20_000);
  assert.equal(extended.session.logNote, "Drafted the introduction");
});

test("ending a session removes it and clears both alarms", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 1,
    url: "https://youtube.com",
    mode: "productive",
    durationMinutes: 10
  });

  const ended = await fixture.manager.endSession(session.id);

  assert.equal(ended.session.id, session.id);
  assert.deepEqual(fixture.storage.snapshot()[ACTIVE_SESSIONS_KEY], []);
  assert.deepEqual(fixture.alarms.cleared, sessionAlarmNames(session.id));
});

test("distraction expiry revalidates the current tab URL before closing", async () => {
  const fixture = createManager({ tabs: { 4: { url: "https://reddit.com/r/test" } } });
  const { session } = await fixture.manager.startSession({
    tabId: 4,
    url: "https://reddit.com/r/test",
    mode: "distraction",
    durationMinutes: 10
  });
  fixture.setTime(session.endsAt);

  await fixture.manager.handleAlarm({ name: sessionAlarmNames(session.id)[1] });
  assert.deepEqual(fixture.removedTabs, [4]);

  const leavingFixture = createManager({ tabs: { 4: { url: "https://example.com" } } });
  const leaving = await leavingFixture.manager.startSession({
    tabId: 4,
    url: "https://reddit.com/r/test",
    mode: "distraction",
    durationMinutes: 10
  });
  leavingFixture.setTime(leaving.session.endsAt);
  await leavingFixture.manager.handleAlarm({ name: sessionAlarmNames(leaving.session.id)[1] });
  assert.deepEqual(leavingFixture.removedTabs, []);
});

test("leaving an attached tab domain removes its session and cancels alarms", async () => {
  const fixture = createManager();
  const { session } = await fixture.manager.startSession({
    tabId: 1,
    url: "https://reddit.com",
    mode: "distraction",
    durationMinutes: 10
  });

  const ended = await fixture.manager.handleTabUpdated(1, "https://example.com");
  assert.equal(ended.reason, "attached_tab_left_domain");
  assert.deepEqual(fixture.storage.snapshot()[ACTIVE_SESSIONS_KEY], []);
  assert.deepEqual(fixture.alarms.cleared.slice(-2).sort(), sessionAlarmNames(session.id).sort());
});

test("initialization prunes expired distraction sessions and keeps productive softblocks", async () => {
  const fixture = createManager({
    initialValue: {
      [ACTIVE_SESSIONS_KEY]: [
        {
          id: "productive",
          normalizedDomain: "youtube.com",
          category: "dual-use",
          mode: "productive",
          scope: "domain",
          attachedTabId: null,
          startedAt: 1,
          endsAt: 999_999,
          warningAt: 900_000,
          logNote: "",
          status: "active"
        },
        {
          id: "distraction",
          normalizedDomain: "reddit.com",
          category: "distraction",
          mode: "distraction",
          scope: "attached-tab",
          attachedTabId: 4,
          startedAt: 1,
          endsAt: 999_999,
          warningAt: 900_000,
          logNote: "",
          status: "active"
        }
      ]
    }
  });

  const initialized = await fixture.manager.initialize();
  assert.deepEqual(initialized.sessions.map((session) => [session.id, session.status]), [["productive", "expired"]]);
});

test("initialization makes a distraction session claimable when its old tab is unavailable", async () => {
  const fixture = createManager({
    initialValue: {
      [ACTIVE_SESSIONS_KEY]: [{
        id: "restart-distraction",
        normalizedDomain: "reddit.com",
        category: "distraction",
        mode: "distraction",
        scope: "attached-tab",
        attachedTabId: 55,
        startedAt: 1,
        endsAt: 2_000_000,
        warningAt: 1_700_000,
        logNote: "",
        status: "active"
      }]
    }
  });

  await fixture.manager.initialize();
  const claimed = await fixture.manager.checkAccess({ tabId: 7, url: "https://reddit.com" });
  assert.equal(claimed.decision, "allow");
  assert.equal(claimed.session.attachedTabId, 7);
});
