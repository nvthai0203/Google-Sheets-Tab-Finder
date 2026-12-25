/**
 * GENERATED FILE — do not edit by hand.
 * Rebuild: npm run build (node scripts/build-content.js)
 * Sources stay under src/; Node tests require those modules directly.
 */
(function (window, document) {
"use strict";

  /* ==== src/content/popup.html ==== */
const POPUP_HTML = "<div id=\"popupHeader\">\n    <input type=\"text\" id=\"searchTabs\" placeholder=\"Search tabs...\">\n    <button id=\"closePopup\" title=\"Close (ESC)\" aria-label=\"Close popup\">❌</button>\n</div>\n\n<div class=\"popup-main-container\">\n    <ul id=\"tabList\"></ul>\n\n    <div id=\"historySection\">\n        <div class=\"history-scrollable\">\n            <div class=\"stats-container\">\n                <div id=\"tabStats\"></div>\n            </div>\n\n            <div class=\"bulk-actions-container\">\n                <div class=\"bulk-actions-buttons\">\n                    <button id=\"hideAllTabs\">Hide Visible</button>\n\n                    <button id=\"showAllTabs\">Show Hidden</button>\n                </div>\n            </div>\n\n            <div class=\"quick-filter-container\" id=\"quickFilterContainer\">\n                <button class=\"quick-filter-btn active\" data-filter=\"all\">All</button>\n                <button class=\"quick-filter-btn\" data-filter=\"visible\">Visible</button>\n                <button class=\"quick-filter-btn\" data-filter=\"hidden\">Hidden</button>\n                <button class=\"quick-filter-btn\" data-filter=\"favorite\">Favorite</button>\n            </div>\n\n            <div id=\"undoBar\" class=\"undo-bar\" aria-live=\"polite\">\n                <span id=\"undoMessage\">Action completed</span>\n                <button id=\"undoActionBtn\" type=\"button\">Undo</button>\n            </div>\n\n            <div class=\"recent-searches-header\">\n                <span class=\"recent-searches-icon\">⌚</span>\n                <h3 class=\"recent-searches-title\">Recent Tabs</h3>\n            </div>\n            <div class=\"recent-searches-divider\"></div>\n            <ul id=\"historyList\"></ul>\n        </div>\n\n        <div class=\"history-sticky-footer\">\n            <div class=\"font-container\">\n                <select id=\"fontSizeMode\" aria-label=\"Font size\">\n                    <option value=\"0.9\">Font: Small (90%)</option>\n                    <option value=\"1\" selected>Font: Default (100%)</option>\n                    <option value=\"1.1\">Font: Medium (110%)</option>\n                    <option value=\"1.2\">Font: Large (120%)</option>\n                    <option value=\"1.3\">Font: XL (130%)</option>\n                </select>\n            </div>\n            <div class=\"theme-container\">\n                <select id=\"themeMode\" aria-label=\"Theme mode\">\n                    <option value=\"auto\">Theme: Auto</option>\n                    <option value=\"light\">Theme: Light</option>\n                    <option value=\"dark\">Theme: Dark</option>\n                </select>\n            </div>\n            <div class=\"sort-container\">\n                <select id=\"sortTabs\" aria-label=\"Sort tabs\">\n                    <option value=\"default\">Default Order</option>\n                    <option value=\"alphabetical\">Alphabetical</option>\n                    <option value=\"color\">By Color</option>\n                    <option value=\"recent\">Recently Used</option>\n                </select>\n            </div>\n            <label class=\"toggle-container\">\n                <span class=\"toggle-label-text\">\n                    Show floating button\n                </span>\n                <span class=\"switch\">\n                    <input type=\"checkbox\" id=\"toggleFloatingBtn\" checked>\n                    <span class=\"slider round\"></span>\n                </span>\n            </label>\n            <div id=\"popupVersion\" class=\"popup-version\" hidden></div>\n        </div>\n    </div>\n</div>";

  /* ==== src/utils/constants.js ==== */
// Constants and Configuration
const CONFIG = {
    // chrome.storage.local keys
    STORAGE_KEYS: {
        HIDDEN_TABS: 'hiddenTabs',
        HISTORY_TABS: 'historyTabs',
        FAVORITE_TABS: 'favoriteTabs',
        BUTTON_VISIBLE: 'floatingButtonVisible',
        POPUP_THEME_MODE: 'popupThemeMode',
        POPUP_FONT_SCALE: 'popupFontScale',
        // Per-spreadsheet "last opened" timestamp, used to prune stale data.
        LAST_SEEN: 'lastSeen'
    },

    // Keys written by older builds. Read once for migration, then removed.
    LEGACY_STORAGE_KEYS: {
        BUTTON_VISIBLE: 'eaglexBtnVisible'
    },

    STORAGE_PREFIX: 'gstf',

    // Set once page localStorage (used by builds before chrome.storage) has
    // been migrated, so later loads never touch docs.google.com localStorage.
    PAGE_STORAGE_MIGRATED_KEY: 'gstf:pageStorageMigrated',

    // Per-spreadsheet data unused for this long is deleted on load.
    SPREADSHEET_DATA_TTL_DAYS: 180,

    FONT_SCALE_OPTIONS: ['0.9', '1', '1.1', '1.2', '1.3'],

    THEME_MODES: ['auto', 'light', 'dark'],

    // History settings
    MAX_HISTORY_ITEMS: 10,

    // Timing
    RETRY_INTERVAL: 300,
    INIT_DELAY: 3000,
    STATS_UPDATE_DEBOUNCE: 200,
    MAX_HIDDEN_APPLY_ATTEMPTS: 40,
    UNDO_TIMEOUT_MS: 5000,

    // Width Sheets leaves free to the right of the tab strip (scroll arrows and
    // status area), measured on the real page.
    TAB_STRIP_RESERVED_PX: 215,

    // Selectors
    SELECTORS: {
        SHEET_TAB: '.docs-sheet-tab',
        TAB_NAME: '.docs-sheet-tab-name',
        TAB_COLOR: '.docs-sheet-tab-color',
        ACTIVE_TAB: '.docs-sheet-active-tab',
        SHEET_BUTTON_BAR: '.docs-sheet-button-bar',
        TAB_STRIP_CELL: '.docs-sheet-outer-container',
        SHEET_MENU_BUTTON: '.docs-sheet-menu-button'
    },

    // Set to "true" on the sheet tabs this extension hides; styled by
    // src/styles/sheet-tabs.css.
    HIDDEN_TAB_ATTRIBUTE: 'data-gstf-hidden',

    // Class names Sheets puts on its own elements.
    CLASSES: {
        ACTIVE_TAB: 'docs-sheet-active-tab',
        SHEET_MENU_BUTTON: 'docs-sheet-menu-button'
    },

    ALL_SHEETS_TOOLTIP_MARKERS: [
        'all sheets',
        'tất cả trang tính',
        'todas las hojas',
        'toutes les feuilles',
        'alle tabellen',
        'todas as planilhas',
        'tutti i fogli',
        'すべてのシート',
        '모든 시트',
        '所有工作表'
    ],

    // Keyboard shortcuts
    SHORTCUTS: {
        OPEN_POPUP: 's',
        CLOSE_POPUP: 'Escape',
        NAVIGATE_DOWN: 'ArrowDown',
        NAVIGATE_UP: 'ArrowUp',
        SELECT: 'Enter'
    },

    // Search scoring
    SEARCH_SCORES: {
        EXACT_MATCH: 100,
        PREFIX_MATCH: 90,
        WORD_MATCH: 85,
        SUBSTRING_MATCH: 75,
        ALL_WORDS_MATCH: 70,
        SUBSEQUENCE_MATCH: 60,
        MAX_PENALTY: 20
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}

  /* ==== src/utils/helpers.js ==== */
// Utility Helper Functions

/**
 * Extract the Google Sheets spreadsheet ID from a URL pathname.
 * Supports /spreadsheets/d/{id}, /spreadsheets/u/0/d/{id},
 * and published URLs /spreadsheets/d/e/{id}/pubhtml.
 * @param {string} [pathname]
 * @returns {string} Spreadsheet ID or empty string
 */
function getSpreadsheetId(pathname = typeof location !== "undefined" ? location.pathname : "") {
    const path = String(pathname);
    const published = path.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/e\/([a-zA-Z0-9-_]+)/);
    if (published) return published[1];

    const match = path.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9-_]+)/);
    if (!match || match[1] === "e") return "";
    return match[1];
}

// Spreadsheet pages that show a document but no editable tab bar.
const NON_EDITOR_PAGES = new Set(["htmlview", "preview", "pubhtml", "pub", "copy", "export"]);

/**
 * Whether the URL is a spreadsheet opened in the Sheets editor, the only page
 * with a sheet tab bar. False for the Sheets home/file list (/spreadsheets/u/0/),
 * published pages (/d/e/{id}/pubhtml) and read-only renders (htmlview, preview).
 * @param {string} [pathname]
 * @returns {boolean}
 */
function isSpreadsheetEditorPage(pathname = typeof location !== "undefined" ? location.pathname : "") {
    const match = String(pathname).match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9-_]+)(?:\/([^/?#]*))?/);
    if (!match || match[1] === "e") return false;
    return !NON_EDITOR_PAGES.has((match[2] || "").toLowerCase());
}

/**
 * Normalize text by converting to lowercase and removing Vietnamese diacritics.
 * Maps đ/Đ to d before stripping combining marks.
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
function normalize(text) {
    return String(text ?? "")
        .toLowerCase()
        .replace(/đ/g, "d")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

/**
 * Debounce function to limit execution frequency
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
function debounce(fn, delay = 200) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

/**
 * Get the container element that holds all sheet tabs
 * @returns {HTMLElement|null} Container element or null
 */
function getTabsContainer() {
    const firstTab = document.querySelector(CONFIG.SELECTORS.SHEET_TAB);
    return firstTab ? firstTab.parentElement : null;
}

function getSheetTabs() {
    return [...document.querySelectorAll(CONFIG.SELECTORS.SHEET_TAB)];
}

function getSheetTabByIndex(index) {
    return getSheetTabs()[Number(index)] || null;
}

function getSheetTabName(tab) {
    return tab?.querySelector(CONFIG.SELECTORS.TAB_NAME)?.textContent?.trim() || "";
}

/**
 * Whether this extension hides a sheet tab in the tab bar.
 * @param {HTMLElement} tab
 * @returns {boolean}
 */
function isExtensionHiddenTabElement(tab) {
    return tab?.getAttribute?.(CONFIG.HIDDEN_TAB_ATTRIBUTE) === "true";
}

/**
 * Whether the sheet is hidden with Sheets' own "Hide sheet". Sheets keeps such a
 * tab in the bar with an inline display:none, and shows it again by itself when
 * the sheet is opened. This extension never sets or clears that style.
 * @param {HTMLElement} tab
 * @returns {boolean}
 */
function isSheetsHiddenTabElement(tab) {
    return tab?.style?.display === "none";
}

function isActiveSheetTab(tab) {
    return Boolean(tab?.classList?.contains(CONFIG.CLASSES.ACTIVE_TAB));
}

/**
 * Hide or show one sheet tab in the tab bar. The active tab always stays
 * visible, or the bar would show no current sheet. It can be in the hidden set
 * when it was opened by link or from Sheets' own menu, or when another window
 * hid it; it stays in the set and is hidden once the user leaves it.
 *
 * Marks the tab instead of setting display:none. Sheets sizes the tab strip by
 * its last tab: with display:none on that tab, the next page load or window
 * resize shrank the strip to 20px and every tab was gone. Sheets also uses
 * display:none for its own hidden sheets, which must be told apart.
 * @param {HTMLElement} tab
 * @param {boolean} hidden
 */
function setSheetTabHidden(tab, hidden) {
    const hide = hidden && !isActiveSheetTab(tab) && !isSheetsHiddenTabElement(tab);
    if (hide === isExtensionHiddenTabElement(tab)) return;
    if (hide) tab.setAttribute(CONFIG.HIDDEN_TAB_ATTRIBUTE, "true");
    else tab.removeAttribute(CONFIG.HIDDEN_TAB_ATTRIBUTE);
}

/**
 * Widen the tab strip when tabs shown again do not fit. Sheets sizes the strip
 * only on load, on a window resize or when its own tabs change, so a strip sized
 * while tabs were hidden stays too narrow for them. Sheets replaces this width
 * the next time it lays out the bar.
 * @returns {boolean} whether the strip was widened
 */
function fitTabStrip() {
    const strip = getTabsContainer();
    const cell = strip?.closest?.(CONFIG.SELECTORS.TAB_STRIP_CELL);
    const table = cell?.closest?.("table");
    if (!table || !cell.parentElement) return false;

    const cellWidth = parseFloat(cell.style.width);
    const stripWidth = parseFloat(strip.style.width);
    const cells = [...cell.parentElement.children];
    const right = cells.slice(cells.indexOf(cell) + 1).reduce((sum, el) => sum + el.offsetWidth, 0);
    const missing = strip.scrollWidth - strip.clientWidth;
    const grow = Math.floor(Math.min(missing, right - CONFIG.TAB_STRIP_RESERVED_PX));
    // Also false when a width is not a number, i.e. Sheets changed its layout.
    if (!(grow > 0 && cellWidth > 0 && stripWidth > 0)) return false;

    const setWidth = (extra) => {
        cell.style.width = `${cellWidth + extra}px`;
        strip.style.width = `${stripWidth + extra}px`;
    };
    const tableWidth = table.offsetWidth;
    setWidth(grow);
    // The cells on the right did not give way: take back what does not fit.
    const overflow = table.offsetWidth - tableWidth;
    if (overflow > 0) setWidth(Math.max(0, grow - overflow));
    return true;
}

/**
 * Stats for hidden tabs. hiddenCount includes sheets hidden with Sheets' own
 * "Hide sheet"; hiddenNames is only what this extension hides.
 * For the latter storage is the source of truth — Sheets may remove display:none tabs from the
 * tab bar, so counting only current DOM nodes under-reports Hidden and breaks
 * the Hidden filter when those rows are missing from the list.
 * @returns {{ totalTabs: number, hiddenCount: number, visibleCount: number, hiddenNames: string[] }}
 */
function getHiddenTabStats() {
    const fromStorage = typeof getHiddenTabs === "function" ? getHiddenTabs() : [];
    const hiddenSet = new Set(fromStorage);
    const tabs = getSheetTabs();
    const domNames = new Set();
    let sheetsHiddenCount = 0;

    tabs.forEach((tab) => {
        const name = getSheetTabName(tab);
        if (!name) return;
        domNames.add(name);
        if (isSheetsHiddenTabElement(tab)) {
            // Not ours, even if stored: versions up to 3.7.0 saved these by mistake.
            sheetsHiddenCount += 1;
            hiddenSet.delete(name);
        } else if (isExtensionHiddenTabElement(tab)) {
            // Recover tabs still visually hidden if storage was briefly empty.
            hiddenSet.add(name);
        }
    });

    const hiddenNames = [...hiddenSet];
    const storageOnly = hiddenNames.filter((name) => !domNames.has(name)).length;
    const hiddenCount = hiddenNames.length + sheetsHiddenCount;
    const totalTabs = tabs.length + storageOnly;
    const visibleCount = Math.max(0, totalTabs - hiddenCount);

    return {
        totalTabs,
        hiddenCount,
        visibleCount,
        hiddenNames
    };
}

/**
 * Count hidden tabs, see getHiddenTabStats.
 * @returns {number} Number of hidden tabs
 */
function getActualHiddenCount() {
    return getHiddenTabStats().hiddenCount;
}

/**
 * Bring storage in line with the tab bar when the popup opens: add tabs this
 * extension still hides there, drop sheets that Sheets itself hides.
 * @returns {string[]} Current hidden tab names after repair
 */
function reconcileHiddenTabsWithDom() {
    if (typeof getHiddenTabs !== "function" || typeof setHiddenTabs !== "function") {
        return [];
    }

    const { hiddenNames } = getHiddenTabStats();
    const fromStorage = getHiddenTabs();
    const same =
        fromStorage.length === hiddenNames.length &&
        fromStorage.every((name) => hiddenNames.includes(name));
    if (!same) {
        setHiddenTabs(hiddenNames);
    }
    return hiddenNames;
}

/**
 * Simulate mouse click events on an element
 * @param {HTMLElement} element - Element to click
 */
function simulateClick(element) {
    element.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        view: window
    }));
    element.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true,
        view: window
    }));
    element.dispatchEvent(new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window
    }));
}

