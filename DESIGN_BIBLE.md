# Design Bible

This guide covers the application UI. Publication design has its own [Brand Bible](BRAND_BIBLE.md); its pastel palettes and typography do not theme the graphite interface.

## Creative authority

The creative director designs and approves hierarchy, composition, motion behavior and editorial templates. Production agents may select approved assets, supply verified data and configure allowed parameters. An agent must not change an approved template or imply that a provisional treatment is finalized. Record approvals and version material template changes.

## Shared Lab workspace

- Use the full browser viewport for the canvas and docked inspector. Do not add a global header, title strip or in-app branding. Dock the independently scrollable inspector on the right, or below the canvas on narrow screens so neither area obscures the other.
- Place a compact, bottom-center viewport toolbar over the canvas. It is fixed to the viewport, not the artboards. Preview, navigation and inspector visibility are viewport actions; never put creative editing there. Fit keeps artboards clear of the toolbar.
- Keep playback visible at the top of an open inspector. Contextual tabs sit below it; tab content scrolls independently. Keep compact, collapsible artboard management below playback. Creative parameters belong in the inspector, not on the canvas or in the viewport toolbar.
- Inspector tabs divide the row evenly among the tabs present, with each label centered in its own segment.
- Establish hierarchy through spacing, typography and tonal graphite surfaces. Prefer filled controls over outlines. Use subtle artboard labels and selection cues outside rendered content. Keep controls labeled and keyboard operable, with visible keyboard focus and no persistent focus ring on ordinary pointer interaction.
- Double-clicking a slider knob or pressing Enter on a focused slider resets only that slider to its default. Track clicks still adjust the value normally.
- The canvas is navigable, not editable. Use it to pan, zoom and select artboards. Initial placement is automatic. Keep movement direct, with no added inertia or animated reframing. Panel resizing preserves camera scale and the point at the center of the canvas.
- Output dimensions and rendering are independent of the viewport. Future layouts can share one timeline for comparison, without putting creative controls or playback state inside the artboards.
- Brand Lab reuses this workspace for static specimens. Color, Typography, and Collection change the comparison, not the underlying dataset. Each mode has an inspector rather than a separate editor or a full-width header.
- Use progressive disclosure across Labs: put frequently used creative choices and the main save action first, prefer visual selectors where useful, and keep additional settings and diagnostics collapsed. Secondary asset actions belong in a compact overflow menu; draft status and explicit approval remain clear.

## Composition authoring

- Assemble stories from reusable components using a parameter-driven vertical stack. Order, visibility, padding, alignment and gaps are authored in the inspector, not by moving elements on the canvas. Text wraps in the stack and takes only the space it needs; visualization can use the remaining space.
- Keep episode copy separate from creative styling and source lines in dataset metadata. Attribution cannot be hidden. An overfull layout shows an inspector warning and a source-only fallback until the author makes room. The ranking fills the available width; use its own label and value alignment controls to style that space.
- Share font and color tokens across components. A local override affects only its component, and reset restores inheritance. The Worldframe globe and preset are provisional. The new brand block is hidden by default to retain the earlier opening composition.

## Platform awareness

- Default to **Clean artwork**. **Safe zones** show independent translucent yellow regions with subtle boundaries. **Platform interface** uses illustrative destination UI, not a pixel-exact promise. Both authoring modes retain collision feedback during playback.
- Mark the protected content itself, not the entire artboard. Use quiet yellow and a lighter treatment for motion explicitly in transition. Do not show a blocking dialog, persistent banner, or correction. Let backgrounds and decorative or full-bleed art extend to the edge.
- **Mobile preview** replaces the editing context with the selected artboard at phone viewing size. Keep only playback, clean/interface switching and an obvious **Workspace** return (also Escape). Restore the workspace camera and view mode on return without resetting time. Never show diagnostic marks in mobile viewing.
- Platform adaptation belongs to Worldframe, not the creative director. Do not create a second template to validate a destination or silently alter an approved visual choice.
- Enable destination variations in the existing Artboards disclosure. Keep Reels and Shorts first, keep the master available for comparison, and share the timeline and brand selections. Do not add a solver panel or per-destination creative controls.
- Say **Samples pass** only for rendered samples that passed. **Check fit** includes an actionable reason in the artboard status. Keep unresolved collisions contextual; don't disguise failure by hiding artwork or shrinking the whole frame.

## Template Studio

- Lead with static previews from the real composition renderer at the data story midpoint. Keep the fixture separate from template styling. The Studio shell has navigation; the Lab stays headerless and returns to Templates through the inspector.
- Give draft, unsaved, and approved states clear labels. Deliberate Save persists a draft, and explicit human approval creates a new immutable version. Approved versions open as previews, never as editable snapshots.
- Preserve the V0.5 creative controls as a feature freeze. Show validation errors rather than adjusting authored layout to fit a fixture. A fixture check does not approve the template or guarantee that future content will fit.

## Ranking Lab

- Use a single linear bar scale across the timeline. Keep units on the chart, show the current year, identify interpolation, and leave room for source credit.
- Start paused, with looping off. Scrubbing pauses playback. Restart goes to the first estimate without changing whether playback is active.
- Author reusable ranking components through named, versioned parameters. Rows have a dataset-independent visual identity slot; flags and no image are the only current modes. Flags identify today's entity; they do not represent the flag used in the displayed year.
- Layout and Style edits and their reset update in place without moving the viewport or restarting playback. Typography and geometry use the composition's 360 × 640 design coordinate space, independent of canvas zoom. Preserve bar proportionality and attribution when a particular style requires tighter text fit.
- The lab can compact rows to fit crowded artboards and ellipsize long names while retaining the full name and exact value in each row's accessible label and tooltip. In the inside arrangement, values stay in a separate column after the bar; the bar gets a minimum height for its label, and labels move beside fills too short to hold them. Text falls back to black or white if the chosen color cannot reach 4.5:1 contrast on its surface. Entity colors use a fixed, reusable palette and are not guaranteed unique.
- At rank crossings, labels that would overprint another row can briefly hide in the preview. The rank, bar and playhead calculations are unchanged, and the full row description remains accessible.
- The Motion tab authors named interactions rather than keyframes. Introduction, data story, and ending are measured in episode seconds. The year and values hold at the first and last observations outside the data story. Data story length can change independently of the introduction and ending. Timing changes retain the current episode timestamp where it still fits.
- Linear and quadratic ease-in, ease-out, and ease-in-out presets apply to decorative motion. Bar lengths and numbers share one quantitative sample: a held observation or a linear interpolation between adjacent observations. No easing changes what a bar or number means.
- Animate blocks relative to their resolved stack positions. Only the source separator may animate; the required attribution text stays visible. Stagger uses rank order at the start or end of the data story. Component and stagger cues that exceed their phase warn in the inspector and do not play until they fit.
- Departing entities can show a temporary identity, not a second rank, number, or bar. Eased rows suppress rank numerals while they move between ranked slots. Pending row transitions can settle during the ending; a transition near the episode boundary has only the remaining episode time to settle.
- The human creative director approves templates; production automation may apply approved parameters but does not choose or publish a creative template on its own.

The existing composition uses provisional type, spacing, grayscale tracks and bars. The V0.2 globe favicon is also provisional. Neither constitutes an approved brand kit, motion style guide or decision about future public content.
