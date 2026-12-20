// ============================================================
//  arcade.js —— 游戏乐园
//  13 款 2D 小游戏 + 统一入口（游戏列表 / 难度 / 结算）
//  设计原则（4 岁能自己玩）：
//   · 全部「听中文 + 听英文 → 点图片」，不需要识字
//   · 没有倒计时惩罚、点错不中断，可以重来
//   · 选项 2 / 3 / 4 个（简单 / 中等 / 挑战），图大、字大
// ============================================================
import { audio } from './audio.js';
import { ui, escapeHtml } from './ui.js';
import { STAGE_BY_ID, shuffle, pickN, PRAISE_ZH, WRONG_ZH } from './data.js';

// ------------------------------------------------------------
//  词库
// ------------------------------------------------------------
// 4 岁最容易的词：动物 / 水果 / 颜色 / 玩具 / 身体 / 数字
const TODDLER_UNITS = ['g2u2', 'g2u1', 'g1u4', 'g1u5', 'g2u3', 'g1u3'];

function unitWords(stageId, unitId) {
  const s = STAGE_BY_ID[stageId];
  const u = s && s.units.find(x => x.id === unitId);
  return (u && u.words ? u.words : []).map(w => Object.assign({}, w, { stageId, unitId }));
}

export function toddlerPool() {
  const out = [];
  TODDLER_UNITS.forEach(id => out.push(...unitWords(id.slice(0, 2), id)));
  return out;
}

export function poolFor(level = 1) {
  if (level <= 1) return toddlerPool();
  const stages = level === 2 ? ['g1', 'g2'] : ['g3', 'g4', 'g5', 'g6'];
  const out = [];
  stages.forEach(id => {
    const s = STAGE_BY_ID[id];
    if (!s) return;
    s.units.forEach(u => (u.words || []).forEach(w => out.push(Object.assign({}, w, { stageId: id }))));
  });
  return out.length ? out : toddlerPool();
}

const COLOUR_HEX = {
  red: '#ff4d4d', blue: '#3d8bfd', yellow: '#ffd93b', green: '#35c17e',
  pink: '#ff8fc8', orange: '#ff9a3d', purple: '#a06bff',
  black: '#2a2a2a', white: '#f7f9fb', brown: '#a06a3c',
};

// ------------------------------------------------------------
//  公共小工具
// ------------------------------------------------------------
/** 当前小游戏「返回上一级」要去的地方（难度选择页） */
let CUR_BACK = null;
/** 难度页自己的「返回」去处（游戏乐园 / 回岛上） */
let DIFF_BACK = null;
let DIFF_LABEL = '返回游戏乐园';

function say(w) {
  return audio.sayZhShort(w.zh).then(() => audio.speak(w.en, { rate: 0.75 }));
}
function praiseZh() {
  return PRAISE_ZH[Math.floor(Math.random() * PRAISE_ZH.length)];
}
function wrongZh() {
  return WRONG_ZH[Math.floor(Math.random() * WRONG_ZH.length)];
}

function summary(game, { emoji, title, ok, total, stars, frags, onAgain }) {
  const pct = total ? Math.round((ok / total) * 100) : 100;
  const medal = pct >= 90 ? '🏆' : pct >= 60 ? '🥈' : '🌱';
  ui.open(`
    <button class="close" data-close>✕</button>
    <div class="arc-end">
      <div class="arc-medal">${pct >= 60 ? medal : emoji}</div>
      <h2>${escapeHtml(title)}</h2>
      <p class="lead">答对 <b>${ok}</b> / ${total}</p>
      <div class="statgrid" style="grid-template-columns:1fr 1fr">
        <div class="stat"><div class="s-v">+${stars}⭐</div><div class="s-k">星星</div></div>
        <div class="stat"><div class="s-v">+${frags}🧩</div><div class="s-k">碎片</div></div>
      </div>
      <button class="big" id="arc-again" style="margin:14px 0 10px">再玩一次</button>
      <button class="big ghost" data-close>回岛上去</button>
    </div>
  `, { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });
  const again = document.getElementById('arc-again');
  if (again) again.onclick = () => { ui.closePanel(); onAgain(); };
  audio.sfx('win');
  game.maybePraise();
}

