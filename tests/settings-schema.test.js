import assert from "node:assert/strict";
import test from "node:test";

import {
  canonicalizeSettings,
  createDefaultSettings,
  createDefaultTrackerLabel,
  setBlockedSiteCategory,
  validateTitleReplacement
} from "../shared/settings-schema.js";

test("creates independent default settings objects", () => {
  const first = createDefaultSettings();
  const second = createDefaultSettings();

  assert.deepEqual(first, {
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right",
    overlayTheme: "dark"
  });

  first.blockedSites.push({ domain: "example.com" });
  first.allowedHosts.push("allowed.example.com");

  assert.deepEqual(second.blockedSites, []);
  assert.deepEqual(second.allowedHosts, []);
});

test("repairs malformed top-level settings field by field", () => {
  assert.deepEqual(
    canonicalizeSettings({
      blockedSites: "bad",
      allowedHosts: null,
      webhookUrl: 42,
      timerPosition: "bottom-left",
      unknown: true
    }),
    {
      blockedSites: [],
      allowedHosts: [],
      webhookUrl: "",
      timerPosition: "bottom-left",
      overlayTheme: "dark"
    }
  );
});

test("repairs the retired light overlay preference to dark", () => {
  assert.equal(canonicalizeSettings({ overlayTheme: "light" }).overlayTheme, "dark");
});

test("normalizes and deduplicates allowed hosts while dropping invalid entries", () => {
  const settings = canonicalizeSettings({
    allowedHosts: [
      " HTTPS://MUSIC.YouTube.com/path ",
      "music.youtube.com",
      "localhost",
      42,
      "future.example.com"
    ]
  });

  assert.deepEqual(settings.allowedHosts, [
    "music.youtube.com",
    "future.example.com"
  ]);
});

test("normalizes blocked rules and drops malformed entries", () => {
  const settings = canonicalizeSettings({
    blockedSites: [
      {
        domain: " HTTPS://WWW.YouTube.com/watch ",
        category: "dual-use",
        enabled: true,
        trackerLabel: "  productive-video  ",
        titleReplacement: null,
        unknown: "discard me"
      },
      {
        domain: "localhost",
        category: "distraction",
        enabled: true
      },
      null
    ]
  });

  assert.deepEqual(settings.blockedSites, [
    {
      domain: "youtube.com",
      category: "dual-use",
      enabled: true,
      trackerLabel: "productive-video",
      titleReplacement: null
    }
  ]);
});

test("defaults invalid rule fields without dropping a valid domain", () => {
  const settings = canonicalizeSettings({
    blockedSites: [
      {
        domain: "reddit.com",
        category: "unknown",
        enabled: "yes",
        trackerLabel: "ignored",
        titleReplacement: {
          pattern: "[",
          replaceWith: "invalid",
          flags: "gi"
        }
      },
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: false,
        trackerLabel: "\n",
        titleReplacement: {
          pattern: "[",
          replaceWith: "broken",
          flags: "gi"
        }
      }
    ]
  });

  assert.deepEqual(settings.blockedSites, [
    {
      domain: "reddit.com",
      category: "distraction",
      enabled: true
    },
    {
      domain: "youtube.com",
      category: "dual-use",
      enabled: false,
      trackerLabel: "productive-youtube",
      titleReplacement: null
    }
  ]);
});

test("deduplicates and repairs overlapping blocked rules deterministically", () => {
  const settings = canonicalizeSettings({
    blockedSites: [
      {
        domain: "music.youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-music"
      },
      {
        domain: "https://www.music.youtube.com/path",
        category: "distraction",
        enabled: false
      },
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      },
      {
        domain: "studio.youtube.com",
        category: "dual-use",
        enabled: true
      },
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: false
      }
    ]
  });

  assert.deepEqual(settings.blockedSites, [
    {
      domain: "youtube.com",
      category: "distraction",
      enabled: true
    },
    {
      domain: "reddit.com",
      category: "distraction",
      enabled: false
    }
  ]);
});

test("creates readable default tracker labels", () => {
  assert.equal(createDefaultTrackerLabel("youtube.com"), "productive-youtube");
  assert.equal(
    createDefaultTrackerLabel("music.youtube.com"),
    "productive-music"
  );
});

test("validates and canonicalizes title replacement configuration", () => {
  assert.deepEqual(
    validateTitleReplacement({
      pattern: "(rain)wall",
      replaceWith: "  productive-$1  ",
      flags: "i"
    }),
    {
      valid: true,
      value: {
        pattern: "(rain)wall",
        replaceWith: "productive-$1",
        flags: "gi"
      },
      error: null
    }
  );

  assert.deepEqual(
    validateTitleReplacement({
      pattern: "rainwall",
      replaceWith: "x".repeat(50),
      flags: ""
    }),
    {
      valid: true,
      value: {
        pattern: "rainwall",
        replaceWith: "x".repeat(50),
        flags: "g"
      },
      error: null
    }
  );
});

test("rejects invalid title replacement configuration", () => {
  const cases = [
    {
      input: { pattern: "[", replaceWith: "productive", flags: "gi" },
      error: "invalid-pattern"
    },
    {
      input: { pattern: "rain", replaceWith: "   ", flags: "gi" },
      error: "empty-replacement"
    },
    {
      input: { pattern: "rain", replaceWith: "one\ntwo", flags: "gi" },
      error: "replacement-newline"
    },
    {
      input: {
        pattern: "rain",
        replaceWith: "x".repeat(51),
        flags: "gi"
      },
      error: "replacement-too-long"
    }
  ];

  for (const { input, error } of cases) {
    assert.deepEqual(validateTitleReplacement(input), {
      valid: false,
      value: null,
      error
    });
  }
});

test("category transitions add and remove dual-use-only fields", () => {
  assert.deepEqual(
    setBlockedSiteCategory(
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      },
      "dual-use"
    ),
    {
      domain: "youtube.com",
      category: "dual-use",
      enabled: true,
      trackerLabel: "productive-youtube",
      titleReplacement: null
    }
  );

  assert.deepEqual(
    setBlockedSiteCategory(
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-video",
        titleReplacement: {
          pattern: "youtube",
          replaceWith: "productive-youtube",
          flags: "gi"
        }
      },
      "distraction"
    ),
    {
      domain: "youtube.com",
      category: "distraction",
      enabled: true
    }
  );
});
