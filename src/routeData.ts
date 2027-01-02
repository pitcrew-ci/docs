// SPDX-License-Identifier: Apache-2.0
// Changes to the head of a page that Starlight cannot do from the front matter.
import { defineRouteMiddleware } from "@astrojs/starlight/route-data";

// Pages that a search engine must not show: the error page, and a page with no measured data.
const NO_INDEX = new Set(["404", "benchmarks/side-by-side"]);

export const onRequest = defineRouteMiddleware((context) => {
  const { entry, head } = context.locals.starlightRoute;
  if (entry.id === "index" || entry.id === "") {
    const type = head.find((h) => h.attrs?.property === "og:type");
    if (type?.attrs) type.attrs.content = "website";
  }
  if (NO_INDEX.has(entry.id)) head.push({ tag: "meta", attrs: { name: "robots", content: "noindex" } });
});
