# Cloud View

## 项目概述

Cloud View 是一个规划中的 Windows 桌面云结构可视化平台，用于联动查看四种云参数 PNG，并在地图上按区域和日期播放观测序列。

## 技术栈

| 用途 | 已选技术 |
|---|---|
| 桌面运行 | Electron |
| 界面开发 | React、TypeScript |
| 地图渲染 | OpenLayers |
| 前端工具 | npm，Vite 待接入 |
| Windows x64 安装包 | Electron Forge 待接入 |
| 首版数据 | 本地 PNG、JSON 资源索引 |

## 参考项目

| GitHub 项目 | Cloud View 借鉴的做法 |
|---|---|
| NASA Worldview | 地图侧栏管理卫星图层，底部时间轴浏览时次，通过卷帘对照同一区域的两个图层。 [GitHub](https://github.com/nasa-gibs/worldview) · [功能指南](https://hyp3-docs.asf.alaska.edu/nisar-docs/worldview/) |
| QGIS | 根据栅格范围定位地图，并为图层选择和地图导航提供独立控件。 [GitHub](https://github.com/qgis/QGIS) · [地图视图文档](https://docs.qgis.org/latest/en/docs/user_manual/map_views/map_view.html) |
| napari | 把图像画布留给主要内容，保持图层名称易于识别。Cloud View 的四联图保留每个变量各自的图例与单位。 [GitHub](https://github.com/napari/napari) · [查看器指南](https://napari.org/stable/getting_started/viewer.html) |
| ParaView | 沿数据中已有的观测时次逐帧播放。Cloud View 在地图页读取资源索引标记的每日帧。 [GitHub](https://github.com/Kitware/ParaView) · [动画文档](https://docs.paraview.org/en/latest/UsersGuide/animation.html) |

## 项目结构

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
└── scripts/
    └── organize-resource.mjs    资源整理脚本
```

`resource/catalog.json` 是后续导入的入口。全部 PNG 可供手动浏览。地图播放读取所选区域的 `dailyFrame` 记录，按实际观测日期排序。每个有数据的日期只选一个最接近区域参考时刻的观测，四个变量取自同一时次。

## 在 PyCharm 中开发

用 PyCharm 打开此工作文件夹。项目基线使用 Node.js 24 LTS 和 npm 11，具体开发版本见 `.node-version`。在 PyCharm 的 Terminal 中可运行以下命令。

```powershell
npm.cmd ci
npm.cmd run setup:electron
npm.cmd run check
```

`npm ci` 按 `package-lock.json` 安装依赖，`npm run setup:electron` 准备对应版本的 Electron 运行时，`npm run check` 运行 TypeScript 检查并验证资源整理脚本的语法。 [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) · [Electron 安装说明](https://www.electronjs.org/docs/latest/tutorial/installation)

当前机器的 PyCharm Community 2024.2.3 可通过终端使用这套工具链。需要 React 和 TypeScript 的编辑辅助时，建议使用统一版 PyCharm 2026.1 或更新版本的免费核心功能。 [JetBrains 的 PyCharm Web 开发说明](https://blog.jetbrains.com/pycharm/2026/03/expanding-our-core-web-development-support-in-pycharm-2026-1/)

### 桌面代码模块

恢复桌面开发时，按下列职责创建目录。

| 模块位置 | 职责 |
|---|---|
| `src/main/` | Electron 主进程，负责窗口、文件对话框和本地项目读写 |
| `src/preload/` | 暴露界面访问本地项目所需的接口 |
| `src/renderer/modules/resource-import/` | 读取资源索引，校验并导入区域、变量和观测时次 |
| `src/renderer/modules/four-panel/` | 四图浏览、同步缩放和平移、手动切换时次 |
| `src/renderer/modules/map/` | 地图视野和区域定位、图层配准及卷帘 |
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

已整理并校验 **2,512 张 PNG**。本地 Git 和 Node.js 开发基线已建立，桌面软件开发暂缓。

接入 Vite 和 Electron Forge 前重新检查依赖审计。此次测试的版本引入了尚无修复版本的间接依赖 `picomatch`。 [GitHub 安全公告](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)

| 区域 | PNG 数量 | 每日播放帧 | 参考时刻（UTC） |
|---|---:|---:|---:|
| 澳大利亚及周边 | 2,276 | 123 | 04:10 |
| 东亚及西北太平洋 | 236 | 15 | 05:05 |

恢复开发后，首版默认打开四联图，保留原图坐标轴和色标，并支持联动缩放、平移和手动切换时次。用户可按需完成栅格配准并进入地图。切换区域时，地图按已配准的经纬度范围定位。连续播放仅在地图页提供。

## 注意事项

- 环境变量在 `.env` 文件中，不要提交到 Git。
- 所有新功能先创建 Git 分支再开发。
- 资源索引中的近似经纬度用于识别区域。精确叠图以导入时确认的绘图区、坐标范围和坐标系为准。
