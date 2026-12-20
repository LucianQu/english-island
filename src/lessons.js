// ============================================================
//  学习模块：单元菜单 / 单词四玩法 / 字母三玩法 / 情景对话
//  反馈统一走：音效 → 中文语音（正确/错误 + 鼓励）→ 英文发音
// ============================================================
import { audio } from './audio.js';
import { ui, escapeHtml, el } from './ui.js';
import {
  UNIT_BY_ID, STAGE_BY_ID, ALL_WORDS, shuffle, pickN,
  PRAISE, PRAISE_ZH, WRONG_ZH, DIALOGUES,
} from './data.js';

const WORD_MODES = {
  pic:   { emo: '🖼️', t: '看图选词', d: '看图片，选出正确的英语单词' },
  audio: { emo: '🔊', t: '听音选图', d: '听发音，选出对应的图片' },
  spell: { emo: '⌨️', t: '拼写单词', d: '用字母把单词拼出来' },
  speak: { emo: '🎤', t: '跟读发音', d: '对着麦克风读，给你打分' },
};

const LETTER_MODES = {
  letteraudio: { emo: '🔊', t: '听音选字母', d: '听发音，点出对应的字母' },
  lettercase:  { emo: '🔤', t: '大小写配对', d: '看到大写，找出小写' },
  letterword:  { emo: '🌟', t: '字母音 + 例词', d: '学字母在单词里的发音' },
};

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

function praiseZh() { return PRAISE_ZH[Math.floor(Math.random() * PRAISE_ZH.length)]; }
function wrongZh() { return WRONG_ZH[Math.floor(Math.random() * WRONG_ZH.length)]; }

// ---------------- 单元菜单 ----------------
/** 回到学习地图（懒加载，避免和 map.js 循环依赖） */
export function backToMap(game, stageId) {
  import('./map.js').then(m => m.openMap(game, stageId)).catch(e => console.warn(e));
}

export function showUnitMenu(game, unitId, opts = {}) {
  const unit = UNIT_BY_ID[unitId];
  if (!unit) return;
  const stage = STAGE_BY_ID[unit.stageId];
  const list = unit.letters || unit.words;
  const done = list.filter(w => game.state.learned[w.en]).length;
  const pct = Math.round((done / list.length) * 100);
  const isLetter = !!unit.letters;
  const modes = isLetter ? LETTER_MODES : WORD_MODES;
  const keys = Object.keys(modes);
  const goBack = opts.back || (() => { audio.stopSpeak(); backToMap(game, unit.stageId); });

  const html = `
    <button class="close" data-close>✕</button>
    <div class="unit-head">
      <div class="u-icon">${unit.icon}</div>
      <div>
        <h2 style="margin:0">${escapeHtml(unit.title)}</h2>
        <div class="u-sub">${stage ? escapeHtml(stage.name) + ' · ' : ''}${escapeHtml(unit.zh)} · 共 ${list.length} 个${isLetter ? '字母' : '单词'} · 已掌握 <b>${done}</b></div>
      </div>
    </div>
    <div class="qprog" style="margin:14px 0 18px">
      <div class="bar" style="width:100%"><i style="width:${pct}%"></i></div>
    </div>
    <div class="grid2" id="mode-list"></div>
    <div class="mode-chat-wrap" id="chat-wrap"></div>
    <div class="chips-title">本单元${isLetter ? '字母' : '单词'}</div>
    <div id="word-chips"></div>
  `;
  const panel = ui.open(html, { back: goBack, backLabel: '返回学习地图' });

  const listEl = panel.querySelector('#mode-list');
  keys.forEach(m => {
    const b = document.createElement('button');
    b.className = 'mode';
    b.innerHTML = `<span class="em">${modes[m].emo}</span>
      <span><span class="t">${modes[m].t}</span><span class="d">${modes[m].d}</span></span>`;
    b.onclick = () => { audio.stopSpeak(); audio.sfx('tap'); startLesson(game, unitId, m); };
    listEl.appendChild(b);
  });

  // 情景对话（按学段）
  const script = DIALOGUES[unit.stageId];
  if (script) {
    const wrap = panel.querySelector('#chat-wrap');
    const chat = document.createElement('button');
    chat.className = 'mode wide-mode';
    chat.innerHTML = `<span class="em">💬</span>
      <span><span class="t">情景对话</span><span class="d">和宠物用英语聊 ${script.length} 句</span></span>`;
    chat.onclick = () => { audio.stopSpeak(); audio.sfx('tap'); startDialogue(game, unit.stageId, { unitId }); };
    wrap.appendChild(chat);
  }

  const chips = panel.querySelector('#word-chips');
  chips.innerHTML = list.map(w => {
    const ok = game.state.learned[w.en];
    const label = isLetter ? `${w.en} ${w.lower}` : w.en;
    return `<span class="tag" style="background:${ok ? '#e6fbf0' : '#f2f5f8'};color:${ok ? '#0f7a48' : '#5b6b7c'}">${w.emoji} ${escapeHtml(label)}</span>`;
  }).join('');
}

