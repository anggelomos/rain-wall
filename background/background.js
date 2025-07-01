// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'closeTab' && sender.tab) {
    // Close the tab that sent the message
    chrome.tabs.remove(sender.tab.id);
    sendResponse({ success: true });
  }
});
