// ============================================================
//  角色：中国小学生（男/女）+ 宠物小跟班
//  关键：head.mouth 由麦克风/TTS 驱动开合 —— “嘴巴动起来”
// ============================================================
import * as THREE from 'three';
import { PET_STAGES } from './data.js';

const SKIN = 0xf7d2b0;
const HAIR = 0x2a2118;
const SHIRT = 0xffffff;
const PANTS = 0x3d6fb5;
const REDSCARF = 0xe0313a;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...opts });
}
function shadowize(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

// ---------------- 玩家 ----------------
export function createPlayer(gender = 'boy') {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  // 腿
  function makeLeg(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.15, 0.72, 0);
    const leg = shadowize(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), mat(PANTS, { roughness: 0.85 })));
    leg.position.y = -0.27;
    pivot.add(leg);
    const shoe = shadowize(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), mat(0x2f3b4a, { roughness: 0.6 })));
    shoe.position.set(0, -0.53, 0.04);
    pivot.add(shoe);
    inner.add(pivot);
    return pivot;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // 躯干（白衬衫）
  const torso = shadowize(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.68, 0.4), mat(SHIRT, { roughness: 0.85 })));
  torso.position.y = 1.06;
  inner.add(torso);

  // 背带裤 / 背带裙
  if (gender === 'girl') {
    const skirt = shadowize(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.52, 0.42, 14), mat(PANTS, { roughness: 0.85 })));
    skirt.position.y = 0.8;
    inner.add(skirt);
    const bib = shadowize(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat(PANTS, { roughness: 0.85 })));
    bib.position.set(0, 1.0, 0.16);
    inner.add(bib);
  } else {
    const pantsUp = shadowize(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.3, 0.44), mat(PANTS, { roughness: 0.85 })));
    pantsUp.position.y = 0.82;
    inner.add(pantsUp);
    [-0.16, 0.16].forEach(x => {
      const strap = shadowize(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.42, 0.06), mat(PANTS, { roughness: 0.85 })));
      strap.position.set(x, 1.16, 0.19);
      inner.add(strap);
    });
  }

  // 红领巾
  const scarf = shadowize(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 3), mat(REDSCARF, { roughness: 0.75 })));
  scarf.position.set(0, 1.31, 0.17);
  scarf.rotation.set(Math.PI, 0, 0);
  inner.add(scarf);
  const collar = shadowize(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 12), mat(REDSCARF)));
  collar.position.set(0, 1.42, 0);
  inner.add(collar);

  // 手臂
  function makeArm(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.35, 1.3, 0);
    const arm = shadowize(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 10), mat(SKIN)));
    arm.position.y = -0.24;
    pivot.add(arm);
    const sleeve = shadowize(new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 4, 10), mat(SHIRT, { roughness: 0.85 })));
    sleeve.position.y = -0.1;
    pivot.add(sleeve);
    inner.add(pivot);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // 脖子
  const neck = shadowize(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 10), mat(SKIN)));
  neck.position.y = 1.44;
  inner.add(neck);

  // 头
  const head = new THREE.Group();
  head.position.y = 1.66;
  inner.add(head);

  const skull = shadowize(new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 20), mat(SKIN, { roughness: 0.65 })));
  head.add(skull);

  // 头发
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.345, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mat(HAIR, { roughness: 0.9 })
  );
  hairCap.position.y = 0.02;
  head.add(hairCap);

  if (gender === 'girl') {
    [-1, 1].forEach(sign => {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), mat(HAIR, { roughness: 0.9 }));
      tail.position.set(sign * 0.31, -0.05, -0.12);
      tail.rotation.z = sign * 0.45;
      head.add(tail);
    });
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(HAIR, { roughness: 0.9 }));
    fringe.position.set(0, 0.13, 0.22);
    fringe.scale.set(1.35, 0.8, 0.8);
    head.add(fringe);
  } else {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.16), mat(HAIR, { roughness: 0.9 }));
    fringe.position.set(0, 0.23, 0.22);
    head.add(fringe);
  }

  // 眼睛
  const eyeWhiteMat = mat(0xffffff, { roughness: 0.3 });
  const eyeMat = mat(0x2a2118, { roughness: 0.25 });
  [-1, 1].forEach(sign => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), eyeWhiteMat);
    w.position.set(sign * 0.12, -0.01, 0.285);
    head.add(w);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), eyeMat);
    pupil.position.set(sign * 0.12, -0.01, 0.335);
    head.add(pupil);
  });

  // 眉毛
  [-1, 1].forEach(sign => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.03), mat(HAIR));
    brow.position.set(sign * 0.115, 0.09, 0.3);
    head.add(brow);
  });

  // 腮红
  [-1, 1].forEach(sign => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshStandardMaterial({
      color: 0xff9d9d, roughness: 0.9, transparent: true, opacity: 0.65,
    }));
    cheek.position.set(sign * 0.215, -0.075, 0.25);
    cheek.scale.set(1, 0.65, 0.28);
    head.add(cheek);
  });

  // 嘴巴（核心：可开合）
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x8e2f38, roughness: 0.5 })
  );
  mouth.position.set(0, -0.155, 0.298);
  mouth.scale.set(1.5, 0.42, 0.5);
  head.add(mouth);

  // 装备槽
  const hatSlot = new THREE.Group();
  hatSlot.position.y = 0.26;
  head.add(hatSlot);
  const glassSlot = new THREE.Group();
  glassSlot.position.set(0, 0.03, 0.33);
  head.add(glassSlot);
  const scarfSlot = new THREE.Group();
  scarfSlot.position.y = 1.4;
  inner.add(scarfSlot);
  const bagSlot = new THREE.Group();
  bagSlot.position.set(0, 1.05, -0.26);
  inner.add(bagSlot);

  // ---------- 装备 ----------
  function clear(g) { while (g.children.length) g.remove(g.children[0]); }

  const builders = {
    hat_yellow() {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 18), mat(0xffd54f, { roughness: 0.6 }));
      brim.position.y = 0.0;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0xffd54f, { roughness: 0.6 }));
      dome.position.y = 0.01;
      return [brim, dome];
    },
    hat_cap() {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x2f7fd4, { roughness: 0.7 }));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), mat(0x2f7fd4, { roughness: 0.7 }));
      visor.position.set(0, 0.01, 0.22);
      return [dome, visor];
    },
    hat_wizard() {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 20), mat(0x5b3fa8, { roughness: 0.7 }));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 16), mat(0x6a49c0, { roughness: 0.7 }));
      cone.position.y = 0.32;
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshStandardMaterial({
        color: 0xffe066, emissive: 0xffc93c, emissiveIntensity: 0.8, roughness: 0.3,
      }));
      star.position.set(0, 0.3, 0.24);
      return [brim, cone, star];
    },
    hat_crown() {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12), mat(0xffc93c, { roughness: 0.35, metalness: 0.6 }));
      const out = [base];
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), mat(0xffd54f, { roughness: 0.3, metalness: 0.6 }));
        const a = (i / 5) * Math.PI * 2;
        spike.position.set(Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.2);
        out.push(spike);
      }
      return out;
    },
    glass_round() {
      const frameMat = mat(0x3c4a58, { roughness: 0.4, metalness: 0.4 });
      const lensMat = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.42, roughness: 0.1 });
      const out = [];
      [-1, 1].forEach(s => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 18), frameMat);
        ring.position.set(s * 0.115, 0, 0);
        out.push(ring);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 16), lensMat);
        lens.position.set(s * 0.115, 0, 0.005);
        out.push(lens);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.014), frameMat);
      out.push(bridge);
      return out;
    },
    glass_sun() {
      const out = [];
      [-1, 1].forEach(s => {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.02), new THREE.MeshStandardMaterial({
          color: 0x1c2530, roughness: 0.15, metalness: 0.6,
        }));
        lens.position.set(s * 0.115, 0, 0);
        out.push(lens);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), mat(0x1c2530));
      out.push(bridge);
      return out;
    },
    scarf_red() {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 18), mat(REDSCARF, { roughness: 0.8 }));
      t.rotation.x = Math.PI / 2;
      return [t];
    },
    scarf_blue() {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 18), mat(0x3d8bfd, { roughness: 0.85 }));
      t.rotation.x = Math.PI / 2;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.04), mat(0x3d8bfd, { roughness: 0.85 }));
      tail.position.set(0.09, -0.16, 0.14);
      return [t, tail];
    },
    bag_star() {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.2), mat(0xffc93c, { roughness: 0.7 }));
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.04), mat(0xc79a63));
      strap.position.set(0, 0.0, 0.1);
      return [b, strap];
    },
  };

  function equip(id) {
    const [slot, ...rest] = id.split('_');
    const key = id;
    if (!builders[key]) return;
    if (id.startsWith('hat')) { clear(hatSlot); builders[key]().forEach(m => hatSlot.add(m)); }
    else if (id.startsWith('glass')) { clear(glassSlot); builders[key]().forEach(m => glassSlot.add(m)); }
    else if (id.startsWith('scarf')) { clear(scarfSlot); builders[key]().forEach(m => scarfSlot.add(m)); }
    else if (id.startsWith('bag')) { clear(bagSlot); builders[key]().forEach(m => bagSlot.add(m)); }
  }

  // ---------- 动画 ----------
  let phase = 0;
  let blinkT = Math.random() * 4;

  function setMouth(open) {
    const v = Math.max(0, Math.min(1, open));
    mouth.scale.y = 0.42 + v * 2.5;
    mouth.scale.x = 1.5 + v * 0.45;
    mouth.position.y = -0.155 - v * 0.012;
  }

  let insideJump = 0;
  function update(dt, moveSpeed, tSec) {
    // 走路
    if (moveSpeed > 0.05) {
      phase += dt * (6 + moveSpeed * 4.5);
      const swing = Math.sin(phase) * Math.min(1, moveSpeed) * 0.85;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8;
      armR.rotation.x = swing * 0.8;
      armL.rotation.z = 0.08;
      armR.rotation.z = -0.08;
      insideJump = Math.abs(Math.sin(phase)) * 0.07;
    } else {
      phase += dt * 1.6;
      const idle = Math.sin(phase) * 0.05;
      legL.rotation.x *= 0.8;
      legR.rotation.x *= 0.8;
      armL.rotation.x = idle * 0.4;
      armR.rotation.x = -idle * 0.4;
      armL.rotation.z = 0.06 + idle;
      armR.rotation.z = -0.06 - idle;
      insideJump = Math.sin(phase * 1.4) * 0.012 + 0.012;
    }
    inner.position.y = insideJump;
    inner.rotation.z = Math.sin(phase * 0.5) * 0.012;

    // 眨眼
    blinkT += dt;
    const blink = blinkT % 4.2 < 0.12 ? 0.15 : 1;
    head.scale.y = 1 * (0.98 + 0.02 * Math.sin(tSec)) ;
    eyeWhiteMat.opacity = 1;
  }

  return {
    root,
    inner,
    head,
    mouth,
    setMouth,
    equip,
    update,
    height: 1.95,
  };
}