// ---------------- 通用练习 ----------------
export function startLesson(game, unitId, mode) {
  const unit = UNIT_BY_ID[unitId];
  if (!unit) return;
  const isLetter = !!unit.letters;
  const pool = isLetter ? unit.letters : unit.words;
  const asked = shuffle(pool).slice(0, Math.min(8, pool.length));
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };

  const goBack = () => { audio.stopSpeak(); showUnitMenu(game, unitId); };
  const panel = ui.open('', { wide: mode === 'spell', back: goBack });
  const modeInfo = (isLetter ? LETTER_MODES : WORD_MODES)[mode] || { t: '练习' };

  function head() {
    const pct = Math.round((ctx.i / asked.length) * 100);
    return `<div class="qhead">
      <div class="qprog">${unit.icon} ${escapeHtml(modeInfo.t)}
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="qprog">${Math.min(ctx.i + 1, asked.length)} / ${asked.length}</div>
    </div>`;
  }

  function wrongPool(word) {
    const same = unit.words.filter(w => w.en !== word.en);
    const stageWords = unit.stageId && STAGE_BY_ID[unit.stageId]
      ? STAGE_BY_ID[unit.stageId].units.flatMap(u => u.words || [])
      : [];
    const others = stageWords.concat(ALL_WORDS).filter(w => w.en !== word.en && !same.some(s => s.en === w.en));
    return [...same, ...pickN(others, 8)];
  }

  function letterWrongPool(word) {
    // 去重：同一个字母只作为干扰项出现一次
    const seen = new Set([word.en]);
    const out = [];
    [...unit.letters, ...STAGE_BY_ID.abc.units.flatMap(u => u.letters)].forEach(l => {
      if (seen.has(l.en)) return;
      seen.add(l.en);
      out.push(l);
    });
    return out;
  }

  // -------- 反馈：音效 + 中文语音 + 英文发音 + 大横幅 --------
  function respond(ok, w) {
    const r = game.award(ok, w, mode);
    if (ok) {
      audio.sfx('correct');
      ui.feedback(true, '正确！', `${w.en}${w.word ? ' · ' + w.word : ''} = ${w.zh}`);
      audio.sayZhShort('正确！' + praiseZh()).then(() => {
        audio.speak(isLetter ? (w.word || w.en) : w.en, { rate: 0.8 });
      });
    } else {
      audio.sfx('wrong');
      ui.feedback(false, '再想一想', `正确答案：${w.en} = ${w.zh}`);
      audio.sayZhShort(wrongZh()).then(() => {
        audio.speak(isLetter ? (w.word || w.en) : w.en, { rate: 0.72 });
      });
    }
    return r;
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
      const pool2 = shuffle([...letters, ...pickN(ALPHABET, 4)]);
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
          ${pool2.map((ch, i) => `<button class="letter" data-i="${i}" data-ch="${ch}">${ch.toUpperCase()}</button>`).join('')}
        </div>
        <div class="row" style="margin-top:14px">
          <button class="big ghost" id="clear" style="flex:1">重来</button>
        </div>`;
    } else if (mode === 'lettersound' || mode === 'letteraudio') {
      const opts = shuffle([w, ...pickN(letterWrongPool(w), 3)]);
      body = `
        <div class="qcard">
          <div class="big-letter">🎧</div>
          <div class="qzh" style="margin-top:8px">听发音，是哪个字母？</div>
          <button class="qspeaker" id="replay">🔊 再听一次</button>
        </div>
        <div class="opts letter-opts" id="opts">
          ${opts.map(o => `<button class="opt glyph" data-en="${escapeHtml(o.en)}">${o.en}</button>`).join('')}
        </div>`;
    } else if (mode === 'lettercase') {
      const opts = shuffle([w, ...pickN(letterWrongPool(w), 3)]);
      body = `
        <div class="qcard">
          <div class="big-letter">${w.en}</div>
          <div class="qzh">它的小写朋友是哪一个？</div>
        </div>
        <div class="opts letter-opts" id="opts">
          ${opts.map(o => `<button class="opt glyph" data-en="${escapeHtml(o.en)}">${o.lower}</button>`).join('')}
        </div>`;
    } else if (mode === 'letterword') {
      const opts = shuffle([w, ...pickN(letterWrongPool(w), 3)]);
      body = `
        <div class="qcard">
          <div class="big-letter">${w.en}${w.lower}</div>
          <div class="qzh">${w.en} says /${w.sound}/ · 哪个单词以它开头？</div>
          <button class="qspeaker" id="replay">🔊 听一听</button>
        </div>
        <div class="opts" id="opts">
          ${opts.map(o => `<button class="opt emoji" data-en="${escapeHtml(o.en)}">${o.wordEmoji}</button>`).join('')}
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
          <button class="big ghost" id="skip" style="flex:1">我听过了，下一题</button>
        </div>`;
    }

    panel.innerHTML = `<button class="close" data-close>✕</button>${head()}<div id="qbody">${body}</div><div id="fb"></div>${ui.backBtnHtml('返回玩法菜单')}`;
    bind(w);
  }

  function bind(w) {
    const fb = panel.querySelector('#fb');

    const finish = (ok) => {
      if (ctx.locked) return;
      ctx.locked = true;
      const r = respond(ok, w);
      ctx.stars += r.stars;
      ctx.frags += r.frags;
      if (ok) ctx.right++;
      if (fb) fb.innerHTML = '';
      game.save();
      game.syncHud();
      setTimeout(() => { ctx.i++; render(); }, ok ? 1900 : 2100);
    };

    if (mode === 'pic' || mode === 'audio' || mode === 'letteraudio' ||
        mode === 'lettercase' || mode === 'letterword') {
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
      if (replay) {
        replay.onclick = () => {
          audio.sfx('tap');
          if (mode === 'letterword') audio.speak(`${w.en} says /${w.sound}/, ${w.word}`, { rate: 0.7 });
          else audio.speak(mode === 'letteraudio' || mode === 'lettercase' ? w.en : w.en, { rate: 0.72 });
        };
      }
      // 自动出题音
      const auto = () => {
        if (mode === 'audio') audio.speak(w.en, { rate: 0.72 });
        else if (mode === 'letteraudio') audio.speak(w.en, { rate: 0.62 });
        else if (mode === 'letterword') audio.speak(`${w.en} says /${w.sound}/, ${w.word}`, { rate: 0.68 });
      };
      setTimeout(auto, 280);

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
            audio.sfx('wrong');
            setTimeout(() => btn.classList.remove('wrong'), 420);
            return;
          }
          audio.sfx('tap');
          btn.classList.add('used');
          filled++;
          sync();
          if (filled === answer.length) setTimeout(() => finish(true), 220);
        };
      });

      panel.querySelector('#clear').onclick = () => {
        if (ctx.locked) return;
        filled = 0;
        sync();
        panel.querySelectorAll('#letters .letter').forEach(b => b.classList.remove('used'));
      };
      slotEls.forEach(s => s.textContent = '');
      setTimeout(() => audio.speak(w.en, { rate: 0.8 }), 240);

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
        finish(stars >= 1);
      };
    }
  }

  function summary() {
    const pct = Math.round((ctx.right / asked.length) * 100);
    const medal = pct >= 90 ? '🏆' : pct >= 70 ? '🥈' : pct >= 50 ? '🥉' : '🌱';
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="arc-end">
        <div class="arc-medal">${medal}</div>
        <h2>练完啦！</h2>
        <p class="lead">答对 <b>${ctx.right}</b> / ${asked.length} 题 · 正确率 ${pct}%</p>
        <div class="statgrid" style="grid-template-columns:1fr 1fr">
          <div class="stat"><div class="s-v">+${ctx.stars}⭐</div><div class="s-k">星星</div></div>
          <div class="stat"><div class="s-v">+${ctx.frags}🧩</div><div class="s-k">碎片</div></div>
        </div>
        <button class="big" id="again" style="margin:14px 0 10px">再来一轮</button>
        <button class="big ghost" data-close>回岛上去</button>
      </div>
      ${ui.backBtnHtml('返回玩法菜单')}`;
    panel.querySelector('#again').onclick = () => startLesson(game, unitId, mode);
    if (pct >= 70) { audio.sfx('win'); game.maybePraise(); }
  }

  render();
}

