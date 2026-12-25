// Runs the shipped bundle against a small fake Sheets page and acts like a
// user. Covers the bugs fixed since 3.6.2 and later features.
const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createDom } = require("./helpers/mini-dom.js");

const BUNDLE = fs.readFileSync(path.join(__dirname, "../src/content/content.bundle.js"), "utf8");
const HIDDEN_KEY = "gstf:hiddenTabs:SHEET_A";
const FAVORITE_KEY = "gstf:favoriteTabs:SHEET_A";
const HISTORY_KEY = "gstf:historyTabs:SHEET_A";
// Same delay as CONFIG.STATS_UPDATE_DEBOUNCE, which delays list updates.
const LIST_UPDATE_MS = 200;

/** A tab is out of the bar when this extension or Sheets itself ("Hide sheet") hides it. */
const isShown = (tab) => tab.style.display !== "none" && tab.getAttribute("data-gstf-hidden") !== "true";

/**
 * Wait for the bundle's promises, then for timers of `ms` it already started.
 * Node runs timers with equal delays in the order they were created, so this
 * does not depend on how busy the machine is.
 */
async function wait(ms = 0) {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param {object} [options]
 * @param {(chrome: object) => void} [options.beforeRun] change the fake chrome API
 * @param {[RegExp, string][]} [options.patches] shorten delays in the bundle
 */
async function openSheets({
  tabs = ["A", "B", "C"], active = "A", hidden = [], favorites = null, history = null,
  beforeRun = null, patches = [],
} = {}) {
  const dom = createDom();
  const { document, window, Event } = dom;

  const bar = document.createElement("div");
  bar.className = "docs-sheet-button-bar";
  const strip = document.createElement("div");
  bar.appendChild(strip);
  document.body.appendChild(bar);

  const clicked = [];
  const setActive = (tab) => strip.children.forEach((el) => el.classList.toggle("docs-sheet-active-tab", el === tab));
  const makeTab = (name) => {
    const tab = document.createElement("div");
    tab.className = "docs-sheet-tab";
    const label = document.createElement("span");
    label.className = "docs-sheet-tab-name";
    label.textContent = name;
    tab.appendChild(label);
    tab.addEventListener("click", () => {
      if (!tab.isConnected) return;
      clicked.push(label.textContent);
      setActive(tab);
    });
    return tab;
  };
  const renderBar = (names, activeName) => {
    strip.replaceChildren(...names.map(makeTab));
    if (activeName) setActive(tabNamed(activeName));
  };
  const tabNamed = (name) => strip.children.find((tab) => tab.textContent === name);
  renderBar(tabs, active);

  const store = { [HIDDEN_KEY]: JSON.stringify(hidden) };
  if (favorites) store[FAVORITE_KEY] = JSON.stringify(favorites);
  if (history) store[HISTORY_KEY] = JSON.stringify(history);
  const storageListeners = [];
  const chrome = {
    runtime: { getManifest: () => ({ version: "0.0.0" }) },
    storage: {
      onChanged: { addListener: (fn) => storageListeners.push(fn) },
      local: {
        get: (_keys, cb) => cb({ ...store }),
        set: (items, cb) => {
          Object.assign(store, items);
          cb?.();
          const changes = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }]));
          storageListeners.forEach((fn) => fn(changes, "local"));
        },
        remove: (key, cb) => {
          delete store[key];
          cb?.();
          storageListeners.forEach((fn) => fn({ [key]: {} }, "local"));
        },
      },
    },
  };

  beforeRun?.(chrome);
  const code = patches.reduce((text, [pattern, value]) => {
    assert.match(text, pattern);
    return text.replace(pattern, value);
  }, BUNDLE);
  // The page's clock, so a test can hold the mouse button without waiting.
  const clock = { offset: 0, now: () => Date.now() + clock.offset };

  const run = new Function(
    "window", "document", "chrome", "location", "localStorage", "navigator",
    "MutationObserver", "Event", "MouseEvent", "Date", code
  );
  run(window, document, chrome, { pathname: "/spreadsheets/d/SHEET_A/edit" }, undefined,
    { platform: "Win32" }, dom.MutationObserver, Event, Event, clock);
  await wait();

  const seenByPage = [];
  document.addEventListener("keydown", (e) => seenByPage.push(e.key));
  const press = (target, key, extra = {}) => {
    const event = new Event("keydown", { key, bubbles: true, ...extra });
    target.dispatchEvent(event);
    return event;
  };
  const $ = (selector) => document.querySelector(selector);
  const rows = () => document.querySelectorAll("#tabList li").filter((li) => li.style.display !== "none");

  return {
    window, bar, store, clock, document, Event, chrome, clicked, seenByPage, press, $, rows, renderBar, tabNamed, setActive, makeTab, strip,
    rowNames: () => rows().map((li) => li.dataset.tabName + (li.dataset.isHidden === "true" ? "(h)" : "")),
    row: (name) => rows().find((li) => li.dataset.tabName === name),
    visibleTabs: () => strip.children.filter(isShown).map((tab) => tab.textContent),
    hidden: () => JSON.parse(store[HIDDEN_KEY]),
    favorites: () => JSON.parse(store[FAVORITE_KEY]),
    star: (name) => rows().find((li) => li.dataset.tabName === name).querySelector(".favorite-btn"),
    selected: () => rows().find((li) => li.classList.contains("selected-tab"))?.dataset.tabName,
    filter: (name) => $(`.quick-filter-btn[data-filter="${name}"]`).click(),
    isOpen: () => $("#sheetTabPopup")?.style.display === "block",
    ctrlS: () => press(document.body, "s", { ctrlKey: true }),
    open: async () => {
      press(document.body, "s", { ctrlKey: true });
      await wait();
      assert.strictEqual($("#sheetTabPopup").style.display, "block");
    },
    search: (query) => {
      $("#searchTabs").value = query;
      $("#searchTabs").dispatchEvent(new Event("input", { bubbles: true }));
    },
  };
}

