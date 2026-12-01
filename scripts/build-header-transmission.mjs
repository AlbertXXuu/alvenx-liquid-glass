import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';

const kit = fileURLToPath(new URL('../', import.meta.url));
const outDir = path.resolve(process.argv[2] ?? path.join(kit, 'dist/header'));

await build({
  configFile: false,
  root: kit,
  build: {
    outDir,
    emptyOutDir: false,
    lib: {
      entry: {
        transmission: path.join(kit, 'src/headerTransmission.ts'),
        native: path.join(kit, 'src/nativeGlass.ts'),
      },
      formats: ['es'],
      fileName: (_, name) => name === 'native' ? 'alvenx-native.mjs' : 'alvenx-header-transmission.mjs',
    },
  },
});
