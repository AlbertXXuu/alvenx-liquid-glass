<p align="center"><img src="assets/brand/alvenx-wordmark.svg" width="250" alt="AlvenX" /></p>

# AlvenX Liquid Glass

Full pearl volumes, refractive controls, and continuous motion. An independent React 19 design kit with a live material playground, a precise design specification, and measured rendering evidence.

The [1.5.0-agent.22 showcase release](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/tag/ui-iphone-volume-20261222) uses Safari's native pull on iPhone and keeps the iPad refresh gesture. The phone presentation blends its viewport edges into the theme color, defers the contact renderer until its stage enters view, and limits idle lighting updates to 12 per second. On iPhone the volume presents each finished WebGL frame through a 2D canvas so the surface stays visible through viewport changes. The touch and animation paths render on their usual clock. Run `npm ci`, `npm run build`, and `npm run preview` from that tag to reproduce the showcase.

**Local Agent reuse package:** `1.5.0-agent.1` packages the selected B renderer and the zero-blur edge correction the owner reviewed in `4bda813`. It exposes the existing renderer and geometry helpers already used by the Agent vendor fork. Install the local tarball and use the [Agent integration guide](docs/agent-integration.md). See [B integration and limits](docs/balanced-optics.md) for the registered-scene contract.

**[Explore the live showcase](https://alvenx.com/ui/)** · [Design record](docs/design-record.en.md) · [Design record in Simplified Chinese](docs/design-record.md) · [Design language](docs/design-language.md) · [Integration guide](docs/integration.md) · [Performance comparison](https://alvenx.com/ui/docs/hover-comparison.html)

The [cross-project browser evidence demos](showcase/evidence-demos/README.md) share the portable Liquid Glass header and control stylesheet. Their input records come from already published project evidence.

[![The live AlvenX pearl volume and glass controls](public/social-preview.png)](https://alvenx.com/ui/)

**Design archive:** [`ui-assets-20261125`](https://github.com/AlbertXXuu/alvenx-liquid-glass/releases/tag/ui-assets-20261125) fixes the design record, interactive showcase source and public reproduction evidence together. The [showcase design record](https://alvenx.com/ui/#asset-record) is the browser reading entry. The [homepage publication record](docs/releases/1.4.3/README.md) documents the independently pinned **1.4.3 VolumeBuddingLink**.

The [R6 startup review](docs/reviews/2026-10-22/budding-entry/r6/publication.md) and [R7 continuous-material review](docs/reviews/2026-10-22/budding-entry/r7/publication.md) preserve the owner-accepted [R5 curved chamber](docs/reviews/2026-10-22/budding-entry/r5/publication.md). Their first frame, shader readiness, reversible toggle and mobile-edge correction were promoted into 1.4.0. Static visibility is distinct from live material readiness; no literal zero delay is claimed. Physical iOS experience remains separate from browser emulation.

Version **1.3.2** brings the horizontal demonstration into the opening view. A compact gradient title and Replay control replace the long introduction and separate first-section heading. Slow budding plays once when the stage first becomes visible in the foreground; Replay then starts another cycle. The showcase defaults to English and offers a dedicated Language selector for a complete Chinese presentation, with MiSans readiness checked before switching. The reusable `MenuToggle` preserves the official site's two-line navigation pattern. See [the 1.3.2 record and validation status](docs/releases/1.3.2/README.md).

Version **1.3.0** added the original reusable `BuddingLink`: one empty mother form grows through a soft connection into a native link chamber, using the existing actual-backdrop glass material. Its API remains available; the homepage now uses `VolumeBuddingLink` in that position. See [the historical 1.3.0 record](docs/releases/1.3.0/README.md).

Version **1.3.1** moved only the typed-text start inside the existing message field. Its field dimensions, contour, send button and placement remain the accepted baseline; none of the independent A/B/C sizing variants was selected. See [the measured correction](docs/releases/1.3.1/README.md). Authoring specifications are in Chinese; product and demonstration copy defaults to English, with Chinese available by explicit choice in the current source showcase.

The [19 October review ledger](docs/reviews/2026-10-19/README.md) preserves the rejected R1, intermediate self-review, R2/R3 screenshots, source snapshots and their original acceptance status. Those historical review URLs and records remain separate from the current release. Neither publication nor this revision changes the recorded v6 acceptance or grants a reuse license.

The current showcase keeps the volume, motion controls and material parameters in one section with normal document scrolling. Expanding Surface parameters does not pin, resize or restyle the horizontal form. The default specimen uses English; editing it in Chinese retains immediate native drafts, IME composition and font-ready specimen updates. Ask anything keeps its local message Easter egg. The homepage entrance remains between Explore the work and GitHub, revealing its “explore me!” chamber through continuous growth.

## Try it locally

Use Node.js **22.13+** (or Node 20.19+ supported by the kit), npm, and React 19:

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:5174/`. Drag the sliders beyond their endpoints, re-grab during the return, move the lens across text, and edit the material values directly. Reset restores the material defaults, including **glass background opacity 0.3**. Both blur ranges remain **0–6 px**.

In **Components → Text refraction**, edit the text directly in the scene and drag the glass over it, or move the glass with the arrow keys. On the validated Chromium path, the lens uses bilinear sampling to displace a scene raster based on the native input's measured layout and the current stage lighting. The [text lens implementation and rollout notes](docs/text-lens.md) cover the cubic contour and timing, fallback, browser checks, and static `/ui/` build.

## What is included

- `BuddingLink`: one continuous mother/neck/chamber, native reveal/link semantics and real layout growth.
- `MenuToggle`: canonical two-line mobile navigation, a native 44 px button with controlled disclosure state.
- `LiquidControl`: contour-matched button, field, lens and circular control surfaces.
- `GlassSlider`, `GlassSwitch`, `GlassNumber`: continuous gestures, bounded overdrag, release-only spring return and validated numeric drafts.
- `VolumeStage`: mother form, soft connection and expanding content chamber, with opt-in first-visible budding and a canvas pixel budget.
- `GlassClock` and `useGlassSettings`: shared activity scheduling, visibility handling, settings persistence and reduced motion.
- `ControlledScene` and `ControlledSource`: opt-in shared SVG sources for displacement inside a lens, including engines where SVG backdrop displacement is unavailable.
- Scoped CSS, blue/indigo/violet tokens, canonical AlvenX assets, Instrument Sans and MiSans with their individual licenses.

Large forms use an analytic 2.5D environment approximation. Small glass controls can refract the actual browser backdrop where supported. Components can also use explicitly registered SVG or Canvas scenes. The text refraction study retains a native input and registers its current text and stage lighting for the transmission layer. See the [compatibility contract](docs/compatibility.md).

## Use in another React project

Build and create a local package; the versioned tarball can be installed directly. The package is **not published to the npm registry**.

```sh
npm run build
npm run pack:kit
# In your React 19 project:
npm install ./alvenx-liquid-glass-1.5.0-agent.22.tgz
```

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

With Playwright CLI available, run the real showcase header, narrow-layout and navigation checks against an open local or public showcase:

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
| [1.3.2 release record](docs/releases/1.3.2/README.md) | Current opening, first-visible budding, explicit language selection and validation status |
| [1.4.0 homepage record](docs/releases/1.4.0/publication.md) | Accepted entrance source, deployment, package and browser evidence |
| [1.4.1 interaction record](docs/releases/1.4.1/publication.md) | Local pulling, independent lobes, release and current production checks |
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

[Functional modules and native browser entry](docs/functional-modules.md)

[Glass separation and fusion](docs/budding-contact.md)
