export const LOCAL_EVENTS_KEY = "localEvents";
export const EVENT_SCHEMA_VERSION = 1;
export const EVENT_SOURCE = "rainwall-extension";
export const UNSYNCED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function canonicalReflection(value = {}) {
  return {
    logNote: typeof value?.logNote === "string" ? value.logNote : null,
    bodySensation: Array.isArray(value?.bodySensation) ? value.bodySensation : [],
    bodyLocation: Array.isArray(value?.bodyLocation) ? value.bodyLocation : [],
    emotion: Array.isArray(value?.emotion) ? value.emotion : [],
    nurtureIntention: typeof value?.nurtureIntention === "string" ? value.nurtureIntention : null,
    triggerChecklist: {
      cue: value?.triggerChecklist?.cue ?? null,
      precedingActivity: value?.triggerChecklist?.precedingActivity ?? null,
      emotionalContext: value?.triggerChecklist?.emotionalContext ?? null,
      unmetNeed: value?.triggerChecklist?.unmetNeed ?? null,
      story: value?.triggerChecklist?.story ?? null
    },
    progress: typeof value?.progress === "string" ? value.progress : null
  };
}

function canonicalTab(value = {}) {
  return {
    closeActionId: typeof value?.closeActionId === "string" ? value.closeActionId : null,
    closedTabs: Array.isArray(value?.closedTabs) ? value.closedTabs : []
  };
}

function isPayload(value) {
  return value && typeof value === "object" && typeof value.eventId === "string" &&
    typeof value.eventType === "string" && Number.isFinite(value.timestamp);
}

function logTypeFor(eventType, session, existingValue) {
  if (["productive", "distraction"].includes(existingValue)) return existingValue;
  if (["productive", "distraction"].includes(session?.mode)) return session.mode;
  return eventType === "craving_logged" ? "distraction" : null;
}

export function createEventRecord({ eventId, eventType, timestamp, site, session = null, reflection = null, tab = null }) {
  return {
    payload: {
      schemaVersion: EVENT_SCHEMA_VERSION,
      eventId,
      eventType,
      logType: logTypeFor(eventType, session),
      timestamp,
      source: EVENT_SOURCE,
      site: site ?? null,
      session: session ?? null,
      reflection: canonicalReflection(reflection),
      tab: canonicalTab(tab)
    },
    delivery: {
      eventStatus: "pending",
      attemptCount: 0,
      lastAttemptAt: null,
      nextAttemptAt: null,
      firstFailedAt: null,
      discardAt: timestamp + UNSYNCED_RETENTION_MS,
      lastError: null,
      syncedAt: null,
      discardedAt: null
    }
  };
}

function canonicalRecord(value) {
  if (isPayload(value?.payload)) {
    return {
      payload: {
        ...value.payload,
        logType: logTypeFor(value.payload.eventType, value.payload.session, value.payload.logType)
      },
      delivery: {
        eventStatus: value.delivery?.eventStatus ?? "pending",
        attemptCount: Number.isInteger(value.delivery?.attemptCount) ? value.delivery.attemptCount : 0,
        lastAttemptAt: value.delivery?.lastAttemptAt ?? null,
        nextAttemptAt: value.delivery?.nextAttemptAt ?? null,
        firstFailedAt: value.delivery?.firstFailedAt ?? null,
        discardAt: value.delivery?.discardAt ?? value.payload.timestamp + UNSYNCED_RETENTION_MS,
        lastError: value.delivery?.lastError ?? null,
        syncedAt: value.delivery?.syncedAt ?? null,
        discardedAt: value.delivery?.discardedAt ?? null
      }
    };
  }
  if (!isPayload(value)) return null;
  const { eventStatus, attemptCount, nextAttemptAt, lastError, ...payloadFields } = value;
  return {
    payload: {
      schemaVersion: EVENT_SCHEMA_VERSION,
      source: EVENT_SOURCE,
      ...payloadFields,
      logType: logTypeFor(value.eventType, value.session, value.logType),
      reflection: canonicalReflection(value.reflection),
      tab: canonicalTab(value.tab)
    },
    delivery: {
      eventStatus: eventStatus ?? "pending",
      attemptCount: Number.isInteger(attemptCount) ? attemptCount : 0,
      lastAttemptAt: null,
      nextAttemptAt: nextAttemptAt ?? null,
      firstFailedAt: null,
      discardAt: value.timestamp + UNSYNCED_RETENTION_MS,
      lastError: lastError ?? null,
      syncedAt: null,
      discardedAt: null
    }
  };
}

export function createEventStore(storageArea, { now = () => Date.now(), createId = () => crypto.randomUUID() } = {}) {
  if (!storageArea?.get || !storageArea?.set) throw new TypeError("A chrome.storage-compatible local area is required.");
  let queue = Promise.resolve();
  const enqueue = (operation) => {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  };
  async function read() {
    const value = await storageArea.get(LOCAL_EVENTS_KEY);
    return Array.isArray(value[LOCAL_EVENTS_KEY])
      ? value[LOCAL_EVENTS_KEY].map(canonicalRecord).filter(Boolean)
      : [];
  }
  async function write(records) {
    await storageArea.set({ [LOCAL_EVENTS_KEY]: records });
    return records;
  }
  return {
    list() { return enqueue(read); },
    append({ eventType, site, session, reflection, tab }) {
      return enqueue(async () => {
        const records = await read();
        const record = createEventRecord({ eventId: createId(), eventType, timestamp: now(), site, session, reflection, tab });
        await write([...records, record]);
        return record;
      });
    },
    update(eventId, updater) {
      return enqueue(async () => {
        const records = await read();
        let updated = null;
        const next = records.map((record) => {
          if (record.payload.eventId !== eventId) return record;
          updated = updater(structuredClone(record));
          return updated;
        });
        if (updated) await write(next);
        return updated;
      });
    },
    replace(records) { return enqueue(() => write(records)); }
  };
}
