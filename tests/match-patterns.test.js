import assert from "node:assert/strict";
import test from "node:test";

import {
  domainToMatchPattern,
  hostToExactMatchPattern
} from "../shared/match-patterns.js";

test("builds a wildcard-host match pattern for a blocked domain", () => {
  assert.equal(
    domainToMatchPattern("youtube.com"),
    "*://*.youtube.com/*"
  );
});

test("builds an exact-host match pattern for an allowed host", () => {
  assert.equal(
    hostToExactMatchPattern("music.youtube.com"),
    "*://music.youtube.com/*"
  );
});
