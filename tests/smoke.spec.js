"use strict";

// Minimal Playwright smoke test script (run in CI after installing playwright).
// Usage: node tests/smoke.spec.js
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.join(rootDir, rel);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

(async () => {
  const { chromium } = require("playwright");
  const { server, url } = await startServer(path.resolve(__dirname, ".."));
  const browser = await chromium.launch();

  try {
    for (const viewport of [
      { width: 320, height: 700 },
      { width: 375, height: 812 },
    ]) {
      const context = await browser.newContext({ viewport, bypassCSP: true });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });

      await page.goto(url, { waitUntil: "networkidle" });

      // Complete all 4 questions
      await page.locator("#date-chips .chip").first().click();
      await page.locator("#time-chips .chip").nth(1).click();
      await page.locator("#snack-chips .chip", { hasText: "Salted popcorn" }).click();
      await page.locator("#snack-chips .chip", { hasText: "Surprise me" }).click();
      await page.locator("#after-chips .chip", { hasText: "Dinner" }).click();

      const progressVal = await page.locator("#progress-wrap").getAttribute("aria-valuenow");
      assert.equal(progressVal, "4");
      assert.equal(await page.locator("#ticket-snacks").textContent(), "Surprise me");

      // Let CSS chip transitions settle before contrast check
      await page.waitForTimeout(300);

      // Check zero horizontal overflow
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      assert.equal(overflow, false, `Horizontal overflow at ${viewport.width}px`);

      // Optional axe-core check if available
      try {
        const axe = require("axe-core");
        await page.addScriptTag({ content: axe.source });
        const results = await page.evaluate(() => window.axe.run());
        assert.equal(
          results.violations.length,
          0,
          `Axe violations: ${results.violations.map((v) => v.id).join(", ")}`
        );
      } catch (err) {
        if (err && err.code !== "MODULE_NOT_FOUND") throw err;
      }

      assert.deepEqual(errors, [], `Console/page errors at ${viewport.width}px: ${errors.join("; ")}`);
      await context.close();
    }
    console.log("Playwright smoke test passed.");
  } finally {
    await browser.close();
    server.close();
  }
})();
