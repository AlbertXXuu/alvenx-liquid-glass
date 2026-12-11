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
assert.equal(sphere[sphere.single].rx, sphere[sphere.single].ry);

for (const sizes of [[.66, .66], [1, 1], [1.12, 1.12]]) {
  let previous = Infinity;
  for (const growth of [.64, .7, .8, .84, .858, .86, .9, 1]) {
    const frame = motion.contactOpeningFrame(growth, sizes, sphere, sphere.single);
    const neck = geometry.contactNeckWidth(frame);
    assert(neck <= previous + .02);
    previous = neck;
  }
  const rest = motion.contactRestingFrame(sizes);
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
      assert.equal(geometry.contactContourPaths(motion.contactOpeningFrame(1, sizes, merged, side)).length, 2);
    }
  }
}

console.log('Showcase glass carrier: a closed sphere, narrowing neck and one continuous fusion contour passed.');
