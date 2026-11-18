import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { app } from 'electron';
import { startDesktop } from '../src/main/window.mjs';

const temporary = mkdtempSync(join(tmpdir(), 'cloud-view-smoke-'));
app.setPath('userData', temporary);
const urls = new URL('../resource/', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('catalog.json', urls), 'utf8'));
const australian = catalog.regions.find(region => region.id === 'xiao2021');
const times = australian.observations.filter(frame => frame.dailyFrame);
assert.equal(times.length, 123);

const third = await mkdtemp(join(temporary, '第三个区域-'));
for (const [index, frame] of times.slice(0, 2).entries()) {
  await copyFile(new URL(frame.images.CTH, urls), join(third, `CTH_2024010${index + 1}_0400UTC.png`));
}

async function run() {
  const window = await startDesktop({ show: false, openFolder: async () => ({ canceled: false, filePaths: [third] }) });
  const { webContents: contents } = window;
  contents.setBackgroundThrottling(false);
  function evaluate(fn, ...params) {
    return contents.executeJavaScript(`(${fn.toString()})(...${JSON.stringify(params)})`);
  }
  async function waitFor(label, predicate) {
    for (let tries = 0; tries < 140; tries++) {
      if (await evaluate(predicate)) return;
      await delay(50);
    }
    const screen = await evaluate(() => document.body.innerText.slice(0, 1250));
    throw new Error(`Timed out waiting for ${label}\n${screen}`);
  }
  function click(label) {
    return evaluate(text => {
      const button = [...document.querySelectorAll('button')].find(item => item.textContent.trim() === text);
      if (!button) throw new Error(`No button ${text}`);
      button.click();
    }, label);
  }
  function input(selector, value) {
    return evaluate((query, text) => {
      const node = document.querySelector(query);
      if (!node) throw new Error(`No input ${query}`);
      const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set;
      set.call(node, text);
      node.dispatchEvent(new Event('input', { bubbles: true }));
      node.dispatchEvent(new Event('change', { bubbles: true }));
    }, selector, value);
  }

  await waitFor('four original images', () => [...document.querySelectorAll('.figure-surface img')].filter(img => img.naturalWidth > 0).length === 4);
  assert.equal(await evaluate(() => Boolean(document.querySelector('.playback'))), false);
  await click('地图');
  await waitFor('Australia with a single figure on the map', () => document.querySelectorAll('.map-legend img').length === 1 &&
    Boolean(document.querySelector('[data-testid="map-position"]').textContent));
  await waitFor('offline regional geographies and cities', () => Boolean(document.querySelector('[data-basemap="ready"]')) &&
    Boolean(document.querySelector('.cloud-geography canvas')) && Boolean(document.querySelector('.cloud-cities canvas')));
  assert.equal(await evaluate(() => document.querySelector('.map-legend strong').textContent), 'CTH');
  assert.equal(await evaluate(() => document.body.innerText.includes('卷帘')), false);
  await input('[aria-label="当前图层"]', 'cloud_mask');
  await waitFor('changing the active variable to the mask', () => document.querySelector('.map-legend strong')?.textContent === 'Cloud Mask');
  await input('[aria-label="当前图层"]', 'CTH');
  await waitFor('changing the active variable to CTH', () => document.querySelector('.map-legend strong')?.textContent === 'CTH');
  const initial = await evaluate(() => document.querySelector('[data-testid="map-position"]').textContent);
  await evaluate(() => document.querySelector('.ol-zoom-out').click());
  await delay(450);
  const zoomed = await evaluate(() => document.querySelector('[data-testid="map-position"]').textContent);
  assert.notEqual(zoomed, initial);

  const gapIndex = times.findIndex(frame => frame.timestamp.startsWith('2021-07-01'));
  assert.ok(gapIndex > 0);
  await input('[aria-label="播放时次"]', String(gapIndex));
  await waitFor('62-day visible gap and active legend', () =>
    document.querySelector('[data-testid="date-gap"]')?.textContent.includes('62') && document.querySelectorAll('.map-legend img').length === 1);
  assert.equal(await evaluate(() => document.querySelector('[data-testid="map-position"]').textContent), zoomed);
  assert.match(await evaluate(() => document.querySelector('[data-testid="playback-time"]').textContent), /^2021-07-01 .* UTC$/);
  await waitFor('painted cloud raster pixels', () => [...document.querySelectorAll('.cloud-raster canvas')].some(canvas => {
    const context = canvas.getContext('2d');
    if (!context || !canvas.width || !canvas.height) return false;
    for (let y = Math.floor(canvas.height * 0.2); y < canvas.height * 0.8; y += 30) {
      for (let x = Math.floor(canvas.width * 0.5); x < canvas.width * 0.85; x += 30) {
        const [red, , blue, alpha] = context.getImageData(x, y, 1, 1).data;
        if (alpha > 100 && blue >= 135 && blue - red > 30) return true;
      }
    }
    return false;
  }));
  if (process.env.CLOUD_VIEW_PREVIEW) {
    const image = await new Promise(resolve => {
      contents.once('paint', (_event, _dirty, pixels) => resolve(pixels));
      contents.invalidate();
    });
    await writeFile(process.env.CLOUD_VIEW_PREVIEW, image.toPNG());
  }
  await click('▶ 播放');
  await waitFor('automatic advance to July 2', () => document.querySelector('[data-testid="playback-time"]').textContent.startsWith('2021-07-02'));
  await click('Ⅱ 暂停');

  await evaluate(() => {
    const select = document.querySelector('[aria-label="区域"]');
    select.value = [...select.options].find(option => option.text.includes('东亚')).value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await waitFor('East Asia daily series', () => document.querySelector('[data-testid="playback-time"]').textContent.startsWith('2018-01-01') &&
    document.querySelectorAll('.map-legend img').length === 1);
  assert.match(await evaluate(() => document.querySelector('.frame-count').textContent), /1 \/ 15/);
  await click('▶ 播放');
  await waitFor('East Asia automatic advancement', () => document.querySelector('.frame-count').textContent === '2 / 15 帧');
  await click('Ⅱ 暂停');

  await click('打开本地数据');
  await waitFor('third region requires calibration', () => document.querySelector('.control-group h2').textContent.startsWith('第三个区域') &&
    Boolean(document.querySelector('.uncalibrated')));
  await click('编辑配准');
  await waitFor('calibration source PNG', () => document.querySelector('.crop-surface img')?.naturalWidth === 1237);
  for (const [label, value] of [['西边界', '110'], ['南边界', '-45'], ['东边界', '160'], ['北边界', '-10']]) {
    await input(`[aria-label="${label}"]`, value);
  }
  await click('保存配准');
  await waitFor('local region map with CTH', () => !document.querySelector('[role="dialog"]') &&
    document.querySelector('.map-legend strong')?.textContent === 'CTH');
  await input('[aria-label="当前图层"]', 'cloud_mask');
  await waitFor('clear missing layer message', () => Boolean(document.querySelector('.map-notice')?.textContent.includes('该时次缺图')) &&
    !document.querySelector('.map-legend'));
  await input('[aria-label="当前图层"]', 'CTH');
  await waitFor('available local layer after missing item', () => document.querySelector('.map-legend strong')?.textContent === 'CTH');
  await click('▶ 播放');
  await waitFor('third region automatic advancement', () => document.querySelector('[data-testid="playback-time"]').textContent.startsWith('2024-01-02'));
  const settings = JSON.parse(await readFile(join(temporary, 'cloud-view-library.json'), 'utf8'));
  assert.equal(settings.folders[0], third);
  assert.equal(Object.keys(settings.calibrations).length, 1);
  console.log('Desktop verified: four figures, single variable, Australia and East Asia, 62-day gap, fixed view, local third region and playback.');
}

const watchdog = setTimeout(() => {
  console.error('Desktop check exceeded 35 seconds');
  app.exit(1);
}, 35_000);
void run().then(() => {
  clearTimeout(watchdog);
  app.exit(0);
}, error => {
  clearTimeout(watchdog);
  console.error(error);
  app.exit(1);
});
