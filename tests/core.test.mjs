import test from "node:test";
import assert from "node:assert/strict";
import { jobs } from "../lib/jobs.js";
import { defaults, valid } from "../lib/plan.js";
import { report, clean } from "../lib/ai.js";
import { seal, open, password, matches, nonce } from "../lib/store.js";
process.env.NUSA_SECRET = nonce();
test("Semua posisi memiliki rencana mandiri", () => {
  assert.ok(Object.keys(jobs).length >= 5);
  for (const id of Object.keys(jobs)) assert.ok(valid(defaults(id)));
});
test("Tolak bobot, sapaan dan jumlah tidak valid", () => {
  for (const update of [
    { weights: [1, 2, 3, 4, 5] },
    { opening: "Selamat pagi" },
    { counts: [20, 1, 0, 0, 0] },
  ])
    assert.ok(!valid({ ...defaults("hr"), ...update }));
});
test("Skor hanya dari kutipan yang tersedia", () => {
  const run = (i) =>
    report(
      { indices: [0, -1, -1, i, -1], tip: "Contoh" },
      ["SQL"],
      defaults("hr").rubric,
      [10, 20, 30, 25, 15],
      false,
    );
  assert.equal(run(-1).score, 10);
  assert.throws(() => run(1));
});
test("Kontak disamarkan", () =>
  assert.ok(!clean("a@example.com 08123456789").includes("@")));
test("Tiket yang diubah ditolak", () => {
  const t = seal({ a: 1 });
  assert.equal(open(t).a, 1);
  assert.throws(() => open("A" + t));
});
test("Kata sandi", () => {
  const h = password("unik");
  assert.ok(matches("unik", h));
  assert.ok(!matches("lain", h));
});
