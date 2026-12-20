/**
 * 文件: js/math/polytope/geometry.js
 * 实现 计算 高对称多胞形 (Highly Symmetric Polytope) 的二胞角 (Dihedral Angle)
 * 实现 生成 对称矩阵 (Reflection Matrix)
 */

import { RED, GREEN, RESET } from '../../data/constants.js';
import { VectorX, isVector, EPS } from '../linear/vectorX.js';
import { MatrixX, isMatrix } from '../linear/matrixX.js';

export const dimensionSymbols = 'vefctpxzy';
export const dimensionElements = {
  'v': 'vertex',
  'e': 'edge',
  'f': 'face',
  'c': 'cell',
  't': 'teron',
  'p': 'peton',
  'x': 'exon',
  'z': 'zetton',
  'y': 'yetton'
};

/**
 * 三角函数值 浮点 (Float) 误差钳制 (Clamp)
 * 
 * 仅当 |v| 接近 1 (误差级) 时钳到 ±1 \
 * 仅当 |v| 接近 0 (误差级) 时钳到 0 \
 * 明显越界 / NaN / Infinity 原样返回
 * @param {number} v 浮点数
 * @returns {number} 钳制后的结果
 */
function clampFloat(v) {
  if (!Number.isFinite(v)) return v; // NaN / Infinity 不钳
  if (Math.abs(v - 1) < EPS) return 1; // 1 ± ε => 1
  if (Math.abs(v) < EPS) return 0; // 0 ± ε => 0
  if (Math.abs(v + 1) < EPS) return -1; // -1 ± ε => -1
  return v;
}

/**
 * 浮点误差钳制 (Clamp) 应用于 复合的变量类型
 * @param {any} data 数值 · 列表 · 矢量 · 矩阵
 * @returns {any}
 */
export function clamp(data) {
  // 0. 普通数字 (Number)
  if (typeof data === 'number') {
    return clampFloat(data);
  }

  // 1. 非数字, 防空 (Null)
  if (data === null || typeof data !== 'object') {
    return data;
  }

  // 2. 普通数组 (List)
  if (Array.isArray(data)) {
    return data.map(item => clamp(item));
  }

  // 3. 矢量或矩阵 (Vector · Matrix)
  if (isVector(data) || isMatrix(data)) {
    data.elements.forEach((val, i, arr) => arr[i] = clampFloat(val));
    return data;
  }

  // 4. 普通对象 (Object)
  for (const key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      data[key] = clamp(data[key]);
    }
  }
  return data;
}

/**
 * 计算相邻轴余弦 (不限于 4 维)
 * 原理: 分子取前 k 项 sin, 分母取后 len-k 项(逆序) cos
 *   cos θ_VE = sin({m}/2)     / cos({p,n}/2)
 *   cos θ_EF = sin({m,n}/2)   / cos({p}/2)
 *   cos θ_FC = sin({m,n,p}/2) / cos({}/2)   // 分母为空时取 1
 * 
 * 特别地, 最高维的 cos θ_FC = sin ({m, n, p}/2)
 *
 * @param {number[], i, j} schlafli Schläfli 符号 以及 两轴的编号
 * @returns {number[]} e.g. 两条轴的夹角 余弦值
 */
function getAxisCosine(schlafli, i = -1, j) {
  const n = schlafli.length;

  if (n === 0) return 1;
  if (i === -1) {
    let res = [];
    for (let i = 0; i < n; i++) {
      res.push(getAxisCosine(schlafli, i, i + 1));
    }
    return res;
  }
  if (i < 0 || i > n || j < 0 || j > n) {
    throw new Error(`getAxisCosine: i、j 范围须在 0 ~ ${n} 内, 实际 i = ${i}, j = ${j}`);
  }
  if (i === j) return 1;
  if (i > j) return getAxisCosine(schlafli, j, i);
  if (j - i !== 1) {
    return getAxisCosine(schlafli, i, j - 1) * getAxisCosine(schlafli, j - 1, j);
  }

  if (n === 1) return clamp(Math.cos(Math.PI / schlafli[0]));
  if (i === 0) return getAxisCosine(schlafli.slice().reverse(), n - 1, n);

  const back = schlafli.slice(i).reverse();
  const front = schlafli.slice(0, i);

  const topHalfSine = getAxisCosine(back, n - i - 1, n - i);
  const baseHalfSine = getAxisCosine(front, i - 1, i);
  const baseHalfCosine = Math.sqrt(clamp(1 - baseHalfSine ** 2));

  return clamp(topHalfSine / baseHalfCosine);
}

/**
 * 计算 N 维 仿射坐标 (Affine Axes) 基向量
 * @param {number[]} schlafli 施莱夫利符号
 * @returns {MatrixX} - N 条基向量 (未归一化) 包装成 矩阵
 * 
 * 仿射 (Affine) 坐标值 (Coordinate Value):
 * e.g. N = 4: \
 * v() => sin θ_VE / cos θ_CV \
 * e() => sin θ_EF / cos θ_CE \
 * f() => sin θ_FC / cos θ_CF
 * 
 * V = (1, f, e, v) \
 * E = (1, f, e, 0) \
 * F = (1, f, 0, 0) \
 * C = (1, 0, 0, 0)
 */
