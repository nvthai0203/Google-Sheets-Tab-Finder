// Popup content: history, tab list, sort, bulk hide/show

function getListItemName(li) {
  return li?.dataset?.tabName || li?.querySelector("strong")?.textContent?.trim() || "";
}

function findListItemByTabIndex(index) {
  return document.querySelector(`#tabList li[data-tab-index="${index}"]`);
}

function findListItemByTabName(tabName) {
  return [...document.querySelectorAll("#tabList li")].find(
    (item) => getListItemName(item) === tabName
  );
}

function updateListItemHiddenState(li, isHidden) {
  if (!li) return;
  li.dataset.isHidden = isHidden ? "true" : "false";
  const st = li.querySelector("strong");
  if (st) {
    st.style.color = isHidden ? "var(--ui-text-muted)" : "var(--ui-text)";
  }
}

function syncTabListFromHiddenSet(hiddenSet, searchInput, updateStats) {
  getSheetTabs().forEach((tab, index) => {
    const name = getSheetTabName(tab);
    if (!name) return;
    setSheetTabHidden(tab, hiddenSet.has(name));
    const li = findListItemByTabIndex(index) || findListItemByTabName(name);
    updateListItemHiddenState(li, hiddenSet.has(name) || isSheetsHiddenTabElement(tab));
  });

  const keptName = typeof keepOneSheetTabVisible === "function"
    ? keepOneSheetTabVisible(hiddenSet)
    : null;
  if (keptName) {
    getSheetTabs().forEach((tab, index) => {
      if (getSheetTabName(tab) !== keptName) return;
      updateListItemHiddenState(findListItemByTabIndex(index) || findListItemByTabName(keptName), false);
    });
  }
  fitTabStrip();

  const popup = getSheetTabPopup?.() || searchInput?.closest("#sheetTabPopup");
  syncMissingTabRows(popup, hiddenSet, updateStats);
  if (popup && typeof refreshTabListView === "function") {
    refreshTabListView(popup);
  } else {
    searchInput?.dispatchEvent(new Event("input"));
  }
  updateStats?.();
}

/**
 * Rebuild the rows for names that are hidden in storage but have no tab in the
 * bar (the sheet was renamed, deleted or hidden by Sheets). They exist only
 * while the name is in the hidden set.
 */
function syncMissingTabRows(popup, hiddenSet, updateStats) {
  const tabList = popup?.querySelector?.("#tabList");
  if (!tabList) return;

  tabList.querySelectorAll("li").forEach((li) => {
    if (li.dataset.missingFromBar === "true") li.remove();
  });
  const inBar = new Set(getAllTabNames());
  const firstIndex = getSheetTabs().length;
  [...hiddenSet]
    .filter((name) => name && !inBar.has(name))
    .forEach((tabText, offset) => {
      appendTabListItem(popup, tabList, updateStats, {
        tabText,
        index: firstIndex + offset,
        isHidden: true,
        missingFromBar: true
      });
    });
}

function renderHistoryList(popup, historyList) {
  if (!historyList) return;

  historyList.replaceChildren();
  const historyTabs = getHistoryTabs();

  historyTabs.forEach((tabName, index) => {
    const li = document.createElement("li");
    li.classList.add("history-item");

    const content = document.createElement("div");
    content.className = "history-item-content";

    const rank = document.createElement("span");
    rank.className = "history-rank";
    rank.textContent = String(index + 1);

    const name = document.createElement("span");
    name.className = "history-tab-name";
    name.textContent = tabName;

    content.append(rank, name);
    li.appendChild(content);
    li.title = `Click to switch to "${tabName}"`;

    li.addEventListener("click", () => {
      const elTab = findSheetTabByName(tabName);
      if (elTab) {
        activateSheetTab(elTab, tabName, popup);
      } else {
        showPopupNotice(popup, `"${tabName}" is not in this spreadsheet anymore.`);
      }
    });

    historyList.appendChild(li);
  });
}

