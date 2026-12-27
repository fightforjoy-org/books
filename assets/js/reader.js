(function () {
  "use strict";

  var PAGE_COUNT = 11;
  var PAGE_LABELS = [
    "Cover",
    "Title page",
    "Page 1",
    "Page 2",
    "Page 3",
    "Page 4",
    "Page 5",
    "Page 6",
    "Page 7",
    "Page 8",
    "Back cover"
  ];
  var PAGE_ALTS = [
    "Front cover of the God Is Good booklet",
    "Title and publication page",
    "Page 1: The Problem — God Is Good",
    "Page 2",
    "Page 3",
    "Page 4",
    "Page 5",
    "Page 6",
    "Page 7",
    "Page 8",
    "Back cover: 2 Corinthians 5:21"
  ];

  var ZOOM_MIN = 0.5;
  var ZOOM_MAX = 3;
  var ZOOM_STEP = 0.1;
  var ZOOM_FIT = 1;
  var PAGE_RATIO = 550 / 850;
  var SPREAD_MIN_WIDTH = 500;
  var DEFAULT_MIN_WIDTH = 240;
  var SINGLE_PAGE_MIN_WIDTH = 10000;
  var VIEW_SPREAD = "spread";
  var VIEW_SINGLE = "single";

  var stageEl = document.getElementById("stage");
  var bookEl = document.getElementById("book");
  var bookShell = document.getElementById("bookShell");
  var spineEl = document.getElementById("spine");
  var zoomLayer = document.getElementById("zoomLayer");
  var zoomViewport = document.getElementById("zoomViewport");
  var panLayer = document.getElementById("panLayer");
  var indicator = document.getElementById("pageIndicator");
  var toastEl = document.getElementById("toast");
  var thumbDrawer = document.getElementById("thumbDrawer");
  var thumbGrid = document.getElementById("thumbGrid");
  var hintEl = document.getElementById("hint");

  var btnFirst = document.getElementById("btnFirst");
  var btnPrev = document.getElementById("btnPrev");
  var btnNext = document.getElementById("btnNext");
  var btnLast = document.getElementById("btnLast");
  var btnZoomIn = document.getElementById("btnZoomIn");
  var btnZoomOut = document.getElementById("btnZoomOut");
  var btnZoomReset = document.getElementById("btnZoomReset");
  var zoomInput = document.getElementById("zoomInput");
  var btnThumbs = document.getElementById("btnThumbs");
  var btnThumbsClose = document.getElementById("btnThumbsClose");
  var btnFullscreen = document.getElementById("btnFullscreen");
  var btnCopy = document.getElementById("btnCopy");
  var btnViewMode = document.getElementById("btnViewMode");
  var iconSpread = btnViewMode ? btnViewMode.querySelector(".icon-spread") : null;
  var iconSingle = btnViewMode ? btnViewMode.querySelector(".icon-single") : null;
  var btnResources = document.getElementById("btnResources");
  var btnResourcesPrompt = document.getElementById("btnResourcesPrompt");
  var resourcesPrompt = document.getElementById("resourcesPrompt");
  var resourcesModal = document.getElementById("resourcesModal");
  var resourcesBackdrop = document.getElementById("resourcesBackdrop");
  var resourcesPanel = document.getElementById("resourcesPanel");
  var btnResourcesClose = document.getElementById("btnResourcesClose");
  var mastheadEl = document.querySelector(".masthead");
  var toolbarEl = document.getElementById("toolbar");

  var pageFlip = null;
  var orientation = "landscape";
  var viewMode = VIEW_SPREAD;
  var readingPage = 0;
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var toastTimer = 0;
  var panState = null;
  var zoomEditing = false;
  var pinchState = null;
  var activePointers = {};
  var lastTap = { time: 0, x: 0, y: 0 };
  var ignoreFlipUntil = 0;
  var trackedPages = new Set();
  var pendingCounts = [];
  var goatcounterWaitTimer = 0;
  var goatcounterWaitAttempts = 0;
  var resourcesOpen = false;
  var resourcesLastFocus = null;
  var resourcesPromptVisible = false;

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function pageSrc(n) {
    return "assets/pages/page-" + pad(n) + ".webp";
  }

  function thumbSrc(n) {
    return "assets/thumbs/page-" + pad(n) + ".webp";
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function currentIndex() {
    return pageFlip ? pageFlip.getCurrentPageIndex() : 0;
  }

  function pageInCurrentSpread(page, index) {
    if (isSinglePageView() || index <= 0) return page === index;
    return page === index || page === index + 1;
  }

  function syncReadingPage() {
    var index = currentIndex();
    if (!pageInCurrentSpread(readingPage, index)) {
      readingPage = index;
    }
  }

  function hashForPage(index) {
    var page = index + 1;
    if (page <= 1) return "#cover";
    if (page >= PAGE_COUNT) return "#back";
    return "#page-" + page;
  }

  function pageFromHash() {
    var hash = (location.hash || "").replace(/^#/, "").toLowerCase();
    if (!hash || hash === "cover") return 0;
    if (hash === "back") return PAGE_COUNT - 1;
    var match = /^page-(\d+)$/.exec(hash);
    if (match) {
      var n = parseInt(match[1], 10);
      if (n >= 1 && n <= PAGE_COUNT) return n - 1;
    }
    return 0;
  }

  function canUseSpread() {
    var stageWidth = stageEl && stageEl.clientWidth ? stageEl.clientWidth : window.innerWidth;
    return stageWidth >= SPREAD_MIN_WIDTH && window.innerWidth >= SPREAD_MIN_WIDTH;
  }

  function isSinglePageView() {
    return !canUseSpread() || viewMode === VIEW_SINGLE;
  }

  function spreadLabel(index) {
    var page = index + 1;
    if (isSinglePageView()) {
      if (page === 1) return "Cover";
      if (page === PAGE_COUNT) return "Back · 11 / 11";
      return page + " / 11";
    }
    if (page === 1) return "Cover";
    var left = page;
    var right = Math.min(page + 1, PAGE_COUNT);
    if (left === right) return left + " / 11";
    return left + "–" + right + " / 11";
  }

  function updateHash(index) {
    var next = hashForPage(index);
    if (location.hash !== next) {
      history.replaceState(null, "", next);
    }
  }

  function updateIndicator() {
    var index = currentIndex();
    syncReadingPage();
    indicator.textContent = spreadLabel(index);
    var atStart = index <= 0;
    var atEnd = isSinglePageView()
      ? index >= PAGE_COUNT - 1
      : index >= PAGE_COUNT - 2;
    btnFirst.disabled = atStart;
    btnPrev.disabled = atStart;
    btnNext.disabled = atEnd;
    btnLast.disabled = atEnd;
    updateSpine();
    updateCoverAlign();
    updateThumbsCurrent();
    updateHash(readingPage);
    trackVisiblePages();
    updateResourcesPrompt();
  }

  function goatcounterReady() {
    try {
      return !!(window.goatcounter && typeof window.goatcounter.count === "function");
    } catch (err) {
      return false;
    }
  }

  function sendGoatCounter(vars) {
    try {
      if (!goatcounterReady()) return false;
      window.goatcounter.count(vars);
      return true;
    } catch (err) {
      return true;
    }
  }

  function flushPendingCounts() {
    if (!pendingCounts.length || !goatcounterReady()) return;
    var queued = pendingCounts;
    pendingCounts = [];
    for (var i = 0; i < queued.length; i++) {
      sendGoatCounter(queued[i]);
    }
  }

  function scheduleGoatCounterFlush() {
    if (goatcounterWaitTimer) return;
    goatcounterWaitAttempts = 0;
    goatcounterWaitTimer = setInterval(function () {
      goatcounterWaitAttempts += 1;
      if (goatcounterReady()) {
        clearInterval(goatcounterWaitTimer);
        goatcounterWaitTimer = 0;
        flushPendingCounts();
        return;
      }
      if (goatcounterWaitAttempts >= 50) {
        clearInterval(goatcounterWaitTimer);
        goatcounterWaitTimer = 0;
        pendingCounts = [];
      }
    }, 100);
  }

  function goatcounterPagePath(pageIndex) {
    if (pageIndex === 1) return "/booklet/title";
    if (pageIndex === PAGE_COUNT - 1) return "/booklet/back-cover";
    if (pageIndex >= 2 && pageIndex < PAGE_COUNT - 1) {
      return "/booklet/page-" + (pageIndex - 1);
    }
    return null;
  }

  function countBookletPage(pageIndex) {
    var path = goatcounterPagePath(pageIndex);
    if (!path) return;
    if (trackedPages.has(pageIndex)) return;
    trackedPages.add(pageIndex);
    var vars = {
      path: path,
      title: PAGE_LABELS[pageIndex]
    };
    if (!sendGoatCounter(vars)) {
      pendingCounts.push(vars);
      scheduleGoatCounterFlush();
    }
  }

  function visiblePageIndexes() {
    var index = currentIndex();
    if (isSinglePageView() || index <= 0) return [index];
    var pages = [index];
    if (index + 1 < PAGE_COUNT) pages.push(index + 1);
    return pages;
  }

  function trackVisiblePages() {
    try {
      if (!pageFlip) return;
      var pages = visiblePageIndexes();
      for (var i = 0; i < pages.length; i++) {
        countBookletPage(pages[i]);
      }
    } catch (err) {
      /* Analytics must never interrupt the reader. */
    }
  }

  function countResourcesOpen() {
    try {
      var vars = {
        path: "/booklet/resources",
        title: "Resources & Next Steps"
      };
      if (!sendGoatCounter(vars)) {
        pendingCounts.push(vars);
        scheduleGoatCounterFlush();
      }
    } catch (err) {
      /* Analytics must never interrupt the reader. */
    }
  }

  function isBackCoverVisible() {
    if (!pageFlip) return false;
    var index = currentIndex();
    if (isSinglePageView() || index <= 0) return index === PAGE_COUNT - 1;
    return pageInCurrentSpread(PAGE_COUNT - 1, index);
  }

  function updateResourcesPrompt() {
    if (!resourcesPrompt) return;
    var show = isBackCoverVisible();
    if (show === resourcesPromptVisible && resourcesPrompt.hidden === !show) return;
    resourcesPromptVisible = show;
    resourcesPrompt.hidden = !show;
    fitBookToStage();
    if (pageFlip && pageFlip.getUI()) pageFlip.getUI().update();
    scheduleLayoutRefresh();
  }

  function resourcesFocusable() {
    if (!resourcesPanel) return [];
    return Array.prototype.slice.call(
      resourcesPanel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) {
      return !el.hidden && el.offsetParent !== null;
    });
  }

  function setReaderInert(inert) {
    var nodes = [mastheadEl, stageEl, toolbarEl, thumbDrawer];
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i]) continue;
      if (inert) nodes[i].setAttribute("inert", "");
      else nodes[i].removeAttribute("inert");
    }
  }

  function setResourcesOpen(open, opener) {
    if (!resourcesModal) return;
    open = !!open;
    if (open === resourcesOpen) return;
    resourcesOpen = open;
    resourcesModal.hidden = !open;
    document.body.classList.toggle("resources-open", open);
    if (btnResources) btnResources.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      resourcesLastFocus = opener || document.activeElement;
      if (thumbDrawer && !thumbDrawer.hidden) setThumbsOpen(false);
      setReaderInert(true);
      countResourcesOpen();
      if (btnResourcesClose) btnResourcesClose.focus();
      else if (resourcesPanel) resourcesPanel.focus();
      return;
    }
    setReaderInert(false);
    var restore = resourcesLastFocus;
    resourcesLastFocus = null;
    if (restore && typeof restore.focus === "function") {
      try { restore.focus(); } catch (err) { /* Focus restore is best-effort. */ }
    }
  }

  function trapResourcesFocus(event) {
    if (!resourcesOpen || event.key !== "Tab") return;
    var items = resourcesFocusable();
    if (!items.length) {
      event.preventDefault();
      if (resourcesPanel) resourcesPanel.focus();
      return;
    }
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function updateCoverAlign() {
    var closed = !isSinglePageView() && currentIndex() === 0;
    bookShell.classList.toggle("is-closed-cover", closed);
    if (!closed || !pageFlip) {
      bookEl.style.transform = "";
      return;
    }
    var rect = pageFlip.getBoundsRect();
    if (!rect || !rect.pageWidth) return;
    var coverCenter = rect.left + rect.pageWidth * 1.5;
    var shift = bookEl.clientWidth / 2 - coverCenter;
    bookEl.style.transform = "translateX(" + shift + "px)";
  }

  function updateSpine() {
    if (!pageFlip) {
      spineEl.hidden = true;
      return;
    }
    var index = currentIndex();
    var show = !isSinglePageView() && index > 0;
    if (!show) {
      spineEl.hidden = true;
      return;
    }

    var leftPage = bookEl.querySelector(".page.--left.--simple") || bookEl.querySelector(".page.--left");
    var rightPage = bookEl.querySelector(".page.--right.--simple") || bookEl.querySelector(".page.--right");
    var shellRect = bookShell.getBoundingClientRect();

    var scale = zoom > 0 ? zoom : 1;
    if (leftPage && rightPage && leftPage.offsetWidth > 0 && rightPage.offsetWidth > 0) {
      var leftRect = leftPage.getBoundingClientRect();
      var rightRect = rightPage.getBoundingClientRect();
      var foldX = (leftRect.right + rightRect.left) / 2;
      spineEl.hidden = false;
      spineEl.style.top = ((Math.min(leftRect.top, rightRect.top) - shellRect.top) / scale) + "px";
      spineEl.style.height = (Math.max(leftRect.height, rightRect.height) / scale) + "px";
      spineEl.style.left = ((foldX - shellRect.left) / scale) + "px";
      spineEl.style.transform = "translate(-50%, 0)";
      spineEl.style.width = Math.max(18, (leftRect.width / scale) * 0.06) + "px";
      return;
    }

    var rect = pageFlip.getBoundsRect();
    var bookRect = bookEl.getBoundingClientRect();
    spineEl.hidden = false;
    spineEl.style.top = ((bookRect.top - shellRect.top) / scale + rect.top) + "px";
    spineEl.style.height = rect.height + "px";
    spineEl.style.left = ((bookRect.left - shellRect.left) / scale + rect.left + rect.width / 2) + "px";
    spineEl.style.transform = "translate(-50%, 0)";
    spineEl.style.width = Math.max(18, rect.pageWidth * 0.06) + "px";
  }

  function applyFlipViewSettings() {
    if (!pageFlip || !pageFlip.getSettings) return;
    var settings = pageFlip.getSettings();
    settings.minWidth = canUseSpread() && viewMode === VIEW_SINGLE
      ? SINGLE_PAGE_MIN_WIDTH
      : DEFAULT_MIN_WIDTH;
  }

  function updateViewToggle() {
    if (!btnViewMode) return;
    var available = canUseSpread();
    var single = viewMode === VIEW_SINGLE;
    btnViewMode.hidden = !available;
    btnViewMode.disabled = !available;
    btnViewMode.setAttribute("aria-pressed", single ? "true" : "false");
    if (single) {
      btnViewMode.title = "Two-page spread";
      btnViewMode.setAttribute("aria-label", "Switch to two-page spread");
    } else {
      btnViewMode.title = "Single-page view";
      btnViewMode.setAttribute("aria-label", "Switch to single-page view");
    }
    if (iconSpread) iconSpread.hidden = single;
    if (iconSingle) iconSingle.hidden = !single;
  }

  function restoreCurrentPage(index) {
    if (!pageFlip) return;
    index = clamp(index, 0, PAGE_COUNT - 1);
    try {
      pageFlip.turnToPage(index);
    } catch (err) {
      pageFlip.flip(index);
    }
  }

  function setViewMode(nextMode) {
    if (!canUseSpread()) {
      updateViewToggle();
      return;
    }
    var page = readingPage;
    viewMode = nextMode === VIEW_SINGLE ? VIEW_SINGLE : VIEW_SPREAD;
    applyFlipViewSettings();
    fitBookToStage();
    if (pageFlip && pageFlip.getUI()) pageFlip.getUI().update();
    restoreCurrentPage(page);
    readingPage = page;
    updateViewToggle();
    updateIndicator();
    scheduleLayoutRefresh();
    if (zoom > ZOOM_FIT + 0.001) {
      constrainPan();
      applyZoom();
    } else {
      applyZoom();
    }
  }

  function toggleViewMode() {
    setViewMode(viewMode === VIEW_SINGLE ? VIEW_SPREAD : VIEW_SINGLE);
  }

  function availablePageBox() {
    var style = window.getComputedStyle(stageEl);
    var padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    var padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    var hintSpace = 0;
    if (hintEl && window.getComputedStyle(hintEl).display !== "none") {
      var hintStyle = window.getComputedStyle(hintEl);
      hintSpace = hintEl.offsetHeight
        + (parseFloat(hintStyle.marginTop) || 0)
        + (parseFloat(hintStyle.marginBottom) || 0);
    }
    var promptSpace = 0;
    if (resourcesPrompt && !resourcesPrompt.hidden && window.getComputedStyle(resourcesPrompt).display !== "none") {
      var promptStyle = window.getComputedStyle(resourcesPrompt);
      promptSpace = resourcesPrompt.offsetHeight
        + (parseFloat(promptStyle.marginTop) || 0)
        + (parseFloat(promptStyle.marginBottom) || 0);
    }
    var width = Math.max(0, stageEl.clientWidth - padX);
    var height = Math.max(0, stageEl.clientHeight - padY - hintSpace - promptSpace);
    if (zoomViewport.clientWidth > 0) width = Math.min(width, zoomViewport.clientWidth);
    if (zoomViewport.clientHeight > 0) height = Math.min(height, zoomViewport.clientHeight);
    return { width: width, height: height };
  }

  function fitBookToStage() {
    var box = availablePageBox();
    var aspect = isSinglePageView() ? PAGE_RATIO : PAGE_RATIO * 2;
    var fittedW = Math.min(box.width, box.height * aspect);
    var fittedH = aspect > 0 ? fittedW / aspect : 0;
    if (fittedW < 1 || fittedH < 1) return;
    bookShell.style.width = fittedW + "px";
    bookShell.style.height = fittedH + "px";
  }

  function visualViewportScale() {
    var viewport = window.visualViewport;
    return viewport && viewport.scale ? viewport.scale : 1;
  }

  function isBrowserZoomed() {
    return Math.abs(visualViewportScale() - 1) > 0.01;
  }

  function syncAppHeight() {
    if (isBrowserZoomed()) return;
    var viewport = window.visualViewport;
    var height = window.innerHeight;
    if (viewport && viewport.height && viewport.height < height) {
      height = viewport.height;
    }
    document.documentElement.style.setProperty("--app-height", Math.round(height) + "px");
  }

  function resetViewportScroll() {
    window.scrollTo(0, 0);
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }
  }

  function refreshReaderLayout() {
    resetViewportScroll();
    if (isBrowserZoomed()) return;
    syncAppHeight();
    applyFlipViewSettings();
    fitBookToStage();
    if (pageFlip && pageFlip.getUI()) pageFlip.getUI().update();
    updateViewToggle();
    scheduleLayoutRefresh();
    if (zoom > ZOOM_FIT) {
      constrainPan();
      applyZoom();
    } else {
      applyZoom();
    }
  }

  function scheduleLayoutRefresh() {
    updateSpine();
    updateCoverAlign();
    requestAnimationFrame(function () {
      updateSpine();
      updateCoverAlign();
    });
    setTimeout(function () {
      updateSpine();
      updateCoverAlign();
    }, 60);
    setTimeout(function () {
      updateSpine();
      updateCoverAlign();
    }, 860);
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 1800);
  }

  function zoomPercent() {
    return Math.round(zoom * 100);
  }

  function formatZoom(value) {
    return Math.round(value * 100) + "%";
  }

  function syncZoomInput() {
    if (zoomEditing) return;
    zoomInput.value = formatZoom(zoom);
  }

  function applyZoom() {
    if (zoom <= ZOOM_FIT + 0.001) {
      panX = 0;
      panY = 0;
    }
    zoomLayer.style.transform = "translate(" + panX + "px, " + panY + "px) scale(" + zoom + ")";
    syncZoomInput();
    btnZoomOut.disabled = zoom <= ZOOM_MIN + 0.001;
    btnZoomIn.disabled = zoom >= ZOOM_MAX - 0.001;
    btnZoomReset.disabled = Math.abs(zoom - ZOOM_FIT) < 0.001 && panX === 0 && panY === 0;
    var zoomed = zoom > ZOOM_FIT + 0.001;
    stageEl.classList.toggle("is-zoomed", zoomed);
    zoomViewport.classList.toggle("is-zoomed", zoomed);
    panLayer.hidden = !zoomed;
    resetViewportScroll();
    hintEl.textContent = zoomed
      ? "Drag to pan · Double-click or Fit to reset zoom"
      : "Click a page corner or drag to turn · Arrow keys also work";
  }

  function setZoom(next, options) {
    var opts = options || {};
    var value = Number(next);
    if (!isFinite(value)) value = ZOOM_FIT;
    if (opts.snap) {
      value = Math.round(value / ZOOM_STEP) * ZOOM_STEP;
    }
    zoom = clamp(value, ZOOM_MIN, ZOOM_MAX);
    if (opts.focalX != null && opts.focalY != null && zoom > ZOOM_FIT) {
      panToFocal(opts.focalX, opts.focalY, opts.prevZoom, opts.prevPanX, opts.prevPanY);
    } else if (zoom <= ZOOM_FIT + 0.001) {
      panX = 0;
      panY = 0;
    } else {
      constrainPan();
    }
    applyZoom();
    scheduleLayoutRefresh();
  }

  function setZoomPercent(percent) {
    var pct = Number(percent);
    if (!isFinite(pct)) pct = ZOOM_FIT * 100;
    setZoom(clamp(pct, ZOOM_MIN * 100, ZOOM_MAX * 100) / 100);
  }

  function resetZoom() {
    setZoom(ZOOM_FIT);
  }

  function suppressPageTurn() {
    ignoreFlipUntil = Date.now() + 500;
    cancelPageGesture();
  }

  function shouldIgnoreFlipEvent(event) {
    if (Date.now() >= ignoreFlipUntil) return false;
    if (event.target && event.target.closest && event.target.closest(".toolbar, .thumb-drawer, .zoom-input, .resources-modal, .resources-prompt")) {
      return false;
    }
    return true;
  }

  function stepZoom(direction) {
    var pct = zoomPercent();
    var nextPct;
    if (direction > 0) {
      nextPct = Math.floor(pct / 10) * 10 + 10;
    } else {
      nextPct = Math.ceil(pct / 10) * 10 - 10;
    }
    setZoomPercent(nextPct);
  }

  function parseZoomInput(raw) {
    var text = String(raw || "").trim().replace(/%/g, "").replace(/\s+/g, "");
    if (!text) return null;
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    var value = parseFloat(text);
    if (!isFinite(value)) return null;
    return value;
  }

  function finishZoomEditing() {
    zoomEditing = false;
    resetViewportScroll();
    refreshReaderLayout();
  }

  function commitZoomInput() {
    var parsed = parseZoomInput(zoomInput.value);
    if (parsed == null) {
      zoomEditing = false;
      syncZoomInput();
      zoomInput.blur();
      finishZoomEditing();
      return;
    }
    zoomEditing = false;
    setZoomPercent(parsed);
    zoomInput.blur();
    finishZoomEditing();
  }

  function revertZoomInput() {
    zoomEditing = false;
    syncZoomInput();
    zoomInput.blur();
    finishZoomEditing();
  }

  function viewportCenter() {
    var view = zoomViewport.getBoundingClientRect();
    return {
      x: view.left + view.width / 2,
      y: view.top + view.height / 2,
      view: view
    };
  }

  function panToFocal(clientX, clientY, prevZoom, prevPanX, prevPanY) {
    var center = viewportCenter();
    var fromZoom = prevZoom || zoom;
    var fromPanX = prevPanX == null ? panX : prevPanX;
    var fromPanY = prevPanY == null ? panY : prevPanY;
    var contentX = (clientX - center.x - fromPanX) / fromZoom;
    var contentY = (clientY - center.y - fromPanY) / fromZoom;
    panX = clientX - center.x - zoom * contentX;
    panY = clientY - center.y - zoom * contentY;
    constrainPan();
  }

  function constrainPan() {
    var view = zoomViewport.getBoundingClientRect();
    var maxX = Math.max(0, (view.width * zoom - view.width) / 2 + 24);
    var maxY = Math.max(0, (view.height * zoom - view.height) / 2 + 24);
    panX = clamp(panX, -maxX, maxX);
    panY = clamp(panY, -maxY, maxY);
  }

  function pointerList() {
    var ids = Object.keys(activePointers);
    var list = [];
    for (var i = 0; i < ids.length; i++) list.push(activePointers[ids[i]]);
    return list;
  }

  function distance(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  function cancelPageGesture() {
    if (!pageFlip) return;
    try {
      var ui = pageFlip.getUI && pageFlip.getUI();
      var render = pageFlip.getRender && pageFlip.getRender();
      var controller = pageFlip.getFlipController && pageFlip.getFlipController();
      if (ui) ui.touchPoint = null;
      if (pageFlip.userStop) pageFlip.userStop({ x: 0, y: 0 }, true);
      if (render) render.animation = null;
      if (controller) {
        if (controller.reset) controller.reset();
        if (controller.setState) controller.setState("read");
      }
      if (ui && ui.update) ui.update();
    } catch (err) {
      /* Flipbook gesture cancel is best-effort. */
    }
  }

  function startPinch() {
    var points = pointerList();
    if (points.length < 2) return;
    cancelPageGesture();
    panState = null;
    panLayer.classList.remove("is-dragging");
    var mid = midpoint(points[0], points[1]);
    var center = viewportCenter();
    pinchState = {
      dist: Math.max(1, distance(points[0], points[1])),
      zoom: zoom,
      panX: panX,
      panY: panY,
      contentX: (mid.x - center.x - panX) / zoom,
      contentY: (mid.y - center.y - panY) / zoom
    };
  }

  function updatePinch() {
    if (!pinchState) return;
    var points = pointerList();
    if (points.length < 2) return;
    var dist = Math.max(1, distance(points[0], points[1]));
    var mid = midpoint(points[0], points[1]);
    zoom = clamp(pinchState.zoom * (dist / pinchState.dist), ZOOM_MIN, ZOOM_MAX);
    if (zoom <= ZOOM_FIT + 0.001) {
      panX = 0;
      panY = 0;
    } else {
      var center = viewportCenter();
      panX = mid.x - center.x - zoom * pinchState.contentX;
      panY = mid.y - center.y - zoom * pinchState.contentY;
      constrainPan();
    }
    applyZoom();
  }

  function endPinch() {
    if (!pinchState) return;
    pinchState = null;
    if (Math.abs(zoom - ZOOM_FIT) < 0.03) {
      resetZoom();
    } else if (zoom > ZOOM_FIT) {
      constrainPan();
      applyZoom();
    }
    scheduleLayoutRefresh();
  }

  function setThumbsOpen(open) {
    thumbDrawer.hidden = !open;
    btnThumbs.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) updateThumbsCurrent();
  }

  function updateThumbsCurrent() {
    var index = currentIndex();
    var cards = thumbGrid.querySelectorAll(".thumb-card");
    for (var i = 0; i < cards.length; i++) {
      var page = parseInt(cards[i].getAttribute("data-page"), 10);
      var current = isSinglePageView()
        ? page === index
        : (index === 0 ? page === 0 : page === index || page === index + 1);
      cards[i].classList.toggle("is-current", current);
    }
  }

  function goToPage(index) {
    if (!pageFlip) return;
    index = clamp(index, 0, PAGE_COUNT - 1);
    readingPage = index;
    pageFlip.flip(index);
  }

  function buildPages() {
    var frag = document.createDocumentFragment();
    for (var i = 1; i <= PAGE_COUNT; i++) {
      var page = document.createElement("div");
      page.className = "page";
      if (i === 1) page.setAttribute("data-density", "hard");
      var img = document.createElement("img");
      img.src = pageSrc(i);
      img.alt = PAGE_ALTS[i - 1];
      img.draggable = false;
      img.decoding = "async";
      page.appendChild(img);
      frag.appendChild(page);
    }
    bookEl.appendChild(frag);
  }

  function buildThumbs() {
    for (var i = 0; i < PAGE_COUNT; i++) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-card";
      btn.setAttribute("data-page", String(i));
      btn.setAttribute("aria-label", PAGE_LABELS[i]);
      var img = document.createElement("img");
      img.src = thumbSrc(i + 1);
      img.alt = "";
      img.loading = "lazy";
      var label = document.createElement("span");
      label.textContent = PAGE_LABELS[i];
      btn.appendChild(img);
      btn.appendChild(label);
      btn.addEventListener("click", function (event) {
        var page = parseInt(event.currentTarget.getAttribute("data-page"), 10);
        setThumbsOpen(false);
        goToPage(page);
      });
      thumbGrid.appendChild(btn);
    }
  }

  function initFlipbook() {
    var startPage = pageFromHash();
    readingPage = startPage;
    fitBookToStage();
    pageFlip = new St.PageFlip(bookEl, {
      width: 550,
      height: 850,
      size: "stretch",
      minWidth: 240,
      maxWidth: 900,
      minHeight: 200,
      maxHeight: 1400,
      showCover: true,
      usePortrait: true,
      autoSize: false,
      drawShadow: true,
      maxShadowOpacity: 0.55,
      flippingTime: 800,
      mobileScrollSupport: false,
      swipeDistance: 28,
      showPageCorners: true,
      startPage: startPage
    });

    pageFlip.loadFromHTML(bookEl.querySelectorAll(".page"));

    pageFlip.on("init", function (e) {
      orientation = e.data.mode;
      applyFlipViewSettings();
      if (startPage > 0) pageFlip.turnToPage(startPage);
      fitBookToStage();
      if (pageFlip.getUI()) pageFlip.getUI().update();
      if (startPage > 0) restoreCurrentPage(startPage);
      updateViewToggle();
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("flip", function () {
      if (isSinglePageView()) readingPage = currentIndex();
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("changeState", function (e) {
      if (e.data === "read") scheduleLayoutRefresh();
    });

    pageFlip.on("changeOrientation", function (e) {
      orientation = e.data.mode;
      applyFlipViewSettings();
      fitBookToStage();
      updateViewToggle();
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("update", function (e) {
      orientation = e.data.mode;
      updateIndicator();
    });
  }

  function copyLink() {
    var url = location.origin + location.pathname + hashForPage(readingPage);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        showToast("Link copied");
      }).catch(function () {
        fallbackCopy(url);
      });
    } else {
      fallbackCopy(url);
    }
  }

  function fallbackCopy(url) {
    var input = document.createElement("input");
    input.value = url;
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand("copy");
      showToast("Link copied");
    } catch (err) {
      showToast(url);
    }
    document.body.removeChild(input);
  }

  function toggleFullscreen() {
    var root = document.documentElement;
    if (!document.fullscreenElement) {
      if (root.requestFullscreen) root.requestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  function onKey(event) {
    if (event.defaultPrevented) return;
    var tag = (event.target && event.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (resourcesOpen) {
      if (event.key === "Escape") {
        setResourcesOpen(false);
        event.preventDefault();
        return;
      }
      if (event.key === "Tab") {
        trapResourcesFocus(event);
        return;
      }
      if (
        event.key === "ArrowRight" || event.key === "ArrowLeft"
        || event.key === "PageDown" || event.key === "PageUp"
        || event.key === "Home" || event.key === "End"
      ) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "Escape") {
      if (!thumbDrawer.hidden) {
        setThumbsOpen(false);
        event.preventDefault();
        return;
      }
      if (Math.abs(zoom - ZOOM_FIT) > 0.001) {
        resetZoom();
        event.preventDefault();
        return;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen();
      }
      return;
    }

    if (!thumbDrawer.hidden && event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }

    if (event.key === "ArrowRight" || event.key === "PageDown") {
      event.preventDefault();
      if (pageFlip) pageFlip.flipNext();
    } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      if (pageFlip) pageFlip.flipPrev();
    } else if (event.key === "Home") {
      event.preventDefault();
      goToPage(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goToPage(PAGE_COUNT - 1);
    }
  }

  function bindPan() {
    panLayer.addEventListener("pointerdown", function (event) {
      if (pinchState || pointerList().length > 1) return;
      panLayer.setPointerCapture(event.pointerId);
      panState = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        panX: panX,
        panY: panY
      };
      panLayer.classList.add("is-dragging");
    });

    panLayer.addEventListener("pointermove", function (event) {
      if (pinchState || !panState || panState.id !== event.pointerId) return;
      panX = panState.panX + (event.clientX - panState.x);
      panY = panState.panY + (event.clientY - panState.y);
      constrainPan();
      applyZoom();
    });

    function endPan(event) {
      if (!panState || panState.id !== event.pointerId) return;
      panState = null;
      panLayer.classList.remove("is-dragging");
    }

    panLayer.addEventListener("pointerup", endPan);
    panLayer.addEventListener("pointercancel", endPan);
  }

  function bindPinch() {
    function syncTouches(touchList) {
      activePointers = {};
      for (var i = 0; i < touchList.length; i++) {
        var touch = touchList[i];
        activePointers[touch.identifier] = { x: touch.clientX, y: touch.clientY };
      }
    }

    function blockFlipbookTouch(event) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }

    function onTouchStart(event) {
      if (!zoomViewport.contains(event.target) && event.target !== zoomViewport) return;
      syncTouches(event.touches);
      if (shouldIgnoreFlipEvent(event) || event.touches.length >= 2) {
        blockFlipbookTouch(event);
        if (event.touches.length >= 2) startPinch();
      }
    }

    function onTouchMove(event) {
      if (shouldIgnoreFlipEvent(event)) {
        blockFlipbookTouch(event);
        return;
      }
      if (pinchState || event.touches.length >= 2) {
        syncTouches(event.touches);
        blockFlipbookTouch(event);
        if (event.touches.length >= 2) {
          if (!pinchState) startPinch();
          updatePinch();
        }
        return;
      }
      if (zoom > ZOOM_FIT + 0.001) {
        event.preventDefault();
      }
    }

    function onTouchEnd(event) {
      var wasPinching = !!pinchState;
      syncTouches(event.touches);
      if (shouldIgnoreFlipEvent(event)) {
        blockFlipbookTouch(event);
        if (wasPinching && event.touches.length < 2) endPinch();
        return;
      }
      if (wasPinching) {
        blockFlipbookTouch(event);
        if (event.touches.length >= 2) {
          startPinch();
          updatePinch();
        } else {
          endPinch();
        }
      }
    }

    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: false });
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    window.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
    window.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: false });

    function preventBrowserGesture(event) {
      event.preventDefault();
    }

    zoomViewport.addEventListener("gesturestart", preventBrowserGesture);
    zoomViewport.addEventListener("gesturechange", preventBrowserGesture);
    zoomViewport.addEventListener("gestureend", preventBrowserGesture);
    document.addEventListener("gesturestart", preventBrowserGesture);
    document.addEventListener("gesturechange", preventBrowserGesture);
    document.addEventListener("gestureend", preventBrowserGesture);

    function preventShellScroll(event) {
      var target = event.target;
      if (target && target.closest && target.closest(".thumb-grid, .zoom-input, .resources-panel")) return;
      if (target && target.closest && target.closest(".stage") && zoom <= ZOOM_FIT + 0.001) return;
      event.preventDefault();
    }

    document.addEventListener("touchmove", preventShellScroll, { capture: true, passive: false });
  }

  function maybeResetFromTap(event) {
    if (pinchState || zoomEditing) return;
    if (event.target && event.target.closest && event.target.closest(".toolbar, .thumb-drawer, .zoom-input, .resources-modal, .resources-prompt")) return;
    var now = Date.now();
    var dx = event.clientX - lastTap.x;
    var dy = event.clientY - lastTap.y;
    var isDouble = now - lastTap.time < 320 && (dx * dx + dy * dy) < 625;
    lastTap = { time: now, x: event.clientX, y: event.clientY };
    if (!isDouble) return;
    lastTap.time = 0;
    if (Math.abs(zoom - ZOOM_FIT) > 0.001) {
      suppressPageTurn();
      resetZoom();
    }
  }

  function bindZoomInput() {
    zoomInput.addEventListener("focus", function () {
      zoomEditing = true;
      zoomInput.value = String(zoomPercent());
      zoomInput.select();
    });

    zoomInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        commitZoomInput();
      } else if (event.key === "Escape") {
        event.preventDefault();
        revertZoomInput();
      }
    });

    zoomInput.addEventListener("blur", function () {
      if (zoomEditing) commitZoomInput();
      resetViewportScroll();
      refreshReaderLayout();
    });
  }

  function bindUi() {
    btnFirst.addEventListener("click", function () { goToPage(0); });
    btnPrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
    btnNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
    btnLast.addEventListener("click", function () { goToPage(PAGE_COUNT - 1); });
    btnZoomIn.addEventListener("click", function () { stepZoom(1); });
    btnZoomOut.addEventListener("click", function () { stepZoom(-1); });
    btnZoomReset.addEventListener("click", function () { resetZoom(); });
    if (btnViewMode) btnViewMode.addEventListener("click", toggleViewMode);
    btnThumbs.addEventListener("click", function () { setThumbsOpen(thumbDrawer.hidden); });
    btnThumbsClose.addEventListener("click", function () { setThumbsOpen(false); });
    btnFullscreen.addEventListener("click", toggleFullscreen);
    btnCopy.addEventListener("click", copyLink);
    if (btnResources) {
      btnResources.addEventListener("click", function () {
        setResourcesOpen(true, btnResources);
      });
    }
    if (btnResourcesPrompt) {
      btnResourcesPrompt.addEventListener("click", function () {
        setResourcesOpen(true, btnResourcesPrompt);
      });
    }
    if (btnResourcesClose) {
      btnResourcesClose.addEventListener("click", function () {
        setResourcesOpen(false);
      });
    }
    if (resourcesBackdrop) {
      resourcesBackdrop.addEventListener("click", function () {
        setResourcesOpen(false);
      });
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", refreshReaderLayout);
    window.addEventListener("orientationchange", refreshReaderLayout);
    window.addEventListener("scroll", resetViewportScroll, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", function () {
        resetViewportScroll();
        if (isBrowserZoomed()) return;
        refreshReaderLayout();
      });
      window.visualViewport.addEventListener("scroll", function () {
        resetViewportScroll();
      });
    }
    window.addEventListener("hashchange", function () {
      var target = pageFromHash();
      if (pageFlip && target !== readingPage) goToPage(target);
    });
    bindPan();
    bindPinch();
    bindZoomInput();
    zoomViewport.addEventListener("dblclick", function (event) {
      event.preventDefault();
      suppressPageTurn();
      resetZoom();
    });
    zoomViewport.addEventListener("pointerup", maybeResetFromTap);
    window.addEventListener("click", function (event) {
      if (!shouldIgnoreFlipEvent(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }, true);
  }

  buildPages();
  buildThumbs();
  bindUi();
  applyZoom();
  syncAppHeight();
  updateViewToggle();
  fitBookToStage();
  initFlipbook();
})();
