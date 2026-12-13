# ND-Polytopia Code Wiki

> 面向仓库 [Polytope Home / ND-Polytopia](file:///workspace/README.md) 的代码知识库。
> 目标：让读者在不逐行读源码的前提下，理解项目**是什么、怎么分层、数学内核如何工作、图形如何被渲染、页面如何运行与扩展**。

---

## 1. 项目一句话

ND-Polytopia 是一个**纯前端、无需构建**的高对称多胞形（Highly Symmetric Polytopes）可视化实验项目：

- 用**手推的几何/群论公式**生成多胞形的顶点、棱、面偏序集（Poset）；
- 用 Three.js 把偏序集渲染成可交互的 3D 线框模型（数学层支持 N 维，渲染层当前取前 3 个分量）；
- 提供 6 个独立 3D 视图、左侧一级导航 + 顶部二级导航、120-cell-C 的分层建造与数量滑块（保留动画循环，当前默认走增量渲染）；
- 附带基于 `MediaRecorder` 的 MP4 录屏能力（当前在入口中被注释停用）。

技术栈：**原生 ES Modules + Three.js 0.160（CDN importmap）+ 原生 DOM/CSS**，无打包器、无框架、无后端。

---

## 2. 文档目录

| 文档 | 内容 | 适合谁 |
| --- | --- | --- |
| [01-项目概览](01-overview.md) | 项目定位、仓库结构、功能清单、版本演进、技术选型 | 初次接触项目的人 |
| [02-整体架构](02-architecture.md) | 四层架构、运行时对象模型、两条建模流水线、视图切换状态机、渲染循环 | 想快速建立全局认知的人 |
| [03-模块职责与依赖](03-modules-and-dependencies.md) | 每个目录/文件的职责、公开 API、依赖方向与依赖矩阵 | 需要定位改动点的人 |
| [04-数学内核](04-math-core.md) | `VectorX` / `MatrixX`、`Scalar`/`Rotator`/`Translator`、施莱夫利符号、反射矩阵、偏序集生成与去重 | 要改数学/新增多胞形的人 |
| [05-渲染核心](05-rendering-core.md) | 场景环境装配、偏序集转 Three.js 网格、相机/控制器/中键聚焦、录制与自动旋转 | 要改渲染/交互的人 |
| [06-界面与视图](06-ui-and-views.md) | 入口 `main.js`、导航、滑块、`sceneC/F/V/CRPs` 的建造数据与流程 | 要改页面/场景的人 |
| [07-运行与扩展](07-running-and-maintenance.md) | 本地运行、测试、部署、已知限制、新增视图/新增 CRP 的步骤 | 维护者与贡献者 |

---

## 3. 30 秒架构速览

```mermaid
flowchart TD
    HTML["index.html<br/>DOM + importmap"] --> MAIN["js/main.js<br/>应用入口/状态机/渲染循环"]

    MAIN --> CORE["core 层<br/>视图装配 · 渲染 · 录制"]
    MAIN --> UI["ui 层<br/>导航 · 控件"]
    MAIN --> VIEW["view 层<br/>各场景建造逻辑"]

    VIEW --> CORE
    CORE --> MATH["math 层<br/>线性代数 · 变换 · 多胞形"]
    MATH --> DATA["data 层<br/>常量 · 形状原始数据"]
    CORE --> DATA
    VIEW --> DATA
    VIEW --> MATH

    CORE -. "three (CDN)" .-> THREE["Three.js / OrbitControls / CSS2DRenderer"]
```

- **依赖只向下**：`view → core → math → data`，`ui` 只操作 DOM，`main` 负责把所有人接起来。
- **视图 = 一套独立环境**：6 个视图各自拥有 `Scene + OrthographicCamera + WebGLRenderer + CSS2DRenderer + OrbitControls`，通过显示/隐藏 canvas 切换。
- **两套建模方法并存**：
  - 旧法 `Method of Sources`：手写 `Doe/Tet/Peg` 顶点表 + `Scalar/Rotator/Translator` 矩阵拼装（`makeShapeTransformed`）；
  - 新法 `Method of Posets`（CRPs 方法论）：施莱夫利符号 → 反射矩阵 → 对称序列 → 偏序集去重 → 排序面（`buildWirePoset` → `make3DShapeFromPoset`）。

---

## 4. 快速开始

```bash
cd /workspace/docs
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
```

必须通过 HTTP 访问（ES Modules + importmap 在 `file://` 下无法工作）；Three.js 从 unpkg CDN 加载，需要联网。

数学模块的 Node 测试：

```bash
cd /workspace/docs
npm install          # test 会经 renderer.js 间接 import 'three'
node test/test.mjs
```

详见 [07-运行与扩展](07-running-and-maintenance.md)。

---

## 5. 阅读约定

- 代码位置一律使用可点击链接，如 [main.js](file:///workspace/docs/js/main.js#L110-L171)，`#Lx-Ly` 表示行号范围。
- 文中出现的“偏序集 / Poset”指 `{ vertexList, edgeList, faceList, cellList ... }` 形式的各维度元素及其相互包含关系。
- “V / E / F / C”分别指顶点（Vertex）、棱（Edge）、面（Face）、体（Cell）。
- `120cells/C|F|V` 是仓库内的三个艺术化构造场景；`CRPs/{p,q}` 是由通用方法论自动生成的正多面体场景。
- 版本号以 `docs/index.html` 头部注释与 [开发日志](file:///workspace/开发日志.md) 为准：当前为 **v0.1.0 / 提交标注 v1.0.0**。
