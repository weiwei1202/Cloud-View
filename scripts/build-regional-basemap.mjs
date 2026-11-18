import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

// Input is the GeoJSON directory from Natural Earth Vector 5.1.2.
const [input = 'dist/natural-earth-source', output = 'src/renderer/modules/map/regional-basemap.geojson.gz'] = process.argv.slice(2);
const datasets = [
  ['land', 'ne_10m_land'],
  ['coast', 'ne_10m_coastline'],
  ['boundary', 'ne_10m_admin_0_boundary_lines_land'],
  ['river', 'ne_10m_rivers_lake_centerlines'],
  ['lake', 'ne_10m_lakes'],
  ['city', 'ne_10m_populated_places_simple'],
];

function round(coordinates) {
  if (Array.isArray(coordinates)) return coordinates.map(round);
  return Math.round(coordinates * 100_000) / 100_000;
}

const features = [];
for (const [kind, name] of datasets) {
  const source = JSON.parse(await readFile(join(input, `${name}.geojson`), 'utf8'));
  for (const { properties, geometry } of source.features) {
    if (!geometry?.coordinates?.length) continue;
    const rank = properties.scalerank ?? properties.SCALERANK ?? 0;
    const capital = properties.adm0cap === 1;
    if (kind === 'city' && rank > 4 && !capital) continue;
    if ((kind === 'river' || kind === 'lake') && rank > 6) continue;
    const name = properties.nameascii || properties.name || '';
    features.push({ type: 'Feature', properties: kind === 'city' ? { kind, name, rank, capital } : { kind },
      geometry: { type: geometry.type, coordinates: round(geometry.coordinates) } });
  }
}
await mkdir(dirname(resolve(output)), { recursive: true });
await writeFile(output, gzipSync(JSON.stringify({ type: 'FeatureCollection', features }), { level: 9 }));
console.log(`Offline regional basemap: ${features.length} features.`);
