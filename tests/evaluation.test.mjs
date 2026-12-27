import test from "node:test";
import assert from "node:assert/strict";
import { defaults, total, valid } from "../lib/plan.js";
import { roles, cvReport, answerReport } from "../lib/evaluation.js";
import { pauseSeconds } from "../lib/voiceGate.js";
import { transcript } from "../lib/transcript.js";
const plan = {...defaults("marketing"), counts:[1,0,0,0,0]};
const line = "Saya memeriksa barang di pabrik dan menaikkan produksi 20%.";
const review = {
  number: 1,
  quote: line,
  relevance: 0,
  levels: [4, 4, 4, 4, 4, 4],
  reason: "Di luar konteks",
  improve: "Berikan contoh kampanye",
};
const result = (patch, cv = true) =>
  answerReport(
    { tip: "Coba", reviews: [{ ...review, ...patch }] },
    [line],
    plan,
    cv,
  );
test("Relevansi nol membatasi semua dimensi meskipun ada metrik", () => {
  assert.equal(result({}).score, 0);
  assert.equal(result({ relevance: 2 }).score, 50);
  assert.equal(result({ relevance: 4, quote: "Bukti fiktif" }).score, 0);
  assert.equal(result({ relevance: 4 }, false).score, 95);
});
test("Sesi terhenti dihitung terhadap seluruh pertanyaan yang direncanakan", () => {
  const full = defaults("marketing");
  for (const n of [1,4,10]) {
    const reviews=Array.from({length:n},(_,i)=>({...review,number:i+1,relevance:4}));
    const r=answerReport({reviews,tip:"Uji"},Array(n).fill(line),full,true);
    assert.equal(r.score,n*10);
    assert.equal(r.unanswered,10-n);
    assert.equal(r.reviews[0].score,100);
    assert.equal(r.evidence[0].points,full.weights[0]*n/10);
  }
  assert.throws(()=>answerReport({reviews:[review],tip:"Uji"},[line],{...plan,counts:[0,0,0,0,0]},true));
});
test("Aturan CV mengikuti ID meski urutan dan label berubah", () => {
  const reversed = { ...plan };
  for (const key of ["rubric", "rubricIds", "weights"])
    reversed[key] = [...plan[key]].reverse();
  reversed.rubric[0] = "Kecocokan dokumen";
  assert.ok(valid(reversed));
  const run = (p) => answerReport(
    { reviews: [{ ...review, relevance: 4 }], tip: "Uji" }, [line], p, false,
  );
  assert.equal(run(reversed).score, 95);
  assert.equal(run(reversed).evidence[0].points, 0);
  assert.equal(run(reversed).evidence.at(-1).points, 25);
  assert.equal(run({ ...plan, rubricIds: undefined }).score, 95);
  reversed.rubricIds[0] = reversed.rubricIds[1];
  assert.ok(!valid(reversed));
});
test("Urutan, rentang dan jumlah dimensi divalidasi", () => {
  for (const bad of [
    { number: 2 },
    { relevance: 5 },
    { levels: [1, 2] },
    { quote: null },
  ])
    assert.throws(() => result(bad));
});
test("Bobot spesifik posisi dan skor CV parsial dengan bukti asli", () => {
  const items = Array.from({ length: 5 }, () => ({
    level: 2,
    indices: [0],
    reason: "Contoh",
  }));
  items[2].indices = [];
  const run = () =>
    cvReport("data", { tip: "Contoh", items, question: "Apa proyek Anda?" }, [
      line,
    ]);
  for (const [weights] of Object.values(roles))
    assert.equal(total(weights), 100);
  assert.equal(run().score, 35);
  assert.equal(run().coverage, 4);
  assert.equal(run().evidence[2].points, 0);
  assert.match(run().warning, /1 kriteria/);
  items[1].indices = [1];
  assert.equal(run().evidence[1].points, 0);
  assert.match(run().warning, /2 kriteria/);
});
test("Jeda lebih panjang saat kalimat belum selesai", () => {
  assert.equal(pauseSeconds("Hasilnya naik karena…"), 5.5);
  assert.equal(pauseSeconds("Selesai."), 3.2);
});
test("Timestamp mengikuti pertanyaan dan melewati cek suara", () => {
  const log = transcript();
  log.model("Halo?");
  log.listen(-1, 0);
  log.candidate("Ya");
  log.model("Pengalaman?");
  log.listen(0, 12.5);
  log.candidate("Magang");
  log.commit();
  assert.deepEqual(log.turns, [
    { question: "Pengalaman?", answer: "Magang", at: 12.5 },
  ]);
});
