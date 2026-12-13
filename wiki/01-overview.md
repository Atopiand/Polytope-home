# 01 · 项目概览

## 1. 项目定位

**ND-Polytopia（多胞形微型引擎）** 是一个个人研究型可视化项目，作者 Atopia（络琪）。它把“高对称多胞形”的数学结构变成可旋转、可缩放、可平移、可录制的 3D 画面。

其核心诉求不是做通用 3D 编辑器，而是：

1. **把数学结论直接变成模型**：顶点坐标、棱、面关系都由作者手推的公式给出；
2. **把“对称群”变成可复用的生成器**：给一个施莱夫利符号（Schläfli symbol），自动算出整个偏序集；
3. **把多个实验放进同一页面**：以“视图（View）”为隔离单位，每个实验拥有独立场景。

来源说明见 [README.md](file:///workspace/README.md) 与 [开发日志.md](file:///workspace/开发日志.md)。

---

## 2. 功能清单

| 功能 | 入口/文件 | 说明 |
| --- | --- | --- |
| 6 个独立 3D 视图 | [viewRegistry.js](file:///workspace/docs/js/core/viewRegistry.js#L35-L65) | `120cells/C`、`120cells/F`、`120cells/V`、`CRPs/3,3`、`CRPs/4,3`、`CRPs/5,3` |
| 左侧一级导航 + 顶部二级导航 | [nav.js](file:///workspace/docs/js/ui/nav.js#L92-L126) | `120cells` / `CRPs` / `others`，指示块平滑滑动 |
| 视图切换状态机 | [main.js](file:///workspace/docs/js/main.js#L110-L171) | 切换时停/启控制器、停建造循环、显隐 canvas 与滑块 |
| 120-cell-C 分阶段建造 | [sceneC.js](file:///workspace/docs/js/view/sceneC.js#L122-L148) | 先铺 20 个白色底层十二面体，再按 `showList` 逐个“长出”最多 45 个分层对象；增量渲染与动画循环两条路径 |
| 120-cell-C 显示数量滑块 | [controlsUI.js](file:///workspace/docs/js/ui/controlsUI.js#L30-L90) | 0–45，±1 按钮，`requestAnimationFrame` 合并拖动渲染 |
| 120-cell-F / 120-cell-V 静态构造 | [sceneF.js](file:///workspace/docs/js/view/sceneF.js#L85-L90) / [sceneV.js](file:///workspace/docs/js/view/sceneV.js#L102-L112) | 以 `Peg` / `Tet` 作为对称群来源做 Doe 的旋转/平移副本 |
| CRPs 通用多胞形生成 | [sceneCRPs.js](file:///workspace/docs/js/view/sceneCRPs.js#L11-L23) | 以 `{3,3}` / `{4,3}` / `{5,3}` 为对称群、配合不同环序列自动生成偏序集并渲染 |
| 4D 数学基础设施 | [geometry.js](file:///workspace/docs/js/math/polytope/geometry.js) / [symmetry.js](file:///workspace/docs/js/math/polytope/symmetry.js) | 任意维施莱夫利符号（当前渲染端只用 3D 投影） |
| 中键点击平滑聚焦 | [sceneSetup.js](file:///workspace/docs/js/core/sceneSetup.js#L158-L213) | 射线与过 `controls.target` 的平面求交，18 帧缓动 |
| 相机自动旋转 + MP4 录制 | [recorder.js](file:///workspace/docs/js/core/recorder.js) | 目前 `setupRecorder` 在 [main.js](file:///workspace/docs/js/main.js#L79-L81) 中被注释，UI 按钮也在 HTML 中注释 |
| 窗口自适应 | [sceneSetup.js](file:///workspace/docs/js/core/sceneSetup.js#L223-L236) | 正交相机 frustum 随宽高比更新，全部 renderer 同步尺寸 |

---

## 3. 仓库结构

```
/workspace
├── README.md                 项目介绍、里程碑
├── 开发日志.md               版本演进（v0.0.1 → v0.1.0 / 261213）
├── LICENSE                   MIT
├── docs/                     ★ 可部署的站点根目录（GitHub Pages）
│   ├── index.html            页面骨架 + importmap + 入口脚本
│   ├── CNAME                 ndpolytopia.dpdns.org
│   ├── package.json          type: module；声明 three 依赖（供 Node 测试）
│   ├── css/style.css         全部视觉样式（导航、滑块、标签、提示栏）
│   ├── js/
│   │   ├── main.js           应用入口：装配、状态切换、动画循环
│   │   ├── core/             与业务无关的“引擎”能力
│   │   │   ├── sceneSetup.js 场景/相机/灯光/坐标轴/聚焦/自适应
│   │   │   ├── viewRegistry.js 六个视图的装配表
│   │   │   ├── renderer.js   偏序集 → Three.js Group
│   │   │   └── recorder.js   相机旋转状态 + MP4 录制
│   │   ├── data/             纯数据与常量
│   │   │   ├── constants.js  颜色、亮化函数、黄金比等
│   │   │   └── shapes.js     Doe / Tet / Peg 顶点-棱-面表
│   │   ├── math/             数学内核（不依赖 DOM / Three 场景）
│   │   │   ├── transform.js  Scalar / Rotator / Translator / 仿射坐标系
│   │   │   ├── linear/
│   │   │   │   ├── vectorX.js N 维向量
│   │   │   │   └── matrixX.js N 维方阵（列优先）
│   │   │   └── polytope/
│   │   │       ├── geometry.js 二胞角、仿射基、镜面法线、反射矩阵
│   │   │       └── symmetry.js 对称序列、偏序集构建/去重/排序面
│   │   ├── ui/               DOM 交互
│   │   │   ├── nav.js        一级/二级导航
│   │   │   └── controlsUI.js 模式按钮、滑块、±1
│   │   └── view/             具体场景的“业务”构造
│   │       ├── sceneC.js     120-cell-C（动画建造）
│   │       ├── sceneF.js     120-cell-F
│   │       ├── sceneV.js     120-cell-V
│   │       └── sceneCRPs.js  CRPs 通用场景
│   └── test/test.mjs         Node 冒烟测试（构建 {4,3} 偏序集）
├── assets/                   个人素材（anime、OC 图）
├── notes/                    过程图、手绘图、研究截图
└── outputs/                  运行截图、3D 打印照片、录屏 MP4
```

> 目录迁移历史：`src/ → docs/`、`polytopeGeometry.js → polytope/geometry.js`、`vectorX.js → linear/vectorX.js` 发生在 261129（见开发日志）。

---

## 4. 版本演进（与代码的对应关系）

| 版本 | 关键变化 | 代码落点 |
| --- | --- | --- |
| v0.0.1–v0.0.3 | 第一个 3D 引擎、Doe 数据、三大矩阵函数雏形 | `data/shapes.js`、`math/transform.js` |
| v0.0.4 | 相机绕轴旋转、MP4 录制 | `core/recorder.js` |
| v0.0.5 | 统一旋转矩阵、Tet 对称群下平移 | `Rotator`、`sceneV.js` |
| v0.0.6 | 三场景切换、滑块、`vecToElement`、`lightenColor` | `viewRegistry.js`、`controlsUI.js`、`constants.js` |
| v0.0.7 | 单文件 2164 行拆成 12 个文件，形成 data/core/ui/view | 现目录结构 |
| v0.0.8 | CRPs 方法论：几何计算 + 对称偏序集生成 | `math/polytope/*`、`sceneCRPs.js` |
| v0.1.0 | 通用 `VectorX/MatrixX`、目录再整理、域名上线 | `math/linear/*`、`docs/CNAME` |
| 261213 提交 | 重构 `symmetry.js` 核心函数（`buildPosetList` / `buildPoset` / `cleanPoset` / `buildWirePoset`） | `math/polytope/symmetry.js` |

---

## 5. 技术选型与约束

| 维度 | 选择 | 影响 |
| --- | --- | --- |
| 语言 | 原生 JavaScript（ES2020+），`type: module` | 无编译步骤，改完刷新即可；但必须 HTTP 访问 |
| 3D | Three.js `0.160.0`，经 unpkg importmap 引入 | 离线不可用；升级需同步 `index.html` 与 `package.json` |
| 相机 | `OrthographicCamera` | 数学展示不变形；窗口变化要手动改 `left/right/top/bottom` |
| 标签 | `CSS2DRenderer` + `CSS2DObject` | 坐标轴文字始终面向屏幕；label 层 `pointer-events: none` |
| 控制器 | `OrbitControls`（每个视图一个） | 左键旋转、中/右键平移；中键另有“聚焦”语义 |
| 状态管理 | 模块级变量 + 闭包回调 | 轻量但耦合在 `main.js`；无框架响应式 |
| 构建 | 无 | GitHub Pages 直接托管 `docs/` |
| 数学 | 自研 N 维线代与群生成 | 不依赖 Three 的 `Vector3/Matrix4`（仅渲染层使用） |

### 值得注意的依赖不一致

- `index.html` 的 importmap 固定 Three.js **0.160.0**；
- `docs/package.json` 声明 `"three": "^0.187.0"`，仅用于 Node 端测试解析；
- 两者版本不一致，浏览器运行时以 importmap 为准。若要升级，需同时调整 importmap（或改为本地打包）。

---

## 6. 关键限制（阅读源码前先知道）

1. **渲染端只支持 3 维**：`makeShapeInCRPs` 直接取 `VectorX` 前 3 个分量投影，4D 以上仅停留在数学层（见 [renderer.js](file:///workspace/docs/js/core/renderer.js#L69-L81)、[renderer.js](file:///workspace/docs/js/core/renderer.js#L212-L219)）。
2. **录屏入口被停用**：`main.js` 中 `setupRecorder(...)` 与 HTML 的 `#btn-start/#btn-stop` 都处于注释状态；但 `updateHint()` 仍每帧被调用。
3. **`setupUI` 与动态二级按钮的绑定是一次性的**：`nav.renderSubnav()` 切换分组时会重建按钮 DOM，`setupUI` 里绑定在旧按钮上的监听会丢失；模式切换实际依赖 `nav.js` 自己的 `onSelect → setMode` 链路（详见 [06-界面与视图](06-ui-and-views.md#9-已知交互细节与坑)）。
4. **数学层容错有限**：维度不匹配一律 `throw`；`MatrixX.invert()` 只支持 ≤ 4 维。
5. **测试是冒烟脚本**：`test/test.mjs` 只 `console.log` 结果，没有断言框架。

---

## 7. 下一步

- 想理解整体设计 → [02-整体架构](02-architecture.md)
- 想找某个函数 → [03-模块职责与依赖](03-modules-and-dependencies.md)
- 想改数学 → [04-数学内核](04-math-core.md)
- 想跑起来 → [07-运行与扩展](07-running-and-maintenance.md)
