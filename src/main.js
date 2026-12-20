// ============================================================
//  main.js —— 启动、渲染循环、移动、交互
// ============================================================
import * as THREE from 'three';
import { audio } from './audio.js';
import { ui, el, escapeHtml } from './ui.js';
import { buildWorld, groundY, onSolidGround } from './world.js';
import { createPlayer, createPet } from './character.js';
import { Game } from './game.js';
import { cameraKit } from './camera.js';
import { updateMinigames, minigameClick, hasActiveMinigame, endActive, startFishing, startBalloon, startChess } from './minigames.js';
import { PET_STAGES } from './data.js';

const game = new Game();
window.__game = game;

/** 版本号：页面 / 控制台都会显示，方便确认「我现在开的是不是最新版」 */
const BUILD = 'v3.4 · 2026-12-20 · 后台音乐修复版';

let renderer, scene, camera, world, player, pet;
let raycaster, pointerNDC;

// 相机控制
let camYaw = 0;
let camPitch = 0.33;
let camDist = 9.2;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let camInit = false;

// 移动
const keys = new Set();
const moveTarget = new THREE.Vector3();
let hasMoveTarget = false;
let pendingInteract = null;
let currentInteract = null;

let lastSave = 0;

// ============================================================
//  启动
// ============================================================
async function boot() {
  ui.init();
  cameraKit.init();
  // 打开学习面板时把背景音乐压低，关掉再恢复
  ui.onOpenChange = open => { try { audio.bgmDuck(open); } catch (e) { /* ignore */ } };

  const bt = el('buildtag');
  if (bt) bt.textContent = '版本 ' + BUILD;
  console.log('[英语冒险岛] ' + BUILD + ' —— 如果你看到的是没有这行字的旧页面，请 Ctrl+F5 刷新');

  el('loading').classList.remove('hidden');
  await new Promise(r => setTimeout(r, 30));

  const canvas = el('scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 400);

  world = buildWorld(scene, renderer);
  game.world = world;
  game.scene = scene;
  game.camera = camera;
  game.renderer = renderer;

  player = createPlayer(game.state.gender);
  player.root.position.copy(world.playerSpawn);
  scene.add(player.root);
  game.player = player;
  game.applyOutfit();

  pet = createPet();
  pet.setLevel(game.petStage());
  pet.root.position.copy(world.playerSpawn).add(new THREE.Vector3(-1.4, 0, -1.2));
  scene.add(pet.root);
  game.pet = pet;

  raycaster = new THREE.Raycaster();
  pointerNDC = new THREE.Vector2();

  bindInput();
  bindHud();
  game.syncHud();

  el('loading').classList.add('hidden');
  el('hud').classList.remove('hidden');

  // 镜头初始
  updateCamera(1, true);
  requestAnimationFrame(frame);

  // 问候
  setTimeout(() => {
    game.say(
      `Welcome to English Island${game.state.name ? ', ' + game.state.name : ''}! Let's learn English together!`,
      `欢迎来到英语冒险岛！我们一起学英语吧～`,
      { rate: 0.78 }
    ).then(() => ui.subtitle(null));
  }, 600);

  // 自动尝试打开摄像头与麦克风
  setTimeout(async () => {
    const c = await cameraKit.enable();
    if (c.ok) el('btn-cam').classList.add('on');
    const m = await game.enableMic();
    if (m.ok) ui.showMic(false);
  }, 1500);

  setInterval(() => { game.save(); }, 10000);

  // #dev：数字键直达各面板，方便调试（正常玩不生效）
  if (location.hash === '#dev') {
    window.addEventListener('keydown', e => {
      if (ui.isOpen() && e.key !== '0') return;
      const idx = '123456789'.indexOf(e.key);
      if (idx >= 0 && idx < world.interactables.length) {
        game.openInteractable(world.interactables[idx]);
      } else if (e.key === '0') {
        game.openHouse();
      }
    });
  }

  // #diag：把关键数据写到标题里，方便排查（正常玩不需要）
  if (location.hash === '#diag') {
    setTimeout(() => {
      const sprites = [];
      const v = new THREE.Vector3();
      scene.traverse(o => {
        if (!o.isSprite) return;
        o.getWorldPosition(v);
        sprites.push({
          p: [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)],
          s: +o.scale.x.toFixed(2),
        });
      });
      sprites.sort((a, b) => b.s - a.s);

      const near = [];
      const box = new THREE.Box3();
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      scene.traverse(o => {
        if (!o.isMesh) return;
        try { box.setFromObject(o); } catch (e) { return; }
        const size = box.getSize(new THREE.Vector3());
        const c = box.getCenter(new THREE.Vector3());
        const r = Math.max(size.x, size.y, size.z);
        const d = c.distanceTo(player.root.position);
        if (d < 12 && r > 0.6) {
          near.push({
            t: o.geometry?.type || '?',
            c: [+c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1)],
            r: +r.toFixed(1),
            d: +d.toFixed(1),
            col: o.material?.color ? o.material.color.getHexString() : '-',
          });
        }
      });
      near.sort((a, b) => b.r - a.r);

      document.title = 'DIAG ' + JSON.stringify({
        cam: camera.position.toArray().map(n => +n.toFixed(1)),
        dir: dir.toArray().map(n => +n.toFixed(2)),
        pl: player.root.position.toArray().map(n => +n.toFixed(1)),
        n: sprites.length,
        top: sprites.slice(0, 3),
        near: near.slice(0, 8),
      });
    }, 1500);
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('beforeunload', () => game.save());
}

