# 07 · 运行与扩展

本文件说明如何把项目跑起来、如何测试、如何部署，以及维护/扩展时的路线与注意事项。

---

## 1. 运行环境

| 项 | 要求 | 原因 |
| --- | --- | --- |
| 浏览器 | Chrome / Edge 117+（推荐） | `importmap`、`MediaRecorder(mp4)`、WebGL2 |
| 网络 | 可访问 `unpkg.com` | Three.js 0.160.0 从 CDN 加载 |
| 本地服务器 | 任意静态服务器 | ES Modules 在 `file://` 下会被 CORS 拦截 |
| Node（仅测试） | ≥ 18（实测 v24 可用） | 运行 `test/test.mjs` |
| 无需构建 | 无 webpack/vite | 源码即产物 |

---

## 2. 本地运行

### 2.1 最简方式

```bash
cd /workspace/docs
python3 -m http.server 8080
```

浏览器打开 <http://localhost:8080>。

> **必须把 `docs/` 作为站点根目录**，因为 `index.html` 用相对路径引用 `./css/style.css` 与 `./js/main.js`，且 `CNAME` 也位于该目录。若在仓库根目录启动服务器，访问地址应为 `http://localhost:8080/docs/`。

### 2.2 其他静态服务器

```bash
# Node 生态
npx serve docs -l 8080

# Python 3.7+
python3 -m http.server 8080 --directory docs

# VS Code
# 安装 Live Server 插件 → 右键 docs/index.html → Open with Live Server
```

### 2.3 验证是否正常

1. 左侧出现 `120cells / CRPs / others` 三个按钮，`CRPs` 高亮；
2. 顶部出现 `{3, 3} {4, 3} {5, 3}` 三个按钮；
3. 画面中央出现坐标轴与一个蓝色线框多面体；
4. 左键拖拽旋转、滚轮缩放、中键单击平滑聚焦；
5. 打开 DevTools Console，看不到红色报错（`makeShapeInCRPs` 会打印一次 poset，属于正常调试输出）。

---

## 3. 依赖与测试

### 3.1 浏览器端

无需安装。`index.html` 的 importmap 已经声明：

```json
{
  "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
  "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
}
```

### 3.2 Node 端（数学冒烟测试）

```bash
cd /workspace/docs
npm install          # 安装 package.json 中声明的 three
node test/test.mjs
```

为什么需要 `npm install`：`test.mjs` 除了 import 数学模块，还 import 了 `core/renderer.js`，而后者 `import * as THREE from 'three'`。Node 没有 importmap，只能从 `node_modules` 解析。**未安装时会报 `ERR_MODULE_NOT_FOUND: Cannot find package 'three'`**（已实测）。

测试脚本当前只做一件事：

```js
const schlafli = [4, 3];
const rings = ['x', 'o', 'x'];
const wirePoset = buildWirePoset(schlafli, rings);
console.log(wirePoset);
```

输出是完整的 `{ vertexList, edgeList, faceList, cellList }`。脚本没有断言，属于“人眼看结果”的调试工具。文件中还保留了若干被注释的中间步骤（`getAxes`、`buildPosetList`、`cleanPoset`），可逐段取消注释做分层验证。

> 注意：`package.json` 声明 `three: ^0.187.0`，与浏览器端的 0.160.0 不一致。测试只用到 `Vector3/Matrix4/Group/Points` 等稳定 API，通常不受影响；若要绝对一致，可把版本改为 `0.160.0`。

### 3.3 建议的验证清单（改数学后）

| 检查 | 方法 |
| --- | --- |
| 基向量维度是否为 `n+1` | 打印 `getBasicVec(s, rings).n` |
| 反射矩阵是否正交 | `M · Mᵀ ≈ I`（可用 `MatrixX.multiply` 验证） |
| 顶点数是否符合预期 | `{3,3}`/`{4,3}`/`{5,3}` 的顶点数 |
| 面是否闭合 | `buildWirePoset` 不抛“面闭合失败” |
| 场景是否可见 | 切换到对应 CRPs 视图 |

---

## 4. 部署

### 4.1 GitHub Pages

项目本身就是“可部署目录”结构：

1. 仓库设置 → Pages → Source 选择 `main` 分支的 `/docs` 目录；
2. `docs/CNAME` 已写入 `ndpolytopia.dpdns.org`，Pages 会自动绑定该自定义域名；
3. 域名侧需配置 CNAME 指向 `<username>.github.io`（DigitalPlat 注册，见开发日志 261129）。

因为无构建步骤，**推送即发布**。

### 4.2 Netlify（历史方案）

开发日志 261002 提到作者注册了 Netlify。若使用 Netlify：

- Publish directory：`docs`
- Build command：留空
- 无需环境变量

### 4.3 部署注意事项

