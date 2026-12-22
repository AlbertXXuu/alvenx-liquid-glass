<p align="center"><img src="assets/brand/alvenx-wordmark.svg" width="250" alt="AlvenX" /></p>

# AlvenX Liquid Glass

React 19 components for refractive controls, continuous glass contours and editable surfaces.

**[Open the live showcase](https://alvenx.com/ui/)** · [Design language](docs/design-language.md) · [Integration guide](docs/integration.md) · [Performance comparison](https://alvenx.com/ui/docs/hover-comparison.html)

[![AlvenX glass controls](public/social-preview.png)](https://alvenx.com/ui/)

## Choose a version

| Goal | Source tag | Installable package |
| --- | --- | --- |
| Use the stable library described on `main` | [v1.4.1](https://github.com/AlbertXXuu/alvenx-liquid-glass/tree/v1.4.1) · `b3bca3c` | [alvenx-liquid-glass-1.4.1.tgz](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/download/v1.4.1/alvenx-liquid-glass-1.4.1.tgz) |
| Reproduce the website homepage entrance | [ui-explore-spring-20261216](https://github.com/AlbertXXuu/alvenx-liquid-glass/tree/ui-explore-spring-20261216) · `1df86e7` | [alvenx-liquid-glass-1.5.0-agent.20.tgz](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/download/ui-explore-spring-20261216/alvenx-liquid-glass-1.5.0-agent.20.tgz) |
| Reproduce the current interactive showcase | [ui-menu-legibility-20261223](https://github.com/AlbertXXuu/alvenx-liquid-glass/tree/ui-menu-legibility-20261223) · `0143b3a` | [alvenx-liquid-glass-1.5.0-agent.25.tgz](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/download/ui-menu-legibility-20261223/alvenx-liquid-glass-1.5.0-agent.25.tgz) |

The stable release includes `VolumeBuddingLink` with independent pulling and spring return. The [1.4.1 publication record](docs/releases/1.4.1/publication.md) documents that release. The later preview adds touch feedback, the editable text lens and the interactive glass separation and fusion demo. Choose one version of the package per application.

The [homepage entrance manifest](https://alvenx.com/ui/homepage-entry-manifest.json) identifies the installed component. The [showcase manifest](https://alvenx.com/ui/showcase-manifest.json) identifies the deployed build. Compare `sourceCommit` in each with the chosen tag. The homepage points to `1df86e71b16060333aa58272aad6957e80b994d1`. The showcase points to `0143b3ab42eb9bb62b5e52d32ad576f0d0569600` after the December 23, 2026 release. [Showcase .24](https://alvenx.com/ui/releases/ui-safari-edges-20261223/), [showcase .23](https://alvenx.com/ui/releases/ui-ax-favicon-20261222/), [showcase .22](https://alvenx.com/ui/releases/ui-iphone-volume-20261222/), [showcase .21](https://alvenx.com/ui/releases/ui-iphone-safari-20261222/), and [showcase .20](https://alvenx.com/ui/releases/ui-explore-spring-20261216/) remain available at their fixed URLs. The preview descends from the stable source and builds independently.

## Run from source

Use Node.js 22.13 or later in the 22.x line and npm. Clone the selected tag into a new directory.

```sh
git clone --branch v1.4.1 --single-branch https://github.com/AlbertXXuu/alvenx-liquid-glass.git glass-stable
cd glass-stable
```

For the [published showcase](https://alvenx.com/ui/releases/ui-menu-legibility-20261223/), start from the same parent directory and choose this checkout instead.

```sh
git clone --branch ui-menu-legibility-20261223 --single-branch https://github.com/AlbertXXuu/alvenx-liquid-glass.git glass-showcase
cd glass-showcase
```

Run these commands in the selected checkout.

```sh
npm ci
npm run check
npm run build
npm run preview
```

Open [the production build](http://127.0.0.1:4174/). For live editing, stop the preview server and run `npm run dev` at [port 5174](http://127.0.0.1:5174/). The build writes the library and types to `dist/` and the demonstration to `site-dist/`. The [showcase ZIP](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/download/ui-menu-legibility-20261223/alvenx-ui-menu-legibility-20261223.zip) contains the website overlay with versioned asset paths. Use the source build above to run the demo locally.

## Stable library components

- `VolumeBuddingLink` provides the [glass entrance](docs/budding-volume.md) with a native link, an optional early activation script and independent local pulls.
- `BuddingLink`: one continuous mother/neck/chamber, native reveal/link semantics and real layout growth.
- `MenuToggle`: canonical two-line mobile navigation, a native 44 px button with controlled disclosure state.
- `LiquidControl`: contour-matched button, field, lens and circular control surfaces.
- `GlassSlider`, `GlassSwitch`, `GlassNumber`: continuous gestures, bounded overdrag, release-only spring return and validated numeric drafts.
- `VolumeStage`: mother form, soft connection and expanding content chamber, with opt-in first-visible budding and a canvas pixel budget.
- `GlassClock` and `useGlassSettings`: shared activity scheduling, visibility handling, settings persistence and reduced motion.
- `ControlledScene` and `ControlledSource`: opt-in shared SVG sources for displacement inside a lens, including engines where SVG backdrop displacement is unavailable.
- Scoped CSS, blue/indigo/violet tokens, canonical AlvenX assets, Instrument Sans and MiSans with their individual licenses.

Large forms use an analytic 2.5D environment approximation. Smaller controls can refract the browser backdrop where supported. The stable demo also shows displacement of a registered SVG scene. See the [compatibility contract](docs/compatibility.md).

## Install in a React 19 app

Use React 19 and React DOM 19. Download the selected tarball above into the app directory. Check its SHA-256 against `SHA256SUMS.txt` on the [stable release](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/tag/v1.4.1), [homepage release](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/tag/ui-explore-spring-20261216), or [showcase release](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/tag/ui-menu-legibility-20261223). The package is distributed through GitHub Releases with all rights reserved. It is unpublished on the npm registry.

For the stable package, run this in the consuming app.

```sh
npm install ./alvenx-liquid-glass-1.4.1.tgz
```

Choose one preview package for your app. Install .20 to reproduce the homepage entrance.

```sh
npm install ./alvenx-liquid-glass-1.5.0-agent.20.tgz
```

Install .25 to reproduce the current showcase components.

```sh
npm install ./alvenx-liquid-glass-1.5.0-agent.25.tgz
```

To test your own changes, run `npm run build` and `npm run pack:kit` in the source checkout. Copy the generated `.tgz` from `releases/` into the app directory and run the matching install command. Release checksums apply to the published files.

```tsx
import {
  GlassSlider,
  LiquidControl,
  useGlassSettings,
} from '@alvenx/liquid-glass';
import '@alvenx/liquid-glass/styles.css';
import '@alvenx/liquid-glass/fonts.css';

export function GlassExample() {
  const { clock, settings, updateSettings, reset } = useGlassSettings({
    storageKey: 'example-project:glass:v1',
  });

  return (
    <section className="alvenx-design">
      <GlassSlider
        id="interactionStrength"
        label="Interaction strength"
        min={0}
        max={4}
        step={0.1}
        unit="×"
        value={settings.interactionStrength}
        clock={clock}
        onChange={(value) => updateSettings({ interactionStrength: value })}
      />
      <LiquidControl id="example-reset" className="example-reset" clock={clock} onClick={reset}>
        Reset defaults
      </LiquidControl>
    </section>
  );
}
```

The host owns layout, control dimensions and actions:

```css
.alvenx-design .example-reset { width: 148px; height: 44px; }
```

For SSR, custom backgrounds, alternate rendering and lifecycle guidance, read the [integration guide](docs/integration.md). Public visibility does not itself grant a reuse license; see the license section below.

## Verification and measured limits

```sh
npm run check
npm run build
npm run test:contract
npm run test:runtime
node scripts/verify-kit.mjs --baseline-only
npm run pack:kit
npm run test:install
```

The original v6 acceptance manifest is preserved with its 41 files. Contract tests compare current geometry and endpoints against that frozen source. Runtime checks cover clock cadence, pixel budgets and exact normal-map output; a fresh consumer install checks package exports and the README example.

The measured 1.1.0 → 1.1.1 sustained-hover case reduced median scripting occupancy **32.75% → 25.47%**, and total main-thread occupancy **57.64% → 54.96%**. Three settled-state image comparisons were pixel-identical. This is one documented desktop scenario, not a universal performance guarantee. See the [self-contained comparison](docs/hover-comparison.html) for the method, samples and visual evidence.

Automatic backdrop rendering selects SVG backdrop refraction in validated Chromium environments and compatible native/flat appearances elsewhere. Explicit registered scenes use ordinary SVG source displacement independently of that backdrop policy. The versioned evidence covers Windows Chromium, Firefox and Playwright WebKit within its stated scenarios; physical Safari/iOS, Combo Touch, OS IME, assistive technology and sustained mobile power use remain validation work. The 1.2.0 scoped tap-highlight change targets the native grey overlay reported on iPad, while retaining authored press response, keyboard focus and text editing; Windows WebKit cannot certify the iOS-specific overlay's disappearance. See [compatibility](docs/compatibility.md) and [runtime quality](docs/runtime-quality.md).

Raw machine-specific audit files stay local in ignored `docs/validation/`; the public comparison embeds its relevant screenshots and measurements. Source checks regenerate their own reports. Historical validation is identified by version rather than presented as a test of later changes.

With Playwright CLI available, run the real showcase header, narrow-layout and navigation checks against the matching local build from this branch.

```sh
playwright-cli -s=glass-qa open http://127.0.0.1:5174/
playwright-cli -s=glass-qa run-code --filename=scripts/showcase-browser-qa.cjs
playwright-cli -s=glass-qa close
```

## Documentation and source map

| Path | Purpose |
| --- | --- |
| [Design language](docs/design-language.md) | Contour, edge light, typography, B endpoints and numeric input contracts |
| [Integration](docs/integration.md) | React API, host responsibilities and adaptation points |
| [Navigation](docs/navigation.md) | Canonical two-line disclosure, focus, keyboard and host layout responsibilities |
| [Runtime quality](docs/runtime-quality.md) | Scheduling, buffers, cache, pixel budgets and measured costs |
| [Compatibility](docs/compatibility.md) | Rendering probes, automatic selection and validation boundaries |
| [Baseline and checklist](docs/baseline-and-checklist.md) | Acceptance identity and versioned checks |
| [1.3.2 release record](docs/releases/1.3.2/README.md) | Historical opening, playback and language selection |
| [1.4.0 homepage record](docs/releases/1.4.0/publication.md) | Accepted entrance source, deployment, package and browser evidence |
| [1.4.1 interaction record](docs/releases/1.4.1/publication.md) | Local pulling, independent lobes and release checks at publication |
| [Development archive](docs/maintenance/archive-20261023/README.md) | Completed intermediate work, retained sources and reversible local retrieval |
| [1.2.0 release record](docs/releases/1.2.0/README.md) | Historical production changes, publication identities and device acceptance boundaries |
| [Attribution](docs/attribution.md) | References and individual asset notices |
| `src/`, `styles/`, `tokens.json` | Library implementation and scoped styles |
| `showcase/` | Editable public playground; build emits `site-dist/` |
| [SKILL.md](SKILL.md) | Project-local instructions for subsequent design work |

## License and attribution

Copyright © 2026 AlvenX. Source and design are publicly viewable with **all rights reserved**, as explicitly confirmed by the owner on 2026-10-18; no open-source reuse license is granted; `license: UNLICENSED` and `private: true` prevent accidental npm publication. This is not an MIT-licensed project. Brand assets and fonts retain their separate terms. Instrument Sans uses SIL OFL 1.1; MiSans uses its own bundled agreement. Preserve all notices. See [LICENSE-NOTICE.md](LICENSE-NOTICE.md).

The optical studies by [Kube](https://kube.io/blog/liquid-glass-css-svg/) and [Apple's Liquid Glass design session](https://developer.apple.com/videos/play/wwdc2025/219/) informed the research. This is AlvenX's implementation and design language; it does not use Apple's native renderer.

The accepted homepage entrance is available as [`VolumeBuddingLink`](docs/budding-volume.md), including its server-rendered first frame and reversible toggle. The original `BuddingLink` remains available.
