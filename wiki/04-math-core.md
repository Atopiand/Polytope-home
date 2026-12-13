# 04 · 数学内核

本文件覆盖 `js/math/` 与 `js/data/shapes.js`。这是项目“手推数学”的代码化部分，也是唯一可以完全脱离浏览器运行的部分。

阅读顺序建议：**数据约定 → VectorX → MatrixX → transform（旧法）→ geometry（新法基础）→ symmetry（新法主体）**。

---

## 1. 数据约定

### 1.1 偏序集（Poset）

项目里“偏序集”是一个**扁平的、按维度命名的对象**：

```js
{
  vertexList: [VectorX | [x,y,z] | Vector3, ...],
  edgeList:   [[i, j], ...],              // 顶点下标对
  faceList:   [[i, j, k, ...], ...],      // 顶点下标环
  cellList:   [[faceIndex, ...], ...],    // 面下标集合（3D 时由 buildPosetList 追加）
  // 更高维：teronList / petonList / ...
}
```

- **旧法**的 `Doe/Tet/Peg` 是三元组 `[vertexList, edgeList, faceList]`，顶点为普通数组；
- **新法**的顶点是 `VectorX`（维度 `n+1`），其余维度是下标数组；
- 渲染层 `make3DShapeFromPoset` 对三种顶点格式做了兼容（`isVectorX` / `isVector3` / 数组）。

### 1.2 手写形状数据

