import {contactLobeRadius, contactLobeSupport, type BuddingContactFrame, type BuddingContactLobe} from '../../src/budding-contact-geometry';

export type ContactSide = 'first' | 'second';
export type ContactSizes = readonly [number, number];
export type ContactDeformations = readonly [number, number];
type Point = {x: number; y: number};

export const CONTACT_SIZES: ContactSizes = [1, 1];
export const CONTACT_SIZE_RANGE = {min: .66, max: 1.12, step: .02};
export const CONTACT_DEFORMATIONS: ContactDeformations = [.62, .62];
export const CONTACT_REPLAY_MS = 3000;
export const CONTACT_OPEN_MS = 1080;
export const CONTACT_RETURN_MS = 940;
export const CONTACT_FUSION_MS = 730;
export const CONTACT_RELEASE_MS = 330;

const width = 1000, height = 560, inset = 14;
const splitAt = .86, narrowFrom = .64, separation = 1.8;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const sizeValue = (value: number) => clamp(Number.isFinite(value) ? value : 1, CONTACT_SIZE_RANGE.min, CONTACT_SIZE_RANGE.max);
const ease = (value: number) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const opposite = (axis: Point) => ({x: -axis.x, y: -axis.y});
const along = (point: Point, axis: Point, distance: number) => ({x: point.x + axis.x * distance, y: point.y + axis.y * distance});
const between = (a: Point, b: Point, u: number) => ({x: mix(a.x, b.x, u), y: mix(a.y, b.y, u)});
export const otherContactSide = (side: ContactSide): ContactSide => side === 'first' ? 'second' : 'first';

function centreWithinField(lobe: BuddingContactLobe, point: Point): BuddingContactLobe {
  return {
    ...lobe,
    x: clamp(point.x, inset + lobe.rx, width - inset - lobe.rx),
    y: clamp(point.y, inset + lobe.ry, height - inset - lobe.ry),
  };
}

function direction(from: Point, to: Point, side: ContactSide) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  return distance > .001 ? {x: dx / distance, y: dy / distance, distance} : {
    x: side === 'first' ? -1 : 1, y: 0, distance,
  };
}

function orderedLobes(sizes: ContactSizes, gap: number, anchor?: Point): BuddingContactFrame {
  const a = sizeValue(sizes[0]), b = sizeValue(sizes[1]);
  const first = {x: 0, y: 280, rx: 150 * a, ry: 150 * a, exponent: 2};
  const second = {x: 0, y: 280, rx: 255 * b, ry: 210 * b, exponent: 3.2};
  const breadth = (first.rx + second.rx) * 2;
  const spacing = Math.min(gap, width - 2 * inset - breadth);
  const secondOffset = first.rx * 2 + spacing + second.rx;
  // Open into the available space. The dragged sphere is always the mother,
  // even when it came from the right-hand chamber.
  const mirror = anchor && anchor.x > width / 2;
  const left = clamp(anchor ? (mirror ? width - anchor.x : anchor.x) - first.rx : 512.5 - (breadth + spacing) / 2, inset, width - inset - breadth - spacing);
  const maxY = Math.max(first.ry, second.ry);
  first.x = left + first.rx;
  second.x = left + secondOffset;
  if (mirror) { first.x = width - first.x; second.x = width - second.x; }
  first.y = second.y = clamp(anchor?.y ?? 280, inset + maxY, height - inset - maxY);
  return {first, second, join: 0};
}

export function contactSingleFrame(): BuddingContactFrame {
  const sphere = contactRestingFrame(CONTACT_SIZES).first;
  return {first: sphere, second: sphere, single: 'first', join: 0};
}

export function contactRestingFrame(sizes: ContactSizes, anchor?: Point): BuddingContactFrame {
  return orderedLobes(sizes, 74, anchor);
}

function lobeBetween(a: BuddingContactLobe, b: BuddingContactLobe, u: number): BuddingContactLobe {
  const dent = b.dent ?? a.dent;
  const depth = mix(a.dent?.depth ?? 0, b.dent?.depth ?? 0, u);
  return {
    ...between(a, b, u),
    rx: mix(a.rx, b.rx, u),
    ry: mix(a.ry, b.ry, u),
    exponent: mix(a.exponent, b.exponent, u),
    dent: dent && depth > 0 ? {...dent, depth} : undefined,
  };
}

// Each time window is a cubic Bézier with control ordinates 0, 0, 1, 1.
export const phase = (t: number, start: number, end: number) => ease((t - start) / (end - start));

/** Grow the chamber out of the near surface of the mother. The cap starts
 * entirely inside the sphere. The wide waist and both settled silhouettes
 * use the original showcase composition before the final pinch. */
