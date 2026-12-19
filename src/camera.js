// ============================================================
//  摄像头：右下角实时画面（镜像）+ 说话时的光环
// ============================================================
export const cameraKit = {
  stream: null,
  enabled: false,
  video: null,
  panel: null,

  init() {
    this.video = document.getElementById('cam-video');
    this.panel = document.getElementById('cam-panel');
  },

  async enable() {
    if (this.enabled) { this.show(true); return { ok: true }; }
    if (!navigator.mediaDevices?.getUserMedia) return { ok: false, reason: 'unsupported' };
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play().catch(() => {});
      this.enabled = true;
      this.show(true);
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e?.name || 'error', message: e?.message };
    }
  },

  disable() {
    try { this.stream?.getTracks().forEach(t => t.stop()); } catch (e) {}
    this.stream = null;
    this.enabled = false;
    this.show(false);
  },

  show(v) {
    this.panel?.classList.toggle('hidden', !v);
  },

  /** 用麦克风能量驱动摄像头边框光环 */
  setLevel(lv) {
    const ring = document.getElementById('cam-ring');
    const frame = document.querySelector('.cam-frame');
    if (!ring || !frame) return;
    const v = Math.min(1, lv * 2.2);
    ring.style.boxShadow = `inset 0 0 ${20 * v}px ${4 * v}px rgba(255,201,60,${0.75 * v})`;
    frame.classList.toggle('speaking', lv > 0.06);
  },
};
