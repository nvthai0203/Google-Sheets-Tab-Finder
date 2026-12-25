const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const BUNDLE = path.join(ROOT, "src/content/content.bundle.js");
const BUILD = path.join(ROOT, "scripts/build-content.js");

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

function testBundleExistsAndIsIife() {
  assert.ok(fs.existsSync(BUNDLE), "content.bundle.js should exist");
  const text = fs.readFileSync(BUNDLE, "utf8");
  assert.ok(
    text.includes("GENERATED FILE"),
    "bundle should be marked as generated"
  );
  assert.ok(
    /^\s*\/\*\*[\s\S]*?\*\/\s*\(function\s*\(\s*window\s*,\s*document\s*\)\s*\{/m.test(
      text
    ),
    "bundle should wrap sources in an IIFE(window, document)"
  );
  assert.ok(
    text.trimEnd().endsWith("})(window, document);"),
    "bundle should close the IIFE with window, document"
  );
  for (const rel of SOURCE_FILES) {
    assert.ok(
      text.includes(`/* ==== ${rel} ==== */`),
      `bundle should include section marker for ${rel}`
    );
  }
}

function testBundleIsValidJavaScript() {
  execFileSync(process.execPath, ["--check", BUNDLE], { stdio: "pipe" });
}

function testCommittedBundleIsUpToDate() {
  // --check compares without writing, so the test never edits the repo.
  execFileSync(process.execPath, [BUILD, "--check"], { cwd: ROOT, stdio: "pipe" });
  const { renderBundle } = require(BUILD);
  assert.strictEqual(renderBundle(), renderBundle(), "the build should be deterministic");
}

function testPopupHtmlIsInlined() {
  const text = fs.readFileSync(BUNDLE, "utf8");
  const html = fs.readFileSync(path.join(ROOT, "src/content/popup.html"), "utf8")
    .replace(/\r\n/g, "\n") // The build does the same; a Windows checkout may have CRLF.
    .trimEnd();
  assert.ok(text.includes(`const POPUP_HTML = ${JSON.stringify(html)};`), "popup.html should be inlined");
  assert.ok(!/\bfetch\(/.test(text), "the bundle should not fetch popup.html");
}

function testManifestHasNoWebAccessibleResources() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  assert.strictEqual(
    manifest.web_accessible_resources,
    undefined,
    "web-accessible files let any docs.google.com page detect the extension"
  );
}

function testManifestLoadsOnlyTheBundle() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")
  );
  const js = manifest.content_scripts?.[0]?.js || [];
  assert.deepStrictEqual(
    js,
    ["src/content/content.bundle.js"],
    "manifest should inject only the IIFE bundle"
  );
  for (const rel of SOURCE_FILES) {
    assert.ok(!js.includes(rel), `manifest should not list source ${rel}`);
  }
}

test("testBundleExistsAndIsIife", testBundleExistsAndIsIife);
test("testBundleIsValidJavaScript", testBundleIsValidJavaScript);
test("testCommittedBundleIsUpToDate", testCommittedBundleIsUpToDate);
test("testPopupHtmlIsInlined", testPopupHtmlIsInlined);
test("testManifestHasNoWebAccessibleResources", testManifestHasNoWebAccessibleResources);
test("testManifestLoadsOnlyTheBundle", testManifestLoadsOnlyTheBundle);
