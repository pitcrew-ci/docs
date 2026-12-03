# PitCrew docs

The docs site for PitCrew, at https://pitcrew-ci.dev. v0.1, not released yet.

The site uses Astro Starlight. It builds to static files in `dist/`.

## Build

1. Run `npm ci && npm run build`.
2. Run `npm run preview` to see the site.

The build fails on a broken internal link (plugin `starlight-links-validator`).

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