export function contactOpeningFrame(progress: number, sizes: ContactSizes, seed: BuddingContactFrame, owner: ContactSide): BuddingContactFrame {
  if (progress <= 0) return seed;
  const source = seed[owner];
  const rest = contactRestingFrame(sizes, source);
  const sign = Math.sign(rest.second.x - rest.first.x);
  const stretch = (Math.abs(rest.second.x - rest.first.x) - rest.first.rx - rest.second.rx - 55) / 2;
  const joined = {
    first: {...rest.first, x: rest.first.x + sign * stretch},
    second: {...rest.second, x: rest.second.x - sign * stretch},
  };
  const critical = 110;
  if (progress < narrowFrom) {
    const bud = phase(progress, .055, narrowFrom);
    const reach = phase(progress, .06, .57);
    const strain = phase(progress, 0, .095) * (1 - phase(progress, .095, .245));
    const pull = phase(progress, .13, .325) * (1 - phase(progress, .325, .62));
    const body = lobeBetween(source, joined.first, phase(progress, 0, .56));
    const stretchX = 1 - .033 * strain + .044 * pull;
    const first = {...body, rx: body.rx * stretchX, ry: body.ry / stretchX};
    const initialRadius = Math.min(source.rx * .29, 42);
    const rx = mix(initialRadius, joined.second.rx, bud);
    const ry = mix(initialRadius, joined.second.ry, bud);
    const gap = mix(-2.5 * initialRadius, 55, reach);
    const second = {
      x: first.x + sign * (first.rx + rx + gap), y: first.y, rx, ry,
      exponent: mix(2, joined.second.exponent, phase(progress, .255, .63)),
    };
    return {first, second, join: 160 * phase(progress, .075, .53)};
  }
  if (progress < splitAt) {
    const u = phase(progress, narrowFrom, splitAt);
    return {...joined, join: mix(160, critical, u)};
  }
  const u = phase(progress, splitAt, 1);
  const recoil = phase(progress, splitAt, .935) * (1 - phase(progress, .935, 1));
  const first = lobeBetween(joined.first, rest.first, u);
  const second = lobeBetween(joined.second, rest.second, u);
  return {
    first: {...first, x: first.x - sign * 3.8 * recoil},
    second: {...second, x: second.x + sign * 3.3 * recoil},
    join: critical * (1 - u),
  };
}

function support(lobe: BuddingContactLobe, axis: Point) {
  return contactLobeSupport(lobe, axis.x, axis.y);
}

function contactSpacing(moving: BuddingContactLobe, still: BuddingContactLobe, axis: Point) {
  return support(moving, opposite(axis)) + support(still, axis);
}

function projectedSeparation(pair: {moving: BuddingContactLobe; still: BuddingContactLobe}, axis: Point) {
  return (pair.moving.x - pair.still.x) * axis.x + (pair.moving.y - pair.still.y) * axis.y;
}

/** Find the best local separating plane of the undeformed silhouettes. The
 * centre line supplies its orientation when the requested pose interpenetrates. */
function contactAxis(moving: BuddingContactLobe, still: BuddingContactLobe, side: ContactSide) {
  const nominal = direction(still, moving, side);
  const centreAngle = Math.atan2(nominal.y, nominal.x);
  const sample = (angle: number) => {
    const axis = {x: Math.cos(angle), y: Math.sin(angle)};
    return {axis, gap: projectedSeparation({moving, still}, axis) - contactSpacing(moving, still, axis)};
  };
  let left = centreAngle - .68, right = centreAngle + .68;
  for (let i = 0; i < 14; i++) {
    const a = mix(left, right, 1 / 3), b = mix(left, right, 2 / 3);
    if (sample(a).gap < sample(b).gap) left = a;
    else right = b;
  }
  const found = sample((left + right) / 2), central = sample(centreAngle);
  // Preserve horizontal/vertical symmetry when numerical candidates tie.
  return found.gap > central.gap + .006 ? found : central;
}

function placeApart(moving: BuddingContactLobe, still: BuddingContactLobe, axis: Point, spacing: number) {
  const needed = spacing - projectedSeparation({moving, still}, axis);
  const placed = centreWithinField(moving, along(moving, axis, needed));
  const available = projectedSeparation({moving: placed, still}, axis);
  if (available >= spacing - .02) return {moving: placed, still};
  return {moving: placed, still: centreWithinField(still, along(still, axis, available - spacing))};
}

function dent(lobe: BuddingContactLobe, axis: Point, amount: number): BuddingContactLobe {
  const depth = Math.min(lobe.rx, lobe.ry) * amount;
  return depth > 0 ? {...lobe, dent: {...axis, depth}} : lobe;
}

