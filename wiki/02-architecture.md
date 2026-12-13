# 02 · 整体架构

## 1. 分层视图

项目按“依赖只能向下”的方式分为四层，外加一个入口装配层：

```mermaid
flowchart TB
    subgraph L0["入口层（唯一知道全局状态的地方）"]
        MAIN["js/main.js"]
    end

    subgraph L1["交互层 ui/"]
        NAV["nav.js"]
        CTRL["controlsUI.js"]
    end

    subgraph L2["业务视图层 view/"]
        SC["sceneC.js"]
        SF["sceneF.js"]
        SV["sceneV.js"]
        SCR["sceneCRPs.js"]
    end

    subgraph L3["核心引擎层 core/"]
        VR["viewRegistry.js"]
        SS["sceneSetup.js"]
        RD["renderer.js"]
        RC["recorder.js"]
    end

    subgraph L4["数学层 math/"]
        TR["transform.js"]
        LIN["linear/vectorX.js<br/>linear/matrixX.js"]
        PG["polytope/geometry.js"]
        PS["polytope/symmetry.js"]
    end

    subgraph L5["数据层 data/"]
        CO["constants.js"]
        SH["shapes.js"]
    end

    MAIN --> L1
    MAIN --> L2
    MAIN --> L3
    L1 -. "仅 DOM，无 import" .-> DOM["index.html"]
    L2 --> RD
    L2 --> TR
    L2 --> CO
    L2 --> SH
    RD --> TR
    RD --> PS
    RD --> CO
    TR --> SH
    TR --> CO
    PS --> PG
    PS --> LIN
    PG --> LIN
    LIN --> CO
    SH --> CO
```

**架构约束（代码事实）**

