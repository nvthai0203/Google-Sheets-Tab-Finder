/**
 * GENERATED FILE — do not edit by hand.
 * Rebuild: node scripts/build-content.js
 * Sources stay under src/; Node tests require those modules directly.
 */
(function (window, document) {
"use strict";

  /* ==== src/utils/constants.js ==== */
// Constants and Configuration
const CONFIG = {
    // LocalStorage keys
    STORAGE_KEYS: {
        HIDDEN_TABS: 'hiddenTabs',
        HISTORY_TABS: 'historyTabs',
        BUTTON_VISIBLE: 'eaglexBtnVisible',
        POPUP_THEME_MODE: 'popupThemeMode',
        POPUP_FONT_SCALE: 'popupFontScale'
    },

    STORAGE_PREFIX: 'gstf',

    FONT_SCALE_OPTIONS: ['0.9', '1', '1.1', '1.2', '1.3'],

    THEME_MODES: ['auto', 'light', 'dark'],

    // History settings
    MAX_HISTORY_ITEMS: 10,

    // Timing
    RETRY_INTERVAL: 300,
    INIT_DELAY: 3000,
    STATS_UPDATE_DEBOUNCE: 200,
    MAX_HIDDEN_APPLY_ATTEMPTS: 40,
    ALL_SHEETS_OBSERVE_MS: 60000,

    // Z-Index layers
    Z_INDEX: {
        POPUP: 100000,
        BUTTON: 99999,
        HEADER: 1000
    },

    // Selectors
    SELECTORS: {
        SHEET_TAB: '.docs-sheet-tab',
        TAB_NAME: '.docs-sheet-tab-name',
        TAB_COLOR: '.docs-sheet-tab-color',
        ACTIVE_TAB: '.docs-sheet-active-tab',
        SHEET_BUTTON_BAR: '.docs-sheet-button-bar',
        ALL_SHEETS_BTN: '.docs-sheet-button-bar .docs-sheet-menu-button, .docs-sheet-menu-button',
        CONTEXT_MENU: '.goog-menu'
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
 * Whether this extension has set a sheet tab to display:none.
 * Ignores Sheets-owned aria-hidden.
 * @param {HTMLElement} tab
 * @returns {boolean}
 */
function isExtensionHiddenTabElement(tab) {
    return Boolean(tab) && tab.style.display === "none";
}

/**
 * Stats for extension-hidden tabs.
 * Storage is the source of truth — Sheets may remove display:none tabs from the
 * tab bar, so counting only current DOM nodes under-reports Hidden and breaks
 * the Hidden filter when those rows are missing from the list.
 * @returns {{ totalTabs: number, hiddenCount: number, visibleCount: number, hiddenNames: string[] }}
 */
function getHiddenTabStats() {
    const fromStorage = typeof getHiddenTabs === "function" ? getHiddenTabs() : [];
    const hiddenSet = new Set(fromStorage);
    const tabs = getSheetTabs();
    const domNames = new Set();

    tabs.forEach((tab) => {
        const name = getSheetTabName(tab);
        if (!name) return;
        domNames.add(name);
        // Recover tabs still visually hidden if storage was briefly empty.
        if (isExtensionHiddenTabElement(tab)) {
            hiddenSet.add(name);
        }
    });

    const hiddenNames = [...hiddenSet];
    const storageOnly = hiddenNames.filter((name) => !domNames.has(name)).length;
    const hiddenCount = hiddenNames.length;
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
 * Count tabs hidden by this extension (storage + inline display we set).
 * Ignores Sheets-owned aria-hidden.
 * @returns {number} Number of hidden tabs
 */
function getActualHiddenCount() {
    return getHiddenTabStats().hiddenCount;
}

/**
 * If sheet tabs still have inline display:none but are missing from storage,
 * write them back so stats/filter match what the user sees in the tab bar.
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
 * Check if a tab name is duplicated across sheet tabs
 * @param {string} tabName - Name to check
 * @returns {boolean} True if duplicate exists
 */
function isDuplicateTabName(tabName) {
    return getAllTabNames().filter((name) => name === tabName).length > 1;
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
    return matches.find((tab) => tab.style.display !== "none") || matches[0] || null;
}

function activateSheetTab(tab, tabName, popup) {
    if (!tab || !tabName) return false;
    if (typeof showTab === "function") showTab(tabName);
    tab.style.display = "";
    simulateClick(tab);
    if (typeof addToHistory === "function") addToHistory(tabName);
    if (popup && typeof hidePopup === "function") hidePopup(popup);
    return true;
}

let hiddenTabsApplyTimer = null;
let hiddenTabsApplyAttempts = 0;
let hiddenTabsObserver = null;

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
}

function getHiddenTabsApplyState() {
    return {
        timerActive: hiddenTabsApplyTimer != null,
        attempts: hiddenTabsApplyAttempts,
        watching: hiddenTabsObserver != null
    };
}

/**
 * If hiddenSet covers every named sheet tab, show one again and drop it from storage.
 * With zero visible tabs the bottom bar looks gone and the user cannot get back
 * without clearing extension storage.
 * Keeps the active tab when Sheets marks one, otherwise the first named tab.
 * @param {Set<string>} hiddenSet
 * @returns {string|null} Name of the tab kept visible, or null if nothing changed
 */
function keepOneSheetTabVisible(hiddenSet) {
    const named = getSheetTabs().filter((tab) => getSheetTabName(tab));
    if (named.length === 0) return null;
    if (named.some((tab) => !hiddenSet.has(getSheetTabName(tab)))) return null;

    const keep = named.find((tab) => tab.classList?.contains("docs-sheet-active-tab")) || named[0];
    const name = getSheetTabName(keep);
    keep.style.display = "";
    hiddenSet.delete(name);
    if (typeof showTab === "function") showTab(name);
    return name;
}

/**
 * Hide sheet tabs whose names are in storage.
 * Does not force-show other tabs — a temporary empty storage read (e.g. before
 * chrome.storage hydrate) must not wipe display:none the user already applied.
 * Explicit show paths (Show Hidden, activate) clear display themselves.
 */
function applyHiddenTabsNow() {
    const tabs = getSheetTabs();
    if (tabs.length === 0) return false;

    const hiddenTabs = typeof getHiddenTabs === "function" ? getHiddenTabs() : [];
    const hiddenSet = new Set(hiddenTabs);
    keepOneSheetTabVisible(hiddenSet);
    tabs.forEach((tab) => {
        const name = getSheetTabName(tab);
        if (name && hiddenSet.has(name)) {
            tab.style.display = "none";
        }
    });
    return true;
}

/**
 * Clear inline display:none on every sheet tab (used by Show Hidden).
 */
function showAllExtensionHiddenSheetTabs() {
    getSheetTabs().forEach((tab) => {
        tab.style.display = "";
    });
}

function startWatchingSheetTabsForHiddenState() {
    if (typeof MutationObserver !== "function") return false;

    const container = getTabsContainer();
    if (!container) return false;

    stopWatchingSheetTabsForHiddenState();
    hiddenTabsObserver = new MutationObserver(() => {
        applyHiddenTabsNow();
    });
    hiddenTabsObserver.observe(container, { childList: true });
    return true;
}

function applyHiddenTabsFromStorage() {
    stopApplyingHiddenTabs();

    if (applyHiddenTabsNow()) {
        startWatchingSheetTabsForHiddenState();
        return;
    }

    hiddenTabsApplyTimer = setInterval(() => {
        hiddenTabsApplyAttempts += 1;
        const maxAttempts = CONFIG.MAX_HIDDEN_APPLY_ATTEMPTS || 40;
        if (applyHiddenTabsNow() || hiddenTabsApplyAttempts >= maxAttempts) {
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
    if (!el?.classList?.contains("docs-sheet-menu-button")) return false;

    const label = `${el.getAttribute?.("data-tooltip") || ""} ${el.getAttribute?.("aria-label") || ""}`.toLowerCase();
    if ((CONFIG.ALL_SHEETS_TOOLTIP_MARKERS || []).some((marker) => label.includes(marker))) {
        return true;
    }

    const bar = el.closest?.(CONFIG.SELECTORS.SHEET_BUTTON_BAR);
    if (!bar) return false;
    return bar.querySelector(".docs-sheet-menu-button") === el;
}

function shouldOpenPopupShortcut(event) {
    return Boolean(
        event &&
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        String(event.key || "").toLowerCase() === CONFIG.SHORTCUTS.OPEN_POPUP
    );
}

function getOpenPopupShortcutLabel(platform = typeof navigator !== "undefined" ? navigator.platform : "") {
    return /Mac|iPhone|iPad|iPod/i.test(String(platform)) ? "Cmd + S" : "Ctrl + S";
}

// Export for use in other modules
if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        getSpreadsheetId,
        normalize,
        debounce,
        getTabsContainer,
        getSheetTabs,
        getSheetTabByIndex,
        getSheetTabName,
        isExtensionHiddenTabElement,
        getHiddenTabStats,
        getActualHiddenCount,
        reconcileHiddenTabsWithDom,
        simulateClick,
        getAllTabNames,
        isDuplicateTabName,
        getActiveTabName,
        findSheetTabByName,
        activateSheetTab,
        stopApplyingHiddenTabs,
        stopWatchingSheetTabsForHiddenState,
        getHiddenTabsApplyState,
        keepOneSheetTabVisible,
        applyHiddenTabsNow,
        showAllExtensionHiddenSheetTabs,
        startWatchingSheetTabsForHiddenState,
        applyHiddenTabsFromStorage,
        isAllSheetsButton,
        shouldOpenPopupShortcut,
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
        (quickFilter === "hidden" && isHidden)
    );
}

function getListItemTabName(li) {
    return li.dataset?.tabName || li.querySelector?.("strong")?.textContent || "";
}

/**
 * Filter tab list items by query and quick filter.
 * Blank queries (including whitespace) show every item that passes the filter.
 * Non-blank queries are sorted by score descending.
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
        if (li.style) li.style.display = isHit ? "block" : "none";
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
// Extension storage: chrome.storage.local when available, localStorage in tests.

const extensionStorageCache = new Map();

function isChromeStorageAvailable() {
    return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

function listStorageKeys() {
    const keys = new Set(extensionStorageCache.keys());
    if (typeof localStorage === "undefined") return [...keys];
    const length = localStorage.length || 0;
    for (let i = 0; i < length; i += 1) {
        const key = typeof localStorage.key === "function" ? localStorage.key(i) : null;
        if (key) keys.add(key);
    }
    return [...keys];
}

function storageGetItem(key) {
    if (extensionStorageCache.has(key)) {
        return extensionStorageCache.get(key);
    }
    try {
        return localStorage.getItem(key);
    } catch (error) {
        return null;
    }
}

function storageSetItem(key, value) {
    const str = String(value);
    extensionStorageCache.set(key, str);
    if (isChromeStorageAvailable()) {
        chrome.storage.local.set({ [key]: str });
        try {
            localStorage.removeItem(key);
        } catch (error) {
            // Page storage may be blocked; chrome.storage is the source of truth.
        }
        return;
    }
    try {
        localStorage.setItem(key, str);
    } catch (error) {
        console.warn("⚠️ Failed to write storage key:", key, error);
    }
}

function storageRemoveItem(key) {
    extensionStorageCache.delete(key);
    try {
        localStorage.removeItem(key);
    } catch (error) {
        // Ignore missing or blocked page storage.
    }
    if (isChromeStorageAvailable()) {
        chrome.storage.local.remove(key);
    }
}

function migratePageLocalStorage() {
    if (typeof localStorage === "undefined") return;
    const known = new Set(Object.values(CONFIG.STORAGE_KEYS));
    const prefix = `${CONFIG.STORAGE_PREFIX}:`;
    const keys = [];
    const length = localStorage.length || 0;
    for (let i = 0; i < length; i += 1) {
        const key = typeof localStorage.key === "function" ? localStorage.key(i) : null;
        if (key && (key.startsWith(prefix) || known.has(key))) {
            keys.push(key);
        }
    }
    keys.forEach((key) => {
        const value = localStorage.getItem(key);
        if (value != null && !extensionStorageCache.has(key)) {
            extensionStorageCache.set(key, value);
            if (isChromeStorageAvailable()) {
                chrome.storage.local.set({ [key]: value });
            }
        }
        try {
            localStorage.removeItem(key);
        } catch (error) {
            // Ignore.
        }
    });
}

/**
 * Drop leftover favorite keys from older builds (feature removed).
 */
function purgeRemovedFavoriteKeys() {
    const legacyKey = "favoriteTabs";
    const scopedPrefix = `${CONFIG.STORAGE_PREFIX}:${legacyKey}:`;
    storageRemoveItem(legacyKey);
    listStorageKeys().forEach((key) => {
        if (key.startsWith(scopedPrefix)) {
            storageRemoveItem(key);
        }
    });
}

function hydrateExtensionStorage() {
    if (!isChromeStorageAvailable()) {
        migratePageLocalStorage();
        purgeRemovedFavoriteKeys();
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        chrome.storage.local.get(null, (items) => {
            Object.entries(items || {}).forEach(([key, value]) => {
                if (typeof value === "string") {
                    extensionStorageCache.set(key, value);
                } else if (Array.isArray(value)) {
                    // Older builds may have stored arrays directly.
                    extensionStorageCache.set(key, JSON.stringify(value));
                }
            });
            migratePageLocalStorage();
            purgeRemovedFavoriteKeys();
            resolve();
        });
    });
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
        console.warn("⚠️ Failed to parse storage key:", key, error);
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
 * Add a tab to hidden list
 * @param {string} tabName - Tab name to hide
 */
function hideTab(tabName) {
    const hidden = getHiddenTabs();
    if (!hidden.includes(tabName)) {
        hidden.push(tabName);
        setHiddenTabs(hidden);
    }
}

/**
 * Remove a tab from hidden list
 * @param {string} tabName - Tab name to show
 */
function showTab(tabName) {
    const hidden = getHiddenTabs();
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
 * Clear history tabs
 */
function clearHistory() {
    setScopedTabNames(CONFIG.STORAGE_KEYS.HISTORY_TABS, []);
}

/**
 * Get button visibility preference
 * @returns {boolean} True if button should be visible
 */
function isButtonVisible() {
    const stored = storageGetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE);
    return stored !== "false";
}

/**
 * Set button visibility preference
 * @param {boolean} visible - Whether button should be visible
 */
function setButtonVisible(visible) {
    storageSetItem(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE, String(visible));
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
        readJsonArray,
        getScopedTabNames,
        setScopedTabNames,
        hasAnyScopedKey,
        storageGetItem,
        storageSetItem,
        storageRemoveItem,
        hydrateExtensionStorage,
        migratePageLocalStorage,
        purgeRemovedFavoriteKeys,
        getHiddenTabs,
        setHiddenTabs,
        hideTab,
        showTab,
        getHistoryTabs,
        addToHistory,
        clearHistory,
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
let allSheetsObserveTimer = null;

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

function hidePopup(popup) {
  if (popup) popup.style.display = "none";
  if (typeof stopApplyingHiddenTabs === "function") {
    stopApplyingHiddenTabs();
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
  document.body.appendChild(popup);
  return popup;
}

function loadPopupHtml(popup) {
  return fetch(chrome.runtime.getURL("src/content/popup.html"))
    .then((response) => response.text())
    .then((html) => {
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

function toggleSheetTabsPopup() {
  let popup = getSheetTabPopup();

  if (!popup) {
    popup = createSheetTabPopup();
    loadPopupHtml(popup).catch((error) => {
      console.error("❌ Error loading popup HTML:", error);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === CONFIG.SHORTCUTS.CLOSE_POPUP && popup.style.display === "block") {
        hidePopup(popup);
      }
    });

    return true;
  }

  if (popup.dataset.ready !== "true") {
    console.warn("⚠️ Popup HTML chưa load xong, vui lòng đợi...");
    return false;
  }

  if (popup.style.display === "block") {
    hidePopup(popup);
    return false;
  }

  applyPopupTheme(popup);
  applyPopupFontScale(popup);
  bindFloatingButtonToggle(popup);
  populatePopupContent(popup);
  return true;
}

const ALL_SHEETS_FOCUS_HOLD_MS = 500;
// Chrome delivers the click a few milliseconds after pointerdown, after setTimeout(0).
// A zero-delay flag lets that click toggle the popup shut. Ignore the rest of the gesture.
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

  // pointerdown is followed by mousedown, then a click on a later turn.
  let openedAt = 0;

  const onChromeEvent = (event) => {
    if (!event || (event.button != null && event.button !== 0)) return;
    // Capture phase runs before Sheets' own button listeners, so the native
    // sheet menu never opens and never takes the caret.
    suppressSheetChromeEvent(event);

    const sameGesture = Date.now() - openedAt < ALL_SHEETS_CLICK_SUPPRESS_MS;
    const isPrimaryPress = event.type === "pointerdown" || event.type === "mousedown";
    if (isPrimaryPress) {
      if (sameGesture) return;
      openedAt = Date.now();
      if (toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
      return;
    }

    // Enter/Space synthesizes a click with detail 0 and no preceding press.
    const mouseClick = event.type === "click" && (event.detail || 0) > 0;
    if (event.type === "click" && !(mouseClick && sameGesture) && toggleSheetTabsPopup()) {
      holdSearchInputFocus(getSheetTabPopup());
    }
  };

  ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
    btn.addEventListener(type, onChromeEvent, true);
  });
  btn.dataset.popupBound = "true";
  return true;
}

function stopAllSheetsObserver() {
  allSheetsObserver?.disconnect();
  allSheetsObserver = null;
  if (allSheetsObserveTimer != null) {
    clearTimeout(allSheetsObserveTimer);
    allSheetsObserveTimer = null;
  }
}

function attachPopupTriggerToAllSheetsButton() {
  if (typeof document === "undefined" || !document.body) return;

  const tryBind = () => {
    document.querySelectorAll(".docs-sheet-menu-button").forEach((btn) => {
      if (isAllSheetsButton(btn)) {
        bindAllSheetsButton(btn);
      }
    });
  };

  stopAllSheetsObserver();
  tryBind();

  allSheetsObserver = new MutationObserver(tryBind);
  allSheetsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  allSheetsObserveTimer = setTimeout(() => {
    stopAllSheetsObserver();
  }, CONFIG.ALL_SHEETS_OBSERVE_MS);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyPopupTheme,
    applyPopupFontScale,
    getExtensionVersion,
    applyPopupVersion,
    hidePopup,
    showPopup,
    getSheetTabPopup,
    createSheetTabPopup,
    toggleSheetTabsPopup,
    bindAllSheetsButton,
    holdSearchInputFocus,
    stopHoldingSearchInputFocus: () => searchFocusHoldCleanup(),
    stopAllSheetsObserver,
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
  const toggleBtn = popup?.querySelector("#toggleEagleXBtn");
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

function refreshTabListView(popup) {
  const searchInput = popup.querySelector("#searchTabs");
  const tabListEl = popup.querySelector("#tabList");
  if (!tabListEl) return [];

  const q = searchInput?.value || "";
  const currentQuickFilter = popup.dataset.quickFilter || "all";
  const items = [...tabListEl.querySelectorAll("li")].filter((li) => li.id !== "tabNotFound");
  const hits = filterAndSortTabs(q, items, { quickFilter: currentQuickFilter });

  const ordered = isBlankSearchQuery(q)
    ? sortTabItems(hits.map((hit) => hit.li), popup.querySelector("#sortTabs")?.value || "default")
    : hits.map((hit) => hit.li);

  ordered.forEach((li) => tabListEl.appendChild(li));

  let notFound = document.getElementById("tabNotFound");
  if (ordered.length === 0 && !isBlankSearchQuery(q)) {
    if (!notFound) {
      notFound = document.createElement("li");
      notFound.id = "tabNotFound";
      notFound.textContent = "🔍 Not found this Sheet";
      notFound.style.textAlign = "center";
      notFound.style.padding = "20px";
      notFound.style.color = "#888";
      notFound.style.fontSize = "18px";
      tabListEl.appendChild(notFound);
    }
  } else if (notFound) {
    notFound.remove();
  }

  // Keyboard focus (selected-tab) should follow the real Sheets active tab when
  // it is in the visible list — not always row 0, which looked like a second "active".
  const activeIndex = ordered.findIndex((li) => li.classList?.contains?.("active-tab-item"));
  popupSelectedIndex = activeIndex >= 0 ? activeIndex : 0;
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
    tab.style.display = hiddenSet.has(name) ? "none" : "";
    const li = findListItemByTabIndex(index) || findListItemByTabName(name);
    updateListItemHiddenState(li, hiddenSet.has(name));
  });

  const keptName = typeof keepOneSheetTabVisible === "function"
    ? keepOneSheetTabVisible(hiddenSet)
    : null;
  if (keptName) {
    getSheetTabs().forEach((tab, index) => {
      if (getSheetTabName(tab) !== keptName) return;
      tab.style.display = "";
      updateListItemHiddenState(findListItemByTabIndex(index) || findListItemByTabName(keptName), false);
    });
  }

  const popup = getSheetTabPopup?.() || searchInput?.closest("#sheetTabPopup");
  if (popup && typeof refreshTabListView === "function") {
    refreshTabListView(popup);
  } else {
    searchInput?.dispatchEvent(new Event("input"));
  }
  updateStats?.();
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
        alert("Not found in this Sheet!");
      }
    });

    historyList.appendChild(li);
  });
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
        const colorA = a.dataset?.tabColor || a.querySelector("span")?.style.color || "black";
        const colorB = b.dataset?.tabColor || b.querySelector("span")?.style.color || "black";
        return colorA.localeCompare(colorB);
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
    }, 5000);
  };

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
    if (activeName) currentHidden.delete(activeName);

    visibleLis.forEach((li) => {
      const name = getListItemName(li);
      if (!name) return;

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
      updateListItemHiddenState(li, false);
    });

    if (typeof showAllExtensionHiddenSheetTabs === "function") {
      showAllExtensionHiddenSheetTabs();
    } else {
      getSheetTabs().forEach((tab) => {
        tab.style.display = "";
      });
    }

    showUndo("Shown all hidden tabs.", previousHiddenTabs);

    // Hidden filter would show an empty list after everything is unhidden.
    if ((popup.dataset.quickFilter || "all") === "hidden") {
      setQuickFilter("all");
    }

    refreshTabListView(popup);
    updateStats();
  });

  const debouncedUpdateStats = debounce(updateStats, CONFIG.STATS_UPDATE_DEBOUNCE);
  const tabsContainer = getTabsContainer();
  if (tabsContainer) {
    const statsObserver = new MutationObserver(() => {
      debouncedUpdateStats();
    });
    statsObserver.observe(tabsContainer, { childList: true });
  }

  updateStats();
  popup._updateStats = updateStats;
  return updateStats;
}