/**
 * Get all sheet tab names from the current spreadsheet
 * @returns {string[]} Array of tab names
 */
function getAllTabNames() {
    return getSheetTabs().map((tab) => getSheetTabName(tab)).filter(Boolean);
}

/**
 * Names that appear on more than one sheet tab, computed in one pass.
 * Sheets normally rejects duplicate names, so this is usually empty; it only
 * guards against a half-rendered tab bar.
 * @param {string[]} [names]
 * @returns {Set<string>}
 */
function getDuplicateTabNames(names = getAllTabNames()) {
    const seen = new Set();
    const duplicates = new Set();
    names.forEach((name) => {
        if (seen.has(name)) duplicates.add(name);
        seen.add(name);
    });
    return duplicates;
}

/**
 * Get the currently active tab name
 * @returns {string|null} Active tab name or null
 */
function getActiveTabName() {
    const activeTab = document.querySelector(
        `${CONFIG.SELECTORS.ACTIVE_TAB} ${CONFIG.SELECTORS.TAB_NAME}`
    );
    return activeTab ? activeTab.textContent.trim() : null;
}

function findSheetTabByName(tabName) {
    const matches = getSheetTabs().filter((tab) => getSheetTabName(tab) === tabName);
    return matches.find((tab) => !isExtensionHiddenTabElement(tab) && !isSheetsHiddenTabElement(tab)) || matches[0] || null;
}

function activateSheetTab(tab, tabName, popup) {
    if (!tab || !tabName) return false;
    if (typeof showTab === "function") showTab(tabName);
    setSheetTabHidden(tab, false);
    simulateClick(tab);
    fitTabStrip();
    if (typeof addToHistory === "function") addToHistory(tabName);
    if (popup && typeof hidePopup === "function") hidePopup(popup);
    return true;
}

let hiddenTabsApplyTimer = null;
let hiddenTabsApplyAttempts = 0;
let hiddenTabsObserver = null;
let watchedTabsContainer = null;
let lastActiveSheetTab = null;

function stopApplyingHiddenTabs() {
    if (hiddenTabsApplyTimer != null) {
        clearInterval(hiddenTabsApplyTimer);
        hiddenTabsApplyTimer = null;
    }
    hiddenTabsApplyAttempts = 0;
}

function stopWatchingSheetTabsForHiddenState() {
    if (hiddenTabsObserver) {
        hiddenTabsObserver.disconnect();
        hiddenTabsObserver = null;
    }
    watchedTabsContainer = null;
}

function getHiddenTabsApplyState() {
    return {
        timerActive: hiddenTabsApplyTimer != null,
        attempts: hiddenTabsApplyAttempts,
        watching: hiddenTabsObserver != null
    };
}

/**
 * If hiddenSet covers every named sheet tab, show one again and drop it from the set.
 * With zero visible tabs the bottom bar looks gone and the user cannot get back
 * without clearing extension storage.
 * Keeps the active tab when Sheets marks one, otherwise the first named tab.
 * By default it is dropped from storage too. Pass persist: false when no user
 * action caused the call: Sheets may have drawn only part of the bar, and a tab
 * that merely came first must not lose its hidden state for good.
 * @param {Set<string>} hiddenSet
 * @param {{ persist?: boolean }} [options]
 * @returns {string|null} Name of the tab kept visible, or null if nothing changed
 */
function keepOneSheetTabVisible(hiddenSet, { persist = true } = {}) {
    // Sheets hidden by Sheets are not in the bar either way.
    const named = getSheetTabs().filter((tab) => getSheetTabName(tab) && !isSheetsHiddenTabElement(tab));
    if (named.length === 0) return null;
    if (named.some((tab) => !hiddenSet.has(getSheetTabName(tab)))) return null;

    const keep = named.find(isActiveSheetTab) || named[0];
    const name = getSheetTabName(keep);
    setSheetTabHidden(keep, false);
    hiddenSet.delete(name);
    if (persist && typeof showTab === "function") showTab(name);
    return name;
}

/**
 * Hide sheet tabs whose names are in storage.
 * Does not force-show other tabs — a temporary empty storage read (e.g. before
 * chrome.storage hydrate) must not show tabs the user already hid.
 * Explicit show paths (Show Hidden, activate) unmark the tabs themselves.
 * The one exception is the active tab, see setSheetTabHidden.
 * @param {{ persist?: boolean }} [options] see keepOneSheetTabVisible
 */
function applyHiddenTabsNow({ persist = true } = {}) {
    const tabs = getSheetTabs();
    if (tabs.length === 0) return false;

    const hiddenTabs = typeof getHiddenTabs === "function" ? getHiddenTabs() : [];
    const hiddenSet = new Set(hiddenTabs);
    keepOneSheetTabVisible(hiddenSet, { persist });
    tabs.forEach((tab) => {
        const name = getSheetTabName(tab);
        if (name && hiddenSet.has(name)) setSheetTabHidden(tab, true);
    });
    // The active tab may just have been shown in a strip sized without it.
    fitTabStrip();
    return true;
}

/**
 * Make every sheet tab match the hidden set: hide names in it, show
 * the rest. Unlike applyHiddenTabsNow this also un-hides, so use it only when
 * the set is known to be complete (e.g. another tab changed storage).
 * Keeps at least one tab visible, without changing storage.
 * @param {Set<string>} hiddenSet
 */
function syncSheetTabsToHiddenSet(hiddenSet) {
    getSheetTabs().forEach((tab) => {
        const name = getSheetTabName(tab);
        if (!name) return;
        setSheetTabHidden(tab, hiddenSet.has(name));
    });
    keepOneSheetTabVisible(hiddenSet, { persist: false });
    fitTabStrip();
}

/**
 * Show every sheet tab this extension hides (used by Show Hidden).
 */
function showAllExtensionHiddenSheetTabs() {
    getSheetTabs().forEach((tab) => setSheetTabHidden(tab, false));
    fitTabStrip();
}

function startWatchingSheetTabsForHiddenState() {
    if (typeof MutationObserver !== "function") return false;

    const container = getTabsContainer();
    if (!container) return false;

    stopWatchingSheetTabsForHiddenState();
    lastActiveSheetTab = getSheetTabs().find(isActiveSheetTab) || null;
    hiddenTabsObserver = new MutationObserver((records) => {
        // Class changes also come from hover; only a new active tab matters.
        const onlyClasses = Boolean(records?.length) && records.every((record) => record.type === "attributes");
        const active = getSheetTabs().find(isActiveSheetTab) || null;
        if (onlyClasses && active === lastActiveSheetTab) return;
        lastActiveSheetTab = active;
        applyHiddenTabsNow({ persist: false });
    });
    hiddenTabsObserver.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class"]
    });
    watchedTabsContainer = container;
    return true;
}

/**
 * Hide tabs again when the tab bar is not the one being watched: Sheets replaced
 * it, or drew it after applyHiddenTabsFromStorage gave up waiting. Cheap enough
 * to call on every page change.
 * @returns {boolean} whether the hidden state was applied to a new tab bar
 */
function ensureHiddenTabsWatched() {
    const container = getTabsContainer();
    if (!container || container === watchedTabsContainer) return false;
    applyHiddenTabsFromStorage();
    return true;
}

function applyHiddenTabsFromStorage() {
    stopApplyingHiddenTabs();

    if (applyHiddenTabsNow({ persist: false })) {
        startWatchingSheetTabsForHiddenState();
        return;
    }

    hiddenTabsApplyTimer = setInterval(() => {
        hiddenTabsApplyAttempts += 1;
        const maxAttempts = CONFIG.MAX_HIDDEN_APPLY_ATTEMPTS || 40;
        if (applyHiddenTabsNow({ persist: false }) || hiddenTabsApplyAttempts >= maxAttempts) {
            stopApplyingHiddenTabs();
            if (getSheetTabs().length > 0) {
                startWatchingSheetTabsForHiddenState();
            }
        }
    }, CONFIG.RETRY_INTERVAL);
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
        stopApplyingHiddenTabs();
        stopWatchingSheetTabsForHiddenState();
    });
}

function isAllSheetsButton(el) {
    if (!el?.classList?.contains(CONFIG.CLASSES.SHEET_MENU_BUTTON)) return false;

    const label = `${el.getAttribute?.("data-tooltip") || ""} ${el.getAttribute?.("aria-label") || ""}`.toLowerCase();
    if ((CONFIG.ALL_SHEETS_TOOLTIP_MARKERS || []).some((marker) => label.includes(marker))) {
        return true;
    }

    const bar = el.closest?.(CONFIG.SELECTORS.SHEET_BUTTON_BAR);
    if (!bar) return false;
    return bar.querySelector(CONFIG.SELECTORS.SHEET_MENU_BUTTON) === el;
}

/**
 * Whether the pressed key means "S" for the shortcut.
 * Latin layouts (QWERTY, AZERTY, Dvorak…) go by event.key, so the shortcut
 * follows the letter printed on the key. Non-Latin layouts (Russian, Greek,
 * Arabic…) report a non-Latin event.key such as "ы"; there the physical
 * S position (event.code "KeyS") is used, as browsers do for Ctrl+S itself.
 */
function isOpenPopupKey(event) {
    const shortcut = CONFIG.SHORTCUTS.OPEN_POPUP;
    const key = String(event?.key || "").toLowerCase();
    if (key === shortcut) return true;
    if (/^[a-z]$/.test(key)) return false;
    return event?.code === `Key${shortcut.toUpperCase()}`;
}

