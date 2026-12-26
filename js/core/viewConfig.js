/**
 * 文件: js/core/viewConfig.js
 * 视图装配: 为每个视图创建 环境 (scene / camera / renderer / labelRenderer)
 * 控制器 (controls) · 承载对象 (target) · 中键聚焦 (focus)
 * 仅做装配, 不涉及 DOM 交互 · 状态切换 · 渲染循环
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import { createViewEnvironment, initFocusControls } from './sceneSetup.js';

export const initGroup = 'Tetrahedral';
export const initViewKey = '33/seed';

export const initViewKeyOfGroup = {
  '120cells': '120cells/C',
  'Tetrahedral': '33/seed',
  'Octahedral': '43/seed',
  '{3,6}': '36/seed',
  'Icosahedral': '53/seed',
  //'Cubes': '434/seed',
  'others': 'others/empty',
};

const VIEW_REGISTRY = {
  '120cells': {
    label: '120cells',
    subItems: {
      '120cells/C': { label: 'Cell', rings: null, schlafli: null },
      '120cells/F': { label: 'Face', rings: null, schlafli: null },
      '120cells/V': { label: 'Vertex', rings: null, schlafli: null }
    }
  },
  'Tetrahedral': {
    label: 'Tetrahedral',
    schlafli: [3, 3],
    subItems: {
      '33/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      '33/truncate': { label: '截角', rings: ['x', 'x', 'o'] }
    }
  },
  'Octahedral': {
    label: 'Octahedral',
    schlafli: [4, 3],
    subItems: {
      '43/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      '43/rectify': { label: '截半', rings: ['o', 'x', 'o'] },
      '43/birectify': { label: '二截半', rings: ['o', 'o', 'x'] },
      '43/truncate': { label: '截角', rings: ['x', 'x', 'o'] },
      '43/bitruncate': { label: '二截角', rings: ['o', 'x', 'x'] },
      '43/rhombate': { label: '小斜方', rings: ['x', 'o', 'x'] },
      '43/greatrhombate': { label: '大斜方', rings: ['x', 'x', 'x'] }
    }
  },
  '{3,6}': {
    label: '{3,6}',
    schlafli: [3, 6],
    subItems: {
      '36/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      '36/rectify': { label: '截半', rings: ['o', 'x', 'o'] },
      '36/birectify': { label: '二截半', rings: ['o', 'o', 'x'] },
      '36/truncate': { label: '截角', rings: ['x', 'x', 'o'] },
      '36/bitruncate': { label: '二截角', rings: ['o', 'x', 'x'] },
      '36/rhombate': { label: '小斜方', rings: ['x', 'o', 'x'] },
      '36/greatrhombate': { label: '大斜方', rings: ['x', 'x', 'x'] }
    }
  },
  'Icosahedral': {
    label: 'Icosahedral',
    schlafli: [5, 3],
    subItems: {
      '53/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      '53/rectify': { label: '截半', rings: ['o', 'x', 'o'] },
      '53/birectify': { label: '二截半', rings: ['o', 'o', 'x'] },
      '53/truncate': { label: '截角', rings: ['x', 'x', 'o'] },
      '53/bitruncate': { label: '二截角', rings: ['o', 'x', 'x'] },
      '53/rhombate': { label: '小斜方', rings: ['x', 'o', 'x'] },
      '53/greatrhombate': { label: '大斜方', rings: ['x', 'x', 'x'] }
    }
  },
  /*
  'Cubes': {
    label: 'Cubes',
    schlafli: [4, 3, 4],
    subItems: {
      '434/seed': { label: '原像', rings: ['x', 'o', 'o', 'o'] },
      '434/oxoo': { label: '截半', rings: ['o', 'x', 'o', 'o'] },
      '434/ooxo': { label: '二截半', rings: ['o', 'o', 'x', 'o'] },
      '434/ooox': { label: '三截半', rings: ['o', 'o', 'o', 'x'] },
      '434/xxoo': { label: '截角', rings: ['x', 'x', 'o', 'o'] },
      '434/oxxo': { label: '二截角', rings: ['o', 'x', 'x', 'o'] },
      '434/ooxx': { label: '三截角', rings: ['o', 'o', 'x', 'x'] },
      '434/xoxo': { label: '小斜方', rings: ['x', 'o', 'x', 'o'] },
      '434/oxox': { label: '二小斜方', rings: ['o', 'x', 'o', 'x'] },
      '434/xoox': { label: '小角柱', rings: ['x', 'o', 'o', 'x'] },
      '434/xxxo': { label: '大斜方', rings: ['x', 'x', 'x', 'o'] },
      '434/oxxx': { label: '二大斜方', rings: ['o', 'x', 'x', 'x'] },
      '434/xxox': { label: '截角柱', rings: ['x', 'x', 'o', 'x'] },
      '434/xoxx': { label: '角柱斜方', rings: ['x', 'o', 'x', 'x'] },
      '434/xxxx': { label: '大角柱', rings: ['x', 'x', 'x', 'x'] }
    }
  },*/
  'others': {
    label: 'others/empty',
    subItems: null
  }
};

