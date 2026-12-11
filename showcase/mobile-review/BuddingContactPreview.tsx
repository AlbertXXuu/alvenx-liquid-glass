import {
  forwardRef, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode,
} from 'react';
import {GlassSlider, type GlassClock, type ReviewSettings, type VolumeStageHandle} from '../../src';
import {studioLightDirection} from '../../src/GlassClock';
import {createGlassPreview} from '../../src/volume-renderer.js';
import {contactContains, contactContourPaths, contactNeckWidth, type BuddingContactFrame, type BuddingContactLobe} from '../../src/budding-contact-geometry';
import {
  CONTACT_DEFORMATIONS, CONTACT_FUSION_MS, CONTACT_RELEASE_MS, CONTACT_REPLAY_MS, CONTACT_SIZES, CONTACT_SIZE_RANGE,
  contactFusionFrame, contactInterpolate, contactMoveFused, contactOpeningFrame, contactPush, contactRestingFrame, contactSettle,
  contactSingleFrame, createContactFusion,
  type ContactDeformations, type ContactSide, type ContactSizes,
} from './budding-contact-motion';
import './budding-contact.css';

type Point = {x: number; y: number};
type Mode = 'single' | 'opening' | 'separate' | 'fusing' | 'fused';
type MoveTarget = ContactSide | 'fused' | 'single';
type Picture = {
  frame: BuddingContactFrame;
  owner: ContactSide;
  mode: Mode;
  growth: number;
  overtravel: number;
  content?: BuddingContactLobe;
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
  children: ReactNode;
};