/** Pointer travel beyond the separating planes sets pressure. Shape settings
 * affect local strain; the threshold uses the unpressed geometry. */
export function contactPush(frame: BuddingContactFrame, side: ContactSide, target: Point, deformations: ContactDeformations) {
  const stillSide = otherContactSide(side);
  const moving = frame[side], still = frame[stillSide];
  const intended = centreWithinField(moving, target);
  const {axis, gap} = contactAxis(intended, still, side);
  const overtravel = Math.max(0, separation - gap);
  const threshold = clamp(Math.min(moving.rx, moving.ry, still.rx, still.ry) * .34, 27, 51);
  if (overtravel === 0) {
    return {frame: {...frame, [side]: intended, separation: axis}, overtravel, threshold, fuse: false};
  }
  const pressure = ease(overtravel / threshold);
  const movingIndex = side === 'first' ? 0 : 1;
  const pressedMoving = dent(intended, opposite(axis), .22 * pressure * clamp(deformations[movingIndex], 0, 1));
  const pressedStill = dent(still, axis, .15 * pressure * clamp(deformations[1 - movingIndex], 0, 1));
  const spacing = contactSpacing(pressedMoving, pressedStill, axis) + separation;
  const placement = placeApart(pressedMoving, pressedStill, axis, spacing);
  // Clamping may consume the available travel at a corner. Keep the last
  // unconstrained shape there and leave the usual fusion threshold available.
  const fits = projectedSeparation(placement, axis) >= spacing - .05;
  const next = fits ? {...frame, [side]: placement.moving, [stillSide]: placement.still, separation: axis} : frame;
  return {frame: next, overtravel, threshold, fuse: fits && overtravel >= threshold};
}

export function contactSettle(frame: BuddingContactFrame, side: ContactSide, sizes: ContactSizes): BuddingContactFrame {
  const rest = contactRestingFrame(sizes);
  const stillSide = otherContactSide(side);
  const moving = centreWithinField(rest[side], frame[side]);
  const still = centreWithinField(rest[stillSide], frame[stillSide]);
  const {axis, gap} = contactAxis(moving, still, side);
  const spacing = contactSpacing(moving, still, axis) + 5;
  if (gap >= 5) return {...rest, [side]: moving, [stillSide]: still, separation: axis};
  const placement = placeApart(moving, still, axis, spacing);
  return projectedSeparation(placement, axis) < spacing - 1 ? rest : {
    ...rest, [side]: placement.moving, [stillSide]: placement.still, separation: axis,
  };
}

function boundaryPoint(lobe: BuddingContactLobe, angle: number) {
  const axis = {x: Math.cos(angle), y: Math.sin(angle)};
  return along(lobe, axis, contactLobeRadius(lobe, axis.x, axis.y));
}

/** Locate the nearest opposed boundary points on the pressed outlines. */
function nearestOpposed(first: BuddingContactLobe, second: BuddingContactLobe) {
  const axis = Math.atan2(second.y - first.y, second.x - first.x);
  let angleA = axis, angleB = axis + Math.PI, reach = .68;
  for (let round = 0; round < 4; round++) {
    const centreA = angleA, centreB = angleB;
    let distance = Infinity;
    for (let i = -5; i <= 5; i++) {
      const a = centreA + reach * i / 5;
      const p = boundaryPoint(first, a);
      for (let j = -5; j <= 5; j++) {
        const b = centreB + reach * j / 5;
        const q = boundaryPoint(second, b);
        const squared = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (squared < distance) { angleA = a; angleB = b; distance = squared; }
      }
    }
    reach /= 4;
  }
  const a = boundaryPoint(first, angleA), b = boundaryPoint(second, angleB);
  return {a, b};
}

export function createContactFusion(frame: BuddingContactFrame, owner: ContactSide) {
  const {a, b} = nearestOpposed(frame.first, frame.second);
  const r = frame.first.rx;
  const shape = {x: frame[owner].x, y: frame[owner].y, exponent: 2, rx: r, ry: r};
  return {frame, owner, a, b, base: {...frame, [owner]: shape, single: owner}};
}

type Fusion = ReturnType<typeof createContactFusion>;

export function contactMoveFused(base: BuddingContactFrame, target: Point, size = 1): BuddingContactFrame {
  const owner = base.single ?? 'first', source = base[owner];
  const factor = sizeValue(size);
  const carrier = centreWithinField({...source, rx: source.rx * factor, ry: source.ry * factor}, target);
  return {...base, [owner]: carrier, single: owner, join: 0};
}

