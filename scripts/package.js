#!/usr/bin/env node
/**
 * Build the Chrome Web Store upload: dist/search-tabs-<version>.zip
 *
 * Only files the extension needs at runtime go in (an allowlist), so tests,
 * docs, editor config and source modules never ship. The script fails if the
 * bundle is stale or if manifest.json references a file outside the list.
 *
 * Usage: node scripts/package.js [--dry-run]
 * No dependencies: the zip is written with Node's zlib.
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { build } = require("./build-content.js");

const ROOT = path.join(__dirname, "..");

/** Runtime files, relative to the repository root. Directories are walked. */
const PACKAGE_FILES = [
  "manifest.json",
  "LICENSE",
  "icons",
  "src/content/content.bundle.js",
  "src/styles/popup.css",
  "src/styles/button.css",
  "src/styles/sheet-tabs.css",
];

function walk(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing package file: ${rel}`);
  if (!fs.statSync(abs).isDirectory()) return [rel];
  return fs
    .readdirSync(abs)
    .filter((name) => !name.startsWith("."))
    .sort()
    .flatMap((name) => walk(path.posix.join(rel, name)));
}

function listPackageFiles() {
  return [...new Set(PACKAGE_FILES.flatMap(walk))].sort();
}

/** Every file path manifest.json points at. */
function manifestReferencedFiles(manifest) {
  const files = new Set();
  const addIcons = (icons) => Object.values(icons || {}).forEach((file) => files.add(file));
  addIcons(manifest.icons);
  addIcons(manifest.action?.default_icon);
  (manifest.content_scripts || []).forEach((script) => {
    (script.js || []).forEach((file) => files.add(file));
    (script.css || []).forEach((file) => files.add(file));
  });
  (manifest.web_accessible_resources || []).forEach((entry) => {
    (entry.resources || []).forEach((file) => files.add(file));
  });
  if (manifest.background?.service_worker) files.add(manifest.background.service_worker);
  return [...files].sort();
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Minimal zip writer (deflate, no zip64). Timestamps are fixed so the same
 * inputs always produce the same archive.
 * @param {{ name: string, data: Buffer }[]} entries
 * @returns {Buffer}
 */
function createZip(entries) {
  const DOS_TIME = 0; // 00:00:00
  const DOS_DATE = (1 << 5) | 1; // 1980-01-01
  const locals = [];
  const centrals = [];
  let offset = 0;

  entries.forEach(({ name, data }) => {
    const nameBuf = Buffer.from(name, "utf8");
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30); // extra
    central.writeUInt16LE(0, 32); // comment
    central.writeUInt16LE(0, 34); // disk
    central.writeUInt16LE(0, 36); // internal attrs
    central.writeUInt32LE(0, 38); // external attrs
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  });

  const centralSize = centrals.reduce((sum, buf) => sum + buf.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, ...centrals, end]);
}

function packageExtension({ dryRun = false } = {}) {
  if (!build({ check: true })) {
    throw new Error("Bundle is stale. Run: npm run build");
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  const files = listPackageFiles();
  const missing = manifestReferencedFiles(manifest).filter((file) => !files.includes(file));
  if (missing.length) {
    throw new Error(`manifest.json references files that are not packaged: ${missing.join(", ")}`);
  }

  const outRel = `dist/search-tabs-${manifest.version}.zip`;
  if (dryRun) {
    console.log(`Would write ${outRel} with ${files.length} files:`);
    files.forEach((file) => console.log(`  ${file}`));
    return { outRel, files };
  }

  const zip = createZip(files.map((name) => ({ name, data: fs.readFileSync(path.join(ROOT, name)) })));
  const outAbs = path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, zip);
  console.log(`Wrote ${outRel} (${files.length} files, ${zip.length} bytes)`);
  return { outRel, files };
}

if (require.main === module) {
  try {
    packageExtension({ dryRun: process.argv.includes("--dry-run") });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { PACKAGE_FILES, listPackageFiles, manifestReferencedFiles, crc32, createZip, packageExtension };
