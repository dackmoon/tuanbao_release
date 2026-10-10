// custom-tab-bar/index.js
// 自定义浮空 tabBar：原生 tabBar 无法做到圆角/浮空/阴影，故用 custom: true 接管。
// 注意：每个 tab 页需在自己的 onShow 里调用 this.getTabBar().setData({ selected: N }) 同步选中态。
Component({
  // 样式隔离保持默认（isolated）：app.wxss 的 design tokens 是 CSS 变量，
  // 会随属性继承进入组件，无需 apply-shared（开了反而会让页面样式泄漏进来）。
  data: {
    selected: 0,
    // 评论输入框等场景可临时隐藏浮空栏（微信原生行为也是输入时让位）
    hidden: false,
    list: [
      { pagePath: '/pages/index/index', text: '主页', icon: '/assert/icon/index.png', selectedIcon: '/assert/icon/index_selected.png' },
      { pagePath: '/pages/schedule/schedule', text: '日程', icon: '/assert/icon/schedule.png', selectedIcon: '/assert/icon/schedule_selected.png' },
      { pagePath: '/pages/record/record', text: '瞬间', icon: '/assert/icon/record.png', selectedIcon: '/assert/icon/record_selected.png' },
      { pagePath: '/pages/more/more', text: '更多', icon: '/assert/icon/more.png', selectedIcon: '/assert/icon/more_selected.png' },
    ],
  },

  methods: {
    onTap(e) {
      const { index, path } = e.currentTarget.dataset
      if (index === this.data.selected) return
      wx.switchTab({ url: path })
    },
  },
})