// ============================================================
//  1~7. 点点类（同一套引擎，不同皮肤）
// ============================================================
const TAP_KINDS = {
  mole:   { emo: '🐹', name: '打地鼠', task: '打掉它！', tip: '听到就点它',   style: 'mole' },
  bubble: { emo: '🫧', name: '戳泡泡', task: '戳破它！', tip: '点一下泡泡',   style: 'bubble' },
  fruit:  { emo: '🍎', name: '摘果子', task: '摘下它！', tip: '点一下果子',   style: 'fruit' },
  feed:   { emo: '🐰', name: '喂小兔', task: '喂给它！', tip: '小兔饿了',     style: 'feed' },
  train:  { emo: '🚂', name: '小火车', task: '装上它！', tip: '给火车装货',   style: 'train' },
  ice:    { emo: '🎁', name: '敲冰块', task: '敲开它！', tip: '里面藏着玩具', style: 'ice' },
  star:   { emo: '🚀', name: '接星星', task: '接住它！', tip: '接住对的星星', style: 'star' },
};

export const TAP_GAMES = Object.keys(TAP_KINDS);

export function startTapGame(game, kind, level = 1) {
  const cfg = TAP_KINDS[kind];
  if (!cfg) return;
  const pool = poolFor(level);
  const optCount = level <= 1 ? 2 : level === 2 ? 3 : 4;
  const ROUNDS = 5;
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function render() {
    if (ctx.i >= ROUNDS) {
      return summary(game, {
        emoji: cfg.emo, title: `${cfg.name} · 玩完啦`, ok: ctx.right, total: ROUNDS,
        stars: ctx.stars, frags: ctx.frags, onAgain: () => startTapGame(game, kind, level),
      });
    }

    const target = pickN(pool, 1)[0];
    const others = pool.filter(w => w.en !== target.en);
    const opts = shuffle([target].concat(pickN(others, Math.min(optCount - 1, others.length))));
    ctx.locked = false;

    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">${cfg.emo} ${cfg.name}</div>
        <div class="tg-dots">${Array.from({ length: ROUNDS }, (_, k) =>
          `<i class="${k < ctx.i ? 'done' : k === ctx.i ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      <div class="tg-task">听一听，<b>${cfg.task}</b></div>
      <button class="tg-replay" id="tg-replay">🔊 再听一次</button>
      <div class="tg-stage ${cfg.style}">
        ${cfg.style === 'feed' ? '<div class="tg-pet" id="tg-pet">🐰</div>' : ''}
        <div class="tg-grid" style="--n:${opts.length}">
          ${opts.map((o, k) => `<button class="tg-opt" data-en="${escapeHtml(o.en)}" style="--k:${k}">
            <span class="tg-emoji">${o.emoji}</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="tg-tip">${cfg.tip}</div>
    `;

    requestAnimationFrame(() => {
      panel.querySelectorAll('.tg-opt').forEach((b, k) => setTimeout(() => b.classList.add('in'), k * 70));
    });
    setTimeout(() => say(target), 220);

    panel.querySelector('#tg-replay').onclick = () => { audio.sfx('tap'); say(target); };

    panel.querySelectorAll('.tg-opt').forEach(btn => {
      btn.onclick = () => {
        if (ctx.locked) return;
        ctx.locked = true;
        const ok = btn.dataset.en === target.en;
        const r = game.award(ok, target, 'arcade');
        ctx.stars += r.stars; ctx.frags += r.frags;

        if (ok) {
          ctx.right++;
          btn.classList.add('good');
          if (cfg.style === 'ice') btn.classList.add('crack');
          if (cfg.style === 'feed') {
            const pet = panel.querySelector('#tg-pet');
            if (pet) { pet.textContent = '😋'; pet.classList.add('eat'); }
          }
          audio.sfx('correct');
          ui.feedback(true, '对啦！', `${target.emoji} ${target.en} = ${target.zh}`);
          audio.sayZhShort('正确！' + praiseZh())
            .then(() => audio.speak(target.en, { rate: 0.78 }));
        } else {
          btn.classList.add('bad');
          panel.querySelectorAll('.tg-opt').forEach(b => {
            if (b.dataset.en === target.en) b.classList.add('good');
          });
          audio.sfx('wrong');
          ui.feedback(false, '再听听', `${target.emoji} ${target.en} = ${target.zh}`);
          audio.sayZhShort(wrongZh()).then(() => audio.speak(target.en, { rate: 0.7 }));
        }
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, ok ? 1500 : 2100);
      };
    });
  }
  render();
}

// ============================================================
//  8. 找一样（记忆配对，图对图，不用识字）
// ============================================================
export function startMemory(game, level = 1) {
  const pool = poolFor(level);
  const pairs = level <= 1 ? 3 : level === 2 ? 4 : 5;
  const words = pickN(pool, pairs);
  const cards = shuffle(words.flatMap((w, i) => ([
    { pair: i, word: w }, { pair: i, word: w },
  ])).map((c, idx) => Object.assign(c, { idx })));

  const ctx = { open: [], done: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function render() {
    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">🧠 找一样</div>
        <div class="tg-dots">${Array.from({ length: pairs }, (_, k) =>
          `<i class="${k < ctx.done ? 'done' : k === ctx.done ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      <div class="tg-task">翻开两张，<b>找出一模一样的图</b></div>
      <div class="mem-grid" style="--cols:${level <= 1 ? 3 : 4}">
        ${cards.map(c => `<button class="mem-card" data-i="${c.idx}">
          <span class="mem-inner">
            <span class="mem-back">?</span>
            <span class="mem-front">${c.word.emoji}</span>
          </span>
        </button>`).join('')}
      </div>
      <div class="tg-tip">点一张牌，再点一张</div>
    `;
    panel.querySelectorAll('.mem-card').forEach((btn, idx) => {
      btn.onclick = () => {
        const card = cards[idx];
        if (ctx.locked || btn.classList.contains('flip') || btn.classList.contains('matched')) return;
        audio.sfx('tap');
        btn.classList.add('flip');
        ctx.open.push({ card, el: btn });

        if (ctx.open.length < 2) return;
        const a = ctx.open[0], b = ctx.open[1];
        if (a.card.pair === b.card.pair) {
          ctx.locked = true;
          setTimeout(() => {
            a.el.classList.add('matched');
            b.el.classList.add('matched');
            ctx.open = [];
            ctx.done++;
            const r = game.award(true, a.card.word, 'memory');
            ctx.stars += r.stars; ctx.frags += r.frags;
            audio.sfx('correct');
            ui.feedback(true, '配对成功！', `${a.card.word.emoji} ${a.card.word.en}`);
            audio.sayZhShort('对啦！' + praiseZh())
              .then(() => audio.speak(a.card.word.en, { rate: 0.8 }));
            game.save(); game.syncHud();
            ctx.locked = false;
            if (ctx.done >= pairs) {
              setTimeout(() => summary(game, {
                emoji: '🧠', title: '全部配对成功！', ok: pairs, total: pairs,
                stars: ctx.stars, frags: ctx.frags, onAgain: () => startMemory(game, level),
              }), 1200);
            }
          }, 420);
        } else {
          ctx.locked = true;
          audio.sfx('wrong');
          setTimeout(() => {
            a.el.classList.remove('flip');
            b.el.classList.remove('flip');
            ctx.open = [];
            ctx.locked = false;
          }, 950);
        }
      };
    });
  }
  render();
}

// ============================================================
//  9. 涂颜色（听颜色 → 点颜料 → 画涂上色）
// ============================================================
export function startPaint(game, level = 1) {
  const all = unitWords('g1', 'g1u4').filter(w => COLOUR_HEX[w.en]);
  const ROUNDS = 5;
  const targets = pickN(all, Math.min(ROUNDS, all.length));
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function canvasHtml() {
    return `<div class="paint-canvas">
      ${targets.map((t, k) => {
        const done = k < ctx.i;
        const dark = t.en === 'white' || t.en === 'yellow';
        return `<div class="paint-slot ${done ? 'painted' : ''}"
          style="${done ? `background:${COLOUR_HEX[t.en]};color:${dark ? '#5b4b12' : '#fff'}` : ''}">
          ${done ? `<span>${t.emoji}</span><b>${t.en}</b>` : ''}
        </div>`;
      }).join('')}
    </div>`;
  }

  function render() {
    if (ctx.i >= targets.length) {
      return summary(game, {
        emoji: '🎨', title: '画好啦！', ok: ctx.right, total: targets.length,
        stars: ctx.stars, frags: ctx.frags, onAgain: () => startPaint(game, level),
      });
    }
    const t = targets[ctx.i];
    const others = all.filter(c => c.en !== t.en);
    const pots = shuffle([t].concat(pickN(others, level <= 1 ? 2 : 3)));
    ctx.locked = false;

    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">🎨 涂颜色</div>
        <div class="tg-dots">${targets.map((_, k) =>
          `<i class="${k < ctx.i ? 'done' : k === ctx.i ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      ${canvasHtml()}
      <div class="tg-task">听一听，选<b>对的颜料</b></div>
      <button class="tg-replay" id="p-replay">🔊 再听一次</button>
      <div class="paint-pots" style="--n:${pots.length}">
        ${pots.map(p => `<button class="pot" data-en="${escapeHtml(p.en)}" style="--c:${COLOUR_HEX[p.en]}">
          <span class="pot-dot"></span><span class="pot-en">${escapeHtml(p.en)}</span>
        </button>`).join('')}
      </div>
      <div class="tg-tip">点一下颜料桶</div>
    `;
    setTimeout(() => say(t), 220);
    panel.querySelector('#p-replay').onclick = () => { audio.sfx('tap'); say(t); };

    panel.querySelectorAll('.pot').forEach(btn => {
      btn.onclick = () => {
        if (ctx.locked) return;
        const ok = btn.dataset.en === t.en;
        if (!ok) {
          btn.classList.add('bad');
          audio.sfx('wrong');
          ui.feedback(false, '再听听', `${t.zh} · ${t.en}`);
          audio.sayZhShort(wrongZh()).then(() => audio.speak(t.en, { rate: 0.7 }));
          return; // 颜色可以一直试，不扣分
        }
        ctx.locked = true;
        ctx.right++;
        btn.classList.add('go');
        const r = game.award(true, t, 'paint');
        ctx.stars += r.stars; ctx.frags += r.frags;
        audio.sfx('correct');
        ui.feedback(true, '涂上啦！', `${t.emoji} ${t.en} = ${t.zh}`);
        audio.sayZhShort('正确！' + praiseZh()).then(() => audio.speak(t.en, { rate: 0.8 }));
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, 1450);
      };
    });
  }
  render();
}

// ============================================================
//  10. 糖果分拣（水果篮 / 动物篮）
// ============================================================
export function startCandy(game, level = 1) {
  const fruits = unitWords('g2', 'g2u1');
  const animals = unitWords('g2', 'g2u2');
  const ROUNDS = 4;
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function render() {
    if (ctx.i >= ROUNDS) {
      return summary(game, {
        emoji: '🍭', title: '分完啦！', ok: ctx.right, total: ROUNDS,
        stars: ctx.stars, frags: ctx.frags, onAgain: () => startCandy(game, level),
      });
    }
    const isFruit = Math.random() < 0.5;
    const target = pickN(isFruit ? fruits : animals, 1)[0];
    ctx.locked = false;

    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">🍭 糖果分拣</div>
        <div class="tg-dots">${Array.from({ length: ROUNDS }, (_, k) =>
          `<i class="${k < ctx.i ? 'done' : k === ctx.i ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      <div class="candy-top"><span class="candy">🍬</span><span class="candy-face" id="candy-face">${target.emoji}</span></div>
      <div class="tg-task">这颗糖是<b>谁</b>？丢进对的篮子</div>
      <button class="tg-replay" id="c-replay">🔊 再听一次</button>
      <div class="baskets">
        <button class="basket" data-kind="fruit"><span class="bk-ico">🍎</span><span class="bk-t">水果</span></button>
        <button class="basket" data-kind="animal"><span class="bk-ico">🐶</span><span class="bk-t">动物</span></button>
      </div>
      <div class="tg-tip">点一下篮子</div>
    `;
    setTimeout(() => say(target), 250);
    panel.querySelector('#c-replay').onclick = () => { audio.sfx('tap'); say(target); };

    panel.querySelectorAll('.basket').forEach(btn => {
      btn.onclick = () => {
        if (ctx.locked) return;
        const ok = (btn.dataset.kind === 'fruit') === isFruit;
        const face = panel.querySelector('#candy-face');
        if (!ok) {
          btn.classList.add('bad');
          setTimeout(() => btn.classList.remove('bad'), 600);
          if (face) { face.classList.add('nope'); setTimeout(() => face.classList.remove('nope'), 600); }
          audio.sfx('wrong');
          ui.feedback(false, '不是这个篮子', `${target.emoji} ${target.en} = ${target.zh}`);
          audio.sayZhShort(wrongZh()).then(() => audio.speak(target.en, { rate: 0.7 }));
          return;
        }
        ctx.locked = true;
        ctx.right++;
        btn.classList.add('go');
        const r = game.award(true, target, 'candy');
        ctx.stars += r.stars; ctx.frags += r.frags;
        audio.sfx('correct');
        ui.feedback(true, '分对啦！', `${target.emoji} ${target.en} = ${target.zh}`);
        audio.sayZhShort('正确！' + praiseZh()).then(() => audio.speak(target.en, { rate: 0.8 }));
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, 1450);
      };
    });
  }
  render();
}

// ============================================================
//  11~12. 开小车（单词小司机 / 停车小能手）
// ============================================================
export function startDrive(game, kind = 'driver', level = 1) {
  const isDriver = kind === 'driver';
  const pool = poolFor(level);
  const optCount = level <= 1 ? 2 : 3;
  const ROUNDS = 4;
  const ctx = { i: 0, right: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function render() {
    if (ctx.i >= ROUNDS) {
      return summary(game, {
        emoji: isDriver ? '🚗' : '🅿️', title: isDriver ? '到家啦！' : '停好啦！',
        ok: ctx.right, total: ROUNDS, stars: ctx.stars, frags: ctx.frags,
        onAgain: () => startDrive(game, kind, level),
      });
    }
    const target = pickN(pool, 1)[0];
    const others = pool.filter(w => w.en !== target.en);
    const opts = shuffle([target].concat(pickN(others, optCount - 1)));
    ctx.locked = false;

    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">${isDriver ? '🚗 单词小司机' : '🅿️ 停车小能手'}</div>
        <div class="tg-dots">${Array.from({ length: ROUNDS }, (_, k) =>
          `<i class="${k < ctx.i ? 'done' : k === ctx.i ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      <div class="${isDriver ? 'road' : 'street'}" style="--n:${opts.length}">
        <div class="road-sky"></div>
        ${isDriver ? '<div class="road-line"></div>' : ''}
        <div class="road-opts">
          ${opts.map((o, k) => `<button class="sign" data-en="${escapeHtml(o.en)}" style="--k:${k}">
            <span class="sign-emoji">${o.emoji}</span>
            <span class="sign-en">${escapeHtml(o.en)}</span>
          </button>`).join('')}
        </div>
        <div class="car" id="car">🚗</div>
        <div class="road-tip">${isDriver ? '点路牌，车才走对方向' : '点车位，把车停进去'}</div>
      </div>
      <button class="tg-replay" id="d-replay">🔊 再听一次</button>
      <div class="tg-tip">${isDriver ? '慢慢开，点错也没关系' : '慢慢停，点错也没关系'}</div>
    `;
    setTimeout(() => say(target), 250);
    panel.querySelector('#d-replay').onclick = () => { audio.sfx('tap'); say(target); };

    const car = panel.querySelector('#car');
    panel.querySelectorAll('.sign').forEach((btn, k) => {
      btn.onclick = () => {
        if (ctx.locked) return;
        const ok = btn.dataset.en === target.en;
        const lane = ((k + 0.5) / opts.length) * 100;

        if (!ok) {
          btn.classList.add('bad');
          setTimeout(() => btn.classList.remove('bad'), 600);
          if (car) {
            car.style.left = lane + '%';
            car.classList.add('bump');
            setTimeout(() => car.classList.remove('bump'), 700);
          }
          audio.sfx('wrong');
          ui.feedback(false, '不是这条路', `${target.emoji} ${target.en} = ${target.zh}`);
          audio.sayZhShort(wrongZh()).then(() => audio.speak(target.en, { rate: 0.7 }));
          return;
        }

        ctx.locked = true;
        ctx.right++;
        btn.classList.add('go');
        if (car) {
          car.style.left = lane + '%';
          if (isDriver) setTimeout(() => car.classList.add('drive-away'), 260);
          else car.classList.add('parked');
        }
        const r = game.award(true, target, kind);
        ctx.stars += r.stars; ctx.frags += r.frags;
        audio.sfx(isDriver ? 'correct' : 'coin');
        ui.feedback(true, isDriver ? '走对路啦！' : '停好啦！', `${target.emoji} ${target.en} = ${target.zh}`);
        audio.sayZhShort('正确！' + praiseZh()).then(() => audio.speak(target.en, { rate: 0.8 }));
        game.save(); game.syncHud();
        setTimeout(() => { ctx.i++; render(); }, 1600);
      };
    });
  }
  render();
}

// ============================================================
//  13. 过河石
// ============================================================
export function startRiver(game, level = 1) {
  const pool = poolFor(level);
  const STEPS = 4;
  const ctx = { step: 0, right: 0, stars: 0, frags: 0, locked: false };
  const panel = ui.open('', { wide: false, back: () => CUR_BACK && CUR_BACK(), backLabel: '返回选难度' });

  function render() {
    if (ctx.step >= STEPS) {
      return summary(game, {
        emoji: '🌉', title: '过河成功！', ok: ctx.right, total: STEPS,
        stars: ctx.stars, frags: ctx.frags, onAgain: () => startRiver(game, level),
      });
    }
    const target = pickN(pool, 1)[0];
    const others = pool.filter(w => w.en !== target.en);
    const opts = shuffle([target].concat(pickN(others, level <= 1 ? 1 : 2)));
    ctx.locked = false;

    panel.innerHTML = `
      <button class="close" data-close>✕</button>
      <div class="tg-top">
        <div class="tg-title">🌉 过河石</div>
        <div class="tg-dots">${Array.from({ length: STEPS }, (_, k) =>
          `<i class="${k < ctx.step ? 'done' : k === ctx.step ? 'now' : ''}"></i>`).join('')}</div>
      </div>
      <div class="river">
        <div class="river-waves"></div>
        <div class="river-guy" id="guy" style="left:${(ctx.step / STEPS) * 78 + 6}%">🧒</div>
      </div>
      <div class="tg-task">踩上写着「<b>${escapeHtml(target.zh)}</b>」的石头</div>
      <div class="stones" style="--n:${opts.length}">
        ${opts.map(o => `<button class="stone" data-en="${escapeHtml(o.en)}">
          <span class="st-emoji">${o.emoji}</span>
          <span class="st-en">${escapeHtml(o.en)}</span>
        </button>`).join('')}
      </div>
      <div class="tg-tip">慢慢来，掉水里也没关系～</div>
    `;
    setTimeout(() => say(target), 200);

    panel.querySelectorAll('.stone').forEach(btn => {
      btn.onclick = () => {
        if (ctx.locked) return;
        const ok = btn.dataset.en === target.en;
        const r = game.award(ok, target, 'river');
        ctx.stars += r.stars; ctx.frags += r.frags;
        if (ok) {
          ctx.locked = true;
          ctx.right++;
          ctx.step++;
          btn.classList.add('ok');
          audio.sfx('correct');
          ui.feedback(true, '跳过去啦！', `${target.emoji} ${target.en}`);
          audio.sayZhShort('正确！' + praiseZh());
          const guy = panel.querySelector('#guy');
          if (guy) guy.style.left = (ctx.step / STEPS) * 78 + 6 + '%';
          game.save(); game.syncHud();
          setTimeout(render, 1400);
        } else {
          ctx.locked = true;
          btn.classList.add('splash');
          panel.querySelectorAll('.stone').forEach(s => {
            if (s.dataset.en === target.en) s.classList.add('ok');
          });
          audio.sfx('wrong');
          ui.feedback(false, '没关系', `${target.emoji} ${target.en} = ${target.zh}`);
          audio.sayZhShort(wrongZh()).then(() => audio.speak(target.en, { rate: 0.7 }));
          game.save(); game.syncHud();
          setTimeout(render, 1900);
        }
      };
    });
  }
  render();
}

// ============================================================
//  游戏列表 & 难度入口
// ============================================================
export const ARCADE_GAMES = [
  { id: 'match',   emo: '🧠', name: '找一样',     desc: '翻牌找出两张一样的图',         age: '4 岁起', skill: '记忆' },
  { id: 'mole',    emo: '🐹', name: '打地鼠',     desc: '听到单词，点对那只地鼠',       age: '4 岁起', skill: '听词' },
  { id: 'fruit',   emo: '🍎', name: '摘果子',     desc: '听到单词，摘对那颗果子',       age: '4 岁起', skill: '听词' },
  { id: 'feed',    emo: '🐰', name: '喂小兔',     desc: '听到单词，喂对的食物',         age: '4 岁起', skill: '听词' },
  { id: 'bubble',  emo: '🫧', name: '戳泡泡',     desc: '听到单词，戳破对的泡泡',       age: '4 岁起', skill: '听词' },
  { id: 'ice',     emo: '🎁', name: '敲冰块',     desc: '敲开冰块，找出里面的玩具',     age: '4 岁起', skill: '听词' },
  { id: 'train',   emo: '🚂', name: '小火车',     desc: '听到单词，装对货物',           age: '4 岁起', skill: '分类' },
  { id: 'paint',   emo: '🎨', name: '涂颜色',     desc: '听到颜色，点对颜料把画涂满',   age: '4 岁起', skill: '颜色' },
  { id: 'candy',   emo: '🍭', name: '糖果分拣',   desc: '把糖果丢进水果篮或动物篮',     age: '4 岁起', skill: '分类' },
  { id: 'star',    emo: '🚀', name: '接星星',     desc: '接住读到的那个星星',           age: '4 岁起', skill: '听词' },
  { id: 'driver',  emo: '🚗', name: '单词小司机', desc: '点对路牌，小汽车才走对方向',   age: '4 岁起', skill: '听词' },
  { id: 'parking', emo: '🅿️', name: '停车小能手', desc: '听到单词，把车停进对的车位',   age: '4 岁起', skill: '听词' },
  { id: 'river',   emo: '🌉', name: '过河石',     desc: '踩对单词才能跳到下一块石头',   age: '5 岁起', skill: '进阶' },
];

const DIFF = {
  1: { star: '⭐',   name: '简单', desc: '2 个选项 · 动物水果颜色数字' },
  2: { star: '⭐⭐',  name: '中等', desc: '3 个选项 · 一二年级的词' },
  3: { star: '⭐⭐⭐', name: '挑战', desc: '4 个选项 · 三到六年级的词' },
};

export function startArcade(game, id, level = 1) {
  const n = Math.max(1, Math.min(3, level));
  CUR_BACK = () => openDiff(game, ARCADE_GAMES.find(g => g.id === id), DIFF_BACK, DIFF_LABEL);
  switch (id) {
    case 'match': return startMemory(game, n);
    case 'river': return startRiver(game, n);
    case 'paint': return startPaint(game, n);
    case 'candy': return startCandy(game, n);
    case 'driver': return startDrive(game, 'driver', n);
    case 'parking': return startDrive(game, 'parking', n);
    default:
      if (TAP_GAMES.includes(id)) return startTapGame(game, id, n);
      return undefined;
  }
}

function openDiff(game, g, back = null, backLabel = '返回游戏乐园') {
  DIFF_BACK = back;
  DIFF_LABEL = backLabel;
  ui.open(`
    <button class="close" data-close>✕</button>
    <div class="arc-end">
      <div class="arc-medal">${g.emo}</div>
      <h2>${g.name}</h2>
      <p class="lead">${g.desc}</p>
      <p class="arc-tip">👶 不用认字：听到中文和英文，点对的图片就行</p>
    </div>
    <div class="diff-list">
      ${[1, 2, 3].map(lv => `<button class="diff" data-lv="${lv}">
        <span class="df-star">${DIFF[lv].star}</span>
        <span class="df-body"><b>${DIFF[lv].name}</b><small>${DIFF[lv].desc}</small></span>
      </button>`).join('')}
    </div>
  `, {
    wide: false,
    back: back || (() => { audio.stopSpeak(); openArcadeMenu(game); }),
    backLabel,
  });

  const p = document.getElementById('panel');
  p.querySelectorAll('[data-lv]').forEach(b => {
    b.onclick = () => {
      audio.sfx('tap');
      startArcade(game, g.id, +b.dataset.lv);
    };
  });
}

/** 直接从岛上的摊位进入某一个游戏（先选难度） */
export function openArcadeGame(game, id) {
  const g = ARCADE_GAMES.find(x => x.id === id);
  if (g) openDiff(game, g, () => { audio.stopSpeak(); ui.closePanel(); }, '回岛上');
  else openArcadeMenu(game);
}

/** 游戏乐园：列出所有 2D 小游戏 */
export function openArcadeMenu(game) {
  ui.open(`
    <button class="close" data-close>✕</button>
    <div class="unit-head">
      <div class="u-ico">🎮</div>
      <div>
        <h2 style="padding-right:0">游戏乐园</h2>
        <div class="u-sub">13 个 2D 小游戏 · 不用识字 · 点错也没关系</div>
      </div>
    </div>
    <div class="arc-menu">
      ${ARCADE_GAMES.map(g => `<button class="arc-item" data-id="${g.id}">
        <span class="ai-emo">${g.emo}</span>
        <span class="ai-body"><b>${g.name}</b><small>${g.desc}</small></span>
        <span class="ai-age">${g.age}</span>
      </button>`).join('')}
    </div>
    <p class="arc-note">🎣 钓鱼台 · 🎈 气球摊 · ⚫ 棋桌 在岛上找（要用麦克风 / 陪玩）</p>
  `, { wide: true });

  const p = document.getElementById('panel');
  p.querySelectorAll('.arc-item').forEach(b => {
    b.onclick = () => {
      const g = ARCADE_GAMES.find(x => x.id === b.dataset.id);
      if (!g) return;
      audio.sfx('tap');
      openDiff(game, g);
    };
  });
}