function onResize() {
  if (!renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ============================================================
//  输入
// ============================================================
function bindInput() {
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keys.add(k);
      hasMoveTarget = false;
      pendingInteract = null;
      e.preventDefault();
    }
    // 交互键：E / 空格 / 回车 都可以
    if ((k === 'e' || k === ' ' || k === 'spacebar' || k === 'enter') && currentInteract && !ui.isOpen() && !hasActiveMinigame()) {
      e.preventDefault();
      game.openInteractable(currentInteract);
    }
    if (k === 'escape') {
      // 有上一级就先返回上一级，没有才整个关掉
      if (ui.isOpen()) { if (!ui.canBack() || !ui.goBack()) ui.closePanel(); }
      if (hasActiveMinigame()) endActive(game);
    }
    if (k === 'm') toggleMic();
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  // 拖动旋转视角 + 点击交互
  let down = null;
  const canvas = el('scene');

  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY, moved: 0 };
  });
  canvas.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down.moved += Math.abs(dx) + Math.abs(dy);
    if (down.moved > 6) {
      camYaw -= dx * 0.008;
      camPitch = Math.max(0.06, Math.min(1.15, camPitch + dy * 0.005));
      down.x = e.clientX;
      down.y = e.clientY;
    }
  });
  canvas.addEventListener('pointerup', e => {
    if (down && down.moved <= 6) handleClick(e);
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });

  canvas.addEventListener('wheel', e => {
    camDist = Math.max(5, Math.min(20, camDist + Math.sign(e.deltaY) * 0.9));
    e.preventDefault();
  }, { passive: false });
}

function handleClick(e) {
  if (ui.isOpen()) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  if (hasActiveMinigame()) {
    minigameClick(raycaster);
    return;
  }

  // 点到可交互物？
  let best = null, bestD = Infinity;
  world.interactables.forEach(it => {
    const d = raycaster.ray.distanceToPoint(it.pos.clone().setY(it.pos.y + 1.2));
    if (d < 3.2 && d < bestD) { best = it; bestD = d; }
  });

  if (best) {
    const dist = player.root.position.distanceTo(best.pos);
    if (dist < best.radius + 0.8) {
      game.openInteractable(best);
    } else {
      // 走过去，到了自动打开
      const dir = best.pos.clone().sub(player.root.position).setY(0).normalize();
      const stop = best.pos.clone().addScaledVector(dir, -(best.radius * 0.75));
      moveTarget.set(stop.x, groundY(stop.x, stop.z), stop.z);
      hasMoveTarget = true;
      pendingInteract = best;
    }
    return;
  }

  // 点地面 → 走过去
  const hits = raycaster.intersectObjects(world.island.children, true);
  if (hits.length) {
    const p = hits[0].point;
    if (onSolidGround(p.x, p.z)) {
      moveTarget.set(p.x, groundY(p.x, p.z), p.z);
      hasMoveTarget = true;
      pendingInteract = null;
    }
  }
}

