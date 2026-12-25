// Popup shell: create element, toggle visibility, theme/font

let popupSelectedIndex = 0;
let allSheetsObserver = null;
let allSheetsBindScheduled = null;
let openWhenStorageLoads = false;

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

/**
 * Whether the popup is showing or about to. populatePopupContent shows it from
 * a timer; until that runs, a second press must close it, not open it again.
 */
function isPopupOpen(popup) {
  return Boolean(popup) && (popup.style.display === "block" || popup._openTimer != null);
}

function hidePopup(popup) {
  if (popup) {
    popup.style.display = "none";
    clearTimeout(popup._openTimer);
    popup._openTimer = null;
    if (typeof stopWatchingTabsForPopup === "function") stopWatchingTabsForPopup(popup);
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
  isolatePopupEvents(popup);
  document.body.appendChild(popup);
  return popup;
}

// Sheets handles shortcuts on the document: without this, one pressed in the
// search box (Ctrl+F, for example) would act on the spreadsheet.
const POPUP_ISOLATED_EVENTS = ["keydown", "keypress", "keyup", "cut", "copy", "paste"];

/**
 * Keep keyboard and clipboard events inside the popup. The browser's default
 * action (typing, undo in the search box, paste) still happens. Our own
 * shortcuts are handled here because the document never sees these events.
 */
function isolatePopupEvents(popup) {
  POPUP_ISOLATED_EVENTS.forEach((type) => {
    popup.addEventListener(type, (event) => {
      event.stopPropagation();
      if (type !== "keydown") return;
      if (closePopupOnEscape(popup, event)) return;
      if (typeof onOpenPopupShortcut === "function") onOpenPopupShortcut(event);
    });
  });
}

/**
 * Close the open popup on Escape, unless Escape cancels an IME composition.
 * @returns {boolean} true if the popup was closed
 */
function closePopupOnEscape(popup, event) {
  if (event?.key !== CONFIG.SHORTCUTS.CLOSE_POPUP || !isPopupOpen(popup)) return false;
  if (typeof isImeKeyEvent === "function" && isImeKeyEvent(event)) return false;
  hidePopup(popup);
  return true;
}

/**
 * Popup markup. scripts/build-content.js inlines src/content/popup.html into
 * the bundle as POPUP_HTML, so no web-accessible resource or fetch is needed
 * (a web-accessible file would let any docs.google.com page detect the
 * extension). Node tests set global.POPUP_HTML themselves.
 * @returns {string}
 */
function getPopupHtml() {
  return typeof POPUP_HTML === "string" ? POPUP_HTML : "";
}

function loadPopupHtml(popup) {
  return Promise.resolve(getPopupHtml())
    .then((html) => {
      if (!html) throw new Error("Popup markup is missing from the bundle");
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

/**
 * While saved data is still being read, remember the press and open the popup
 * once it is there. Opened earlier, the popup would show empty lists, and a star
 * or a tab switch would save over the favorites and history. A second press
 * cancels, as it would close an open popup.
 * @returns {boolean} true if the press was handled here
 */
function deferToggleUntilStorageLoads() {
  if (typeof isStorageLoading !== "function" || !isStorageLoading()) return false;
  openWhenStorageLoads = !openWhenStorageLoads;
  if (openWhenStorageLoads) {
    onStorageLoaded(() => {
      if (!openWhenStorageLoads) return;
      openWhenStorageLoads = false;
      toggleSheetTabsPopup();
    });
  }
  return true;
}

function toggleSheetTabsPopup() {
  if (deferToggleUntilStorageLoads()) return false;

  let popup = getSheetTabPopup();

  if (!popup) {
    popup = createSheetTabPopup();
    loadPopupHtml(popup).catch((error) => {
      console.error("Search Tabs: failed to load the popup:", error);
    });

    // For presses while focus is outside the popup.
    document.addEventListener("keydown", (e) => closePopupOnEscape(popup, e));
    document.addEventListener("mousedown", (e) => closePopupOnOutsidePress(popup, e), true);

    return true;
  }

  if (popup.dataset.ready !== "true") {
    console.warn("Search Tabs: the popup is still loading.");
    return false;
  }

  if (isPopupOpen(popup)) {
    hidePopup(popup);
    return false;
  }

  applyPopupTheme(popup);
  applyPopupFontScale(popup);
  bindFloatingButtonToggle(popup);
  populatePopupContent(popup);
  return true;
}

/**
 * Whether a press lands on something that toggles the popup itself. Those
 * handlers toggle on their own; closing here first would reopen it at once.
 * Shift/Alt + All Sheets opens Sheets' native menu, so that one counts as outside.
 */
function isPopupTriggerTarget(target, event) {
  if (!target || typeof target.closest !== "function") return false;
  if (target.closest("#openSheetPopup")) return true;
  if (event?.shiftKey || event?.altKey) return false;
  const menuButton = target.closest(CONFIG.SELECTORS.SHEET_MENU_BUTTON);
  return Boolean(menuButton) && isAllSheetsButton(menuButton);
}

/**
 * Close the open popup when the user presses anywhere outside it.
 * @returns {boolean} true if the popup was closed
 */
function closePopupOnOutsidePress(popup, event) {
  if (!popup || popup.style.display !== "block") return false;
  if (event && event.button != null && event.button !== 0) return false;
  const target = event?.target;
  if (!target || (typeof popup.contains === "function" && popup.contains(target))) return false;
  if (isPopupTriggerTarget(target, event)) return false;
  hidePopup(popup);
  return true;
}

const ALL_SHEETS_FOCUS_HOLD_MS = 500;
// A second press this soon is a double click and does not close the popup again.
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

  // One press arrives as pointerdown, mousedown and, on release, click. Only the
  // first of them toggles. The click can come any time later (a long press, or a
  // page busy drawing the list), so the press is remembered, not timed.
  let openedAt = 0;
  let press = null; // type of the last press event whose click is still to come

  const onChromeEvent = (event) => {
    if (!event || (event.button != null && event.button !== 0)) return;
    // Shift/Alt + click falls through to Sheets' native All Sheets menu, which
    // is still needed to unhide sheets hidden with Sheets' own "Hide sheet".
    if (event.shiftKey || event.altKey) return;
    // Capture phase runs before Sheets' own button listeners, so the native
    // sheet menu never opens and never takes the caret.
    suppressSheetChromeEvent(event);

    const sameGesture = Date.now() - openedAt < ALL_SHEETS_CLICK_SUPPRESS_MS;
    const isPrimaryPress = event.type === "pointerdown" || event.type === "mousedown";
    if (isPrimaryPress) {
      const continuesPress = event.type === "mousedown" && press === "pointerdown";
      press = event.type;
      if (continuesPress || sameGesture) return;
      openedAt = Date.now();
      if (toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
      return;
    }

    // Enter/Space synthesizes a click with detail 0 and no preceding press.
    if (event.type !== "click") return;
    const mouseClick = (event.detail || 0) > 0;
    const endsPress = mouseClick && (press !== null || sameGesture);
    press = null;
    if (!endsPress && toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
  };

  ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
    btn.addEventListener(type, onChromeEvent, true);
  });
  btn.dataset.popupBound = "true";
  return true;
}

function cancelScheduledAllSheetsBind() {
  if (allSheetsBindScheduled == null) return;
  if (allSheetsBindScheduled.type === "raf" && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(allSheetsBindScheduled.id);
  } else {
    clearTimeout(allSheetsBindScheduled.id);
  }
  allSheetsBindScheduled = null;
}

function stopAllSheetsObserver() {
  allSheetsObserver?.disconnect();
  allSheetsObserver = null;
  cancelScheduledAllSheetsBind();
}

function bindAllSheetsButtonsNow() {
  let bound = 0;
  document.querySelectorAll(CONFIG.SELECTORS.SHEET_MENU_BUTTON).forEach((btn) => {
    if (isAllSheetsButton(btn) && bindAllSheetsButton(btn)) bound += 1;
  });
  return bound;
}

/**
 * After Sheets changes the page, hook a new All Sheets button and hide tabs in a
 * new tab bar. Runs at most once per frame, however many mutation batches Sheets
 * produces in between.
 */
function scheduleAllSheetsBind() {
  if (allSheetsBindScheduled != null) return false;
  const run = () => {
    allSheetsBindScheduled = null;
    bindAllSheetsButtonsNow();
    if (typeof ensureHiddenTabsWatched === "function") ensureHiddenTabsWatched();
  };
  allSheetsBindScheduled = typeof requestAnimationFrame === "function"
    ? { type: "raf", id: requestAnimationFrame(run) }
    : { type: "timeout", id: setTimeout(run, 16) };
  return true;
}

/**
 * Bind the All Sheets button now and whenever Sheets re-renders it.
 * The observer stays for the whole session (Sheets can rebuild the tab bar at
 * any time, e.g. on resize); the per-frame throttle keeps it cheap.
 */
function attachPopupTriggerToAllSheetsButton() {
  if (typeof document === "undefined" || !document.body) return;

  stopAllSheetsObserver();
  bindAllSheetsButtonsNow();

  allSheetsObserver = new MutationObserver(scheduleAllSheetsBind);
  allSheetsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyPopupTheme,
    applyPopupFontScale,
    getExtensionVersion,
    applyPopupVersion,
    isPopupOpen,
    hidePopup,
    showPopup,
    isolatePopupEvents,
    closePopupOnEscape,
    getSheetTabPopup,
    createSheetTabPopup,
    getPopupHtml,
    loadPopupHtml,
    isPopupTriggerTarget,
    closePopupOnOutsidePress,
    toggleSheetTabsPopup,
    bindAllSheetsButton,
    holdSearchInputFocus,
    stopHoldingSearchInputFocus: () => searchFocusHoldCleanup(),
    stopAllSheetsObserver,
    scheduleAllSheetsBind,
    bindAllSheetsButtonsNow,
    attachPopupTriggerToAllSheetsButton
  };
}
