// Regression tests for bugs found after 3.6.0: extension updates, search
// selection, IME input, non-Latin keyboard layouts and non-editor pages.
const test = require("node:test");
const assert = require("assert");
const path = require("path");

const MODULES = [
  "../src/utils/constants.js",
  "../src/utils/helpers.js",
  "../src/utils/search.js",
  "../src/content/storage.js",
  "../src/content/popup-ui.js",
  "../src/content/popup-events.js",
  "../src/content/popup-content.js",
  "../src/content/main.js",
];

if (typeof global.window === "undefined") global.window = global;
if (typeof global.MouseEvent === "undefined") {
  global.MouseEvent = class MouseEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  };
}

function resetModules() {
  MODULES.forEach((rel) => delete require.cache[path.resolve(__dirname, rel)]);
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(String(key), String(value)),
    removeItem: (key) => map.delete(key),
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
  };
}

/** chrome double; `invalidate()` makes every call throw like Chrome does after an update. */
function fakeChrome(initial = {}) {
  const store = { ...initial };
  let invalid = false;
  const guard = () => {
    if (invalid) throw new Error("Extension context invalidated.");
  };
  return {
    store,
    invalidate() {
      invalid = true;
    },
    runtime: {},
    storage: {
      onChanged: {
        addListener() {
          guard();
        },
      },
      local: {
        get(_keys, cb) {
          guard();
          cb({ ...store });
        },
        set(items, cb) {
          guard();
          Object.assign(store, items);
          cb?.();
        },
        remove(key, cb) {
          guard();
          delete store[key];
          cb?.();
        },
      },
    },
  };
}

function load({ pathname = "/spreadsheets/d/SHEET_A/edit", chrome = null } = {}) {
  resetModules();
  global.location = { pathname };
  global.localStorage = memoryStorage();
  if (chrome) global.chrome = chrome;
  else delete global.chrome;
  global.CONFIG = require("../src/utils/constants.js");
  const helpers = require("../src/utils/helpers.js");
  Object.assign(global, helpers);
  const storage = require("../src/content/storage.js");
  Object.assign(global, storage);
  const search = require("../src/utils/search.js");
  Object.assign(global, search);
  return { helpers, storage, search };
}

function quietly(fn) {
  const warn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    return { result: fn(), warnings };
  } finally {
    console.warn = warn;
  }
}

test.afterEach(() => {
  delete global.chrome;
});

// ---- 1. Extension updated while the page stayed open ---------------------------

test("writes after the extension context is gone do not throw", async () => {
  const chrome = fakeChrome({ "gstf:hiddenTabs:SHEET_A": '["Old"]' });
  const { storage } = load({ chrome });
  await storage.hydrateExtensionStorage();
  let lostCalls = 0;
  storage.onExtensionContextLost(() => {
    lostCalls += 1;
  });

  chrome.invalidate();
  const { warnings } = quietly(() => {
    storage.setHiddenTabs(["Old", "New"]);
    storage.addToHistory("New");
    storage.setThemeMode("dark");
  });

  assert.strictEqual(storage.isExtensionContextLost(), true);
  assert.strictEqual(lostCalls, 1, "listeners hear about it once");
  assert.strictEqual(warnings.length, 1, "one console warning, not one per write");
  // The page keeps working from memory.
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Old", "New"]);
  assert.strictEqual(storage.getThemeMode(), "dark");
  assert.strictEqual(chrome.store["gstf:hiddenTabs:SHEET_A"], '["Old"]', "nothing reaches storage");
});

test("clicking a hidden tab still switches to it after an update", async () => {
  const chrome = fakeChrome({ "gstf:hiddenTabs:SHEET_A": '["Hidden"]' });
  const { helpers, storage } = load({ chrome });
  await storage.hydrateExtensionStorage();
  chrome.invalidate();

  const clicks = [];
  let hidden = "true";
  const tab = {
    style: { display: "" },
    getAttribute: () => hidden,
    removeAttribute: () => {
      hidden = null;
    },
    querySelector: () => ({ textContent: "Hidden" }),
    dispatchEvent: (event) => clicks.push(event.type),
  };
  global.document = { querySelector: () => null, querySelectorAll: () => [] };
  const popup = { style: { display: "block" } };
  global.hidePopup = (el) => {
    el.style.display = "none";
  };

  quietly(() => assert.strictEqual(helpers.activateSheetTab(tab, "Hidden", popup), true));
  assert.ok(clicks.includes("click"), "before the fix, showTab threw before the click");
  assert.strictEqual(hidden, null);
  assert.strictEqual(popup.style.display, "none");
  delete global.hidePopup;
});

