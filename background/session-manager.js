import {
  hostCoversHost,
  matchRainWallHost,
  normalizeUrlToHost
} from "../shared/domain-matching.js";

export const ACTIVE_SESSIONS_KEY = "activeSessions";
export const WARNING_OFFSET_MS = 5 * 60 * 1000;

function warningAlarmName(sessionId) {
  return `rainwall-session-warning-${sessionId}`;
}

function expiryAlarmName(sessionId) {
  return `rainwall-session-expiry-${sessionId}`;
}

export function sessionAlarmNames(sessionId) {
  return [warningAlarmName(sessionId), expiryAlarmName(sessionId)];
}

function validStatus(status) {
  return ["active", "warning", "expired"].includes(status)
    ? status
    : "active";
}

function canonicalizeSession(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const normalizedDomain = normalizeUrlToHost(value.normalizedDomain);
  const category = value.category;
  const mode = value.mode;
  const scope = value.scope;
  const startedAt = value.startedAt;
  const endsAt = value.endsAt;
  const warningAt = value.warningAt;

  if (
    typeof value.id !== "string" ||
    !normalizedDomain ||
    !["distraction", "dual-use"].includes(category) ||
    !["productive", "distraction"].includes(mode) ||
    !Number.isFinite(startedAt) ||
    !Number.isFinite(endsAt) ||
    !Number.isFinite(warningAt) ||
    endsAt <= startedAt
  ) {
    return null;
  }

  if (
    (mode === "productive" && (scope !== "domain" || category !== "dual-use")) ||
    (mode === "distraction" && scope !== "attached-tab")
  ) {
    return null;
  }

  const attachedTabId = mode === "distraction" && Number.isInteger(value.attachedTabId)
    ? value.attachedTabId
    : null;
  const originTabId = mode === "productive" && Number.isInteger(value.originTabId)
    ? value.originTabId
    : null;

  return {
    id: value.id,
    normalizedDomain,
    category,
    mode,
    scope,
    attachedTabId,
    originTabId,
    startedAt,
    endsAt,
    warningAt,
    logNote: typeof value.logNote === "string" ? value.logNote : "",
    status: validStatus(value.status)
  };
}

function canonicalizeSessions(value) {
  if (!Array.isArray(value)) return [];

  const ids = new Set();
  return value.reduce((sessions, candidate) => {
    const session = canonicalizeSession(candidate);
    if (!session || ids.has(session.id)) return sessions;

    ids.add(session.id);
    sessions.push(session);
    return sessions;
  }, []);
}

