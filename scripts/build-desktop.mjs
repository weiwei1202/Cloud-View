import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
await build({
  absWorkingDir: root,
  entryPoints: ['src/renderer/main.tsx'],
  outfile: 'dist/main.js',
  bundle: true,
  minify: true,
  target: 'es2022',
  logLevel: 'info',
});
await copyFile(new URL('../src/renderer/index.html', import.meta.url), new URL('../dist/index.html', import.meta.url));
await copyFile(new URL('../src/renderer/modules/map/regional-basemap.geojson.gz', import.meta.url), new URL('../dist/regional-basemap.geojson.gz', import.meta.url));
