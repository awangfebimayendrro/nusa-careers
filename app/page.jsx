"use client";
import { useEffect, useState, useRef } from "react";
import { jobs } from "../lib/jobs";
import { api, extract } from "../lib/browser";
import { attachCall } from "../lib/live";
import { callMarkup } from "../lib/callMarkup";

function Score({ data }) {
  return (
    <>
      <output>{data.score}/100</output>
      <progress max={100} value={data.score} />
      <p>{data.tip}</p>
      <details>
        <summary>Rincian nilai</summary>
        {data.evidence.map((e) => (
          <div key={e.label}>
            <b>
              {e.label} · {e.quote ? e.weight : 0}/{e.weight}
            </b>
            <blockquote>
              {e.quote || "Belum ada bukti yang ditemukan."}
            </blockquote>
          </div>
        ))}
      </details>
    </>
  );
}
function List() {
  const [q, setQ] = useState(""),
    [mode, setMode] = useState("");
  const rows = Object.entries(jobs).filter(
    ([, j]) =>
      (!mode || j[5] === mode) &&
      j.flat().join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="hero">
        <small>Studio karier</small>
        <h1>Temukan peran berikutnya.</h1>
        <p className="muted">
          Pilih lowongan, cek kecocokan CV, lalu latih jawaban Anda lewat
          wawancara suara.
        </p>
        <div className="filters">
          <input
            type="search"
            aria-label="Cari lowongan"
            placeholder="Cari posisi, perusahaan, atau keahlian"
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            aria-label="Cara kerja"
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="">Semua lokasi kerja</option>
            <option>Hybrid</option>
            <option>Di kantor</option>
          </select>
        </div>
      </div>
      <h2>
        {rows.length
          ? rows.length + " lowongan"
          : "Tidak ada hasil. Coba kata kunci lain."}
      </h2>
      <div className="grid">
        {rows.map(([id, j]) => (
          <a key={id} href={"/?job=" + id} className="job">
            <div className="row">
              <span className={"mark " + id}>{j[9]}</span>
              <strong style={{ flex: 1 }}>{j[1]}</strong>
              <small>{j[8]}</small>
            </div>
            <h2>{j[0]}</h2>
            <div className="tags">
              {j.slice(4, 7).map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <div className="row foot">
              <strong>
                {j[7]}
                {id === "marketing" ? "" : " / bulan"}
              </strong>
              <b className="accent">Lihat detail →</b>
            </div>
          </a>
        ))}
      </div>
    </>
  );
}
function Call({ job, ticket, finish }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.dataset.bound) {
      ref.current.dataset.bound = "true";
      attachCall((op, v) => api(op, { ...v, ticket }), job, finish);
    }
  }, []);
  return (
    <section
      className="card"
      id="call"
      ref={ref}
      dangerouslySetInnerHTML={{ __html: callMarkup }}
    />
  );
}
function Results({ data, cv, player }) {
  const ref = useRef(null);
  useEffect(() => {
    if (player) ref.current.replaceChildren(player);
  }, [player]);
  return (
    <>
      <div className="scores">
        {[
          ["Kecocokan CV", cv],
          ["Wawancara AI", data.report],
        ].map(([title, score]) => (
          <section key={title} className="card">
            <h2>{title}</h2>
            <Score data={score} />
          </section>
        ))}
      </div>
      <section className="card">
        <h2>Rekaman pribadi</h2>
        <div ref={ref} />
      </section>
      <section className="card">
        <details>
          <summary>Transkrip wawancara</summary>
          {data.turns.map((t, i) => (
            <div key={i}>
              <b>{t.question}</b>
              <blockquote>{t.answer}</blockquote>
            </div>
          ))}
        </details>
      </section>
      <p className="muted">
        Skor latihan mengukur bukti dalam jawaban. Tidak ada keputusan
        perekrutan. Hasil tidak disimpan setelah tab dimuat ulang.
      </p>
    </>
  );
}
function Detail({ id }) {
  const [info, setInfo] = useState(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [session, setSession] = useState(null),
    [phase, setPhase] = useState("detail"),
    [result, setResult] = useState(null);
  const player = useRef(null),
    j = jobs[id],
    site = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    api("info", { job: id })
      .then(setInfo)
      .catch((e) => setMessage(e.message));
    if (site && !window.turnstile) {
      const el = document.createElement("script");
      el.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      document.head.append(el);
    }
  }, [id]);
  function move(p) {
    history.replaceState(null, "", "/?job=" + id + "&page=" + p);
    setPhase(p);
    window.scrollTo(0, 0);
  }
  async function screen(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const lines = await extract(data.get("cv"));
      setSession(
        await api("screen", {
          lines,
          job: id,
          provider: info.provider,
          consent: data.has("consent"),
          captcha: data.get("cf-turnstile-response"),
        }),
      );
    } catch (err) {
      setMessage(err.message);
      window.turnstile?.reset();
    } finally {
      setBusy(false);
    }
  }
  if (phase !== "detail")
    return (
      <div className="wide">
        <small className="eyebrow">
          {phase === "hasil" ? "Hasil Anda" : "Interview"} · {j[1]}
        </small>
        <h1>{j[0]}</h1>
        {result ? (
          <Results data={result} cv={session.cv} player={player.current} />
        ) : (
          <Call
            job={id}
            ticket={session.ticket}
            finish={(data, video) => {
              player.current = video;
              setResult(data);
              move("hasil");
            }}
          />
        )}
      </div>
    );
  return (
    <>
      <a className="back" href="/">
        ← Semua lowongan
      </a>
      <div className="hero">
        <small>
          {j[1]} · {j[8]}
        </small>
        <h1>{j[0]}</h1>
        <div className="tags">
          {j.slice(4, 8).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      <div className="split">
        <section className="card">
          <h2>Kualifikasi & kompetensi</h2>
          {j[10] && <p className="info">{j[10]}</p>}
          <ul>
            {j[2].map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <div className="stack">
          <h2>Proses Anda</h2>
          <section className="card">
            <h3>01 · Unggah CV</h3>
            {session ? (
              <b className="accent">✓ CV sudah diproses</b>
            ) : (
              <form onSubmit={screen}>
                <small>PDF atau DOCX · hingga 4 MB · hanya data fiktif</small>
                <label>
                  <input type="file" name="cv" required accept=".pdf,.docx" />
                </label>
                <label>
                  <input type="checkbox" required name="consent" /> Saya setuju
                  cuplikan teks CV dan jawaban dianalisis oleh{" "}
                  {info?.provider === "openai" ? "OpenAI" : "Google Gemini"}.
                  Dokumen asli tetap di browser.
                </label>
                {site && <div className="cf-turnstile" data-sitekey={site} />}
                {message && <aside role="alert">{message}</aside>}
                {info && !info.ready && (
                  <aside>AI belum terhubung. Hubungi pengelola demo.</aside>
                )}
                <button disabled={!info?.ready || busy}>
                  {busy ? "Menganalisis CV…" : "Unggah"}
                </button>
              </form>
            )}
          </section>
          <section className="card">
            <h3>02 · Skor screening</h3>
            {session ? (
              <Score data={session.cv} />
            ) : (
              <small>Skor dan bukti muncul setelah CV dibaca.</small>
            )}
          </section>
          <section className="card">
            <h3>03 · Interview</h3>
            <button
              style={{ width: "100%" }}
              disabled={!session}
              onClick={() => move("interview")}
            >
              Take interview →
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
export default function Home() {
  const [id, setId] = useState(null);
  useEffect(() => {
    const s = new URLSearchParams(location.search).get("job");
    if (Object.hasOwn(jobs, s)) setId(s);
  }, []);
  return (
    <main>
      {id ? <Detail id={id} /> : <List />}
      <footer>
        Simulasi mandiri berdasarkan iklan publik di Glints. Tidak ada lamaran
        yang dikirim ke perusahaan. Gunakan CV fiktif.
      </footer>
    </main>
  );
}