/** Ctrl/Cmd + S with no Shift/Alt, whether or not the key is auto-repeating. */
function isOpenPopupChord(event) {
    return Boolean(
        event &&
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        isOpenPopupKey(event)
    );
}

/**
 * Whether this keydown should toggle the popup. Holding the keys auto-repeats
 * keydown, which would make the popup flicker, so repeats do not count.
 */
function shouldOpenPopupShortcut(event) {
    return isOpenPopupChord(event) && !event.repeat;
}

function getNavigatorPlatform() {
    if (typeof navigator === "undefined") return "";
    // navigator.platform is deprecated; prefer User-Agent Client Hints.
    return navigator.userAgentData?.platform || navigator.platform || "";
}

function getOpenPopupShortcutLabel(platform = getNavigatorPlatform()) {
    return /Mac|iPhone|iPad|iPod/i.test(String(platform)) ? "Cmd + S" : "Ctrl + S";
}

// Export for use in other modules
if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        getSpreadsheetId,
        isSpreadsheetEditorPage,
        normalize,
        debounce,
        getTabsContainer,
        getSheetTabs,
        getSheetTabByIndex,
        getSheetTabName,
        isExtensionHiddenTabElement,
        isSheetsHiddenTabElement,
        fitTabStrip,
        isActiveSheetTab,
        setSheetTabHidden,
        getHiddenTabStats,
        getActualHiddenCount,
        reconcileHiddenTabsWithDom,
        simulateClick,
        getAllTabNames,
        getDuplicateTabNames,
        getActiveTabName,
        findSheetTabByName,
        activateSheetTab,
        stopApplyingHiddenTabs,
        stopWatchingSheetTabsForHiddenState,
        getHiddenTabsApplyState,
        keepOneSheetTabVisible,
        applyHiddenTabsNow,
        syncSheetTabsToHiddenSet,
        showAllExtensionHiddenSheetTabs,
        startWatchingSheetTabsForHiddenState,
        ensureHiddenTabsWatched,
        applyHiddenTabsFromStorage,
        isAllSheetsButton,
        isOpenPopupKey,
        isOpenPopupChord,
        shouldOpenPopupShortcut,
        getNavigatorPlatform,
        getOpenPopupShortcutLabel
    };
}

  /* ==== src/utils/search.js ==== */
// Search Algorithm and Scoring

/**
 * Calculate match score for search query against text
 * @param {string} queryRaw - Search query
 * @param {string} textRaw - Text to match against
 * @returns {number} Match score (0-100)
 */
function scoreMatch(queryRaw, textRaw) {
    const q = normalize(queryRaw);
    const t = normalize(textRaw);

    if (!q) return 0;

    if (q === t) return CONFIG.SEARCH_SCORES.EXACT_MATCH;
    if (t.startsWith(q)) return CONFIG.SEARCH_SCORES.PREFIX_MATCH;

    const words = t.split(/\s+/);
    if (words.some((w) => w === q)) return CONFIG.SEARCH_SCORES.WORD_MATCH;
    if (t.includes(q)) return CONFIG.SEARCH_SCORES.SUBSTRING_MATCH;

    // "2024 report" finds "Report 2024": every word is there, in any order.
    const queryWords = q.split(/\s+/);
    if (queryWords.length > 1 && queryWords.every((w) => t.includes(w))) {
        return CONFIG.SEARCH_SCORES.ALL_WORDS_MATCH;
    }

    let qi = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
        if (t[i] === q[qi]) qi++;
    }

    if (qi === q.length) {
        const penalty = Math.min(
            CONFIG.SEARCH_SCORES.MAX_PENALTY,
            Math.floor((t.length - q.length) / 2)
        );
        return CONFIG.SEARCH_SCORES.SUBSEQUENCE_MATCH - penalty;
    }

    return 0;
}

function isBlankSearchQuery(query) {
    return !normalize(query || "");
}

function passesQuickFilter(li, quickFilter = "all") {
    const isHidden = li.dataset?.isHidden === "true";
    return (
        quickFilter === "all" ||
        (quickFilter === "visible" && !isHidden) ||
        (quickFilter === "hidden" && isHidden) ||
        (quickFilter === "favorite" && li.dataset?.isFavorite === "true")
    );
}

function getListItemTabName(li) {
    return li.dataset?.tabName || li.querySelector?.("strong")?.textContent || "";
}

/**
 * Filter tab list items by query and quick filter.
 * Blank queries (including whitespace) show every item that passes the filter.
 * Non-blank queries are sorted by score descending; equal scores keep the
 * order of `items`, so pass them in the order ties should appear.
 * @param {string} query
 * @param {HTMLElement[]} items
 * @param {{ quickFilter?: string }} [options]
 * @returns {Array<{ li: HTMLElement, score: number }>}
 */
function filterAndSortTabs(query, items, options = {}) {
    const quickFilter = options.quickFilter || "all";
    const blank = isBlankSearchQuery(query);
    const scored = [];

    items.forEach((li) => {
        const tabText = getListItemTabName(li);
        const score = blank ? 0 : scoreMatch(query, tabText);
        if (li.dataset) li.dataset.searchScore = String(score);

        const isHit = (blank || score > 0) && passesQuickFilter(li, quickFilter);
        // "" and not "block": an inline value would override the flex layout in
        // popup.css, and long names would run under the star instead of ending in "…".
        if (li.style) li.style.display = isHit ? "" : "none";
        li.classList?.remove?.("selected-tab");

        if (isHit) {
            scored.push({ li, score });
        }
    });

    if (!blank) {
        scored.sort((a, b) => b.score - a.score);
    }

    return scored;
}

// Export for use in other modules
if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        scoreMatch,
        isBlankSearchQuery,
        passesQuickFilter,
        filterAndSortTabs
    };
}

  /* ==== src/content/storage.js ==== */
// Extension storage.
//
// In the extension, chrome.storage.local is the only store. An in-memory cache
// mirrors it so reads stay synchronous; chrome.storage.onChanged keeps that
// cache current when another Sheets tab writes.
// Page localStorage (docs.google.com) is read once, to migrate data from
// builds older than chrome.storage, and never again after that.
// Node tests run without `chrome`, and there localStorage is the store.
//
// When the extension is updated or reloaded, Chrome keeps the old content
// script running in tabs that are already open, but every chrome.* call then
// throws "Extension context invalidated". Storage calls catch that, switch to
// memory-only mode (the page keeps working, changes are not saved) and tell
// onExtensionContextLost listeners so the popup can ask for a reload.
//
// If reading the saved data fails, the cache is empty but storage is not. Saving
// from that cache would replace real data, so nothing is written until a reload.

const extensionStorageCache = new Map();
const extensionStorageListeners = new Set();
// Values this tab wrote whose onChanged event has not come back yet, per key.
const pendingOwnWrites = new Map();
const REMOVED = Symbol("removed");
let storageChangeListenerAttached = false;
let extensionContextLost = false;
let storageReadFailed = false;
let storageLoading = false;
let storageLoaded = Promise.resolve();
const contextLostListeners = new Set();

function isChromeStorageAvailable() {
    return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

function pageLocalStorage() {
    try {
        return typeof localStorage === "undefined" ? null : localStorage;
    } catch (error) {
        // Access can throw when the page blocks storage.
        return null;
    }
}

function listPageStorageKeys(store = pageLocalStorage()) {
    if (!store) return [];
    const keys = [];
    const length = store.length || 0;
    for (let i = 0; i < length; i += 1) {
        const key = typeof store.key === "function" ? store.key(i) : null;
        if (key) keys.push(key);
    }
    return keys;
}

function listStorageKeys() {
    if (isChromeStorageAvailable()) return [...extensionStorageCache.keys()];
    return listPageStorageKeys();
}

function logStorageError(action, key) {
    const error = typeof chrome !== "undefined" ? chrome.runtime?.lastError : null;
    if (error) {
        console.warn(`Search Tabs: failed to ${action} storage key "${key}":`, error.message || error);
    }
}

function isExtensionContextLost() {
    return extensionContextLost;
}

/** Whether saved data could not be read, so changes are kept in memory only. */
function isStorageReadFailed() {
    return storageReadFailed;
}

/** Whether saved data is still being read: an empty list may not be empty. */
function isStorageLoading() {
    return storageLoading;
}

/** Run a callback once the read started by hydrateExtensionStorage is over. */
function onStorageLoaded(callback) {
    return storageLoaded.then(callback);
}

/**
 * Subscribe to the extension context being lost (extension updated/reloaded
 * while this page stayed open). Fires at most once.
 * @param {() => void} listener
 * @returns {() => void} unsubscribe
 */
function onExtensionContextLost(listener) {
    contextLostListeners.add(listener);
    return () => contextLostListeners.delete(listener);
}

function markExtensionContextLost(error) {
    if (extensionContextLost) return;
    extensionContextLost = true;
    pendingOwnWrites.clear();
    console.warn(
        "Search Tabs: the extension was updated or reloaded. Reload this page to keep saving changes.",
        error?.message || error || ""
    );
    contextLostListeners.forEach((listener) => {
        try {
            listener();
        } catch (listenerError) {
            console.error("Search Tabs: context-lost listener failed:", listenerError);
        }
    });
}

/**
 * Run a chrome.* call. Returns false (and never throws) when the extension
 * context is gone; the caller keeps working from the in-memory cache.
 * @param {string} action
 * @param {string} key
 * @param {() => void} call
 * @returns {boolean} whether the call was made
 */
function callChrome(action, key, call) {
    if (extensionContextLost) return false;
    try {
        call();
        return true;
    } catch (error) {
        if (/context invalidated/i.test(String(error?.message || error))) {
            markExtensionContextLost(error);
        } else {
            console.warn(`Search Tabs: failed to ${action} storage key "${key}":`, error?.message || error);
        }
        return false;
    }
}

function rememberOwnWrite(key, value) {
    if (!pendingOwnWrites.has(key)) pendingOwnWrites.set(key, []);
    pendingOwnWrites.get(key).push(value);
}

function storageGetItem(key) {
    if (isChromeStorageAvailable()) {
        return extensionStorageCache.has(key) ? extensionStorageCache.get(key) : null;
    }
    try {
        return pageLocalStorage()?.getItem(key) ?? null;
    } catch (error) {
        return null;
    }
}

function storageSetItem(key, value) {
    const str = String(value);
    if (isChromeStorageAvailable()) {
        // Skipping no-op writes means every write fires exactly one onChanged
        // event, which is how this tab recognises (and ignores) its own writes.
        if (extensionStorageCache.get(key) === str) return;
        extensionStorageCache.set(key, str);
        const sent = !storageReadFailed && callChrome("write", key, () => {
            chrome.storage.local.set({ [key]: str }, () => logStorageError("write", key));
        });
        // onChanged fires asynchronously, so recording after the call is safe.
        if (sent) rememberOwnWrite(key, str);
        return;
    }
    try {
        pageLocalStorage()?.setItem(key, str);
    } catch (error) {
        console.warn(`Search Tabs: failed to write storage key "${key}":`, error);
    }
}

function storageRemoveItem(key) {
    if (isChromeStorageAvailable()) {
        if (!extensionStorageCache.has(key)) return;
        extensionStorageCache.delete(key);
        const sent = !storageReadFailed && callChrome("remove", key, () => {
            chrome.storage.local.remove(key, () => logStorageError("remove", key));
        });
        if (sent) rememberOwnWrite(key, REMOVED);
        return;
    }
    try {
        pageLocalStorage()?.removeItem(key);
    } catch (error) {
        // Ignore missing or blocked page storage.
    }
}

function toCachedValue(value) {
    if (typeof value === "string") return value;
    // Older builds may have stored arrays directly.
    if (Array.isArray(value)) return JSON.stringify(value);
    return undefined;
}

/**
 * Subscribe to keys changed by another tab (not by this one).
 * @param {(keys: string[]) => void} listener
 * @returns {() => void} unsubscribe
 */
function onExternalStorageChange(listener) {
    extensionStorageListeners.add(listener);
    return () => extensionStorageListeners.delete(listener);
}

/**
 * chrome.storage.onChanged handler. Exported for tests.
 * @param {Record<string, { newValue?: unknown }>} changes
 * @param {string} areaName
 * @returns {string[]} keys that changed in another tab
 */
function handleChromeStorageChanged(changes, areaName) {
    if (areaName !== "local" || !changes) return [];

    const external = [];
    Object.entries(changes).forEach(([key, change]) => {
        const next = "newValue" in (change || {}) ? toCachedValue(change.newValue) : undefined;
        const pending = pendingOwnWrites.get(key);
        if (pending?.length) {
            const expected = pending[0];
            const matches = expected === REMOVED ? next === undefined : expected === next;
            if (matches) {
                pending.shift();
                if (!pending.length) pendingOwnWrites.delete(key);
                return;
            }
            // Another tab wrote in between: our queued echoes are stale.
            pendingOwnWrites.delete(key);
        }

        if (next === undefined) {
            if (!extensionStorageCache.has(key)) return;
            extensionStorageCache.delete(key);
        } else {
            if (extensionStorageCache.get(key) === next) return;
            extensionStorageCache.set(key, next);
        }
        external.push(key);
    });

    if (external.length) {
        extensionStorageListeners.forEach((listener) => {
            try {
                listener(external);
            } catch (error) {
                console.error("Search Tabs: storage change listener failed:", error);
            }
        });
    }
    return external;
}

function attachChromeStorageChangeListener() {
    if (storageChangeListenerAttached || !isChromeStorageAvailable()) return false;
    const onChanged = chrome.storage.onChanged;
    if (!onChanged || typeof onChanged.addListener !== "function") return false;
    storageChangeListenerAttached = callChrome("watch", "*", () => {
        onChanged.addListener(handleChromeStorageChanged);
    });
    return storageChangeListenerAttached;
}

function isStringArrayJson(value) {
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) && parsed.every((item) => typeof item === "string");
    } catch (error) {
        return false;
    }
}

