import {acquireBalancedOptics, type BalancedSource} from './balancedOptics';
import {paintControlInk} from './controlInk';
import {cubicFramePath} from './geometry';
import {GlassClock} from './GlassClock';
import {interactionCurve} from './interactionCurve';

const defaultTargets = '.ax-glass-nav-item, [data-ax-nav-item]';
const defaultLabels = '.ax-glass-nav-label, [data-ax-nav-label]';
const hoverDuration = 150;
let nextOpticalSource = 0;

export type HeaderTransmissionOptions = {
  clock?: GlassClock;
  canvas?: HTMLCanvasElement;
  targetSelector?: string;
  labelSelector?: string;
  compactProperty?: string;
  inlineProperty?: string;
  blockProperty?: string;
  cornerProperty?: string;
};

function paintFrame(item: HTMLElement, style: CSSStyleDeclaration, labelSelector: string, options: HeaderTransmissionOptions) {
  const compact = ['1', 'block'].includes(style.getPropertyValue(options.compactProperty ?? '--ax-header-nav-compact').trim());
  const label = compact ? item.querySelector<HTMLElement>(labelSelector) : null;
  if (!label) {
    const box = item.getBoundingClientRect();
    return {box, corner: box.height / 2};
  }
  const text = label.getBoundingClientRect();
  const labelStyle = getComputedStyle(label);
  const inline = Number.parseFloat(labelStyle.getPropertyValue(options.inlineProperty ?? '--ax-header-pill-inline')) || 11;
  const block = Number.parseFloat(labelStyle.getPropertyValue(options.blockProperty ?? '--ax-header-pill-block')) || 10;
  const corner = Number.parseFloat(labelStyle.getPropertyValue(options.cornerProperty ?? '--ax-glass-corner')) || 16;
  return {
    box: new DOMRect(text.left - inline, text.top - block, text.width + inline * 2, text.height + block * 2),
    corner,
  };
}

