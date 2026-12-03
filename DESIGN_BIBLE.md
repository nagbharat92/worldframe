# Design Bible

## Creative authority

The creative director designs and approves hierarchy, composition, motion behavior and editorial templates. Production agents may select approved assets, supply verified data and configure allowed parameters. An agent must not change an approved template or imply that a provisional treatment is finalized. Record approvals and version material template changes.

## Shared Lab workspace

- Use the full browser viewport for the canvas and docked inspector. Do not add a global header, title strip or in-app branding. Dock the independently scrollable inspector on the right, or below the canvas on narrow screens so neither area obscures the other.
- Place a compact, bottom-center viewport toolbar over the canvas. It is fixed to the viewport, not the artboards, and contains only navigation and inspector visibility controls. Fit keeps artboards clear of the toolbar.
- Lead with playback at the top of the inspector. Keep all creative parameters in the inspector, not on the canvas or in the viewport toolbar.
- Establish hierarchy through spacing, typography and tonal graphite surfaces. Prefer filled controls over outlines. Use subtle artboard labels and selection cues outside rendered content. Keep controls labeled and keyboard operable, with visible keyboard focus and no persistent focus ring on ordinary pointer interaction.
- The canvas is navigable, not editable. Use it to pan, zoom and select artboards. Initial placement is automatic. Keep movement direct, with no added inertia or animated reframing. Panel resizing preserves camera scale and the point at the center of the canvas.
- Output dimensions and rendering are independent of the viewport. Future layouts can share one timeline for comparison, without putting creative controls or playback state inside the artboards.

## Ranking Lab

- Use a single linear bar scale across the timeline. Keep units on the chart, show the current year, identify interpolation, and leave room for source credit.
- Start paused, with looping off. Scrubbing pauses playback. Restart goes to the first estimate without changing whether playback is active.

The existing composition uses provisional type, spacing, grayscale tracks and bars. The V0.2 globe favicon is also provisional. Neither constitutes an approved brand kit, motion style guide or decision about future public content.
