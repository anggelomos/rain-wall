import assert from "node:assert/strict";
import test from "node:test";

import {
  installMediaPauseGuard,
  releaseMediaPauseGuard,
  setTabMediaPaused
} from "../background/media-control.js";

test("injects the pause and release controls into every frame of only the selected tabs", async () => {
  const calls = [];
  const scripting = { async executeScript(options) { calls.push(options); } };

  await setTabMediaPaused(scripting, [4, 9], true);
  await setTabMediaPaused(scripting, [4], false);

  assert.deepEqual(calls.map(({ target, func }) => ({ target, func })), [
    { target: { tabId: 4, allFrames: true }, func: installMediaPauseGuard },
    { target: { tabId: 9, allFrames: true }, func: installMediaPauseGuard },
    { target: { tabId: 4, allFrames: true }, func: releaseMediaPauseGuard }
  ]);
});

test("ignores frames that reject script injection", async () => {
  const scripting = { async executeScript({ target }) { if (target.tabId === 9) throw new Error("restricted"); } };
  await assert.doesNotReject(setTabMediaPaused(scripting, [4, 9], true));
});
