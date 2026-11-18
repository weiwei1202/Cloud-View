import assert from 'node:assert/strict';
import test from 'node:test';
import { coordinatesOfCrop, presetCalibration } from '../src/renderer/modules/map/calibration.ts';

test('clipping axis edges maps the interior pixels to their own geographic bounds', () => {
  const bounds = coordinatesOfCrop({ x: 10, y: 10, width: 80, height: 80 },
    [[0, 100], [50, 125], [100, 150]], [[0, -10], [50, -35], [100, -60]]);
  assert.deepEqual(bounds, [105, -55, 145, -15]);
});

test('preset fitting leaves tick position errors below one original image pixel', () => {
  const cases = [
    [{ templateId: 'xiao2021', approximateBounds: [110, -45, 160, -10] },
      [[391.5, 120], [601.5, 130], [811.5, 140], [1021.5, 150]], [[180.5, -15], [389.5, -25], [599.5, -35]]],
    [{ templateId: 'wen2018', approximateBounds: [105, 0, 145, 45] },
      [[286.5, 110], [480.5, 120], [675.5, 130], [870.5, 140]], [[270.5, 35], [465.5, 25], [659.5, 15], [854.5, 5]]],
  ];
  for (const [region, longitude, latitude] of cases) {
    const { crop, bounds: [west, south, east, north] } = presetCalibration(region);
    for (const [pixel, degrees] of longitude) assert.ok(Math.abs(crop.x + crop.width * (degrees - west) / (east - west) - pixel) < 1);
    for (const [pixel, degrees] of latitude) assert.ok(Math.abs(crop.y + crop.height * (north - degrees) / (north - south) - pixel) < 1);
  }
});

test('only a known region with the matching bounds receives a calibration preset', () => {
  assert.equal(presetCalibration({ templateId: 'xiao2021', approximateBounds: [110, -45, 160, -10] }).imageWidth, 1237);
  assert.equal(presetCalibration({ templateId: 'xiao2021', approximateBounds: [1, 2, 3, 4] }), null);
  assert.equal(presetCalibration({ templateId: 'new', approximateBounds: [110, -45, 160, -10] }), null);
});
