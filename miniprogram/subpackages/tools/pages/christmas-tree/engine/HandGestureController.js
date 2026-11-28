/**
 * 微信小程序原生 VisionKit 手势追踪控制器（零外部 40MB 模型依赖）
 * - 使用 wx.createVKSession({ track: { hand: { mode: 2 } } }) + <camera> onCameraFrame
 * - 复用 21 点尺度无关四手势判定（✊圣诞树 / 🖐星空 / ☝️祝福 / ✌️爱心）+ 防抖状态机
 * - 支持在 2D 叠加层画布上绘制发光手部骨骼
 */

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

const TIP_SET = new Set([4, 8, 12, 16, 20]);

class HandGestureController {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.session = null;
    this.cameraListener = null;
    this.overlayCanvas = null;
    this.overlayCtx = null;

    this.running = false;
    this.lastDetectMs = 0;
    this.detectIntervalMs = 95; // ~10.5fps 识别，不抢占 3D 渲染帧率

    this.smoothOpenness = 0;
    this.smoothX = 0;
    this.smoothY = 0;
    this.smoothProximity = 0.45;
    this.missedFrames = 0;

    this.stableGesture = 'fist';
    this.pendingGesture = 'fist';
    this.pendingFrames = 0;
  }

  static isSupported() {
    return typeof wx !== 'undefined' && typeof wx.createVKSession === 'function';
  }

  isRunning() {
    return this.running;
  }

  setOverlayCanvas(canvas) {
    this.overlayCanvas = canvas;
    this.overlayCtx = canvas ? canvas.getContext('2d') : null;
  }

  createTypedError(code, message, rawErr) {
    const err = new Error(message);
    err.code = code;
    err.rawErr = rawErr || null;
    return err;
  }

  checkPrivacySetting() {
    return new Promise((resolve) => {
      if (typeof wx === 'undefined' || typeof wx.getPrivacySetting !== 'function') {
        resolve({ needAuthorization: false, privacyContractName: '《用户隐私保护指引》' });
        return;
      }
      wx.getPrivacySetting({
        success: (res) => resolve(res || { needAuthorization: false }),
        fail: () => resolve({ needAuthorization: false })
      });
    });
  }

  requestCameraPermission() {
    return new Promise((resolve, reject) => {
      wx.getSetting({
        success: (res) => {
          if (res.authSetting && res.authSetting['scope.camera'] === true) {
            resolve();
            return;
          }
          wx.authorize({
            scope: 'scope.camera',
            success: () => resolve(),
            fail: (err) => {
              const errno = err && err.errno;
              const msg = (err && err.errMsg) || '';
              console.warn('scope.camera 授权失败', errno, msg);

              if (errno === 112 || msg.indexOf('not declared in the privacy') !== -1) {
                reject(this.createTypedError(
                  'PRIVACY_NOT_DECLARED',
                  '小程序后台隐私指引尚未声明「摄像头」权限，请在微信公众平台补充并审核通过后再试',
                  err
                ));
                return;
              }
              if (errno === 104 || msg.indexOf('privacy permission') !== -1 || msg.indexOf('privacy') !== -1) {
                reject(this.createTypedError(
                  'PRIVACY_NOT_AGREED',
                  '请先同意小程序隐私保护指引后再开启摄像头',
                  err
                ));
                return;
              }
              if (msg.indexOf('system') !== -1) {
                reject(this.createTypedError(
                  'SYSTEM_CAMERA_DENIED',
                  '微信未获得手机相机权限，请在 iPhone「设置 → 微信 → 相机」中开启',
                  err
                ));
                return;
              }
              reject(this.createTypedError(
                'CAMERA_DENIED',
                '未授权摄像头权限，请在小程序设置中开启「摄像头」',
                err
              ));
            }
          });
        },
        fail: (err) => reject(this.createTypedError('SETTING_FAIL', '无法读取系统权限状态', err))
      });
    });
  }

  async start() {
    if (this.running) return;
    if (!HandGestureController.isSupported()) {
      throw this.createTypedError(
        'UNSUPPORTED',
        '当前微信版本暂不支持 VisionKit 手势识别，请升级微信或在真机体验'
      );
    }

    const privacy = await this.checkPrivacySetting();
    if (privacy && privacy.needAuthorization) {
      const err = this.createTypedError(
        'PRIVACY_NOT_AGREED',
        '请先同意小程序隐私保护指引后再开启摄像头',
        privacy
      );
      err.privacyContractName = privacy.privacyContractName || '《用户隐私保护指引》';
      throw err;
    }

    await this.requestCameraPermission();

    return new Promise((resolve, reject) => {
      let session;
      try {
        session = wx.createVKSession({
          track: {
            hand: { mode: 2 } // 图像帧输入模式，配合 <camera> 画中画预览最稳
          },
          version: 'v1'
        });
      } catch (err) {
        reject(new Error('初始化 VisionKit 会话失败，请使用真机预览'));
        return;
      }

      session.on('updateAnchors', (anchors) => {
        if (!this.running) return;
        this.handleAnchors(anchors);
      });

      session.on('removeAnchors', () => {
        if (!this.running) return;
        this.handleNoHand();
      });

      session.start((err) => {
        if (err) {
          reject(new Error('手势识别引擎启动失败（开发者工具不支持 VisionKit，请用真机体验）'));
          return;
        }
        this.session = session;
        this.running = true;
        this.missedFrames = 0;
        resolve();
      });
    });
  }

  /** 绑定 <camera> 实时帧监听（须在 <camera> 挂载后调用） */
  attachCameraContext() {
    if (!this.running || !this.session) return;
    if (this.cameraListener) return;

    try {
      const cameraCtx = wx.createCameraContext();
      this.cameraListener = cameraCtx.onCameraFrame((frame) => {
        if (!this.running || !this.session) return;
        const now = Date.now();
        if (now - this.lastDetectMs < this.detectIntervalMs) return;
        this.lastDetectMs = now;

        try {
          this.session.detectHand({
            frameBuffer: frame.data,
            width: frame.width,
            height: frame.height,
            scoreThreshold: 0.5,
            algoMode: 2
          });
        } catch (err) {
          // 跳过单帧异常
        }
      });
      this.cameraListener.start();
    } catch (err) {
      console.warn('绑定摄像头帧流失败', err);
    }
  }

  stop() {
    this.running = false;
    if (this.cameraListener) {
      try {
        this.cameraListener.stop();
      } catch (e) {
        // ignore
      }
      this.cameraListener = null;
    }
    if (this.session) {
      try {
        this.session.stop();
        if (typeof this.session.destroy === 'function') {
          this.session.destroy();
        }
      } catch (e) {
        // ignore
      }
      this.session = null;
    }
    this.clearOverlay();
    this.onUpdate({
      detected: false,
      gesture: 'none',
      openness: this.smoothOpenness,
      handX: 0,
      handY: 0,
      handProximity: 0.45
    });
  }

  clearOverlay() {
    if (this.overlayCtx && this.overlayCanvas) {
      this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    }
  }

  handleAnchors(anchors) {
    if (!anchors || anchors.length === 0 || !anchors[0].points || anchors[0].points.length < 21) {
      this.handleNoHand();
      return;
    }

    this.missedFrames = 0;
    const points = anchors[0].points;
    const raw = this.analyzeHandGesture(points);

    this.smoothOpenness += (raw.openness - this.smoothOpenness) * 0.28;
    this.smoothX += (raw.handX - this.smoothX) * 0.22;
    this.smoothY += (raw.handY - this.smoothY) * 0.22;
    this.smoothProximity += (raw.handProximity - this.smoothProximity) * 0.16;

    if (raw.gesture === this.pendingGesture) {
      this.pendingFrames++;
    } else {
      this.pendingGesture = raw.gesture;
      this.pendingFrames = 1;
    }

    const requiredFrames = raw.gesture === 'one' || raw.gesture === 'two' ? 3 : 2;
    if (this.pendingFrames >= requiredFrames) {
      this.stableGesture = raw.gesture;
    }

    this.drawSkeleton(points, this.stableGesture, this.smoothOpenness);

    this.onUpdate({
      detected: true,
      gesture: this.stableGesture,
      openness: this.smoothOpenness,
      handX: this.smoothX,
      handY: this.smoothY,
      handProximity: this.smoothProximity
    });
  }

  handleNoHand() {
    this.clearOverlay();
    this.missedFrames++;
    if (this.missedFrames > 5) {
      this.onUpdate({
        detected: false,
        gesture: 'none',
        openness: this.smoothOpenness,
        handX: this.smoothX,
        handY: this.smoothY,
        handProximity: this.smoothProximity
      });
    }
  }

  analyzeHandGesture(lm) {
    const dist2D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const wrist = lm[0];
    const middleMcp = lm[9];
    const palmScale = Math.max(0.03, dist2D(wrist, middleMcp));

    const fingerSpecs = [
      { tip: 8, pip: 6, mcp: 5 },
      { tip: 12, pip: 10, mcp: 9 },
      { tip: 16, pip: 14, mcp: 13 },
      { tip: 20, pip: 18, mcp: 17 }
    ];

    const extended = [];
    const curled = [];
    let extendedSum = 0;

    for (let i = 0; i < fingerSpecs.length; i++) {
      const f = fingerSpecs[i];
      const tipToWrist = dist2D(lm[f.tip], wrist) / palmScale;
      const pipToWrist = dist2D(lm[f.pip], wrist) / palmScale;
      const tipToMcp = dist2D(lm[f.tip], lm[f.mcp]) / palmScale;

      const isExtended = tipToWrist > pipToWrist * 1.12 && tipToWrist > 1.4 && tipToMcp > 0.6;
      const isCurled = tipToWrist < pipToWrist * 1.07 || tipToWrist < 1.28;

      extended.push(isExtended);
      curled.push(isCurled);

      const ratioScore = (tipToWrist - 1.02) / (1.92 - 1.02);
      const curlBonus = tipToWrist > pipToWrist * 1.06 ? 0.12 : -0.15;
      extendedSum += Math.max(0, Math.min(1, ratioScore + curlBonus));
    }

    const thumbSpread = (dist2D(lm[4], lm[17]) / palmScale - 0.85) / (1.65 - 0.85);
    const thumbScore = Math.max(0, Math.min(1, thumbSpread));
    const openness = Math.max(0, Math.min(1, (extendedSum + thumbScore * 0.85) / 4.85));

    const [idxExt, midExt, ringExt, pinkyExt] = extended;
    const [, midCurl, ringCurl, pinkyCurl] = curled;

    let gesture = 'fist';
    if (idxExt && !midExt && !ringExt && !pinkyExt && midCurl && ringCurl && pinkyCurl) {
      gesture = 'one';
    } else if (idxExt && midExt && !ringExt && !pinkyExt && ringCurl && pinkyCurl) {
      gesture = 'two';
    } else if (openness > 0.56 || (idxExt && midExt && ringExt)) {
      gesture = 'open';
    }

    const palmCenterX = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
    const palmCenterY = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;

    const handX = (0.5 - palmCenterX) * 2.0;
    const handY = (palmCenterY - 0.5) * 2.0;
    const handProximity = Math.max(0, Math.min(1, (palmScale - 0.11) / (0.34 - 0.11)));

    return { gesture, openness, handX, handY, handProximity };
  }

  drawSkeleton(lm, gesture, openness) {
    if (!this.overlayCtx || !this.overlayCanvas) return;
    const ctx = this.overlayCtx;
    const w = this.overlayCanvas.width;
    const h = this.overlayCanvas.height;

    let strokeColor = 'rgba(246, 211, 121, 0.92)';
    let jointColor = '#fff4cc';
    if (gesture === 'one') {
      strokeColor = 'rgba(255, 196, 107, 0.95)';
      jointColor = '#ffefd0';
    } else if (gesture === 'two') {
      strokeColor = 'rgba(244, 114, 182, 0.95)';
      jointColor = '#fce7f3';
    } else if (gesture === 'open' || openness > 0.5) {
      strokeColor = 'rgba(147, 197, 253, 0.9)';
      jointColor = '#dbeafe';
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = strokeColor;

    ctx.beginPath();
    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const a = lm[HAND_CONNECTIONS[i][0]];
      const b = lm[HAND_CONNECTIONS[i][1]];
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
    }
    ctx.stroke();

    for (let i = 0; i < lm.length; i++) {
      const p = lm[i];
      const isTip = TIP_SET.has(i);
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, isTip ? 3.8 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#ffffff' : jointColor;
      ctx.fill();
    }
    ctx.restore();
  }
}

module.exports = { HandGestureController };
