/**
 * Ambient background.
 *
 * Replaces `BackgroundThemeWrapper`, which mounted one of two always-animating decorative
 * layers behind every route: `RippleGrid` (a 2D-canvas rainbow ripple grid) in light mode and
 * `LightRays` (a 448-line `ogl`/WebGL shader emitting cyan volumetric rays from top-centre,
 * following the mouse) in dark mode.
 *
 * What removing them bought, concretely:
 *   - A leak. `RippleGrid`'s effect started a `requestAnimationFrame` loop and its cleanup
 *     removed the resize and mousemove listeners but never called `cancelAnimationFrame`. Every
 *     theme switch unmounted the component and orphaned a permanent 60fps canvas loop; toggling
 *     five times left five loops compositing forever. (`LightRays` did cancel its frame
 *     correctly — the leak was specific to `RippleGrid`.)
 *   - Continuous GPU and main-thread work for the entire session, on every route, including on
 *     battery-powered devices.
 *   - A WCAG 2.3.3 failure: neither layer consulted `prefers-reduced-motion`, so users who had
 *     asked their OS to suppress motion got perpetual motion anyway.
 *   - A ~30KB `ogl` dependency that existed solely to render decoration.
 *   - 590 of roughly 1,900 non-shadcn component lines — 31% of the component code was
 *     background.
 *   - And it was miswired: the wrapper branched on `theme`, not `resolvedTheme`, and the
 *     configured default is `"system"`, so light-mode visitors were served the cyan dark-mode
 *     shader.
 *
 * What replaces it: a radial brand wash plus a masked grid, expressed entirely in themed
 * tokens (`app-ambient` in globals.css). No JavaScript, no animation frames, correct in both
 * themes because the tokens flip with `.dark`, and it needs no reduced-motion handling because
 * it does not move. This is how Linear, Vercel and Stripe actually establish depth — the
 * background is not the content.
 *
 * `aria-hidden` and `pointer-events-none` because it is purely decorative: it must not appear
 * in the accessibility tree and must never intercept a click.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-ambient app-ambient"
      // `contain: strict` tells the browser this element cannot affect layout or paint
      // outside its own box, so it is skipped during layout of the rest of the page.
      style={{ contain: "strict" }}
    />
  );
}
