(function () {
  "use strict";

  const state = {
    dateLabel: "",
    dateObj: null,
    time: "",
    snacks: new Set(),
    after: new Set(),
    dodgeCount: 0,
  };

  const els = {
    dateChips: document.getElementById("date-chips"),
    customDate: document.getElementById("custom-date"),
    timeChips: document.getElementById("time-chips"),
    snackChips: document.getElementById("snack-chips"),
    afterChips: document.getElementById("after-chips"),
    valDate: document.getElementById("val-date"),
    valTime: document.getElementById("val-time"),
    ticketDate: document.getElementById("ticket-date"),
    ticketTime: document.getElementById("ticket-time"),
    ticketSnacks: document.getElementById("ticket-snacks"),
    ticketAfter: document.getElementById("ticket-after"),
    progressLabel: document.getElementById("progress-label"),
    progressPct: document.getElementById("progress-pct"),
    progressBar: document.getElementById("progress-bar"),
    btnYes: document.getElementById("btn-yes"),
    btnNo: document.getElementById("btn-no"),
    rsvpRow: document.getElementById("rsvp-row"),
    btnWa: document.getElementById("btn-wa"),
    btnCopy: document.getElementById("btn-copy"),
    btnCal: document.getElementById("btn-cal"),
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

    const answered =
      (state.dateLabel ? 1 : 0) +
      (state.time ? 1 : 0) +
      (state.snacks.size ? 1 : 0) +
      (state.after.size ? 1 : 0);
    const pct = Math.round((answered / 4) * 100);
    els.progressLabel.textContent = `${answered} of 4 answered`;
    els.progressPct.textContent = `${pct}%`;
    els.progressBar.style.width = `${pct}%`;
  }

  function buildSummary() {
    const snacks = state.snacks.size ? [...state.snacks].join(", ") : "Surprise me";
    const after = state.after.size ? [...state.after].join(", ") : "Decide later";
    return [
      "Movie Date: KING (Admit 2)",
      `When: ${state.dateLabel || "Let's decide"}`,
      `Showtime: ${state.time || "Flexible"}`,
      `Snacks: ${snacks}`,
      `Before/After: ${after}`,
    ].join("\n");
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

  initDateChips();
  render();
})();
