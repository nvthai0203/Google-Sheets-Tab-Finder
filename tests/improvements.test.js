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

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(String(key), String(value)),
    removeItem: (key) => map.delete(key),
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
  };
}

/** chrome.storage.local double that delivers onChanged like Chrome does. */
function fakeChrome(initial = {}) {
  const store = { ...initial };
  const listeners = [];
  const emit = (changes) => listeners.forEach((fn) => fn(changes, "local"));
  const chrome = {
    store,
    listeners,
    emit,
    runtime: {},
    storage: {
      onChanged: { addListener: (fn) => listeners.push(fn) },
      local: {
        get(_keys, cb) {
          cb({ ...store });
        },
        set(items, cb) {
          const changes = {};
          Object.entries(items).forEach(([key, value]) => {
            changes[key] = { oldValue: store[key], newValue: value };
            store[key] = value;
          });
          cb?.();
          emit(changes);
        },
        remove(key, cb) {
          const changes = { [key]: { oldValue: store[key] } };
          delete store[key];
          cb?.();
          emit(changes);
        },
      },
    },
  };
  return chrome;
}

function loadStorage({ pathname = "/spreadsheets/d/SHEET_A/edit", chrome = null, page = memoryStorage() } = {}) {
  resetModules();
  global.location = { pathname };
  global.localStorage = page;
  if (chrome) global.chrome = chrome;
  else delete global.chrome;
  global.CONFIG = require("../src/utils/constants.js");
  const helpers = require("../src/utils/helpers.js");
  Object.assign(global, helpers);
  const storage = require("../src/content/storage.js");
  Object.assign(global, storage);
  return { helpers, storage, page, chrome };
}

test.afterEach(() => {
  delete global.chrome;
});

// ---- Cross-tab storage sync -------------------------------------------------

test("a write from another tab updates the cache and notifies listeners", async () => {
  const chrome = fakeChrome({ "gstf:hiddenTabs:SHEET_A": '["Old"]' });
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();

  const seen = [];
  storage.onExternalStorageChange((keys) => seen.push(keys));

  // Another tab writes straight to chrome.storage.
  chrome.storage.local.set({ "gstf:hiddenTabs:SHEET_A": '["Old","New"]' });

  assert.deepStrictEqual(storage.getHiddenTabs(), ["Old", "New"]);
  assert.deepStrictEqual(seen, [["gstf:hiddenTabs:SHEET_A"]]);
});

test("this tab's own writes are not reported as external", async () => {
  const chrome = fakeChrome();
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();

  const seen = [];
  storage.onExternalStorageChange((keys) => seen.push(keys));
  storage.setHiddenTabs(["A"]);
  storage.setHiddenTabs(["A", "B"]);
  storage.setButtonVisible(false);

  assert.deepStrictEqual(seen, []);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["A", "B"]);
});

test("own echoes that arrive late cannot roll the cache back", async () => {
  const chrome = fakeChrome();
  // Hold onChanged events, then deliver them after both writes, like Chrome
  // does when two writes happen in the same task.
  const held = [];
  const realEmit = chrome.emit;
  chrome.storage.local.set = function set(items, cb) {
    const changes = {};
    Object.entries(items).forEach(([key, value]) => {
      changes[key] = { newValue: value };
      chrome.store[key] = value;
    });
    cb?.();
    held.push(changes);
  };
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();
  held.length = 0;

  const seen = [];
  storage.onExternalStorageChange((keys) => seen.push(keys));
  storage.setHiddenTabs(["A"]);
  storage.setHiddenTabs(["A", "B"]);
  held.forEach(realEmit);

  assert.deepStrictEqual(storage.getHiddenTabs(), ["A", "B"]);
  assert.deepStrictEqual(seen, []);
});

test("writing an unchanged value does not hit chrome.storage", async () => {
  const chrome = fakeChrome();
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();
  let writes = 0;
  const realSet = chrome.storage.local.set;
  chrome.storage.local.set = (...args) => {
    writes += 1;
    return realSet(...args);
  };

  storage.setThemeMode("dark");
  storage.setThemeMode("dark");
  assert.strictEqual(writes, 1);
});

