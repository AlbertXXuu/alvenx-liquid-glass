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
const splitAt = .86, separation = 1.8;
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

/** The cap grows inside the sphere, then continues travelling as the waist
 * thins. The two centres glide through the split without a stop or restart. */
export function contactOpeningFrame(progress: number, sizes: ContactSizes, seed: BuddingContactFrame, owner: ContactSide): BuddingContactFrame {
  if (progress <= 0) return seed;
  const source = seed[owner];
  const rest = contactRestingFrame(sizes, source);
  if (progress >= 1) return rest;
  const sign = Math.sign(rest.second.x - rest.first.x);
  const span = Math.abs(rest.second.x - rest.first.x) - rest.first.rx - rest.second.rx;
  const initialRadius = Math.min(source.rx * .29, 42);
  const bud = phase(progress, .025, .74);
  const strain = phase(progress, 0, .09) * (1 - phase(progress, .09, .21));
  const pull = phase(progress, .08, .36) * (1 - phase(progress, .36, .74));
  const body = lobeBetween(source, rest.first, phase(progress, 0, .65));
  const stretch = 1 - .027 * strain + .036 * pull;
  const lead = 17 * phase(progress, 0, .52) * (1 - phase(progress, .52, .96));

  // After the pinch, relax each body through a small area-preserving recoil.
  const rebound = phase(progress, splitAt, .928) * (1 - phase(progress, .928, 1));
  const scale = stretch - .017 * rebound, childScale = 1 - .009 * rebound;
  const rx = mix(initialRadius, rest.second.rx, bud);
  const ry = mix(initialRadius, rest.second.ry, bud);
  const halfHeight = Math.max(body.ry / scale, ry / childScale);
  const y = clamp(body.y, inset + halfHeight, height - inset - halfHeight);
  const first = {...body, x: body.x + sign * lead, y, rx: body.rx * scale, ry: body.ry / scale};

  // Overlap emergence and separation. Begin concentrically so even a tiny
  // sphere dragged to the edge has no exposed cap in the first frame.
  const gap = mix(-2.35 * initialRadius, 12, phase(progress, .04, .59))
    + (span - 12) * phase(progress, .41, .98)
    - (source.rx - 1.35 * initialRadius) * (1 - phase(progress, 0, .1));
  const second = {
    x: first.x + sign * (body.rx * stretch + rx + gap), y,
    rx: rx * childScale, ry: ry / childScale,
    exponent: mix(2, rest.second.exponent, phase(progress, .255, .68)),
  };

  // At the axial saddle the blended distance is gap / 2 - join / 4.
  // Approach zero with matching tangents while the gap keeps widening.
  const join = mix(160 * phase(progress, .06, .51), 2 * gap, phase(progress, .50, splitAt))
    * (1 - phase(progress, splitAt, 1));
  return {first, second, join};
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
  const pair = {moving: placed, still: centreWithinField(still, along(still, axis, available - spacing))};
  // Opposite walls can absorb part of both normal displacements. Recover the
  // missing projection along the free coordinate, starting with the gripped
  // body. Use the larger normal component first to minimise lateral travel.
  const order = Math.abs(axis.x) >= Math.abs(axis.y) ? ['x','y'] as const : ['y','x'] as const;
  for (const key of order) {
    if (Math.abs(axis[key]) < 1e-6) continue;
    for (const name of ['moving','still'] as const) {
      const missing = spacing - projectedSeparation(pair, axis);
      if (missing < .02) return pair;
      const body = pair[name];
      const delta = (name === 'moving' ? missing : -missing) / axis[key];
      pair[name] = centreWithinField(body, {...body, [key]: body[key] + delta});
    }
  }
  return pair;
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
    return {frame: {...frame, [side]: intended, separation: axis}, overtravel, threshold, fuse: false, fits: true};
  }
  const pressure = clamp(overtravel / threshold, 0, 1);
  const movingIndex = side === 'first' ? 0 : 1;
  const amount = (index: number) => (index ? .185 : .269) * pressure * clamp(deformations[index], 0, 1);
  const pressedMoving = dent(intended, opposite(axis), amount(movingIndex));
  const pressedStill = dent(still, axis, amount(1 - movingIndex));
  const film = mix(separation, .12, phase(pressure, 0, .26));
  const spacing = contactSpacing(pressedMoving, pressedStill, axis) + film;
  const placement = placeApart(pressedMoving, pressedStill, axis, spacing);
  // A nearly vertical normal may be impossible even with both centres at
  // opposite edges. Let the caller retain the last accepted contact in that case.
  const fits = projectedSeparation(placement, axis) >= spacing - .05;
  // Move the pair together if a bulging shoulder reaches the stage edge.
  // Independent clamping here would change the separation or create overlap.
  const shift = {x: 0, y: 0};
  for (const lobe of [placement.moving, placement.still]) {
    if (!lobe.dent) continue;
    const guard = lobe.dent.depth;
    for (const key of ['x', 'y'] as const) {
      const radius = key === 'x' ? lobe.rx : lobe.ry;
      const extent = key === 'x' ? width : height;
      const direction = lobe[key] < extent / 2 ? -1 : 1;
      const room = Math.min(lobe[key], extent - lobe[key]);
      if (room >= radius + guard + inset) continue;
      const edge = contactLobeSupport(lobe, key === 'x' ? direction : 0, key === 'y' ? direction : 0);
      const push = Math.max(0, edge + inset - room);
      if (push > Math.abs(shift[key])) shift[key] = -direction * push;
    }
  }
  const move = (body: BuddingContactLobe) => ({...body, ...along(body, shift, 1)});
  const next = fits ? {...frame, [side]: move(placement.moving), [stillSide]: move(placement.still), separation: axis} : frame;
  return {frame: next, overtravel, threshold, fits, fuse: fits && overtravel >= threshold};
}

