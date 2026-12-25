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
 * Whether this extension has set a sheet tab to display:none.
 * Ignores Sheets-owned aria-hidden.
 * @param {HTMLElement} tab
 * @returns {boolean}
 */
function isExtensionHiddenTabElement(tab) {
    return Boolean(tab) && tab.style.display === "none";
}

function isActiveSheetTab(tab) {
    return Boolean(tab?.classList?.contains(CONFIG.CLASSES.ACTIVE_TAB));
}

/**
 * Hide or show one sheet tab in the tab bar. The active tab always stays
 * visible, or the bar would show no current sheet. It can be in the hidden set
 * when it was opened by link or from Sheets' own menu, or when another window
 * hid it; it stays in the set and is hidden once the user leaves it.
 * @param {HTMLElement} tab
 * @param {boolean} hidden
 */
function setSheetTabHidden(tab, hidden) {
    const display = hidden && !isActiveSheetTab(tab) ? "none" : "";
    if (tab.style.display !== display) tab.style.display = display;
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
    const named = getSheetTabs().filter((tab) => getSheetTabName(tab));
    if (named.length === 0) return null;
    if (named.some((tab) => !hiddenSet.has(getSheetTabName(tab)))) return null;

    const keep = named.find(isActiveSheetTab) || named[0];
    const name = getSheetTabName(keep);
    keep.style.display = "";
    hiddenSet.delete(name);
    if (persist && typeof showTab === "function") showTab(name);
    return name;
}

/**
 * Hide sheet tabs whose names are in storage.
 * Does not force-show other tabs — a temporary empty storage read (e.g. before
 * chrome.storage hydrate) must not wipe display:none the user already applied.
 * Explicit show paths (Show Hidden, activate) clear display themselves.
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
    return true;
}

/**
 * Make every sheet tab's display match the hidden set: hide names in it, show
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
