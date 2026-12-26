/**
 * 文件: js/math/polytope/symmetry.js
 * 实现 生成 多胞形 对称群列表 (Symmetry Group List)
 * 实现 生成 多胞形 顶点矢量 面有序顶点化 (Facelist's sort-vertices) 偏序集 (Poset)
 */

import { RED, GREEN, RESET } from '../../data/constants.js'

import { EPS, VectorX, isVector } from '../linear/vectorX.js';
import { MatrixX } from '../linear/matrixX.js';
import { dimensionSymbols,
  Poset
} from './poset.js';
import {
  clamp,
  isTillingFunc,
  getReflectionMatrices,
  getBasicVec
} from './geometry.js';

/**
 * 生成 对称序列群 (Symmetry Sequence, SymmetrySeq) 列表
 * - 基于矩阵运算的轨道枚举 (数值去重硬枚举)
 * 
 * @param {number[]} schlafli 施莱夫利符号
 * @param {number} k 唯一环 所在的维数
 * @returns {string[]} 对称序列群 列表 (e.g. ['', 'e', 've'])
 */
function makeSymmetrySequence(schlafli, k) {
  const n = schlafli.length;
  const rings = new Array(n + 1).fill('o');
  rings[k] = 'x';

  const isTilling = isTillingFunc(schlafli);
  const tillingRadium = (n === 2) ? 25 : (n === 3) ? 8 : 10;

  const basicVec = getBasicVec(schlafli, rings);
  const mats = getReflectionMatrices(schlafli);

  const newVec = new VectorX(n + 2).set(...basicVec.elements, 1);

  const vecCache = [];
  function hasVec(vec) {
    for (const v of vecCache) {
      if (v.distance(vec) < EPS) return true;
    }
    vecCache.push(vec);
    return false;
  }

  const queue = [];
  let head = 0;
  vecCache.push(basicVec);
  queue.push({ seq: '', lastVec: basicVec.clone() });

  const res = [''];
  while (queue.length > head) {
    const { seq, lastVec } = queue[head++];

    for (let i = 0; i <= n; i++) {
      const newVec = lastVec.applyMatrix(mats[i]);
      if (!hasVec(newVec)) {
        if (isTilling && newVec.distance(basicVec) > tillingRadium) continue;
        queue.push({ seq: dimensionSymbols[i] + seq, lastVec: newVec });
        res.push(dimensionSymbols[i] + seq);
      }
    }
  }
  return res;
}

/**
 * 生成全环 (全截角 Omnitrunation) 多胞体的偏序集 (Poset)
 * @param {number[]} schlafli - schlafli 符号
 * @returns {Poset} - 顶点序列 偏序集 (Poset)
 */
function buildPosetList(schlafli) {
  const n = schlafli.length;

  const symbols = dimensionSymbols.slice(0, n + 1);

  if (n === 0) {
    const poset = new Poset(1).set(0, makeSymmetrySequence(schlafli, 0)).set(1, [[0, 1]]);
    return poset;
  }

  const res = new Poset(n + 1);

  const sch = [...schlafli, 2, ...schlafli];
  for (let d = 0; d <= n; d++) {
    const facet = sch.slice(d + 1, d + n); // 获取维面 (facet)
    const prePoset = buildPosetList(facet);

    const shiftedSeq = prePoset.get(0).map(seq => [...seq].map(
      v => symbols[(symbols.indexOf(v) + d + 1) % (n + 1)]).join('')
    ); // vertexList 向高维平移 (d + 1) 个维度 (Sequence shifting)

    let newSeq = makeSymmetrySequence(schlafli, d);

    for (const seq of newSeq) {
      let newVertexList = shiftedSeq.map(v => seq + v);
      let newPoset = prePoset.clone().set(0, newVertexList);

      res.pushPoset(newPoset);
    }
  }
  let lastLength = res.get(n).length;
  res.set(n + 1, [[...new Array(lastLength).fill(0).map((_, i) => i)]]);
  return res;
}

/**
 * 生成偏序集 (Poset) 方法
 * @param {number[]} schlafli - schlafli 符号
 * @returns {function(VectorX): Poset} - 构建偏序集方法 函数
 */
