// ============================================================
//  Game：状态 / 存档 / 奖励 / 装扮 / 宠物 / 家长中心
// ============================================================
import { audio } from './audio.js';
import { ui, el, escapeHtml, fmtTime, todayKey } from './ui.js';
import { SHOP, PET_STAGES, petStageOf, nextPetStage, STAGES, ALL_WORDS, TOTAL_COUNT, STAGE_BY_ID, PRAISE_ZH } from './data.js';
import { showUnitMenu, startLesson, startDialogue } from './lessons.js';
import { openMap } from './map.js';
import { openArcadeMenu, openArcadeGame } from './arcade.js';
import { startFishing, startBalloon, startChess, endActive } from './minigames.js';
import { cameraKit } from './camera.js';

const SAVE_KEY = 'english-island-save-v3';

// 只有教材里的真词才会进「已学会 / 今日新词」，避免对话、棋局污染统计
const VOCAB = new Set(ALL_WORDS.map(w => w.en));

// 把浏览器的英文错误名翻译成孩子/家长看得懂的话
function mediaErr(kind, reason) {
  const map = {
    NotAllowedError: `你点了「不允许」。点地址栏左边的小锁或相机图标，把${kind}改成“允许”，再点一次就行。`,
    PermissionDeniedError: `权限被拒绝了。点地址栏的小锁把${kind}改成“允许”后再试。`,
    NotFoundError: `没找到${kind}设备，检查一下有没有接好。`,
    DevicesNotFoundError: `没找到${kind}设备，检查一下有没有接好。`,
    NotReadableError: `${kind}被别的程序占用了（比如正在开视频会议或录屏），关掉它再试。`,
    TrackStartError: `${kind}被别的程序占用了，关掉占用它的程序再试。`,
    NotSupportedError: `这个浏览器不给用${kind}，换成 Edge 或 Chrome 打开。`,
    SecurityError: `浏览器出于安全考虑不让用${kind}，请双击 start.bat 启动，不要直接打开 index.html。`,
  };
  return map[reason] || `${kind}没打开（${reason || '未知原因'}）。不影响玩，其他功能照常。`;
}

function defaultState() {
  return {
    v: 3,
    name: '',
    gender: 'boy',
    stars: 0,
    frags: 0,
    outfit: { hat: 'hat_yellow', glass: null, scarf: 'scarf_red', bag: null },
    owned: ['hat_yellow', 'scarf_red'],
    learned: {},
    days: {},
    totalMs: 0,
    progress: {},
    settings: { bgm: true, sfx: true, voice: true },
    lastStage: 'abc',
    lastUnit: null,
  };
}

export class Game {
  constructor() {
    this.state = this.load();
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.world = null;
    this.player = null;
    this.pet = null;
    this.cameraPreset = null;
    this.sessionStart = Date.now();
    this.lastTick = Date.now();
  }

