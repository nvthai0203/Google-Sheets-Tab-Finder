# Changelog

All notable changes to the Google Sheets Tab Finder extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