// ---- 1. Pressing the shortcut twice before the popup is drawn ------------------

test("two quick presses open and close the popup instead of listing tabs twice", async () => {
  const s = await openSheets();
  await s.open();
  s.press(s.$("#searchTabs"), "Escape");

  s.ctrlS();
  s.ctrlS();
  await wait();
  assert.strictEqual(s.isOpen(), false);

  s.ctrlS();
  s.ctrlS();
  s.ctrlS();
  await wait();
  assert.strictEqual(s.isOpen(), true);
  assert.deepStrictEqual(s.rowNames(), ["A", "B", "C"]);
});

// ---- 2. The active sheet's tab stays in the bar --------------------------------

test("a hidden sheet opened by link keeps its tab until the user leaves it", async () => {
  const s = await openSheets({ active: "B", hidden: ["B", "C"] });
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B"]);
  assert.deepStrictEqual(s.hidden(), ["B", "C"]);

  s.setActive(s.tabNamed("A"));
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["A"]);

  // Picked from Sheets' own All Sheets menu.
  s.setActive(s.tabNamed("C"));
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["A", "C"]);
});

test("hiding tabs in another window does not take away the active tab here", async () => {
  const s = await openSheets({ active: "B" });
  // Writes made outside this tab arrive as chrome.storage.onChanged events.
  s.chrome.storage.local.set({ [HIDDEN_KEY]: '["C"]' });
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B"]);
  s.chrome.storage.local.set({ [HIDDEN_KEY]: '["B","C"]' });
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B"]);
  assert.deepStrictEqual(s.hidden(), ["B", "C"]);
});

// ---- 3. Keys typed in the popup stay there ------------------------------------

test("shortcuts pressed in the search box do not reach Sheets", async () => {
  const s = await openSheets();
  await s.open();
  s.seenByPage.length = 0;
  const input = s.$("#searchTabs");

  const undo = s.press(input, "z", { ctrlKey: true });
  s.press(input, "f", { ctrlKey: true });
  s.press(input, "a");
  assert.deepStrictEqual(s.seenByPage, []);
  // The browser still does its own thing, e.g. undo inside the search box.
  assert.strictEqual(undo.defaultPrevented, false);

  let pasted = false;
  s.document.addEventListener("paste", () => {
    pasted = true;
  });
  input.dispatchEvent(new s.Event("paste", { bubbles: true }));
  assert.strictEqual(pasted, false);
});

