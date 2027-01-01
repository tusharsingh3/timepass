(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.TimepassHelpers = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_CONFIG = Object.freeze({
    movie: "KING",
    subtitle: "Just you, me, and the big screen.",
    admit: "Admit Two",
    from: "",
    to: "",
  });

  const CONFIG_LIMITS = Object.freeze({
    movie: 40,
    subtitle: 100,
    admit: 24,
    from: 32,
    to: 32,
  });

  const NOTE_MAX_LENGTH = 80;
  const TIME_MAX_LENGTH = 40;
  const LIST_MAX_ITEMS = 12;
  const LIST_ITEM_MAX_LENGTH = 40;

  function sanitizeControlChars(str, allowNewlines) {
    const input = String(str == null ? "" : str);
    let out = "";
    for (let i = 0; i < input.length; i += 1) {
      const code = input.charCodeAt(i);
      if (allowNewlines && code === 10) {
        out += "\n";
        continue;
      }
      if (code === 13) continue; // always strip CR
      if (code < 32 || code === 127) continue;
      out += input[i];
    }
    return out;
  }

  function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const clean = (key) => {
      const val = sanitizeControlChars(src[key], false).trim().slice(0, CONFIG_LIMITS[key]);
      return val || DEFAULT_CONFIG[key];
    };
    return {
      movie: clean("movie"),
      subtitle: clean("subtitle"),
      admit: clean("admit"),
      from: clean("from"),
      to: clean("to"),
    };
  }

  function formatAdmitBadge(admitText) {
    const raw = String(admitText || DEFAULT_CONFIG.admit).trim();
    if (/^admit\s+two$/i.test(raw)) return "ADMIT 2";
    return raw.toUpperCase();
  }

  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseIsoDate(iso) {
    if (typeof iso !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const d = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (
      Number.isNaN(d.getTime()) ||
      d.getFullYear() !== year ||
      d.getMonth() + 1 !== month ||
      d.getDate() !== day
    ) {
      return null;
    }
    return d;
  }

  function startOfLocalDay(d) {
    const copy = new Date(d ? d.getTime() : Date.now());
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  function isPastDate(date, now) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return true;
    return startOfLocalDay(date).getTime() < startOfLocalDay(now).getTime();
  }

  function nextWeekday(targetDay, now) {
    const d = startOfLocalDay(now);
    const diff = (targetDay - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function formatShortDate(d) {
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function formatDateLabel(d) {
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function getWeekendPresets(now) {
    const today = startOfLocalDay(now);
    const todayIso = toIsoDate(today);
    const presets = [
      { dayName: "Friday", date: nextWeekday(5, today) },
      { dayName: "Saturday", date: nextWeekday(6, today) },
      { dayName: "Sunday", date: nextWeekday(0, today) },
    ];
    presets.sort((a, b) => a.date.getTime() - b.date.getTime());
    return presets.map((p) => {
      const iso = toIsoDate(p.date);
      return {
        label: p.dayName,
        sub: iso === todayIso ? "Today" : formatShortDate(p.date),
        date: p.date,
        iso,
        dateLabel: formatDateLabel(p.date),
      };
    });
  }

  function toggleExclusiveChoice(selectedSet, value, exclusiveValue) {
    const next = new Set(selectedSet);
    const adding = !next.has(value);
    if (adding) {
      if (value === exclusiveValue) {
        next.clear();
      } else {
        next.delete(exclusiveValue);
      }
      next.add(value);
    } else {
      next.delete(value);
    }
    return next;
  }

  function slugifyFilename(name) {
    const cleaned = String(name || "movie")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return cleaned || "movie";
  }

  function escapeIcsText(str) {
    const cleaned = sanitizeControlChars(str, true);
    return cleaned
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");
  }

  function utf8ByteLength(ch) {
    const code = ch.codePointAt(0);
    if (code <= 0x7f) return 1;
    if (code <= 0x7ff) return 2;
    if (code <= 0xffff) return 3;
    return 4;
  }

  function foldIcsLine(line) {
    const maxOctets = 75;
    let totalBytes = 0;
    for (const ch of line) {
      totalBytes += utf8ByteLength(ch);
      if (totalBytes > maxOctets) break;
    }
    if (totalBytes <= maxOctets) return line;

    const parts = [];
    let current = "";
    let currentBytes = 0;
    let isFirst = true;

    for (const ch of line) {
      const chBytes = utf8ByteLength(ch);
      const limit = isFirst ? maxOctets : maxOctets - 1; // account for leading space
      if (currentBytes + chBytes > limit && current.length > 0) {
        parts.push(isFirst ? current : ` ${current}`);
        current = ch;
        currentBytes = chBytes;
        isFirst = false;
      } else {
        current += ch;
        currentBytes += chBytes;
      }
    }
    if (current.length > 0) {
      parts.push(isFirst ? current : ` ${current}`);
    }
    return parts.join("\r\n");
  }

  function toIcsDateTime(d, hour) {
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 0, 0, 0);
    const pad = (n) => String(n).padStart(2, "0");
    return (
      `${target.getFullYear()}${pad(target.getMonth() + 1)}${pad(target.getDate())}` +
      `T${pad(target.getHours())}${pad(target.getMinutes())}00`
    );
  }

  function toIcsUtcTimestamp(d) {
    const target = d instanceof Date ? d : new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return (
      `${target.getUTCFullYear()}${pad(target.getUTCMonth() + 1)}${pad(target.getUTCDate())}` +
      `T${pad(target.getUTCHours())}${pad(target.getUTCMinutes())}${pad(target.getUTCSeconds())}Z`
    );
  }

  function generateUid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${crypto.randomUUID()}@timepass`;
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${Date.now()}-${hex}@timepass`;
    }
    const rand = Math.random().toString(36).slice(2, 12);
    return `${Date.now()}-${rand}@timepass`;
  }

  function buildSummary(state, rawConfig) {
    const config = normalizeConfig(rawConfig);
    const snacks = state.snacks && state.snacks.size ? [...state.snacks].join(", ") : "Surprise me";
    const after = state.after && state.after.size ? [...state.after].join(", ") : "Decide later";
    const note = sanitizeControlChars(state.note, false).trim().slice(0, NOTE_MAX_LENGTH);

    const lines = [`Movie Date: ${config.movie} (${config.admit})`];
    if (config.to || config.from) {
      const pair = [config.to ? `For ${config.to}` : "", config.from ? `from ${config.from}` : ""]
        .filter(Boolean)
        .join(" ");
      if (pair) lines.push(pair);
    }
    lines.push(`When: ${state.dateLabel || "Let's decide"}`);
    lines.push(`Showtime: ${state.time || "Flexible"}`);
    lines.push(`Snacks: ${snacks}`);
    lines.push(`Before/After: ${after}`);
    if (note) lines.push(`Note: ${note}`);
    return lines.join("\n");
  }

  function buildIcs(state, rawConfig, options) {
    const opts = options || {};
    const config = normalizeConfig(rawConfig);
    const dateObj = state.dateObj;
    if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) {
      return null;
    }

    let startHour = 17;
    if (state.time && state.time.startsWith("Afternoon")) startHour = 14;
    else if (state.time && state.time.startsWith("Night")) startHour = 20;

    const uid = opts.uid || generateUid();
    const dtstamp = toIcsUtcTimestamp(opts.now || new Date());
    const durationHours = typeof opts.durationHours === "number" ? opts.durationHours : 3;
    const summaryText = `Movie Date: ${config.movie}`;
    const descText = buildSummary(state, config);

    const rawLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Timepass Movie Date//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(uid)}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${toIcsDateTime(dateObj, startHour)}`,
      `DTEND:${toIcsDateTime(dateObj, startHour + durationHours)}`,
      `SUMMARY:${escapeIcsText(summaryText)}`,
      `DESCRIPTION:${escapeIcsText(descText)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ];

    return rawLines.map(foldIcsLine).join("\r\n") + "\r\n";
  }

  function encodeUrlState(state, rawConfig) {
    const params = new URLSearchParams();
    const config = normalizeConfig(rawConfig);

    if (config.movie !== DEFAULT_CONFIG.movie) params.set("movie", config.movie);
    if (config.subtitle !== DEFAULT_CONFIG.subtitle) params.set("subtitle", config.subtitle);
    if (config.admit !== DEFAULT_CONFIG.admit) params.set("admit", config.admit);
    if (config.from) params.set("from", config.from);
    if (config.to) params.set("to", config.to);

    if (state.dateObj instanceof Date && !Number.isNaN(state.dateObj.getTime())) {
      params.set("date", toIsoDate(state.dateObj));
    }
    if (state.time) params.set("time", state.time);
    if (state.snacks && state.snacks.size) params.set("snacks", [...state.snacks].join("|"));
    if (state.after && state.after.size) params.set("after", [...state.after].join("|"));

    const note = sanitizeControlChars(state.note, false).trim().slice(0, NOTE_MAX_LENGTH);
    if (note) params.set("note", note);

    return params.toString();
  }

  function parseParamsString(raw) {
    if (!raw || typeof raw !== "string") return new URLSearchParams();
    const trimmed = raw.replace(/^[?#]/, "").trim();
    if (!trimmed) return new URLSearchParams();
    return new URLSearchParams(trimmed);
  }

  function decodeUrlState(hashStr, searchStr) {
    const hashParams = parseParamsString(hashStr);
    const searchParams = parseParamsString(searchStr);

    const hasHashState = [...hashParams.keys()].some((k) =>
      ["date", "time", "snacks", "after", "note", "movie", "subtitle", "admit", "from", "to"].includes(k)
    );
    const params = hasHashState ? hashParams : searchParams;
    const source = hasHashState ? "hash" : [...searchParams.keys()].length > 0 ? "search" : "none";

    const config = normalizeConfig({
      movie: params.get("movie"),
      subtitle: params.get("subtitle"),
      admit: params.get("admit"),
      from: params.get("from"),
      to: params.get("to"),
    });

    const rawDate = params.get("date");
    const parsedDate = rawDate ? parseIsoDate(rawDate) : null;
    const time = sanitizeControlChars(params.get("time"), false).trim().slice(0, TIME_MAX_LENGTH);
    const snacks = params.get("snacks")
      ? params
          .get("snacks")
          .split("|")
          .map((s) => sanitizeControlChars(s, false).trim().slice(0, LIST_ITEM_MAX_LENGTH))
          .filter(Boolean)
          .slice(0, LIST_MAX_ITEMS)
      : [];
    const after = params.get("after")
      ? params
          .get("after")
          .split("|")
          .map((s) => sanitizeControlChars(s, false).trim().slice(0, LIST_ITEM_MAX_LENGTH))
          .filter(Boolean)
          .slice(0, LIST_MAX_ITEMS)
      : [];
    const note = sanitizeControlChars(params.get("note"), false).trim().slice(0, NOTE_MAX_LENGTH);

    const hasPlanState = Boolean(parsedDate || time || snacks.length || after.length || note);
    const hasCustomConfig =
      config.movie !== DEFAULT_CONFIG.movie ||
      config.subtitle !== DEFAULT_CONFIG.subtitle ||
      config.admit !== DEFAULT_CONFIG.admit ||
      Boolean(config.from || config.to);

    return {
      source,
      hasPlanState,
      hasCustomConfig,
      config,
      dateIso: parsedDate ? toIsoDate(parsedDate) : "",
      dateObj: parsedDate,
      invalidDate: Boolean(rawDate && !parsedDate),
      time,
      snacks,
      after,
      note,
    };
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const clean = sanitizeControlChars(text, false).trim();
    if (!clean) return [""];
    const words = clean.split(/\s+/);
    const lines = [];
    let current = "";

    const measure = (s) => (ctx && typeof ctx.measureText === "function" ? ctx.measureText(s).width : s.length * 10);

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (measure(word) <= maxWidth) {
          current = word;
        } else {
          // Break overly long unbroken token
          let chunk = "";
          for (const ch of word) {
            if (measure(chunk + ch) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  return {
    DEFAULT_CONFIG,
    CONFIG_LIMITS,
    NOTE_MAX_LENGTH,
    TIME_MAX_LENGTH,
    LIST_MAX_ITEMS,
    LIST_ITEM_MAX_LENGTH,
    sanitizeControlChars,
    normalizeConfig,
    formatAdmitBadge,
    toIsoDate,
    parseIsoDate,
    startOfLocalDay,
    isPastDate,
    nextWeekday,
    formatShortDate,
    formatDateLabel,
    getWeekendPresets,
    toggleExclusiveChoice,
    slugifyFilename,
    escapeIcsText,
    foldIcsLine,
    toIcsDateTime,
    toIcsUtcTimestamp,
    buildSummary,
    buildIcs,
    encodeUrlState,
    decodeUrlState,
    wrapCanvasText,
  };
});