test("removal from another tab clears the cached value", async () => {
  const chrome = fakeChrome({ popupThemeMode: "dark" });
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();
  assert.strictEqual(storage.getThemeMode(), "dark");

  chrome.storage.local.remove("popupThemeMode");
  assert.strictEqual(storage.getThemeMode(), "auto");
});

// ---- Page localStorage is left alone -----------------------------------------

test("after hydrate, reads never fall back to page localStorage", async () => {
  const page = memoryStorage();
  const chrome = fakeChrome({ [`gstf:pageStorageMigrated`]: "true" });
  const { storage } = loadStorage({ chrome, page });
  await storage.hydrateExtensionStorage();

  page.setItem("popupThemeMode", "dark");
  assert.strictEqual(storage.getThemeMode(), "auto");
});

test("page keys with a generic name but a foreign value are not touched", async () => {
  const page = memoryStorage({
    hiddenTabs: '{"google":"owned"}',
    popupThemeMode: "sepia",
    unrelated: "keep",
    historyTabs: '["Mine"]',
  });
  const chrome = fakeChrome();
  const { storage } = loadStorage({ chrome, page });
  await storage.hydrateExtensionStorage();

  assert.strictEqual(page.getItem("hiddenTabs"), '{"google":"owned"}');
  assert.strictEqual(page.getItem("popupThemeMode"), "sepia");
  assert.strictEqual(page.getItem("unrelated"), "keep");
  // A value shaped like ours is migrated.
  assert.strictEqual(page.getItem("historyTabs"), null);
  assert.strictEqual(chrome.store.historyTabs, '["Mine"]');
  assert.strictEqual(chrome.store["gstf:pageStorageMigrated"], "true");
});

test("page localStorage is migrated only once", async () => {
  const page = memoryStorage();
  const chrome = fakeChrome({ "gstf:pageStorageMigrated": "true" });
  const { storage } = loadStorage({ chrome, page });
  page.setItem("gstf:hiddenTabs:SHEET_A", '["Late"]');
  await storage.hydrateExtensionStorage();

  assert.strictEqual(page.getItem("gstf:hiddenTabs:SHEET_A"), '["Late"]');
  assert.deepStrictEqual(storage.getHiddenTabs(), []);
});

test("the old floating-button key is renamed", async () => {
  const chrome = fakeChrome({ eaglexBtnVisible: "false" });
  const { storage } = loadStorage({ chrome });
  await storage.hydrateExtensionStorage();

  assert.strictEqual(storage.isButtonVisible(), false);
  assert.strictEqual(chrome.store.floatingButtonVisible, "false");
  assert.ok(!("eaglexBtnVisible" in chrome.store));
});

// ---- Pruning stale per-spreadsheet data --------------------------------------

test("data for spreadsheets not opened within the TTL is deleted", () => {
  const { storage } = loadStorage({ pathname: "/spreadsheets/d/CURRENT/edit" });
  const day = 24 * 60 * 60 * 1000;
  const now = 1_000 * day;
  storage.storageSetItem("gstf:hiddenTabs:OLD", '["x"]');
  storage.storageSetItem("gstf:historyTabs:OLD", '["x"]');
  storage.storageSetItem("gstf:lastSeen:OLD", String(now - 181 * day));
  storage.storageSetItem("gstf:hiddenTabs:RECENT", '["y"]');
  storage.storageSetItem("gstf:lastSeen:RECENT", String(now - 10 * day));
  storage.storageSetItem("gstf:hiddenTabs:UNSTAMPED", '["z"]');
  storage.storageSetItem("popupThemeMode", "dark");

  assert.deepStrictEqual(storage.pruneStaleSpreadsheetData(now), ["OLD"]);
  assert.strictEqual(storage.storageGetItem("gstf:hiddenTabs:OLD"), null);
  assert.strictEqual(storage.storageGetItem("gstf:historyTabs:OLD"), null);
  assert.strictEqual(storage.storageGetItem("gstf:lastSeen:OLD"), null);
  assert.strictEqual(storage.storageGetItem("gstf:hiddenTabs:RECENT"), '["y"]');
  // Data from before timestamps existed is stamped, not deleted.
  assert.strictEqual(storage.storageGetItem("gstf:hiddenTabs:UNSTAMPED"), '["z"]');
  assert.strictEqual(storage.storageGetItem("gstf:lastSeen:UNSTAMPED"), String(now));
  assert.strictEqual(storage.storageGetItem("popupThemeMode"), "dark");
});

