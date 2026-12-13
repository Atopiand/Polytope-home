# 06 · 界面与视图

本文件覆盖 `index.html` 的 DOM 契约、`js/main.js` 的状态机、`js/ui/*` 的交互，以及 `js/view/*` 四个场景的建造数据与流程。

---

## 1. DOM 契约

页面骨架只有少量固定节点，所有 JS 都通过 `id` 访问：

| 节点 | 作用 | 使用方 |
| --- | --- | --- |
| `#sidenav` | 左侧一级导航容器（fixed，宽 140px） | `nav.js` |
| `#sidenav-indicator` | 蓝色选中指示块，`transform: translateY(...)` 平滑滑动 | `nav.js` |
| `.sidenav-item[data-group]` | 一级按钮：`120cells` / `CRPs` / `others` | `nav.js` |
| `#subnav` | 顶部二级导航容器，内容动态创建 | `nav.js`、`controlsUI.js` |
| `#canvas-wrap` | 所有 WebGL canvas 与 CSS2D 层的父容器（fixed, inset 0） | `sceneSetup.js` |
| `#placeholder` | `others` 分组的黑色占位层（“待开发...”） | `main.js` |
| `#sliderC` | 120-cell-C 的数量滑块容器（默认隐藏） | `main.js`、`controlsUI.js` |
| `#range-c` / `#range-c-val` | 滑块本体（0–45）与数值显示 | 同上 |
| `#btn-c-dec` / `#btn-c-inc` | 滑块 ±1 按钮 | `controlsUI.js` |
| `#hint` | 底部操作提示栏 | `recorder.js` |
| `#btn-start` / `#btn-stop` | 录屏按钮（HTML 中被注释，当前不存在） | `recorder.js`（未接线） |

Three.js 的加载方式：

```html
<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
  }
}
</script>
<script type="module" src="./js/main.js"></script>
```

因此所有源码里的 `import * as THREE from 'three'` 与 `three/addons/...` 都由浏览器 importmap 解析，**不需要打包**。

---

## 2. `main.js`：应用入口与状态机

