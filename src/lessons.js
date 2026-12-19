// ============================================================
//  学习模块：单元菜单 / 看图选词 / 听音选图 / 拼写 / 跟读 / 情景对话
// ============================================================
import { audio } from './audio.js';
import { ui, escapeHtml, el } from './ui.js';
import { UNIT_BY_ID, ALL_WORDS, shuffle, pickN, PRAISE, PRAISE_ZH, DIALOGUES } from './data.js';

const MODES = {
  pic:   { emo: '🖼️', t: '看图选词', d: '看图片，选出正确的英语单词' },
  audio: { emo: '🔊', t: '听音选图', d: '听发音，选出对应的图片' },
  spell: { emo: '⌨️', t: '拼写单词', d: '用字母把单词拼出来' },
  speak: { emo: '🎤', t: '跟读发音', d: '对着麦克风读，AI 给你打分' },
  chat:  { emo: '💬', t: '情景对话', d: '和宠物用英语聊几句' },
};

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

// ---------------- 单元菜单 ----------------
export function showUnitMenu(game, unitId) {
  const unit = UNIT_BY_ID[unitId];
  const done = unit.words.filter(w => game.state.learned[w.en]).length;
  const pct = Math.round((done / unit.words.length) * 100);

  const html = `
    <button class="close" data-close>✕</button>
    <h2>${unit.icon} ${escapeHtml(unit.title)}</h2>
    <p class="lead">${escapeHtml(unit.zh)} · 共 ${unit.words.length} 个单词 · 已掌握 <b>${done}</b> 个</p>
    <div class="qprog" style="margin-bottom:16px">
      <div class="bar" style="width:100%"><i style="width:${pct}%"></i></div>
    </div>
    <div class="grid2" id="mode-list"></div>
    <div style="margin-top:14px" id="word-chips"></div>
  `;
  const panel = ui.open(html);

  const list = panel.querySelector('#mode-list');
  ['pic', 'audio', 'spell', 'speak'].forEach(m => {
    const b = document.createElement('button');
    b.className = 'mode';
    b.innerHTML = `<span class="em">${MODES[m].emo}</span>
      <span><span class="t">${MODES[m].t}</span><span class="d">${MODES[m].d}</span></span>`;
    b.onclick = () => { audio.stopSpeak(); startLesson(game, unitId, m); };
    list.appendChild(b);
  });

  const chat = document.createElement('button');
  chat.className = 'mode';
  chat.style.marginTop = '10px';
  chat.style.width = '100%';
  chat.innerHTML = `<span class="em">${MODES.chat.emo}</span>
    <span><span class="t">${MODES.chat.t}</span><span class="d">${MODES.chat.d}</span></span>`;
  chat.onclick = () => { audio.stopSpeak(); startDialogue(game, unitId); };
  panel.appendChild(chat);

  const chips = panel.querySelector('#word-chips');
  chips.innerHTML = `<div style="font-size:12px;font-weight:800;color:#5b6b7c;margin-bottom:8px">本单元单词</div>` +
    unit.words.map(w => {
      const ok = game.state.learned[w.en];
      return `<span class="tag" style="background:${ok ? '#e6fbf0' : '#f2f5f8'};color:${ok ? '#0f7a48' : '#5b6b7c'}">${w.emoji} ${escapeHtml(w.en)}</span>`;
    }).join('');
}

