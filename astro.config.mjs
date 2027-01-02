// SPDX-License-Identifier: Apache-2.0
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import sitemap from "@astrojs/sitemap";
import starlightLinksValidator from "starlight-links-validator";
import { pageDates } from "./scripts/page-dates.mjs";

const dates = pageDates("src/content/docs");
// This page has no measured data yet. src/routeData.ts sets noindex on it.
const noData = "https://pitcrew-ci.dev/benchmarks/side-by-side/";

// The code theme of the brand. One dark theme serves the light and the dark
// page theme. The ground comes from --pc-code-bg in src/styles/brand.css.
// The hex values here are copies of the --pc-code-* values in that file.
// scripts/check-contrast.mjs reads only brand.css. Change the two places together.
const codeTheme = {
  name: "witness-mark",
  type: "dark",
  colors: {
    "editor.background": "#17191C",
    "editor.foreground": "#ECE8DE",
  },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#9AA0A6" } },
    {
      scope: [
        "keyword",
        "storage",
        "entity.name.tag",
        "entity.name.function",
        "support.function",
        "support.type.property-name",
        "variable.other.env",
      ],
      settings: { foreground: "#FF8A66" },
    },
    {
      scope: ["string", "constant", "markup.inline.raw", "markup.raw"],
      settings: { foreground: "#A9C4FA" },
    },
  ],
};

export default defineConfig({
  site: "https://pitcrew-ci.dev",
  integrations: [
    sitemap({
      filter: (page) => page !== noData,
      serialize(item) {
        const date = dates.get(new URL(item.url).pathname);
        if (date) item.lastmod = date;
        return item;
      },
    }),
    starlight({
      title: "PitCrew",
      description:
        "PitCrew makes CI jobs faster and measures the result. It works in any CI system and in a shell.",
      favicon: "/favicon.svg",
      logo: {
        light: "./src/assets/logo-small.svg",
        dark: "./src/assets/logo-small-dark.svg",
        replacesTitle: true,
      },
      customCss: ["./src/styles/brand.css"],
      routeMiddleware: "./src/routeData.ts",
      components: { Footer: "./src/components/Footer.astro" },
      head: [
        { tag: "meta", attrs: { property: "og:image", content: "https://pitcrew-ci.dev/og.png" } },
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
        {
          tag: "meta",
          attrs: { property: "og:image:alt", content: "PitCrew: faster CI jobs in any CI system or shell" },
        },
        { tag: "meta", attrs: { name: "author", content: "Yurii Serhiichuk" } },
        { tag: "meta", attrs: { name: "twitter:creator", content: "@xSAVIKx" } },
        { tag: "link", attrs: { rel: "icon", href: "/favicon.ico", sizes: "48x48" } },
        { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
      ],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/pitcrew-ci" }],
      expressiveCode: {
        themes: [codeTheme],
        useStarlightUiThemeColors: false,
        styleOverrides: {
          borderRadius: "0",
          borderWidth: "1.5px",
          borderColor: "var(--pc-ink)",
          codeBackground: "var(--pc-code-bg)",
          codeFontFamily: "var(--__sl-font-mono)",
          uiFontFamily: "var(--__sl-font-mono)",
          frames: {
            shadowColor: "transparent",
            editorTabBarBackground: "var(--pc-code-bg)",
            editorActiveTabBackground: "var(--pc-code-bg)",
            editorActiveTabIndicatorTopColor: "transparent",
            editorActiveTabIndicatorBottomColor: "#5E646B",
            editorTabBarBorderBottomColor: "#343A40",
            terminalBackground: "var(--pc-code-bg)",
            terminalTitlebarBackground: "var(--pc-code-bg)",
            terminalTitlebarBorderBottomColor: "#343A40",
          },
        },
      },
      plugins: [starlightLinksValidator()],
      sidebar: [
        {
          label: "Start",
          items: [
            { label: "Install", slug: "start/install" },
            { label: "GitHub Action", slug: "start/action" },
            { label: "Other CI systems", slug: "start/other-ci" },
            { label: "macOS", slug: "start/macos" },
          ],
        },
        {
          label: "Commands",
          items: [
            { label: "pit undercut", slug: "commands/undercut" },
            { label: "pit telemetry", slug: "commands/telemetry" },
            { label: "pit garage", slug: "commands/garage" },
            { label: "pit sectors", slug: "commands/sectors" },
            { label: "pit laps", slug: "commands/laps" },
            { label: "pit garage pg-template", slug: "commands/garage-pg-template" },
            { label: "pit summary and export", slug: "commands/export" },
            { label: "pit stewards", slug: "commands/stewards" },
          ],
        },
        {
          label: "Recipes",
          items: [
            { label: "Overview", slug: "recipes" },
            { label: "Python coverage", slug: "recipes/coverage-sysmon" },
            { label: "pip without compile", slug: "recipes/pip-no-compile" },
            { label: "Health start interval", slug: "recipes/health-start-interval" },
            { label: "Seccomp no-sync", slug: "recipes/seccomp-no-sync" },
            { label: "Stable times and prepull", slug: "recipes/stable-mtime-prepull" },
            { label: "Native arm and cache mounts", slug: "recipes/native-arm-cache-mounts" },
            { label: "Service containers in a step", slug: "recipes/service-containers-in-step" },
            { label: "Node install", slug: "recipes/node-install" },
            { label: "Template database for pytest", slug: "recipes/pg-template" },
            { label: "TypeScript 7 type check", slug: "recipes/typescript-7-tsc" },
            { label: "Jest workers", slug: "recipes/jest-max-workers" },
            { label: "Redis or Valkey with AOF", slug: "recipes/redis-aof" },
          ],
        },
        { label: "Safety", slug: "safety" },
        { label: "Results", slug: "results" },
        {
          label: "Benchmarks",
          items: [
            { label: "Overview", slug: "benchmarks" },
            { label: "Campaign 2026-12-pit-0.4.4-u26", slug: "benchmarks/campaign" },
            { label: "Method", slug: "benchmarks/method" },
            { label: "Services", slug: "benchmarks/services" },
            { label: "Docker", slug: "benchmarks/docker" },
            { label: "Toolchains", slug: "benchmarks/toolchains" },
            { label: "Real-world", slug: "benchmarks/real-world" },
            { label: "Limits", slug: "benchmarks/limits" },
            { label: "Runners", slug: "benchmarks/runners" },
            { label: "Runner index", slug: "benchmarks/runner-index" },
            { label: "macOS runners", slug: "benchmarks/macos" },
          ],
        },
        { label: "Attribute reference", slug: "reference/attributes" },
        { label: "Credits", slug: "credits" },
        { label: "About", slug: "about" },
      ],
    }),
  ],
});
