# 03 · 模块职责与依赖

本文是“按文件查”的索引：每个文件负责什么、对外暴露什么、被谁使用。
更深入的算法说明见 [04-数学内核](04-math-core.md) 与 [05-渲染核心](05-rendering-core.md)。

---

## 1. 模块总表

### 1.1 入口与页面

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [index.html](file:///workspace/docs/index.html) | 页面骨架；定义 `#sidenav`、`#subnav`、`#canvas-wrap`、`#placeholder`、`#sliderC`、`#hint`；配置 Three.js importmap；加载 `js/main.js` | — |
| [css/style.css](file:///workspace/docs/css/style.css) | 全部视觉样式：布局、导航指示块、按钮、滑块、CSS2D 标签、提示栏 | — |
| [main.js](file:///workspace/docs/js/main.js) | 应用装配、全局状态 `currentMode`、`setMode` 状态机、`animate` 渲染循环 | 无（副作用入口） |

### 1.2 数据层 `js/data/`

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [constants.js](file:///workspace/docs/js/data/constants.js) | 调色板、`lightenColor`、黄金比与根号常量、ANSI 颜色 | `WHITE`、`colorSet1`、`lightenColor`、`RED/GREEN/BLUE/RESET`、`PHI/PH2/SQ5/SQ1P2/SQ3/SQ2/SQ8` |
| [shapes.js](file:///workspace/docs/js/data/shapes.js) | 手写多面体 `[vertexList, edgeList, faceList]` | `Doe`、`Tet`、`Peg` |

### 1.3 数学层 `js/math/`

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [linear/vectorX.js](file:///workspace/docs/js/math/linear/vectorX.js) | N 维向量（1–10 维），基于 `Float64Array` | `EPS`、`VectorX`、`isVector`、`getVectorDimension` |
| [linear/matrixX.js](file:///workspace/docs/js/math/linear/matrixX.js) | N 维方阵（1–10 维），**列优先**存储，含行列式与求逆 | `MatrixX`、`isMatrix`、`getMatrixDimension` |
| [transform.js](file:///workspace/docs/js/math/transform.js) | 旧法变换：缩放/旋转/平移矩阵、仿射坐标系、VEF 方向工具 | `affined`、`Scalar`、`Rotator`、`Translator`、`vecToElement` |
| [polytope/geometry.js](file:///workspace/docs/js/math/polytope/geometry.js) | 二胞角余弦、仿射基、镜面法线、反射矩阵、基向量、浮点钳制 | `dimensionSymbols`、`dimensionElements`、`clamp`、`getReflectionMatrices`、`getBasicVec` |
| [polytope/symmetry.js](file:///workspace/docs/js/math/polytope/symmetry.js) | 对称序列枚举、偏序集构建、去重、面顶点排序 | `buildWirePoset` |

### 1.4 核心层 `js/core/`

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [sceneSetup.js](file:///workspace/docs/js/core/sceneSetup.js) | 创建单视图环境（场景/正交相机/renderer/标签/灯光/坐标轴）、中键聚焦、窗口自适应 | `createViewEnvironment`、`initFocusControls`、`initWindowResize` |
| [viewRegistry.js](file:///workspace/docs/js/core/viewRegistry.js) | 批量创建 6 个视图环境，并派生 `controls/target/focus` | `buildViews` |
| [renderer.js](file:///workspace/docs/js/core/renderer.js) | 偏序集 → Three.js 网格；旧法矩阵渲染；CRPs 渲染；按名删除 | `makeShapeTransformed`、`makeShapeInCRPs`、`deletes` |
| [recorder.js](file:///workspace/docs/js/core/recorder.js) | 相机自动旋转状态、MP4 录制、底部提示栏同步 | `updateRotation`、`getIsRotating`、`updateHint` |

### 1.5 交互层 `js/ui/`

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [nav.js](file:///workspace/docs/js/ui/nav.js) | 一级导航（指示块滑动）与二级导航（动态渲染） | `initNav`、`getViewKey`、`realignIndicator` |
| [controlsUI.js](file:///workspace/docs/js/ui/controlsUI.js) | C/F/V 模式按钮、C 滑块与 ±1 按钮、模式高亮同步 | `syncModeButtons`、`setupUI` |

### 1.6 视图层 `js/view/`

| 文件 | 职责 | 对外导出 |
| --- | --- | --- |
| [sceneC.js](file:///workspace/docs/js/view/sceneC.js) | 120-cell-C：5 层 `makeDoe`、建造/回退动画、增量渲染、循环令牌 | `renderCIncremental`、`startAct`、`stopAct` |
| [sceneF.js](file:///workspace/docs/js/view/sceneF.js) | 120-cell-F：以 `Peg` 为对称源的 4 层构造 | `makeFScene` |
| [sceneV.js](file:///workspace/docs/js/view/sceneV.js) | 120-cell-V：以 `Tet` 为对称源的 4 层构造 | `makeVScene` |
| [sceneCRPs.js](file:///workspace/docs/js/view/sceneCRPs.js) | CRPs 场景封装（固定蓝色样式） | `makeNewScene` |

### 1.7 测试与部署

| 文件 | 职责 |
| --- | --- |
| [test/test.mjs](file:///workspace/docs/test/test.mjs) | Node 冒烟脚本：构建 `{4,3}` 的 wire poset 并打印 |
| [package.json](file:///workspace/docs/package.json) | `"type": "module"`，声明 `three` 依赖（仅 Node 测试解析用） |
| [CNAME](file:///workspace/docs/CNAME) | 自定义域名 `ndpolytopia.dpdns.org` |

---

## 2. 依赖关系

### 2.1 依赖图（文件级）

```mermaid
flowchart BT
    subgraph DATA["data"]
        CO["constants.js"]
        SH["shapes.js"]
    end
    subgraph MATH["math"]
        VX["linear/vectorX.js"]
        MX["linear/matrixX.js"]
        GEO["polytope/geometry.js"]
        SYM["polytope/symmetry.js"]
        TR["transform.js"]
    end
    subgraph CORE["core"]
        REN["renderer.js"]
        SS["sceneSetup.js"]
        VR["viewRegistry.js"]
        REC["recorder.js"]
    end
    subgraph VIEW["view"]
        C["sceneC.js"]
        F["sceneF.js"]
        V["sceneV.js"]
        R["sceneCRPs.js"]
    end
    subgraph UI["ui"]
        NAV["nav.js"]
        CTL["controlsUI.js"]
    end
    MAIN["main.js"]
    TEST["test/test.mjs"]

    SH --> CO
    VX --> CO
    MX --> VX
    MX --> CO
    GEO --> VX
    GEO --> MX
    GEO --> CO
    SYM --> GEO
    SYM --> VX
    SYM --> MX
    SYM --> CO
    TR --> CO
    TR --> SH
    REN --> CO
    REN --> TR
    REN --> SYM
    SS --> THREE["three / addons"]
    VR --> SS
    REC --> TR
    REC --> SH
    C --> REN
    C --> TR
    C --> CO
    C --> SH
    F --> REN
    F --> TR
    F --> CO
    F --> SH
    V --> REN
    V --> TR
    V --> CO
    V --> SH
    R --> REN
    R --> CO
    MAIN --> VR
    MAIN --> SS
    MAIN --> REC
    MAIN --> NAV
    MAIN --> CTL
    MAIN --> C
    MAIN --> F
    MAIN --> V
    MAIN --> R
    TEST --> SYM
    TEST --> REN
    TEST --> CO
```

### 2.2 依赖矩阵

行 = 使用方，列 = 被使用方。`✓` 表示存在 `import`。

| ↓ 使用 / → 被使用 | three | constants | shapes | vectorX | matrixX | geometry | symmetry | transform | renderer | sceneSetup | viewRegistry | recorder | nav | controlsUI | scene* |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `main.js` | ✓ | | | | | | | | | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `core/viewRegistry.js` | ✓ | | | | | | | | | ✓ | | | | | |
| `core/sceneSetup.js` | ✓ | | | | | | | | | | | | | | |
| `core/renderer.js` | ✓ | ✓ | | | | | | ✓ | | | | | | | |
| `core/recorder.js` | ✓ | | ✓ | | | | | ✓ | | | | | | | |
| `math/transform.js` | ✓ | ✓ | ✓ | | | | | | | | | | | | |
| `math/polytope/geometry.js` | | ✓ | | ✓ | ✓ | | | | | | | | | | |
| `math/polytope/symmetry.js` | | ✓ | | ✓ | ✓ | ✓ | | | | | | | | | |
| `math/linear/matrixX.js` | | ✓ | | ✓ | | | | | | | | | | | |
| `math/linear/vectorX.js` | | ✓ | | | | | | | | | | | | | |
| `data/shapes.js` | | ✓ | | | | | | | | | | | | | |
| `view/sceneC.js` | | ✓ | ✓ | | | | | | ✓ | | | | | | |
| `view/sceneF.js` | | ✓ | ✓ | | | | | | ✓ | | | | | | |
| `view/sceneV.js` | | ✓ | ✓ | | | | | | ✓ | | | | | | |
| `view/sceneCRPs.js` | | ✓ | | | | | | | ✓ | | | | | | |
| `ui/nav.js` | | | | | | | | | | | | | | | |
| `ui/controlsUI.js` | | | | | | | | | | | | | | | |
| `test/test.mjs` | | ✓ | | | | | | | ✓ | | | | | | |

> `three` 列包含 `three` 与 `three/addons/*`。`ui/*` 两文件零 import，只操作 DOM。

### 2.3 依赖特征

1. **无环**：所有箭头从 view/main 指向 data，数学层从不反向依赖渲染层。这是 261115 重构（把 `polytopeGeometry/polytopeSymmetry` 移入 `math/` 并去掉 `THREE.Vector3`）的直接成果。
2. **`main.js` 是唯一“集线器”**：它 import 了 9 个项目模块，其余文件最多 4 个。
3. **`renderer.js` 是唯一的格式适配层**：它同时消费旧法（`source + Matrix4`）与新法（`poset + VectorX`），并兼容 `Vector3/数组`，因此成为最“重”的核心文件。
4. **`data/shapes.js` 被 core 反向使用**：`recorder.js` 需要 Doe 的面法线来计算旋转轴，属于特殊情况，不构成循环。
5. **测试覆盖窄**：只覆盖 `buildWirePoset`，且依赖 `renderer.js` 间接引入 `three`（Node 下需先 `npm install`）。

---

## 3. 公开 API 速查

### 3.1 `data` 层

```js
// constants.js
lightenColor(c, t = 0.3) -> number   // 按比例向白色插值
colorSet1 = [YELLOW_1, GREEN_1, BLUE_1, PURPLE_1, WHITE]
PHI = (1 + √5) / 2, PH2 = PHI², SQ5, SQ1P2, SQ3, SQ2, SQ8

// shapes.js
Doe = [DoeVertexList, DoeEdgeList, DoeFaceList]  // 20 V / 30 E / 12 五边形 F
Tet = [TetVertexList, TetEdgeList, TetFaceList]  // 4 V / 6 E / 4 三角形 F
Peg = [PegVertexList, PegEdgeList, PegFaceList]  // 5 V / 5 E / 2 F（正五边形，双面）
```

### 3.2 `math` 层

```js
new VectorX(n, elements?)        // n ∈ [1,10]；elements 可为数组
  .set(...values) .clone() .length() .distance(v) .normalize()
  .dot(v) .add(v) .sub(v) .applyMatrix(mat) .toArray()

new MatrixX(n, elements?)        // 列优先；elements 长度 n*n
  .set(...n*n | ...n 个 VectorX) .clone() .toVectors()
  .transpose() .add(m) .sub(m) .multiply(number|MatrixX)
  .det() .invert()               // invert 仅 n ≤ 4
MatrixX.identity(n)
MatrixX.outer(a, b)              // 外积 a bᵀ

affined(source) -> THREE.Matrix4            // 返回 D⁻¹
Scalar(aSource, mode='identity', k=1) -> Matrix4
Rotator(aSource, bSource, aMode='identity', bMode=[,], ...ids) -> Matrix4
Translator(aSource, bSource, aMode='', bMode='identity', k=1, id) -> Matrix4
vecToElement(source, sets) -> THREE.Vector3

clamp(data) -> data                          // 就地钳制 ±1/0 附近的浮点误差
getReflectionMatrices(schlafli) -> MatrixX[]
getBasicVec(schlafli, rings) -> VectorX
buildWirePoset(schlafli, rings) -> poset
```

### 3.3 `core` 层

```js
createViewEnvironment(frustum, aspect) -> { scene, camera, renderer, labelRenderer, domElement }
initFocusControls({ renderer, camera, controls }, getIsRotating) -> updateFocusAnimation()
initWindowResize(frustum, cameras, renderers, labelRenderers) -> void

buildViews(frustum, aspect, getIsRotating) -> viewDefs

make3DShapeFromPoset(poset, opts, target) -> THREE.Group   // 内部函数
makeShapeTransformed(source, scalar, rotator, translator, opts, target) -> Group
makeShapeInCRPs(schlafli, rings, opts, target) -> Group
deletes(name, target) -> 0

updateRotation(cameraC, controlsC) -> void
getIsRotating() -> boolean
updateHint() -> void
```

### 3.4 `ui` / `view` 层

```js
initNav(selectCallback) -> void        // callback(viewKey)
getViewKey() -> string
realignIndicator() -> void

syncModeButtons('C'|'F'|'V'|'') -> void
setupUI('C'|'F'|'V', deps, target) -> syncModeButtons

renderCIncremental(n, target) -> void
startAct(sleep, target) -> void
stopAct() -> void
makeFScene(target) -> void
makeVScene(target) -> void
makeNewScene(schlafli, rings, target) -> Group
```

---

## 4. 模块边界与修改建议

| 想做的事 | 应改哪里 | 不应改哪里 |
| --- | --- | --- |
| 新增一个 CRP（如 `{3,4}`） | `nav.js` 的 `subOptions`、`viewRegistry.js` 增加环境、`main.js` 调用 `makeNewScene` | `symmetry.js`（理论上已通用） |
| 改变 120-cell-C 的分层数量/顺序 | `sceneC.js` 的 `startList/showList`、`makeDoe` 分支 | `renderer.js` |
| 改渲染材质/线宽 | `renderer.js` 的 `make3DShapeFromPoset` | `math/*` |
| 新增交互（键盘、按钮） | `ui/controlsUI.js` + `index.html` + `main.js` 回调 | `scene*` |
| 支持 4D 真正投影 | `renderer.js`（当前只取前 3 分量）+ 新增投影变换 | `geometry.js`（已输出 n+1 维） |
| 调整相机/光照/坐标轴 | `core/sceneSetup.js` | `main.js`（只负责尺寸） |
| 数学调试 | 直接在 `test/test.mjs` 中 import 数学模块打印 | 浏览器控制台（模块不挂 window） |