/**
 * Show a short message in the popup's undo bar (no Undo button).
 * Falls back to the console before the bar is wired up.
 */
function showPopupNotice(popup, message) {
  if (typeof popup?._showNotice === "function") {
    popup._showNotice(message);
    return true;
  }
  console.warn(`Search Tabs: ${message}`);
  return false;
}

const CONTEXT_LOST_NOTICE = "Search Tabs was updated. Reload this page to save your changes.";
const READ_FAILED_NOTICE = "Your saved tabs could not be loaded. Reload this page; changes are not saved until then.";

/**
 * After an extension update the old content script keeps running but can no
 * longer save; after a failed read it must not. Tell the user while the popup
 * is open.
 * @returns {boolean} whether a notice was shown
 */
function showContextLostNoticeIfNeeded(popup) {
  if (typeof isExtensionContextLost === "function" && isExtensionContextLost()) {
    return showPopupNotice(popup, CONTEXT_LOST_NOTICE);
  }
  if (typeof isStorageReadFailed === "function" && isStorageReadFailed()) {
    return showPopupNotice(popup, READ_FAILED_NOTICE);
  }
  return false;
}

/**
 * Parse a computed CSS colour ("rgb(r, g, b)" / "rgba(r, g, b, a)").
 * @returns {{ hue: number, saturation: number, lightness: number } | null}
 *   null when the tab has no colour (missing indicator or fully transparent).
 */
function parseTabColor(color) {
  const match = String(color || "").match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i);
  if (!match) return null;
  const alphaRaw = match[4];
  const alpha = alphaRaw == null
    ? 1
    : alphaRaw.endsWith("%") ? parseFloat(alphaRaw) / 100 : parseFloat(alphaRaw);
  if (alpha === 0) return null;

  const [r, g, b] = [match[1], match[2], match[3]].map((v) => Number(v) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { hue: 0, saturation: 0, lightness };

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  return { hue, saturation, lightness };
}

/**
 * Order for "By Color": coloured tabs by hue (greys after the rainbow, then
 * by lightness), tabs without a colour last, ties by name.
 */
function compareTabColors(colorA, colorB) {
  const a = parseTabColor(colorA);
  const b = parseTabColor(colorB);
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  const greyA = a.saturation < 0.08;
  const greyB = b.saturation < 0.08;
  if (greyA !== greyB) return greyA ? 1 : -1;
  if (!greyA && Math.round(a.hue) !== Math.round(b.hue)) return a.hue - b.hue;
  return a.lightness - b.lightness;
}

function sortTabItems(items, sortType = "default") {
  const list = [...items];

  switch (sortType) {
    case "alphabetical":
      return list.sort((a, b) =>
        getListItemName(a).toLowerCase().localeCompare(getListItemName(b).toLowerCase())
      );

    case "color":
      return list.sort((a, b) => {
        const colorA = a.dataset?.tabColor || a.querySelector("span")?.style.color || "";
        const colorB = b.dataset?.tabColor || b.querySelector("span")?.style.color || "";
        return compareTabColors(colorA, colorB) ||
          getListItemName(a).toLowerCase().localeCompare(getListItemName(b).toLowerCase());
      });

    case "recent": {
      const recentTabs = getHistoryTabs();
      return list.sort((a, b) => {
        const textA = getListItemName(a);
        const textB = getListItemName(b);
        const indexA = recentTabs.indexOf(textA);
        const indexB = recentTabs.indexOf(textB);

        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return textA.localeCompare(textB);
      });
    }

    case "default":
    default:
      return list.sort((a, b) => {
        const indexA = Number(a.dataset?.tabIndex);
        const indexB = Number(b.dataset?.tabIndex);
        if (Number.isFinite(indexA) && Number.isFinite(indexB)) {
          return indexA - indexB;
        }
        const originalOrder = getAllTabNames();
        return originalOrder.indexOf(getListItemName(a)) - originalOrder.indexOf(getListItemName(b));
      });
  }
}

