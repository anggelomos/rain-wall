import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const prehideSource = await readFile(
  new URL("../content/prehide.js", import.meta.url),
  "utf8"
);

function executePrehide() {
  const attributes = new Map();
  const microtasks = [];
  const timeouts = [];
  const document = {
    documentElement: {
      setAttribute(name, value) {
        attributes.set(name, value);
      },
      removeAttribute(name) {
        attributes.delete(name);
      }
    }
  };

  vm.runInNewContext(prehideSource, {
    document,
    queueMicrotask(callback) {
      microtasks.push(callback);
    },
    window: {
      setTimeout(callback, delay) {
        timeouts.push({ callback, delay });
      }
    }
  });

  return {
    attributes,
    microtasks,
    timeouts
  };
}

test("pre-hide reveals itself in a microtask without runtime ordering", () => {
  const execution = executePrehide();

  assert.equal(
    execution.attributes.get("data-rainwall-blocking"),
    "true"
  );
  assert.equal(execution.microtasks.length, 1);

  execution.microtasks[0]();

  assert.equal(
    execution.attributes.has("data-rainwall-blocking"),
    false
  );
});

test("pre-hide retains a one-second fail-open fallback", () => {
  const execution = executePrehide();

  assert.equal(execution.timeouts.length, 1);
  assert.equal(execution.timeouts[0].delay, 1000);

  execution.timeouts[0].callback();

  assert.equal(
    execution.attributes.has("data-rainwall-blocking"),
    false
  );
});