| 形状 | 文件位置 | 规模 | 用途 |
| --- | --- | --- | --- |
| `Doe` | [shapes.js L9-L64](file:///workspace/docs/js/data/shapes.js#L9-L64) | 20 V / 30 E / 12 个五边形面 | 基本砖块，所有 120-cell 场景都由它变换而来 |
| `Tet` | [shapes.js L67-L87](file:///workspace/docs/js/data/shapes.js#L67-L87) | 4 V / 6 E / 4 个三角形面 | `120cells/V` 的旋转/平移到对称源 |
| `Peg` | [shapes.js L90-L107](file:///workspace/docs/js/data/shapes.js#L90-L107) | 5 V / 5 E / 2 个面（正反） | `120cells/F` 的对称源；位于 `y = 0` 平面 |

`Peg` 只有两个“面”且顶点共面，导致 `vecToElement` 的顶点平均值退化为零向量，此时它会走**叉积回退分支**得到平面法线（见 §4.2）。这是刻意的设计，用于提供“面方向”。

`Gissid`（大星形十二面体）的完整数据保存在 [shapes.js L111-L200](file:///workspace/docs/js/data/shapes.js#L111-L200) 的块注释中，尚未启用。

### 1.3 坐标系

- **直角系 XYZ**：Three.js 世界坐标，渲染层使用；
- **仿射系 VEF**：以某个“顶点—棱—面”方向为三条基轴，`affined()` 负责两者互转；
- **N 维仿射坐标**：新法中顶点是 `VectorX(n+1)`，比几何维数多一维以承载仿射/齐次信息；基向量构造中第 0 分量恒为 1（见 §5.4）。

---

## 2. `VectorX`：N 维向量

文件：[linear/vectorX.js](file:///workspace/docs/js/math/linear/vectorX.js)

### 2.1 设计

```js
class VectorX {
  constructor(n, elements = null) {
    if (n < 1 || n > 10) throw ...
    this.n = n;
    this.isVectorX = true;          // 结构化类型标识
    this.elements = new Float64Array(elements ?? n);
  }
}
```

- 维度上限 10（类本身硬限制）；但 polytope 流程受 `dimensionSymbols` 仅 9 个符号约束，实际 `schlafli` 长度 ≤ 8、向量维数 ≤ 9；
- `Float64Array` 存储，避免普通数组的装箱开销；
- `isVectorX` 标记用于鸭子类型判断（`isVector()`、渲染层格式兼容）。

### 2.2 方法语义

| 方法 | 说明 | 是否原地 |
| --- | --- | --- |
| `set(...values)` | 参数个数必须等于 `n` | 是 |
| `clone()` | 深拷贝 | 否（新对象） |
| `length()` | 欧氏长度 | — |
| `distance(v)` | 欧氏距离，维度/类型不匹配抛错 | — |
| `normalize()` | 长度 ≤ `EPS` 时告警并原样返回，否则原地归一化 | 是 |
| `dot(v)` / `add(v)` / `sub(v)` | 点积/加减，`add/sub` 返回新向量 | 否 |
| `applyMatrix(mat)` | **左乘**：`M · v` | 否 |
| `toArray()` | 转普通数组 | 否 |

`applyMatrix` 的实现直接按列优先取值：

```js
sum += mat.elements[col * n + row] * this.elements[col];
```

`EPS = 1e-10` 是全项目的浮点判等基准（去重、钳制、归一化保护都用它）。

---

## 3. `MatrixX`：N 维方阵

文件：[linear/matrixX.js](file:///workspace/docs/js/math/linear/matrixX.js)

### 3.1 存储约定（重要）

**内部一律列优先（Column-Major）**：数学元素 `M[row][col]` 存放在 `elements[col * n + row]`。

这与 `VectorX.applyMatrix`、`MatrixX.multiply`、`toVectors()` 全部一致。但有两个“例外入口”必须记住：

| 入口 | 约定 | 说明 |
| --- | --- | --- |
| `new MatrixX(n, arr)` | 直接当作列优先数组 | 调用方负责顺序 |
| `mat.set(...n*n 个数字)` | 直接当作列优先数组 | 与数学书写习惯相反 |
| `mat.set(...n 个 VectorX)` | 每个 `VectorX` 是一**列** | 便于用列向量拼矩阵 |
| `new THREE.Matrix4().set(...)` | **行优先**（Three 的约定） | 所以 `transform.js` 里多处 `.transpose()` 来对齐 |

[transform.js 顶部注释](file:///workspace/docs/js/math/transform.js#L13-L22) 专门记录了这个坑。

### 3.2 方法语义

| 方法 | 说明 |
| --- | --- |
| `clone()` | 深拷贝 |
| `toVectors()` | 按列切成 `n` 个 `VectorX` |
| `MatrixX.identity(n)` | 单位阵 |
| `transpose()` | 转置，返回新矩阵 |
| `add/sub(mat)` | 逐元素加减，维度校验 |
| `multiply(number)` | 数乘，返回新矩阵 |
| `multiply(mat)` | 矩阵乘，按列优先三重循环 |
| `MatrixX.outer(a, b)` | 外积 `a bᵀ`，用于 Householder 反射 |
| `det()` | 行列式：n=1/2/3/4 用闭式，n>4 用拉普拉斯递归展开 |
| `invert()` | 逆矩阵：**仅支持 n ≤ 4**，n=4 用展开的伴随矩阵；`|det| < 1e-12` 抛错 |

> `det()` 的 n=4 闭式使用 `s0..s5 / c0..c5` 分块（2×2 子式）计算；`invert()` 的 n=4 则把 16 个余子式全部展开，注释里也承认“AI 还是展开了原式”。

### 3.3 已知限制

- `invert()` 对 n > 4 直接抛错 → **4D 以上的 CRPs 无法求逆**，但 `getNormalVecs` 对 4D 恰好需要 n+1=5 维矩阵求逆。这是当前数学层支持 4D 的关键瓶颈（见 §6.4）。
- `set()` 在 `args[0]` 不存在时会先读 `args[0].isVectorX` 而抛 `TypeError`（非受控错误）。

---

## 4. `transform.js`：旧法变换体系

文件：[math/transform.js](file:///workspace/docs/js/math/transform.js)。依赖 `three`（只用 `Vector3/Matrix4` 做矩阵容器）。

### 4.1 仿射坐标系 `affined(source)`

```js
affined(source) -> THREE.Matrix4   // 返回 D⁻¹
```

1. 取 `source`（`[V, E, F]`）第一个面的 `(vertex, edge, face)` 三个方向向量；
2. 用它们作为**列**构造基变换矩阵 `D`（VEF → XYZ）；
3. 返回 `D.invert()`。

配合渲染层的 `A = T · R · D⁻¹ · S · D`：先在 VEF 系内缩放（`S`），再回到 XYZ 系（`D⁻¹ D`），最后旋转/平移。

### 4.2 `vecToElement(source, sets)`

计算一组顶点下标的**平均向量**，并带退化保护：

- 逐个做增量平均：`res = (res * cnt + v) / (cnt + 1)`；
- 若结果长度 `< 0.001`（如正多边形所有顶点平均到原点），改用前两个顶点的**叉积归一化**作为法线。

这是 `Peg` 能提供“面方向”的原因，也是 `Doe` 面心向量（外法线方向）的来源。

### 4.3 `getDirectionId(source, mode, ...ids)`

按“以谁为基准”取出 `(vertex, edge, face)` 三个代表向量，结果均已 `vecToElement`：

| mode | vertex | edge | face |
| --- | --- | --- | --- |
| `'face'` | `face` 的第一个顶点 | `face` 的前两个顶点 | `faceList[id]` |
| `'edge'` | `edge` 的第一个顶点 | `edgeList[id]` | 包含该棱的面（第 `id2` 个） |
| `'vertex'` | `[id]` | 包含该顶点的第一条棱 | 包含该棱的面 |

> 代码中 `edge = [...face, face[0]].slice(id2, 2)` 在 `id2 = 1` 时只会得到一个顶点，这是当前实现的粗糙处；现有调用都只传一个 id（`id2 = 0`），因此不受影响。

### 4.4 `getModeVector(source, modes, ...ids)`

把“方向模式”映射成一对有序向量 `[primary, secondary]`，供 `Rotator` 建立正交标架：

| mode / mode2 | 返回 |
| --- | --- |
| `'face'`（无）/ `['face','edge']` | `[face, edge]` |
| `['face','vertex']` | `[face, vertex]` |
| `'edge'`（无）/ `['edge','vertex']` | `[edge, vertex]` |
| `['edge','face']` | `[edge, face]` |
| `'vertex'`（无）/ `['vertex','face']` | `[vertex, face]` |
| `['vertex','edge']` | `[vertex, edge]` |
| `'triconvergency'` | `[edge - vertex, edge]` |
| `'biconvergency'` | `[vertex - face, face]` |

未覆盖的组合返回 `undefined`，`Rotator` 随后会因解构失败而报错。

### 4.5 三大矩阵生成函数

#### `Scalar(aSource, mode = 'identity', k = 1)`

缩放（更准确地说是“沿某一维度方向做截角/收缩”）。先从 `source` 反推对称群参数：

```js
m = faceList[0].length;                 // 面边数
n = faceList.length * m / vertexCount;  // 每个顶点周围的面数
am = π/m, an = π/n;
cos θ_EF = cos(an) / sin(am);
cos θ_VF = 1 / tan(an) / tan(am);
cos θ_VE = cos(am) / sin(an);
```

模式与几何含义：

| mode | 行为 |
| --- | --- |
| `'identity'` | 单位阵（短路返回） |
| `'face'` | 沿面方向按 `k` 缩放（矩阵填好后 `.transpose()` 对齐列优先） |
| `'edge'` | 沿棱方向缩放，使用 `a = cos²θ_EF` |
| `'vertex'` | 沿顶点方向缩放，使用 `b = cos²θ_VF`、`c = cos²θ_VE` |
| `'triconvergency'` | 三面汇聚型截角：`alpha = asin(Φ/√3)`，再复合 `Scalar(Doe,'edge',sin α)` |
| `'biconvergency'` | 双面汇聚型截角：`alpha = 72°`，再复合 `Scalar(Doe,'face',sin α)` |

注意后两种模式**硬编码了 `Doe`**，因此只对十二面体尺寸成立。

#### `Rotator(aSource, bSource, aMode, bMode, ...ids)`

构造把 `aSource` 的某个方向标架对齐到 `bSource` 某个方向的旋转：

1. 从 `aMode` 取 `(r_a, u_a)`，从 `bMode` 取 `(r_b, u_b)`；
2. 归一化后把 `u` 正交化为 `(r × u) × r`；
3. `t = r × u`，得到两组单位正交基 `A = [r_a, u_a, t_a]`、`B = [r_b, u_b, t_b]`；
4. 返回 `B · A⁻¹`。

因为 `A/B` 都是正交矩阵，`A⁻¹ = Aᵀ`，结果是一个纯旋转。

#### `Translator(aSource, bSource, aMode, bMode, k = 1, id)`

把“砖块”沿 `bSource` 的某个方向平移，距离为 `|aVec| · k`：

- `aVec` 取 `aSource` 的**第一个**面/棱/顶点（`faceList[0]`、`edgeList[0]`、顶点 0），代表砖块自身的特征长度；
- `bVec` 取 `bSource` 中下标为 `id` 的面/棱/顶点，方向即平移方向；
- 返回平移矩阵 `T(vec)`，其中 `vec = normalize(bVec) * |aVec| * k`。

`bMode === 'identity'` 时短路返回单位阵。

### 4.6 调用示例（120-cell-C 的第 1 层）

[sceneC.js L58-L70](file:///workspace/docs/js/view/sceneC.js#L58-L70)：

```js
makeShapeTransformed(
  Doe,
  Scalar(Doe, 'face', PHI / 2),                          // 沿面方向缩放 Φ/2
  Rotator(Doe, Doe, 'face', ['face', 'vertex'], id),     // 把面标架转到目标顶点标架
  Translator(Doe, Doe, 'face', 'face', SQ5 * PHI / 2, id),// 沿目标面法线平移
  { colours: GREEN_1, ... },
  target
);
```

---

## 5. `polytope/geometry.js`：N 维几何基础

文件：[math/polytope/geometry.js](file:///workspace/docs/js/math/polytope/geometry.js)

### 5.1 维度符号

```js
dimensionSymbols = 'vefctpxzy';
dimensionElements = {
  v: 'vertex', e: 'edge', f: 'face', c: 'cell', t: 'teron',
  p: 'peton', x: 'exon', z: 'zetton', y: 'yetton'
};
```

对称序列（如 `"vef"`）就是这些符号的拼接；反向也用于生成 `vertexList/edgeList/...` 的键名。

### 5.2 `clamp(data)`：浮点误差钳制

对数字、数组、`VectorX`、`MatrixX`、普通对象**递归就地**处理：

| 条件 | 结果 |
| --- | --- |
| `|v - 1| < EPS` | `1` |
| `|v| < EPS` | `0` |
| `|v + 1| < EPS` | `-1` |
| `NaN / Infinity` | 原样返回 |
| 明显越界 | 原样返回 |

它让 `sin/cos/sqrt` 链式运算不会因为 `1.0000000000000002` 之类误差破坏后续 `Math.acos`、除法与去重。

### 5.3 `getAxisCosine(schlafli, i, j)`

计算第 `i` 与第 `j` 条轴夹角的余弦（Gram 矩阵的非对角元），支持任意维：

- `i = -1`：返回所有**相邻**轴的余弦数组 `[cos(0,1), cos(1,2), ...]`；
- `i === j` → 1；`i > j` → 交换；
- 非相邻（`j - i > 1`）→ 递归拆成相邻乘积：`cos(i,j) = cos(i,j-1) · cos(j-1,j)`；
- 相邻时：
  - `n === 1` → `cos(π / s[0])`；
  - `i === 0` → 反转符号后递归；
  - 一般情形：`topHalfSine = 后缀的相邻余弦`，`baseHalfSine = 前缀的相邻余弦`，`baseHalfCosine = √(1 - baseHalfSine²)`，结果 `clamp(topHalfSine / baseHalfCosine)`。

直观理解：它把施莱夫利符号视为一条“链”，每个二面角由后缀的正弦半角除以前缀的余弦半角递归得到。`{4,3}` 时相邻余弦为 `cos(π/4)=√2/2` 与 `cos(π/3)=1/2`。

### 5.4 `getAxes(schlafli, i = -1)`

生成 N 维仿射坐标的基向量（未归一化），返回 `{ vecs, lastValue }`；`i = -1` 时把 `vecs` 作为**列**装进 `MatrixX(n+1)`。

递推（从最高维 `i = n` 向低维）：

```
i = n:      v_n = [1, 0, ..., 0]，lastValue = 1
cos = cos(θ_{i,i+1})
若 cos == 0:  v_i = e_{n-i}，lastValue = 1
否则:        v_i = v_{i+1}，并在第 (n-i) 位填 lastValue_{i+1} · sin/cos
             lastValue_i = lastValue_{i+1} / cos
```

最终返回 `n+1` 条基向量，按递推顺序作为列填入 `MatrixX(n+1)`；基向量的第 0 分量恒为 1（对应注释中的 `V=(1,f,e,v)` 等仿射坐标写法），其余分量由 `sin/cos` 递推得到。

### 5.5 `getNormalVecs(schlafli)`

```js
axes.invert().transpose()  →  每列归一化  →  装入 MatrixX(n+1)
```

几何意义：镜面法线是仿射基矩阵的**逆转置**列。返回类型是 `MatrixX`（注释写的是 `VectorX[]`，以代码为准）。

### 5.6 `getReflectionMatrices(schlafli)`

对每条单位法线 `v` 构造 Householder 反射：

```
M = I − 2 v vᵀ
```

返回 `n+1` 个 `MatrixX`，对应 `n+1` 个生成元（也就是施莱夫利符号的每个节点/环位）。

### 5.7 `getBasicVec(schlafli, rings)`

把环序列变成初始顶点：

1. `rings` 长度必须为 `n+1`，否则抛错；
2. `'x' → 1`、`'o' → 0`（其他字符 → `Infinity`，属于未定义行为）；
3. 用 `normalVecs.transpose().invert()` 左乘该 0/1 向量；
4. `clamp` 后返回 `VectorX`。

> 注意：这一步对 `n+1` 维矩阵求逆。3D 时是 4×4（支持），4D 时是 5×5（`MatrixX.invert` 不支持）——这是“数学层声称通用、实际 4D 会抛错”的根因。

---

## 6. `polytope/symmetry.js`：偏序集生成

文件：[math/polytope/symmetry.js](file:///workspace/docs/js/math/polytope/symmetry.js)。只导出 `buildWirePoset`，其余为内部函数。

### 6.1 流水线总览

```mermaid
flowchart LR
    A["getBasicVec"] --> D["buildPoset → builder(basicVec)"]
    B["buildPosetList<br/>符号序列"] --> D
    C["getReflectionMatrices"] --> D
    D --> E["cleanPoset"]
    E --> F["buildWirePoset 面排序"]
    F --> G["{ vertexList, edgeList, faceList, cellList }"]
```

### 6.2 `makeSymmetrySequence(schlafli, k)`

给定“唯一环”位置 `k`，用 **BFS + 数值去重** 枚举该环对应的轨道：

```js
rings = ['o'...]; rings[k] = 'x';
basicVec = getBasicVec(schlafli, rings);
queue = [{ seq: '', lastVec: basicVec }];

while (queue 非空) {
  for (i = 0..n) {
    newVec = lastVec · mats[i];       // 施加第 i 个反射
    if (newVec 与所有已见向量距离 ≥ EPS) {
      res.push(dimensionSymbols[i] + seq);
      queue.push({ seq: 新序列, lastVec: newVec });
    }
  }
}
```

- 序列是**前插**的（新生成元加在头部），因此序列的字符顺序对应矩阵乘积顺序；
- 去重是 `O(已见数量)` 的线性扫描，对 120-cell 级别的群会较慢；
- 返回顺序（BFS 顺序）决定了后续顶点下标，**改动枚举顺序会改变模型的面绕向与编号**。

### 6.3 `buildPosetList(schlafli)`

生成**纯组合结构**（顶点仍是对称序列字符串）：

1. 键名：`Object.values(dimensionElements).slice(0, n+2).map(v => v + 'List')`，即 3D 时为 `vertexList/edgeList/faceList/cellList`；
2. 构造扩展符号 `sch = [...schlafli, 2, ...schlafli]`；
3. 对 `d = 0..n`：
   - 取 facet：`sch.slice(d + 1, d + n)`（长度 `n-1`）；
   - 递归 `buildPosetList(facet)` 得到子偏序集；
   - 把子偏序集的顶点序列**维度平移** `(d+1) mod (n+1)`；
   - 用 `makeSymmetrySequence(schlafli, d)` 生成该维度的所有序列，拼成 `seq + shiftedSeq`；
   - `pushPoset` 合并：顶点直接追加，高维元素按当前长度整体偏移下标；
4. 最后追加一个最高维元素（`cellList`），内容为所有面下标。

`pushPoset` 的下标偏移逻辑是保证“每个子偏序集的局部下标”能拼进“全局下标”的关键：

```js
let lastLength = res.vertexList.length;
newPoset.vertexList.push(...poset.vertexList);
for (d = 1..n) {
  const cur = lastLength;
  const nowKey = keys[d];
  lastLength = newPoset[nowKey].length;
  newPoset[nowKey].push(...poset[nowKey].map(v => v.map(x => x + cur)));
}
```

> 空符号 `[]` 是递归基：返回 `{ vertexList: [''], edgeList: [[0,1]] }`，即一个“退化棱”。

### 6.4 `buildPoset(schlafli)`

返回一个**闭包** `posetBuilder(basicVec)`，把符号序列变成真实坐标：

- 校验 `basicVec.isVectorX` 且维度为 `n+1`；
- `matMap` 记忆化：`'' → I`，`symSeq` 的矩阵 = `mats[首字符] · getMat(剩余)`；
- 对 `buildPosetList` 得到的每个序列，计算 `newVertex = basicVec · M` 并 `clamp`；
- 返回 `{ ...poset, vertexList: newVertexList }`。

因为每个顶点只做一次矩阵乘（且子序列矩阵被缓存），避免了“逐字符连乘”的重复计算。

### 6.5 `cleanPoset(poset)`

去重，返回同结构的新偏序集：

1. **顶点**：两两比较 `distance < EPS`，相同则复用旧下标；`vMap[旧] = 新`；
2. **高维（d = 1..n+1）**：
   - 用上一维 `lastMap` 重写内部下标，过滤 `-1`；
   - `Set` 去重（合并零长棱造成的重复下标）；
   - 丢弃顶点数 `< 2` 的棱、`< 3` 的面；
   - 用 `mappedItems.join(',')` 作为签名，重复者复用新下标；
   - 生成当前维 `currentMap` 供下一维使用。

> 注意：被丢弃的元素在 `currentMap` 中保留 `-1`，下一维遇到它会通过 `filter` 剔除；这保证“退化元素不会污染更高维”。

### 6.6 `buildWirePoset(schlafli, rings)`

最终对外的“一键生成”：

```js
basicVec = getBasicVec(schlafli, rings);
builder  = buildPoset(schlafli);
poset    = cleanPoset(builder(basicVec));
if (n === 0) return poset;
// 面顶点排序
for (每个 face 的棱下标集合) {
  从 edges[0][0] 出发，沿“恰好 2 条棱共用当前顶点”的规则行走，
  每次切换到另一条棱、取另一个端点，直到回到已见顶点；
  得到有序顶点环 newFace；
}
返回 { ...poset, faceList: newFaceList }
```

- 该算法要求每个面是**简单闭合环**（每个顶点度数恰为 2）；否则抛 `buildWirePoset: 面闭合失败...`；
- 排序后的 `faceList` 才能被渲染层的“扇形三角剖分”正确使用；
- `n === 0` 时直接返回，避免访问不存在的 `edge/face` 键。

### 6.7 一个具体例子：`{4,3}` + `['x','o','x']`

`test/test.mjs` 与 `CRPs/4,3` 的调用路径：

1. `getBasicVec([4,3], ['x','o','x'])`：环序列 `[1,0,1]` 经法线矩阵逆转置 → 4 维齐次坐标基向量；
2. `getReflectionMatrices([4,3])`：3 条镜面法线 → 3 个 4×4 反射矩阵；
3. `buildPosetList([4,3])`：生成 `vertexList`（对称序列字符串）、`edgeList`、`faceList`、`cellList`；
4. `buildPoset` 闭包：每个序列 → 矩阵乘积 → 4 维顶点；
5. `cleanPoset`：合并浮点重复顶点，重建各维下标；
6. `buildWirePoset`：把每个面的棱集合排成顶点环；
7. `make3DShapeFromPoset`：取前 3 个分量渲染（4D 的第 4 分量被丢弃）。

> 因此当前 `CRPs` 场景本质上是 **4D 齐次坐标 → 3D 直接截断**，不是透视/球极投影。这是后续最值得改进的点之一。

---

## 7. 数学层 API 一览

| 函数 | 签名 | 返回 | 依赖 |
| --- | --- | --- | --- |
| `VectorX` | `new VectorX(n, elements?)` | 向量 | — |
| `MatrixX` | `new MatrixX(n, elements?)` | 方阵（列优先） | VectorX |
| `affined` | `(source)` | `THREE.Matrix4`（`D⁻¹`） | three |
| `Scalar` | `(aSource, mode, k)` | `Matrix4` | three |
| `Rotator` | `(aSource, bSource, aMode, bMode, ...ids)` | `Matrix4` | three |
| `Translator` | `(aSource, bSource, aMode, bMode, k, id)` | `Matrix4` | three |
| `vecToElement` | `(source, sets)` | `Vector3` | three |
| `clamp` | `(data)` | 同类型（就地） | VectorX/MatrixX |
| `getReflectionMatrices` | `(schlafli)` | `MatrixX[]` | MatrixX |
| `getBasicVec` | `(schlafli, rings)` | `VectorX` | MatrixX |
| `buildWirePoset` | `(schlafli, rings)` | `poset` | 全部 |

---

## 8. 数学层的正确性边界

| 能力 | 状态 |
| --- | --- |
| 3D 正多面体 `{p,q}` 生成 | ✅ 已验证（`{3,3}`、`{4,3}`、`{5,3}` 场景） |
| 3D 截角/环变体 | ✅ 由 `rings` 控制 |
| 4D 偏序集组合结构 | ✅ `buildPosetList` 递归支持 |
| 4D 顶点坐标 | ❌ `getBasicVec` 需要 5×5 求逆，`MatrixX.invert` 不支持 |
| 4D 渲染 | ❌ 渲染层只取前 3 分量 |
| 矩阵求逆 > 4 维 | ❌ 显式抛错 |
| 大规模群性能 | ⚠️ 去重为 O(N²)，120-cell 级会明显变慢 |

改进建议见 [07-运行与扩展 §6](07-running-and-maintenance.md#6-扩展路线与注意事项)。