| 事项 | 说明 |
| --- | --- |
| CDN 依赖 | `unpkg.com` 不可达时页面白屏；国内网络可考虑换 CDN 或本地化 `three` |
| MIME 类型 | 静态服务器需把 `.js` 以 `text/javascript` 返回（python/nginx 默认正确） |
| 缓存 | 无 hash 文件名，更新后可能需要强刷（Cmd/Ctrl+Shift+R） |
| 路径大小写 | Linux 服务器区分大小写，import 路径需与实际文件名完全一致 |
| 自定义域名 | 修改 `CNAME` 后需在 DNS 添加对应记录，HTTPS 由 Pages 自动签发 |

---

## 5. 常见问题排查

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 页面全黑/只有 UI | `file://` 打开、CDN 被墙、importmap 不支持 | 用 HTTP 服务器 + Chrome 117+；检查 Network 中 three 是否 200 |
| Console 报 `Failed to resolve module specifier "three"` | importmap 未生效或写错 | 确认 `<script type="importmap">` 在模块脚本之前 |
| 只显示坐标轴，没有多面体 | `getBasicVec` 抛错、`rings` 长度不对、面闭合失败 | 看 Console 第一条红色错误；用 `test/test.mjs` 复现 |
| 画面有但无法交互 | 当前视图 `controls.enabled = false`、或 `isRotating` 为真 | 切走再切回；检查是否误启用了录制 |
| 切到 `others` 后一片黑 | 这是设计行为（占位层） | 切回 `CRPs` 或 `120cells` |
| 标签文字挡住鼠标 | 不应发生（`pointer-events: none`） | 若改过 CSS，恢复该属性 |
| `node test/test.mjs` 报找不到 three | 没执行 `npm install` | 先安装依赖 |
| 移动端 WebGL 上下文丢失 | 6 个 renderer 常驻 | 减少视图数量或改为按需创建 |
| 拖动滑块卡顿 | 一次生成/删除大量 Mesh | 已是 rAF 合并；进一步可合并 geometry |

---

## 6. 扩展路线与注意事项

### 6.1 新增一个 CRPs 视图（例如 `{3,4}`）

需要改 3 处，数学层无需改动（3D 范围内）：

