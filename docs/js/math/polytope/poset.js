/**
 * 文件: js/math/polytope/poset.js
 * Poset: 偏序集基础类
 *
 * 最高维度: 6 (n 最大 6, dim 0~6, 含 exon)
 * 字段: vertexList, edgeList, faceList, cellList, teronList, petonList, exonList
 * 初始设置: 按维度 n 建 dim <= n 的字段 (0..n)
 * 校验: n 与 data 维度必须匹配 (data 不能含 dim > n 的字段)
 * faceType: 'FtoE' | 'FtoV', 初始默认 'FtoE'
 */

import { RED, RESET } from '../../data/constants.js';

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

export const MAX_DIMENSION = 6;

export const FACE_TYPES = ['FtoE', 'FtoV'];

// dim -> 字段名, 建到 MAX_DIMENSION (含): 0..6 -> vertexList..exonList
const LIST_FIELDS = [];
for (let dim = 0; dim <= MAX_DIMENSION; dim++) {
  LIST_FIELDS[dim] = dimensionElements[dimensionSymbols[dim]] + 'List';
}

// 字段名 -> 维度索引 (反向查找)
const FIELD_TO_DIM = {};
for (let dim = 0; dim <= MAX_DIMENSION; dim++) {
  FIELD_TO_DIM[LIST_FIELDS[dim]] = dim;
}

