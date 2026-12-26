/**
 * 文件: js/main.js
 * 应用入口: 装配视图, 生成各视图场景, 处理选择切换, 动画循环
 */

import * as THREE from 'three';

// 引入 视图装配
import { buildViews, VIEW_REGISTRY, initGroup, initViewKey } from './core/viewConfig.js';

// 引入 窗口自适应
import { initWindowResize } from './core/sceneSetup.js';

// 引入 相机旋转
import {
  // setupRecorder,
  updateRotation,
  getIsRotating,
  updateHint
} from './core/recorder.js';

// 引入 交互按钮
import { setupUI } from './ui/controlsUI.js';

// 引入 导航
import { initNav, updateNavActive, realignIndicator } from './ui/nav.js';

// 引入 场景
import { renderCIncremental, startAct, stopAct } from './view/sceneC.js';
import { makeFScene, makeVScene } from './view/sceneF_V.js';
import { makeNewScene } from './view/sceneCRPs.js';

// ============================================================
// a.1. 装配视图 (环境 / 控制器 / 承载对象 / 中键聚焦)
// ============================================================
let frustum = 8;
let aspect = window.innerWidth / window.innerHeight;

// 唯一的视图表: key -> { scene, camera, label, renderer, spawnedGroups, controls, target, focus }
const { viewDefs: viewMap, groupRenderers, groupLabelRenderers } =
  buildViews(frustum, aspect, () => getIsRotating());

// 右键菜单禁用
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// ============================================================
// a.2. 窗口自适应
// ============================================================
const allCameras = Object.values(viewMap).map(v => v.camera);
const allRenderers = Object.values(groupRenderers);
const allLabels = Object.values(groupLabelRenderers);

initWindowResize(frustum, allCameras, allRenderers, allLabels);

// 窗口尺寸变化时, 重新对齐左侧指示块
window.addEventListener('resize', () => {
  realignIndicator();
});

// ============================================================
// b. 展示几何体对象
// ============================================================

// 暂停 (毫秒)
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

makeVScene(viewMap['120cells/V'].target);
makeFScene(viewMap['120cells/F'].target);

for (const familyKey in VIEW_REGISTRY) {
  const family = VIEW_REGISTRY[familyKey];
  for (const viewId in family.subItems) {
    const item = family.subItems[viewId];

    // 只有配了 rings 的才渲染
    if (!item.rings) continue;

    // 优先用子项自己的 schlafli; 否则回退到分组级 schlafli
    const schlafli = item.schlafli ?? family.schlafli;
    if (!schlafli) {
      console.warn(`跳过 ${viewId}: 没有 schlafli`);
      continue;
    }

    makeNewScene(schlafli, item.rings, viewMap[viewId].target);
  }
}

// 初始化录制 与 相机自动旋转 (录制只针对 C 视图)
// const C = viewMap['120cells/C'];
// setupRecorder(C.renderer, C.camera, C.controls);

// 更新 下方小字提示
updateHint()

// ============================================================
// c.1. 全局 状态切换
// ============================================================
const sliderC = document.getElementById('sliderC');
//const ui = document.getElementById('ui');
const rangeC = document.getElementById('range-c');
const rangeCVal = document.getElementById('range-c-val');
const canvasWrap = document.getElementById('canvas-wrap');
const placeholder = document.getElementById('placeholder');

let sliderCount = parseInt(rangeC.value, 10);
let sliderActive = false;

function showOnly(viewKey) {
  const cur = viewMap[viewKey];
  const curGroup = cur ? cur.groupKey : null;

  // 1. 组间切换: 切 renderer / labelRenderer canvas 的 display
  for (const [g, r] of Object.entries(groupRenderers)) {
    r.domElement.style.display = (g === curGroup) ? '' : 'none';
  }
  for (const [g, l] of Object.entries(groupLabelRenderers)) {
    l.domElement.style.display = (g === curGroup) ? '' : 'none';
  }

  // 2. 组内子场景切换: 切 shapeGroup 的 visible (轴/相机/控制器不动)
  if (curGroup) {
    for (const viewId in viewMap) {
      const v = viewMap[viewId];
      if (v.groupKey === curGroup) {
        v.shapeGroup.visible = (viewId === viewKey);
      }
    }
  }
}

// 当前视图 key
let currentMode = initViewKey;

