"use client";
import { useState, useEffect } from "react";
import { jobs } from "../../lib/jobs";
import { api } from "../../lib/browser";
import {
  voices,
  styles,
  stages,
  options,
  defaults,
  total,
  valid,
} from "../../lib/plan";
import { preview } from "../../lib/preview";
export default function Admin() {
  const [c, set] = useState(),
    [msg, say] = useState(""),
    [busy, lock] = useState(false),
    [job, pick] = useState(Object.keys(jobs)[0]),
    [p, edit] = useState(defaults(job));
  function load(data, id = job) {
    set(data);
    pick(id);
    edit(data.plans[id] || defaults(id));
  }
  useEffect(() => {
    api("admin")
      .then((d) => load(d))
      .catch(() => {});
  }, []);
  async function run(op, b) {
    lock(true);
    say("");
    try {
      if (op === "sample") return await preview(job, p);
      const d = await api(op, b);
      if (["logout", "password"].includes(op)) {
        set(null);
        say("Silakan masuk kembali.");
      } else if (op === "probe") say("Koneksi model teks berhasil.");
      else {
        load(d);
        if (op !== "login") say("Tersimpan.");
      }
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  function form(op, children) {
    return (
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            b = Object.fromEntries(new FormData(f));
          run(e.nativeEvent.submitter?.value || op, {
            ...b,
            enabled: !!b.enabled,
            remove: !!b.remove,
          });
          if (op === "config" && !e.nativeEvent.submitter?.value)
            f.elements.key.value = "";
        }}
      >
        {children}
      </form>
    );
  }
  const change = (k, v) => edit({ ...p, [k]: v });
  const field = (k, label, i, list) => {
    const value = i == null ? p[k] : p[k][i];
    const props = {
      value,
      onChange: (e) => {
        const v = typeof value === "number" ? +e.target.value : e.target.value;
        change(k, i == null ? v : p[k].map((x, j) => (i === j ? v : x)));
      },
    };
    return (
      <label key={k + i}>
        {label}
        {list ? (
          <select {...props}>
            {list.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : typeof value === "number" ? (
          <input type="number" {...props} />
        ) : (
          <textarea {...props} />
        )}
      </label>
    );
  };
  return (
    <main className="wide">
      <h1>Pengaturan AI</h1>
      {msg && (
        <aside style={{ position: "sticky", top: 4, zIndex: 2 }} role="status">
          {msg}
        </aside>
      )}
      <fieldset disabled={busy} style={{ border: 0, minWidth: 0, padding: 0 }}>
        {!c ? (
          form(
            "login",
            <>
              <label>
                Nama pengguna
                <input name="username" defaultValue="admin" />
              </label>
              <label>
                Kata sandi
                <input name="password" type="password" required />
              </label>
              <button>Masuk</button>
            </>,
          )
        ) : (
          <>
            <button onClick={() => run("logout")}>Keluar</button>
            {form(
              "config",
              <>
                <h2>Screening dan penilaian</h2>
                <p>
                  Kunci tersedia untuk{" "}
                  {c.available.join(", ") || "belum ada penyedia"}. Interview
                  memerlukan Gemini.
                </p>
                <label>
                  Penyedia
                  <select name="provider" defaultValue={c.provider}>
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI</option>
                  </select>
                </label>
                <label>
                  Model teks Gemini
                  <input name="model" defaultValue={c.model} />
                </label>
                <label>
                  API key baru untuk penyedia terpilih
                  <input
                    type="password"
                    name="key"
                    autoComplete="new-password"
                    placeholder="Kosongkan untuk mempertahankan"
                  />
                </label>
                <label>
                  <input type="checkbox" name="remove" /> Hapus kunci terpilih
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={c.enabled}
                  />{" "}
                  Aktifkan demo
                </label>
                <button value="probe">Tes koneksi</button>
                <button>Simpan penyedia</button>
              </>,
            )}
            <section className="card stack">
              <h2>Interview per posisi</h2>
              <select
                aria-label="Posisi"
                value={job}
                onChange={(e) => load(c, e.target.value)}
              >
                {Object.entries(jobs).map(([id, j]) => (
                  <option key={id} value={id}>
                    {j[0]}
                  </option>
                ))}
              </select>
              {field("style", "Karakter", null, styles)}
              {field("voice", "Suara", null, voices)}
              {field("pace", "Tempo", null, ["Perlahan", "Normal", "Cepat"])}
              {field("opening", "Pembuka")}
              {field("closing", "Penutup")}
              {field("extra", "Arahan tambahan")}
              <p>
                Gunakan {"{posisi}"} dan {"{perusahaan}"}. Hindari sapaan
                berdasarkan waktu.
              </p>
              <button disabled={!valid(p)} onClick={() => run("sample")}>
                Dengarkan pembuka
              </button>
              {field("minutes", "Durasi dalam menit, batas server " + c.cap)}
              {field("depth", "Pertanyaan lanjutan (0–3)")}
              <h3>{total(p.counts)} pertanyaan utama (1–20)</h3>
              {stages.map((s, i) => field("counts", s, i))}
              {options.map((s) => (
                <label key={s}>
                  <input
                    type="checkbox"
                    checked={p.options.includes(s)}
                    onChange={(e) =>
                      change(
                        "options",
                        e.target.checked
                          ? [...p.options, s]
                          : p.options.filter((x) => x !== s),
                      )
                    }
                  />{" "}
                  {s}
                </label>
              ))}
              <h3>Rubrik · total {total(p.weights)}%</h3>
              {p.rubric.map((r, i) => (
                <div key={i}>
                  {field("rubric", "Kriteria " + (i + 1), i)}
                  {field("weights", "Bobot (%)", i)}
                </div>
              ))}
              {!valid(p) && (
                <aside>
                  Periksa naskah, jumlah pertanyaan dan total bobot 100%.
                </aside>
              )}
              <button
                disabled={!valid(p)}
                onClick={() => run("plan", { job, plan: p })}
              >
                Simpan interview
              </button>
            </section>
            {form(
              "password",
              <>
                <h2>Ganti kata sandi</h2>
                <label>
                  Kata sandi lama
                  <input type="password" name="current" required />
                </label>
                <label>
                  Kata sandi baru
                  <input
                    name="password"
                    type="password"
                    minLength={12}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <button>Ganti kata sandi</button>
              </>,
            )}
          </>
        )}
      </fieldset>
    </main>
  );
}
