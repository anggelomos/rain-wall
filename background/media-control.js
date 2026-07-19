export function installMediaPauseGuard() {
  const stateKey = "__rainWallMediaPauseGuard";
  const existing = globalThis[stateKey];
  if (existing) {
    existing.pauseAll();
    return;
  }

  const pauseElement = (element) => {
    if (element instanceof HTMLMediaElement && !element.paused) element.pause();
  };
  const pauseAll = () => document.querySelectorAll("audio,video").forEach(pauseElement);
  const onPlay = (event) => pauseElement(event.target);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        pauseElement(node);
        node.querySelectorAll?.("audio,video").forEach(pauseElement);
      }
    }
  });

  document.addEventListener("play", onPlay, true);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  globalThis[stateKey] = { observer, onPlay, pauseAll };
  pauseAll();
}

export function releaseMediaPauseGuard() {
  const stateKey = "__rainWallMediaPauseGuard";
  const state = globalThis[stateKey];
  if (!state) return;
  document.removeEventListener("play", state.onPlay, true);
  state.observer.disconnect();
  delete globalThis[stateKey];
}

export async function setTabMediaPaused(scripting, tabIds, paused) {
  const func = paused ? installMediaPauseGuard : releaseMediaPauseGuard;
  await Promise.all(tabIds.map(async (tabId) => {
    try {
      await scripting.executeScript({ target: { tabId, allFrames: true }, func });
    } catch {
      // Restricted or disappearing frames must not break session transitions.
    }
  }));
}