/** Favorites first; the order inside each group stays as it was. */
function pinFavoriteItems(items) {
  const isFavorite = (li) => li.dataset?.isFavorite === "true";
  return [...items.filter(isFavorite), ...items.filter((li) => !isFavorite(li))];
}

function bindSortHandler(popup) {
  const sortSelect = popup.querySelector("#sortTabs");
  if (!sortSelect || sortSelect.dataset.bound) return;

  sortSelect.dataset.bound = "true";
  sortSelect.addEventListener("change", () => {
    refreshTabListView(popup);
  });
}

function ensureBulkActions(popup, searchInput) {
  if (popup._updateStats) return popup._updateStats;

  const hideAllBtn = popup.querySelector("#hideAllTabs");
  const showAllBtn = popup.querySelector("#showAllTabs");
  const undoBar = popup.querySelector("#undoBar");
  const undoMessage = popup.querySelector("#undoMessage");
  const undoActionBtn = popup.querySelector("#undoActionBtn");

  if (!hideAllBtn) return () => {};

  let lastUndoHiddenTabs = null;
  let undoTimer = null;

  const updateStats = () => {
    const { totalTabs, hiddenCount, visibleCount } =
      typeof getHiddenTabStats === "function"
        ? getHiddenTabStats()
        : {
            totalTabs: getSheetTabs().length,
            hiddenCount: getActualHiddenCount(),
            visibleCount: getSheetTabs().length - getActualHiddenCount()
          };
    const statsEl = popup.querySelector("#tabStats");
    if (statsEl) {
      statsEl.textContent = `Total: ${totalTabs} | Hidden: ${hiddenCount} | Visible: ${visibleCount}`;
    }
  };

  const restoreHiddenTabs = (hiddenTabsSnapshot) => {
    const hiddenSet = new Set(hiddenTabsSnapshot || []);
    setHiddenTabs([...hiddenSet]);
    syncTabListFromHiddenSet(hiddenSet, searchInput, updateStats);
  };

  const showUndo = (message, hiddenTabsSnapshot, options = {}) => {
    if (!undoBar || !undoMessage || !undoActionBtn) return;
    const allowUndo = options.allowUndo !== false;
    lastUndoHiddenTabs = allowUndo ? [...(hiddenTabsSnapshot || [])] : null;
    undoMessage.textContent = message;
    undoActionBtn.hidden = !allowUndo;
    undoBar.classList.add("show");
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      undoBar.classList.remove("show");
      lastUndoHiddenTabs = null;
    }, CONFIG.UNDO_TIMEOUT_MS);
  };

  popup._showNotice = (message) => showUndo(message, null, { allowUndo: false });

  undoActionBtn?.addEventListener("click", () => {
    if (!lastUndoHiddenTabs) return;
    restoreHiddenTabs(lastUndoHiddenTabs);
    undoBar?.classList.remove("show");
    lastUndoHiddenTabs = null;
    clearTimeout(undoTimer);
  });

  const setQuickFilter = (filter) => {
    popup.dataset.quickFilter = filter;
    popup.querySelectorAll(".quick-filter-btn").forEach((btn) => {
      btn.classList.toggle("active", (btn.dataset.filter || "all") === filter);
    });
  };

  hideAllBtn.addEventListener("click", () => {
    const activeName = getActiveTabName();
    if (!activeName) {
      showUndo("Could not detect the active sheet. Nothing was hidden.", null, { allowUndo: false });
      return;
    }

    const previousHiddenTabs = getHiddenTabs();

    const visibleLis = [...document.querySelectorAll("#tabList li")].filter(
      (li) => li.style.display !== "none" && li.id !== "tabNotFound"
    );

    const currentHidden = new Set(getHiddenTabs());
    currentHidden.delete(activeName);

    visibleLis.forEach((li) => {
      const name = getListItemName(li);
      // A row without a tab is hidden already, or no longer exists. A sheet
      // hidden with Sheets' own "Hide sheet" is not ours to remember.
      if (!name || li.dataset.missingFromBar === "true" || li.dataset.hiddenBySheets === "true") return;

      if (name === activeName) {
        updateListItemHiddenState(li, false);
        return;
      }

      currentHidden.add(name);
      updateListItemHiddenState(li, true);
    });

    setHiddenTabs([...currentHidden]);
    applyHiddenTabsNow();
    showUndo("Hidden visible tabs.", previousHiddenTabs);

    // Keep the list readable after bulk hide (Visible filter would go empty).
    if ((popup.dataset.quickFilter || "all") === "visible") {
      setQuickFilter("all");
    }

    refreshTabListView(popup);
    updateStats();
  });

  showAllBtn.addEventListener("click", () => {
    const previousHiddenTabs = getHiddenTabs();
    setHiddenTabs([]);

    document.querySelectorAll("#tabList li").forEach((li) => {
      if (li.dataset.hiddenBySheets !== "true") updateListItemHiddenState(li, false);
    });

    showAllExtensionHiddenSheetTabs();
    syncMissingTabRows(popup, new Set(), updateStats);

    showUndo("Shown all hidden tabs.", previousHiddenTabs);

    // Hidden filter would show an empty list after everything is unhidden.
    if ((popup.dataset.quickFilter || "all") === "hidden") {
      setQuickFilter("all");
    }

    refreshTabListView(popup);
    updateStats();
  });

  updateStats();
  popup._updateStats = updateStats;
  return updateStats;
}

