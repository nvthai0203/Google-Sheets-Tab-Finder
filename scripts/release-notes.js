#!/usr/bin/env node
/**
 * Write GitHub release notes for a version from CHANGELOG.md.
 *
 * Usage:
 *   node scripts/release-notes.js <version> [previousVersion]
 *
 * <version> may carry a leading "v" (the tag name). When previousVersion is
 * given (the previous release tag), every CHANGELOG section between the two is
 * added under "Also since v<previous>", as in the hand-written releases.
 * Exits 1 if CHANGELOG.md has no section for <version>.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const REPO_URL = "https://github.com/nvthai0203/Google-Sheets-Tab-Finder";
const STORE_URL =
  "https://chromewebstore.google.com/detail/search-tabs-google-sheets/bbahnjbjcepikjmbjokgklfhebinnjma";
const PRODUCT = "Search Tabs - Google Sheets";

function stripV(version) {
  return String(version || "").trim().replace(/^v/i, "");
}

/** Compare "3.6.1" style versions (pre-release suffixes sort before the release). */
function compareVersions(a, b) {
  const parse = (v) => {
    const [core, pre = ""] = stripV(v).split("-", 2);
    return { nums: core.split(".").map((n) => Number(n) || 0), pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.nums.length, pb.nums.length); i += 1) {
    const diff = (pa.nums[i] || 0) - (pb.nums[i] || 0);
    if (diff) return diff;
  }
  if (pa.pre === pb.pre) return 0;
  if (!pa.pre) return 1;
  if (!pb.pre) return -1;
  return pa.pre < pb.pre ? -1 : 1;
}

/**
 * Split a Keep a Changelog file into version sections.
 * "Unreleased" and any text before the first version heading are skipped.
 * @returns {{ version: string, date: string, body: string }[]}
 */
function parseChangelog(text) {
  const sections = [];
  let current = null;
  String(text).replace(/\r\n/g, "\n").split("\n").forEach((line) => {
    const heading = line.match(/^## \[([^\]]+)\](?:\s*-\s*(.+))?\s*$/);
    if (heading) {
      current = /^unreleased$/i.test(heading[1])
        ? null
        : { version: stripV(heading[1]), date: (heading[2] || "").trim(), lines: [] };
      if (current) sections.push(current);
      return;
    }
    if (/^## /.test(line)) {
      current = null;
      return;
    }
    if (current) current.lines.push(line);
  });
  return sections.map(({ version, date, lines }) => ({
    version,
    date,
    body: lines.join("\n").trim(),
  }));
}

/** "### Fixed" → "**Fixed**", so older sections nest under one heading. */
function demoteHeadings(body) {
  return body.replace(/^###\s+(.+)$/gm, "**$1**");
}

/**
 * @param {string} changelog CHANGELOG.md text
 * @param {string} version
 * @param {string} [previousVersion]
 * @returns {string} markdown
 */
function buildReleaseNotes(changelog, version, previousVersion) {
  const target = stripV(version);
  const sections = parseChangelog(changelog);
  const section = sections.find((s) => s.version === target);
  if (!section) {
    throw new Error(`CHANGELOG.md has no "## [${target}]" section. Add one before tagging v${target}.`);
  }

  const out = [
    `## ${PRODUCT} v${target}`,
    "",
    "### Install",
    `Chrome Web Store: ${STORE_URL}`,
    "",
    `Or download \`search-tabs-${target}.zip\` below, unzip it, and use **Load unpacked** in \`chrome://extensions\`. The same zip is what gets uploaded to the Chrome Web Store.`,
    "",
    section.body || "_No changes listed._",
  ];

  const previous = stripV(previousVersion);
  if (previous) {
    const between = sections.filter(
      (s) => compareVersions(s.version, previous) > 0 && compareVersions(s.version, target) < 0
    );
    if (between.length) {
      out.push("", `### Also since v${previous}`);
      between.forEach((s) => {
        out.push("", `#### ${s.version}`, "", demoteHeadings(s.body));
      });
    }
  }

  out.push("", "### Full changelog", `${REPO_URL}/blob/main/CHANGELOG.md`, "");
  return out.join("\n");
}

if (require.main === module) {
  const [version, previousVersion] = process.argv.slice(2);
  if (!version) {
    console.error("Usage: node scripts/release-notes.js <version> [previousVersion]");
    process.exit(1);
  }
  try {
    const changelog = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8");
    process.stdout.write(buildReleaseNotes(changelog, version, previousVersion));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { stripV, compareVersions, parseChangelog, demoteHeadings, buildReleaseNotes };
