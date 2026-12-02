// Popup shell: create element, toggle visibility, theme/font

let popupSelectedIndex = 0;
let allSheetsObserver = null;
let allSheetsObserveTimer = null;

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

function hidePopup(popup) {
  if (popup) popup.style.display = "none";
  if (typeof stopApplyingHiddenTabs === "function") {
    stopApplyingHiddenTabs();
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
  document.body.appendChild(popup);
  return popup;
}

function loadPopupHtml(popup) {
  return fetch(chrome.runtime.getURL("src/content/popup.html"))
    .then((response) => response.text())
    .then((html) => {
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

function toggleSheetTabsPopup() {
  let popup = getSheetTabPopup();

  if (!popup) {
    popup = createSheetTabPopup();
    loadPopupHtml(popup).catch((error) => {
      console.error("❌ Error loading popup HTML:", error);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === CONFIG.SHORTCUTS.CLOSE_POPUP && popup.style.display === "block") {
        hidePopup(popup);
      }
    });

    return true;
  }

  if (popup.dataset.ready !== "true") {
    console.warn("⚠️ Popup HTML chưa load xong, vui lòng đợi...");
    return false;
  }

  if (popup.style.display === "block") {
    hidePopup(popup);
    return false;
  }

  applyPopupTheme(popup);
  applyPopupFontScale(popup);
  bindFloatingButtonToggle(popup);
  populatePopupContent(popup);
  return true;
}

const ALL_SHEETS_FOCUS_HOLD_MS = 500;
// Chrome delivers the click a few milliseconds after pointerdown, after setTimeout(0).
// A zero-delay flag lets that click toggle the popup shut. Ignore the rest of the gesture.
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

  // pointerdown is followed by mousedown, then a click on a later turn.
  let openedAt = 0;

  const onChromeEvent = (event) => {
    if (!event || (event.button != null && event.button !== 0)) return;
    // Capture phase runs before Sheets' own button listeners, so the native
    // sheet menu never opens and never takes the caret.
    suppressSheetChromeEvent(event);

    const sameGesture = Date.now() - openedAt < ALL_SHEETS_CLICK_SUPPRESS_MS;
    const isPrimaryPress = event.type === "pointerdown" || event.type === "mousedown";
    if (isPrimaryPress) {
      if (sameGesture) return;
      openedAt = Date.now();
      if (toggleSheetTabsPopup()) holdSearchInputFocus(getSheetTabPopup());
      return;
    }

    // Enter/Space synthesizes a click with detail 0 and no preceding press.
    const mouseClick = event.type === "click" && (event.detail || 0) > 0;
    if (event.type === "click" && !(mouseClick && sameGesture) && toggleSheetTabsPopup()) {
      holdSearchInputFocus(getSheetTabPopup());
    }
  };

  ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
    btn.addEventListener(type, onChromeEvent, true);
  });
  btn.dataset.popupBound = "true";
  return true;
}

function stopAllSheetsObserver() {
  allSheetsObserver?.disconnect();
  allSheetsObserver = null;
  if (allSheetsObserveTimer != null) {
    clearTimeout(allSheetsObserveTimer);
    allSheetsObserveTimer = null;
  }
}

function attachPopupTriggerToAllSheetsButton() {
  if (typeof document === "undefined" || !document.body) return;

  const tryBind = () => {
    document.querySelectorAll(".docs-sheet-menu-button").forEach((btn) => {
      if (isAllSheetsButton(btn)) {
        bindAllSheetsButton(btn);
      }
    });
  };

  stopAllSheetsObserver();
  tryBind();

  allSheetsObserver = new MutationObserver(tryBind);
  allSheetsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  allSheetsObserveTimer = setTimeout(() => {
    stopAllSheetsObserver();
  }, CONFIG.ALL_SHEETS_OBSERVE_MS);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyPopupTheme,
    applyPopupFontScale,
    getExtensionVersion,
    applyPopupVersion,
    hidePopup,
    showPopup,
    getSheetTabPopup,
    createSheetTabPopup,
    toggleSheetTabsPopup,
    bindAllSheetsButton,
    holdSearchInputFocus,
    stopHoldingSearchInputFocus: () => searchFocusHoldCleanup(),
    stopAllSheetsObserver,
    attachPopupTriggerToAllSheetsButton
  };
}
