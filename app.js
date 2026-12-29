(function () {
  "use strict";

  const state = {
    dateLabel: "",
    dateObj: null,
    time: "",
    snacks: new Set(),
    after: new Set(),
    note: "",
    dodgeCount: 0,
  };

  const els = {
    dateChips: document.getElementById("date-chips"),
    customDate: document.getElementById("custom-date"),
    timeChips: document.getElementById("time-chips"),
    snackChips: document.getElementById("snack-chips"),
    afterChips: document.getElementById("after-chips"),
    noteInput: document.getElementById("note-input"),
    valDate: document.getElementById("val-date"),
    valTime: document.getElementById("val-time"),
    ticketDate: document.getElementById("ticket-date"),
    ticketTime: document.getElementById("ticket-time"),
    ticketSnacks: document.getElementById("ticket-snacks"),
    ticketAfter: document.getElementById("ticket-after"),
    ticketNoteRow: document.getElementById("ticket-note-row"),
    ticketNote: document.getElementById("ticket-note"),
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
    toast: document.getElementById("toast"),
    confetti: document.getElementById("confetti"),
  };

  function nextWeekday(targetDay) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    let diff = (targetDay - d.getDay() + 7) % 7;
    if (diff === 0) diff = 0; // allow "today" if it's already Fri/Sat/Sun
    d.setDate(d.getDate() + diff);
    return d;
  }

  function formatShort(d) {
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function initDateChips() {
    const presets = [
      { label: "Friday", date: nextWeekday(5) },
      { label: "Saturday", date: nextWeekday(6) },
      { label: "Sunday", date: nextWeekday(0) },
    ];

    const todayIso = toIsoDate(new Date());
    els.customDate.min = todayIso;

    presets.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip chip-date";
      btn.setAttribute("aria-pressed", "false");
      const sub = toIsoDate(p.date) === todayIso ? "Today" : formatShort(p.date);
      btn.innerHTML = `<span>${p.label}</span><small>${sub}</small>`;
      btn.addEventListener("click", () => {
        clearActive(els.dateChips);
        setPressed(btn, true);
        els.customDate.classList.add("hidden");
        state.dateObj = p.date;
        state.dateLabel = `${p.label}, ${formatShort(p.date)}`;
        render();
      });
      els.dateChips.appendChild(btn);
    });

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "chip chip-date";
    customBtn.setAttribute("aria-pressed", "false");
    customBtn.innerHTML = `<span>Pick date</span><small>Calendar</small>`;
    customBtn.addEventListener("click", () => {
      clearActive(els.dateChips);
      setPressed(customBtn, true);
      els.customDate.classList.remove("hidden");
      els.customDate.focus();
      if (els.customDate.value) applyCustomDate(els.customDate.value);
    });
    els.dateChips.appendChild(customBtn);
  }

  function applyCustomDate(value) {
    if (!value) return;
    const d = new Date(value + "T00:00:00");
    if (Number.isNaN(d.getTime())) return;
    state.dateObj = d;
    state.dateLabel = d.toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    render();
  }

  function clearActive(container) {
    container.querySelectorAll(".chip").forEach((b) => setPressed(b, false));
  }

  function setPressed(btn, active) {
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  function render() {
    els.valDate.textContent = state.dateLabel || "Pick a day";
    els.valTime.textContent = state.time ? state.time.split(" ")[0] : "Pick a slot";
    els.ticketDate.textContent = state.dateLabel || "Date TBD";
    els.ticketTime.textContent = state.time || "—";
    els.ticketSnacks.textContent = state.snacks.size ? [...state.snacks].join(", ") : "—";
    els.ticketAfter.textContent = state.after.size ? [...state.after].join(", ") : "—";
    if (state.note.trim()) {
      els.ticketNote.textContent = state.note.trim();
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
    els.progressLabel.textContent = `${answered} of 4 answered`;
    els.progressPct.textContent = `${pct}%`;
    els.progressBar.style.width = `${pct}%`;
    syncUrlState();
  }

  function syncUrlState() {
    if (!window.history || !window.history.replaceState) return;
    const params = new URLSearchParams();
    if (state.dateObj) params.set("date", toIsoDate(state.dateObj));
    if (state.time) params.set("time", state.time);
    if (state.snacks.size) params.set("snacks", [...state.snacks].join("|"));
    if (state.after.size) params.set("after", [...state.after].join("|"));
    if (state.note.trim()) params.set("note", state.note.trim());
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }

  function restoreFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get("date");
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      els.customDate.value = dateParam;
      applyCustomDate(dateParam);
      const customBtn = els.dateChips.lastElementChild;
      if (customBtn) setPressed(customBtn, true);
    }
    const timeParam = params.get("time");
    if (timeParam) {
      els.timeChips.querySelectorAll(".chip").forEach((btn) => {
        if (btn.dataset.time === timeParam) {
          setPressed(btn, true);
          state.time = timeParam;
        }
      });
    }
    const snacksParam = params.get("snacks");
    if (snacksParam) {
      const wanted = new Set(snacksParam.split("|"));
      els.snackChips.querySelectorAll(".chip").forEach((btn) => {
        if (wanted.has(btn.dataset.snack)) {
          state.snacks.add(btn.dataset.snack);
          setPressed(btn, true);
        }
      });
    }
    const afterParam = params.get("after");
    if (afterParam) {
      const wanted = new Set(afterParam.split("|"));
      els.afterChips.querySelectorAll(".chip").forEach((btn) => {
        if (wanted.has(btn.dataset.after)) {
          state.after.add(btn.dataset.after);
          setPressed(btn, true);
        }
      });
    }
    const noteParam = params.get("note");
    if (noteParam) {
      state.note = noteParam.slice(0, 80);
      els.noteInput.value = state.note;
    }
  }

  function buildSummary() {
    const snacks = state.snacks.size ? [...state.snacks].join(", ") : "Surprise me";
    const after = state.after.size ? [...state.after].join(", ") : "Decide later";
    const lines = [
      "Movie Date: KING (Admit 2)",
      `When: ${state.dateLabel || "Let's decide"}`,
      `Showtime: ${state.time || "Flexible"}`,
      `Snacks: ${snacks}`,
      `Before/After: ${after}`,
    ];
    if (state.note.trim()) lines.push(`Note: ${state.note.trim()}`);
    return lines.join("\n");
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2300);
  }

  // Confetti (tiny, zero deps)
  function launchConfetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = els.confetti;
    const ctx = canvas.getContext("2d");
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
      vx: (Math.random() - 0.5) * 9,
      vy: -6 - Math.random() * 7,
      size: 5 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
    }));

    let frame = 0;
    function tick() {
      frame += 1;
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      pieces.forEach((p) => {
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.rot += p.vr;
        const alpha = Math.max(0, 1 - p.life / 85);
        if (alpha > 0 && p.y < h + 20) alive = true;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
      if (alive && frame < 110) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }
    requestAnimationFrame(tick);
  }

  // Dodging "Maybe later" button (touch + mouse friendly, bounded)
  const dodgePhrases = ["Maybe later", "Try again", "Nice try", "Nope", "Just say yes"];
  function dodge(e) {
    if (e && e.type === "touchstart") e.preventDefault();
    state.dodgeCount += 1;
    const maxOffset = Math.min(72, Math.max(36, (els.rsvpRow.clientWidth - 180) * 0.45));
    const x = (Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * maxOffset);
    const y = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 14);
    els.btnNo.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    els.btnNo.textContent = dodgePhrases[state.dodgeCount % dodgePhrases.length];
  }

  els.btnNo.addEventListener("mouseenter", dodge);
  els.btnNo.addEventListener("touchstart", dodge, { passive: false });
  els.btnNo.addEventListener("click", dodge);

  els.btnYes.addEventListener("click", () => {
    launchConfetti();
    showToast("Date locked. Pick your 4 answers.");
    document.getElementById("date-form").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Custom date input
  els.customDate.addEventListener("change", (e) => applyCustomDate(e.target.value));
  els.customDate.addEventListener("input", (e) => applyCustomDate(e.target.value));

  // Showtime single-select
  els.timeChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearActive(els.timeChips);
      setPressed(btn, true);
      state.time = btn.dataset.time;
      render();
    });
  });

  // Snacks multi-select
  els.snackChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.snack;
      const active = !state.snacks.has(val);
      if (active) state.snacks.add(val);
      else state.snacks.delete(val);
      setPressed(btn, active);
      render();
    });
  });

  // After multi-select
  els.afterChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.after;
      const active = !state.after.has(val);
      if (active) state.after.add(val);
      else state.after.delete(val);
      setPressed(btn, active);
      render();
    });
  });

  // WhatsApp share (no hardcoded phone number since repo is public)
  els.btnWa.addEventListener("click", () => {
    launchConfetti();
    const url = `https://wa.me/?text=${encodeURIComponent(buildSummary())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  });

  // Copy summary with textarea fallback
  els.btnCopy.addEventListener("click", async () => {
    const text = buildSummary();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("clipboard unavailable");
      }
      showToast("Summary copied.");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("Summary copied.");
    }
  });

  // Generate .ics calendar invite
  function toIcsDate(d, hour) {
    const pad = (n) => String(n).padStart(2, "0");
    return (
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
      `T${pad(hour)}0000`
    );
  }

  els.btnCal.addEventListener("click", () => {
    const d = state.dateObj || nextWeekday(6);
    let startHour = 17;
    if (state.time.startsWith("Afternoon")) startHour = 14;
    else if (state.time.startsWith("Night")) startHour = 20;

    const desc = buildSummary().replace(/\n/g, "\\n");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KING Movie Date//EN",
      "BEGIN:VEVENT",
      `DTSTART:${toIcsDate(d, startHour)}`,
      `DTEND:${toIcsDate(d, startHour + 3)}`,
      "SUMMARY:Movie Date: KING",
      `DESCRIPTION:${desc}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "king-movie-date.ics";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Calendar invite downloaded.");
  });

  els.noteInput.addEventListener("input", (e) => {
    state.note = e.target.value;
    render();
  });

  // Download perforated ticket as crisp PNG via HTML5 Canvas
  els.btnPng.addEventListener("click", () => {
    const canvas = document.createElement("canvas");
    const w = 720;
    const h = state.note.trim() ? 450 : 400;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#17121a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = "#d4af37";
    ctx.font = "600 16px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("ADMIT TWO · MOVIE DATE TICKET", 48, 66);

    ctx.fillStyle = "#f7f2e7";
    ctx.font = "700 44px Georgia, serif";
    ctx.fillText("KING", 48, 120);

    ctx.textAlign = "right";
    ctx.fillStyle = "#d4af37";
    ctx.font = "700 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(state.dateLabel || "Date TBD", w - 48, 112);
    ctx.textAlign = "left";

    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 152);
    ctx.lineTo(w - 40, 152);
    ctx.stroke();
    ctx.setLineDash([]);

    const rows = [
      ["Showtime", state.time || "Flexible"],
      ["Snacks", state.snacks.size ? [...state.snacks].join(", ") : "Surprise me"],
      ["Plan", state.after.size ? [...state.after].join(", ") : "Decide later"],
    ];
    if (state.note.trim()) rows.push(["Note", state.note.trim()]);

    let y = 205;
    rows.forEach(([label, val]) => {
      ctx.fillStyle = "#a398a8";
      ctx.font = "600 16px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(label.toUpperCase(), 48, y);
      ctx.fillStyle = "#f7f2e7";
      ctx.font = "500 20px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(val.slice(0, 48), 190, y);
      y += 52;
    });

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "king-movie-ticket.png";
    a.click();
    showToast("Ticket PNG saved.");
  });

  // Share pre-filled URL via native Web Share API or clipboard
  els.btnShareLink.addEventListener("click", async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "KING — Movie Date", text: buildSummary(), url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Shareable link copied.");
    } catch {
      showToast("Copy link from address bar.");
    }
  });

  // Reset all choices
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
    render();
    showToast("Choices cleared.");
  });

  initDateChips();
  restoreFromUrl();
  render();
})();
