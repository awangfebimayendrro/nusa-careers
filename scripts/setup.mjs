import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (process.env.VERCEL || process.env.NODE_ENV === "production")
  throw Error("Hanya untuk pengembangan lokal");
if (existsSync(".env.local"))
  console.log("Konfigurasi .env.local dipertahankan.");
else {
  const env = readFileSync(".env.example", "utf8")
    .replace("NUSA_LOCAL=false", "NUSA_LOCAL=true")
    .replace("NUSA_SECRET=", "NUSA_SECRET=" + randomBytes(48).toString("hex"))
    .replace(
      "ADMIN_PASSWORD=",
      "ADMIN_PASSWORD=" + randomBytes(20).toString("base64url"),
    );
  writeFileSync(".env.local", env, { flag: "wx", mode: 0o600 });
  console.log(
    "Konfigurasi siap. Lihat ADMIN_PASSWORD di .env.local untuk akun admin.",
  );
}
