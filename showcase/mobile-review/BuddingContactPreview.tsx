import {
  forwardRef, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode,
} from 'react';
import {GlassSlider, type GlassClock, type ReviewSettings, type VolumeStageHandle} from '../../src';
import {studioLightDirection} from '../../src/GlassClock';
import {createGlassPreview} from '../../src/volume-renderer.js';
import {contactContains, contactContourPaths, contactNeckWidth, type BuddingContactFrame} from '../../src/budding-contact-geometry';
import {
  CONTACT_DEFORMATIONS, CONTACT_FUSION_MS, CONTACT_RELEASE_MS, CONTACT_REPLAY_MS, CONTACT_SIZES, CONTACT_SIZE_RANGE,
  contactFusionFrame, contactInterpolate, contactMoveFused, contactOpeningFrame, contactPush, contactRestingFrame, contactSettle,
  type ContactDeformations, type ContactSide, type ContactSizes,
} from './budding-contact-motion';
import './budding-contact.css';

type Point = {x: number; y: number};
type Mode = 'opening' | 'separate' | 'fusing' | 'fused';
type MoveTarget = ContactSide | 'fused';
type Picture = {frame: BuddingContactFrame; mode: Mode; growth: number; overtravel: number};
type Motion = {
  duration: number;
  elapsed: number;
  sample(progress: number): void;
  finish(): void;
};
type Gesture = {
  id: number;
  side: MoveTarget;
  base: BuddingContactFrame;
  start: Point;
  last: Point;
  offset: Point;
};
type ContactPreviewProps = {
  clock: GlassClock;
  settings: ReviewSettings;
  reduced: boolean;
  ariaLabel: string;
  fallbackLabel: string;
  onPlayingChange(playing: boolean): void;
  children: ReactNode;
};

const WIDTH = 1000;
const HEIGHT = 560;
const rear = {mode: 'separate', growth: 1, overtravel: 0} as const;
const sideLabels = {
  first: 'Move the first glass shape with arrow keys',
  second: 'Move the second glass shape with arrow keys',
  fused: 'Move the fused glass shape with arrow keys',
};
const shapeLabels = {first:'First glass shape', second:'Second glass shape', fused:'Fused glass shape'} as const;
const moveKeys = {
  ArrowLeft: {x: -1, y: 0}, ArrowRight: {x: 1, y: 0},
  ArrowUp: {x: 0, y: -1}, ArrowDown: {x: 0, y: 1},
} as const;
const difference = (a: Point, b: Point) => ({x: a.x - b.x, y: a.y - b.y});

