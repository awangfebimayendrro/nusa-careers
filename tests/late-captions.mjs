import { chromium } from "playwright";
import { callMarkup } from "../lib/callMarkup.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.setContent(callMarkup);
  for (const name of ["captions", "transcript"])
    await page.addScriptTag({
      content: readFileSync("lib/" + name + ".js", "utf8").replace(
        "export function",
        "function",
      ),
    });
  const rows = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const render = bindCaptions($),
      log = transcript();
    const result = [];
    for (let i = 1; i <= 10; i++) {
      log.model("Pertanyaan " + i);
      log.listen(i - 1);
      $("speaker").textContent = "Memproses jawaban…";
      render(log.candidate("Bagian awal " + i), false);
      $("speaker").textContent = "AI";
      $("caption").textContent = "Giliran berikutnya";
      render(log.candidate(" dan akhir."), false);
      const area = $("candidate-caption");
      $("cc").click();
      if (!area.hidden || !$("caption").hidden) throw Error("Toggle");
      $("cc").click();
      if (
        !area.getClientRects().length ||
        $("speaker").textContent !== "AI" ||
        $("caption").textContent !== "Giliran berikutnya"
      )
        throw Error("Overlap");
      result.push(area.querySelector("span").innerText);
    }
    log.commit();
    return [result, log.turns.map((x) => x.answer)];
  });
  const expected = Array.from(
    { length: 10 },
    (_, i) => "Bagian awal " + (i + 1) + " dan akhir.",
  );
  assert.deepEqual(rows, [expected, expected]);
  console.log("10/10 delayed captions, transcript and CC toggle OK");
} finally {
  await browser.close();
}