文件：[js/main.js](file:///workspace/docs/js/main.js)

### 2.1 启动步骤

| 步骤 | 代码 | 说明 |
| --- | --- | --- |
| 1 | `frustum = 8`、`aspect = innerWidth/innerHeight` | 正交相机视锥 |
| 2 | `buildViews(frustum, aspect, () => getIsRotating())` | 创建 6 套环境 |
| 3 | `currentMode = 'CRPs/3,3'` | 首屏视图 |
| 4 | 全局禁用右键菜单 | `contextmenu → preventDefault` |
| 5 | `initWindowResize(...)` + resize 时 `realignIndicator()` | 尺寸自适应 |
| 6 | `makeVScene` / `makeFScene` / `makeNewScene×3` | 一次性生成所有静态场景 |
| 7 | `updateHint()` | 初始化提示栏样式 |
| 8 | `initNav(setMode)` | 创建二级按钮并绑定一级导航 |
| 9 | `setupUI('C'|'F'|'V', deps, target)` | 绑定按钮与滑块（必须在 8 之后） |
| 10 | 初始显隐 + controls 开关 | 只显示并启用 `CRPs/3,3` |
| 11 | `animate()` | 启动渲染循环 |

### 2.2 全局状态

| 变量 | 初值 | 作用 |
| --- | --- | --- |
| `currentMode` | `'CRPs/3,3'` | 唯一视图状态 |
| `sliderCount` | `45` | 滑块当前值 |
| `sliderActive` | `false` → 初始化末尾置 `true` | 标记“用户已用滑块接管 C 的渲染” |

> `sliderActive` 在 [L203](file:///workspace/docs/js/main.js#L203) 被无条件设为 `true`，导致 `setMode` 进入 C 时总是走 `renderCIncremental`，**建造动画 `startAct` 实际不会触发**。动画代码完整保留，属于“预留能力”。

### 2.3 `setMode(viewKey)` 的职责

它是唯一允许修改“当前显示哪个视图”的函数，细节已在 [02-整体架构 §4](02-architecture.md#4-视图切换状态机) 拆解。这里补充两个易错点：

1. **幂等短路**：`viewKey === currentMode` 直接返回，因此重复点击当前二级按钮不会重置动画或场景；
2. **C 的首次构建条件**：只有 `spawnedGroups.length === 0` 才构建；因为场景对象常驻，切走再切回不会重建。

### 2.4 `showOnly(viewKey)`

遍历所有 renderer 与 labelRenderer，把非当前视图的 `domElement.style.display` 设为 `'none'`。这是“多 canvas 叠加 + 显隐切换”方案的核心。

### 2.5 `deps` 注入

`main.js` 通过一个 `deps` 对象向 `controlsUI` 暴露能力，避免 UI 直接依赖 main：

```js
const deps = {
  setMode: (mode) => setMode(`120cells/${mode}`),
  stopAct,
  getCurrentMode: () => 'C' | 'F' | 'V' | '',
  renderCIncremental,
  updateSliderState: (count) => { sliderCount = count; sliderActive = true; },
};
```

### 2.6 `animate()`

见 [02-整体架构 §5](02-architecture.md#5-渲染循环)。要点再强调一次：只渲染 `currentMode` 对应的那一套 `renderer + label`，其余视图不参与每帧计算。

---

## 3. `nav.js`：两级导航

文件：[js/ui/nav.js](file:///workspace/docs/js/ui/nav.js)

### 3.1 静态配置

```js
subOptions = {
  '120cells': [
    { key: '120cells/C', label: '120cell-C', id: 'btn-mode-c' },
    { key: '120cells/F', label: '120cell-F', id: 'btn-mode-f' },
    { key: '120cells/V', label: '120cell-V', id: 'btn-mode-v' },
  ],
  'CRPs': [
    { key: 'CRPs/3,3', label: '{3, 3}', id: 'btn-crp-33' },
    { key: 'CRPs/4,3', label: '{4, 3}', id: 'btn-crp-43' },
    { key: 'CRPs/5,3', label: '{5, 3}', id: 'btn-crp-53' },
  ],
  'others': [],
};
```

`key` 必须与 `viewMap` 的键完全一致；`others` 没有真实视图，切换时得到 `others/empty`。

### 3.2 记忆与状态

| 变量 | 说明 |
| --- | --- |
| `currentGroup` | 当前一级分组，初始 `'CRPs'` |
| `currentViewKey` | 当前二级 key，初始 `'CRPs/3,3'` |
| `lastViewKeyOfGroup` | 每个分组上次选中的 key，用于切回时恢复 |
| `onSelect` | 由 `initNav` 注入的回调（即 `main.setMode`） |

### 3.3 行为

- **一级点击**：更新 `currentGroup`、切换 `.active`、`moveIndicator`、恢复或取第一个二级项、`renderSubnav`、触发 `onSelect`；
- **指示块**：`translateY(itemRect.top - navRect.top)` + `height`，配合 CSS 的 `cubic-bezier` 过渡；
- **二级点击**：若与当前相同则忽略；否则更新 key、写回记忆、`syncSubActive`、`onSelect`；
- **初始化**：给 `[data-group="CRPs"]` 加 `.active` 并定位指示块，渲染初始二级按钮；
- `realignIndicator()` 供窗口 resize 时重新定位。

### 3.4 二级按钮的生命周期

`renderSubnav(group)` 每次都会 `subnav.innerHTML = ''` 重建按钮。这意味着：

- 按钮上的事件由 `nav.js` 自己绑定（调用 `onSelect`），**功能不依赖 `controlsUI`**；
- `controlsUI.setupUI` 中给 `#btn-mode-c/f/v` 绑定的监听只对“首次创建的 DOM”有效，切换分组后这些监听随节点一起被丢弃。

当前不影响使用（`nav` 的回调已经覆盖了模式切换），但属于隐式耦合，扩展时需注意。

---

## 4. `controlsUI.js`：按钮与滑块

文件：[js/ui/controlsUI.js](file:///workspace/docs/js/ui/controlsUI.js)

### 4.1 `syncModeButtons(currentMode)`

在 `#subnav` 内查找 `#btn-mode-c/f/v`，按 `'C'|'F'|'V'|''` 切换 `.active`。因为按钮是动态创建的，每次都用 `querySelector` 现查，避免持有失效引用。

### 4.2 `setupUI(mode, deps, target)`

| mode | 绑定内容 |
| --- | --- |
| `'C'` | 模式按钮、滑块 `input/change`、`#btn-c-dec`、`#btn-c-inc` |
| `'F'` / `'V'` | 仅模式按钮（切到当前模式时直接返回） |

滑块处理 `handleSliderChange` 的关键设计：

```js
if (getCurrentMode() !== 'C') return;
stopAct();
updateSliderState(count);
if (sliderFrame) cancelAnimationFrame(sliderFrame);
sliderFrame = requestAnimationFrame(() => {
  if (getCurrentMode() !== 'C') return;
  renderCIncremental(parseInt(rangeC.value, 10), target);  // 读取最终值
});
```

- **合并高频拖动**：同一帧内多次 `input` 只保留最后一次 `requestAnimationFrame`；
- **读最终值**：回调里重新取 `rangeC.value`，避免中间态；
- **先停循环**：任何手动调节都会 `stopAct()`，防止动画与滑块争夺对象；
- ±1 按钮把值限制在 `[0, 45]` 后复用同一处理函数。

### 4.3 滑块范围的含义

`0` 表示只保留 `startList` 的 20 个底层十二面体；`45` 表示 `showList` 全部展示。对应 `renderCIncremental` 的 `shownCountC` 前缀语义。

---

## 5. `sceneC.js`：120-cell-C 的动画与增量建造

文件：[js/view/sceneC.js](file:///workspace/docs/js/view/sceneC.js)。这是四个场景中唯一有“时间维度”的。

### 5.1 数据表

| 表 | 内容 | 数量 |
| --- | --- | --- |
| `startList` | 全部为 `[4, i]`，`i = 10..29` | 20 |
| `showList` | 按展示顺序排列的 `[layer, id]` | 45 |

`showList` 的层分布：`k=0` 1 个、`k=1` 12 个、`k=2` 20 个、`k=3` 12 个，总计 45。
`colorName = ['yellow','green','blue','purple','white']` 与 `k` 一一对应。

> 因此完整场景是 **20 个白色底层 + 45 个逐层对象 = 65 个 `THREE.Group`**。

### 5.2 `makeDoe(layer, target, id)` 的五层参数

| layer | 颜色 | `Scalar` | `Rotator` | `Translator` | 名称 |
| --- | --- | --- | --- | --- | --- |
| 0 | 黄 | 单位 | 单位 | 单位 | `yellow<id>` |
| 1 | 绿 | `face, Φ/2` | `face → [face, vertex]` | `face → face, √5·Φ/2` | `green<id>` |
| 2 | 蓝 | `vertex, 1/2` | `vertex → [vertex, edge]` | `vertex → vertex, Φ³/2` | `blue<id>` |
| 3 | 紫 | `face, 1/(2Φ)` | `face → [face, edge]` | `face → face, √5·Φ²/2` | `purple<id>` |
| 4 | 白 | `edge, 0`（退化收缩） | `edge → [edge, face]` | `edge → edge, Φ²+0.001` | `white<id>` |

- 所有分支都 `showEdges: 1, showVertices: 0`，即只画棱与面；
- layer 4 的 `Scalar(..., 0)` 把 Doe 沿棱方向压扁，形成底层“薄片”效果；
- `Translator` 的 `k` 值决定各层半径，`id` 决定绕轴分布。

### 5.3 建造 / 回退 / 循环

| 函数 | 行为 |
| --- | --- |
| `createDoe(sleep, T, isValid, target)` | 先一次性铺完 `startList`，`sleep(25T)`；再按 `showList` 顺序逐个生成，每个前后各 `sleep(T)`；每次异步前后都检查 `isValid()` |
| `rewind(sleep, T, isValid, target)` | `sleep(10T)` 后按 `showList` **逆序** `deletes`，保留 `startList` |
| `act(myToken, sleep, target)` | `create → 500ms → rewind → 500ms` 无限循环，循环条件 `isActRunning && actToken === myToken` |
| `startAct(sleep, target)` | 若未运行则置标志、递增令牌、启动 `act` |
| `stopAct()` | 置 `isActRunning = false` 并递增令牌（旧循环在下一次检查时自动退出） |

**令牌机制**解决的问题：用户可能在 `createDoe` 的某个 `await sleep` 期间切走视图或拖动滑块，旧的异步循环必须能被“作废”。`actToken` 每次启动/停止都自增，闭包里的 `isValid` 一旦发现令牌不匹配就立即返回，避免“幽灵循环”继续往场景里加对象。

### 5.4 `renderCIncremental(n, target)`

```js
count = clamp(n, 0, showList.length);       // 0..45
if (spawnedGroups.length === 0) 铺 startList;
if (count > shownCountC)  生成 showList[shownCountC..count-1];
if (count < shownCountC)  逆序删除 showList[count..shownCountC-1];
shownCountC = count;
```

- **首次调用**：先补底层 20 个，再按 `count` 追加；
- **纯前缀语义**：只能控制“前 n 个”，不能任意挑层；
- **状态变量 `shownCountC` 是模块级**，与具体 `target` 无关；当前只有 C 视图使用，因此安全，但若将来复制出第二个 C 视图会互相干扰。

---

## 6. `sceneF.js`：120-cell-F

文件：[js/view/sceneF.js](file:///workspace/docs/js/view/sceneF.js)

`makePegs(layer, target, ...ids)` 以 `Peg`（正五边形）为对称源，对 `Doe` 做旋转 + 平移：

| layer | 颜色 | `Scalar` | `Rotator`（Doe → Peg） | `Translator` | 数量 |
| --- | --- | --- | --- | --- | --- |
| 0 | 白 | `face, √(1+Φ²)/2` | `face → [face, vertex]` | `face → face, √(1+Φ²)/2` | 2 |
| 1 | 蓝 | `edge, Φ/√(1+Φ²)` | `edge → [edge, vertex]` | `edge → edge, Φ²/√(1+Φ²)` | 5 |
| 2 | 绿 | `edge, 1/√(1+Φ²)` | `edge → [vertex, face]` | `edge → vertex, Φ³/√(1+Φ²)` | 5 |
| 3 | 黄 | `biconvergency, 1/√(1+Φ²)` | `biconvergency → [edge, face]` | `face → edge, 2Φ³/√(1+Φ²)` | 4 |

`makeFScene(target)` 共生成 `2 + 5 + 5 + 4 = 16` 个副本，命名规则为 `颜色 + ids.join('')`。
由于 `Peg` 的面是正五边形且位于 `y = 0` 平面，`vecToElement` 会用叉积给出法线，从而为 `face` 模式提供方向。

---

## 7. `sceneV.js`：120-cell-V

文件：[js/view/sceneV.js](file:///workspace/docs/js/view/sceneV.js)

`makeTet(layer, target, ...ids)` 以 `Tet` 为对称源：

| layer | 颜色 | `Scalar` | `Rotator`（Doe → Tet） | `Translator` | 数量 |
| --- | --- | --- | --- | --- | --- |
| 0 | 白 | `vertex, Φ²/√8` | `vertex → [vertex, face]` | `vertex → vertex, Φ²/√8` | 4 |
| 1 | 绿 | `vertex, √5/√8` | `vertex → [face, edge]` | `vertex → face, Φ³/√8` | 4 |
| 2 | 蓝 | `edge, 1/√2` | `edge → [edge, face]` | `edge → edge, Φ²/√2` | 6 |
| 3 | 紫 | `triconvergency, √3/√8` | `triconvergency → [vertex, edge]` | `vertex → vertex, 2Φ/√2` | 1 |

`makeVScene` 共 `4 + 4 + 6 + 1 = 15` 个副本。文件末尾保留了若干被注释的 layer 3 组合，便于后续扩展（原计划 4×3 个）。

---

## 8. `sceneCRPs.js`：通用生成场景

文件：[js/view/sceneCRPs.js](file:///workspace/docs/js/view/sceneCRPs.js)

```js
function makeNewScene(schlafli, rings, target) {
  return makeShapeInCRPs(schlafli, rings, {
    colormode: 0,
    colours: BLUE_1,
    showEdges: 1,
    showVertices: 0,
    name: 'bluePerfect',
  }, target);
}
```

三个场景的调用参数（[main.js L75-L77](file:///workspace/docs/js/main.js#L75-L77)）：

| 视图 | `schlafli` | `rings` |
| --- | --- | --- |
| `CRPs/3,3` | `[3, 3]` | `['x', 'o', 'x']` |
| `CRPs/4,3` | `[4, 3]` | `['o', 'x', 'x']` |
| `CRPs/5,3` | `[5, 3]` | `['x', 'o', 'o']` |

- 三者的 `group.name` 都是 `bluePerfect`，但分属不同 scene，不会冲突；
- `colours: BLUE_1` 且 `colormode: 0`：`make3DShapeFromPoset` 会派生“面=蓝、棱=更亮的蓝、顶点=蓝”；
- 只用棱与半透明面呈现结构，顶点默认隐藏。

---

## 9. 已知交互细节与坑

| 现象 | 原因 | 影响 / 规避 |
| --- | --- | --- |
| 首次进入 120cell-C 没有“逐个长出”的动画 | `sliderActive` 初始化即 `true`（[main.js L203](file:///workspace/docs/js/main.js#L203)），`setMode` 走 `renderCIncremental` | 想恢复动画：把初值改回 `false`，或在 `deps` 中提供显式开关 |
| 切换分组后 C/F/V 按钮仍可用 | `nav.js` 自己给二级按钮绑定了 `onSelect` | `controlsUI` 的按钮监听是冗余的，不要依赖它做唯一入口 |
| 在 C 视图拖滑块后再切走再回来，场景保持当前数量 | `spawnedGroups` 与 `shownCountC` 常驻 | 需要“重置”时手动 `clearSpawned`（当前未导出）并重置 `shownCountC` |
| `others` 分组没有画布 | `setMode('others/empty')` 隐藏所有 canvas，显示 `#placeholder` | `animate` 中 `viewMap['others/empty']` 不存在，直接 `return` |
| 右键拖动平移而非弹菜单 | `contextmenu` 全局 `preventDefault` | 如需右键菜单需先移除该监听 |
| C 视图的 controls 每帧被重新启用 | `updateRotation` 的“未旋转”分支每帧执行 | 若想在某些状态禁用 C 交互，需要同时改 `updateRotation` |
| 中键聚焦与中键平移共存 | `pointerdown` 单击聚焦、`OrbitControls` 拖拽平移 | 单击不产生位移，语义不冲突 |
| CSS2D 标签不挡鼠标 | 标签层 `pointer-events: none` | 若给标签加点击事件需自行放开 |

---

## 10. 视图层 API 速查

```js
// sceneC.js
renderCIncremental(n, target)   // n ∈ [0, 45]
startAct(sleep, target)         // 启动建造循环（受令牌保护）
stopAct()                       // 停止建造循环

// sceneF.js / sceneV.js
makeFScene(target)              // 生成 16 个 Doe 副本
makeVScene(target)              // 生成 15 个 Doe 副本

// sceneCRPs.js
makeNewScene(schlafli, rings, target)  // 返回生成的 THREE.Group
```