// 创建控制器 (绑定该视图自己的 canvas)
function makeControls(camera, domElement) {
  const c = new OrbitControls(camera, domElement);
  c.enableDamping = true;
  c.dampingFactor = 0.1;
  c.target.set(0, 0, 0);
  c.enablePan = false;          // 禁用平移
  c.enableZoom = true;          // 保留缩放
  c.enableRotate = true;        // 保留旋转
  c.zoomSpeed = 4.0;            // 放大滚轮缩放速率 (默认 1.0)
  c.minZoom = 0.4;              // 最小缩放 (拉远)
  c.maxZoom = 2.1;              // 最大缩放 (拉近)
  c.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: null,               // 中键不再平移
    RIGHT: null,                // 右键不再平移
  };
  return c;
}

// 每组创建一个共享 WebGLRenderer
function createGroupRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.top = '0';
  renderer.domElement.style.left = '0';
  document.getElementById('canvas-wrap').appendChild(renderer.domElement);
  return renderer;
}

// 每组创建一个共享 CSS2DRenderer
function createGroupLabelRenderer() {
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.top = '0';
  labelRenderer.domElement.style.left = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  document.getElementById('canvas-wrap').appendChild(labelRenderer.domElement);
  return labelRenderer;
}

/**
 * 构建全部视图
 * @param {number} frustum - 相机视锥体大小
 * @param {number} aspect - 宽高比
 * @param {Function} getIsRotating - 查询是否处于自动旋转状态 (供中键聚焦使用)
 * @returns {Object} viewDefs - key 为视图标识, value 含 scene / camera / label /
 *   renderer / spawnedGroups / controls / target / focus
 */
function buildViews(frustum, aspect, getIsRotating) {
  const viewDefs = {};
  const groupRenderers = {};
  const groupLabelRenderers = {};

  for (const familyKey in VIEW_REGISTRY) {
    const family = VIEW_REGISTRY[familyKey];
    if (!family.subItems) continue; // others 无 subItems，不建视图

    // 一组一个 WebGLRenderer / labelRenderer
    const renderer = createGroupRenderer();
    const labelRenderer = createGroupLabelRenderer();
    groupRenderers[familyKey] = renderer;
    groupLabelRenderers[familyKey] = labelRenderer;

    // 一组一个 scene + camera (轴/灯光/背景只建一次, 子场景共享)
    const env = createViewEnvironment(frustum, aspect, renderer, labelRenderer);
    const groupScene = env.scene;
    const groupCamera = env.camera;

    // 一组一个 controls (绑在 group 的 canvas 上)
    const groupControls = makeControls(groupCamera, renderer.domElement);

    // 一组一个 focus (绑在 group 的 canvas 上, 避免重复绑事件)
    const groupFocus = initFocusControls(
      { renderer, camera: groupCamera, controls: groupControls },
      getIsRotating
    );

    for (const viewId in family.subItems) {
      // 每个子场景一个"图形容器" Group, 初始不可见
      const shapeGroup = new THREE.Group();
      shapeGroup.name = `shape-${viewId}`;
      shapeGroup.visible = false;
      groupScene.add(shapeGroup);

      const def = {
        groupKey: familyKey,
        scene: groupScene,          // 共享
        camera: groupCamera,        // 共享
        label: labelRenderer,
        renderer: renderer,
        controls: groupControls,    // 共享
        shapeGroup: shapeGroup,     // 该子场景的图形容器
        spawnedGroups: [],          // 该子场景生成的图形 (挂到 shapeGroup 下)
        axisGroup: env.axisGroup,   // 共享 (每帧反向缩放以抵消 camera.zoom)
        labelText: family.subItems[viewId].label,
        groupLabel: family.label
      };
      // target 指向 shapeGroup, 这样 makeShape 生成的图形会加到 shapeGroup 下
      def.target = { scene: shapeGroup, spawnedGroups: def.spawnedGroups };
      def.focus = groupFocus;       // 共享

      viewDefs[viewId] = def;
    }
  }
  return { viewDefs, groupRenderers, groupLabelRenderers };
}

export { buildViews, VIEW_REGISTRY };