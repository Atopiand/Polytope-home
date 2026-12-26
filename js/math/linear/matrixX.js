/**
 * 文件: js/math/linear/matrixX.js
 * N 维方阵类 (2 <= n <= 10)
 * 
 * 内部使用 列优先 (Column-Major) 存储
 */

import { RED, YELLOW, RESET } from '../../data/constants.js';
import { EPS, VectorX } from './vectorX.js';

class MatrixX {
  constructor(n, elements = null) {
    if (n < 1 || n > 5) {
      throw new Error(`${RED}MatrixX 维度限制在 1 ~ 5 之间, 收到 ${n}${RESET}`);
    }
    this.n = n;
    this.isMatrixX = true; // 通用标识
    this.isHomogeneous = false; // 齐次矩阵
    if (elements) {
      this.elements = new Float64Array(elements);
    } else {
      this.elements = new Float64Array(n * n);
    }
  }

  /**
   * 兼容 set 传入 n*n 个数字, 或者传入 n 个 VectorX (列向量)
   */
  set(...args) {
    if (args.length === 1 && args[0].isMatrixX) {
      this.elements = new Float64Array(args[0].elements);
      return this;
    } else if (args.length === this.n && args[0].isVectorX) {
      // 传入 n 个 VectorX, 每个代表一列
      let idx = 0;
      for (let col = 0; col < this.n; col++) {
        for (let row = 0; row < this.n; row++) {
          this.elements[idx++] = args[col].elements[row];
        }
      }
    } else if (args.length === this.n * this.n) {
      this.elements = new Float64Array(args);
    } else {
      throw new Error(`${RED}MatrixX.set: 参数数量或类型错误${RESET}`);
    }
    return this;
  }

  clone() {
    return new MatrixX(this.n, this.elements);
  }

  /**
   * 由 n x n 矩阵与 n 维平移矢量 构造 (n+1) x (n+1) 齐次平移矩阵
   * @param {MatrixX} mat n x n 线性变换矩阵
   * @param {VectorX} vec n 维平移矢量
   * @returns {MatrixX} (n+1) x (n+1) 齐次矩阵, 带 isHomogeneous 标记
   */
  static fromTranslation(mat, vec) {
    if (!mat.isMatrixX || !vec.isVectorX || mat.n !== vec.n) {
      throw new Error(`${RED}MatrixX.fromTranslation: 维度不匹配或类型错误${RESET}`);
    }
    const n = mat.n;
    const res = new MatrixX(n + 1);
    const E = res.elements;
    const M = mat.elements;
    const V = vec.elements;

    // 左上 n x n 线性块
    for (let col = 0; col < n; col++) {
      for (let row = 0; row < n; row++) {
        E[col * (n + 1) + row] = M[col * n + row];
      }
    }
    // 第 n 列 (最后一列) 的前 n 行 = 平移矢量
    for (let row = 0; row < n; row++) {
      E[n * (n + 1) + row] = V[row];
    }
    // 右下角 = 1
    E[n * (n + 1) + n] = 1;

    res.isHomogeneous = true;
    return res;
  }

  /**
   * 按列优先拆分为 VectorX 数组
   * @returns {VectorX[]} N 个列向量
   */
  toVectors() {
    const n = this.n;
    const res = [];
    for (let col = 0; col < n; col++) {
      // 列优先存储, 第 col 列连续存放, 直接切片
      const vec = this.elements.slice(col * n, (col + 1) * n);
      res.push(new VectorX(n).set(...vec));
    }
    return res;
  }

  static identity(n) {
    const res = new MatrixX(n);
    for (let i = 0; i < n; i++) {
      res.elements[i * n + i] = 1;
    }
    return res;
  }

