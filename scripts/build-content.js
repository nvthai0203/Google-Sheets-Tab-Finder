#!/usr/bin/env node
/**
 * Concatenate content-script sources into one IIFE bundle.
 *
 * Content scripts already run in Chrome's isolated world (separate from page
 * JS), but loading eight top-level files still dumps many identifiers into
 * that shared content-script global scope. One IIFE keeps them local.
 *
 * Usage: node scripts/build-content.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_REL = "src/content/content.bundle.js";

/** Same order as the former manifest content_scripts.js list. */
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

function build() {
  const sections = SOURCE_FILES.map((rel) => {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing source file: ${rel}`);
    }
    const code = fs.readFileSync(abs, "utf8").replace(/\s+$/, "");
    return `  /* ==== ${rel} ==== */\n${code}`;
  });

  const banner = [
    "/**",
    " * GENERATED FILE — do not edit by hand.",
    " * Rebuild: node scripts/build-content.js",
    " * Sources stay under src/; Node tests require those modules directly.",
    " */",
    "(function (window, document) {",
    '"use strict";',
    "",
  ].join("\n");

  const footer = "\n})(window, document);\n";
  const outAbs = path.join(ROOT, OUT_REL);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, `${banner}\n${sections.join("\n\n")}${footer}`, "utf8");

  console.log(`Wrote ${OUT_REL} (${SOURCE_FILES.length} sources)`);
}

build();
