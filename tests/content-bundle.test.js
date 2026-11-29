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

function testRebuildIsDeterministic() {
  const before = fs.readFileSync(BUNDLE, "utf8");
  execFileSync(process.execPath, [BUILD], { cwd: ROOT, stdio: "pipe" });
  const after = fs.readFileSync(BUNDLE, "utf8");
  assert.strictEqual(
    after,
    before,
    "re-running the build should not change a committed bundle"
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

testBundleExistsAndIsIife();
testBundleIsValidJavaScript();
testRebuildIsDeterministic();
testManifestLoadsOnlyTheBundle();
console.log("content-bundle tests passed");
