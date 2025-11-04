// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "closeTab" && sender.tab) {
    // Close the tab that sent the message
    chrome.tabs.remove(sender.tab.id);
    sendResponse({ success: true });
    return;
  }

  if (message.action === "logReflection") {
    handleReflectionLog(message.payload)
      .then((result) => sendResponse(result))
      .catch((error) => {
        console.error("RainWall logReflection failed:", error);
        sendResponse({
          success: false,
          error: error?.message || "log-reflection-failed",
        });
      });
    return true; // Keep the message channel open for async response
  }
});

async function handleReflectionLog(payload = {}) {
  const { tags, log } = payload;

  if (!tags || !Array.isArray(tags) || tags.length === 0) {
    return { success: false, error: "missing-tags" };
  }

  if (!log) {
    return { success: false, error: "missing-log" };
  }

  const { backendEndpoint } = await chrome.storage.sync.get("backendEndpoint");

  if (!backendEndpoint) {
    return { success: false, error: "missing-endpoint" };
  }

  const response = await fetch(backendEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tags,
      log,
    }),
  });

  if (!response.ok) {
    return { success: false, error: `request-failed-${response.status}` };
  }

  return { success: true };
}