1. **[nav.js](file:///workspace/docs/js/ui/nav.js#L10-L22)** 的 `subOptions.CRPs` 增加：

   ```js
   { key: 'CRPs/3,4', label: '{3, 4}', id: 'btn-crp-34' }
   ```

2. **[viewRegistry.js](file:///workspace/docs/js/core/viewRegistry.js#L35-L65)** 增加一套环境：

   ```js
   const envCRP34 = createViewEnvironment(frustum, aspect);
   // viewDefs 中登记 'CRPs/3,4'
   ```

3. **[main.js](file:///workspace/docs/js/main.js#L75-L77)** 调用：

   ```js
   makeNewScene([3, 4], ['x', 'o', 'o'], viewMap['CRPs/3,4'].target);
   ```

> 更优雅的做法是把“视图 key → 环境”的创建改为循环/配置驱动，避免 6 段重复代码。

### 6.2 新增一个自定义场景

1. 在 `js/view/` 新建 `sceneX.js`，导出 `makeXScene(target)`；
2. 在 `viewRegistry` 增加环境；
3. 在 `nav.js` 增加一级/二级入口；
4. 在 `main.js` 调用并处理 `setMode` 中的特殊逻辑（是否需要滑块/动画）。

约定：

- 场景函数只接收 `target = { scene, spawnedGroups }`，不碰 DOM、相机、控制器；
- 每个 `group.name` 在本场景内唯一；
- 新增对象必须经 `make3DShapeFromPoset` 或 `makeShapeTransformed`，以便自动登记到 `spawnedGroups`。

### 6.3 新增手写形状

1. 在 [shapes.js](file:///workspace/docs/js/data/shapes.js) 定义 `[V, E, F]` 三元组；
2. 顶点建议以原点为中心，面顶点按环顺序（逆时针）书写；
3. 面至少 3 个顶点，棱下标不得越界；
4. 若要用 `Scalar` 的 `face/edge/vertex` 模式，形状需有完整的面/棱/顶点关系；
5. `triconvergency` / `biconvergency` 模式内部硬编码了 `Doe` 的尺寸，新形状需另写公式。

### 6.4 真正支持 4D / 高维

当前 4D 只能生成组合结构，卡在两处：

1. **`MatrixX.invert()` 只支持 ≤ 4 维**，而 `getNormalVecs` / `getBasicVec` 对 4D 需要 5×5 求逆；
2. **渲染层只取前 3 个分量**，没有投影。

建议实现顺序：

| 步骤 | 改动 | 验证 |
| --- | --- | --- |
| 1 | 用高斯-约旦消元重写 `MatrixX.invert()`，支持任意 n ≤ 10 | `M · M⁻¹ ≈ I` |
| 2 | 用 `test.mjs` 生成 `{3,3,3}` 的 5D 顶点并检查数量 | 与已知 5-cell/8-cell/16-cell/24-cell 数据对比 |
| 3 | 增加投影函数（透视或球极），把 `VectorX(n+1)` 投到 3D | 视觉上应看到 4D 正多胞形的“套娃”结构 |
| 4 | 可选：4D 旋转矩阵与交互 | 拖动时高维分量变化 |

> 注意：`getAxisCosine`、`getAxes`、`getReflectionMatrices` 本身已按任意维书写，主要缺口就是求逆与投影。

### 6.5 性能优化

| 问题 | 现状 | 优化方向 |
| --- | --- | --- |
| 每条棱一个 `Mesh` | `CylinderGeometry` 独立 draw call | 用 `InstancedMesh` 或 `BufferGeometryUtils.mergeGeometries` |
| 每个面一个 `Mesh` | 独立材质/几何 | 合并同色面；用顶点色替代逐面材质 |
| 6 个 renderer 常驻 | 6 个 WebGL 上下文 + 6 张全屏 canvas | 懒创建/销毁，或共享 renderer + `scene` 切换 |
| 顶点去重 O(N²) | `cleanPoset` 线性扫描 | 空间哈希 / 量化坐标做 key |
| 对称序列去重 O(N²) | `makeSymmetrySequence` 线性扫 | 同上，量化后 `Map` |

### 6.6 恢复录屏功能

1. 取消 [index.html L46-L51](file:///workspace/docs/index.html#L46-L51) 的注释，恢复 `#ui`、`#btn-start`、`#btn-stop`；
2. 取消 [main.js L79-L81](file:///workspace/docs/js/main.js#L79-L81) 的注释；
3. 确认浏览器支持 `video/mp4;codecs=avc1.42E01E`（Chrome 117+ / Safari 17+）；
4. 录制会自动开启“绕 Doe 面法线公转”，并在停止时下载文件。

### 6.7 代码质量清单

| 项 | 位置 | 建议 |
| --- | --- | --- |
| 调试输出 | [renderer.js L217](file:///workspace/docs/js/core/renderer.js#L217) `console.log(wirePoset)` | 生产环境移除或加开关 |
| 未使用常量 | `renderer.js` 顶部 `DEG/RED/GREEN/BLUE/RESET` | 删除 |
| 未使用导入 | 各 scene 解构出的颜色部分未用 | 按需保留 |
| 重复文案 | `index.html` 的 `#hint` 与 `recorder.js` 的 `updateHint` | 抽成常量 |
| 重复环境创建 | `viewRegistry` 6 段手写 | 配置数组 + 循环 |
| 未接线能力 | `setupRecorder`、`clearSpawned`、`showPoints` | 要么接线，要么在注释中标注“预留” |
| 测试 | `test/test.mjs` 无断言 | 引入 `node:assert` 或 `vitest`，至少校验顶点/棱/面数量 |

> 当前仓库没有 ESLint/Prettier 配置。若要长期维护，建议加最小化的 ESLint（`no-unused-vars`、`no-undef`）即可捕获上面多数问题。

### 6.8 提交与版本约定

从 [开发日志](file:///workspace/开发日志.md) 与 git 记录看：

- 提交信息以日期开头（`261213: 更新v1.0.0, 重构了 symmetry.js 核心函数`）；
- 开发日志按 `v0.0.x` 分节，每节记录“归档/重构/新增”；
- 页面版本号写在 [index.html](file:///workspace/docs/index.html#L1-L6) 头部注释与 README 里程碑中。

改动时建议同步更新：`开发日志.md` → 版本号注释 → `README.md` 的 To-do 勾选。

---

## 7. 维护速查

| 我想… | 先看 | 改这里 |
| --- | --- | --- |
| 调整页面样式 | [style.css](file:///workspace/docs/css/style.css) | 直接改 CSS；DOM 结构在 `index.html` |
| 加一个按钮 | [index.html](file:///workspace/docs/index.html) + [controlsUI.js](file:///workspace/docs/js/ui/controlsUI.js) | HTML 加节点 → `setupUI` 绑定 → `deps` 注入能力 |
| 改 120cell-C 的分层 | [sceneC.js](file:///workspace/docs/js/view/sceneC.js) | `startList` / `showList` / `makeDoe` |
| 改配色 | [constants.js](file:///workspace/docs/js/data/constants.js) | `colorSet1`、`lightenColor` |
| 改相机/光照/坐标轴 | [sceneSetup.js](file:///workspace/docs/js/core/sceneSetup.js) | `createViewEnvironment`、`addLightsToScene`、`makeAxis` |
| 改渲染材质/精度 | [renderer.js](file:///workspace/docs/js/core/renderer.js) | `make3DShapeFromPoset` |
| 改对称群算法 | [geometry.js](file:///workspace/docs/js/math/polytope/geometry.js) / [symmetry.js](file:///workspace/docs/js/math/polytope/symmetry.js) | 先用 `test.mjs` 验证再上页面 |
| 查某函数在哪 | [03-模块职责与依赖](03-modules-and-dependencies.md) | API 速查表 |
