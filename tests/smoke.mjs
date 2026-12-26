import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
assert.ok(!existsSync(".nusa.local.json"), "Gunakan direktori uji bersih");
const url = "http://127.0.0.1:3281";
const secret = () => randomBytes(32).toString("hex");
const pwd = secret();
const proc = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3281", "-H", "127.0.0.1"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NUSA_LOCAL: "true",
      NUSA_SECRET: secret(),
      ADMIN_PASSWORD: pwd,
    },
  },
);
let browser;
try {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(url);
  await page.locator(".job").first().waitFor();
  assert.equal(await page.locator(".job").count(), 5);
  await page.locator(".job").first().click();
  await page.locator("input[type=file]").waitFor();
  console.log("OK katalog dan detail");
  await page.goto(url + "/admin-ai");
  await page.locator("input[name=password]").fill(pwd);
  await page.getByText("Masuk", { exact: true }).click();
  await page.getByText("Simpan interview").waitFor();
  console.log("OK admin");
} finally {
  await browser?.close();
  proc.kill();
}