test("Escape and Ctrl+S still close the popup from the search box", async () => {
  const s = await openSheets();
  await s.open();
  s.press(s.$("#searchTabs"), "Escape");
  assert.strictEqual(s.isOpen(), false);

  await s.open();
  const save = s.press(s.$("#searchTabs"), "s", { ctrlKey: true });
  assert.strictEqual(save.defaultPrevented, true);
  assert.strictEqual(s.isOpen(), false);

  // Focus on the page rather than in the popup.
  await s.open();
  s.press(s.document.body, "Escape");
  assert.strictEqual(s.isOpen(), false);
});

test("Escape that cancels an IME composition leaves the popup open", async () => {
  const s = await openSheets();
  await s.open();
  s.press(s.$("#searchTabs"), "Escape", { isComposing: true });
  assert.strictEqual(s.isOpen(), true);
});

// ---- 4. Rows follow the tab bar -----------------------------------------------

test("a row still switches sheets after Sheets re-renders the tab bar", async () => {
  const s = await openSheets();
  await s.open();
  s.renderBar(["A", "B", "C"], "A");
  s.row("C").click();
  assert.deepStrictEqual(s.clicked, ["C"]);
  assert.strictEqual(s.isOpen(), false);
});

test("the open list follows added, renamed and removed tabs, keeping the selection", async () => {
  const s = await openSheets();
  await s.open();
  s.press(s.$("#searchTabs"), "ArrowDown");
  s.press(s.$("#searchTabs"), "ArrowDown");
  assert.ok(s.row("C").classList.contains("selected-tab"));

  s.strip.appendChild(s.makeTab("New"));
  s.tabNamed("B").children[0].textContent = "Renamed";
  s.tabNamed("A").remove();
  await wait(LIST_UPDATE_MS);

  assert.deepStrictEqual(s.rowNames(), ["Renamed", "C", "New"]);
  assert.ok(s.row("C").classList.contains("selected-tab"));
  assert.match(s.$("#tabStats").textContent, /Total: 3/);
  s.press(s.$("#searchTabs"), "Enter");
  assert.deepStrictEqual(s.clicked, ["C"]);
});

test("the list stops following the tab bar once the popup is closed", async () => {
  const s = await openSheets();
  await s.open();
  s.press(s.$("#searchTabs"), "Escape");
  s.strip.appendChild(s.makeTab("New"));
  await wait(LIST_UPDATE_MS);
  assert.deepStrictEqual(s.rowNames(), ["A", "B", "C"]);
  assert.strictEqual(s.isOpen(), false);
});

// ---- Colour dots ---------------------------------------------------------------

test("only tabs with a colour show a dot, in that colour", async () => {
  const s = await openSheets();
  const paint = (name, background) => {
    const indicator = s.document.createElement("div");
    indicator.className = "docs-sheet-tab-color";
    indicator.style.backgroundColor = background;
    s.tabNamed(name).appendChild(indicator);
  };
  paint("A", "rgb(255, 0, 0)");
  paint("B", "rgba(0, 0, 0, 0)"); // what Sheets uses for "no colour"
  await s.open();

  const dot = (name) => s.row(name).querySelector(".tab-color-dot");
  assert.strictEqual(dot("A").textContent, "●");
  assert.strictEqual(dot("A").style.color, "rgb(255, 0, 0)");
  assert.strictEqual(dot("B").textContent, "");
  assert.strictEqual(dot("C").textContent, "");
});

// ---- Favorites -------------------------------------------------------------------

