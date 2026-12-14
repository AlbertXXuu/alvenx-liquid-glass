/** Logical geometry shared by the volume shader, pointer hit testing and SVG fallback. */
type ContactDent = Readonly<{ x: number; y: number; depth: number }>;
type ContactBridge = Readonly<{
  x: number; y: number; nx: number; ny: number; halfLength: number; radius: number; weight?: number;
}>;
export type BuddingContactLobe = Readonly<{
  x: number; y: number; rx: number; ry: number; exponent: number; dent?: ContactDent;
}>;
export type BuddingContactFrame = Readonly<{
  first: BuddingContactLobe;
  second: BuddingContactLobe;
  join: number;
  single?: 'first' | 'second';
  bridge?: ContactBridge;
  separation?: Readonly<{ x: number; y: number }>;
}>;
type Point = [number, number];

function smoothC2(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function radialExtent({ rx, ry, exponent }: BuddingContactLobe, nx: number, ny: number) {
  return (Math.abs(nx / rx) ** exponent + Math.abs(ny / ry) ** exponent) ** (-1 / exponent);
}

function undeformedSupport({ rx, ry, exponent }: BuddingContactLobe, nx: number, ny: number) {
  const dual = exponent / (exponent - 1);
  return ((rx * Math.abs(nx)) ** dual + (ry * Math.abs(ny)) ** dual) ** (1 / dual);
}

function dentOffset(lobe: BuddingContactLobe, nx: number, ny: number, radial?: number) {
  const { dent, rx, ry } = lobe;
  if (!dent || dent.depth <= 0) return 0;
  const facing = nx * dent.x + ny * dent.y;
  if (facing <= -.85) return 0;
  const size = Math.min(rx, ry);
  const depth = Math.min(dent.depth, .28 * size);
  // Distance back from the undeformed support point. A cubic cap leaves
  // some curvature even at peak load and releases with two smooth derivatives.
  const radius = radial ?? radialExtent(lobe, nx, ny);
  const behind = Math.max(0, undeformedSupport(lobe, dent.x, dent.y) - radius * facing);
  const u = Math.max(0, 1 - .30 * behind / depth);
  const compression = u ** 3 * smoothC2((facing - .12) / .38) / Math.max(.32, facing);
  // Move material out along the transverse shoulders. Keep the back pole
  // fixed and broaden the response on the flatter, larger text chamber.
  const side = 1 - facing * facing;
  const spread = (.377 + .09 * (lobe.exponent - 2)) * Math.sqrt(depth / (.14 * size));
  const shoulder = side * side * (1 + .9 * facing) * smoothC2((facing + .85) / .90);
  return depth * (compression - spread * shoulder);
}

/** Distance from a lobe centre to its edge in a unit direction. */
export function contactLobeRadius(lobe: BuddingContactLobe, nx: number, ny: number) {
  const radial = radialExtent(lobe, nx, ny);
  return radial - dentOffset(lobe, nx, ny, radial);
}

/** Upper-facing support for the plane perpendicular to a unit direction. */
export function contactLobeSupport(lobe: BuddingContactLobe, nx: number, ny: number) {
  if (!lobe.dent || lobe.dent.depth <= 0) return undeformedSupport(lobe, nx, ny);
  // A depressed face can have its extrema off-axis. Sample the forward
  // hemisphere, then refine around the sampled extremum.
  const step = Math.PI / 64;
  const projection = (angle: number) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return c * contactLobeRadius(lobe, nx * c - ny * s, ny * c + nx * s);
  };
  const samples = Array.from({ length: 65 }, (_, i) => projection((i - 32) * step));
  let best = Math.max(...samples);
  for (let i = 1; i < samples.length - 1; i++) {
    const a = samples[i - 1], middle = samples[i], b = samples[i + 1];
    if (middle < a || middle < b || middle - Math.min(a, b) < 1e-6) continue;
    let low = (i - 33) * step, high = (i - 31) * step;
    for (let j = 0; j < 16; j++) {
      const left = (2 * low + high) / 3, right = (low + 2 * high) / 3;
      if (projection(left) < projection(right)) low = left;
      else high = right;
    }
    best = Math.max(best, projection((low + high) / 2));
  }
  return best + .025;
}

