import {
  forwardRef, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent, type PointerEvent,
} from 'react';
import {GlassSlider, type GlassClock, type ReviewSettings, type VolumeStageHandle} from '../../src';
import {studioLightDirection} from '../../src/GlassClock';
import {createGlassPreview} from '../../src/volume-renderer.js';
import {contactContains, contactContourPaths, contactNeckWidth, type BuddingContactFrame} from '../../src/budding-contact-geometry';
import {
  CONTACT_DEFORMATIONS, CONTACT_FUSION_MS, CONTACT_OPEN_MS, CONTACT_RETURN_MS, CONTACT_RELEASE_MS, CONTACT_REPLAY_MS, CONTACT_SIZES, CONTACT_SIZE_RANGE,
  contactFusionFrame, contactInterpolate, contactMoveFused, contactOpeningFrame, contactPush, contactRestingFrame, contactSettle,
  contactSingleFrame, createContactFusion, createRecall, recallFrame, phase,
  type ContactDeformations, type ContactSide, type ContactSizes,
} from './budding-contact-motion';
import './budding-contact.css';

type Point = {x: number; y: number};
type Mode = 'single' | 'opening' | 'separate' | 'recalling' | 'fusing' | 'fused';
type MoveTarget = ContactSide | 'fused' | 'single';
type Picture = {
  frame: BuddingContactFrame;
  owner: ContactSide;
  mode: Mode;
  growth: number;
  overtravel: number;
  reveal?: number;
  fromFused?: boolean;
};
type Motion = {
  duration: number;
  elapsed: number;
  sample(progress: number): void;
  finish(): void;
};
type Gesture = {
  id: number;
  side: MoveTarget;
  startedOn: MoveTarget;
  base: BuddingContactFrame;
  screenStart: Point;
  last: Point;
  at: number;
  offset: Point;
  moved: boolean;
};
type ContactPreviewProps = {
  clock: GlassClock;
  settings: ReviewSettings;
  reduced: boolean;
  ariaLabel: string;
  fallbackLabel: string;
  language: 'en' | 'zh-CN';
  onPlayingChange(playing: boolean): void;
  placeholder: string;
};

