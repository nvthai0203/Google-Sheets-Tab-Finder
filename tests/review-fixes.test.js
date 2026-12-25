const test = require("node:test");
const assert = require("assert");
const path = require("path");

if (typeof global.MouseEvent === "undefined") {
  global.MouseEvent = class MouseEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  };
}
if (typeof global.window === "undefined") {
  global.window = global;
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
  };
}

function resetModules() {
  [
    "../src/utils/constants.js",
    "../src/utils/helpers.js",
    "../src/utils/search.js",
    "../src/content/storage.js",
    "../src/content/popup-content.js",
    "../src/content/popup-events.js",
    "../src/content/popup-ui.js",
  ].forEach((rel) => {
    delete require.cache[path.resolve(__dirname, rel)];
  });
}

function loadCore(pathname = "/spreadsheets/d/SHEET_A/edit", localStorage = createMemoryStorage()) {
  resetModules();
  global.location = { pathname };
  global.localStorage = localStorage;
  global.CONFIG = require("../src/utils/constants.js");
  // Undo-bar timers would otherwise keep the test process alive for 5 s.
  global.CONFIG.UNDO_TIMEOUT_MS = 10;
  const helpers = require("../src/utils/helpers.js");
  Object.assign(global, helpers);
  const storage = require("../src/content/storage.js");
  Object.assign(global, storage);
  const search = require("../src/utils/search.js");
  Object.assign(global, search);
  const popupContent = require("../src/content/popup-content.js");
  Object.assign(global, popupContent);
  return { helpers, storage, search, popupContent, localStorage };
}

function fakeClassList() {
  const classes = new Set();
  return {
    add: (name) => classes.add(name),
    remove: (name) => classes.delete(name),
    contains: (name) => classes.has(name),
    toggle: (name, force) => {
      if (force) classes.add(name);
      else classes.delete(name);
    },
  };
}

function fakeLi({ name, hidden = false, index = 0, color = "black" }) {
  return {
    id: "",
    dataset: {
      tabName: name,
      isHidden: hidden ? "true" : "false",
      tabIndex: String(index),
      tabColor: color,
    },
    style: { display: "" },
    classList: fakeClassList(),
    querySelector(sel) {
      if (sel === "strong") return { textContent: name };
      if (sel === "span") return { style: { color } };
      return null;
    },
  };
}

const HIDDEN_ATTRIBUTE = "data-gstf-hidden";
const isHiddenTab = (tab) => tab.getAttribute(HIDDEN_ATTRIBUTE) === "true";

function fakeTab(name, extras = {}) {
  const nameEl = { textContent: name };
  return {
    style: { display: extras.display || "" },
    classList: fakeClassList(),
    querySelector(sel) {
      if (sel === CONFIG.SELECTORS.TAB_NAME) return nameEl;
      return null;
    },
    getAttribute(attr) {
      return extras[attr] ?? null;
    },
    setAttribute(attr, value) {
      extras[attr] = String(value);
    },
    removeAttribute(attr) {
      delete extras[attr];
    },
    dispatchEvent() {
      return true;
    },
  };
}

function testPublishSpreadsheetIds() {
  const { getSpreadsheetId } = loadCore().helpers;
  assert.strictEqual(
    getSpreadsheetId("/spreadsheets/d/e/PUBLISHED_ID/pubhtml"),
    "PUBLISHED_ID"
  );
  assert.strictEqual(
    getSpreadsheetId("/spreadsheets/u/0/d/e/PUB_B/pubhtml"),
    "PUB_B"
  );
  assert.strictEqual(getSpreadsheetId("/spreadsheets/d/e"), "");
  assert.strictEqual(getSpreadsheetId("/spreadsheets/u/0/d/sheetB/edit"), "sheetB");
}

function testNormalizeAndScoreMatch() {
  const { helpers, search } = loadCore();
  assert.strictEqual(helpers.normalize("Đông"), "dong");
  assert.strictEqual(helpers.normalize("  "), "");
  assert.strictEqual(search.scoreMatch("dong", "Đông"), CONFIG.SEARCH_SCORES.EXACT_MATCH);
  assert.strictEqual(search.scoreMatch("hoa", "Hòa Bình"), CONFIG.SEARCH_SCORES.PREFIX_MATCH);
  assert.ok(search.scoreMatch("uo", "Hướng") > 0);
  assert.strictEqual(search.scoreMatch("   ", "Sales"), 0);
  assert.ok(search.isBlankSearchQuery("   "));
  assert.ok(search.isBlankSearchQuery(""));

  const exact = search.scoreMatch("sales", "Sales");
  const prefix = search.scoreMatch("sal", "Sales");
  const sub = search.scoreMatch("ale", "Sales");
  assert.ok(exact > prefix);
  assert.ok(prefix > sub);
}