// ---------------- 宠物 ----------------
export function createPet() {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const body = new THREE.Group();
  inner.add(body);

  const bodyMesh = shadowize(new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), mat(0xffe082)));
  bodyMesh.position.y = 0.36;
  bodyMesh.scale.set(1.05, 0.95, 0.95);
  body.add(bodyMesh);

  const headG = new THREE.Group();
  headG.position.set(0, 0.72, 0.02);
  body.add(headG);

  const headMesh = shadowize(new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), mat(0xffe082)));
  headMesh.scale.set(1.06, 1, 1);
  headG.add(headMesh);

  // 耳朵
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 8), mat(0xffe082));
  earL.position.set(-0.16, 0.2, 0);
  earL.rotation.z = 0.3;
  headG.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.16;
  earR.rotation.z = -0.3;
  headG.add(earR);

  // 眼睛
  const eyeMatP = mat(0x2a2118, { roughness: 0.2 });
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), eyeMatP);
    e.position.set(s * 0.1, 0.03, 0.235);
    headG.add(e);
  });

  // 鼻子 + 嘴
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mat(0xff9fb0));
  nose.position.set(0, -0.04, 0.26);
  headG.add(nose);

  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8e2f38 }));
  mouth.position.set(0, -0.11, 0.245);
  mouth.scale.set(1.3, 0.4, 0.4);
  headG.add(mouth);

  // 尾巴
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.26, 4, 8), mat(0xffe082));
  tail.position.set(0, 0.5, -0.3);
  tail.rotation.x = -0.7;
  body.add(tail);

  // 四条腿
  const legs = [];
  [[-0.16, 0.14], [0.16, 0.14], [-0.16, -0.12], [0.16, -0.12]].forEach(([x, z]) => {
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 8), mat(0xffe082));
    l.position.set(x, 0.12, z);
    body.add(l);
    legs.push(l);
  });

  // 装饰槽
  const accSlot = new THREE.Group();
  headG.add(accSlot);
  const backSlot = new THREE.Group();
  body.add(backSlot);

  let phase = 0;
  let level = 1;

  function setLevel(stage) {
    level = stage.lv;
    const c = stage.color;
    [bodyMesh, headMesh, earL, earR, tail, ...legs].forEach(m => m.material.color.setHex(c));
    root.scale.setScalar(stage.scale);

    while (accSlot.children.length) accSlot.remove(accSlot.children[0]);
    while (backSlot.children.length) backSlot.remove(backSlot.children[0]);

    if (level >= 3) {
      const s = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 18), mat(0xff5d73));
      s.rotation.x = Math.PI / 2;
      s.position.y = -0.16;
      accSlot.add(s);
    }
    if (level >= 4) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 10), mat(0xffc93c, { roughness: 0.35, metalness: 0.6 }));
      crown.position.y = 0.27;
      accSlot.add(crown);
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), mat(0xffd54f, { roughness: 0.3, metalness: 0.6 }));
        const a = (i / 4) * Math.PI * 2;
        sp.position.set(Math.cos(a) * 0.1, 0.33, Math.sin(a) * 0.1);
        accSlot.add(sp);
      }
    }
    if (level >= 5) {
      const wmat = new THREE.MeshStandardMaterial({
        color: 0xbfa3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide,
        emissive: 0x8e7bff, emissiveIntensity: 0.5, roughness: 0.3,
      });
      [-1, 1].forEach(s => {
        const wing = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14, 0, Math.PI), wmat);
        wing.position.set(s * 0.34, 0.48, -0.12);
        wing.rotation.set(0, s * 0.6, s * 0.9);
        backSlot.add(wing);
      });
    }
  }

  function setMouth(open) {
    const v = Math.max(0, Math.min(1, open));
    mouth.scale.y = 0.4 + v * 2.2;
    mouth.scale.x = 1.3 + v * 0.3;
  }

  function update(dt, tSec, walking = false) {
    phase += dt * (walking ? 9 : 2.4);
    body.position.y = walking
      ? Math.abs(Math.sin(phase)) * 0.06
      : Math.sin(phase) * 0.03;
    tail.rotation.z = Math.sin(phase * 1.6) * 0.5;
    headG.rotation.y = Math.sin(phase * 0.5) * 0.16;
    earL.rotation.z = 0.3 + Math.sin(phase * 1.9) * 0.08;
    earR.rotation.z = -0.3 - Math.sin(phase * 1.9) * 0.08;
    legs.forEach((l, i) => {
      l.rotation.x = walking ? Math.sin(phase + i * Math.PI / 2) * 0.5 : 0;
    });
  }

  setLevel(PET_STAGES[0]);

  return { root, inner, head: headG, mouth, setMouth, setLevel, update, get level() { return level; } };
}
