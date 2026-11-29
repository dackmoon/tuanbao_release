/**
 * 星光绘本屋 · 微信小程序原生 WebAudio 声景引擎
 * - 零语音、零外部音频文件，纯程序化合成
 * - 《追光的小狐狸》C 大调五声音阶八音盒 + 《胡桃夹子》钢片琴《糖梅仙子之舞》
 * - 棉纸翻页沙沙声、午夜十二点大摆钟声、复古台灯拉绳机械开关声、星光探索风铃
 */

class BookAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.unlocked = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.currentTheme = 'library';

    this.foxMelody = [
      523.25, 659.25, 587.33, 783.99,
      659.25, 523.25, 440.0, 587.33,
      523.25, 392.0, 440.0, 523.25
    ];
    this.foxBass = [261.63, 220.0, 174.61, 196.0];

    this.nutcrackerMelody = [
      783.99, 659.25, 783.99, 739.99,
      622.25, 659.25, 587.33, 554.37,
      523.25, 493.88, 659.25, 523.25,
      659.25, 493.88, 587.33, 659.25
    ];
    this.nutcrackerBass = [164.81, 246.94, 196.0, 246.94];
  }

  isSupported() {
    return typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function';
  }

  isMuted() {
    return this.muted;
  }

  setBgmTheme(theme) {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.bgmStep = 0;
  }

  unlock() {
    if (!this.isSupported()) return;
    try {
      if (!this.ctx) {
        const ctx = wx.createWebAudioContext();
        this.ctx = ctx;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(ctx.destination);

        this.bgmGain = ctx.createGain();
        this.bgmGain.gain.value = 0.24;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = ctx.createGain();
        this.sfxGain.gain.value = 0.72;
        this.sfxGain.connect(this.masterGain);
      }

      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume();
      }

      if (!this.unlocked) {
        this.unlocked = true;
        this.startCalmBgm();
      }
    } catch (err) {
      console.warn('绘本音频解锁失败', err);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, now);
    }
    return this.muted;
  }

  pause() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && typeof this.ctx.suspend === 'function') {
      try {
        this.ctx.suspend();
      } catch (e) {
        // ignore
      }
    }
  }

  resume() {
    if (!this.unlocked || !this.ctx) return;
    if (typeof this.ctx.resume === 'function') {
      try {
        this.ctx.resume();
      } catch (e) {
        // ignore
      }
    }
    if (!this.bgmTimer) {
      this.startCalmBgm();
    }
  }

  dispose() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      try {
        this.ctx.close();
      } catch (e) {
        // ignore
      }
    }
    this.ctx = null;
    this.unlocked = false;
  }

  startCalmBgm() {
    if (this.bgmTimer) return;
    const schedule = () => {
      if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const isNut = this.currentTheme === 'nutcracker';
      const melody = isNut ? this.nutcrackerMelody : this.foxMelody;
      const bassList = isNut ? this.nutcrackerBass : this.foxBass;

      const freq = melody[this.bgmStep % melody.length];
      this.playMusicBoxTone(freq, now, isNut ? 1.85 : 2.15, 0.14, this.bgmGain);

      if (this.bgmStep % 3 === 0) {
        const bass = bassList[Math.floor(this.bgmStep / 3) % bassList.length];
        this.playWarmPad(bass, now, 3.6, 0.08, this.bgmGain);
      }
      this.bgmStep++;
    };
    schedule();
    this.bgmTimer = setInterval(schedule, 1320);
  }

  playMusicBoxTone(freq, startTime, duration, peakGain, dest) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const oscHarm = this.ctx.createOscillator();
    const harmGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(freq * 2, startTime);
    harmGain.gain.setValueAtTime(0.12, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.024);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    oscHarm.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    oscHarm.start(startTime);
    osc.stop(startTime + duration + 0.05);
    oscHarm.stop(startTime + duration + 0.05);
  }

  playWarmPad(freq, startTime, duration, peakGain, dest) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  playSoftClick() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playBookSelect() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playMusicBoxTone(523.25, now, 0.45, 0.16, this.sfxGain);
    this.playMusicBoxTone(659.25, now + 0.09, 0.52, 0.16, this.sfxGain);
  }

  playLampSwitch() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.065].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1320 : 940, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 420 : 280, now + offset + 0.035);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.22, now + offset + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.045);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }

  playPageTurn() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const duration = 0.65;
      const sampleCount = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < sampleCount; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.65;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.linearRampToValueAtTime(2150, now + 0.3);
      filter.frequency.linearRampToValueAtTime(920, now + duration);
      filter.Q.value = 1.1;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.1);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.36);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + duration + 0.05);
    } catch (e) {
      this.playSoftClick();
    }
  }

  playDiscoveryChime() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.playMusicBoxTone(notes[i], now + i * 0.08, 0.95, 0.2, this.sfxGain);
    }
  }

  playClockChime() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.55, 1.1].forEach((offset) => {
      this.playMusicBoxTone(220, now + offset, 1.6, 0.28, this.sfxGain);
      this.playMusicBoxTone(440, now + offset, 1.1, 0.14, this.sfxGain);
    });
  }
}

module.exports = { BookAudio };