function testWhitespaceQueryKeepsAllFilterHits() {
  const { search } = loadCore();
  const items = [
    fakeLi({ name: "Sales", hidden: false, index: 0 }),
    fakeLi({ name: "Hidden", hidden: true, index: 1 }),
    fakeLi({ name: "Notes", hidden: false, index: 2 }),
  ];

  const allHits = search.filterAndSortTabs("   ", items, { quickFilter: "all" });
  assert.strictEqual(allHits.length, 3);
  assert.ok(items.every((li) => li.style.display === ""));

  const visibleHits = search.filterAndSortTabs("", items, { quickFilter: "visible" });
  assert.strictEqual(visibleHits.length, 2);
  assert.deepStrictEqual(
    visibleHits.map((hit) => hit.li.dataset.tabName),
    ["Sales", "Notes"]
  );
  assert.strictEqual(items[1].style.display, "none");
}

function testEmptyQueryKeepsSelectedSort() {
  const { popupContent } = loadCore();
  const items = [
    fakeLi({ name: "Bravo", index: 1 }),
    fakeLi({ name: "Alpha", index: 0 }),
    fakeLi({ name: "Charlie", index: 2 }),
  ];
  const alphabetical = popupContent.sortTabItems(items, "alphabetical").map((li) => li.dataset.tabName);
  assert.deepStrictEqual(alphabetical, ["Alpha", "Bravo", "Charlie"]);

  const byDefault = popupContent.sortTabItems(items, "default").map((li) => li.dataset.tabName);
  assert.deepStrictEqual(byDefault, ["Alpha", "Bravo", "Charlie"]);
}

function testKeyboardFocusPrefersActiveSheetTab() {
  const { search } = loadCore();
  global.popupSelectedIndex = 0;

  const first = fakeLi({ name: "MasterSettingByOwner", index: 0 });
  const active = fakeLi({ name: "ActionLog", index: 1 });
  active.classList.add("active-tab-item");
  const third = fakeLi({ name: "Summary", index: 2 });

  const items = [first, active, third];
  const hits = search.filterAndSortTabs("", items, { quickFilter: "all" });
  const ordered = hits.map((hit) => hit.li);

  const activeIndex = ordered.findIndex((li) => li.classList.contains("active-tab-item"));
  assert.strictEqual(activeIndex, 1);

  ordered.forEach((li) => li.classList.remove("selected-tab"));
  const focusIndex = activeIndex >= 0 ? activeIndex : 0;
  ordered[focusIndex].classList.add("selected-tab");

  assert.ok(active.classList.contains("selected-tab"));
  assert.ok(!first.classList.contains("selected-tab"));
  assert.ok(active.classList.contains("active-tab-item"));
}

function testShortcutIgnoresShiftAndAlt() {
  const { helpers } = loadCore();
  assert.strictEqual(
    helpers.shouldOpenPopupShortcut({ ctrlKey: true, key: "s", shiftKey: false, altKey: false }),
    true
  );
  assert.strictEqual(
    helpers.shouldOpenPopupShortcut({ metaKey: true, key: "S", shiftKey: false, altKey: false }),
    true
  );
  assert.strictEqual(
    helpers.shouldOpenPopupShortcut({ ctrlKey: true, key: "s", shiftKey: true, altKey: false }),
    false
  );
  assert.strictEqual(
    helpers.shouldOpenPopupShortcut({ ctrlKey: true, key: "s", shiftKey: false, altKey: true }),
    false
  );
}

function testShortcutLabel() {
  const { helpers } = loadCore();
  assert.strictEqual(helpers.getOpenPopupShortcutLabel("MacIntel"), "Cmd + S");
  assert.strictEqual(helpers.getOpenPopupShortcutLabel("iPhone"), "Cmd + S");
  assert.strictEqual(helpers.getOpenPopupShortcutLabel("Win32"), "Ctrl + S");
}

function testThemeAndFontValidation() {
  const { storage, localStorage } = loadCore();
  assert.strictEqual(storage.setThemeMode("neon"), false);
  assert.strictEqual(storage.getThemeMode(), "auto");
  assert.strictEqual(storage.setThemeMode("dark"), true);
  assert.strictEqual(storage.getThemeMode(), "dark");

  assert.strictEqual(storage.setPopupFontScale("2"), false);
  assert.strictEqual(storage.getPopupFontScale(), "1");
  assert.strictEqual(storage.setPopupFontScale("1.2"), true);
  assert.strictEqual(storage.getPopupFontScale(), "1.2");
  assert.strictEqual(localStorage.getItem("popupThemeMode"), "dark");
}

