export const EVENT_RETRY_ALARM = "rainwall-event-retry";
export const EVENT_RETENTION_ALARM = "rainwall-event-retention";
export const RETRY_DELAYS_MS = [5, 10, 30, 60, 360].map((minutes) => minutes * 60 * 1000);
export const DAILY_RETRY_MS = 24 * 60 * 60 * 1000;
export const SYNCED_RETENTION_MS = 14 * DAILY_RETRY_MS;
export const SYNCED_RECORD_CAP = 1000;

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function retryDelay(attemptCount) {
  return attemptCount <= RETRY_DELAYS_MS.length
    ? RETRY_DELAYS_MS[Math.max(0, attemptCount - 1)]
    : DAILY_RETRY_MS;
}

export function applyRetention(records, currentTime, { daily = false } = {}) {
  const previouslyDiscarded = new Set(records.filter((record) => record.delivery.eventStatus === "discarded"));
  let retained = records.map((record) => {
    const delivery = record.delivery;
    if (["pending", "retrying"].includes(delivery.eventStatus) && delivery.discardAt <= currentTime) {
      return { ...record, delivery: { ...delivery, eventStatus: "discarded", discardedAt: currentTime, nextAttemptAt: null, lastError: delivery.lastError ?? "Webhook delivery expired after 30 days." } };
    }
    return record;
  }).filter((record) => {
    if (daily && previouslyDiscarded.has(record)) return false;
    return !(record.delivery.eventStatus === "synced" && record.delivery.syncedAt < currentTime - SYNCED_RETENTION_MS);
  });

  const synced = retained.filter((record) => record.delivery.eventStatus === "synced")
    .sort((a, b) => (a.delivery.syncedAt ?? 0) - (b.delivery.syncedAt ?? 0));
  const remove = new Set(synced.slice(0, Math.max(0, synced.length - SYNCED_RECORD_CAP)));
  retained = retained.filter((record) => !remove.has(record));
  return retained;
}

export function createEventSync({ eventStore, alarms, getWebhookUrl, fetchFn = fetch, now = () => Date.now() }) {
  let operationQueue = Promise.resolve();
  function enqueue(operation) {
    const result = operationQueue.then(operation, operation);
    operationQueue = result.catch(() => {});
    return result;
  }
  async function schedule(records) {
    const dueTimes = records.filter((record) => ["pending", "retrying"].includes(record.delivery.eventStatus))
      .map((record) => record.delivery.nextAttemptAt ?? now());
    await alarms.clear(EVENT_RETRY_ALARM);
    if (dueTimes.length) await alarms.create(EVENT_RETRY_ALARM, { when: Math.max(now(), Math.min(...dueTimes)) });
  }

  async function prune(options = {}) {
    const records = await eventStore.list();
    const retained = applyRetention(records, now(), options);
    if (JSON.stringify(records) !== JSON.stringify(retained)) await eventStore.replace(retained);
    return retained;
  }

  async function deliverRecord(record, webhookUrl) {
    const attemptedAt = now();
    try {
      const response = await fetchFn(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record.payload),
        signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok) throw new Error(`Webhook returned HTTP ${response.status}.`);
      return eventStore.update(record.payload.eventId, (current) => ({
        ...current,
        delivery: { ...current.delivery, eventStatus: "synced", lastAttemptAt: attemptedAt, nextAttemptAt: null, lastError: null, syncedAt: attemptedAt }
      }));
    } catch (error) {
      return eventStore.update(record.payload.eventId, (current) => {
        const attemptCount = current.delivery.attemptCount + 1;
        return { ...current, delivery: { ...current.delivery, eventStatus: "retrying", attemptCount, lastAttemptAt: attemptedAt, firstFailedAt: current.delivery.firstFailedAt ?? attemptedAt, nextAttemptAt: attemptedAt + retryDelay(attemptCount), lastError: errorMessage(error) } };
      });
    }
  }

  return {
    initialize() { return enqueue(async () => {
      await alarms.create(EVENT_RETENTION_ALARM, { periodInMinutes: 24 * 60, delayInMinutes: 24 * 60 });
      const records = await prune();
      if ((await getWebhookUrl()).trim()) await schedule(records);
      else await alarms.clear(EVENT_RETRY_ALARM);
    }); },
    queue() { return enqueue(async () => {
      if ((await getWebhookUrl()).trim()) await schedule(await eventStore.list());
      else await alarms.clear(EVENT_RETRY_ALARM);
    }); },
    deliverDue() { return enqueue(async () => {
      const webhookUrl = (await getWebhookUrl()).trim();
      let records = await prune();
      if (webhookUrl) {
        const due = records.filter((record) => ["pending", "retrying"].includes(record.delivery.eventStatus) && (record.delivery.nextAttemptAt ?? 0) <= now());
        for (const record of due) await deliverRecord(record, webhookUrl);
        records = await prune();
      }
      if (webhookUrl) await schedule(records);
      else await alarms.clear(EVENT_RETRY_ALARM);
    }); },
    runDailyRetention() { return enqueue(async () => { const records = await prune({ daily: true }); await schedule(records); }); }
  };
}
