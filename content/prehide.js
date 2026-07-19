(function () {
  // This runs independently from the runtime content script. It must only
  // establish the pre-paint hidden state; the runtime access decision removes
  // it on an allowed page or keeps it while the blocking UI mounts.
  document.documentElement.setAttribute("data-rainwall-blocking", "true");
})();