function testHiddenApplyDoesNotTouchMenuAndRereadsStorage() {
  const { helpers, storage } = loadCore();
  const menu = { style: { display: "" } };
  const tabBar = { observeCalls: 0 };
  const payroll = fakeTab("Payroll");
  const sales = fakeTab("Sales");
  payroll.parentElement = tabBar;
  sales.parentElement = tabBar;

  const observers = [];
  global.MutationObserver = class {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {
      tabBar.observeCalls += 1;
    }
    disconnect() {
      this.disconnected = true;
    }
  };

  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return [payroll, sales];
      return [];
    },
    querySelector(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return payroll;
      if (sel === ".goog-menu") return menu;
      return null;
    },
  };

  const intervals = [];
  const originalSetInterval = global.setInterval;
  const originalClearInterval = global.clearInterval;
  global.setInterval = (fn) => {
    const id = intervals.length + 1;
    intervals.push({ id, fn, cleared: false });
    return id;
  };
  global.clearInterval = (id) => {
    const found = intervals.find((item) => item.id === id);
    if (found) found.cleared = true;
  };

  try {
    storage.setHiddenTabs(["Payroll"]);
    helpers.applyHiddenTabsFromStorage();
    assert.strictEqual(isHiddenTab(payroll), true);
    assert.strictEqual(isHiddenTab(sales), false);
    assert.strictEqual(menu.style.display, "");
    assert.strictEqual(helpers.getHiddenTabsApplyState().timerActive, false);
    assert.strictEqual(helpers.getHiddenTabsApplyState().watching, true);
    assert.strictEqual(tabBar.observeCalls, 1);

    // Sheets recreates the tab bar → observer re-applies hide from storage.
    payroll.removeAttribute(HIDDEN_ATTRIBUTE);
    observers[0].cb();
    assert.strictEqual(isHiddenTab(payroll), true);

    storage.showTab("Payroll");
    // applyHiddenTabsNow is hide-only; explicit show unmarks the tab.
    helpers.showAllExtensionHiddenSheetTabs();
    helpers.applyHiddenTabsNow();
    assert.strictEqual(isHiddenTab(payroll), false);
    assert.strictEqual(isHiddenTab(sales), false);
    assert.strictEqual(menu.style.display, "");
  } finally {
    helpers.stopApplyingHiddenTabs();
    helpers.stopWatchingSheetTabsForHiddenState();
    global.setInterval = originalSetInterval;
    global.clearInterval = originalClearInterval;
    delete global.MutationObserver;
  }
}

function testShowAllClearsDisplayAndStatsCountStorageOnly() {
  const { helpers, storage } = loadCore();
  const alpha = fakeTab("Alpha", { [HIDDEN_ATTRIBUTE]: "true" });
  const beta = fakeTab("Beta", { [HIDDEN_ATTRIBUTE]: "true" });

  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return [alpha, beta];
      return [];
    },
    querySelector() {
      return null;
    },
  };

  storage.setHiddenTabs(["Alpha", "Beta"]);
  helpers.applyHiddenTabsNow();
  // The bar must keep one tab. With no active sheet, the first name stays visible.
  assert.strictEqual(isHiddenTab(alpha), false);
  assert.strictEqual(isHiddenTab(beta), true);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Beta"]);

  alpha.setAttribute(HIDDEN_ATTRIBUTE, "true");
  beta.setAttribute(HIDDEN_ATTRIBUTE, "true");
  storage.setHiddenTabs([]);
  // Hide-only apply must not show tabs still marked hidden when storage is empty.
  helpers.applyHiddenTabsNow();
  assert.strictEqual(isHiddenTab(alpha), true);
  assert.strictEqual(helpers.getActualHiddenCount(), 2);
  helpers.reconcileHiddenTabsWithDom();
  assert.deepStrictEqual(storage.getHiddenTabs().sort(), ["Alpha", "Beta"]);

  storage.setHiddenTabs([]);
  helpers.showAllExtensionHiddenSheetTabs();
  assert.strictEqual(isHiddenTab(alpha), false);
  assert.strictEqual(isHiddenTab(beta), false);
  assert.strictEqual(helpers.getActualHiddenCount(), 0);
}

function testHiddenStatsCountStorageOnlyTabs() {
  const { helpers, storage, search } = loadCore();
  const visible = fakeTab("Open");

  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return [visible];
      return [];
    },
    querySelector() {
      return null;
    },
  };

  storage.setHiddenTabs(["Secret", "Archive"]);
  const stats = helpers.getHiddenTabStats();
  assert.strictEqual(stats.hiddenCount, 2);
  assert.strictEqual(stats.totalTabs, 3);
  assert.strictEqual(stats.visibleCount, 1);

  const secretLi = fakeLi({ name: "Secret", hidden: true, index: 1 });
  const openLi = fakeLi({ name: "Open", hidden: false, index: 0 });
  search.filterAndSortTabs("", [openLi, secretLi], { quickFilter: "hidden" });
  assert.strictEqual(secretLi.style.display, "");
  assert.strictEqual(openLi.style.display, "none");
}

