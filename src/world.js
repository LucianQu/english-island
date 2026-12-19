// ============================================================
//  3D 世界：海岛、海水、树、房子、码头、6 个单元石碑、小游戏摊位
// ============================================================
import * as THREE from 'three';
import { ISLAND_STAGES, STAGE_BY_ID } from './data.js';

export const WATER_Y = -0.55;

/** 地形高度：草地台地 → 沙滩斜坡 → 沙滩 → 码头 */
export function groundY(x, z) {
  if (Math.abs(z) < 1.4 && x > 24.5 && x < 34.5) return 0.45; // 码头
  const r = Math.hypot(x, z);
  if (r <= 22) return 0.6;
  if (r <= 26) return (0.6 * (26 - r)) / 4;
  if (r <= 30) return 0;
  return 0;
}

export function onSolidGround(x, z) {
  if (Math.abs(z) < 1.4 && x > 24.5 && x < 34.5) return true;
  return Math.hypot(x, z) <= 28.6;
}

// ---------- 贴图工具 ----------
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

export function emojiSprite(emoji, size = 320) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `190px ${EMOJI_FONT}`;
  ctx.fillText(emoji, 128, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size / 100, size / 100, 1);
  return sp;
}

export function labelSprite(title, sub, accent = '#ff8a3d') {
  const W = 640, H = 250;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  const r = 52;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.roundRect(8, 8, W - 16, H - 16, r);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f2a37';
  let size = 92;
  ctx.font = `900 ${size}px "Microsoft YaHei","PingFang SC",sans-serif`;
  while (ctx.measureText(title).width > W - 70 && size > 44) {
    size -= 4;
    ctx.font = `900 ${size}px "Microsoft YaHei","PingFang SC",sans-serif`;
  }
  ctx.fillText(title, W / 2, sub ? 108 : 148);
  if (sub) {
    ctx.fillStyle = '#4f6072';
    let ss = 56;
    ctx.font = `800 ${ss}px "Microsoft YaHei","PingFang SC",sans-serif`;
    while (ctx.measureText(sub).width > W - 70 && ss > 30) {
      ss -= 2;
      ctx.font = `800 ${ss}px "Microsoft YaHei","PingFang SC",sans-serif`;
    }
    ctx.fillText(sub, W / 2, 196);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(6.4, 2.5, 1);
  return sp;
}

// ---------- 组件 ----------
function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.5 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 })
  );
  trunk.position.y = 0.75 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const greens = [0x3fae6a, 0x4fbf78, 0x2f9a5c, 0x63c98a];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const rad = (0.72 - i * 0.16) * scale;
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(rad, 0),
      new THREE.MeshStandardMaterial({
        color: greens[(i + Math.floor(Math.random() * 4)) % greens.length],
        roughness: 0.85,
        flatShading: true,
      })
    );
    ball.position.set(
      (Math.random() - 0.5) * 0.28 * scale,
      (1.45 + i * 0.52) * scale,
      (Math.random() - 0.5) * 0.28 * scale
    );
    ball.castShadow = true;
    g.add(ball);
  }
  return g;
}

function makeRock(scale = 1) {
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.5 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x9aa7b1, roughness: 1, flatShading: true })
  );
  m.castShadow = true;
  m.rotation.set(Math.random(), Math.random(), Math.random());
  m.position.y = 0.3 * scale;
  return m;
}

function makeFlower(color) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.32, 5),
    new THREE.MeshStandardMaterial({ color: 0x3fae6a })
  );
  stem.position.y = 0.16;
  g.add(stem);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.12 })
  );
  head.position.y = 0.34;
  g.add(head);
  return g;
}

