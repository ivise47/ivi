import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "www");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const item of ["index.html", "manifest.json", "css", "js", "assets"]) {
  const source = path.join(root, item);
  if (!fs.existsSync(source)) throw new Error(`Missing app source: ${item}`);
  fs.cpSync(source, path.join(out, item), { recursive: true });
}

console.log("IVI web files prepared for the native Android container.");