/** What the rows show about the tab bar: names in order, sheets hidden by Sheets, the active tab. */
function getTabBarSignature() {
  return JSON.stringify([
    getAllTabNames(),
    getSheetTabs().filter(isSheetsHiddenTabElement).map(getSheetTabName),
    getActiveTabName(),
  ]);
}

function stopWatchingTabsForPopup(popup) {
  popup._tabsObserver?.disconnect();
  popup._tabsObserver = null;
}

/**
 * While the popup is open, rebuild its list when a tab is added, removed,
 * renamed, moved, activated or hidden by Sheets (e.g. by a collaborator).
 */
function watchTabsForPopup(popup, updateStats) {
  stopWatchingTabsForPopup(popup);
  // Sheets can replace the tab strip itself, so watch the bar around it.
  const strip = getTabsContainer();
  const target = strip?.closest?.(CONFIG.SELECTORS.SHEET_BUTTON_BAR) || strip?.parentElement || strip;
  if (!target || typeof MutationObserver !== "function") return false;

  let signature = getTabBarSignature();
  const refresh = debounce(() => {
    if (!popup._tabsObserver) return;
    const next = getTabBarSignature();
    if (next === signature) return;
    signature = next;
    rebuildTabList(popup, updateStats);
  }, CONFIG.STATS_UPDATE_DEBOUNCE);

  popup._tabsObserver = new MutationObserver(refresh);
  popup._tabsObserver.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style"]
  });
  return true;
}

/** Re-render the rows, keeping the query, the selected row and the scroll position. */
function rebuildTabList(popup, updateStats) {
  refreshKeepingPlace(popup, (tabList) => {
    tabList.replaceChildren();
    renderTabList(popup, tabList, popup.querySelector("#searchTabs"), updateStats);
  });
  updateStats?.();
}

/**
 * Change the rows, then filter and sort them again without moving the selection
 * or the scroll position.
 * @param {(tabList: HTMLElement) => void} change
 */
function refreshKeepingPlace(popup, change) {
  const tabList = popup.querySelector("#tabList");
  if (!tabList) return;

  const rows = [...tabList.querySelectorAll("li")];
  const selectedName = getListItemName(rows.find((li) => li.classList.contains("selected-tab")));
  const scrollTop = tabList.scrollTop;

  change(tabList);
  const ordered = refreshTabListView(popup);

  const index = ordered.findIndex((li) => getListItemName(li) === selectedName);
  if (index >= 0) {
    ordered.forEach((li) => li.classList.remove("selected-tab"));
    ordered[index].classList.add("selected-tab");
    popupSelectedIndex = index;
  }
  tabList.scrollTop = scrollTop;
}

