// SPDX-License-Identifier: Apache-2.0
// Checks the WCAG 2 contrast of the text colour pairs of the brand skin.
// It reads the dark block (`:root {`) and the light block
// (`:root[data-theme='light'] {`) of src/styles/brand.css.
//
// Usage: node scripts/check-contrast.mjs [CSS_FILE]
// Exit code: 0 when each pair has its minimum ratio, 1 when a pair is below it,
// 2 when the script cannot read a colour.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file =
  process.argv[2] ??
  fileURLToPath(new URL("../src/styles/brand.css", import.meta.url));
const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// [label, foreground variable, background variable, minimum ratio]
// 4.5 is the WCAG AA minimum for text. 3 is the minimum for a graphic part.
const PAIRS = [
  ["text on bg", "--sl-color-text", "--sl-color-bg", 4.5],
  ["text on sidebar bg", "--sl-color-text", "--sl-color-bg-sidebar", 4.5],
  ["text on nav bg", "--sl-color-text", "--sl-color-bg-nav", 4.5],
  ["heading (white) on bg", "--sl-color-white", "--sl-color-bg", 4.5],
  ["gray-2 on bg", "--sl-color-gray-2", "--sl-color-bg", 4.5],
  ["gray-3 on bg (secondary text)", "--sl-color-gray-3", "--sl-color-bg", 4.5],
  ["gray-3 on sidebar bg (group label)", "--sl-color-gray-3", "--sl-color-bg-sidebar", 4.5],
  ["accent on bg", "--sl-color-accent", "--sl-color-bg", 4.5],
  ["text-accent on bg (accent link)", "--sl-color-text-accent", "--sl-color-bg", 4.5],
  ["text-accent on nav bg", "--sl-color-text-accent", "--sl-color-bg-nav", 4.5],
  ["text-invert on text-accent (button)", "--sl-color-text-invert", "--sl-color-text-accent", 4.5],
  ["accent-high on accent-low (badge)", "--sl-color-accent-high", "--sl-color-accent-low", 4.5],
  ["link on bg", "--pc-link", "--sl-color-bg", 4.5],
  ["link on sheet (table, aside)", "--pc-link", "--pc-sheet", 4.5],
  ["note title on note ground", "--sl-color-blue-high", "--sl-color-blue-low", 4.5],
  ["note text on note ground", "--sl-color-white", "--sl-color-blue-low", 4.5],
  ["caution title on caution ground", "--sl-color-orange-high", "--sl-color-orange-low", 4.5],
  ["caution text on caution ground", "--sl-color-white", "--sl-color-orange-low", 4.5],
  ["danger title on danger ground", "--sl-color-red-high", "--sl-color-red-low", 4.5],
  ["tip title on tip ground", "--sl-color-purple-high", "--sl-color-purple-low", 4.5],
  ["inline code on its ground", "--sl-color-white", "--sl-color-bg-inline-code", 4.5],
  ["code text on code bg", "--pc-code-ink", "--pc-code-bg", 4.5],
  ["code comment on code bg", "--pc-code-dim", "--pc-code-bg", 4.5],
  ["code key on code bg", "--pc-code-key", "--pc-code-bg", 4.5],
  ["code string on code bg", "--pc-code-str", "--pc-code-bg", 4.5],
  ["table head (paper on ink)", "--pc-paper", "--pc-ink", 4.5],
  ["ink on sheet", "--pc-ink", "--pc-sheet", 4.5],
  ["steel on paper", "--pc-steel", "--pc-paper", 4.5],
  ["steel on sheet", "--pc-steel", "--pc-sheet", 4.5],
  ["seal-text on paper", "--pc-seal-text", "--pc-paper", 4.5],
  ["seal-text on sheet", "--pc-seal-text", "--pc-sheet", 4.5],
  ["seal on paper (stripe, graphic part)", "--pc-seal", "--pc-paper", 3],
  ["seal on sheet (stripe, graphic part)", "--pc-seal", "--pc-sheet", 3],
  ["ink on paper (border, graphic part)", "--pc-ink", "--pc-paper", 3],
];

function block(selector) {
  // The first rule with exactly this selector.
  const re = new RegExp(
    "(^|})\\s*" + selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*{([^}]*)}",
  );
  const m = css.match(re);
  if (!m) {
    console.error(`check-contrast: no rule "${selector}" in ${file}`);
    process.exit(2);
  }
  const vars = new Map();
  for (const d of m[2].split(";")) {
    const i = d.indexOf(":");
    if (i < 0) continue;
    const name = d.slice(0, i).trim();
    if (name.startsWith("--")) vars.set(name, d.slice(i + 1).trim());
  }
  return vars;
}

function resolve(vars, name, depth = 0) {
  const v = vars.get(name);
  if (v === undefined || depth > 8) return undefined;
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return resolve(vars, ref[1], depth + 1);
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : undefined;
}

function luminance(hex) {
  const c = [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const dark = block(":root");
// The light block changes only some values. The other values come from the dark block.
const light = new Map([...dark, ...block(":root[data-theme='light']")]);

let failed = 0;
let unread = 0;
for (const [theme, vars] of [["dark", dark], ["light", light]]) {
  for (const [label, fgName, bgName, min] of PAIRS) {
    const fg = resolve(vars, fgName);
    const bg = resolve(vars, bgName);
    if (!fg || !bg) {
      unread++;
      console.log(`ERROR ${theme.padEnd(5)} ${label}: no hex value for ${!fg ? fgName : bgName}`);
      continue;
    }
    // Truncate to 2 decimals. A value below the minimum must not round up to it.
    const r = Math.floor(ratio(fg, bg) * 100) / 100;
    const ok = r >= min;
    if (!ok) failed++;
    console.log(
      `${ok ? "PASS " : "FAIL "} ${theme.padEnd(5)} ${r.toFixed(2).padStart(5)}:1 (min ${min}) ${label}: ${fg} on ${bg}`,
    );
  }
}

if (unread) {
  console.log(`check-contrast: ${unread} pair(s) not read`);
  process.exit(2);
}
if (failed) {
  console.log(`check-contrast: FAIL, ${failed} pair(s) below the minimum`);
  process.exit(1);
}
console.log("check-contrast: PASS");