/**
 * Whether a page localStorage entry looks like data an older build wrote.
 * Unprefixed names such as "hiddenTabs" are generic, so their value must also
 * have the shape this extension used; anything else belongs to the page.
 */
function isLegacyPageStorageEntry(key, value) {
    if (value == null) return false;
    if (key.startsWith(`${CONFIG.STORAGE_PREFIX}:`)) return true;

    const keys = CONFIG.STORAGE_KEYS;
    const legacy = CONFIG.LEGACY_STORAGE_KEYS;
    switch (key) {
        case keys.HIDDEN_TABS:
        case keys.HISTORY_TABS:
        case keys.FAVORITE_TABS:
            return isStringArrayJson(value);
        case legacy.BUTTON_VISIBLE:
            return value === "true" || value === "false";
        case keys.POPUP_THEME_MODE:
            return CONFIG.THEME_MODES.includes(value);
        case keys.POPUP_FONT_SCALE:
            return CONFIG.FONT_SCALE_OPTIONS.includes(value);
        default:
            return false;
    }
}

/**
 * Move this extension's entries out of page localStorage into chrome.storage.
 * Runs once per browser profile; the marker key stops later loads from
 * touching docs.google.com localStorage at all.
 */
function migratePageLocalStorage() {
    if (!isChromeStorageAvailable()) return false;
    if (extensionStorageCache.has(CONFIG.PAGE_STORAGE_MIGRATED_KEY)) return false;

    const store = pageLocalStorage();
    listPageStorageKeys(store).forEach((key) => {
        let value = null;
        try {
            value = store.getItem(key);
        } catch (error) {
            return;
        }
        if (!isLegacyPageStorageEntry(key, value)) return;
        if (!extensionStorageCache.has(key)) {
            storageSetItem(key, value);
        }
        try {
            store.removeItem(key);
        } catch (error) {
            // Ignore.
        }
    });

    storageSetItem(CONFIG.PAGE_STORAGE_MIGRATED_KEY, "true");
    return true;
}

/**
 * Rename the floating-button preference from its old key.
 */
function migrateLegacyButtonVisibleKey() {
    const legacyKey = CONFIG.LEGACY_STORAGE_KEYS.BUTTON_VISIBLE;
    const legacy = storageGetItem(legacyKey);
    if (legacy == null) return false;
    if (storageGetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE) == null) {
        storageSetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE, legacy);
    }
    storageRemoveItem(legacyKey);
    return true;
}

/**
 * Parse "gstf:{baseKey}:{spreadsheetId}".
 * @returns {{ baseKey: string, spreadsheetId: string } | null}
 */
function parseScopedKey(key) {
    const parts = String(key).split(":");
    if (parts.length !== 3 || parts[0] !== CONFIG.STORAGE_PREFIX || !parts[2]) return null;
    return { baseKey: parts[1], spreadsheetId: parts[2] };
}

/**
 * Record that the current spreadsheet was opened.
 */
function touchSpreadsheetLastSeen(now = Date.now(), spreadsheetId = getSpreadsheetId()) {
    if (!spreadsheetId) return false;
    storageSetItem(scopedStorageKey(CONFIG.STORAGE_KEYS.LAST_SEEN, spreadsheetId), String(now));
    return true;
}

/**
 * Delete per-spreadsheet data for spreadsheets not opened within the TTL.
 * Spreadsheets with data but no timestamp (written before timestamps existed)
 * are stamped now, so they expire one TTL from today if never opened again.
 * @returns {string[]} spreadsheet ids whose data was removed
 */
function pruneStaleSpreadsheetData(now = Date.now()) {
    const ttlMs = (CONFIG.SPREADSHEET_DATA_TTL_DAYS || 180) * 24 * 60 * 60 * 1000;
    const lastSeenBase = CONFIG.STORAGE_KEYS.LAST_SEEN;
    const keysById = new Map();

    listStorageKeys().forEach((key) => {
        const parsed = parseScopedKey(key);
        if (!parsed) return;
        if (!keysById.has(parsed.spreadsheetId)) keysById.set(parsed.spreadsheetId, []);
        keysById.get(parsed.spreadsheetId).push(key);
    });

    const removed = [];
    keysById.forEach((keys, spreadsheetId) => {
        const lastSeenKey = scopedStorageKey(lastSeenBase, spreadsheetId);
        const lastSeen = Number(storageGetItem(lastSeenKey));
        if (!Number.isFinite(lastSeen) || lastSeen <= 0) {
            storageSetItem(lastSeenKey, String(now));
            return;
        }
        if (now - lastSeen > ttlMs) {
            keys.forEach((key) => storageRemoveItem(key));
            removed.push(spreadsheetId);
        }
    });
    return removed;
}

function finishHydrate() {
    migratePageLocalStorage();
    migrateLegacyButtonVisibleKey();
    touchSpreadsheetLastSeen();
    pruneStaleSpreadsheetData();
}

function hydrateExtensionStorage() {
    if (!isChromeStorageAvailable()) {
        finishHydrate();
        return Promise.resolve();
    }

    attachChromeStorageChangeListener();
    storageLoading = true;
    storageLoaded = new Promise((resolve) => {
        const finish = () => {
            storageLoading = false;
            resolve();
        };
        const asked = callChrome("read", "*", () => {
            chrome.storage.local.get(null, (items) => {
                if (chrome.runtime?.lastError || !items) {
                    logStorageError("read", "*");
                    // No migration or pruning either: both decide by what is stored.
                    storageReadFailed = true;
                    finish();
                    return;
                }
                Object.entries(items).forEach(([key, value]) => {
                    const cached = toCachedValue(value);
                    // Do not clobber a value this tab already wrote before hydrate.
                    if (cached !== undefined && !extensionStorageCache.has(key)) {
                        extensionStorageCache.set(key, cached);
                    }
                });
                finishHydrate();
                finish();
            });
        });
        // Context already gone: run with defaults rather than never booting.
        if (!asked) {
            storageReadFailed = true;
            finish();
        }
    });
    return storageLoaded;
}

function scopedStorageKey(baseKey, spreadsheetId = getSpreadsheetId()) {
    return spreadsheetId ? `${CONFIG.STORAGE_PREFIX}:${baseKey}:${spreadsheetId}` : baseKey;
}

function hasAnyScopedKey(baseKey) {
    const prefix = `${CONFIG.STORAGE_PREFIX}:${baseKey}:`;
    return listStorageKeys().some((key) => key.startsWith(prefix));
}

function readJsonArray(key) {
    try {
        const raw = storageGetItem(key);
        if (raw == null) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch (error) {
        console.warn(`Search Tabs: failed to parse storage key "${key}":`, error);
        return null;
    }
}

function getScopedTabNames(baseKey) {
    const scopedKey = scopedStorageKey(baseKey);
    const scopedRaw = storageGetItem(scopedKey);
    if (scopedRaw != null) {
        return readJsonArray(scopedKey) || [];
    }

    if (!getSpreadsheetId() || hasAnyScopedKey(baseKey)) {
        return [];
    }

    const legacy = readJsonArray(baseKey);
    if (!legacy) return [];

    storageSetItem(scopedKey, JSON.stringify(legacy));
    storageRemoveItem(baseKey);
    return legacy;
}

function setScopedTabNames(baseKey, tabs) {
    storageSetItem(scopedStorageKey(baseKey), JSON.stringify(tabs));
    storageRemoveItem(baseKey);
}

/**
 * Get hidden tabs from storage
 * @returns {string[]} Array of hidden tab names
 */
function getHiddenTabs() {
    return getScopedTabNames(CONFIG.STORAGE_KEYS.HIDDEN_TABS);
}

/**
 * Save hidden tabs to storage
 * @param {string[]} tabs - Array of tab names to hide
 */
function setHiddenTabs(tabs) {
    setScopedTabNames(CONFIG.STORAGE_KEYS.HIDDEN_TABS, tabs);
}

/**
 * Remove a tab from hidden list
 * @param {string} tabName - Tab name to show
 */
function showTab(tabName) {
    const hidden = getHiddenTabs();
    if (!hidden.includes(tabName)) return;
    setHiddenTabs(hidden.filter((name) => name !== tabName));
}

/**
 * Get history tabs from storage
 * @returns {string[]} Array of recent tab names
 */
function getHistoryTabs() {
    return getScopedTabNames(CONFIG.STORAGE_KEYS.HISTORY_TABS);
}

/**
 * Add a tab to history (most recent first, max 10 items)
 * @param {string} tabName - Tab name to add to history
 */
function addToHistory(tabName) {
    let history = getHistoryTabs();

    history = history.filter((name) => name !== tabName);
    history.unshift(tabName);

    if (history.length > CONFIG.MAX_HISTORY_ITEMS) {
        history = history.slice(0, CONFIG.MAX_HISTORY_ITEMS);
    }

    setScopedTabNames(CONFIG.STORAGE_KEYS.HISTORY_TABS, history);
}

/**
 * Get favorite tabs from storage
 * @returns {string[]} Array of favorite tab names
 */
function getFavoriteTabs() {
    return getScopedTabNames(CONFIG.STORAGE_KEYS.FAVORITE_TABS);
}

/**
 * Add a tab to the favorites, or remove it if it is one.
 * @param {string} tabName
 * @returns {boolean} Whether the tab is a favorite now
 */
function toggleFavoriteTab(tabName) {
    const favorites = getFavoriteTabs();
    const isFavorite = !favorites.includes(tabName);
    setScopedTabNames(
        CONFIG.STORAGE_KEYS.FAVORITE_TABS,
        isFavorite ? [...favorites, tabName] : favorites.filter((name) => name !== tabName)
    );
    return isFavorite;
}

/**
 * Get button visibility preference
 * @returns {boolean} True if button should be visible
 */
function isButtonVisible() {
    const stored = storageGetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE)
        ?? storageGetItem(CONFIG.LEGACY_STORAGE_KEYS.BUTTON_VISIBLE);
    return stored !== "false";
}

/**
 * Set button visibility preference
 * @param {boolean} visible - Whether button should be visible
 */
function setButtonVisible(visible) {
    storageSetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE, String(visible));
    storageRemoveItem(CONFIG.LEGACY_STORAGE_KEYS.BUTTON_VISIBLE);
}

function getThemeMode() {
    const raw = storageGetItem(CONFIG.STORAGE_KEYS.POPUP_THEME_MODE) || "auto";
    return CONFIG.THEME_MODES.includes(raw) ? raw : "auto";
}

function setThemeMode(mode) {
    if (!CONFIG.THEME_MODES.includes(mode)) return false;
    storageSetItem(CONFIG.STORAGE_KEYS.POPUP_THEME_MODE, mode);
    return true;
}

function getPopupFontScale() {
    const raw = storageGetItem(CONFIG.STORAGE_KEYS.POPUP_FONT_SCALE) || "1";
    return CONFIG.FONT_SCALE_OPTIONS.includes(raw) ? raw : "1";
}

function setPopupFontScale(scale) {
    const value = String(scale);
    if (!CONFIG.FONT_SCALE_OPTIONS.includes(value)) return false;
    storageSetItem(CONFIG.STORAGE_KEYS.POPUP_FONT_SCALE, value);
    return true;
}

