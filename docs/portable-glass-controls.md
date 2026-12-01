# Portable Liquid Glass controls

Use the canonical `styles/brand-interface.css` for the product header geometry and the separately exported `@alvenx/liquid-glass/glass-controls.css` for the material. The [original interactive showcase](https://alvenx.com/ui/) is the visual reference.

| Hook | Use |
| --- | --- |
| `ax-glass-system` | Set on the app or document root to share the light phase |
| `ax-product-header ax-glass-chrome` | Apply to the canonical product header shell |
| `ax-glass-nav-item` | Apply to a native header control with a transparent resting surface |
| `ax-glass-nav-label` | Wrap a label when the native hit target spans a wider menu row |
| `ax-glass-action` | Apply to a native button or link whose surface should remain visible |
| `ax-glass-menu` | Apply to the positioned shell of a native disclosure or menu |

Eight cubic segments describe each control frame in CSS capable browsers. Decorative fill and the thin directional rim share the outline. The light orbits in 48 seconds, starting at the same position as the showcase. Reduced motion and forced colors preserve native interactions and visible focus. The host owns labeling, disabled and selected state, keyboard behavior, layout, and wordmark activation. The standalone CSS paints the actual backdrop and adds no input or rendering service.

Run `npm run build:evidence-demos` to reproduce the three on-domain viewers. The [viewer source and frozen inputs](../showcase/evidence-demos/README.md) supply the evidence and reproduction steps.
