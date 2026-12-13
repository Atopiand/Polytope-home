/**
 * 文件: js/core/viewConfig.js
 * 视图装配: 为每个视图创建 环境 (scene / camera / renderer / labelRenderer)
 * 控制器 (controls) · 承载对象 (target) · 中键聚焦 (focus)
 * 仅做装配, 不涉及 DOM 交互 · 状态切换 · 渲染循环
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { createViewEnvironment, initFocusControls } from './sceneSetup.js';

export const initGroup = 'Tetrahedral';
export const initViewKey = 'Tetrahedral/seed';

export const initViewKeyOfGroup = {
  '120cells': '120cells/Cell',
  'Tetrahedral': 'Tetrahedral/seed',
  'Octahedral': 'Octahedral/seed',
  'Icosahedral': 'Icosahedral/seed',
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
      'Tetrahedral/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      'Tetrahedral/truncate': { label: '截角', rings: ['x', 'x', 'o'] }
    }
  },
  'Octahedral': {
    label: 'Octahedral',
    schlafli: [4, 3],
    subItems: {
      'Octahedral/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      'Octahedral/rectify': { label: '截半', rings: ['o', 'x', 'o'] },
      'Octahedral/birectify': { label: '二截半', rings: ['o', 'o', 'x'] },
      'Octahedral/truncate': { label: '截角', rings: ['x', 'x', 'o'] },
      'Octahedral/bitruncate': { label: '二截角', rings: ['o', 'x', 'x'] },
      'Octahedral/rhombate': { label: '小斜方', rings: ['x', 'o', 'x'] },
      'Octahedral/greatrhombate': { label: '大斜方', rings: ['x', 'x', 'x'] }
    }
  },
  'Icosahedral': {
    label: 'Icosahedral',
    schlafli: [5, 3],
    subItems: {
      'Icosahedral/seed': { label: '原像', rings: ['x', 'o', 'o'] },
      'Icosahedral/rectify': { label: '截半', rings: ['o', 'x', 'o'] },
      'Icosahedral/birectify': { label: '二截半', rings: ['o', 'o', 'x'] },
      'Icosahedral/truncate': { label: '截角', rings: ['x', 'x', 'o'] },
      'Icosahedral/bitruncate': { label: '二截角', rings: ['o', 'x', 'x'] },
      'Icosahedral/rhombate': { label: '小斜方', rings: ['x', 'o', 'x'] },
      'Icosahedral/greatrhombate': { label: '大斜方', rings: ['x', 'x', 'x'] }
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

  for (const familyKey in VIEW_REGISTRY) {
    const family = VIEW_REGISTRY[familyKey];
    for (const viewId in family.subItems) {
      // 为每个条目创建独立的 3D 环境
      const env = createViewEnvironment(frustum, aspect);
      const def = {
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
  return viewDefs;
}

export { buildViews, VIEW_REGISTRY };
