import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createAssetRegistry, readLocalData } from '../src/main/local-data.mjs';

test('reads a new region from local PNG names, with one UTC observation per day', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cloud-view-region-'));
  const folder = join(root, '第三个区域');
  await mkdir(join(folder, '2024'), { recursive: true });
  const images = ['cloud_mask_20240101_0400UTC.png', 'CTH_20240101_0400UTC.png',
    'CTH_20240101_0630.png', 'CTH_20240102_0400UTC.png'];
  for (const name of images) await writeFile(join(folder, '2024', name), Buffer.from([1, 2, 3]));
  const assets = createAssetRegistry();
  const { regions } = await readLocalData(folder, assets);
  const [region] = regions;
  assert.equal(region.name, '第三个区域');
  assert.equal(region.observations.length, 3);
  assert.deepEqual(region.observations.filter(frame => frame.dailyFrame).map(frame => frame.timestamp), [
    '2024-01-01T04:00:00Z', '2024-01-02T04:00:00Z',
  ]);
  assert.deepEqual(new Uint8Array(await assets.read(region.observations[0].images.CTH)), Uint8Array.of(1, 2, 3));
});

test('catalog paths cannot address PNGs outside the selected folder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cloud-view-catalog-'));
  const catalog = { version: 1, regions: [{ id: 'external', name: 'Region', observations: [{
    timestamp: '2024-01-01T04:00:00Z', dailyFrame: true, images: { CTH: '../external.png' },
  }] }] };
  await writeFile(join(root, 'catalog.json'), JSON.stringify(catalog));
  await assert.rejects(readLocalData(root, createAssetRegistry()), /目录之外/);
});

test('reopening a folder gives replaced files a fresh asset identity', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cloud-view-refresh-'));
  const file = join(root, 'CTH_20240101_0400UTC.png');
  const assets = createAssetRegistry();
  await writeFile(file, Buffer.of(1));
  const before = (await readLocalData(root, assets)).regions[0].observations[0].images.CTH;
  await writeFile(file, Buffer.of(2));
  const after = (await readLocalData(root, assets)).regions[0].observations[0].images.CTH;
  assert.notEqual(after, before);
  assert.deepEqual(new Uint8Array(await assets.read(after)), Uint8Array.of(2));
});

test('rejects a catalog that omits the daily selection for an observed date', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cloud-view-daily-'));
  const catalog = { version: 1, regions: [{ id: 'test', name: 'Test', observations: [{
    timestamp: '2024-01-01T04:00:00Z', dailyFrame: false, images: { CTH: 'local.png' },
  }] }] };
  await writeFile(join(root, 'catalog.json'), JSON.stringify(catalog));
  await assert.rejects(readLocalData(root, createAssetRegistry()), /2024-01-01 缺少每日帧/);
});
