<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/brand/banner-dark.svg">
  <img src=".github/brand/banner.svg" alt="PitCrew docs" width="100%">
</picture>

# PitCrew docs

The docs site for PitCrew, at https://pitcrew-ci.dev.
PitCrew makes CI jobs faster in any CI system or shell, and measures the result.

The site uses Astro Starlight. It builds to static files in `dist/`.

## Build

1. Run `npm ci && npm run build`.
2. Run `npm run preview` to see the site.

The build fails on a broken internal link (plugin `starlight-links-validator`).

## Brand

The site uses the PitCrew brand "Witness Mark". The source of the logo, the palette, the icons and the fonts is the
[brand kit](https://github.com/pitcrew-ci/.github/tree/main/brand). This repository holds copies.

- `src/styles/brand.css` has the colours, the fonts and the Starlight rules.
- `src/fonts/` has the fonts as WOFF2 subsets, with the licence texts (SIL Open Font License 1.1). The site makes no request to a font service.
- `node scripts/check-contrast.mjs` checks the WCAG AA contrast of the colour pairs in `brand.css`.
- `node scripts/check-overflow.mjs` checks that no page is wider than the window. It needs `npm run preview` and the package `playwright-core`.

## Deploy

Cloudflare Workers Builds builds and deploys the `main` branch. It makes a preview for each branch.

- Build command: `npm ci && npm run build`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` serves `dist/` as Workers static assets. The worker name is `pitcrew-docs`.

## Credits

- libeatmydata by Stewart Smith
- nosync by Mikolaj Izdebski
- OpenTelemetry
- Astro Starlight

## License

Apache-2.0. See `LICENSE`.
