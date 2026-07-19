import assert from "node:assert/strict";
import test from "node:test";

import {
  MANAGED_RUNTIME_ID,
  PREHIDE_ID_PREFIX,
  buildDesiredRegistrations,
  createRegistrationManager,
  planRegistrationReconciliation
} from "../background/registration-manager.js";

function createSettings(overrides = {}) {
  return {
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: "top-right",
    ...overrides
  };
}

test("builds no registrations without enabled blocked sites", () => {
  assert.deepEqual(buildDesiredRegistrations(createSettings()), []);
});

test("builds one runtime registration across enabled domains", () => {
  const registrations = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      },
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      },
      {
        domain: "tiktok.com",
        category: "distraction",
        enabled: false
      }
    ]
  }));

  assert.deepEqual(registrations[0], {
    id: MANAGED_RUNTIME_ID,
    matches: ["*://*.youtube.com/*", "*://*.reddit.com/*"],
    excludeMatches: [],
    js: ["content/content.js"],
    css: ["content/content.css"],
    runAt: "document_start",
    persistAcrossSessions: true
  });
});

test("builds one deterministic pre-hide registration per enabled domain", () => {
  const registrations = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      },
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      }
    ]
  }));

  assert.deepEqual(registrations.slice(1), [
    {
      id: `${PREHIDE_ID_PREFIX}youtube-com`,
      matches: ["*://*.youtube.com/*"],
      excludeMatches: [],
      js: ["content/prehide.js"],
      css: ["content/prehide.css"],
      runAt: "document_start",
      persistAcrossSessions: true
    },
    {
      id: `${PREHIDE_ID_PREFIX}reddit-com`,
      matches: ["*://*.reddit.com/*"],
      excludeMatches: [],
      js: ["content/prehide.js"],
      css: ["content/prehide.css"],
      runAt: "document_start",
      persistAcrossSessions: true
    }
  ]);
});

test("suspends only productive-domain pre-hide registrations", () => {
  const registrations = buildDesiredRegistrations(createSettings({
    blockedSites: [
      { domain: "youtube.com", category: "dual-use", enabled: true },
      { domain: "reddit.com", category: "distraction", enabled: true }
    ]
  }), [
    { normalizedDomain: "youtube.com", mode: "productive", status: "warning" },
    { normalizedDomain: "reddit.com", mode: "distraction", status: "active" }
  ]);

  assert.deepEqual(registrations.map((registration) => registration.id), [
    MANAGED_RUNTIME_ID,
    `${PREHIDE_ID_PREFIX}reddit-com`
  ]);
});

test("applies exact allowed-host exclusions only to covering domains", () => {
  const registrations = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "dual-use",
        enabled: true,
        trackerLabel: "productive-youtube",
        titleReplacement: null
      },
      {
        domain: "reddit.com",
        category: "distraction",
        enabled: true
      }
    ],
    allowedHosts: [
      "music.youtube.com",
      "future.example.com"
    ]
  }));

  assert.deepEqual(registrations[0].excludeMatches, [
    "*://music.youtube.com/*"
  ]);
  assert.deepEqual(registrations[1].excludeMatches, [
    "*://music.youtube.com/*"
  ]);
  assert.deepEqual(registrations[2].excludeMatches, []);
});

test("plans only missing registrations", () => {
  const desired = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  }));

  assert.deepEqual(planRegistrationReconciliation([], desired), {
    register: desired,
    update: [],
    unregisterIds: []
  });
});

test("plans updates only when a managed descriptor changed", () => {
  const desired = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ],
    allowedHosts: ["music.youtube.com"]
  }));
  const current = structuredClone(desired);
  current[0].excludeMatches = [];

  assert.deepEqual(planRegistrationReconciliation(current, desired), {
    register: [],
    update: [desired[0]],
    unregisterIds: []
  });
});

test("plans stale managed removals without touching unrelated scripts", () => {
  const current = [
    {
      id: MANAGED_RUNTIME_ID,
      matches: ["*://*.youtube.com/*"]
    },
    {
      id: `${PREHIDE_ID_PREFIX}youtube-com`,
      matches: ["*://*.youtube.com/*"]
    },
    {
      id: "another-feature-script",
      matches: ["*://*.example.com/*"]
    }
  ];

  assert.deepEqual(planRegistrationReconciliation(current, []), {
    register: [],
    update: [],
    unregisterIds: [
      MANAGED_RUNTIME_ID,
      `${PREHIDE_ID_PREFIX}youtube-com`
    ]
  });
});

test("returns no operations when managed registrations already match", () => {
  const desired = buildDesiredRegistrations(createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  }));

  assert.deepEqual(
    planRegistrationReconciliation(structuredClone(desired), desired),
    {
      register: [],
      update: [],
      unregisterIds: []
    }
  );
});

test("treats browser-reordered descriptor arrays as equivalent", () => {
  const desired = buildDesiredRegistrations(createSettings({
    blockedSites: [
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
    ],
    allowedHosts: [
      "music.youtube.com",
      "studio.youtube.com"
    ]
  }));
  const current = structuredClone(desired);
  current[0].matches.reverse();
  current[0].excludeMatches.reverse();
  current[0].js.reverse();
  current[0].css.reverse();

  assert.deepEqual(planRegistrationReconciliation(current, desired), {
    register: [],
    update: [],
    unregisterIds: []
  });
});

test("executes unregister, update, and register operations incrementally", async () => {
  const calls = [];
  const scripting = {
    async getRegisteredContentScripts() {
      return [
        {
          id: MANAGED_RUNTIME_ID,
          matches: ["*://*.old.example/*"],
          excludeMatches: [],
          js: ["content/content.js"],
          css: ["content/content.css"],
          runAt: "document_start",
          persistAcrossSessions: true
        },
        {
          id: `${PREHIDE_ID_PREFIX}old-example`,
          matches: ["*://*.old.example/*"]
        }
      ];
    },
    async unregisterContentScripts(filter) {
      calls.push(["unregister", filter]);
    },
    async updateContentScripts(scripts) {
      calls.push(["update", scripts]);
    },
    async registerContentScripts(scripts) {
      calls.push(["register", scripts]);
    }
  };
  const manager = createRegistrationManager(scripting);
  const settings = createSettings({
    blockedSites: [
      {
        domain: "youtube.com",
        category: "distraction",
        enabled: true
      }
    ]
  });

  const plan = await manager.reconcile(settings);

  assert.deepEqual(calls.map(([operation]) => operation), [
    "unregister",
    "update",
    "register"
  ]);
  assert.deepEqual(calls[0][1], {
    ids: [`${PREHIDE_ID_PREFIX}old-example`]
  });
  assert.deepEqual(plan.unregisterIds, [
    `${PREHIDE_ID_PREFIX}old-example`
  ]);
});