test("hydrate still resolves when the context is already gone", async () => {
  const chrome = fakeChrome();
  chrome.invalidate();
  const { storage } = load({ chrome });
  await quietly(() => storage.hydrateExtensionStorage()).result;
  assert.strictEqual(storage.isExtensionContextLost(), true);
  assert.strictEqual(storage.isButtonVisible(), true, "defaults apply");
});

test("other chrome.storage errors are logged but do not switch to memory-only", async () => {
  const chrome = fakeChrome();
  const { storage } = load({ chrome });
  await storage.hydrateExtensionStorage();
  chrome.storage.local.set = () => {
    throw new Error("QUOTA_BYTES quota exceeded");
  };
  const { warnings } = quietly(() => storage.setThemeMode("dark"));
  assert.strictEqual(storage.isExtensionContextLost(), false);
  assert.strictEqual(warnings.length, 1);
});

test("the popup tells the user to reload after an update", async () => {
  const chrome = fakeChrome();
  const { storage } = load({ chrome });
  await storage.hydrateExtensionStorage();
  const popupContent = require("../src/content/popup-content.js");
  const notices = [];
  const popup = { _showNotice: (message) => notices.push(message) };

  assert.strictEqual(popupContent.showContextLostNoticeIfNeeded(popup), false);
  chrome.invalidate();
  quietly(() => storage.setThemeMode("dark"));
  assert.strictEqual(popupContent.showContextLostNoticeIfNeeded(popup), true);
  assert.match(notices[0], /Reload this page/);
});

// ---- 2. Enter after a search opens the best match -------------------------------

function row(name, { active = false } = {}) {
  const classes = new Set(active ? ["active-tab-item"] : []);
  return {
    name,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
    },
  };
}

test("with a query, selection starts on the best match, not the active tab", () => {
  load();
  const events = require("../src/content/popup-events.js");
  const ordered = [row("Report"), row("Report 2024", { active: true })];
  assert.strictEqual(events.getInitialSelectedIndex(ordered, "report"), 0);
  assert.strictEqual(events.getInitialSelectedIndex(ordered, "   "), 1, "blank query keeps the active tab");
  assert.strictEqual(events.getInitialSelectedIndex(ordered, ""), 1);
  assert.strictEqual(events.getInitialSelectedIndex([row("A"), row("B")], ""), 0);
});

// ---- 3. IME composition ---------------------------------------------------------

test("Enter and arrows inside an IME composition are left to the IME", () => {
  load();
  const events = require("../src/content/popup-events.js");
  assert.strictEqual(events.isImeKeyEvent({ key: "Enter", isComposing: true }), true);
  assert.strictEqual(events.isImeKeyEvent({ key: "Enter", keyCode: 229 }), true);
  assert.strictEqual(events.isImeKeyEvent({ key: "Enter", keyCode: 13 }), false);

  const listeners = {};
  const searchInput = {
    dataset: {},
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
  };
  const clicked = [];
  const item = {
    id: "",
    style: { display: "" },
    classList: { add() {}, remove() {} },
    click: () => clicked.push("item"),
    scrollIntoView() {},
  };
  global.document = { querySelectorAll: () => [item] };
  global.popupSelectedIndex = 0;
  events.bindSearchHandlers({ querySelector: (sel) => (sel === "#searchTabs" ? searchInput : null) });

  const keydown = (init) => {
    const event = { prevented: false, ...init };
    event.preventDefault = () => {
      event.prevented = true;
    };
    listeners.keydown(event);
    return event;
  };

  const composing = keydown({ key: "Enter", isComposing: true });
  assert.deepStrictEqual(clicked, [], "committing typed text must not open a tab");
  assert.strictEqual(composing.prevented, false, "the IME must still receive Enter");
  keydown({ key: "Enter", isComposing: false });
  assert.deepStrictEqual(clicked, ["item"]);
});

