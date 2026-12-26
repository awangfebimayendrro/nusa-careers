import test from "node:test";
import assert from "node:assert/strict";
import { transcript } from "../lib/transcript.js";
test("Transkrip terlambat tidak memotong caption atau menambah jawaban", () => {
  const log = transcript();
  log.model("Halo?");
  log.listen(-1);
  log.candidate("Ya");
  log.model("Tanya 0");
  for (let i = 0; i < 10; i++) {
    log.listen(i);
    log.candidate("Jawab ");
    log.model("Tanya ");
    log.candidate(String(i));
    assert.equal(log.model(String(i + 1)), "Tanya " + (i + 1));
  }
  log.commit();
  assert.deepEqual(
    log.turns,
    Array.from({ length: 10 }, (_, i) => ({
      question: "Tanya " + i,
      answer: "Jawab " + i,
    })),
  );
});
