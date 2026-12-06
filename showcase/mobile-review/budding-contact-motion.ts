import type { BuddingContactFrame, BuddingContactLobe } from '../../src/budding-contact-geometry';

export type ContactSide = 'first' | 'second';
export type ContactSizes = readonly [number, number];
export type ContactDeformations = readonly [number, number];
type Point = { x: number; y: number };

export const CONTACT_SIZES: ContactSizes = [1, 1];
export const CONTACT_SIZE_RANGE = { min: .66, max: 1.12, step: .02 };
export const CONTACT_DEFORMATIONS: ContactDeformations = [.62, .62];
export const CONTACT_REPLAY_MS = 3000;
export const CONTACT_FUSION_MS = 640;
export const CONTACT_RELEASE_MS = 330;

const width = 1000, height = 560, inset = 14;
const splitAt = .82;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const sizeValue = (value: number) => clamp(Number.isFinite(value) ? value : 1, CONTACT_SIZE_RANGE.min, CONTACT_SIZE_RANGE.max);
const ease = (value: number) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const other = (side: ContactSide) => side === 'first' ? 'second' : 'first';

function orderedLobes(sizes: ContactSizes, gap: number): BuddingContactFrame {
  const a = sizeValue(sizes[0]), b = sizeValue(sizes[1]);
  const first = { x: 0, y: 280, rx: 150 * a, ry: 150 * a, exponent: 2 };
  const second = { x: 0, y: 280, rx: 255 * b, ry: 210 * b, exponent: 3.2 };
  const breadth = (first.rx + second.rx) * 2;
  const spacing = Math.min(gap, width - 2 * inset - breadth);
  const left = clamp(512.5 - (breadth + spacing) / 2, inset, width - inset - breadth - spacing);
  first.x = left + first.rx;
  second.x = left + first.rx * 2 + spacing + second.rx;
  return { first, second, join: 0 };
}

export function contactRestingFrame(sizes: ContactSizes): BuddingContactFrame {
  return orderedLobes(sizes, 74);
}

/** The last connected interval changes only the field's union radius. Its
 * waist cannot widen as the field monotonically shrinks. After the crossing,
 * the centres move outward while the remaining blend drops to zero. */
export function contactOpeningFrame(progress: number, sizes: ContactSizes): BuddingContactFrame {
  const joined = orderedLobes(sizes, 55);
  const gap = joined.second.x - joined.second.rx - joined.first.x - joined.first.rx;
  const critical = 2 * gap;
  if (progress <= splitAt) {
    const thickness = 50 * (1 - ease(progress / splitAt));
    return { ...joined, join: critical + thickness };
  }
  const released = contactRestingFrame(sizes);
  const u = ease((progress - splitAt) / (1 - splitAt));
  return {
    first: { ...joined.first, x: mix(joined.first.x, released.first.x, u) },
    second: { ...joined.second, x: mix(joined.second.x, released.second.x, u) },
    join: critical * (1 - u),
  };
}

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
  return distance > .001 ? { x: dx / distance, y: dy / distance, distance } : {
    x: side === 'first' ? -1 : 1, y: 0, distance,
  };
}

/** The dual norm is the perpendicular support distance of a superellipse.
 * Keeping the two support lines apart prevents contact from creating a third
 * visible island or a premature overlapping silhouette. */
function support(lobe: BuddingContactLobe, axis: Point) {
  const q = lobe.exponent / (lobe.exponent - 1);
  return (Math.abs(lobe.rx * axis.x) ** q + Math.abs(lobe.ry * axis.y) ** q) ** (1 / q);
}

function along(point: Point, axis: Point, distance: number) {
  return { x: point.x + axis.x * distance, y: point.y + axis.y * distance };
}

function placeApart(moving: BuddingContactLobe, still: BuddingContactLobe, axis: Point, spacing: number) {
  const placed = centreWithinField(moving, along(still, axis, spacing));
  const available = (placed.x - still.x) * axis.x + (placed.y - still.y) * axis.y;
  if (available >= spacing - .02) return { moving: placed, still };
  const movedStill = centreWithinField(still, along(still, axis, available - spacing));
  return { moving: placed, still: movedStill };
}

function projectedSeparation(pair: { moving: BuddingContactLobe; still: BuddingContactLobe }, axis: Point) {
  return (pair.moving.x - pair.still.x) * axis.x + (pair.moving.y - pair.still.y) * axis.y;
}

function squash(lobe: BuddingContactLobe, axis: Point, amount: number) {
  return {
    ...lobe,
    rx: lobe.rx * (1 - amount * axis.x ** 2 + amount * .3 * axis.y ** 2),
    ry: lobe.ry * (1 - amount * axis.y ** 2 + amount * .3 * axis.x ** 2),
  };
}

