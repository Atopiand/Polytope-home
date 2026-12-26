/**
 * 文件: js/ui/nav.js
 * 左侧一级选择栏 (120cells / CRPs / others) 与顶部二级选择栏的交互
 */

import { VIEW_REGISTRY, initGroup, initViewKey, initViewKeyOfGroup } from '../core/viewConfig.js';

let currentGroup = initGroup;
let currentViewKey = initViewKey;
// 各一级分支上次选中的二级 key
let lastViewKeyOfGroup = { ...initViewKeyOfGroup };

let onSelect = () => { };

// 二级按钮缓存
const navButtons = new Map();

// 一级按钮缓存
const sidenavItems = new Map();

function moveIndicator(item) {
  const indicator = document.getElementById('sidenav-indicator');
  if (!indicator || !item) return;
  const nav = document.getElementById('sidenav');
  const navRect = nav.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  indicator.style.transform = `translateY(${itemRect.top - navRect.top}px)`;
  indicator.style.height = `${itemRect.height}px`;
}

function setActiveSidenav(groupKey) {
  for (const [g, el] of sidenavItems.entries()) {
    el.classList.toggle('active', g === groupKey);
  }
  const activeEl = sidenavItems.get(groupKey);
  if (activeEl) moveIndicator(activeEl);
}

/**
 * 渲染某个一级分类下的二级按钮到 #subnav
 */
function renderSubnav(groupKey) {
  const subnav = document.getElementById('subnav');
  if (!subnav) return;
  subnav.innerHTML = '';
  navButtons.clear();

  const family = VIEW_REGISTRY[groupKey];
  if (!family || !family.subItems) return;

  for (const viewId in family.subItems) {
    const item = family.subItems[viewId];
    const btn = document.createElement('button');
    btn.className = 'nav-btn';
    btn.textContent = item.label;
    btn.dataset.viewId = viewId;
    btn.addEventListener('click', () => {
      currentViewKey = viewId;
      lastViewKeyOfGroup[groupKey] = viewId;
      onSelect(viewId);
      updateNavActive();
    });
    navButtons.set(viewId, btn);
    subnav.appendChild(btn);
  }
}

/**
 * 切换一级分类
 */
function selectGroup(groupKey) {
  if (!VIEW_REGISTRY[groupKey] && groupKey !== 'others') return;
  currentGroup = groupKey;
  setActiveSidenav(groupKey);

  if (groupKey === 'others') {
    currentViewKey = 'others/empty';
    onSelect('others/empty');
    updateNavActive();
    // others 下清空 subnav
    const subnav = document.getElementById('subnav');
    if (subnav) subnav.innerHTML = '';
    navButtons.clear();
    return;
  }

  renderSubnav(groupKey);
  const targetKey = lastViewKeyOfGroup[groupKey] || Object.keys(VIEW_REGISTRY[groupKey].subItems)[0];
  currentViewKey = targetKey;
  lastViewKeyOfGroup[groupKey] = targetKey;
  onSelect(targetKey);
  updateNavActive();
}

function updateNavActive() {
  for (const [viewId, btn] of navButtons.entries()) {
    btn.classList.toggle('active', viewId === currentViewKey);
  }
}

/**
 * 初始化导航
 */
function initNav(onSelectMode) {
  onSelect = onSelectMode;

  // 1. 绑定左侧一级按钮
  const items = document.querySelectorAll('.sidenav-item');
  items.forEach((el) => {
    const groupKey = el.dataset.group;
    sidenavItems.set(groupKey, el);
    el.addEventListener('click', () => {
      selectGroup(groupKey);
    });
  });

  // 2. 初始进入 Tetrahedral 分组
  selectGroup('Tetrahedral');
}

function getViewKey() {
  return currentViewKey;
}

function realignIndicator() {
  const active = document.querySelector('.sidenav-item.active');
  if (active) moveIndicator(active);
}

export {
  initNav,
  updateNavActive,
  getViewKey,
  realignIndicator,
};