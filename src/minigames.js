// ============================================================
//  小游戏：3D 钓鱼 / 3D 气球 / 五子棋
//  钓鱼与气球都跑在主场景里，用镜头预设切换视角
// ============================================================
import * as THREE from 'three';
import { audio } from './audio.js';
import { ui, escapeHtml, el } from './ui.js';
import { ALL_WORDS, shuffle, pickN } from './data.js';
import { emojiSprite } from './world.js';

let active = null;     // 当前进行中的 3D 小游戏
let hudEl = null;

function makeHud() {
  if (hudEl) hudEl.remove();
  hudEl = document.createElement('div');
  hudEl.id = 'mg-hud';
  hudEl.style.cssText = `
    position:absolute;left:50%;bottom:16px;transform:translateX(-50%);
    display:flex;flex-direction:column;align-items:center;gap:10px;
    pointer-events:auto;z-index:20;`;
  el('hud').appendChild(hudEl);
  return hudEl;
}
function clearHud() {
  if (hudEl) { hudEl.remove(); hudEl = null; }
}

function pickWords(n, exclude = []) {
  return pickN(ALL_WORDS.filter(w => !exclude.includes(w.en)), n);
}

// ============================================================
//  钓鱼
// ============================================================
export function startFishing(game) {
  endActive(game);
  const words = pickWords(6);
  const group = new THREE.Group();
  game.world.scene.add(group);

  const fishes = [];
  const zone = { x0: 33, x1: 46, z0: -9, z1: 9 };

  words.forEach((w, i) => {
    const g = new THREE.Group();
    const hue = [0xff9f43, 0xffc93c, 0x4dc9ff, 0xff7f9c, 0x9fe08a, 0xc9a7ff][i % 6];

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 14, 10),
      new THREE.MeshStandardMaterial({ color: hue, roughness: 0.45, metalness: 0.1 })
    );
    body.scale.set(1.25, 0.8, 0.7);
    g.add(body);

    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: hue, roughness: 0.45 })
    );
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.68;
    g.add(tail);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    eye.position.set(0.42, 0.12, 0.28);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1c2530 }));
    pupil.position.set(0.46, 0.12, 0.32);
    g.add(pupil);

    const label = emojiSprite(w.emoji, 115);
    label.position.set(0, 1.5, 0);
    g.add(label);

    const startX = zone.x0 + Math.random() * (zone.x1 - zone.x0);
    const startZ = zone.z0 + Math.random() * (zone.z1 - zone.z0);
    g.position.set(startX, 0.02, startZ);

    group.add(g);
    fishes.push({
      word: w, mesh: g, label,
      vx: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.7),
      vz: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * 6,
    });
  });

  const st = { round: 0, total: 6, right: 0, stars: 0, locked: false, target: null, listen: false };
  const hud = makeHud();

  function nextTarget() {
    if (st.round >= st.total) return finish();
    st.locked = false;
    st.target = fishes[st.round % fishes.length].word;
    renderPrompt();
    setTimeout(() => audio.speak(st.target.en, { rate: 0.72 }), 320);
  }

  function renderPrompt() {
    hud.innerHTML = `
      <div style="background:rgba(255,255,255,.95);border-radius:22px;padding:14px 22px;
                  box-shadow:0 14px 34px rgba(16,42,67,.28);text-align:center;min-width:280px">
        <div style="font-size:12px;font-weight:800;color:#5b6b7c;letter-spacing:1px">
          🎣 第 ${st.round + 1} / ${st.total} 条 · 钓上这个
        </div>
        <div style="font-size:52px;line-height:1.1;margin:2px 0">${st.target.emoji}</div>
        <div style="font-size:15px;font-weight:800">${escapeHtml(st.target.zh)}</div>
        <div style="display:flex;gap:8px;margin-top:10px;justify-content:center">
          <button id="mg-mic" style="padding:10px 16px;border-radius:14px;background:${st.listen ? '#35c17e' : 'linear-gradient(135deg,#ff9a4d,#ff5d73)'};
                  color:#fff;font-weight:800;font-size:13px">🎤 说出单词</button>
          <button id="mg-say" style="padding:10px 16px;border-radius:14px;background:#eef4fa;font-weight:800;font-size:13px">🔊 听发音</button>
          <button id="mg-quit" style="padding:10px 14px;border-radius:14px;background:#f2f5f8;font-weight:800;font-size:13px">退出</button>
        </div>
      </div>`;

    hud.querySelector('#mg-say').onclick = () => audio.speak(st.target.en, { rate: 0.68 });
    hud.querySelector('#mg-quit').onclick = () => endActive(game);
    hud.querySelector('#mg-mic').onclick = () => listenOnce();
  }

  async function listenOnce() {
    if (st.locked) return;
    if (!audio.micReady) {
      const r = await game.enableMic();
      if (!r.ok) { ui.toast('麦克风没打开，可以先点鱼试试'); return; }
    }
    st.listen = true;
    renderPrompt();
    ui.showMic(true);
    let res = null;
    try { res = await audio.listen({ lang: 'en-US', timeout: 6000 }); } catch (e) { res = null; }
    st.listen = false;
    ui.showMic(false);
    if (st.locked) { renderPrompt(); return; }
    if (!res || !res.transcript) { ui.toast('没听清，再说一次～'); renderPrompt(); return; }

    const s = audio.score(st.target.en, res.transcript);
    if (s >= 0.55) {
      const hit = fishes.find(f => f.word.en === st.target.en);
      catchFish(hit);
    } else {
      ui.toast(`我听到「${res.transcript}」，再试一次`);
      renderPrompt();
    }
  }

  function catchFish(fish) {
    if (st.locked || !fish) return;
    st.locked = true;
    st.right++;
    const r = game.award(true, fish.word, 'fish');
    st.stars += r.stars;
    game.syncHud();
    game.save();

    // 鱼飞起来
    fish.caught = true;
    const t0 = performance.now();
    const from = fish.mesh.position.clone();
    const anim = () => {
      const k = Math.min(1, (performance.now() - t0) / 700);
      fish.mesh.position.lerpVectors(from, new THREE.Vector3(28, 4, 0), k);
      fish.mesh.position.y += Math.sin(k * Math.PI) * 3;
      fish.mesh.rotation.z += 0.25;
      fish.mesh.scale.setScalar(1 - k * 0.6);
      if (k < 1) requestAnimationFrame(anim);
      else { group.remove(fish.mesh); }
    };
    anim();

    audio.speak(fish.word.en + '. ' + (Math.random() < 0.5 ? 'Great!' : 'Well done!'), { rate: 0.78 });
    ui.toast(`🎣 钓到 ${fish.word.en}！+${r.stars}⭐`);
    st.round++;
    setTimeout(() => { if (!st.finished) nextTarget(); }, 900);
  }

  st.finished = false;
  function finish() {
    st.finished = true;
    clearHud();
    ui.open(`
      <button class="close" data-close>✕</button>
      <div style="text-align:center;padding:10px 0">
        <div style="font-size:60px">🐟</div>
        <h2 style="margin:8px 0 2px">钓鱼结束！</h2>
        <p class="lead">钓上来 ${st.right} / ${st.total} 条鱼 · 获得 ${st.stars}⭐</p>
        <button class="big" id="mg-again" style="margin-bottom:10px">再钓一轮</button>
        <button class="big ghost" id="mg-back">回岛上去</button>
      </div>`, {
      onClose: () => endActive(game),
    });
    const p = el('panel');
    p.querySelector('#mg-again').onclick = () => startFishing(game);
    p.querySelector('#mg-back').onclick = () => ui.closePanel();
  }

  active = {
    kind: 'fishing',
    cleanup() {
      clearHud();
      game.world.scene.remove(group);
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
    },
    update(dt, t) {
      fishes.forEach(f => {
        if (f.caught) return;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.z += f.vz * dt;
        if (f.mesh.position.x < zone.x0) { f.mesh.position.x = zone.x0; f.vx *= -1; }
        if (f.mesh.position.x > zone.x1) { f.mesh.position.x = zone.x1; f.vx *= -1; }
        if (f.mesh.position.z < zone.z0) { f.mesh.position.z = zone.z0; f.vz *= -1; }
        if (f.mesh.position.z > zone.z1) { f.mesh.position.z = zone.z1; f.vz *= -1; }
        f.mesh.position.y = 0.05 + Math.sin(t * 2 + f.phase) * 0.12;
        f.mesh.rotation.y = f.vx > 0 ? 0 : Math.PI;
        f.label.position.y = 1.5 + Math.sin(t * 1.8 + f.phase) * 0.1;
      });
    },
    onClick(raycaster) {
      if (st.locked) return;
      const hitList = fishes.filter(f => !f.caught).map(f => f.mesh);
      const hits = raycaster.intersectObjects(hitList, true);
      if (!hits.length) return;
      let obj = hits[0].object;
      while (obj && !fishes.some(f => f.mesh === obj)) obj = obj.parent;
      const f = fishes.find(x => x.mesh === obj);
      if (!f) return;
      if (f.word.en === st.target.en) catchFish(f);
      else {
        audio.speak(f.word.en, { rate: 0.8 });
        ui.toast(`这是 ${f.word.en}，再找找 ${st.target.zh}`);
      }
    },
  };

  game.setCameraPreset({ pos: [28.6, 5.4, 0.6], look: [38, 0.6, 0] });
  game.say('Let\'s go fishing! Find the right fish.', '我们去钓鱼吧！找出正确的鱼。', { rate: 0.75 });
  nextTarget();
}

