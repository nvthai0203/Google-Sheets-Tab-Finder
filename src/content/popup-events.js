// Popup event bindings: settings, search, filters, keyboard nav

function bindPopupHandlers(popup) {
  bindPopupSettings(popup);
  bindSearchHandlers(popup);
  bindQuickFilters(popup);
}

function bindFloatingButtonToggle(popup) {
  const toggleBtn = popup?.querySelector("#toggleFloatingBtn");
  if (!toggleBtn) return false;

  const syncToggle = () => {
    const devBtn = document.getElementById("openSheetPopup");
    toggleBtn.checked = devBtn ? devBtn.style.display !== "none" : isButtonVisible();
  };

  if (!toggleBtn.dataset.bound) {
    toggleBtn.dataset.bound = "true";
    toggleBtn.addEventListener("change", function () {
      const devBtn = document.getElementById("openSheetPopup");
      if (devBtn) {
        devBtn.style.display = this.checked ? "block" : "none";
      }
      setButtonVisible(this.checked);
    });
  }

  syncToggle();
  return true;
}

function bindPopupSettings(popup) {
  const themeModeSelect = popup.querySelector("#themeMode");
  if (themeModeSelect && !themeModeSelect.dataset.bound) {
    themeModeSelect.dataset.bound = "true";
    themeModeSelect.value = getThemeMode();
    themeModeSelect.addEventListener("change", () => {
      const mode = themeModeSelect.value;
      setThemeMode(mode);
      applyPopupTheme(popup, mode);
    });
  }

  const fontSizeSelect = popup.querySelector("#fontSizeMode");
  if (fontSizeSelect && !fontSizeSelect.dataset.bound) {
    fontSizeSelect.dataset.bound = "true";
    fontSizeSelect.value = getPopupFontScale();
    fontSizeSelect.addEventListener("change", () => {
      const scale = fontSizeSelect.value;
      setPopupFontScale(scale);
      applyPopupFontScale(popup, scale);
    });
  }

  bindFloatingButtonToggle(popup);

  const closeBtn = document.getElementById("closePopup");
  if (closeBtn && !closeBtn.dataset.bound) {
    closeBtn.dataset.bound = "true";
    closeBtn.addEventListener("click", () => hidePopup(popup));
  }
}

/**
 * Row that keyboard focus (selected-tab) starts on.
 * With a search query, the best match (row 0), so Enter opens it.
 * Without one, the real Sheets active tab when it is listed, so the list does
 * not look like it has a second "active" row. The exception: when favorites are
 * pinned on top and the active tab is not one, start on the first favorite, or
 * scrolling down to the active tab would push the favorites out of view.
 * @param {HTMLElement[]} ordered rows in display order
 * @param {string} query
 * @returns {number}
 */
function getInitialSelectedIndex(ordered, query) {
  if (!isBlankSearchQuery(query)) return 0;
  const activeIndex = ordered.findIndex((li) => li.classList?.contains?.("active-tab-item"));
  if (activeIndex < 0) return 0;
  const isFavorite = (li) => li.dataset?.isFavorite === "true";
  return isFavorite(ordered[0]) && !isFavorite(ordered[activeIndex]) ? 0 : activeIndex;
}

/** What to say when no row is listed; empty when the empty list explains itself. */
function getEmptyListMessage(query, quickFilter) {
  if (!isBlankSearchQuery(query)) return "🔍 No sheet matches your search";
  if (quickFilter === "favorite") return "No favorites yet. Point at a tab and click its star.";
  return "";
}

/**
 * Whether a keydown belongs to an IME composition (Vietnamese, Japanese,
 * Chinese… input methods). Enter there commits the typed text; it must not
 * also open a tab. keyCode 229 covers browsers that fire keydown before
 * setting isComposing.
 */
function isImeKeyEvent(event) {
  return Boolean(event && (event.isComposing || event.keyCode === 229));
}

