import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

async function moduleUrl(path, beforeCompile = text => text) {
  const source = beforeCompile(await readFile(new URL(path, import.meta.url), 'utf8'));
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext},
  });
  return 'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64');
}

const geometryUrl = await moduleUrl('../src/budding-contact-geometry.ts');
const geometry = await import(geometryUrl);
const motion = await import(await moduleUrl('../showcase/mobile-review/budding-contact-motion.ts',
  source => source.replace("'../../src/budding-contact-geometry'", JSON.stringify(geometryUrl))));

const sphere = motion.contactSingleFrame();
assert.equal(geometry.contactContourPaths(sphere).length, 1);
assert.equal(sphere.single, 'first');
assert.equal(sphere.first.rx, sphere.first.ry);
const open = motion.contactOpeningFrame(1, [1, 1], sphere, sphere.single);
assert.equal(open.first.x, 220.5);
assert.equal(open.second.x, 699.5);
assert.equal(open.second.exponent, 3.2);
const bud = motion.contactOpeningFrame(.23, [1, 1], sphere, sphere.single);
assert(bud.second.x > bud.first.x && bud.second.rx < bud.first.rx);
assert.equal(geometry.contactContourPaths(bud).length, 1);
// At 40 ms intervals the chamber must keep travelling through pinch-off
// and initial absorption. Checking only the shrinking neck misses a hold.
const recall = motion.createRecall(open);
for (let ms = 600; ms <= 920; ms += 40) {
  const at = t => motion.contactOpeningFrame(t / motion.CONTACT_OPEN_MS, [1, 1], sphere, 'first');
  assert(at(ms).second.x > at(ms - 40).second.x, 'Opening stalled at ' + ms);
  assert(geometry.contactNeckWidth(at(ms)) <= geometry.contactNeckWidth(at(ms - 40)) + .02);
}
for (let ms = 200; ms <= 600; ms += 40) {
  const at = t => motion.recallFrame(recall, t / motion.CONTACT_RETURN_MS);
  assert(at(ms).second.x < at(ms - 40).second.x, 'Recall stalled at ' + ms);
}

for (const side of ['first', 'second']) {
  const other = motion.otherContactSide(side);
  const active = open[side], sign = Math.sign(open[other].x - active.x);
  const pressure = motion.contactPush(open, side, {x: active.x + sign * (74 - 1.8 + 51 * .82), y: 280}, motion.CONTACT_DEFORMATIONS);
  const pair = pressure.frame;
  assert(!pressure.fuse);
  assert.equal(geometry.contactContourPaths(pair).length, 2);
  const clearance = pair.second.x - pair.first.x - geometry.contactLobeRadius(pair.first, 1, 0)
    - geometry.contactLobeRadius(pair.second, -1, 0);
  assert(clearance > 0 && clearance < .4);
  for (const name of ['first', 'second']) {
    const lobe = pair[name], direction = name === 'first' ? 1 : -1;
    const near = geometry.contactLobeRadius(lobe, direction, 0);
    const angle = .15;
    const beside = geometry.contactLobeRadius(lobe, direction * Math.cos(angle), Math.sin(angle));
    assert(near - beside * Math.cos(angle) > .001, 'Contact cut a flat face');
    assert(near < lobe.rx - 10);
    assert(geometry.contactLobeRadius(lobe, 0, 1) > lobe.ry + 4);
    assert(Math.abs(geometry.contactLobeRadius(lobe, -direction, 0) - lobe.rx) < 1e-6);
  }
  const relaxed = motion.contactSettle(pair, side, [1,1], pressure.overtravel);
  assert(relaxed.first.x < pair.first.x && relaxed.second.x > pair.second.x);
  for (let ms = 0; ms < motion.CONTACT_RELEASE_MS; ms += 20) {
    const frame = motion.contactInterpolate(pair, relaxed, ms / motion.CONTACT_RELEASE_MS);
    assert.equal(geometry.contactContourPaths(frame).length, 2);
  }
}

// Opposite walls constrain the diagonal contact normal. Continuing to press
// must never restore the pointer-down centre while the finger is still down.
for (const mirror of [false, true]) {
  const x = value => mirror ? 1000 - value : value;
  const y = value => mirror ? 560 - value : value;
  const corner = motion.contactRestingFrame([1, 1]);
  Object.assign(corner.first, {x: x(164), y: y(396)});
  Object.assign(corner.second, {x: x(731), y: y(224)});
  for (const side of ['first', 'second']) {
    let previous = 0;
    for (let advance = 0; advance <= 265; advance += 2) {
      const target = side === 'first' ? {x: x(164 + advance), y: y(396 + advance / 2)}
        : {x: x(731 - advance), y: y(224 - advance / 2)};
      const pressed = motion.contactPush(corner, side, target, [.62, .62]);
      assert(pressed.fits);
      const travel = Math.abs(pressed.frame[side].x - corner[side].x);
      assert(travel >= previous - 4, 'Corner contact jumped back while pressed');
      previous = travel;
      if (pressed.fuse) {
        assert(pressed.overtravel >= pressed.threshold);
        assert.equal(geometry.contactContourPaths(pressed.frame).length, 2);
        break;
      }
      assert(advance < 264, 'Diagonal contact never reached fusion');
    }
  }
}

