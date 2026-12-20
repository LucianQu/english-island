// ============================================================
//  学习地图：按学段展示关卡，按顺序解锁，显示掌握进度
// ============================================================
import { audio } from './audio.js';
import { ui, escapeHtml, el } from './ui.js';
import { STAGES, STAGE_BY_ID, TOTAL_COUNT } from './data.js';
import { showUnitMenu } from './lessons.js';

export function unitStat(game, unit) {
  const list = unit.letters || unit.words;
  const done = list.filter(w => game.state.learned[w.en]).length;
  return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

export function stageStat(game, stage) {
  let done = 0, total = 0;
  stage.units.forEach(u => {
    const s = unitStat(game, u);
    done += s.done; total += s.total;
  });
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** 单元是否解锁：本学段第一个默认解锁，之后要求上一个单元掌握 ≥ 50% */
export function isUnitUnlocked(game, stage, idx) {
  if (idx === 0) return true;
  const prev = stage.units[idx - 1];
  return unitStat(game, prev).pct >= 50 || !!game.state.progress?.[prev.id]?.played;
}

export function openMap(game, stageId = null) {
  let cur = stageId && STAGE_BY_ID[stageId] ? stageId : (game.state.lastStage || 'abc');

  const render = () => {
    const stage = STAGE_BY_ID[cur];
    const st = stageStat(game, stage);
    const totalLearned = Object.keys(game.state.learned).length;

    const tabs = STAGES.map(s => {
      const p = stageStat(game, s);
      return `<button class="map-tab ${s.id === cur ? 'on' : ''}" data-stage="${s.id}">
        <span class="mt-ico">${s.icon}</span>
        <span class="mt-name">${escapeHtml(s.short)}</span>
        <span class="mt-pct">${p.pct}%</span>
      </button>`;
    }).join('');

    const nodes = stage.units.map((u, i) => {
      const s = unitStat(game, u);
      const unlocked = isUnitUnlocked(game, stage, i);
      const done = s.pct >= 100;
      return `<button class="map-node ${unlocked ? '' : 'lock'} ${done ? 'done' : ''}"
          data-unit="${u.id}" ${unlocked ? '' : 'disabled'}>
        <span class="mn-badge">${unlocked ? (done ? '🏅' : u.icon) : '🔒'}</span>
        <span class="mn-body">
          <span class="mn-title">${escapeHtml(u.title)}</span>
          <span class="mn-sub">${escapeHtml(u.zh)} · ${s.done}/${s.total}</span>
          <span class="mn-bar"><i style="width:${s.pct}%"></i></span>
        </span>
        <span class="mn-pct">${s.pct}%</span>
      </button>`;
    }).join('');

    ui.open(`
      <button class="close" data-close>✕</button>
      <h2>🗺️ 学习地图</h2>
      <p class="lead">从字母到六年级，一格一格往上走。已掌握 <b>${totalLearned}</b> / ${TOTAL_COUNT}</p>
      <div class="map-tabs">${tabs}</div>
      <div class="map-hero">
        <div class="mh-icon">${stage.icon}</div>
        <div>
          <div class="mh-name">${escapeHtml(stage.name)} <span class="mh-grade">${escapeHtml(stage.grade)}</span></div>
          <div class="mh-desc">${escapeHtml(stage.desc)}</div>
          <div class="mh-stat">本学段：${st.done} / ${st.total} 个 · ${st.pct}%</div>
        </div>
      </div>
      <div class="map-path">${nodes}</div>
      <div class="map-foot">
        <button class="big" id="map-continue">继续上次学的</button>
        <button class="big ghost" data-close>回岛上</button>
      </div>
    `, { wide: true });

    const panel = el('panel');
    panel.querySelectorAll('[data-stage]').forEach(b => {
      b.onclick = () => { audio.sfx('tap'); cur = b.dataset.stage; game.state.lastStage = cur; game.save(); render(); };
    });
    panel.querySelectorAll('[data-unit]').forEach(b => {
      b.onclick = () => {
        audio.sfx('tap');
        game.state.lastUnit = b.dataset.unit;
        game.save();
        showUnitMenu(game, b.dataset.unit, { back: () => openMap(game, cur) });
      };
    });
    panel.querySelector('#map-continue').onclick = () => {
      const back = () => openMap(game, cur);
      const id = game.state.lastUnit;
      const unit = id && stage.units.find(u => u.id === id);
      if (unit) { audio.sfx('tap'); showUnitMenu(game, unit.id, { back }); return; }
      // 没有上次记录 → 进入本学段第一个未完成单元
      const idx = stage.units.findIndex((u, i) => isUnitUnlocked(game, stage, i) && unitStat(game, u).pct < 100);
      const target = stage.units[idx >= 0 ? idx : 0];
      audio.sfx('tap');
      showUnitMenu(game, target.id, { back });
    };
  };

  render();
}