export function contactSettle(frame: BuddingContactFrame, side: ContactSide, sizes: ContactSizes, release = 0): BuddingContactFrame {
  const rest = contactRestingFrame(sizes);
  const stillSide = otherContactSide(side);
  const moving = centreWithinField(rest[side], frame[side]);
  const still = centreWithinField(rest[stillSide], frame[stillSide]);
  const {axis, gap} = contactAxis(moving, still, side);
  const recoil = Math.min(28, release * .55);
  const freeGap = release ? Math.min(5, Math.max(0, gap, separation) + .2 * release) : 5;
  if (gap >= freeGap + recoil) return {...rest, [side]: moving, [stillSide]: still, separation: axis};
  const spacing = contactSpacing(moving, still, axis) + freeGap + recoil;
  const partner = centreWithinField(still, along(still, axis, -.38 * recoil));
  const placement = placeApart(moving, partner, axis, spacing);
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

export function contactFusionFrame(fusion: Fusion, progress: number, target: Point, approach = 0): BuddingContactFrame {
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
  // The pressed lobes relax *into* each other while the bridge opens.
  // Moving them apart to make space for the recovering caps creates a hitch.
  const remaining = 1 - phase(progress, 0, .47);
  const openCarrier = withDent(fromCarrier, remaining);
  const openPassive = withDent(fromPassive, remaining);
  const receive = phase(progress, .035, .91);
  const t = clamp(progress / .91, 0, 1);
  const flow = ease(t) + approach * t * (1 - t) ** 2;
  const swell = phase(progress, .04, .66) - phase(progress, .66, 1);
  const body = lobeBetween(openCarrier, end[owner], receive);
  const carrier = {...body, rx: body.rx * (1 + .092 * swell), ry: body.ry * (1 + .072 * swell)};
  const passive = lobeBetween(openPassive, {...end[owner], rx: 1, ry: 1}, flow);
  const first = owner === 'first' ? carrier : passive;
  const second = owner === 'second' ? carrier : passive;
  const normalA = direction(frame.first, a, 'second'), normalB = direction(frame.second, b, 'first');
  const edgeA = along(first, normalA, contactLobeRadius(first, normalA.x, normalA.y));
  const edgeB = along(second, normalB, contactLobeRadius(second, normalB.x, normalB.y));
  // Use the measured support normal. Subpixel endpoint errors amplify
  // into large angular changes when a nearly invisible film collapses.
  const bridgeAxis = owner === 'second' ? axis : opposite(axis);
  const centre = between(edgeA, edgeB, .5);
  const bridgeSpan = Math.abs((edgeB.x - edgeA.x) * bridgeAxis.x + (edgeB.y - edgeA.y) * bridgeAxis.y);
  // Once contact spreads, keep its spatial footprint broad. Transfer
  // the entire local contribution to the global blend, including the
  // span term, so it cannot pinch into a ridge inside the merged body.
  const radius = 1.25 + 59 * (1 - (1 - Math.min(1, progress / .32)) ** 3);
  const transfer = phase(progress, .12, .55);
  return {
    first, second, join: 115 * transfer * (1 - phase(progress, .62, .91)), separation: axis,
    bridge: transfer < 1 ? {
      ...centre, nx: bridgeAxis.x, ny: bridgeAxis.y,
      halfLength: Math.min(5, bridgeSpan / 2), radius, weight: 1 - transfer,
    } : undefined,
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
  // Match the chamber centre velocity on both sides of first touch.
  const slope = Math.min(.86, 1.25 * (1 - low) / Math.max(low, .001));
  const approach = slope * low / (1 - low) * .74 * .91 / .26;
  return {frame, slope, approach, fusion: createContactFusion({first, second: arrival, join: 0, separation: opposite(axis)}, 'first')};
}

export function recallFrame(recall: ReturnType<typeof createRecall>, progress: number) {
  const {frame, fusion} = recall;
  if (progress < .26) {
    const t = progress / .26;
    const u = ease(t) - recall.slope * t ** 2 * (1 - t);
    return {...frame, second: lobeBetween(frame.second, fusion.frame.second, u)};
  }
  return contactFusionFrame(fusion, (progress - .26) / .74, frame.first, recall.approach);
}

export function contactInterpolate(from: BuddingContactFrame, to: BuddingContactFrame, progress: number): BuddingContactFrame {
  // The faces unload first, then the centres coast past rest and settle.
  // Do not send negative indentation to the shader during the overshoot.
  const strain = phase(progress, 0, .76);
  const travel = 1.064 * phase(progress, 0, .74) - .064 * phase(progress, .74, 1);
  const release = (a: BuddingContactLobe, b: BuddingContactLobe) => {
    const shape = lobeBetween(a, b, strain);
    return centreWithinField(shape, between(a, b, travel));
  };
  return {
    first: release(from.first, to.first),
    second: release(from.second, to.second),
    join: mix(from.join, to.join, strain),
    separation: from.separation ?? to.separation,
  };
}
