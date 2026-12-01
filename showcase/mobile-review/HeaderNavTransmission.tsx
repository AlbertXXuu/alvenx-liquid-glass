import {useEffect, useRef, type RefObject} from 'react';
import {attachHeaderTransmission, type GlassClock} from '../../src';

export function HeaderNavTransmission({header, clock}: {header: RefObject<HTMLElement | null>; clock: GlassClock}) {
  const output = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const shell = header.current, canvas = output.current;
    if (!shell || !canvas) return;
    return attachHeaderTransmission(shell, {
      canvas, clock,
      targetSelector: 'nav > a, nav > button, nav .lab-language button',
      labelSelector: ':scope > .lab-nav-label',
      compactProperty: '--lab-nav-compact-paint',
      inlineProperty: '--lab-nav-pill-inline',
      blockProperty: '--lab-nav-pill-block',
      cornerProperty: '--ax-corner-size',
    });
  }, [clock, header]);
  return <canvas ref={output} className="lab-header-ink" data-header-ink-canvas aria-hidden="true"/>;
}
