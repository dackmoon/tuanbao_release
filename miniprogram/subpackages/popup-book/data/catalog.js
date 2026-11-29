/**
 * 星光绘本屋 · 书架 6 本精装绘本目录
 */

const BOOK_CATALOG = [
  {
    id: 'fox-star',
    title: '追光的小狐狸',
    subtitle: '森林黄昏与萤火虫星光之旅',
    authorTag: '星光童话 · 第一册',
    blurb: '黄昏的橡树坡上，一只叫「米橙」的小狐狸发现树梢落了一颗微光星星。它会穿过萤火虫小溪、登上星光风车坡，遇见温暖的小伙伴，找到属于大家的光。',
    playable: true,
    pagesCount: 4,
    coverKey: 'covers/fox-star',
    ribbonColor: '#e07a52',
    spineColor: '#2f5d4a',
    accentColor: '#f6c86e',
    fallbackGradient: 'linear-gradient(155deg, #294857 0%, #6d7c66 48%, #e5a468 100%)'
  },
  {
    id: 'nutcracker',
    title: '胡桃夹子',
    subtitle: '平安夜钟声与糖果王国奇缘',
    authorTag: '圣诞童话 · 典藏版',
    blurb: '平安夜的圣诞树下，小女孩克拉拉收到了一只身穿红军装的胡桃夹子木偶。午夜十二点钟声敲响后，玩具王国苏醒、鼠王现身、雪国松林飘雪，一场通往糖果王国的奇幻梦境就此展开。',
    playable: true,
    pagesCount: 6,
    coverKey: 'covers/nutcracker',
    ribbonColor: '#c93e3e',
    spineColor: '#7a1f24',
    accentColor: '#f7d67e',
    fallbackGradient: 'linear-gradient(155deg, #5e141b 0%, #283558 55%, #2d4732 100%)'
  },
  {
    id: 'rainy-bakery',
    title: '雨夜面包房',
    subtitle: '微雨小巷与刚出炉的暖香',
    authorTag: '星光童话 · 第三册',
    blurb: '细雨轻轻敲打着木屋雨棚，窗台上的奶油小猫守着温暖烤炉。每一只冒着热气的圆面包，都在等晚归的邻居敲门。',
    playable: false,
    pagesCount: 4,
    coverKey: 'covers/rainy-bakery',
    ribbonColor: '#d99152',
    spineColor: '#6f4832',
    accentColor: '#ffd98a',
    fallbackGradient: 'linear-gradient(155deg, #3e4254 0%, #86634d 52%, #c98856 100%)'
  },
  {
    id: 'moon-boat',
    title: '月亮寄来的纸船',
    subtitle: '海边灯塔与会发光的潮汐',
    authorTag: '星光童话 · 第四册',
    blurb: '涨潮的夜晚，月亮把一封折成白色小纸船的信轻轻放进海湾。点亮灯塔的小守望者，正准备迎接远方的星海来客。',
    playable: false,
    pagesCount: 4,
    coverKey: 'covers/moon-boat',
    ribbonColor: '#6397b8',
    spineColor: '#253c59',
    accentColor: '#d8efff',
    fallbackGradient: 'linear-gradient(155deg, #1d3252 0%, #375f85 52%, #4b7ca1 100%)'
  },
  {
    id: 'cloud-postman',
    title: '云朵邮差',
    subtitle: '飞越桃色晚霞的清晨信件',
    authorTag: '星光童话 · 第五册',
    blurb: '背着红色小邮包的圆滚滚蓝雀，每天清晨都会穿过软绵绵的云海，把藏着星光的祝福信送到每一座山谷屋顶。',
    playable: false,
    pagesCount: 4,
    coverKey: 'covers/cloud-postman',
    ribbonColor: '#e08989',
    spineColor: '#5b88a8',
    accentColor: '#ffe0c4',
    fallbackGradient: 'linear-gradient(155deg, #6c9ec7 0%, #b8b3c2 52%, #f2c1b0 100%)'
  },
  {
    id: 'bluebell-secret',
    title: '风铃草的秘密',
    subtitle: '月光花园里的露珠小灯笼',
    authorTag: '星光童话 · 第六册',
    blurb: '夜风吹过秘密花园，一串串风铃草轻轻摇响清脆的铃音。住在蕨叶下的小刺猬提着露珠灯，记录下每朵花开放的瞬间。',
    playable: false,
    pagesCount: 4,
    coverKey: 'covers/bluebell-secret',
    ribbonColor: '#8d7db8',
    spineColor: '#485947',
    accentColor: '#dcd2ff',
    fallbackGradient: 'linear-gradient(155deg, #3e3d63 0%, #5e6a82 52%, #3d5e48 100%)'
  }
];

module.exports = { BOOK_CATALOG };
