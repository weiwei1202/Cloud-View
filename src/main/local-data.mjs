import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parsePngName, selectDailyFrames } from './observation-names.mjs';

const variables = ['cloud_mask', 'COT', 'CTH', 'CER'];
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 32);

function inside(root, path) {
  const rest = relative(root, path);
  return rest !== '' && rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest);
}

export function createAssetRegistry() {
  const assets = new Map();
  const revisions = new Map();
  return {
    stage(root) {
      const revision = randomUUID();
      const pending = new Map();
      return {
        register(path) {
          const file = resolve(root, path);
          if (!inside(root, file)) throw new Error(`图片位于所选目录之外：${path}`);
          if (extname(file).toLowerCase() !== '.png') throw new Error(`索引含有非 PNG 文件：${path}`);
          const id = hash(`${revision}:${file}`);
          pending.set(id, { root, file });
          return id;
        },
        commit() {
          const previous = revisions.get(root);
          for (const id of previous?.retired ?? []) assets.delete(id);
          for (const [id, asset] of pending) assets.set(id, asset);
          // Retain one revision while the renderer is switching to the new library.
          revisions.set(root, { current: [...pending.keys()], retired: previous?.current ?? [] });
        },
      };
    },
    async read(id) {
      const asset = assets.get(id);
      if (!asset) throw new Error('图片不在已导入的索引中');
      const file = await realpath(asset.file);
      if (!inside(asset.root, file)) throw new Error('图片链接指向所选目录之外');
      const info = await stat(file);
      if (!info.isFile()) throw new Error('图片路径不是普通文件');
      const data = await readFile(file);
      return Uint8Array.from(data).buffer;
    },
  };
}

function validDate(timestamp) {
  return typeof timestamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(timestamp) &&
    Number.isFinite(Date.parse(timestamp)) && new Date(timestamp).toISOString() === timestamp.replace('Z', '.000Z');
}

function formatTime(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function validBounds(bounds) {
  return Array.isArray(bounds) && bounds.length === 4 && bounds.every(Number.isFinite) &&
    bounds[0] < bounds[2] && bounds[1] < bounds[3] &&
    bounds[0] >= -180 && bounds[2] <= 180 && bounds[1] >= -90 && bounds[3] <= 90;
}

function readRegions(root, catalog, assets) {
  if (catalog?.version !== 1 || !Array.isArray(catalog.regions) || !catalog.regions.length) {
    throw new Error('catalog.json 格式不受支持');
  }
  const ids = new Set();
  return catalog.regions.map(region => {
    if (typeof region?.id !== 'string' || typeof region.name !== 'string' || !region.name.trim() ||
        ids.has(region.id) || !Array.isArray(region.observations) || !region.observations.length) {
      throw new Error('资源索引中的区域定义不完整或重复');
    }
    ids.add(region.id);
    const dailyDates = new Set();
    const observedDates = new Set();
    const timestamps = new Set();
    const observations = region.observations.map(frame => {
      if (!validDate(frame?.timestamp) || typeof frame.dailyFrame !== 'boolean' || timestamps.has(frame.timestamp)) {
        throw new Error(`区域 ${region.name} 的 UTC 时次缺失、无效或重复`);
      }
      timestamps.add(frame.timestamp);
      const date = frame.timestamp.slice(0, 10);
      observedDates.add(date);
      if (frame.dailyFrame) {
        if (dailyDates.has(date)) throw new Error(`区域 ${region.name} 的 ${date} 有多个每日帧`);
        dailyDates.add(date);
      }
      const images = {};
      for (const variable of variables) {
        const path = frame.images?.[variable];
        if (typeof path === 'string' && path) images[variable] = assets.register(path);
      }
      if (!Object.keys(images).length) throw new Error(`时次 ${frame.timestamp} 缺少有效的 PNG 路径`);
      return { timestamp: frame.timestamp, dailyFrame: frame.dailyFrame, images };
    }).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    for (const date of observedDates) {
      if (!dailyDates.has(date)) throw new Error(`区域 ${region.name} 的 ${date} 缺少每日帧`);
    }
    const approximateBounds = validBounds(region.approximateLonLatBounds) ? region.approximateLonLatBounds : null;
    return { id: `${hash(root)}:${region.id}`, name: region.name, templateId: region.id, sourcePath: root,
      referenceUtc: typeof region.referenceUtc === 'string' ? region.referenceUtc : '', approximateBounds, observations };
  });
}

async function* listPngs(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* listPngs(path);
    else if (entry.isFile() && extname(path).toLowerCase() === '.png') yield path;
  }
}

async function readPngFolder(root, assets) {
  const name = basename(root) || root;
  const groups = new Map();
  let skipped = 0;
  for await (const source of listPngs(root)) {
    let parts;
    try {
      parts = parsePngName(basename(source));
    } catch {
      skipped++;
      continue;
    }
    const { variable, date, minutes } = parts;
    const timestamp = `${date}T${formatTime(minutes)}:00Z`;
    const group = groups.get(timestamp) ?? { date, minutes, timestamp, images: {} };
    if (group.images[variable]) throw new Error(`多个 PNG 对应同一时次和变量：${basename(source)}`);
    group.images[variable] = assets.register(source);
    groups.set(timestamp, group);
  }
  if (!groups.size) throw new Error('目录中没有可识别的 PNG。示例文件名 CTH_20240101_0400UTC.png');
  const { referenceMinutes, frames } = selectDailyFrames([...groups.values()]);
  const selection = new Set(frames);
  const observations = [...groups.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map(frame => ({ timestamp: frame.timestamp, dailyFrame: selection.has(frame), images: frame.images }));
  return {
    regions: [{ id: `${hash(root)}:local`, name, templateId: null, sourcePath: root,
      referenceUtc: formatTime(referenceMinutes), approximateBounds: null, observations }],
    warnings: skipped ? [`${name} 中有 ${skipped} 张 PNG 的文件名无法识别`] : [],
  };
}

export async function readLocalData(folder, assets) {
  const root = await realpath(folder);
  const staged = assets.stage(root);
  let file;
  try {
    file = await realpath(join(root, 'catalog.json'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!file) {
    const data = await readPngFolder(root, staged);
    staged.commit();
    return data;
  }
  if (!inside(root, file)) throw new Error('资源索引链接指向所选目录之外');
  const catalog = JSON.parse(await readFile(file, 'utf8'));
  const regions = readRegions(root, catalog, staged);
  staged.commit();
  return { regions, warnings: [] };
}

export function validCalibration(value) {
  if (!value || !['EPSG:4326', 'EPSG:3857'].includes(value.crs) || typeof value.estimated !== 'boolean') return false;
  const { imageWidth, imageHeight, crop, bounds } = value;
  if (!crop || ![imageWidth, imageHeight, crop.x, crop.y, crop.width, crop.height].every(Number.isInteger)) return false;
  if (crop.width < 1 || crop.height < 1 || crop.x < 0 || crop.y < 0 ||
      crop.x + crop.width > imageWidth || crop.y + crop.height > imageHeight) return false;
  if (value.crs === 'EPSG:4326') return validBounds(bounds);
  return Array.isArray(bounds) && bounds.length === 4 && bounds.every(n => Number.isFinite(n) && Math.abs(n) <= 20037508.35) &&
    bounds[0] < bounds[2] && bounds[1] < bounds[3];
}
