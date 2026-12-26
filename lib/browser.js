export async function api(op, values = {}) {
  const res = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...values }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.message || "Server belum merespons.");
  return data;
}
export async function extract(file) {
  if (!file?.size || file.size > 4194304)
    throw Error("Pilih PDF atau DOCX hingga 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist/build/pdf.mjs");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdf.getDocument({
      data: bytes,
      isEvalSupported: false,
      disableFontFace: true,
    });
    try {
      const doc = await task.promise;
      for (let i = 1; i <= Math.min(12, doc.numPages); i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text +=
          content.items
            .map((item) => (item.str || "") + (item.hasEOL ? "\n" : " "))
            .join("") + "\n";
      }
    } finally {
      await task.destroy();
    }
  } else if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const data = unzipSync(bytes, {
      filter: (f) => f.name === "word/document.xml" && f.originalSize < 3000000,
    })["word/document.xml"];
    if (!data) throw Error("DOCX tidak dapat dibaca.");
    const doc = new DOMParser().parseFromString(
      strFromU8(data),
      "application/xml",
    );
    text = Array.from(
      doc.getElementsByTagNameNS("*", "p"),
      (n) => n.textContent,
    ).join("\n");
  } else throw Error("Format tidak sesuai.");
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, 500))
    .filter(
      (t) =>
        t &&
        !/@|https?:|\+?\d[\d ()-]{7,}\d|^(nama|alamat|nik|tanggal lahir|agama|kontak|gender|telepon|email|name|address)\b/i.test(
          t,
        ),
    )
    .slice(0, 80);
  if (!lines.length)
    throw Error("CV tidak terbaca. Gunakan dokumen berbasis teks.");
  return lines;
}