export function contactLobeDistance(lobe: BuddingContactLobe, x: number, y: number) {
  const { rx, ry, exponent } = lobe;
  let dx = x - lobe.x, dy = y - lobe.y;
  if (lobe.dent && lobe.dent.depth > 0) {
    const radial = Math.hypot(dx, dy), inner = Math.min(rx, ry);
    if (radial > .28 * inner) {
      const offset = dentOffset(lobe, dx / radial, dy / radial);
      // Retain the zero slope of the optical dome near the lobe centre.
      // The envelope is fully active before the deepest permitted edge.
      const scale = 1 + offset * smoothC2((radial / radialExtent(lobe, dx / radial, dy / radial) - .35) / .36) / radial;
      dx *= scale; dy *= scale;
    }
  }
  const qx = Math.max(Math.abs(dx) / rx, .00001);
  const qy = Math.max(Math.abs(dy) / ry, .00001);
  const px = exponent === 2 ? qx * qx : qx ** exponent;
  const py = exponent === 2 ? qy * qy : qy ** exponent;
  const sum = Math.max(px + py, .00000001);
  const norm = exponent === 2 ? Math.sqrt(sum) : sum ** (1 / exponent);
  const gx = px / qx * norm / sum / rx, gy = py / qy * norm / sum / ry;
  return Math.max((norm - 1) / Math.max(Math.sqrt(gx * gx + gy * gy), .0001), -Math.min(rx, ry));
}

function joinedDistance(a: number, b: number, join: number) {
  if (join <= 0) return Math.min(a, b);
  const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / join));
  return b + (a - b) * h - join * h * (1 - h);
}

/** Blend the two original surfaces along the normal at contact. The finite
 * transverse support starts at the touch point. A third convex primitive
 * would produce a bright isolated bead between the two moving highlights. */
function localJoin(bridge: ContactBridge, x: number, y: number) {
  const across = Math.abs((y - bridge.y) * bridge.nx - (x - bridge.x) * bridge.ny);
  const falloff = 1 - smoothC2(across / (2.4 * bridge.radius));
  return (4.2 * bridge.halfLength + 1.5 * bridge.radius) * (bridge.weight ?? 1) * falloff;
}

export function contactDistance(frame: BuddingContactFrame, x: number, y: number) {
  if (frame.single) return contactLobeDistance(frame[frame.single], x, y);
  const a = contactLobeDistance(frame.first, x, y), b = contactLobeDistance(frame.second, x, y);
  const extra = frame.bridge && frame.bridge.radius > 0 ? localJoin(frame.bridge, x, y) : 0;
  return joinedDistance(a, b, frame.join + extra);
}

export function contactContains(frame: BuddingContactFrame, x: number, y: number) {
  return contactDistance(frame, x, y) <= 0;
}

function connectionAxis({ first, second }: BuddingContactFrame) {
  const dx = second.x - first.x, dy = second.y - first.y;
  const length = Math.hypot(dx, dy);
  const tx = length ? dx / length : 1, ty = length ? dy / length : 0;
  return { tx, ty, length, point(u: number, v: number): Point {
    return [first.x + u * tx - v * ty, first.y + u * ty + v * tx];
  } };
}

function equalDistancePosition(frame: BuddingContactFrame, axis: ReturnType<typeof connectionAxis>) {
  let start = 0, end = axis.length;
  for (let i = 0; i < 24; i++) {
    const middle = (start + end) / 2;
    const [x, y] = axis.point(middle, 0);
    if (contactLobeDistance(frame.first, x, y) < contactLobeDistance(frame.second, x, y)) start = middle;
    else end = middle;
  }
  return (start + end) / 2;
}

