import { voiceGate, calibration } from "../lib/voiceGate.js";
import test from "node:test";
import assert from "node:assert/strict";
const block = (level) => new Float32Array(2048).fill(level);
test("Suara kipas baru setelah kalibrasi tidak menahan jawaban", () => {
  let n=0;
  const gate=voiceGate(()=>{},()=>n++,()=>"",0.001);
  for(let i=0;i<12;i++) gate(block(0.08));
  for(let i=0;i<32;i++) gate(block(0.018));
  assert.equal(n,1);
});
test("Noise konstan tidak memulai atau menahan giliran", () => {
  for (const noise of [0.008, 0.025, 0.04]) {
    const events = [];
    const gate = voiceGate(
      (m) => {
        if (!m.audio) events.push(Object.keys(m)[0]);
      },
      () => events.push("finish"),
    );
    for (let i = 0; i < 35; i++) gate(block(noise));
    assert.deepEqual(events, []);
    for (let i = 0; i < 10; i++) gate(block(0.12));
    for (let i = 0; i < 40; i++) gate(block(noise));
    assert.deepEqual(events, ["activityStart", "finish", "activityEnd"]);
    assert.equal(gate.finish(), false);
  }
});
test("Kalibrasi dan tombol manual hanya mengakhiri satu jawaban aktif", () => {
  const mic = calibration();
  for (let i = 0; i < 20; i++) mic.observe(block(i % 3 === 0 ? 0.12 : 0.018));
  let ends = 0,
    finished = 0;
  const gate = voiceGate(
    (m) => {
      if (m.activityEnd) ends++;
    },
    () => finished++,
    () => "",
    mic.floor(),
  );
  assert.equal(gate.finish(), false);
  gate(block(0.07));
  gate(block(0.09));
  assert.ok(gate.speaking());
  assert.equal(gate.finish(), true);
  assert.equal(gate.finish(), false);
  assert.equal(ends, 1);
  assert.equal(finished, 1);
});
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
