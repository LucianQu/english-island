// ============================================================
//  AudioKit —— 麦克风监听 / 语音合成 / 语音识别 / 发音打分
//  设计原则：任何一项能力不可用时都必须优雅降级，保证游戏可玩
// ============================================================

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array(n + 1);
  let cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    const t = prev; prev = cur; cur = t;
  }
  return prev[n];
}

export class AudioKit {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.buf = null;
    this.level = 0;          // 0..1 平滑后的麦克风能量
    this.micReady = false;
    this.micError = null;
    this.mouth = 0;          // 当前嘴巴开合度 0..1（给角色用）

    this.speaking = false;
    this._env = 0;
    this._envTimer = null;

    this.voiceEn = null;
    this.voiceZh = null;
    this._ttsOk = typeof window !== 'undefined' && 'speechSynthesis' in window;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this._SR = SR || null;
    this.asrSupported = !!SR;
    this.rec = null;
    this.recActive = false;

    if (this._ttsOk) {
      this._loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this._loadVoices());
    }

    // ---- 音效 / 背景音乐（独立于麦克风的 AudioContext）----
    this.ac = null;
    this.master = null;
    this.bgmGain = null;
    this.bgmOn = false;
    this.bgmVol = 0.13;
    this._bgmTimer = null;
    this._bgmNext = 0;
    this._bgmStep = 0;
    this._bgmDuck = false;      // 打开学习面板时压低音量
    this._bgmWant = false;      // 用户想要音乐（切后台/切标签时静音，回来恢复）
    this._lifeOn = false;
    this._bc = undefined;       // 多标签页互斥用
    this.sfxOn = true;
  }

  // ---------------- 语音合成 ----------------
  _loadVoices() {
    let vs = [];
    try { vs = window.speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
    if (!vs.length) return;
    const en = vs.filter(v => /^en/i.test(v.lang));
    const zh = vs.filter(v => /^zh/i.test(v.lang));
    const prefer = ['natural', 'aria', 'jenny', 'zira', 'guy', 'samantha', 'google us english'];
    const rank = v => {
      const n = (v.name || '').toLowerCase();
      let s = 0;
      prefer.forEach((p, i) => { if (n.includes(p)) s = Math.max(s, 100 - i); });
      if (/en-US/i.test(v.lang)) s += 30;
      if (v.localService) s += 5;
      return s;
    };
    en.sort((a, b) => rank(b) - rank(a));
    zh.sort((a, b) => rank(b) - rank(a));
    this.voiceEn = en[0] || null;
    this.voiceZh = zh[0] || null;
  }

  get ttsReady() { return this._ttsOk; }

  /**
   * 朗读英文。返回 Promise，句子读完（或失败）时 resolve。
   */
  speak(text, { rate = 0.82, pitch = 1.08, lang = 'en-US', onStart = null } = {}) {
    return new Promise(resolve => {
      if (!this._ttsOk || !text) { resolve(false); return; }
      try { window.speechSynthesis.cancel(); } catch (e) {}
      const u = new SpeechSynthesisUtterance(text);
      const v = lang.startsWith('zh') ? (this.voiceZh || this.voiceEn) : (this.voiceEn || this.voiceZh);
      if (v) u.voice = v;
      u.lang = lang;
      u.rate = rate;
      u.pitch = pitch;
      u.volume = 1;

      let done = false;
      const finish = ok => {
        if (done) return;
        done = true;
        this._stopEnvelope();
        this.speaking = false;
        resolve(ok);
      };
      u.onstart = () => {
        this.speaking = true;
        this._startEnvelope(text);
        if (onStart) onStart();
      };
      u.onend = () => finish(true);
      u.onerror = () => finish(false);

      // 兜底：某些环境下 onend 不触发
      const estimate = Math.max(1200, text.length * 110);
      setTimeout(() => finish(true), estimate + 4000);

      try { window.speechSynthesis.speak(u); } catch (e) { finish(false); }
    });
  }

  speakZh(text) {
    return this.speak(text, { lang: 'zh-CN', rate: 1.0, pitch: 1.05 });
  }

  stopSpeak() {
    try { window.speechSynthesis.cancel(); } catch (e) {}
    this.speaking = false;
    this._stopEnvelope();
  }

  _startEnvelope(text) {
    this._stopEnvelope();
    const n = Math.max(6, text.replace(/[^a-zA-Z]/g, '').length);
    let i = 0;
    this._envTimer = setInterval(() => {
      i++;
      // 近似音节节奏：开合有起伏，偶尔闭合（辅音）
      const phase = Math.sin(i * 1.9) * 0.5 + 0.5;
      const jitter = Math.random() * 0.35;
      this._env = Math.min(1, 0.25 + phase * 0.55 + jitter);
      if (Math.random() < 0.12) this._env *= 0.25;
      if (i > n * 2.2) this._env *= 0.6;
    }, 85);
  }

  _stopEnvelope() {
    if (this._envTimer) { clearInterval(this._envTimer); this._envTimer = null; }
    this._env = 0;
  }

  // ---------------- 麦克风 ----------------
  async enableMic() {
    if (this.micReady) return { ok: true };
    if (!navigator.mediaDevices?.getUserMedia) {
      this.micError = 'unsupported';
      return { ok: false, reason: 'unsupported' };
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') { try { await this.ctx.resume(); } catch (e) {} }
      this.source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.55;
      this.buf = new Uint8Array(this.analyser.fftSize);
      this.source.connect(this.analyser);
      this.micReady = true;
      this.micError = null;
      return { ok: true };
    } catch (e) {
      this.micError = e?.name || 'error';
      return { ok: false, reason: this.micError, message: e?.message };
    }
  }

  disableMic() {
    try { this.stream?.getTracks().forEach(t => t.stop()); } catch (e) {}
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.micReady = false;
    this.level = 0;
  }

  /** 每帧调用：刷新麦克风能量，并算出嘴巴开合度 */
  update(dt, tSec) {
    let raw = 0;
    if (this.micReady && this.analyser) {
      this.analyser.getByteTimeDomainData(this.buf);
      let sum = 0;
      for (let i = 0; i < this.buf.length; i += 2) {
        const v = (this.buf[i] - 128) / 128;
        sum += v * v;
      }
      raw = Math.sqrt(sum / (this.buf.length / 2));
      // 放大到 0..1，弱音也能张嘴
      raw = Math.min(1, Math.pow(raw * 3.4, 0.85));
    }
    // 攻击快、释放慢，看起来更自然
    const k = raw > this.level ? 0.55 : 0.12;
    this.level += (raw - this.level) * k;

    // 嘴型优先级：TTS 朗读 > 麦克风 > 呼吸
    let target;
    if (this.speaking) target = this._env;
    else if (this.micReady) target = this.level;
    else target = 0.06 + Math.sin(tSec * 2.2) * 0.03;

    this.mouth += (target - this.mouth) * 0.35;
    return this.level;
  }

  // ---------------- 语音识别 ----------------
  /**
   * 听一次。返回 { transcript, alternatives } 或抛出 {code}
   */
  listen({ lang = 'en-US', timeout = 8000 } = {}) {
    return new Promise((resolve, reject) => {
      if (!this._SR) { reject({ code: 'unsupported' }); return; }
      this.stopListen();
      let rec;
      try { rec = new this._SR(); } catch (e) { reject({ code: 'init' }); return; }
      this.rec = rec;
      this.recActive = true;

      let settled = false;
      let timer = null;
      const done = (fn, val) => {
        if (settled) return;
        settled = true;
        this.recActive = false;
        if (timer) clearTimeout(timer);
        try { rec.stop(); } catch (e) {}
        fn(val);
      };

      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 3;

      rec.onresult = ev => {
        const alts = [];
        try {
          const res = ev.results[0];
          for (let i = 0; i < res.length; i++) alts.push(res[i].transcript);
        } catch (e) {}
        done(resolve, { transcript: alts[0] || '', alternatives: alts });
      };
      rec.onerror = ev => {
        const code = ev?.error || 'error';
        done(reject, { code });
      };
      rec.onnomatch = () => done(reject, { code: 'nomatch' });
      rec.onend = () => {
        if (!settled) done(reject, { code: 'nospeech' });
      };

      timer = setTimeout(() => done(reject, { code: 'timeout' }), timeout);

      try { rec.start(); } catch (e) { done(reject, { code: 'start' }); }
    });
  }

  stopListen() {
    if (this.rec) {
      try { this.rec.abort(); } catch (e) {}
      this.rec = null;
    }
    this.recActive = false;
  }

  // ---------------- 打分 ----------------
  /** 0..1 之间的发音相似度 */
  score(target, heard) {
    const t = norm(target);
    const h = norm(heard);
    if (!t) return 0;
    if (!h) return 0;
    if (t === h) return 1;

    const tw = t.split(' ').filter(Boolean);
    const hw = h.split(' ').filter(Boolean);
    let hit = 0;
    for (const w of tw) {
      if (hw.includes(w)) hit += 1;
      else if (w.length >= 4 && h.includes(w)) hit += 1;
      else if (hw.some(x => lev(x, w) <= 1 && w.length >= 4)) hit += 0.9;
    }
    const wordScore = hit / tw.length;

    const d = lev(t, h);
    const charScore = 1 - d / Math.max(t.length, h.length);

    return Math.max(0, Math.min(1, Math.max(charScore * 0.92, wordScore)));
  }

  // ============================================================
  //  音效（全部用 Web Audio 现场合成，不需要任何音频文件）
  // ============================================================
  _ac() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ac.destination);
      this.bgmGain = this.ac.createGain();
      this.bgmGain.gain.value = 0.0001;
      this.bgmGain.connect(this.master);
    }
    if (this.ac.state === 'suspended') { this.ac.resume().catch(() => {}); }
    return this.ac;
  }

  tone({ freq = 440, dur = 0.18, type = 'sine', gain = 0.16, at = 0, slide = null, dest = null } = {}) {
    const ac = this._ac();
    if (!ac) return;
    const t0 = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(dest || this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  /** name: correct | wrong | star | pop | win | levelup | tap | coin | unlock */
  sfx(name) {
    if (!this.sfxOn) return;
    const t = (f, o) => this.tone(Object.assign({ freq: f }, o));
    switch (name) {
      case 'correct': // 上行三音 + 闪一下
        t(523.25, { dur: 0.2, type: 'triangle', gain: 0.15, at: 0 });
        t(659.25, { dur: 0.2, type: 'triangle', gain: 0.15, at: 0.075 });
        t(783.99, { dur: 0.26, type: 'triangle', gain: 0.15, at: 0.15 });
        t(1567.98, { dur: 0.34, type: 'sine', gain: 0.06, at: 0.23 });
        break;
      case 'wrong': // 柔和下行两音，不吓人
        t(349.23, { dur: 0.16, type: 'sine', gain: 0.12, at: 0 });
        t(261.63, { dur: 0.3, type: 'sine', gain: 0.12, at: 0.14 });
        break;
      case 'star':
        t(1046.5, { dur: 0.12, type: 'sine', gain: 0.1, at: 0 });
        t(1318.5, { dur: 0.2, type: 'sine', gain: 0.09, at: 0.08 });
        break;
      case 'pop':
        t(880, { dur: 0.1, type: 'square', gain: 0.07, slide: 220 });
        t(150, { dur: 0.12, type: 'sine', gain: 0.1, at: 0.01 });
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          t(f, { dur: 0.34, type: 'triangle', gain: 0.13, at: i * 0.105 }));
        break;
      case 'levelup':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          t(f, { dur: 0.4, type: 'sine', gain: 0.12, at: i * 0.1 }));
        break;
      case 'unlock':
        t(659.25, { dur: 0.14, type: 'triangle', gain: 0.12 });
        t(987.77, { dur: 0.22, type: 'triangle', gain: 0.1, at: 0.1 });
        break;
      case 'coin':
        t(1318.5, { dur: 0.08, type: 'square', gain: 0.05 });
        t(1760, { dur: 0.14, type: 'square', gain: 0.04, at: 0.06 });
        break;
      case 'tap':
      default:
        t(720, { dur: 0.06, type: 'triangle', gain: 0.05 });
    }
  }

  // ============================================================
  //  背景音乐：C - G - Am - F 循环，八音盒音色
  //  · 切到别的标签页 / 最小化 → 立即静音，回来再接着放
  //  · 关掉页面 → 彻底停掉（不留后台声音）
  //  · 同时开了好几个标签页 → 只让最后一个点的那个响，不会叠在一起
  // ============================================================
  setupLifecycle() {
    if (this._lifeOn) return;
    this._lifeOn = true;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._bgmPause();
      else this._bgmResume();
    });

    const kill = () => this.panicStop();
    window.addEventListener('pagehide', kill);
    window.addEventListener('beforeunload', kill);
    // 窗口切到别的程序（另一个浏览器窗口挡在前面）也要静音
    window.addEventListener('blur', () => this._bgmPause());
    window.addEventListener('focus', () => this._bgmResume());
    // 手机/平板上切到后台
    document.addEventListener('freeze', () => this._bgmPause());
  }

  /** 后台/失焦：静音并挂起音频（浏览器就不会再发声） */
  _bgmPause() {
    if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
    if (this.master && this.ac) {
      this.master.gain.cancelScheduledValues(this.ac.currentTime);
      this.master.gain.setValueAtTime(0.0001, this.ac.currentTime);
    }
    try { if (this.ac && this.ac.state === 'running') this.ac.suspend().catch(() => {}); } catch (e) { /* ignore */ }
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  }

  /** 回到前台：只有在「音乐开关是开」的情况下才继续 */
  _bgmResume() {
    try { if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {}); } catch (e) { /* ignore */ }
    if (this.master && this.ac) this.master.gain.setValueAtTime(0.9, this.ac.currentTime);
    if (!this.bgmOn || !this.ac) return;
    // 节拍器在后台被停掉了，这里重新拉起来
    this._bgmNext = this.ac.currentTime + 0.15;
    if (this._bgmTimer) clearInterval(this._bgmTimer);
    this._bgmTimer = setInterval(() => this._bgmTick(), 180);
    this._bgmTick();
  }

  /** 关页面/离开：彻底断电 */
  panicStop() {
    this.bgmOn = false;
    this._bgmWant = false;
    if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    try { if (this.ac && this.ac.state !== 'closed') this.ac.close(); } catch (e) { /* ignore */ }
    this.ac = null;
    this.master = null;
    this.bgmGain = null;
  }

  /** 多标签页互斥：别的标签页要放音乐，这边就停 */
  _chan() {
    if (this._bc !== undefined) return this._bc;
    this._bc = null;
    try {
      this._bc = new BroadcastChannel('english-island-bgm');
      this._bc.onmessage = e => {
        if (e.data === 'bgm-claim' && this.bgmOn) this.bgmStop(false);
      };
    } catch (e) { this._bc = null; }
    return this._bc;
  }

  bgmStart() {
    if (document.hidden) { this.bgmOn = true; return; }   // 后台先记着，回来再放
    const ac = this._ac();
    if (!ac || this.bgmOn) return;
    this.bgmOn = true;
    this._bgmWant = true;
    this._bgmStep = 0;
    this._bgmNext = ac.currentTime + 0.15;
    this.master.gain.cancelScheduledValues(ac.currentTime);
    this.master.gain.setValueAtTime(0.9, ac.currentTime);
    this.bgmGain.gain.cancelScheduledValues(ac.currentTime);
    this.bgmGain.gain.setValueAtTime(0.0001, ac.currentTime);
    this.bgmGain.gain.linearRampToValueAtTime(this.bgmVol, ac.currentTime + 1.5);
    if (this._bgmTimer) clearInterval(this._bgmTimer);
    this._bgmTimer = setInterval(() => this._bgmTick(), 180);
    this._bgmTick();
    // 告诉别的标签页：音乐由我这边放
    try { const c = this._chan(); if (c) c.postMessage('bgm-claim'); } catch (e) { /* ignore */ }
  }

  bgmStop(byUser = true) {
    this.bgmOn = false;
    if (byUser) this._bgmWant = false;
    if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
    if (this.bgmGain && this.ac) {
      this.bgmGain.gain.cancelScheduledValues(this.ac.currentTime);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, this.ac.currentTime);
      this.bgmGain.gain.linearRampToValueAtTime(0.0001, this.ac.currentTime + 0.5);
    }
  }

  bgmToggle() {
    if (this.bgmOn) this.bgmStop(); else this.bgmStart();
    return this.bgmOn;
  }

  /** 打开学习面板时把音乐压低一点，别吵到孩子听发音 */
  bgmDuck(on) {
    this._bgmDuck = !!on;
  }

  _bgmTick() {
    const ac = this.ac;
    if (!ac || !this.bgmOn) return;
    // 说话 / 打开面板时自动压低音乐
    const target = this.speaking ? 0.03 : (this._bgmDuck ? 0.045 : this.bgmVol);
    const g = this.bgmGain.gain;
    g.cancelScheduledValues(ac.currentTime);
    g.setValueAtTime(Math.max(0.0001, g.value), ac.currentTime);
    g.linearRampToValueAtTime(target, ac.currentTime + 0.25);

    const BEAT = 0.62; // ≈ 97 BPM，轻快又不吵
    const CHORDS = [
      [261.63, 329.63, 392.0],  // C
      [196.0, 246.94, 293.66],  // G
      [220.0, 261.63, 329.63],  // Am
      [174.61, 220.0, 261.63],  // F
    ];
    const MELODY = [
      523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 0,
      440.0, 0, 523.25, 587.33, 0, 523.25, 440.0, 0,
    ];

    while (this._bgmNext < ac.currentTime + 0.7) {
      const step = this._bgmStep % 16;
      const at = this._bgmNext - ac.currentTime;
      const chord = CHORDS[Math.floor(step / 4) % 4];

      // 低音：每小节第一拍
      if (step % 4 === 0) {
        this.tone({ freq: chord[0] / 2, dur: 0.9, type: 'sine', gain: 0.1, at, dest: this.bgmGain });
        // 和弦铺底
        chord.forEach((f, i) => this.tone({
          freq: f, dur: 1.5, type: 'sine', gain: 0.028, at: at + i * 0.02, dest: this.bgmGain,
        }));
      }
      // 旋律
      const m = MELODY[step];
      if (m) {
        this.tone({ freq: m, dur: 0.5, type: 'triangle', gain: 0.075, at, dest: this.bgmGain });
        this.tone({ freq: m * 2, dur: 0.32, type: 'sine', gain: 0.022, at, dest: this.bgmGain });
      }

      this._bgmNext += BEAT;
      this._bgmStep++;
    }
  }

  // ============================================================
  //  中文即时反馈（"正确！" / "再想一想"）
  // ============================================================
  sayZhShort(text) {
    return new Promise(resolve => {
      if (!this._ttsOk || !text) { resolve(false); return; }
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (this.voiceZh) u.voice = this.voiceZh;
        u.lang = 'zh-CN';
        u.rate = 1.12;
        u.pitch = 1.12;
        u.volume = 1;
        this.speaking = true;
        let done = false;
        const off = () => {
          if (done) return;
          done = true;
          this.speaking = false;
          resolve(true);
        };
        u.onend = off;
        u.onerror = off;
        setTimeout(off, 2600);
        window.speechSynthesis.speak(u);
      } catch (e) {
        this.speaking = false;
        resolve(false);
      }
    });
  }
}

export const audio = new AudioKit();
