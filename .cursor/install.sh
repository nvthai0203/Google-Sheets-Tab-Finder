#!/usr/bin/env bash
# Idempotent setup/validation for the Google Sheets Tab Finder Chrome extension.
#
# A Manifest V3 extension with no npm dependencies. There is one build step:
# scripts/build-content.js concatenates src/ into src/content/content.bundle.js
# (and inlines popup.html). This script checks that:
#   - manifest.json is valid and every file it references exists
#   - the committed bundle matches the sources
#   - every JavaScript file parses
#   - the test suite passes
#
# Load the extension unpacked in Chrome to try it
# (chrome://extensions -> Load unpacked -> repository root).
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> Validating manifest.json"
node -e "
  const { manifestReferencedFiles } = require('./scripts/package.js');
  const fs = require('fs');
  const m = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  const missing = manifestReferencedFiles(m).filter((p) => !fs.existsSync(p));
  if (missing.length) {
    console.error('Missing files referenced by manifest.json:', missing);
    process.exit(1);
  }
  console.log('    manifest.json OK (version ' + m.version + ')');
"

echo "==> Checking the content bundle is up to date"
node scripts/build-content.js --check

echo "==> Syntax-checking JavaScript"
count=0
while IFS= read -r -d '' f; do
  node --check "$f"
  count=$((count + 1))
done < <(find src scripts -name '*.js' -print0 | sort -z)
echo "    checked $count JavaScript file(s)"

echo "==> Running tests"
node --test

echo "==> Environment validation complete"
