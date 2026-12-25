# Project Structure

Version: **3.7.0** (see `manifest.json`).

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
│   │   ├── popup.html        # Inlined into the bundle as POPUP_HTML
│   │   └── storage.js        # chrome.storage.local + cache + cross-tab sync + migrate/prune
│   ├── styles/
│   │   ├── popup.css         # Popup UI and themes; every selector scoped to #sheetTabPopup
│   │   ├── button.css        # Floating button styles
│   │   └── sheet-tabs.css    # Sheet tabs hidden by the extension
│   └── utils/
│       ├── constants.js
│       ├── helpers.js
│       └── search.js
├── scripts/
│   ├── build-content.js      # Builds content.bundle.js (--check to verify)
│   ├── package.js            # Builds dist/search-tabs-<version>.zip
│   └── release-notes.js      # Release notes for a version from CHANGELOG.md
├── .github/workflows/        # ci.yml (every push/PR), release.yml (v* tags)
├── icons/
├── tests/
├── manifest.json
├── package.json              # npm scripts, no dependencies
├── CHANGELOG.md
├── LICENSE
├── STRUCTURE.md
└── README.md
```

## Content script packaging

Chrome already runs content scripts in an **isolated world** (page JS cannot see our variables). Loading eight separate top-level files still put many identifiers (`CONFIG`, `toggleSheetTabsPopup`, …) on that content-script global scope.

`manifest.json` now injects a single generated file:

- `src/content/content.bundle.js` — all sources concatenated inside `(function (window, document) { ... })(window, document);`, with `popup.html` inlined as the `POPUP_HTML` string. No `web_accessible_resources`, so pages cannot probe for the extension.

Rebuild after editing source modules or `popup.html`:

```bash
npm run build
```

`npm run check:bundle` fails if the committed bundle is stale; CI runs it on every push.

Edit the modules under `src/utils/` and `src/content/` (not the bundle). Node tests continue to `require` those modules directly.

## Styles

`popup.css` and `button.css` are injected into every Google Sheets page. Every selector must start with `#sheetTabPopup` or `#openSheetPopup`, theme variables are declared on those two elements (not `:root`), and keyframes use a `gstf-` prefix. `tests/css-scope.test.js` enforces this.

`sheet-tabs.css` is the one exception: it styles Sheets' own tabs, but only those carrying `data-gstf-hidden="true"`. Never hide a tab with `display: none`. Sheets sizes the tab strip by its last tab and would shrink the strip to 20px on the next load or resize; it also uses `display: none` for its own “Hide sheet”. After showing tabs again, call `fitTabStrip()`, because Sheets does not resize the strip for changes it did not make.

## Releases

Pushing a tag `v<version>` runs `.github/workflows/release.yml`. It fails unless the tag equals `manifest.json`'s version (and `package.json` agrees), then runs the bundle check and tests, builds the zip and publishes a GitHub release with notes from `scripts/release-notes.js`. Re-running it on an existing release refreshes the notes and the zip.

## Packaging

`npm run package` writes `dist/search-tabs-<version>.zip` from an allowlist (manifest, icons, bundle, CSS, LICENSE). It refuses to run if the bundle is stale or if the manifest references a file outside the list.

## Source order inside the bundle

1. `constants.js`
2. `helpers.js`
3. `search.js`
4. `storage.js` — `chrome.storage.local` API + cache
5. `popup-ui.js` — `popupSelectedIndex`, `toggleSheetTabsPopup`
6. `popup-events.js` — `bindPopupHandlers`
7. `popup-content.js` — `populatePopupContent`
8. `main.js` — hydrate, then startup

## Tests

Most tests `require` the source modules with small doubles. `tests/popup-behavior.test.js` runs the shipped bundle against a fake Sheets page built with `tests/helpers/mini-dom.js`, so run `npm run build` before it.

## Storage model

- **Primary:** `chrome.storage.local` (requires the `storage` permission).
- **Runtime:** synchronous in-memory `Map` (`extensionStorageCache`) so content-script reads stay sync.
- **Boot:** `hydrateExtensionStorage()` loads chrome keys into the cache, then `migratePageLocalStorage()` copies `gstf:*` keys, and known legacy keys whose value has our shape, from page `localStorage`. It runs once per profile (marker `gstf:pageStorageMigrated`); after that page localStorage is never read or written.
- **Cross-tab sync:** `chrome.storage.onChanged` updates the cache. This tab's own writes are recognised and skipped; changes from other tabs are passed to `onExternalStorageChange` listeners (`main.js` re-applies hidden tabs, theme, font and button visibility).
- **Pruning:** `gstf:lastSeen:{id}` is stamped on load; all keys of a spreadsheet unseen for `CONFIG.SPREADSHEET_DATA_TTL_DAYS` (180) are deleted.
- **Scoped keys:** `gstf:{baseKey}:{spreadsheetId}` for `hiddenTabs`, `historyTabs`, `favoriteTabs`.
- **Legacy:** unscoped `hiddenTabs` / `historyTabs` / `favoriteTabs` migrate to the first spreadsheet that reads them, then are removed.
- **Global prefs:** `floatingButtonVisible` (renamed from `eaglexBtnVisible`), `popupThemeMode`, `popupFontScale`.
- **Tests:** without `chrome`, the same API writes through to `localStorage`.

## Module map

| File | Responsibility |
|------|----------------|
| `content.bundle.js` | Generated IIFE shipped to Sheets via the manifest |
| `main.js` | `hydrateExtensionStorage`, `addPopupButton`, Ctrl/Cmd+S shortcut, delayed Sheets init, reacting to other tabs' storage changes |
| `popup-ui.js` | Create/toggle popup, inline HTML, theme/font, version, click-outside close, keyboard/clipboard isolation (`isolatePopupEvents`), All Sheets hook (Shift/Alt + click passes through) |
| `popup-events.js` | Theme, font, close, search, keyboard nav, quick filters |
| `popup-content.js` | History, favorites, sort, bulk hide/show, tab list rendering, following tab bar changes while open |
| `storage.js` | `chrome.storage.local` + cache; scoped tab lists; UI prefs |
| `helpers.js` | DOM utilities (`setSheetTabHidden` keeps the active tab visible, `fitTabStrip` widens the tab strip), hidden-tab apply/watch, shortcuts, spreadsheet id |
| `search.js` | Fuzzy scoring and quick-filter list refresh |
| `build-content.js` | Concatenate sources into `content.bundle.js` |
| `package.js` | Zip runtime files for the Chrome Web Store |
| `release-notes.js` | Build GitHub release notes from `CHANGELOG.md` |
