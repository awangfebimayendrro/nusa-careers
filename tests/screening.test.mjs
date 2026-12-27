import test from "node:test";
import assert from "node:assert/strict";
import { measure } from "../lib/ai.js";
import { cvReport } from "../lib/evaluation.js";
const lines = [
  "Analis data ritel selama empat tahun",
  "SQL untuk laporan penjualan harian",
];
const fixture = () => ({
  items: Array.from({ length: 5 }, () => ({
    level: 0,
    indices: [],
    reason: "",
  })),
});
const cfg = {
  provider: "gemini",
  keys: { gemini: "fixture" },
  model: "gemini-test",
};
test("Bukti valid tetap terbaca meski pertanyaan, alasan, atau referensi lain bermasalah", () => {
  const out = fixture();
  out.items[2] = { level: "4", indices: [-1, 1, "1", 99] };
  out.items[4] = { level: 4, indices: [91] };
  out.question = "Apa alamat Anda?";
  const result = cvReport("data", out, lines);
  assert.equal(result.score, 30);
  assert.equal(result.evidence[2].quote, lines[1]);
  assert.equal(result.evidence[4].quote, "");
  assert.match(result.question, /Data Analyst\?$/);
  assert.match(result.warning, /1 kriteria/);
});
test("Tidak membuat skor dari laporan kosong atau semua bukti tidak valid", () => {
  for (const bad of [
    null,
    { items: [] },
    { items: Array(5).fill({ level: 4, indices: [42] }) },
  ]) {
    assert.throws(() => cvReport("data", bad, lines), /belum lengkap/);
  }
  assert.equal(cvReport("data", fixture(), lines).score, 0);
});
test("Gemini menerima ID baris dan batas skema yang sesuai dengan CV", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async (_, opts) => {
    const body = JSON.parse(opts.body);
    const schema = body.generationConfig.responseJsonSchema.properties.items;
    assert.equal(schema.minItems, 5);
    assert.equal(schema.maxItems, 5);
    assert.equal(schema.items.properties.indices.items.maximum, 1);
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text).lines[1], {
      id: 1,
      text: lines[1],
    });
    return Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify(fixture()) }] },
        },
      ],
    });
  });
  const result = await measure(cfg, "data", {}, lines);
  assert.equal(result.score, 0);
  assert.equal(mock.mock.callCount(), 1);
});
test("Provider sibuk tidak dianggap bukti salah dan tidak mengulang panggilan berbayar", async (t) => {
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(
    measure(cfg, "data", {}, lines),
    (e) => e.status === 503 && e.message.includes("sibuk"),
  );
  assert.equal(mock.mock.callCount(), 1);
});
