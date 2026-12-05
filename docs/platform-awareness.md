# Platform awareness · V0.8

This records the V0.8 diagnostic baseline. For the current five-destination release, see [Adaptive composition](adaptive-composition.md).

**Platform adaptation is a responsibility of Worldframe, not its creative director. A composition is authored once, and the system generates appropriate, validated expressions of that composition for each destination.**

V0.8 observes and visualizes; it does not adapt layouts, approve platform fit, or publish.

## Output format vs. destination profile

- An **output format** is a pixel width and height; their reduced ratio is derived. The existing Ranking artboard is 1080 × 1920. This remains independent of the preview destination.
- A **platform profile** identifies a destination surface and revision, a compatible aspect ratio, an interface variant, and a set of named reserved regions (`x`, `y`, `width`, `height`, plus evidence status). Coordinates are fractions of the visible 9:16 artboard, with origin at top left. Change the profile, not a template, when the destination UI changes. Version 1 is source-configured; there is no profile editor, persisted selection, or other platform in V0.8.
- The Ranking workspace supplies `instagram-reels@1` to compatible artboards. It models one organic Reels surface with a collapsed caption. The simulation uses the same region anchors as the masks and representative content. It is not an interactive Instagram replica.

## Provenance and geometry

Reviewed December 5, 2026. **There are no verified organic source-video boundaries in this profile.**

