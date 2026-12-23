// Extension entry point: floating button, shortcuts, init

function applyFloatingButtonVisibility(button) {
  if (!button || !button.style) return button;
  button.style.display = isButtonVisible() ? "block" : "none";
  return button;
}

/**
 * The manifest matches every docs.google.com/spreadsheets/* URL, including the
 * Sheets home page and published/read-only views, which have no tab bar.
 * The UI (button, shortcut, All Sheets hook) runs only in the editor.
 */
function isExtensionUiPage() {
  return typeof isSpreadsheetEditorPage !== "function" || isSpreadsheetEditorPage();
}

function addPopupButton() {
  if (typeof document === "undefined" || !document.body) return null;
  if (!isExtensionUiPage()) return null;
  const existing = document.getElementById("openSheetPopup");
  if (existing) {
    existing.textContent = `All Tabs (${getOpenPopupShortcutLabel()})`;
    // Re-apply after chrome.storage hydrate: an early boot may have created
    // the button with the default visible state before preference was loaded.
    return applyFloatingButtonVisibility(existing);
  }

  const button = document.createElement("button");
  button.id = "openSheetPopup";
  button.textContent = `All Tabs (${getOpenPopupShortcutLabel()})`;
  applyFloatingButtonVisibility(button);
  button.addEventListener("click", toggleSheetTabsPopup);
  document.body.appendChild(button);
  return button;
}

function onOpenPopupShortcut(event) {
  // Elsewhere (e.g. Sheets home) leave Ctrl/Cmd+S to the page and browser.
  if (!isExtensionUiPage()) return false;
  if (!isOpenPopupChord(event)) return false;
  // Also swallow auto-repeats, or Chrome's "Save page" dialog would open.
  event.preventDefault();
  if (!shouldOpenPopupShortcut(event)) return false;
  toggleSheetTabsPopup();
  return true;
}

document.addEventListener("keydown", onOpenPopupShortcut);

/**
 * Another Sheets tab changed storage: bring this tab in line with it.
 * @param {string[]} keys
 */
function onStorageChangedInOtherTab(keys) {
  if (!Array.isArray(keys) || keys.length === 0) return;

  const hiddenKey = scopedStorageKey(CONFIG.STORAGE_KEYS.HIDDEN_TABS);
  if (keys.includes(hiddenKey)) {
    const hiddenSet = new Set(getHiddenTabs());
    const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
    if (popup && popup.dataset?.ready === "true" && popup.style.display === "block") {
      syncTabListFromHiddenSet(hiddenSet, popup.querySelector("#searchTabs"), popup._updateStats);
    } else {
      syncSheetTabsToHiddenSet(hiddenSet);
    }
  }

  if (keys.includes(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE)) {
    addPopupButton();
  }

  const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
  if (popup && popup.dataset?.ready === "true") {
    if (keys.includes(scopedStorageKey(CONFIG.STORAGE_KEYS.FAVORITE_TABS)) && isPopupOpen(popup)) {
      syncFavoriteRows(popup);
    }
    if (keys.includes(CONFIG.STORAGE_KEYS.POPUP_THEME_MODE)) applyPopupTheme(popup);
    if (keys.includes(CONFIG.STORAGE_KEYS.POPUP_FONT_SCALE)) applyPopupFontScale(popup);
    if (keys.includes(CONFIG.STORAGE_KEYS.BUTTON_VISIBLE)) bindFloatingButtonToggle(popup);
  }
}

if (typeof onExternalStorageChange === "function") {
  onExternalStorageChange(onStorageChangedInOtherTab);
}

function onContextLost() {
  const popup = typeof getSheetTabPopup === "function" ? getSheetTabPopup() : null;
  if (popup && popup.dataset?.ready === "true" && popup.style.display === "block") {
    showContextLostNoticeIfNeeded(popup);
  }
}

if (typeof onExtensionContextLost === "function") {
  onExtensionContextLost(onContextLost);
}

function bootExtensionUi() {
  addPopupButton();
}

function bootExtensionAfterSheetsReady() {
  if (!isExtensionUiPage()) return;
  addPopupButton();
  applyHiddenTabsFromStorage();
  attachPopupTriggerToAllSheetsButton();
}

if (typeof hydrateExtensionStorage === "function") {
  hydrateExtensionStorage()
    .then(() => {
      bootExtensionUi();
      // Re-apply after cache is ready so early empty reads cannot skip hides.
      if (typeof applyHiddenTabsFromStorage === "function") {
        applyHiddenTabsFromStorage();
      }
    })
    .catch(bootExtensionUi);
} else {
  bootExtensionUi();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootExtensionUi, { once: true });
  } else {
    bootExtensionUi();
  }
}

function scheduleBootAfterSheetsReady() {
  setTimeout(bootExtensionAfterSheetsReady, CONFIG.INIT_DELAY);
}

// Chrome injects content scripts at document_idle, which can be after
// window.onload. Waiting for "load" then would never bind the All Sheets hook.
if (typeof document !== "undefined" && document.readyState === "complete") {
  scheduleBootAfterSheetsReady();
} else {
  window.addEventListener("load", scheduleBootAfterSheetsReady, { once: true });
}

window.addEventListener("pagehide", () => {
  if (typeof stopAllSheetsObserver === "function") stopAllSheetsObserver();
});

// Coming back from the back/forward cache: pagehide stopped the observers.
window.addEventListener("pageshow", (event) => {
  if (event && event.persisted) bootExtensionAfterSheetsReady();
});

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    applyFloatingButtonVisibility,
    addPopupButton,
    isExtensionUiPage,
    onOpenPopupShortcut,
    onStorageChangedInOtherTab,
    bootExtensionUi,
    bootExtensionAfterSheetsReady
  };
}
