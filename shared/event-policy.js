export function eventsForSessionStart({ site, session, durationMinutes, reflection }) {
  const primaryEventType = session.mode === "productive"
    ? "productive_session_logged"
    : "craving_logged";

  return [
    { eventType: primaryEventType, site, session, reflection },
    {
      eventType: "session_started",
      site,
      session: { ...session, durationMinutes },
      reflection
    }
  ];
}

export function eventsForLogAndClose({ site, logNote, reflection = {} }) {
  return [{
    eventType: "craving_logged",
    site,
    reflection: { ...reflection, logNote }
  }];
}
