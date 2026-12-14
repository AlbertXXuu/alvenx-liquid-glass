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
const right = motion.contactMoveFused(sphere, {x: 802, y: 251});
const mirrored = motion.contactOpeningFrame(1, [1, 1], right, 'first');
assert(mirrored.first.x > mirrored.second.x);
assert.equal(mirrored.first.x, 802);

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
