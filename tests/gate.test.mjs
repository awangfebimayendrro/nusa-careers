import { voiceGate } from "../lib/voiceGate.js";
import test from "node:test";
import assert from "node:assert/strict";
test("Sepuluh jawaban, jeda 2,56 detik tidak mengakhiri giliran", () => {
  let n = 0,
    starts = 0,
    ends = 0;
  const gate = voiceGate(
    (m) => {
      if (m.activityStart) starts++;
      if (m.activityEnd) ends++;
    },
    () => n++,
  );
  const frames = (k, v = 0) => {
    for (let i = 0; i < k; i++) gate(new Float32Array(2048).fill(v));
  };
  frames(40);
  assert.equal(starts, 0);
  for (let i = 0; i < 10; i++) {
    frames(6, 0.04);
    frames(20);
    assert.equal(n, i);
    frames(5, 0.03);
    frames(28);
    assert.equal(n, i + 1);
  }
  assert.equal(starts, 10);
  assert.equal(ends, 10);
});
