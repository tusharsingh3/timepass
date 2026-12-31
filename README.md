# KING — Movie Date Invite (`timepass`)

A crisp, zero-dependency, mobile-first static web app for sending a playful movie date invite. Pick your date, showtime, snacks, after-movie plan, and optional theatre note in 4 quick taps, then share via WhatsApp, copy the summary, download an RFC 5545 `.ics` calendar invite, or save a perforated 2× Retina PNG ticket.

## What You Can Do (User Features & Options)

- **Build Your Date Plan in 4 Taps:** Pick a date (upcoming Fri/Sat/Sun presets or a custom date), choose a showtime slot, select snacks (like popcorn or nachos), and pick an after-movie plan (or tap **"Surprise me"** / **"Straight home"**), plus an optional theatre note.
- **Customize the Invite for Anyone:** Open **"Customize this invite"** to set your own movie title, subtitle, admit label, recipient name, and sender name—creating a personalized shareable link with no coding needed.
- **Playful RSVP & Live Ticket Preview:** Watch your perforated movie ticket update live as you tap options, with a confetti celebration and a playful dodging "Maybe later" button.
- **Share or Save Anywhere:** Send directly via **WhatsApp**, copy the formatted plan summary, download a **`.ics` calendar invite**, or save a **high-res PNG ticket** to your phone.
- **Private by Design:** All your choices live inside the link's `#hash` fragment (never sent to a server), with automatic local draft saving.

## Features

- **Playful RSVP & Live Ticket:** Confetti celebration (delta-time, reduced-motion safe), smart dodging "Maybe later" button that never overlaps "Count me in", and a live perforated ticket preview.
- **Smart Chips & Toggle Consistency:** Chronological upcoming weekend presets (Fri/Sat/Sun), validated custom dates (rejecting past/invalid dates like `2026-02-31`), click-again deselection, and mutually exclusive **"Surprise me"** / **"Straight home"** chips.
- **Privacy-First URL State (`#hash`):** Selections and notes are serialized into the URL **hash fragment** (never sent to server/CDN logs or `Referer` headers), with read-only compatibility for legacy `?query` links and `localStorage` draft fallback.
- **Customizable Invite Generator:** Open **"Customize this invite"** to change the movie title, subtitle, admit label, recipient, and sender names — generating a reusable shareable link without editing code.
- **Calendar & PNG Exports:**
  - RFC 5545 compliant `.ics` download (`UID`, `DTSTAMP`, control-char stripping, delimiter escaping, 75-octet UTF-8 line folding, midnight rollover).
  - Crisp 2× Retina PNG ticket with dynamic height, word wrapping, and semicircular perforation notches.
- **Security & Accessibility:** Strict CSP, `Referrer-Policy: no-referrer`, zero `innerHTML` sinks, valid `<fieldset><legend>` nesting, `role="progressbar"` ARIA semantics, `:focus-visible` outlines, 16px inputs (no iOS auto-zoom), 44px touch targets, and full `prefers-reduced-motion` support.

## Local Preview

No build step or runtime dependencies are required:

```bash
# Python 3
python3 -m http.server 8080

# Or Node
npx serve .
```

Then open `http://localhost:8080`.

## URL Parameters (Hash Fragment)

State is stored after `#` (for example `#movie=DUNE&date=2026-12-25&time=Evening%20(5%E2%80%937%20PM)`). Legacy `?query` parameters are also accepted read-only and migrated to `#hash`.

| Parameter | Purpose | Example |
|---|---|---|
| `date` | Selected ISO date (`YYYY-MM-DD`, validated) | `2026-12-25` |
| `time` | Showtime slot label | `Evening (5–7 PM)` |
| `snacks` | Pipe-separated snack choices | `Salted popcorn\|Nachos` |
| `after` | Pipe-separated before/after choices | `Dinner\|Ice cream` |
| `note` | Optional theatre/note (max 80 chars, sanitized) | `PVR IMAX` |
| `movie` | Custom movie title (max 40 chars) | `INTERSTELLAR` |
| `subtitle` | Custom hero subtitle (max 100 chars) | `Don't let me leave, Murph.` |
| `admit` | Custom admit label (max 24 chars) | `Admit Two` |
| `to` | Optional recipient name (max 32 chars) | `Alex` |
| `from` | Optional sender name (max 32 chars) | `Sam` |

## Testing & Verification

Pure domain helpers live in [`lib/helpers.js`](lib/helpers.js) and work identically in both browser `<script>` tags (including `file://`) and Node.js.

```bash
# Syntax check
node --check lib/helpers.js && node --check app.js

# Unit tests (Node built-in test runner, zero deps)
node --test
```

GitHub Actions (`.github/workflows/ci.yml`) runs syntax checks, `node:test` unit tests, and Playwright mobile/a11y smoke checks (`tests/smoke.spec.js`).

## License

[MIT](LICENSE)