function testBulkShowHiddenLeavesHiddenFilterEmptyWithoutReset() {
  const { search } = loadCore();
  const hidden = fakeLi({ name: "Secret", hidden: true, index: 0 });
  const visible = fakeLi({ name: "Open", hidden: false, index: 1 });

  // Before Show Hidden: Hidden filter shows only hidden rows.
  search.filterAndSortTabs("", [hidden, visible], { quickFilter: "hidden" });
  assert.strictEqual(hidden.style.display, "");
  assert.strictEqual(visible.style.display, "none");

  // After Show Hidden clears isHidden, staying on Hidden filter yields an empty list.
  hidden.dataset.isHidden = "false";
  search.filterAndSortTabs("", [hidden, visible], { quickFilter: "hidden" });
  assert.strictEqual(hidden.style.display, "none");
  assert.strictEqual(visible.style.display, "none");

  // Switching back to All (what Show Hidden now does) shows everything again.
  search.filterAndSortTabs("", [hidden, visible], { quickFilter: "all" });
  assert.strictEqual(hidden.style.display, "");
  assert.strictEqual(visible.style.display, "");
}

function testHiddenApplyStopsAfterMaxAttempts() {
  const { helpers } = loadCore();
  global.document = {
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
  };

  const intervals = [];
  const originalSetInterval = global.setInterval;
  const originalClearInterval = global.clearInterval;
  global.setInterval = (fn) => {
    const id = intervals.length + 1;
    intervals.push({ id, fn, cleared: false });
    return id;
  };
  global.clearInterval = (id) => {
    const found = intervals.find((item) => item.id === id);
    if (found) found.cleared = true;
  };

  try {
    helpers.applyHiddenTabsFromStorage();
    assert.strictEqual(intervals.length, 1);
    assert.strictEqual(helpers.getHiddenTabsApplyState().timerActive, true);

    helpers.applyHiddenTabsFromStorage();
    assert.strictEqual(intervals.length, 2);
    assert.strictEqual(intervals[0].cleared, true);

    for (let i = 0; i < CONFIG.MAX_HIDDEN_APPLY_ATTEMPTS; i += 1) {
      intervals[1].fn();
    }
    assert.strictEqual(helpers.getHiddenTabsApplyState().timerActive, false);
    assert.strictEqual(intervals[1].cleared, true);
  } finally {
    helpers.stopApplyingHiddenTabs();
    global.setInterval = originalSetInterval;
    global.clearInterval = originalClearInterval;
  }
}

function testAriaHiddenIsNotCounted() {
  const { helpers, storage } = loadCore();
  const visible = fakeTab("Visible");
  const userHidden = fakeTab("UserHidden", { [HIDDEN_ATTRIBUTE]: "true" });
  const ariaOnly = fakeTab("AriaOnly", { "aria-hidden": "true" });

  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return [visible, userHidden, ariaOnly];
      return [];
    },
    querySelector() {
      return null;
    },
  };

  storage.setHiddenTabs(["UserHidden"]);
  assert.strictEqual(helpers.getActualHiddenCount(), 1);
}

function testDuplicateNamesCountSheetTabsOnly() {
  const { helpers } = loadCore();
  const first = fakeTab("Shared");
  const second = fakeTab("Shared");
  first.querySelector = (sel) => {
    if (sel === CONFIG.SELECTORS.TAB_NAME) return { textContent: "Shared" };
    return { textContent: "Shared" };
  };

  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return [first, second];
      if (sel === CONFIG.SELECTORS.TAB_NAME) return [{ textContent: "Shared" }, { textContent: "Shared" }, { textContent: "Shared" }];
      return [];
    },
    querySelector() {
      return null;
    },
  };

  assert.strictEqual(helpers.getDuplicateTabNames().has("Shared"), true);
  assert.strictEqual(helpers.getAllTabNames().length, 2);
}

function testActivateUnhidesBeforeClick() {
  const { helpers, storage } = loadCore();
  storage.setHiddenTabs(["Hidden"]);
  const tab = fakeTab("Hidden", { [HIDDEN_ATTRIBUTE]: "true" });
  const clicked = [];
  tab.dispatchEvent = (event) => {
    clicked.push(event.type);
    return true;
  };

  const popup = { style: { display: "block" } };
  global.hidePopup = (el) => {
    el.style.display = "none";
  };

  const ok = helpers.activateSheetTab(tab, "Hidden", popup);
  assert.strictEqual(ok, true);
  assert.strictEqual(isHiddenTab(tab), false);
  assert.deepStrictEqual(storage.getHiddenTabs(), []);
  assert.ok(clicked.includes("click"));
  assert.strictEqual(popup.style.display, "none");
}