test("a star pins the tab on top and is remembered, without opening the tab", async () => {
  const s = await openSheets();
  await s.open();
  s.star("C").click();

  assert.deepStrictEqual(s.rowNames(), ["C", "A", "B"]);
  assert.deepStrictEqual(s.favorites(), ["C"]);
  assert.deepStrictEqual(s.clicked, []);
  assert.strictEqual(s.isOpen(), true);
  assert.strictEqual(s.star("C").textContent, "★");
  assert.strictEqual(s.star("C").getAttribute("aria-pressed"), "true");
  // Typing must not land in the spreadsheet.
  assert.strictEqual(s.document.activeElement, s.$("#searchTabs"));
  assert.strictEqual(s.selected(), "A");

  s.press(s.$("#searchTabs"), "Escape");
  await s.open();
  assert.deepStrictEqual(s.rowNames(), ["C", "A", "B"]);

  s.star("C").click();
  assert.deepStrictEqual(s.rowNames(), ["A", "B", "C"]);
  assert.deepStrictEqual(s.favorites(), []);
});

test("favorites stay on top in every sort order, but search ranks by match first", async () => {
  const s = await openSheets({ tabs: ["Zeta", "Report x", "Alpha", "Report"], active: "Zeta", favorites: ["Report x", "Alpha"] });
  await s.open();
  assert.deepStrictEqual(s.rowNames(), ["Report x", "Alpha", "Zeta", "Report"]);

  s.$("#sortTabs").value = "alphabetical";
  s.$("#sortTabs").dispatchEvent(new s.Event("change", { bubbles: true }));
  assert.deepStrictEqual(s.rowNames(), ["Alpha", "Report x", "Report", "Zeta"]);

  s.search("report");
  assert.deepStrictEqual(s.rowNames(), ["Report", "Report x"]);
});

test("the list opens at the favorites unless the active tab is one of them", async () => {
  const away = await openSheets({ active: "B", favorites: ["C"] });
  await away.open();
  assert.strictEqual(away.selected(), "C");
  away.press(away.$("#searchTabs"), "Enter");
  assert.deepStrictEqual(away.clicked, ["C"]);

  const inside = await openSheets({ active: "C", favorites: ["B", "C"] });
  await inside.open();
  assert.strictEqual(inside.selected(), "C");
});

test("the Favorite filter lists only favorites and explains an empty list", async () => {
  const s = await openSheets({ hidden: ["B"], favorites: ["B", "Deleted"] });
  await s.open();
  s.filter("favorite");
  assert.deepStrictEqual(s.rowNames(), ["B(h)"]);

  s.star("B").click();
  assert.match(s.$("#tabNotFound").textContent, /No favorites yet/);
  s.search("zzz");
  assert.match(s.$("#tabNotFound").textContent, /No sheet matches/);
  s.search("");
  s.filter("all");
  assert.strictEqual(s.$("#tabNotFound"), null);
  assert.deepStrictEqual(s.rowNames(), ["A", "B(h)", "C"]);
});

test("a star set in another window shows up in the open list", async () => {
  const s = await openSheets();
  await s.open();
  s.chrome.storage.local.set({ [FAVORITE_KEY]: '["B"]' });
  assert.deepStrictEqual(s.rowNames(), ["B", "A", "C"]);
  assert.strictEqual(s.star("B").textContent, "★");
  assert.strictEqual(s.selected(), "A");
});

// ---- Smaller fixes ---------------------------------------------------------------

test("clicking a hidden name that has no tab removes it for good", async () => {
  const s = await openSheets({ hidden: ["B", "Gone"] });
  await s.open();
  assert.deepStrictEqual(s.rowNames(), ["A", "B(h)", "C", "Gone(h)"]);

  s.row("Gone").click();
  assert.deepStrictEqual(s.rowNames(), ["A", "B(h)", "C"]);
  assert.match(s.$("#undoMessage").textContent, /"Gone" is not in the tab bar/);

  s.$("#hideAllTabs").click();
  assert.deepStrictEqual(s.hidden().sort(), ["B", "C"]);
});