// ============================================================
//  气球
// ============================================================
export function startBalloon(game) {
  endActive(game);
  const group = new THREE.Group();
  game.world.scene.add(group);

  const COLORS = [0xff5d73, 0xffc93c, 0x4dc9ff, 0x9fe08a, 0xc9a7ff, 0xff9f43];
  const st = { round: 0, total: 8, right: 0, stars: 0, locked: false, target: null };
  const balloons = [];
  const hud = makeHud();

  function spawnRound() {
    while (group.children.length) group.remove(group.children[0]);
    balloons.length = 0;
    const words = shuffle([st.target, ...pickWords(4, [st.target.en])]);

    words.forEach((w, i) => {
      const g = new THREE.Group();
      const color = COLORS[i % COLORS.length];
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 18, 14),
        new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05, emissive: color, emissiveIntensity: 0.08 })
      );
      ball.scale.set(1, 1.18, 1);
      g.add(ball);

      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 8), new THREE.MeshStandardMaterial({ color }));
      knot.position.y = -1.0;
      knot.rotation.x = Math.PI;
      g.add(knot);

      const string = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4),
        new THREE.MeshStandardMaterial({ color: 0xcfd8e0 })
      );
      string.position.y = -1.7;
      g.add(string);

      const label = emojiSprite(w.emoji, 140);
      label.position.set(0, 0, 0.9);
      g.add(label);

      const x = -7 + i * 3.6 + (Math.random() - 0.5) * 0.6;
      const y = 3.2 + Math.random() * 1.3;
      const z = 2.2 + (Math.random() - 0.5) * 3.2;
      g.position.set(x, y, z);
      group.add(g);
      balloons.push({ word: w, mesh: g, baseY: y, speed: 0.5 + Math.random() * 0.5, phase: Math.random() * 6 });
    });
  }

  function renderPrompt() {
    hud.innerHTML = `
      <div style="background:rgba(255,255,255,.95);border-radius:22px;padding:14px 22px;
                  box-shadow:0 14px 34px rgba(16,42,67,.28);text-align:center;min-width:280px">
        <div style="font-size:12px;font-weight:800;color:#5b6b7c;letter-spacing:1px">
          🎈 第 ${st.round + 1} / ${st.total} 个 · 喊出来就爆
        </div>
        <div style="font-size:15px;font-weight:800;margin:6px 0 2px">${escapeHtml(st.target.zh)}</div>
        <div style="display:flex;gap:8px;margin-top:10px;justify-content:center">
          <button id="mg-mic" style="padding:10px 16px;border-radius:14px;background:linear-gradient(135deg,#ff9a4d,#ff5d73);
                  color:#fff;font-weight:800;font-size:13px">🎤 大声说</button>
          <button id="mg-say" style="padding:10px 16px;border-radius:14px;background:#eef4fa;font-weight:800;font-size:13px">🔊 听</button>
          <button id="mg-quit" style="padding:10px 14px;border-radius:14px;background:#f2f5f8;font-weight:800;font-size:13px">退出</button>
        </div>
      </div>`;
    hud.querySelector('#mg-say').onclick = () => audio.speak(st.target.en, { rate: 0.68 });
    hud.querySelector('#mg-quit').onclick = () => endActive(game);
    hud.querySelector('#mg-mic').onclick = listenOnce;
  }

  async function listenOnce() {
    if (st.locked) return;
    if (!audio.micReady) {
      const r = await game.enableMic();
      if (!r.ok) { ui.toast('麦克风没打开，也可以直接点气球'); return; }
    }
    ui.showMic(true);
    let res = null;
    try { res = await audio.listen({ lang: 'en-US', timeout: 6000 }); } catch (e) { res = null; }
    ui.showMic(false);
    if (st.locked) return;
    if (!res || !res.transcript) { ui.toast('没听清，再来一次'); return; }
    const s = audio.score(st.target.en, res.transcript);
    if (s >= 0.55) popBalloon(balloons.find(b => b.word.en === st.target.en));
    else { ui.toast(`我听到「${res.transcript}」，再大声点`); }
  }

  function popBalloon(b) {
    if (st.locked || !b) return;
    st.locked = true;
    st.right++;
    const r = game.award(true, st.target, 'balloon');
    st.stars += r.stars;
    game.syncHud(); game.save();

    // 爆开
    const p = b.mesh.position.clone();
    for (let i = 0; i < 10; i++) {
      const bit = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xff5d73 })
      );
      bit.position.copy(p);
      group.add(bit);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize();
      const t0 = performance.now();
      const animBit = () => {
        const k = (performance.now() - t0) / 600;
        bit.position.copy(p).addScaledVector(dir, k * 3);
        bit.position.y -= k * k * 2;
        bit.scale.setScalar(1 - k);
        if (k < 1) requestAnimationFrame(animBit); else group.remove(bit);
      };
      animBit();
    }
    group.remove(b.mesh);
    balloons.splice(balloons.indexOf(b), 1);

    audio.speak(st.target.en + '! ' + (Math.random() < 0.5 ? 'Perfect!' : 'Awesome!'), { rate: 0.8 });
    ui.toast(`💥 ${st.target.en}！+${r.stars}⭐`);

    st.round++;
    setTimeout(() => {
      if (st.round >= st.total) return finish();
      st.locked = false;
      st.target = pickWords(1)[0];
      spawnRound();
      renderPrompt();
    }, 900);
  }

  function finish() {
    clearHud();
    ui.open(`
      <button class="close" data-close>✕</button>
      <div style="text-align:center;padding:10px 0">
        <div style="font-size:60px">🎈</div>
        <h2 style="margin:8px 0 2px">气球全爆完啦！</h2>
        <p class="lead">说对 ${st.right} / ${st.total} 个 · 获得 ${st.stars}⭐</p>
        <button class="big" id="mg-again" style="margin-bottom:10px">再来一轮</button>
        <button class="big ghost" id="mg-back">回岛上去</button>
      </div>`, { onClose: () => endActive(game) });
    const p = el('panel');
    p.querySelector('#mg-again').onclick = () => startBalloon(game);
    p.querySelector('#mg-back').onclick = () => ui.closePanel();
  }

  active = {
    kind: 'balloon',
    cleanup() {
      clearHud();
      game.world.scene.remove(group);
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
    },
    update(dt, t) {
      balloons.forEach(b => {
        b.mesh.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * 0.45;
        b.mesh.rotation.z = Math.sin(t * 0.8 + b.phase) * 0.12;
      });
    },
    onClick(raycaster) {
      if (st.locked) return;
      const hits = raycaster.intersectObjects(group.children, true);
      if (!hits.length) return;
      let obj = hits[0].object;
      while (obj && !balloons.some(b => b.mesh === obj)) obj = obj.parent;
      const b = balloons.find(x => x.mesh === obj);
      if (!b) return;
      if (b.word.en === st.target.en) popBalloon(b);
      else {
        audio.speak(b.word.en, { rate: 0.8 });
        ui.toast(`那是 ${b.word.en}，找 ${st.target.zh}`);
      }
    },
  };

  game.setCameraPreset({ pos: [0, 4.8, 14], look: [0, 5.4, -1] });
  st.target = pickWords(1)[0];
  spawnRound();
  renderPrompt();
  game.say('Pop the right balloon! Say the word.', '说出正确的单词，气球就爆了！', { rate: 0.75 });
}