function getAxes(schlafli, i = -1) {
  const n = schlafli.length;

  if (i === -1) return new MatrixX(n + 1).set(...getAxes(schlafli, 0).vecs);
  if (i < 0 || i > n) {
    throw new Error(`getAxes: i 范围须在 0 ~ ${n} 内, 实际 i = ${i}`);
  }
  if (i === n) {
    const vec = new VectorX(n + 1);
    vec.elements[0] = 1;
    return { vecs: [vec], lastValue: 1 };
  }

  const cosine = getAxisCosine(schlafli, i, i + 1);
  const { vecs: preVecs, lastValue: preValue } = getAxes(schlafli, i + 1);

  if (clamp(cosine) === 0) {
    const vec = new VectorX(n + 1);
    vec.elements[n - i] = 1;
    return { vecs: [vec, ...preVecs], lastValue: 1 };
  }

  const sine = Math.sqrt(clamp(1 - cosine ** 2));
  const vec = preVecs[0].clone();

  const value = clamp(preValue * sine / cosine);
  vec.elements[n - i] = value;

  return { vecs: [vec, ...preVecs], lastValue: preValue / cosine };
}

const isTillingMap = new Map();

function isTillingFunc(schlafli) {
  if (!isTillingMap.has(schlafli)) {
    getNormalVecs(schlafli);
  }
  return isTillingMap.has(schlafli) ? true : false;
}

/**
 * 生成 N 维 镜面法线矢量组 (Reflection Normal Vectors)
 * @param {number[]} schlafli 施莱夫利符号
 * @returns {VectorX[]} - N 条镜面法向量 (已经归一化)
 */
function getNormalVecs(schlafli) {
  const n = schlafli.length;
  const axes = getAxes(schlafli, -1);
  const det = axes.det();

  let isTilling = false;
  if (clamp(det) === 0) {
    if (!isTillingMap.has(schlafli)) {
      isTillingMap.set(schlafli, true);
    }
    isTilling = true;
    const preSchlafli = n > 1 ? schlafli.slice(0, n - 1) : [2];
    const preAxes = getAxes(preSchlafli, -1); // n 维矩阵

    // 左下角嵌入 preAxes (n x n) 到 m 的右下/左下块:
    // 行 1..n, 列 1..n 放入 preVecs 的分量
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        axes.elements[c * (n + 1) + (r + 1)] = preAxes.elements[c * n + r];
      }
    }
  }
  const mat = clamp(axes.invert().transpose());
  if (isTilling) {
    mat.elements[n * (n + 1)] = 0; // 将右上角的值 设置为 0 退化
  }

  const normalVecs = mat.toVectors().map(v => v.normalize());
  return new MatrixX(n + 1).set(...clamp(normalVecs));
}

/**
 * 生成 N 维对称群的 对称矩阵 (Reflection Matrix) 组
 * @param {number[]} schlafli 施莱夫利符号
 * @returns {MatrixX[]} - N 个 N 维反射矩阵
 * 
 * 计算原理:
 * M = I - 2vvᵀ, 其中 vvᵀ 为 v 的外积矩阵, I 为单位矩阵
 */
function getReflectionMatrices(schlafli) {
  const n = schlafli.length;
  const mat = getNormalVecs(schlafli);
  const id = MatrixX.identity(n + 1);

  const res = mat.toVectors().map(v => id.sub(MatrixX.outer(v, v).multiply(2)));
  // M = I - 2vvᵀ

  if (isTillingFunc(schlafli)) {
    const lastMat = res[n]; // 最后一个矩阵
    const translateVec = new VectorX(n + 1);
    translateVec.elements[0] = 0;
    translateVec.elements[1] = 4;
    const homogeneous = MatrixX.fromTranslation(lastMat, translateVec);
    res[n] = homogeneous;
  }
  
  return res;
}

/**
 * 生成 N 维 基向量 (V)
 * @param {number[]} schlafli 施莱夫利符号 e.g. [4, 3] / [4, 3, 3]
 * @param {string[]} rings 环序列 e.g. ['x', 'o', 'o'] / ['x', 'o', 'o', 'o']
 * @returns {VectorX} 基向量
 */
function getBasicVec(schlafli, rings) {
  const n = schlafli.length;

  if (rings.length !== n + 1) {
    throw new Error(`${RED}getBasicVec: rings 长度需为 ${n + 1}, 实际 rings: ${rings.length}${RESET}`);
  }
  const normalVecs = getNormalVecs(schlafli);
  const ringsNum = rings.map(x => {
    if (x === 'o') return 0;
    if (x === 'x') return 1;
    return Infinity; // 理论上不应传非 o/x 的字符
  });

  let isTilling = isTillingFunc(schlafli);
  let lastRing, lastVec;
  
  const vec = new VectorX(n + 1).set(...ringsNum);
  
  if (isTilling) {
    lastRing = vec.elements[n];
    vec.elements[n] = 1; // 一化环
    const vecs = normalVecs.toVectors();
    lastVec = vecs[n];
    
    const idt = new VectorX(n + 1);
    idt.elements[0] = 1;
    vecs[n] = idt;
    normalVecs.set(...vecs);
  }
  
  const basicVec = vec.applyMatrix(normalVecs.transpose().invert())
  
  if (isTilling) {
    basicVec.elements[0] = 0;
    const coeff = 2 / (lastRing - lastVec.dot(basicVec));
    basicVec.set(basicVec.multiply(coeff));
    return basicVec;
  }
  return basicVec.normalize().multiply(3);
}

export {
  isTillingFunc,
  getAxes, getNormalVecs,
  getReflectionMatrices, getBasicVec
};