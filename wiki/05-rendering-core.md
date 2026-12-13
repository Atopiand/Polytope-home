# 05 · 渲染核心

本文件覆盖 `js/core/` 的四个文件：场景环境、视图注册、几何渲染、录制/旋转。
它们共同构成“与具体展品无关”的引擎能力，任何新场景都可以直接复用。

---

## 1. `sceneSetup.js`：单视图环境

文件：[core/sceneSetup.js](file:///workspace/docs/js/core/sceneSetup.js)

### 1.1 环境内容

每次调用 `createViewEnvironment(frustum, aspect)` 会创建：

| 组成 | 实现 | 说明 |
| --- | --- | --- |
| 背景 | `makeGradientBackground(BLUE_1, PURPLE_1)` | 用 2×512 的 canvas 画线性渐变，转成 `THREE.CanvasTexture` 作为 `scene.background` |
| 灯光 | `addLightsToScene` | 环境光 0.5 + 半球光 + 主平行光 1.0 + 补光 0.7 + 轮廓光 0.3 |
| 相机 | `OrthographicCamera(-f·a, f·a, f, -f, 0.1, 1000)` | `frustum = 8`；初始位 `(8,8,12)`，看向原点 |
| WebGL 渲染器 | `WebGLRenderer({ antialias: true })` | `setPixelRatio(devicePixelRatio)`，绝对定位铺满，append 到 `#canvas-wrap` |
| 标签渲染器 | `CSS2DRenderer` | 同样铺满，`pointer-events: none`，避免挡住 OrbitControls |
| 坐标轴 | `makeAxis(scene, ['X','Y','Z'], 6.5)` | 三根圆柱 + 三个圆锥箭头 + 三个 `CSS2DObject` 标签 |

坐标轴细节：

- 圆柱半径 `0.04`，长度 `6`，颜色红/绿/蓝；
- 圆锥箭头长 `0.5`、底半径 `0.15`；
- 轴线与箭头通过 `quaternion.setFromUnitVectors((0,1,0), dir)` 对齐方向；
- 标签类名 `label axis`，由 [style.css](file:///workspace/docs/css/style.css#L149-L166) 渲染成黄色小胶囊。

### 1.2 中键聚焦 `initFocusControls(view, getIsRotating)`

每个视图调用一次，绑定该视图**自己的 canvas**。返回一个每帧调用的 `updateFocusAnimation()`。

```mermaid
sequenceDiagram
    participant User
    participant Canvas
    participant Focus as initFocusControls 闭包
    participant Camera
    participant Controls

    User->>Canvas: pointerdown (button === 1)
    Canvas->>Focus: 事件回调
    Focus->>Focus: 若 getIsRotating() 为真则忽略
    Focus->>Camera: setFromCamera(NDC)
    Focus->>Focus: 构造过 controls.target 且垂直视线的平面
    Focus->>Focus: ray.intersectPlane → hitPoint
    Focus->>Focus: offset = hitPoint − target
    Focus->>Focus: 记录 start/end（target 与 camera.position 同步平移）
    loop 每帧，最多 18 帧
        Focus->>Controls: target.lerpVectors(...)
        Focus->>Camera: position.lerpVectors(...)
        Focus->>Controls: update()
    end
```

要点：

- 只响应**中键**（`button === 1`），并阻止中键默认的自动滚动（`mousedown`/`auxclick` 都 `preventDefault`）；
- 平面法线取 `camera.getWorldDirection()`，所以点击处始终在“屏幕平面”上，交互直观；
- 缓动为 `1 - (1-k)³`（easeOutCubic），18 帧完成；
- 自动旋转期间直接跳过聚焦，避免两个相机控制源打架。

### 1.3 窗口自适应 `initWindowResize`

```js
window.addEventListener('resize', () => {
  aspect = innerWidth / innerHeight;
  for (cam of cameras) { cam.left/right/top/bottom = ...; cam.updateProjectionMatrix(); }
  for (r of renderers) r.setSize(innerWidth, innerHeight);
  for (lr of labelRenderers) lr.setSize(innerWidth, innerHeight);
});
```

因为使用正交相机，必须手动更新 frustum；透视相机则只需改 `aspect`。`main.js` 另有一个 `resize` 监听用于重新对齐左侧导航指示块。

---

## 2. `viewRegistry.js`：六视图装配

文件：[core/viewRegistry.js](file:///workspace/docs/js/core/viewRegistry.js)

```js
buildViews(frustum, aspect, getIsRotating) -> viewDefs
```

步骤：

1. 连续调用 6 次 `createViewEnvironment`；
2. 以 key 建立 `viewDefs`，每项含 `scene/camera/label/renderer/spawnedGroups: []`；
3. 为每项派生：
   - `controls = makeControls(camera, renderer.domElement)`；
   - `target = { scene, spawnedGroups }`（传给所有建造/渲染函数）；
   - `focus = initFocusControls({ renderer, camera, controls }, getIsRotating)`。

`makeControls` 的配置：

| 参数 | 值 | 效果 |
| --- | --- | --- |
| `enableDamping` | `true` | 惯性阻尼 |
| `dampingFactor` | `0.1` | 阻尼强度 |
| `target` | `(0,0,0)` | 初始注视原点 |
| `LEFT` | `ROTATE` | 左键旋转 |
| `MIDDLE` | `PAN` | 中键拖拽平移（中键**单击**仍是聚焦） |
| `RIGHT` | `PAN` | 右键平移（浏览器右键菜单已在 `main.js` 全局禁用） |

> 注意：`OrbitControls` 自身没有“中键单击”语义，聚焦是额外挂的 `pointerdown` 监听；两者共存，单击不会产生位移，因此不冲突。

---

## 3. `renderer.js`：偏序集 → Three.js

文件：[core/renderer.js](file:///workspace/docs/js/core/renderer.js)。这是全项目最核心的“翻译层”。

### 3.1 `make3DShapeFromPoset(poset, opts, target)`

**输入**

| 参数 | 说明 |
| --- | --- |
| `poset` | `{ vertexList, edgeList, faceList, cellList? }` |
| `opts.colormode` | `0`=单色/三元色；`1`=逐面颜色数组 |
| `opts.colours` | `colormode=0` 时可为单色或 `[face, edge, vertex]`；`colormode=1` 时为颜色数组 |
| `opts.showEdges` / `showVertices` | 默认都 `true` |
| `opts.name` | 写入 `group.name`，供 `deletes` 使用 |
| `target` | `{ scene, spawnedGroups }` |

**顶点格式兼容**（[L69-L81](file:///workspace/docs/js/core/renderer.js#L69-L81)）：

```js
v.isVectorX  → v.elements.slice(0, 3)
v.isVector3  → [v.x, v.y, v.z]
其他         → [v[0] || 0, v[1] || 0, v[2] || 0]
```

**生成内容**

| 元素 | 几何 | 材质/参数 |
| --- | --- | --- |
| 顶点 | 一个 `THREE.Points`（所有顶点共用 `BufferGeometry`） | `PointsMaterial({ size: 6, sizeAttenuation: false })`，屏幕像素大小恒定 |
| 棱 | **每条棱一个** `CylinderGeometry(0.02, 0.02, len, 8)` | `MeshStandardMaterial({ metalness: 0.3, roughness: 0.6 })`，用四元数从 `(0,1,0)` 转到棱方向 |
| 面 | **每个面一个** `BufferGeometry` | `MeshStandardMaterial({ flatShading: true, side: DoubleSide, transparent: true, opacity: 1 })` |

**面的构造细节**（[L123-L172](file:///workspace/docs/js/core/renderer.js#L123-L172)）：

1. 取面内前三个顶点算叉积法线 `n`；
2. 用法线与面心点积判断朝向：`n · center < 0` 则翻转，保证外法线；
3. **扇形三角剖分**：以 `f[0]` 为扇心，依次连 `(f[k], f[k+1])`；
4. 每个三角形再与 `n` 点积，若反向则交换顶点顺序，保证绕向一致（否则 `DoubleSide` 下光照会闪烁）；
5. 法线直接写入每个顶点（平面着色）。

**收尾**：`scene.add(group)`、`spawnedGroups.push(group)`、返回 `group`。

> 性能特征：棱与面都是独立 `Mesh`，没有合并 geometry / instancing。`{5,3}` 级别尚可，120-cell 全量会带来大量 draw call。顶点则用单个 `Points`，相对高效。

### 3.2 `makeShapeTransformed(source, scalar, rotator, translator, opts, target)`

旧法入口：

```js
const aff = affined(source);          // D⁻¹
const affinv = aff.clone().invert();  // D
const transformer = T · R · D⁻¹ · S · D;

newVertices = source[0].map(v => new Vector3(...v).applyMatrix4(transformer));
return make3DShapeFromPoset({ vertexList: newVertices, edgeList, faceList }, opts, target);
```

注意变量命名有点反直觉：`aff` 实际是 `D⁻¹`，`affinv` 才是 `D`；复合顺序对应“先在 VEF 系缩放，再回 XYZ 旋转平移”。

### 3.3 `makeShapeInCRPs(schlafli, rings, opts, target)`

```js
const wirePoset = buildWirePoset(schlafli, rings);
console.log(wirePoset);                 // 调试输出，生产环境建议移除
return make3DShapeFromPoset(wirePoset, opts, target);
```

这是新法唯一入口，目前只用于 `CRPs/*` 三个场景。

### 3.4 `deletes(name, target)`

- 从 `scene.children` 中筛出 `name` 匹配的对象；
- `scene.remove(g)`；
- 遍历释放 `geometry.dispose()` 与 `material.dispose()`（支持材质数组）；
- 从 `spawnedGroups` 中 `splice` 移除。

`120cells/C` 的回退动画依赖它按 `colorName[k] + i` 精准删除。

### 3.5 未接线/未导出的函数

| 函数 | 状态 | 说明 |
| --- | --- | --- |
| `showPoints(vertices, vertexColor, target)` | 未导出、未调用 | 用 `InstancedMesh` 画小球顶点的旧方案，被 `Points` 取代 |
| `clearSpawned(target)` | 未导出、未调用 | 清空所有 `spawnedGroups` 并释放资源，适合做“重置场景”按钮 |

---

## 4. `recorder.js`：自动旋转与 MP4 录制

文件：[core/recorder.js](file:///workspace/docs/js/core/recorder.js)

### 4.1 模块状态

```js
let mediaRecorder, recordedChunks;
let isRotating = false;
let vRotator, P_parallel, P_perp0;
let angle = 0, lastTime = 0;
const PERIOD = 19600;   // 一圈 19.6 秒
```

### 4.2 旋转轴的推导 `initRecordingRotation`

只在 `setupRecorder` 内调用一次：

```js
face = vecToElement(Doe, Doe[2][0]);              // 第一个面的面心方向（外法线）
edge = vecToElement(Doe, Doe[2][0].slice(0, 2));  // 该面第一条棱的中点
vRotator = normalize(face);                       // 旋转轴
camera.position = ((face * 3 + edge) / 4) * 10;   // 120cell-C 专属机位
camera.up = face;
controls.target = (0,0,0);
P_parallel = vRotator * (position · vRotator);    // 位置在轴上的投影
P_perp0 = position - P_parallel;                  // 位置垂直于轴的分量
```

### 4.3 每帧旋转 `updateRotation(cameraC, controlsC)`

- **未旋转**：把 `up` 复位为 `(0,1,0)`，恢复 `enableZoom/Rotate/Pan` 与 `enabled`；
- **旋转中**：
  1. 按 `dt` 累减角度：`angle -= 2π/PERIOD * dt`；
  2. `P_perp = P_perp0.applyAxisAngle(vRotator, angle)`；
  3. `camera.position = P_parallel + P_perp`；
  4. `camera.up = vRotator`，`lookAt(target)`；
  5. 锁死缩放（`zoom = 1`）并更新投影矩阵，禁用所有交互。

> 这是“相机绕固定轴公转 + 始终看向原点”的实现，注意 `up` 被设为旋转轴，因此画面不会翻滚。

### 4.4 录制 `setupRecorder(renderer, cameraC, controlsC)`

1. 初始化旋转参数；
2. `startCapture()`：
   - 检查 `video/mp4;codecs=avc1.42E01E` 是否受支持，不支持则 `alert`；
   - 开启旋转，`captureStream(30)` 抓 canvas 流；
   - `MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })`；
   - 每 1000ms 收一块数据；
3. `stopCapture()`：停止录制，`onstop` 中停止旋转、拼 `Blob`、自动下载 `120cell-<timestamp>.mp4`；
4. 绑定 `#btn-start` / `#btn-stop`。

### 4.5 当前接线状态

```js
// main.js
// const C = viewMap['120cells/C'];
// setupRecorder(C.renderer, C.camera, C.controls);
```

[index.html](file:///workspace/docs/index.html#L46-L51) 中 `#ui` 与两个按钮也被注释。因此：

- `setupRecorder` **不会执行** → `isRotating` 永远为 `false`；
- 但 `updateRotation` 仍每帧在 C 视图调用（`animate` 中的分支），执行的是“未旋转”分支：复位 `up`、恢复 controls；
- `updateHint()` 每帧调用，但由于 `dataset.state` 已是 `idle`，除首次外不会改 DOM。

### 4.6 `updateHint()`

根据 `isRotating` 切换底部提示栏：

- 旋转中：`● 相机自动旋转中 · 当前状态禁用交互`，加 `.recording` 类（红字红框）；
- 空闲：恢复 `innerHTML` 为操作说明（左键旋转/滚轮缩放/右键平移/中键聚焦）。

该说明字符串与 `index.html` 中的初始文案重复，修改时需同步两处。

---

## 5. 渲染关键参数速查

| 参数 | 值 | 位置 |
| --- | --- | --- |
| 正交视锥 `frustum` | `8` | `main.js` |
| 相机初始位置 | `(8, 8, 12)` | `sceneSetup.js` |
| 近/远裁剪面 | `0.1 / 1000` | `sceneSetup.js` |
| 焦点动画时长 | `18` 帧 | `sceneSetup.js` |
| 棱半径 | `0.02`，8 段 | `renderer.js` |
| 顶点像素大小 | `6`（不随距离衰减） | `renderer.js` |
| 面材质 | `DoubleSide + flatShading + transparent` | `renderer.js` |
| 自动旋转周期 | `19600 ms` | `recorder.js` |
| 录制码率 | `6 Mbps`，30 fps | `recorder.js` |
| 背景色 | `#7ec8D8 → #c9b8e0` 竖向渐变 | `sceneSetup.js` |

---

## 6. 修改渲染层的注意事项

1. **面顶点必须有序且共面**：`make3DShapeFromPoset` 假定 `faceList` 是闭合环（`buildWirePoset` 负责排序）。无序顶点会导致扇形三角剖分穿插。
2. **法线翻转依赖“面心朝外”**：如果模型不是以原点为中心，`n · center` 判据会失效。
3. **增删对象必须同步 `spawnedGroups`**：否则 `renderCIncremental` 的“场景是否为空”判断会出错，且 `clearSpawned` 会漏释放。
4. **`group.name` 是删除的唯一依据**：同一场景内不要重名（`sceneC` 用 `颜色+id`，F/V 用 `颜色+ids`，CRPs 固定 `bluePerfect` 但各视图独立，不冲突）。
5. **CSS2D 标签层不要加交互**：`pointer-events: none` 是刻意设置，否则会拦截 OrbitControls。