function makeHouse() {
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 3.6), wallMat);
  body.position.y = 1.3;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.5, 1.9, 4),
    new THREE.MeshStandardMaterial({ color: 0xf26d5b, roughness: 0.8, flatShading: true })
  );
  roof.position.y = 3.55;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.6, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.8 })
  );
  door.position.set(0, 0.8, 1.83);
  g.add(door);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0x9fe4ff, roughness: 0.15, metalness: 0.2, emissive: 0x2a7fa8, emissiveIntensity: 0.35,
  });
  [-1.3, 1.3].forEach(x => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.1), winMat);
    w.position.set(x, 1.85, 1.83);
    g.add(w);
  });

  const chim = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.9 })
  );
  chim.position.set(1.1, 3.4, -0.8);
  g.add(chim);

  return g;
}

function makeDock() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc79a63, roughness: 0.9 });
  const plankCount = 10;
  for (let i = 0; i < plankCount; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 2.7), woodMat);
    p.position.set(25.4 + i * 0.95, 0.45, 0);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  }
  const postMat = new THREE.MeshStandardMaterial({ color: 0xa5773f, roughness: 1 });
  [[26.2, 1.25], [26.2, -1.25], [32.6, 1.25], [32.6, -1.25]].forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.9, 8), postMat);
    post.position.set(x, -0.35, z);
    post.castShadow = true;
    g.add(post);
  });
  return g;
}

function makeWater() {
  const geo = new THREE.PlaneGeometry(420, 420, 46, 46);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2fa8d8,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.receiveShadow = false;

  const base = Float32Array.from(geo.attributes.position.array);
  mesh.userData.animate = t => {
    const pos = geo.attributes.position;
    const arr = pos.array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i], z = base[i + 2];
      const d = Math.hypot(x, z);
      arr[i + 1] = Math.sin(x * 0.16 + t * 1.3) * 0.16 + Math.cos(z * 0.19 + t * 1.05) * 0.14
        + Math.sin(d * 0.12 - t * 0.9) * 0.1;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return mesh;
}

