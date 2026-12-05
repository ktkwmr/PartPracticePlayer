// Usage events (how the app and the guides are used), sent with Cloudflare Zaraz (/cdn-cgi/zaraz/i.js,
// loaded just before this file). Zaraz forwards them to Google Analytics 4 only after the visitor agrees
// in its consent banner (the GA4 tool is assigned to the "Analytics" purpose in the Zaraz dashboard).
// Where Zaraz is not there (wrangler dev, preview builds, blocked by the browser), nothing is sent.
//
// Never send what is in a score: no titles, file names, notes, pictures, or error messages with them.
// Only which button was tapped, counts, durations, file kinds, and results.
//
// Events (parameters are registered in GA4 as custom dimensions / metrics, see docs/analytics.md):
//   ppp_tap     button              every tap on a button or link (named by its id, see tapName)
//   ppp_engaged seconds, play_seconds  time the page was visible (and music played) since the last one,
//                                   sent when the page is hidden or closed
//   ppp_open    via, kind, files    files chosen (index.html)
//   ppp_read    result, files, pages, seconds, tempo  reading the chosen files (index.html)
//   ppp_export  type, result        MusicXML / MIDI / MP3 / share (index.html)
// Every event also has ui_lang (en / ja).
(function () {
  "use strict";
  const lang = () => (document.documentElement.lang || "en").slice(0, 2);

  function track(name, params) {
    try {
      if (window.zaraz && typeof window.zaraz.track === "function") window.zaraz.track(name, Object.assign({ ui_lang: lang() }, params || {}));
    } catch (e) { /* analytics must never break the app */ }
  }

  // ---- Taps -------------------------------------------------------------------------------------
  // The name is the element's id, or data-track, or for links the page (same site) or host (other sites);
  // otherwise the nearest id above it and the element's first class (history items, the file list, ...)
  function tapName(el) {
    if (el.dataset.track) return el.dataset.track;
    if (el.id) return el.id;
    if (el.classList.contains("cookie-settings")) return "cookie-settings";
    if (el.dataset.bpm) return "bpm" + (+el.dataset.bpm > 0 ? "+" : "") + el.dataset.bpm;
    if (el.dataset.preset) return "preset:" + el.dataset.preset;
    if (el.tagName === "A" && el.href) {
      if (/^(blob|data):/.test(el.href)) return "download";
      try {
        const u = new URL(el.href, document.baseURI);
        if (u.origin === location.origin) return "link:" + u.pathname;
        return "link:" + u.host;
      } catch (e) { return "link"; }
    }
    const box = el.parentElement && el.parentElement.closest("[id]");
    const cls = (el.getAttribute("class") || "").trim().split(/\s+/)[0];
    return (box ? box.id : "page") + ":" + (cls || el.tagName.toLowerCase());
  }
  document.addEventListener("click", function (e) {
    // Only what the visitor tapped (the app's own clicks, such as starting a download, are not counted)
    if (!e.isTrusted) return;
    const el = e.target && e.target.closest && e.target.closest("button, a[href], summary, [role=button], input[type=checkbox], input[type=radio]");
    if (!el || el.disabled) return;
    // "Cookie settings" in the footer: open Zaraz's consent banner again
    if (el.classList.contains("cookie-settings")) {
      e.preventDefault();
      showHiddenConsent();
      try { if (window.zaraz && typeof window.zaraz.showConsentModal === "function") window.zaraz.showConsentModal(); } catch (err) {}
      setTimeout(function () { fitSoon(true); }, 100);
    }
    track("ppp_tap", { button: tapName(el).slice(0, 100) });
  }, true);

  // ---- Time on the page ---------------------------------------------------------------------------
  // Counted only while the page is visible; music playing is counted while it plays (also in the
  // background). Sent each time the page is hidden, then counted again from zero.
  let shownAt = document.visibilityState === "visible" ? performance.now() : null, shown = 0;
  let playAt = null, played = 0;
  function flush() {
    const now = performance.now();
    if (shownAt != null) { shown += now - shownAt; shownAt = null; }
    if (playAt != null) { played += now - playAt; playAt = now; }
    const seconds = Math.round(shown / 1000), playSeconds = Math.round(played / 1000);
    shown = 0; played = 0;
    if (seconds >= 1 || playSeconds >= 1) track("ppp_engaged", { seconds: seconds, play_seconds: playSeconds });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
    else if (shownAt == null) shownAt = performance.now();
  });
  window.addEventListener("pagehide", function () { if (shownAt != null || playAt != null) flush(); });

  // ---- Zaraz's consent dialog: keep it inside the visible screen ---------------------------------
  // On some phones the dialog was taller than the screen and its buttons sat under the browser's
  // bottom address bar, out of reach (2026-12). Its markup is Zaraz's, so it is found by what we put in
  // it: the link to the privacy policy in its text (/privacy/, /ja/privacy/) or its buttons. Then the
  // outermost fixed box around it, and the box just inside that, are limited to the visible height
  // (dvh, which leaves out the browser's bars; vh does not) and scroll inside.
  // Zaraz dashboard → Consent → Consent modal text: keep the privacy link in both languages.
  const CONSENT_BUTTON = /^(accept all|reject all|save my choices|すべて同意|すべて拒否|選択を保存)/i;
  const VH = window.CSS && CSS.supports && CSS.supports("height", "100dvh") ? "dvh" : "vh";
  const upOne = (n) => n.parentElement || (n.parentNode && n.parentNode.host) || null;
  function consentMarks(root) {
    const out = [];
    root.querySelectorAll("a[href], button").forEach(function (el) {
      if (el.tagName === "A") {
        try { if (/^\/(ja\/)?privacy\/$/.test(new URL(el.href, document.baseURI).pathname)) out.push(el); } catch (e) {}
      } else if (CONSENT_BUTTON.test((el.textContent || "").trim())) out.push(el);
    });
    root.querySelectorAll("*").forEach(function (el) { if (el.shadowRoot) out.push.apply(out, consentMarks(el.shadowRoot)); });
    return out;
  }
  // ---- On a privacy policy page, the dialog is not shown by itself ----
  // Its text links to the policy, and the policy page showed the dialog again over itself, so the
  // policy could not be read before choosing (2026-12). On /privacy/ (and /<slug>/privacy/) the dialog
  // Zaraz shows by itself is hidden; "Cookie settings" at the bottom of the page opens it as usual.
  const ON_POLICY = /\/privacy\/$/.test(location.pathname);
  let userOpened = false;
  const hiddenBoxes = new Set();
  function hideOnPolicy(outer) {
    if (!ON_POLICY || userOpened) return false;
    try {
      if (outer.tagName === "DIALOG" && outer.open) outer.close();
      outer.style.setProperty("display", "none", "important");
      hiddenBoxes.add(outer);
      // Zaraz may stop the page from scrolling while its dialog is open
      [document.documentElement, document.body].forEach(function (el) {
        if (el && el.style.overflow === "hidden") el.style.removeProperty("overflow");
      });
    } catch (e) {}
    return true;
  }
  // "Cookie settings" on the policy page: show again what was hidden here (a <dialog> closed here is
  // opened again), and let Zaraz show its dialog. On the real page the dialog did not come back with
  // Zaraz's showConsentModal() alone (2026-12), so if no button of the dialog can be seen shortly
  // after, Zaraz's own switch (zaraz.consent.modal) is turned off and on again.
  function showHiddenConsent() {
    const wasHidden = hiddenBoxes.size > 0 || ON_POLICY;
    userOpened = true;
    hiddenBoxes.forEach(function (box) {
      try {
        box.style.removeProperty("display");
        if (box.tagName === "DIALOG" && !box.open && box.isConnected) {
          try { box.showModal(); } catch (e) { box.show(); }
        }
      } catch (e) {}
    });
    hiddenBoxes.clear();
    setModal(true);
    if (!wasHidden) return;
    setTimeout(function () {
      if (consentVisible()) return;
      setModal(false);
      setTimeout(function () { setModal(true); fitSoon(true); }, 50);
    }, 400);
  }
  function setModal(on) {
    try { if (window.zaraz && window.zaraz.consent && "modal" in window.zaraz.consent) window.zaraz.consent.modal = on; } catch (e) {}
  }
  // A button of Zaraz's dialog that can be seen (inside a fixed box, with a size)
  function consentVisible() {
    try {
      return consentMarks(document).some(function (m) {
        if (m.tagName !== "BUTTON") return false;
        const r = m.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return false;
        for (let n = m; n && n !== document.documentElement; n = upOne(n)) {
          if (n.nodeType === 1 && getComputedStyle(n).position === "fixed") return true;
        }
        return false;
      });
    } catch (e) { return true; }
  }
  function hideModalOnPolicy() {
    if (!ON_POLICY || userOpened) return;
    setModal(false);
  }
  document.addEventListener("zarazConsentAPIReady", hideModalOnPolicy);
  hideModalOnPolicy();

  // Only when a button (or the link) is out of the visible screen: a dialog that fits is left as
  // Zaraz draws it (its button bar is drawn past the edge of its box, and scrolling the box cut it).
  const FIT_PROPS = ["max-height", "overflow-y", "overscroll-behavior", "-webkit-overflow-scrolling", "padding-bottom"];
  const fitted = new Map(); // outer box → the boxes styled here
  function unfit(outer) {
    (fitted.get(outer) || []).forEach(function (box) { FIT_PROPS.forEach(function (p) { box.style.removeProperty(p); }); });
    fitted.delete(outer);
  }
  function fitConsent(root, again) {
    try {
      const groups = new Map();
      consentMarks(root).forEach(function (mark) {
        // The outermost box with position: fixed around the mark (a modal <dialog> is fixed too);
        // the page's own links (the footer) have none
        let outer = null, inner = null;
        for (let n = mark, below = null; n && n !== document.documentElement; below = n, n = upOne(n)) {
          if (n.nodeType === 1 && getComputedStyle(n).position === "fixed") { outer = n; inner = below; }
        }
        if (!outer) return;
        if (hideOnPolicy(outer)) return;
        const g = groups.get(outer) || { inner: inner, marks: [] };
        g.marks.push(mark);
        groups.set(outer, g);
      });
      groups.forEach(function (g, outer) {
        if (fitted.has(outer)) { if (!again) return; unfit(outer); }
        const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const rects = g.marks.map(function (m) { return m.getBoundingClientRect(); }).filter(function (r) { return r.height > 0; });
        if (!rects.length) return; // hidden for now: decided when it is shown
        if (rects.every(function (r) { return r.top >= 0 && r.bottom <= h; })) return;
        const boxes = [];
        [[outer, "100" + VH], [g.inner, "calc(100" + VH + " - 16px)"]].forEach(function (p) {
          const box = p[0];
          if (!box || g.marks.indexOf(box) >= 0) return;
          box.style.setProperty("max-height", p[1], "important");
          box.style.setProperty("overflow-y", "auto", "important");
          box.style.setProperty("overscroll-behavior", "contain", "important");
          box.style.setProperty("-webkit-overflow-scrolling", "touch");
          boxes.push(box);
        });
        outer.style.setProperty("padding-bottom", "env(safe-area-inset-bottom)");
        fitted.set(outer, boxes.indexOf(outer) >= 0 ? boxes : boxes.concat(outer));
      });
      fitted.forEach(function (boxes, outer) { if (!outer.isConnected) fitted.delete(outer); });
    } catch (e) { /* never break the page */ }
  }
  // Turning the phone or the browser's bars changing the height: decide again
  let refitTimer = 0;
  function refit() {
    clearTimeout(refitTimer);
    refitTimer = setTimeout(function () {
      const kept = [];
      fitted.forEach(function (boxes, outer) { boxes.forEach(function (b) { kept.push([b, b.scrollTop]); }); unfit(outer); });
      fitConsent(document, true);
      kept.forEach(function (k) { k[0].scrollTop = k[1]; });
    }, 150);
  }
  window.addEventListener("resize", refit);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", refit);
  // Zaraz adds the dialog to the page after load (and may fill or show it later). Only what is added
  // at the top of the page after load is watched and searched, not every change the app makes.
  const added = new Set();
  let fitQueued = false;
  function fitSoon(all) {
    if (all) added.add(document);
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(function () {
      fitQueued = false;
      added.forEach(function (n) { if (n === document || n.isConnected) fitConsent(n); else added.delete(n); });
      added.delete(document);
    });
  }
  const watchInside = new MutationObserver(function () { fitSoon(); });
  const watchAdded = new MutationObserver(function (list) {
    list.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1 || /^(SCRIPT|STYLE|LINK|META)$/.test(n.tagName)) return;
        added.add(n);
        watchInside.observe(n, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "style", "class"] });
        if (n.shadowRoot) { added.add(n.shadowRoot); watchInside.observe(n.shadowRoot, { childList: true, subtree: true }); }
      });
    });
    fitSoon();
  });
  function startWatching() {
    watchAdded.observe(document.documentElement, { childList: true });
    watchAdded.observe(document.body, { childList: true });
    fitSoon(true);
  }
  if (document.body) startWatching(); else document.addEventListener("DOMContentLoaded", startWatching);

  window.smpTrack = track;
  // index.html calls this when playing starts and stops
  window.smpPlaying = function (on) {
    const now = performance.now();
    if (on && playAt == null) playAt = now;
    else if (!on && playAt != null) { played += now - playAt; playAt = null; }
  };
})();
