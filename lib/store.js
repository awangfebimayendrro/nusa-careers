import { refreshGreetings } from "./plan.js";
import { createClient } from "@supabase/supabase-js";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
export const local = process.env.NUSA_LOCAL === "true" && !process.env.VERCEL;
export function check(
  ok,
  msg = "Permintaan tidak dapat diproses.",
  status = 400,
) {
  if (!ok) throw Object.assign(new Error(msg), { safe: true, status });
}
function secret() {
  const key = process.env.NUSA_SECRET;
  check(key?.length >= 32, "Konfigurasi server belum lengkap.", 503);
  return createHash("sha256").update(key).digest();
}
export const digest = (s) =>
  createHmac("sha256", secret()).update(s).digest("hex");
export const nonce = () => randomBytes(24).toString("hex");
export function seal(obj) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", secret(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}
export function open(str) {
  try {
    const b = Buffer.from(str, "base64url"),
      c = createDecipheriv("aes-256-gcm", secret(), b.subarray(0, 12));
    c.setAuthTag(b.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([c.update(b.subarray(28)), c.final()]).toString(),
    );
  } catch {
    check(false, "Sesi tidak berlaku. Buka ulang halaman.", 403);
  }
}
export function password(p, salt = nonce()) {
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
}
export function matches(p, h) {
  const computed = password(p, h.split(":")[0]);
  return (
    h.length === computed.length &&
    timingSafeEqual(Buffer.from(computed), Buffer.from(h))
  );
}
function db() {
  check(
    process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY,
    "Supabase belum dikonfigurasi.",
    503,
  );
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
function disk(fn) {
  let obj = {};
  try {
    obj = JSON.parse(readFileSync(".nusa.local.json", "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  for (const [k, v] of Object.entries(obj))
    if (v.expires < Date.now()) delete obj[k];
  const result = fn(obj);
  writeFileSync(".temp.local.json", JSON.stringify(obj), { mode: 0o600 });
  renameSync(".temp.local.json", ".nusa.local.json");
  return result;
}
export async function take(id, ttl = 86400, ceiling = 1) {
  const k = "limit:" + id;
  if (local)
    return disk((o) => {
      o[k] ??= { expires: Date.now() + ttl * 1000, n: 0 };
      return ++o[k].n <= ceiling;
    });
  const { error, data } = await db().rpc("nusa_take", { k, ttl, ceiling });
  check(!error, "Periksa koneksi dan migrasi Supabase.", 503);
  return data === true;
}
export async function settings() {
  let value;
  if (local) value = disk((o) => o.settings?.value);
  else {
    const { data, error } = await db()
      .from("nusa_private")
      .select("payload")
      .eq("id", "settings")
      .maybeSingle();
    check(!error, "Periksa koneksi dan migrasi Supabase.", 503);
    value = data?.payload;
  }
  if (value) {
    const cfg = open(value);
    for (const id of Object.keys(cfg.plans)) {
      cfg.plans[id] = refreshGreetings(cfg.plans[id]);
    }
    return cfg;
  }
  return {
    provider: "gemini",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    keys: {},
    plans: {},
    enabled: true,
    version: "",
  };
}
export async function save(cfg) {
  const payload = seal(cfg);
  if (local)
    return disk((o) => {
      o.settings = { value: payload };
    });
  const { error } = await db()
    .from("nusa_private")
    .upsert({ id: "settings", payload });
  check(!error, "Gagal menyimpan pengaturan.", 503);
}
export function keyOf(cfg, id) {
  return (
    cfg.keys[id] ??
    (id === "gemini" ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY)
  );
}
