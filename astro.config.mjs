// SPDX-License-Identifier: Apache-2.0
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLinksValidator from "starlight-links-validator";

export default defineConfig({
  site: "https://pitcrew-ci.dev",
  integrations: [
    starlight({
      title: "PitCrew",
      description: "PitCrew is a CI speed toolkit. v0.1, not released yet.",
      favicon: "/favicon.svg",
      plugins: [starlightLinksValidator()],
      sidebar: [
        {
          label: "Start",
          items: [
            { label: "Install", slug: "start/install" },
            { label: "GitHub Action", slug: "start/action" },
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
          ],
        },
        { label: "Safety", slug: "safety" },
        { label: "Results", slug: "results" },
        {
          label: "Benchmarks",
          items: [
            { label: "Overview", slug: "benchmarks" },
            { label: "Campaign 2026-12-pit-0.3.1", slug: "benchmarks/campaign" },
            { label: "Method", slug: "benchmarks/method" },
            { label: "Services", slug: "benchmarks/services" },
            { label: "Docker", slug: "benchmarks/docker" },
            { label: "Toolchains", slug: "benchmarks/toolchains" },
            { label: "Real-world", slug: "benchmarks/real-world" },
            { label: "Limits", slug: "benchmarks/limits" },
            { label: "Runners", slug: "benchmarks/runners" },
            { label: "macOS runners", slug: "benchmarks/macos" },
          ],
        },
        { label: "Attribute reference", slug: "reference/attributes" },
        { label: "Credits", slug: "credits" },
      ],
    }),
  ],
});
