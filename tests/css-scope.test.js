const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const STYLES = path.join(__dirname, "../src/styles");

/** Selectors of every style rule, skipping @keyframes bodies. */
function collectSelectors(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors = [];
  const stack = [];
  let buf = "";
  for (const ch of source) {
    if (ch === "{") {
      const head = buf.trim();
      const kind = head.startsWith("@keyframes") ? "keyframes" : head.startsWith("@") ? "at" : "rule";
      if (kind === "rule" && !stack.includes("keyframes")) {
        head.split(",").forEach((sel) => selectors.push(sel.trim()));
      }
      stack.push(kind);
      buf = "";
    } else if (ch === "}") {
      stack.pop();
      buf = "";
    } else if (ch === ";") {
      buf = "";
    } else {
      buf += ch;
    }
  }
  return selectors;
}

for (const file of ["popup.css", "button.css"]) {
  test(`every selector in ${file} is scoped to the extension's own elements`, () => {
    const css = fs.readFileSync(path.join(STYLES, file), "utf8");
    const selectors = collectSelectors(css);
    assert.ok(selectors.length > 0);
    const unscoped = selectors.filter(
      (sel) => !sel.startsWith("#sheetTabPopup") && !sel.startsWith("#openSheetPopup")
    );
    assert.deepStrictEqual(unscoped, [], "these selectors would also match Google Sheets' DOM");
  });
}

test("theme tokens are not declared on :root", () => {
  const css = fs.readFileSync(path.join(STYLES, "popup.css"), "utf8");
  assert.ok(!/:root/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")));
});

test("keyframes carry the extension prefix", () => {
  const css = fs.readFileSync(path.join(STYLES, "popup.css"), "utf8");
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
  assert.ok(names.length > 0);
  names.forEach((name) => assert.ok(name.startsWith("gstf-"), `@keyframes ${name}`));
  assert.ok(!/animation:\s*slideIn\b/.test(css));
});
