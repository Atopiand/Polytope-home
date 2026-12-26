/**
 * 文件: js/view/sceneCRPs.js
 * 实现 生成 经典正多胞形 (CRPs) 场景的几何对象
 */

import { colorSet1 } from '../data/constants.js';
const [ YELLOW_1, GREEN_1, BLUE_1, PURPLE_1, WHITE ] = colorSet1;

import { makeShapeInCRPs } from '../core/renderer.js';

function makeNewScene(schlafli, rings, target) {
  return makeShapeInCRPs(
    schlafli, rings,
    {
      colormode: 0,
      colours: BLUE_1,
      showEdges: true,
      showVertices: false,
      name: 'bluePerfect',
    },
    target
  );
}

export { makeNewScene };