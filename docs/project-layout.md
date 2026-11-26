# Cloud View 项目目录说明

本项目采用 Electron、React、TypeScript 和 OpenLayers，当前仓库版本为 0.0.1。开发时在项目根目录执行 npm 命令。

| 位置 | 内容与管理方式 |
|---|---|
| `src/main/` | Electron 启动、窗口、本地资源读取及设置保存，纳入 Git |
| `src/preload/` | 主进程与界面之间的接口桥接，纳入 Git |
| `src/renderer/` | React 入口、样式和功能模块，纳入 Git |
| `src/renderer/modules/four-panel/` | 四联图与联动缩放 |
| `src/renderer/modules/map/` | 地图、离线底图和配准，压缩底图也纳入 Git |
| `src/renderer/modules/map-playback/` | 时间轴和逐日播放 |
| `src/renderer/modules/resource-import/` | 图片读取、缓存与裁剪 |
| `src/shared/` | 共用的数据类型与接口契约 |
| `tests/` | 模块测试和 Electron 桌面回归，纳入 Git |
| `scripts/` | 构建、数据整理和底图生成脚本，纳入 Git |
| `docs/` | 目录说明与开发发布流程，纳入 Git |
| `README.md` | 项目入口、环境和使用说明 |
| `CHANGELOG.md` | 每个版本的功能、修复与已知问题 |
| `package.json`、`package-lock.json` | 版本、命令和依赖，修改依赖时一起提交 |
| `tsconfig.json` | TypeScript 检查配置 |
| `.node-version` | Node.js 开发版本 |
| `.editorconfig`、`.gitattributes` | 编辑格式与 Git 换行规则 |
| `.gitignore` | Git 排除规则 |
| `results/` | 原始 PNG，独立备份 |
| `resource/` | 整理后的 PNG 与 `catalog.json`，独立备份 |
| `node_modules/` | npm 安装的依赖，由锁文件恢复 |
| `dist/` | 构建输出及本地底图生成输入，Git 忽略 |
| `archive/` | 历史调试文件，本地保留，Git 忽略 |
| `releases/` | 后续安装包和发布附件的本地存放位置，Git 忽略 |
| `.git/` | Git 历史与分支，随仓库备份 |

`dist/index.html`、`main.js`、`main.css` 和 `regional-basemap.geojson.gz` 由 `npm.cmd run build` 生成。`dist/natural-earth-source/` 是底图生成脚本当前默认读取的位置，需要重新制作底图时保留或从原始数据恢复。

历史地图文件 `land-10m.json`、`regional-basemap.json`、`regional-basemap-before-antimeridian-fix.json` 和 `map-preview.png` 归入 `archive/legacy-map/`。现有应用和构建脚本未引用这些文件。

后续功能沿用已有模块结构。增加实际需要的目录时同步更新本说明。当前应用的数据来自 PNG 和 JSON。
