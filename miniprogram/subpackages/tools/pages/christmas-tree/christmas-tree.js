const { THEMES } = require('./engine/themes');
const { ChristmasEngine } = require('./engine/ChristmasEngine');
const { MagicAudio } = require('./engine/MagicAudio');
const { HandGestureController } = require('./engine/HandGestureController');

const MODES = [
  { id: 'tree', emoji: '🎄', label: '圣诞树', status: '梦幻圣诞树' },
  { id: 'galaxy', emoji: '✨', label: '星空', status: '银河星空' },
  { id: 'plaque', emoji: '❄️', label: '祝福', status: '圣诞祝福环' },
  { id: 'heart', emoji: '💖', label: '爱心', status: '3D 星空爱心' }
];

const MODE_STATUS_MAP = {
  tree: '梦幻圣诞树',
  galaxy: '银河星空',
  plaque: '圣诞祝福环',
  heart: '3D 星空爱心'
};

Page({
  data: {
    navTop: 44,
    navHeight: 34,
    navBottom: 78,
    isInitializing: true,
    initError: '',
    immersive: false,
    showTip: true,

    modes: MODES,
    currentMode: 'tree',
    statusText: '梦幻圣诞树',

    themeIndex: 0,
    themeName: THEMES[0].name,
    themeSwatch: THEMES[0].swatchGradient,

    audioOn: false,
    cameraOn: false,
    cameraLoading: false,
    gestureLabel: '等待手势',
    opennessPct: 0,

    showPrivacyModal: false,
    privacyContractName: '《用户隐私保护指引》',

    toastVisible: false,
    toastText: ''
  },

  _engine: null,
  _audio: null,
  _handCtrl: null,
  _lastMode: 'tree',
  _toastTimer: null,
  _tipTimer: null,
  _resolvePrivacy: null,
  _pendingCameraAfterPrivacy: false,

  // 触控状态
  _touchMode: 'none',
  _lastX: 0,
  _lastY: 0,
  _lastPinchDist: 0,
  _lastTapTime: 0,
  _touchMoved: false,
  _lastGestureUiMs: 0,

  onLoad() {
    this.setupSafeNavMetrics();
    this._audio = new MagicAudio();
    this._handCtrl = new HandGestureController((gesture) => {
      this.handleGestureUpdate(gesture);
    });
    if (typeof wx.onNeedPrivacyAuthorization === 'function') {
      wx.onNeedPrivacyAuthorization((resolve) => {
        this._resolvePrivacy = resolve;
        this.setData({ showPrivacyModal: true });
      });
    }
  },

  onReady() {
    this.initWebGLScene();
    this._tipTimer = setTimeout(() => {
      this.setData({ showTip: false });
    }, 5200);
  },

  onShow() {
    if (this._engine) {
      this._engine.resume();
    }
  },

  onHide() {
    if (this._engine) {
      this._engine.pause();
    }
    if (this._audio && this._audio.isEnabled()) {
      this._audio.stop();
      this.setData({ audioOn: false });
    }
    if (this._handCtrl && this._handCtrl.isRunning()) {
      this._handCtrl.stop();
      this.setData({ cameraOn: false, gestureLabel: '等待手势', opennessPct: 0 });
    }
  },

  onUnload() {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (this._tipTimer) clearTimeout(this._tipTimer);
    if (this._handCtrl) {
      this._handCtrl.stop();
      this._handCtrl = null;
    }
    if (this._audio) {
      this._audio.dispose();
      this._audio = null;
    }
    if (this._engine) {
      this._engine.dispose();
      this._engine = null;
    }
  },

  setupSafeNavMetrics() {
    try {
      const menu = wx.getMenuButtonBoundingClientRect();
      if (menu && menu.top && menu.height) {
        this.setData({
          navTop: menu.top,
          navHeight: menu.height,
          navBottom: menu.bottom
        });
      }
    } catch (e) {
      // 沿用默认值
    }
  },

  initWebGLScene() {
    const query = wx.createSelectorQuery();
    query.select('#christmas-canvas').node();
    query.select('#text-helper-canvas').node();
    query.exec((res) => {
      const canvas = res && res[0] && res[0].node;
      const textCanvas = res && res[1] && res[1].node;
      if (!canvas) {
        this.setData({
          isInitializing: false,
          initError: '未能获取 WebGL 画布节点，请更新微信版本后重试'
        });
        return;
      }

      try {
        const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const dev = wx.getDeviceInfo ? wx.getDeviceInfo() : sys;
        const width = sys.windowWidth || 375;
        const height = sys.windowHeight || 667;
        const dpr = Math.min(sys.pixelRatio || 1.5, 1.75);
        const isLowEnd = dev.benchmarkLevel !== undefined && dev.benchmarkLevel > 0 && dev.benchmarkLevel < 15;

        this._engine = new ChristmasEngine(canvas, {
          width,
          height,
          pixelRatio: dpr,
          theme: THEMES[this.data.themeIndex],
          quality: isLowEnd ? 'lite' : 'balanced',
          textCanvas
        });
        this._engine.start();

        this.setData({ isInitializing: false, initError: '' });
      } catch (err) {
        console.error('初始化 3D 圣诞树引擎失败', err);
        this.setData({
          isInitializing: false,
          initError: (err && err.message) || '当前设备 WebGL 初始化异常'
        });
      }
    });
  },

  showSceneToast(text, duration = 2200) {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this.setData({ toastText: text, toastVisible: true });
    this._toastTimer = setTimeout(() => {
      this.setData({ toastVisible: false });
    }, duration);
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.redirectTo({ url: '/subpackages/tools/pages/home/home' });
    }
  },

  /** 四态切换 */
  selectMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || !this._engine) return;
    this.applyMode(mode, false);
  },

  applyMode(mode, fromGesture) {
    this._engine.setMode(mode);
    const statusText = MODE_STATUS_MAP[mode] || '梦幻圣诞树';

    if (this.data.currentMode !== mode || this.data.statusText !== statusText) {
      this.setData({
        currentMode: mode,
        statusText: fromGesture ? `手势 · ${statusText}` : statusText,
        showTip: false
      });
    }

    if (this._lastMode !== mode) {
      this._lastMode = mode;
      if (this._audio) {
        this._audio.playMagicTransition(mode);
      }
    }
  },

  /** 切换三套梦幻配色主题 */
  cycleTheme() {
    if (!this._engine) return;
    const nextIndex = (this.data.themeIndex + 1) % THEMES.length;
    const theme = THEMES[nextIndex];
    this._engine.applyTheme(theme);
    this.setData({
      themeIndex: nextIndex,
      themeName: theme.name,
      themeSwatch: theme.swatchGradient
    });
    this.showSceneToast(`已切换主题：${theme.name}`);
  },

  /** 开关《圣诞快乐，劳伦斯先生》内置 BGM */
  toggleAudio() {
    if (!this._audio) return;
    if (!this._audio.isSupported()) {
      this.showSceneToast('当前微信基础库暂不支持内置合成音乐');
      return;
    }
    const on = this._audio.toggle();
    this.setData({ audioOn: on });
    this.showSceneToast(on ? '正在播放《圣诞快乐，劳伦斯先生》🎵' : '已暂停音乐');
  },

  /** 开关可选摄像头手势识别（VisionKit） */
  async toggleCamera() {
    if (this.data.cameraLoading || !this._handCtrl) return;

    if (this.data.cameraOn) {
      this._handCtrl.stop();
      this.setData({
        cameraOn: false,
        gestureLabel: '等待手势',
        opennessPct: 0,
        statusText: MODE_STATUS_MAP[this.data.currentMode]
      });
      this.showSceneToast('已关闭摄像头手势');
      return;
    }

    this.setData({ cameraLoading: true, showTip: false });
    try {
      await this._handCtrl.start();
      this.setData({
        cameraOn: true,
        cameraLoading: false,
        gestureLabel: '请举起手掌'
      }, () => {
        this.bindHandOverlayCanvas();
      });
      this.showSceneToast('手势已开启：✊圣诞树 · 🖐星空 · ☝️祝福 · ✌️爱心', 3200);
    } catch (err) {
      const code = err && err.code;
      const msg = (err && err.message) || '摄像头手势启动失败';
      this.setData({ cameraLoading: false, cameraOn: false });

      if (code === 'PRIVACY_NOT_AGREED') {
        this._pendingCameraAfterPrivacy = true;
        this.setData({
          showPrivacyModal: true,
          privacyContractName: (err && err.privacyContractName) || '《用户隐私保护指引》'
        });
        return;
      }

      if (code === 'PRIVACY_NOT_DECLARED') {
        wx.showModal({
          title: '需补充隐私声明',
          content: '当前体验版未在微信公众平台「用户隐私保护指引」中声明摄像头权限，微信已拦截授权弹窗。请先在小程序后台补充「摄像头」用途并待审核通过后再试。',
          showCancel: false,
          confirmText: '我知道了'
        });
        return;
      }

      if (code === 'SYSTEM_CAMERA_DENIED') {
        wx.showModal({
          title: '未开启系统相机权限',
          content: '请前往 iPhone「设置 → 微信 → 相机」打开权限后再重试。',
          showCancel: false,
          confirmText: '我知道了'
        });
        return;
      }

      this.showSceneToast(msg, 3400);
      if (code === 'CAMERA_DENIED') {
        wx.showModal({
          title: '需要摄像头权限',
          content: '开启摄像头后可用隔空手势控制圣诞树，是否前往小程序设置开启？',
          confirmText: '去设置',
          success: (res) => {
            if (res.confirm) {
              wx.openSetting({
                success: (settingRes) => {
                  if (settingRes.authSetting && settingRes.authSetting['scope.camera']) {
                    this.toggleCamera();
                  }
                }
              });
            }
          }
        });
      }
    }
  },

  openPrivacyContract() {
    if (typeof wx.openPrivacyContract === 'function') {
      wx.openPrivacyContract({
        fail: () => {
          this.showSceneToast('暂无法打开隐私指引详情');
        }
      });
    }
  },

  onAgreePrivacy() {
    this.setData({ showPrivacyModal: false });
    if (typeof this._resolvePrivacy === 'function') {
      this._resolvePrivacy({ buttonId: 'agree-privacy-btn', event: 'agree' });
      this._resolvePrivacy = null;
    }
    if (this._pendingCameraAfterPrivacy) {
      this._pendingCameraAfterPrivacy = false;
      setTimeout(() => {
        this.toggleCamera();
      }, 200);
    }
  },

  onRejectPrivacy() {
    this.setData({ showPrivacyModal: false });
    this._pendingCameraAfterPrivacy = false;
    if (typeof this._resolvePrivacy === 'function') {
      this._resolvePrivacy({ event: 'disagree' });
      this._resolvePrivacy = null;
    }
    this.showSceneToast('已取消，可继续使用触控体验');
  },

  bindHandOverlayCanvas() {
    const query = wx.createSelectorQuery();
    query
      .select('#hand-overlay-canvas')
      .node()
      .exec((res) => {
        const canvas = res && res[0] && res[0].node;
        if (canvas && this._handCtrl) {
          canvas.width = 240;
          canvas.height = 180;
          this._handCtrl.setOverlayCanvas(canvas);
        }
      });
  },

  onCameraInitDone() {
    if (this._handCtrl && this._handCtrl.isRunning()) {
      this._handCtrl.attachCameraContext();
    }
  },

  onCameraError(e) {
    console.warn('摄像头组件异常', e);
    if (this._handCtrl) {
      this._handCtrl.stop();
    }
    this.setData({ cameraOn: false, cameraLoading: false });
    this.showSceneToast('摄像头初始化失败，可继续触控体验', 2800);
  },

  handleGestureUpdate(gesture) {
    if (!this._engine) return;
    this._engine.applyGesture(gesture);

    // 节流 UI 刷新频率，避免频繁 setData 影响帧率
    const now = Date.now();
    if (now - this._lastGestureUiMs < 110) return;
    this._lastGestureUiMs = now;

    if (gesture.detected) {
      const pct = Math.round(gesture.openness * 100);
      let nextMode = 'tree';
      let label = `握拳 ${pct}%`;
      if (gesture.gesture === 'one') {
        nextMode = 'plaque';
        label = '☝️ 祝福环';
      } else if (gesture.gesture === 'two') {
        nextMode = 'heart';
        label = '✌️ 3D爱心';
      } else if (gesture.openness > 0.56) {
        nextMode = 'galaxy';
        label = `展掌 ${pct}%`;
      }

      this.setData({
        gestureLabel: label,
        opennessPct: pct,
        currentMode: nextMode,
        statusText: `手势 · ${MODE_STATUS_MAP[nextMode]}`
      });

      if (this._lastMode !== nextMode) {
        this._lastMode = nextMode;
        if (this._audio) this._audio.playMagicTransition(nextMode);
      }
    } else if (this.data.cameraOn) {
      this.setData({ gestureLabel: '等待手势' });
    }
  },

  enterImmersive() {
    this.setData({ immersive: true });
  },

  exitImmersive() {
    this.setData({ immersive: false });
  },

  /** 画布触控交互：单指旋转 / 双指缩放 / 双击复位视角 */
  onCanvasTouchStart(e) {
    const touches = e.touches || [];
    this._touchMoved = false;

    if (touches.length === 1) {
      this._touchMode = 'rotate';
      this._lastX = touches[0].x !== undefined ? touches[0].x : touches[0].clientX;
      this._lastY = touches[0].y !== undefined ? touches[0].y : touches[0].clientY;
    } else if (touches.length >= 2) {
      this._touchMode = 'pinch';
      const x1 = touches[0].x !== undefined ? touches[0].x : touches[0].clientX;
      const y1 = touches[0].y !== undefined ? touches[0].y : touches[0].clientY;
      const x2 = touches[1].x !== undefined ? touches[1].x : touches[1].clientX;
      const y2 = touches[1].y !== undefined ? touches[1].y : touches[1].clientY;
      this._lastPinchDist = Math.hypot(x2 - x1, y2 - y1);
    }
  },

  onCanvasTouchMove(e) {
    if (!this._engine) return;
    const touches = e.touches || [];

    if (touches.length === 1 && this._touchMode === 'rotate') {
      const cx = touches[0].x !== undefined ? touches[0].x : touches[0].clientX;
      const cy = touches[0].y !== undefined ? touches[0].y : touches[0].clientY;
      const dx = cx - this._lastX;
      const dy = cy - this._lastY;
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
        this._touchMoved = true;
      }
      this._lastX = cx;
      this._lastY = cy;
      this._engine.rotateBy(dx, dy);
    } else if (touches.length >= 2) {
      this._touchMode = 'pinch';
      this._touchMoved = true;
      const x1 = touches[0].x !== undefined ? touches[0].x : touches[0].clientX;
      const y1 = touches[0].y !== undefined ? touches[0].y : touches[0].clientY;
      const x2 = touches[1].x !== undefined ? touches[1].x : touches[1].clientX;
      const y2 = touches[1].y !== undefined ? touches[1].y : touches[1].clientY;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (this._lastPinchDist > 8 && dist > 8) {
        this._engine.zoomByScale(dist / this._lastPinchDist);
      }
      this._lastPinchDist = dist;
    }
  },

  onCanvasTouchEnd(e) {
    const remaining = (e.touches && e.touches.length) || 0;
    if (remaining === 0) {
      if (!this._touchMoved && this._engine) {
        const now = Date.now();
        if (now - this._lastTapTime < 280) {
          this._engine.resetCamera();
          this.showSceneToast('视角已复位', 1400);
          this._lastTapTime = 0;
        } else {
          this._lastTapTime = now;
        }
      }
      this._touchMode = 'none';
      this._lastPinchDist = 0;
      if (this._engine) {
        this._engine.endInteraction();
      }
    }
  },

  onShareAppMessage() {
    return {
      title: '点亮一棵 3D 星愿圣诞树 ✨',
      path: '/subpackages/tools/pages/christmas-tree/christmas-tree'
    };
  }
});
