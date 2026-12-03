# Worldframe · Ranking Lab

A creative development tool for previewing a deterministic, portrait population ranking. The public site opens directly into the lab.

## Run locally

Requires Node.js 22.14+ (22.x or 24.x) and npm. Python 3 is only needed to regenerate or check the dataset.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/worldframe/](http://127.0.0.1:5173/worldframe/). Use Play to start; scrub to pause at a position. Restart returns to 1950 and keeps the previous play/pause state. The inspector sets the visible count and timeline duration.

## Verify and preview

```sh
npm run data:check
npm test
npm run build
npm run preview -- --port 4173 --strictPort
```

Open [http://127.0.0.1:4173/worldframe/](http://127.0.0.1:4173/worldframe/). In a second terminal, set `BROWSER_EXECUTABLE` to a local Chromium-compatible browser executable, then run `npm run test:browser`. Pass a different URL after `--` to test another preview or the published site.

For an isolated preview without hot reload, take a separate static snapshot:

```sh
npm run build -- --outDir .preview/ranking
npm run preview -- --outDir .preview/ranking --port 4191 --strictPort
```

Edits, HMR, and normal `dist` builds do not change this preview. Review a new build in a separate output directory and port if an older snapshot must remain available. Reloading a tab resets its playhead and settings. This single-lab setup has no live-update notices or per-tab auto-apply. Use separate Git worktrees and ports for independent source edits; a snapshot protects browser state, not the working tree.

## Deploy

Pages serves `dist` at [https://nagbharat92.github.io/worldframe/](https://nagbharat92.github.io/worldframe/). Vite builds with the `/worldframe/` base path. In GitHub, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The official Pages workflow runs on pushes to `main` and can be dispatched manually from **Actions → Deploy Worldframe to Pages → Run workflow** on `main`. Check both jobs and load the public URL; a successful build alone does not establish that it deployed.

See [Project Bible](PROJECT_BIBLE.md), [Design Bible](DESIGN_BIBLE.md), [Editorial Bible](EDITORIAL_BIBLE.md), and [Agent Guide](AGENT_GUIDE.md). The [data notes](data/README.md) give exact provenance, licensing and transformation details.
