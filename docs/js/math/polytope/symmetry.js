/**
 * 文件: js/math/polytope/symmetry.js
 * 实现 生成 多胞形 对称群列表 (Symmetry Group List)
 * 实现 生成 多胞形 顶点矢量 面有序顶点化 (Facelist's sort-vertices) 偏序集 (Poset)
 */

import { RED, GREEN, RESET } from '../../data/constants.js'

import { VectorX, EPS } from '../linear/vectorX.js';
import { MatrixX } from '../linear/matrixX.js';
import {
  dimensionSymbols, dimensionElements, clamp,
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
 * @returns {any[]} - 顶点序列 偏序集 (Poset)
 */
function buildPosetList(schlafli) {
  const n = schlafli.length;
  let res = [];

  const symbols = dimensionSymbols.slice(0, n + 1);
  const keys = Object.values(dimensionElements).slice(0, n + 2).map(v => `${v}List`);
  const vertexKey = keys[0]; // `vertexList`

  if (schlafli.length === 0) {
    return {
      [vertexKey]: makeSymmetrySequence(schlafli, 0),
      [keys[1]]: [[0, 1]]
    };
  }

  // 初始化各维度列表
  for (let d = 0; d <= n + 1; d++) {
    res[keys[d]] = [];
  }

  /**
   * pushPoset:
   * 将 子偏序集 (poset) 合并进 累积结果 res \
   * (顶点 直接追加; 边/面/体等, 按 res 现有长度 整体平移下标 再追加) \
   * @param {Object} poset - 待合并的 子偏序集 (含 vertexList / edgeList / faceList 等)
   * @returns {Object} 合并后的 新偏序集 (同时 更新外部 res)
   */
  function pushPoset(poset) {
    const newPoset = { ...res };
    const vertexKey = keys[0];

    let lastLength = res[vertexKey].length;
    newPoset[vertexKey].push(...poset[vertexKey]);

    for (let d = 1; d <= n; d++) {
      const cur = lastLength;
      const nowKey = keys[d];
      lastLength = newPoset[nowKey].length;

      newPoset[nowKey].push(...(poset[nowKey].map(
        v => v.map(x => x + cur)
      )));
    }
    res = newPoset;
    return newPoset;
  }

  const sch = [...schlafli, 2, ...schlafli];
  for (let d = 0; d <= n; d++) {
    const facet = sch.slice(d + 1, d + n); // 获取维面 (facet)
    const prePoset = buildPosetList(facet);

    const shiftedSeq = prePoset[vertexKey].map(seq => [...seq].map(
      v => symbols[(symbols.indexOf(v) + d + 1) % (n + 1)]).join('')
    ); // vertexList 向高维平移 (d + 1) 个维度 (Sequence shifting)

    let newSeq = makeSymmetrySequence(schlafli, d);

    for (const seq of newSeq) {
      let newVertexList = shiftedSeq.map(v => seq + v);

      pushPoset({
        ...prePoset,
        [vertexKey]: newVertexList
      });
    }
  }
  const topKey = keys[n + 1], subTopKey = keys[n];
  let lastLength = res[subTopKey].length;
  res[topKey].push([...new Array(lastLength).fill(0).map((_, i) => i)]);

  return res;
}

/**
 * 生成偏序集 (Poset) 方法
 * @param {number[]} schlafli - schlafli 符号
 * @returns {function(VectorX): any[]} - 构建偏序集方法 函数
 */
function buildPoset(schlafli) {
  const n = schlafli.length;

  const poset = buildPosetList(schlafli);
  const mats = getReflectionMatrices(schlafli);

  const vertexKey = `${Object.values(dimensionElements)[0]}List`;
  const symbols = dimensionSymbols.slice(0, n + 1);

  const vertexList = poset[vertexKey];
  const newVertexList = [];

  const posetBuilder = (basicVec) => {
    if (!basicVec.isVectorX) {
      throw new Error(`${RED}buildPoset: basicVec 应为 VectorX 类型`);
    }
    if (basicVec.n !== n + 1) {
      throw new Error(`${RED}buildPoset: 矢量维度 需为 ${n + 1}, 实际 basicVec: ${basicVec.n}`);
    }

    const matMap = new Map();
    matMap.set('', MatrixX.identity(n + 1));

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

    return {
      ...poset,
      [vertexKey]: newVertexList
    }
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
 * @param {Object} poset - 含顶点实际坐标 的 偏序集 (vertexList / edgeList / faceList...)
 * @returns {Object} 去重后的 偏序集 (同结构, 顶点为 VectorX, 其余为下标数组)
 */
function cleanPoset(poset) {
  const keys = Object.keys(poset).filter(k => k.endsWith('List'));
  const n = keys.length - 2; // schlafli 的长度

  const newPoset = {};
  for (const key of keys) { // 初始化
    newPoset[key] = [];
  }

  // 1. 顶点去重
  const uniqueVertexs = [];
  const vMap = new Array(poset[keys[0]].length).fill(-1); // 顶点映射表

  for (let i = 0; i < poset[keys[0]].length; i++) {
    let foundIndex = -1;

    const v = poset[keys[0]][i];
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
  newPoset[keys[0]] = uniqueVertexs;

  // 2. 更高维去重
  let lastMap = vMap; // 上一维度的映射表 (旧下标 -> 新下标)
  for (let d = 1; d <= n + 1; d++) {
    const rawList = poset[keys[d]] || [];
    const cleanList = [];
    const currentMap = new Array(rawList.length).fill(-1); // 当前维度的映射表

    const seen = new Map(); // 签名 -> 新下标 (兼作去重判定)

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];

      let mappedItems = Array.isArray(item)
        ? item.map(idx => {
          if (lastMap[idx] === -1) return null;
          return lastMap[idx];
        }).filter(idx => idx !== null) // 边/面/体: 逐个重写内部下标
        : lastMap[item];                // 顶点: 直接取映射

      if (Array.isArray(mappedItems)) {
        mappedItems = [...new Set(mappedItems)]; // 去重 (兼容零长棱产生重复下标)
        if (d === 1 && mappedItems.length < 2) continue;
        if (d === 2 && mappedItems.length < 3) continue;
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
    newPoset[keys[d]] = cleanList;
  }
  return newPoset;
}

/**
 * buildWirePoset:
 * 创建封闭面偏序集 (Wire poset) \
 * 生成 有序顶点化 面列表 (Facelist's sort-vertices)  
 * @param {number[]} schlafli schlafli 符号
 * @param {string[]} rings 环符号
 */
function buildWirePoset(schlafli, rings) {
  const n = schlafli.length;

  const basicVec = getBasicVec(schlafli, rings); // 基向量
  const builder = buildPoset(schlafli); // 构造偏序集方法
  const poset = cleanPoset(builder(basicVec)); // 创建 顶点矢量偏序集 (poset) 并去重

  if (n === 0) return poset;

  const keys = Object.keys(poset).filter(k => k.endsWith('List'));
  const [edgeKey, faceKey] = [keys[1], keys[2]];
  const [edgeList, faceList] = [poset[edgeKey] || [], poset[faceKey] || []];
  const newFaceList = [];

  for (const face of faceList) {
    const newFace = [];
    const edges = [];
    for (const idx of face) {
      edges.push(edgeList[idx]);
    }

    const seenVertices = new Map();
    let curE = 0, curV = edges[0][0];
    seenVertices.set(curV, true);
    newFace.push(curV);
    while (true) {
      let newE = edges.map((v, i) => ({ v, i })).filter(edge => edge.v[0] === curV || edge.v[1] === curV);

      if (newE.length < 2) {
        throw new Error('buildWirePoset: 面闭合失败, 匹配到少于 2 条边共用顶点');
      }
      if (newE.length > 2) {
        throw new Error('buildWirePoset: 面闭合失败, 匹配到多于 2 条边共用顶点');
      }
      curE = newE[0].i + newE[1].i - curE;
      curV = edges[curE][0] + edges[curE][1] - curV;

      if (seenVertices.has(curV)) break;
      seenVertices.set(curV, true);
      newFace.push(curV);
    }
    newFaceList.push(newFace);
  }
  return {
    ...poset,
    [faceKey]: newFaceList
  }
}

export { makeSymmetrySequence, buildWirePoset };