// ---------- 主构建 ----------
export function buildWorld(scene, renderer) {
  scene.background = new THREE.Color(0x9fe0ff);
  scene.fog = new THREE.Fog(0xbfe9ff, 70, 190);

  // 光照
  const hemi = new THREE.HemisphereLight(0xdff3ff, 0x9cbf7a, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2d0, 1.55);
  sun.position.set(28, 42, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46;
  sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xbfe0ff, 0.35);
  fill.position.set(-24, 18, -18);
  scene.add(fill);

  // 海岛
  const island = new THREE.Group();
  scene.add(island);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(30, 26, 3, 72),
    new THREE.MeshStandardMaterial({ color: 0xf2d9a0, roughness: 0.95 })
  );
  base.position.y = -1.5;
  base.receiveShadow = true;
  island.add(base);

  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(22, 26, 0.6, 72),
    new THREE.MeshStandardMaterial({ color: 0x62c882, roughness: 0.9 })
  );
  grass.position.y = 0.3;
  grass.receiveShadow = true;
  island.add(grass);

  const underwater = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 5, 9, 36),
    new THREE.MeshStandardMaterial({ color: 0x2f7f9c, roughness: 1 })
  );
  underwater.position.y = -7.6;
  island.add(underwater);

  // 草地与沙滩之间的装饰石圈
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe4c583, roughness: 1, flatShading: true });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.random() * 0.1;
    const r = 23.4 + Math.random() * 3.2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + Math.random() * 0.3, 0), ringMat);
    rock.position.set(Math.cos(a) * r, groundY(Math.cos(a) * r, Math.sin(a) * r) + 0.12, Math.sin(a) * r);
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.castShadow = true;
    island.add(rock);
  }

  // 海水
  const water = makeWater();
  scene.add(water);

  // 6 座石碑的位置（先算好，树木要避开）
  const stationRadius = 17;
  const stationSpots = ISLAND_STAGES.map((u, i) => {
    const a = (i * Math.PI * 2) / ISLAND_STAGES.length;
    const x = Math.cos(a) * stationRadius;
    const z = Math.sin(a) * stationRadius;
    return { x, z, y: groundY(x, z) };
  });

  // 树 / 石头 / 花
  const treePositions = [];
  let guard = 0;
  while (treePositions.length < 30 && guard < 600) {
    guard++;
    const a = Math.random() * Math.PI * 2;
    const r = 6 + Math.random() * 15;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 5.5) continue;                 // 房子区域
    if (Math.hypot(x + 0.5, z + 5) < 4.5) continue;
    if (Math.hypot(x, z - 11) < 4.5) continue;            // 出生点留空
    if (stationSpots.some(s => Math.hypot(s.x - x, s.z - z) < 5.2)) continue;
    if (treePositions.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.6)) continue;
    treePositions.push([x, z]);
  }
  treePositions.forEach(([x, z]) => {
    const t = makeTree(0.85 + Math.random() * 0.5);
    t.position.set(x, groundY(x, z), z);
    t.rotation.y = Math.random() * Math.PI;
    island.add(t);
  });

  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 8 + Math.random() * 18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x + 0.5, z + 5) < 3.4) continue;
    if (stationSpots.some(s => Math.hypot(s.x - x, s.z - z) < 4)) continue;
    const rock = makeRock(0.6 + Math.random() * 0.8);
    rock.position.set(x, groundY(x, z) + 0.15, z);
    island.add(rock);
  }

  const flowerColors = [0xff6b81, 0xffd166, 0xff9ff3, 0x8ecae6, 0xffffff];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 5 + Math.random() * 17;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x + 0.5, z + 5) < 3) continue;
    const f = makeFlower(flowerColors[i % flowerColors.length]);
    f.position.set(x, groundY(x, z), z);
    f.scale.setScalar(0.8 + Math.random() * 0.7);
    island.add(f);
  }

  // 房子（家园 / 装扮）
  const house = makeHouse();
  house.position.set(-0.5, groundY(-0.5, -5), -5);
  house.rotation.y = Math.PI * 0.08;
  island.add(house);

  // 码头
  const dock = makeDock();
  scene.add(dock);

  // 云
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    const n = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(2.4 + Math.random() * 2.2, 10, 8), cloudMat);
      b.position.set(j * 2.6 - n * 1.2, Math.random() * 0.9, Math.random() * 1.4);
      c.add(b);
    }
    c.position.set((Math.random() - 0.5) * 220, 32 + Math.random() * 16, (Math.random() - 0.5) * 220);
    clouds.add(c);
  }
  scene.add(clouds);

  // ---------- 可交互物 ----------
  const interactables = [];
  const floats = [];   // 上下浮动的 sprite
  const pulses = [];   // 呼吸发光

  ISLAND_STAGES.forEach((sid, i) => {
    const unit = STAGE_BY_ID[sid];
    const { x, z, y } = stationSpots[i];

    const g = new THREE.Group();
    g.position.set(x, y, z);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.9, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0xdfe7ee, roughness: 0.85, flatShading: true })
    );
    ped.position.y = 0.27;
    ped.castShadow = true;
    ped.receiveShadow = true;
    g.add(ped);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.0, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: 0xf3f7fa, roughness: 0.6, flatShading: true })
    );
    pillar.position.y = 1.5;
    pillar.castShadow = true;
    g.add(pillar);

    // 发光环
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.15, 40),
      new THREE.MeshBasicMaterial({
        color: unit.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.58;
    g.add(ring);
    pulses.push({ mesh: ring, base: 0.45, speed: 1.2 + i * 0.13, phase: i });

    // 顶部光柱
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 3.4, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: unit.color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    beam.position.y = 3.6;
    g.add(beam);

    // emoji 图标
    const icon = emojiSprite(unit.icon, 220);
    icon.position.y = 4.3;
    g.add(icon);
    floats.push({ obj: icon, base: 4.3, amp: 0.22, speed: 1.5 + i * 0.1, phase: i * 1.7 });

    // 名牌
    const label = labelSprite(unit.name, unit.grade, '#' + unit.color.toString(16).padStart(6, '0'));
    label.position.y = 5.2;
    label.scale.set(5.8, 2.27, 1);
    g.add(label);

    island.add(g);

    interactables.push({
      id: 'stage' + unit.id,
      type: 'stage',
      stageId: unit.id,
      pos: new THREE.Vector3(x, y, z),
      radius: 4.4,
      title: `${unit.name}  ${unit.grade}`,
      hint: `按 空格 / Enter 打开 ${unit.name} 学习地图`,
      root: g,
    });
  });

  // 小游戏摊位
  function miniSpot({ id, type, a, r, emoji, label, sub, color }) {
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = groundY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.2, 0.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff0d0, roughness: 0.85 })
    );
    platform.position.y = 0.2;
    platform.castShadow = true;
    platform.receiveShadow = true;
    g.add(platform);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.6, 36),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.42;
    g.add(ring);
    pulses.push({ mesh: ring, base: 0.4, speed: 1.6, phase: Math.random() * 6 });

    const ic = emojiSprite(emoji, 230);
    ic.position.y = 3.0;
    g.add(ic);
    floats.push({ obj: ic, base: 3.0, amp: 0.24, speed: 1.7, phase: Math.random() * 6 });

    const lb = labelSprite(label, sub, '#' + color.toString(16).padStart(6, '0'));
    lb.position.y = 4.9;
    lb.scale.set(6.0, 2.34, 1);
    g.add(lb);

    island.add(g);
    interactables.push({
      id, type, pos: new THREE.Vector3(x, y, z), radius: 4.2,
      title: `${label}  ${sub}`, hint: `按 空格 / Enter 进入 ${label}`, root: g,
    });
  }

  // ---- 小游戏：3 个 3D 摊位 + 1 个游戏乐园大厅 ----
  miniSpot({ id: 'fishing', type: 'fishing', a: 0, r: 26.4, emoji: '🎣', label: '钓鱼台', sub: '说单词，钓上鱼', color: 0x3d8bfd });
  miniSpot({ id: 'arcade',  type: 'arcade',  a: Math.PI * 0.42, r: 26.8, emoji: '🎮', label: '游戏乐园', sub: '13 个小游戏', color: 0xffa53d });
  miniSpot({ id: 'balloon', type: 'balloon', a: Math.PI * 0.83, r: 26.4, emoji: '🎈', label: '气球摊', sub: '喊出来就爆', color: 0xff5d73 });
  miniSpot({ id: 'chess',   type: 'chess',   a: Math.PI * 1.17, r: 26.4, emoji: '⚫', label: '棋桌', sub: '五子棋对战', color: 0x8e7bff });
  miniSpot({ id: 'paint',   type: 'paint',   a: Math.PI * 1.55, r: 26.8, emoji: '🎨', label: '涂颜色', sub: '听颜色涂画', color: 0x35c17e });
  miniSpot({ id: 'driver',  type: 'driver',  a: Math.PI * 1.80, r: 26.8, emoji: '🚗', label: '小司机', sub: '开小车学单词', color: 0x6f7cff });

  // 房子交互
  interactables.push({
    id: 'house', type: 'house',
    pos: new THREE.Vector3(-0.5, 0.6, -5), radius: 5.0,
    title: '我的小屋', hint: '按 空格 / Enter 打开装扮商店 / 宠物', root: house,
  });

  const playerSpawn = new THREE.Vector3(0, groundY(0, 11), 11);

  const clock = { t: 0 };

  return {
    scene,
    island,
    water,
    interactables,
    playerSpawn,
    groundY,
    onSolidGround,
    update(dt) {
      clock.t += dt;
      const t = clock.t;
      water.userData.animate?.(t);
      floats.forEach(f => {
        f.obj.position.y = f.base + Math.sin(t * f.speed + f.phase) * f.amp;
      });
      pulses.forEach(p => {
        p.mesh.material.opacity = p.base + Math.sin(t * p.speed + p.phase) * 0.22;
        p.mesh.rotation.z = t * 0.25;
      });
      clouds.children.forEach((c, i) => {
        c.position.x += dt * (0.6 + i * 0.05);
        if (c.position.x > 130) c.position.x = -130;
      });
    },
  };
}
