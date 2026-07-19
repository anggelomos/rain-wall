import assert from "node:assert/strict";
import test from "node:test";

import {
  addAllowedHost,
  addBlockedSite,
  changeBlockedSiteCategory,
  createTitlePreview,
  removeAllowedHost,
  removeBlockedSite,
  setBlockedSiteEnabled,
  setTitleReplacement,
  setTrackerLabel
} from "../popup/site-manager-model.js";

function createSettings(overrides = {}) {
  return {
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right",
    ...overrides
  };
}

test("adds a normalized distraction site", () => {
  const result = addBlockedSite(
    createSettings(),
    " https://www.reddit.com/r/test ",
    "distraction"
  );

  assert.deepEqual(result.settings.blockedSites, [
    {
      domain: "reddit.com",
      category: "distraction",
      enabled: true
    }
  ]);
  assert.deepEqual(result.notice, {
    type: "success",
    message: "Added reddit.com."
  });
});

test("adds a dual-use site with default tracker configuration", () => {
  const result = addBlockedSite(
    createSettings(),
    "youtube.com",
    "dual-use"
  );

  assert.deepEqual(result.settings.blockedSites, [
    {
      domain: "youtube.com",
      category: "dual-use",
      enabled: true,
      trackerLabel: "productive-youtube",
      titleReplacement: null
    }
  ]);
});

test("rejects invalid, duplicate, and already-covered sites concretely", () => {
  const settings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  });

  assert.deepEqual(addBlockedSite(settings, "localhost", "distraction"), {
    settings,
    notice: {
      type: "error",
      message: "Enter a website domain, for example example.com."
    }
  });
  assert.deepEqual(addBlockedSite(settings, "www.youtube.com", "dual-use"), {
    settings,
    notice: {
      type: "info",
      message: "youtube.com is already added."
    }
  });
  assert.deepEqual(
    addBlockedSite(settings, "music.youtube.com", "dual-use"),
    {
      settings,
      notice: {
        type: "info",
        message: "music.youtube.com is already blocked by youtube.com."
      }
    }
  );
});

test("adding a wider site replaces every covered narrower site", () => {
  const settings = createSettings({
    blockedSites: [
      {
        domain: "music.youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-music",
        titleReplacement: null
      },
      {
        domain: "studio.youtube.com",
        category: "dual-use",
        enabled: false,
        trackerLabel: "productive-studio",
        titleReplacement: null
      },
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      }
    ]
  });

  const result = addBlockedSite(settings, "youtube.com", "distraction");

  assert.deepEqual(result.settings.blockedSites, [
    {
      domain: "youtube.com",
      category: "distraction",
      enabled: true
    },
    {
      domain: "reddit.com",
      category: "distraction",
      enabled: true
    }
  ]);
  assert.deepEqual(result.notice, {
    type: "info",
    message:
      "Added youtube.com and replaced music.youtube.com and studio.youtube.com because it already covers them."
  });
});

test("removes and enables blocked sites by normalized domain", () => {
  const settings = createSettings({
    blockedSites: [
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      }
    ]
  });

  assert.deepEqual(
    setBlockedSiteEnabled(settings, "reddit.com", false).settings.blockedSites,
    [
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: false
      }
    ]
  );
  assert.deepEqual(
    removeBlockedSite(settings, "reddit.com").settings.blockedSites,
    []
  );
});

test("category changes add and remove dual-use-only fields", () => {
  const distractionSettings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  });
  const dualUse = changeBlockedSiteCategory(
    distractionSettings,
    "youtube.com",
    "dual-use"
  );

  assert.deepEqual(dualUse.settings.blockedSites[0], {
    domain: "youtube.com",
    category: "dual-use",
    enabled: true,
    trackerLabel: "productive-youtube",
    titleReplacement: null
  });

  const distraction = changeBlockedSiteCategory(
    {
      ...dualUse.settings,
      blockedSites: [
        {
          ...dualUse.settings.blockedSites[0],
          titleReplacement: {
            pattern: "youtube",
            replaceWith: "productive-youtube",
            flags: "gi"
          }
        }
      ]
    },
    "youtube.com",
    "distraction"
  );

  assert.deepEqual(distraction.settings.blockedSites[0], {
    domain: "youtube.com",
    category: "distraction",
    enabled: true
  });
});