  transpose() {
    const res = new MatrixX(this.n);
    const n = this.n;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        res.elements[row * n + col] = this.elements[col * n + row];
      }
    }
    return res;
  }

  /**
   * 以彩色文本形式打印矩阵到控制台 (按行对齐, 便于调试观察)
   * @param {string} [color=YELLOW] 数字使用的 ANSI 颜色码; 逗号与括号保持默认色
   * @returns {string} 恒为空字符串 (仅为兼容统一审计接口的返回约定)
   */
  toPrint(color = YELLOW) {
    const n = this.n;
    const rows = this.transpose().toVectors(); // 列优先转为行优先

    /**
     * @param {number} v 原始数值
     * @returns {number} 吸附后的数值 (非有限值原样返回)
     */
    function clamp(v) {
      if (!Number.isFinite(v)) return v; // NaN / Infinity
      if (Math.abs(v - 1) < EPS) return 1;
      if (Math.abs(v) < EPS) return 0;
      if (Math.abs(v + 1) < EPS) return -1;
      return v;
    }
    const vals = [];
    let maxInt = 0, maxFrac = 0; // 全局最大整数位宽 / 小数位宽, 用于整体对齐

    // 1. 格式化所有元素, 拆分为 [整数部分, 小数部分] 并统计最大宽度
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) {
        const v = clamp(rows[r].elements[c]);
        // 保留 4 位小数后去除末尾多余的 0 和小数点
        let s = v.toFixed(4).replace(/\.?0+$/, '');
        if (s === '-0' || s === '') s = '0'; // 修正负零与空串
        const [iPart, fPart = ''] = s.split('.');
        maxInt = Math.max(maxInt, iPart.length);
        maxFrac = Math.max(maxFrac, fPart.length);
        row.push([iPart, fPart]);
      }
      vals.push(row);
    }

    // 2. 按全局宽度补齐空格并着色, 拼接成 [ ... , ... ] 的文本行
    const lines = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) {
        const [iPart, fPart] = vals[r][c];
        const i = iPart.padStart(maxInt, ' '); // 整数右对齐
        const hasFrac = fPart.length > 0;

        // 数字本体：有小数才带小数点，否则只输出整数
        const body = hasFrac ? `${i}.${fPart}` : i;

        // 对齐宽度：整数 + 小数点 + 小数位（全局）
        const alignedWidth = maxInt + (maxFrac > 0 ? maxFrac + 1 : 0);

        // 只有数字标黄，逗号白色（默认色），尾部对齐空格在颜色之外
        const coloredNum = color + body + RESET;
        const comma = c < n - 1 ? ',' : '';
        const cell = coloredNum + RESET + comma + RESET
          + ' '.repeat(Math.max(0, alignedWidth - body.length
            + (c < n - 1 ? 0 : 1)));

        row.push(cell);
      }
      lines.push('[' + RESET + row.join('  ') + RESET + ']'); // 整行包裹方括号
    }

    console.log(lines.join('\n'));
    return '';
  }

  add(mat) {
    if (!mat.isMatrixX || this.n !== mat.n) {
      throw new Error(`${RED}MatrixX.add: 维度不匹配或非 MatrixX${RESET}`);
    }
    return new MatrixX(this.n, this.elements.map((v, i) => v + mat.elements[i]));
  }

  sub(mat) {
    if (!mat.isMatrixX || this.n !== mat.n) {
      throw new Error(`${RED}MatrixX.sub: 维度不匹配或非 MatrixX${RESET}`);
    }
    return new MatrixX(this.n, this.elements.map((v, i) => v - mat.elements[i]));
  }

  multiply(v) {
    if (typeof v === 'number') {
      const res = new MatrixX(this.n);
      res.elements = this.elements.map(x => x * v);
      return res;
    }
    const mat = v;
    if (!mat.isMatrixX) {
      throw new Error(`${RED}MatrixX.multiply: 非 MatrixX${RESET}`);
    } else if (!this.isHomogeneous && !mat.isHomogeneous) {
      if (this.n !== mat.n) {
        throw new Error(`${RED}MatrixX.multiply: 维度不匹配, 期望 ${this.n} 维, 收到 ${mat.n} 维矩阵${RESET}`);
      }
    } else {
      if (this.n !== mat.n && this.n + 1 !== mat.n && this.n !== mat.n + 1) {
        throw new Error(`${RED}MatrixX.multiply: 维度不匹配, 期望 ${this.n} 或 ${this.n} ± 1 维, 收到 ${mat.n} 维矩阵${RESET}`);
      }
    }

    // 齐次升维兼容: n x n 与 (n+1)x(n+1) isHomogeneous 相乘
    if (this.n + 1 === mat.n) {
      const n = this.n;
      const h = new MatrixX(n + 1);
      const E = h.elements;
      const M = this.elements;
      // 左上 n x n
      for (let col = 0; col < n; col++) {
        for (let row = 0; row < n; row++) {
          E[col * (n + 1) + row] = M[col * n + row];
        }
      }
      // 最后一列前 n 行为 0, 右下角 1
      E[n * (n + 1) + n] = 1;
      h.isHomogeneous = true;
      return h.multiply(mat);
    }
    if (this.n === mat.n + 1) {
      // 反向: 齐次矩阵 与 n x n 相乘 -> 把后者升维后相乘
      const n = mat.n;
      const h = new MatrixX(n + 1);
      const E = h.elements;
      const M = mat.elements;
      for (let col = 0; col < n; col++) {
        for (let row = 0; row < n; row++) {
          E[col * (n + 1) + row] = M[col * n + row];
        }
      }
      E[n * (n + 1) + n] = 1;
      h.isHomogeneous = true;
      return this.multiply(h);
    }

    const n = this.n;
    const res = new MatrixX(n);
    for (let col = 0; col < n; col++) {
      for (let row = 0; row < n; row++) {
        let sum = 0;
        for (let k = 0; k < n; k++) {
          // A[row, k] * B[k, col]
          sum += this.elements[k * n + row] * mat.elements[col * n + k];
        }
        res.elements[col * n + row] = sum;
      }
    }
    if (this.isHomogeneous && mat.isHomogeneous) {
      res.isHomogeneous = true;
    }
    return res;
  }

  // 外积
  static outer(a, b) {
    if (!a.isVectorX || !b.isVectorX || a.n !== b.n) {
      throw new Error(`${RED}outer: 维度不匹配或非 VectorX${RESET}`);
    }
    const n = a.n;
    const m = new MatrixX(n);
    for (let col = 0; col < n; col++)
      for (let row = 0; row < n; row++)
        m.elements[col * n + row] = a.elements[row] * b.elements[col];
    return m;
  }

  /**
   * 多元叉乘: 给定 n-1 个 n 维向量, 返回与它们都正交的 n 维向量
   * 结果向量的第 k 个分量 = (-1)^k * det(去掉第 k 个分量后的 (n-1)x(n-1) 矩阵)
   * 
   * @param {...VectorX} vectors n-1 个 n 维向量
   * @returns {VectorX} 叉乘结果 (n 维向量)
   */
  static cross(...vectors) {
    function clamp(v) {
      if (!Number.isFinite(v)) return v; // NaN / Infinity
      if (Math.abs(v - 1) < EPS) return 1;
      if (Math.abs(v) < EPS) return 0;
      if (Math.abs(v + 1) < EPS) return -1;
      return v;
    }

    if (vectors.length < 1) {
      throw new Error(`${RED}MatrixX.cross: 至少需要 1 个向量${RESET}`);
    }
    const first = vectors[0];
    if (!first.isVectorX) {
      throw new Error(`${RED}MatrixX.cross: 第 0 个参数非 VectorX${RESET}`);
    }
    const n = first.n;
    if (vectors.length !== n - 1) {
      throw new Error(`${RED}MatrixX.cross: 需要 ${n - 1} 个 ${n} 维向量, 收到 ${vectors.length} 个${RESET}`);
    }
    for (let i = 0; i < vectors.length; i++) {
      if (!vectors[i].isVectorX || vectors[i].n !== n) {
        throw new Error(`${RED}MatrixX.cross: 第 ${i} 个向量维度不匹配或非 VectorX${RESET}`);
      }
    }
  
    const res = new VectorX(n);
  
    for (let k = 0; k < n; k++) {
      const sub = new MatrixX(n - 1);
      const E = sub.elements;
      for (let col = 0; col < n - 1; col++) {
        const origIdx = col < k ? col : col + 1;
        for (let row = 0; row < n - 1; row++) {
          E[col * (n - 1) + row] = vectors[row].elements[origIdx];
        }
      }
      const det = sub.det();
      // 符号: (-1)^(n-1+k)
      const sign = ((n - 1 + k) % 2 === 0) ? 1 : -1;
      res.elements[k] = clamp(sign * det);
    }
  
    return res;
  }

  /**
   * 计算行列式
   * 4 维及以下闭式, 4 维以上用递归拉普拉斯展开
   */
  det() {
    const n = this.n;
    const E = this.elements;
    if (n === 1) return E[0];
    if (n === 2) return E[0] * E[3] - E[2] * E[1];
    if (n === 3) {
      return E[0] * (E[4] * E[8] - E[7] * E[5])
        - E[3] * (E[1] * E[8] - E[7] * E[2])
        + E[6] * (E[1] * E[5] - E[4] * E[2]);
    }
    if (n === 4) return this._det4();

    return this._detRecursive(E, n);
  }

  _det4() {
    const E = this.elements;
    const m00 = E[0], m10 = E[1], m20 = E[2], m30 = E[3];
    const m01 = E[4], m11 = E[5], m21 = E[6], m31 = E[7];
    const m02 = E[8], m12 = E[9], m22 = E[10], m32 = E[11];
    const m03 = E[12], m13 = E[13], m23 = E[14], m33 = E[15];

    const s0 = m00 * m11 - m10 * m01;
    const s1 = m00 * m21 - m20 * m01;
    const s2 = m00 * m31 - m30 * m01;
    const s3 = m10 * m21 - m20 * m11;
    const s4 = m10 * m31 - m30 * m11;
    const s5 = m20 * m31 - m30 * m21;

    const c5 = m22 * m33 - m32 * m23;
    const c4 = m12 * m33 - m32 * m13;
    const c3 = m12 * m23 - m22 * m13;
    const c2 = m02 * m33 - m32 * m03;
    const c1 = m02 * m23 - m22 * m03;
    const c0 = m02 * m13 - m12 * m03;

    return s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0;
  }

  _detRecursive(E, n) {
    if (n === 1) return E[0];
    if (n === 2) return E[0] * E[3] - E[2] * E[1]; // 递归到底层用 2x2 闭式

    let sum = 0;
    for (let col = 0; col < n; col++) {
      const sub = new Float64Array((n - 1) * (n - 1));
      let idx = 0;
      for (let c = 0; c < n; c++) {
        if (c === col) continue;
        for (let r = 1; r < n; r++) {
          sub[idx++] = E[c * n + r];
        }
      }
      const sign = (col % 2 === 0) ? 1 : -1;
      sum += sign * E[col * n + 0] * this._detRecursive(sub, n - 1);
    }
    return sum;
  }

  /**
   * 求逆矩阵 (支持 n=2,3,4 的伴随矩阵法，n>4 暂抛错)
   */
  invert() {
    const n = this.n;
    if (n > 4) throw new Error(`${RED}MatrixX.invert: 暂不支持 > 4 维的求逆${RESET}`);

    const det = this.det();
    if (Math.abs(det) < 1e-12) throw new Error(`${RED}MatrixX.invert: 矩阵不可逆 (Det = 0)${RESET}`);

    const invDet = 1.0 / det;
    const E = this.elements;
    const res = new MatrixX(n);

    if (n === 1) {
      res.elements[0] = invDet;
      return res;
    }

    if (n === 2) {
      res.elements[0] = E[3] * invDet;
      res.elements[1] = -E[1] * invDet;
      res.elements[2] = -E[2] * invDet;
      res.elements[3] = E[0] * invDet;
      return res;
    }

    if (n === 3) {
      res.elements[0] = (E[4] * E[8] - E[7] * E[5]) * invDet;
      res.elements[1] = -(E[1] * E[8] - E[7] * E[2]) * invDet;
      res.elements[2] = (E[1] * E[5] - E[4] * E[2]) * invDet;
      res.elements[3] = -(E[3] * E[8] - E[6] * E[5]) * invDet;
      res.elements[4] = (E[0] * E[8] - E[6] * E[2]) * invDet;
      res.elements[5] = -(E[0] * E[5] - E[3] * E[2]) * invDet;
      res.elements[6] = (E[3] * E[7] - E[6] * E[4]) * invDet;
      res.elements[7] = -(E[0] * E[7] - E[6] * E[1]) * invDet;
      res.elements[8] = (E[0] * E[4] - E[3] * E[1]) * invDet;
      return res;
    }

    if (n === 4) {
      // 列优先存储下:
      // 行索引 r, 列索引 c => E[c * 4 + r]
      // 对应数学矩阵元素 M[r][c]
      const m00 = E[0], m01 = E[4], m02 = E[8], m03 = E[12];
      const m10 = E[1], m11 = E[5], m12 = E[9], m13 = E[13];
      const m20 = E[2], m21 = E[6], m22 = E[10], m23 = E[14];
      const m30 = E[3], m31 = E[7], m32 = E[11], m33 = E[15];

      // 2x2 子式 (用 |a b; c d| = ad - bc)
      const s0 = m00 * m11 - m10 * m01;
      const s1 = m00 * m12 - m10 * m02;
      const s2 = m00 * m13 - m10 * m03;
      const s3 = m01 * m12 - m11 * m02;
      const s4 = m01 * m13 - m11 * m03;
      const s5 = m02 * m13 - m12 * m03;

      const c5 = m22 * m33 - m32 * m23;
      const c4 = m21 * m33 - m31 * m23;
      const c3 = m21 * m32 - m31 * m22;
      const c2 = m20 * m33 - m30 * m23;
      const c1 = m20 * m32 - m30 * m22;
      const c0 = m20 * m31 - m30 * m21;

      // 计算逆矩阵的每个元素 A⁻¹ = (1/det) * A*
      // 注意列优先: res.elements[col * 4 + row]

      // 这里 AI 还是展开了原式
      // 第一行
      res.elements[0] = (m11 * (m22 * m33 - m32 * m23) - m12 * (m21 * m33 - m31 * m23) + m13 * (m21 * m32 - m31 * m22)) * invDet;
      res.elements[4] = -(m01 * (m22 * m33 - m32 * m23) - m02 * (m21 * m33 - m31 * m23) + m03 * (m21 * m32 - m31 * m22)) * invDet;
      res.elements[8] = (m01 * (m12 * m33 - m32 * m13) - m02 * (m11 * m33 - m31 * m13) + m03 * (m11 * m32 - m31 * m12)) * invDet;
      res.elements[12] = -(m01 * (m12 * m23 - m22 * m13) - m02 * (m11 * m23 - m21 * m13) + m03 * (m11 * m22 - m21 * m12)) * invDet;

      // 第二行
      res.elements[1] = -(m10 * (m22 * m33 - m32 * m23) - m12 * (m20 * m33 - m30 * m23) + m13 * (m20 * m32 - m30 * m22)) * invDet;
      res.elements[5] = (m00 * (m22 * m33 - m32 * m23) - m02 * (m20 * m33 - m30 * m23) + m03 * (m20 * m32 - m30 * m22)) * invDet;
      res.elements[9] = -(m00 * (m12 * m33 - m32 * m13) - m02 * (m10 * m33 - m30 * m13) + m03 * (m10 * m32 - m30 * m12)) * invDet;
      res.elements[13] = (m00 * (m12 * m23 - m22 * m13) - m02 * (m10 * m23 - m20 * m13) + m03 * (m10 * m22 - m20 * m12)) * invDet;

      // 第三行
      res.elements[2] = (m10 * (m21 * m33 - m31 * m23) - m11 * (m20 * m33 - m30 * m23) + m13 * (m20 * m31 - m30 * m21)) * invDet;
      res.elements[6] = -(m00 * (m21 * m33 - m31 * m23) - m01 * (m20 * m33 - m30 * m23) + m03 * (m20 * m31 - m30 * m21)) * invDet;
      res.elements[10] = (m00 * (m11 * m33 - m31 * m13) - m01 * (m10 * m33 - m30 * m13) + m03 * (m10 * m31 - m30 * m11)) * invDet;
      res.elements[14] = -(m00 * (m11 * m23 - m21 * m13) - m01 * (m10 * m23 - m20 * m13) + m03 * (m10 * m21 - m20 * m11)) * invDet;

      // 第四行
      res.elements[3] = -(m10 * (m21 * m32 - m31 * m22) - m11 * (m20 * m32 - m30 * m22) + m12 * (m20 * m31 - m30 * m21)) * invDet;
      res.elements[7] = (m00 * (m21 * m32 - m31 * m22) - m01 * (m20 * m32 - m30 * m22) + m02 * (m20 * m31 - m30 * m21)) * invDet;
      res.elements[11] = -(m00 * (m11 * m32 - m31 * m12) - m01 * (m10 * m32 - m30 * m12) + m02 * (m10 * m31 - m30 * m11)) * invDet;
      res.elements[15] = (m00 * (m11 * m22 - m21 * m12) - m01 * (m10 * m22 - m20 * m12) + m02 * (m10 * m21 - m20 * m11)) * invDet;

      return res;
    }
  }
}

/**
 * 通用判断: 是否是矩阵
 */
function isMatrix(data) {
  return data && data.isMatrixX;
}

export { MatrixX, isMatrix };