// Export for use in other modules
if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        scopedStorageKey,
        parseScopedKey,
        readJsonArray,
        getScopedTabNames,
        setScopedTabNames,
        hasAnyScopedKey,
        storageGetItem,
        storageSetItem,
        storageRemoveItem,
        hydrateExtensionStorage,
        handleChromeStorageChanged,
        onExternalStorageChange,
        isExtensionContextLost,
        isStorageReadFailed,
        isStorageLoading,
        onStorageLoaded,
        onExtensionContextLost,
        isLegacyPageStorageEntry,
        migratePageLocalStorage,
        migrateLegacyButtonVisibleKey,
        touchSpreadsheetLastSeen,
        pruneStaleSpreadsheetData,
        getHiddenTabs,
        setHiddenTabs,
        showTab,
        getHistoryTabs,
        addToHistory,
        getFavoriteTabs,
        toggleFavoriteTab,
        isButtonVisible,
        setButtonVisible,
        getThemeMode,
        setThemeMode,
        getPopupFontScale,
        setPopupFontScale
    };
}

  /* ==== src/content/popup-ui.js ==== */
// Popup shell: create element, toggle visibility, theme/font

let popupSelectedIndex = 0;
let allSheetsObserver = null;
let allSheetsBindScheduled = null;
let openWhenStorageLoads = false;

function applyPopupTheme(popup, mode = getThemeMode()) {
  if (!popup) return;
  if (mode === "auto") {
    popup.removeAttribute("data-theme");
  } else {
    popup.setAttribute("data-theme", mode);
  }

  const themeModeSelect = popup.querySelector("#themeMode");
  if (themeModeSelect) {
    themeModeSelect.value = mode;
  }
}

function applyPopupFontScale(popup, scale = getPopupFontScale()) {
  if (!popup) return;
  popup.style.setProperty("--ui-font-scale", scale);

  const fontSizeSelect = popup.querySelector("#fontSizeMode");
  if (fontSizeSelect) {
    fontSizeSelect.value = scale;
  }
}

function getExtensionVersion() {
  try {
    return chrome?.runtime?.getManifest?.().version || "";
  } catch (error) {
    return "";
  }
}

function applyPopupVersion(popup, version = getExtensionVersion()) {
  const versionEl = popup?.querySelector("#popupVersion");
  if (!versionEl || !version) return false;
  versionEl.textContent = `v${version}`;
  versionEl.hidden = false;
  versionEl.setAttribute("title", `Search Tabs ${version}`);
  return true;
}

/**
 * Whether the popup is showing or about to. populatePopupContent shows it from
 * a timer; until that runs, a second press must close it, not open it again.
 */
function isPopupOpen(popup) {
  return Boolean(popup) && (popup.style.display === "block" || popup._openTimer != null);
}

function hidePopup(popup) {
  if (popup) {
    popup.style.display = "none";
    clearTimeout(popup._openTimer);
    popup._openTimer = null;
    if (typeof stopWatchingTabsForPopup === "function") stopWatchingTabsForPopup(popup);
  }
}

function showPopup(popup) {
  if (popup) popup.style.display = "block";
}

function getSheetTabPopup() {
  return document.getElementById("sheetTabPopup");
}

function createSheetTabPopup() {
  const popup = document.createElement("div");
  popup.id = "sheetTabPopup";
  popup.dataset.ready = "false";
  isolatePopupEvents(popup);
  document.body.appendChild(popup);
  return popup;
}

// Sheets handles shortcuts on the document: without this, one pressed in the
// search box (Ctrl+F, for example) would act on the spreadsheet.
const POPUP_ISOLATED_EVENTS = ["keydown", "keypress", "keyup", "cut", "copy", "paste"];

/**
 * Keep keyboard and clipboard events inside the popup. The browser's default
 * action (typing, undo in the search box, paste) still happens. Our own
 * shortcuts are handled here because the document never sees these events.
 */
function isolatePopupEvents(popup) {
  POPUP_ISOLATED_EVENTS.forEach((type) => {
    popup.addEventListener(type, (event) => {
      event.stopPropagation();
      if (type !== "keydown") return;
      if (closePopupOnEscape(popup, event)) return;
      if (typeof onOpenPopupShortcut === "function") onOpenPopupShortcut(event);
    });
  });
}

/**
 * Close the open popup on Escape, unless Escape cancels an IME composition.
 * @returns {boolean} true if the popup was closed
 */
function closePopupOnEscape(popup, event) {
  if (event?.key !== CONFIG.SHORTCUTS.CLOSE_POPUP || !isPopupOpen(popup)) return false;
  if (typeof isImeKeyEvent === "function" && isImeKeyEvent(event)) return false;
  hidePopup(popup);
  return true;
}

/**
 * Popup markup. scripts/build-content.js inlines src/content/popup.html into
 * the bundle as POPUP_HTML, so no web-accessible resource or fetch is needed
 * (a web-accessible file would let any docs.google.com page detect the
 * extension). Node tests set global.POPUP_HTML themselves.
 * @returns {string}
 */
function getPopupHtml() {
  return typeof POPUP_HTML === "string" ? POPUP_HTML : "";
}

function loadPopupHtml(popup) {
  return Promise.resolve(getPopupHtml())
    .then((html) => {
      if (!html) throw new Error("Popup markup is missing from the bundle");
      popup.innerHTML = html;
      popup.dataset.ready = "true";
      popup.dataset.quickFilter = popup.dataset.quickFilter || "all";
      applyPopupTheme(popup);
      applyPopupFontScale(popup);
      applyPopupVersion(popup);
      bindPopupHandlers(popup);
      populatePopupContent(popup);
    });
}

/**
 * While saved data is still being read, remember the press and open the popup
 * once it is there. Opened earlier, the popup would show empty lists, and a star
 * or a tab switch would save over the favorites and history. A second press
 * cancels, as it would close an open popup.
 * @returns {boolean} true if the press was handled here
 */
function deferToggleUntilStorageLoads() {
  if (typeof isStorageLoading !== "function" || !isStorageLoading()) return false;
  openWhenStorageLoads = !openWhenStorageLoads;
  if (openWhenStorageLoads) {
    onStorageLoaded(() => {
      if (!openWhenStorageLoads) return;
      openWhenStorageLoads = false;
      toggleSheetTabsPopup();
    });
  }
  return true;
}

function toggleSheetTabsPopup() {
  if (deferToggleUntilStorageLoads()) return false;

  let popup = getSheetTabPopup();

  if (!popup) {
    popup = createSheetTabPopup();
    loadPopupHtml(popup).catch((error) => {
      console.error("Search Tabs: failed to load the popup:", error);
    });

    // For presses while focus is outside the popup.
    document.addEventListener("keydown", (e) => closePopupOnEscape(popup, e));
    document.addEventListener("mousedown", (e) => closePopupOnOutsidePress(popup, e), true);

    return true;
  }

  if (popup.dataset.ready !== "true") {
    console.warn("Search Tabs: the popup is still loading.");
    return false;
  }

  if (isPopupOpen(popup)) {
    hidePopup(popup);
    return false;
  }

  applyPopupTheme(popup);
  applyPopupFontScale(popup);
  bindFloatingButtonToggle(popup);
  populatePopupContent(popup);
  return true;
}

/**
 * Whether a press lands on something that toggles the popup itself. Those
 * handlers toggle on their own; closing here first would reopen it at once.
 * Shift/Alt + All Sheets opens Sheets' native menu, so that one counts as outside.
 */
function isPopupTriggerTarget(target, event) {
  if (!target || typeof target.closest !== "function") return false;
  if (target.closest("#openSheetPopup")) return true;
  if (event?.shiftKey || event?.altKey) return false;
  const menuButton = target.closest(CONFIG.SELECTORS.SHEET_MENU_BUTTON);
  return Boolean(menuButton) && isAllSheetsButton(menuButton);
}

/**
 * Close the open popup when the user presses anywhere outside it.
 * @returns {boolean} true if the popup was closed
 */
function closePopupOnOutsidePress(popup, event) {
  if (!popup || popup.style.display !== "block") return false;
  if (event && event.button != null && event.button !== 0) return false;
  const target = event?.target;
  if (!target || (typeof popup.contains === "function" && popup.contains(target))) return false;
  if (isPopupTriggerTarget(target, event)) return false;
  hidePopup(popup);
  return true;
}

const ALL_SHEETS_FOCUS_HOLD_MS = 500;
// A second press this soon is a double click and does not close the popup again.
const ALL_SHEETS_CLICK_SUPPRESS_MS = 500;
let searchFocusHoldCleanup = function stopSearchFocusHold() {};

function suppressSheetChromeEvent(event) {
  event.preventDefault();
  event.stopPropagation();
  if (typeof event.stopImmediatePropagation === "function") {
    event.stopImmediatePropagation();
  }
}

function focusSearchInputElement(input) {
  if (!input || typeof input.focus !== "function") return false;
  try {
    input.focus({ preventScroll: true });
  } catch (error) {
    input.focus();
  }
  return true;
}

// Sheets opens its sheet menu and then restores editor focus after the All Sheets
// click. That runs later than populatePopupContent's focus(), so the search box
// loses the caret. Hold focus briefly and reclaim it when it lands outside the popup.
function holdSearchInputFocus(popup, durationMs = ALL_SHEETS_FOCUS_HOLD_MS) {
  if (typeof searchFocusHoldCleanup === "function") searchFocusHoldCleanup();
  if (!popup || typeof document === "undefined") {
    searchFocusHoldCleanup = function stopSearchFocusHold() {};
    return searchFocusHoldCleanup;
  }

  const until = Date.now() + durationMs;
  let attempts = 0;
  let pending = false;
  let sawOpen = popup.style?.display === "block";
  const maxAttempts = 8;
  let interval = null;
  let deadlineTimer = null;

  const cleanup = () => {
    if (typeof document.removeEventListener === "function") {
      document.removeEventListener("focusin", onFocusIn, true);
    }
    if (interval != null) clearInterval(interval);
    interval = null;
    if (deadlineTimer != null) clearTimeout(deadlineTimer);
    deadlineTimer = null;
    if (searchFocusHoldCleanup === cleanup) {
      searchFocusHoldCleanup = function stopSearchFocusHold() {};
    }
  };

  const reclaim = () => {
    if (Date.now() > until || attempts >= maxAttempts) {
      cleanup();
      return;
    }
    const display = popup.style?.display;
    if (display === "block") sawOpen = true;
    if (display === "none") {
      if (sawOpen) cleanup();
      return;
    }
    if (display !== "block") return;
    const input = popup.querySelector?.("#searchTabs");
    if (!input) return;
    const active = document.activeElement;
    if (active && typeof popup.contains === "function" && popup.contains(active)) return;
    attempts += 1;
    focusSearchInputElement(input);
  };

  const scheduleReclaim = () => {
    if (pending || attempts >= maxAttempts || Date.now() > until) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      reclaim();
    }, 0);
  };

  function onFocusIn(event) {
    if (Date.now() > until) {
      cleanup();
      return;
    }
    if (popup.style?.display !== "block") return;
    const target = event?.target;
    if (target && typeof popup.contains === "function" && popup.contains(target)) return;
    scheduleReclaim();
  }

  if (typeof document.addEventListener === "function") {
    document.addEventListener("focusin", onFocusIn, true);
  }
  interval = setInterval(reclaim, 50);
  deadlineTimer = setTimeout(cleanup, durationMs + 30);
  searchFocusHoldCleanup = cleanup;
  return cleanup;
}

function bindAllSheetsButton(btn) {
  if (!btn || btn.dataset.popupBound === "true") return false;

  // One press arrives as pointerdown, mousedown and, on release, click. Only the
  // first of them toggles. The click can come any time later (a long press, or a
  // page busy drawing the list), so the press is remembered, not timed.
  let openedAt = 0;
  let press = null; // type of the last press event whose click is still to come

  const onChromeEvent = (event) => {
    if (!event || (event.button != null && event.button !== 0)) return;
    // Shift/Alt + click falls through to Sheets' native All Sheets menu, which
    // is still needed to unhide sheets hidden with Sheets' own "Hide sheet".
    if (event.shiftKey || event.altKey) return;
    // Capture phase runs before Sheets' own button listeners, so the native
    // sheet menu never opens and never takes the caret.
    suppressSheetChromeEvent(event);

    const sameGesture = Date.now() - openedAt < ALL_SHEETS_CLICK_SUPPRESS_MS;
    const isPrimaryPress = event.type === "pointerdown" || event.type === "mousedown";
    if (isPrimaryPress) {
      const continuesPress = event.type === "mousedown" && press === "pointerdown";
      press = event.type;
      if (continuesPress || sameGesture) return;
      openedAt = Date.now();
      if (toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
      return;
    }

    // Enter/Space synthesizes a click with detail 0 and no preceding press.
    if (event.type !== "click") return;
    const mouseClick = (event.detail || 0) > 0;
    const endsPress = mouseClick && (press !== null || sameGesture);
    press = null;
    if (!endsPress && toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
  };

  ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
    btn.addEventListener(type, onChromeEvent, true);
  });
  btn.dataset.popupBound = "true";
  return true;
}

function cancelScheduledAllSheetsBind() {
  if (allSheetsBindScheduled == null) return;
  if (allSheetsBindScheduled.type === "raf" && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(allSheetsBindScheduled.id);
  } else {
    clearTimeout(allSheetsBindScheduled.id);
  }
  allSheetsBindScheduled = null;
}

