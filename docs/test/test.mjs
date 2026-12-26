/**
 * 文件: test/test.mjs
 * 测试 js/math/polytope/geometry.js
 *      js/math/polytope/symmetry.js
 * 
 * 运行:
 *   node test/test.mjs
 */

import { RED, BLUE, GREEN, RESET } from '../js/data/constants.js';

import {
  getAxes, getNormalVecs, getReflectionMatrices, getBasicVec
} from '../js/math/polytope/geometry.js';

import {
  buildWirePoset
} from '../js/math/polytope/symmetry.js';

import { makeShapeInCRPs } from '../js/core/renderer.js';

import { VectorX } from '../js/math/linear/vectorX.js';
import { MatrixX } from '../js/math/linear/matrixX.js';

const schlafli = [4, 3];
const rings = ['x', 'o', 'o'];

// const normalVecs = getNormalVecs(schlafli);
// const normalMatrices = getReflectionMatrices(schlafli);

// const getbuilt = buildPosetList(schlafli);

// console.log(getbuilt);


// const symmetrySeq = makeSymmetrySequence(schlafli, 2);
// console.log(symmetrySeq);

// const builder = buildPoset(schlafli)
// const basicVec = getBasicVec(schlafli, rings);
// const poset = builder(basicVec);
// const cleanedPoset = cleanPoset(poset);
// console.log(`\n\n未去重 Poset: `, schlafli, rings, poset);
// console.log(`\n\n去重 Poset: `, schlafli, rings, cleanedPoset);
const wirePoset = buildWirePoset(schlafli, rings);
console.log(`\n\n去重 闭合 Poset: `, schlafli, rings, wirePoset);

console.log('\n全部测试执行完毕. ');