import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';

test('offline basemap includes regional detail and has no falsely connected date-line segments', async () => {
  const archive = await readFile(new URL('../src/renderer/modules/map/regional-basemap.geojson.gz', import.meta.url));
  const { features } = JSON.parse(gunzipSync(archive));
  const kinds = new Set(features.map(feature => feature.properties.kind));
  assert.deepEqual([...kinds].sort(), ['boundary', 'city', 'coast', 'lake', 'land', 'river']);

  function checkSegments(coordinates) {
    if (typeof coordinates[0]?.[0] === 'number') {
      for (let index = 1; index < coordinates.length; index++) {
        assert.ok(Math.abs(coordinates[index][0] - coordinates[index - 1][0]) <= 180);
      }
    } else if (Array.isArray(coordinates[0])) {
      for (const sequence of coordinates) checkSegments(sequence);
    }
  }
  for (const feature of features) checkSegments(feature.geometry.coordinates);
});
