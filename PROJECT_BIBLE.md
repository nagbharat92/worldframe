# Project Bible

## Vision

Worldframe is a web-native platform for telling interactive, animated stories from verified public datasets. **Human-designed creative systems. Agent-produced content.** The human creative director approves reusable visual components, motion and story templates. Production agents will use those assets to make individual episodes, not invent new creative rules.

The long-term workflow is research → data validation → creative composition → playback → audio → recording → quality assurance → publishing → performance analysis. A public website will allow viewers to explore finished stories. Charts, geographic stories, timelines, comparisons and simulations are possible formats, not V0.1 deliverables.

## Architecture and decisions

| Layer | V0.1 responsibility |
|---|---|
| Dataset | Pinned CSV and metadata under `data/source/`; a reproducible JSON transform in `public/data/`; typed validation and loading in `src/datasets/`. |
| Component | `src/components/ranking/` computes a ranked frame and renders SVG bars and labels. |
| Template | `population-ranking@0.1.0` owns the 9:16 arrangement, fixed population scale, year and source placement. It accepts props and has no inspector, playback state or wall clock. |
| Episode | `src/episodes/population-history.ts` identifies the dataset and template version and sets title, attribution and initial playback/visibility settings. |
| Publication | `.github/workflows/pages.yml` publishes the static lab on GitHub Pages. There is no general publishing engine. |

Use React, TypeScript, Vite, HTML, CSS and SVG. Reproduce a frame from the pinned dataset revision, template version, episode configuration and normalized playhead. The lab converts elapsed time into a playhead; ranks and motion never depend on earlier frames. Browser font rendering can differ across platforms; deterministic frame values are not a promise of pixel-identical rendering across browsers.

## Milestones and current implementation

1. **V0.1 foundation:** one Ranking Lab, one real dataset, one reusable renderer and template, a shared timeline, source documentation, regression tests and a static Pages workflow.
2. **Proposed next pass:** creative director reviews rank crossings, labels and pacing against a handful of fixed historical frames before approving a reusable ranking template.
3. **Later, not scheduled:** additional story formats, editorial automation, recording and publishing. Do not design infrastructure for these until requirements justify it.

No final visual identity or motion language is approved. No accounts, database, authentication, recording, social integrations, research agents, auto-generated episodes, other visualization engines or keyframe editor are in V0.1. Server-side jobs, private data and credentials stay outside the public build.
