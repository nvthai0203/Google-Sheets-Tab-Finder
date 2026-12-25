# Changelog

All notable changes to the Google Sheets Tab Finder extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- The tab list at the bottom of Sheets no longer disappears. When the last tab was hidden, the next page load or window resize shrank the whole tab bar to 20px, and Show Hidden did not bring it back.
- Showing tabs again widens the tab bar to fit them, even if Sheets sized it while they were hidden.
- Sheets hidden with Google Sheets' own "Hide sheet" are no longer treated as hidden by this extension. Opening the popup saved them, and Show Hidden or a change in another window put them back in the tab bar. Names saved by mistake are removed when the popup opens.
- Holding the mouse button on All Sheets for more than half a second no longer closes the popup on release. The same happened when a large spreadsheet was slow to draw the list.
- Long tab names end in "…" again instead of running under the star.
- Hidden tabs stay hidden when Sheets replaces its tab bar, or draws it late on a slow spreadsheet.
- A tab bar that is only partly drawn no longer takes a tab off the hidden list.
- Favorites, recent tabs and hidden tabs are no longer overwritten when the popup is used before saved data is loaded, or when loading fails. The popup waits for the data; if it cannot be read, it says so and saves nothing until the page is reloaded.

### Changed
- Sheets hidden with "Hide sheet" are still listed as hidden, and clicking one opens it. Hide Visible, Show Hidden and Undo leave them alone.

### Development
- Hidden tabs are marked with `data-gstf-hidden` and styled by the new `src/styles/sheet-tabs.css`, instead of an inline `display: none`.
- Tests pass on a Windows checkout. `.gitattributes` keeps text files at LF.

## [3.7.0] - 2026-12-23

### Added
- Favorites are back (removed in 3.5.0). Point at a tab in the list and click its star. Favorites are pinned at the top of the list, and the Favorite filter shows only them. They are saved per spreadsheet and stay in sync across browser tabs.

### Changed
- When favorites are pinned and the active sheet is not one of them, the list opens at the first favorite, so Enter goes there.
- Favorites saved before 3.5.0 are no longer deleted. If you already used 3.5.0 to 3.6.3, they are gone and need to be marked again.

## [3.6.3] - 2026-12-23

### Changed
- Tabs without a colour no longer show a grey hollow dot. Only coloured tabs have a dot, and tab names stay aligned.

## [3.6.2] - 2026-12-22

### Fixed
- Pressing Ctrl/Cmd+S twice while the page is busy opens and closes the popup. It used to list every tab twice.
- The sheet you are on always keeps its tab in the tab bar. A hidden sheet opened by link or from Sheets' own menu, or hidden from another window, left the bar with no active tab. It stays on the hidden list and is hidden again when you leave it.
- Shortcuts pressed in the popup no longer reach Google Sheets. Ctrl+F opened Sheets' find bar, for example.
- Clicking a row works after Sheets re-renders the tab bar, and the open list follows tabs that are added, renamed, moved or removed.
- Hidden names without a tab (deleted or renamed sheets): clicking one removes its row, Hide Visible no longer saves it again, and Undo shows it as hidden.
- Escape that cancels an input-method composition no longer closes the popup.
- Search results with the same score follow the selected sort order, not the previous query.

### Changed
- Search words match in any order: "2024 report" finds "Report 2024".
- "Recent Searches" is now "Recent Tabs", which is what it lists.

### Development
- `tests/popup-behavior.test.js` runs the shipped bundle against a small fake Sheets page.
- CI runs on Node 22 and 24, and the GitHub Actions used no longer depend on Node 20.
- Removed unused code (`hideTab`, `clearHistory`, `isDuplicateTabName`, `CONTEXT_MENU`).
- Pushing a `v*` tag publishes a GitHub release: `.github/workflows/release.yml` checks the tag against `manifest.json`, runs the tests, builds the zip and attaches it. Notes come from this file (`scripts/release-notes.js`).
- The release workflow also sets the release title when the release was created by hand first. Before, such a release kept an empty title (as v3.6.1 did).

## [3.6.1] - 2026-12-14

### Fixed
- After the extension updates, Sheets tabs that were already open keep working. Chrome makes every storage call throw "Extension context invalidated" in those tabs; the extension now catches that, keeps changes in memory and asks you in the popup to reload the page. Before, clicking a hidden tab or using Hide Visible/Show Hidden failed with an error.
- Typing a search and pressing Enter opens the best match. Selection used to start on the active sheet whenever it matched, so Enter just reopened the current sheet.
- Enter and the arrow keys no longer act on the list while an input method (Vietnamese, Japanese, Chinese…) is still composing text.
- Ctrl/Cmd+S opens the popup on non-Latin keyboard layouts (Russian, Greek, Arabic…). Latin layouts such as AZERTY and Dvorak still follow the letter printed on the key.
- The floating button and Ctrl/Cmd+S only take effect in the spreadsheet editor, not on the Sheets home page, published pages or read-only previews.