function testAllSheetsButtonMatching() {
  const { helpers } = loadCore();
  const first = {
    classList: { contains: (name) => name === "docs-sheet-menu-button" },
    getAttribute: (name) => (name === "data-tooltip" ? "Todas las hojas" : ""),
    closest: () => null,
  };
  const japanese = {
    classList: { contains: (name) => name === "docs-sheet-menu-button" },
    getAttribute: (name) => (name === "aria-label" ? "すべてのシート" : ""),
    closest: () => null,
  };
  const other = {
    classList: { contains: (name) => name === "docs-sheet-menu-button" },
    getAttribute: () => "Add sheet",
    closest: () => null,
  };
  const barFirst = {
    classList: { contains: (name) => name === "docs-sheet-menu-button" },
    getAttribute: () => "",
    closest: () => ({
      querySelector: () => barFirst,
    }),
  };

  assert.strictEqual(helpers.isAllSheetsButton(first), true);
  assert.strictEqual(helpers.isAllSheetsButton(japanese), true);
  assert.strictEqual(helpers.isAllSheetsButton(other), false);
  assert.strictEqual(helpers.isAllSheetsButton(barFirst), true);
}

function testAddPopupButtonReappliesVisibilityAfterHydrate() {
  resetModules();
  global.location = { pathname: "/spreadsheets/d/SHEET_A/edit" };
  global.localStorage = createMemoryStorage();
  global.CONFIG = require("../src/utils/constants.js");
  Object.assign(global, require("../src/utils/helpers.js"));
  const storage = require("../src/content/storage.js");
  Object.assign(global, storage);
  global.toggleSheetTabsPopup = () => {};
  global.shouldOpenPopupShortcut = () => false;
  global.getOpenPopupShortcutLabel = () => "Ctrl + S";
  global.applyHiddenTabsFromStorage = () => {};
  global.attachPopupTriggerToAllSheetsButton = () => {};

  const existing = {
    id: "openSheetPopup",
    textContent: "All Tabs (Ctrl + S)",
    style: { display: "block" },
  };
  const listeners = [];
  global.document = {
    body: {},
    // "interactive": boot the UI now, but leave the delayed Sheets init to "load".
    readyState: "interactive",
    getElementById(id) {
      return id === "openSheetPopup" ? existing : null;
    },
    createElement() {
      throw new Error("should reuse existing button");
    },
    addEventListener(type, fn) {
      listeners.push({ type, fn });
    },
  };
  global.window = {
    addEventListener() {},
  };

  delete require.cache[path.resolve(__dirname, "../src/content/main.js")];
  const main = require("../src/content/main.js");

  // Simulate early boot (default visible) then preference loaded as hidden.
  storage.setButtonVisible(false);
  assert.strictEqual(main.addPopupButton(), existing);
  assert.strictEqual(existing.style.display, "none");
  assert.strictEqual(existing.textContent, "All Tabs (Ctrl + S)");

  storage.setButtonVisible(true);
  assert.strictEqual(main.addPopupButton(), existing);
  assert.strictEqual(existing.style.display, "block");
}

function testFloatingButtonToggleBindsWithoutExistingButton() {
  const { storage } = loadCore();
  delete require.cache[path.resolve(__dirname, "../src/content/popup-events.js")];
  const events = require("../src/content/popup-events.js");

  const listeners = {};
  const toggleBtn = {
    checked: true,
    dataset: {},
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
  };
  const popup = {
    querySelector(sel) {
      return sel === "#toggleFloatingBtn" ? toggleBtn : null;
    },
  };

  global.document = {
    getElementById() {
      return null;
    },
  };

  assert.strictEqual(events.bindFloatingButtonToggle(popup), true);
  assert.strictEqual(toggleBtn.dataset.bound, "true");
  listeners.change.call({ checked: false });
  assert.strictEqual(storage.isButtonVisible(), false);

  const laterButton = { style: { display: "block" } };
  global.document.getElementById = () => laterButton;
  listeners.change.call({ checked: true });
  assert.strictEqual(laterButton.style.display, "block");
  assert.strictEqual(storage.isButtonVisible(), true);
}

function testPopupVersionUsesManifest() {
  resetModules();
  global.chrome = {
    runtime: {
      getManifest() {
        return { version: "3.4.0" };
      },
    },
  };
  const ui = require("../src/content/popup-ui.js");
  assert.strictEqual(ui.getExtensionVersion(), "3.4.0");

  const versionEl = {
    textContent: "",
    hidden: true,
    attrs: {},
    setAttribute(name, value) {
      this.attrs[name] = value;
    },
  };
  const popup = {
    querySelector(sel) {
      return sel === "#popupVersion" ? versionEl : null;
    },
  };

  assert.strictEqual(ui.applyPopupVersion(popup), true);
  assert.strictEqual(versionEl.textContent, "v3.4.0");
  assert.strictEqual(versionEl.hidden, false);
  assert.strictEqual(ui.applyPopupVersion(popup, ""), false);
  delete global.chrome;
}

