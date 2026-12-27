import { useRef, useEffect } from "react";
const shown = (n) => Math.round(n * 10) / 10;
export function Score({ data }) {
  const count = data.planned ?? data.evidence.length;
  return (
    <>
      <output>{data.score}/100</output>
      <progress aria-label="Skor" max="100" value={data.score} />
      <p>{data.tip}</p>
      {data.warning && <aside role="status">{data.warning}</aside>}
      <p className="muted">
        Bukti relevan pada {data.coverage} dari {count}{" "}
        {data.reviews ? "jawaban" : "kriteria"}.{" "}
        {data.coverage < count ? "Bukti belum lengkap." : ""}
      </p>
      {data.evidence.map((e) => (
        <details className="criterion" key={e.label}>
          <summary>
            <span>{e.label}</span>
            <strong>
              {shown(e.points)}/{e.weight}
            </strong>
          </summary>
          <p>{e.reason}</p>
          <blockquote>{e.quote || "Belum ada bukti langsung."}</blockquote>
        </details>
      ))}
    </>
  );
}
const time = (n) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
export default function Results({ data, cv, player, role }) {
  const ref = useRef(null);
  useEffect(() => {
    if (player) ref.current.replaceChildren(player);
  }, [player]);
  const report = data.report;
  const strengths = report.evidence.filter((e) => e.level >= 3);
  const gaps = report.evidence.filter((e) => e.level < 3 && e.weight > 0);
  async function jump(at) {
    const v = ref.current.querySelector("video");
    if (!v) return;
    v.scrollIntoView({ block: "center" });
    try {
      v.currentTime = at;
      await v.play();
    } catch {
      v.focus();
    }
  }
  return (
    <article className="assessment">
      <header className="row">
        <h2>Laporan latihan</h2>
        <button className="screenOnly" onClick={() => window.print()}>
          Cetak / Simpan PDF
        </button>
      </header>
      <p>
        Skor mengukur bukti tertulis untuk {role}. Periksa kembali angka pada
        transkrip. Hasil AI dapat keliru dan tidak menentukan kelulusan.
      </p>
      <div className="scores">
        {[
          ["Bukti dalam CV", cv],
          ["Wawancara", report],
        ].map(([label, d]) => (
          <section key={label} className="card">
            <h2>{label}</h2>
            <Score data={d} />
          </section>
        ))}
      </div>
      <section className="card">
        <h2>Profil kompetensi</h2>
        {report.evidence
          .filter((e) => e.weight)
          .map((e) => (
            <div key={e.label} className="barMetric">
              <span>{e.label}</span>
              <progress aria-label={e.label} max="4" value={e.level} />
              <b>{Math.round(25 * e.level)}%</b>
            </div>
          ))}
        <h3>Kekuatan</h3>
        <p>
          {strengths.map((e) => e.label).join(" · ") ||
            "Belum ada aspek dengan bukti kuat."}
        </p>
        <h3>Prioritas latihan</h3>
        <p>
          {gaps.map((e) => e.label).join(" · ") ||
            "Pertahankan jawaban yang spesifik dan terukur."}
        </p>
        <p className="muted">
          Skor akhir dibagi dengan jumlah pertanyaan yang direncanakan.
          {report.unanswered > 0 && ` Ada ${report.unanswered} pertanyaan tanpa jawaban terekam yang bernilai nol. `}
          Setiap aspek dinilai 0–4 dan dibatasi oleh relevansi serta bukti.
          Jawaban yang tidak terkait mendapat nol.
        </p>
      </section>
      <section className="card screenOnly">
        <h2>Rekaman pribadi</h2>
        <div ref={ref} />
      </section>
      <h2>Ulasan per pertanyaan</h2>
      {data.turns.map((t, i) => {
        const r = report.reviews[i];
        return (
          <section className="card answer" key={i}>
            <div className="row">
              <b>
                Jawaban {i + 1} · {r.score}/100
              </b>
              {Number.isFinite(t.at) && player?.querySelector("video") && (
                <button className="screenOnly" onClick={() => jump(t.at)}>
                  ▶ Putar {time(t.at)}
                </button>
              )}
            </div>
            <h3>{t.question}</h3>
            <p>{r.reason}</p>
            <blockquote>
              {r.quote || "Kutipan pendukung belum dapat diverifikasi."}
            </blockquote>
            <b>Cara memperbaiki jawaban</b>
            <p>{r.improve}</p>
          </section>
        );
      })}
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
      <footer>
        Unduh rekaman dan simpan laporan sebelum menutup tab. Dokumen dapat
        memuat informasi pribadi.
      </footer>
    </article>
  );
}
