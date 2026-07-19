import { createRegistrationManager } from "./registration-manager.js";
import { createSessionManager } from "./session-manager.js";
import { setTabMediaPaused } from "./media-control.js";
import { matchRainWallHost, normalizeUrlToHost } from "../shared/domain-matching.js";
import { createEventStore } from "../shared/event-store.js";
import { eventsForLogAndClose, eventsForSessionStart } from "../shared/event-policy.js";
import { createEventSync, EVENT_RETENTION_ALARM, EVENT_RETRY_ALARM } from "./event-sync.js";
import { createSettingsStorage } from "../shared/settings-storage.js";

const settingsStorage = createSettingsStorage(chrome.storage.sync);
const registrationManager = createRegistrationManager(chrome.scripting);
const eventStore = createEventStore(chrome.storage.local);
const eventSync = createEventSync({
  eventStore,
  alarms: chrome.alarms,
  getWebhookUrl: async () => (await settingsStorage.getSettings()).webhookUrl
});
const sessionManager = createSessionManager({
  storageArea: chrome.storage.local,
  alarms: chrome.alarms,
  getSettings: () => settingsStorage.getSettings(),
  getTab: (tabId) => chrome.tabs.get(tabId),
  removeTab: (tabId) => chrome.tabs.remove(tabId)
});
const REGISTRATION_SETTING_KEYS = new Set(["blockedSites", "allowedHosts"]);
const developmentFeaturesEnabled = chrome.runtime.getManifest().version_name === "development";

let reconciliationQueue = Promise.resolve();

async function recordEvent(event) {
  const record = await eventStore.append(event);
  await eventSync.queue();
  return record;
}

function scheduleRegistrationReconciliation(reason) {
  const reconcile = async () => {
    try {
      const [settings, activeSessions] = await Promise.all([
        settingsStorage.getSettings(),
        sessionManager.getSessions()
      ]);
      await registrationManager.reconcile(settings, activeSessions);
    } catch (error) {
      console.error(
        `RainWall registration reconciliation failed (${reason}).`,
        error
      );
    }
  };

  reconciliationQueue = reconciliationQueue.then(reconcile, reconcile);
  return reconciliationQueue;
}

async function matchingTabs(domain) {
  const settings = await settingsStorage.getSettings();
  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => matchRainWallHost(tab.url, settings)?.domain === domain);
}

async function eventSite(url) {
  const settings = await settingsStorage.getSettings();
  const rule = matchRainWallHost(url, settings);
  if (!rule) throw new Error("The current URL is not a managed site.");
  return {
    hostname: normalizeUrlToHost(url),
    normalizedDomain: rule.domain,
    category: rule.category
  };
}

function eventSession(session) {
  return {
    id: session.id,
    mode: session.mode,
    scope: session.scope,
    durationMinutes: Math.round((session.endsAt - session.startedAt) / 60_000),
    startedAt: session.startedAt,
    endedAt: null,
    endReason: null
  };
}

function siteForSession(session) {
  return {
    hostname: session.normalizedDomain,
    normalizedDomain: session.normalizedDomain,
    category: session.category
  };
}

function endedEventSession(session, endedAt, endReason) {
  return { ...eventSession(session), endedAt, endReason };
}

function tabSummary(tab) {
  return {
    id: tab.id,
    title: typeof tab.title === "string" ? tab.title : "Untitled tab",
    url: typeof tab.url === "string" ? tab.url : ""
  };
}

async function notifySessionChange(change) {
  const session = change?.session;
  if (!session) return;

  const type = change.type === "expired"
    ? "RAINWALL_SESSION_EXPIRED"
    : "RAINWALL_SESSION_UPDATED";
  let tabs = [];
  if (session.mode === "productive") {
    tabs = await matchingTabs(session.normalizedDomain);
  } else if (Number.isInteger(session.attachedTabId)) {
    tabs = [{ id: session.attachedTabId }];
  }

  if (session.mode === "productive") {
    const pauseMedia = change.type === "expired";
    const releaseMedia = ["started", "extended", "ended"].includes(change.type);
    if (pauseMedia || releaseMedia) {
      await setTabMediaPaused(
        chrome.scripting,
        Number.isInteger(session.originTabId) ? [session.originTabId] : [],
        pauseMedia
      );
    }
  }

  await Promise.all(tabs.map(async (tab) => {
    try {
      await chrome.tabs.sendMessage(tab.id, { type, session });
    } catch {
      // A tab may navigate or close between the query and notification.
    }
  }));
}

async function applySessionChange(change, reason) {
  if (!change) return;
  await scheduleRegistrationReconciliation(reason);
  await notifySessionChange(change);
}

async function pruneOrphanedProductiveSoftblocks() {
  const sessions = await sessionManager.getSessions();
  for (const session of sessions) {
    if (session.mode !== "productive" || session.status !== "expired") continue;
    if ((await matchingTabs(session.normalizedDomain)).length > 0) continue;
    const result = await sessionManager.endProductiveSession(session.id).catch(() => null);
    if (result) await applySessionChange({ type: "ended", session: result.session }, "orphaned-productive-softblock");
  }
}

