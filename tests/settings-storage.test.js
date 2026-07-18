import assert from "node:assert/strict";
import test from "node:test";

import { createSettingsStorage } from "../shared/settings-storage.js";

function createFakeStorageArea(initialValue = {}) {
  let value = structuredClone(initialValue);
  const writes = [];

  return {
    writes,
    async get() {
      return structuredClone(value);
    },
    async set(nextValue) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      value = {
        ...value,
        ...structuredClone(nextValue)
      };
      writes.push(structuredClone(nextValue));
    },
    snapshot() {
      return structuredClone(value);
    }
  };
}

test("reads canonical settings and persists field-level repairs", async () => {
  const storageArea = createFakeStorageArea({
    blockedSites: "bad",
    allowedHosts: [" HTTPS://MUSIC.YouTube.com/path "],
    webhookUrl: 42,
    timerPosition: "bottom-left",
    unknown: true
  });
  const settingsStorage = createSettingsStorage(storageArea);

  const settings = await settingsStorage.getSettings();

  assert.deepEqual(settings, {
    blockedSites: [],
    allowedHosts: ["music.youtube.com"],
    webhookUrl: "",
    timerPosition: "bottom-left",
    overlayTheme: "dark"
  });
  assert.deepEqual(storageArea.writes, [settings]);
  assert.equal(storageArea.snapshot().unknown, true);
});

test("does not rewrite storage when settings are already canonical", async () => {
  const canonicalSettings = {
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right",
    overlayTheme: "dark"
  };
  const storageArea = createFakeStorageArea(canonicalSettings);
  const settingsStorage = createSettingsStorage(storageArea);

  assert.deepEqual(await settingsStorage.getSettings(), canonicalSettings);
  assert.deepEqual(storageArea.writes, []);
});

test("saves a complete canonical settings object", async () => {
  const storageArea = createFakeStorageArea();
  const settingsStorage = createSettingsStorage(storageArea);

  const saved = await settingsStorage.saveSettings({
    blockedSites: [
      {
        domain: "HTTPS://WWW.YouTube.com/watch",
        category: "dual-use",
        enabled: true
      }
    ],
    allowedHosts: ["music.youtube.com"],
    webhookUrl: "  https://example.com/webhook  ",
    timerPosition: "top-right",
    overlayTheme: "dark",
    unknown: true
  });

  assert.deepEqual(saved, {
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      }
    ],
    allowedHosts: ["music.youtube.com"],
    webhookUrl: "https://example.com/webhook",
    timerPosition: "top-right",
    overlayTheme: "dark"
  });
  assert.deepEqual(storageArea.writes, [saved]);
});

test("serializes updates so concurrent popup actions do not lose changes", async () => {
  const storageArea = createFakeStorageArea({
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right",
    overlayTheme: "dark"
  });
  const settingsStorage = createSettingsStorage(storageArea);

  const firstUpdate = settingsStorage.updateSettings((settings) => ({
    ...settings,
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  }));
  const secondUpdate = settingsStorage.updateSettings((settings) => ({
    ...settings,
    allowedHosts: ["music.youtube.com"]
  }));

  await Promise.all([firstUpdate, secondUpdate]);

  assert.deepEqual(storageArea.snapshot(), {
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ],
    allowedHosts: ["music.youtube.com"],
    webhookUrl: "",
    timerPosition: "top-right",
    overlayTheme: "dark"
  });
});
