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
