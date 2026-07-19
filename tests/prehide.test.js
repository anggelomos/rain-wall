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
    document
  });

  return {
    attributes
  };
}

test("pre-hide establishes the hidden state for the runtime access decision", () => {
  const execution = executePrehide();

  assert.equal(
    execution.attributes.get("data-rainwall-blocking"),
    "true"
  );
});
