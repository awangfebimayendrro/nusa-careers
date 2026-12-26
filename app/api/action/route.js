import { NextResponse } from "next/server";
import { jobs } from "../../../lib/jobs";
import { defaults, valid } from "../../../lib/plan";
import {
  check,
  nonce,
  password,
  matches,
  seal,
  open,
  take,
  settings,
  save,
  digest,
  local,
  keyOf,
} from "../../../lib/store";
import { measure, live, clean, generate } from "../../../lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;
const cap = (name, n) =>
  Math.max(1, Math.min(500, parseInt(process.env[name]) || n));
const reply = (v, status = 200) =>
  NextResponse.json(v, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
function cookie(data, value, seconds) {
  const res = reply(data);
  res.cookies.set("nusa_admin", value, {
    httpOnly: true,
    sameSite: "strict",
    secure: !local,
    maxAge: seconds,
    path: "/api/action",
  });
  return res;
}
function visible(cfg) {
  return {
    plans: cfg.plans,
    provider: cfg.provider,
    model: cfg.model,
    enabled: cfg.enabled,
    available: ["gemini", "openai"].filter((id) => keyOf(cfg, id)),
    cap: cap("MAX_LIVE_MINUTES", 15),
  };
}
async function quota(k, seconds, n) {
  check(
    await take(k, seconds, n),
    "Batas penggunaan demo tercapai. Coba lagi nanti.",
    429,
  );
}
async function protect(token) {
  if (!process.env.TURNSTILE_SECRET_KEY) {
    check(
      !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
      "Konfigurasi verifikasi belum lengkap.",
      503,
    );
    return;
  }
  const r = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY,
        response: token || "",
      }),
      signal: AbortSignal.timeout(7000),
    },
  );
  check((await r.json()).success, "Ulangi verifikasi keamanan.", 403);
}
export async function POST(req) {
  try {
    const origin = req.headers.get("origin");
    check(
      origin &&
        new URL(origin).host === req.headers.get("host") &&
        req.headers.get("content-type")?.startsWith("application/json"),
      "Asal permintaan ditolak.",
      403,
    );
    const raw = await req.text();
    check(raw.length < 250000, "Data terlalu besar.", 413);
    const b = JSON.parse(raw),
      { op, job } = b;
    const ip = digest(
      req.headers.get("x-vercel-forwarded-for") ||
        req.headers.get("x-real-ip") ||
        "local",
    );
    const cfg = await settings();
    if (op === "logout") return cookie({ ok: true }, "", 0);
    if (op === "login") {
      await quota("login:" + ip, 600, 10);
      check(
        typeof b.password === "string" &&
          b.password.length <= 128 &&
          b.username === "admin" &&
          (cfg.password
            ? matches(b.password, cfg.password)
            : process.env.ADMIN_PASSWORD?.length >= 12 &&
              digest(b.password) === digest(process.env.ADMIN_PASSWORD)),
        "Username atau password salah.",
        403,
      );
      return cookie(
        visible(cfg),
        seal({ v: cfg.version, until: Date.now() + 1800000 }),
        1800,
      );
    }
    const hasJob = Object.hasOwn(jobs, job) && typeof job === "string";
    if (
      ["admin", "password", "config", "plan", "probe", "sample"].includes(op)
    ) {
      const auth = open(req.cookies.get("nusa_admin")?.value);
      check(
        auth.until > Date.now() && auth.v === cfg.version,
        "Masuk kembali.",
        403,
      );
      if (op === "admin") return reply(visible(cfg));
      if (op === "password") {
        check(
          typeof b.current === "string" &&
            (cfg.password
              ? matches(b.current, cfg.password)
              : b.current === process.env.ADMIN_PASSWORD) &&
            typeof b.password === "string" &&
            b.password.length >= 12 &&
            b.password.length <= 100 &&
            b.current !== b.password,
          "Periksa password lama dan baru.",
        );
        cfg.password = password(b.password);
        cfg.version = nonce();
        await save(cfg);
        return cookie({ ok: true }, "", 0);
      }
      if (["plan", "sample"].includes(op)) {
        check(
          hasJob && valid(b.plan),
          "Periksa rubrik, bobot, jumlah pertanyaan dan sapaan.",
        );
        if (op === "sample") {
          await quota("sample:" + ip, 600, 8);
          return reply(await live(cfg, job, b.plan));
        }
        cfg.plans[job] = b.plan;
      } else {
        check(
          ["gemini", "openai"].includes(b.provider) &&
            /^gemini-[a-z0-9.-]{1,80}$/i.test(b.model),
          "Model tidak valid.",
        );
        cfg.provider = b.provider;
        cfg.model = b.model;
        cfg.enabled = b.enabled === true;
        if (b.remove) cfg.keys[b.provider] = "";
        else if (b.key) {
          check(
            typeof b.key === "string" && /^[!-~]{16,512}$/.test(b.key),
            "Periksa API key.",
          );
          cfg.keys[b.provider] = b.key;
        }
        if (op === "probe") {
          await quota("probe:" + ip, 600, 8);
          const out = await generate(
            cfg,
            "Return a JSON object with status equal to ok.",
            { test: true },
            { status: { type: "string" } },
          );
          check(out.status === "ok", "Respons tidak sesuai.");
          return reply({ ok: true });
        }
      }
      await save(cfg);
      return reply(visible(cfg));
    }
    check(hasJob && cfg.enabled, "Demo belum aktif atau sedang dijeda.", 503);
    if (op === "end") return reply({ done: true });
    if (op === "screen") {
      check(
        b.consent === true &&
          Array.isArray(b.lines) &&
          b.lines.length <= 80 &&
          b.lines.every((x) => typeof x === "string" && x.length <= 500),
        "Periksa format CV.",
      );
      check(
        b.provider === cfg.provider,
        "Provider berubah. Muat ulang dan periksa persetujuan.",
      );
      const lines = b.lines
        .map(clean)
        .filter(
          (t) =>
            t.trim() &&
            !/disamarkan|^(nama|agama|gender|tanggal lahir|alamat|ponsel|telepon|nik|ktp|name|address)\b/i.test(
              t,
            ),
        );
      check(lines.length, "Teks CV belum terbaca.");
      await protect(b.captcha);
      const room = digest(job + JSON.stringify(lines));
      await quota("cv:" + ip, 3600, 8);
      await quota("ai", 86400, cap("DAILY_AI_LIMIT", 50));
      const p = cfg.plans[job] || defaults(job);
      const cv = await measure(cfg, job, p, lines);
      return reply({
        cv,
        ticket: seal({
          job,
          cv,
          p,
          room,
          ip,
          provider: cfg.provider,
          model: cfg.model,
          expires: Date.now() + 3600000,
        }),
      });
    }
    if (op === "info")
      return reply({
        provider: cfg.provider,
        ready: !!keyOf(cfg, cfg.provider) && !!keyOf(cfg, "gemini"),
      });
    const s = open(b.ticket);
    check(
      s.job === job && s.expires > Date.now() && ip === s.ip,
      "Sesi berakhir atau jaringan berubah.",
      403,
    );
    cfg.provider = s.provider;
    cfg.model = s.model;
    if (op === "start") {
      check(b.record === 1, "Persetujuan diperlukan.");
      await quota("start:" + ip, 3600, 4);
      await quota("live", 86400, cap("DAILY_INTERVIEW_LIMIT", 10));
      const result = await live(cfg, job, s.p, s.cv);
      check(
        await take("used:" + s.room, 2592000),
        "Sesi untuk CV dan posisi ini sudah digunakan.",
        409,
      );
      const until =
        Math.floor(Date.now() / 1000) +
        60 * Math.min(s.p.minutes, cap("MAX_LIVE_MINUTES", 15));
      return reply({
        ...result,
        until,
        call: seal({ ip, job, room: s.room, until }),
      });
    }
    check(op === "finish", "Operasi tidak tersedia.");
    const call = open(b.call);
    check(
      call.room === s.room &&
        call.ip === ip &&
        call.until + 120 > Date.now() / 1000,
      "Sesi tidak berlaku.",
      403,
    );
    check(
      Array.isArray(b.turns) &&
        b.turns.length > 0 &&
        b.turns.length <= s.p.counts.reduce((a, b) => a + b, 0) &&
        b.turns.every(
          (t) => typeof t.question === "string" && typeof t.answer === "string",
        ),
      "Transkrip belum tersedia.",
    );
    await quota("finish:" + s.room, 2592000, 2);
    const report = await measure(
      cfg,
      job,
      s.p,
      b.turns.map((t) => clean(t.answer)),
      b.turns.map((t) => clean(t.question)),
      s.cv,
    );
    return reply({ done: true, report, turns: b.turns });
  } catch (e) {
    return reply(
      {
        message: e.safe
          ? e.message
          : "Permintaan gagal. Periksa koneksi dan konfigurasi server.",
      },
      e.safe ? e.status : 502,
    );
  }
}
