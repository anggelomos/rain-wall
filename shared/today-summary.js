export function startOfLocalDay(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatSummaryMinutes(value) {
  const minutes = Number.isFinite(value) ? Math.max(0, value) : 0;
  return `${Math.round(minutes * 10) / 10} min`;
}

export function summarizeToday(events, timestamp = Date.now()) {
  const start = startOfLocalDay(timestamp);
  const summary = {
    cravingsLogged: 0,
    productiveSessions: 0,
    distractionSessions: 0,
    productiveMinutes: 0,
    distractionMinutes: 0
  };

  for (const entry of Array.isArray(events) ? events : []) {
    const event = entry?.payload ?? entry;
    if (!Number.isFinite(event?.timestamp) || event.timestamp < start || event.timestamp > timestamp) continue;
    if (event.eventType === "craving_logged") summary.cravingsLogged += 1;
    if (event.eventType === "productive_session_logged") summary.productiveSessions += 1;
    if (event.eventType === "session_extended" && event.session?.mode === "productive") {
      summary.productiveMinutes += Number.isFinite(event.session.durationMinutes)
        ? Math.max(0, event.session.durationMinutes)
        : 0;
    }
    if (event.eventType !== "session_started") continue;

    const duration = Number.isFinite(event.session?.durationMinutes)
      ? Math.max(0, event.session.durationMinutes)
      : 0;
    if (event.session?.mode === "productive") summary.productiveMinutes += duration;
    if (event.session?.mode === "distraction") {
      summary.distractionSessions += 1;
      summary.distractionMinutes += duration;
    }
  }
  return summary;
}