| Evidence | What was verified or observed | How V0.8 uses it |
|---|---|---|
| [Meta Ads Guide: Instagram Reels video](https://www.facebook.com/business/ads-guide/update/video/instagram-reels) | Meta recommends keeping at least 14% at the top, 35% at the bottom, and 6% on each side free of key elements for **ads**. The corresponding source-video safe rectangle is `x=.06–.94`, `y=.14–.65`. | Paid guidance only; not the bounds of the organic UI and not applied by this profile. |
| [Meta Business Help Center](https://www.facebook.com/business/help/980593475366490) | Reels ads with disclaimers use 40% at the bottom. Taller device displays can crop or show black fill. | Further evidence that one layout cannot stand for every placement or device. |
| [Meta Friends announcement](https://about.fb.com/news/2025/08/new-instagram-features-help-you-connect/) and [first-party imagery](https://about.fb.com/wp-content/uploads/2025/08/04_Friends.jpg) | The original promotional composite shows the top header, right-hand control rail and lower account, caption and audio elements. | First-party reference for placement, not a device measurement. |
| [TechCrunch Reels-first test](https://techcrunch.com/2025/09/29/instagram-is-testing-a-reels-first-ui-in-india-and-south-korea/) and [interface images](https://techcrunch.com/wp-content/uploads/2025/09/3-up_16x9_firstswipe_following-1.jpeg) | Screens from a regional test show UI variations. | Corroborating placement reference, not an official baseline. |
| February 2026 [original recording](https://video.twimg.com/amplify_video/2024501958393155593/vid/avc1/1280x720/RfI0LC4y_x4V_bHj.mp4?tag=14) and [published playback still](https://9to5google.com/wp-content/uploads/sites/4/2026/02/instagram-reel-first-your-feed-redesign-leak-1.jpg) | In that 1200 × 2514 still, account-name text starts near y=2086 (83.0% of screenshot height); video transitions to navigation around y=2320–2330 (92.3–92.7%). | Measurements are in **screenshot space** for one test build, not bounds of the account stack or a conversion into 9:16 video space. |

| Reserved region | x | y | width | height | Status |
|---|---:|---:|---:|---:|---|
| Top interface | 0 | .000 | 1 | .084 | Estimated |
| Bottom navigation | 0 | .929 | 1 | .071 | Estimated |
| Account information | .025 | .778 | .740 | .049 | Estimated |
| Caption | .025 | .827 | .780 | .058 | Estimated |
| Audio information | .025 | .885 | .660 | .044 | Estimated |
| Engagement controls | .840 | .485 | .160 | .444 | Estimated |

Use the masks as design checks, not as approval for Instagram delivery. A current native capture with a known, alignable 9:16 source was not available. Expanded captions, in-feed crops, device chrome, localization, ad call-to-action overlays and experiments are outside this model.

## Protection and rendering

The renderer exposes semantic layout roles without depending on platform profiles. Protected by default: headlines and supporting editorial, entity names, values and ranks, time indicators, meaningful bar fills, and displayed attribution. Backgrounds, unmarked decoration (including flags, tracks and dividers), and full-bleed art are allowed to extend into reserved regions. Roles for bleed and decoration are explicit options for future renderers.

Authoring reads rendered text fragments, SVG shapes and supported clipping. The sticker path reads each shaped SVG text run, accounts for the underlay stroke and applies its SVG transform; other shaped text treatments can contribute their rendered contour path bounds. These are axis-aligned bounds, not exact glyph-level intersections. The Ranking Lab default uses the plain editorial path; the existing sticker specimen remains in Brand Lab. The detection code supports that DOM when consumed by a profiled preview. It does not modify the sticker or introduce it into the Ranking template.

Rects are normalized against the unoccluded artboard, not the viewport. Publication mutations, font loading, and artboard resizing trigger measurement; callbacks coalesce to the next browser frame. The collision layer does not observe itself. Fully hidden content is ignored. Explicit motion markers (component cues and active row motion) get lighter marks and are separated from ordinary content overlaps. A content collision is a finding **at the current frame**, not proof of persistent obstruction across a timeline. Future validation needs duration and phase policy.

In Ranking Lab, `.publication-artwork` contains the existing renderer and `.platform-layer` is a pointer-transparent sibling. Neither the renderer nor template JSON export consumes the overlay, guides, or collision results. V0.8 does not implement a publication capture pipeline; future capture must target the renderer, not the whole authoring artboard. Mobile preview reuses the mounted artwork and timeline, caps the displayed width at 390 CSS pixels, and hides all diagnostic marks. It keeps playback, clean/interface viewing, and a Workspace return.

## Responsive layout audit and component contract

| Piece | Currently fixed | Already flexible |
|---|---|---|
| Composition stack | 360 × 640 design viewBox, authored padding and component order. It scales for the existing 9:16 output; it does not adapt to other ratios. | HTML flow wraps text, measures intrinsic heights, and allocates remaining height to the chart. Authored alignment and per-block spacing are already configurable. |
| Editorial and brand | Typeface, size, style and treatment inherit approved decisions and local overrides. | Text wraps within available space; sticker geometry follows its shaped lines. |
| Ranking | SVG uses deterministic lane placement, a fixed header budget, and exact proportional bar widths. | Local row geometry responds to width, available height and arrangement; labels can move beside short bars; the renderer has a local fit budget. None of these behaviors knows the platform profile. |
| Time and attribution | Time has authored typography and optional progress; required credit cannot be dropped. | Status and source wrap. Source stays visible in the stack's overflow fallback, which is not an adaptive layout solution. |

Future layout consumers need these inputs for every component. Only semantic role/protection and current-frame presence are introduced as runtime metadata in V0.8.

| Contract field | Meaning |
|---|---|
| Preferred size | Natural size from the content and authored settings, measured in design units. |
| Minimum readable size | Per-role text/visualization size floor tested at the intended viewing size; fail validation rather than quietly shrinking past it. |
| Alignment and anchoring | Alignment inside a component is separate from its relationship to an artboard edge, neighbor or flow lane. |
| Layout priority | Protect narrative, labels, data and required attribution before decoration. Any omission requires permission. |
| Flexible spacing | Explicit preferred gaps and allowable ranges. Fixed creative spacing stays fixed. |
| Permitted reflow | Per-component permission to wrap, take another lane, move or resize; no automatic reflow is implemented. |
| Safe-zone protection | Semantic role plus whether visible content is protected or may bleed, and whether a temporary transition is in progress. |

**Creative constants:** type system, color personality, hierarchy, data, and narrative. **Adaptive properties:** positioning, allowed wrapping, spacing, and available visualization dimensions. Future adaptation must preserve constants, use shared layout contracts, and report unfit states rather than cloning templates or scaling the whole composition.
