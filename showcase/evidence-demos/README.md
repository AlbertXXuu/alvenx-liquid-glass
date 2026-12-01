# Browser evidence demos

These viewers render frozen public evidence on the AlvenX website. Native controls select comparison views. The local studios remain the entry point for running experiments and calibrations.

| Viewer | Frozen input |
| --- | --- |
| BrowserAgentRegression | [Public calibration aggregate](https://github.com/AlbertXXuu/BrowserAgentRegression/blob/8e2f20454b8fe2adde2305d7e6a3d0cd3900583c/src/browser_agent_regression/assets/evidence/studio-v1.json) |
| PhysGauge | [Public Studio aggregate](https://github.com/AlbertXXuu/PhysGauge/blob/110df3b8dbd91f1a9c060512aedcd4e6faca87bf/src/physgauge/assets/evidence/studio-v1.json) |
| OpenMultimodalLab | Public frozen [run summary](https://github.com/AlbertXXuu/OpenMultimodalLab/blob/d56e339936a03a683b8aa0eac54063c436c3ad7d/docs/reports/v1.0.0-candidate/run-summary.csv) and [category summary](https://github.com/AlbertXXuu/OpenMultimodalLab/blob/d56e339936a03a683b8aa0eac54063c436c3ad7d/docs/reports/v1.0.0-candidate/category-summary.csv) |

The first two records are exact aggregate copies. The OpenMultimodalLab record projects the displayed columns from its two CSV files. The viewers have no execution or upload endpoint. To regenerate the committed records, run `python scripts/import-frozen-evidence.py path/to/bar.json path/to/physgauge.json path/to/oml/report-directory`. The importer checks each original against its pinned SHA-256.

Run `node scripts/build-evidence-demos.mjs` from the repository, then serve `site-dist` with a static HTTP server. Open `/demos/browser-agent-regression/`, `/demos/physgauge/`, and `/demos/openmultimodallab/`. Use `?lang=zh-CN` for the Chinese interface. The shared header uses the AlvenX brand contour. The same 48-second light field paints the rim and buttons, with a fixed phase when reduced motion is set. The native wordmark moves the current document to its top while preserving the URL and active comparison.

With Playwright and Chrome available, run `node scripts/evidence-demo-qa.cjs http://127.0.0.1:5461` against the static HTTP server. Set `ALVENX_PLAYWRIGHT_MODULE` to an installed module path when needed.