test("tracker labels are trimmed and invalid edits do not persist", () => {
  const settings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      }
    ]
  });

  assert.equal(
    setTrackerLabel(settings, "youtube.com", "  focused-video  ")
      .settings.blockedSites[0].trackerLabel,
    "focused-video"
  );
  assert.deepEqual(setTrackerLabel(settings, "youtube.com", "\n"), {
    settings,
    notice: {
      type: "error",
      message: "Enter a tracker label without line breaks."
    }
  });
});

test("title replacement is dual-use only and validates before persistence", () => {
  const distractionSettings = createSettings({
    blockedSites: [
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      }
    ]
  });

  assert.deepEqual(
    setTitleReplacement(distractionSettings, "reddit.com", {
      pattern: "reddit",
      replaceWith: "productive-reddit",
      caseInsensitive: true
    }),
    {
      settings: distractionSettings,
      notice: {
        type: "error",
        message: "Title replacement is available only for dual-use sites."
      }
    }
  );

  const dualUseSettings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      }
    ]
  });
  const saved = setTitleReplacement(dualUseSettings, "youtube.com", {
    pattern: "(youtube)",
    replaceWith: "productive-$1",
    caseInsensitive: false
  });

  assert.deepEqual(saved.settings.blockedSites[0].titleReplacement, {
    pattern: "(youtube)",
    replaceWith: "productive-$1",
    flags: "g"
  });
  assert.deepEqual(
    setTitleReplacement(dualUseSettings, "youtube.com", {
      pattern: "[",
      replaceWith: "broken",
      caseInsensitive: true
    }),
    {
      settings: dualUseSettings,
      notice: {
        type: "error",
        message: "Enter a valid regular expression."
      }
    }
  );
});

test("title replacement can be disabled without changing other fields", () => {
  const settings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: {
          pattern: "youtube",
          replaceWith: "productive-youtube",
          flags: "gi"
        }
      }
    ]
  });

  assert.equal(
    setTitleReplacement(settings, "youtube.com", null)
      .settings.blockedSites[0].titleReplacement,
    null
  );
});

test("adds and removes exact allowed hosts independently", () => {
  const emptySettings = createSettings();
  assert.deepEqual(addAllowedHost(emptySettings, "localhost"), {
    settings: emptySettings,
    notice: {
      type: "error",
      message:
        "Enter an allowed sub-domain, for example subdomain.example.com."
    }
  });

  const added = addAllowedHost(
    emptySettings,
    " https://music.youtube.com/path "
  );

  assert.deepEqual(added.settings.allowedHosts, ["music.youtube.com"]);
  assert.deepEqual(
    addAllowedHost(added.settings, "music.youtube.com"),
    {
      settings: added.settings,
      notice: {
        type: "info",
        message: "music.youtube.com is already allowed."
      }
    }
  );
  assert.deepEqual(
    removeAllowedHost(added.settings, "music.youtube.com").settings.allowedHosts,
    []
  );
});

test("creates transformed, no-match, and invalid title previews", () => {
  assert.deepEqual(
    createTitlePreview(
      "Test preview title - Rainwall",
      {
        pattern: "rainwall",
        replaceWith: "productive-rainwall",
        caseInsensitive: true
      }
    ),
    {
      status: "transformed",
      output: "Test preview title - productive-rainwall",
      message: null
    }
  );
  assert.deepEqual(
    createTitlePreview(
      "Test preview title - Rainwall",
      {
        pattern: "youtube",
        replaceWith: "productive-youtube",
        caseInsensitive: true
      }
    ),
    {
      status: "no-match",
      output: "Test preview title - Rainwall",
      message: "No match: title will stay unchanged"
    }
  );
  assert.deepEqual(
    createTitlePreview(
      "Test preview title - Rainwall",
      {
        pattern: "[",
        replaceWith: "broken",
        caseInsensitive: true
      }
    ),
    {
      status: "invalid",
      output: null,
      message: "Enter a valid regular expression."
    }
  );
});