test("Show Hidden drops names without a tab, and Undo brings them back as hidden", async () => {
  const s = await openSheets({ hidden: ["B", "Gone"] });
  await s.open();

  s.$("#showAllTabs").click();
  assert.deepStrictEqual(s.rowNames(), ["A", "B", "C"]);

  s.$("#undoActionBtn").click();
  assert.deepStrictEqual(s.rowNames(), ["A", "B(h)", "C", "Gone(h)"]);
  assert.deepStrictEqual(s.hidden(), ["B", "Gone"]);
  assert.match(s.$("#tabStats").textContent, /Total: 4 \| Hidden: 2 \| Visible: 2/);
});

test("search words match in any order", async () => {
  const s = await openSheets({ tabs: ["Notes", "Report 2024", "Report 2023"], active: "Notes" });
  await s.open();
  s.search("2024 report");
  assert.deepStrictEqual(s.rowNames(), ["Report 2024"]);
  s.search("2024 sales");
  assert.deepStrictEqual(s.rows().filter((li) => li.dataset.tabName), []);
});

test("equally good matches keep the sheet order whatever was typed before", async () => {
  const s = await openSheets({ tabs: ["Are", "R are", "Z"], active: "Z" });
  await s.open();
  s.search("re");
  assert.deepStrictEqual(s.rowNames(), ["Are", "R are"]);
  s.search("r");
  assert.deepStrictEqual(s.rowNames(), ["R are", "Are"]);
  s.search("re");
  assert.deepStrictEqual(s.rowNames(), ["Are", "R are"]);
});

// ---- All Sheets: a long press ----------------------------------------------------

/** Let the page finish loading, without the 3 s delay before the All Sheets hook. */
const FAST_BOOT = [/INIT_DELAY: \d+/, "INIT_DELAY: 0"];
// scheduleAllSheetsBind waits 16 ms where requestAnimationFrame is missing.
const NEXT_FRAME_MS = 16;

async function finishLoading(s) {
  s.window.run({ type: "load" }, false);
  await wait();
}

async function withAllSheetsButton() {
  const s = await openSheets({ patches: [FAST_BOOT] });
  const button = s.document.createElement("div");
  button.className = "docs-sheet-menu-button";
  button.setAttribute("aria-label", "All sheets");
  s.bar.appendChild(button);
  await finishLoading(s);
  const fire = (type, detail = 0) => button.dispatchEvent(new s.Event(type, { bubbles: true, button: 0, detail }));
  const click = async (holdMs) => {
    fire("pointerdown");
    fire("mousedown");
    await wait();
    s.clock.offset += holdMs;
    fire("pointerup");
    fire("mouseup");
    fire("click", 1);
    await wait();
  };
  return { s, fire, click };
}

for (const holdMs of [50, 700, 5000]) {
  test(`All Sheets held for ${holdMs} ms opens the popup, and the next click closes it`, async () => {
    const { s, click } = await withAllSheetsButton();
    await click(holdMs);
    assert.strictEqual(s.isOpen(), true, "releasing the button must not close it");
    s.clock.offset += 1000;
    await click(holdMs);
    assert.strictEqual(s.isOpen(), false);
  });
}

test("a press on All Sheets released elsewhere does not swallow the next one", async () => {
  const { s, fire, click } = await withAllSheetsButton();
  fire("pointerdown");
  fire("mousedown");
  await wait();
  assert.strictEqual(s.isOpen(), true);
  s.clock.offset += 1000;
  await click(50);
  assert.strictEqual(s.isOpen(), false);
});

// ---- Long tab names --------------------------------------------------------------

