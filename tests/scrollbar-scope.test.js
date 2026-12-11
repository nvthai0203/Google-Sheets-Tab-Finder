const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const css = fs.readFileSync(
  path.join(__dirname, "../src/styles/popup.css"),
  "utf8"
);

function testNoUnscopedScrollbarRules() {
  const lines = css.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith("/*") || line.startsWith("*")) continue;

    if (line === "html {" || line.startsWith("html {")) {
      // Allow other html rules only if this block is not scrollbar-related;
      // current codebase should not style html for scrollbars.
      const windowSlice = lines.slice(i, i + 8).join("\n");
      assert.ok(
        !/scrollbar/i.test(windowSlice),
        `html scrollbar styling should be removed (near line ${i + 1})`
      );
    }

    if (/^::-webkit-scrollbar/.test(line)) {
      assert.fail(
        `Unscoped webkit scrollbar selector at line ${i + 1}: ${line}`
      );
    }
  }
}

function testPopupScopedScrollbarRules() {
  assert.ok(
    css.includes("#sheetTabPopup::-webkit-scrollbar"),
    "popup element itself should have scoped webkit scrollbar rules"
  );
  assert.ok(
    css.includes("#sheetTabPopup *::-webkit-scrollbar"),
    "popup descendants should have scoped webkit scrollbar rules"
  );
  assert.ok(
    /#sheetTabPopup,\s*\n\s*#sheetTabPopup \*/.test(css) ||
      css.includes("#sheetTabPopup *"),
    "Firefox scrollbar-color/width should target #sheetTabPopup and descendants"
  );
  assert.ok(
    css.includes("#00FF7F"),
    "green thumb color should remain for the popup"
  );
}

test("testNoUnscopedScrollbarRules", testNoUnscopedScrollbarRules);
test("testPopupScopedScrollbarRules", testPopupScopedScrollbarRules);
