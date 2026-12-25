/**
 * Web Audio API 实时合成航空客舱特情音效 + Web Speech API 乘务员中文口令播报
 * 零外部音频文件依赖，纯本地稳定运行
 */

(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  class CabinAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.voiceEnabled = true;
    this.oceanNode = null;
    this.oceanGain = null;
    this.evacTimer = null;
    this.isEvacPlaying = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopAmbient();
      this.stopEvacHorn();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = enabled;
    if (!enabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /** 启动海浪/狂风低频环境底噪 */
  startAmbient(seaState = 1) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopAmbient();

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // 棕色噪声模拟海浪与机身外风声
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = seaState === 2 ? 420 : seaState === 1 ? 290 : 190;

    const gain = ctx.createGain();
    gain.gain.value = seaState === 2 ? 0.14 : seaState === 1 ? 0.08 : 0.045;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.oceanNode = noise;
    this.oceanGain = gain;
  }

  stopAmbient() {
    if (this.oceanNode) {
      try {
        this.oceanNode.stop();
        this.oceanNode.disconnect();
      } catch (_) {}
      this.oceanNode = null;
      this.oceanGain = null;
    }
  }

  /** 短促航空撤离警报提示音（EVAC Horn 两声，不持续吵耳） */
  playEvacAlertBurst() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [0, 0.34, 0.68].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now + offset);
      osc.frequency.setValueAtTime(740, now + offset + 0.11);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.06, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    });
  }

  stopEvacHorn() {
    if (this.evacTimer) {
      clearInterval(this.evacTimer);
      this.evacTimer = null;
    }
    this.isEvacPlaying = false;
  }

  /** 机械咔嗒声（安全销/预位杆/抓手/阵风锁） */
  playMechanicalClick(pitch = 520, duration = 0.07) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.4, now + duration);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  /** 重型金属手柄解锁 + 气瓶助力推门声 */
  playDoorPowerAssist() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // 1. 锁钩弹开撞击声
    this.playMechanicalClick(260, 0.14);

    // 2. 高压气瓶“嗤——”声
    const len = ctx.sampleRate * 1.1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now + 0.05);
  }

  /** 滑梯救生筏高压充气声 */
  playSlideInflate() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const len = ctx.sampleRate * 1.8;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 1.4);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /** 致命违规 / 海水倒灌冲击警报声 */
  playHazardCrash() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // 低频冲击波 + 警示蜂鸣
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(65, now + 0.6);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);

    // 连续两声红色告警音
    [0.12, 0.36].forEach((offset) => {
      const beep = ctx.createOscillator();
      const bg = ctx.createGain();
      beep.type = 'square';
      beep.frequency.setValueAtTime(440, now + offset);
      bg.gain.setValueAtTime(0.09, now + offset);
      bg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      beep.connect(bg);
      bg.connect(ctx.destination);
      beep.start(now + offset);
      beep.stop(now + offset + 0.18);
    });
  }

  /** 任务通过提示音 */
  playSuccessChime() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.1);
      gain.gain.setValueAtTime(0.11, now + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.32);
    });
  }

  /** 中文应急口令语音播报 */
  speakCommand(text) {
    if (this.muted || !this.voiceEnabled) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.12;
      utter.pitch = 1.05;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }
}

  ns.audioEngine = new CabinAudioEngine();
})(window);