function setRowFavorite(li, isFavorite) {
  li.dataset.isFavorite = isFavorite ? "true" : "false";
  const star = li.querySelector(".favorite-btn");
  if (!star) return;
  star.textContent = isFavorite ? "★" : "☆";
  star.title = isFavorite ? "Remove from favorites" : "Add to favorites";
  star.setAttribute("aria-label", `${star.title}: ${getListItemName(li)}`);
  star.setAttribute("aria-pressed", String(isFavorite));
}

/** Make the stars match storage and move favorites to the top. */
function syncFavoriteRows(popup) {
  const favorites = new Set(getFavoriteTabs());
  refreshKeepingPlace(popup, (tabList) => {
    tabList.querySelectorAll(".tab-item").forEach((li) => {
      setRowFavorite(li, favorites.has(getListItemName(li)));
    });
  });
}

function createFavoriteButton(popup, tabText) {
  const star = document.createElement("button");
  star.type = "button";
  star.className = "favorite-btn";
  star.addEventListener("click", (event) => {
    // The row's own click would open the tab.
    event.stopPropagation();
    toggleFavoriteTab(tabText);
    syncFavoriteRows(popup);
    // Moving the row drops focus to the page, where typing would edit cells.
    popup.querySelector("#searchTabs")?.focus();
  });
  return star;
}

/**
 * The sheet tab a row stands for now. Sheets may have replaced the element the
 * row was built from, and clicking a detached element does nothing.
 */
function resolveRowTab(tab, tabText) {
  const attached = tab && tab.isConnected !== false ? tab : null;
  if (attached && getSheetTabName(attached) === tabText) return attached;
  return findSheetTabByName(tabText) || attached;
}

function appendTabListItem(popup, tabList, updateStats, options) {
  const {
    tab = null,
    tabText,
    index,
    isHidden = false,
    isActive = false,
    color = "",
    missingFromBar = false,
    hiddenBySheets = false,
    isDuplicate = false,
    isFavorite = false
  } = options;

  const li = document.createElement("li");
  const textColor = isHidden ? "var(--ui-text-muted)" : "var(--ui-text)";

  if (isDuplicate) {
    li.style.borderLeft = "3px solid #ff9800";
    li.title = `${tabText} ⚠️ Duplicate name detected`;
  } else if (missingFromBar) {
    li.title = `${tabText} (hidden — not in tab bar)`;
  } else if (hiddenBySheets) {
    li.title = `${tabText} (hidden with Google Sheets' "Hide sheet")`;
  } else {
    li.title = tabText;
  }

  const colorDot = document.createElement("span");
  colorDot.className = "tab-color-dot";
  // Tabs without a colour get no dot; the empty span keeps the names aligned.
  if (parseTabColor(color)) {
    colorDot.textContent = "●";
    colorDot.style.color = color;
  }

  const nameEl = document.createElement("strong");
  nameEl.className = "tab-name";
  nameEl.textContent = tabText;
  nameEl.style.color = textColor;

  li.append(colorDot, nameEl);
  li.classList.add("tab-item");
  li.dataset.isHidden = isHidden ? "true" : "false";
  li.dataset.tabName = tabText;
  li.dataset.tabIndex = String(index);
  li.dataset.tabColor = color;
  if (hiddenBySheets) li.dataset.hiddenBySheets = "true";
  if (missingFromBar) {
    li.dataset.missingFromBar = "true";
  } else {
    li.appendChild(createFavoriteButton(popup, tabText));
    setRowFavorite(li, isFavorite);
  }

  li.addEventListener("click", () => {
    const elTab = resolveRowTab(tab, tabText);
    if (elTab) {
      activateSheetTab(elTab, getSheetTabName(elTab) || tabText, popup);
      return;
    }

    // No such tab in the bar: forget the hidden name, and the row with it.
    showTab(tabText);
    li.remove();
    showPopupNotice(popup, `"${tabText}" is not in the tab bar. Removed it from the list.`);
    refreshTabListView(popup);
    updateStats?.();
  });

  if (isActive) {
    li.classList.add("active-tab-item");
    li.style.fontWeight = "bold";
  }

  tabList.appendChild(li);
  return li;
}