test("listed rows leave their layout to the stylesheet", async () => {
  const s = await openSheets();
  await s.open();
  s.search("b");
  s.search("");
  // An inline "block" would beat this rule, and long names would not get an ellipsis.
  assert.deepStrictEqual(s.rows().map((li) => li.style.display), ["", "", ""]);
  const css = fs.readFileSync(path.join(__dirname, "../src/styles/popup.css"), "utf8");
  assert.match(css, /#sheetTabPopup \.tab-item \{\s*display: flex;/);
});

// ---- Hidden tabs when the tab bar changes ------------------------------------------

test("hidden tabs stay hidden when Sheets replaces the tab strip", async () => {
  const s = await openSheets({ hidden: ["B"], patches: [FAST_BOOT] });
  await finishLoading(s);
  const shown = (strip) => strip.children.filter(isShown).map((tab) => tab.textContent);

  const strip = s.document.createElement("div");
  strip.append(...["A", "B", "C"].map(s.makeTab));
  strip.children[0].classList.add("docs-sheet-active-tab");
  s.strip.remove();
  s.bar.appendChild(strip);
  await wait(NEXT_FRAME_MS);
  assert.deepStrictEqual(shown(strip), ["A", "C"]);

  // The new strip is watched as well.
  strip.appendChild(s.makeTab("B"));
  await wait();
  assert.deepStrictEqual(shown(strip), ["A", "C"]);
});

test("tabs are hidden even if the tab bar appears after the retries ran out", async () => {
  const s = await openSheets({
    tabs: [], active: null, hidden: ["B"],
    patches: [FAST_BOOT, [/RETRY_INTERVAL: \d+/, "RETRY_INTERVAL: 1"], [/MAX_HIDDEN_APPLY_ATTEMPTS: \d+/, "MAX_HIDDEN_APPLY_ATTEMPTS: 1"]],
  });
  await finishLoading(s);
  await wait(NEXT_FRAME_MS);
  s.renderBar(["A", "B", "C"], "A");
  await wait(NEXT_FRAME_MS);
  assert.deepStrictEqual(s.visibleTabs(), ["A", "C"]);
});

test("closing the popup does not stop waiting for the tab bar", async () => {
  // No load event: only the retry timer can find the bar here.
  const s = await openSheets({
    tabs: [], active: null, hidden: ["B"],
    patches: [[/RETRY_INTERVAL: \d+/, "RETRY_INTERVAL: 20"]],
  });
  await s.open();
  s.ctrlS();
  assert.strictEqual(s.isOpen(), false);
  s.renderBar(["A", "B", "C"], "A");
  await wait(40);
  assert.deepStrictEqual(s.visibleTabs(), ["A", "C"]);
});

test("a tab bar drawn in steps does not take tabs off the hidden list", async () => {
  const s = await openSheets({ hidden: ["B"] });
  s.renderBar(["B"], null);
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["B"], "one tab always stays visible");
  assert.deepStrictEqual(s.hidden(), ["B"]);

  s.strip.append(s.makeTab("A"), s.makeTab("C"));
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["A", "C"]);
  assert.deepStrictEqual(s.hidden(), ["B"]);
});

test("a change in another window does not take tabs off the hidden list", async () => {
  const s = await openSheets({ tabs: ["B"], active: null });
  s.chrome.storage.local.set({ [HIDDEN_KEY]: '["B"]' });
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["B"]);
  assert.deepStrictEqual(s.hidden(), ["B"]);
});

// ---- Saved data that is not loaded -------------------------------------------------

test("the popup waits for saved data, so favorites and history are not overwritten", async () => {
  let load;
  const s = await openSheets({
    favorites: ["B", "C"], history: ["C", "B"],
    beforeRun: ({ storage }) => {
      const get = storage.local.get;
      storage.local.get = (keys, cb) => {
        load = () => get(keys, cb);
      };
    },
  });
  s.ctrlS();
  await wait();
  assert.strictEqual(s.isOpen(), false);

  load();
  await wait();
  assert.strictEqual(s.isOpen(), true, "the press is not lost");
  s.star("A").click();
  s.row("B").click();
  assert.deepStrictEqual(s.favorites(), ["B", "C", "A"]);
  assert.deepStrictEqual(JSON.parse(s.store[HISTORY_KEY]), ["B", "C"]);
});

test("a second press while saved data loads cancels the first", async () => {
  let load;
  const s = await openSheets({
    beforeRun: ({ storage }) => {
      const get = storage.local.get;
      storage.local.get = (keys, cb) => {
        load = () => get(keys, cb);
      };
    },
  });
  s.ctrlS();
  s.ctrlS();
  load();
  await wait();
  assert.strictEqual(s.isOpen(), false);
});

