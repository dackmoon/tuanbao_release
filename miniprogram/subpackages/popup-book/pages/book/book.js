const { BOOK_CATALOG } = require('../../data/catalog');
const { getStoryById, getTotalDiscoveries, getBookAssetKeys } = require('../../data/stories');
const { loadShelfArtUrls, loadBookTextures } = require('../../engine/artLoader');
const { BookAudio } = require('../../engine/BookAudio');
const { PopupBookEngine } = require('../../engine/PopupBookEngine');

const STORAGE_DISCOVERY_KEY = 'popup_book_discovered_steps_v1';

Page({
  data: {
    hudTop: 10,
    capsuleSafeRight: 96,

    viewMode: 'shelf', // 'shelf' | 'reading'
    lampOn: true,
    lampPulling: false,
    muted: false,

    wallpaperUrl: '',
    books: BOOK_CATALOG,
    focusedIndex: 0,
    focusedBook: BOOK_CATALOG[0],
    previewBook: null,

    discoveredCount: 0,
    totalDiscoveries: getTotalDiscoveries(),

    // 加载遮罩
    loadingBook: false,
    loadingTitle: '星光绘本屋',
    loadingStatus: '正在铺展水彩手绘纸页...',
    loadingProgress: 0,

    // 阅读态 HUD
    activeBookTitle: '',
    currentSpreadIndex: 0,
    totalSpreads: 4,
    spreadTitle: '',
    storyText: '',
    hintText: '',
    centerActionLabel: '点击发光角色推进故事',
    isZoomedIn: false,
    isBusy: false,
    showStageTip: true,

    toastVisible: false,
    toastText: ''
  },

  _engine: null,
  _canvas: null,
  _audio: null,
  _activeStory: null,
  _currentStepIndex: 0,
  _discoveredSet: null,
  _toastTimer: null,
  _tipTimer: null,
  _autoTurnTimer: null,

  // 舞台触控
  _touchStartX: 0,
  _touchStartY: 0,
  _lastTouchX: 0,
  _lastTouchY: 0,
  _touchMoved: false,

  onLoad() {
    this.setupSafeNav();
    this._audio = new BookAudio();
    this.restoreDiscoveries();
    this.loadShelfVisuals();
  },

  onReady() {
    this.initWebGLEngine();
  },

  onResize(res) {
    this.setupSafeNav();
    const size = res && res.size;
    if (this._engine && size && size.windowWidth && size.windowHeight) {
      const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const dpr = Math.min((sys && sys.pixelRatio) || 1.5, 1.75);
      this._engine.resize(size.windowWidth, size.windowHeight, dpr);
    }
  },

  onShow() {
    if (this._engine && this.data.viewMode === 'reading') {
      this._engine.resume();
    }
    if (this._audio) {
      this._audio.resume();
    }
  },

  onHide() {
    if (this._engine) {
      this._engine.pause();
    }
    if (this._audio) {
      this._audio.pause();
    }
  },

  onUnload() {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (this._tipTimer) clearTimeout(this._tipTimer);
    if (this._autoTurnTimer) clearTimeout(this._autoTurnTimer);
    if (this._audio) {
      this._audio.dispose();
      this._audio = null;
    }
    if (this._engine) {
      this._engine.dispose();
      this._engine = null;
    }
  },

  noop() {},

  setupSafeNav() {
    try {
      const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect();
      const winW = (sys && sys.windowWidth) || 812;
      const hudTop = menu && menu.top ? Math.max(8, Math.min(menu.top, 24)) : 10;
      const capsuleSafeRight = menu && menu.left ? Math.max(88, Math.round(winW - menu.left + 8)) : 96;
      this.setData({ hudTop, capsuleSafeRight });
    } catch (e) {
      // 保留默认值
    }
  },

  restoreDiscoveries() {
    try {
      const saved = wx.getStorageSync(STORAGE_DISCOVERY_KEY);
      const list = Array.isArray(saved) ? saved : [];
      this._discoveredSet = new Set(list);
      this.setData({ discoveredCount: this._discoveredSet.size });
    } catch (e) {
      this._discoveredSet = new Set();
    }
  },

  recordDiscovery(stepId) {
    if (!stepId || !this._discoveredSet) return;
    if (!this._discoveredSet.has(stepId)) {
      this._discoveredSet.add(stepId);
      this.setData({ discoveredCount: this._discoveredSet.size });
      try {
        wx.setStorageSync(STORAGE_DISCOVERY_KEY, Array.from(this._discoveredSet));
      } catch (e) {
        // 忽略存储异常
      }
    }
  },

  showToast(text, duration = 2200) {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this.setData({ toastText: text, toastVisible: true });
    this._toastTimer = setTimeout(() => {
      this.setData({ toastVisible: false });
    }, duration);
  },

  async loadShelfVisuals() {
    const res = await loadShelfArtUrls(BOOK_CATALOG);
    const enriched = BOOK_CATALOG.map((b) => ({
      ...b,
      coverUrl: res.coverUrls[b.coverKey] || ''
    }));
    this.setData({
      wallpaperUrl: res.wallpaperUrl || '',
      books: enriched,
      focusedBook: enriched[this.data.focusedIndex] || enriched[0]
    });
  },

  initWebGLEngine() {
    const query = wx.createSelectorQuery();
    query.select('#book-webgl-canvas').node();
    query.select('#book-webgl-canvas').boundingClientRect();
    query.exec((res) => {
      const canvas = res && res[0] && res[0].node;
      const rect = res && res[1];
      if (!canvas) return;
      this._canvas = canvas;
      try {
        const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const width = (rect && rect.width) || (sys && sys.windowWidth) || 812;
        const height = (rect && rect.height) || (sys && sys.windowHeight) || 375;
        this._engine = new PopupBookEngine(canvas, {
          width,
          height,
          pixelRatio: Math.min((sys && sys.pixelRatio) || 1.5, 1.75),
          lampOn: this.data.lampOn
        });
      } catch (err) {
        console.error('初始化 3D 绘本引擎失败', err);
      }
    });
  },

  onTapBack() {
    if (this.data.viewMode === 'reading') {
      this.closeBookToShelf();
      return;
    }
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.redirectTo({ url: '/subpackages/tools/pages/home/home' });
    }
  },

  toggleLamp() {
    if (this._audio) {
      this._audio.unlock();
      this._audio.playLampSwitch();
    }
    const next = !this.data.lampOn;
    this.setData({ lampOn: next, lampPulling: true });
    if (this._engine) {
      this._engine.setLampOn(next);
    }
    setTimeout(() => {
      this.setData({ lampPulling: false });
    }, 240);
  },

  toggleMute() {
    if (!this._audio) return;
    this._audio.unlock();
    const muted = this._audio.toggleMute();
    this.setData({ muted });
    this.showToast(muted ? '已静音' : '已开启绘本声景');
  },

  onSelectShelfBook(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const id = e.currentTarget.dataset.id;
    const book = this.data.books[idx] || this.data.books.find((b) => b.id === id);
    if (!book) return;

    if (this._audio) {
      this._audio.unlock();
      this._audio.playSoftClick();
    }

    // 如果点的是已经聚焦的书，直接翻开/预览；否则先聚焦展示右侧简介卡
    if (idx === this.data.focusedIndex) {
      this.openOrPreviewBook(book);
      return;
    }

    this.setData({
      focusedIndex: idx,
      focusedBook: book
    });
  },

  onOpenFocusedBook(e) {
    const id = e.currentTarget.dataset.id;
    const book = this.data.books.find((b) => b.id === id) || this.data.focusedBook;
    if (!book) return;
    this.openOrPreviewBook(book);
  },

  openOrPreviewBook(book) {
    if (this._audio) {
      this._audio.unlock();
      this._audio.playBookSelect();
    }
    if (!book.playable) {
      this.setData({ previewBook: book });
      return;
    }
    this.openPlayableBook(book.id);
  },

  closePreviewModal() {
    this.setData({ previewBook: null });
  },

  openFeaturedFromPreview() {
    this.setData({ previewBook: null });
    this.openPlayableBook('fox-star');
  },

  async openPlayableBook(bookId) {
    const story = getStoryById(bookId);
    if (!story) return;

    if (!this._engine || !this._canvas) {
      this.showToast('3D 舞台准备中，请稍候重试');
      return;
    }

    this._activeStory = story;
    this._currentStepIndex = 0;

    // 再次同步横屏真实画布尺寸，避免旋转过渡期尺寸滞后
    wx.createSelectorQuery()
      .select('#book-webgl-canvas')
      .boundingClientRect((rect) => {
        if (this._engine && rect && rect.width && rect.height) {
          const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
          this._engine.resize(rect.width, rect.height, Math.min((sys && sys.pixelRatio) || 1.5, 1.75));
        }
      })
      .exec();

    this.setData({
      loadingBook: true,
      loadingTitle: `《${story.title}》`,
      loadingStatus: '正在从云端书架取出画页...',
      loadingProgress: 8
    });

    const keys = getBookAssetKeys(bookId);
    const loadRes = await loadBookTextures(
      this._canvas,
      this._engine.gl,
      keys,
      this._engine.getTextureMap(),
      (pct, status) => {
        this.setData({ loadingProgress: pct, loadingStatus: status });
      }
    );

    if (this._audio) {
      this._audio.setBgmTheme(story.bgmTheme);
      this._audio.playPageTurn();
    }

    this._engine.openBook(story, 0);
    this._engine.start();

    this.setData({
      loadingBook: false,
      viewMode: 'reading',
      activeBookTitle: `《${story.title}》`,
      currentSpreadIndex: 0,
      totalSpreads: story.spreads.length,
      isZoomedIn: false,
      isBusy: false,
      showStageTip: true
    });

    this.syncSpreadHud(0, 0, false);

    if (!loadRes.cloudReady) {
      this.showToast('云端插画待上传，当前为水彩卡纸预览模式', 3200);
    }

    if (this._tipTimer) clearTimeout(this._tipTimer);
    this._tipTimer = setTimeout(() => {
      this.setData({ showStageTip: false });
    }, 5200);
  },

  closeBookToShelf() {
    if (this._autoTurnTimer) {
      clearTimeout(this._autoTurnTimer);
      this._autoTurnTimer = null;
    }
    if (this._audio) {
      this._audio.playSoftClick();
      this._audio.setBgmTheme('library');
    }
    if (this._engine) {
      this._engine.pause();
    }
    this.setData({
      viewMode: 'shelf',
      isBusy: false,
      isZoomedIn: false
    });
  },

  syncSpreadHud(spreadIndex, stepIndex, showDialogue) {
    if (!this._activeStory) return;
    const spread = this._activeStory.spreads[spreadIndex];
    if (!spread) return;

    const currentStep = spread.steps[stepIndex] || null;
    const prevStep = stepIndex > 0 ? spread.steps[stepIndex - 1] : null;
    const isLastSpread = spreadIndex >= this._activeStory.spreads.length - 1;

    let storyText = spread.openingText;
    if (showDialogue && prevStep) {
      storyText = prevStep.dialogue;
    }

    let hintText = '';
    let centerActionLabel = '';

    if (currentStep) {
      hintText = currentStep.hintText;
      centerActionLabel = `互动：${currentStep.targetLabel}`;
      if (this._engine) this._engine.setActiveBeacon(currentStep.targetId);
    } else if (!isLastSpread) {
      hintText = '本页星光已点亮，翻到下一页继续旅程';
      centerActionLabel = '翻到下一页';
      if (this._engine) this._engine.setActiveBeacon(null);
    } else {
      hintText = '故事圆满落幕，可点击角色重温或再读一遍';
      centerActionLabel = '再读一遍';
      if (this._engine) this._engine.setActiveBeacon(null);
    }

    this.setData({
      currentSpreadIndex: spreadIndex,
      spreadTitle: spread.title,
      storyText,
      hintText,
      centerActionLabel
    });
  },

  triggerCurrentStep() {
    if (this.data.isBusy || !this._activeStory || !this._engine) return;
    const spread = this._activeStory.spreads[this.data.currentSpreadIndex];
    if (!spread) return;

    const step = spread.steps[this._currentStepIndex];
    if (!step) return;

    if (this._audio) {
      this._audio.unlock();
      if (step.sfx === 'clock-chime') {
        this._audio.playClockChime();
      } else {
        this._audio.playDiscoveryChime();
      }
    }

    this.recordDiscovery(step.id);
    this._engine.triggerStepEffects(step);
    this._currentStepIndex++;

    this.setData({
      isZoomedIn: true,
      showStageTip: false
    });

    this.syncSpreadHud(this.data.currentSpreadIndex, this._currentStepIndex, true);

    // 如果当前步骤配置了自动翻页（每页最后一步），留 2.2 秒欣赏完剧情动画后可平滑自动翻页
    if (step.autoAdvancePage && this.data.currentSpreadIndex < this._activeStory.spreads.length - 1) {
      if (this._autoTurnTimer) clearTimeout(this._autoTurnTimer);
      this._autoTurnTimer = setTimeout(() => {
        if (this.data.viewMode === 'reading' && !this.data.isBusy) {
          this.goToSpread(this.data.currentSpreadIndex + 1, 1);
        }
      }, 2400);
    }
  },

  onTapCenterAction() {
    if (this.data.isBusy || !this._activeStory) return;
    const spread = this._activeStory.spreads[this.data.currentSpreadIndex];
    if (!spread) return;

    if (this._currentStepIndex < spread.steps.length) {
      this.triggerCurrentStep();
      return;
    }

    if (this.data.currentSpreadIndex < this._activeStory.spreads.length - 1) {
      this.goToSpread(this.data.currentSpreadIndex + 1, 1);
    } else {
      // 结局再读一遍
      this.goToSpread(0, -1);
    }
  },

  prevSpread() {
    if (this.data.isBusy || this.data.currentSpreadIndex <= 0) return;
    this.goToSpread(this.data.currentSpreadIndex - 1, -1);
  },

  nextSpread() {
    if (this.data.isBusy || !this._activeStory) return;
    if (this.data.currentSpreadIndex >= this._activeStory.spreads.length - 1) return;
    this.goToSpread(this.data.currentSpreadIndex + 1, 1);
  },

  goToSpread(targetIndex, direction) {
    if (!this._activeStory || !this._engine || this.data.isBusy) return;
    const nextSpread = this._activeStory.spreads[targetIndex];
    if (!nextSpread) return;

    if (this._autoTurnTimer) {
      clearTimeout(this._autoTurnTimer);
      this._autoTurnTimer = null;
    }

    this.setData({ isBusy: true, isZoomedIn: false });
    this._currentStepIndex = 0;

    this._engine.transitionToSpread(
      nextSpread,
      direction,
      () => {
        if (this._audio) this._audio.playPageTurn();
      },
      () => {
        this.setData({ isBusy: false });
        this.syncSpreadHud(targetIndex, 0, false);
      }
    );
  },

  resetCameraView() {
    if (this._engine) {
      this._engine.resetCamera();
    }
    this.setData({ isZoomedIn: false });
  },

  /** 3D 画布交互：轻点拾取角色 / 轻滑感受多层立体纸雕视差 */
  onStageTouchStart(e) {
    const t = e.touches && e.touches[0];
    if (!t) return;
    const x = t.x !== undefined ? t.x : t.clientX;
    const y = t.y !== undefined ? t.y : t.clientY;
    this._touchStartX = x;
    this._touchStartY = y;
    this._lastTouchX = x;
    this._lastTouchY = y;
    this._touchMoved = false;
  },

  onStageTouchMove(e) {
    if (!this._engine || this.data.isBusy) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    const x = t.x !== undefined ? t.x : t.clientX;
    const y = t.y !== undefined ? t.y : t.clientY;
    const dx = x - this._lastTouchX;
    const dy = y - this._lastTouchY;
    this._lastTouchX = x;
    this._lastTouchY = y;

    if (Math.hypot(x - this._touchStartX, y - this._touchStartY) > 6) {
      this._touchMoved = true;
    }
    this._engine.applyParallaxDrag(dx, dy);
  },

  onStageTouchEnd() {
    if (!this._engine) return;
    if (this._touchMoved) {
      this._engine.relaxParallax();
      return;
    }

    if (this.data.isBusy || !this._activeStory) return;
    const hit = this._engine.pickTargetAt(this._touchStartX, this._touchStartY);

    if (!hit) {
      // 点击空白区域时，如果处于特写机位则拉回全景
      if (this.data.isZoomedIn) {
        this.resetCameraView();
      }
      return;
    }

    const spread = this._activeStory.spreads[this.data.currentSpreadIndex];
    const currentStep = spread && spread.steps[this._currentStepIndex];

    if (currentStep && hit.id === currentStep.targetId) {
      this.triggerCurrentStep();
    } else {
      // 点击其他互动角色：播放彩蛋欢呼弹跳
      if (this._audio) {
        this._audio.unlock();
        this._audio.playSoftClick();
      }
      this._engine.triggerBonusReaction(hit.id);
      if (hit.label) {
        this.showToast(`轻触了「${hit.label}」✨`, 1400);
      }
    }
  },

  onShareAppMessage() {
    return {
      title: '星光绘本屋 · 3D 立体互动绘本 ✨',
      path: '/subpackages/popup-book/pages/book/book'
    };
  }
});
