import { useLayoutEffect, type RefObject } from 'react';

/** Paint only. The native button/link and the volume still own activation and drag. */
export function useBuddingPress(host: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = host.current;
    if (!root) return;
    let clear = () => {};
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary || e.button !== 0 ||
          e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
      const action = e.target.closest<HTMLElement>('.glass-budding-trigger, .glass-budding-destination');
      const bud = action?.closest<HTMLElement>('[data-volume-budding]');
      if (!action || !bud || action.closest('[inert],[aria-hidden="true"],:disabled')) return;
      clear();
      const rect = action.getBoundingClientRect(), bounds = bud.getBoundingClientRect();
      // Keep the reflected light visible around a fingertip, outside the clipped face.
      bud.style.setProperty('--bud-x', (rect.left - bounds.left + rect.width / 2) + 'px');
      bud.style.setProperty('--bud-w', rect.width + 'px');
      bud.style.setProperty('--bud-h', rect.height + 'px');
      bud.dataset.budPress = action.tagName === 'BUTTON' ? 'mother' : 'chamber';
      const events = new AbortController();
      const options = { capture: true, passive: true, signal: events.signal };
      const start = performance.now();
      let timer: number | undefined;
      clear = () => {
        events.abort();
        window.clearTimeout(timer);
        delete bud.dataset.budPress;
      };
      const cancel = (event: PointerEvent) => { if (event.pointerId === e.pointerId) clear(); };
      const outsideTap = (event: PointerEvent) => Math.hypot(event.clientX - e.clientX, event.clientY - e.clientY) > 6;
      window.addEventListener('pointermove', event => { if (outsideTap(event)) cancel(event); }, options);
      window.addEventListener('pointercancel', cancel, options);
      window.addEventListener('lostpointercapture', cancel, options);
      window.addEventListener('blur', clear, options);
      window.addEventListener('pagehide', clear, options);
      document.addEventListener('visibilitychange', clear, options);
      window.addEventListener('pointerup', event => {
        if (event.pointerId !== e.pointerId) return;
        // Keep quick taps visible for at least one paint without deferring the click.
        const remaining = 88 - (performance.now() - start);
        if (outsideTap(event) || remaining <= 0) return clear();
        window.removeEventListener('lostpointercapture', cancel, true);
        timer = window.setTimeout(clear, remaining);
      }, options);
    };
    root.addEventListener('pointerdown', down, { capture: true, passive: true });
    return () => { clear(); root.removeEventListener('pointerdown', down, true); };
  }, [host]);
}
