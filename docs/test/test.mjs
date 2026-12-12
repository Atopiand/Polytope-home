/**
 * 文件: test/test.mjs
 * 测试 js/math/polytope/geometry.js
 *      js/math/polytope/symmetry.js
 * 
 * 运行:
 *   node test/test.mjs
 */

import {
  RED, BLUE, GREEN, RESET
} from '../js/data/constants.js';

import {
  buildWirePoset
} from '../js/math/polytope/symmetry.js';

import {
  makeShapeInCRPs
} from '../js/core/renderer.js';

const schlafli = [4, 3];
const rings = ['x', 'o', 'x'];

// const axes = getAxes(schlafli, -1);
// console.log(axes);

// const groupList = makeSymmetryGroupList(schlafli, 1);
// console.log(groupList);

// const posetList = buildPosetList(schlafli);

// const basicVec = getBasicVec(schlafli, rings);
// const builder = buildPoset(schlafli);
// const cleanedPoset = cleanPoset(builder(basicVec));

const wirePoset = buildWirePoset(schlafli, rings);
console.log(wirePoset);

// console.log(`\n${GREEN}去重 Poset: ${schlafli} ${rings}${RESET}`, cleanedPoset);
// console.log(`${BLUE}vertexList: ${RESET}`, cleanedPoset.vertexList.map(vec => vec.elements));

// const builder = buildPoset(schlafli)
// const basicVec = getBasicVec(schlafli, rings);
// const poset = builder(basicVec);
// const cleanedPoset = cleanPoset(poset);
// console.log(`\n\n未去重 Poset: `, schlafli, rings, poset);
// console.log(`\n\n去重 Poset: `, schlafli, rings, cleanedPoset);

console.log('\n全部测试执行完毕. ');