# Project Structure

Version: **3.5.0** (see `manifest.json`).

## Directory layout

```text
Google-Sheets-Tab-Finder/
├── src/
│   ├── content/
│   │   ├── content.bundle.js # GENERATED IIFE (manifest injects only this JS file)
│   │   ├── main.js           # Entry: hydrate, floating button, shortcuts, init
│   │   ├── popup-ui.js       # Popup shell, toggle, theme/font, version, All Sheets hook
│   │   ├── popup-events.js   # Search, filters, settings handlers
│   │   ├── popup-content.js  # Tab list, history, sort, bulk actions
│   │   ├── popup.html
│   │   └── storage.js        # chrome.storage.local + in-memory cache + legacy migrate
│   ├── styles/
│   │   ├── popup.css         # Popup UI, themes, font scaling, scrollbars scoped to #sheetTabPopup
│   │   └── button.css        # Floating button styles
│   └── utils/
│       ├── constants.js
│       ├── helpers.js
│       └── search.js
├── scripts/
│   └── build-content.js      # Builds content.bundle.js
├── icons/
├── tests/
├── manifest.json
├── CHANGELOG.md
├── LICENSE
├── STRUCTURE.md
└── README.md
```

## Content script packaging

Chrome already runs content scripts in an **isolated world** (page JS cannot see our variables). Loading eight separate top-level files still put many identifiers (`CONFIG`, `toggleSheetTabsPopup`, …) on that content-script global scope.

`manifest.json` now injects a single generated file:

- `src/content/content.bundle.js` — all sources concatenated inside `(function (window, document) { ... })(window, document);`

Rebuild after editing source modules:

```bash
node scripts/build-content.js
```

Edit the modules under `src/utils/` and `src/content/` (not the bundle). Node tests continue to `require` those modules directly.

### Source order inside the bundle

1. `constants.js`
2. `helpers.js`
3. `search.js`
4. `storage.js` — `chrome.storage.local` API + cache
5. `popup-ui.js` — `popupSelectedIndex`, `toggleSheetTabsPopup`
6. `popup-events.js` — `bindPopupHandlers`
7. `popup-content.js` — `populatePopupContent`
8. `main.js` — hydrate, then startup

## Storage model

- **Primary:** `chrome.storage.local` (requires the `storage` permission).
- **Runtime:** synchronous in-memory `Map` (`extensionStorageCache`) so content-script reads stay sync.
- **Boot:** `hydrateExtensionStorage()` loads chrome keys into the cache, then `migratePageLocalStorage()` copies known/`gstf:*` keys from page `localStorage` once and deletes them from the page.
- **Scoped keys:** `gstf:{baseKey}:{spreadsheetId}` for `hiddenTabs`, `historyTabs`.
- **Legacy:** unscoped `hiddenTabs` / `historyTabs` migrate to the first spreadsheet that reads them, then are removed.
- **Removed data:** leftover `favoriteTabs` / `gstf:favoriteTabs:*` keys are purged on hydrate.
- **Global prefs:** `eaglexBtnVisible`, `popupThemeMode`, `popupFontScale`.
- **Tests:** without `chrome`, the same API writes through to `localStorage`.

## Module map

| File | Responsibility |
|------|----------------|
| `content.bundle.js` | Generated IIFE shipped to Sheets via the manifest |
| `main.js` | `hydrateExtensionStorage`, `addPopupButton`, Ctrl/Cmd+S shortcut, delayed Sheets init |
| `popup-ui.js` | Create/toggle popup, load HTML, theme/font, version, All Sheets hook |
| `popup-events.js` | Theme, font, close, search, keyboard nav, quick filters |
| `popup-content.js` | History, sort, bulk hide/show, tab list rendering |
| `storage.js` | `chrome.storage.local` + cache; scoped tab lists; UI prefs |
| `helpers.js` | DOM utilities, hidden-tab apply/watch, shortcuts, spreadsheet id |
| `search.js` | Fuzzy scoring and quick-filter list refresh |
| `build-content.js` | Concatenate sources into `content.bundle.js` |
