# Worldframe · Ranking Lab

A creative development tool for authoring and versioning deterministic visual stories. Worldframe opens at the Templates library; Creative Labs → Ranking opens the existing 1080 × 1920 portrait authoring lab.

In V0.8.1, the Ranking Lab derives Instagram Reels and YouTube Shorts by default. Open **Artboards** to enable TikTok, Instagram Feed, X, or the original master. Compare with **Clean artwork**, **Safe zones**, or **Platform interface**; the phone button opens the selected variation using the same playhead. See [adaptive composition](docs/adaptive-composition.md) for sources and validation coverage.

## Run locally

Requires Node.js 22.14+ (22.x or 24.x) and npm. Python 3 is only needed to regenerate or check the dataset.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/worldframe/](http://127.0.0.1:5173/worldframe/).

In Templates, create or import a draft, open it in Ranking Lab, and save edits from the inspector. Approval stores an immutable version locally. Open an approved version to preview it or create a draft revision. JSON export is the backup and interchange format; it does not commit anything to Git. See the [template format and full example](docs/template-format.md).

Open **Creative Labs → Brand Lab** to explore the twelve starting palettes, compare type and sticker treatments, or review the nine-cover collection. Additional settings are collapsed and asset actions are in the overflow menu. Changes to a brand asset are local drafts until you save or explicitly approve a version. JSON export moves an individual asset, not the data fixture, cover arrangement, or canvas state. Ranking Lab's brand preview is opt-in and does not change its saved template. See the [Brand Bible](BRAND_BIBLE.md). Run `npm run test:brand` against a running preview to exercise Brand Lab.

- **Canvas:** Scroll or hold Space and drag to pan. Arrow keys pan when the canvas is focused. Pinch on supported trackpads or use Ctrl/⌘ + scroll for cursor-centered zoom. Select the artboard on the canvas or in the inspector.
- **Viewport:** The bottom-center toolbar zooms around the canvas center, fits the selected or all artboards clear of the toolbar, and resets to the opening camera. Showing or hiding the inspector keeps the camera center and zoom.
- **Playback:** The inspector keeps playback, the current year, and elapsed and total time visible above its tabs. Use Play to start and scrub to pause at a position. Restart returns to 1950 and keeps the previous play/pause state. Loop playback is off by default. On narrow screens the inspector starts collapsed and generally docks below the canvas; short landscape windows dock it beside the canvas.
- **Authoring:** In Layout, reorder or select a storytelling component and edit its layout. Style shows shared tokens and the selected component's appearance. Use Data to edit episode copy and check the sources. Motion has episode timing, ranking transitions, component entrances and exits, and row stagger. **Reset motion** changes only those settings.
- **Saved settings:** Creative settings, episode text, and loop mode are saved in this browser for this site. **Reset to defaults** at the bottom restores them after confirmation. The camera stays in place and the episode timestamp is retained where it fits.
- **Brand identity:** The brand starts hidden. Enable it from the Layout component list or from Style when Brand identity is selected. Style shows only the controls that affect the current brand treatment.
- **Reset one slider:** Double-click its knob or focus the slider and press Enter. The playhead returns to the first year and pauses, just like scrubbing to the start.

## Verify and preview

```sh
npm run data:check
npm test
npm run build
npm run preview -- --port 4173 --strictPort
```

Open [http://127.0.0.1:4173/worldframe/](http://127.0.0.1:4173/worldframe/). In a second terminal, set `BROWSER_EXECUTABLE` to a local Chromium-compatible browser executable, then run `npm run test:browser` for Ranking Lab and `npm run test:studio` for Template Studio. Pass a different URL after `--` to either test another preview or the published site.

Run `npm run test:platform` for platform authoring and mobile playback. Set `PLATFORM_SCREENSHOTS` to a local output directory to capture the tested modes, collision examples and manually fitted fixture.

Run `npm run test:adaptive` to exercise the five destinations, shared master changes, synchronized playback, approved-brand fixture and failed-fit path. It also supports `PLATFORM_SCREENSHOTS`.

For an isolated preview without hot reload, take a separate static snapshot:

```sh
npm run build -- --outDir .preview/ranking
npm run preview -- --outDir .preview/ranking --port 4191 --strictPort
```

Edits, HMR, and normal `dist` builds do not change this preview. Review a new build in a separate output directory and port if an older snapshot must remain available. Reloading a tab restores saved settings but resets the camera and playhead. Local previews and GitHub Pages use separate browser storage. This single-lab setup has no live-update notices or per-tab auto-apply. Use separate Git worktrees and ports for independent source edits; a snapshot protects browser state, not the working tree.

## Deploy

Pages serves `dist` at [https://nagbharat92.github.io/worldframe/](https://nagbharat92.github.io/worldframe/). Vite builds with the `/worldframe/` base path. In GitHub, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The official Pages workflow runs on pushes to `main` and can be dispatched manually from **Actions → Deploy Worldframe to Pages → Run workflow** on `main`. Check both jobs and load the public URL; a successful build alone does not establish that it deployed.

See [Project Bible](PROJECT_BIBLE.md), [Design Bible](DESIGN_BIBLE.md), [Editorial Bible](EDITORIAL_BIBLE.md), and [Agent Guide](AGENT_GUIDE.md). The [data notes](data/README.md) give exact provenance, licensing and transformation details.
The [flag asset notes](public/flags/README.md) document the pinned, MIT-licensed `country-flag-icons` files and entity-code coverage.