test("opening a spreadsheet refreshes its timestamp", () => {
  const { storage } = loadStorage({ pathname: "/spreadsheets/d/CURRENT/edit" });
  assert.strictEqual(storage.touchSpreadsheetLastSeen(1234), true);
  assert.strictEqual(storage.storageGetItem("gstf:lastSeen:CURRENT"), "1234");
});

// ---- Helpers -------------------------------------------------------------------

test("auto-repeated keydown does not toggle the popup again", () => {
  const { helpers } = loadStorage();
  assert.strictEqual(helpers.shouldOpenPopupShortcut({ ctrlKey: true, key: "s" }), true);
  assert.strictEqual(helpers.shouldOpenPopupShortcut({ ctrlKey: true, key: "s", repeat: true }), false);
});

test("a held Ctrl+S is swallowed but toggles the popup only once", () => {
  loadStorage();
  let toggles = 0;
  global.toggleSheetTabsPopup = () => {
    toggles += 1;
  };
  global.getOpenPopupShortcutLabel = () => "Ctrl + S";
  global.document = {
    body: null,
    readyState: "interactive",
    addEventListener() {},
    getElementById: () => null,
  };
  const realWindow = global.window;
  global.window = { addEventListener() {} };
  try {
    const main = require("../src/content/main.js");
    const press = (repeat) => {
      const event = { ctrlKey: true, key: "s", repeat, prevented: false };
      event.preventDefault = () => {
        event.prevented = true;
      };
      main.onOpenPopupShortcut(event);
      return event;
    };
    assert.strictEqual(press(false).prevented, true);
    const repeat = press(true);
    assert.strictEqual(repeat.prevented, true, "otherwise Chrome opens Save page");
    assert.strictEqual(toggles, 1);
  } finally {
    global.window = realWindow;
    delete global.toggleSheetTabsPopup;
  }
});

test("duplicate names are found in a single pass", () => {
  const { helpers } = loadStorage();
  assert.deepStrictEqual([...helpers.getDuplicateTabNames(["A", "B", "A", "C", "B"])], ["A", "B"]);
  assert.strictEqual(helpers.getDuplicateTabNames(["A", "B"]).size, 0);
});

test("syncSheetTabsToHiddenSet hides and un-hides, keeping one tab", () => {
  const { helpers } = loadStorage();
  const tab = (name, hidden = null) => ({
    style: { display: "" },
    classList: { contains: () => false },
    querySelector: () => ({ textContent: name }),
    getAttribute: () => hidden,
    setAttribute: (_name, value) => {
      hidden = value;
    },
    removeAttribute: () => {
      hidden = null;
    },
  });
  const isHiddenTab = (el) => el.getAttribute("data-gstf-hidden") === "true";
  const a = tab("A", "true");
  const b = tab("B");
  global.document = {
    querySelectorAll: () => [a, b],
    querySelector: () => null,
  };

  helpers.syncSheetTabsToHiddenSet(new Set(["B"]));
  assert.strictEqual(isHiddenTab(a), false);
  assert.strictEqual(isHiddenTab(b), true);

  helpers.syncSheetTabsToHiddenSet(new Set(["A", "B"]));
  assert.strictEqual(isHiddenTab(a), false, "at least one tab stays visible");
});

test("shortcut label prefers userAgentData.platform", () => {
  const { helpers } = loadStorage();
  const original = Object.getOwnPropertyDescriptor(global, "navigator");
  Object.defineProperty(global, "navigator", {
    value: { userAgentData: { platform: "macOS" }, platform: "Win32" },
    configurable: true,
  });
  try {
    assert.strictEqual(helpers.getOpenPopupShortcutLabel(), "Cmd + S");
  } finally {
    if (original) Object.defineProperty(global, "navigator", original);
    else delete global.navigator;
  }
});

// ---- Popup content ---------------------------------------------------------------

function loadPopupContent() {
  const ctx = loadStorage();
  ctx.search = require("../src/utils/search.js");
  Object.assign(global, ctx.search);
  ctx.popupContent = require("../src/content/popup-content.js");
  return ctx;
}

function colorLi(name, color) {
  return {
    dataset: { tabName: name, tabColor: color },
    querySelector: () => null,
  };
}