function toggleMic() {
  if (audio.micReady) game.disableMic();
  else game.enableMic();
}

function bindHud() {
  el('btn-mic').onclick = () => toggleMic();
  el('btn-cam').onclick = async () => {
    if (cameraKit.enabled) { cameraKit.disable(); el('btn-cam').classList.remove('on'); }
    else await game.enableCam();
  };
  el('btn-pet').onclick = () => game.openPet();
  el('btn-parent').onclick = () => game.openParent();
  el('btn-help').onclick = () => game.openHelp();

  // 学习地图（字母 → 六年级）
  el('btn-map').onclick = () => {
    audio.sfx('tap');
    game.openInteractable({ type: 'stage', stageId: game.state.lastStage || 'abc' });
  };

  // 背景音乐开关
  const bgmBtn = el('btn-bgm');
  const paintBgm = () => {
    bgmBtn.classList.toggle('on', !!game.state.settings.bgm);
    bgmBtn.classList.toggle('off', !game.state.settings.bgm);
    bgmBtn.title = game.state.settings.bgm ? '背景音乐：开（点一下关掉）' : '背景音乐：关（点一下打开）';
  };
  paintBgm();
  bgmBtn.onclick = () => {
    game.state.settings.bgm = !game.state.settings.bgm;
    game.applySoundSettings();
    game.save();
    paintBgm();
  };
}

