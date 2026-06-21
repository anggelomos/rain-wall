(function () {
  const blockingAttribute = "data-rainwall-blocking";
  const failOpenDelayMs = 1000;

  document.documentElement.setAttribute(blockingAttribute, "true");

  window.setTimeout(() => {
    document.documentElement.removeAttribute(blockingAttribute);
  }, failOpenDelayMs);
})();
