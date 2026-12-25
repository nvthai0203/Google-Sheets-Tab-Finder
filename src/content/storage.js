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