/** Transverse width through the equal-distance section between the two lobe centres. */
export function contactNeckWidth(frame: BuddingContactFrame) {
  if (frame.single) return 0;
  const axis = connectionAxis(frame);
  const bridge = frame.bridge && frame.bridge.radius > 0 ? frame.bridge : undefined;
  const u = equalDistancePosition(frame, axis);
  const section = bridge ? [bridge.x, bridge.y] : axis.point(u, 0);
  const nx = bridge?.nx ?? axis.tx, ny = bridge?.ny ?? axis.ty;
  if (contactDistance(frame, section[0], section[1]) >= 0) return 0;
  // An active bridge measures its local band, even if a shoulder has already
  // started crossing this section during the return to a single volume.
  const reach = bridge ? 2.4 * bridge.radius + frame.join :
    Math.max(frame.first.rx, frame.first.ry, frame.second.rx, frame.second.ry) + frame.join;
  const side = (sign: number) => {
    let inner = 0, outer = reach;
    for (let i = 0; i < 18; i++) {
      const distance = (inner + outer) / 2;
      if (contactContains(frame, section[0] - ny * distance * sign, section[1] + nx * distance * sign)) inner = distance;
      else outer = distance;
    }
    return (inner + outer) / 2;
  };
  return side(-1) + side(1);
}

function cubicPath(points: Point[]) {
  if (points.length < 3) return '';
  const count = points.length;
  const handles = points.map(([x, y], index): Point => {
    const [px, py] = points[(index + count - 1) % count];
    const [nx, ny] = points[(index + 1) % count];
    const length = Math.hypot(nx - px, ny - py);
    const reach = Math.min(Math.hypot(x - px, y - py), Math.hypot(nx - x, ny - y)) / 3;
    return length ? [(nx - px) / length * reach, (ny - py) / length * reach] : [0, 0];
  });
  const pair = (x: number, y: number) => x.toFixed(2) + ' ' + y.toFixed(2);
  let path = 'M' + pair(...points[0]);
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const [x, y] = points[i], [nx, ny] = points[j];
    path += ' C' + pair(x + handles[i][0], y + handles[i][1]) + ' ' +
      pair(nx - handles[j][0], ny - handles[j][1]) + ' ' + pair(nx, ny);
  }
  return path + ' Z';
}

function lobePath(lobe: BuddingContactLobe) {
  const { x, y, rx, ry, exponent, dent } = lobe;
  if (dent && dent.depth > 0) {
    return cubicPath(Array.from({ length: 96 }, (_, i) => {
      const angle = Math.PI * i / 48, u = Math.cos(angle), v = Math.sin(angle);
      const radial = contactLobeRadius(lobe, u, v);
      return [x + u * radial, y + v * radial];
    }));
  }
  return cubicPath(Array.from({ length: 64 }, (_, i) => {
    const angle = Math.PI * i / 32, u = Math.cos(angle), v = Math.sin(angle);
    const norm = (Math.abs(u) ** exponent + Math.abs(v) ** exponent) ** (1 / exponent);
    return [x + rx * u / norm, y + ry * v / norm];
  }));
}

function separatingStation(frame: BuddingContactFrame, origin: { x: number; y: number }, x: number, y: number) {
  const { first, second } = frame;
  const spacing = (second.x - first.x) * x + (second.y - first.y) * y;
  const tx = spacing < 0 ? -x : x, ty = spacing < 0 ? -y : y;
  const left = (first.x - origin.x) * tx + (first.y - origin.y) * ty + contactLobeSupport(first, tx, ty);
  const right = (second.x - origin.x) * tx + (second.y - origin.y) * ty - contactLobeSupport(second, -tx, -ty);
  return right > left ? { tx, ty, station: (left + right) / 2 } : undefined;
}

