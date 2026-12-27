import { jobs } from "./jobs.js";
export const voices = ["Kore", "Puck", "Aoede", "Charon", "Fenrir", "Leda"],
  styles = [
    "Hangat dan komunikatif",
    "Analitis dan mendalam",
    "Dinamis dan persuasif",
    "Tegas dan profesional",
  ],
  stages = [
    "Perkenalan",
    "Pengalaman",
    "Kompetensi teknis",
    "Perilaku kerja",
    "Studi situasi",
  ],
  options = [
    "Gali contoh konkret",
    "Arahkan jawaban ke topik",
    "Klarifikasi bukti CV",
    "Beri waktu berpikir",
    "Gunakan skenario untuk pemula",
    "Ulangi bila diminta",
  ];
const dimensions = [
  ["relevance", "Relevansi jawaban", 25],
  ["technical", "Ketepatan teknis", 25],
  ["problem_solving", "Pemecahan masalah", 20],
  ["experience", "Bukti pengalaman", 15],
  ["clarity", "Kejelasan isi", 10],
  ["cv_consistency", "Konsistensi dengan CV", 5],
];
// Older saved plans allowed label edits but used a fixed order.
const legacyIds = [
  "relevance",
  "technical",
  "problem_solving",
  "experience",
  "clarity",
  "cv_consistency",
];
export function rubricIds(plan) {
  return plan.rubricIds ?? legacyIds.slice(0, plan.rubric.length);
}
const opening =
  "Halo, selamat datang dalam sesi wawancara untuk posisi {posisi} di {perusahaan}. Terima kasih atas ketertarikan Anda terhadap posisi ini. Sebelum melanjutkan, saya ingin memastikan bahwa suara saya dapat Anda dengar dengan jelas. Apakah sudah terdengar dengan baik?";
const closing =
  "Dengan demikian, sesi wawancara untuk posisi {posisi} telah selesai. Kami mengucapkan terima kasih atas partisipasi dan waktu yang telah Anda luangkan. Semoga sukses untuk langkah Anda selanjutnya.";

export function refreshGreetings(plan) {
  const updated = { ...plan };
  if (
    [
      "Halo, saya pewawancara AI untuk posisi {posisi} di {perusahaan}. Apakah suara saya terdengar jelas?",
      "Halo, selamat datang di Nusa. Saya pewawancara AI yang akan memandu latihan wawancara Anda untuk posisi {posisi} di {perusahaan}. Sebelum kita mulai, apakah suara saya terdengar jelas?",
    ].includes(plan.opening)
  )
    updated.opening = opening;
  if (
    [
      "Terima kasih telah berbagi pengalaman. Semoga sukses dalam perjalanan karier Anda.",
      "Terima kasih sudah meluangkan waktu untuk berlatih. Sesi wawancara kita selesai. Setelah hasilnya siap, Anda bisa meninjau jawaban dan melihat saran untuk latihan berikutnya. Semoga sukses!",
    ].includes(plan.closing)
  )
    updated.closing = closing;
  return updated;
}
export function defaults(id) {
  const i = { hr: 0, data: 1, marketing: 2, admin: 3 }[id] || 0;
  return {
    style: styles[i],
    voice: voices[i],
    pace: "Normal",
    minutes: 15,
    counts: [1, 2, 3, 2, 2],
    depth: 1,
    options,
    extra:
      id === "operator-produksi"
        ? "Pengalaman kerja tidak wajib. Terima contoh praktik sekolah, PKL dan kegiatan kelompok."
        : "",
    opening,
    closing,
    rubricIds: dimensions.map(([id]) => id),
    rubric: dimensions.map(([, label]) => label),
    weights: dimensions.map(([, , weight]) => weight),
  };
}
export const total = (a) => a.reduce((n, x) => n + x, 0);
export function valid(p) {
  const nums = (a, n) =>
    Array.isArray(a) &&
    a.length === (n === 20 ? 5 : p.rubric?.length) &&
    a.every((x) => Number.isInteger(x) && x >= 0 && x <= n);
  return (
    p &&
    voices.includes(p.voice) &&
    styles.includes(p.style) &&
    ["Perlahan", "Normal", "Cepat"].includes(p.pace) &&
    Number.isInteger(p.minutes) &&
    p.minutes >= 1 &&
    p.minutes <= 180 &&
    Number.isInteger(p.depth) &&
    p.depth >= 0 &&
    p.depth <= 3 &&
    nums(p.counts, 20) &&
    total(p.counts) >= 1 &&
    total(p.counts) <= 20 &&
    nums(p.weights, 100) &&
    total(p.weights) === 100 &&
    Array.isArray(p.rubric) &&
    [5, 6].includes(p.rubric.length) &&
    Array.isArray(rubricIds(p)) &&
    rubricIds(p).length === p.rubric.length &&
    new Set(rubricIds(p)).size === p.rubric.length &&
    rubricIds(p).every((id) => dimensions.some(([key]) => key === id)) &&
    new Set(p.rubric).size === p.rubric.length &&
    p.rubric.every(
      (x) => typeof x === "string" && x.trim() && x.length <= 120,
    ) &&
    Array.isArray(p.options) &&
    p.options.every((x) => options.includes(x)) &&
    [p.opening, p.closing, p.extra].every(
      (x) =>
        typeof x === "string" &&
        x.length <= 900 &&
        !/selamat\s+(pagi|siang|sore|malam)/i.test(x),
    ) &&
    !!p.opening.trim() &&
    !!p.closing.trim()
  );
}
export const script = (s, id) =>
  s.replaceAll("{posisi}", jobs[id][0]).replaceAll("{perusahaan}", jobs[id][1]);
