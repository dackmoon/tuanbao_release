/**
 * 三套梦幻主题配色配置（1:1 承接原 3D 圣诞树项目配色）
 */

const THEMES = [
  {
    id: 'luxury-gold',
    name: '奢华星金',
    swatchGradient: 'linear-gradient(135deg, #1ea86f, #ffd978)',
    bgColor: [3 / 255, 6 / 255, 18 / 255],
    treeInner: [0.02, 0.22, 0.13],
    treeMid: [0.07, 0.48, 0.28],
    treeTip: [0.26, 0.72, 0.43],
    treeSpark: [1.0, 0.85, 0.45],
    galaxyCore: [1.0, 0.86, 0.54],
    galaxyArmA: [0.42, 0.72, 1.0],
    galaxyArmB: [0.68, 0.48, 0.98],
    galaxySpark: [1.0, 0.96, 0.85],
    ribbonTree: [1.0, 0.82, 0.38],
    ribbonGalaxy: [0.76, 0.88, 1.0],
    ornamentColors: [0xffd166, 0xe63956, 0xfff1c9, 0xff9f43, 0x6ce5c7],
    starColor: [1.0, 0.89, 0.56],
    ringColor: [0.85, 0.78, 0.52]
  },
  {
    id: 'aurora-ice',
    name: '冰雪极光',
    swatchGradient: 'linear-gradient(135deg, #38bdf8, #a78bfa)',
    bgColor: [2 / 255, 8 / 255, 23 / 255],
    treeInner: [0.04, 0.2, 0.42],
    treeMid: [0.14, 0.52, 0.82],
    treeTip: [0.48, 0.82, 0.98],
    treeSpark: [0.95, 0.98, 1.0],
    galaxyCore: [0.84, 0.96, 1.0],
    galaxyArmA: [0.24, 0.88, 0.82],
    galaxyArmB: [0.64, 0.45, 1.0],
    galaxySpark: [1.0, 0.96, 1.0],
    ribbonTree: [0.64, 0.93, 1.0],
    ribbonGalaxy: [0.74, 0.64, 1.0],
    ornamentColors: [0x7dd3fc, 0xe0f2fe, 0xc4b5fd, 0x5eead4, 0xffffff],
    starColor: [0.87, 0.96, 1.0],
    ringColor: [0.48, 0.86, 1.0]
  },
  {
    id: 'rose-dream',
    name: '粉金浪漫',
    swatchGradient: 'linear-gradient(135deg, #f472b6, #fde68a)',
    bgColor: [12 / 255, 5 / 255, 20 / 255],
    treeInner: [0.34, 0.1, 0.24],
    treeMid: [0.76, 0.32, 0.54],
    treeTip: [0.96, 0.65, 0.78],
    treeSpark: [1.0, 0.89, 0.64],
    galaxyCore: [1.0, 0.84, 0.74],
    galaxyArmA: [0.98, 0.56, 0.78],
    galaxyArmB: [0.68, 0.54, 1.0],
    galaxySpark: [1.0, 0.95, 0.92],
    ribbonTree: [1.0, 0.88, 0.62],
    ribbonGalaxy: [1.0, 0.72, 0.92],
    ornamentColors: [0xffb3d9, 0xffe099, 0xf472b6, 0xfff5f8, 0xd8b4fe],
    starColor: [1.0, 0.91, 0.72],
    ringColor: [1.0, 0.74, 0.86]
  }
];

module.exports = { THEMES };
