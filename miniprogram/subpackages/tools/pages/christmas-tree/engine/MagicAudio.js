/**
 * 《圣诞快乐，劳伦斯先生》微信小程序原生 WebAudio 合成器
 * - 使用 wx.createWebAudioContext() 零外部音频依赖，开箱即享
 * - 24 小节完整循环（钢片琴前奏 → 钢琴主题 → 八度高潮 → 星尘尾声）
 * - 支持四态切换时叠加 F 大调五声音阶星尘风铃扫弦
 */

const NOTE_FREQ = {
  F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98, A6: 1760.0
};

function buildLawrenceScore() {
  const bars = [];

  const addArp = (events, notes, vel = 0.24) => {
    events.push(
      { step: 0, note: notes[0], voice: 'bass', vel: vel * 1.15, durSteps: 6 },
      { step: 1, note: notes[1], voice: 'piano', vel: vel * 0.8, durSteps: 3 },
      { step: 2, note: notes[2], voice: 'piano', vel: vel * 0.85, durSteps: 3 },
      { step: 3, note: notes[3], voice: 'piano', vel: vel * 0.78, durSteps: 3 },
      { step: 4, note: notes[2], voice: 'piano', vel: vel * 0.82, durSteps: 3 },
      { step: 5, note: notes[1], voice: 'piano', vel: vel * 0.72, durSteps: 2 },
      { step: 6, note: notes[2], voice: 'piano', vel: vel * 0.76, durSteps: 2 },
      { step: 7, note: notes[3], voice: 'piano', vel: vel * 0.7, durSteps: 2 }
    );
  };

  const addPad = (events, chord, vel = 0.075) => {
    chord.forEach((n) => {
      events.push({ step: 0, note: n, voice: 'pad', vel, durSteps: 8.5 });
    });
  };

  // Section 1: 晶莹钢片琴前奏 (Bars 1 - 4)
  bars.push({
    events: [
      { step: 0, note: 'Bb2', voice: 'bass', vel: 0.22, durSteps: 8 },
      { step: 0, note: 'F3', voice: 'piano', vel: 0.16, durSteps: 6 },
      { step: 0, note: 'C5', voice: 'celesta', vel: 0.34, durSteps: 2.5 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.38, durSteps: 2.5 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.42, durSteps: 3 },
      { step: 3, note: 'F5', voice: 'celesta', vel: 0.33, durSteps: 2.5 },
      { step: 4, note: 'C5', voice: 'celesta', vel: 0.32, durSteps: 2.5 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.36, durSteps: 2.5 },
      { step: 6, note: 'G5', voice: 'celesta', vel: 0.4, durSteps: 3 },
      { step: 7, note: 'F5', voice: 'celesta', vel: 0.31, durSteps: 2.5 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'C3', voice: 'bass', vel: 0.22, durSteps: 8 },
      { step: 0, note: 'G3', voice: 'piano', vel: 0.16, durSteps: 6 },
      { step: 0, note: 'D5', voice: 'celesta', vel: 0.35, durSteps: 2.5 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.38, durSteps: 2.5 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.42, durSteps: 3 },
      { step: 3, note: 'F5', voice: 'celesta', vel: 0.34, durSteps: 2.5 },
      { step: 4, note: 'D5', voice: 'celesta', vel: 0.33, durSteps: 2.5 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.37, durSteps: 2.5 },
      { step: 6, note: 'G5', voice: 'celesta', vel: 0.41, durSteps: 3 },
      { step: 7, note: 'F5', voice: 'celesta', vel: 0.32, durSteps: 2.5 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'D3', voice: 'bass', vel: 0.24, durSteps: 8 },
      { step: 0, note: 'A3', voice: 'piano', vel: 0.18, durSteps: 6 },
      { step: 0, note: 'C5', voice: 'celesta', vel: 0.36, durSteps: 2.5 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.4, durSteps: 2.5 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.44, durSteps: 3 },
      { step: 3, note: 'F5', voice: 'celesta', vel: 0.35, durSteps: 2.5 },
      { step: 4, note: 'C5', voice: 'celesta', vel: 0.34, durSteps: 2.5 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.38, durSteps: 2.5 },
      { step: 6, note: 'G5', voice: 'celesta', vel: 0.42, durSteps: 3 },
      { step: 7, note: 'F5', voice: 'celesta', vel: 0.33, durSteps: 2.5 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'A2', voice: 'bass', vel: 0.24, durSteps: 8 },
      { step: 0, note: 'E3', voice: 'piano', vel: 0.17, durSteps: 6 },
      { step: 0, note: 'D5', voice: 'celesta', vel: 0.36, durSteps: 2.5 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.4, durSteps: 2.5 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.45, durSteps: 3 },
      { step: 3, note: 'A5', voice: 'celesta', vel: 0.48, durSteps: 3.5 },
      { step: 4, note: 'G5', voice: 'celesta', vel: 0.4, durSteps: 2.5 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.36, durSteps: 2.5 },
      { step: 6, note: 'D5', voice: 'celesta', vel: 0.34, durSteps: 2.5 },
      { step: 7, note: 'C5', voice: 'celesta', vel: 0.3, durSteps: 2.5 }
    ]
  });

  // Section 2: 钢琴核心主题 (Bars 5 - 12)
  const addSection2Bar = (arp, pad, melody) => {
    const ev = [];
    addArp(ev, arp, 0.25);
    addPad(ev, pad, 0.065);
    melody.forEach((m) => ev.push(m));
    bars.push({ events: ev });
  };

  addSection2Bar(['Bb2', 'F3', 'A3', 'D4'], ['Bb3', 'D4', 'F4'], [
    { step: 0, note: 'C5', voice: 'piano', vel: 0.46, durSteps: 1.5 },
    { step: 1, note: 'F5', voice: 'piano', vel: 0.5, durSteps: 1.8 },
    { step: 2, note: 'G5', voice: 'piano', vel: 0.55, durSteps: 2.2 },
    { step: 3, note: 'F5', voice: 'piano', vel: 0.45, durSteps: 2.0 },
    { step: 4, note: 'C5', voice: 'piano', vel: 0.44, durSteps: 1.5 },
    { step: 5, note: 'F5', voice: 'piano', vel: 0.48, durSteps: 1.8 },
    { step: 6, note: 'G5', voice: 'piano', vel: 0.54, durSteps: 2.5 },
    { step: 7, note: 'F5', voice: 'piano', vel: 0.42, durSteps: 2.0 }
  ]);

  addSection2Bar(['C3', 'G3', 'C4', 'E4'], ['C4', 'E4', 'G4'], [
    { step: 0, note: 'D5', voice: 'piano', vel: 0.48, durSteps: 1.5 },
    { step: 1, note: 'F5', voice: 'piano', vel: 0.52, durSteps: 1.8 },
    { step: 2, note: 'G5', voice: 'piano', vel: 0.56, durSteps: 2.2 },
    { step: 3, note: 'F5', voice: 'piano', vel: 0.46, durSteps: 2.0 },
    { step: 4, note: 'D5', voice: 'piano', vel: 0.46, durSteps: 1.5 },
    { step: 5, note: 'F5', voice: 'piano', vel: 0.5, durSteps: 1.8 },
    { step: 6, note: 'G5', voice: 'piano', vel: 0.56, durSteps: 2.5 },
    { step: 7, note: 'A5', voice: 'piano', vel: 0.48, durSteps: 2.2 }
  ]);

  addSection2Bar(['D3', 'A3', 'C4', 'F4'], ['D4', 'F4', 'A4'], [
    { step: 0, note: 'G5', voice: 'piano', vel: 0.56, durSteps: 3.2 },
    { step: 3, note: 'F5', voice: 'piano', vel: 0.48, durSteps: 1.5 },
    { step: 4, note: 'D5', voice: 'piano', vel: 0.5, durSteps: 2.5 },
    { step: 6, note: 'C5', voice: 'piano', vel: 0.46, durSteps: 2.5 }
  ]);

  addSection2Bar(['A2', 'E3', 'G3', 'C4'], ['A3', 'C4', 'E4'], [
    { step: 0, note: 'D5', voice: 'piano', vel: 0.52, durSteps: 3.5 },
    { step: 3, note: 'C5', voice: 'piano', vel: 0.44, durSteps: 1.5 },
    { step: 4, note: 'A4', voice: 'piano', vel: 0.44, durSteps: 2.5 },
    { step: 6, note: 'G4', voice: 'piano', vel: 0.42, durSteps: 2.5 }
  ]);

  addSection2Bar(['Bb2', 'F3', 'A3', 'D4'], ['Bb3', 'D4', 'F4'], [
    { step: 0, note: 'C5', voice: 'piano', vel: 0.48, durSteps: 1.5 },
    { step: 1, note: 'D5', voice: 'piano', vel: 0.5, durSteps: 1.5 },
    { step: 2, note: 'F5', voice: 'piano', vel: 0.56, durSteps: 3.2 },
    { step: 5, note: 'G5', voice: 'piano', vel: 0.52, durSteps: 1.5 },
    { step: 6, note: 'F5', voice: 'piano', vel: 0.48, durSteps: 2.5 }
  ]);

  addSection2Bar(['C3', 'G3', 'C4', 'E4'], ['C4', 'E4', 'G4'], [
    { step: 0, note: 'D5', voice: 'piano', vel: 0.5, durSteps: 1.5 },
    { step: 1, note: 'C5', voice: 'piano', vel: 0.46, durSteps: 1.5 },
    { step: 2, note: 'A4', voice: 'piano', vel: 0.5, durSteps: 3.2 },
    { step: 5, note: 'G4', voice: 'piano', vel: 0.45, durSteps: 1.5 },
    { step: 6, note: 'A4', voice: 'piano', vel: 0.48, durSteps: 2.5 }
  ]);

  addSection2Bar(['D3', 'A3', 'D4', 'F4'], ['D4', 'F4', 'A4'], [
    { step: 0, note: 'C5', voice: 'piano', vel: 0.5, durSteps: 1.5 },
    { step: 1, note: 'D5', voice: 'piano', vel: 0.54, durSteps: 1.5 },
    { step: 2, note: 'F5', voice: 'piano', vel: 0.58, durSteps: 2.5 },
    { step: 4, note: 'G5', voice: 'piano', vel: 0.6, durSteps: 2.2 },
    { step: 6, note: 'A5', voice: 'piano', vel: 0.62, durSteps: 3.0 }
  ]);

  addSection2Bar(['C3', 'G3', 'C4', 'G4'], ['C4', 'F4', 'G4'], [
    { step: 0, note: 'G5', voice: 'piano', vel: 0.56, durSteps: 3.5 },
    { step: 3, note: 'F5', voice: 'piano', vel: 0.5, durSteps: 1.5 },
    { step: 4, note: 'G5', voice: 'piano', vel: 0.54, durSteps: 2.2 },
    { step: 6, note: 'A5', voice: 'piano', vel: 0.58, durSteps: 2.8 }
  ]);

  // Section 3: 八度璀璨高潮 (Bars 13 - 20)
  const addOctaveBar = (arp, pad, notes) => {
    const ev = [];
    addArp(ev, arp, 0.29);
    addPad(ev, pad, 0.085);
    notes.forEach((n) => {
      ev.push({ step: n.step, note: n.low, voice: 'piano', vel: n.vel * 0.78, durSteps: n.dur });
      ev.push({ step: n.step, note: n.high, voice: 'piano', vel: n.vel, durSteps: n.dur });
      ev.push({ step: n.step, note: n.high, voice: 'celesta', vel: n.vel * 0.4, durSteps: n.dur + 1 });
    });
    bars.push({ events: ev });
  };

  addOctaveBar(['Bb2', 'F3', 'Bb3', 'D4'], ['Bb3', 'D4', 'F4', 'A4'], [
    { step: 0, low: 'C5', high: 'C6', vel: 0.54, dur: 1.6 },
    { step: 1, low: 'F5', high: 'F6', vel: 0.58, dur: 1.8 },
    { step: 2, low: 'G5', high: 'G6', vel: 0.64, dur: 2.4 },
    { step: 3, low: 'F5', high: 'F6', vel: 0.54, dur: 2.0 },
    { step: 4, low: 'C5', high: 'C6', vel: 0.52, dur: 1.6 },
    { step: 5, low: 'F5', high: 'F6', vel: 0.56, dur: 1.8 },
    { step: 6, low: 'G5', high: 'G6', vel: 0.62, dur: 2.4 },
    { step: 7, low: 'F5', high: 'F6', vel: 0.52, dur: 2.0 }
  ]);

  addOctaveBar(['C3', 'G3', 'C4', 'E4'], ['C4', 'E4', 'G4', 'D5'], [
    { step: 0, low: 'D5', high: 'D6', vel: 0.56, dur: 1.6 },
    { step: 1, low: 'F5', high: 'F6', vel: 0.6, dur: 1.8 },
    { step: 2, low: 'G5', high: 'G6', vel: 0.65, dur: 2.4 },
    { step: 3, low: 'F5', high: 'F6', vel: 0.55, dur: 2.0 },
    { step: 4, low: 'D5', high: 'D6', vel: 0.54, dur: 1.6 },
    { step: 5, low: 'F5', high: 'F6', vel: 0.58, dur: 1.8 },
    { step: 6, low: 'G5', high: 'G6', vel: 0.64, dur: 2.4 },
    { step: 7, low: 'A5', high: 'A6', vel: 0.62, dur: 2.5 }
  ]);

  addOctaveBar(['D3', 'A3', 'D4', 'F4'], ['D4', 'F4', 'A4', 'C5'], [
    { step: 0, low: 'G5', high: 'G6', vel: 0.64, dur: 3.2 },
    { step: 3, low: 'F5', high: 'F6', vel: 0.56, dur: 1.6 },
    { step: 4, low: 'D5', high: 'D6', vel: 0.58, dur: 2.6 },
    { step: 6, low: 'C5', high: 'C6', vel: 0.54, dur: 2.6 }
  ]);

  addOctaveBar(['A2', 'E3', 'A3', 'C4'], ['A3', 'C4', 'E4', 'G4'], [
    { step: 0, low: 'D5', high: 'D6', vel: 0.58, dur: 3.5 },
    { step: 3, low: 'C5', high: 'C6', vel: 0.52, dur: 1.6 },
    { step: 4, low: 'A4', high: 'A5', vel: 0.52, dur: 2.6 },
    { step: 6, low: 'G4', high: 'G5', vel: 0.48, dur: 2.6 }
  ]);

  addOctaveBar(['Bb2', 'F3', 'Bb3', 'D4'], ['Bb3', 'D4', 'F4'], [
    { step: 0, low: 'C5', high: 'C6', vel: 0.52, dur: 1.6 },
    { step: 1, low: 'D5', high: 'D6', vel: 0.55, dur: 1.6 },
    { step: 2, low: 'F5', high: 'F6', vel: 0.62, dur: 3.4 },
    { step: 5, low: 'G5', high: 'G6', vel: 0.56, dur: 1.6 },
    { step: 6, low: 'F5', high: 'F6', vel: 0.54, dur: 2.6 }
  ]);

  addOctaveBar(['C3', 'G3', 'C4', 'E4'], ['C4', 'E4', 'G4'], [
    { step: 0, low: 'D5', high: 'D6', vel: 0.54, dur: 1.6 },
    { step: 1, low: 'C5', high: 'C6', vel: 0.5, dur: 1.6 },
    { step: 2, low: 'A4', high: 'A5', vel: 0.55, dur: 3.4 },
    { step: 5, low: 'G4', high: 'G5', vel: 0.48, dur: 1.6 },
    { step: 6, low: 'A4', high: 'A5', vel: 0.5, dur: 2.6 }
  ]);

  addSection2Bar(['G2', 'D3', 'F3', 'Bb3'], ['G3', 'Bb3', 'D4', 'F4'], [
    { step: 0, note: 'G5', voice: 'piano', vel: 0.52, durSteps: 2.4 },
    { step: 2, note: 'A5', voice: 'piano', vel: 0.54, durSteps: 2.4 },
    { step: 4, note: 'F5', voice: 'piano', vel: 0.52, durSteps: 2.4 },
    { step: 6, note: 'D5', voice: 'piano', vel: 0.48, durSteps: 2.6 }
  ]);

  addSection2Bar(['F2', 'C3', 'F3', 'A3'], ['F3', 'A3', 'C4', 'E4'], [
    { step: 0, note: 'C5', voice: 'piano', vel: 0.52, durSteps: 4.5 },
    { step: 4, note: 'A4', voice: 'piano', vel: 0.44, durSteps: 4.5 },
    { step: 4, note: 'C6', voice: 'celesta', vel: 0.3, durSteps: 4.5 }
  ]);

  // Section 4: 星尘静谧尾声 (Bars 21 - 24)
  bars.push({
    events: [
      { step: 0, note: 'Bb2', voice: 'bass', vel: 0.22, durSteps: 8 },
      { step: 0, note: 'F3', voice: 'piano', vel: 0.16, durSteps: 6 },
      { step: 0, note: 'C5', voice: 'celesta', vel: 0.34, durSteps: 3 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.38, durSteps: 3 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.4, durSteps: 3.5 },
      { step: 3, note: 'F5', voice: 'celesta', vel: 0.32, durSteps: 3 },
      { step: 4, note: 'C5', voice: 'celesta', vel: 0.3, durSteps: 3 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.34, durSteps: 3 },
      { step: 6, note: 'G5', voice: 'celesta', vel: 0.36, durSteps: 3.5 },
      { step: 7, note: 'F5', voice: 'celesta', vel: 0.28, durSteps: 3 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'C3', voice: 'bass', vel: 0.22, durSteps: 8 },
      { step: 0, note: 'G3', voice: 'piano', vel: 0.16, durSteps: 6 },
      { step: 0, note: 'D5', voice: 'celesta', vel: 0.34, durSteps: 3 },
      { step: 1, note: 'F5', voice: 'celesta', vel: 0.37, durSteps: 3 },
      { step: 2, note: 'G5', voice: 'celesta', vel: 0.4, durSteps: 3.5 },
      { step: 3, note: 'F5', voice: 'celesta', vel: 0.32, durSteps: 3 },
      { step: 4, note: 'D5', voice: 'celesta', vel: 0.3, durSteps: 3 },
      { step: 5, note: 'F5', voice: 'celesta', vel: 0.33, durSteps: 3 },
      { step: 6, note: 'G5', voice: 'celesta', vel: 0.35, durSteps: 3.5 },
      { step: 7, note: 'F5', voice: 'celesta', vel: 0.28, durSteps: 3 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'D3', voice: 'bass', vel: 0.2, durSteps: 8 },
      { step: 0, note: 'A3', voice: 'piano', vel: 0.15, durSteps: 6 },
      { step: 0, note: 'F5', voice: 'piano', vel: 0.4, durSteps: 4 },
      { step: 4, note: 'D5', voice: 'piano', vel: 0.36, durSteps: 4 },
      { step: 6, note: 'A5', voice: 'celesta', vel: 0.3, durSteps: 3.5 }
    ]
  });

  bars.push({
    events: [
      { step: 0, note: 'A2', voice: 'bass', vel: 0.18, durSteps: 8 },
      { step: 0, note: 'E3', voice: 'piano', vel: 0.14, durSteps: 6 },
      { step: 0, note: 'G5', voice: 'celesta', vel: 0.32, durSteps: 4.5 },
      { step: 4, note: 'F5', voice: 'celesta', vel: 0.28, durSteps: 4.5 },
      { step: 6, note: 'C5', voice: 'celesta', vel: 0.25, durSteps: 3.5 }
    ]
  });

  return bars;
}

class MagicAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dryGain = null;
    this.wetGain = null;
    this.delayNode = null;
    this.enabled = false;
    this.schedulerTimer = null;
    this.nextStepTime = 0;
    this.currentGlobalStep = 0;
    this.eighthDur = 60 / 96 / 2;
    this.score = buildLawrenceScore();
  }

  isSupported() {
    return typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function';
  }

  isEnabled() {
    return this.enabled;
  }

  ensureAudioGraph() {
    if (this.ctx) return true;
    if (!this.isSupported()) return false;

    try {
      const ctx = wx.createWebAudioContext();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.44;

      this.dryGain = ctx.createGain();
      this.dryGain.gain.value = 0.82;

      // 轻量反馈回声模拟温暖音乐厅混响（比 ConvolverNode 更省手机 CPU 且全版本兼容）
      this.delayNode = ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.26;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.32;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2400;
      this.wetGain = ctx.createGain();
      this.wetGain.gain.value = 0.34;

      this.dryGain.connect(this.masterGain);
      this.delayNode.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(this.delayNode);
      wetFilter.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);
      return true;
    } catch (err) {
      console.warn('初始化 WebAudioContext 失败', err);
      this.ctx = null;
      return false;
    }
  }

  toggle() {
    if (this.enabled) {
      this.stop();
      return false;
    }
    return this.start();
  }

  start() {
    if (!this.ensureAudioGraph()) return false;
    try {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume();
      }
      this.enabled = true;
      this.nextStepTime = this.ctx.currentTime + 0.08;
      this.runScheduler();
      return true;
    } catch (err) {
      console.warn('启动音乐失败', err);
      this.enabled = false;
      return false;
    }
  }

  stop() {
    this.enabled = false;
    if (this.schedulerTimer !== null) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  dispose() {
    this.stop();
    if (this.ctx && typeof this.ctx.close === 'function') {
      try {
        this.ctx.close();
      } catch (e) {
        // 忽略重复关闭
      }
    }
    this.ctx = null;
  }

  runScheduler() {
    if (!this.enabled || !this.ctx) return;
    const lookAheadSec = 0.25;
    while (this.nextStepTime < this.ctx.currentTime + lookAheadSec) {
      this.scheduleGlobalStep(this.currentGlobalStep, this.nextStepTime);
      this.nextStepTime += this.eighthDur;
      this.currentGlobalStep = (this.currentGlobalStep + 1) % (this.score.length * 8);
    }
    this.schedulerTimer = setTimeout(() => this.runScheduler(), 60);
  }

  scheduleGlobalStep(globalStep, time) {
    const barIdx = Math.floor(globalStep / 8) % this.score.length;
    const stepInBar = globalStep % 8;
    const bar = this.score[barIdx];

    for (let i = 0; i < bar.events.length; i++) {
      const ev = bar.events[i];
      if (ev.step !== stepInBar) continue;
      const freq = NOTE_FREQ[ev.note];
      if (!freq) continue;

      const durSec = ev.durSteps * this.eighthDur;
      const humanTime = time + (Math.random() - 0.5) * 0.008;
      const humanVel = ev.vel * (0.94 + Math.random() * 0.12);

      if (ev.voice === 'celesta') {
        this.playCelesta(freq, humanTime, humanVel, durSec + 0.8);
      } else if (ev.voice === 'piano') {
        this.playPiano(freq, humanTime, humanVel, durSec + 0.72);
      } else if (ev.voice === 'bass') {
        this.playPiano(freq, humanTime, humanVel * 0.92, durSec + 1.1);
      } else if (ev.voice === 'pad') {
        this.playWarmPad(freq, humanTime, humanVel, durSec + 0.45);
      }
    }
  }

  playMagicTransition(targetMode) {
    if (!this.enabled || !this.ctx) return;
    const patternMap = {
      galaxy: [523.25, 698.46, 783.99, 880.0, 1046.5, 1396.91],
      tree: [1396.91, 1046.5, 880.0, 783.99, 698.46, 523.25],
      plaque: [698.46, 880.0, 1046.5, 1318.51, 1396.91],
      heart: [587.33, 698.46, 880.0, 1046.5, 1318.51, 1567.98]
    };
    const notes = patternMap[targetMode] || patternMap.tree;
    const now = this.ctx.currentTime + 0.02;
    for (let i = 0; i < notes.length; i++) {
      this.playCelesta(notes[i], now + i * 0.052, 0.21, 1.45);
    }
  }

  connectToOutput(node) {
    if (!this.dryGain || !this.delayNode) return;
    node.connect(this.dryGain);
    node.connect(this.delayNode);
  }

  playPiano(freq, startTime, vel, duration) {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.0012, startTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5400, freq * 6.0), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 2.1), startTime + 0.35);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(vel * 0.52, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(vel * 0.22, startTime + 0.26);
    env.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    this.connectToOutput(env);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  playCelesta(freq, startTime, vel, duration) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const chime = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    chime.type = 'sine';
    chime.frequency.setValueAtTime(freq * 3.0, startTime);

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.11, startTime);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(vel * 0.48, startTime + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

    osc.connect(env);
    chime.connect(chimeGain);
    chimeGain.connect(env);
    this.connectToOutput(env);

    osc.start(startTime);
    chime.start(startTime);
    osc.stop(startTime + duration + 0.05);
    chime.stop(startTime + duration + 0.05);
  }

  playWarmPad(freq, startTime, vel, duration) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(860, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(vel, startTime + 0.55);
    env.gain.setValueAtTime(vel * 0.84, startTime + Math.max(0.6, duration - 0.7));
    env.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    this.connectToOutput(env);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }
}

module.exports = { MagicAudio };