function refreshTabListView(popup) {
  const searchInput = popup.querySelector("#searchTabs");
  const tabListEl = popup.querySelector("#tabList");
  if (!tabListEl) return [];

  const q = searchInput?.value || "";
  const currentQuickFilter = popup.dataset.quickFilter || "all";
  const items = [...tabListEl.querySelectorAll("li")].filter((li) => li.id !== "tabNotFound");
  // Sort before scoring: the DOM order is left over from the previous query, so
  // equally good matches would otherwise depend on what was typed before.
  const sorted = pinFavoriteItems(sortTabItems(items, popup.querySelector("#sortTabs")?.value || "default"));
  const ordered = filterAndSortTabs(q, sorted, { quickFilter: currentQuickFilter }).map((hit) => hit.li);

  ordered.forEach((li) => tabListEl.appendChild(li));

  let notFound = document.getElementById("tabNotFound");
  const emptyMessage = ordered.length === 0 ? getEmptyListMessage(q, currentQuickFilter) : "";
  if (emptyMessage) {
    if (!notFound) {
      notFound = document.createElement("li");
      notFound.id = "tabNotFound";
      notFound.style.textAlign = "center";
      notFound.style.padding = "20px";
      notFound.style.color = "#888";
      notFound.style.fontSize = "18px";
      tabListEl.appendChild(notFound);
    }
    notFound.textContent = emptyMessage;
  } else if (notFound) {
    notFound.remove();
  }

  popupSelectedIndex = getInitialSelectedIndex(ordered, q);
  if (ordered.length > 0) {
    ordered.forEach((li) => li.classList.remove("selected-tab"));
    const focused = ordered[popupSelectedIndex];
    focused.classList.add("selected-tab");
    focused.scrollIntoView?.({ block: "nearest" });
  }

  return ordered;
}

function bindSearchHandlers(popup) {
  const searchInput = popup.querySelector("#searchTabs");
  if (!searchInput || searchInput.dataset.bound) return;

  searchInput.dataset.bound = "true";

  searchInput.addEventListener("input", () => {
    refreshTabListView(popup);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (isImeKeyEvent(e)) return;

    const visibleItems = [
      ...document.querySelectorAll("#sheetTabPopup #tabList li"),
    ].filter((li) => li.style.display !== "none" && li.id !== "tabNotFound");

    if (!visibleItems.length) return;

    if (e.key === CONFIG.SHORTCUTS.NAVIGATE_DOWN) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.classList.remove("selected-tab");
      popupSelectedIndex = (popupSelectedIndex + 1) % visibleItems.length;
      visibleItems[popupSelectedIndex]?.classList.add("selected-tab");
      visibleItems[popupSelectedIndex]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === CONFIG.SHORTCUTS.NAVIGATE_UP) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.classList.remove("selected-tab");
      popupSelectedIndex =
        popupSelectedIndex === 0
          ? visibleItems.length - 1
          : popupSelectedIndex - 1;
      visibleItems[popupSelectedIndex]?.classList.add("selected-tab");
      visibleItems[popupSelectedIndex]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === CONFIG.SHORTCUTS.SELECT) {
      e.preventDefault();
      visibleItems[popupSelectedIndex]?.click();
    }
  });
}

function bindQuickFilters(popup) {
  const quickFilterButtons = popup.querySelectorAll(".quick-filter-btn");
  if (!quickFilterButtons.length || popup.dataset.filtersBound) return;

  popup.dataset.filtersBound = "true";

  quickFilterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter || "all";
      popup.dataset.quickFilter = filter;
      quickFilterButtons.forEach((btn) =>
        btn.classList.toggle("active", btn === button)
      );
      refreshTabListView(popup);
    });
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    bindPopupHandlers,
    bindFloatingButtonToggle,
    bindPopupSettings,
    getInitialSelectedIndex,
    isImeKeyEvent,
    refreshTabListView,
    bindSearchHandlers,
    bindQuickFilters
  };
}