function stopAllSheetsObserver() {
  allSheetsObserver?.disconnect();
  allSheetsObserver = null;
  cancelScheduledAllSheetsBind();
}

function bindAllSheetsButtonsNow() {
  let bound = 0;
  document.querySelectorAll(CONFIG.SELECTORS.SHEET_MENU_BUTTON).forEach((btn) => {
    if (isAllSheetsButton(btn) && bindAllSheetsButton(btn)) bound += 1;
  });
  return bound;
}

/**
 * After Sheets changes the page, hook a new All Sheets button and hide tabs in a
 * new tab bar. Runs at most once per frame, however many mutation batches Sheets
 * produces in between.
 */
function scheduleAllSheetsBind() {
  if (allSheetsBindScheduled != null) return false;
  const run = () => {
    allSheetsBindScheduled = null;
    bindAllSheetsButtonsNow();
    if (typeof ensureHiddenTabsWatched === "function") ensureHiddenTabsWatched();
  };
  allSheetsBindScheduled = typeof requestAnimationFrame === "function"
    ? { type: "raf", id: requestAnimationFrame(run) }
    : { type: "timeout", id: setTimeout(run, 16) };
  return true;
}

/**
 * Bind the All Sheets button now and whenever Sheets re-renders it.
 * The observer stays for the whole session (Sheets can rebuild the tab bar at
 * any time, e.g. on resize); the per-frame throttle keeps it cheap.
 */
function attachPopupTriggerToAllSheetsButton() {
  if (typeof document === "undefined" || !document.body) return;

  stopAllSheetsObserver();
  bindAllSheetsButtonsNow();

  allSheetsObserver = new MutationObserver(scheduleAllSheetsBind);
  allSheetsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyPopupTheme,
    applyPopupFontScale,
    getExtensionVersion,
    applyPopupVersion,
    isPopupOpen,
    hidePopup,
    showPopup,
    isolatePopupEvents,
    closePopupOnEscape,
    getSheetTabPopup,
    createSheetTabPopup,
    getPopupHtml,
    loadPopupHtml,
    isPopupTriggerTarget,
    closePopupOnOutsidePress,
    toggleSheetTabsPopup,
    bindAllSheetsButton,
    holdSearchInputFocus,
    stopHoldingSearchInputFocus: () => searchFocusHoldCleanup(),
    stopAllSheetsObserver,
    scheduleAllSheetsBind,
    bindAllSheetsButtonsNow,
    attachPopupTriggerToAllSheetsButton
  };
}

  /* ==== src/content/popup-events.js ==== */
// Popup event bindings: settings, search, filters, keyboard nav

function bindPopupHandlers(popup) {
  bindPopupSettings(popup);
  bindSearchHandlers(popup);
  bindQuickFilters(popup);
}

function bindFloatingButtonToggle(popup) {
  const toggleBtn = popup?.querySelector("#toggleFloatingBtn");
  if (!toggleBtn) return false;

  const syncToggle = () => {
    const devBtn = document.getElementById("openSheetPopup");
    toggleBtn.checked = devBtn ? devBtn.style.display !== "none" : isButtonVisible();
  };

  if (!toggleBtn.dataset.bound) {
    toggleBtn.dataset.bound = "true";
    toggleBtn.addEventListener("change", function () {
      const devBtn = document.getElementById("openSheetPopup");
      if (devBtn) {
        devBtn.style.display = this.checked ? "block" : "none";
      }
      setButtonVisible(this.checked);
    });
  }

  syncToggle();
  return true;
}

function bindPopupSettings(popup) {
  const themeModeSelect = popup.querySelector("#themeMode");
  if (themeModeSelect && !themeModeSelect.dataset.bound) {
    themeModeSelect.dataset.bound = "true";
    themeModeSelect.value = getThemeMode();
    themeModeSelect.addEventListener("change", () => {
      const mode = themeModeSelect.value;
      setThemeMode(mode);
      applyPopupTheme(popup, mode);
    });
  }

  const fontSizeSelect = popup.querySelector("#fontSizeMode");
  if (fontSizeSelect && !fontSizeSelect.dataset.bound) {
    fontSizeSelect.dataset.bound = "true";
    fontSizeSelect.value = getPopupFontScale();
    fontSizeSelect.addEventListener("change", () => {
      const scale = fontSizeSelect.value;
      setPopupFontScale(scale);
      applyPopupFontScale(popup, scale);
    });
  }

  bindFloatingButtonToggle(popup);

  const closeBtn = document.getElementById("closePopup");
  if (closeBtn && !closeBtn.dataset.bound) {
    closeBtn.dataset.bound = "true";
    closeBtn.addEventListener("click", () => hidePopup(popup));
  }
}

/**
 * Row that keyboard focus (selected-tab) starts on.
 * With a search query, the best match (row 0), so Enter opens it.
 * Without one, the real Sheets active tab when it is listed, so the list does
 * not look like it has a second "active" row. The exception: when favorites are
 * pinned on top and the active tab is not one, start on the first favorite, or
 * scrolling down to the active tab would push the favorites out of view.
 * @param {HTMLElement[]} ordered rows in display order
 * @param {string} query
 * @returns {number}
 */
function getInitialSelectedIndex(ordered, query) {
  if (!isBlankSearchQuery(query)) return 0;
  const activeIndex = ordered.findIndex((li) => li.classList?.contains?.("active-tab-item"));
  if (activeIndex < 0) return 0;
  const isFavorite = (li) => li.dataset?.isFavorite === "true";
  return isFavorite(ordered[0]) && !isFavorite(ordered[activeIndex]) ? 0 : activeIndex;
}

/** What to say when no row is listed; empty when the empty list explains itself. */
function getEmptyListMessage(query, quickFilter) {
  if (!isBlankSearchQuery(query)) return "🔍 No sheet matches your search";
  if (quickFilter === "favorite") return "No favorites yet. Point at a tab and click its star.";
  return "";
}

/**
 * Whether a keydown belongs to an IME composition (Vietnamese, Japanese,
 * Chinese… input methods). Enter there commits the typed text; it must not
 * also open a tab. keyCode 229 covers browsers that fire keydown before
 * setting isComposing.
 */
function isImeKeyEvent(event) {
  return Boolean(event && (event.isComposing || event.keyCode === 229));
}

function refreshTabListView(popup) {
  const searchInput = popup.querySelector("#searchTabs");
  const tabListEl = popup.querySelector("#tabList");
  if (!tabListEl) return [];

  const q = searchInput?.value || "";
  const currentQuickFilter = popup.dataset.quickFilter || "all";
  const items = [...tabListEl.querySelectorAll("li")].filter((li) => li.id !== "tabNotFound");
  // Sort before scoring: the DOM order is left over from the previous query, so
  // equally good matches would otherwise depend on what was typed before.
  const sorted = pinFavoriteItems(sortTabItems(items, popup.querySelector("#sortTabs")?.value || "default"));
  const ordered = filterAndSortTabs(q, sorted, { quickFilter: currentQuickFilter }).map((hit) => hit.li);

  ordered.forEach((li) => tabListEl.appendChild(li));

  let notFound = document.getElementById("tabNotFound");
  const emptyMessage = ordered.length === 0 ? getEmptyListMessage(q, currentQuickFilter) : "";
  if (emptyMessage) {
    if (!notFound) {
      notFound = document.createElement("li");
      notFound.id = "tabNotFound";
      notFound.style.textAlign = "center";
      notFound.style.padding = "20px";
      notFound.style.color = "#888";
      notFound.style.fontSize = "18px";
      tabListEl.appendChild(notFound);
    }
    notFound.textContent = emptyMessage;
  } else if (notFound) {
    notFound.remove();
  }

  popupSelectedIndex = getInitialSelectedIndex(ordered, q);
  if (ordered.length > 0) {
    ordered.forEach((li) => li.classList.remove("selected-tab"));
    const focused = ordered[popupSelectedIndex];
    focused.classList.add("selected-tab");
    focused.scrollIntoView?.({ block: "nearest" });
  }

  return ordered;
}

function bindSearchHandlers(popup) {
  const searchInput = popup.querySelector("#searchTabs");
  if (!searchInput || searchInput.dataset.bound) return;

  searchInput.dataset.bound = "true";

  searchInput.addEventListener("input", () => {
    refreshTabListView(popup);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (isImeKeyEvent(e)) return;

    const visibleItems = [
      ...document.querySelectorAll("#sheetTabPopup #tabList li"),
    ].filter((li) => li.style.display !== "none" && li.id !== "tabNotFound");

    if (!visibleItems.length) return;

    if (e.key === CONFIG.SHORTCUTS.NAVIGATE_DOWN) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.classList.remove("selected-tab");
      popupSelectedIndex = (popupSelectedIndex + 1) % visibleItems.length;
      visibleItems[popupSelectedIndex]?.classList.add("selected-tab");
      visibleItems[popupSelectedIndex]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === CONFIG.SHORTCUTS.NAVIGATE_UP) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.classList.remove("selected-tab");
      popupSelectedIndex =
        popupSelectedIndex === 0
          ? visibleItems.length - 1
          : popupSelectedIndex - 1;
      visibleItems[popupSelectedIndex]?.classList.add("selected-tab");
      visibleItems[popupSelectedIndex]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === CONFIG.SHORTCUTS.SELECT) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.click();
    }
  });
}

function bindQuickFilters(popup) {
  const quickFilterButtons = popup.querySelectorAll(".quick-filter-btn");
  if (!quickFilterButtons.length || popup.dataset.filtersBound) return;

  popup.dataset.filtersBound = "true";

  quickFilterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter || "all";
      popup.dataset.quickFilter = filter;
      quickFilterButtons.forEach((btn) =>
        btn.classList.toggle("active", btn === button)
      );
      refreshTabListView(popup);
    });
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    bindPopupHandlers,
    bindFloatingButtonToggle,
    bindPopupSettings,
    getInitialSelectedIndex,
    isImeKeyEvent,
    refreshTabListView,
    bindSearchHandlers,
    bindQuickFilters
  };
}

  /* ==== src/content/popup-content.js ==== */
// Popup content: history, tab list, sort, bulk hide/show

function getListItemName(li) {
  return li?.dataset?.tabName || li?.querySelector("strong")?.textContent?.trim() || "";
}

function findListItemByTabIndex(index) {
  return document.querySelector(`#tabList li[data-tab-index="${index}"]`);
}

function findListItemByTabName(tabName) {
  return [...document.querySelectorAll("#tabList li")].find(
    (item) => getListItemName(item) === tabName
  );
}

function updateListItemHiddenState(li, isHidden) {
  if (!li) return;
  li.dataset.isHidden = isHidden ? "true" : "false";
  const st = li.querySelector("strong");
  if (st) {
    st.style.color = isHidden ? "var(--ui-text-muted)" : "var(--ui-text)";
  }
}

function syncTabListFromHiddenSet(hiddenSet, searchInput, updateStats) {
  getSheetTabs().forEach((tab, index) => {
    const name = getSheetTabName(tab);
    if (!name) return;
    setSheetTabHidden(tab, hiddenSet.has(name));
    const li = findListItemByTabIndex(index) || findListItemByTabName(name);
    updateListItemHiddenState(li, hiddenSet.has(name) || isSheetsHiddenTabElement(tab));
  });

  const keptName = typeof keepOneSheetTabVisible === "function"
    ? keepOneSheetTabVisible(hiddenSet)
    : null;
  if (keptName) {
    getSheetTabs().forEach((tab, index) => {
      if (getSheetTabName(tab) !== keptName) return;
      updateListItemHiddenState(findListItemByTabIndex(index) || findListItemByTabName(keptName), false);
    });
  }
  fitTabStrip();

  const popup = getSheetTabPopup?.() || searchInput?.closest("#sheetTabPopup");
  syncMissingTabRows(popup, hiddenSet, updateStats);
  if (popup && typeof refreshTabListView === "function") {
    refreshTabListView(popup);
  } else {
    searchInput?.dispatchEvent(new Event("input"));
  }
  updateStats?.();
}

/**
 * Rebuild the rows for names that are hidden in storage but have no tab in the
 * bar (the sheet was renamed, deleted or hidden by Sheets). They exist only
 * while the name is in the hidden set.
 */
function syncMissingTabRows(popup, hiddenSet, updateStats) {
  const tabList = popup?.querySelector?.("#tabList");
  if (!tabList) return;

  tabList.querySelectorAll("li").forEach((li) => {
    if (li.dataset.missingFromBar === "true") li.remove();
  });
  const inBar = new Set(getAllTabNames());
  const firstIndex = getSheetTabs().length;
  [...hiddenSet]
    .filter((name) => name && !inBar.has(name))
    .forEach((tabText, offset) => {
      appendTabListItem(popup, tabList, updateStats, {
        tabText,
        index: firstIndex + offset,
        isHidden: true,
        missingFromBar: true
      });
    });
}