// ---- 4. Non-Latin keyboard layouts -------------------------------------------------

test("Ctrl+S works on non-Latin layouts and follows the letter on Latin ones", () => {
  const { helpers } = load();
  const chord = (key, code) => helpers.isOpenPopupChord({ ctrlKey: true, key, code });
  assert.strictEqual(chord("s", "KeyS"), true, "QWERTY");
  assert.strictEqual(chord("S", "KeyS"), true, "Caps Lock");
  assert.strictEqual(chord("ы", "KeyS"), true, "Russian");
  assert.strictEqual(chord("σ", "KeyS"), true, "Greek");
  assert.strictEqual(chord("s", "Semicolon"), true, "Dvorak: S is where QWERTY has ;");
  assert.strictEqual(chord("o", "KeyS"), false, "Dvorak: the physical S key types o");
  assert.strictEqual(chord("ы", "KeyD"), false);
});

// ---- 5. Sheets home page and read-only views ---------------------------------------

test("only the spreadsheet editor counts as a UI page", () => {
  const { helpers } = load();
  const editor = [
    "/spreadsheets/d/abc123/edit",
    "/spreadsheets/d/abc123/edit#gid=0",
    "/spreadsheets/d/abc123",
    "/spreadsheets/d/abc123/",
    "/spreadsheets/u/1/d/abc123/edit",
  ];
  const notEditor = [
    "/spreadsheets/",
    "/spreadsheets/u/0/",
    "/spreadsheets/u/0/?tgif=d",
    "/spreadsheets/d/e/2PACX-xyz/pubhtml",
    "/spreadsheets/d/abc123/htmlview",
    "/spreadsheets/d/abc123/preview",
    "/spreadsheets/d/abc123/copy",
  ];
  editor.forEach((p) => assert.strictEqual(helpers.isSpreadsheetEditorPage(p), true, p));
  notEditor.forEach((p) => assert.strictEqual(helpers.isSpreadsheetEditorPage(p), false, p));
});

function loadMain(pathname) {
  load({ pathname });
  let toggles = 0;
  global.toggleSheetTabsPopup = () => {
    toggles += 1;
  };
  const appended = [];
  global.document = {
    body: { appendChild: (el) => appended.push(el) },
    readyState: "interactive",
    addEventListener() {},
    getElementById: () => null,
    createElement: () => ({ style: {}, addEventListener() {} }),
  };
  const realWindow = global.window;
  global.window = { addEventListener() {} };
  const main = require("../src/content/main.js");
  global.window = realWindow;
  return { main, appended, toggles: () => toggles };
}

test("the Sheets home page gets no floating button and keeps Ctrl+S", () => {
  const { main, appended, toggles } = loadMain("/spreadsheets/u/0/");
  assert.deepStrictEqual(appended, [], "booting the module adds no button");
  assert.strictEqual(main.addPopupButton(), null);
  assert.deepStrictEqual(appended, []);

  const event = { ctrlKey: true, key: "s", prevented: false };
  event.preventDefault = () => {
    event.prevented = true;
  };
  assert.strictEqual(main.onOpenPopupShortcut(event), false);
  assert.strictEqual(event.prevented, false);
  assert.strictEqual(toggles(), 0);
  global.toggleSheetTabsPopup = () => {}; // main.js boots asynchronously after the test
});

test("the editor still gets the floating button and Ctrl+S", () => {
  const { main, appended, toggles } = loadMain("/spreadsheets/d/SHEET_A/edit");
  assert.strictEqual(appended.length, 1, "booting the module adds the button");
  assert.ok(main.addPopupButton());
  const event = { ctrlKey: true, key: "s", preventDefault() {} };
  assert.strictEqual(main.onOpenPopupShortcut(event), true);
  assert.strictEqual(toggles(), 1);
  global.toggleSheetTabsPopup = () => {}; // main.js boots asynchronously after the test
});
