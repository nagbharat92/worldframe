# Adaptive composition · V0.8.1

Worldframe is short-form-first. Author once; adapt automatically for each destination. Long-form, landscape and 16:9 are out of scope. This is authoring, not publishing or video export.

## Reused architecture

| Baseline | V0.8.1 |
|---|---|
| Versioned normalized masks and collision footprints | Each destination references a profile. The solver consumes reserved regions and the same footprint detector tests the rendered result. |
| `CompositionStack`, `PopulationRanking`, and `RankingChart` | One renderer with optional design dimensions and content bounds. The master, Studio and Brand Lab retain their original render path. |
| Infinite canvas, artboard arrangement, and mobile preview | The Artboards disclosure controls the destinations and optional portrait master. Reels and Shorts open by default in the standalone lab. No per-destination template or timeline exists. |
| Timestamp-based episode and ranking evaluators | All artboards read the master playhead. Geometry is selected using a separate bounded sample pass, not by hitting a different density on every playback frame. |
| Brand Lab and versioned snapshots | V0.8 applied ranking palette and type only on explicit selection; Brand Lab's cover also supplied the sticker and simplified editorial structure. The standalone editorial sandbox now defaults to the available Matcha, Editorial Serif and provisional sticker drafts. Brand preview can select exact approved local versions and applies them to every view for the session. Template approval and saved JSON do not change. |

## Destination profiles

Dimensions are Worldframe presets, not exclusive upload rules or a promise about visible playback crops. All media-space bounds are **estimates**. No universal organic safe-zone measurements were verified; device, locale, captions, UI experiments and alternate viewers change presentation.

| Profile | Output preset | Presentation and source |
|---|---|---|
| `instagram-reels@1` | 1080 × 1920 · 9:16 | Unchanged organic collapsed-caption model. [V0.8 provenance](platform-awareness.md) separates Meta's paid margins from organic interface references. |
| `youtube-shorts@1` | 1080 × 1920 · 9:16 | Estimated upper/lower chrome, account, caption/audio and action rail. [YouTube Help](https://support.google.com/youtube/answer/15424877?hl=en) describes square/vertical uploads up to three minutes; the [Shorts player update](https://blog.youtube/news-and-events/youtube-shorts-experience-updates-features/) shows changing controls and Clear Screen. [Google Ads safe zones](https://support.google.com/google-ads/answer/13547298?hl=en) are not organic geometry. |
| `tiktok@1` | 1080 × 1920 · 9:16 | Estimated For You header, account/caption/audio, rail and navigation. The [Posting API](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide) lists pixel-axis limits, not an exclusive 9:16 requirement. The [working embed](https://www.tiktok.com/player/v1/6718335390845095173?music_info=1&description=1) is a reference for web UI only; [Auction In-Feed guidance](https://ads.tiktok.com/resources/help/article/tiktok-auction-in-feed-ads?lang=en) distinguishes ad masks by ratio, caption and add-ons. |
| `instagram-feed@1` | 1080 × 1350 · 4:5 | Inline post chrome outside the media and an illustrative mute control inside. [Meta's Feed mock](https://about.fb.com/news/2022/03/two-new-ways-to-control-your-instagram-feed/) establishes post structure. [Instagram Help](https://www.facebook.com/help/instagram/1038071743007909) describes Reel upload ratios, not a fixed Home Feed playback crop. |
| `x@1` | 1080 × 1080 · 1:1 | Inline timeline post, not immersive video. [X's upload API](https://docs.x.com/x-api/media/quickstart/best-practices#video-specifications-and-recommendations) lists an accepted ratio range and a square recommendation example; it is not a timeline crop specification. [X's Video Tab announcement](https://x.com/X/status/1881169071179514167) concerns a separate surface. |

Profile geometry and preview variants live in `src/platform/profile.ts`. Partial inline controls and chrome outside the media are separate from frame dimensions.

## Derivation and constraints

The Ranking adapter supplies one dataset, episode copy, creative config, brand snapshot selection and playhead. Each output uses a 360-unit design width with height derived from its own ratio (640, 450, or 360). It does not scale the portrait layout into shorter outputs. The solver first repositions the stack in a conservatively derived corridor: below the upper chrome, above broad lower overlays and clear of the action rail. It preserves order, alignment, flow anchors, typography families and sticker properties. The ranking fills the available slot; preferred spaces and visualization thickness can tighten, and the existing editorial renderer reflows into the actual width. The last candidate allows individual type sizes to tighten by at most 20%, subject to role-specific floors. Authored text below a floor fails validation rather than being reduced further. No candidate drops ranked rows, changes numerical units, rescales values independently, or removes attribution to fit.

The reusable contract exposes semantic protection and presence, preferred geometry from authored properties, and role-level minima, wrapping, anchor and priority intent. In V0.8.1, the vertical flow and row budget are ranking-specific; priority is not a discretionary content-removal mechanism. For overfull outputs the best attempted layout stays visible, with **Check fit** and a reason; content outside the media can still be clipped by its edges. This state is not a usable publication output. Existing master overflow behavior is unchanged.

Creative constants are the approved palette, type families, sticker treatment, hierarchy, brand, narrative, data and count, numerical scale, and timeline intent. Potentially adaptive values are position, width/height budgets, preferred gaps, text wrapping and per-role size within readable bounds. All changes occur on the derived view, never in master storage. Backgrounds remain full bleed. Required dataset credit is enforced by the existing renderer.

## Validation coverage

An inert off-screen instance of the **same renderer** settles fonts and layout at sampled timestamps. For the default five-row population master this checks 95 timestamps per destination: observation boundaries, intro/story/ending boundaries and midpoints, and sampled ranking-change windows. Configured component cues add start, midpoint and end samples. Passing requires all sampled frames for the selected candidate; failing stops at the first unresolved sample for that candidate. Checks cover normalized reserved-region collisions, flow overlap/overflow, detected clipping, role size floors, required visible content, and bar-length agreement with the common numerical scale. Temporary motion is identified separately from steady content; regular playback and scrubbing use a fixed chosen geometry, not the sampler's clock.

This does not certify every interpolated frame, browser, device, language or platform revision. Sticker checks use stroke-aware line bounds, not glyph-level intersections. The conservative corridor does not pack components into pockets beside irregular overlay shapes. At extreme settings or for untested assets it can report a failure rather than find a global optimum. **Samples pass** is not a publishing approval or a guarantee about actual platform UI.

Overlay guides, diagnostics, and simulated UI are sibling authoring layers. Template exports contain neither destination layouts nor profile state. A future exporter must target only the publication subtree and pin renderer, profile, dataset and approved asset versions. A future entity identity system needs intrinsic size and protection metadata plus deterministic variants; do not infer or recolor identity assets. Future choreography needs authored bounds and duration policies for the full animation, including rank crossings, reduced-motion variants, and travel envelopes relative to each artboard. No new motion system ships here.