// ---------------- 情景对话 ----------------
export function startDialogue(game, stageId, opts = {}) {
  const script = DIALOGUES[stageId] || DIALOGUES.g1;
  const ctx = { i: 0, ok: 0, tries: 0 };
  const goBack = () => {
    audio.stopSpeak();
    const uid = opts.unitId || game.state.lastUnit;
    if (uid) showUnitMenu(game, uid);
    else backToMap(game, stageId);
  };
  const panel = ui.open('', { wide: false, back: goBack });

  function render() {
    if (ctx.i >= script.length) return summary();
    const turn = script[ctx.i];
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="qhead">
        <div class="qprog">💬 情景对话
          <div class="bar"><i style="width:${(ctx.i / script.length) * 100}%"></i></div>
        </div>
        <div class="qprog">${ctx.i + 1} / ${script.length}</div>
      </div>
      <div class="qcard talk">
        <div class="talk-pet">${game.petStage().emoji}</div>
        <div class="talk-body">
          <div class="qword" style="margin:0 0 4px">${escapeHtml(turn.ask)}</div>
          <div class="qzh" style="text-align:left">${escapeHtml(turn.zh)}</div>
          <button class="qspeaker" id="replay" style="margin-top:10px">🔊 再听一次</button>
        </div>
      </div>
      <div class="micbig">
        <button class="micbtn" id="micbtn">🎤</button>
        <div class="mic-tip" id="mictip">点一下麦克风，用英语回答</div>
      </div>
      <div class="heard" id="heard">提示：${escapeHtml(turn.hint)}</div>
      <div class="row" style="margin-top:12px">
        <button class="big ghost" id="hintbtn" style="flex:1">看答案</button>
        <button class="big ghost" id="nextbtn" style="flex:1">下一句</button>
      </div>
      ${ui.backBtnHtml('返回玩法菜单')}`;

    const micbtn = panel.querySelector('#micbtn');
    const heard = panel.querySelector('#heard');
    const tip = panel.querySelector('#mictip');

    panel.querySelector('#replay').onclick = () => audio.speak(turn.ask, { rate: 0.78 });
    setTimeout(() => game.say(turn.ask, turn.zh, { rate: 0.78 }), 220);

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
        game.award(true, { en: turn.hint, zh: '对话', unit: stageId }, 'chat');
        ctx.ok++;
        audio.sfx('correct');
        ui.feedback(true, '说得好！', '');
        audio.sayZhShort('正确！' + praiseZh());
        heard.innerHTML = `我听到：<b>${escapeHtml(res.transcript)}</b>
          <div style="margin-top:6px" class="res-ok">✅ 回答得真好！</div>`;
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, 1600);
      } else {
        ctx.tries++;
        audio.sfx('wrong');
        ui.feedback(false, '再试一次', `可以说：${turn.hint}`);
        audio.sayZhShort(wrongZh());
        heard.innerHTML = `我听到：<b>${escapeHtml(res.transcript)}</b>
          <div style="margin-top:6px" class="res-meh">差一点点，试试这样说：${escapeHtml(turn.hint)}</div>`;
        if (ctx.tries >= 2) tip.textContent = '没关系，跟着读一遍就很好啦';
      }
    };
  }

  function summary() {
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="arc-end">
        <div class="arc-medal">💬</div>
        <h2>对话结束！</h2>
        <p class="lead">成功回答 ${ctx.ok} / ${script.length} 句</p>
        <button class="big" data-close style="margin-top:14px">回岛上去</button>
      </div>
      ${ui.backBtnHtml('返回玩法菜单')}`;
  }

  render();
}
