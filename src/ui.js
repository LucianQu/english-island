// ============================================================
//  UI 小工具：弹窗、提示、字幕、HUD
// ============================================================

export const el = id => document.getElementById(id);

export const ui = {
  overlay: null,
  panel: null,
  _closeHandlers: [],

  init() {
    this.overlay = el('overlay');
    this.panel = el('panel');
    this.overlay.addEventListener('click', e => {
      if (e.target === this.overlay) this.closePanel();
    });
    this.panel.addEventListener('click', e => {
      const btn = e.target.closest('[data-close]');
      if (btn) this.closePanel();
    });
  },

  open(html, { wide = false, onClose = null } = {}) {
    this._closeHandlers = onClose ? [onClose] : [];
    this.panel.className = 'panel' + (wide ? ' wide' : '');
    this.panel.innerHTML = html;
    this.overlay.classList.remove('hidden');
    this.panel.scrollTop = 0;
    return this.panel;
  },

  closePanel() {
    if (this.overlay.classList.contains('hidden')) return;
    this.overlay.classList.add('hidden');
    this.panel.innerHTML = '';
    const hs = this._closeHandlers.slice();
    this._closeHandlers = [];
    hs.forEach(fn => { try { fn(); } catch (e) { console.warn(e); } });
  },

  isOpen() { return !this.overlay.classList.contains('hidden'); },

  toast(msg, ms = 1800) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.add('hidden'), ms);
  },

  hint(text) {
    const h = el('hint');
    if (!text) { h.classList.add('hidden'); return; }
    h.textContent = text;
    h.classList.remove('hidden');
  },

  subtitle(en, zh, ms = 4200) {
    const s = el('subtitle');
    if (!en) { s.classList.add('hidden'); return; }
    s.innerHTML = `<span class="en">${escapeHtml(en)}</span>` +
      (zh ? `<span class="zh">${escapeHtml(zh)}</span>` : '');
    s.classList.remove('hidden');
    clearTimeout(this._subT);
    if (ms > 0) this._subT = setTimeout(() => s.classList.add('hidden'), ms);
  },

  hud(state) {
    el('v-stars').textContent = state.stars;
    el('v-frag').textContent = state.frags;
    el('v-pet').textContent = 'Lv.' + state.petStage.lv;
    el('v-pet-emoji').textContent = state.petStage.emoji;
  },

  micBar(v) {
    const f = el('mic-fill');
    if (f) f.style.width = Math.round(Math.min(1, v * 2.4) * 100) + '%';
  },

  showMic(v) {
    el('micwrap').classList.toggle('hidden', !v);
  },

  /** 屏幕中央的大号答题反馈：正确 ✅ / 错误 ❌ */
  feedback(ok, main, sub = '') {
    const w = el('fbanner');
    if (!w) return;
    w.className = 'show ' + (ok ? 'ok' : 'bad');
    w.innerHTML = `<div class="fb-ico">${ok ? '🎉' : '💪'}</div>
      <div class="fb-main">${escapeHtml(main)}</div>
      ${sub ? `<div class="fb-sub">${escapeHtml(sub)}</div>` : ''}`;
    clearTimeout(this._fbT);
    this._fbT = setTimeout(() => { w.className = 'hidden'; }, ok ? 1200 : 1400);
  },
};

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