test("tab colours parse to HSL; transparent and missing mean no colour", () => {
  const { popupContent } = loadPopupContent();
  assert.strictEqual(popupContent.parseTabColor("rgba(0, 0, 0, 0)"), null);
  assert.strictEqual(popupContent.parseTabColor(""), null);
  assert.strictEqual(popupContent.parseTabColor("black"), null);
  assert.strictEqual(Math.round(popupContent.parseTabColor("rgb(255, 0, 0)").hue), 0);
  assert.strictEqual(Math.round(popupContent.parseTabColor("rgb(0, 0, 255)").hue), 240);
});

test("By Color sorts by hue, greys after colours, uncoloured last", () => {
  const { popupContent } = loadPopupContent();
  const items = [
    colorLi("None", ""),
    colorLi("Blue", "rgb(0, 0, 255)"),
    colorLi("Grey", "rgb(128, 128, 128)"),
    colorLi("Red", "rgb(255, 0, 0)"),
    colorLi("Green", "rgb(0, 128, 0)"),
    colorLi("Transparent", "rgba(0, 0, 0, 0)"),
    // A numeric string sort would put "rgb(100…" before "rgb(20…".
    colorLi("Red2", "rgb(200, 0, 0)"),
  ];
  const order = popupContent.sortTabItems(items, "color").map((li) => li.dataset.tabName);
  assert.deepStrictEqual(order, ["Red2", "Red", "Green", "Blue", "Grey", "None", "Transparent"]);
});

test("a missing history tab shows a notice instead of alert()", () => {
  const { popupContent } = loadPopupContent();
  const messages = [];
  const popup = { _showNotice: (msg) => messages.push(msg) };
  assert.strictEqual(popupContent.showPopupNotice(popup, "gone"), true);
  assert.deepStrictEqual(messages, ["gone"]);

  const warn = console.warn;
  const warned = [];
  console.warn = (msg) => warned.push(msg);
  try {
    assert.strictEqual(popupContent.showPopupNotice({}, "no bar yet"), false);
  } finally {
    console.warn = warn;
  }
  assert.deepStrictEqual(warned, ["Search Tabs: no bar yet"]);
});

// ---- Popup shell ------------------------------------------------------------------

function loadPopupUi() {
  const ctx = loadStorage();
  ctx.ui = require("../src/content/popup-ui.js");
  return ctx;
}

function menuButton() {
  const btn = {
    dataset: {},
    listeners: {},
    classList: { contains: (name) => name === "docs-sheet-menu-button" },
    getAttribute: (name) => (name === "data-tooltip" ? "All Sheets" : ""),
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    },
  };
  btn.closest = (sel) => (sel === CONFIG.SELECTORS.SHEET_MENU_BUTTON ? btn : null);
  return btn;
}

function pressEvent(type, extra = {}) {
  const event = { type, button: 0, detail: type === "click" ? 1 : 0, prevented: false, ...extra };
  event.preventDefault = () => {
    event.prevented = true;
  };
  event.stopPropagation = () => {};
  event.stopImmediatePropagation = () => {};
  return event;
}

test("Shift/Alt + All Sheets is left to Sheets' native menu", () => {
  const { ui } = loadPopupUi();
  let toggles = 0;
  global.document = { getElementById: () => null, addEventListener() {}, removeEventListener() {} };
  global.toggleSheetTabsPopup = () => {
    toggles += 1;
    return false;
  };
  const btn = menuButton();
  ui.bindAllSheetsButton(btn);

  for (const modifier of ["shiftKey", "altKey"]) {
    const down = pressEvent("pointerdown", { [modifier]: true });
    btn.listeners.pointerdown(down);
    const click = pressEvent("click", { [modifier]: true });
    btn.listeners.click(click);
    assert.strictEqual(down.prevented, false);
    assert.strictEqual(click.prevented, false);
  }
  assert.strictEqual(toggles, 0);
  delete global.toggleSheetTabsPopup;
});

test("pressing outside the open popup closes it", () => {
  const { ui } = loadPopupUi();
  const inside = { closest: () => null };
  const outside = { closest: () => null };
  const floating = { closest: (sel) => (sel === "#openSheetPopup" ? floating : null) };
  const allSheets = menuButton();
  const popup = {
    style: { display: "block" },
    contains: (node) => node === inside,
  };

  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: inside, button: 0 }), false);
  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: floating, button: 0 }), false);
  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: allSheets, button: 0 }), false);
  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: outside, button: 2 }), false);
  assert.strictEqual(popup.style.display, "block");

  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: outside, button: 0 }), true);
  assert.strictEqual(popup.style.display, "none");
  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: outside, button: 0 }), false);
});