const right = motion.contactMoveFused(sphere, {x: 802, y: 251});
const mirrored = motion.contactOpeningFrame(1, [1, 1], right, 'first');
assert(mirrored.first.x > mirrored.second.x);
assert.equal(mirrored.first.x, 802);

// A local bridge collapsing inside an already joined carrier used to leave
// a horizontal ridge and a sharp tip for just a few frames. Probe the far
// contour on both orientations more often than the video frame interval.
for (const rest of [open, mirrored]) {
  const sign = Math.sign(rest.first.x - rest.second.x);
  const press = motion.contactPush(rest, 'second',
    {x: rest.second.x + sign * 126, y: 280}, motion.CONTACT_DEFORMATIONS);
  assert(press.fuse);
  const fusion = motion.createContactFusion(press.frame, 'second');
  for (let tick = 96; tick <= 124; tick++) {
    const frame = motion.contactFusionFrame(fusion, tick / 200, press.frame.second);
    const edge = offset => {
      let lo = 0, hi = 500;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (geometry.contactContains(frame, frame.second.x + sign * mid, frame.second.y + offset)) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const tip = edge(0) - .5 * (edge(-6) + edge(6));
    assert(Math.abs(tip) < .5, `Narrow ridge at ${tick / 2}% of fusion: ${tip}`);
  }
}

for (const sizes of [[.66, .66], [1, 1], [1.12, 1.12]]) {
  let previous = Infinity;
  for (const growth of [.64, .7, .8, .84, .858, .86, .9, 1]) {
    const frame = motion.contactOpeningFrame(growth, sizes, sphere, sphere.single);
    const neck = geometry.contactNeckWidth(frame);
    assert(neck <= previous + .02);
    previous = neck;
  }
  const rest = motion.contactRestingFrame(sizes);
  for (const pose of [rest, mirrored, {...rest, first: {...rest.first, y: 201}}]) {
    const route = motion.createRecall(pose);
    let joined = false;
    for (const t of [0, .12, .255, .265, .29, .36, .45, .55, .64, .79, .9, 1]) {
      const sample = motion.recallFrame(route, t);
      const paths = geometry.contactContourPaths(sample);
      assert.equal(paths.length, joined || t > .26 ? 1 : 2, JSON.stringify({t, sizes, pose}));
      joined ||= paths.length === 1;
      assert.equal(sample.first.x, pose.first.x);
      assert.equal(sample.first.y, pose.first.y);
    }
    const end = motion.recallFrame(route, 1);
    assert.equal(end.single, 'first');
    assert.equal(end.first.rx, pose.first.rx);
    assert.equal(end.first.ry, pose.first.ry);
  }
  for (const side of ['first', 'second']) {
    const other = motion.otherContactSide(side);
    const active = rest[side], still = rest[other];
    const sign = Math.sign(active.x - still.x);
    for (const slope of [-.3, 0, .3]) {
      const force = active.rx + still.rx - 65;
      const target = {x: still.x + sign * force / Math.hypot(1, slope), y: still.y + slope * force / Math.hypot(1, slope)};
      const pressed = motion.contactPush(rest, side, target, [.62, .62]);
      if (!pressed.fuse) continue;
      assert.equal(geometry.contactContourPaths(pressed.frame).length, 2);
      const fusion = motion.createContactFusion(pressed.frame, side);
      for (const progress of [.012, .04, .08, .14, .2, .3, .45, .66, .8, .94]) {
        const frame = motion.contactFusionFrame(fusion, progress, pressed.frame[side]);
        assert.equal(geometry.contactContourPaths(frame).length, 1, JSON.stringify({sizes, side, slope, progress}));
      }
      const merged = motion.contactFusionFrame(fusion, 1, pressed.frame[side]);
      assert.equal(merged.single, side);
      assert.equal(merged[side].rx, merged[side].ry);
      assert.equal(merged[side].exponent, 2);
      assert.equal(geometry.contactContourPaths(motion.contactOpeningFrame(1, sizes, merged, side)).length, 2);
    }
  }
}

console.log('Showcase glass carrier: a closed sphere, narrowing neck and one continuous fusion contour passed.');