// ============================================================
//  五子棋
// ============================================================
export function startChess(game) {
  endActive(game);
  const N = 13;
  const board = Array.from({ length: N }, () => new Array(N).fill(0)); // 0 空 1 黑(玩家) 2 白(AI)
  let over = false;
  let wins = 0;

  const panel = ui.open(`
    <button class="close" data-close>✕</button>
    <h2>⚫ 五子棋</h2>
    <p class="lead">你执黑先行。连成五个就赢！赢一局 +8⭐</p>
    <div style="display:flex;justify-content:center">
      <canvas id="chess" width="${N * 34 + 40}" height="${N * 34 + 40}"
        style="max-width:100%;border-radius:18px;background:#f3e0bf;box-shadow:0 10px 26px rgba(16,42,67,.18)">
      </canvas>
    </div>
    <div class="row" style="margin-top:12px">
      <button class="big ghost" id="restart" style="flex:1;font-size:14px;padding:12px">重新开局</button>
    </div>
    <div id="cinfo" style="text-align:center;font-weight:800;margin-top:10px;color:#5b6b7c"></div>
  `, { onClose: () => endActive(game) });

  const cv = panel.querySelector('#chess');
  const ctx2d = cv.getContext('2d');
  const pad = 20;
  const cell = 34;
  const info = panel.querySelector('#cinfo');

  function draw() {
    ctx2d.clearRect(0, 0, cv.width, cv.height);
    ctx2d.fillStyle = '#f3e0bf';
    ctx2d.fillRect(0, 0, cv.width, cv.height);
    ctx2d.strokeStyle = '#c2a878';
    ctx2d.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      ctx2d.beginPath();
      ctx2d.moveTo(pad, pad + i * cell);
      ctx2d.lineTo(pad + (N - 1) * cell, pad + i * cell);
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.moveTo(pad + i * cell, pad);
      ctx2d.lineTo(pad + i * cell, pad + (N - 1) * cell);
      ctx2d.stroke();
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!board[y][x]) continue;
        const cx = pad + x * cell;
        const cy = pad + y * cell;
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
        const g = ctx2d.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, cell * 0.45);
        if (board[y][x] === 1) { g.addColorStop(0, '#5b6b7c'); g.addColorStop(1, '#111820'); }
        else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d5dde5'); }
        ctx2d.fillStyle = g;
        ctx2d.fill();
      }
    }
  }

  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function countAt(x, y, dx, dy, who) {
    let n = 0, cx = x + dx, cy = y + dy;
    while (cx >= 0 && cx < N && cy >= 0 && cy < N && board[cy][cx] === who) { n++; cx += dx; cy += dy; }
    return n;
  }
  function isWin(x, y, who) {
    return DIRS.some(([dx, dy]) => 1 + countAt(x, y, dx, dy, who) + countAt(x, y, -dx, -dy, who) >= 5);
  }

  function scorePoint(x, y, who) {
    let s = 0;
    for (const [dx, dy] of DIRS) {
      const a = countAt(x, y, dx, dy, who);
      const b = countAt(x, y, -dx, -dy, who);
      const total = a + b + 1;
      let openA = 0, openB = 0;
      let cx = x + (a + 1) * dx, cy = y + (a + 1) * dy;
      if (cx >= 0 && cx < N && cy >= 0 && cy < N && !board[cy][cx]) openA = 1;
      cx = x - (b + 1) * dx; cy = y - (b + 1) * dy;
      if (cx >= 0 && cx < N && cy >= 0 && cy < N && !board[cy][cx]) openB = 1;
      const open = openA + openB;
      if (total >= 5) s += 100000;
      else if (total === 4 && open >= 1) s += 9000;
      else if (total === 3 && open === 2) s += 900;
      else if (total === 3 && open === 1) s += 200;
      else if (total === 2 && open === 2) s += 90;
      else if (total === 2 && open === 1) s += 20;
      else s += total;
    }
    return s;
  }

  function candidates() {
    const out = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (board[y][x]) continue;
        let near = false;
        for (let dy = -2; dy <= 2 && !near; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < N && ny >= 0 && ny < N && board[ny][nx]) { near = true; break; }
          }
        }
        if (near) out.push([x, y]);
      }
    }
    if (!out.length) out.push([Math.floor(N / 2), Math.floor(N / 2)]);
    return out;
  }

  function aiMove() {
    const cand = candidates();
    let best = null, bestScore = -1;
    for (const [x, y] of cand) {
      const mine = scorePoint(x, y, 2);
      const theirs = scorePoint(x, y, 1) * 1.15;
      const score = Math.max(mine, theirs) + Math.random() * 3;
      if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    return best;
  }

  function place(x, y, who) {
    board[y][x] = who;
    draw();
    if (isWin(x, y, who)) {
      over = true;
      if (who === 1) {
        wins++;
        const r = game.award(true, { en: 'I win', zh: '我赢了', unit: 1 }, 'chess');
        game.syncHud(); game.save();
        audio.speak('You win! Well done!', { rate: 0.85 });
        info.innerHTML = `<span style="color:#0f7a48;font-size:16px">🎉 你赢啦！+${r.stars}⭐</span>`;
      } else {
        audio.speak('I win. Try again!', { rate: 0.85 });
        info.innerHTML = `<span style="color:#b3182f;font-size:16px">这局我赢了，再来！</span>`;
      }
      return true;
    }
    if (board.flat().every(v => v)) {
      over = true;
      info.textContent = '平局！';
      return true;
    }
    return false;
  }

  cv.addEventListener('click', e => {
    if (over) return;
    const rect = cv.getBoundingClientRect();
    const scale = cv.width / rect.width;
    const px = (e.clientX - rect.left) * scale;
    const py = (e.clientY - rect.top) * scale;
    const x = Math.round((px - pad) / cell);
    const y = Math.round((py - pad) / cell);
    if (x < 0 || x >= N || y < 0 || y >= N || board[y][x]) return;

    if (place(x, y, 1)) return;
    info.textContent = '轮到我了…';
    setTimeout(() => {
      if (over) return;
      const m = aiMove();
      if (m) { if (!place(m[0], m[1], 2)) info.textContent = '轮到你啦'; }
    }, 260);
  });

  panel.querySelector('#restart').onclick = () => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) board[y][x] = 0;
    over = false;
    info.textContent = '';
    draw();
  };

  draw();
  info.textContent = '轮到你啦（黑棋）';
}

// ============================================================
//  生命周期
// ============================================================
export function endActive(game) {
  if (!active) return;
  try { active.cleanup?.(); } catch (e) { console.warn(e); }
  active = null;
  clearHud();
  game?.setCameraPreset(null);
}

export function updateMinigames(dt, t) {
  active?.update?.(dt, t);
}

export function minigameClick(raycaster) {
  active?.onClick?.(raycaster);
}

export function hasActiveMinigame() { return !!active; }