// ---------------- 通用练习 ----------------
export function startLesson(game, unitId, mode) {
  const unit = UNIT_BY_ID[unitId];
  const asked = shuffle(unit.words).slice(0, Math.min(8, unit.words.length));
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };

  const panel = ui.open('', { wide: mode === 'spell' });

  function head() {
    const pct = Math.round((ctx.i / asked.length) * 100);
    return `<div class="qhead">
      <div class="qprog">${unit.icon} Unit ${unit.id} · ${MODES[mode].t}
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="qprog">${Math.min(ctx.i + 1, asked.length)} / ${asked.length}</div>
    </div>`;
  }

  function wrongPool(word) {
    const same = unit.words.filter(w => w.en !== word.en);
    const others = ALL_WORDS.filter(w => w.unit !== unit.id && w.en !== word.en);
    return [...same, ...pickN(others, 6)];
  }

  function render() {
    if (ctx.i >= asked.length) return summary();
    ctx.locked = false;
    const w = asked[ctx.i];
    let body = '';

    if (mode === 'pic') {
      const opts = shuffle([w, ...pickN(wrongPool(w), 3)]);
      body = `
        <div class="qcard"><div class="qemoji">${w.emoji}</div><div class="qzh">这是什么？</div></div>
        <div class="opts" id="opts">
          ${opts.map(o => `<button class="opt" data-en="${escapeHtml(o.en)}">${escapeHtml(o.en)}</button>`).join('')}
        </div>`;
    } else if (mode === 'audio') {
      const opts = shuffle([w, ...pickN(wrongPool(w), 3)]);
      body = `
        <div class="qcard">
          <div class="qzh" style="margin-bottom:12px">听一听，是哪一个？</div>
          <button class="qspeaker" id="replay">🔊 再听一次</button>
        </div>
        <div class="opts" id="opts">
          ${opts.map(o => `<button class="opt emoji" data-en="${escapeHtml(o.en)}">${o.emoji}</button>`).join('')}
        </div>`;
    } else if (mode === 'spell') {
      const letters = w.en.replace(/ /g, '').split('');
      const pool = shuffle([...letters, ...pickN(ALPHABET, 4)]);
      body = `
        <div class="qcard">
          <div class="qemoji">${w.emoji}</div>
          <div class="qzh">${escapeHtml(w.zh)}</div>
        </div>
        <div class="slots" id="slots">
          ${w.en.split('').map(ch => ch === ' '
            ? `<div class="slot space"></div>`
            : `<div class="slot"></div>`).join('')}
        </div>
        <div class="letters" id="letters">
          ${pool.map((ch, i) => `<button class="letter" data-i="${i}" data-ch="${ch}">${ch.toUpperCase()}</button>`).join('')}
        </div>
        <div class="row" style="margin-top:14px">
          <button class="big ghost" id="clear" style="flex:1;font-size:14px;padding:12px">重来</button>
        </div>`;
    } else {
      const on = audio.micReady;
      body = `
        <div class="qcard">
          <div class="qemoji">${w.emoji}</div>
          <div class="qword">${escapeHtml(w.en)}</div>
          <div class="qzh">${escapeHtml(w.zh)}</div>
          <button class="qspeaker" id="replay">🔊 听标准发音</button>
        </div>
        <div class="micbig">
          <button class="micbtn" id="micbtn">🎤</button>
          <div class="mic-tip" id="mictip">${on ? '点一下，然后大声读出来' : '麦克风未开启，点右上角 🎤 开启后再来'}</div>
        </div>
        <div class="heard" id="heard">还没开始</div>
        <div class="row" style="margin-top:12px">
          <button class="big ghost" id="skip" style="flex:1;font-size:14px;padding:12px">我听过了，下一题</button>
        </div>`;
    }

    panel.innerHTML = `<button class="close" data-close>✕</button>${head()}<div id="qbody">${body}</div><div id="fb"></div>`;
    bind(w);
  }

  function bind(w) {
    const fb = panel.querySelector('#fb');

    const finish = (ok, extra = '') => {
      if (ctx.locked) return;
      ctx.locked = true;
      if (ok) {
        ctx.right++;
        const r = game.award(true, w, mode);
        ctx.stars += r.stars;
        ctx.frags += r.frags;
        fb.innerHTML = `<div class="feedback ok">✅ 太棒了！ ${PRAISE[Math.floor(Math.random() * PRAISE.length)]}
          <span class="ex">${escapeHtml(w.en)} = ${escapeHtml(w.zh)} 　+${r.stars}⭐ +${r.frags}🧩</span></div>`;
        audio.speak(w.en, { rate: 0.8 });
      } else {
        game.award(false, w, mode);
        fb.innerHTML = `<div class="feedback no">再听一次哦～<span class="ex">正确答案：${escapeHtml(w.en)} = ${escapeHtml(w.zh)}</span></div>`;
        audio.speak(w.en, { rate: 0.72 });
      }
      game.save();
      game.syncHud();
      setTimeout(() => { ctx.i++; render(); }, ok ? 1100 : 1700);
    };

    if (mode === 'pic' || mode === 'audio') {
      panel.querySelectorAll('#opts .opt').forEach(btn => {
        btn.onclick = () => {
          if (ctx.locked) return;
          const correct = btn.dataset.en === w.en;
          btn.classList.add(correct ? 'right' : 'wrong');
          if (!correct) {
            panel.querySelectorAll('#opts .opt').forEach(b => {
              if (b.dataset.en === w.en) b.classList.add('right');
            });
          }
          panel.querySelectorAll('#opts .opt').forEach(b => b.disabled = true);
          finish(correct);
        };
      });
      const replay = panel.querySelector('#replay');
      if (replay) replay.onclick = () => audio.speak(w.en, { rate: 0.72 });
      if (mode === 'audio') {
        setTimeout(() => audio.speak(w.en, { rate: 0.72 }), 260);
      }
    } else if (mode === 'spell') {
      const slots = panel.querySelector('#slots');
      const slotEls = Array.from(slots.querySelectorAll('.slot:not(.space)'));
      let filled = 0;
      const answer = w.en.replace(/ /g, '');

      const sync = () => {
        slotEls.forEach((s, i) => {
          const ch = i < filled ? answer[i] : '';
          s.textContent = ch.toUpperCase();
          s.classList.toggle('filled', !!ch);
        });
      };

      panel.querySelectorAll('#letters .letter').forEach(btn => {
        btn.onclick = () => {
          if (ctx.locked || filled >= answer.length) return;
          if (btn.classList.contains('used')) return;
          if (btn.dataset.ch !== answer[filled]) {
            btn.classList.add('wrong');
            setTimeout(() => btn.classList.remove('wrong'), 400);
            return;
          }
          btn.classList.add('used');
          filled++;
          sync();
          if (filled === answer.length) {
            setTimeout(() => finish(true), 200);
          }
        };
      });

      panel.querySelector('#clear').onclick = () => {
        if (ctx.locked) return;
        filled = 0;
        sync();
        panel.querySelectorAll('#letters .letter').forEach(b => b.classList.remove('used'));
      };
      slotEls.forEach(s => s.textContent = '');
      setTimeout(() => audio.speak(w.en, { rate: 0.8 }), 200);

    } else {
      const micbtn = panel.querySelector('#micbtn');
      const heard = panel.querySelector('#heard');
      const tip = panel.querySelector('#mictip');
      const replay = panel.querySelector('#replay');
      replay.onclick = () => audio.speak(w.en, { rate: 0.72 });
      panel.querySelector('#skip').onclick = () => finish(true);

      micbtn.onclick = async () => {
        if (ctx.locked) return;
        if (!audio.micReady) {
          const r = await game.enableMic();
          if (!r.ok) {
            tip.innerHTML = '麦克风打不开，先用耳朵听、跟着读，然后点「我听过了」继续。';
            audio.speak(w.en, { rate: 0.7 });
            return;
          }
        }
        micbtn.classList.add('listening');
        tip.textContent = '正在听… 大声读出来！';
        heard.innerHTML = '🎙️ …';
        ui.showMic(true);

        let res = null;
        let code = null;
        try {
          res = await audio.listen({ lang: 'en-US', timeout: 7000 });
        } catch (e) {
          res = null;
          code = e?.code || 'error';
        }
        micbtn.classList.remove('listening');
        ui.showMic(false);

        if (!res || !res.transcript) {
          const msg =
            code === 'unsupported' ? '这个浏览器不支持语音识别，跟着读一遍后点「我听过了」就行。'
            : code === 'not-allowed' || code === 'service-not-allowed' ? '浏览器没给麦克风权限，点地址栏左边允许一下。'
            : code === 'network' ? '语音识别连不上网（国内 Chrome 常见），换 Edge 打开更稳。'
            : code === 'no-speech' || code === 'nospeech' ? '没听到声音，靠近麦克风再读一次～'
            : '没听清 😅 再试一次，或者点「我听过了」';
          heard.innerHTML = msg;
          tip.textContent = '可以再点一次麦克风';
          return;
        }

        let best = 0, bestAlt = res.transcript;
        for (const a of (res.alternatives || [res.transcript])) {
          const s = audio.score(w.en, a);
          if (s > best) { best = s; bestAlt = a; }
        }
        const stars = best >= 0.85 ? 3 : best >= 0.65 ? 2 : best >= 0.45 ? 1 : 0;
        heard.innerHTML = `我听到：<b>${escapeHtml(bestAlt)}</b> · 相似度 ${Math.round(best * 100)}分
          <div style="margin-top:6px" class="${stars >= 2 ? 'res-ok' : stars === 1 ? 'res-meh' : 'res-no'}">
            ${'⭐'.repeat(Math.max(1, stars))}${stars >= 2 ? ' 说得不错！' : ' 再清楚一点试试'}
          </div>`;
        finish(stars >= 1, 'speak');
      };
    }
  }

  function summary() {
    const pct = Math.round((ctx.right / asked.length) * 100);
    const medal = pct >= 90 ? '🏆' : pct >= 70 ? '🥈' : pct >= 50 ? '🥉' : '🌱';
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div style="text-align:center;padding:8px 0 4px">
        <div style="font-size:64px;line-height:1">${medal}</div>
        <h2 style="margin:8px 0 2px">练完啦！</h2>
        <p class="lead">答对 <b>${ctx.right}</b> / ${asked.length} 题 · 正确率 ${pct}%</p>
        <div class="statgrid" style="grid-template-columns:1fr 1fr;margin:16px 0">
          <div class="stat"><div class="s-v">+${ctx.stars}⭐</div><div class="s-k">星星</div></div>
          <div class="stat"><div class="s-v">+${ctx.frags}🧩</div><div class="s-k">碎片</div></div>
        </div>
        <button class="big" id="again" style="margin-bottom:10px">再来一轮</button>
        <button class="big ghost" data-close>回岛上去</button>
      </div>`;
    panel.querySelector('#again').onclick = () => startLesson(game, unitId, mode);
    if (pct >= 70) game.maybePraise();
  }

  render();
}

// ---------------- 情景对话 ----------------
export function startDialogue(game, unitId) {
  const script = DIALOGUES[unitId] || DIALOGUES[1];
  const ctx = { i: 0, ok: 0, tries: 0 };

  const panel = ui.open('', { wide: false });

  function render() {
    if (ctx.i >= script.length) return summary();
    const turn = script[ctx.i];
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="qhead">
        <div class="qprog">💬 情景对话 · Unit ${unitId}</div>
        <div class="qprog">${ctx.i + 1} / ${script.length}</div>
      </div>
      <div class="qcard" style="text-align:left;background:linear-gradient(160deg,#fffdf5,#fff6e3);border-color:#ffe2b0">
        <div style="display:flex;gap:12px;align-items:flex-start">
          <div style="font-size:40px;line-height:1">${game.petStage().emoji}</div>
          <div style="flex:1">
            <div class="qword" style="font-size:22px;margin:0 0 4px">${escapeHtml(turn.ask)}</div>
            <div class="qzh" style="text-align:left">${escapeHtml(turn.zh)}</div>
            <button class="qspeaker" id="replay" style="margin-top:10px">🔊 再听一次</button>
          </div>
        </div>
      </div>
      <div class="micbig">
        <button class="micbtn" id="micbtn">🎤</button>
        <div class="mic-tip" id="mictip">点一下麦克风，用英语回答</div>
      </div>
      <div class="heard" id="heard">提示：${escapeHtml(turn.hint)}</div>
      <div class="row" style="margin-top:12px">
        <button class="big ghost" id="hintbtn" style="flex:1;font-size:14px;padding:12px">看答案</button>
        <button class="big ghost" id="nextbtn" style="flex:1;font-size:14px;padding:12px">下一句</button>
      </div>`;

    const micbtn = panel.querySelector('#micbtn');
    const heard = panel.querySelector('#heard');
    const tip = panel.querySelector('#mictip');

    panel.querySelector('#replay').onclick = () => audio.speak(turn.ask, { rate: 0.78 });
    setTimeout(() => game.say(turn.ask, turn.zh, { rate: 0.78 }), 200);

    panel.querySelector('#hintbtn').onclick = () => {
      heard.innerHTML = `可以说：<b>${escapeHtml(turn.hint)}</b>`;
      audio.speak(turn.hint, { rate: 0.7 });
    };
    panel.querySelector('#nextbtn').onclick = () => { ctx.i++; ctx.tries = 0; render(); };

    micbtn.onclick = async () => {
      if (!audio.micReady) {
        const r = await game.enableMic();
        if (!r.ok) { tip.textContent = '麦克风打不开，可以先看答案，跟着读一遍。'; return; }
      }
      micbtn.classList.add('listening');
      tip.textContent = '正在听… 说完可以点一下停止';
      ui.showMic(true);

      let res = null;
      try { res = await audio.listen({ lang: 'en-US', timeout: 8000 }); } catch (e) { res = null; }
      micbtn.classList.remove('listening');
      ui.showMic(false);

      if (!res || !res.transcript) {
        heard.innerHTML = '没听清，再说一次吧～ 也可以点「看答案」';
        return;
      }
      const said = (res.transcript || '').toLowerCase();
      const hit = turn.keys.some(k => said.includes(k));
      if (hit) {
        const r = game.award(true, { en: turn.hint, zh: '对话', unit: unitId }, 'chat');
        ctx.ok++;
        heard.innerHTML = `我听到：<b>${escapeHtml(res.transcript)}</b>
          <div style="margin-top:6px" class="res-ok">✅ 回答得真好！ +${r.stars}⭐ +${r.frags}🧩</div>`;
        game.say('Great! ' + turn.hint, '', { rate: 0.8 });
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, 1400);
      } else {
        ctx.tries++;
        heard.innerHTML = `我听到：<b>${escapeHtml(res.transcript)}</b>
          <div style="margin-top:6px" class="res-meh">差一点点，试试这样说：${escapeHtml(turn.hint)}</div>`;
        if (ctx.tries >= 2) {
          tip.textContent = '没关系，跟着读一遍就很好啦';
        }
      }
    };
  }

  function summary() {
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div style="text-align:center;padding:8px 0">
        <div style="font-size:60px">💬</div>
        <h2 style="margin:8px 0 2px">对话结束！</h2>
        <p class="lead">成功回答 ${ctx.ok} / ${script.length} 句</p>
        <button class="big" data-close style="margin-top:10px">回岛上去</button>
      </div>`;
  }

  render();
}