function renderHistoryList(popup, historyList) {
  if (!historyList) return;

  historyList.replaceChildren();
  const historyTabs = getHistoryTabs();

  historyTabs.forEach((tabName, index) => {
    const li = document.createElement("li");
    li.classList.add("history-item");

    const content = document.createElement("div");
    content.className = "history-item-content";

    const rank = document.createElement("span");
    rank.className = "history-rank";
    rank.textContent = String(index + 1);

    const name = document.createElement("span");
    name.className = "history-tab-name";
    name.textContent = tabName;

    content.append(rank, name);
    li.appendChild(content);
    li.title = `Click to switch to "${tabName}"`;

    li.addEventListener("click", () => {
      const elTab = findSheetTabByName(tabName);
      if (elTab) {
        activateSheetTab(elTab, tabName, popup);
      } else {
        showPopupNotice(popup, `"${tabName}" is not in this spreadsheet anymore.`);
      }
    });

    historyList.appendChild(li);
  });
}

/**
 * Show a short message in the popup's undo bar (no Undo button).
 * Falls back to the console before the bar is wired up.
 */
function showPopupNotice(popup, message) {
  if (typeof popup?._showNotice === "function") {
    popup._showNotice(message);
    return true;
  }
  console.warn(`Search Tabs: ${message}`);
  return false;
}

const CONTEXT_LOST_NOTICE = "Search Tabs was updated. Reload this page to save your changes.";
const READ_FAILED_NOTICE = "Your saved tabs could not be loaded. Reload this page; changes are not saved until then.";

/**
 * After an extension update the old content script keeps running but can no
 * longer save; after a failed read it must not. Tell the user while the popup
 * is open.
 * @returns {boolean} whether a notice was shown
 */
function showContextLostNoticeIfNeeded(popup) {
  if (typeof isExtensionContextLost === "function" && isExtensionContextLost()) {
    return showPopupNotice(popup, CONTEXT_LOST_NOTICE);
  }
  if (typeof isStorageReadFailed === "function" && isStorageReadFailed()) {
    return showPopupNotice(popup, READ_FAILED_NOTICE);
  }
  return false;
}

/**
 * Parse a computed CSS colour ("rgb(r, g, b)" / "rgba(r, g, b, a)").
 * @returns {{ hue: number, saturation: number, lightness: number } | null}
 *   null when the tab has no colour (missing indicator or fully transparent).
 */
function parseTabColor(color) {
  const match = String(color || "").match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i);
  if (!match) return null;
  const alphaRaw = match[4];
  const alpha = alphaRaw == null
    ? 1
    : alphaRaw.endsWith("%") ? parseFloat(alphaRaw) / 100 : parseFloat(alphaRaw);
  if (alpha === 0) return null;

  const [r, g, b] = [match[1], match[2], match[3]].map((v) => Number(v) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { hue: 0, saturation: 0, lightness };

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  return { hue, saturation, lightness };
}

/**
 * Order for "By Color": coloured tabs by hue (greys after the rainbow, then
 * by lightness), tabs without a colour last, ties by name.
 */
function compareTabColors(colorA, colorB) {
  const a = parseTabColor(colorA);
  const b = parseTabColor(colorB);
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  const greyA = a.saturation < 0.08;
  const greyB = b.saturation < 0.08;
  if (greyA !== greyB) return greyA ? 1 : -1;
  if (!greyA && Math.round(a.hue) !== Math.round(b.hue)) return a.hue - b.hue;
  return a.lightness - b.lightness;
}

function sortTabItems(items, sortType = "default") {
  const list = [...items];

  switch (sortType) {
    case "alphabetical":
      return list.sort((a, b) =>
        getListItemName(a).toLowerCase().localeCompare(getListItemName(b).toLowerCase())
      );

    case "color":
      return list.sort((a, b) => {
        const colorA = a.dataset?.tabColor || a.querySelector("span")?.style.color || "";
        const colorB = b.dataset?.tabColor || b.querySelector("span")?.style.color || "";
        return compareTabColors(colorA, colorB) ||
          getListItemName(a).toLowerCase().localeCompare(getListItemName(b).toLowerCase());
      });

    case "recent": {
      const recentTabs = getHistoryTabs();
      return list.sort((a, b) => {
        const textA = getListItemName(a);
        const textB = getListItemName(b);
        const indexA = recentTabs.indexOf(textA);
        const indexB = recentTabs.indexOf(textB);

        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return textA.localeCompare(textB);
      });
    }

    case "default":
    default:
      return list.sort((a, b) => {
        const indexA = Number(a.dataset?.tabIndex);
        const indexB = Number(b.dataset?.tabIndex);
        if (Number.isFinite(indexA) && Number.isFinite(indexB)) {
          return indexA - indexB;
        }
        const originalOrder = getAllTabNames();
        return originalOrder.indexOf(getListItemName(a)) - originalOrder.indexOf(getListItemName(b));
      });
  }
}

/** Favorites first; the order inside each group stays as it was. */
function pinFavoriteItems(items) {
  const isFavorite = (li) => li.dataset?.isFavorite === "true";
  return [...items.filter(isFavorite), ...items.filter((li) => !isFavorite(li))];
}

function bindSortHandler(popup) {
  const sortSelect = popup.querySelector("#sortTabs");
  if (!sortSelect || sortSelect.dataset.bound) return;

  sortSelect.dataset.bound = "true";
  sortSelect.addEventListener("change", () => {
    refreshTabListView(popup);
  });
}

function ensureBulkActions(popup, searchInput) {
  if (popup._updateStats) return popup._updateStats;

  const hideAllBtn = popup.querySelector("#hideAllTabs");
  const showAllBtn = popup.querySelector("#showAllTabs");
  const undoBar = popup.querySelector("#undoBar");
  const undoMessage = popup.querySelector("#undoMessage");
  const undoActionBtn = popup.querySelector("#undoActionBtn");

  if (!hideAllBtn) return () => {};

  let lastUndoHiddenTabs = null;
  let undoTimer = null;

  const updateStats = () => {
    const { totalTabs, hiddenCount, visibleCount } =
      typeof getHiddenTabStats === "function"
        ? getHiddenTabStats()
        : {
            totalTabs: getSheetTabs().length,
            hiddenCount: getActualHiddenCount(),
            visibleCount: getSheetTabs().length - getActualHiddenCount()
          };
    const statsEl = popup.querySelector("#tabStats");
    if (statsEl) {
      statsEl.textContent = `Total: ${totalTabs} | Hidden: ${hiddenCount} | Visible: ${visibleCount}`;
    }
  };

  const restoreHiddenTabs = (hiddenTabsSnapshot) => {
    const hiddenSet = new Set(hiddenTabsSnapshot || []);
    setHiddenTabs([...hiddenSet]);
    syncTabListFromHiddenSet(hiddenSet, searchInput, updateStats);
  };

  const showUndo = (message, hiddenTabsSnapshot, options = {}) => {
    if (!undoBar || !undoMessage || !undoActionBtn) return;
    const allowUndo = options.allowUndo !== false;
    lastUndoHiddenTabs = allowUndo ? [...(hiddenTabsSnapshot || [])] : null;
    undoMessage.textContent = message;
    undoActionBtn.hidden = !allowUndo;
    undoBar.classList.add("show");
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      undoBar.classList.remove("show");
      lastUndoHiddenTabs = null;
    }, CONFIG.UNDO_TIMEOUT_MS);
  };

  popup._showNotice = (message) => showUndo(message, null, { allowUndo: false });

  undoActionBtn?.addEventListener("click", () => {
    if (!lastUndoHiddenTabs) return;
    restoreHiddenTabs(lastUndoHiddenTabs);
    undoBar?.classList.remove("show");
    lastUndoHiddenTabs = null;
    clearTimeout(undoTimer);
  });

  const setQuickFilter = (filter) => {
    popup.dataset.quickFilter = filter;
    popup.querySelectorAll(".quick-filter-btn").forEach((btn) => {
      btn.classList.toggle("active", (btn.dataset.filter || "all") === filter);
    });
  };

  hideAllBtn.addEventListener("click", () => {
    const activeName = getActiveTabName();
    if (!activeName) {
      showUndo("Could not detect the active sheet. Nothing was hidden.", null, { allowUndo: false });
      return;
    }

    const previousHiddenTabs = getHiddenTabs();

    const visibleLis = [...document.querySelectorAll("#tabList li")].filter(
      (li) => li.style.display !== "none" && li.id !== "tabNotFound"
    );

    const currentHidden = new Set(getHiddenTabs());
    currentHidden.delete(activeName);

    visibleLis.forEach((li) => {
      const name = getListItemName(li);
      // A row without a tab is hidden already, or no longer exists. A sheet
      // hidden with Sheets' own "Hide sheet" is not ours to remember.
      if (!name || li.dataset.missingFromBar === "true" || li.dataset.hiddenBySheets === "true") return;

      if (name === activeName) {
        updateListItemHiddenState(li, false);
        return;
      }

      currentHidden.add(name);
      updateListItemHiddenState(li, true);
    });

    setHiddenTabs([...currentHidden]);
    applyHiddenTabsNow();
    showUndo("Hidden visible tabs.", previousHiddenTabs);

    // Keep the list readable after bulk hide (Visible filter would go empty).
    if ((popup.dataset.quickFilter || "all") === "visible") {
      setQuickFilter("all");
    }

    refreshTabListView(popup);
    updateStats();
  });

  showAllBtn.addEventListener("click", () => {
    const previousHiddenTabs = getHiddenTabs();
    setHiddenTabs([]);

    document.querySelectorAll("#tabList li").forEach((li) => {
      if (li.dataset.hiddenBySheets !== "true") updateListItemHiddenState(li, false);
    });

    showAllExtensionHiddenSheetTabs();
    syncMissingTabRows(popup, new Set(), updateStats);

    showUndo("Shown all hidden tabs.", previousHiddenTabs);

    // Hidden filter would show an empty list after everything is unhidden.
    if ((popup.dataset.quickFilter || "all") === "hidden") {
      setQuickFilter("all");
    }

    refreshTabListView(popup);
    updateStats();
  });

  updateStats();
  popup._updateStats = updateStats;
  return updateStats;
}

/** What the rows show about the tab bar: names in order, sheets hidden by Sheets, the active tab. */
function getTabBarSignature() {
  return JSON.stringify([
    getAllTabNames(),
    getSheetTabs().filter(isSheetsHiddenTabElement).map(getSheetTabName),
    getActiveTabName(),
  ]);
}

function stopWatchingTabsForPopup(popup) {
  popup._tabsObserver?.disconnect();
  popup._tabsObserver = null;
}

/**
 * While the popup is open, rebuild its list when a tab is added, removed,
 * renamed, moved, activated or hidden by Sheets (e.g. by a collaborator).
 */
function watchTabsForPopup(popup, updateStats) {
  stopWatchingTabsForPopup(popup);
  // Sheets can replace the tab strip itself, so watch the bar around it.
  const strip = getTabsContainer();
  const target = strip?.closest?.(CONFIG.SELECTORS.SHEET_BUTTON_BAR) || strip?.parentElement || strip;
  if (!target || typeof MutationObserver !== "function") return false;

  let signature = getTabBarSignature();
  const refresh = debounce(() => {
    if (!popup._tabsObserver) return;
    const next = getTabBarSignature();
    if (next === signature) return;
    signature = next;
    rebuildTabList(popup, updateStats);
  }, CONFIG.STATS_UPDATE_DEBOUNCE);

  popup._tabsObserver = new MutationObserver(refresh);
  popup._tabsObserver.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style"]
  });
  return true;
}

/** Re-render the rows, keeping the query, the selected row and the scroll position. */
function rebuildTabList(popup, updateStats) {
  refreshKeepingPlace(popup, (tabList) => {
    tabList.replaceChildren();
    renderTabList(popup, tabList, popup.querySelector("#searchTabs"), updateStats);
  });
  updateStats?.();
}

/**
 * Change the rows, then filter and sort them again without moving the selection
 * or the scroll position.
 * @param {(tabList: HTMLElement) => void} change
 */
function refreshKeepingPlace(popup, change) {
  const tabList = popup.querySelector("#tabList");
  if (!tabList) return;

  const rows = [...tabList.querySelectorAll("li")];
  const selectedName = getListItemName(rows.find((li) => li.classList.contains("selected-tab")));
  const scrollTop = tabList.scrollTop;

  change(tabList);
  const ordered = refreshTabListView(popup);

  const index = ordered.findIndex((li) => getListItemName(li) === selectedName);
  if (index >= 0) {
    ordered.forEach((li) => li.classList.remove("selected-tab"));
    ordered[index].classList.add("selected-tab");
    popupSelectedIndex = index;
  }
  tabList.scrollTop = scrollTop;
}