async function startBackground() {
  const initialized = await sessionManager.initialize();
  await eventSync.initialize();
  await scheduleRegistrationReconciliation("service-worker-startup");
  await Promise.all(initialized.changed.map((session) =>
    notifySessionChange({ type: "expired", session })
  ));
}

const backgroundReady = startBackground().catch((error) => {
  console.error("RainWall background startup failed.", error);
});

async function handleMessage(message, sender) {
  await backgroundReady;
  const tabId = sender.tab?.id;

  switch (message?.type) {
    case "RAINWALL_CHECK_ACCESS":
    case "CHECK_ACCESS": {
      if (!Number.isInteger(tabId)) throw new Error("Access checks require a tab sender.");
      const decision = await sessionManager.checkAccess({ tabId, url: message.url });
      for (const session of decision.changed ?? []) {
        await recordEvent({
          eventType: "session_expired",
          site: siteForSession(session),
          session: endedEventSession(session, session.endsAt, null)
        });
        await applySessionChange({ type: "expired", session }, "access-expiry-repair");
      }
      if (
        decision.decision === "softblock" &&
        decision.session?.originTabId === tabId
      ) {
        await setTabMediaPaused(chrome.scripting, [tabId], true);
      }
      const currentSettings = await settingsStorage.getSettings();
      return {
        ...decision,
        blocked: decision.decision !== "allow",
        normalizedDomain: decision.rule?.domain ?? null,
        category: decision.rule?.category ?? null,
        overlayTheme: currentSettings.overlayTheme,
        timerPosition: currentSettings.timerPosition
      };
    }

    case "START_SESSION": {
      if (!Number.isInteger(tabId)) throw new Error("Sessions require a tab sender.");
      if (message.durationMinutes === 20 / 60 && !developmentFeaturesEnabled) {
        throw new Error("The temporary 20-second duration is available only in development builds.");
      }
      const result = await sessionManager.startSession({
        tabId,
        url: message.url,
        mode: message.mode,
        durationMinutes: message.durationMinutes,
        logNote: message.logNote
      });
      const site = await eventSite(message.url);
      const reflection = message.reflection ?? { logNote: result.session.logNote };
      const events = eventsForSessionStart({
        site,
        session: eventSession(result.session),
        durationMinutes: message.durationMinutes,
        reflection
      });
      for (const event of events) await recordEvent(event);
      await applySessionChange({ type: "started", session: result.session }, "session-started");
      return result;
    }

    case "LOG_CRAVING_AND_CLOSE": {
      if (!Number.isInteger(tabId)) throw new Error("Craving logs require a tab sender.");
      const logNote = typeof message.logNote === "string" ? message.logNote.trim() : "";
      if (!logNote) throw new Error("Write a craving note before closing the tab.");
      const events = eventsForLogAndClose({
        site: await eventSite(message.url),
        logNote,
        reflection: message.reflection
      });
      for (const event of events) await recordEvent(event);
      return { logged: true };
    }

    case "CLOSE_CURRENT_TAB": {
      if (!Number.isInteger(tabId)) throw new Error("Closing requires a tab sender.");
      await chrome.tabs.remove(tabId);
      return { closedTabId: tabId };
    }

    case "SET_TIMER_POSITION": {
      const validPositions = new Set(["top-right", "bottom-right", "bottom-left", "top-left"]);
      if (!validPositions.has(message.position)) throw new Error("Unknown timer position.");
      await settingsStorage.updateSettings((current) => ({ ...current, timerPosition: message.position }));
      return { position: message.position };
    }

    case "END_SESSION": {
      const result = await sessionManager.endSession(message.sessionId);
      await recordEvent({
        eventType: "session_ended",
        site: siteForSession(result.session),
        session: endedEventSession(result.session, Date.now(), "ended_early")
      });
      await applySessionChange({ type: "ended", session: result.session }, "session-ended-early");
      return result;
    }

    case "EXTEND_SESSION": {
      const progress = typeof message.logNote === "string" ? message.logNote.trim() : "";
      if (!progress) throw new Error("Write a progress note before extending.");
      if (message.durationMinutes === 20 / 60 && !developmentFeaturesEnabled) {
        throw new Error("The temporary 20-second duration is available only in development builds.");
      }
      const result = await sessionManager.extendSession({
        sessionId: message.sessionId,
        durationMinutes: message.durationMinutes,
        logNote: progress
      });
      await recordEvent({
        eventType: "session_extended",
        site: {
          hostname: result.session.normalizedDomain,
          normalizedDomain: result.session.normalizedDomain,
          category: result.session.category
        },
        session: { ...eventSession(result.session), durationMinutes: message.durationMinutes },
        reflection: { progress }
      });
      await applySessionChange({ type: "extended", session: result.session }, "session-extended");
      return result;
    }

    case "LIST_DOMAIN_TABS": {
      const sessions = await sessionManager.getSessions();
      const session = sessions.find((candidate) => candidate.id === message.sessionId);
      if (!session || session.mode !== "productive") {
        throw new Error("An existing productive session is required.");
      }
      const tabs = await matchingTabs(session.normalizedDomain);
      return { tabs: tabs.filter((tab) => Number.isInteger(tab.id)).map(tabSummary) };
    }

    case "CLOSE_ALL_DOMAIN_TABS": {
      if (message.confirmed !== true) {
        throw new Error("Closing all domain tabs requires confirmation.");
      }
      const result = await sessionManager.endProductiveSession(message.sessionId);
      const tabs = await matchingTabs(result.session.normalizedDomain);
      const listedTabs = tabs.filter((tab) => Number.isInteger(tab.id)).map(tabSummary);
      await recordEvent({
        eventType: "session_ended",
        site: siteForSession(result.session),
        session: endedEventSession(result.session, Date.now(), "user_closed_all_domain_tabs")
      });
      await applySessionChange({ type: "ended", session: result.session }, "productive-session-ended");
      const tabIds = listedTabs.map((tab) => tab.id);
      const closeResults = await Promise.allSettled(tabIds.map((id) => chrome.tabs.remove(id)));
      const closedTabs = listedTabs.map((tab, index) => {
        const outcome = closeResults[index];
        return outcome?.status === "fulfilled"
          ? { ...tab, result: "closed", error: null }
          : { ...tab, result: "failed", error: outcome?.reason?.message ?? "Tab could not be closed." };
      });
      await recordEvent({
        eventType: "tab_closed",
        site: {
          hostname: result.session.normalizedDomain,
          normalizedDomain: result.session.normalizedDomain,
          category: result.session.category
        },
        session: { ...eventSession(result.session), endedAt: Date.now(), endReason: "user_closed_all_domain_tabs" },
        tab: { closeActionId: crypto.randomUUID(), closedTabs }
      });
      return { closedTabIds: tabIds };
    }

    default:
      return undefined;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void backgroundReady.then(() => scheduleRegistrationReconciliation("install-or-update"));
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") return;

  if (changes.webhookUrl) void backgroundReady.then(() => eventSync.queue());

  const affectsRegistrations = Object.keys(changes).some((key) =>
    REGISTRATION_SETTING_KEYS.has(key)
  );
  if (!affectsRegistrations) return;

  void scheduleRegistrationReconciliation("settings-change");
});

