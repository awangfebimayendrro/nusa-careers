const marker = "[disamarkan]";
// Require a dialing prefix, an Indonesian area code, or a telephone label.
const phone = /(?<![\d+])(?:(?:\+|00)[1-9](?:[ ().-]*\d){7,14}|62[ -]?8\d(?:[ -]?\d){6,11}|62[ -]?[2-79]\d(?:[ -]?\d){6,10}|\(?0[ -]?[2-9]\d(?:[ ().-]*\d){6,11})(?!\d)/g;
const labelled = /\b(telp|tel|phone|wa|whatsapp|fax|telepon|hp|ponsel)\b[.: ]*\(?\d(?:[ ().-]*\d){5,14}(?!\d)/gi;
export function redact(text) {
  return text
    .replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/giu, marker)
    .replace(labelled, "$1 " + marker)
    .replace(phone, (match, offset, source) =>
      /(?:\bRp\.?|\bIDR|[$€])\s*$/i.test(source.slice(0, offset)) ? match : marker,
    );
}

export function cvLines(lines) {
  return lines.map(line => redact(line.trim()).slice(0, 500))
    .filter(line => !/^(nama|alamat|nik|ktp|tanggal lahir|agama|gender|name|address)\b/i.test(line))
    .filter(line => {
      const remaining = line.replaceAll(marker, "").replace(/^(kontak|telepon|ponsel|hp|telp|email|wa|phone|fax|whatsapp)\b/i, "");
      return /[\p{L}\p{N}]/u.test(remaining);
    }).slice(0,80);
}
