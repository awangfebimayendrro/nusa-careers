import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const files = {
    "/redact.js": "lib/redact.js",
    "/pdf.mjs": "node_modules/pdfjs-dist/build/pdf.mjs",
    "/pdf.worker.min.mjs": "public/pdf.worker.min.mjs",
    "/cv.pdf": "docs/CV-Dummy-Data-Analyst.pdf",
  };
  await page.route("**/*", (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/")
      return route.fulfill({ contentType: "text/html", body: "<html></html>" });
    if (p === "/browser.js")
      return route.fulfill({
        contentType: "text/javascript",
        body: readFileSync("lib/browser.js", "utf8").replace(
          "pdfjs-dist/build/pdf.mjs",
          "/pdf.mjs",
        ),
      });
    if (files[p])
      return route.fulfill({
        path: files[p],
        contentType: p.endsWith("pdf") ? "application/pdf" : "text/javascript",
      });
    return route.abort();
  });
  await page.goto("https://test.invalid/");
  const n = await page.evaluate(async () => {
    const { extract } = await import("/browser.js");
    const file = new File([await (await fetch("/cv.pdf")).blob()], "test.pdf");
    return (await extract(file)).length;
  });
  console.log("Extracted lines", n);
  assert.ok(n > 0);
} finally {
  await browser.close();
}
