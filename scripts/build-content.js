#!/usr/bin/env node
/**
 * Concatenate content-script sources into one IIFE bundle.
 *
 * Content scripts already run in Chrome's isolated world (separate from page
 * JS), but loading eight top-level files still dumps many identifiers into
 * that shared content-script global scope. One IIFE keeps them local.
 *
 * src/content/popup.html is inlined as the POPUP_HTML constant, so the
 * extension needs no web_accessible_resources entry and no fetch.
 *
 * Usage:
 *   node scripts/build-content.js          write the bundle
 *   node scripts/build-content.js --check  exit 1 if the committed bundle is stale
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_REL = "src/content/content.bundle.js";
const POPUP_HTML_REL = "src/content/popup.html";

/** Load order matters: later files use globals from earlier ones. */
const SOURCE_FILES = [
  "src/utils/constants.js",
  "src/utils/helpers.js",
  "src/utils/search.js",
  "src/content/storage.js",
  "src/content/popup-ui.js",
  "src/content/popup-events.js",
  "src/content/popup-content.js",
  "src/content/main.js",
];

function readSource(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`Missing source file: ${rel}`);
  }
  // Normalise line endings so a Windows checkout builds the same bundle.
  return fs.readFileSync(abs, "utf8").replace(/\r\n/g, "\n");
}

function renderBundle() {
  const sections = SOURCE_FILES.map((rel) => {
    const code = readSource(rel).replace(/\s+$/, "");
    return `  /* ==== ${rel} ==== */\n${code}`;
  });

  const popupHtml = readSource(POPUP_HTML_REL).replace(/\s+$/, "");

  const banner = [
    "/**",
    " * GENERATED FILE — do not edit by hand.",
    " * Rebuild: npm run build (node scripts/build-content.js)",
    " * Sources stay under src/; Node tests require those modules directly.",
    " */",
    "(function (window, document) {",
    '"use strict";',
    "",
    `  /* ==== ${POPUP_HTML_REL} ==== */`,
    `const POPUP_HTML = ${JSON.stringify(popupHtml)};`,
    "",
  ].join("\n");

  const footer = "\n})(window, document);\n";
  return `${banner}\n${sections.join("\n\n")}${footer}`;
}

function build({ check = false } = {}) {
  const outAbs = path.join(ROOT, OUT_REL);
  const next = renderBundle();

  if (check) {
    const current = fs.existsSync(outAbs) ? fs.readFileSync(outAbs, "utf8").replace(/\r\n/g, "\n") : "";
    if (current !== next) {
      console.error(`${OUT_REL} is out of date. Run: npm run build`);
      return false;
    }
    console.log(`${OUT_REL} is up to date`);
    return true;
  }

  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, next, "utf8");
  console.log(`Wrote ${OUT_REL} (${SOURCE_FILES.length} sources + popup.html)`);
  return true;
}

if (require.main === module) {
  const ok = build({ check: process.argv.includes("--check") });
  if (!ok) process.exit(1);
}

module.exports = { SOURCE_FILES, POPUP_HTML_REL, OUT_REL, renderBundle, build };