function testChromeStorageHydrateRemovesPageKeys() {
  resetModules();
  const pageStorage = createMemoryStorage();
  pageStorage.setItem("gstf:hiddenTabs:SHEET_A", JSON.stringify(["Secret"]));
  pageStorage.setItem("eaglexBtnVisible", "false");

  const chromeStore = {};
  global.chrome = {
    storage: {
      local: {
        get(_keys, cb) {
          cb({ ...chromeStore });
        },
        set(items) {
          Object.assign(chromeStore, items);
        },
        remove(key) {
          delete chromeStore[key];
        },
      },
    },
  };
  global.location = { pathname: "/spreadsheets/d/SHEET_A/edit" };
  global.localStorage = pageStorage;
  global.CONFIG = require("../src/utils/constants.js");
  Object.assign(global, require("../src/utils/helpers.js"));
  const storage = require("../src/content/storage.js");

  return storage.hydrateExtensionStorage().then(() => {
    assert.deepStrictEqual(storage.getHiddenTabs(), ["Secret"]);
    assert.strictEqual(pageStorage.getItem("gstf:hiddenTabs:SHEET_A"), null);
    assert.strictEqual(pageStorage.getItem("eaglexBtnVisible"), null);
    assert.strictEqual(storage.isButtonVisible(), false);
    delete global.chrome;
  });
}

function sheetDocument(tabs, listItems = []) {
  global.document = {
    querySelectorAll(sel) {
      if (sel === CONFIG.SELECTORS.SHEET_TAB) return tabs;
      if (sel === "#tabList li") return listItems;
      return [];
    },
    querySelector() {
      return null;
    },
  };
}

function testKeepOneVisiblePrefersActiveTab() {
  const { helpers, storage } = loadCore();
  const data = fakeTab("Data");
  const report = fakeTab("Report");
  const notes = fakeTab("Notes");
  report.classList.add("docs-sheet-active-tab");
  sheetDocument([data, report, notes]);

  storage.setHiddenTabs(["Data", "Report", "Notes"]);
  helpers.applyHiddenTabsNow();

  assert.strictEqual(isHiddenTab(report), false);
  assert.strictEqual(isHiddenTab(data), true);
  assert.strictEqual(isHiddenTab(notes), true);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Data", "Notes"]);
}

function testKeepOneVisibleUsesFirstTabWithoutActiveSheet() {
  const { helpers, storage } = loadCore();
  const data = fakeTab("Data");
  const report = fakeTab("Report");
  const notes = fakeTab("Notes");
  sheetDocument([data, report, notes]);

  storage.setHiddenTabs(["Data", "Report", "Notes"]);
  helpers.applyHiddenTabsNow();

  assert.strictEqual(isHiddenTab(data), false);
  assert.strictEqual(isHiddenTab(report), true);
  assert.strictEqual(isHiddenTab(notes), true);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Report", "Notes"]);
}

function testKeepOneVisibleLeavesPartialHideAlone() {
  const { helpers, storage } = loadCore();
  const data = fakeTab("Data");
  const notes = fakeTab("Notes");
  sheetDocument([data, notes]);

  storage.setHiddenTabs(["Notes"]);
  const kept = helpers.keepOneSheetTabVisible(new Set(storage.getHiddenTabs()));

  assert.strictEqual(kept, null);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Notes"]);
  assert.strictEqual(isHiddenTab(data), false);
  assert.strictEqual(isHiddenTab(notes), false);
}

