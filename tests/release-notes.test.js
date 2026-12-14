const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const notes = require("../scripts/release-notes.js");

const CHANGELOG = `# Changelog

Intro text.

## [Unreleased]

### Added
- Not shipped yet.

## [2.1.0] - 2026-03-01

### Fixed
- Newest fix.

## [2.0.1] - 2026-02-01

### Fixed
- Middle fix.

## [2.0.0] - 2026-01-01

### Changed
- Big change.

## [1.9.0] - 2025-12-01

### Added
- Old feature.
`;

test("versions compare numerically", () => {
  assert.ok(notes.compareVersions("3.10.0", "3.9.9") > 0);
  assert.ok(notes.compareVersions("v3.6.1", "3.6.0") > 0);
  assert.strictEqual(notes.compareVersions("3.6", "3.6.0"), 0);
  assert.ok(notes.compareVersions("3.7.0-beta.1", "3.7.0") < 0);
});

test("CHANGELOG sections parse, skipping Unreleased", () => {
  const sections = notes.parseChangelog(CHANGELOG);
  assert.deepStrictEqual(sections.map((s) => s.version), ["2.1.0", "2.0.1", "2.0.0", "1.9.0"]);
  assert.strictEqual(sections[0].date, "2026-03-01");
  assert.strictEqual(sections[0].body, "### Fixed\n- Newest fix.");
});

test("notes hold the version's section, install links and the changelog link", () => {
  const text = notes.buildReleaseNotes(CHANGELOG, "v2.1.0");
  assert.match(text, /^## Search Tabs - Google Sheets v2\.1\.0\n/);
  assert.match(text, /chromewebstore\.google\.com/);
  assert.match(text, /search-tabs-2\.1\.0\.zip/);
  assert.match(text, /### Fixed\n- Newest fix\./);
  assert.match(text, /blob\/main\/CHANGELOG\.md\n$/);
  assert.doesNotMatch(text, /Not shipped yet|Middle fix|Also since/);
});

test("versions released without their own tag are listed under Also since", () => {
  const text = notes.buildReleaseNotes(CHANGELOG, "2.1.0", "v2.0.0");
  assert.match(text, /### Also since v2\.0\.0\n\n#### 2\.0\.1\n\n\*\*Fixed\*\*\n- Middle fix\./);
  assert.doesNotMatch(text, /Big change|Old feature/, "the previous release and older are left out");
});

test("a version missing from CHANGELOG.md is an error", () => {
  assert.throws(() => notes.buildReleaseNotes(CHANGELOG, "3.0.0"), /no "## \[3\.0\.0\]" section/);
});

test("the current manifest version has release notes", () => {
  const root = path.join(__dirname, "..");
  const { version } = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.strictEqual(pkg.version, version, "package.json and manifest.json versions must match");
  const changelog = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
  assert.doesNotThrow(() => notes.buildReleaseNotes(changelog, version));
});

test("the release workflow titles the release on both create and edit", () => {
  const yml = fs.readFileSync(path.join(__dirname, "../.github/workflows/release.yml"), "utf8");
  const command = (name) => {
    const start = yml.indexOf(`gh release ${name} `);
    assert.ok(start >= 0, `gh release ${name} is missing`);
    // The command runs until the first line that does not end in a backslash.
    const lines = yml.slice(start).split("\n");
    const end = lines.findIndex((line) => !line.trimEnd().endsWith("\\"));
    return lines.slice(0, end + 1).join("\n");
  };
  assert.match(command("create"), /--title "\$GITHUB_REF_NAME"/);
  assert.match(command("edit"), /--title "\$GITHUB_REF_NAME"/, "a hand-made release may have no title");
});
