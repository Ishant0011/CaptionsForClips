import fs from "fs";
import path from "path";

const REPO_ROOT = process.cwd();
const FONTS_DIR = path.join(REPO_ROOT, "public", "fonts");
const CATALOG_PATH = path.join(REPO_ROOT, "src", "lib", "font-catalog.json");
const LICENSES_PATH = path.join(FONTS_DIR, "OFL-LICENSES.txt");

function readTtfNames(filePath) {
  const buf = fs.readFileSync(filePath);
  const magic = buf.subarray(0, 4).toString("hex");
  if (magic !== "00010000" && magic !== "4f54544f" && magic !== "74727565") {
    return null;
  }
  const numTables = buf.readUInt16BE(4);
  let nameOff = 0;
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    if (buf.toString("ascii", off, off + 4) === "name") {
      nameOff = buf.readUInt32BE(off + 8);
      break;
    }
  }
  const count = buf.readUInt16BE(nameOff + 2);
  const strOff = nameOff + buf.readUInt16BE(nameOff + 4);
  const names = {};
  for (let i = 0; i < count; i++) {
    const rec = nameOff + 6 + i * 12;
    const platformId = buf.readUInt16BE(rec);
    const nameId = buf.readUInt16BE(rec + 6);
    const len = buf.readUInt16BE(rec + 8);
    const off = buf.readUInt16BE(rec + 10);
    if (nameId === 1 || nameId === 16) {
      let val = "";
      if (platformId === 3 || platformId === 0) {
        const slice = buf.subarray(strOff + off, strOff + off + len);
        for (let j = 0; j < slice.length; j += 2) {
          val += String.fromCharCode(slice.readUInt16BE(j));
        }
      } else {
        val = buf.toString("latin1", strOff + off, strOff + off + len);
      }
      if (!names[nameId]) names[nameId] = val.trim();
    }
  }
  return names[16] || names[1] || null;
}

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
const licensesText = fs.readFileSync(LICENSES_PATH, "utf8");

const ids = new Set();
const families = new Set();
const errors = [];

for (const entry of catalog) {
  if (!entry.id || ids.has(entry.id)) errors.push(`Duplicate or missing id: ${entry.id}`);
  ids.add(entry.id);

  if (!entry.assFamily || families.has(entry.assFamily.toLowerCase())) {
    errors.push(`Duplicate or missing family: ${entry.assFamily}`);
  }
  families.add((entry.assFamily || "").toLowerCase());

  if (entry.file.includes("/") || entry.file.includes("\\") || entry.file.includes("..")) {
    errors.push(`Unsafe font path: ${entry.file}`);
  }
  const fullPath = path.join(FONTS_DIR, entry.file);
  if (!fs.existsSync(fullPath)) {
    errors.push(`Missing font file: ${entry.file}`);
  } else {
    const detected = readTtfNames(fullPath);
    if (!detected) errors.push(`Invalid font binary: ${entry.file}`);
    else if (detected !== entry.assFamily) {
      errors.push(`TTF family mismatch for ${entry.id}: catalog=${entry.assFamily} ttf=${detected}`);
    }
  }

  if (!licensesText.includes(entry.file)) {
    errors.push(`Missing license record in OFL-LICENSES.txt for ${entry.file}`);
  }
}

if (ids.size < 101) {
  errors.push(`Expected at least 101 unique font families, found ${ids.size}`);
}

console.log(
  JSON.stringify(
    {
      ok: errors.length === 0,
      uniqueFamilies: ids.size,
      devanagariFamilies: catalog.filter((f) => f.supportsDevanagari).length,
      errorsCount: errors.length,
      errors: errors.slice(0, 20),
    },
    null,
    2
  )
);

if (errors.length > 0) process.exit(1);
