import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAssetRegistry, readLocalData, validCalibration } from './local-data.mjs';

const workspace = fileURLToPath(new URL('../..', import.meta.url));
const preload = fileURLToPath(new URL('../preload/bridge.cjs', import.meta.url));

export async function startDesktop({ show = true, openFolder = () => dialog.showOpenDialog({
  title: '选择云图所在的文件夹', properties: ['openDirectory'],
}) } = {}) {
  await app.whenReady();
  const assets = createAssetRegistry();
  const regions = new Map();
  const warnings = [];
  const defaultFolder = join(workspace, 'resource');
  const settingsFile = join(app.getPath('userData'), 'cloud-view-library.json');
  let settings = { folders: [], calibrations: {} };
  try {
    const saved = JSON.parse(await readFile(settingsFile, 'utf8'));
    settings = {
      folders: Array.isArray(saved.folders) ? saved.folders.filter(path => typeof path === 'string') : [],
      calibrations: Object.fromEntries(Object.entries(saved.calibrations ?? {}).filter(([, cal]) => validCalibration(cal))),
    };
  } catch (error) {
    if (error.code !== 'ENOENT') warnings.push('无法读取保存的地区和配准设置');
  }

  let writes = Promise.resolve();
  function persist() {
    const snapshot = JSON.stringify(settings, null, 2);
    const staged = `${settingsFile}.tmp`;
    const write = async () => {
      await mkdir(dirname(settingsFile), { recursive: true });
      await writeFile(staged, snapshot, 'utf8');
      await rename(staged, settingsFile);
    };
    writes = writes.then(write, write);
    return writes;
  }

  async function addFolder(folder) {
    const data = await readLocalData(folder, assets);
    const path = data.regions[0].sourcePath;
    for (const [id, region] of regions) if (region.sourcePath === path) regions.delete(id);
    for (const region of data.regions) regions.set(region.id, region);
    warnings.push(...data.warnings);
    return path;
  }

  const initialData = (async () => {
    for (const folder of new Set([defaultFolder, ...settings.folders])) {
      try {
        await addFolder(folder);
      } catch (error) {
        if (folder !== defaultFolder || error.code !== 'ENOENT') warnings.push(`无法打开 ${folder}：${error.message}`);
      }
    }
  })();

  const snapshot = () => ({
    regions: [...regions.values()].sort((a, b) => Number(b.templateId === 'xiao2021') - Number(a.templateId === 'xiao2021')),
    calibrations: settings.calibrations, warnings: [...new Set(warnings)],
  });

  ipcMain.handle('library:read', async () => { await initialData; return snapshot(); });
  ipcMain.handle('library:folder', async () => {
    await initialData;
    const result = await openFolder();
    if (result.canceled || !result.filePaths[0]) return null;
    const path = await addFolder(result.filePaths[0]);
    settings.folders = [...new Set([...settings.folders, path])];
    await persist();
    return snapshot();
  });
  ipcMain.handle('library:image', (_event, id) => assets.read(id));
  ipcMain.handle('map:basemap', async () => Uint8Array.from(
    await readFile(join(workspace, 'dist', 'regional-basemap.geojson.gz'))).buffer);
  ipcMain.handle('library:calibration', async (_event, id, value) => {
    if (!regions.has(id) || !validCalibration(value)) throw new Error('配准坐标或绘图区无效');
    settings.calibrations[id] = value;
    await persist();
  });

  async function createWindow() {
    const window = new BrowserWindow({
      width: 1420, height: 940, minWidth: 920, minHeight: 680, show,
      autoHideMenuBar: true, title: 'Cloud View', backgroundColor: '#f3f6f8',
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true, offscreen: !show },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    await window.loadFile(join(workspace, 'dist', 'index.html'));
    return window;
  }

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) void createWindow(); });
  return createWindow();
}