/** Input is travel beyond the contact plane, independent of hardware pressure. */
export function contactPush(frame: BuddingContactFrame, side: ContactSide, target: Point, deformations: ContactDeformations) {
  const moving = frame[side], still = frame[other(side)];
  const intended = centreWithinField(moving, target);
  const axis = direction(still, intended, side);
  const contact = support(moving, axis) + support(still, axis);
  const overtravel = Math.max(0, contact - axis.distance);
  const threshold = clamp(Math.min(moving.rx, moving.ry, still.rx, still.ry) * .34, 27, 51);
  const pressure = 0.2 * ease(overtravel / threshold);
  const movingIndex = side === 'first' ? 0 : 1;
  const compression = pressure * clamp(deformations[movingIndex], 0, 1);
  const restingCompression = pressure * .64 * clamp(deformations[1 - movingIndex], 0, 1);
  if (overtravel === 0) {
    return { frame: { ...frame, [side]: intended, join: 0 }, compression, overtravel, threshold, fuse: false };
  }
  const pressedMoving = squash(moving, axis, compression);
  const pressedStill = squash(still, axis, restingCompression);
  const spacing = support(pressedMoving, axis) + support(pressedStill, axis) + 1.5;
  const placement = placeApart(pressedMoving, pressedStill, axis, spacing);
  // Near a viewport corner there may be no room for this contact axis. Keep
  // the last safe placement until the gesture really crosses the fusion gate.
  const result = projectedSeparation(placement, axis) >= spacing - .05
    ? { ...frame, [side]: placement.moving, [other(side)]: placement.still, join: 0 }
    : frame;
  return { frame: result, compression, overtravel, threshold, fuse: overtravel >= threshold };
}

export function contactSettle(frame: BuddingContactFrame, side: ContactSide, sizes: ContactSizes): BuddingContactFrame {
  const rest = contactRestingFrame(sizes);
  const stillSide = other(side);
  const moving = { ...rest[side], x: frame[side].x, y: frame[side].y };
  const still = centreWithinField(rest[stillSide], frame[stillSide]);
  const axis = direction(still, moving, side);
  const spacing = support(moving, axis) + support(still, axis) + 5;
  if (axis.distance >= spacing) return { ...rest, [side]: centreWithinField(moving, moving), [stillSide]: still };
  const placement = placeApart(moving, still, axis, spacing);
  const actual = projectedSeparation(placement, axis);
  return actual < spacing - 1 ? rest : { ...rest, [side]: placement.moving, [stillSide]: placement.still };
}

function fusionBase(frame: BuddingContactFrame) {
  const firstArea = frame.first.rx * frame.first.ry, secondArea = frame.second.rx * frame.second.ry;
  const area = firstArea + secondArea;
  const ratio = 1.36;
  const rx = Math.min(325, Math.sqrt(area * ratio)), ry = Math.min(223, Math.sqrt(area / ratio));
  const centre = { x: (frame.first.x * firstArea + frame.second.x * secondArea) / area,
    y: (frame.first.y * firstArea + frame.second.y * secondArea) / area };
  return centreWithinField({ ...centre, rx, ry, exponent: 2.55 }, centre);
}

function lobeBetween(a: BuddingContactLobe, b: BuddingContactLobe, u: number): BuddingContactLobe {
  return {
    x: mix(a.x, b.x, u), y: mix(a.y, b.y, u),
    rx: mix(a.rx, b.rx, u), ry: mix(a.ry, b.ry, u),
    exponent: mix(a.exponent, b.exponent, u),
  };
}

export function contactFusionFrame(frame: BuddingContactFrame, progress: number, size = 1): BuddingContactFrame {
  const u = ease(progress), base = fusionBase(frame);
  const result = contactMoveFused({ first: base, second: base, join: 0 }, base, size).first;
  if (u === 1) return { first: result, second: result, join: 0 };
  return {
    first: lobeBetween(frame.first, result, u),
    second: lobeBetween(frame.second, result, u),
    join: Math.sin(Math.PI * u) ** 2 * 66,
  };
}

export function contactMoveFused(base: BuddingContactFrame, target: Point, size = 1): BuddingContactFrame {
  const factor = sizeValue(size);
  const first = centreWithinField({
    ...base.first,
    rx: base.first.rx * factor,
    ry: base.first.ry * factor,
  }, target);
  return { first, second: first, join: 0 };
}

export function contactInterpolate(from: BuddingContactFrame, to: BuddingContactFrame, progress: number): BuddingContactFrame {
  const u = ease(progress);
  return {
    first: lobeBetween(from.first, to.first, u),
    second: lobeBetween(from.second, to.second, u),
    join: mix(from.join, to.join, u),
  };
}
