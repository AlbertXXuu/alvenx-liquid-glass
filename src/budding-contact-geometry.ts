/** Logical geometry shared by the volume shader, pointer hit testing and SVG fallback. */
export type BuddingContactLobe = Readonly<{ x: number; y: number; rx: number; ry: number; exponent: number }>;
export type BuddingContactFrame = Readonly<{ first: BuddingContactLobe; second: BuddingContactLobe; join: number }>;
type Point = [number, number];

function lobeDistance(lobe: BuddingContactLobe, x: number, y: number) {
  const { rx, ry, exponent } = lobe;
  const qx = Math.max(Math.abs(x - lobe.x) / rx, .00001);
  const qy = Math.max(Math.abs(y - lobe.y) / ry, .00001);
  const px = exponent === 2 ? qx * qx : qx ** exponent;
  const py = exponent === 2 ? qy * qy : qy ** exponent;
  const sum = Math.max(px + py, .00000001);
  const norm = exponent === 2 ? Math.sqrt(sum) : sum ** (1 / exponent);
  const gx = px / qx * norm / sum / rx, gy = py / qy * norm / sum / ry;
  return Math.max((norm - 1) / Math.max(Math.sqrt(gx * gx + gy * gy), .0001), -Math.min(rx, ry));
}

export function contactDistance(frame: BuddingContactFrame, x: number, y: number) {
  const a = lobeDistance(frame.first, x, y), b = lobeDistance(frame.second, x, y);
  if (frame.join <= 0) return Math.min(a, b);
  const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / frame.join));
  return b + (a - b) * h - frame.join * h * (1 - h);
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
    if (lobeDistance(frame.first, x, y) < lobeDistance(frame.second, x, y)) start = middle;
    else end = middle;
  }
  return (start + end) / 2;
}

/** Transverse width through the equal-distance section between the two lobe centres. */
export function contactNeckWidth(frame: BuddingContactFrame) {
  const axis = connectionAxis(frame);
  const u = equalDistancePosition(frame, axis);
  if (contactDistance(frame, ...axis.point(u, 0)) >= 0) return 0;
  const reach = Math.max(frame.first.rx, frame.first.ry, frame.second.rx, frame.second.ry) + frame.join;
  const side = (sign: number) => {
    let inner = 0, outer = reach;
    for (let i = 0; i < 18; i++) {
      const distance = (inner + outer) / 2;
      if (contactContains(frame, ...axis.point(u, distance * sign))) inner = distance;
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

function lobePath({ x, y, rx, ry, exponent }: BuddingContactLobe) {
  return cubicPath(Array.from({ length: 64 }, (_, i) => {
    const angle = Math.PI * i / 32, u = Math.cos(angle), v = Math.sin(angle);
    const norm = (Math.abs(u) ** exponent + Math.abs(v) ** exponent) ** (1 / exponent);
    return [x + rx * u / norm, y + ry * v / norm];
  }));
}

// A separating plane makes the two analytic paths independent. If a sampled
// direction does not prove separation, trace the union instead.
function hardSeparation(frame: BuddingContactFrame) {
  if (frame.join > 0) return false;
  const { first, second } = frame;
  const plane = (x: number, y: number) => {
    const support = ({ rx, ry, exponent }: BuddingContactLobe) => {
      const dual = exponent / (exponent - 1);
      return ((rx * Math.abs(x)) ** dual + (ry * Math.abs(y)) ** dual) ** (1 / dual);
    };
    return Math.abs((second.x - first.x) * x + (second.y - first.y) * y) > support(first) + support(second);
  };
  const { tx, ty } = connectionAxis(frame);
  if (plane(tx, ty)) return true;
  for (let i = 0; i < 16; i++) {
    if (plane(Math.cos(Math.PI * i / 16), Math.sin(Math.PI * i / 16))) return true;
  }
  return false;
}

/** Trace zero contours on a grid that includes the centreline, then fit closed cubic paths. */
export function contactContourPaths(frame: BuddingContactFrame): string[] {
  if (hardSeparation(frame)) return [lobePath(frame.first), lobePath(frame.second)];
  const axis = connectionAxis(frame);
  const { tx, ty } = axis;
  const extent = (lobe: BuddingContactLobe, x: number, y: number) => Math.abs(x) * lobe.rx + Math.abs(y) * lobe.ry;
  const firstX = extent(frame.first, tx, ty), secondX = extent(frame.second, tx, ty);
  const y = Math.max(extent(frame.first, -ty, tx), extent(frame.second, -ty, tx));
  const padding = frame.join / 2 + 8;
  const left = Math.min(-firstX, axis.length - secondX) - padding;
  const right = Math.max(firstX, axis.length + secondX) + padding;
  const step = Math.max(8, (right - left) / 120, (y + padding) / 40);
  const minX = Math.floor(left / step), maxX = Math.ceil(right / step), minY = -Math.ceil((y + padding) / step);
  const xSamples = Array.from({ length: maxX - minX + 1 }, (_, i) => (minX + i) * step);
  for (const x of [axis.length, equalDistancePosition(frame, axis)]) {
    if (xSamples.every(sample => Math.abs(sample - x) > .0001)) xSamples.push(x);
  }
  xSamples.sort((a, b) => a - b);
  const columns = xSamples.length, rows = 1 - 2 * minY;
  const count = rows * columns;
  const samplePoint = (id: number): Point => [xSamples[id % columns], (Math.floor(id / columns) + minY) * step];
  const fieldAt = (u: number, v: number) => contactDistance(frame,
    frame.first.x + u * tx - v * ty, frame.first.y + u * ty + v * tx);
  const values = new Float64Array(count);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      values[row * columns + column] = fieldAt(xSamples[column], (row + minY) * step);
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
      points.set(id, axis.point(u + (nextU - u) * fraction, v + (nextV - v) * fraction));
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
        const centerInside = fieldAt((xSamples[column] + xSamples[column + 1]) / 2, (row + minY + .5) * step) <= 0;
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