function buildPoset(schlafli) {
  const n = schlafli.length;

  const poset = buildPosetList(schlafli);
  const mats = getReflectionMatrices(schlafli);

  const symbols = dimensionSymbols.slice(0, n + 1);

  const vertexList = poset.get(0);
  const newVertexList = [];

  const posetBuilder = (basicVec) => {
    if (!isVector(basicVec)) {
      throw new Error(`${RED}buildPoset: basicVec 应为 VectorX 类型`);
    }
    if (basicVec.n !== n + 1) {
      throw new Error(`${RED}buildPoset: 矢量维度 需为 ${n + 1}, 实际 basicVec: ${basicVec.n}`);
    }

    const matMap = new Map().set('', MatrixX.identity(n + 1));

    const getMat = (symSeq) => {
      if (matMap.has(symSeq)) {
        return matMap.get(symSeq);
      }
      const first = symSeq[0];
      const rest = symSeq.slice(1);

      const m = clamp(mats[symbols.indexOf(first)].multiply(getMat(rest)));
      matMap.set(symSeq, m);
      return m;
    };

    for (const symSeq of vertexList) {
      const m = getMat(symSeq);
      const newVertex = basicVec.applyMatrix(m);
      newVertexList.push(clamp(newVertex));
    }

    return poset.clone().set(0, newVertexList);
  };
  return posetBuilder;
}

/**
 * cleanPoset:
 * 偏序集 (Poset) 去重
 * 
 * 顶点 按 几何距离 合并, \
 * 更高维元素 按下标映射后的元素集 以签名查重, 完全重合的 去重 \
 * 
 * (零长棱与退化面 不删除, 仅做占位) 
 * @param {Poset} poset - 含顶点实际坐标 的 偏序集 (vertexList / edgeList / faceList...)
 * @returns {Poset} 去重后的 偏序集 (同结构, 顶点为 VectorX, 其余为下标数组)
 */
function cleanPoset(poset) {
  const newPoset = new Poset(poset.n);

  // 1. 顶点去重
  const uniqueVertexs = [];
  const vMap = new Array(poset.get(0).length).fill(-1); // 顶点映射表

  for (let i = 0; i < poset.get(0).length; i++) {
    let foundIndex = -1;

    const v = poset.get(0)[i];
    for (const [j, vec] of uniqueVertexs.entries()) {
      if (vec.distance(v) < EPS) { // 距离 < EPS 视为同一点
        vMap[i] = j;
        foundIndex = j;
        break;
      }
    }

    if (foundIndex === -1) {
      vMap[i] = uniqueVertexs.length;
      uniqueVertexs.push(v);
    }
    else {
      vMap[i] = foundIndex;
    }
  }
  newPoset.set(0, uniqueVertexs);

  // 2. 更高维去重
  let lastMap = vMap; // 上一维度的映射表 (旧下标 -> 新下标)
  for (let d = 1; d <= poset.n; d++) {
    const rawList = poset.get(d) || [];
    const cleanList = [];
    const currentMap = new Array(rawList.length).fill(-1); // 当前维度的映射表

    const seen = new Map(); // 签名 -> 新下标 (兼作去重判定)

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];

      let mappedItems = Array.isArray(item)
        ? item.map(idx => {
          return lastMap[idx] !== -1 ? lastMap[idx] : null;
        }).filter(idx => idx !== null) // 边/面/体: 逐个重写内部下标
        : lastMap[item];                // 顶点: 直接取映射

      if (Array.isArray(mappedItems)) {
        mappedItems = [...new Set(mappedItems)]; // 去重 (兼容零长棱产生重复下标)
        if (d === 1 && mappedItems.length < 2) continue;
        if (d === 2 && mappedItems.length < 3) continue;
        if (mappedItems.length < d + 1) continue;
      }

      const signature = Array.isArray(mappedItems) // 唯一 Key
        ? mappedItems.join(',')
        : mappedItems;

      if (seen.has(signature)) { // 重合: 复用已存在的新下标
        currentMap[i] = seen.get(signature);
        continue;
      }

      seen.set(signature, cleanList.length);
      currentMap[i] = cleanList.length;
      cleanList.push(mappedItems); // 首次出现: 记录代表元素并占位
    }

    lastMap = currentMap;
    newPoset.set(d, cleanList);
  }
  return newPoset;
}

/**
 * buildWirePoset:
 * 创建封闭面偏序集 (Wire poset) \
 * 生成 有序顶点化 面列表 (Facelist's sort-vertices, FtoV)  
 * @param {number[]} schlafli schlafli 符号
 * @param {string[]} rings 环符号
 * @returns {Poset} 顶点序列 偏序集 (Poset)
 */
function buildWirePoset(schlafli, rings) {
  const n = schlafli.length;

  const basicVec = getBasicVec(schlafli, rings); // 基向量
  const builder = buildPoset(schlafli); // 构造偏序集方法
  const poset = cleanPoset(builder(basicVec)); // 创建 顶点矢量偏序集 (poset) 并去重

  return poset.closeWire();
}

export { buildWirePoset };