// A separating plane makes the two analytic paths independent. If a sampled
// direction does not prove separation, trace the union instead.
function hardSeparation(frame: BuddingContactFrame) {
  if (frame.join > 0 || (frame.bridge?.radius ?? 0) > 0) return false;
  const { first, separation } = frame;
  const plane = (x: number, y: number) => separatingStation(frame, first, x, y);
  if (separation && plane(separation.x, separation.y)) return true;
  const { tx, ty } = connectionAxis(frame);
  if (plane(tx, ty)) return true;
  for (let i = 0; i < 16; i++) {
    if (plane(Math.cos(Math.PI * i / 16), Math.sin(Math.PI * i / 16))) return true;
  }
  return false;
}

/** Trace zero contours on a grid that includes the centreline, then fit closed cubic paths. */
export function contactContourPaths(frame: BuddingContactFrame): string[] {
  if (frame.single) return [lobePath(frame[frame.single])];
  if (hardSeparation(frame)) return [lobePath(frame.first), lobePath(frame.second)];
  const axis = connectionAxis(frame);
  const bridge = frame.bridge && frame.bridge.radius > 0 ? frame.bridge : undefined;
  const origin = bridge ?? frame.first;
  let gap: ReturnType<typeof separatingStation>;
  if (bridge) {
    const normals = [frame.separation, { x: axis.tx, y: axis.ty }, { x: bridge.nx, y: bridge.ny }];
    for (const normal of normals) {
      if (normal && Math.abs(normal.x * bridge.nx + normal.y * bridge.ny) > .6) {
        gap = separatingStation(frame, origin, normal.x, normal.y);
        if (gap) break;
      }
    }
  }
  // A sheared mesh samples the actual bridge axis along its middle row and
  // samples the separating plane along a column, even when these are skew.
  // This captures a subpixel bridge without sealing the adjacent slit.
  const tx = gap?.tx ?? bridge?.nx ?? axis.tx, ty = gap?.ty ?? bridge?.ny ?? axis.ty;
  const alignment = bridge ? tx * bridge.nx + ty * bridge.ny : 1;
  const shear = bridge ? (tx * bridge.ny - ty * bridge.nx) / alignment : 0;
  const vx = -ty - shear * tx, vy = tx - shear * ty;
  const coordinates = (lobe: BuddingContactLobe): Point => {
    const x = lobe.x - origin.x, y = lobe.y - origin.y;
    return [x * tx + y * ty, x * vx + y * vy];
  };
  const point = (u: number, v: number): Point => [origin.x + u * tx - (v + shear * u) * ty, origin.y + u * ty + (v + shear * u) * tx];
  const extent = (lobe: BuddingContactLobe, x: number, y: number) => Math.abs(x) * lobe.rx + Math.abs(y) * lobe.ry;
  const firstX = extent(frame.first, tx, ty), secondX = extent(frame.second, tx, ty);
  const [firstU, firstV] = coordinates(frame.first), [secondU, secondV] = coordinates(frame.second);
  const bridgeReach = bridge ? bridge.radius + Math.abs(alignment) * bridge.halfLength : 0;
  const bridgeBreadth = bridge ? bridge.radius / Math.abs(alignment) : 0;
  const y = Math.max(Math.abs(firstV) + extent(frame.first, vx, vy), Math.abs(secondV) + extent(frame.second, vx, vy), bridgeBreadth);
  // The relaxed radii omit the displaced material beside the pressed cap.
  // Include its maximum travel or the SVG trace can cut an open shoulder.
  const padding = frame.join / 2 + 8 + Math.max(frame.first.dent?.depth ?? 0, frame.second.dent?.depth ?? 0);
  const left = Math.min(firstU - firstX, secondU - secondX, -bridgeReach) - padding;
  const right = Math.max(firstU + firstX, secondU + secondX, bridgeReach) + padding;
  const step = Math.max(8, (right - left) / 120, (y + padding) / 40);
  const minX = Math.floor(left / step), maxX = Math.ceil(right / step), minY = -Math.ceil((y + padding) / step);
  const xSamples = Array.from({ length: maxX - minX + 1 }, (_, i) => (minX + i) * step);
  const ySamples = Array.from({ length: 1 - 2 * minY }, (_, i) => (minY + i) * step);
  const addSamples = (samples: number[], stations: number[]) => {
    for (const station of stations) {
      if (samples.every(sample => Math.abs(sample - station) > .0001)) samples.push(station);
    }
    samples.sort((a, b) => a - b);
  };
  const xStations = [firstU, secondU];
  if (bridge) {
    const end = Math.abs(alignment) * bridge.halfLength;
    xStations.push(-end, 0, end);
    if (gap) xStations.push(gap.station);
    // Straddle the bridge axis even before the growing waist spans a cell.
    addSamples(ySamples, [-1.5 * bridgeBreadth, -.45 * bridgeBreadth, 0, .45 * bridgeBreadth, 1.5 * bridgeBreadth]);
  } else {
    xStations.push(equalDistancePosition(frame, axis));
  }
  addSamples(xSamples, xStations);
  const columns = xSamples.length, rows = ySamples.length;
  const count = rows * columns;
  const samplePoint = (id: number): Point => [xSamples[id % columns], ySamples[Math.floor(id / columns)]];
  const fieldAt = (u: number, v: number) => contactDistance(frame, ...point(u, v));
  const values = new Float64Array(count);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      values[row * columns + column] = fieldAt(xSamples[column], ySamples[row]);
    }
  }
  const points = new Map<number, Point>(), links = new Map<number, number[]>();
  const edge = (a: number, b: number) => {
    const id = Math.min(a, b) * count + Math.max(a, b);
    if (!points.has(id)) {
      const [u, v] = samplePoint(a), [nextU, nextV] = samplePoint(b);
      const inside = values[a] <= 0;
      let low = 0, high = 1;
      for (let i = 0; i < 9; i++) {
        const t = (low + high) / 2;
        if ((fieldAt(u + (nextU - u) * t, v + (nextV - v) * t) <= 0) === inside) low = t;
        else high = t;
      }
      const fraction = (low + high) / 2;
      points.set(id, point(u + (nextU - u) * fraction, v + (nextV - v) * fraction));
    }
    return id;
  };
  const connect = (a: number, b: number) => {
    const left = links.get(a), right = links.get(b);
    if (left) left.push(b); else links.set(a, [b]);
    if (right) right.push(a); else links.set(b, [a]);
  };
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const tl = row * columns + column, tr = tl + 1, bl = tl + columns, br = bl + 1;
      const a = values[tl] <= 0, b = values[tr] <= 0, c = values[br] <= 0, d = values[bl] <= 0;
      if (a === b && a === c && a === d) continue;
      const crossed = [];
      if (a !== b) crossed.push(edge(tl, tr));
      if (b !== c) crossed.push(edge(tr, br));
      if (c !== d) crossed.push(edge(br, bl));
      if (d !== a) crossed.push(edge(bl, tl));
      if (crossed.length === 2) connect(crossed[0], crossed[1]);
      if (crossed.length === 4) {
        const centerInside = fieldAt((xSamples[column] + xSamples[column + 1]) / 2, (ySamples[row] + ySamples[row + 1]) / 2) <= 0;
        if (centerInside === a) {
          connect(crossed[0], crossed[1]);
          connect(crossed[2], crossed[3]);
        } else {
          connect(crossed[0], crossed[3]);
          connect(crossed[1], crossed[2]);
        }
      }
    }
  }
  const seen = new Set<number>(), result: string[] = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop: Point[] = [];
    let current: number | undefined = start, previous: number | undefined;
    while (current !== undefined && !seen.has(current)) {
      seen.add(current);
      loop.push(points.get(current)!);
      const next: number | undefined = links.get(current)?.find(neighbor => neighbor !== previous);
      previous = current;
      current = next;
    }
    if (current === start && loop.length >= 3) result.push(cubicPath(loop));
  }
  return result;
}

export function contactContourPath(frame: BuddingContactFrame) {
  return contactContourPaths(frame).join(' ');
}

export function contactLobesSeparated(frame: BuddingContactFrame) {
  return contactContourPaths(frame).length === 2;
}
