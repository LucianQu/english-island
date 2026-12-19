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
}

export const audio = new AudioKit();