test("Shift + All Sheets while the popup is open closes the popup", () => {
  const { ui } = loadPopupUi();
  const popup = { style: { display: "block" }, contains: () => false };
  assert.strictEqual(ui.closePopupOnOutsidePress(popup, { target: menuButton(), button: 0, shiftKey: true }), true);
});

test("All Sheets rebinding runs at most once per frame", () => {
  const { ui } = loadPopupUi();
  const frames = [];
  global.requestAnimationFrame = (fn) => frames.push(fn);
  global.cancelAnimationFrame = () => {};
  let scans = 0;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => {
      scans += 1;
      return [];
    },
  };
  try {
    assert.strictEqual(ui.scheduleAllSheetsBind(), true);
    assert.strictEqual(ui.scheduleAllSheetsBind(), false);
    assert.strictEqual(ui.scheduleAllSheetsBind(), false);
    assert.strictEqual(frames.length, 1);
    frames[0]();
    assert.strictEqual(scans, 1);
    assert.strictEqual(ui.scheduleAllSheetsBind(), true, "the next frame can schedule again");
    ui.stopAllSheetsObserver();
  } finally {
    delete global.requestAnimationFrame;
    delete global.cancelAnimationFrame;
  }
});

test("popup markup comes from the inlined POPUP_HTML, not fetch", async () => {
  const { ui } = loadPopupUi();
  global.POPUP_HTML = "<input id=\"searchTabs\">";
  const calls = [];
  global.bindPopupHandlers = () => calls.push("bind");
  global.populatePopupContent = () => calls.push("populate");
  global.getThemeMode = () => "auto";
  global.getPopupFontScale = () => "1";
  global.fetch = () => {
    throw new Error("fetch must not be used");
  };
  const popup = {
    dataset: {},
    style: { setProperty() {} },
    removeAttribute() {},
    querySelector: () => null,
  };
  try {
    await ui.loadPopupHtml(popup);
    assert.strictEqual(popup.innerHTML, "<input id=\"searchTabs\">");
    assert.strictEqual(popup.dataset.ready, "true");
    assert.deepStrictEqual(calls, ["bind", "populate"]);
  } finally {
    delete global.POPUP_HTML;
    delete global.fetch;
    delete global.bindPopupHandlers;
    delete global.populatePopupContent;
  }
});

// ---- Packaging -------------------------------------------------------------------

test("the store package holds runtime files only", () => {
  const pkg = require("../scripts/package.js");
  const files = pkg.listPackageFiles();
  assert.ok(files.includes("manifest.json"));
  assert.ok(files.includes("src/content/content.bundle.js"));
  ["tests/", "scripts/", ".cursor/", "README.md", "src/utils/", "src/content/popup.html"].forEach((prefix) => {
    assert.ok(!files.some((file) => file.startsWith(prefix)), `${prefix} must not ship`);
  });

  const manifest = require("../manifest.json");
  const missing = pkg.manifestReferencedFiles(manifest).filter((file) => !files.includes(file));
  assert.deepStrictEqual(missing, []);
});

test("zip writer produces a readable archive", () => {
  const zlib = require("zlib");
  const pkg = require("../scripts/package.js");
  assert.strictEqual(pkg.crc32(Buffer.from("123456789")), 0xcbf43926);

  const data = Buffer.from("hello zip");
  const zip = pkg.createZip([{ name: "a.txt", data }]);
  assert.strictEqual(zip.readUInt32LE(0), 0x04034b50);
  const nameLength = zip.readUInt16LE(26);
  const compressedSize = zip.readUInt32LE(18);
  const start = 30 + nameLength;
  assert.strictEqual(zip.toString("utf8", 30, start), "a.txt");
  const body = zlib.inflateRawSync(zip.subarray(start, start + compressedSize));
  assert.strictEqual(body.toString(), "hello zip");
  assert.strictEqual(zip.readUInt32LE(zip.length - 22), 0x06054b50);
});