  // ---------- 存档 ----------
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      const s = JSON.parse(raw);
      return Object.assign(defaultState(), s, {
        outfit: Object.assign(defaultState().outfit, s.outfit || {}),
        settings: Object.assign(defaultState().settings, s.settings || {}),
        progress: s.progress || {},
      });
    } catch (e) {
      return defaultState();
    }
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch (e) {}
  }

  // ---------- 今日统计 ----------
  today() {
    const k = todayKey();
    if (!this.state.days[k]) {
      this.state.days[k] = { ms: 0, words: {}, correct: 0, attempts: 0, stars: 0 };
    }
    return this.state.days[k];
  }

  tickTime(dt) {
    const d = this.today();
    d.ms += dt * 1000;
    this.state.totalMs += dt * 1000;
  }

  // ---------- 奖励 ----------
  award(correct, word, mode) {
    const d = this.today();
    let stars = 0, frags = 0;
    d.attempts++;

    const isVocab = !!word?.en && VOCAB.has(word.en);

    if (correct) {
      const isNew = isVocab && !this.state.learned[word.en];
      stars = mode === 'speak' ? 3 : 2;
      frags = isNew ? 3 : 2;
      d.correct++;
      if (isVocab) {
        d.words[word.en] = (d.words[word.en] || 0) + 1;
        const rec = this.state.learned[word.en] || { c: 0, w: 0 };
        rec.c++;
        rec.zh = word.zh;
        rec.emoji = word.emoji;
        rec.unit = word.unit;
        rec.t = Date.now();
        this.state.learned[word.en] = rec;
      }
    } else if (isVocab) {
      const rec = this.state.learned[word.en] || { c: 0, w: 0, zh: word.zh, emoji: word.emoji, unit: word.unit };
      rec.w = (rec.w || 0) + 1;
      rec.t = Date.now();
      this.state.learned[word.en] = rec;
    }

    if (isVocab && word.unit) {
      const p = this.state.progress[word.unit] || (this.state.progress[word.unit] = {});
      p.played = true;
      p.t = Date.now();
    }

    this.state.stars += stars;
    this.state.frags += frags;
    d.stars += stars;

    const before = petStageOf(this.state.frags - frags).lv;
    const after = petStageOf(this.state.frags).lv;
    if (after > before) {
      this.pet?.setLevel(petStageOf(this.state.frags));
      const st = petStageOf(this.state.frags);
      ui.toast(`${st.emoji} 宠物进化成「${st.name}」啦！`, 2600);
      audio.speak('Wow! I grow up! Thank you!', { rate: 0.82 });
    }

    return { stars, frags };
  }

  petStage() { return petStageOf(this.state.frags); }

  maybePraise() {
    ui.toast('👏 ' + PRAISE_ZH[Math.floor(Math.random() * PRAISE_ZH.length)] + ' 宠物在为你鼓掌');
  }

  syncHud() { ui.hud(Object.assign({}, this.state, { petStage: this.petStage() })); }

  // ---------- 说话 ----------
  say(en, zh = '', opts = {}) {
    ui.subtitle(en, zh, 0);
    return audio.speak(en, opts).then(() => ui.subtitle(null));
  }

  // ---------- 麦克风 / 摄像头 ----------
  async enableMic() {
    const r = await audio.enableMic();
    const btn = el('btn-mic');
    if (r.ok) {
      btn?.classList.add('on');
      btn?.classList.remove('off');
      ui.toast('🎤 麦克风已开启，说话时角色的嘴会跟着动');
    } else {
      btn?.classList.add('off');
      ui.toast(mediaErr('麦克风', r.reason), 3200);
    }
    return r;
  }

  disableMic() {
    audio.disableMic();
    el('btn-mic')?.classList.remove('on');
    el('btn-mic')?.classList.add('off');
    ui.showMic(false);
  }

  async enableCam() {
    const r = await cameraKit.enable();
    const btn = el('btn-cam');
    if (r.ok) { btn?.classList.add('on'); }
    else ui.toast(mediaErr('摄像头', r.reason), 3200);
    return r;
  }

  // ---------- 镜头预设 ----------
  setCameraPreset(p) { this.cameraPreset = p; }

  // ---------- 交互入口 ----------
  openInteractable(item) {
    if (!item) return;
    if (item.type === 'stage') { audio.stopSpeak(); openMap(this, item.stageId); return; }
    if (item.type === 'unit') { audio.stopSpeak(); showUnitMenu(this, item.unitId); return; }
    if (item.type === 'house') { this.openHouse(); return; }
    if (item.type === 'arcade') { audio.stopSpeak(); openArcadeMenu(this); return; }
    if (item.type === 'paint' || item.type === 'driver') { audio.stopSpeak(); openArcadeGame(this, item.type); return; }
    if (item.type === 'fishing') { startFishing(this); return; }
    if (item.type === 'balloon') { startBalloon(this); return; }
    if (item.type === 'chess') { startChess(this); return; }
  }

  openHouse() {
    const st = this.petStage();
    const nx = nextPetStage(this.state.frags);
    const learned = Object.keys(this.state.learned).length;
    ui.open(`
      <button class="close" data-close>✕</button>
      <h2>🏠 我的小屋</h2>
      <p class="lead">已学会 <b>${learned}</b> / ${TOTAL_COUNT} 个单词 · 星星 ⭐ ${this.state.stars}</p>
      <div class="petrow">
        <div style="font-size:44px">${st.emoji}</div>
        <div style="flex:1">
          <div style="font-weight:900;font-size:16px">${st.name} · Lv.${st.lv}</div>
          <div style="font-size:12.5px;color:#5b6b7c;margin-top:2px">${st.desc}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:900">🧩 ${this.state.frags}</div>
          <div style="font-size:11.5px;color:#5b6b7c">${nx ? `再 ${nx.need - this.state.frags} 个进化` : '已满级'}</div>
        </div>
      </div>
      <div class="grid2" style="margin-bottom:14px">
        <button class="mode" id="go-pet"><span class="em">🐾</span><span><span class="t">宠物图鉴</span><span class="d">看看它长大会变成什么</span></span></button>
        <button class="mode" id="go-shop"><span class="em">🛍️</span><span><span class="t">装扮商店</span><span class="d">用星星买帽子和眼镜</span></span></button>
      </div>
      <div style="font-size:12px;font-weight:800;color:#5b6b7c;margin:14px 0 8px">当前装扮</div>
      <div class="row">
        ${['hat', 'glass', 'scarf', 'bag'].map(slot => {
          const id = this.state.outfit[slot];
          const item = SHOP.find(i => i.id === id);
          return `<div class="item owned" style="min-width:96px">
            <div class="i-em">${item ? item.emoji : '🚫'}</div>
            <div class="i-n">${item ? item.name : '未装备'}</div>
          </div>`;
        }).join('')}
      </div>
    `, { wide: false });

    const p = el('panel');
    p.querySelector('#go-pet').onclick = () => this.openPet();
    p.querySelector('#go-shop').onclick = () => this.openShop();
  }

  openPet() {
    const cur = this.petStage();
    ui.open(`
      <button class="close" data-close>✕</button>
      <h2>🐾 宠物图鉴</h2>
      <p class="lead">每答对一道题都会得到 🧩 碎片，碎片够了宠物就进化。它越厉害，陪你说话越久。</p>
      <div class="petstage">
        ${PET_STAGES.map(s => {
          const locked = this.state.frags < s.need;
          return `<div class="stage ${s.lv === cur.lv ? 'on' : ''} ${locked ? 'lock' : ''}">
            <div class="s-em">${s.emoji}</div>
            <div class="s-n">${s.name}</div>
            <div class="s-c">${s.need}🧩</div>
          </div>`;
        }).join('')}
      </div>
      <div style="margin-top:16px;text-align:center;font-weight:800;color:#5b6b7c">
        当前 🧩 ${this.state.frags} ${nextPetStage(this.state.frags) ? `· 再 ${nextPetStage(this.state.frags).need - this.state.frags} 个进化` : '· 已满级'}
      </div>
      <button class="big ghost" data-close style="margin-top:16px">知道了</button>
    `);
  }

  openShop() {
    const render = () => {
      ui.open(`
        <button class="close" data-close>✕</button>
        <h2>🛍️ 装扮商店</h2>
        <p class="lead">用 ⭐ 星星买装扮。星星来自答对题目和小游戏。</p>
        <div style="font-weight:900;margin-bottom:12px">我的星星：⭐ ${this.state.stars}</div>
        <div class="shopgrid">
          ${SHOP.map(item => {
            const owned = this.state.owned.includes(item.id);
            const wearing = this.state.outfit[item.slot] === item.id;
            let label = `⭐ ${item.price}`;
            let cls = '';
            let disabled = false;
            if (owned) { label = wearing ? '正在戴' : '戴上'; cls = wearing ? '' : 'on'; disabled = wearing; }
            else if (this.state.stars < item.price) { label = '星星不够'; disabled = true; }
            return `<div class="item ${owned ? 'owned' : ''}">
              <div class="i-em">${item.emoji}</div>
              <div class="i-n">${escapeHtml(item.name)}</div>
              <div class="i-p">${escapeHtml(item.desc)}</div>
              <button class="i-btn ${cls}" data-buy="${item.id}" ${disabled ? 'disabled' : ''}>${label}</button>
            </div>`;
          }).join('')}
        </div>
      `);
      el('panel').querySelectorAll('[data-buy]').forEach(b => {
        b.onclick = () => {
          const item = SHOP.find(i => i.id === b.dataset.buy);
          if (!item) return;
          if (!this.state.owned.includes(item.id)) {
            if (this.state.stars < item.price) return;
            this.state.stars -= item.price;
            this.state.owned.push(item.id);
            ui.toast(`买到「${item.name}」啦！`);
          }
          this.state.outfit[item.slot] = item.id;
          this.applyOutfit();
          this.save();
          this.syncHud();
          render();
        };
      });
    };
    render();
  }

  applyOutfit() {
    const o = this.state.outfit;
    ['hat', 'glass', 'scarf', 'bag'].forEach(slot => {
      if (o[slot]) this.player?.equip(o[slot]);
    });
  }

  // ---------- 家长中心 ----------
  openParent() {
    const d = this.today();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const k = todayKey(dt);
      const rec = this.state.days[k] || { ms: 0, words: {}, correct: 0, attempts: 0 };
      days.push({ k, label: `${dt.getMonth() + 1}/${dt.getDate()}`, n: Object.keys(rec.words || {}).length, ms: rec.ms });
    }
    const maxN = Math.max(1, ...days.map(x => x.n));
    const learned = Object.entries(this.state.learned);
    const wrong = learned.filter(([, r]) => (r.w || 0) > 0).sort((a, b) => b[1].w - a[1].w).slice(0, 12);
    const acc = d.attempts ? Math.round((d.correct / d.attempts) * 100) : 0;

    ui.open(`
      <button class="close" data-close>✕</button>
      <h2>📊 家长中心</h2>
      <p class="lead">${this.state.name ? escapeHtml(this.state.name) + ' · ' : ''}今天的表现</p>
      <div class="statgrid">
        <div class="stat"><div class="s-v">${Object.keys(d.words).length}</div><div class="s-k">今日新词</div></div>
        <div class="stat"><div class="s-v">${fmtTime(d.ms / 1000)}</div><div class="s-k">今日时长</div></div>
        <div class="stat"><div class="s-v">${d.attempts}</div><div class="s-k">答题次数</div></div>
        <div class="stat"><div class="s-v">${acc}%</div><div class="s-k">今日正确率</div></div>
      </div>

      <div style="font-size:12.5px;font-weight:800;color:#5b6b7c;margin-bottom:8px">最近 7 天学词数</div>
      <div class="bars">
        ${days.map(x => `<div class="b">
          <i style="height:${Math.max(3, (x.n / maxN) * 100)}%"></i>
          <span>${x.label}</span>
        </div>`).join('')}
      </div>

      <div style="display:flex;gap:10px;margin:16px 0 6px;font-size:13px;font-weight:800;color:#5b6b7c">
        <span>累计学会 ${learned.length} / ${TOTAL_COUNT}</span>
        <span>·</span>
        <span>总时长 ${fmtTime(this.state.totalMs / 1000)}</span>
      </div>

      <div style="font-size:12.5px;font-weight:800;color:#5b6b7c;margin:16px 0 8px">需要复习的词</div>
      ${wrong.length
        ? `<table class="wt"><tr><th>单词</th><th>中文</th><th>错次</th></tr>
           ${wrong.map(([k, r]) => `<tr><td><b>${escapeHtml(k)}</b></td><td>${escapeHtml(r.zh || '')}</td><td>${r.w}</td></tr>`).join('')}
           </table>`
        : `<div style="font-size:13px;color:#5b6b7c;padding:10px 0">还没有错词，真棒 🎉</div>`}

      <div style="font-size:12.5px;font-weight:800;color:#5b6b7c;margin:18px 0 8px">声音设置</div>
      <div class="row">
        <button class="big ghost" id="p-bgm" style="flex:1">🎵 背景音乐：${this.state.settings.bgm ? '开' : '关'}</button>
        <button class="big ghost" id="p-sfx" style="flex:1">🔔 音效：${this.state.settings.sfx ? '开' : '关'}</button>
      </div>

      <div style="font-size:12.5px;font-weight:800;color:#5b6b7c;margin:18px 0 8px">存档（换电脑/重装浏览器前先备份）</div>
      <div class="row">
        <button class="big ghost" id="p-backup" style="flex:1">💾 导出存档</button>
        <button class="big ghost" id="p-restore" style="flex:1">📥 导入存档</button>
      </div>

      <div class="row" style="margin-top:16px">
        <button class="big ghost" id="p-export" style="flex:1">导出学习报告</button>
        <button class="big ghost" id="p-reset" style="flex:0 0 auto;padding:13px 18px;color:#b3182f">清空数据</button>
      </div>
    `, { wide: true });

    const p = el('panel');
    p.querySelector('#p-export').onclick = () => this.exportReport(days);
    p.querySelector('#p-bgm').onclick = () => {
      this.state.settings.bgm = !this.state.settings.bgm;
      this.applySoundSettings();
      this.save();
      p.querySelector('#p-bgm').textContent = `🎵 背景音乐：${this.state.settings.bgm ? '开' : '关'}`;
    };
    p.querySelector('#p-sfx').onclick = () => {
      this.state.settings.sfx = !this.state.settings.sfx;
      this.applySoundSettings();
      this.save();
      p.querySelector('#p-sfx').textContent = `🔔 音效：${this.state.settings.sfx ? '开' : '关'}`;
      if (this.state.settings.sfx) audio.sfx('correct');
    };
    p.querySelector('#p-backup').onclick = () => this.backupSave();
    p.querySelector('#p-restore').onclick = () => this.restoreSave();
    p.querySelector('#p-reset').onclick = () => {
      if (!confirm('确定清空所有学习记录吗？星星、宠物等级也会清零，不能恢复。')) return;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    };
  }

  // ---------- 声音设置 ----------
  applySoundSettings() {
    audio.sfxOn = !!this.state.settings.sfx;
    if (this.state.settings.bgm) audio.bgmStart();
    else audio.bgmStop();
  }

  // ---------- 存档备份 ----------
  backupSave() {
    const data = JSON.stringify(this.state, null, 2);
    const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `英语冒险岛_存档_${todayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    ui.toast('存档已导出，收好这个 json 文件');
  }

  restoreSave() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const s = JSON.parse(String(fr.result));
          if (!s || typeof s !== 'object' || !s.learned) throw new Error('格式不对');
          localStorage.setItem(SAVE_KEY, JSON.stringify(s));
          ui.toast('存档已导入，正在重新加载…');
          setTimeout(() => location.reload(), 800);
        } catch (e) {
          ui.toast('这个文件不是有效的存档');
        }
      };
      fr.readAsText(f);
    };
    inp.click();
  }

  exportReport(days) {
    const d = this.today();
    const learned = Object.entries(this.state.learned);
    const lines = [];
    lines.push('英语冒险岛 · 学习报告');
    lines.push('生成时间：' + new Date().toLocaleString('zh-CN'));
    lines.push('孩子：' + (this.state.name || '未命名'));
    lines.push('');
    lines.push('== 今日 ==');
    lines.push(`新学单词：${Object.keys(d.words).length} 个`);
    lines.push(`学习时长：${fmtTime(d.ms / 1000)}`);
    lines.push(`答题次数：${d.attempts}，正确率：${d.attempts ? Math.round((d.correct / d.attempts) * 100) : 0}%`);
    lines.push(`今日获得星星：${d.stars}`);
    lines.push('');
    lines.push('== 最近 7 天 ==');
    days.forEach(x => lines.push(`${x.k}  学词 ${x.n} 个  时长 ${fmtTime(x.ms / 1000)}`));
    lines.push('');
    lines.push('== 累计 ==');
    lines.push(`已学会：${learned.length} / ${TOTAL_COUNT} 词`);
    lines.push(`总时长：${fmtTime(this.state.totalMs / 1000)}`);
    lines.push('');
    lines.push('== 各学段进度 ==');
    STAGES.forEach(s => {
      let done = 0, total = 0;
      s.units.forEach(u => {
        const list = u.letters || u.words;
        total += list.length;
        done += list.filter(w => this.state.learned[w.en]).length;
      });
      lines.push(`${s.name}（${s.grade}）：${done}/${total}`);
      s.units.forEach(u => {
        const list = u.letters || u.words;
        const n = list.filter(w => this.state.learned[w.en]).length;
        lines.push(`    ${u.title}  ${n}/${list.length}`);
      });
    });
    lines.push('');
    lines.push('== 需复习 ==');
    learned.filter(([, r]) => (r.w || 0) > 0)
      .sort((a, b) => b[1].w - a[1].w)
      .forEach(([k, r]) => lines.push(`${k}（${r.zh || ''}） 错 ${r.w} 次`));

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `英语冒险岛_学习报告_${todayKey()}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    ui.toast('报告已下载');
  }

  openHelp() {
    ui.open(`
      <button class="close" data-close>✕</button>
      <h2>❓ 怎么玩</h2>
      <p class="lead">给爸妈和孩子看的说明书</p>
      <div style="font-size:14px;line-height:1.9">
        <b>走动</b>：WASD 或方向键，也可以直接点地面，角色会走过去。<br/>
        <b>学习</b>：走到发光的石碑前按 <b>E</b>（或点它），选一种玩法。<br/>
        <b>四类玩法</b>：看图选词 / 听音选图 / 拼写 / 跟读打分。<br/>
        <b>情景对话</b>：在单元菜单最下面，和宠物用英语聊 4 句。<br/>
        <b>嘴巴动起来</b>：开启 🎤 后，孩子一说话，角色的嘴就跟着动；<br/>
        <b>摄像头</b>：点 📷 打开右下角小窗口，孩子能看见自己说话的样子。<br/>
        <b>小游戏</b>：海边有钓鱼台、气球摊、棋桌，都要求说出单词才能过关。<br/>
        <b>养成</b>：题目给 🧩碎片 升宠物，⭐星星 在商店买装扮。<br/>
        <b>家长中心</b>：📊 里看今天学了多少、错了哪些词，可导出报告。
      </div>
      <div style="margin-top:16px;padding:14px;border-radius:16px;background:#fff8ef;font-size:13px;line-height:1.7">
        <b>小提示</b>：跟读打分需要浏览器语音识别。推荐用 <b>Microsoft Edge</b> 打开本游戏（识别更稳）。
        如果识别不可用，跟读环节会提示「我听过了，下一题」，其他玩法不受影响。
      </div>
      <button class="big ghost" data-close style="margin-top:16px">开始玩</button>
    `);
  }
}
