# Homepage volume entrance

`VolumeBuddingLink` promotes the owner-accepted R7 entrance (source
`82de4e4cae458dd716ef3462c9c94192d1114265`) without changing the original
`BuddingLink` or the `/ui/` showcase. Import both `styles.css` and
`budding-volume.css`, and render inside `.alvenx-design` with a shared clock.

```tsx
import { VolumeBuddingLink, useGlassSettings } from '@alvenx/liquid-glass';
import '@alvenx/liquid-glass/styles.css';
import '@alvenx/liquid-glass/budding-volume.css';

export function Entrance() {
  const { clock } = useGlassSettings({ storageKey: 'my-entrance' });
  return <span className="alvenx-design">
    <VolumeBuddingLink id="home-entrance" clock={clock} href="/ui/" />
  </span>;
}
```

The mother is 54 CSS pixels, or 44 at viewport widths at most 360 pixels.
The accepted `explore me!` label and its measured optical margins are fixed.
Actual occupied width pushes the following item. Keep the discovery pair on
its own row on narrow screens; do not absolutely position the adjacent link.
The mother toggles, including during animation. An opening destination becomes a native pointer and keyboard target once both visible dimensions are at least 44 CSS pixels and the label reaches 60% opacity (growth 0.92). The moving target uses the same rendered box for activation and its pointer cursor. Closing disables the destination immediately. Detached hover and press are
independent. Version 1.4.1 adds bounded, touch-centered deformation and damped
release. Approaching either lobe shapes that lobe; holding and pulling captures
the primary pointer. Movement beyond 6 CSS pixels consumes the activation, so a
drag does not toggle or navigate. The next ordinary tap or click still works.
The contour, material profile and native clip use the same deformed path; text
stays native and readable. The background remains scrollable on touch devices.
Outside activation, Escape and leaving the viewport close it.
Reduced motion settles immediately, and native keyboard focus remains visible.

The SSR image is the accepted closed shader frame, with the same continuous
soft contact shadow used by the live body. The reference material combines
native backdrop optics with the large form's analytic 2.5D blue/violet
environment. It is not a physically unified 3D renderer. Geometry, shader,
first-frame pixels and the final mobile shadow fix retain R7 behavior. Resting
and growth geometry are checked against R7 across both responsive sizes; the
new interaction changes the transient surface, not the accepted resting form.

For a server-rendered entrance above the fold, optionally copy the package's
`budding-early.js` export to a versioned, same-origin static URL and load it as
an external classic deferred script. Set `earlyActivation` on **one** entrance
per document. This preserves an early or held activation across hydration;
without the script, the initial native anchor still navigates to `href`.
No JavaScript also leaves a visible, usable native destination. Network and
unsupported-driver shader compilation are not promised to take zero time.
The host should verify its CSP, production SSR and client routing behavior.

### Touch feedback

The entrance and the showcase share the per-face TouchPulse in
`src/budding-volume/motion.ts`. The contour, material, shadow and label grow
together while the native target and adjacent links keep their positions.
At 76 ms the requested scale reaches 1.082, settles through 1.045 to 1.05,
then returns through 0.989 and 1.004 to 1 over 250 ms after release.
The boundary limits local movement to 4.8 CSS px. A quick tap can finish
the rise while the native action starts. Movement beyond 6 CSS px or a
cancel returns directly to rest. Reduced motion uses a fixed 1.025 while
held. Touch uses the existing material and text colors.

On a touch viewport, compare each face before contact, at the first paint,
after 100 ms and after cancellation. Check the link during expansion, drag
past the tap tolerance and release, then verify a fresh tap navigates once.
Run the touch checks in `scripts/volume-budding-interaction-qa.cjs` on an
isolated preview. Reference material reviewed December 16, 2026 includes
[Apple's button guidance](https://developer.apple.com/design/human-interface-guidelines/buttons)
and [Pointer Events Level 3](https://www.w3.org/TR/pointerevents3/).

Rights remain reserved / UNLICENSED. No registry publication is authorized.
