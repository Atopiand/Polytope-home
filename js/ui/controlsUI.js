/**
 * 文件: js/ui/controlsUI.js
 * 实现 处理各模式 (C·F·V) 的 UI 交互绑定
 */

import { updateNavActive } from './nav.js';

function setupUI(mode, deps, target) {
  const {
    setMode,
    stopAct,
    getCurrentMode,
    renderCIncremental,
    updateSliderState,
  } = deps;

  if (mode === 'C') {
    // ==========================================
    // C 模式: 绑定切换按钮 · 滑块 · ±1 按钮
    // ==========================================
    const btnModeC = document.getElementById('btn-mode-c');
    const rangeC = document.getElementById('range-c');
    const rangeCVal = document.getElementById('range-c-val');

    let sliderFrame = 0;

    if (btnModeC) {
      btnModeC.addEventListener('click', () => {
        setMode('C');
      });
    }

    const handleSliderChange = () => {
      if (getCurrentMode() !== 'C') return;

      const sliderCount = parseInt(rangeC.value, 10);
      rangeCVal.textContent = String(sliderCount);

      stopAct();
      updateSliderState(sliderCount);

      // 取消 待执行的动画帧
      if (sliderFrame) cancelAnimationFrame(sliderFrame);

      // 渲染任务 推迟到当前帧的末尾; 滑块拖动 即 触发新的 cancel 和 request
      sliderFrame = requestAnimationFrame(() => {
        sliderFrame = 0;
        if (getCurrentMode() !== 'C') return;

        // 此时获取的是滑块最终停留的值, 避免了中间过程的无效渲染
        const finalCount = parseInt(rangeC.value, 10);
        renderCIncremental(finalCount, target);
      });
    };

    if (rangeC) {
      rangeC.addEventListener('input', handleSliderChange);
      rangeC.addEventListener('change', handleSliderChange);
    }

    const btnDec = document.getElementById('btn-c-dec');
    if (btnDec) {
      btnDec.addEventListener('click', () => {
        const val = Math.max(0, parseInt(rangeC.value, 10) - 1);
        rangeC.value = String(val);
        handleSliderChange();
      });
    }

    const btnInc = document.getElementById('btn-c-inc');
    if (btnInc) {
      btnInc.addEventListener('click', () => {
        const val = Math.min(45, parseInt(rangeC.value, 10) + 1);
        rangeC.value = String(val);
        handleSliderChange();
      });
    }
  }
  else if (mode === 'F') {
    // ==========================================
    // F 模式：只绑定切换按钮
    // ==========================================
    const btnModeF = document.getElementById('btn-mode-f');
    if (btnModeF) {
      btnModeF.addEventListener('click', () => {
        if (getCurrentMode() === 'F') return;
        setMode('F');
      });
    }
  }
  else if (mode === 'V') {
    const btnModeV = document.getElementById('btn-mode-v');
    if (btnModeV) {
      btnModeV.addEventListener('click', () => {
        if (getCurrentMode() === 'V') return;
        setMode('V');
      });
    }
  }

  // 返回同步函数
  return updateNavActive;
}

export { setupUI };