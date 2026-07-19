import {
  canonicalizeSettings,
  createDefaultSettings
} from "./settings-schema.js";

const SETTINGS_KEYS = Object.keys(createDefaultSettings());

function selectSettingsFields(value) {
  return Object.fromEntries(
    SETTINGS_KEYS
      .filter((key) => Object.hasOwn(value, key))
      .map((key) => [key, value[key]])
  );
}

function settingsEqual(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

export function createSettingsStorage(storageArea) {
  if (!storageArea?.get || !storageArea?.set) {
    throw new TypeError("A chrome.storage-compatible area is required.");
  }

  let operationQueue = Promise.resolve();

  function enqueue(operation) {
    const result = operationQueue.then(operation, operation);
    operationQueue = result.catch(() => {});
    return result;
  }

  async function readCanonicalSettings() {
    const storedValue = await storageArea.get(SETTINGS_KEYS);
    const canonicalSettings = canonicalizeSettings(storedValue);
    const storedSettingsFields = selectSettingsFields(storedValue);

    if (!settingsEqual(storedSettingsFields, canonicalSettings)) {
      await storageArea.set(canonicalSettings);
    }

    return canonicalSettings;
  }

  return {
    getSettings() {
      return enqueue(readCanonicalSettings);
    },

    saveSettings(value) {
      return enqueue(async () => {
        const canonicalSettings = canonicalizeSettings(value);
        await storageArea.set(canonicalSettings);
        return canonicalSettings;
      });
    },

    updateSettings(update) {
      if (typeof update !== "function") {
        return Promise.reject(new TypeError("Settings update must be a function."));
      }

      return enqueue(async () => {
        const currentSettings = await readCanonicalSettings();
        const nextValue = await update(structuredClone(currentSettings));
        const canonicalSettings = canonicalizeSettings(nextValue);
        await storageArea.set(canonicalSettings);
        return canonicalSettings;
      });
    }
  };
}
