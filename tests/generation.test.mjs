import test from "node:test";
import assert from "node:assert/strict";
import { generate } from "../lib/ai.js";
const run = (model) =>
  generate(
    { model, provider: "gemini", keys: { gemini: "fixture" } },
    "test",
    {},
    {},
  );
const reply = (text) =>
  Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
  });
test("invalid JSON retries once within the same deadline", async (t) => {
  const signals = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    assert.equal(JSON.parse(options.body).generationConfig.temperature, 0);
    signals.push(options.signal);
    return reply(signals.length === 1 ? "{" : "{}");
  });
  assert.deepEqual(await run("gemini-2.5-flash"), {});
  assert.equal(signals.length, 2);
  assert.equal(signals[0], signals[1]);
});
test("stop after two malformed responses and omit deprecated sampling", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    assert.equal(
      JSON.parse(options.body).generationConfig.temperature,
      undefined,
    );
    calls++;
    return reply("bad");
  });
  await assert.rejects(run("gemini-3.5-flash-lite"), /tidak dapat dibaca/);
  assert.equal(calls, 2);
});
