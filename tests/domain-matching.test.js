import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyAllowedHostAddition,
  classifyBlockedSiteAddition,
  hostCoversHost,
  matchRainWallHost,
  normalizeUrlToHost
} from "../shared/domain-matching.js";

test("normalizes full URLs and plain domains", () => {
  assert.equal(
    normalizeUrlToHost("  HTTPS://WWW.YouTube.COM:443/watch?v=abc#comments  "),
    "youtube.com"
  );
  assert.equal(
    normalizeUrlToHost("WWW.Reddit.com/r/test?sort=new#top"),
    "reddit.com"
  );
  assert.equal(normalizeUrlToHost("music.youtube.com"), "music.youtube.com");
});

test("removes exactly one leading www prefix", () => {
  assert.equal(normalizeUrlToHost("www.example.com"), "example.com");
  assert.equal(normalizeUrlToHost("www.www.example.com"), "www.example.com");
});

test("rejects invalid and single-label hosts", () => {
  const invalidInputs = [
    "",
    "   ",
    "localhost",
    "http://localhost/path",
    "not a host.com",
    "https://",
    "mailto:test@example.com",
    "chrome://extensions"
  ];

  for (const input of invalidInputs) {
    assert.equal(normalizeUrlToHost(input), null, input);
  }
});

test("preserves valid multi-part domains without suffix inference", () => {
  assert.equal(normalizeUrlToHost("youtube.co.uk"), "youtube.co.uk");
  assert.equal(normalizeUrlToHost("foo.youtube.co.uk"), "foo.youtube.co.uk");
});

test("checks exact and descendant host coverage without substring matches", () => {
  assert.equal(hostCoversHost("youtube.com", "youtube.com"), true);
  assert.equal(hostCoversHost("youtube.com", "m.youtube.com"), true);
  assert.equal(hostCoversHost("youtube.com", "notyoutube.com"), false);
  assert.equal(hostCoversHost("music.youtube.com", "youtube.com"), false);
});

test("matches enabled blocked rules and returns the rule", () => {
  const youtubeRule = {
    domain: "youtube.com",
    category: "dual-use",
    enabled: true
  };
  const settings = {
    blockedSites: [
      youtubeRule,
      {
        domain: "tiktok.com",
        category: "distraction",
        enabled: false
      }
    ],
    allowedHosts: []
  };

  assert.equal(
    matchRainWallHost("https://m.youtube.com/watch?v=abc", settings),
    youtubeRule
  );
  assert.equal(matchRainWallHost("https://tiktok.com", settings), null);
  assert.equal(matchRainWallHost("https://notyoutube.com", settings), null);
});

test("exact allowed hosts win without allowing descendants", () => {
  const youtubeRule = {
    domain: "youtube.com",
    category: "dual-use",
    enabled: true
  };
  const settings = {
    blockedSites: [youtubeRule],
    allowedHosts: ["music.youtube.com"]
  };

  assert.equal(matchRainWallHost("https://music.youtube.com", settings), null);
  assert.equal(
    matchRainWallHost("https://foo.music.youtube.com", settings),
    youtubeRule
  );
});

test("classifies blocked-site duplicates and narrower overlaps", () => {
  const blockedSites = [
    {
      domain: "youtube.com",
      category: "dual-use",
      enabled: true
    }
  ];

  assert.deepEqual(
    classifyBlockedSiteAddition("https://www.youtube.com/watch", blockedSites),
    {
      status: "duplicate",
      domain: "youtube.com",
      coveringDomain: null,
      coveredDomains: []
    }
  );
  assert.deepEqual(
    classifyBlockedSiteAddition("music.youtube.com", blockedSites),
    {
      status: "covered",
      domain: "music.youtube.com",
      coveringDomain: "youtube.com",
      coveredDomains: []
    }
  );
});

test("classifies wider additions with every narrower rule they replace", () => {
  const blockedSites = [
    { domain: "music.youtube.com", category: "dual-use", enabled: true },
    { domain: "studio.youtube.com", category: "dual-use", enabled: false },
    { domain: "reddit.com", category: "distraction", enabled: true }
  ];

  assert.deepEqual(classifyBlockedSiteAddition("youtube.com", blockedSites), {
    status: "replace-covered",
    domain: "youtube.com",
    coveringDomain: null,
    coveredDomains: ["music.youtube.com", "studio.youtube.com"]
  });
});

test("classifies new and invalid blocked-site additions", () => {
  assert.deepEqual(classifyBlockedSiteAddition("reddit.com", []), {
    status: "add",
    domain: "reddit.com",
    coveringDomain: null,
    coveredDomains: []
  });
  assert.deepEqual(classifyBlockedSiteAddition("localhost", []), {
    status: "invalid",
    domain: null,
    coveringDomain: null,
    coveredDomains: []
  });
});

test("classifies exact allowed-host duplicates independently of blocked rules", () => {
  assert.deepEqual(
    classifyAllowedHostAddition(
      "https://music.youtube.com/path",
      ["music.youtube.com"]
    ),
    {
      status: "duplicate",
      host: "music.youtube.com"
    }
  );
  assert.deepEqual(classifyAllowedHostAddition("future.example.com", []), {
    status: "add",
    host: "future.example.com"
  });
  assert.deepEqual(classifyAllowedHostAddition("localhost", []), {
    status: "invalid",
    host: null
  });
});
