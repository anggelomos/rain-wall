(function () {
  const blockingAttribute = "data-rainwall-blocking";
  const failOpenDelayMs = 1000;
  const root = document.documentElement;

  function reveal() {
    root.removeAttribute(blockingAttribute);
  }

  root.setAttribute(blockingAttribute, "true");

  // M1 has no blocking overlay, so reveal before the browser can paint. This
  // must not depend on execution order across separate registrations.
  queueMicrotask(reveal);
  window.setTimeout(reveal, failOpenDelayMs);
})();