export function contactFusionFrame(fusion: Fusion, progress: number, target: Point): BuddingContactFrame {
  const {frame, owner, base, a, b} = fusion;
  const end = contactMoveFused(base, target);
  if (progress >= 1) return end;
  const other = otherContactSide(owner);
  const delta = {x: target.x - frame[owner].x, y: target.y - frame[owner].y};
  const translated = (shape: BuddingContactLobe) => centreWithinField(shape, along(shape, delta, 1));
  const fromCarrier = translated(frame[owner]), fromPassive = translated(frame[other]);
  if (progress <= 0) return {...frame, [owner]: fromCarrier, [other]: fromPassive};

  const axis = frame.separation ?? direction(frame[other], frame[owner], owner);
  const withDent = (shape: BuddingContactLobe, factor: number): BuddingContactLobe => ({
    ...shape, dent: shape.dent && factor > 0 ? {...shape.dent, depth: shape.dent.depth * factor} : undefined,
  });
  // Keep a gap between the two shoulders as the bridge grows. Relax the
  // local caps before bringing the convex bodies together so the shoulders
  // cannot close around pockets beside the new bridge.
  const remaining = 1 - ease((progress - .10) / .26);
  let openCarrier = withDent(fromCarrier, remaining), openPassive = withDent(fromPassive, remaining);
  const gap = contactSpacing(openCarrier, openPassive, axis) + separation;
  const offset = Math.max(0, gap - projectedSeparation({moving: openCarrier, still: openPassive}, axis));
  openPassive = centreWithinField(openPassive, along(openPassive, axis, -offset));
  const missing = gap - projectedSeparation({moving: openCarrier, still: openPassive}, axis);
  if (missing > .05) openCarrier = centreWithinField(openCarrier, along(openCarrier, axis, missing));

  // The shoulder is absorbed first. The far end follows, rounding off as
  // the carrier receives the volume. One small overshoot settles to a circle.
  const receive = phase(progress, .22, .91);
  const flow = phase(progress, .32, .91);
  const swell = phase(progress, .20, .71) - phase(progress, .71, 1);
  const body = lobeBetween(openCarrier, end[owner], receive);
  const carrier = {...body, rx: body.rx * (1 + .092 * swell), ry: body.ry * (1 + .072 * swell)};
  const passive = lobeBetween(openPassive, {...end[owner], rx: 1, ry: 1}, flow);
  const first = owner === 'first' ? carrier : passive;
  const second = owner === 'second' ? carrier : passive;
  const normalA = direction(frame.first, a, 'second'), normalB = direction(frame.second, b, 'first');
  const edgeA = along(first, normalA, contactLobeRadius(first, normalA.x, normalA.y));
  const edgeB = along(second, normalB, contactLobeRadius(second, normalB.x, normalB.y));
  const bridgeAxis = direction(a, b, 'second'), centre = between(edgeA, edgeB, .5);
  const radius = (1.0 + 52 * phase(progress, 0, .39)) * (1 - phase(progress, .39, .6));
  return {
    first, second, join: 115 * phase(progress, .32, .64) * (1 - phase(progress, .68, .91)), separation: axis,
    bridge: radius > .01 ? {...centre, nx: bridgeAxis.x, ny: bridgeAxis.y, halfLength: Math.min(5, bridgeAxis.distance / 2), radius} : undefined,
  };
}

/** Find tangency on the actual approach line, including after diagonal
 * dragging. A tap leaves the mother in place and recalls only the chamber. */
export function createRecall(frame: BuddingContactFrame) {
  const {first, second} = frame;
  let low = 0, high = 1;
  for (let i = 0; i < 18; i++) {
    const t = (low + high) / 2;
    const moving = {...second, ...between(second, first, t)};
    if (contactAxis(moving, first, 'second').gap > separation) low = t;
    else high = t;
  }
  const arrival = {...second, ...between(second, first, low)};
  const {axis} = contactAxis(arrival, first, 'second');
  return {frame, fusion: createContactFusion({first, second: arrival, join: 0, separation: opposite(axis)}, 'first')};
}

export function recallFrame(recall: ReturnType<typeof createRecall>, progress: number) {
  const {frame, fusion} = recall;
  if (progress < .26) return contactInterpolate(frame, fusion.frame, progress / .26);
  return contactFusionFrame(fusion, (progress - .26) / .74, frame.first);
}

export function contactInterpolate(from: BuddingContactFrame, to: BuddingContactFrame, progress: number): BuddingContactFrame {
  const u = ease(progress);
  return {
    first: lobeBetween(from.first, to.first, u),
    second: lobeBetween(from.second, to.second, u),
    join: mix(from.join, to.join, u),
    separation: from.separation ?? to.separation,
  };
}
