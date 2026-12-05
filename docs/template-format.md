# Worldframe template format

A template file is one JSON object. The library stores one mutable draft per family and any number of immutable approved snapshots. Approval consumes the draft; the first approval is version 1 unless versions for that family were already imported. A revision can start from any approved snapshot but receives the next available version number on approval. Duplicating starts a different family.

| Field | Format 1 contract |
|---|---|
| `formatVersion` | Integer `1`; independent of the creative schema and approval number. |
| `creativeSchemaVersion`, `creative` | The declared schema version and complete corresponding creative object. See [`parseCompositionCreative`](../src/components/composition/creative.ts) and the [complete example](../templates/example-draft.json). Exports use schema 3. |
| `templateId` | Stable family identifier, independent of the displayed name. |
| `name`, `engine` | A template name and the supported engine ID `ranking`. |
| `createdAt`, `modifiedAt` | UTC ISO timestamps. |
| `state` | `draft` or `approved`. |
| `versionId`, `version`, `approvedAt` | Required for approved snapshots, omitted for drafts. `versionId` identifies the exact snapshot and `version` is a positive per-family integer. |
| `output` | `{ "width": 1080, "height": 1920 }`. Pixel dimensions, not a destination declaration. |

Creative settings cover the composition stack, component appearance, ranking, typography, tokens, timing, and motion. The file does **not** contain population observations, episode copy, date ranges, attribution text, playback, or editor state. The [example draft](../templates/example-draft.json) is a format fixture, not an approved template.

V0.8 does not change this schema. Destination profile, preview mode, mobile state and collision feedback belong to the authoring view, not template interchange. See [platform awareness](platform-awareness.md).

Import accepts structurally valid Ranking files up to 256 KB. Unknown fields, unsupported engines, dimensions or schema versions, and conflicting IDs are rejected. An identical record is a no-op. Drafts on creative schemas 1 and 2 can migrate; older approved snapshots are rejected rather than silently transformed. Legacy browser preferences are copied once to a recoverable draft without removing the originals.

Editor approval requires a human action after schema, required-section, timing, and renderer checks on the bundled population dataset and editorial fixture. Layout checks sample the opening, story midpoint, last observation, and ending, including checks for clipped numerical labels. They are not exhaustive across time, fonts, datasets, or future episode copy. Non-blocking review notes remain separate from errors. An imported approved record carries the status declared by the file; format validation is not a signature, provenance check, or substitute for human review.

Local Save writes only to browser storage for this origin and profile. Drafts are not synchronized across open tabs; if the stored library changed, Studio blocks a stale write and asks you to reload. Clearing site data removes the library. Export a JSON file for backups and interchange. Store reviewed approved files under `templates/{template-id}/v{version}.json` if managing production assets in Git. Runtime source stays under `src/`; the existing data assets remain under `data/` and `public/data/`. Future episode and publication asset directories (`episodes/` and `publications/`) are conventions, not management systems in V0.6. A future episode pins the exact `templateId` and `versionId`; publication references the episode and platform-specific output. Neither browser saves nor exports automatically commit to Git.
