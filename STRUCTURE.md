# Project Structure

Version: **3.4.6** (see `manifest.json`).

## Directory layout

```text
Google-Sheets-Tab-Finder/
├── src/
│   ├── content/
│   │   ├── main.js           # Entry: hydrate, floating button, shortcuts, init
│   │   ├── popup-ui.js       # Popup shell, toggle, theme/font, version, All Sheets hook
│   │   ├── popup-events.js   # Search, filters, settings handlers
│   │   ├── popup-content.js  # Tab list, history, sort, bulk actions
│   │   ├── popup.html
│   │   └── storage.js        # chrome.storage.local + in-memory cache + legacy migrate
│   ├── styles/
│   │   ├── popup.css         # Popup UI, themes, font scaling, scrollbars
│   │   └── button.css        # Floating button styles
│   └── utils/
│       ├── constants.js
│       ├── helpers.js
│       └── search.js
├── icons/
├── tests/
├── manifest.json
├── CHANGELOG.md
├── LICENSE
├── STRUCTURE.md
└── README.md
```

## Script load order (manifest.json)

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
- **Scoped keys:** `gstf:{baseKey}:{spreadsheetId}` for `hiddenTabs`, `historyTabs`, `favoriteTabs`.
- **Legacy:** unscoped `hiddenTabs` / `historyTabs` / `favoriteTabs` migrate to the first spreadsheet that reads them, then are removed.
- **Global prefs:** `eaglexBtnVisible`, `popupThemeMode`, `popupFontScale`.
- **Tests:** without `chrome`, the same API writes through to `localStorage`.

## Module map

| File | Responsibility |
|------|----------------|
| `main.js` | `hydrateExtensionStorage`, `addPopupButton`, Ctrl/Cmd+S shortcut, delayed Sheets init |
| `popup-ui.js` | Create/toggle popup, load HTML, theme/font, version, All Sheets hook |
| `popup-events.js` | Theme, font, close, search, keyboard nav, quick filters |
| `popup-content.js` | History, sort, bulk hide/show, tab list rendering |
| `storage.js` | `chrome.storage.local` + cache; scoped tab lists; UI prefs |
| `helpers.js` | DOM utilities, hidden-tab apply/watch, shortcuts, spreadsheet id |
| `search.js` | Fuzzy scoring and quick-filter list refresh |
