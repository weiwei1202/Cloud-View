# Cloud View

## 项目概述

Cloud View 是一个 Windows 桌面云结构可视化平台，用于联动查看四种云参数 PNG，并在地图上按区域和日期播放观测序列。

## 技术栈

| 用途 | 已选技术 |
|---|---|
| 桌面运行 | Electron |
| 界面开发 | React、TypeScript |
| 地图渲染 | OpenLayers |
| 前端工具 | npm、esbuild |
| Windows x64 安装包 | Electron Forge 待接入 |
| 首版数据 | 本地 PNG、JSON 资源索引 |

## 参考项目

| GitHub 项目 | Cloud View 借鉴的做法 |
|---|---|
| NASA Worldview | 地图侧栏管理卫星图层，底部时间轴浏览时次。 [GitHub](https://github.com/nasa-gibs/worldview) · [功能指南](https://hyp3-docs.asf.alaska.edu/nisar-docs/worldview/) |
| QGIS | 根据栅格范围定位地图，并为图层选择和地图导航提供独立控件。 [GitHub](https://github.com/qgis/QGIS) · [地图视图文档](https://docs.qgis.org/latest/en/docs/user_manual/map_views/map_view.html) |
| napari | 把图像画布留给主要内容，保持图层名称易于识别。Cloud View 的四联图保留每个变量各自的图例与单位。 [GitHub](https://github.com/napari/napari) · [查看器指南](https://napari.org/stable/getting_started/viewer.html) |
| ParaView | 沿数据中已有的观测时次逐帧播放。Cloud View 在地图页读取资源索引标记的每日帧。 [GitHub](https://github.com/Kitware/ParaView) · [动画文档](https://docs.paraview.org/en/latest/UsersGuide/animation.html) |

## 项目结构

目录用途见 [项目目录说明](docs/project-layout.md)，日常提交、审核、发布与恢复步骤见 [代码与版本管理](docs/version-management.md)，版本变化见 [CHANGELOG](CHANGELOG.md)。当前仓库包版本为 `0.0.1`。

```text
.
├── README.md
├── results/                     原始 PNG
├── resource/                    按地理区域整理的 PNG
│   ├── catalog.json             区域、变量、UTC 时次和每日帧索引
│   ├── 澳大利亚及周边/
│   │   ├── 每日播放/
│   │   └── 其他时次/
│   └── 东亚及西北太平洋/
│       ├── 每日播放/
│       └── 其他时次/
├── src/                         主进程、预加载和界面模块
├── tests/                       模块测试和桌面回归测试
└── scripts/build-desktop.mjs     桌面预览构建
```

`resource/catalog.json` 是默认数据入口。全部 PNG 可供手动浏览。地图播放读取所选区域的 `dailyFrame` 记录，按实际观测日期排序，并标出相邻观测的日期间隔。每个有数据的日期只选一个最接近区域参考时刻的观测，同一帧的变量使用同一个 UTC 时次。

在软件内点击「打开本地数据」，可选含 `catalog.json` 的资源目录，也可直接选单个新区域的 PNG 目录。PNG 目录以文件夹名作为区域名，支持 `CTH_20240101_0400UTC.png` 一类文件名，变量可用 `cloud_mask`、`COT`、`CTH` 或 `CER`。软件保存目录引用和区域配准，在浏览或播放时按需读取原图。

## 在 PyCharm 中开发

用 PyCharm 打开此工作文件夹。项目基线使用 Node.js 24 LTS 和 npm 11，具体开发版本见 `.node-version`。在 PyCharm 的 Terminal 中可运行以下命令。

```powershell
npm.cmd ci
npm.cmd run setup:electron
npm.cmd run check
npm.cmd test
npm.cmd run desktop
```

`npm ci` 按 `package-lock.json` 安装依赖，`npm run setup:electron` 准备 Electron，`npm run desktop` 构建并启动预览。有 `resource/` 样例数据时，`npm.cmd run test:desktop` 可验证两区播放和第三个本地文件夹导入。 [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) · [Electron 安装说明](https://www.electronjs.org/docs/latest/tutorial/installation)

当前机器的 PyCharm Community 2024.2.3 可通过终端使用这套工具链。需要 React 和 TypeScript 的编辑辅助时，建议使用统一版 PyCharm 2026.1 或更新版本的免费核心功能。 [JetBrains 的 PyCharm Web 开发说明](https://blog.jetbrains.com/pycharm/2026/03/expanding-our-core-web-development-support-in-pycharm-2026-1/)

### 桌面代码模块

桌面模块按职责划分。

| 模块位置 | 职责 |
|---|---|
| `src/main/` | Electron 主进程，负责窗口、文件对话框和本地项目读写 |
| `src/preload/` | 暴露界面访问本地项目所需的接口 |
| `src/renderer/modules/resource-import/` | 读取资源索引，校验并导入区域、变量和观测时次 |
| `src/renderer/modules/four-panel/` | 四图浏览、同步缩放和平移、手动切换时次 |
| `src/renderer/modules/map/` | 地图视野和区域定位、图层配准及变量切换 |
| `src/renderer/modules/map-playback/` | 从每日帧生成 UTC 播放序列，管理播放、暂停、倍速和循环 |
| `src/shared/` | 各进程和模块共用的类型与数据契约 |

## 编码规范

- TypeScript 使用严格模式。为资源索引、观测时次和图层状态定义明确的类型。
- 将资源导入、四联图、地图和播放逻辑独立组织，共用观测时次和变量定义。
- 观测时间统一使用 UTC。变量标识统一为 `cloud_mask`、`COT`、`CTH` 和 `CER`。
- 将地图配准参数与原图分开保存。原始 PNG 以只读方式使用。

## Git 与版本管理

采用轻量的 GitHub Flow。`main` 保存已经验证的项目状态，新功能从 `main` 创建短分支，例如 `feature/map-playback`。每次可独立验证的变更提交一次，提交说明写明变更范围，例如 `feat(map-playback): add daily frame selection`。一项功能通过检查和相关测试后合并回 `main`。团队协作时通过 Pull Request 审查再合并。 [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)

每条提交都记录整个受 Git 管理的项目快照。对需要标记的里程碑使用版本标签，例如 `v0.0.1` 表示开发环境基线，`v0.1.0` 用于首个通过验收、可安装的桌面版本。后续按语义化版本管理修复、新功能和不兼容变化。 [Semantic Versioning](https://semver.org/)

`results/` 和 `resource/` 作为本地观测数据，通过 `.gitignore` 排除。换设备时单独复制数据。已提交的代码和依赖锁文件保留在 Git 历史中。

## 当前开发状态

已整理并校验 **2,512 张 PNG**。当前桌面预览支持四联图、本地目录导入、区域配准、离线地图和逐日播放。地图每次显示一个选中的云参数。Windows 安装包留待后续验收。

开发预览采用 esbuild。接入 Electron Forge 前重新检查打包依赖审计。 [GitHub 安全公告](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)

| 区域 | PNG 数量 | 每日播放帧 | 参考时刻（UTC） |
|---|---:|---:|---:|
| 澳大利亚及周边 | 2,276 | 123 | 04:10 |
| 东亚及西北太平洋 | 236 | 15 | 05:05 |

默认打开四联图，保留原图坐标轴和色标。地图的澳大利亚和东亚预设按 PNG 经纬度刻度估算，已对每区四个月、每月四个变量的图轴位置做抽样检查。新区域首次进入地图时，框选绘图区并填写坐标范围和坐标系。同区域内尺寸和模板一致的图可复用配准。

离线地图内置 Natural Earth 1:10m 海岸线、国界、主要城市、河流和湖泊。底图与栅格使用同一地图投影，海岸线和地名覆盖栅格内外。用 `scripts/build-regional-basemap.mjs` 可从 Natural Earth Vector 5.1.2 的 GeoJSON 重新生成本地底图。 [Natural Earth 数据源](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) · [使用条款](https://www.naturalearthdata.com/about/terms-of-use/)

## 注意事项

- 环境变量在 `.env` 文件中，不要提交到 Git。
- 所有新功能先创建 Git 分支再开发。
- 两区预设用多个实际刻度拟合经纬度，抽查的刻度拟合残差小于 1 个 PNG 像素。原始观测网格的地理精度需由原始坐标元数据确认。
- 按已确认的方案开发。改变数据格式、底图来源或核心交互前，先征询用户意见。
