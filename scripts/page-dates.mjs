// SPDX-License-Identifier: Apache-2.0
// Map from the URL path of a page to the `lastUpdated` date in its front matter.
import { readdirSync, readFileSync } from "node:fs";

export function pageDates(root) {
  const dates = new Map();
  for (const name of readdirSync(root, { recursive: true })) {
    if (!/\.mdx?$/.test(name)) continue;
    const date = /^---\n[\s\S]*?^lastUpdated: (\d{4}-\d\d-\d\d)$[\s\S]*?^---$/m.exec(readFileSync(`${root}/${name}`, "utf8"))?.[1];
    if (!date) continue;
    const slug = name.replace(/\.mdx?$/, "").replace(/(^|\/)index$/, "");
    dates.set(slug ? `/${slug}/` : "/", date);
  }
  return dates;
}