chrome.alarms.onAlarm.addListener((alarm) => {
  void backgroundReady.then(async () => {
    if (alarm.name === EVENT_RETRY_ALARM) {
      await eventSync.deliverDue();
      return;
    }
    if (alarm.name === EVENT_RETENTION_ALARM) {
      await eventSync.runDailyRetention();
      return;
    }
    const change = await sessionManager.handleAlarm(alarm);
    if (change?.type === "expired") {
      await recordEvent({
        eventType: "session_expired",
        site: siteForSession(change.session),
        session: endedEventSession(change.session, change.session.endsAt, null)
      });
      if (change.session.mode === "distraction" && Number.isInteger(change.session.attachedTabId)) {
        await recordEvent({
          eventType: "tab_closed",
          site: siteForSession(change.session),
          session: endedEventSession(change.session, change.session.endsAt, null),
          tab: {
            closeActionId: crypto.randomUUID(),
            closedTabs: [{
              id: change.session.attachedTabId,
              title: null,
              url: null,
              result: change.closedTabId === change.session.attachedTabId ? "closed" : "skipped",
              error: change.closedTabId === change.session.attachedTabId ? null : "Tab no longer matched the session domain."
            }]
          }
        });
      }
    }
    await applySessionChange(change, "session-alarm");
  }).catch((error) => console.error("RainWall alarm handling failed.", error));
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.url) return;
  void backgroundReady.then(async () => {
    const change = await sessionManager.handleTabUpdated(tabId, changeInfo.url);
    if (change?.type === "ended") {
      await recordEvent({
        eventType: "session_ended",
        site: siteForSession(change.session),
        session: endedEventSession(change.session, Date.now(), change.reason)
      });
    }
    await applySessionChange(change, "attached-tab-navigation");
  }).catch((error) => console.error("RainWall tab update handling failed.", error));
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void backgroundReady.then(async () => {
    const change = await sessionManager.handleTabRemoved(tabId);
    await applySessionChange(change, "attached-tab-close");
    await pruneOrphanedProductiveSoftblocks();
  }).catch((error) => console.error("RainWall tab close handling failed.", error));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (![
    "RAINWALL_CHECK_ACCESS",
    "CHECK_ACCESS",
    "START_SESSION",
    "LOG_CRAVING_AND_CLOSE",
    "CLOSE_CURRENT_TAB",
    "SET_TIMER_POSITION",
    "END_SESSION",
    "EXTEND_SESSION",
    "LIST_DOMAIN_TABS",
    "CLOSE_ALL_DOMAIN_TABS"
  ].includes(message?.type)) {
    return undefined;
  }

  void handleMessage(message, sender)
    .then((response) => sendResponse({ ok: true, ...response }))
    .catch((error) => {
      console.error("RainWall message handling failed.", error);
      sendResponse({ ok: false, error: error.message });
    });
  return true;
});