function appendTabListItem(popup, tabList, updateStats, options) {
  const {
    tab = null,
    tabText,
    index,
    isHidden = false,
    isActive = false,
    color = "black",
    missingFromBar = false
  } = options;

  const li = document.createElement("li");
  const textColor = isHidden ? "var(--ui-text-muted)" : "var(--ui-text)";
  const isDuplicate = !missingFromBar && isDuplicateTabName(tabText);

  if (isDuplicate) {
    li.style.borderLeft = "3px solid #ff9800";
    li.title = `${tabText} ⚠️ Duplicate name detected`;
  } else if (missingFromBar) {
    li.title = `${tabText} (hidden — not in tab bar)`;
  } else {
    li.title = tabText;
  }

  const colorDot = document.createElement("span");
  colorDot.className = "tab-color-dot";
  colorDot.textContent = "●";
  colorDot.style.color = color;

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
  if (missingFromBar) li.dataset.missingFromBar = "true";

  li.addEventListener("click", () => {
    const elTab = tab || findSheetTabByName(tabText);
    if (elTab) {
      activateSheetTab(elTab, tabText, popup);
      return;
    }

    // Storage-only row: clear hide state; Sheets may need All Sheets to restore the node.
    showTab(tabText);
    updateListItemHiddenState(li, false);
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

  const renderedNames = new Set();

  getSheetTabs().forEach((tab, index) => {
    const tabName = tab.querySelector(CONFIG.SELECTORS.TAB_NAME);
    const colorIndicator = tab.querySelector(CONFIG.SELECTORS.TAB_COLOR);
    const tabText = tabName?.textContent.trim() || "";
    if (!tabText) return;

    renderedNames.add(tabText);
    let color = "black";
    if (colorIndicator) {
      color = window.getComputedStyle(colorIndicator).backgroundColor;
    }

    appendTabListItem(popup, tabList, updateStats, {
      tab,
      tabText,
      index,
      isHidden: hiddenSet.has(tabText) || isExtensionHiddenTabElement(tab),
      isActive: tab.classList.contains("docs-sheet-active-tab"),
      color
    });
  });

  // Tabs still in storage but removed from the bar must appear for Hidden filter/stats.
  hiddenTabs.forEach((tabText) => {
    if (!tabText || renderedNames.has(tabText)) return;
    appendTabListItem(popup, tabList, updateStats, {
      tabText,
      index: renderedNames.size,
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
    console.error("❌ Popup elements not found");
    return;
  }

  tabList.innerHTML = "";

  const historyList = popup.querySelector("#historyList");
  renderHistoryList(popup, historyList);
  tabList.style.display = "block";

  bindSortHandler(popup);
  bindFloatingButtonToggle(popup);

  setTimeout(() => {
    const updateStats = ensureBulkActions(popup, searchInput);
    renderTabList(popup, tabList, searchInput, updateStats);

    showPopup(popup);
    searchInput.value = "";
    refreshTabListView(popup);
    updateStats();
    searchInput.focus();
  }, 0);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    findListItemByTabIndex,
    findListItemByTabName,
    updateListItemHiddenState,
    syncTabListFromHiddenSet,
    renderHistoryList,
    sortTabItems,
    bindSortHandler,
    ensureBulkActions,
    appendTabListItem,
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

function addPopupButton() {
  if (typeof document === "undefined" || !document.body) return null;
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
  if (!shouldOpenPopupShortcut(event)) return false;
  event.preventDefault();
  toggleSheetTabsPopup();
  return true;
}

document.addEventListener("keydown", onOpenPopupShortcut);

function bootExtensionUi() {
  addPopupButton();
}

function bootExtensionAfterSheetsReady() {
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

window.addEventListener("load", () => {
  setTimeout(bootExtensionAfterSheetsReady, CONFIG.INIT_DELAY);
});

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyFloatingButtonVisibility,
    addPopupButton,
    onOpenPopupShortcut,
    bootExtensionUi,
    bootExtensionAfterSheetsReady
  };
}
})(window, document);
