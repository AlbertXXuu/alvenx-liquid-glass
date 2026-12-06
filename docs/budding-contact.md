# Glass separation and fusion

The Glass volume section of the [interactive showcase](https://alvenx.com/ui/#volume) reproduces separation, compression and fusion with the same studio lighting and materials as the original volume.

1. Use **Replay slow budding** to watch the bridge narrow until two closed shapes separate. With reduced motion, **Reset shapes** moves directly to the separated state.
2. Drag either shape. A shallow push compresses the bodies and release restores their independent contours. Push farther to cross the fusion threshold. The fused shape can continue moving during the same drag.
3. Each body has its own **Size** and **Deformation** while separated. Set the two deformation values to 0 and 1 to compare a firm body with a soft one at the same contact depth. Both default to 0.62. In the fused state, **Size** applies to the single shape.
4. Tab to a glass shape and use the arrow keys to move it. Shift with an arrow key moves farther. The native sliders and their numeric fields have distinct accessible names for the two bodies.

## Geometry and rendering

The original motion reduced the raw gap near the end while increasing the radius of the smooth union. The apparent waist grew again and the bodies remained connected. The new connected phase holds both centres steady while reducing the union radius. After the signed-distance contour splits, the centres move outward and the remaining blend goes to zero.

During contact, the projected support distances define the first allowed touch. The effective advance beyond those distances drives the compression envelope for each body. Both sides evaluate that envelope using their own deformation values. Their contours remain distinct below the size-dependent fusion threshold. The threshold is computed from the uncompressed bodies and does not depend on either deformation value or on hardware pressure.

The JavaScript hit and SVG fallback paths use the same signed-distance field as the WebGL material. The original renderer remains available for existing consumers. Native keyboard and pointer input stay available in the SVG fallback. The main scene and its control groups adapt to the viewport, and touch outside the shape can scroll the page.

## Rebuild and compare

Run `npm ci`, `npm run check`, and `npm run build` from the kit. Open the built showcase at `#volume`. Keep both sizes at 1, move one deformation to 0 and the other to 1, then push below the fusion threshold. Confirm that the firm body's radii stay stable and the soft body flattens. Swap the controls and repeat. Check that adjusting either Size while separated leaves two contours, and that pushing beyond the threshold replaces the two control groups with one Size.