function renderTabList(popup, tabList, searchInput, updateStats) {
  const hiddenTabs = typeof reconcileHiddenTabsWithDom === "function"
    ? reconcileHiddenTabsWithDom()
    : getHiddenTabs();
  const hiddenSet = new Set(hiddenTabs);
  applyHiddenTabsFromStorage();

  const favorites = new Set(getFavoriteTabs());
  const renderedNames = new Set();
  const sheetTabs = getSheetTabs();
  // One pass over the names instead of re-scanning the tab bar per row.
  const duplicateNames = getDuplicateTabNames(sheetTabs.map((tab) => getSheetTabName(tab)).filter(Boolean));

  sheetTabs.forEach((tab, index) => {
    const tabText = getSheetTabName(tab);
    if (!tabText) return;
    const colorIndicator = tab.querySelector(CONFIG.SELECTORS.TAB_COLOR);

    renderedNames.add(tabText);
    let color = "";
    if (colorIndicator) {
      color = window.getComputedStyle(colorIndicator).backgroundColor;
    }

    appendTabListItem(popup, tabList, updateStats, {
      tab,
      tabText,
      index,
      isHidden: hiddenSet.has(tabText) || isSheetsHiddenTabElement(tab),
      hiddenBySheets: isSheetsHiddenTabElement(tab),
      isActive: tab.classList.contains(CONFIG.CLASSES.ACTIVE_TAB),
      isDuplicate: duplicateNames.has(tabText),
      isFavorite: favorites.has(tabText),
      color
    });
  });

  // Tabs still in storage but removed from the bar must appear for Hidden filter/stats.
  hiddenTabs.forEach((tabText) => {
    if (!tabText || renderedNames.has(tabText)) return;
    appendTabListItem(popup, tabList, updateStats, {
      tabText,
      index: sheetTabs.length + renderedNames.size,
      isHidden: true,
      missingFromBar: true
    });
    renderedNames.add(tabText);
  });
}

function populatePopupContent(popup) {
  const tabList = popup.querySelector("ul");
  const searchInput = popup.querySelector("#searchTabs");

  if (!tabList || !searchInput) {
    console.error("Search Tabs: popup elements not found.");
    return;
  }

  tabList.innerHTML = "";

  const historyList = popup.querySelector("#historyList");
  renderHistoryList(popup, historyList);
  tabList.style.display = "block";

  bindSortHandler(popup);
  bindFloatingButtonToggle(popup);

  clearTimeout(popup._openTimer);
  popup._openTimer = setTimeout(() => {
    popup._openTimer = null;
    const updateStats = ensureBulkActions(popup, searchInput);
    renderTabList(popup, tabList, searchInput, updateStats);

    showPopup(popup);
    searchInput.value = "";
    refreshTabListView(popup);
    updateStats();
    showContextLostNoticeIfNeeded(popup);
    watchTabsForPopup(popup, updateStats);
    searchInput.focus();
  }, 0);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    findListItemByTabIndex,
    findListItemByTabName,
    updateListItemHiddenState,
    syncTabListFromHiddenSet,
    syncMissingTabRows,
    renderHistoryList,
    showPopupNotice,
    showContextLostNoticeIfNeeded,
    parseTabColor,
    compareTabColors,
    sortTabItems,
    pinFavoriteItems,
    syncFavoriteRows,
    bindSortHandler,
    ensureBulkActions,
    resolveRowTab,
    appendTabListItem,
    watchTabsForPopup,
    stopWatchingTabsForPopup,
    rebuildTabList,
    renderTabList,
    populatePopupContent
  };
}
