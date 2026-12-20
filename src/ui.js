// ============================================================
//  UI 小工具：弹窗、提示、字幕、HUD
// ============================================================

export const el = id => document.getElementById(id);

/** 「返回上一级」按钮的 HTML（动态重绘的面板里也要带上它） */
export const BACK_HTML = '<button class="backbtn" data-back>‹ 返回上一级</button>';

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
    this._bindPanel();
  },

  /** 每次换面板都重新绑定：旧面板会被替换掉，旧面板里的定时器写到脱离文档的节点上，不会污染新界面 */
  _bindPanel() {
    if (!this.panel) return;
    this.panel.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { this.closePanel(); return; }
      if (e.target.closest('[data-back]')) this.goBack();
    });
    if (!this._mo) this._mo = new MutationObserver(() => this._ensureBack());
    this._mo.disconnect();
    this._mo.observe(this.panel, { childList: true });
  },

  /** 面板内容被整体重绘后，自动把「返回上一级」补回去 */
  _ensureBack() {
    if (!this._back || !this.panel) return;
    this.panel.classList.add('has-back');
    if (this.panel.querySelector('[data-back]')) return;
    const b = document.createElement('button');
    b.className = 'backbtn';
    b.setAttribute('data-back', '');
    b.innerHTML = '‹ ' + (this._backLabel || '返回上一级');
    this.panel.appendChild(b);
  },

  /**
   * 打开面板
   * @param {string} html 面板内容
   * @param {object} opt  wide 宽面板 / onClose 关闭回调 / back 上一级（传函数则显示「返回上一级」按钮）/ backLabel 按钮文字
   */
  open(html, { wide = false, onClose = null, back = null, backLabel = '' } = {}) {
    const old = this.panel;
    const p = document.createElement('div');
    p.className = 'panel' + (wide ? ' wide' : '');
    p.id = 'panel';
    if (old && old.parentNode) old.replaceWith(p);
    else this.overlay.appendChild(p);
    this.panel = p;
    this._back = back;
    this._backLabel = backLabel || '';
    this._closeHandlers = onClose ? [onClose] : [];
    this._bindPanel();
    p.innerHTML = html;
    this._ensureBack();
    this.overlay.classList.remove('hidden');
    p.scrollTop = 0;
    if (typeof this.onOpenChange === 'function') this.onOpenChange(true);
    return p;
  },

  backBtnHtml(label = '') {
    return `<button class="backbtn" data-back>‹ ${label || '返回上一级'}</button>`;
  },

  canBack() { return typeof this._back === 'function'; },

  goBack() {
    const fn = this._back;
    this._back = null;
    if (typeof fn !== 'function') return false;
    const hs = this._closeHandlers.slice();
    this._closeHandlers = [];
    hs.forEach(h => { try { h(); } catch (e) { console.warn(e); } });
    try { fn(); } catch (e) { console.warn(e); }
    return true;
  },

  closePanel() {
    if (this.overlay.classList.contains('hidden')) return;
    this.overlay.classList.add('hidden');
    this.panel.innerHTML = '';
    this._back = null;
    if (typeof this.onOpenChange === 'function') this.onOpenChange(false);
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