// ---- 状态切换 总部 ----
function setMode(viewKey) {
  // 如果已经在目标视图, 直接返回
  if (viewKey === currentMode) {
    updateNavActive();
    return;
  }

  const prev = viewMap[currentMode];
  const next = viewMap[viewKey];

  // 同一 group 内切换: controls / scene / camera 共享, 不禁用/启用, 视角保持
  if (prev && next && prev.groupKey === next.groupKey) {
    if (currentMode === '120cells/C') {
      stopAct();
    }
    // 切换 shapeGroup 可见性
    showOnly(viewKey);
    currentMode = viewKey;
    updateNavActive();
    return;
  }

  // 跨 group 切换
  // 1. 离开当前视图: 停建造循环、禁用当前视图的 controls
  if (prev) {
    if (currentMode === '120cells/C') {
      stopAct();
    }
    prev.controls.enabled = false;
    prev.controls.update();
  }

  // 2. 进入新视图
  const isOthers = viewKey === 'others/empty';
  if (isOthers) {
    // others: 无画布, 黑色背景 + 中心文字
    canvasWrap.style.display = 'none';
    placeholder.style.display = 'flex';
    for (const r of allRenderers) r.domElement.style.display = 'none';
    for (const l of allLabels) l.domElement.style.display = 'none';
    sliderC.style.display = 'none';
    // ui.style.display = 'none';
    currentMode = viewKey;
    updateNavActive();
    return;
  }

  canvasWrap.style.display = '';
  placeholder.style.display = 'none';
  showOnly(viewKey);

  if (next) {
    next.controls.update();
    if (viewKey !== '120cells/C' || !getIsRotating()) {
      next.controls.enabled = true;
    }
  }

  // C 模式专用: 滑块显示与首次构建
  if (viewKey === '120cells/C') {
    sliderC.style.display = '';
    // ui.style.display = '';
    if (viewMap['120cells/C'].spawnedGroups.length === 0) {
      if (sliderActive) {
        renderCIncremental(sliderCount, viewMap['120cells/C'].target);
      } else {
        startAct(sleep, viewMap['120cells/C'].target);
      }
    }
  } else {
    sliderC.style.display = 'none';
    // ui.style.display = 'none';
  }

  currentMode = viewKey;
  updateNavActive();
}

// 初始化左侧与顶部导航
initNav((viewKey) => {
  setMode(viewKey);
});

const deps = {
  setMode: (mode) => setMode(`120cells/${mode}`),
  stopAct,
  getCurrentMode: () => currentMode === '120cells/C' ? 'C'
    : currentMode === '120cells/F' ? 'F'
      : currentMode === '120cells/V' ? 'V' : '',
  renderCIncremental,
  updateSliderState: (count) => {
    sliderCount = count;
    sliderActive = true;
  }
};

// 增加 对应的跳转按钮与滑块
setupUI('C', deps, viewMap['120cells/C'].target);
setupUI('F', deps, viewMap['120cells/F'].target);
setupUI('V', deps, viewMap['120cells/V'].target);

canvasWrap.style.display = '';
placeholder.style.display = 'none';
sliderC.style.display = 'none';
showOnly(initViewKey);
rangeCVal.textContent = String(sliderCount);
updateNavActive();
sliderActive = true;

// 先全部禁用, 再单独启用当前视图
for (const v of Object.values(viewMap)) {
  v.controls.enabled = false;
}
viewMap[initViewKey].controls.enabled = true;

// ============================================================
// c.2. 动画循环
// ============================================================
function animate() {
  requestAnimationFrame(animate);

  const view = viewMap[currentMode];

  // others: 无画布, 不渲染三维内容
  if (!view) {
    return;
  }

  const { scene, camera, label, controls, renderer, focus } = view;

  if (currentMode === '120cells/C') {
    updateRotation(viewMap['120cells/C'].camera, viewMap['120cells/C'].controls);
    focus();
    if (!getIsRotating() && viewMap['120cells/C'].controls.enabled) {
      viewMap['120cells/C'].controls.update();
    }
  } else {
    focus();
    if (controls.enabled) controls.update();
  }

  updateHint();

  // 坐标轴不参与缩放: 反向缩放抵消 camera.zoom
  if (view.axisGroup) {
    view.axisGroup.scale.setScalar(1 / camera.zoom);
  }

  renderer.render(scene, camera);
  label.render(scene, camera);
}
animate();