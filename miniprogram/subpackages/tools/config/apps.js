/**
 * 工具桌面配置表（iPhone 主界面风格）
 * 新增小工具只需在此处追加配置即可自动出现在工具主屏。
 */

const FEATURED_WIDGET = {
  id: 'christmas-tree',
  eyebrow: '3D 粒子交互 · 精选推荐',
  title: '星愿圣诞树',
  description: '四大梦幻粒子形态 · 触控与手势互动 · 《劳伦斯先生》钢琴曲',
  actionText: '点亮星愿',
  url: '/subpackages/tools/pages/christmas-tree/christmas-tree',
  tags: ['圣诞树', '银河星空', '祝福环', '3D爱心']
};

/**
 * 主屏应用列表（按 iPhone 4 列网格排列）
 * status: 'ready' | 'coming'
 * iconType: 用于页面绘制定制应用图标徽章
 */
const TOOL_APPS = [
  {
    id: 'christmas-tree',
    name: '星愿圣诞树',
    subtitle: '3D 梦幻粒子',
    category: '3d',
    status: 'ready',
    iconType: 'tree',
    badge: '3D',
    url: '/subpackages/tools/pages/christmas-tree/christmas-tree'
  },
  {
    id: 'popup-book',
    name: '奇幻立体书',
    subtitle: '3D 绘本翻页',
    category: '3d',
    status: 'ready',
    iconType: 'book',
    badge: '3D',
    url: '/subpackages/popup-book/pages/book/book'
  },
  {
    id: 'elevator-3d',
    name: '3D 小电梯',
    subtitle: '模拟按键玩乐',
    category: '3d',
    status: 'coming',
    iconType: 'elevator',
    badge: '规划中',
    url: ''
  },
  {
    id: 'memo-quick',
    name: '家庭备忘录',
    subtitle: '随手记小事',
    category: 'family',
    status: 'ready',
    iconType: 'memo',
    badge: '',
    url: '/pages/memo/memo'
  }
];

module.exports = {
  FEATURED_WIDGET,
  TOOL_APPS
};