export const BuddingContactPreview = forwardRef<VolumeStageHandle, ContactPreviewProps>(function BuddingContactPreview(
  {clock, settings, reduced, ariaLabel, fallbackLabel, onPlayingChange, children}, ref,
) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const firstHit = useRef<HTMLButtonElement>(null);
  const [picture, setPicture] = useState<Picture>(() => ({
    frame: reduced ? contactRestingFrame(CONTACT_SIZES) : contactOpeningFrame(0, CONTACT_SIZES),
    mode: reduced ? 'separate' : 'opening', growth: reduced ? 1 : 0, overtravel: 0,
  }));
  const [sizes, setSizes] = useState<ContactSizes>(CONTACT_SIZES);
  const [fusedSize, setFusedSize] = useState(1);
  const [deformations, setDeformations] = useState<ContactDeformations>(CONTACT_DEFORMATIONS);
  const [error, setError] = useState(false);
  const [camera, setCamera] = useState({width: 0, height: 0, scale: 0});
  const presentation = useRef(picture);
  const latest = useRef(picture);
  const sizeState = useRef(sizes);
  const fused = useRef<BuddingContactFrame | null>(null);
  const fusedSizeState = useRef(fusedSize);
  const gesture = useRef<Gesture | null>(null);
  const motion = useRef<Motion | null>(null);
  const manualReplay = useRef(false);
  const moveFocus = useRef(false);
  const entry = useRef(false);
  const visible = useRef(false);
  const failed = useRef(false);
  const render = useRef<(() => void) | null>(null);
  const dirty = useRef(true);
  const time = useRef(0);
  const options = useRef({settings, reduced, deformations, onPlayingChange});
  options.current = {settings, reduced, deformations, onPlayingChange};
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

  function beginReplay(manual = false) {
    releaseCapture();
    motion.current = null;
    fused.current = null;
    entry.current = true;
    if (options.current.reduced) {
      manualReplay.current = false;
      publish({...rear, frame: contactRestingFrame(sizeState.current)});
      options.current.onPlayingChange(false);
      return;
    }
    manualReplay.current = manual;
    options.current.onPlayingChange(true);
    const sample = (growth: number) => publish({frame: contactOpeningFrame(growth, sizeState.current), mode: 'opening', growth, overtravel: 0});
    sample(0);
    animate(CONTACT_REPLAY_MS, sample, () => {
      manualReplay.current = false;
      publish({...rear, frame: contactRestingFrame(sizeState.current)});
      options.current.onPlayingChange(false);
    });
  }

  function beginFusion(frame: BuddingContactFrame) {
    const base = contactFusionFrame(frame, 1);
    fused.current = base;
    fusedSizeState.current = 1;
    setFusedSize(1);
    moveFocus.current = Boolean(document.activeElement?.hasAttribute('data-contact-target'));
    publish({frame, mode: 'fusing', growth: 1, overtravel: latest.current.overtravel});
    animate(CONTACT_FUSION_MS, progress => publish({
      frame: contactFusionFrame(frame, progress, fusedSizeState.current), mode: 'fusing', growth: 1, overtravel: latest.current.overtravel,
    }), () => {
      const merged = contactMoveFused(base, base.first, fusedSizeState.current);
      publish({frame: merged, mode: 'fused', growth: 1, overtravel: 0});
      if (gesture.current) {
        gesture.current.side = 'fused';
        gesture.current.start = gesture.current.last;
        gesture.current.offset = difference(merged.first, gesture.current.last);
      }
    });
  }

  function settle(side: ContactSide) {
    const from = latest.current.frame;
    const next = contactSettle(from, side, sizeState.current);
    const overtravel = latest.current.overtravel;
    if (!overtravel) {
      publish({...rear, frame: next});
      return;
    }
    animate(CONTACT_RELEASE_MS, progress => publish({
      ...rear, frame: contactInterpolate(from, next, progress), overtravel: overtravel * (1 - progress),
    }), () => publish({...rear, frame: next}));
  }

  function endGesture() {
    const active = releaseCapture();
    if (active && active.side !== 'fused' && latest.current.mode === 'separate') settle(active.side);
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
    const shown = presentation.current;
    if (event.button !== 0 || !event.isPrimary || gesture.current || shown.mode === 'opening' || shown.mode === 'fusing') return;
    const point = logicalPoint(event);
    if (!point || !contactContains(shown.frame, point.x, point.y) || !stage.current) return;
    const centre = shown.frame[side === 'fused' ? 'first' : side];
    const base = side === 'fused' ? shown.frame : contactSettle(shown.frame, side, sizeState.current);
    motion.current = null;
    gesture.current = {id: event.pointerId, side, base, start: point, last: point, offset: difference(centre, point)};
    stage.current.setPointerCapture(event.pointerId);
    stage.current.dataset.contactDragging = 'true';
  }

  function push(base: BuddingContactFrame, side: ContactSide, target: Point) {
    const {settings, deformations} = options.current;
    const scale = settings.interactionStrength / 2.5;
    const scaledDeformations: ContactDeformations = [
      Math.min(1, deformations[0] * scale),
      Math.min(1, deformations[1] * scale),
    ];
    const pressed = contactPush(base, side, target, scaledDeformations);
    publish({...rear, frame: pressed.frame, overtravel: pressed.overtravel});
    if (pressed.fuse) beginFusion(pressed.frame);
  }

  function moveGesture(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    const point = logicalPoint(event);
    if (!point) return;
    active.last = point;
    if (latest.current.mode === 'fusing') return;
    if (Math.hypot(point.x - active.start.x, point.y - active.start.y) < .25) return;
    const target = {x: point.x + active.offset.x, y: point.y + active.offset.y};
    if (active.side === 'fused' && fused.current) {
      publish({...latest.current, frame: contactMoveFused(fused.current, target, fusedSizeState.current)});
    } else if (active.side !== 'fused') push(active.base, active.side, target);
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, side: MoveTarget) {
    if (gesture.current) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); endGesture(); }
      return;
    }
    if (latest.current.mode === 'opening' || latest.current.mode === 'fusing') return;
    if (!Object.hasOwn(moveKeys, event.key)) return;
    const vector = moveKeys[event.key as keyof typeof moveKeys];
    event.preventDefault();
    const frame = latest.current.frame;
    const centre = frame[side === 'fused' ? 'first' : side], distance = event.shiftKey ? 58 : 22;
    const target = {x: centre.x + vector.x * distance, y: centre.y + vector.y * distance};
    motion.current = null;
    if (side === 'fused' && fused.current) {
      publish({...latest.current, frame: contactMoveFused(fused.current, target, fusedSizeState.current)});
    } else if (side !== 'fused') {
      push(contactSettle(frame, side, sizeState.current), side, target);
      if (latest.current.mode === 'separate') settle(side);
    }
  }

  function changeSize(side: MoveTarget, value: number) {
    endGesture();
    const current = latest.current;
    if (side === 'fused' && fused.current) {
      fusedSizeState.current = value;
      setFusedSize(value);
      if (current.mode === 'fused') publish({...current, frame: contactMoveFused(fused.current, current.frame.first, value)});
      return;
    }
    if (side === 'fused') return;
    const pair: ContactSizes = side === 'first' ? [value, sizeState.current[1]] : [sizeState.current[0], value];
    sizeState.current = pair;
    setSizes(pair);
    if (current.mode === 'separate') {
      motion.current = null;
      publish({...rear, frame: contactSettle(current.frame, side, pair)});
    } else if (current.mode === 'opening') publish({...current, frame: contactOpeningFrame(current.growth, pair)});
  }

  useImperativeHandle(ref, () => ({replay: () => beginReplay(true)}), [clock]);

  useLayoutEffect(() => {
    if (!canvas.current || !stage.current) return;
    const element = canvas.current, container = stage.current;
    const renderer: {render(options: Record<string, unknown>): void; destroy(): void} = createGlassPreview(element);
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
      const {direction: light} = clock.studioLight ?? {direction: studioLightDirection(time.current)};
      renderer.render({edge:'pearl', flat:false, lightX:light.x, lightY:light.y, studioMotion:true, showGrid:false,
        growth:1, time:time.current, contact:presentation.current.frame, ...clock.material});
      dirty.current = false;
      refresh();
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
      if (!visible.current && !manualReplay.current) return false;
      if (!entry.current && !options.current.reduced) beginReplay();
      const ambient = visible.current && options.current.settings.ambient && !options.current.reduced && !failed.current;
      if (ambient) time.current += elapsed / 1000;
      const animation = motion.current;
      if (animation) {
        animation.elapsed += elapsed;
        if (animation.elapsed >= animation.duration) {
          motion.current = null;
          animation.finish();
        } else animation.sample(animation.elapsed / animation.duration);
      } else if (dirty.current || ambient) render.current?.();
      return ambient || Boolean(motion.current);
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
      renderer.destroy();
    };
  }, [clock]);

  useLayoutEffect(() => {
    dirty.current = true;
    if (reduced) {
      entry.current = true;
      endGesture();
      if (motion.current) {
        const active = motion.current;
        motion.current = null;
        active.finish();
      } else if (latest.current.mode === 'opening') publish({...rear, frame: contactRestingFrame(sizeState.current)});
    }
    clock.wake();
  }, [clock, reduced, settings]);

  useLayoutEffect(() => {
    presentation.current = picture;
    render.current?.();
    if (moveFocus.current && picture.mode === 'fused') {
      moveFocus.current = false;
      firstHit.current?.focus({preventScroll: true});
    }
  }, [picture]);

  const paths = useMemo(() => contactContourPaths(picture.frame), [picture.frame]);
  const neck = useMemo(() => picture.frame.join > 0 ? contactNeckWidth(picture.frame) : 0, [picture.frame]);
  const isFused = picture.mode === 'fusing' || picture.mode === 'fused';
  const canMove = picture.mode === 'separate' || picture.mode === 'fused';
  const {second: chamber} = picture.frame;
  const titleStyle = {
    left: camera.width / 2 + (chamber.x - WIDTH / 2) * camera.scale,
    top: camera.height / 2 + (chamber.y - chamber.ry * .236 - HEIGHT / 2) * camera.scale,
    width: chamber.rx * 1.72 * camera.scale,
    '--volume-text-reveal': String(Math.min(1, Math.max(0, (picture.growth - .92) / .08))),
  } as CSSProperties;

  return <div className="budding-contact">
    <div className="stage-scroll is-responsive ax-cubic-surface">
      <section ref={stage} className="stage is-responsive budding-contact-viewport" aria-label={ariaLabel}
        data-contact-mode={picture.mode} data-contact-frame={JSON.stringify(picture.frame)}
        data-contact-overtravel={picture.overtravel.toFixed(3)} data-contact-paths={paths.length} data-contact-neck={neck.toFixed(3)} data-growth={picture.growth.toFixed(4)}
        onPointerMove={moveGesture}
        onPointerUp={event => {if (gesture.current?.id === event.pointerId) endGesture();}}
        onPointerCancel={event => {if (gesture.current?.id === event.pointerId) endGesture();}}
        onLostPointerCapture={event => {if (gesture.current?.id === event.pointerId) endGesture();}}>
        <canvas ref={canvas} className="volume-canvas" aria-hidden="true" style={{visibility: error ? 'hidden' : undefined}}/>
        <svg aria-hidden="true" viewBox="0 0 1000 560" className="budding-contact-art" preserveAspectRatio="xMidYMid meet"
          data-renderer={error ? 'simplified-contact-fallback' : undefined}>
          {error && <>
            <defs>
              <radialGradient id={id} cx=".25" cy=".12" r=".9">
                <stop stopColor="#FBFCFF"/><stop offset=".42" stopColor="#D9E5FC"/>
                <stop offset=".76" stopColor="#E4DBF6"/><stop offset="1" stopColor="#BAC4E6"/>
              </radialGradient>
            </defs>
            {paths.map((path, index) => <path key={index} d={path} fill={`url(#${id})`} stroke="#9FAAD0" strokeWidth="2"/>)}
          </>}
          {canMove && paths.map((path, index) => <path key={index} d={path} className="budding-contact-focus"
            data-contact-focus={index ? 'second' : isFused ? 'fused' : 'first'} vectorEffect="non-scaling-stroke"/>)}
        </svg>
        <div aria-hidden={picture.growth <= .92} className="budding-contact-copy" style={titleStyle}>{children}</div>
        {error && <p className="budding-contact-fallback" role="status">{fallbackLabel}</p>}
        <div className="budding-contact-hits" style={{transform:`translate(-50%, -50%) scale(${camera.scale})`}}>
          {canMove && paths.map((path, index) => {
            const side: MoveTarget = index ? 'second' : isFused ? 'fused' : 'first';
            return <button key={index} ref={index ? undefined : firstHit} type="button" className="budding-contact-hit"
              aria-label={sideLabels[side]} data-contact-target={side} style={{clipPath:`path('${path}')`}}
              onPointerDown={event => startGesture(event, side)} onKeyDown={event => keyboard(event, side)}/>;
          })}
        </div>
      </section>
    </div>
    <div className="budding-contact-controls" data-fused={isFused}>
      {(isFused ? ['fused'] as const : ['first', 'second'] as const).map(side => {
        const index = side === 'first' ? 0 : 1;
        return <div key={side} className="budding-contact-size" data-size-slot={side} role="group" lang="en"
          aria-label={shapeLabels[side]}>
          <GlassSlider id={`contact-size-${side}`} clock={clock} label="Size" ariaLabel={`${shapeLabels[side]} size`}
            value={side === 'fused' ? fusedSize : sizes[index]} {...CONTACT_SIZE_RANGE} precision={2}
            onChange={value => changeSize(side, value)}/>
          {side !== 'fused' && <GlassSlider id={`contact-deformation-${side}`} clock={clock} label="Deformation"
            ariaLabel={`${shapeLabels[side]} deformation`} value={deformations[index]} min={0} max={1} step={.05} precision={2}
            onChange={value => setDeformations(current => index === 0 ? [value, current[1]] : [current[0], value])}/>}
        </div>;
      })}
    </div>
  </div>;
});