/** Attach the showcase's local label transmission to existing native navigation. */
export function attachHeaderTransmission(shell: HTMLElement, options: HeaderTransmissionOptions = {}) {
  const owner = shell.ownerDocument;
  const view = owner.defaultView;
  if (!view) return () => {};
  const clock = options.clock ?? new GlassClock();
  const canvas = options.canvas ?? shell.ownerDocument.createElement('canvas');
  const ownsCanvas = !options.canvas;
  canvas.classList.add('ax-header-ink');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('data-header-ink-canvas', '');
  if (ownsCanvas) shell.appendChild(canvas);

  const renderer = acquireBalancedOptics();
  const bitmap = shell.ownerDocument.createElement('canvas');
  const forced = view.matchMedia('(forced-colors: active)');
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  const sourceId = 'header-ink-' + (++nextOpticalSource);
  const targetSelector = options.targetSelector ?? defaultTargets;
  const labelSelector = options.labelSelector ?? defaultLabels;

  let target: HTMLElement | null = null;
  let shown: HTMLElement | null = null;
  let source: BalancedSource | undefined;
  let stamp = '';
  let revision = 0;
  let lastMaterial = clock.material;
  let lastStrength = -1;
  let lastAmount = -1;
  let lastLayout = -1;
  let started = 0;
  let from = 0;
  let amount = 0;
  let failed = false;
  let inputMode: 'touch' | 'fine' | undefined;

  const conceal = () => {
    if (shown) delete shown.dataset.axHeaderInk;
    shown = null;
    delete canvas.dataset.active;
    delete canvas.dataset.displacement;
  };
  const refreshSource = () => {
    stamp = '';
    clock.wake();
  };
  const select = (next: HTMLElement | null) => {
    if (target === next) return;
    if (next && shown !== next) {
      conceal();
      amount = 0;
      source = undefined;
      stamp = '';
    }
    from = amount;
    started = performance.now();
    target = next;
    clock.wake();
  };
  const findTarget = (node: EventTarget | null) => {
    const item = node instanceof Element ? node.closest(targetSelector) : null;
    return item instanceof HTMLElement &&
      shell.contains(item) && item.matches('a, button, summary[data-ax-header-disclosure]') && !item.matches(':disabled') ? item : null;
  };
  const onPointerOver = (event: PointerEvent) => {
    if (event.isPrimary && event.pointerType !== 'touch') select(findTarget(event.target));
  };
  const onPointerOut = (event: PointerEvent) => {
    if (event.isPrimary && event.pointerType !== 'touch') select(findTarget(event.relatedTarget));
  };
  const reset = () => {
    select(null);
    conceal();
  };

  // CSS :hover can stay latched after a tap. Use the last real pointer source
  // so an iPad can alternate between a finger and its trackpad at any width.
  const onPointerInput = (event: PointerEvent) => {
    if (!event.isPrimary || !event.pointerType) return;
    const mode = event.pointerType === 'touch' ? 'touch' : 'fine';
    if (mode === inputMode) return;
    inputMode = mode;
    const root = owner.documentElement;
    if (root.dataset.axGlassPointer !== mode) root.dataset.axGlassPointer = mode;
    if (mode === 'touch') reset();
    else select(findTarget(event.target));
  };

  const draw = () => {
    if (failed || forced.matches || reduced.matches || clock.reduced || clock.optics !== 'auto') {
      conceal();
      return false;
    }
    const item = target ?? shown;
    if (!item?.isConnected) {
      conceal();
      return false;
    }
    const elapsed = performance.now() - started;
    const time = Math.min(1, elapsed / hoverDuration);
    amount = interactionCurve(from, from, target ? 1 : 0, time);

    const style = getComputedStyle(item);
    const {box, corner} = paintFrame(item, style, labelSelector, options);
    const activity = amount * Math.min(1.6, clock.strength / 2.5);
    const strength = activity * clock.material.refractionLevel * box.height * .056;
    const blur = Math.min(1, activity);
    const material = {
      ...clock.material,
      blurLevel: clock.material.blurLevel * blur,
      progressiveBlur: clock.material.progressiveBlur * blur,
    };
    if ((strength < .025 && Math.max(material.blurLevel, material.progressiveBlur) < .025) ||
        box.width <= 0 || box.height <= 0) {
      conceal();
      return !!target && time < 1;
    }

    const background = shell.getBoundingClientRect();
    canvas.style.left = (box.left - background.left - shell.clientLeft) + 'px';
    canvas.style.top = (box.top - background.top - shell.clientTop) + 'px';
    canvas.style.width = box.width + 'px';
    canvas.style.height = box.height + 'px';
    const nextStamp = [item.textContent, box.width, box.height, corner, view.devicePixelRatio, style.color].join('|');

    try {
      if (stamp !== nextStamp || !source) {
        if (!paintControlInk(bitmap, item, box)) {
          conceal();
          return false;
        }
        source = {id: sourceId, version: ++revision, canvas: bitmap, width: box.width, height: box.height};
        stamp = nextStamp;
        lastStrength = -1;
      }
      if (lastStrength !== strength || lastAmount !== blur || lastMaterial !== clock.material || lastLayout !== clock.layoutRevision) {
        renderer.render(canvas, source, {
          width: box.width,
          height: box.height,
          origin: {x: 0, y: 0},
          center: {x: box.width / 2, y: box.height / 2},
          half: {x: box.width / 2, y: box.height / 2},
          exponent: 2.65,
          path: cubicFramePath(box.width, box.height, corner),
          material,
          transmission: {strength, preserveAlpha: true, protectInk: true},
        });
        lastStrength = strength;
        lastAmount = blur;
        lastMaterial = clock.material;
        lastLayout = clock.layoutRevision;
      }
      shown = item;
      item.dataset.axHeaderInk = 'linear';
      canvas.dataset.active = 'true';
      canvas.dataset.displacement = strength.toFixed(3);
    } catch {
      conceal();
      failed = true;
    }
    return !failed && (time < 1 || !!target && elapsed < 255);
  };

  shell.addEventListener('pointerover', onPointerOver);
  shell.addEventListener('pointerout', onPointerOut);
  view.addEventListener('blur', reset);
  owner.addEventListener('pointerdown', onPointerInput, {capture: true, passive: true});
  owner.addEventListener('pointermove', onPointerInput, {capture: true, passive: true});
  shell.ownerDocument.fonts?.addEventListener('loadingdone', refreshSource);
  forced.addEventListener('change', refreshSource);
  reduced.addEventListener('change', refreshSource);
  const menuChanges = new MutationObserver(refreshSource);
  menuChanges.observe(shell, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open', 'data-menu-open', 'aria-expanded'],
  });
  const unsubscribe = clock.subscribe(draw);

  return () => {
    conceal();
    menuChanges.disconnect();
    unsubscribe();
    renderer.release();
    shell.removeEventListener('pointerover', onPointerOver);
    shell.removeEventListener('pointerout', onPointerOut);
    view.removeEventListener('blur', reset);
    owner.removeEventListener('pointerdown', onPointerInput, true);
    owner.removeEventListener('pointermove', onPointerInput, true);
    shell.ownerDocument.fonts?.removeEventListener('loadingdone', refreshSource);
    forced.removeEventListener('change', refreshSource);
    reduced.removeEventListener('change', refreshSource);
    if (ownsCanvas) canvas.remove();
  };
}
