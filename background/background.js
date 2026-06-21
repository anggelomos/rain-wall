import { createRegistrationManager } from "./registration-manager.js";
import { createSettingsStorage } from "../shared/settings-storage.js";

const settingsStorage = createSettingsStorage(chrome.storage.sync);
const registrationManager = createRegistrationManager(chrome.scripting);
const REGISTRATION_SETTING_KEYS = new Set(["blockedSites", "allowedHosts"]);

let reconciliationQueue = Promise.resolve();

function scheduleRegistrationReconciliation(reason) {
  const reconcile = async () => {
    try {
      const settings = await settingsStorage.getSettings();
      await registrationManager.reconcile(settings);
    } catch (error) {
      console.error(
        `RainWall registration reconciliation failed (${reason}).`,
        error
      );
    }
  };

  reconciliationQueue = reconciliationQueue.then(reconcile, reconcile);
  return reconciliationQueue;
}

chrome.runtime.onInstalled.addListener(() => {
  void scheduleRegistrationReconciliation("install-or-update");
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") return;

  const affectsRegistrations = Object.keys(changes).some((key) =>
    REGISTRATION_SETTING_KEYS.has(key)
  );
  if (!affectsRegistrations) return;

  void scheduleRegistrationReconciliation("settings-change");
});

void scheduleRegistrationReconciliation("service-worker-startup");
