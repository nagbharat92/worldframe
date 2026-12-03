# Worldframe flag assets

These are contemporary identity markers, not historical flags. Worldframe uses
the same artwork regardless of the observation year. The designs follow the
pinned release's choices, including for territories and disputed areas; they
do not establish official flag status, historical borders, or recognition.
For example, the upstream `GP`, `PM` and `RE` files use the French tricolor,
and its `BQ` file for the Caribbean Netherlands uses the Bonaire design.

**Attribution:** [`country-flag-icons`](https://gitlab.com/catamphetamine/country-flag-icons)
by catamphetamine, copyright (c) 2020 @catamphetamine
<purecatamphetamine@gmail.com>, MIT. The full notice is in [LICENSE](LICENSE).
See the upstream [credits](https://unpkg.com/country-flag-icons@1.6.20/README.md#credits)
for the project's artwork references.

- Release: [`country-flag-icons@1.6.20`](https://www.npmjs.com/package/country-flag-icons/v/1.6.20),
  [pinned package metadata](https://unpkg.com/country-flag-icons@1.6.20/package.json).
- Source: [pinned `3x2/flags.zip`](https://unpkg.com/country-flag-icons@1.6.20/3x2/flags.zip);
  archive SHA-256 `598808b8dcf8a6ab34c1b231f8a97dfd2ab28cfafa875a6e7a4d96ff0d4f7085`.
  Each bundled SVG is unmodified and was checked against the release's
  [individual-file sizes and SHA-256 digests](https://unpkg.com/country-flag-icons@1.6.20/3x2/?meta).
- Notice: [pinned package LICENSE](https://unpkg.com/country-flag-icons@1.6.20/LICENSE),
  copied unmodified and cross-checked against the
  [upstream repository LICENSE](https://gitlab.com/catamphetamine/country-flag-icons/-/raw/master/LICENSE).
- Coverage: 237 SVG files (149,984 bytes), one matching code for each of the 237
  entities in `public/data/population-un-wpp-2024.json`. The mapping in
  `src/templates/population-ranking/flags.ts` uses the
  [ISO alpha-3 to alpha-2 cross-reference](https://github.com/pycountry/pycountry/blob/e974d00d5ead823a48d6944a6df1696e95e507e3/src/pycountry/databases/iso3166-1.json)
  plus the package's documented `XK` code for OWID's `OWID_KOS` (Kosovo).
  No dataset ID is unrepresented. Other IDs are unmapped; no fallback flag is
  inferred.
- Upstream codes outside this dataset (not bundled): `AC`, `AQ`, `AX`, `BQ-BO`,
  `BQ-SA`, `BQ-SE`, `BV`, `CC`, `CX`, `ES-CT`, `EU`, `GB-ENG`, `GB-NIR`,
  `GB-SCT`, `GB-WLS`, `GS`, `HM`, `IC`, `IO`, `NF`, `PN`, `SJ`, `TA`, `TF`,
  `UM`, `XA`, `XC`, `XO`.