function setRowFavorite(li, isFavorite) {
  li.dataset.isFavorite = isFavorite ? "true" : "false";
  const star = li.querySelector(".favorite-btn");
  if (!star) return;
  star.textContent = isFavorite ? "★" : "☆";
  star.title = isFavorite ? "Remove from favorites" : "Add to favorites";
  star.setAttribute("aria-label", `${star.title}: ${getListItemName(li)}`);
  star.setAttribute("aria-pressed", String(isFavorite));
}

/** Make the stars match storage and move favorites to the top. */
function syncFavoriteRows(popup) {
  const favorites = new Set(getFavoriteTabs());
  refreshKeepingPlace(popup, (tabList) => {
    tabList.querySelectorAll(".tab-item").forEach((li) => {
      setRowFavorite(li, favorites.has(getListItemName(li)));
    });
  });
}

function createFavoriteButton(popup, tabText) {
  const star = document.createElement("button");
  star.type = "button";
  star.className = "favorite-btn";
  star.addEventListener("click", (event) => {
    // The row's own click would open the tab.
    event.stopPropagation();
    toggleFavoriteTab(tabText);
    syncFavoriteRows(popup);
    // Moving the row drops focus to the page, where typing would edit cells.
    popup.querySelector("#searchTabs")?.focus();
  });
  return star;
}

/**
 * The sheet tab a row stands for now. Sheets may have replaced the element the
 * row was built from, and clicking a detached element does nothing.
 */
function resolveRowTab(tab, tabText) {
  const attached = tab && tab.isConnected !== false ? tab : null;
  if (attached && getSheetTabName(attached) === tabText) return attached;
  return findSheetTabByName(tabText) || attached;
}

function appendTabListItem(popup, tabList, updateStats, options) {
  const {
    tab = null,
    tabText,
    index,
    isHidden = false,
    isActive = false,
    color = "",
    missingFromBar = false,
    hiddenBySheets = false,
    isDuplicate = false,
    isFavorite = false
  } = options;

  const li = document.createElement("li");
  const textColor = isHidden ? "var(--ui-text-muted)" : "var(--ui-text)";

  if (isDuplicate) {
    li.style.borderLeft = "3px solid #ff9800";
    li.title = `${tabText} ⚠️ Duplicate name detected`;
  } else if (missingFromBar) {
    li.title = `${tabText} (hidden — not in tab bar)`;
  } else if (hiddenBySheets) {
    li.title = `${tabText} (hidden with Google Sheets' "Hide sheet")`;
  } else {
    li.title = tabText;
  }

  const colorDot = document.createElement("span");
  colorDot.className = "tab-color-dot";
  // Tabs without a colour get no dot; the empty span keeps the names aligned.
  if (parseTabColor(color)) {
    colorDot.textContent = "●";
    colorDot.style.color = color;
  }

  const nameEl = document.createElement("strong");
  nameEl.className = "tab-name";
  nameEl.textContent = tabText;
  nameEl.style.color = textColor;

  li.append(colorDot, nameEl);
  li.classList.add("tab-item");
  li.dataset.isHidden = isHidden ? "true" : "false";
  li.dataset.tabName = tabText;
  li.dataset.tabIndex = String(index);
  li.dataset.tabColor = color;
  if (hiddenBySheets) li.dataset.hiddenBySheets = "true";
  if (missingFromBar) {
    li.dataset.missingFromBar = "true";
  } else {
    li.appendChild(createFavoriteButton(popup, tabText));
    setRowFavorite(li, isFavorite);
  }

  li.addEventListener("click", () => {
    const elTab = resolveRowTab(tab, tabText);
    if (elTab) {
      activateSheetTab(elTab, getSheetTabName(elTab) || tabText, popup);
      return;
    }

    // No such tab in the bar: forget the hidden name, and the row with it.
    showTab(tabText);
    li.remove();
    showPopupNotice(popup, `"${tabText}" is not in the tab bar. Removed it from the list.`);
    refreshTabListView(popup);
    updateStats?.();
  });

  if (isActive) {
    li.classList.add("active-tab-item");
    li.style.fontWeight = "bold";
  }

  tabList.appendChild(li);
  return li;
}

function renderTabList(popup, tabList, searchInput, updateStats) {
  const hiddenTabs = typeof reconcileHiddenTabsWithDom === "function"
    ? reconcileHiddenTabsWithDom()
    : getHiddenTabs();
  const hiddenSet = new Set(hiddenTabs);
  applyHiddenTabsFromStorage();

  const favorites = new Set(getFavoriteTabs());
  const renderedNames = new Set();
  const sheetTabs = getSheetTabs();
  // One pass over the names instead of re-scanning the tab bar per row.
  const duplicateNames = getDuplicateTabNames(sheetTabs.map((tab) => getSheetTabName(tab)).filter(Boolean));

  sheetTabs.forEach((tab, index) => {
    const tabText = getSheetTabName(tab);
    if (!tabText) return;
    const colorIndicator = tab.querySelector(CONFIG.SELECTORS.TAB_COLOR);

    renderedNames.add(tabText);
    let color = "";
    if (colorIndicator) {
      color = window.getComputedStyle(colorIndicator).backgroundColor;
    }

    appendTabListItem(popup, tabList, updateStats, {
      tab,
      tabText,
      index,
      isHidden: hiddenSet.has(tabText) || isSheetsHiddenTabElement(tab),
      hiddenBySheets: isSheetsHiddenTabElement(tab),
      isActive: tab.classList.contains(CONFIG.CLASSES.ACTIVE_TAB),
      isDuplicate: duplicateNames.has(tabText),
      isFavorite: favorites.has(tabText),
      color
    });
  });

  // Tabs still in storage but removed from the bar must appear for Hidden filter/stats.
  hiddenTabs.forEach((tabText) => {
    if (!tabText || renderedNames.has(tabText)) return;
    appendTabListItem(popup, tabList, updateStats, {
      tabText,
      index: sheetTabs.length + renderedNames.size,
      isHidden: true,
      missingFromBar: true
    });
    renderedNames.add(tabText);
  });
}

function populatePopupContent(popup) {
  const tabList = popup.querySelector("ul");
  const searchInput = popup.querySelector("#searchTabs");

  if (!tabList || !searchInput) {
    console.error("Search Tabs: popup elements not found.");
    return;
  }

  tabList.innerHTML = "";

  const historyList = popup.querySelector("#historyList");
  renderHistoryList(popup, historyList);
  tabList.style.display = "block";

  bindSortHandler(popup);
  bindFloatingButtonToggle(popup);

  clearTimeout(popup._openTimer);
  popup._openTimer = setTimeout(() => {
    popup._openTimer = null;
    const updateStats = ensureBulkActions(popup, searchInput);
    renderTabList(popup, tabList, searchInput, updateStats);

    showPopup(popup);
    searchInput.value = "";
    refreshTabListView(popup);
    updateStats();
    showContextLostNoticeIfNeeded(popup);
    watchTabsForPopup(popup, updateStats);
    searchInput.focus();
  }, 0);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    findListItemByTabIndex,
    findListItemByTabName,
    updateListItemHiddenState,
    syncTabListFromHiddenSet,
    syncMissingTabRows,
    renderHistoryList,
    showPopupNotice,
    showContextLostNoticeIfNeeded,
    parseTabColor,
    compareTabColors,
    sortTabItems,
    pinFavoriteItems,
    syncFavoriteRows,
    bindSortHandler,
    ensureBulkActions,
    resolveRowTab,
    appendTabListItem,
    watchTabsForPopup,
    stopWatchingTabsForPopup,
    rebuildTabList,
    renderTabList,
    populatePopupContent
  };
}

  /* ==== src/content/main.js ==== */
// Extension entry point: floating button, shortcuts, init

function applyFloatingButtonVisibility(button) {
  if (!button || !button.style) return button;
  button.style.display = isButtonVisible() ? "block" : "none";
  return button;
}

/**
 * The manifest matches every docs.google.com/spreadsheets/* URL, including the
 * Sheets home page and published/read-only views, which have no tab bar.
 * The UI (button, shortcut, All Sheets hook) runs only in the editor.
 */
function isExtensionUiPage() {
  return typeof isSpreadsheetEditorPage !== "function" || isSpreadsheetEditorPage();
}

function addPopupButton() {
  if (typeof document === "undefined" || !document.body) return null;
  if (!isExtensionUiPage()) return null;
  const existing = document.getElementById("openSheetPopup");
  if (existing) {
    existing.textContent = `All Tabs (${getOpenPopupShortcutLabel()})`;
    // Re-apply after chrome.storage hydrate: an early boot may have created
    // the button with the default visible state before preference was loaded.
    return applyFloatingButtonVisibility(existing);
  }

  const button = document.createElement("button");
  button.id = "openSheetPopup";
  button.textContent = `All Tabs (${getOpenPopupShortcutLabel()})`;
  applyFloatingButtonVisibility(button);
  button.addEventListener("click", toggleSheetTabsPopup);
  document.body.appendChild(button);
  return button;
}

function onOpenPopupShortcut(event) {
  // Elsewhere (e.g. Sheets home) leave Ctrl/Cmd+S to the page and browser.
  if (!isExtensionUiPage()) return false;
  if (!isOpenPopupChord(event)) return false;
  // Also swallow auto-repeats, or Chrome's "Save page" dialog would open.
  event.preventDefault();
  if (!shouldOpenPopupShortcut(event)) return false;
  toggleSheetTabsPopup();
  return true;
}

document.addEventListener("keydown", onOpenPopupShortcut);

/**
 * Another Sheets tab changed storage: bring this tab in line with it.
 * @param {string[]} keys
 */
function onStorageChangedInOtherTab(keys) {
  if (!Array.isArray(keys) || keys.length === 0) return;

  const hiddenKey = scopedStorageKey(CONFIG.STORAGE_KEYS.HIDDEN_TABS);
  if (keys.includes(hiddenKey)) {
    const hiddenSet = new Set(getHiddenTabs());
    const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
    if (popup && popup.dataset?.ready === "true" && popup.style.display === "block") {
      syncTabListFromHiddenSet(hiddenSet, popup.querySelector("#searchTabs"), popup._updateStats);
    } else {
      syncSheetTabsToHiddenSet(hiddenSet);
    }
  }

  if (keys.includes(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE)) {
    addPopupButton();
  }

  const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
  if (popup && popup.dataset?.ready === "true") {
    if (keys.includes(scopedStorageKey(CONFIG.STORAGE_KEYS.FAVORITE_TABS)) && isPopupOpen(popup)) {
      syncFavoriteRows(popup);
    }
    if (keys.includes(CONFIG.STORAGE_KEYS.POPUP_THEME_MODE)) applyPopupTheme(popup);
    if (keys.includes(CONFIG.STORAGE_KEYS.POPUP_FONT_SCALE)) applyPopupFontScale(popup);
    if (keys.includes(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE)) bindFloatingButtonToggle(popup);
  }
}

if (typeof onExternalStorageChange === "function") {
  onExternalStorageChange(onStorageChangedInOtherTab);
}

function onContextLost() {
  const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
  if (popup && popup.dataset?.ready === "true" && popup.style.display === "block") {
    showContextLostNoticeIfNeeded(popup);
  }
}

if (typeof onExtensionContextLost === "function") {
  onExtensionContextLost(onContextLost);
}

function bootExtensionUi() {
  addPopupButton();
}

function bootExtensionAfterSheetsReady() {
  if (!isExtensionUiPage()) return;
  addPopupButton();
  applyHiddenTabsFromStorage();
  attachPopupTriggerToAllSheetsButton();
}

if (typeof hydrateExtensionStorage === "function") {
  hydrateExtensionStorage()
    .then(() => {
      bootExtensionUi();
      // Re-apply after cache is ready so early empty reads cannot skip hides.
      if (typeof applyHiddenTabsFromStorage === "function") {
        applyHiddenTabsFromStorage();
      }
    })
    .catch(bootExtensionUi);
} else {
  bootExtensionUi();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootExtensionUi, { once: true });
  } else {
    bootExtensionUi();
  }
}

function scheduleBootAfterSheetsReady() {
  setTimeout(bootExtensionAfterSheetsReady, CONFIG.INIT_DELAY);
}

// Chrome injects content scripts at document_idle, which can be after
// window.onload. Waiting for "load" then would never bind the All Sheets hook.
if (typeof document !== "undefined" && document.readyState === "complete") {
  scheduleBootAfterSheetsReady();
} else {
  window.addEventListener("load", scheduleBootAfterSheetsReady, { once: true });
}

window.addEventListener("pagehide", () => {
  if (typeof stopAllSheetsObserver === "function") stopAllSheetsObserver();
});

// Coming back from the back/forward cache: pagehide stopped the observers.
window.addEventListener("pageshow", (event) => {
  if (event && event.persisted) bootExtensionAfterSheetsReady();
});

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyFloatingButtonVisibility,
    addPopupButton,
    isExtensionUiPage,
    onOpenPopupShortcut,
    onStorageChangedInOtherTab,
    bootExtensionUi,
    bootExtensionAfterSheetsReady
  };
}
})(window, document);
