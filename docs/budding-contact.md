# Glass separation and fusion

The Glass volume section of the [interactive showcase](https://alvenx.com/ui/#volume) uses the AlvenX studio lighting and material for a repeatable sequence of budding, contact and fusion.

1. The preview waits as one closed sphere. Click, tap or use Enter or Space to grow the second shape. The bridge narrows to zero and both outlines close. **Replay slow budding** starts a fresh sequence. When reduced motion is active, activation goes directly from the sphere to the two shapes.
2. Drag either shape. A shallow push flattens the facing edges and release restores both contours. Push farther to grow a thin bridge at the contact. The shape being held carries the fused volume and follows the same drag. A fresh tap on the fused surface opens the shape again.
3. Each body has its own **Size** and **Deformation** while separated. Set the two deformation values to 0 and 1 to compare a firm body with a soft one at the same contact depth. Both default to 0.62. In the fused state, **Size** applies to the single shape.
4. Tab to a glass shape and use the arrow keys to move it. Shift with an arrow key moves farther. The native sliders and their numeric fields have distinct accessible names for the two bodies. The preview's native text field remains mounted through fusion and opening, carrying its draft, selection and focus. Use the exposed glass around it to drag or open the shape.

## Geometry and rendering

The opening frame uses one analytic circular surface. The new lobe grows from inside the carrier. During the final connected phase, both centres hold steady as the union radius decreases. After the zero contour separates, the two centres move outward and the remaining blend goes to zero. The separated placement keeps the carrier near its last position within the stage bounds.

During contact, support planes estimate the local separating normal. Effective advance along that normal sets the compression envelope for each body. The smooth local cap flattens the facing edge, softly raises the nearby shoulders and approaches zero toward the far side. Both sides use their own deformation value. A small geometric gap remains below the size-dependent threshold, computed from uncompressed sizes and pointer travel.

At the threshold, opposed outline points determine the bridge position and axis. A local capsule grows from that gap while the other lobe moves into the active carrier. The carrier's logical centre follows the captured grab offset, constrained by the visible stage as the fused envelope grows. Stable body keys and one content subtree keep keyboard and text interactions independent of outline topology. Native keyboard and pointer input continue to work in the SVG fallback. Touch outside the glass can scroll the page.

The JavaScript hit test, fallback cubic contours and WebGL material use one signed-distance model. The local contact and bridge are a two-dimensional interaction approximation. The [thin-air-film contact study](https://doi.org/10.1017/jfm.2024.722), [early liquid bridge analysis](https://arxiv.org/abs/physics/9903017) and [Basilisk interface separation example](https://basilisk.fr/src/no-coalescence.h) informed the shape behavior. Sources checked 2026-12-11.

## Rebuild and compare

Run `npm ci`, `npm run check`, and `npm run build` from the kit. Open the built showcase at `#volume`. Start from the single sphere. Keep both sizes at 1, set deformation to 0 and 1, and push below the fusion threshold. The firm side keeps its contour and the soft side flattens near contact. Swap the settings and repeat. Drag each side past the threshold and continue the same drag. Confirm the active body stays with the pointer, one Size remains, and a fresh click on the glass can reopen it. Repeat with text selected in the preview field and with reduced motion.
