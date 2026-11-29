/**
 * 两本完整可游玩 3D 立体绘本数据配置（共 10 个跨页、18 个星光探索节点）
 * - 《追光的小狐狸》（4 跨页）
 * - 《胡桃夹子》（6 跨页）
 *
 * 坐标系约定（右页纸面中心为原点，X∈[-0.22, 0.22]，Z∈[-0.24, 0.20]，Y≥0 向上）：
 * - backdropKey：位于 Z = -0.225 的竖立天空幕布
 * - layers[]：按远→中→近排列的 2.5D 纸雕立牌，支持双表情（idle/happy）、变身切换、微摆动与点击交互
 */

const STORIES = {
  'fox-star': {
    id: 'fox-star',
    title: '追光的小狐狸',
    bgmTheme: 'fox',
    coverColor: [0.18, 0.36, 0.29],
    ribbonColor: [0.88, 0.48, 0.32],
    spreads: [
      {
        index: 0,
        title: '金色的橡树坡',
        backdropKey: 'backdrops/spread-1',
        floorColor: [0.84, 0.78, 0.62],
        floorTint: [0.46, 0.6, 0.34],
        ambientKind: 'embers',
        openingText: '黄昏的风轻轻吹过橡树坡，小狐狸米橙坐在草地上，忽然看见大树梢头闪过一点温柔的金光。',
        layers: [
          { id: 's1-far', key: 'scenery/s1-far', x: 0.0, z: -0.175, height: 0.205, layer: 1, sway: 0.008 },
          { id: 's1-mid', key: 'scenery/s1-mid', x: -0.02, z: -0.125, height: 0.16, layer: 1, sway: 0.012 },
          {
            id: 'oak-star',
            label: '发光树梢',
            key: 'standees/oak-tree',
            x: 0.088,
            z: -0.085,
            height: 0.255,
            layer: 2,
            sway: 0.014,
            interactive: true,
            glowPoint: [0.04, 0.15, 0.02]
          },
          {
            id: 'fox-micheng',
            label: '小狐狸米橙',
            key: 'standees/fox-idle',
            happyKey: 'standees/fox-happy',
            x: -0.088,
            z: 0.045,
            height: 0.15,
            layer: 3,
            interactive: true
          },
          { id: 's1-fg', key: 'standees/meadow-flowers', x: 0.0, z: 0.155, height: 0.078, layer: 4, sway: 0.022 }
        ],
        steps: [
          {
            id: 's1-fox',
            targetId: 'fox-micheng',
            targetLabel: '小狐狸米橙',
            hintText: '轻点草坡上的小狐狸米橙',
            dialogue: '「咦，树梢上落了一颗星星吗？」米橙竖起圆耳朵，眼睛亮晶晶的。',
            happyTargets: ['fox-micheng'],
            focus: { x: -0.06, y: 0.12, zoom: 0.72 }
          },
          {
            id: 's1-star',
            targetId: 'oak-star',
            targetLabel: '发光树梢',
            hintText: '轻点古老橡树间闪烁的小星星',
            dialogue: '树冠轻轻摇晃，星光化作萤火流光飘向下一页。「追上去看看吧！」',
            happyTargets: ['fox-micheng'],
            shakeTargets: ['oak-star'],
            burstEffect: 'gold-stars',
            focus: { x: 0.07, y: 0.16, zoom: 0.78 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 1,
        title: '萤火虫小溪',
        backdropKey: 'backdrops/spread-2',
        floorColor: [0.64, 0.74, 0.74],
        floorTint: [0.24, 0.48, 0.56],
        ambientKind: 'fireflies',
        openingText: '跟着流光来到暮色小溪边，小刺猬圆圆正缩在圆石小桥旁，望着暗暗的桥面不敢往前走。',
        layers: [
          { id: 's2-far', key: 'scenery/s2-far', x: 0.0, z: -0.175, height: 0.2, layer: 1, sway: 0.008 },
          { id: 's2-mid', key: 'scenery/s2-mid', x: 0.0, z: -0.125, height: 0.155, layer: 1, sway: 0.012 },
          { id: 'stone-bridge', key: 'standees/stone-bridge', x: 0.0, z: -0.055, height: 0.152, layer: 2 },
          {
            id: 'fox-micheng',
            label: '小狐狸米橙',
            key: 'standees/fox-idle',
            happyKey: 'standees/fox-happy',
            x: -0.122,
            z: 0.045,
            height: 0.132,
            layer: 3,
            interactive: true
          },
          {
            id: 'hedgehog-yuanyuan',
            label: '小刺猬圆圆',
            key: 'standees/hedgehog-shy',
            happyKey: 'standees/hedgehog-happy',
            x: 0.12,
            z: 0.052,
            height: 0.12,
            layer: 3,
            interactive: true
          },
          {
            id: 'firefly-lantern',
            label: '萤火虫灯笼草',
            key: 'standees/lantern-grass',
            x: -0.016,
            z: 0.118,
            height: 0.126,
            layer: 4,
            sway: 0.025,
            interactive: true,
            glowPoint: [0.0, 0.08, 0.02]
          }
        ],
        steps: [
          {
            id: 's2-hedgehog',
            targetId: 'hedgehog-yuanyuan',
            targetLabel: '小刺猬圆圆',
            hintText: '轻点小桥边害羞的小刺猬圆圆',
            dialogue: '「小桥黑乎乎的，我有点怕过不去……」圆圆小声地眨着豆豆眼。',
            happyTargets: ['hedgehog-yuanyuan'],
            focus: { x: 0.1, y: 0.1, zoom: 0.72 }
          },
          {
            id: 's2-lantern',
            targetId: 'firefly-lantern',
            targetLabel: '萤火虫灯笼草',
            hintText: '轻点溪边微微发亮的萤火虫灯笼草',
            dialogue: '暖金色萤火虫盘旋升起，瞬间点亮整座石桥！「哇，桥亮起来了，一起走吧！」',
            happyTargets: ['fox-micheng', 'hedgehog-yuanyuan'],
            shakeTargets: ['firefly-lantern'],
            burstEffect: 'fireflies',
            focus: { x: 0.0, y: 0.12, zoom: 0.76 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 2,
        title: '星光风车坡',
        backdropKey: 'backdrops/spread-3',
        floorColor: [0.68, 0.72, 0.82],
        floorTint: [0.32, 0.38, 0.56],
        ambientKind: 'stardust',
        openingText: '穿过亮晶晶的小溪，米橙和圆圆并肩登上夜晚的山坡。安静的小风车塔正等着一阵晚风。',
        layers: [
          { id: 's3-far', key: 'scenery/s3-far', x: 0.0, z: -0.175, height: 0.2, layer: 1, sway: 0.008 },
          { id: 's3-mid', key: 'scenery/s3-mid', x: 0.0, z: -0.125, height: 0.155, layer: 1, sway: 0.012 },
          {
            id: 'paper-windmill',
            label: '纸艺小风车',
            key: 'standees/windmill',
            x: 0.095,
            z: -0.085,
            height: 0.245,
            layer: 2,
            sway: 0.016,
            interactive: true
          },
          {
            id: 'hilltop-star',
            label: '星光核心',
            key: 'decor/flower-sprig',
            x: -0.055,
            z: -0.02,
            height: 0.11,
            layer: 2,
            isStarCore: true,
            interactive: true,
            glowPoint: [0.0, 0.12, 0.02]
          },
          {
            id: 'fox-micheng',
            label: '小狐狸米橙',
            key: 'standees/fox-idle',
            happyKey: 'standees/fox-happy',
            x: -0.098,
            z: 0.058,
            height: 0.135,
            layer: 3,
            interactive: true
          },
          {
            id: 'hedgehog-yuanyuan',
            label: '小刺猬圆圆',
            key: 'standees/hedgehog-shy',
            happyKey: 'standees/hedgehog-happy',
            x: 0.018,
            z: 0.07,
            height: 0.115,
            layer: 3,
            interactive: true
          },
          { id: 's3-fg', key: 'standees/meadow-flowers', x: 0.0, z: 0.158, height: 0.072, layer: 4, sway: 0.02 }
        ],
        steps: [
          {
            id: 's3-windmill',
            targetId: 'paper-windmill',
            targetLabel: '纸艺小风车',
            hintText: '轻点山坡上的童话小风车塔',
            dialogue: '风车叶片沙沙转动起来，吹散了山顶薄雾，卷起漫天温柔的金尘！「晚风吹起来啦！」',
            shakeTargets: ['paper-windmill'],
            burstEffect: 'gold-stars',
            focus: { x: 0.08, y: 0.15, zoom: 0.78 }
          },
          {
            id: 's3-starcore',
            targetId: 'hilltop-star',
            targetLabel: '星光核心',
            hintText: '轻点山顶渐渐聚拢的星光核心',
            dialogue: '星光像花瓣一样在夜空绽放成星环。米橙笑着说：「原来大家在一起，就会发光。」',
            happyTargets: ['fox-micheng', 'hedgehog-yuanyuan'],
            burstEffect: 'star-bloom',
            focus: { x: -0.03, y: 0.14, zoom: 0.74 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 3,
        title: '温暖的归家灯火',
        backdropKey: 'backdrops/spread-4',
        floorColor: [0.8, 0.72, 0.6],
        floorTint: [0.58, 0.44, 0.3],
        ambientKind: 'embers',
        isEnding: true,
        openingText: '夜色变得软绵绵的，森林小木屋亮起琥珀色的窗灯。米橙和圆圆围坐在门前，准备道一声晚安。',
        layers: [
          { id: 's4-far', key: 'scenery/s4-far', x: 0.0, z: -0.175, height: 0.2, layer: 1, sway: 0.008 },
          { id: 's4-mid', key: 'scenery/s4-mid', x: 0.0, z: -0.125, height: 0.155, layer: 1, sway: 0.012 },
          {
            id: 'cozy-cottage',
            label: '温暖小木屋',
            key: 'standees/cozy-cottage',
            x: 0.028,
            z: -0.088,
            height: 0.232,
            layer: 2,
            interactive: true,
            glowPoint: [0.0, 0.11, 0.02]
          },
          {
            id: 'fox-micheng',
            label: '小狐狸米橙',
            key: 'standees/fox-idle',
            happyKey: 'standees/fox-happy',
            x: -0.095,
            z: 0.062,
            height: 0.132,
            layer: 3,
            interactive: true
          },
          {
            id: 'hedgehog-yuanyuan',
            label: '小刺猬圆圆',
            key: 'standees/hedgehog-shy',
            happyKey: 'standees/hedgehog-happy',
            x: 0.092,
            z: 0.068,
            height: 0.112,
            layer: 3,
            interactive: true
          },
          { id: 's4-fg', key: 'standees/meadow-flowers', x: 0.0, z: 0.158, height: 0.072, layer: 4, sway: 0.02 }
        ],
        steps: [
          {
            id: 's4-cottage',
            targetId: 'cozy-cottage',
            targetLabel: '温暖小木屋',
            hintText: '轻点亮着暖灯的森林小木屋，道一声晚安',
            dialogue: '烟囱飘出暖暖的小云团，星星轻轻落在屋檐上。「晚安，闪闪发光的小世界。」',
            happyTargets: ['fox-micheng', 'hedgehog-yuanyuan'],
            shakeTargets: ['cozy-cottage'],
            burstEffect: 'star-bloom',
            focus: { x: 0.02, y: 0.14, zoom: 0.76 }
          }
        ]
      }
    ]
  },

  nutcracker: {
    id: 'nutcracker',
    title: '胡桃夹子',
    bgmTheme: 'nutcracker',
    coverColor: [0.48, 0.12, 0.14],
    ribbonColor: [0.82, 0.24, 0.24],
    spreads: [
      {
        index: 0,
        title: '平安夜的圣诞树',
        backdropKey: 'backdrops/nut-1',
        floorColor: [0.76, 0.56, 0.44],
        floorTint: [0.58, 0.22, 0.2],
        ambientKind: 'embers',
        openingText: '雪花轻轻落在窗棂上，壁炉火光暖融融的。小女孩克拉拉拆开平安夜礼物，一眼就爱上了树下那只红军装胡桃夹子。',
        layers: [
          {
            id: 'nut-tree',
            label: '平安夜圣诞树',
            key: 'standees/christmas-tree',
            x: 0.088,
            z: -0.09,
            height: 0.265,
            layer: 2,
            sway: 0.01,
            glowPoint: [0.0, 0.24, 0.02]
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.095,
            z: 0.052,
            height: 0.168,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-doll',
            label: '胡桃夹子木偶',
            key: 'standees/nutcracker-doll',
            x: 0.032,
            z: 0.068,
            height: 0.145,
            layer: 3,
            interactive: true
          },
          { id: 'n1-fg', key: 'standees/snow-pines', x: 0.0, z: 0.16, height: 0.072, layer: 4, sway: 0.018 }
        ],
        steps: [
          {
            id: 'n1-clara',
            targetId: 'nut-clara',
            targetLabel: '小女孩克拉拉',
            hintText: '轻点圣诞树旁满怀期待的克拉拉',
            dialogue: '「哇，是一只穿着红金制服的小士兵！我会好好照顾你的。」',
            happyTargets: ['nut-clara'],
            focus: { x: -0.07, y: 0.12, zoom: 0.72 }
          },
          {
            id: 'n1-doll',
            targetId: 'nut-doll',
            targetLabel: '胡桃夹子木偶',
            hintText: '轻点树下闪着微光的胡桃夹子木偶',
            dialogue: '胡桃夹子眨了眨明亮的眼睛，树梢星光悄悄亮了起来。午夜将近了……',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-doll'],
            burstEffect: 'gold-stars',
            focus: { x: 0.03, y: 0.12, zoom: 0.74 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 1,
        title: '午夜十二点的魔法',
        backdropKey: 'backdrops/nut-2',
        floorColor: [0.64, 0.68, 0.8],
        floorTint: [0.3, 0.36, 0.56],
        ambientKind: 'stardust',
        openingText: '夜深了，古老的猫头鹰大摆钟指针正慢慢合拢到十二点。客厅里泛起一阵金色星雾，仿佛有什么即将苏醒。',
        layers: [
          {
            id: 'nut-clock',
            label: '午夜大摆钟',
            key: 'standees/midnight-clock',
            x: 0.092,
            z: -0.092,
            height: 0.258,
            layer: 2,
            interactive: true,
            glowPoint: [0.0, 0.18, 0.02]
          },
          {
            id: 'nut-doll-awake',
            label: '苏醒的胡桃夹子',
            key: 'standees/nutcracker-doll',
            x: -0.01,
            z: 0.048,
            height: 0.152,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.122,
            z: 0.072,
            height: 0.152,
            layer: 3,
            interactive: true
          }
        ],
        steps: [
          {
            id: 'n2-clock',
            targetId: 'nut-clock',
            targetLabel: '午夜大摆钟',
            hintText: '轻点指向十二点的猫头鹰大摆钟',
            dialogue: '当——当——当——十二点钟声敲响！圣诞树瞬间长高，整座客厅变成了奇幻大厅！',
            shakeTargets: ['nut-clock'],
            sfx: 'clock-chime',
            burstEffect: 'gold-stars',
            focus: { x: 0.08, y: 0.16, zoom: 0.78 }
          },
          {
            id: 'n2-awake',
            targetId: 'nut-doll-awake',
            targetLabel: '苏醒的胡桃夹子',
            hintText: '轻点星雾中挺身而起的胡桃夹子',
            dialogue: '胡桃夹子高高举起银剑，变得和克拉拉一样高大！「别怕，我会保护你！」',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-doll-awake'],
            burstEffect: 'star-bloom',
            focus: { x: -0.01, y: 0.12, zoom: 0.74 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 2,
        title: '玩具兵与鼠王之战',
        backdropKey: 'backdrops/nut-3',
        floorColor: [0.76, 0.68, 0.6],
        floorTint: [0.46, 0.36, 0.36],
        ambientKind: 'embers',
        openingText: '吱吱呀呀的脚步声从壁炉旁传来，戴着金皇冠的圆滚滚鼠王披着紫披风闯了进来，气势汹汹地挥舞权杖。',
        layers: [
          {
            id: 'nut-mouse-king',
            label: '七头鼠王',
            key: 'standees/mouse-king',
            x: 0.095,
            z: 0.025,
            height: 0.162,
            layer: 2,
            interactive: true
          },
          {
            id: 'nut-battle-hero',
            label: '勇敢胡桃夹子',
            key: 'standees/nutcracker-doll',
            x: -0.022,
            z: 0.052,
            height: 0.168,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.128,
            z: 0.078,
            height: 0.148,
            layer: 3,
            interactive: true
          }
        ],
        steps: [
          {
            id: 'n3-mouse',
            targetId: 'nut-mouse-king',
            targetLabel: '七头鼠王',
            hintText: '轻点得意洋洋的鼠王',
            dialogue: '「哼哼，今晚的圣诞糖果全归我啦！」鼠王晃着小皇冠大声宣布。',
            shakeTargets: ['nut-mouse-king'],
            focus: { x: 0.08, y: 0.12, zoom: 0.74 }
          },
          {
            id: 'n3-defeat',
            targetId: 'nut-battle-hero',
            targetLabel: '勇敢胡桃夹子',
            hintText: '轻点挺身守护的胡桃夹子，协力击退鼠王',
            dialogue: '克拉拉机智助阵，胡桃夹子剑光一闪，鼠王吓得丢下权杖一溜烟逃跑啦！',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-battle-hero'],
            fleeTargets: ['nut-mouse-king'],
            burstEffect: 'gold-stars',
            focus: { x: -0.01, y: 0.12, zoom: 0.76 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 3,
        title: '魔咒解除与小王子',
        backdropKey: 'backdrops/nut-4',
        floorColor: [0.7, 0.75, 0.85],
        floorTint: [0.36, 0.44, 0.62],
        ambientKind: 'stardust',
        openingText: '银白的月光照亮古老的石拱露台。鼠王退散后，一道温暖的金色星环缓缓包围了胡桃夹子。',
        layers: [
          {
            id: 'nut-spell-core',
            label: '解除魔咒',
            key: 'standees/nutcracker-doll',
            transformKey: 'standees/nutcracker-prince',
            x: 0.066,
            z: 0.025,
            height: 0.185,
            layer: 3,
            interactive: true,
            glowPoint: [0.0, 0.13, 0.02]
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.088,
            z: 0.055,
            height: 0.158,
            layer: 3,
            interactive: true
          }
        ],
        steps: [
          {
            id: 'n4-transform',
            targetId: 'nut-spell-core',
            targetLabel: '解除魔咒',
            hintText: '轻点金色星环中的胡桃夹子，见证魔咒解除',
            dialogue: '漫天星瓣散落，木偶的魔咒彻底融化，一位温文尔雅的小王子站在了月光下！',
            transformTargets: ['nut-spell-core'],
            happyTargets: ['nut-clara'],
            burstEffect: 'star-bloom',
            focus: { x: 0.05, y: 0.14, zoom: 0.74 }
          },
          {
            id: 'n4-invite',
            targetId: 'nut-spell-core',
            targetLabel: '胡桃夹子小王子',
            hintText: '轻点绅士鞠躬的胡桃夹子小王子',
            dialogue: '「谢谢你勇敢地救了我，克拉拉！请随我一起前往雪国与糖果王国吧。」',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-spell-core'],
            focus: { x: 0.02, y: 0.13, zoom: 0.75 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 4,
        title: '纷飞雪花的魔法松林',
        backdropKey: 'backdrops/nut-5',
        floorColor: [0.76, 0.85, 0.94],
        floorTint: [0.38, 0.56, 0.74],
        ambientKind: 'snow',
        openingText: '极光在深蓝夜空轻轻舞动，银装素裹的松树林静谧如梦。一架红金星光雪橇正停在雪路中央。',
        layers: [
          {
            id: 'nut-sleigh',
            label: '星光雪橇',
            key: 'standees/snow-sleigh',
            x: 0.072,
            z: -0.025,
            height: 0.172,
            layer: 2,
            interactive: true,
            glowPoint: [0.0, 0.1, 0.02]
          },
          {
            id: 'nut-prince-snow',
            label: '胡桃夹子小王子',
            key: 'standees/nutcracker-prince',
            x: -0.042,
            z: 0.048,
            height: 0.168,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.122,
            z: 0.065,
            height: 0.138,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-snow-pines',
            label: '披雪松枝',
            key: 'standees/snow-pines',
            x: 0.0,
            z: 0.152,
            height: 0.088,
            layer: 4,
            sway: 0.024,
            interactive: true
          }
        ],
        steps: [
          {
            id: 'n5-snow',
            targetId: 'nut-snow-pines',
            targetLabel: '披雪松枝',
            hintText: '轻点前景挂满晶霜的披雪松枝',
            dialogue: '松枝轻抖，漫天晶莹的雪花伴着清脆铃声在林间翩翩起舞！',
            shakeTargets: ['nut-snow-pines'],
            burstEffect: 'snow-flurry',
            focus: { x: 0.0, y: 0.1, zoom: 0.78 }
          },
          {
            id: 'n5-sleigh',
            targetId: 'nut-sleigh',
            targetLabel: '星光雪橇',
            hintText: '轻点亮着星灯的红金雪橇，启程飞向云端',
            dialogue: '星光雪橇缓缓浮起，载着克拉拉和小王子划过星海，飞向甜蜜的云端王国！',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-sleigh'],
            burstEffect: 'gold-stars',
            focus: { x: 0.05, y: 0.13, zoom: 0.74 },
            autoAdvancePage: true
          }
        ]
      },
      {
        index: 5,
        title: '糖果王国的圆舞曲',
        backdropKey: 'backdrops/nut-6',
        floorColor: [0.92, 0.8, 0.84],
        floorTint: [0.78, 0.48, 0.62],
        ambientKind: 'snow',
        isEnding: true,
        openingText: '穿过拐杖糖拱门，粉白糖霜城堡闪着温柔的灯光。糖梅仙子提着星光魔杖，为远道而来的客人准备了盛大舞会。',
        layers: [
          {
            id: 'nut-castle',
            label: '糖果城堡',
            key: 'standees/candy-castle',
            x: 0.015,
            z: -0.105,
            height: 0.248,
            layer: 2,
            glowPoint: [0.0, 0.2, 0.02]
          },
          {
            id: 'nut-fairy',
            label: '糖梅仙子',
            key: 'standees/sugar-plum-fairy',
            x: 0.0,
            z: 0.032,
            height: 0.172,
            layer: 3,
            floatY: 0.018,
            interactive: true,
            glowPoint: [0.02, 0.12, 0.02]
          },
          {
            id: 'nut-clara',
            label: '小女孩克拉拉',
            key: 'standees/clara-idle',
            happyKey: 'standees/clara-happy',
            x: -0.115,
            z: 0.072,
            height: 0.142,
            layer: 3,
            interactive: true
          },
          {
            id: 'nut-prince-finale',
            label: '胡桃夹子小王子',
            key: 'standees/nutcracker-prince',
            x: 0.118,
            z: 0.068,
            height: 0.168,
            layer: 3,
            interactive: true
          }
        ],
        steps: [
          {
            id: 'n6-fairy',
            targetId: 'nut-fairy',
            targetLabel: '糖梅仙子',
            hintText: '轻点空中轻舞的糖梅仙子，点亮圣诞圆舞曲',
            dialogue: '星光魔杖轻轻一点，糖果星尘如雪飘落。「圣诞快乐，愿你的每个梦境都闪闪发光。」',
            happyTargets: ['nut-clara'],
            shakeTargets: ['nut-fairy'],
            burstEffect: 'star-bloom',
            focus: { x: 0.0, y: 0.14, zoom: 0.74 }
          }
        ]
      }
    ]
  }
};

function getStoryById(bookId) {
  return STORIES[bookId] || null;
}

function getTotalDiscoveries() {
  let total = 0;
  Object.values(STORIES).forEach((s) => {
    s.spreads.forEach((sp) => {
      total += sp.steps.length;
    });
  });
  return total;
}

/** 收集某本书需要加载的全部云存储资源 key */
function getBookAssetKeys(bookId) {
  const story = STORIES[bookId];
  if (!story) return [];
  const set = new Set();
  story.spreads.forEach((sp) => {
    if (sp.backdropKey) set.add(sp.backdropKey);
    sp.layers.forEach((l) => {
      if (l.key) set.add(l.key);
      if (l.happyKey) set.add(l.happyKey);
      if (l.transformKey) set.add(l.transformKey);
    });
  });
  return Array.from(set);
}

module.exports = {
  STORIES,
  getStoryById,
  getTotalDiscoveries,
  getBookAssetKeys
};