## [3.6.0] - 2026-12-11

### Fixed
- Popup styles no longer leak into Google Sheets. Every selector in `popup.css` is scoped to `#sheetTabPopup`, theme variables live on the popup and floating button instead of `:root`, and the entrance animation is renamed `gstf-slideIn`.
- Two browser tabs on the same spreadsheet no longer overwrite each other's hidden tabs or history. Storage now follows `chrome.storage.onChanged`, and a change made in one tab shows up in the other right away.
- Opening the popup on large spreadsheets is faster: duplicate-name detection runs once instead of re-scanning the tab bar for every row.
- The All Sheets button stays hooked for the whole session, even if Sheets re-renders it after the first minute. Re-binding is throttled to once per animation frame.
- Holding Ctrl/Cmd+S no longer makes the popup flicker (repeats are still swallowed so Chrome's Save dialog stays shut).
- The All Sheets hook now binds even when Chrome injects the content script after `window.onload`, which `document_idle` allows.
- Rows for hidden tabs that are missing from the tab bar no longer share an index with real tabs.

### Changed
- Shift + click (or Alt + click) on All Sheets opens Sheets' native menu, which is still needed for sheets hidden with Sheets' own "Hide sheet".
- Clicking outside the popup closes it.
- A recent tab that no longer exists shows a message in the popup instead of a browser `alert()`.
- "By Color" sorts by hue, then greys, then tabs without a colour; tabs without a colour show a hollow dot.
- The popup markup is bundled into the content script. `web_accessible_resources` is gone, so pages cannot detect the extension by probing for its files.
- Page `localStorage` is migrated once per profile and never touched again. Generic legacy keys are migrated only when their value has the shape this extension wrote.
- Data for spreadsheets not opened for 180 days is deleted on load.
- The floating-button preference is renamed from `eaglexBtnVisible` to `floatingButtonVisible` (migrated automatically).
- Requires Chrome 111 or later (`minimum_chrome_version`).
- Console messages are in English and prefixed with "Search Tabs:".

### Development
- `package.json` with `build`, `check:bundle`, `test` and `package` scripts (no dependencies).
- Tests run on `node:test`, so each case reports on its own; new tests cover CSS scoping, cross-tab sync, migration, pruning, colour sort, the All Sheets pass-through, click-outside and packaging.
- `npm run package` builds `dist/search-tabs-<version>.zip` from an allowlist of runtime files.
- GitHub Actions CI checks the bundle, runs the tests on Node 20 and 22, and uploads the zip.
- Removed the empty `requirement/` page and the finished `CODE_REVIEW*.md` notes (still in git history).

## [3.5.3] - 2026-12-02

### Fixed
- Clicking Google Sheets’ **All Sheets** button leaves the popup open. The follow-up click no longer arrives after the open and toggles it shut.

## [3.5.2] - 2026-12-02

### Fixed
- The sheet tab bar always keeps at least one visible tab. If stored hidden names cover every tab, the active sheet (or the first tab) is shown again and removed from storage.
- Hide Visible does nothing when the active sheet cannot be detected, instead of hiding every tab.

## [3.5.1] - 2026-12-02

### Fixed
- Opening the popup from Google Sheets’ **All Sheets** button keeps focus in the search field. The click is captured before Sheets opens its sheet menu, and focus is reclaimed if Sheets moves it back to the grid.

## [3.5.0] - 2026-11-29

### Removed
- Favorites: star (★) button on tab rows, Favorite quick filter, and `favoriteTabs` storage APIs
- Leftover `favoriteTabs` / `gstf:favoriteTabs:*` keys are purged on storage hydrate

## [3.4.8] - 2026-11-29

### Changed
- Green scrollbar styling is scoped to `#sheetTabPopup` only, so Google Sheets grid scrollbars keep their default look

## [3.4.7] - 2026-11-29

### Changed
- Content scripts ship as one generated IIFE (`src/content/content.bundle.js`) so helpers and popup APIs stay off the content-script global scope; rebuild with `node scripts/build-content.js`

## [3.4.6] - 2026-11-13

### Fixed
- “Show floating button” preference now persists across sheet reload (re-applies visibility after `chrome.storage` hydrate)

## [3.4.0] - 2026-11-01

### Fixed
- Hidden-tab apply no longer leaks intervals, re-hides a tab the user just showed, or hides Sheets `.goog-menu`
- Legacy `hiddenTabs` / `historyTabs` / `favoriteTabs` migrate once to the first spreadsheet and are then removed
- Floating-button toggle binds even if the popup opens before the button exists
- Reopening the popup reapplies the active quick filter and sort
- Blank or whitespace search no longer hides every tab; empty query keeps the selected sort
- All Sheets hook matches more locales, rebinds if Sheets recreates the button, and stops observing after 60s
- Hide/show/history target the matching sheet tab by index when possible
- Stats ignore Sheets-owned `aria-hidden`
- Published `/spreadsheets/d/e/{id}` URLs no longer share storage id `e`
- `Ctrl+Shift+S` and `Ctrl+Alt+S` no longer open the popup
- Vietnamese search maps `đ`/`Đ` to `d`
- Clicking a hidden tab unhides it before activating
- Theme and font scale are validated on write
- Floating button label uses `Cmd + S` on macOS

### Changed
- Tab names and UI prefs now prefer `chrome.storage.local`, with a one-time migrate off page `localStorage`
- Popup footer shows the extension version from the manifest

### Removed
- Decorative snowfall overlay on the popup

## [3.3.3] - 2026-10-27

### Changed
- **Sheet scrollbars**: Horizontal and vertical scrollbar thumbs are `#00FF7F` instead of the purple `#667eea` → `#764ba2` gradient. These rules are unscoped because `popup.css` is injected into Google Sheets, so they restyle the spreadsheet scrollbars as well as the popup.

## [3.3.2] - 2026-09-11

### Changed
- **Snowflake colors**: Light theme flakes are `#009FE3`; dark theme flakes remain `#FFFFFF`

## [3.3.1] - 2026-09-09

### Changed
- **Snowflake colors**: Light theme flakes are `#99FFFF`; dark theme flakes are `#FFFFFF`

## [3.3.0] - 2026-09-06

### Fixed
- **Recent Searches persist**: Stopped clearing history on every page load
- **XSS in tab names**: Render history and tab labels with `textContent` instead of unescaped `innerHTML`
- **Per-spreadsheet storage**: Scope `hiddenTabs`, `historyTabs`, and `favoriteTabs` to the spreadsheet ID so workbooks no longer share hide/favorite/history state. Legacy unscoped keys are still read as a fallback

## [3.2.0] - 2026-09-05

### Added
- **Popup snowfall**: Decorative falling-snow overlay on the tab finder popup
  - Does not intercept clicks or keyboard input
  - Theme-aware flake color for light and dark modes
  - Honors `prefers-reduced-motion`

### Changed
- Removed leftover unused Christmas snowfall keyframes from `popup.css`

## [2.9.0] - 2026-05-08

### Added
- **Favorites**: Mark/unmark tabs with a star button and persist with `localStorage` (`favoriteTabs`)
- **Quick Filters**: Added fast filtering chips in popup:
  - `All`
  - `Visible`
  - `Hidden`
  - `Favorite`
- **Undo for Bulk Actions**: Added temporary undo bar for:
  - `Hide Visible`
  - `Show Hidden`
- **Theme Mode Selector**:
  - `Auto`
  - `Light`
  - `Dark`
  - Persisted via `popupThemeMode`
- **Font Size Selector**:
  - `Small (90%)`
  - `Default (100%)`
  - `Medium (110%)`
  - `Large (120%)`
  - `XL (130%)`
  - Persisted via `popupFontScale`

### Changed
- **UI Refresh v1/v1.1**:
  - Refactored popup UI to cleaner/compact visual style
  - Reduced inline styling and moved more presentation logic to CSS classes
  - Improved spacing and readability for long tab lists
- **Dark Mode Improvements**:
  - Introduced theme tokens for easier customization
  - Improved contrast and clarity in dark mode
  - Improved active tab highlighting in dark mode
- **Keyboard/Selection UX**:
  - Better selected-row visibility while navigating results with keyboard

### Technical
- Updated `README.md` to match current functionality and structure
- Expanded `localStorage` usage to support user personalization and productivity features
- Preserved existing tab management/search flows while layering new controls and filters

## [2.4.0] - 2025-11-15

### Changed
- **Major Refactoring**: Restructured project for better maintainability
  - Separated CSS into dedicated stylesheets (`popup.css`, `button.css`)
  - Modularized JavaScript into separate files:
    - `constants.js` - Configuration and constants
    - `helpers.js` - Utility helper functions
    - `search.js` - Search algorithm and scoring
    - `storage.js` - LocalStorage management
    - `ui.js` - UI components and popup (to be created)
    - `eventHandlers.js` - Event listeners (to be created)
    - `content.js` - Main content script
  - Improved code organization and readability

### Added
- `.gitignore` file for version control
- `CHANGELOG.md` for tracking changes
- Development tooling configuration

### Technical
- Better separation of concerns
- More maintainable codebase
- Easier testing and debugging
- Improved documentation

## [2.3.0] - Previous Version

### Added
- Enhanced search algorithm with score-based matching
- Improved Vietnamese diacritics support
- Bulk hide/show functionality
- Statistics dashboard
- Better keyboard navigation
- UI/UX improvements with modern design

### Features
- Smart tab search with fuzzy matching
- Tab management (hide/show)
- Advanced sorting (default, alphabetical, color, recent)
- Recent history tracking (last 10 tabs)
- Keyboard shortcuts (Ctrl+S to open)
- Duplicate tab detection
- Color indicators for tabs

## [1.0.0] - Initial Release

### Added
- Basic tab search functionality
- Tab switching capability
- Simple popup interface
- Google Sheets integration
