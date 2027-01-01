"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../lib/helpers.js");

describe("Date parsing, validation & weekend presets", () => {
  it("parses valid ISO dates", () => {
    const d = H.parseIsoDate("2026-12-25");
    assert.ok(d instanceof Date);
    assert.equal(d.getFullYear(), 2026);
    assert.equal(d.getMonth() + 1, 12);
    assert.equal(d.getDate(), 25);
  });

  it("rejects impossible calendar dates instead of silently rolling over", () => {
    assert.equal(H.parseIsoDate("2026-02-31"), null);
    assert.equal(H.parseIsoDate("2026-02-29"), null); // 2026 is not leap year
    assert.equal(H.parseIsoDate("2026-99-99"), null);
    assert.equal(H.parseIsoDate("not-a-date"), null);
    assert.equal(H.parseIsoDate(""), null);
  });

  it("accepts Feb 29 on leap years", () => {
    const d = H.parseIsoDate("2028-02-29");
    assert.ok(d instanceof Date);
    assert.equal(H.toIsoDate(d), "2028-02-29");
  });

  it("detects past dates relative to local day", () => {
    const now = new Date(2026, 11, 20, 15, 30, 0);
    assert.equal(H.isPastDate(new Date(2026, 11, 19), now), true);
    assert.equal(H.isPastDate(new Date(2026, 11, 20), now), false);
    assert.equal(H.isPastDate(new Date(2026, 11, 21), now), false);
  });

  it("orders weekend presets chronologically when today is Saturday", () => {
    const saturday = new Date(2026, 11, 19, 10, 0, 0); // Sat Dec 19, 2026
    const presets = H.getWeekendPresets(saturday);
    assert.deepEqual(
      presets.map((p) => p.label),
      ["Saturday", "Sunday", "Friday"]
    );
    assert.equal(presets[0].sub, "Today");
    assert.ok(presets[0].date.getTime() < presets[1].date.getTime());
    assert.ok(presets[1].date.getTime() < presets[2].date.getTime());
  });
});

describe("Mutually exclusive smart chips", () => {
  it("clears specific snacks when selecting Surprise me", () => {
    const initial = new Set(["Salted popcorn", "Nachos"]);
    const next = H.toggleExclusiveChoice(initial, "Surprise me", "Surprise me");
    assert.deepEqual([...next], ["Surprise me"]);
  });

  it("clears Surprise me when selecting a specific snack", () => {
    const initial = new Set(["Surprise me"]);
    const next = H.toggleExclusiveChoice(initial, "Caramel popcorn", "Surprise me");
    assert.deepEqual([...next], ["Caramel popcorn"]);
  });

  it("toggles off an already selected chip", () => {
    const initial = new Set(["Straight home"]);
    const next = H.toggleExclusiveChoice(initial, "Straight home", "Straight home");
    assert.equal(next.size, 0);
  });
});

describe("RFC 5545 .ics generation, escaping & folding", () => {
  it("returns null when no date is selected", () => {
    const ics = H.buildIcs({ dateObj: null, snacks: new Set(), after: new Set(), note: "" });
    assert.equal(ics, null);
  });

  it("escapes delimiters, strips CR injection, adds UID/DTSTAMP, and ends with CRLF", () => {
    const ics = H.buildIcs(
      {
        dateObj: new Date(2026, 11, 25),
        dateLabel: "Fri, 25 Dec",
        time: "Night (8–10 PM)",
        snacks: new Set(["Salted popcorn", "Nachos"]),
        after: new Set(["Dinner", "Ice cream"]),
        note: "Row F; seat 4, 5\rLOCATION:Evil\\Injected",
      },
      { movie: "KING" },
      { uid: "test-uid@timepass", now: new Date("2026-12-20T12:00:00Z") }
    );

    assert.ok(ics.endsWith("\r\n"));
    assert.match(ics, /UID:test-uid@timepass\r\n/);
    assert.match(ics, /DTSTAMP:20261220T120000Z\r\n/);
    assert.match(ics, /DTSTART:20261225T200000\r\n/);
    assert.match(ics, /DTEND:20261225T230000\r\n/);
    assert.ok(!ics.includes("\rLOCATION:Evil"));
    assert.ok(ics.includes("\\\\Injected"));
    assert.ok(ics.includes("\\;"));
    assert.ok(ics.includes("\\,"));
  });

  it("handles midnight rollover when DTEND exceeds hour 24", () => {
    const rolled = H.toIcsDateTime(new Date(2026, 11, 31), 25);
    assert.equal(rolled, "20270101T010000");
  });

  it("folds lines longer than 75 UTF-8 octets without splitting code points", () => {
    const longLine = "DESCRIPTION:" + "Popcorn🍿".repeat(20);
    const folded = H.foldIcsLine(longLine);
    const segments = folded.split("\r\n");
    assert.ok(segments.length > 1);
    for (const seg of segments) {
      assert.ok(Buffer.byteLength(seg, "utf8") <= 75);
    }
    assert.ok(segments[1].startsWith(" "));
  });
});