const WIDTH = 1000;
const HEIGHT = 560;
const rear = {mode: 'separate', growth: 1, overtravel: 0} as const;
const sideLabels = {
  en: {
    single: 'Open the glass shape',
    first: 'Move the first glass shape with arrow keys',
    second: 'Move the second glass shape with arrow keys',
    fused: 'Split the glass shape, or move it with arrow keys',
  },
  'zh-CN': {
    single: '打开玻璃形体',
    first: '用方向键移动第一个玻璃形体',
    second: '用方向键移动第二个玻璃形体',
    fused: '分开玻璃形体，或用方向键移动',
  },
} as const;
const shapeLabels = {first:'First glass shape', second:'Second glass shape', fused:'Fused glass shape'} as const;
const moveKeys = {
  ArrowLeft: {x: -1, y: 0}, ArrowRight: {x: 1, y: 0},
  ArrowUp: {x: 0, y: -1}, ArrowDown: {x: 0, y: 1},
} as const;
const difference = (a: Point, b: Point) => ({x: a.x - b.x, y: a.y - b.y});
const add = (a: Point, b: Point) => ({x: a.x + b.x, y: a.y + b.y});
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export const BuddingContactPreview = forwardRef<VolumeStageHandle, ContactPreviewProps>(function BuddingContactPreview(
  {clock, settings, reduced, ariaLabel, fallbackLabel, language, onPlayingChange, children}, ref,
) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const contentRegion = useRef<HTMLDivElement>(null);
  const [picture, setPicture] = useState<Picture>(() => ({
    frame: contactSingleFrame(), owner: 'second', mode: 'single', growth: 0, overtravel: 0,
  }));
  const [contentReady, setContentReady] = useState(false);
  const [sizes, setSizes] = useState<ContactSizes>(CONTACT_SIZES);
  const [fusedSize, setFusedSize] = useState(1);
  const [deformations, setDeformations] = useState<ContactDeformations>(CONTACT_DEFORMATIONS);
  const [error, setError] = useState(false);
  const [painted, setPainted] = useState(false);
  const [camera, setCamera] = useState({width: 0, height: 0, scale: 0});
  const presentation = useRef(picture);
  const latest = useRef(picture);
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

  function beginOpening(seed: BuddingContactFrame, owner: ContactSide) {
    releaseCapture();
    motion.current = null;
    fused.current = null;
    fusionTarget.current = null;
    const finish = () => {
      manualReplay.current = false;
      const frame = contactRestingFrame(sizeState.current, seed[owner], owner);
      publish({...rear, frame, owner});
      setContentReady(true);
      options.current.onPlayingChange(false);
    };
    if (options.current.reduced) { finish(); return; }
    manualReplay.current = true;
    options.current.onPlayingChange(true);
    const sample = (growth: number) => publish({
      frame: contactOpeningFrame(growth, sizeState.current, seed, owner),
      mode: 'opening', owner, growth, overtravel: 0,
    });
    sample(0);
    animate(CONTACT_REPLAY_MS, sample, finish);
  }

  function beginReplay() {
    const seed = contactSingleFrame();
    beginOpening(seed, seed.single ?? 'second');
  }

  function beginFusion(frame: BuddingContactFrame, owner: ContactSide) {
    const previousOwner = latest.current.owner;
    const fusion = createContactFusion(frame, owner);
    fused.current = fusion.base;
    fusionTarget.current = frame[owner];
    fusedSizeState.current = 1;
    setFusedSize(1);
    if (gesture.current) {
      gesture.current.side = 'fused';
      gesture.current.offset = difference(frame[owner], gesture.current.last);
      gesture.current.moved = true;
    }
    const overtravel = latest.current.overtravel;
    const sample = (progress: number) => {
      const nextFrame = contactFusionFrame(fusion, progress, fusionTarget.current ?? frame[owner]);
      const carrier = nextFrame[owner], previous = nextFrame[previousOwner];
      const t = Math.min(1, Math.max(0, (progress - .48) / .37));
      const blend = t * t * (3 - 2 * t);
      const content = {
        ...carrier, x: mix(previous.x, carrier.x, blend), y: mix(previous.y, carrier.y, blend),
        rx: mix(previous.rx, carrier.rx, blend), ry: mix(previous.ry, carrier.ry, blend),
      };
      publish({frame: nextFrame, mode: 'fusing', owner, growth: 1, overtravel, content});
    };
    sample(0);
    animate(CONTACT_FUSION_MS, sample, () => {
      const merged = contactMoveFused(fusion.base, fusionTarget.current ?? frame[owner], fusedSizeState.current);
      publish({frame: merged, mode: 'fused', owner, growth: 1, overtravel: 0});
    });
  }

  function settle(side: ContactSide) {
    const {frame: from, owner, overtravel} = latest.current;
    const next = contactSettle(from, side, sizeState.current);
    if (!overtravel) {
      publish({...rear, frame: next, owner});
      return;
    }
    animate(CONTACT_RELEASE_MS, progress => publish({
      ...rear, frame: contactInterpolate(from, next, progress), owner, overtravel: overtravel * (1 - progress),
    }), () => publish({...rear, frame: next, owner}));
  }

  function endGesture() {
    const active = releaseCapture();
    if (active && (active.side === 'first' || active.side === 'second') && latest.current.mode === 'separate') settle(active.side);
  }

  function activateSurface() {
    const shown = latest.current;
    if (shown.mode === 'single' || shown.mode === 'fused') beginOpening(shown.frame, shown.owner);
  }

  function finishGesture(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const point = logicalPoint(event), shown = latest.current;
    const stillTap = !active.moved && Math.hypot(event.clientX - active.screenStart.x, event.clientY - active.screenStart.y) < 6;
    const activate = stillTap && active.startedOn === shown.mode && point && contactContains(shown.frame, point.x, point.y);
    endGesture();
    if (activate) {
      consumedTapAt.current = performance.now();
      activateSurface();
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
    const shown = presentation.current;
    if (event.button !== 0 || !event.isPrimary || gesture.current || shown.mode === 'opening' || shown.mode === 'fusing') return;
    const point = logicalPoint(event);
    if (!point || !contactContains(shown.frame, point.x, point.y) || !stage.current) return;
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
      id: event.pointerId, side, startedOn: side, base, last: point, offset: difference(centre, point),
      screenStart: {x: event.clientX, y: event.clientY}, moved: false,
    };
    stage.current.setPointerCapture(event.pointerId);
  }

  function push(base: BuddingContactFrame, side: ContactSide, target: Point) {
    const {settings, deformations} = options.current;
    const scale = settings.interactionStrength / 2.5;
    const scaledDeformations: ContactDeformations = [
      Math.min(1, deformations[0] * scale),
      Math.min(1, deformations[1] * scale),
    ];
    const pressed = contactPush(base, side, target, scaledDeformations);
    publish({...rear, frame: pressed.frame, owner: latest.current.owner, overtravel: pressed.overtravel});
    if (pressed.fuse) beginFusion(pressed.frame, side);
  }

  function moveGesture(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    const point = logicalPoint(event);
    if (!point) return;
    active.last = point;
    if (!active.moved && Math.hypot(event.clientX - active.screenStart.x, event.clientY - active.screenStart.y) < 6) return;
    active.moved = true;
    if (active.side === 'single') return;
    if (stage.current) stage.current.dataset.contactDragging = 'true';
    const target = add(point, active.offset);
    if (latest.current.mode === 'fusing') {
      fusionTarget.current = target;
      return;
    }
    if (active.side === 'fused' && fused.current) {
      publish({...latest.current, frame: contactMoveFused(fused.current, target, fusedSizeState.current)});
    } else if (active.side !== 'fused') push(active.base, active.side, target);
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, side: MoveTarget) {
    if (gesture.current) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); endGesture(); }
      return;
    }
    if (side === 'single' || latest.current.mode === 'opening' || latest.current.mode === 'fusing') return;
    if (!Object.hasOwn(moveKeys, event.key)) return;
    const vector = moveKeys[event.key as keyof typeof moveKeys];
    event.preventDefault();
    const frame = latest.current.frame;
    const centre = frame[side === 'fused' ? latest.current.owner : side], distance = event.shiftKey ? 58 : 22;
    const target = {x: centre.x + vector.x * distance, y: centre.y + vector.y * distance};
    motion.current = null;
    if (side === 'fused' && fused.current) {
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
      if (!visible.current && !manualReplay.current) return false;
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
      endGesture();
      if (motion.current) {
        const active = motion.current;
        motion.current = null;
        active.finish();
      }
    }
    clock.wake();
  }, [clock, reduced, settings]);

  useLayoutEffect(() => {
    presentation.current = picture;
    render.current?.();
  }, [picture]);

  const paths = useMemo(() => contactContourPaths(picture.frame), [picture.frame]);
  const neck = useMemo(() => picture.frame.join > 0 || picture.frame.bridge ? contactNeckWidth(picture.frame) : 0, [picture.frame]);
  const busy = picture.mode === 'opening' || picture.mode === 'fusing';
  const isFused = picture.mode === 'fused';
  const visibleControls = picture.mode === 'separate' ? ['first', 'second'] as const : isFused ? ['fused'] as const : [];
  const chamber = picture.content ?? picture.frame[picture.owner];
  const contentWidth = chamber.rx * 1.64 * camera.scale;
  const targets: {body: ContactSide; side: MoveTarget; path: string}[] = [];
  if (picture.mode === 'separate') {
    if (paths[0]) targets.push({body: 'first', side: 'first', path: paths[0]});
    if (paths[1]) targets.push({body: 'second', side: 'second', path: paths[1]});
  } else {
    const path = paths[paths.length === 2 && picture.owner === 'second' ? 1 : 0];
    const side = picture.mode === 'single' ? 'single' : picture.mode === 'fused' || picture.mode === 'fusing' ? 'fused' : picture.owner;
    if (path) targets.push({body: picture.owner, side, path});
  }
  const titleStyle = {
    left: camera.width / 2 + (chamber.x - WIDTH / 2) * camera.scale,
    top: camera.height / 2 + (chamber.y - chamber.ry * .115 - HEIGHT / 2) * camera.scale,
    width: contentWidth,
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
        onPointerMove={moveGesture}
        onPointerUp={finishGesture}
        onPointerCancel={event => {if (gesture.current?.id === event.pointerId) endGesture();}}
        onLostPointerCapture={event => {if (gesture.current?.id === event.pointerId) endGesture();}}>
        <canvas ref={canvas} className="volume-canvas" aria-hidden="true" style={{visibility: error || !painted ? 'hidden' : undefined}}/>
        <svg aria-hidden="true" viewBox="0 0 1000 560" className="budding-contact-art" preserveAspectRatio="xMidYMid meet"
          data-renderer={error ? 'simplified-contact-fallback' : undefined}>
          {(error || !painted) && <>
            <defs>
              <radialGradient id={id} cx=".25" cy=".12" r=".9">
                <stop stopColor="#FBFCFF"/><stop offset=".42" stopColor="#D9E5FC"/>
                <stop offset=".76" stopColor="#E4DBF6"/><stop offset="1" stopColor="#BAC4E6"/>
              </radialGradient>
            </defs>
            {paths.map((path, index) => <path key={index} d={path} fill={`url(#${id})`} stroke="#9FAAD0" strokeWidth="2"/>)}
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
              if (event.detail === 0 && (side === 'single' || side === 'fused')) activateSurface();
            }}/>)}
        </div>
        <div ref={contentRegion} inert={!contentReady} data-contact-content data-contact-content-ready={contentReady}
          className="budding-contact-copy" style={titleStyle}>
          {children}
          <label className="budding-contact-field">
            <span className="visually-hidden">{fieldLabel}</span>
            <input type="text" className="budding-contact-input" placeholder={fieldLabel}/>
          </label>
        </div>
      </section>
    </div>
    {visibleControls.length > 0 && <div className="budding-contact-controls" data-fused={isFused}>
      {visibleControls.map(side => {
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
    </div>}
  </div>;
});
