(function () {
  "use strict";

  const H = window.TimepassHelpers;
  if (!H) return;

  const STORAGE_KEY = "timepass_draft_v1";
  const URL_SYNC_DEBOUNCE_MS = 250;

  const state = {
    dateLabel: "",
    dateObj: null,
    time: "",
    snacks: new Set(),
    after: new Set(),
    note: "",
    dodgeCount: 0,
  };

  let config = H.normalizeConfig(H.DEFAULT_CONFIG);
  let urlSyncTimer = null;
  let confettiRafId = null;
  let toastTimer = null;
  let toastClearTimer = null;
  let customBtnEl = null;
  const presetBtnMap = new Map();

  const els = {
    prefillBanner: document.getElementById("prefill-banner"),
    prefillBannerText: document.getElementById("prefill-banner-text"),
    btnDismissBanner: document.getElementById("btn-dismiss-banner"),
    hero: document.getElementById("hero"),
    heroEyebrow: document.getElementById("hero-eyebrow"),
    heroTitle: document.getElementById("hero-title"),
    heroSubtitle: document.getElementById("hero-subtitle"),
    heroFor: document.getElementById("hero-for"),
    dateChips: document.getElementById("date-chips"),
    customDate: document.getElementById("custom-date"),
    timeChips: document.getElementById("time-chips"),
    snackChips: document.getElementById("snack-chips"),
    afterChips: document.getElementById("after-chips"),
    noteInput: document.getElementById("note-input"),
    valDate: document.getElementById("val-date"),
    valTime: document.getElementById("val-time"),
    ticketHeading: document.getElementById("ticket-heading"),
    ticketAdmit: document.getElementById("ticket-admit"),
    ticketDate: document.getElementById("ticket-date"),
    ticketTime: document.getElementById("ticket-time"),
    ticketSnacks: document.getElementById("ticket-snacks"),
    ticketAfter: document.getElementById("ticket-after"),
    ticketNoteRow: document.getElementById("ticket-note-row"),
    ticketNote: document.getElementById("ticket-note"),
    progressWrap: document.getElementById("progress-wrap"),
    progressLabel: document.getElementById("progress-label"),
    progressPct: document.getElementById("progress-pct"),
    progressBar: document.getElementById("progress-bar"),
    btnYes: document.getElementById("btn-yes"),
    btnNo: document.getElementById("btn-no"),
    rsvpRow: document.getElementById("rsvp-row"),
    btnWa: document.getElementById("btn-wa"),
    btnCopy: document.getElementById("btn-copy"),
    btnCal: document.getElementById("btn-cal"),
    btnPng: document.getElementById("btn-png"),
    btnShareLink: document.getElementById("btn-share-link"),
    btnReset: document.getElementById("btn-reset"),
    cfgMovie: document.getElementById("cfg-movie"),
    cfgAdmit: document.getElementById("cfg-admit"),
    cfgSubtitle: document.getElementById("cfg-subtitle"),
    cfgTo: document.getElementById("cfg-to"),
    cfgFrom: document.getElementById("cfg-from"),
    btnCopyCustomLink: document.getElementById("btn-copy-custom-link"),
    toast: document.getElementById("toast"),
    confetti: document.getElementById("confetti"),
  };

  function prefersReducedMotion() {
    try {
      return Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch {
      return false;
    }
  }

  function createChipContent(mainText, subText) {
    const frag = document.createDocumentFragment();
    const span = document.createElement("span");
    span.textContent = mainText;
    const small = document.createElement("small");
    small.textContent = subText;
    frag.appendChild(span);
    frag.appendChild(small);
    return frag;
  }

  function initDateChips() {
    const presets = H.getWeekendPresets(new Date());
    els.customDate.min = H.toIsoDate(new Date());
    els.dateChips.textContent = "";
    presetBtnMap.clear();

    presets.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip chip-date";
      btn.dataset.iso = p.iso;
      btn.setAttribute("aria-pressed", "false");
      btn.appendChild(createChipContent(p.label, p.sub));
      btn.addEventListener("click", () => {
        const wasActive = btn.classList.contains("active");
        clearActive(els.dateChips);
        els.customDate.classList.add("hidden");
        if (wasActive) {
          state.dateObj = null;
          state.dateLabel = "";
        } else {
          setPressed(btn, true);
          state.dateObj = p.date;
          state.dateLabel = p.dateLabel;
        }
        render();
      });
      presetBtnMap.set(p.iso, { btn, preset: p });
      els.dateChips.appendChild(btn);
    });

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "chip chip-date";
    customBtn.setAttribute("aria-pressed", "false");
    customBtn.appendChild(createChipContent("Pick date", "Calendar"));
    customBtn.addEventListener("click", () => {
      const wasActive = customBtn.classList.contains("active");
      clearActive(els.dateChips);
      if (wasActive) {
        els.customDate.classList.add("hidden");
        state.dateObj = null;
        state.dateLabel = "";
        render();
        return;
      }
      setPressed(customBtn, true);
      els.customDate.classList.remove("hidden");
      els.customDate.focus();
      if (els.customDate.value) {
        applyCustomDate(els.customDate.value, { silentInvalid: false });
      } else {
        state.dateObj = null;
        state.dateLabel = "";
        render();
      }
    });
    customBtnEl = customBtn;
    els.dateChips.appendChild(customBtn);
  }

  function applyCustomDate(value, options) {
    const opts = options || {};
    if (!value) {
      state.dateObj = null;
      state.dateLabel = "";
      render();
      return;
    }

    const parsed = H.parseIsoDate(value);
    if (!parsed) {
      state.dateObj = null;
      state.dateLabel = "";
      if (!opts.silentInvalid) showToast("Please pick a valid date.");
      render();
      return;
    }

    if (!opts.allowPast && H.isPastDate(parsed, new Date())) {
      els.customDate.value = "";
      state.dateObj = null;
      state.dateLabel = "";
      showToast("Please pick today or a future date.");
      render();
      return;
    }

    state.dateObj = parsed;
    state.dateLabel = H.formatDateLabel(parsed);
    render();
  }

  function clearActive(container) {
    container.querySelectorAll(".chip").forEach((b) => setPressed(b, false));
  }

  function setPressed(btn, active) {
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  function applyConfigToUi() {
    document.title = `${config.movie} — Movie Date`;
    els.heroEyebrow.textContent = `${config.admit} · Movie Date`;
    els.heroTitle.textContent = config.movie;
    els.heroSubtitle.textContent = config.subtitle;
    els.ticketHeading.textContent = config.movie;
    els.ticketAdmit.textContent = H.formatAdmitBadge(config.admit);

    if (config.to || config.from) {
      const parts = [];
      if (config.to) parts.push(`For ${config.to}`);
      if (config.from) parts.push(`from ${config.from}`);
      els.heroFor.textContent = parts.join(" · ");
      els.heroFor.classList.remove("hidden");
    } else {
      els.heroFor.textContent = "";
      els.heroFor.classList.add("hidden");
    }
  }

  function syncConfigInputs() {
    els.cfgMovie.value = config.movie === H.DEFAULT_CONFIG.movie ? "" : config.movie;
    els.cfgAdmit.value = config.admit === H.DEFAULT_CONFIG.admit ? "" : config.admit;
    els.cfgSubtitle.value = config.subtitle === H.DEFAULT_CONFIG.subtitle ? "" : config.subtitle;
    els.cfgTo.value = config.to;
    els.cfgFrom.value = config.from;
  }

  function readConfigInputs() {
    config = H.normalizeConfig({
      movie: els.cfgMovie.value,
      admit: els.cfgAdmit.value,
      subtitle: els.cfgSubtitle.value,
      to: els.cfgTo.value,
      from: els.cfgFrom.value,
    });
    applyConfigToUi();
    scheduleUrlSync();
  }

  function persistDraft() {
    try {
      const payload = {
        dateIso: state.dateObj ? H.toIsoDate(state.dateObj) : "",
        time: state.time,
        snacks: [...state.snacks],
        after: [...state.after],
        note: state.note,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.debug("Failed to persist draft:", err);
    }
  }

  function clearDraft() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.debug("Failed to clear draft:", err);
    }
  }

  function sanitizeDraftList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => typeof item === "string")
      .map((item) => H.sanitizeControlChars(item, false).trim().slice(0, H.LIST_ITEM_MAX_LENGTH))
      .filter(Boolean)
      .slice(0, H.LIST_MAX_ITEMS);
  }

  function restoreDraft() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return false;
      applyParsedState({
        config: null,
        dateObj: data.dateIso ? H.parseIsoDate(data.dateIso) : null,
        dateIso: typeof data.dateIso === "string" ? data.dateIso : "",
        time: typeof data.time === "string"
          ? H.sanitizeControlChars(data.time, false).trim().slice(0, H.TIME_MAX_LENGTH)
          : "",
        snacks: sanitizeDraftList(data.snacks),
        after: sanitizeDraftList(data.after),
        note: typeof data.note === "string"
          ? H.sanitizeControlChars(data.note, false).trim().slice(0, H.NOTE_MAX_LENGTH)
          : "",
      });
      return true;
    } catch (err) {
      console.debug("Failed to restore draft:", err);
      return false;
    }
  }

  function applyParsedState(parsed) {
    if (parsed.config) {
      config = parsed.config;
      applyConfigToUi();
      syncConfigInputs();
    }

    clearActive(els.dateChips);
    els.customDate.classList.add("hidden");
    els.customDate.value = "";
    state.dateObj = null;
    state.dateLabel = "";

    if (parsed.dateObj) {
      const iso = H.toIsoDate(parsed.dateObj);
      const match = presetBtnMap.get(iso);
      state.dateObj = parsed.dateObj;
      state.dateLabel = H.formatDateLabel(parsed.dateObj);
      if (match) {
        setPressed(match.btn, true);
      } else if (customBtnEl) {
        setPressed(customBtnEl, true);
        els.customDate.value = iso;
        els.customDate.classList.remove("hidden");
      }
    }

    clearActive(els.timeChips);
    state.time = "";
    if (parsed.time) {
      els.timeChips.querySelectorAll(".chip").forEach((btn) => {
        if (btn.dataset.time === parsed.time) {
          setPressed(btn, true);
          state.time = parsed.time;
        }
      });
    }

    clearActive(els.snackChips);
    state.snacks.clear();
    if (parsed.snacks && parsed.snacks.length) {
      const wanted = new Set(parsed.snacks);
      if (wanted.has("Surprise me") && wanted.size > 1) {
        wanted.clear();
        wanted.add("Surprise me");
      }
      els.snackChips.querySelectorAll(".chip").forEach((btn) => {
        if (wanted.has(btn.dataset.snack)) {
          state.snacks.add(btn.dataset.snack);
          setPressed(btn, true);
        }
      });
    }

    clearActive(els.afterChips);
    state.after.clear();
    if (parsed.after && parsed.after.length) {
      const wanted = new Set(parsed.after);
      if (wanted.has("Straight home") && wanted.size > 1) {
        wanted.clear();
        wanted.add("Straight home");
      }
      els.afterChips.querySelectorAll(".chip").forEach((btn) => {
        if (wanted.has(btn.dataset.after)) {
          state.after.add(btn.dataset.after);
          setPressed(btn, true);
        }
      });
    }

    const cleanNote = H.sanitizeControlChars(parsed.note, false).slice(0, H.NOTE_MAX_LENGTH);
    state.note = cleanNote;
    els.noteInput.value = cleanNote;
  }

  function render(options) {
    const opts = options || {};
    els.valDate.textContent = state.dateLabel || "Pick a day";
    els.valTime.textContent = state.time ? state.time.split(" ")[0] : "Pick a slot";
    els.ticketDate.textContent = state.dateLabel || "Date TBD";
    els.ticketTime.textContent = state.time || "—";
    els.ticketSnacks.textContent = state.snacks.size ? [...state.snacks].join(", ") : "—";
    els.ticketAfter.textContent = state.after.size ? [...state.after].join(", ") : "—";

    const trimmedNote = state.note.trim();
    if (trimmedNote) {
      els.ticketNote.textContent = trimmedNote;
      els.ticketNoteRow.classList.remove("hidden");
    } else {
      els.ticketNote.textContent = "—";
      els.ticketNoteRow.classList.add("hidden");
    }

    const answered =
      (state.dateLabel ? 1 : 0) +
      (state.time ? 1 : 0) +
      (state.snacks.size ? 1 : 0) +
      (state.after.size ? 1 : 0);
    const pct = Math.round((answered / 4) * 100);
    const labelText = `${answered} of 4 answered`;
    els.progressLabel.textContent = labelText;
    els.progressPct.textContent = `${pct}%`;
    els.progressBar.style.width = `${pct}%`;
    els.progressWrap.setAttribute("aria-valuenow", String(answered));
    els.progressWrap.setAttribute("aria-valuetext", labelText);

    if (!opts.skipPersist) {
      persistDraft();
      scheduleUrlSync();
    }
  }

  function syncUrlStateNow() {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    const encoded = H.encodeUrlState(state, config);
    const nextUrl = encoded
      ? `${window.location.pathname}#${encoded}`
      : window.location.pathname;
    try {
      window.history.replaceState(null, "", nextUrl);
    } catch (err) {
      console.debug("Failed to sync URL state:", err);
    }
  }

  function scheduleUrlSync() {
    clearTimeout(urlSyncTimer);
    urlSyncTimer = setTimeout(syncUrlStateNow, URL_SYNC_DEBOUNCE_MS);
  }

  function showPrefillBanner(text) {
    els.prefillBannerText.textContent = text;
    els.prefillBanner.classList.remove("hidden");
  }

  function restoreFromUrl() {
    const parsed = H.decodeUrlState(window.location.hash, window.location.search);
    if (parsed.source === "none") {
      applyConfigToUi();
      restoreDraft();
      return;
    }

    applyParsedState(parsed);
    if (parsed.hasPlanState) {
      const fromText = parsed.config.from ? ` from ${parsed.config.from}` : "";
      showPrefillBanner(`Pre-filled plan${fromText} loaded — tap any chip to tweak or confirm.`);
    }
    if (parsed.invalidDate) {
      showToast("Shared date was invalid and skipped.");
    }
    // Migrate legacy ?query state to #hash safely once on load
    if (parsed.source === "search") {
      syncUrlStateNow();
    }
  }

  function showToast(msg) {
    clearTimeout(toastTimer);
    clearTimeout(toastClearTimer);
    const isRepeat = els.toast.textContent === msg;
    if (isRepeat) {
      els.toast.textContent = "";
      requestAnimationFrame(() => {
        els.toast.textContent = msg;
      });
    } else {
      els.toast.textContent = msg;
    }
    els.toast.classList.add("show");
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
      toastClearTimer = setTimeout(() => {
        els.toast.textContent = "";
      }, 220);
    }, 2300);
  }

  // Shared clipboard helper with iOS readonly + selection range support
  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to execCommand fallback
      }
    }

    let ta = null;
    try {
      ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      if (typeof ta.setSelectionRange === "function") {
        ta.setSelectionRange(0, text.length);
      }
      const ok = document.execCommand("copy");
      return Boolean(ok);
    } catch {
      return false;
    } finally {
      if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
    }
  }

  // Confetti (delta-time, single active rAF loop, null-safe)
  function launchConfetti() {
    if (prefersReducedMotion()) return;
    const canvas = els.confetti;
    if (!canvas || typeof canvas.getContext !== "function") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (confettiRafId !== null) {
      cancelAnimationFrame(confettiRafId);
      confettiRafId = null;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#d4af37", "#ecc95d", "#f7f2e7", "#c97b84"];
    const pieces = Array.from({ length: 55 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * 90,
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 540,
      vy: -360 - Math.random() * 420,
      size: 5 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 14,
      color: colors[Math.floor(Math.random() * colors.length)],
      elapsed: 0,
      duration: 1.45,
    }));

    let lastTime = performance.now();
    const startTime = lastTime;
    const maxDurationMs = 1900;

    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      ctx.clearRect(0, 0, w, h);

      let alive = false;
      for (const p of pieces) {
        p.elapsed += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 1000 * dt;
        p.rot += p.vr * dt;
        const alpha = Math.max(0, 1 - p.elapsed / p.duration);
        if (alpha > 0 && p.y < h + 20) alive = true;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }

      if (alive && now - startTime < maxDurationMs) {
        confettiRafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        confettiRafId = null;
      }
    }

    confettiRafId = requestAnimationFrame(tick);
  }

  // Dodging "Maybe later" button (never overlaps "Count me in", bounded in .hero, touch-scroll safe)
  const dodgePhrases = ["Maybe later", "Try again", "Nice try", "Nope", "Just say yes"];
  function dodge() {
    state.dodgeCount += 1;
    const phraseIndex = 1 + ((state.dodgeCount - 1) % (dodgePhrases.length - 1));
    els.btnNo.textContent = dodgePhrases[phraseIndex];

    if (prefersReducedMotion()) {
      els.btnNo.style.transform = "";
      return;
    }

    const heroRect = els.hero.getBoundingClientRect();
    const yesRect = els.btnYes.getBoundingClientRect();
    const noRect = els.btnNo.getBoundingClientRect();

    // Remove current transform mentally to compute natural origin
    const currentTransform = els.btnNo.style.transform;
    const match = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\s*\)/.exec(currentTransform || "");
    const curX = match ? Number(match[1]) : 0;
    const curY = match ? Number(match[2]) : 0;

    const baseLeft = noRect.left - curX;
    const baseTop = noRect.top - curY;
    const pad = 16;

    const minDx = heroRect.left + pad - baseLeft;
    const maxDx = heroRect.right - pad - (baseLeft + noRect.width);
    const minDy = Math.max(-16, heroRect.top + pad - baseTop);
    const maxDy = Math.min(18, heroRect.bottom - pad - (baseTop + noRect.height));

    const overlapsYes = (dx, dy) => {
      const nLeft = baseLeft + dx - 6;
      const nRight = nLeft + noRect.width + 12;
      const nTop = baseTop + dy - 4;
      const nBottom = nTop + noRect.height + 8;
      return !(nRight < yesRect.left || nLeft > yesRect.right || nBottom < yesRect.top || nTop > yesRect.bottom);
    };

    let chosenX = 0;
    let chosenY = 0;
    if (maxDx > minDx && maxDy >= minDy) {
      for (let i = 0; i < 16; i += 1) {
        const candX = minDx + Math.random() * (maxDx - minDx);
        const candY = minDy + Math.random() * (maxDy - minDy);
        if (!overlapsYes(candX, candY) && Math.hypot(candX - curX, candY - curY) > 12) {
          chosenX = candX;
          chosenY = candY;
          break;
        }
      }
    }

    els.btnNo.style.transform = `translate(${chosenX.toFixed(0)}px, ${chosenY.toFixed(0)}px)`;
  }

  function resetDodge() {
    state.dodgeCount = 0;
    els.btnNo.style.transform = "";
    els.btnNo.textContent = dodgePhrases[0];
  }

  els.btnNo.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") dodge();
  });
  els.btnNo.addEventListener("click", dodge);

  els.btnDismissBanner.addEventListener("click", () => {
    els.prefillBanner.classList.add("hidden");
  });

  els.btnYes.addEventListener("click", () => {
    launchConfetti();
    showToast("Date locked. Pick your 4 answers.");
    const form = document.getElementById("date-form");
    if (form) {
      form.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    }
  });

  // Single deduplicated change listener for custom date
  els.customDate.addEventListener("change", (e) => applyCustomDate(e.target.value));

  // Showtime single-select (supports toggle off)
  els.timeChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const wasActive = btn.classList.contains("active");
      clearActive(els.timeChips);
      if (wasActive) {
        state.time = "";
      } else {
        setPressed(btn, true);
        state.time = btn.dataset.time;
      }
      render();
    });
  });

  // Snacks multi-select with mutually exclusive "Surprise me"
  els.snackChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.snack;
      state.snacks = H.toggleExclusiveChoice(state.snacks, val, "Surprise me");
      els.snackChips.querySelectorAll(".chip").forEach((b) => {
        setPressed(b, state.snacks.has(b.dataset.snack));
      });
      render();
    });
  });

  // After multi-select with mutually exclusive "Straight home"
  els.afterChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.after;
      state.after = H.toggleExclusiveChoice(state.after, val, "Straight home");
      els.afterChips.querySelectorAll(".chip").forEach((b) => {
        setPressed(b, state.after.has(b.dataset.after));
      });
      render();
    });
  });

  els.noteInput.addEventListener("input", (e) => {
    state.note = H.sanitizeControlChars(e.target.value, false).slice(0, H.NOTE_MAX_LENGTH);
    render();
  });

  // Customizable invite generator inputs
  [els.cfgMovie, els.cfgAdmit, els.cfgSubtitle, els.cfgTo, els.cfgFrom].forEach((input) => {
    input.addEventListener("input", readConfigInputs);
  });

  els.btnCopyCustomLink.addEventListener("click", async () => {
    readConfigInputs();
    syncUrlStateNow();
    const ok = await copyText(window.location.href);
    showToast(ok ? "Custom invite link copied." : "Copy link from address bar.");
  });

  // WhatsApp share with popup-blocker fallback
  els.btnWa.addEventListener("click", () => {
    launchConfetti();
    const url = `https://wa.me/?text=${encodeURIComponent(H.buildSummary(state, config))}`;
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.href = url;
    }
  });

  // Copy summary with accurate error reporting
  els.btnCopy.addEventListener("click", async () => {
    const ok = await copyText(H.buildSummary(state, config));
    showToast(ok ? "Summary copied." : "Could not copy summary. Please copy manually.");
  });

  // RFC 5545 compliant .ics calendar invite
  els.btnCal.addEventListener("click", () => {
    const ics = H.buildIcs(state, config);
    if (!ics) {
      showToast("Pick a date first to add to your calendar.");
      els.dateChips.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
      });
      return;
    }

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${H.slugifyFilename(config.movie)}-movie-date.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Calendar invite downloaded.");
  });

  // Download perforated ticket as crisp 2x Retina PNG with word wrapping
  els.btnPng.addEventListener("click", () => {
    const scale = 2;
    const w = 720;
    const padX = 48;
    const valueX = 190;
    const maxValWidth = w - valueX - padX;
    const lineHeight = 28;
    const rowGap = 24;

    const measureCanvas = document.createElement("canvas");
    const measureCtx = measureCanvas.getContext("2d");
    if (!measureCtx) {
      showToast("Unable to generate ticket image on this browser.");
      return;
    }

    measureCtx.font = "500 20px -apple-system, BlinkMacSystemFont, sans-serif";
    const rows = [
      ["Showtime", state.time || "Flexible"],
      ["Snacks", state.snacks.size ? [...state.snacks].join(", ") : "Surprise me"],
      ["Plan", state.after.size ? [...state.after].join(", ") : "Decide later"],
    ];
    if (state.note.trim()) rows.push(["Note", state.note.trim()]);

    const wrappedRows = rows.map(([label, val]) => ({
      label,
      lines: H.wrapCanvasText(measureCtx, val, maxValWidth),
    }));

    const rowsHeight = wrappedRows.reduce(
      (sum, r) => sum + Math.max(1, r.lines.length) * lineHeight + rowGap,
      0
    );
    const h = Math.max(400, 195 + rowsHeight + 28);

    const canvas = document.createElement("canvas");
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      showToast("Unable to generate ticket image on this browser.");
      return;
    }
    ctx.scale(scale, scale);

    // Background & outer gold border
    ctx.fillStyle = "#17121a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Header
    ctx.fillStyle = "#d4af37";
    ctx.font = "600 16px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${config.admit.toUpperCase()} · MOVIE DATE TICKET`, padX, 66);

    ctx.fillStyle = "#f7f2e7";
    ctx.font = "700 42px Georgia, serif";
    const titleLines = H.wrapCanvasText(ctx, config.movie, 420);
    ctx.fillText(titleLines[0] || config.movie, padX, 118);

    ctx.textAlign = "right";
    ctx.fillStyle = "#d4af37";
    ctx.font = "700 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(state.dateLabel || "Date TBD", w - padX, 112);
    ctx.textAlign = "left";

    // Perforated divider + semicircular notches
    const divY = 152;
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, divY);
    ctx.lineTo(w - 40, divY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#0f0c10";
    ctx.beginPath();
    ctx.arc(18, divY, 16, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w - 18, divY, 16, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.fill();

    // Rows
    let y = 205;
    wrappedRows.forEach(({ label, lines }) => {
      ctx.fillStyle = "#b5a994";
      ctx.font = "600 15px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(label.toUpperCase(), padX, y);

      ctx.fillStyle = "#f7f2e7";
      ctx.font = "500 20px -apple-system, BlinkMacSystemFont, sans-serif";
      lines.forEach((line, idx) => {
        ctx.fillText(line, valueX, y + idx * lineHeight);
      });
      y += lines.length * lineHeight + rowGap;
    });

    const filename = `${H.slugifyFilename(config.movie)}-movie-ticket.png`;
    const triggerDownload = (href, revokeAfter) => {
      const a = document.createElement("a");
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revokeAfter) {
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
      showToast("Ticket PNG saved.");
    };

    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((blob) => {
        if (!blob) {
          triggerDownload(canvas.toDataURL("image/png"), false);
          return;
        }
        triggerDownload(URL.createObjectURL(blob), true);
      }, "image/png");
    } else {
      triggerDownload(canvas.toDataURL("image/png"), false);
    }
  });

  // Share pre-filled URL via native Web Share API or clipboard (silent on AbortError)
  els.btnShareLink.addEventListener("click", async () => {
    syncUrlStateNow();
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${config.movie} — Movie Date`,
          text: H.buildSummary(state, config),
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const ok = await copyText(shareUrl);
    showToast(ok ? "Shareable link copied." : "Copy link from address bar.");
  });

  // Reset all choices (including dodge button & draft storage)
  els.btnReset.addEventListener("click", () => {
    state.dateLabel = "";
    state.dateObj = null;
    state.time = "";
    state.snacks.clear();
    state.after.clear();
    state.note = "";
    els.customDate.value = "";
    els.customDate.classList.add("hidden");
    els.noteInput.value = "";
    clearActive(els.dateChips);
    clearActive(els.timeChips);
    clearActive(els.snackChips);
    clearActive(els.afterChips);
    els.prefillBanner.classList.add("hidden");
    resetDodge();
    clearDraft();
    render();
    syncUrlStateNow();
    showToast("Choices cleared.");
  });

  initDateChips();
  restoreFromUrl();
  render({ skipPersist: true });
})();