describe("URL hash state codec & config normalization", () => {
  it("encodes and decodes plan state + custom config from #hash", () => {
    const state = {
      dateObj: new Date(2026, 11, 25),
      time: "Evening (5–7 PM)",
      snacks: new Set(["Salted popcorn", "Cold drink"]),
      after: new Set(["Dinner"]),
      note: "PVR IMAX",
    };
    const config = {
      movie: "Interstellar",
      subtitle: "Mankind was born on Earth.",
      admit: "Admit 2",
      from: "Sam",
      to: "Alex",
    };

    const encoded = H.encodeUrlState(state, config);
    const decoded = H.decodeUrlState(`#${encoded}`, "");

    assert.equal(decoded.source, "hash");
    assert.equal(decoded.hasPlanState, true);
    assert.equal(decoded.hasCustomConfig, true);
    assert.equal(decoded.dateIso, "2026-12-25");
    assert.equal(decoded.time, "Evening (5–7 PM)");
    assert.deepEqual(decoded.snacks, ["Salted popcorn", "Cold drink"]);
    assert.deepEqual(decoded.after, ["Dinner"]);
    assert.equal(decoded.note, "PVR IMAX");
    assert.equal(decoded.config.movie, "Interstellar");
    assert.equal(decoded.config.from, "Sam");
    assert.equal(decoded.config.to, "Alex");
  });

  it("falls back read-only to legacy ?query links and flags invalid dates", () => {
    const decoded = H.decodeUrlState("", "?date=2026-02-31&note=Hi%0DFake");
    assert.equal(decoded.source, "search");
    assert.equal(decoded.dateObj, null);
    assert.equal(decoded.invalidDate, true);
    assert.equal(decoded.note, "HiFake");
  });

  it("enforces config length limits and safe defaults", () => {
    const cfg = H.normalizeConfig({ movie: "A".repeat(120), subtitle: "   " });
    assert.equal(cfg.movie.length, H.CONFIG_LIMITS.movie);
    assert.equal(cfg.subtitle, H.DEFAULT_CONFIG.subtitle);
  });

  it("bounds time, snacks, and after fields when decoding URL state", () => {
    const longTime = "T".repeat(100);
    const manySnacks = Array.from({ length: 30 }, (_, i) => `snack-${i}-${"x".repeat(50)}`).join("|");
    const manyAfter = Array.from({ length: 30 }, (_, i) => `after-${i}-${"y".repeat(50)}`).join("|");
    const decoded = H.decodeUrlState(
      `#time=${encodeURIComponent(longTime)}&snacks=${encodeURIComponent(manySnacks)}&after=${encodeURIComponent(manyAfter)}`,
      ""
    );
    assert.equal(decoded.time.length, H.TIME_MAX_LENGTH);
    assert.equal(decoded.snacks.length, H.LIST_MAX_ITEMS);
    assert.ok(decoded.snacks.every((s) => s.length <= H.LIST_ITEM_MAX_LENGTH));
    assert.equal(decoded.after.length, H.LIST_MAX_ITEMS);
    assert.ok(decoded.after.every((s) => s.length <= H.LIST_ITEM_MAX_LENGTH));
  });
});

describe("Summary & filename helpers", () => {
  it("builds dynamic summary using custom movie and names", () => {
    const summary = H.buildSummary(
      {
        dateLabel: "Fri, 25 Dec",
        time: "Evening (5–7 PM)",
        snacks: new Set(["Nachos"]),
        after: new Set(["Coffee"]),
        note: "Meet at lobby",
      },
      { movie: "Dune: Part Two", admit: "Admit Two", from: "Sam", to: "Alex" }
    );
    assert.ok(summary.includes("Movie Date: Dune: Part Two (Admit Two)"));
    assert.ok(summary.includes("For Alex from Sam"));
    assert.ok(summary.includes("Note: Meet at lobby"));
  });

  it("slugifies filenames safely", () => {
    assert.equal(H.slugifyFilename("KING: Part 2!"), "king-part-2");
    assert.equal(H.slugifyFilename("   "), "movie");
  });
});