function testHideVisibleAbortsWhenActiveSheetUnknown() {
  const { storage, popupContent } = loadCore();
  const data = fakeTab("Data");
  storage.setHiddenTabs(["Notes"]);
  global.getActiveTabName = () => null;
  sheetDocument([data]);

  const listeners = {};
  const undoActionBtn = { hidden: false, addEventListener() {} };
  const undoMessage = { textContent: "" };
  const undoBar = { classList: fakeClassList() };
  const popup = {
    dataset: {},
    querySelector(sel) {
      if (sel === "#hideAllTabs") return { addEventListener(type, fn) { listeners[type] = fn; } };
      if (sel === "#showAllTabs") return { addEventListener() {} };
      if (sel === "#undoBar") return undoBar;
      if (sel === "#undoMessage") return undoMessage;
      if (sel === "#undoActionBtn") return undoActionBtn;
      if (sel === "#tabStats") return { textContent: "" };
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };

  popupContent.ensureBulkActions(popup, { dispatchEvent() {} });
  listeners.click();

  assert.deepStrictEqual(storage.getHiddenTabs(), ["Notes"]);
  assert.strictEqual(isHiddenTab(data), false);
  assert.strictEqual(undoActionBtn.hidden, true);
  assert.ok(undoBar.classList.contains("show"));
  assert.strictEqual(undoMessage.textContent, "Could not detect the active sheet. Nothing was hidden.");
}

function testUndoRestoreKeepsOneTabVisible() {
  const { storage, popupContent } = loadCore();
  const data = fakeTab("Data");
  const report = fakeTab("Report");
  report.classList.add("docs-sheet-active-tab");
  const dataLi = fakeLi({ name: "Data", hidden: true, index: 0 });
  const reportLi = fakeLi({ name: "Report", hidden: true, index: 1 });
  dataLi.querySelector = (sel) => (sel === "strong" ? { textContent: "Data", style: {} } : null);
  reportLi.querySelector = (sel) => (sel === "strong" ? { textContent: "Report", style: {} } : null);
  sheetDocument([data, report], [dataLi, reportLi]);
  global.getSheetTabPopup = () => null;

  storage.setHiddenTabs(["Data", "Report"]);
  popupContent.syncTabListFromHiddenSet(new Set(["Data", "Report"]), null, () => {});

  assert.strictEqual(isHiddenTab(report), false);
  assert.strictEqual(isHiddenTab(data), true);
  assert.deepStrictEqual(storage.getHiddenTabs(), ["Data"]);
  assert.strictEqual(reportLi.dataset.isHidden, "false");
  assert.strictEqual(dataLi.dataset.isHidden, "true");
}

test("testPublishSpreadsheetIds", testPublishSpreadsheetIds);
test("testNormalizeAndScoreMatch", testNormalizeAndScoreMatch);
test("testWhitespaceQueryKeepsAllFilterHits", testWhitespaceQueryKeepsAllFilterHits);
test("testEmptyQueryKeepsSelectedSort", testEmptyQueryKeepsSelectedSort);
test("testKeyboardFocusPrefersActiveSheetTab", testKeyboardFocusPrefersActiveSheetTab);
test("testShortcutIgnoresShiftAndAlt", testShortcutIgnoresShiftAndAlt);
test("testShortcutLabel", testShortcutLabel);
test("testThemeAndFontValidation", testThemeAndFontValidation);
test("testHiddenApplyDoesNotTouchMenuAndRereadsStorage", testHiddenApplyDoesNotTouchMenuAndRereadsStorage);
test("testShowAllClearsDisplayAndStatsCountStorageOnly", testShowAllClearsDisplayAndStatsCountStorageOnly);
test("testKeepOneVisiblePrefersActiveTab", testKeepOneVisiblePrefersActiveTab);
test("testKeepOneVisibleUsesFirstTabWithoutActiveSheet", testKeepOneVisibleUsesFirstTabWithoutActiveSheet);
test("testKeepOneVisibleLeavesPartialHideAlone", testKeepOneVisibleLeavesPartialHideAlone);
test("testHideVisibleAbortsWhenActiveSheetUnknown", testHideVisibleAbortsWhenActiveSheetUnknown);
test("testUndoRestoreKeepsOneTabVisible", testUndoRestoreKeepsOneTabVisible);
test("testHiddenStatsCountStorageOnlyTabs", testHiddenStatsCountStorageOnlyTabs);
test("testBulkShowHiddenLeavesHiddenFilterEmptyWithoutReset", testBulkShowHiddenLeavesHiddenFilterEmptyWithoutReset);
test("testHiddenApplyStopsAfterMaxAttempts", testHiddenApplyStopsAfterMaxAttempts);
test("testAriaHiddenIsNotCounted", testAriaHiddenIsNotCounted);
test("testDuplicateNamesCountSheetTabsOnly", testDuplicateNamesCountSheetTabsOnly);
test("testActivateUnhidesBeforeClick", testActivateUnhidesBeforeClick);
test("testAllSheetsButtonMatching", testAllSheetsButtonMatching);
test("testAddPopupButtonReappliesVisibilityAfterHydrate", testAddPopupButtonReappliesVisibilityAfterHydrate);
test("testFloatingButtonToggleBindsWithoutExistingButton", testFloatingButtonToggleBindsWithoutExistingButton);
test("testPopupVersionUsesManifest", testPopupVersionUsesManifest);

function pressEvent(type, button = 0, detail = type === "click" ? 1 : 0) {
  const state = { type, button, detail, prevented: false, stopped: false, stoppedImmediate: false };
  state.preventDefault = () => {
    state.prevented = true;
  };
  state.stopPropagation = () => {
    state.stopped = true;
  };
  state.stopImmediatePropagation = () => {
    state.stoppedImmediate = true;
  };
  return state;
}

function testAllSheetsPressKeepsSearchFocus() {
  resetModules();
  global.CONFIG = require("../src/utils/constants.js");
  global.getThemeMode = () => "auto";
  global.getPopupFontScale = () => "1";
  global.bindFloatingButtonToggle = () => {};

  const input = {
    id: "searchTabs",
    focusCount: 0,
    focus() {
      this.focusCount += 1;
      doc.activeElement = this;
    },
  };
  const closeBtn = { id: "closePopup" };
  const popup = {
    id: "sheetTabPopup",
    dataset: { ready: "true" },
    style: {
      display: "none",
      setProperty() {},
    },
    removeAttribute() {},
    querySelector(sel) {
      if (sel === "#searchTabs") return input;
      return null;
    },
    contains(node) {
      return node === input || node === closeBtn || node === popup;
    },
  };
  let populates = 0;
  global.populatePopupContent = () => {
    populates += 1;
    popup.style.display = "block";
  };

  const button = {
    dataset: {},
    listeners: {},
    addEventListener(type, fn, capture) {
      this.listeners[type] = { fn, capture };
    },
  };
  const focusListeners = [];
  const doc = {
    activeElement: button,
    addEventListener(type, fn, capture) {
      focusListeners.push({ type, fn, capture });
    },
    removeEventListener(type, fn) {
      for (let i = focusListeners.length - 1; i >= 0; i -= 1) {
        if (focusListeners[i].fn === fn && focusListeners[i].type === type) {
          focusListeners.splice(i, 1);
        }
      }
    },
    dispatchFocusIn(target) {
      focusListeners
        .filter((entry) => entry.type === "focusin")
        .forEach((entry) => entry.fn({ target }));
    },
    getElementById(id) {
      return id === "sheetTabPopup" ? popup : null;
    },
  };
  global.document = doc;

  const ui = require("../src/content/popup-ui.js");
  assert.strictEqual(ui.bindAllSheetsButton(button), true);
  assert.strictEqual(ui.bindAllSheetsButton(button), false);
  assert.strictEqual(button.listeners.pointerdown.capture, true);
  assert.strictEqual(button.listeners.click.capture, true);

  const rightClick = pressEvent("pointerdown", 2);
  button.listeners.pointerdown.fn(rightClick);
  assert.strictEqual(rightClick.prevented, false);
  assert.strictEqual(populates, 0);

  const keyboardOpen = pressEvent("click", 0, 0);
  button.listeners.click.fn(keyboardOpen);
  assert.strictEqual(populates, 1, "keyboard activation opens the popup");
  assert.strictEqual(popup.style.display, "block");
  button.listeners.click.fn(pressEvent("click", 0, 0));
  assert.strictEqual(popup.style.display, "none");
  assert.strictEqual(populates, 1);

  const pointerDown = pressEvent("pointerdown");
  button.listeners.pointerdown.fn(pointerDown);
  assert.strictEqual(pointerDown.prevented, true);
  assert.strictEqual(pointerDown.stopped, true);
  assert.strictEqual(pointerDown.stoppedImmediate, true);
  assert.strictEqual(populates, 2);
  assert.strictEqual(popup.style.display, "block");

  const mouseDown = pressEvent("mousedown");
  button.listeners.mousedown.fn(mouseDown);
  const click = pressEvent("click");
  button.listeners.click.fn(click);
  assert.strictEqual(mouseDown.stoppedImmediate, true);
  assert.strictEqual(click.stoppedImmediate, true);
  assert.strictEqual(populates, 2, "one All Sheets click must not toggle the popup closed");

  doc.activeElement = closeBtn;
  const focusBeforeInside = input.focusCount;
  doc.dispatchFocusIn(closeBtn);

  const menu = { id: "sheets-menu" };
  doc.activeElement = menu;
  doc.dispatchFocusIn(menu);

  return new Promise((resolve) => {
    setTimeout(() => {
      assert.strictEqual(input.focusCount, focusBeforeInside + 1);
      assert.strictEqual(doc.activeElement, input);
      const lateClick = pressEvent("click");
      button.listeners.click.fn(lateClick);
      assert.strictEqual(popup.style.display, "block");
      assert.strictEqual(populates, 2, "the click after pointerdown must not close the popup");
      ui.stopHoldingSearchInputFocus();
      assert.strictEqual(focusListeners.length, 0);
      resolve();
    }, 20);
  });
}

test("testChromeStorageHydrateRemovesPageKeys", testChromeStorageHydrateRemovesPageKeys);
test("testAllSheetsPressKeepsSearchFocus", testAllSheetsPressKeepsSearchFocus);
