# Project Bible

## Vision

Worldframe is a web-native platform for telling interactive, animated stories from verified public datasets. **Human-designed creative systems. Agent-produced content.** The human creative director approves reusable visual components, motion and story templates. Production agents will use those assets to make individual episodes, not invent new creative rules.

**Permanent principle:** Platform adaptation is a responsibility of Worldframe, not its creative director. A composition is authored once, and the system generates appropriate, validated expressions of that composition for each destination.

Worldframe is short-form-first. Instagram Reels and YouTube Shorts are the primary destinations; long-form, landscape, and 16:9 are outside V0.8.1.

The long-term workflow is research → data validation → creative composition → playback → audio → recording → quality assurance → publishing → performance analysis. A public website will allow viewers to explore finished stories. Charts, geographic stories, timelines, comparisons and simulations are possible formats, not V0.1 deliverables.

## Architecture and decisions

| Layer | Responsibility |
|---|---|
| Dataset | Pinned CSV and metadata under `data/source/`; a reproducible JSON transform in `public/data/`; typed validation, display attribution and loading in `src/datasets/`. |
| Component | `src/components/ranking/` computes ranked frames and provides a dataset-independent row renderer with a generic optional identity slot. |
| Composition | `src/components/composition/` assembles reusable brand, editorial, visualization, time and attribution blocks in a vertical stack. The stack is independent of the dataset and editor. |
| Template | Template Studio manages presentation assets, including a visualization engine, output size and complete creative configuration. The `population-ranking@0.5.0` renderer combines a configuration with separate factual and editorial inputs and an episode timestamp. |
| Brand assets | Brand Lab compares semantic palettes, typography systems, treatments, and forms. Local drafts and immutable approved asset versions interchange as JSON. Publication styling is separate from application chrome. |
| Motion | `src/motion/` defines shared phase timing, easing presets, and timestamp evaluation for reusable component choreography. Ranking motion adapts data order and identities without changing quantitative values. |
| Creative configuration | `src/components/composition/creative.ts` validates JSON-serializable `schemaVersion: 3` composition and motion settings. Version 1 and 2 settings migrate without adding intro or ending time or replacing a saved playback duration. |
| Episode | A future production episode pins an exact approved template version and dataset revision and provides editorial copy. `src/episodes/population-history.ts` defines the current preview fixture, not a production episode manager. |
| Workspace | `src/workspace/` provides the shared navigable canvas, artboard arrangement/selection, viewport camera and inspector shell for all Labs. A lab supplies compositions and its own inspector sections. |
| Platform profile | `src/platform/` versions destination presentation constraints independently of creative templates and output sizes. The Ranking Lab derives previews from one master according to the [adaptive layout contract](docs/adaptive-composition.md). |
| Publication | A future publication binds an episode to a distribution platform and its delivery record. The existing GitHub Pages workflow only deploys the application. |

Use React, TypeScript, Vite, HTML, CSS and SVG. Reproduce a frame from the pinned dataset revision, template version, episode configuration and normalized playhead. The lab converts elapsed time into a playhead; ranks and motion never depend on earlier frames. Browser font rendering can differ across platforms; deterministic frame values are not a promise of pixel-identical rendering across browsers.

All Worldframe Labs display compositions inside artboards on the shared canvas. An artboard describes its ID, display name, output size, derived aspect ratio, automatically arranged position and composition reference. Selection, camera and preview mode belong to the workspace. None changes output dimensions, episode settings, dataset or playhead. Creative and full playback controls live in the inspector; the bottom viewport toolbar also switches preview modes, with a play/pause shortcut in mobile preview. Canvas interaction is limited to navigation and artboard selection, not direct creative editing. Future artboards can use the same episode, dataset and playback timeline while having independent layouts. The lab owns the shared playhead, not the artboards.

## Milestones and current implementation

1. **V0.1 foundation:** one Ranking Lab, one real dataset, one reusable renderer and template, a shared timeline, source documentation, regression tests and a static Pages workflow.
2. **V0.2 canvas and workspace:** one automatically arranged 1080 × 1920 portrait artboard, pan and zoom, fit and reset, a collapsible inspector with the full playback controls, and a provisional globe favicon. The existing ranking template and data are unchanged.
3. **V0.2.1 workspace UI:** full-height shell without a header, a viewport-only toolbar, and a playback-first inspector. Composition and timeline behavior are unchanged.
4. **V0.3 ranking authoring:** persistent playback above Layout, Style, Motion and Data tabs, independently scrolling properties, and live parameter-driven ranking rows. The palette, geometry limits and default configuration are authoring decisions, not approved production templates. Settings are in-memory for this pass; serialization is a code contract, not a save/load or publishing UI.
5. **V0.4 composition authoring:** assemble storytelling blocks in a vertical stack, edit episode copy separately, and share typography and color tokens with local overrides. Required attribution stays visible. Ranking Lab saves the current creative settings, episode text, and playback preferences locally in the browser; it has no template library, cloud sync, or publishing system.
6. **V0.5 motion authoring:** a shared three-phase episode clock, parameter-driven choreography and ranking transitions. New compositions start with 2 seconds of introduction, 24 seconds of data, and 2 seconds of ending. Component cues and row stagger are opt-in. Easing presets are provisional creative vocabulary, not a finished production template.
7. **V0.6 Template Studio:** the default home is a local template library. Drafts are mutable, approved versions are immutable, and portable exports use a separate format version. Ranking authoring is frozen at the V0.5 creative vocabulary. See the [template format and validation rules](docs/template-format.md).
8. **V0.7 Brand Lab:** compare publication design on the shared canvas. The [Brand Bible](BRAND_BIBLE.md) describes the provisional publication language. Ranking Lab can try brand assets without updating existing templates.
9. **V0.8 Platform awareness:** visualize the Instagram Reels profile, flag content under its reserved regions, and check the same composition and timeline in a mobile viewing preview. No automatic adaptation or publication flow.
10. **V0.8.1 Adaptive composition:** generate five short-form destination variations from one master; validate rendered layout samples without changing templates, creative assets, or motion intent.

### Provisional roadmap

| Version | Boundary |
|---|---|
| V0.7 | Brand Lab |
| V0.8 | Platform awareness |
| V0.8.1 | Adaptive composition |
| V0.9 | External visual identity |
| V0.10 | Choreography and kinetic typography |
| V0.11 | Creative integration |
| V0.12 | Standardized datasets and Episode Studio |
| V0.13 | Audio and recording |
| V0.14 | Agent-driven production |
| V1.0 | Publishing and feedback |

### Deferred and not approved

- Additional output formats (4:5, 1:1, 16:9 and custom dimensions), multi-artboard synchronized playback in the UI and per-artboard layout configurations. No artboard-specific creative overrides in V0.2.
- No direct artboard movement or resizing, layer panel, element editing or keyframe editor.
- No custom easing editor, spring physics, camera animation, event-based pacing, or seamless transition from the final values back to the initial values on loop.
- No new chart types, final composition styling, visual identity or motion language. The creative director retains approval of reusable creative rules; automated production uses those rules rather than inventing them.
- No audio, recording, publishing automation, accounts, databases, social integrations, research agents or auto-generated episodes in this pass. Server-side jobs, private data and credentials stay outside the public build.
