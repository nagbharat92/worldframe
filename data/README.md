# Population data

**Attribution:** United Nations, Department of Economic and Social Affairs, Population Division (2024). *World Population Prospects 2024, Online Edition*, including the Togo interim revision as identified by Our World in Data. Processed by Our World in Data; reshaped for Worldframe.

| Field | Details |
|---|---|
| Source | [Our World in Data: Population](https://ourworldindata.org/grapher/population-unwpp), [archived indicator documentation](https://archive.ourworldindata.org/20261102-112946/grapher/population-unwpp.html), [UN WPP downloads](https://population.un.org/wpp/downloads/) |
| Retrieved | 2026-12-03 from the OWID [CSV](https://ourworldindata.org/grapher/population-unwpp.csv) and [metadata](https://ourworldindata.org/grapher/population-unwpp.metadata.json); unmodified copies in `source/` |
| Coverage | 1950–2023 inclusive, annual historical estimates for 237 source countries and areas after excluding aggregates. No projections. |
| Measure | Total population in people, estimated on 1 July of each year. |
| Reuse | The [UN download catalog](https://population.un.org/wpp/assets/downloads.json) credits United Nations © 2024, under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). The [OWID chart documentation](https://ourworldindata.org/grapher/population-unwpp#how-to-cite) lists [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for OWID-produced material and defers to the original provider's terms for third-party data. This attribution does not imply endorsement. |

**Transform:** `npm run data:build` pivots the pinned CSV into a compact JSON array of person counts per country/area, in year order. It retains three-letter source codes plus the source's `OWID_KOS` identifier for Kosovo. It excludes regional, income-group, development-group and world aggregates. Names, integer values and units are unchanged from the OWID CSV. Missing or blank observations become `null`; this snapshot has none among its 17,538 selected country/area-year estimates. The output includes the input SHA-256, schema version and dataset ID. Run `npm run data:check` to compare the checked-in JSON byte-for-byte with a fresh transform. Do not silently replace the pinned CSV with whatever the live endpoint serves later.

**Presentation:** The names and geographic definitions follow the source, not a reconstruction of past borders. Bar lengths use a single dataset-wide scale. Fractional timeline positions linearly interpolate adjacent, available estimates and are marked “Between estimates”; they are not historical measurements. If either estimate is missing, the entity has no rank between those two years. Exact source years use the corresponding published estimate. Compact labels use K/M/B for thousands/millions/billions of people.