// ============================================================
//  相机
// ============================================================
function updateCamera(k = 0.14, snap = false) {
  const p = player.root.position;
  let desired, look;

  if (game.cameraPreset) {
    desired = new THREE.Vector3(...game.cameraPreset.pos);
    look = new THREE.Vector3(...game.cameraPreset.look);
  } else {
    const off = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      Math.sin(camPitch) * camDist + 1.4,
      Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    desired = p.clone().add(off);
    look = p.clone().add(new THREE.Vector3(0, 1.25, 0));
    if (desired.y < groundY(desired.x, desired.z) + 0.8) {
      desired.y = groundY(desired.x, desired.z) + 0.8;
    }
  }

  if (!camInit || snap) {
    camPos.copy(desired);
    camLook.copy(look);
    camInit = true;
  } else {
    camPos.lerp(desired, k);
    camLook.lerp(look, k);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

// ============================================================
//  主循环
// ============================================================
let last = performance.now();
let roTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  audio.update(dt, t);
  world.update(dt);
  updateMinigames(dt, t);

  const preset = !!game.cameraPreset;

  // -------- 移动 --------
  let moving = 0;
  if (!ui.isOpen() && !preset) {
    const dir = new THREE.Vector3();
    const camFwd = new THREE.Vector3();
    camera.getWorldDirection(camFwd);
    camFwd.y = 0;
    if (camFwd.lengthSq() < 0.001) camFwd.set(0, 0, -1);
    camFwd.normalize();
    const camRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), camFwd).normalize().negate();

    if (keys.has('w') || keys.has('arrowup')) dir.add(camFwd);
    if (keys.has('s') || keys.has('arrowdown')) dir.sub(camFwd);
    if (keys.has('a') || keys.has('arrowleft')) dir.sub(camRight);
    if (keys.has('d') || keys.has('arrowright')) dir.add(camRight);

    let speed = 0;
    if (dir.lengthSq() > 0.0001) {
      dir.normalize();
      speed = 4.2;
      hasMoveTarget = false;
      pendingInteract = null;
    } else if (hasMoveTarget) {
      const to = moveTarget.clone().sub(player.root.position);
      to.y = 0;
      const dist = to.length();
      if (dist < 0.45) {
        hasMoveTarget = false;
        if (pendingInteract) { const it = pendingInteract; pendingInteract = null; game.openInteractable(it); }
      } else {
        dir.copy(to).normalize();
        speed = Math.min(4.2, 1.2 + dist * 1.6);
      }
    }

    if (speed > 0) {
      const next = player.root.position.clone().addScaledVector(dir, speed * dt);
      if (onSolidGround(next.x, next.z)) {
        player.root.position.set(next.x, groundY(next.x, next.z), next.z);
      } else if (onSolidGround(player.root.position.x + dir.x * speed * dt, player.root.position.z)) {
        const nx = player.root.position.x + dir.x * speed * dt;
        player.root.position.set(nx, groundY(nx, player.root.position.z), player.root.position.z);
      } else {
        hasMoveTarget = false;
      }
      // 朝向
      const targetRot = Math.atan2(dir.x, dir.z);
      let diff = targetRot - player.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.root.rotation.y += diff * Math.min(1, dt * 12);
      moving = speed / 4.2;
    }
  }
  player.root.position.y = groundY(player.root.position.x, player.root.position.z);
  player.update(dt, moving, t);

  // -------- 宠物跟随 --------
  const pp = player.root.position;
  const back = new THREE.Vector3(
    pp.x - Math.sin(player.root.rotation.y) * 1.5 - 0.8,
    0,
    pp.z - Math.cos(player.root.rotation.y) * 1.5
  );
  const petPos = pet.root.position;
  petPos.x += (back.x - petPos.x) * Math.min(1, dt * 2.6);
  petPos.z += (back.z - petPos.z) * Math.min(1, dt * 2.6);
  petPos.y = groundY(petPos.x, petPos.z);
  const petMoving = Math.hypot(back.x - petPos.x, back.z - petPos.z) > 0.35;
  const faceP = Math.atan2(pp.x - petPos.x, pp.z - petPos.z);
  let pd = faceP - pet.root.rotation.y;
  while (pd > Math.PI) pd -= Math.PI * 2;
  while (pd < -Math.PI) pd += Math.PI * 2;
  pet.root.rotation.y += pd * Math.min(1, dt * 5);
  pet.update(dt, t, petMoving);

  // -------- 口型：麦克风 / TTS 同时驱动 --------
  player.setMouth(audio.mouth);
  pet.setMouth(audio.mouth * 0.85);

  // -------- HUD --------
  if (audio.micReady && audio.level > 0.02) cameraKit.setLevel(audio.level);
  else cameraKit.setLevel(0);
  if (audio.micReady) ui.micBar(audio.level);

  // -------- 交互提示 --------
  let near = null, nearD = Infinity;
  if (!preset && !ui.isOpen() && !hasActiveMinigame()) {
    world.interactables.forEach(it => {
      const d = Math.hypot(pp.x - it.pos.x, pp.z - it.pos.z);
      if (d < it.radius && d < nearD) { near = it; nearD = d; }
    });
  }
  currentInteract = near;
  if (near && !ui.isOpen()) ui.hint(near.hint);
  else ui.hint(null);

  // -------- 相机 & 渲染 --------
  updateCamera(preset ? 0.16 : 0.14);
  renderer.render(scene, camera);

  game.tickTime(dt);
  roTimer += dt;
  if (roTimer > 12) { roTimer = 0; game.save(); }
}

// ============================================================
//  开始页
// ============================================================
function bootStartScreen() {
  let gender = 'boy';
  document.querySelectorAll('.role').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.role').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      gender = b.dataset.gender;
    };
  });
  document.querySelector('.role[data-gender="boy"]').classList.add('on');

  const msg = el('start-msg');
  el('btn-start').onclick = async () => {
    const name = el('name-input').value.trim();
    game.state.gender = gender;
    game.state.name = name;
    game.save();

    // 用户手势里启动音频（浏览器要求），主界面音乐从这里开始
    try {
      game.applySoundSettings();
      audio.setupLifecycle();
      if (game.state.settings.bgm) audio.bgmStart();
    } catch (e) { console.warn(e); }

    el('start').style.display = 'none';
    msg.textContent = '';
    try {
      await boot();
    } catch (e) {
      console.error(e);
      msg.textContent = '启动失败：' + e.message;
      el('start').style.display = 'flex';
    }
  };
}

// 全局错误提示
window.addEventListener('error', e => {
  console.error(e.error || e.message);
});

bootStartScreen();
