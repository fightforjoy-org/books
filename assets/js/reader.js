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

  var ZOOM_MIN = 1;
  var ZOOM_MAX = 3;
  var ZOOM_STEP = 0.25;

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
  var btnThumbs = document.getElementById("btnThumbs");
  var btnThumbsClose = document.getElementById("btnThumbsClose");
  var btnFullscreen = document.getElementById("btnFullscreen");
  var btnCopy = document.getElementById("btnCopy");

  var pageFlip = null;
  var orientation = "landscape";
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var toastTimer = 0;
  var panState = null;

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

  function spreadLabel(index) {
    var page = index + 1;
    if (orientation === "portrait") {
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
    indicator.textContent = spreadLabel(index);
    var atStart = index <= 0;
    var atEnd = orientation === "portrait"
      ? index >= PAGE_COUNT - 1
      : index >= PAGE_COUNT - 2;
    btnFirst.disabled = atStart;
    btnPrev.disabled = atStart;
    btnNext.disabled = atEnd;
    btnLast.disabled = atEnd;
    updateSpine();
    updateCoverAlign();
    updateThumbsCurrent();
    updateHash(index);
  }

  function updateCoverAlign() {
    var closed = orientation === "landscape" && currentIndex() === 0;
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
    var show = orientation === "landscape" && index > 0;
    if (!show) {
      spineEl.hidden = true;
      return;
    }

    var leftPage = bookEl.querySelector(".page.--left.--simple") || bookEl.querySelector(".page.--left");
    var rightPage = bookEl.querySelector(".page.--right.--simple") || bookEl.querySelector(".page.--right");
    var shellRect = bookShell.getBoundingClientRect();

    if (leftPage && rightPage && leftPage.offsetWidth > 0 && rightPage.offsetWidth > 0) {
      var leftRect = leftPage.getBoundingClientRect();
      var rightRect = rightPage.getBoundingClientRect();
      var foldX = (leftRect.right + rightRect.left) / 2;
      spineEl.hidden = false;
      spineEl.style.top = (Math.min(leftRect.top, rightRect.top) - shellRect.top) + "px";
      spineEl.style.height = Math.max(leftRect.height, rightRect.height) + "px";
      spineEl.style.left = (foldX - shellRect.left) + "px";
      spineEl.style.transform = "translate(-50%, 0)";
      spineEl.style.width = Math.max(18, leftRect.width * 0.06) + "px";
      return;
    }

    var rect = pageFlip.getBoundsRect();
    var bookRect = bookEl.getBoundingClientRect();
    spineEl.hidden = false;
    spineEl.style.top = (bookRect.top - shellRect.top) + rect.top + "px";
    spineEl.style.height = rect.height + "px";
    spineEl.style.left = (bookRect.left - shellRect.left + rect.left + rect.width / 2) + "px";
    spineEl.style.transform = "translate(-50%, 0)";
    spineEl.style.width = Math.max(18, rect.pageWidth * 0.06) + "px";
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

  function applyZoom() {
    zoomLayer.style.transform = "translate(" + panX + "px, " + panY + "px) scale(" + zoom + ")";
    btnZoomReset.textContent = Math.round(zoom * 100) + "%";
    btnZoomOut.disabled = zoom <= ZOOM_MIN + 0.001;
    btnZoomIn.disabled = zoom >= ZOOM_MAX - 0.001;
    var zoomed = zoom > 1.001;
    panLayer.hidden = !zoomed;
    hintEl.textContent = zoomed
      ? "Drag to pan · Reset zoom to turn pages"
      : "Click a page corner or drag to turn · Arrow keys also work";
    if (!zoomed) {
      panX = 0;
      panY = 0;
      zoomLayer.style.transform = "translate(0px, 0px) scale(1)";
    }
  }

  function setZoom(next) {
    zoom = clamp(Math.round(next / ZOOM_STEP) * ZOOM_STEP, ZOOM_MIN, ZOOM_MAX);
    if (zoom <= 1) {
      panX = 0;
      panY = 0;
    } else {
      constrainPan();
    }
    applyZoom();
  }

  function constrainPan() {
    var view = zoomViewport.getBoundingClientRect();
    var maxX = Math.max(0, (view.width * zoom - view.width) / 2 + 24);
    var maxY = Math.max(0, (view.height * zoom - view.height) / 2 + 24);
    panX = clamp(panX, -maxX, maxX);
    panY = clamp(panY, -maxY, maxY);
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
      var current = orientation === "portrait"
        ? page === index
        : (index === 0 ? page === 0 : page === index || page === index + 1);
      cards[i].classList.toggle("is-current", current);
    }
  }

  function goToPage(index) {
    if (!pageFlip) return;
    index = clamp(index, 0, PAGE_COUNT - 1);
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
    pageFlip = new St.PageFlip(bookEl, {
      width: 550,
      height: 850,
      size: "stretch",
      minWidth: 340,
      maxWidth: 900,
      minHeight: 280,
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
      if (startPage > 0) pageFlip.turnToPage(startPage);
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("flip", function () {
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("changeState", function (e) {
      if (e.data === "read") scheduleLayoutRefresh();
    });

    pageFlip.on("changeOrientation", function (e) {
      orientation = e.data.mode;
      updateIndicator();
      scheduleLayoutRefresh();
    });

    pageFlip.on("update", function (e) {
      orientation = e.data.mode;
      updateIndicator();
    });
  }

  function copyLink() {
    var url = location.origin + location.pathname + hashForPage(currentIndex());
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

    if (event.key === "Escape") {
      if (!thumbDrawer.hidden) {
        setThumbsOpen(false);
        event.preventDefault();
        return;
      }
      if (zoom > 1) {
        setZoom(1);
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
      if (!panState || panState.id !== event.pointerId) return;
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

  function bindUi() {
    btnFirst.addEventListener("click", function () { goToPage(0); });
    btnPrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
    btnNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
    btnLast.addEventListener("click", function () { goToPage(PAGE_COUNT - 1); });
    btnZoomIn.addEventListener("click", function () { setZoom(zoom + ZOOM_STEP); });
    btnZoomOut.addEventListener("click", function () { setZoom(zoom - ZOOM_STEP); });
    btnZoomReset.addEventListener("click", function () { setZoom(1); });
    btnThumbs.addEventListener("click", function () { setThumbsOpen(thumbDrawer.hidden); });
    btnThumbsClose.addEventListener("click", function () { setThumbsOpen(false); });
    btnFullscreen.addEventListener("click", toggleFullscreen);
    btnCopy.addEventListener("click", copyLink);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", function () {
      if (pageFlip && pageFlip.getUI()) pageFlip.getUI().update();
      scheduleLayoutRefresh();
      if (zoom > 1) {
        constrainPan();
        applyZoom();
      }
    });
    window.addEventListener("hashchange", function () {
      var target = pageFromHash();
      if (pageFlip && target !== currentIndex()) goToPage(target);
    });
    bindPan();
  }

  buildPages();
  buildThumbs();
  bindUi();
  applyZoom();
  initFlipbook();
})();