const WIDTH = 1000;
const HEIGHT = 560;
const rear = {mode: 'separate', growth: 1, overtravel: 0} as const;
const sideLabels = {
  en: {
    single: 'Open text field, or move with arrow keys',
    first: 'Close text field, or move the sphere with arrow keys',
    second: 'Move the second glass shape with arrow keys',
    fused: 'Reopen text field, or move with arrow keys',
  },
  'zh-CN': {
    single: '打开文本框，或用方向键移动',
    first: '收起文本框，或用方向键移动圆球',
    second: '用方向键移动第二个玻璃形体',
    fused: '重新打开文本框，或用方向键移动',
  },
} as const;
const shapeLabels = {
  en: {first: 'First glass shape', second: 'Second glass shape', fused: 'Fused glass shape'},
  'zh-CN': {first: '玻璃球', second: '文字舱', fused: '合并后的玻璃球'},
} as const;
const moveKeys = {
  ArrowLeft: {x: -1, y: 0}, ArrowRight: {x: 1, y: 0},
  ArrowUp: {x: 0, y: -1}, ArrowDown: {x: 0, y: 1},
} as const;
const difference = (a: Point, b: Point) => ({x: a.x - b.x, y: a.y - b.y});
const add = (a: Point, b: Point) => ({x: a.x + b.x, y: a.y + b.y});
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export const BuddingContactPreview = forwardRef<VolumeStageHandle, ContactPreviewProps>(function BuddingContactPreview(
  {clock, settings, reduced, ariaLabel, fallbackLabel, language, onPlayingChange, placeholder}, ref,
) {
  const phone = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-ax-ios-phone');
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const contentRegion = useRef<HTMLDivElement>(null);
  const [pose, setPicture] = useState<Picture>(() => ({
    frame: contactSingleFrame(), owner: 'first', mode: 'single', growth: 0, overtravel: 0,
  }));
  const selection = useRef<[number, number, 'forward' | 'backward' | 'none'] | null>(null);
  const [sizes, setSizes] = useState<ContactSizes>(CONTACT_SIZES);
  const [fusedSize, setFusedSize] = useState(1);
  const [deformations, setDeformations] = useState<ContactDeformations>(CONTACT_DEFORMATIONS);
  const [error, setError] = useState(false);
  const [painted, setPainted] = useState(false);
  const [camera, setCamera] = useState({width: 0, height: 0, scale: 0});
  // Keep elastic strain out of the gesture origin and collision threshold.
  // The displayed pose is shared by the shader, cubic hit areas and fallback.
  const [strain, setStrain] = useState({side: 'first' as ContactSide, x: 0, y: 0});
  const elastic = useRef({from: strain, to: strain, age: 0, duration: 0});
  const picture = useMemo(() => {
    if ((!strain.x && !strain.y) || reduced || pose.overtravel || pose.mode === 'fusing') return pose;
    const frame = pose.frame;
    const side = frame.single ?? (pose.mode === 'opening' ? 'first' : strain.side);
    const body = frame[side];
    // Leave room for the contact model to take over without an overlap.
    const gap = Math.abs(frame.second.x - frame.first.x) - frame.first.rx - frame.second.rx;
    const room = frame.single || pose.mode === 'opening' ? 1 : phase(gap, 4, 45);
    if (!room) return pose;
    const stretched = {...body, rx: body.rx * (1 + strain.x * room), ry: body.ry * (1 + strain.y * room)};
    return {...pose, frame: {...frame, [side]: stretched}};
  }, [pose, strain, reduced]);
  const presentation = useRef(picture);
  const latest = useRef(pose);
  const sizeState = useRef(sizes);
  const fused = useRef<BuddingContactFrame | null>(null);
  const fusionTarget = useRef<Point | null>(null);
  const fusedSizeState = useRef(fusedSize);
  const gesture = useRef<Gesture | null>(null);
  const consumedTapAt = useRef(-Infinity);
  const motion = useRef<Motion | null>(null);
  const manualReplay = useRef(false);
  const visible = useRef(false);
  const failed = useRef(false);
  const firstDraw = useRef(false);
  const phonePresentation = useRef<HTMLCanvasElement>(null);
  const render = useRef<(() => void) | null>(null);
  const dirty = useRef(true);
  const time = useRef(0);
  const options = useRef({settings, reduced, deformations, onPlayingChange});
  options.current = {settings, reduced, deformations, onPlayingChange};
  const lightOffset = useRef({x: 0, y: 0});
  const lightTarget = useRef({x: 0, y: 0});
  const id = useId().replace(/[^a-z0-9]/gi, '');

  function publish(next: Picture) {
    latest.current = next;
    setPicture(next);
  }

  function releaseCapture() {
    const active = gesture.current;
    gesture.current = null;
    if (active && stage.current?.hasPointerCapture(active.id)) stage.current.releasePointerCapture(active.id);
    if (stage.current) stage.current.dataset.contactDragging = 'false';
    return active;
  }

  function animate(duration: number, sample: Motion['sample'], finish: Motion['finish']) {
    if (options.current.reduced) { finish(); return; }
    motion.current = {duration, elapsed: 0, sample, finish};
    clock.wake();
  }

  function hideEditor() {
    const input = contentRegion.current?.querySelector('input');
    if (!input || input !== document.activeElement) return;
    selection.current = [input.selectionStart ?? 0, input.selectionEnd ?? 0, input.selectionDirection ?? 'none'];
    input.blur();
  }

  function beginOpening(seed: BuddingContactFrame, owner: ContactSide, slow = false) {
    const fromFused = latest.current.mode === 'fused';
    hideEditor();
    releaseCapture();
    motion.current = null;
    fused.current = null;
    fusionTarget.current = null;
    const finish = () => {
      manualReplay.current = false;
      const frame = contactRestingFrame(sizeState.current, seed[owner]);
      publish({...rear, frame, owner: 'first'});
      options.current.onPlayingChange(false);
    };
    if (options.current.reduced) { finish(); return; }
    manualReplay.current = true;
    options.current.onPlayingChange(true);
    const sample = (growth: number) => publish({
      frame: contactOpeningFrame(growth, sizeState.current, seed, owner),
      mode: 'opening', owner, growth, fromFused, overtravel: 0, reveal: phase(growth, .51, .685),
    });
    sample(0);
    animate(slow ? CONTACT_REPLAY_MS : CONTACT_OPEN_MS, sample, finish);
  }

  function beginReplay() {
    const seed = contactSingleFrame();
    beginOpening(seed, 'first', true);
  }

  function recall() {
    hideEditor();
    const route = createRecall(latest.current.frame);
    const sample = (t: number) => publish({
      frame: recallFrame(route, t), owner: 'first', mode: 'recalling',
      growth: 1 - t, overtravel: 0, reveal: 1 - phase(t, .19, .46),
    });
    sample(0);
    animate(CONTACT_RETURN_MS, sample, () => {
      publish({frame: recallFrame(route, 1), owner: 'first', mode: 'single', growth: 0, overtravel: 0});
    });
  }

  function beginFusion(frame: BuddingContactFrame, owner: ContactSide) {
    hideEditor();
    const fusion = createContactFusion(frame, owner);
    fused.current = fusion.base;
    fusionTarget.current = frame[owner];
    fusedSizeState.current = 1;
    setFusedSize(1);
    const shift = {x: 0, y: 0};
    if (gesture.current) {
      gesture.current.side = 'fused';
      // A rim grab on the wide chamber may otherwise end up outside the
      // smaller sphere. Move only that excess, continuously as the rim shrinks.
      const offset = difference(frame[owner], gesture.current.last);
      const grip = Math.min(1, .89 * fusion.base[owner].rx / Math.max(1, Math.hypot(offset.x, offset.y)));
      shift.x = offset.x * (grip - 1);
      shift.y = offset.y * (grip - 1);
      gesture.current.offset = add(offset, shift);
      fusionTarget.current = add(frame[owner], shift);
      gesture.current.moved = true;
    }
    const overtravel = latest.current.overtravel;
    const sample = (progress: number) => {
      const remaining = 1 - phase(progress, .31, .92);
      const target = fusionTarget.current ?? frame[owner];
      const nextFrame = contactFusionFrame(fusion, progress, {
        x: target.x - remaining * shift.x, y: target.y - remaining * shift.y,
      });
      publish({frame: nextFrame, mode: 'fusing', owner, growth: 1 - progress, overtravel, reveal: 1 - phase(progress, .015, .30)});
    };
    sample(0);
    animate(CONTACT_FUSION_MS, sample, () => {
      const merged = contactMoveFused(fusion.base, fusionTarget.current ?? frame[owner], fusedSizeState.current);
      publish({frame: merged, mode: 'fused', owner, growth: 1, overtravel: 0});
    });
  }

  function settle(side: ContactSide) {
    const {frame: from, owner, overtravel} = latest.current;
    const next = contactSettle(from, side, sizeState.current, overtravel);
    if (!overtravel) {
      publish({...rear, frame: next, owner});
      return;
    }
    animate(CONTACT_RELEASE_MS, progress => publish({
      ...rear, frame: contactInterpolate(from, next, progress), owner, overtravel: overtravel * (1 - progress),
    }), () => publish({...rear, frame: next, owner}));
  }

  function respond(side: ContactSide, x: number, y: number, duration: number) {
    if (options.current.reduced) return;
    const from = strain.side === side ? strain : {side, x: 0, y: 0};
    elastic.current = {from, to: {side, x, y}, duration, age: 0};
    clock.wake();
  }

  function endGesture() {
    const active = releaseCapture();
    if (active) {
      leaveLight();
      respond(active.base.single ?? (active.startedOn === 'second' ? 'second' : 'first'), 0, 0, 190);
    }
    if (active && (active.side === 'first' || active.side === 'second') && latest.current.mode === 'separate') settle(active.side);
  }

  function activateSurface(side: MoveTarget) {
    const shown = latest.current;
    if (shown.mode === 'single' || shown.mode === 'fused') beginOpening(shown.frame, shown.owner);
    else if (side === 'first' && shown.mode === 'separate') recall();
  }

  function finishGesture(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const point = logicalPoint(event), shown = latest.current;
    const stillTap = !active.moved && Math.hypot(event.clientX - active.screenStart.x, event.clientY - active.screenStart.y) < 6;
    const activate = stillTap && (active.startedOn === shown.mode ||
      (active.startedOn === 'first' && shown.mode === 'separate')) && point && contactContains(shown.frame, point.x, point.y);
    endGesture();
    if (activate) {
      consumedTapAt.current = performance.now();
      activateSurface(active.startedOn);
    }
  }

  function logicalPoint(event: PointerEvent): Point | null {
    const bounds = stage.current?.getBoundingClientRect();
    if (!bounds) return null;
    const scale = Math.min(bounds.width / WIDTH, bounds.height / HEIGHT);
    if (scale <= 0) return null;
    return {x: WIDTH / 2 + (event.clientX - bounds.left - bounds.width / 2) / scale,
      y: HEIGHT / 2 + (event.clientY - bounds.top - bounds.height / 2) / scale};
  }

  function startGesture(event: PointerEvent<HTMLButtonElement>, side: MoveTarget) {
    const shown = latest.current;
    if (event.button !== 0 || !event.isPrimary || gesture.current || shown.mode === 'opening' || shown.mode === 'fusing' || shown.mode === 'recalling') return;
    const point = logicalPoint(event);
    if (!point || !contactContains(presentation.current.frame, point.x, point.y) || !stage.current) return;
    const combined = side === 'single' || side === 'fused';
    const centre = shown.frame[combined ? shown.owner : side];
    const base = combined ? shown.frame : contactSettle(shown.frame, side, sizeState.current);
    // A touch opening can reveal the input underneath the endpoint. Keep
    // compatibility mouse focus on the original gesture, not the new input.
    if ((combined && event.pointerType === 'touch') || contentRegion.current?.contains(document.activeElement)) {
      event.preventDefault();
    }
    motion.current = null;
    gesture.current = {
      id: event.pointerId, at: event.timeStamp, side, startedOn: side, base, last: point, offset: difference(centre, point),
      screenStart: {x: event.clientX, y: event.clientY}, moved: false,
    };
    const body = combined ? shown.owner : side;
    const softness = options.current.deformations[body === 'first' ? 0 : 1];
    const press = softness * settings.interactionStrength / 2.5;
    respond(body, -.024 * press, -.036 * press, 92);
    stage.current.setPointerCapture(event.pointerId);
    aimLight(event);
  }

  function push(base: BuddingContactFrame, side: ContactSide, target: Point) {
    const {settings, deformations} = options.current;
    const scale = settings.interactionStrength / 2.5;
    const scaledDeformations: ContactDeformations = [
      Math.min(1, deformations[0] * scale),
      Math.min(1, deformations[1] * scale),
    ];
    const pressed = contactPush(base, side, target, scaledDeformations);
    // The drag base is the pointer-down pose, not the most recent pressed pose.
    if (!pressed.fits) return;
    publish({...rear, frame: pressed.frame, owner: latest.current.owner, overtravel: pressed.overtravel});
    if (pressed.fuse) beginFusion(pressed.frame, side);
  }

  function aimLight(event: PointerEvent<HTMLElement>) {
    const point = logicalPoint(event);
    if (!point || !event.isPrimary || options.current.reduced) return;
    const {frame} = latest.current;
    const bodies = frame.single ? [frame[frame.single]] : [frame.first, frame.second];
    let x = 0, y = 0;
    for (const body of bodies) {
      const dx = (point.x - body.x) / body.rx, dy = (point.y - body.y) / body.ry;
      const proximity = 1 - phase(Math.hypot(dx, dy), .85, 1.65);
      const amount = proximity * (gesture.current ? .16 : .098);
      x += dx * amount;
      y += dy * amount;
    }
    lightTarget.current = {x, y};
    clock.wake();
  }

  function leaveLight() {
    lightTarget.current = {x: 0, y: 0};
    clock.wake();
  }

  function moveGesture(event: PointerEvent<HTMLElement>) {
    aimLight(event);
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    const point = logicalPoint(event);
    if (!point) return;
    const step = difference(point, active.last);
    const dt = Math.max(8, event.timeStamp - active.at);
    active.at = event.timeStamp;
    active.last = point;
    if (!active.moved && Math.hypot(event.clientX - active.screenStart.x, event.clientY - active.screenStart.y) < 6) return;
    active.moved = true;
    if (latest.current.mode !== 'fusing') {
      const body = active.side === 'first' || active.side === 'second' ? active.side : latest.current.owner;
      const base = latest.current.frame[body];
      const grip = Math.min(1, Math.hypot(active.offset.x / base.rx, active.offset.y / base.ry));
      const strength = options.current.deformations[body === 'first' ? 0 : 1] * settings.interactionStrength / 2.5;
      const travel = (Math.abs(step.x) - Math.abs(step.y)) / dt;
      const stretch = Math.tanh(travel * .82) * (.036 + .026 * grip) * strength;
      respond(body, stretch, -stretch * .85, 62);
    }
    if (stage.current) stage.current.dataset.contactDragging = 'true';
    const target = add(point, active.offset);
    if (latest.current.mode === 'fusing') {
      fusionTarget.current = target;
      return;
    }
    if (active.side === 'single') {
      publish({...latest.current, frame: contactMoveFused(active.base, target)});
    } else if (active.side === 'fused' && fused.current) {
      publish({...latest.current, frame: contactMoveFused(fused.current, target, fusedSizeState.current)});
    } else if (active.side !== 'fused') push(active.base, active.side, target);
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, side: MoveTarget) {
    if (gesture.current) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); endGesture(); }
      return;
    }
    if (latest.current.mode === 'recalling' || latest.current.mode === 'opening' || latest.current.mode === 'fusing') return;
    if (!Object.hasOwn(moveKeys, event.key)) return;
    const vector = moveKeys[event.key as keyof typeof moveKeys];
    event.preventDefault();
    const frame = latest.current.frame;
    const centre = frame[side === 'fused' || side === 'single' ? latest.current.owner : side], distance = event.shiftKey ? 58 : 22;
    const target = {x: centre.x + vector.x * distance, y: centre.y + vector.y * distance};
    motion.current = null;
    if (side === 'single') {
      publish({...latest.current, frame: contactMoveFused(frame, target)});
    } else if (side === 'fused' && fused.current) {
      publish({...latest.current, frame: contactMoveFused(fused.current, target, fusedSizeState.current)});
    } else if (side !== 'fused') {
      push(contactSettle(frame, side, sizeState.current), side, target);
      if (latest.current.mode === 'separate') settle(side);
    }
  }

  function changeSize(side: Exclude<MoveTarget, 'single'>, value: number) {
    endGesture();
    const current = latest.current;
    if (side === 'fused' && fused.current) {
      fusedSizeState.current = value;
      setFusedSize(value);
      if (current.mode === 'fused') publish({...current, frame: contactMoveFused(fused.current, current.frame[current.owner], value)});
      return;
    }
    if (side === 'fused') return;
    const pair: ContactSizes = side === 'first' ? [value, sizeState.current[1]] : [sizeState.current[0], value];
    sizeState.current = pair;
    setSizes(pair);
    if (current.mode === 'separate') {
      motion.current = null;
      publish({...rear, frame: contactSettle(current.frame, side, pair), owner: current.owner});
    }
  }

  useImperativeHandle(ref, () => ({replay: beginReplay}), [clock]);

  useLayoutEffect(() => {
    if (!canvas.current || !stage.current) return;
    const element = canvas.current, container = stage.current;
    let renderer = phone ? undefined : createGlassPreview(element);
    let ambientElapsed = 0;
    let presentationContext: CanvasRenderingContext2D | null = null;
    visible.current = typeof IntersectionObserver === 'undefined';
    const refresh = () => {
      const nextError = Boolean(element.dataset.error);
      if (failed.current === nextError) return;
      failed.current = nextError;
      setError(nextError);
    };
    refresh();
    render.current = () => {
      if (!visible.current || failed.current) return;
      renderer ??= createGlassPreview(element);
      const {direction: light} = clock.studioLight ?? {direction: studioLightDirection(time.current)};
      renderer.render({edge:'pearl', flat:false, lightX:light.x + lightOffset.current.x, lightY:light.y + lightOffset.current.y, studioMotion:true, showGrid:false,
        growth:1, time:time.current, contact:presentation.current.frame, ...clock.material});
      const output = phonePresentation.current;
      if (output && !element.dataset.error && element.dataset.renderPixels) {
        // WebKit can stop presenting the WebGL element after an orientation
        // change even though the renderer still produces a valid framebuffer.
        // Copy the completed frame in the same callback, before WebGL discards it.
        if (output.width !== element.width) output.width = element.width;
        if (output.height !== element.height) output.height = element.height;
        presentationContext ??= output.getContext('2d', {alpha: false});
        if (presentationContext) presentationContext.drawImage(element, 0, 0);
        else element.dataset.error = 'Volume presentation is unavailable.';
      }
      dirty.current = false;
      refresh();
      if (!firstDraw.current && !failed.current && element.dataset.renderPixels) {
        firstDraw.current = true;
        setPainted(true);
      }
    };
    const resize = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      endGesture();
      setCamera({width, height, scale: Math.min(width / WIDTH, height / HEIGHT)});
      dirty.current = true;
      clock.wake();
    });
    resize.observe(container);
    const intersection = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible.current = entries[0].isIntersecting;
      if (!visible.current) endGesture();
      else { dirty.current = true; clock.wake(); }
    });
    intersection?.observe(container);
    const contextUpdate = () => { refresh(); dirty.current = true; clock.wake(); };
    const visibility = () => { if (document.hidden) endGesture(); else clock.wake(); };
    element.addEventListener('webglcontextlost', contextUpdate);
    element.addEventListener('webglcontextrestored', contextUpdate);
    window.addEventListener('blur', endGesture);
    document.addEventListener('visibilitychange', visibility);
    const stop = clock.subscribe((_delta, elapsed) => {
      if (!visible.current && !manualReplay.current) {
        ambientElapsed = 0;
        return false;
      }
      const ambient = visible.current && options.current.settings.ambient && !options.current.reduced && !failed.current;
      if (ambient) {
        time.current += elapsed / 1000;
        ambientElapsed += elapsed;
      } else ambientElapsed = 0;
      const target = options.current.reduced ? {x: 0, y: 0} : lightTarget.current;
      const from = lightOffset.current;
      const shifting = Math.hypot(target.x - from.x, target.y - from.y) > .0002;
      if (shifting) {
        const amount = options.current.reduced ? 1 : 1 - Math.exp(-elapsed / 94);
        lightOffset.current = {x: mix(from.x, target.x, amount), y: mix(from.y, target.y, amount)};
        dirty.current = true;
      }
      const spring = elastic.current;
      if (spring.age < spring.duration) {
        spring.age += elapsed;
        const t = spring.age / spring.duration;
        const resting = !spring.to.x && !spring.to.y;
        const u = resting ? 1.105 * phase(t, 0, .65) - .105 * phase(t, .65, 1) : phase(t, 0, 1);
        setStrain({side: spring.to.side, x: mix(spring.from.x, spring.to.x, u), y: mix(spring.from.y, spring.to.y, u)});
        if (t >= 1 && !resting && gesture.current?.moved) {
          elastic.current = {from: spring.to, to: {side: spring.to.side, x: 0, y: 0}, duration: 190, age: 0};
        }
      }
      const animation = motion.current;
      if (animation) {
        animation.elapsed += elapsed;
        if (animation.elapsed >= animation.duration) {
          motion.current = null;
          animation.finish();
        } else animation.sample(animation.elapsed / animation.duration);
      } else if (dirty.current || (ambient && (!phone || ambientElapsed >= 1000 / 12 - .3))) {
        ambientElapsed = 0;
        render.current?.();
      }
      return ambient || shifting || Boolean(motion.current) || elastic.current.age < elastic.current.duration;
    });
    return () => {
      stop();
      resize.disconnect();
      intersection?.disconnect();
      releaseCapture();
      element.removeEventListener('webglcontextlost', contextUpdate);
      element.removeEventListener('webglcontextrestored', contextUpdate);
      window.removeEventListener('blur', endGesture);
      document.removeEventListener('visibilitychange', visibility);
      render.current = null;
      renderer?.destroy();
    };
  }, [clock, phone]);

  useLayoutEffect(() => {
    dirty.current = true;
    if (reduced) {
      endGesture();
      elastic.current.duration = 0;
      setStrain({side: 'first', x: 0, y: 0});
      if (motion.current) {
        const active = motion.current;
        motion.current = null;
        active.finish();
      }
    }
    clock.wake();
  }, [clock, reduced, settings]);

  useLayoutEffect(() => {
    // The sphere is the toggle after reopening, even if the chamber was
    // being held before fusion. Never steal focus from an early editor tap.
    if (picture.mode === 'separate' && presentation.current.mode !== 'separate' &&
        stage.current?.querySelector('[data-contact-target="second"]') === document.activeElement) {
      stage.current?.querySelector<HTMLButtonElement>('[data-contact-target="first"]')?.focus({preventScroll: true});
    }
    presentation.current = picture;
    render.current?.();
  }, [picture]);

  const paths = useMemo(() => contactContourPaths(picture.frame), [picture.frame]);
  const neck = useMemo(() => picture.frame.join > 0 || picture.frame.bridge ? contactNeckWidth(picture.frame) : 0, [picture.frame]);
  const busy = picture.mode === 'opening' || picture.mode === 'fusing' || picture.mode === 'recalling';
  const reveal = picture.reveal ?? (picture.mode === 'separate' ? 1 : 0);
  const contentReady = picture.mode === 'separate' || (picture.mode === 'opening' && reveal > .65);
  const isFused = picture.mode === 'fused' ||
    picture.mode === 'fusing' && picture.growth < .29 ||
    picture.mode === 'opening' && picture.fromFused && picture.growth < .21;
  const mirrored = picture.frame.first.x > picture.frame.second.x;
  // Ease the parameter area in with its owner so the controls below the
  // stage do not jump by two rows when a gesture completes.
  const showPair = picture.mode === 'separate' || picture.mode === 'opening' && picture.growth > .75 ||
    picture.mode === 'recalling' && picture.growth > .61 || picture.mode === 'fusing' && picture.growth > .67;
  const panel = picture.mode === 'opening' && isFused ? 1 - phase(picture.growth, 0, .21)
    : picture.mode === 'fusing' && isFused ? 1 - phase(picture.growth, 0, .29)
    : picture.mode === 'opening' ? phase(picture.growth, .75, 1)
    : picture.mode === 'recalling' ? phase(picture.growth, .61, .99)
    : picture.mode === 'fusing' ? phase(picture.growth, .67, 1)
    : 1;
  // Mount the slider optics before the gesture. Mounting four glass
  // controls on the pinch frame stalls both opening and reopening.
  const controls = mirrored ? ['second', 'first', 'fused'] as const : ['first', 'second', 'fused'] as const;
  const shelf = showPair || isFused ? panel : 0;
  const sizeLabel = language === 'zh-CN' ? '大小' : 'Size';
  const softnessLabel = language === 'zh-CN' ? '形变幅度' : 'Deformation';
  const chamber = picture.frame.second;
  const contentWidth = chamber.rx * 1.72 * camera.scale;
  const targets: {body: ContactSide; side: MoveTarget; path: string}[] = [];
  if (picture.mode === 'separate') {
    if (paths[0]) targets.push({body: 'first', side: 'first', path: paths[0]});
    if (paths[1]) targets.push({body: 'second', side: 'second', path: paths[1]});
  } else {
    const path = paths[0];
    const side = picture.mode === 'single' ? 'single' : picture.mode === 'fused' || picture.mode === 'fusing' ? 'fused' : picture.owner;
    if (path) targets.push({body: picture.owner, side, path});
  }
  const fieldStyle = {
    left: camera.width / 2 + (chamber.x - WIDTH / 2) * camera.scale,
    top: camera.height / 2 + (chamber.y - chamber.ry * .236 - HEIGHT / 2) * camera.scale,
    width: contentWidth, opacity: reveal, visibility: reveal > 0 ? undefined : 'hidden',
  } as CSSProperties;
  const fieldLabel = language === 'zh-CN' ? '预览文字' : 'Preview text';

  return <div className="budding-contact">
    <div className="stage-scroll is-responsive ax-cubic-surface">
      <section ref={stage} className="stage is-responsive budding-contact-viewport" aria-label={ariaLabel}
        data-contact-mode={picture.mode} data-contact-owner={picture.owner} data-contact-frame={JSON.stringify(picture.frame)}
        data-contact-overtravel={picture.overtravel.toFixed(3)} data-contact-paths={paths.length} data-contact-neck={neck.toFixed(3)} data-growth={picture.growth.toFixed(4)}
        onPointerDownCapture={() => { consumedTapAt.current = -Infinity; }}
        onClickCapture={event => {
          // A new input can move under the endpoint when reduced motion
          // activates. Consume that tap's click before it reaches the input.
          if (event.detail === 0 || performance.now() - consumedTapAt.current > 600) return;
          consumedTapAt.current = -Infinity;
          event.preventDefault();
          event.stopPropagation();
        }}
        onPointerLeave={leaveLight} onPointerMove={moveGesture}
        onPointerUp={finishGesture}
        onPointerCancel={event => {if (gesture.current?.id === event.pointerId) endGesture();}}
        onLostPointerCapture={event => {if (gesture.current?.id === event.pointerId) endGesture();}}>
        <canvas ref={canvas} className="volume-canvas" aria-hidden="true"
          style={{visibility: error || !painted ? 'hidden' : undefined, opacity: phone ? 0 : undefined}}/>
        {phone && <canvas ref={phonePresentation}
          className="volume-canvas" data-contact-presentation aria-hidden="true"
          style={{visibility: error || !painted ? 'hidden' : undefined, pointerEvents:'none'}}/>}
        <svg aria-hidden="true" viewBox="0 0 1000 560" className="budding-contact-art" preserveAspectRatio="xMidYMid meet"
          data-renderer={error ? 'simplified-contact-fallback' : undefined}>
          {(error || !painted) && <>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2=".18" y2="1">
                <stop stopColor="#B2D4FA"/><stop offset=".44" stopColor="#CDDEFB"/>
                <stop offset=".82" stopColor="#D2D8FA"/><stop offset="1" stopColor="#C2B7F0"/>
              </linearGradient>
              <radialGradient id={id + 'dome'} cx=".5" cy=".5" r=".5" fx=".38" fy=".31">
                <stop stopColor="white" stopOpacity=".8"/><stop offset=".34" stopColor="white" stopOpacity=".47"/>
                <stop offset=".9" stopColor="white" stopOpacity=".15"/><stop offset="1" stopColor="white" stopOpacity="0"/>
              </radialGradient>
            </defs>
            {paths.map((path, index) => <g key={index}>
              <path d={path} fill={`url(#${id})`}/>
              <path d={path} fill={`url(#${id}dome)`}/>
            </g>)}
          </>}
          {targets.map(({body, side, path}) => <path key={body} d={path} className="budding-contact-focus"
            data-contact-focus={side} vectorEffect="non-scaling-stroke"/>)}
        </svg>
        {error && <p className="budding-contact-fallback" role="status">{fallbackLabel}</p>}
        <div className="budding-contact-hits" style={{transform:`translate(-50%, -50%) scale(${camera.scale})`}}>
          {targets.map(({body, side, path}) => <button key={body} type="button" className="budding-contact-hit"
            aria-label={sideLabels[language][side]} aria-disabled={busy || undefined}
            data-contact-target={side} data-contact-body={body} style={{clipPath:`path('${path}')`}}
            onPointerDown={event => startGesture(event, side)} onKeyDown={event => keyboard(event, side)}
            onClick={event => {
              if (!busy && event.detail === 0) activateSurface(side);
            }}/>)}
        </div>
        <div ref={contentRegion} inert={!contentReady} data-contact-content data-contact-content-ready={contentReady}
          className="budding-contact-copy" style={fieldStyle}>
          <label className="budding-contact-field">
            <span className="visually-hidden">{fieldLabel}</span>
            <input type="text" className="budding-contact-input" placeholder={placeholder}
              onFocus={event => {
                if (selection.current) event.currentTarget.setSelectionRange(...selection.current);
                selection.current = null;
              }}/>
          </label>
        </div>
      </section>
    </div>
    <div className="budding-contact-shelf" inert={busy || !shelf}
      style={{gridTemplateRows: `${shelf}fr`, opacity: phase(shelf, .26, 1),
        visibility: shelf ? undefined : 'hidden', overflow: busy || !shelf ? 'clip' : undefined}}>
      <div className="budding-contact-controls" data-fused={isFused}>
        {controls.map(side => {
          const index = side === 'first' ? 0 : 1;
          return <div key={side} className="budding-contact-size" data-size-slot={side} role="group" lang={language}
            style={{display: (side === 'fused') === isFused ? undefined : 'none'}}
            aria-label={shapeLabels[language][side]}>
            <GlassSlider id={`contact-size-${side}`} clock={clock} locale={language} label={sizeLabel} ariaLabel={`${shapeLabels[language][side]} ${sizeLabel.toLowerCase()}`}
              value={side === 'fused' ? fusedSize : sizes[index]} {...CONTACT_SIZE_RANGE} precision={2}
              onChange={value => changeSize(side, value)}/>
            {side !== 'fused' && <GlassSlider id={`contact-deformation-${side}`} clock={clock} locale={language} label={softnessLabel}
              ariaLabel={`${shapeLabels[language][side]} ${softnessLabel.toLowerCase()}`} value={deformations[index]} min={0} max={1} step={.05} precision={2}
              onChange={value => setDeformations(current => index === 0 ? [value, current[1]] : [current[0], value])}/>}
          </div>;
        })}
      </div>
    </div>
  </div>;
});
