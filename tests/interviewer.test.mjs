import test from "node:test";
import assert from "node:assert/strict";
import { defaults, refreshGreetings, script } from "../lib/plan.js";
import { jobs } from "../lib/jobs.js";
import { live } from "../lib/ai.js";

test("Upgrade only old default greetings, preserving admin edits", () => {
  const plan = {
    ...defaults("hr"),
    opening: "Halo, apakah Anda siap?",
    closing:
      "Terima kasih telah berbagi pengalaman. Semoga sukses dalam perjalanan karier Anda.",
  };
  assert.deepEqual(refreshGreetings(plan), {
    ...plan,
    closing: defaults("hr").closing,
  });
  const custom = { ...plan, closing: "Sampai jumpa." };
  assert.deepEqual(refreshGreetings(custom), custom);
});

test("Live uses role-specific formal scripts, sound check and contextual transitions", async (t) => {
  let prompt;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    prompt = JSON.parse(options.body).bidiGenerateContentSetup.systemInstruction
      .parts[0].text;
    return Response.json({ name: "fixture" });
  });
  for (const [id, [role, company]] of Object.entries(jobs)) {
    const plan = defaults(id);
    const session = await live({ keys: { gemini: "fixture" } }, id, plan, {
      evidence: [],
    });
    assert.equal(session.checkAudio, true);
    assert.ok(
      prompt.includes(
        "Halo, selamat datang dalam sesi wawancara untuk posisi " +
          role +
          " di " +
          company,
      ),
    );
    assert.ok(prompt.includes(script(plan.opening, id)));
    assert.ok(prompt.includes(session.closing));
    assert.ok(
      session.closing.startsWith(
        "Dengan demikian, sesi wawancara untuk posisi " + role,
      ),
    );
    assert.match(prompt, /Never interrupt/);
    assert.match(prompt, /specific detail from the last answer/);
    assert.match(prompt, /Avoid repeated acknowledgements/);
  }
});
