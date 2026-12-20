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
  'Cubes': '434/seed',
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
  },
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
  c.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.PAN,
    RIGHT: THREE.MOUSE.PAN,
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

    for (const viewId in family.subItems) {
      // 为每个条目创建独立的 scene + camera
      const env = createViewEnvironment(frustum, aspect, renderer, labelRenderer);
      const def = {
        groupKey: familyKey,
        scene: env.scene, camera: env.camera, label: env.labelRenderer,
        renderer: env.renderer, spawnedGroups: [],
        // 把 UI 数据也存进 viewDefs，方便 nav.js 调用
        labelText: family.subItems[viewId].label,
        groupLabel: family.label
      };
      def.controls = makeControls(def.camera, def.renderer.domElement);
      def.target = { scene: def.scene, spawnedGroups: def.spawnedGroups };
      def.focus = initFocusControls({ renderer: def.renderer, camera: def.camera, controls: def.controls }, getIsRotating);

      viewDefs[viewId] = def;
    }
  }
  return { viewDefs, groupRenderers, groupLabelRenderers };
}

export { buildViews, VIEW_REGISTRY };