function sessionsEqual(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

function matchingSession(session, domain) {
  return session.normalizedDomain === domain;
}

function sessionIsUnexpired(session, now) {
  return session.endsAt > now && session.status !== "expired";
}

function buildSession({ id, rule, mode, tabId, durationMinutes, logNote, now }) {
  const durationMs = durationMinutes * 60 * 1000;
  const endsAt = now + durationMs;
  const warningAt = Math.max(now, endsAt - WARNING_OFFSET_MS);

  return {
    id,
    normalizedDomain: rule.domain,
    category: rule.category,
    mode,
    scope: mode === "productive" ? "domain" : "attached-tab",
    attachedTabId: mode === "distraction" ? tabId : null,
    originTabId: mode === "productive" ? tabId : null,
    startedAt: now,
    endsAt,
    warningAt,
    logNote: typeof logNote === "string" ? logNote : "",
    status: "active"
  };
}

export function createSessionManager({
  storageArea,
  alarms,
  getSettings,
  getTab = async () => null,
  removeTab = async () => {},
  now = () => Date.now(),
  createId = () => crypto.randomUUID()
}) {
  if (!storageArea?.get || !storageArea?.set) {
    throw new TypeError("A chrome.storage-compatible local area is required.");
  }
  if (!alarms?.create || !alarms?.clear) {
    throw new TypeError("A chrome.alarms-compatible API is required.");
  }
  if (typeof getSettings !== "function") {
    throw new TypeError("A settings reader is required.");
  }

  let mutationQueue = Promise.resolve();

  function enqueue(operation) {
    const result = mutationQueue.then(operation, operation);
    mutationQueue = result.catch(() => {});
    return result;
  }

  async function readSessions() {
    const stored = await storageArea.get(ACTIVE_SESSIONS_KEY);
    const sessions = canonicalizeSessions(stored[ACTIVE_SESSIONS_KEY]);
    if (!sessionsEqual(stored[ACTIVE_SESSIONS_KEY] ?? [], sessions)) {
      await storageArea.set({ [ACTIVE_SESSIONS_KEY]: sessions });
    }
    return sessions;
  }

  async function writeSessions(sessions) {
    await storageArea.set({ [ACTIVE_SESSIONS_KEY]: sessions });
    return sessions;
  }

  async function clearSessionAlarms(sessionId) {
    await Promise.all(sessionAlarmNames(sessionId).map((name) => alarms.clear(name)));
  }

  async function scheduleSessionAlarms(session) {
    if (session.status === "expired") {
      await clearSessionAlarms(session.id);
      return;
    }
    const currentTime = now();
    await alarms.create(expiryAlarmName(session.id), {
      when: Math.max(session.endsAt, currentTime)
    });
    if (session.status === "active" && session.warningAt > currentTime) {
      await alarms.create(warningAlarmName(session.id), {
        when: session.warningAt
      });
    } else {
      await alarms.clear(warningAlarmName(session.id));
    }
  }

  async function scheduleAll(sessions) {
    await Promise.all(sessions.map(scheduleSessionAlarms));
  }

  async function expireSessions(sessions, currentTime) {
    const retained = [];
    const changed = [];
    for (const session of sessions) {
      if (session.endsAt > currentTime) {
        retained.push(session);
        continue;
      }

      if (session.mode === "productive") {
        const expired = { ...session, status: "expired" };
        retained.push(expired);
        if (session.status !== "expired") changed.push(expired);
      } else {
        await clearSessionAlarms(session.id);
        changed.push({ ...session, status: "expired" });
      }
    }
    return { sessions: retained, changed };
  }

  async function findRuleForUrl(url) {
    const settings = await getSettings();
    return matchRainWallHost(url, settings);
  }

  return {
    getSessions() {
      return enqueue(readSessions);
    },

    initialize() {
      return enqueue(async () => {
        const currentTime = now();
        const storedSessions = await readSessions();
        const sessions = [];
        for (const session of storedSessions) {
          if (session.mode !== "distraction" || session.attachedTabId === null) {
            sessions.push(session);
            continue;
          }

          const tab = await getTab(session.attachedTabId).catch(() => null);
          if (!tab) {
            sessions.push({ ...session, attachedTabId: null });
            continue;
          }

          const host = normalizeUrlToHost(tab.url);
          if (host && hostCoversHost(session.normalizedDomain, host)) {
            sessions.push(session);
          } else {
            await clearSessionAlarms(session.id);
          }
        }
        const result = await expireSessions(sessions, currentTime);
        if (!sessionsEqual(storedSessions, result.sessions)) {
          await writeSessions(result.sessions);
        }
        await scheduleAll(result.sessions);
        return { sessions: result.sessions, changed: result.changed };
      });
    },

    async checkAccess({ tabId, url }) {
      const rule = await findRuleForUrl(url);
      if (!rule) {
        return { decision: "allow", session: null, state: null, reason: "unmanaged", rule: null };
      }

      return enqueue(async () => {
        const currentTime = now();
        const sessions = await readSessions();
        const expired = await expireSessions(sessions, currentTime);
        let nextSessions = expired.sessions;
        const domain = rule.domain;
        const productive = nextSessions.find((session) =>
          session.mode === "productive" && matchingSession(session, domain)
        );

        if (productive) {
          if (productive.status === "expired") {
            if (!sessionsEqual(sessions, nextSessions)) await writeSessions(nextSessions);
            return {
              decision: "softblock",
              session: productive,
              state: "expired",
              reason: "productive-expired",
              rule,
              changed: expired.changed
            };
          }
          if (sessionIsUnexpired(productive, currentTime)) {
            if (!sessionsEqual(sessions, nextSessions)) await writeSessions(nextSessions);
            return {
              decision: "allow",
              session: productive,
              state: productive.status,
              reason: null,
              rule,
              changed: expired.changed
            };
          }
        }

        const distraction = nextSessions.find((session) =>
          session.mode === "distraction" &&
          matchingSession(session, domain) &&
          sessionIsUnexpired(session, currentTime)
        );
        if (!distraction) {
          if (!sessionsEqual(sessions, nextSessions)) await writeSessions(nextSessions);
          return {
            decision: "block",
            session: null,
            state: null,
            reason: "no-session",
            rule,
            changed: expired.changed
          };
        }

        if (distraction.attachedTabId === null) {
          const claimed = { ...distraction, attachedTabId: tabId };
          nextSessions = nextSessions.map((session) =>
            session.id === claimed.id ? claimed : session
          );
          await writeSessions(nextSessions);
          return {
            decision: "allow",
            session: claimed,
            state: claimed.status,
            reason: null,
            rule,
            changed: expired.changed
          };
        }

        if (distraction.attachedTabId === tabId) {
          if (!sessionsEqual(sessions, nextSessions)) await writeSessions(nextSessions);
          return {
            decision: "allow",
            session: distraction,
            state: distraction.status,
            reason: null,
            rule,
            changed: expired.changed
          };
        }

        if (!sessionsEqual(sessions, nextSessions)) await writeSessions(nextSessions);
        return {
          decision: "block",
          session: null,
          state: null,
          reason: "wrong-tab",
          rule,
          changed: expired.changed
        };
      });
    },

    async startSession({ tabId, url, mode, durationMinutes, logNote }) {
      const rule = await findRuleForUrl(url);
      if (!rule) throw new Error("The current URL is not a managed site.");
      if (!Number.isInteger(tabId)) throw new Error("A valid tab ID is required.");
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        throw new Error("Duration must be a positive session length.");
      }
      if (!['productive', 'distraction'].includes(mode)) {
        throw new Error("Unknown session mode.");
      }
      if (mode === "productive" && rule.category !== "dual-use") {
        throw new Error("Productive sessions require a dual-use site.");
      }

      return enqueue(async () => {
        const currentTime = now();
        const sessions = await readSessions();
        const expired = await expireSessions(sessions, currentTime);
        const retained = expired.sessions.filter((session) => !(
          session.normalizedDomain === rule.domain && session.mode === mode
        ));
        const replaced = expired.sessions.filter((session) => !retained.includes(session));
        await Promise.all(replaced.map((session) => clearSessionAlarms(session.id)));

        const session = buildSession({
          id: createId(),
          rule,
          mode,
          tabId,
          durationMinutes,
          logNote,
          now: currentTime
        });
        const nextSessions = [...retained, session];
        await writeSessions(nextSessions);
        await scheduleSessionAlarms(session);
        return { sessions: nextSessions, session, replaced };
      });
    },

    extendSession({ sessionId, durationMinutes, logNote }) {
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        return Promise.reject(new Error("Duration must be a positive session length."));
      }
      const progressNote = typeof logNote === "string" ? logNote.trim() : "";
      if (!progressNote) return Promise.reject(new Error("Write a progress note before extending."));

      return enqueue(async () => {
        const sessions = await readSessions();
        const session = sessions.find((candidate) => candidate.id === sessionId);
        if (!session || session.mode !== "productive") {
          throw new Error("Only an existing productive session can be extended.");
        }
        if (!['warning', 'expired'].includes(session.status)) {
          throw new Error("Productive sessions can only be extended while warning or expired.");
        }

        const currentTime = now();
        const endsAt = currentTime + durationMinutes * 60 * 1000;
        const extended = {
          ...session,
          endsAt,
          warningAt: Math.max(currentTime, endsAt - WARNING_OFFSET_MS),
          status: "active",
          logNote: progressNote
        };
        const nextSessions = sessions.map((candidate) =>
          candidate.id === sessionId ? extended : candidate
        );
        await writeSessions(nextSessions);
        await scheduleSessionAlarms(extended);
        return { sessions: nextSessions, session: extended };
      });
    },

    handleAlarm(alarm) {
      if (!alarm?.name?.startsWith("rainwall-session-")) return Promise.resolve(null);

      return enqueue(async () => {
        const sessions = await readSessions();
        const warningSession = sessions.find((session) => alarm.name === warningAlarmName(session.id));
        if (warningSession) {
          if (warningSession.status !== "active" || warningSession.endsAt <= now()) return null;
          const updated = { ...warningSession, status: "warning" };
          const nextSessions = sessions.map((session) =>
            session.id === updated.id ? updated : session
          );
          await writeSessions(nextSessions);
          await alarms.clear(warningAlarmName(updated.id));
          return { type: "warning", sessions: nextSessions, session: updated };
        }

        const expirySession = sessions.find((session) => alarm.name === expiryAlarmName(session.id));
        if (!expirySession || expirySession.endsAt > now()) return null;

        if (expirySession.mode === "productive") {
          if (expirySession.status === "expired") return null;
          const expired = { ...expirySession, status: "expired" };
          const nextSessions = sessions.map((session) =>
            session.id === expired.id ? expired : session
          );
          await writeSessions(nextSessions);
          await clearSessionAlarms(expired.id);
          return { type: "expired", sessions: nextSessions, session: expired };
        }

        const tab = expirySession.attachedTabId === null
          ? null
          : await getTab(expirySession.attachedTabId).catch(() => null);
        const currentHost = normalizeUrlToHost(tab?.url);
        const stillAttached = currentHost && hostCoversHost(expirySession.normalizedDomain, currentHost);
        const nextSessions = sessions.filter((session) => session.id !== expirySession.id);
        await writeSessions(nextSessions);
        await clearSessionAlarms(expirySession.id);
        if (stillAttached) await removeTab(expirySession.attachedTabId);
        return {
          type: "expired",
          sessions: nextSessions,
          session: { ...expirySession, status: "expired" },
          closedTabId: stillAttached ? expirySession.attachedTabId : null
        };
      });
    },

    handleTabUpdated(tabId, url) {
      return enqueue(async () => {
        const sessions = await readSessions();
        const session = sessions.find((candidate) =>
          candidate.mode === "distraction" && candidate.attachedTabId === tabId
        );
        if (!session) return null;

        const host = normalizeUrlToHost(url);
        if (host && hostCoversHost(session.normalizedDomain, host)) return null;

        const nextSessions = sessions.filter((candidate) => candidate.id !== session.id);
        await writeSessions(nextSessions);
        await clearSessionAlarms(session.id);
        return {
          type: "ended",
          reason: "attached_tab_left_domain",
          sessions: nextSessions,
          session
        };
      });
    },

    handleTabRemoved(tabId) {
      return enqueue(async () => {
        const sessions = await readSessions();
        const removed = sessions.filter((session) =>
          session.mode === "distraction" && session.attachedTabId === tabId
        );
        if (removed.length === 0) return null;

        const nextSessions = sessions.filter((session) => !removed.includes(session));
        await writeSessions(nextSessions);
        await Promise.all(removed.map((session) => clearSessionAlarms(session.id)));
        return { type: "ended", reason: "attached-tab-closed", sessions: nextSessions, removed };
      });
    },

    endProductiveSession(sessionId) {
      return enqueue(async () => {
        const sessions = await readSessions();
        const session = sessions.find((candidate) => candidate.id === sessionId);
        if (!session || session.mode !== "productive") {
          throw new Error("An existing productive session is required.");
        }
        const nextSessions = sessions.filter((candidate) => candidate.id !== sessionId);
        await writeSessions(nextSessions);
        await clearSessionAlarms(sessionId);
        return { sessions: nextSessions, session };
      });
    },

    endSession(sessionId) {
      return enqueue(async () => {
        const sessions = await readSessions();
        const session = sessions.find((candidate) => candidate.id === sessionId);
        if (!session) throw new Error("An existing session is required.");
        const nextSessions = sessions.filter((candidate) => candidate.id !== sessionId);
        await writeSessions(nextSessions);
        await clearSessionAlarms(sessionId);
        return { sessions: nextSessions, session };
      });
    }
  };
}