class Poset {
  /**
   * @param {number} n 维度 (1..6)
   * @param {Object} data 可选, 只取 dim <= n 的维度字段; 若含 dim > n 的字段则抛错
   *   data.faceType: 'FtoE' | 'FtoV', 默认 'FtoE'
   */
  constructor(n, data = null) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_DIMENSION) {
      throw new Error(`${RED}Poset: 维度 n 必须是 1~${MAX_DIMENSION} 的整数, 收到 ${n}${RESET}`);
    }
    this.n = n;
    this.isPoset = true;

    // 校验 data 维度匹配: 不允许出现 dim > n 的字段
    if (data) {
      for (const field in FIELD_TO_DIM) {
        if (data[field] !== undefined && FIELD_TO_DIM[field] > n) {
          throw new Error(
            `${RED}Poset: data 含维度 ${FIELD_TO_DIM[field]} 的字段 '${field}', ` +
            `但 n=${n} 只允许 dim 0~${n}${RESET}`
          );
        }
      }
    }

    // faceType: 默认 'FtoE', 校验合法值
    const faceType = (data && data.faceType) || 'FtoE';
    if (!FACE_TYPES.includes(faceType)) {
      throw new Error(
        `${RED}Poset: faceType 必须是 ${FACE_TYPES.join(' | ')}, 收到 '${faceType}'${RESET}`
      );
    }
    this.faceType = faceType;

    // 按维度建字段: 建 dim <= n 的 (0..n)
    for (let dim = 0; dim <= n; dim++) {
      const field = LIST_FIELDS[dim];
      this[field] = (data && data[field]) ? data[field] : [];
    }
  }

  /**
   * get(dim): 按维度取列表
   * @param {number} dim 0..n (0=vertex, 1=edge, 2=face, 3=cell, 4=teron, 5=peton, 6=exon)
   * @returns {Array}
   */
  get(dim) {
    if (!Number.isInteger(dim) || dim < 0 || dim > this.n) {
      throw new Error(
        `${RED}Poset.get: 维度 ${dim} 不支持 (当前 n=${this.n}, 有效 0~${this.n})${RESET}`
      );
    }
    return this[LIST_FIELDS[dim]];
  }

  getFaceType() {
    return this.faceType;
  }

  /**
   * set(dim, list): 按维度设置列表
   * @param {number} dim 0..n
   * @param {Array} list
   * @returns {Poset} this (便于链式)
   */
  set(dim, list) {
    if (!Number.isInteger(dim) || dim < 0 || dim > this.n) {
      throw new Error(
        `${RED}Poset.set: 维度 ${dim} 不支持 (当前 n=${this.n}, 有效 0~${this.n})${RESET}`
      );
    }
    if (!Array.isArray(list)) {
      throw new Error(`${RED}Poset.set: 第 ${dim} 维列表必须是数组${RESET}`);
    }
    this[LIST_FIELDS[dim]] = list;
    return this;
  }

  setFaceType(faceType) {
    if (!FACE_TYPES.includes(faceType)) {
      throw new Error(
        `${RED}Poset.setFaceType: faceType 必须是 ${FACE_TYPES.join(' | ')}, 收到 '${faceType}'${RESET}`
      );
    }
    this.faceType = faceType;
    return this;
  }

  push(dim, list) {
    if (!Number.isInteger(dim) || dim < 0 || dim > this.n) {
      throw new Error(
        `${RED}Poset.push: 维度 ${dim} 不支持 (当前 n=${this.n}, 有效 0~${this.n})${RESET}`
      );
    }
    if (!Array.isArray(list)) {
      throw new Error(`${RED}Poset.push: 第 ${dim} 维列表必须是数组${RESET}`);
    }
    this[LIST_FIELDS[dim]] = [...this[LIST_FIELDS[dim]], ...list];
    return this;
  }

  /**
   * clone(): 深拷贝 (只克隆已建字段)
   * @returns {Poset}
   */
  clone() {
    const res = new Poset(this.n).setFaceType(this.faceType);
    for (let dim = 0; dim <= this.n; dim++) {
      const field = LIST_FIELDS[dim];
      res.set(dim, this[field].map(item => Array.isArray(item) ? [...item] : item));
    }
    return res;
  }

  /**
   * pushPoset:
   * 将 子偏序集 (child) 合并进 当前累积结果 this
   * (顶点 直接追加; 边/面/体等, 按 this 现有长度 整体平移下标 再追加)
   * @param {Poset} child 待合并的子偏序集
   * @returns {Poset} 合并后的 this (原地修改, 返回 this 便于链式)
   */
  pushPoset(child) {
    if (!child || !child.isPoset) {
      throw new Error(`${RED}Poset.pushPoset: 参数必须是 Poset${RESET}`);
    }
    if (child.n >= this.n) {
      throw new Error(`${RED}Poset.pushPoset: 子偏序集维度 ${child.n} 大于当前维度 ${this.n}, 无法合并${RESET}`);
    }
    if (child.n !== this.n - 1) {
      throw new Error(`${RED}Poset.pushPoset: 子偏序集维度 ${child.n} 与当前维度 ${this.n} 不匹配, 无法合并${RESET}`);
    }

    // 顶点: 直接追加
    let lastLength = this.get(0).length;
    this.push(0, child.get(0));

    // 边/面/体/...: 按 this 现有长度 整体平移下标 再追加
    for (let d = 1; d <= child.n; d++) {
      const cur = lastLength;
      lastLength = this.get(d).length;

      this.push(d, child.get(d).map(
        v => v.map(x => x + cur)
      ));
    }
    this.push(child.n + 1, [lastLength]);

    return this;
  }

  /**
   * closeWire:
   * 创建封闭面偏序集 (Wire poset) \
   * 生成 有序顶点化 面列表 (Facelist's sort-vertices)  
   * @param {number[]} schlafli schlafli 符号
   * @param {string[]} rings 环符号
   */
  closeWire() {
    const n = this.n;

    if (n === 1) return this;

    const keys = Object.keys(this).filter(k => k.endsWith('List'));
    const [edgeKey, faceKey] = [keys[1], keys[2]];
    const [edgeList, faceList] = [this.get(1) || [], this.get(2) || []];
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
          throw new Error('Poset.closeWire: 面闭合失败, 匹配到少于 2 条边共用顶点');
        }
        if (newE.length > 2) {
          throw new Error('Poset.closeWire: 面闭合失败, 匹配到多于 2 条边共用顶点');
        }
        curE = newE[0].i + newE[1].i - curE;
        curV = edges[curE][0] + edges[curE][1] - curV;

        if (seenVertices.has(curV)) break;
        seenVertices.set(curV, true);
        newFace.push(curV);
      }
      newFaceList.push(newFace);
    }
    this.setFaceType('FtoV').set(2, newFaceList);
    return this;
  }
}

function isPoset(data) {
  return data && data.isPoset;
}

export { Poset, isPoset };