test("nothing is saved over data that could not be read", async (t) => {
  t.mock.method(console, "warn", () => {});
  const s = await openSheets({
    hidden: ["B"], favorites: ["B", "C"], history: ["C", "B"],
    beforeRun: ({ runtime, storage }) => {
      storage.local.get = (_keys, cb) => {
        runtime.lastError = { message: "IO error" };
        cb(undefined);
        delete runtime.lastError;
      };
    },
  });
  const before = { ...s.store };
  await s.open();
  assert.match(s.$("#undoMessage").textContent, /could not be loaded/);

  s.star("A").click();
  assert.strictEqual(s.star("A").textContent, "★", "the page still works from memory");
  s.$("#hideAllTabs").click();
  s.$("#showAllTabs").click();
  s.row("C").click();
  assert.deepStrictEqual(s.store, before);
});

// ---- The tab strip collapsing ------------------------------------------------------

/**
 * How the real Sheets sizes the tab strip: by the box of the last tab that Sheets
 * itself shows. Without a box, i.e. with display:none, the strip shrinks to 20px
 * and no tab can be seen.
 */
function sheetsStripCollapses(strip, hiddenBySheets = []) {
  const last = strip.children.filter((tab) => !hiddenBySheets.includes(tab.textContent)).at(-1);
  return last.style.display === "none";
}

test("hiding the last tab does not collapse the tab strip", async () => {
  const s = await openSheets({ hidden: ["C"] });
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B"]);
  assert.strictEqual(sheetsStripCollapses(s.strip), false);

  await s.open();
  s.$("#hideAllTabs").click();
  assert.deepStrictEqual(s.visibleTabs(), ["A"]);
  assert.strictEqual(sheetsStripCollapses(s.strip), false);

  s.chrome.storage.local.set({ [HIDDEN_KEY]: '["C"]' });
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B"]);
  assert.strictEqual(sheetsStripCollapses(s.strip), false);
});

/** Give the fake bar the measurements of the real one, 1300px wide. */
function layOutBar(s, { stripWidth, contentWidth, minRight = 0 }) {
  const LEFT = 85;
  const TABLE = 1300;
  const table = s.document.createElement("table");
  const cell = s.document.createElement("td");
  cell.className = "docs-sheet-outer-container";
  const right = s.document.createElement("td");
  s.document.body.appendChild(table);
  table.append(cell, right);
  cell.appendChild(s.strip);
  cell.style.width = `${stripWidth + 10}px`;
  s.strip.style.width = `${stripWidth}px`;
  const cellWidth = () => parseFloat(cell.style.width);
  Object.defineProperties(right, { offsetWidth: { get: () => Math.max(minRight, TABLE - LEFT - cellWidth()) } });
  Object.defineProperties(table, { offsetWidth: { get: () => LEFT + cellWidth() + right.offsetWidth } });
  Object.defineProperties(s.strip, {
    clientWidth: { get: () => parseFloat(s.strip.style.width) },
    scrollWidth: { get: () => Math.max(contentWidth(), parseFloat(s.strip.style.width)) },
  });
  return { cellWidth, tableWidth: () => table.offsetWidth };
}

const TAB_WIDTH = 120;
const shownWidth = (s) => () => s.visibleTabs().length * TAB_WIDTH;

test("Show Hidden widens a strip that Sheets sized for fewer tabs", async () => {
  const s = await openSheets({ hidden: ["B", "C"] });
  const bar = layOutBar(s, { stripWidth: TAB_WIDTH, contentWidth: shownWidth(s) });
  await s.open();
  assert.strictEqual(s.strip.clientWidth, TAB_WIDTH);
  s.$("#showAllTabs").click();
  assert.strictEqual(s.strip.clientWidth, 3 * TAB_WIDTH, "every tab fits");
  assert.strictEqual(bar.cellWidth(), 3 * TAB_WIDTH + 10);
});

