# Search Tabs - Google Sheets

Chrome extension (Manifest V3, **v3.7.0**) that helps you find, organize, and jump between Google Sheets tabs quickly — with search, filters, and a customizable UI.

See [CHANGELOG.md](CHANGELOG.md) for release history.

### Chrome Web Store
Install: [Search Tabs - Google Sheets](https://chromewebstore.google.com/detail/search-tabs-google-sheets/bbahnjbjcepikjmbjokgklfhebinnjma)

## Features

### Smart Search and Navigation
- Fuzzy search with Vietnamese diacritics normalization (`đ`/`Đ` → `d`).
- Relevance scoring (exact, prefix, word, substring, all words in any order, subsequence).
- Keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`).
- Quick switch by click or keyboard.
- Clicking a hidden tab unhides it, then activates it.

### Tab Management
- Bulk actions: `Hide Visible`, `Show Hidden`.
- Undo bar for bulk actions (restore previous hidden state).
- Real-time stats: total, hidden, visible.
- Hidden tabs stay in sync across browser tabs showing the same spreadsheet.
- Hiding is visual only: it hides the tab in your tab bar, not the sheet itself.
- Sheets hidden with Google Sheets’ own “Hide sheet” are listed as hidden too, but the bulk actions leave them alone. Click one to open it.
- The sheet you are on always keeps its tab, even if it is on the hidden list; it is hidden again when you leave it.

### Favorites
- Point at a tab in the list and click its star to mark it as a favorite. Click again to unmark it.
- Favorites are pinned at the top of the list; while searching, the best match still comes first.
- Saved per spreadsheet and kept in sync across browser tabs.

### Filters
- Quick filters: `All`, `Visible`, `Hidden`, `Favorite`.
- Quick filter combines with search query; filter and sort reapply when the popup reopens.

### Sorting and History
- Sort by:
  - Default order (sheet order)
  - Alphabetical
  - Color (by hue; tabs without a colour last)
  - Recently used
- Recent history list (up to 10 items), scoped per spreadsheet.

### UI Customization
- Theme modes: `Auto`, `Light`, `Dark`.
- Font size presets: Small (90%), Default (100%), Medium (110%), Large (120%), XL (130%).
- Show/hide floating `All Tabs` button (label uses `Cmd + S` on macOS).
- Popup footer shows the installed extension version.
- Popup scrollbars use a green thumb (`#00FF7F`); Google Sheets scrollbars are left unchanged.

### Shortcuts
- `Ctrl + S` / `Cmd + S`: open popup (plain chord only; Shift/Alt modifiers are ignored). Works on non-Latin keyboard layouts too.
- The button and shortcut appear only in the spreadsheet editor, not on the Sheets home page or published/preview pages.
- After the extension updates, reload open Sheets tabs; until then changes are kept in memory only, and the popup says so.
- `Esc` or a click outside the popup: close it.
- Shortcuts pressed while typing in the popup stay there: `Ctrl + Z` undoes your typing, not a change in the spreadsheet.

## Installation

### Manual (Developer Mode)
1. Clone or download this repository.
2. Open `chrome://extensions/`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the project folder.

## Development

Requires Node.js 22 or later. There are no npm dependencies, so no `npm install` is needed.

The shipped content script is the committed IIFE bundle `src/content/content.bundle.js`; it also embeds `src/content/popup.html`. After editing any file under `src/utils/`, `src/content/*.js` or `popup.html`, rebuild before reloading the extension:

```bash
npm run build
```

Run the tests. Most `require` the individual source modules; `popup-behavior.test.js` runs the built bundle, so rebuild first:

```bash
npm test
```

Check that the committed bundle matches the sources (CI runs this too):

```bash
npm run check:bundle
```

Build the Chrome Web Store upload. It writes `dist/search-tabs-<version>.zip` with runtime files only:

```bash
npm run package
```

Every push and pull request runs these steps in GitHub Actions (`.github/workflows/ci.yml`).

### Releasing

1. Bump `version` in both `manifest.json` and `package.json`, add a `## [x.y.z] - date` section to `CHANGELOG.md`, run `npm run build`, and merge to `main`.
2. Tag that commit and push the tag:

```bash
git tag v3.6.3
```

```bash
git push origin v3.6.3
```

`.github/workflows/release.yml` then checks that the tag matches the manifest version, runs the bundle check and tests, builds the zip and publishes a GitHub release. The notes come from the version's CHANGELOG section, plus any versions released since the previous tag that had no tag of their own. Preview them with `npm run release-notes -- v3.6.3 v3.6.2`.

Uploading the zip to the Chrome Web Store is still a manual step.

## Usage

### Open Popup
- Press `Ctrl + S` / `Cmd + S`.
- Click the floating `All Tabs` button.
- Click Google Sheets’ **All Sheets** button (extension hooks it; works across several UI locales). The search field takes focus.
- **Shift + click** (or Alt + click) on All Sheets opens Sheets’ own menu instead, e.g. to unhide a sheet hidden with Sheets’ “Hide sheet”.

### Daily Workflow
1. Open popup.
2. Search tab name.
3. (Optional) apply quick filter (`All`, `Visible`, `Hidden`, `Favorite`).
4. Navigate with keyboard or click to switch.
5. Use hide/show to keep the list focused.

## Project Structure

```text
Google-Sheets-Tab-Finder/
├── src/
│   ├── content/
│   │   ├── content.bundle.js    # GENERATED IIFE — only JS file injected by manifest
│   │   ├── main.js              # Entry point, floating button, shortcuts
│   │   ├── popup-ui.js          # Popup shell, theme/font, version, All Sheets hook
│   │   ├── popup-events.js      # Search, filters, settings handlers
│   │   ├── popup-content.js     # Tab list, history, sort, bulk actions
│   │   ├── popup.html           # Inlined into the bundle at build time
│   │   └── storage.js           # chrome.storage.local, cross-tab sync, migration, pruning
│   ├── styles/
│   │   ├── popup.css            # Popup UI and themes; every selector scoped to #sheetTabPopup
│   │   ├── button.css           # Floating button styles
│   │   └── sheet-tabs.css       # Tabs hidden by the extension
│   └── utils/
│       ├── constants.js
│       ├── helpers.js
│       └── search.js
├── scripts/
│   ├── build-content.js         # Concatenate sources into content.bundle.js
│   ├── package.js               # Build dist/*.zip for the Chrome Web Store
│   └── release-notes.js         # GitHub release notes from CHANGELOG.md
├── .github/workflows/
│   ├── ci.yml                   # Bundle check, tests, package
│   └── release.yml              # On a v* tag: test, package, publish a GitHub release
├── icons/
├── tests/
├── manifest.json
├── package.json                 # npm scripts only (no dependencies)
├── CHANGELOG.md
├── LICENSE
└── README.md
```

## Storage

Source of truth is `chrome.storage.local` (Manifest V3 `storage` permission). On boot, `hydrateExtensionStorage()` loads all keys into an in-memory cache. `chrome.storage.onChanged` keeps that cache current when another Sheets tab writes.

Builds before chrome.storage kept data in the page's `localStorage`. That data is migrated once per browser profile, then a marker key (`gstf:pageStorageMigrated`) stops the extension from touching `docs.google.com` localStorage again. Unprefixed names such as `hiddenTabs` are migrated only when their value has the shape this extension wrote.

Data for a spreadsheet not opened for 180 days is deleted on load.

Tab lists are scoped per spreadsheet. UI prefs are global across Sheets:

| Key | Scope | Purpose |
|-----|--------|---------|
| `gstf:hiddenTabs:{spreadsheetId}` | Per spreadsheet | Hidden tab names. Unscoped `hiddenTabs` migrates to the first spreadsheet that reads it, then is removed. |
| `gstf:historyTabs:{spreadsheetId}` | Per spreadsheet | Recent tab names (max 10). |
| `gstf:favoriteTabs:{spreadsheetId}` | Per spreadsheet | Favorite tab names. |
| `gstf:lastSeen:{spreadsheetId}` | Per spreadsheet | Last time the spreadsheet was opened (ms), used for pruning. |
| `floatingButtonVisible` | Global | Floating button visibility (`"true"` / `"false"`). Renamed from `eaglexBtnVisible`, which is migrated. |
| `popupThemeMode` | Global | `auto` \| `light` \| `dark`. |
| `popupFontScale` | Global | `0.9` \| `1` \| `1.1` \| `1.2` \| `1.3`. |

Hidden tabs are stored by name, so renaming a hidden tab (for example by a collaborator) leaves the old name behind. It appears in the list as “hidden — not in tab bar”; click it to remove it.

Favorites are stored by name too: a renamed tab has to be marked again.

Published spreadsheet URLs (`/spreadsheets/d/e/{id}`) use a distinct storage id so they do not collide with id `e`. Node tests without `chrome` fall back to `localStorage` only.

## Permissions

- Host permission: `https://docs.google.com/spreadsheets/*`
  - Required to run content scripts inside Google Sheets.
- `storage`
  - Required for `chrome.storage.local` (hide / history / favorites / prefs).

No web-accessible resources: the popup markup is bundled into the content script, so web pages cannot detect that the extension is installed by probing for its files.

## Browser Support

- Chrome 111 or later (Manifest V3; the CSS uses `color-mix()`)
- Edge (Chromium)
- Brave
- Other Chromium-based browsers

## License

MIT (see `LICENSE`).

## Author

Lucky
