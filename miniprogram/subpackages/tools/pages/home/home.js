const { FEATURED_WIDGET, TOOL_APPS } = require('../../config/apps');

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

Page({
  data: {
    todayLabel: '',
    featured: FEATURED_WIDGET,
    apps: TOOL_APPS,
    readyCount: 0
  },

  onLoad() {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const weekday = WEEKDAYS[now.getDay()];
    const readyCount = TOOL_APPS.filter((item) => item.status === 'ready').length;

    this.setData({
      todayLabel: `${month}月${day}日 · ${weekday}`,
      readyCount
    });
  },

  openFeatured() {
    const url = this.data.featured && this.data.featured.url;
    if (!url) return;
    wx.navigateTo({ url });
  },

  onTapApp(e) {
    const id = e.currentTarget.dataset.id;
    const appItem = this.data.apps.find((item) => item.id === id);
    if (!appItem) return;

    if (appItem.status !== 'ready' || !appItem.url) {
      wx.showToast({
        title: `${appItem.name}即将上线`,
        icon: 'none',
        duration: 1800
      });
      return;
    }

    wx.navigateTo({
      url: appItem.url,
      fail: (err) => {
        console.error('打开工具失败', appItem.id, err);
        wx.showToast({
          title: '打开失败，请稍后重试',
          icon: 'none'
        });
      }
    });
  },

  onShareAppMessage() {
    return {
      title: '团宝儿的小工具箱 · 3D 星愿圣诞树',
      path: '/subpackages/tools/pages/home/home'
    };
  }
});