| 约束 | 证据 |
| --- | --- |
| `data/` 不 import 任何项目模块，只被依赖 | `constants.js` 无 import；`shapes.js` 只 import 常量 |
| `math/` 不 import `core/`、`view/`、`ui/` | `transform.js`、`geometry.js`、`symmetry.js` 的 import 列表 |
| `view/` 不碰 DOM、不碰相机 | 四个 scene 文件只调用渲染/变换函数 |
| `core/` 不依赖具体场景 | `renderer.js` 只接收 `poset + opts + target` |
| 只有 `main.js` 持有全局 `currentMode` 与 DOM 显隐 | [main.js](file:///workspace/docs/js/main.js#L37-L209) |
| `ui/` 只做 DOM 事件与样式同步 | `nav.js`、`controlsUI.js` 无项目内 import |

> 例外：`core/recorder.js` 反向 import 了 `data/shapes.js`（为计算旋转轴）与 `math/transform.js`（`vecToElement`），属于“核心层使用下层”，仍在约束内。

---

## 2. 运行时对象模型

### 2.1 `viewMap`：唯一的视图登记表

`buildViews()` 返回一个以视图 key 为索引的对象，每个 value 的结构固定：

```js
{
  scene,          // THREE.Scene，渐变背景 + 灯光 + 坐标轴
  camera,         // THREE.OrthographicCamera
  renderer,       // THREE.WebGLRenderer（自带 canvas，已 append 到 #canvas-wrap）
  label,          // CSS2DRenderer（标签层，pointer-events: none）
  spawnedGroups,  // Array<THREE.Group>，本视图已生成对象，用于去重/清空
  controls,       // OrbitControls
  target: { scene, spawnedGroups },  // 传给渲染/建造函数的“落点”
  focus           // () => void，每帧调用的中键聚焦动画推进
}
```

装配代码在 [viewRegistry.js](file:///workspace/docs/js/core/viewRegistry.js#L35-L65)。

### 2.2 六个视图 key

| key | 二级导航标签 | 场景内容 | 场景文件 |
| --- | --- | --- | --- |
| `120cells/C` | 120cell-C | 120-cell 的“体心”视角：20 个白色底层 + 最多 45 个分层对象，分 5 层 | `view/sceneC.js` |
| `120cells/F` | 120cell-F | 以五边形 `Peg` 为对称源，16 个 Doe 副本 | `view/sceneF.js` |
| `120cells/V` | 120cell-V | 以四面体 `Tet` 为对称源，15 个 Doe 副本 | `view/sceneV.js` |
| `CRPs/3,3` | `{3, 3}` | 以 `{3,3}` 为对称群、`rings = ['x','o','x']` 自动生成 | `view/sceneCRPs.js` |
| `CRPs/4,3` | `{4, 3}` | 以 `{4,3}` 为对称群、`rings = ['o','x','x']` 自动生成 | `view/sceneCRPs.js` |
| `CRPs/5,3` | `{5, 3}` | 以 `{5,3}` 为对称群、`rings = ['x','o','o']` 自动生成 | `view/sceneCRPs.js` |

`others/empty` 不是真实视图：它没有 scene/camera，切过去时显示黑色占位层 `#placeholder`。

### 2.3 为什么“每个视图一套 renderer”

[createViewEnvironment](file:///workspace/docs/js/core/sceneSetup.js#L113-L145) 每次调用都会：

1. 新建 `Scene`、渐变背景、灯光、坐标轴；
2. 新建 `OrthographicCamera`（`frustum = 8`，宽高比修正）；
3. 新建 `WebGLRenderer` 和 `CSS2DRenderer`，各自 append 到 `#canvas-wrap`；
4. 默认全部叠加在 `position:absolute; inset:0`，切换时只显示当前视图的两个 canvas。

优点：场景之间完全隔离，切换不需要重建/迁移对象，代价是 6 份 WebGL 上下文与 canvas 常驻内存。

---

## 3. 两条建模流水线

项目有意保留“旧法”与“新法”并存，这是开发日志里明确记录的阶段状态。

### 3.1 旧法：Method of Sources（手写数据 + 矩阵拼装）

适用：`120cells/C|F|V` 三个艺术化场景。

```mermaid
flowchart LR
    A["Doe / Tet / Peg<br/>手写 V-E-F 表"] --> B["Scalar / Rotator / Translator<br/>生成 THREE.Matrix4"]
    B --> C["makeShapeTransformed<br/>A = T · R · D⁻¹ · S · D"]
    C --> D["顶点逐点变换"]
    D --> E["make3DShapeFromPoset"]
    E --> F["THREE.Group → scene"]
```

- `D` 是仿射（VEF）坐标系到直角（XYZ）坐标系的基变换矩阵，由 `affined(source)` 返回 `D⁻¹`（见 [transform.js](file:///workspace/docs/js/math/transform.js#L26-L35)）。
- 复合顺序在 [renderer.js](file:///workspace/docs/js/core/renderer.js#L189-L209)：`T * R * D⁻¹ * S * D`，即“先在仿射系内缩放，再回到直角系做旋转与平移”。
- 每个副本通过 `name`（`yellow3`、`green11` 等）登记，便于 `deletes(name)` 精确删除。

### 3.2 新法：Method of Posets（施莱夫利符号 → 自动生成）

适用：`CRPs/{3,3}`、`{4,3}`、`{5,3}`，也是数学内核的主要价值。

```mermaid
flowchart TB
    S["schlafli = [p, q, ...]<br/>rings = ['x','o','x',...]"] --> BV["getBasicVec<br/>基向量"]
    S --> RM["getReflectionMatrices<br/>M = I − 2vvᵀ"]
    S --> PL["buildPosetList<br/>各维度符号序列（组合结构）"]

    BV --> BP["buildPoset(schlafli)<br/>返回 builder(basicVec)"]
    RM --> BP
    PL --> BP

    BP --> CP["cleanPoset<br/>顶点按距离合并 + 高维按签名去重"]
    CP --> WP["buildWirePoset<br/>面顶点按棱邻接排序（闭合环）"]
    WP --> R["make3DShapeFromPoset<br/>点 / 圆柱棱 / 三角剖分面"]
```

各步骤细节见 [04-数学内核](04-math-core.md)：

| 步骤 | 输入 | 输出 | 关键点 |
| --- | --- | --- | --- |
| `getBasicVec` | schlafli + rings | `VectorX(n+1)` | 环序列 `x=1, o=0` 经法线矩阵的逆转置映射 |
| `getReflectionMatrices` | schlafli | `MatrixX[]`（n+1 个） | 镜面法线 → Householder 反射 |
| `getAxisCosine` / `getAxes` | schlafli | 仿射基向量 | 支持任意维，用递归 Gram 关系求角 |
| `buildPosetList` | schlafli | 各维“对称序列”字符串 | 递归 facet + 维度平移拼接 |
| `buildPoset` | schlafli | `basicVec → poset` 闭包 | 序列→矩阵乘积（带记忆化） |
| `cleanPoset` | 原始 poset | 去重 poset | 顶点 `distance < EPS`；高维用下标签名 |
| `buildWirePoset` | schlafli + rings | 面已排序的 poset | 沿棱行走把无序顶点集排成闭环 |

---

## 4. 视图切换状态机

全局只有一个状态变量 `currentMode`（[main.js](file:///workspace/docs/js/main.js#L44)），所有切换都走 `setMode(viewKey)`（[main.js](file:///workspace/docs/js/main.js#L110-L171)）。

```mermaid
stateDiagram-v2
    [*] --> CRPs33: 初始 currentMode = 'CRPs/3,3'
    CRPs33 --> CRPs43: 顶部二级导航
    CRPs43 --> CRPs53
    CRPs33 --> C: 左侧切到 120cells
    C --> F: 顶部二级导航
    F --> V
    V --> C
    C --> CRPs33: 左侧切回 CRPs
    CRPs33 --> Others: 左侧 others
    Others --> CRPs33: 切回
```

`setMode` 的固定动作序列：

| 阶段 | 动作 | 代码 |
| --- | --- | --- |
| 0 | 目标与当前相同 → 直接返回（幂等） | [L112](file:///workspace/docs/js/main.js#L112) |
| 1 | 若离开 `120cells/C` → `stopAct()` 停止建造循环 | [L117-L119](file:///workspace/docs/js/main.js#L117-L119) |
| 2 | 旧视图 `controls.enabled = false` 并 `update()` | [L120-L121](file:///workspace/docs/js/main.js#L120-L121) |
| 3 | 目标是 `others/empty` → 隐藏所有 canvas/滑块，显示 `#placeholder`，清空模式高亮，返回 | [L124-L137](file:///workspace/docs/js/main.js#L124-L137) |
| 4 | 否则显示 `#canvas-wrap`，隐藏占位层，`showOnly(key)` 只显示目标 renderer/label | [L139-L141](file:///workspace/docs/js/main.js#L139-L141) |
| 5 | 新视图 `controls.update()` 并启用（自动旋转期间 C 视图除外） | [L143-L149](file:///workspace/docs/js/main.js#L143-L149) |
| 6 | 进入 C：显示滑块；若场景为空，按 `sliderActive` 选择“动画建造”或“按滑块数量增量渲染” | [L152-L161](file:///workspace/docs/js/main.js#L152-L161) |
| 7 | 其他视图：隐藏滑块 | [L162-L165](file:///workspace/docs/js/main.js#L162-L165) |
| 8 | 更新 `currentMode` 与 C/F/V 按钮高亮 | [L167-L170](file:///workspace/docs/js/main.js#L167-L170) |

> 注意：C 视图的建造循环只在“从别处切入 C、场景为空且 `sliderActive === false`”时启动；而 `main.js` 初始化末尾把 `sliderActive` 置为 `true`，因此当前版本实际总是走 `renderCIncremental`（`startAct` 为保留能力）。把 C 切走会 `stopAct()`，但**已生成的 group 不会清空**，再切回来会保留断点状态。

### 初始化顺序（有依赖）

```mermaid
sequenceDiagram
    participant M as main.js
    participant V as viewRegistry
    participant N as nav.js
    participant U as controlsUI
    participant S as scene*

    M->>V: buildViews(frustum, aspect, getIsRotating)
    V-->>M: viewMap（6 套环境）
    M->>M: initWindowResize(...)
    M->>S: makeVScene / makeFScene / makeNewScene×3
    M->>M: setMode 相关闭包与 deps
    M->>N: initNav(setMode)
    N->>N: renderSubnav('CRPs')（创建 #btn-crp-* 按钮）
    M->>U: setupUI('C'|'F'|'V')（绑定已存在的按钮）
    M->>M: 初始显示 CRPs/3,3、禁用全部 controls 再启用当前
    M->>M: animate()
```

关键点：`initNav` 必须先于 `setupUI`，否则 `#btn-mode-c/f/v` 还不存在（这些按钮由 `renderSubnav` 动态创建）。

---

## 5. 渲染循环

[animate()](file:///workspace/docs/js/main.js#L214-L242) 是一个经典 `requestAnimationFrame` 循环，每帧只服务**当前视图**：

```mermaid
flowchart TD
    A["requestAnimationFrame(animate)"] --> B{"viewMap[currentMode] 存在?"}
    B -- 否（others） --> A
    B -- 是 --> C["解构 scene/camera/label/controls/renderer/focus"]
    C --> D{"currentMode === '120cells/C'?"}
    D -- 是 --> E["updateRotation()<br/>自动旋转时锁死交互"]
    E --> F["focus() 推进中键聚焦动画"]
    F --> G["非旋转且 controls 启用 → controls.update()"]
    D -- 否 --> H["focus()"]
    H --> I["controls.enabled → controls.update()"]
    G --> J["updateHint()"]
    I --> J
    J --> K["renderer.render(scene, camera)"]
    K --> L["label.render(scene, camera)"]
    L --> A
```

设计含义：

- **只渲染一个视图**，其余 canvas 即使存在也不消耗 GPU 帧；
- `focus()` 每个视图各有一个闭包，独立维护 18 帧缓动；
- `updateHint()` 每帧调用但内部用 `dataset.state` 做了幂等保护，不会反复改 DOM；
- 自动旋转期间 C 视图的 controls 被彻底禁用（`enableZoom/Rotate/Pan = false`, `enabled = false`），避免与脚本控制相机冲突。

---

## 6. 场景对象的生命周期

| 阶段 | 行为 | 位置 |
| --- | --- | --- |
| 创建 | `make3DShapeFromPoset` 生成一个 `THREE.Group`，`scene.add` 并 `spawnedGroups.push` | [renderer.js](file:///workspace/docs/js/core/renderer.js#L174-L176) |
| 精确删除 | `deletes(name, target)` 按 `group.name` 找到并移除，遍历释放 geometry/material | [renderer.js](file:///workspace/docs/js/core/renderer.js#L224-L243) |
| 全量清空 | `clearSpawned(target)` 清空 `spawnedGroups` 并释放资源（未导出，当前无调用方） | [renderer.js](file:///workspace/docs/js/core/renderer.js#L248-L262) |
| 增量更新 | `renderCIncremental(n)` 依据 `shownCountC` 与 `showList` 差值增删 | [sceneC.js](file:///workspace/docs/js/view/sceneC.js#L178-L204) |

`spawnedGroups` 同时承担两个职责：判断“场景是否为空”（决定是否重新铺底）与去重/清理的句柄集合。它**不包含坐标轴和灯光**，因此清理不会破坏环境。

---

## 7. 一条典型的完整调用链（CRPs）

以初始视图 `CRPs/3,3` 为例：

1. [main.js L75](file:///workspace/docs/js/main.js#L75) `makeNewScene([3,3], ['x','o','x'], viewMap['CRPs/3,3'].target)`
2. [sceneCRPs.js L11](file:///workspace/docs/js/view/sceneCRPs.js#L11) 调用 `makeShapeInCRPs`，样式为蓝色、只显示棱
3. [renderer.js L215](file:///workspace/docs/js/core/renderer.js#L215) `buildWirePoset([3,3], ['x','o','x'])`
4. [symmetry.js L293](file:///workspace/docs/js/math/polytope/symmetry.js#L293)
   - `getBasicVec` → 基向量
   - `buildPoset([3,3])` → `posetBuilder`
   - `cleanPoset(builder(basicVec))` → 去重
   - 面顶点排序 → 返回 `{ vertexList, edgeList, faceList, cellList }`
5. [renderer.js L45](file:///workspace/docs/js/core/renderer.js#L45) 把 `VectorX` 顶点转成 `[x,y,z]`，生成 Points、圆柱棱、三角剖分面
6. `scene.add(group)`，`spawnedGroups.push(group)`
7. `animate()` 每帧 `renderer.render(scene, camera)` + `label.render(...)`

---

## 8. 架构优点与代价

**优点**

- 分层清晰，数学代码可以脱离浏览器在 Node 中运行（`test/test.mjs` 即验证这一点）；
- 视图隔离彻底，新增实验只需“加一个环境 + 加一个 scene 文件 + 注册二级导航”；
- 无构建链，部署成本极低（GitHub Pages 直接托管 `docs/`）。

**代价**

- 全局状态集中在 `main.js`，视图/控件/场景之间存在隐式时序依赖；
- 6 个 WebGL 上下文常驻，移动端可能触及上下文数量上限；
- 新旧两套建模方法并存，数据表达不统一（数组 vs `VectorX` vs `Vector3`），渲染层不得不做三种格式兼容；
- 录屏、`clearSpawned`、`showPoints` 等能力处于“已实现未接线”状态，阅读时容易误判为死代码。
