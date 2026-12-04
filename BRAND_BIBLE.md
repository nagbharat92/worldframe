# Worldframe Brand Bible

## Brand direction

Worldframe's publications should feel like editorial motion design, not screenshots of a dashboard. Give a story one confident headline, clear data labels, enough negative space to separate ideas, and one recognizable accent. Explore expressive pastel personalities, intentional contrast, oversized typography, soft silhouettes, and rounded geometry. Be playful without clutter. A collection should feel related without every cover using the same color. The editorial voice should be direct, curious, and accurate about what the underlying data measures.

The graphite application chrome is a separate design system. Brand Lab specimens are exploratory comparisons, not approval of individual palettes, typography systems, a new logo, or a production template.

## Color and typography

- Palette roles are canvas background, primary and secondary foregrounds, primary and secondary accents, data fill and track, highlight, sticker surface and foreground, subtle surface, and divider. Roles can share a color. Renderers resolve roles to authored colors; explicit component overrides may take precedence. Do not recolor an external identity asset to match a palette.
- Let the pastel background carry the color personality. Use deep foregrounds and warm cream sticker surfaces where they help contour and legibility. The twelve updated starting palettes apply to a fresh library and are not an update to any saved draft or approved version.
- The default ranking study has a signature, editorial headline, five unnumbered rows, a prominent year, and compact source credit. Thick pill-shaped fills stay proportional to measured values; tracks are tonal, and labels and values sit above the bars. Retain the meaning of the abbreviations and the dataset credit rather than repeating headings. These presentation choices apply to Brand Lab, not to existing Ranking Lab templates.
- Keep comparisons controlled. Color shares one story and geometry; Typography isolates type; Collection compares nine static 4:5 covers in three columns. Covers mix live type, stickers, abstract forms, and numeric statements, rather than repeating the chart. The phone-size preview measures readability, not platform cropping. Form is no longer a mode; legacy geometry assets remain compatible.
- Use a hierarchy of display, section, supporting text, entity label, numerical value, time, attribution, and signature. Prefer tabular figures for comparable numerical labels. Review wrapping, counters, punctuation, and the smallest supporting text at phone size.
- Fraunces and Manrope are self-hosted variable Latin fonts under SIL OFL 1.1. The [pinned packages and license notices](public/fonts/README.md) document coverage, weights, and provenance.
- Die-cut follows the actual glyphs with layered live type and rounded contour expansion. The layers share identical line breaks, font metrics and placement. It is not a vector outline union for physical cutting. Plain and Highlight are alternatives; Outline and Mixed remain advanced treatments.
- Measure actual text/surface pairs using WCAG relative luminance: at least 4.5:1 for normal text and 3:1 for large text (24 CSS design px at normal weight or about 18.67 px when bold). This is a readability benchmark, not a certification of the whole publication. Do not grade decorative accents as text or silently change authored colors. Zooming the comparison canvas does not change the ratio.
- Use broad, rounded forms with controlled fills, strokes, spacing, and padding. Prefer one tonal relationship over added gradients, shadows, or glossy effects. Ranking widths continue to represent verified values, not decorative proportions.

## Authority and portability

Palettes, typography systems, text treatments, and form assets have separate draft and approved versions. Approval is an explicit human action; it is not inferred from contrast, import, or valid JSON. Approved versions stay immutable, and new work starts in a draft. Production agents must use exact approved versions or the immutable resolved values embedded in an approved configuration. They must not approve or modify the assets, invent substitutes, or silently fix creative problems. Browser libraries and comparisons are local; export their versioned JSON to move assets between browsers. No seed ships approved.

An exported brand asset is one JSON object with `formatVersion`, `kind`, `id`, `name`, `state`, and its complete `value`. Approved exports also contain `version` and `versionId`. Drafts save per browser profile and site; comparison copy and cover ordering are session-only. An imported file can carry approval metadata, which does not authenticate its origin. Ranking Lab's preview resolves selections for the session and does not apply them to a template. Existing templates therefore have no live brand-asset dependency.

## Future requirements, not implemented in V0.7

- **Platform awareness:** Start with Instagram Reels. A future platform profile should support configurable safe zones, simulated interface overlays, contextual yellow collision highlights, and validation across the full animation. Account for top controls, bottom captions, right-side actions, and changing platform layouts; don't promise pixel-perfect matching.
- **External visual identity:** Explore authentic rectangular flags, circular treatments, neutral framed containers, and typography-only alternatives. Specify asset sizing, padding, and alignment for flags, logos, and portraits. Preserve national flag authenticity and avoid palette-driven recoloring.
- **Choreography:** Explore a roughly three-second opening, a headline that rises, scales down, and settles as the header, supporting reveals with overlapping upward stagger, the data story, a deliberate resolution hold, and optional sign-off or loop preparation. Future capabilities include composition states, shared-element transitions, kinetic typography, rise-and-settle motion, stagger, mask reveals, deliberate pauses, and meaningful data-event emphasis. Favor continuity and soft deceleration, not bounce. Sample the timeline deterministically.
- **Standardized data production:** Future agents research, verify, and transform data into standard Worldframe formats. Do not build a general-purpose spreadsheet mapping application.
