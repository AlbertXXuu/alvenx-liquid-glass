# Glass volume

[Try the text field](https://alvenx.com/ui/#volume). Click or tap the sphere to grow a text field. Click the sphere again to draw the field back into it. Reopen it to continue editing your draft.

- Drag the sphere or the exposed glass around the text. A light push flattens the facing edges. Release to let them relax, or push farther to merge the glass into the shape in your hand. Keep dragging to place it. A new tap opens it into the available space.
- Each shape has its own **Size** and **Deformation**. The controls follow the left and right positions when the field opens on the opposite side. Both deformation settings start at 0.62. Try 0 and 1 to compare them, then swap. A merged sphere has one size control.
- Tab to the sphere and press Enter or Space to open or recall the field. Arrow keys move a focused shape. Shift increases the step. The field uses native editing and retains its draft in the current page. Closing it dismisses focus. Reopening leaves the keyboard hidden until you focus the field.
- **Replay slow budding** shows the opening in three seconds. Reduced motion goes directly to the next state. Swipe the surrounding background to scroll.

## Shape and motion

The 1000 × 560 stage starts with a radius of 150 at (220.5, 280). A cap begins inside this sphere and expands along its free side. The original open composition places a chamber of half-size 255 × 210 at (699.5, 280), exponent 3.2. Text sits 38.2% down the chamber. A single input fades in once the chamber can hold it and accepts input before separation ends.

In `showcase/mobile-review/budding-contact-motion.ts`, opening takes 1080 ms. The chamber expands as the mother follows it, then both continue moving apart while the waist contracts. The axial distance at the saddle is half the free gap minus one quarter of the blend radius. These terms reach equality at 86%. A small area-preserving recoil settles at a 74-unit gap. The control shelf is mounted before the gesture so the sliders can appear without interrupting the pinch.

Time windows use cubic Bézier points (0,0), (1/3,0), (2/3,1), (1,1) with horizontal end tangents. During the 940 ms recall the chamber moves through first contact at 26%. For continuous centre velocity, the incoming segment ends at slope s with control ordinate 1 − s/3. The next starts with control ordinate a/3, where a scales s by the ratio of segment durations and the inverse ratio of travel distances. The last visible motion is the receiving sphere settling.

Pointer travel is measured relative to the unpressed surfaces. At 1.8 units apart both bodies start yielding. Each has its own response to the same load. The local setback uses a cubic falloff from the support point, leaving curvature in the contact patch. Material moves toward the two shoulders while the back pole remains fixed relative to its own centre. The logical clearance approaches 0.12 units plus numerical support margins. In the film the two surfaces receive light from one another, attenuating the exposed glass rim. They retain separate cubic hit regions. Releasing a light push spreads the two centres, lets the faces relax over 76% of a 330 ms return, and settles a 6.4% travel overshoot. Continuing past 34% of the smaller radius (clamped to 27–51 units) starts fusion. The size and deformation controls never trigger it.

Manual fusion takes 730 ms. A liquid bridge expands across the contact point from a radius of 1.25 to 60.25 stage units in the first 32% of the motion. Its transverse profile has continuous first and second derivatives. Between 12% and 55%, a cubic transition hands the entire local blend, including the span term, to the whole surface. Keeping the bridge broad as its influence fades prevents a narrow ridge in the reflection and silhouette. The shader, hit test and SVG path share this transition. The active shape follows the grab, with a bounded correction for an outer grip as the chamber shrinks to a sphere.

To check the handoff, `scripts/test-showcase-carrier.mjs` samples both orientations every 0.5% of the motion from 48% through 62%. It compares the outer edge on the contact axis with the mean of the two edges six units either side. A deviation of 0.5 stage units or more fails the check.

## Renderer and verification

The desktop stage uses a 5:3 frame with a fine pointer above 1000 CSS pixels. At a width of 1120 pixels the frame is 672 pixels high. The projection keeps a common scale on both axes. Compact touch layouts retain their original framing.

During diagonal compression the two centres can reach opposite limits. The solver spends the remaining separation along an available axis. When a sample cannot fit, the display keeps the last accepted pose. To reproduce the corner case, place the sphere at the lower left and the chamber at the upper right. Push the sphere to the right along the bottom edge, keep holding through contact and then release. Repeat in reverse and at both size limits.

The WebGL contact pass preserves each face's transmission. Two signed distances bound the patch. Pressure strengthens local shading, the light direction selects the brighter lip, and the opposing lip returns a softer reflection. The patch fades as the bridge opens. Compare stacked bodies at size 0.66 and deformation 0.62 under opposite light directions, then check separated and fully merged frames. The [PBRT reflection model](https://www.pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) and [microfacet discussion](https://www.pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory), reviewed December 16, 2026, informed the lighting cues. Their strengths are tuned for this display.

`src/budding-contact-geometry.ts` computes the signed field, hit test and closed cubic SVG paths. Neighbouring path segments have mirrored control handles at each endpoint. `src/volume-renderer.js` samples the equivalent field for coverage, normals, reflected studio light, refraction and shadow. `BuddingContactPreview.tsx` owns the input, controls, gesture capture and shared clock. The SVG fallback preserves interaction with simplified lighting.

This is an interactive 2.5D approximation. The [contact study](https://doi.org/10.1017/jfm.2024.722), [liquid bridge analysis](https://arxiv.org/abs/physics/9903017) and [Basilisk separation example](https://basilisk.fr/src/no-coalescence.h) informed the model. Sources reviewed December 11–14, 2026.

The [water-drop impact sequences in figure 3](https://ira.lib.polyu.edu.hk/bitstream/10397/99075/1/022114_1_online.pdf#page=6), reviewed December 14, 2026, inform the two-sided deformation and rebound. Pressure, timing, and film shading are interaction choices.

Run `npm ci`, `npm run check`, `npm run build` and `npm run test:contract`. In the built showcase, open the field, enter text, recall and reopen it. Test both drag directions, gentle contact, full fusion, a rim grab, keyboard movement and slow replay. Repeat on a narrow viewport, with reduced motion and with WebGL disabled. Hold just below the threshold, then release. Compare both outer bounds, shoulder extent and waist on a fixed 40 ms grid, retaining the source frame timestamps. Separate intentional holds from the motion itself.