test("the strip is never wider than Sheets itself would make it", async () => {
  const tabs = Array.from({ length: 20 }, (_, i) => `T${i}`);
  const s = await openSheets({ tabs, active: "T0", hidden: tabs.slice(1) });
  const bar = layOutBar(s, { stripWidth: TAB_WIDTH, contentWidth: shownWidth(s) });
  await s.open();
  s.$("#showAllTabs").click();
  assert.strictEqual(bar.cellWidth(), 1000, "1300 - 85 on the left - 215 on the right");
  s.$("#undoActionBtn").click();
  s.$("#showAllTabs").click();
  assert.strictEqual(bar.cellWidth(), 1000, "doing it again changes nothing");
});

test("the strip gives way when the cells next to it cannot shrink", async () => {
  const tabs = Array.from({ length: 20 }, (_, i) => `T${i}`);
  const s = await openSheets({ tabs, active: "T0", hidden: tabs.slice(1) });
  const bar = layOutBar(s, { stripWidth: TAB_WIDTH, contentWidth: shownWidth(s), minRight: 400 });
  await s.open();
  s.$("#showAllTabs").click();
  assert.strictEqual(bar.cellWidth(), 815);
  assert.strictEqual(bar.tableWidth(), 1300);
});

// ---- Sheets' own "Hide sheet" ------------------------------------------------------

async function withSheetHiddenBySheets(options = {}) {
  const s = await openSheets({ tabs: ["A", "Native", "B", "C"], ...options });
  s.tabNamed("Native").style.display = "none";
  return s;
}

test("opening the popup does not save sheets hidden by Sheets as our own", async () => {
  const s = await withSheetHiddenBySheets({ hidden: ["B"] });
  await s.open();
  assert.deepStrictEqual(s.hidden(), ["B"]);
  assert.deepStrictEqual(s.rowNames(), ["A", "Native(h)", "B(h)", "C"]);
  assert.match(s.row("Native").title, /Hide sheet/);
  assert.match(s.$("#tabStats").textContent, /Total: 4 \| Hidden: 2 \| Visible: 2/);
});

test("sheets hidden by Sheets that were saved by mistake are dropped again", async () => {
  const s = await withSheetHiddenBySheets({ hidden: ["Native", "B"] });
  await s.open();
  assert.deepStrictEqual(s.hidden(), ["B"]);
});

test("Hide Visible, Show Hidden and Undo leave sheets hidden by Sheets alone", async () => {
  const s = await withSheetHiddenBySheets();
  await s.open();
  s.$("#hideAllTabs").click();
  assert.deepStrictEqual(s.hidden(), ["B", "C"]);
  s.$("#showAllTabs").click();
  assert.deepStrictEqual(s.visibleTabs(), ["A", "B", "C"]);
  assert.deepStrictEqual(s.rowNames(), ["A", "Native(h)", "B", "C"]);
  s.$("#undoActionBtn").click();
  assert.deepStrictEqual(s.visibleTabs(), ["A"]);
  assert.deepStrictEqual(s.hidden(), ["B", "C"]);
  assert.strictEqual(s.tabNamed("Native").style.display, "none");
});

test("hiding a tab in another window does not show sheets hidden by Sheets", async () => {
  for (const open of [false, true]) {
    const s = await withSheetHiddenBySheets();
    if (open) await s.open();
    s.chrome.storage.local.set({ [HIDDEN_KEY]: '["B"]' });
    await wait();
    assert.deepStrictEqual(s.visibleTabs(), ["A", "C"], `popup open: ${open}`);
  }
});

test("one tab stays visible even when the only others are hidden by Sheets", async () => {
  const s = await withSheetHiddenBySheets({ active: null });
  s.chrome.storage.local.set({ [HIDDEN_KEY]: '["A","B","C"]' });
  await wait();
  assert.deepStrictEqual(s.visibleTabs(), ["A"]);
});

test("clicking a sheet hidden by Sheets opens it", async () => {
  const s = await withSheetHiddenBySheets();
  await s.open();
  s.row("Native").click();
  assert.deepStrictEqual(s.clicked, ["Native"]);
});
