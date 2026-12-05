// SPDX-License-Identifier: Apache-2.0
// Checks that no page is wider than the window, in the light and the dark theme.
// It loads each page from the preview server at each width. It fails when
// document.documentElement.scrollWidth is larger than window.innerWidth.
// It also saves screenshots of the home page.
//
// Before you run it:
//   1. Run `npm run build`.
//   2. Run `npm run preview` in a second shell.
//   3. Make sure that the package `playwright-core` and a Chromium of Playwright
//      are installed. `playwright-core` is not in package.json.
//
// Usage: node scripts/check-overflow.mjs
// Variables:
//   BASE_URL   the preview server, default http://127.0.0.1:4321
//   SHOT_DIR   the folder for the screenshots, default: a new temporary folder
// Exit code: 0 for no overflow, 1 for an overflow or a page error, 2 when a tool is missing.

import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE_URL = (process.env.BASE_URL ?? "http://127.0.0.1:4321").replace(/\/$/, "");
const PAGES = ["/", "/start/other-ci/", "/benchmarks/"];
const WIDTHS = [360, 390, 1280, 1440];
const THEMES = ["light", "dark"];
const SHOT_WIDTHS = [390, 1280];

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {
  console.error("check-overflow: the package playwright-core is not installed");
  process.exit(2);
}

const shotDir = process.env.SHOT_DIR ?? mkdtempSync(join(tmpdir(), "pitcrew-overflow-"));
mkdirSync(shotDir, { recursive: true });

let browser;
try {
  browser = await chromium.launch();
} catch (err) {
  console.error(`check-overflow: cannot start Chromium: ${err.message.split("\n")[0]}`);
  process.exit(2);
}

let failed = 0;
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: theme,
    });
    const page = await context.newPage();
    for (const path of PAGES) {
      const name = `${theme.padEnd(5)} ${String(width).padStart(4)} px ${path}`;
      try {
        const response = await page.goto(BASE_URL + path, { waitUntil: "load" });
        if (!response || !response.ok()) {
          throw new Error(`HTTP status ${response ? response.status() : "none"}`);
        }
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          theme: document.documentElement.dataset.theme,
        }));
        if (m.theme !== theme) throw new Error(`the page theme is "${m.theme}"`);
        const ok = m.scrollWidth <= m.innerWidth;
        if (!ok) failed++;
        console.log(`${ok ? "PASS" : "FAIL"} ${name} scrollWidth ${m.scrollWidth}, innerWidth ${m.innerWidth}`);
        if (path === "/" && SHOT_WIDTHS.includes(width)) {
          const file = join(shotDir, `home-${width}-${theme}.png`);
          await page.screenshot({ path: file, fullPage: true });
          console.log(`     screenshot ${file}`);
        }
      } catch (err) {
        failed++;
        console.log(`FAIL ${name} ${err.message.split("\n")[0]}`);
      }
    }
    await context.close();
  }
}
await browser.close();

if (failed) {
  console.log(`check-overflow: FAIL, ${failed} check(s)`);
  process.exit(1);
}
console.log("check-overflow: PASS");
