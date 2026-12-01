import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = process.argv[2] ?? 'site-dist/demos';
const source = new URL('../showcase/evidence-demos/', import.meta.url);
const root = new URL('../', import.meta.url);
const projects = new Map([
  ['browser-agent-regression', 'BrowserAgentRegression'],
  ['physgauge', 'PhysGauge'],
  ['openmultimodallab', 'OpenMultimodalLab'],
]);
const template = await readFile(new URL('index.html', source), 'utf8');
const shared = join(output, 'shared');
await mkdir(shared, { recursive: true });
for (const file of ['demo.css', 'demo.js']) await cp(new URL(file, source), join(shared, file));
for (const file of ['alvenx-wordmark.svg', 'alvenx-monogram.svg']) {
  await cp(new URL('assets/brand/' + file, root), join(shared, file));
}
await cp(new URL('styles/brand-interface.css', root), join(shared, 'alvenx-ui.css'));
await cp(new URL('styles/glass-controls.css', root), join(shared, 'alvenx-glass-controls.css'));
await cp(new URL('assets/fonts.css', root), join(shared, 'fonts.css'));
await cp(new URL('assets/fonts/', root), join(shared, 'fonts'), { recursive: true });
for (const [key, name] of projects) {
  const directory = join(output, key);
  await mkdir(directory, { recursive: true });
  const document = template.replaceAll('__PROJECT_NAME__', name).replaceAll('__PROJECT_KEY__', key);
  await writeFile(join(directory, 'index.html'), document);
  await cp(new URL(`records/${key}.json`, source), join(directory, 'evidence.json'));
}
