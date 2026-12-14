# Glass volume

[Try the text field](https://alvenx.com/ui/#volume). Click or tap the sphere to grow a text field. Click the sphere again to draw the field back into it. Reopen it to continue editing your draft.

- Drag the sphere or the exposed glass around the text. A light push flattens the facing edges. Release to let them relax, or push farther to merge the glass into the shape in your hand. Keep dragging to place it. A new tap opens it into the available space.
- Each shape has its own **Size** and **Deformation**. The controls follow the left and right positions when the field opens on the opposite side. Both deformation settings start at 0.62. Try 0 and 1 to compare them, then swap. A merged sphere has one size control.
- Tab to the sphere and press Enter or Space to open or recall the field. Arrow keys move a focused shape. Shift increases the step. The field uses native editing and retains its draft in the current page. Closing it dismisses focus. Reopening leaves the keyboard hidden until you focus the field.
- **Replay slow budding** shows the opening in three seconds. Reduced motion goes directly to the next state. Swipe the surrounding background to scroll.

## Shape and motion

The 1000 × 560 stage starts with a radius of 150 at (220.5, 280). A cap begins inside this sphere and expands along its free side. The original open composition places a chamber of half-size 255 × 210 at (699.5, 280), exponent 3.2. Text sits 38.2% down the chamber. A single input fades in once the chamber can hold it and accepts input before separation ends.

In `showcase/mobile-review/budding-contact-motion.ts`, opening takes 1080 ms. During the last connected interval, from 64% to 86%, the two centres hold still as the blend decreases from 160 to 110. The 55-unit gap then crosses the pinch threshold. A short recoil takes the two closed contours to a gap of 74. Time windows use cubic Bézier points (0,0), (1/3,0), (2/3,1), (1,1) with horizontal end tangents. The release response uses two such windows with a small overshoot. Pointer position maps directly to the captured grip.

A tap recalls the chamber over 940 ms. The approach finds tangency along the path to the mother sphere. Manual fusion uses contact pressure from travel beyond the supporting planes. The 1.8-unit gap persists until travel reaches 34% of the smaller radius, clamped to 27–51 units. Local compression and shoulder displacement decay toward the far side. The size and deformation controls never trigger fusion.

On contact a local blend of the two surfaces expands transversely at the nearest pair of points. The same blend shapes the interior height and the silhouette, avoiding an independent reflection in the bridge. Manual fusion takes 730 ms. The active shape follows the grab, with a bounded correction for an outer grip as the chamber shrinks to a sphere.

## Renderer and verification

`src/budding-contact-geometry.ts` computes the signed field, hit test and closed cubic SVG paths. Neighbouring path segments have mirrored control handles at each endpoint. `src/volume-renderer.js` samples the equivalent field for coverage, normals, reflected studio light, refraction and shadow. `BuddingContactPreview.tsx` owns the input, controls, gesture capture and shared clock. The SVG fallback preserves interaction with simplified lighting.

This is an interactive 2.5D approximation. The [contact study](https://doi.org/10.1017/jfm.2024.722), [liquid bridge analysis](https://arxiv.org/abs/physics/9903017) and [Basilisk separation example](https://basilisk.fr/src/no-coalescence.h) informed the model. Sources reviewed December 11–14, 2026.

Run `npm ci`, `npm run check`, `npm run build` and `npm run test:contract`. In the built showcase, open the field, enter text, recall and reopen it. Test both drag directions, gentle contact, full fusion, a rim grab, keyboard movement and slow replay. Repeat on a narrow viewport, with reduced motion and with WebGL disabled.
