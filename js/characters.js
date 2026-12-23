// 3D chibi-style heroines and townsfolk. Built entirely from soft primitives and a lot of care.
import * as THREE from 'three';
import { CHARACTERS, NPCS } from './content.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...opts });
}

const GEO = {
  sphere: new THREE.SphereGeometry(1, 20, 16),
  sphereLow: new THREE.IcosahedronGeometry(1, 1),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 18),
  torus: new THREE.TorusGeometry(1, 0.18, 8, 28),
};

function mesh(parent, geo, mat, x = 0, y = 0, z = 0, scale = null, rot = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (scale) { if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale); }
  if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  m.castShadow = true; m.receiveShadow = false;
  parent.add(m);
  return m;
}

function ell(parent, mat, x, y, z, sx, sy, sz, rot) {
  return mesh(parent, GEO.sphere, mat, x, y, z, [sx, sy, sz], rot);
}

function rounded(parent, w, h, d, r, mat, x, y, z, rot) {
  // Lazy import-friendly rounded box (RoundedBoxGeometry is vendored for the world; this is a tiny chamfer using a capsule/box).
  const geo = new THREE.CapsuleGeometry ? new THREE.BoxGeometry(w, h, d) : new THREE.BoxGeometry(w, h, d);
  return mesh(parent, geo, mat, x, y, z, null, rot);
}

function heartShape(parent, mat, x, y, z, scale = 1) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.05); shape.bezierCurveTo(-0.26, 0.12, -0.3, 0.34, -0.14, 0.38); shape.bezierCurveTo(-0.05, 0.4, 0, 0.34, 0, 0.28); shape.bezierCurveTo(0, 0.34, 0.05, 0.4, 0.14, 0.38); shape.bezierCurveTo(0.3, 0.34, 0.26, 0.12, 0, -0.05);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat); m.position.set(x, y, z); m.scale.setScalar(scale); parent.add(m); return m;
}

function getLook(id) {
  if (id === 'zhixia') return { hair: 'bob', glasses: true, style: 'zhixia' };
  if (id === 'wanqing') return { hair: 'ponytail', flowerPin: true, style: 'wanqing' };
  const npc = NPCS.find((n) => n.id === id);
  return { ...(npc?.look || {}), style: 'npc' };
}

/**
 * Create a soft little 3D person. Returns a rig that updateHumanRig() and game code can animate.
 */
export function createHuman(id, options = {}) {
  const isHero = id === 'zhixia' || id === 'wanqing';
  const npc = isHero ? null : NPCS.find((n) => n.id === id);
  const palette = isHero ? CHARACTERS[id].palette : npc.palette;
  const look = getLook(id);
  const scale = options.scale ?? look.scale ?? 1;
  const root = new THREE.Group(); root.name = `human-${id}`;
  root.scale.setScalar(scale);

  const skin = std(palette.skin, { roughness: 0.8 });
  const skinShade = std(palette.skinShade || palette.skin, { roughness: 0.84 });
  const hairMat = std(palette.hair, { roughness: 0.62 });
  const hairLightMat = std(palette.hairLight || palette.hair, { roughness: 0.58 });
  const topMat = std(palette.top, { roughness: 0.8 });
  const blouseMat = std(palette.blouse || '#fff2e1', { roughness: 0.84 });
  const bottomMat = std(palette.bottom, { roughness: 0.86 });
  const shoeMat = std(palette.shoes || '#493e59', { roughness: 0.64 });
  const eyeMat = std('#352d3d', { roughness: 0.28 });
  const whiteMat = std('#fffaf2', { roughness: 0.35 });
  const browMat = std(palette.hair, { roughness: 0.65 });
  const pinkMat = std('#f0a69c', { roughness: 0.8, transparent: true, opacity: 0.52 });
  const mouthMat = std('#ac6464', { roughness: 0.6 });
  const style = look.style;
  const isZhixia = style === 'zhixia';
  const isWanqing = style === 'wanqing';

  /* legs */
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.115, 0.8, 0); root.add(leg);
    const legColor = look.boyish && !isHero ? bottomMat : (isHero ? skin : (look.apron ? skin : bottomMat));
    mesh(leg, new THREE.CapsuleGeometry(0.083, 0.5, 5, 10), isHero ? (id === 'zhixia' && look.tights ? std('#f5e6da') : skin) : legColor, 0, -0.35, 0);
    const shoe = mesh(leg, GEO.sphere, shoeMat, 0, -0.69, 0.055, [0.115, 0.085, 0.18]);
    if (isWanqing) ell(leg, std('#fff3db', { roughness: 0.8 }), 0, -0.63, 0.055, 0.102, 0.045, 0.15); // little white socks
    legs.push(leg);
  }

  const upper = new THREE.Group(); root.add(upper);

  /* skirt or trousers */
  if (!look.boyish) {
    const skirtMat = isWanqing ? std('#ec8f78', { roughness: 0.84 }) : isZhixia ? std(palette.bottom, { roughness: 0.86 }) : bottomMat;
    mesh(upper, new THREE.CylinderGeometry(0.225, 0.39, 0.47, 22), skirtMat, 0, 0.87, 0);
    // soft pleat lines
    if (isZhixia || isWanqing) {
      for (let i = 0; i < 7; i++) {
        const a = (-0.75 + i * 0.25) * Math.PI; const px = Math.sin(a) * 0.32, pz = Math.cos(a) * 0.32;
        const pleat = mesh(upper, new THREE.BoxGeometry(0.012, 0.38, 0.01), std('#fff7ed', { roughness: 0.9, transparent: true, opacity: 0.18 }), px, 0.87, pz, null, [0, 0, Math.sin(a) * 0.12]);
      }
    }
    if (isWanqing) {
      // cream apron front
      mesh(upper, new THREE.CylinderGeometry(0.232, 0.32, 0.36, 18, 1, true, -0.92, 1.84), std('#fff1d6', { roughness: 0.86, side: THREE.DoubleSide }), 0, 0.94, 0.005);
      // scalloped cream hem
      mesh(upper, new THREE.TorusGeometry(0.322, 0.023, 6, 24, 1.84), std('#fff1d6', { roughness: 0.86 }), 0, 0.76, 0.015, [1, 1, 1], [Math.PI / 2, 0, -Math.PI / 2 + 0.92]);
    }
  }

  /* torso */
  mesh(upper, new THREE.CapsuleGeometry(0.2, 0.32, 6, 14), isZhixia ? topMat : blouseMat, 0, 1.23, 0);
  if (isZhixia) {
    // dusty-blue blazer lapels, cream blouse, bow and buttons
    mesh(upper, new THREE.BoxGeometry(0.245, 0.35, 0.05), blouseMat, 0, 1.25, 0.176);
    for (const side of [-1, 1]) {
      mesh(upper, new THREE.BoxGeometry(0.105, 0.29, 0.04), std(palette.topLight || palette.top, { roughness: 0.8 }), side * 0.105, 1.4, 0.195, null, [0, 0, side * -0.28]);
      ell(upper, std(palette.ribbon, { roughness: 0.86 }), side * 0.065, 1.43, 0.225, 0.075, 0.055, 0.034, [0, 0, side * -0.3]);
    }
    ell(upper, std(palette.ribbon, { roughness: 0.86 }), 0, 1.43, 0.237, 0.037, 0.037, 0.035);
    for (const yy of [1.17, 1.06]) ell(upper, std(palette.accessory, { roughness: 0.35, metalness: 0.25 }), 0.13, yy, 0.21, 0.025, 0.025, 0.016);
    // waistband & satchel
    mesh(upper, new THREE.CylinderGeometry(0.214, 0.225, 0.06, 20), std(palette.top, { roughness: 0.8 }), 0, 1.02, 0);
    const bagMat = std(palette.bag, { roughness: 0.73 });
    mesh(upper, new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), bagMat, 0.318, 0.82, 0.02, [1, 1, 0.62], [0.1, 0, -0.12]);
    mesh(upper, new THREE.BoxGeometry(0.225, 0.3, 0.105), bagMat, 0.36, 0.82, 0.02, null, [0, 0, -0.08]);
    mesh(upper, new THREE.BoxGeometry(0.24, 0.065, 0.12), std(palette.ribbon, { roughness: 0.8 }), 0.36, 0.94, 0.02, null, [0, 0, -0.08]);
    // diagonal strap
    mesh(upper, new THREE.BoxGeometry(0.055, 0.95, 0.035), bagMat, 0.06, 1.2, 0.192, null, [0.04, 0, -0.71]);
    mesh(upper, new THREE.BoxGeometry(0.05, 1.0, 0.04), bagMat, 0.0, 1.2, -0.185, null, [0, 0, 0.65]);
  } else if (isWanqing) {
    // apron bib + straps + waist tie + pocket
    mesh(upper, new THREE.BoxGeometry(0.27, 0.34, 0.05), std(palette.top, { roughness: 0.84 }), 0, 1.22, 0.177);
    for (const side of [-1, 1]) mesh(upper, new THREE.BoxGeometry(0.06, 0.25, 0.045), std(palette.top, { roughness: 0.84 }), side * 0.115, 1.43, 0.165, null, [0, 0, side * -0.12]);
    ell(upper, std(palette.top, { roughness: 0.84 }), 0, 1.355, 0.205, 0.038, 0.038, 0.028);
    mesh(upper, new THREE.BoxGeometry(0.145, 0.11, 0.025), std('#ffe1be', { roughness: 0.88 }), 0.05, 1.03, 0.182);
    // waist ribbon + bow at the back/side
    mesh(upper, new THREE.CylinderGeometry(0.215, 0.228, 0.07, 20), std(palette.ribbon, { roughness: 0.8 }), 0, 1.035, 0);
    for (const side of [-1, 1]) ell(upper, std(palette.ribbon, { roughness: 0.85 }), 0.2 + side * 0.08, 1.035, -0.14, 0.085, 0.06, 0.035, [0, 0.3, side * 0.5]);
    ell(upper, std(palette.ribbon, { roughness: 0.85 }), 0.2, 1.035, -0.14, 0.04, 0.04, 0.04);
    // tiny strawberries on the apron
    ell(upper, std('#f48d7c', { roughness: 0.75 }), -0.07, 1.25, 0.21, 0.028, 0.034, 0.018);
    ell(upper, std('#8bb67f', { roughness: 0.8 }), -0.07, 1.28, 0.214, 0.03, 0.015, 0.012);
  } else {
    // townsfolk details: simple collar, buttons, optional apron
    const bib = look.apron ? std(look.apron, { roughness: 0.86 }) : null;
    mesh(upper, new THREE.TorusGeometry(0.115, 0.025, 6, 16, Math.PI), std(palette.blouse || '#fff0dc', { roughness: 0.82 }), 0, 1.45, 0.155, [1, 0.75, 1], [Math.PI / 2, 0, 0]);
    if (bib) {
      mesh(upper, new THREE.BoxGeometry(0.29, 0.33, 0.05), bib, 0, 1.22, 0.176);
      for (const side of [-1, 1]) mesh(upper, new THREE.BoxGeometry(0.062, 0.26, 0.045), bib, side * 0.112, 1.43, 0.162, null, [0, 0, side * -0.12]);
    } else {
      for (const yy of [1.22, 1.11]) ell(upper, std(palette.ribbon || palette.accessory, { roughness: 0.45, metalness: 0.15 }), 0.11, yy, 0.195, 0.022, 0.022, 0.015);
    }
    if (look.boyish) mesh(upper, new THREE.CylinderGeometry(0.22, 0.225, 0.06, 20), std(palette.bottom, { roughness: 0.85 }), 0, 1.01, 0);
  }

  /* arms */
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.255, 1.42, 0); upper.add(arm);
    const sleeveMat = isZhixia ? topMat : (isWanqing ? std(palette.top, { roughness: 0.85 }) : std(palette.top, { roughness: 0.84 }));
    mesh(arm, new THREE.CapsuleGeometry(0.068, 0.4, 5, 10), isZhixia ? topMat : skin, 0, -0.26, 0);
    // puffed sleeve / cuff at the shoulder
    ell(arm, sleeveMat, 0, 0.005, 0, 0.11, 0.115, 0.11);
    if (isZhixia) ell(arm, blouseMat, 0, -0.485, 0, 0.075, 0.036, 0.075);
    if (look.apron && !isHero) ell(arm, sleeveMat, 0, 0.0, 0, 0.115, 0.115, 0.11);
    ell(arm, skin, 0, -0.555, 0, 0.077, 0.082, 0.077);
    arms.push(arm);
  }

  /* neck & head */
  mesh(upper, new THREE.CylinderGeometry(0.075, 0.085, 0.15, 14), skinShade, 0, 1.535, 0);
  const head = new THREE.Group(); head.position.set(0, 1.62, 0); upper.add(head);
  ell(head, skin, 0, 0.14, 0, 0.29, 0.31, 0.285);
  // ears
  for (const side of [-1, 1]) ell(head, skin, side * 0.286, 0.13, 0.0, 0.045, 0.07, 0.05);
  // soft face shading: cheeks and nose
  for (const side of [-1, 1]) {
    ell(head, pinkMat, side * 0.175, 0.055, 0.235, 0.072, 0.045, 0.012, [0, side * 0.38, 0]);
  }
  ell(head, skinShade, 0, 0.085, 0.276, 0.023, 0.031, 0.02);
  // eyes with glossy highlights
  const eyes = [];
  for (const side of [-1, 0, 1].filter((x) => x !== 0)) {
    const eye = new THREE.Group(); eye.position.set(side * 0.108, 0.15, 0.248); head.add(eye);
    ell(eye, eyeMat, 0, 0, 0.012, 0.042, 0.06, 0.022);
    ell(eye, whiteMat, -side * 0.012, 0.02, 0.03, 0.015, 0.021, 0.012);
    ell(eye, whiteMat, side * 0.014, -0.014, 0.032, 0.007, 0.01, 0.007);
    // eyelashes / upper lid
    mesh(eye, new THREE.TorusGeometry(0.045, 0.008, 5, 12, Math.PI), std(palette.hair, { roughness: 0.5 }), 0, 0.027, 0.026, [1.0, 0.7, 1.0], [0, 0, Math.PI * 0.04]);
    eyes.push(eye);
  }
  // eyebrows
  const brows = [];
  for (const side of [-1, 1]) {
    const brow = mesh(head, new THREE.CapsuleGeometry(0.009, 0.062, 3, 6), browMat, side * 0.11, 0.248, 0.252, null, [0, 0, Math.PI / 2 + side * 0.12]);
    brow.castShadow = false; brows.push(brow);
  }
  // mouth
  const mouth = mesh(head, new THREE.TorusGeometry(0.042, 0.011, 6, 16, Math.PI), mouthMat, 0, 0.045, 0.262, [1, 0.72, 1], [0, 0, Math.PI]);
  mouth.castShadow = false;

  /* hair */
  const hairBack = new THREE.Group(); head.add(hairBack);
  if (look.hair === 'ponytail') {
    // cap at back and generous side pieces
    ell(hairBack, hairMat, 0, 0.21, -0.06, 0.32, 0.32, 0.3);
    ell(hairBack, hairMat, 0, 0.02, -0.17, 0.265, 0.24, 0.15);
    for (const side of [-1, 1]) {
      ell(hairBack, hairMat, side * 0.25, 0.14, 0.06, 0.092, 0.245, 0.155);
      ell(hairBack, hairLightMat, side * 0.24, 0.24, 0.075, 0.075, 0.13, 0.145);
    }
  } else if (look.hair === 'bun') {
    ell(hairBack, hairMat, 0, 0.21, -0.06, 0.32, 0.31, 0.3);
    ell(hairBack, hairMat, 0, 0.07, -0.16, 0.285, 0.24, 0.16);
    ell(hairBack, hairMat, 0, 0.49, -0.07, 0.17, 0.16, 0.16);
    ell(hairBack, hairLightMat, 0, 0.375, -0.05, 0.205, 0.09, 0.19);
  } else if (look.hair === 'short') {
    ell(hairBack, hairMat, 0, 0.22, -0.045, 0.315, 0.30, 0.30);
    ell(hairBack, hairMat, 0, 0.08, -0.14, 0.275, 0.2, 0.155);
  } else { // bob (Zhixia, Xiaoman, Qiaoqiao)
    ell(hairBack, hairMat, 0, 0.21, -0.05, 0.325, 0.325, 0.31);
    ell(hairBack, hairMat, 0, 0.045, -0.155, 0.295, 0.265, 0.155);
    for (const side of [-1, 1]) {
      ell(hairBack, hairMat, side * 0.26, 0.065, 0.005, 0.11, 0.245, 0.18);
      ell(hairBack, hairLightMat, side * 0.25, 0.13, 0.085, 0.07, 0.165, 0.09);
    }
  }
  // fringe / bangs
  if (look.hair === 'ponytail') {
    ell(hairBack, hairMat, -0.13, 0.325, 0.205, 0.155, 0.105, 0.09, [0, 0, -0.26]);
    ell(hairBack, hairMat, 0.07, 0.345, 0.225, 0.145, 0.105, 0.09, [0, 0, 0.24]);
    ell(hairBack, hairMat, 0.215, 0.275, 0.155, 0.085, 0.17, 0.085, [0, 0, 0.38]);
    ell(hairBack, hairLightMat, 0.05, 0.385, 0.21, 0.11, 0.035, 0.055, [0, 0, 0.1]);
  } else if (look.hair === 'bun') {
    ell(hairBack, hairMat, -0.15, 0.315, 0.20, 0.165, 0.095, 0.085, [0, 0, -0.28]);
    ell(hairBack, hairMat, 0.08, 0.345, 0.215, 0.17, 0.09, 0.085, [0, 0, 0.18]);
    ell(hairBack, hairMat, 0.23, 0.26, 0.135, 0.075, 0.18, 0.08, [0, 0, 0.3]);
  } else if (look.hair === 'short') {
    ell(hairBack, hairMat, -0.12, 0.335, 0.205, 0.16, 0.095, 0.08, [0, 0, -0.24]);
    ell(hairBack, hairMat, 0.09, 0.355, 0.21, 0.15, 0.085, 0.085, [0, 0, 0.18]);
    ell(hairBack, hairLightMat, 0.02, 0.32, 0.205, 0.155, 0.04, 0.065);
  } else {
    ell(hairBack, hairMat, -0.105, 0.33, 0.205, 0.155, 0.09, 0.085, [0, 0, -0.2]);
    ell(hairBack, hairMat, 0.085, 0.34, 0.22, 0.15, 0.085, 0.085, [0, 0, 0.2]);
    ell(hairBack, hairMat, 0.225, 0.255, 0.135, 0.085, 0.17, 0.085, [0, 0, 0.32]);
    ell(hairBack, hairLightMat, 0.02, 0.385, 0.19, 0.135, 0.032, 0.06, [0, 0, 0.06]);
  }

  // Ponytail (Wanqing) — dynamic group
  let ponytail = null;
  if (look.hair === 'ponytail') {
    ponytail = new THREE.Group(); ponytail.position.set(0, 0.27, -0.24); head.add(ponytail);
    ell(ponytail, hairMat, 0, -0.06, -0.10, 0.16, 0.22, 0.13, [0.38, 0, 0]);
    ell(ponytail, hairMat, 0.01, -0.27, -0.18, 0.14, 0.23, 0.115, [0.28, 0, 0.08]);
    ell(ponytail, hairMat, 0.02, -0.49, -0.22, 0.115, 0.22, 0.095, [0.15, 0, 0.06]);
    ell(ponytail, hairLightMat, 0.015, -0.22, -0.235, 0.055, 0.3, 0.035, [0.25, 0, 0.1]);
    // scrunchie
    ell(head, std(palette.ribbon, { roughness: 0.8 }), 0, 0.31, -0.25, 0.135, 0.09, 0.115);
    ell(head, std(palette.ribbon, { roughness: 0.8 }), 0, 0.35, -0.25, 0.085, 0.06, 0.08);
  }

  // flower hair pin for Wanqing
  if (look.flowerPin) {
    const pin = new THREE.Group(); pin.position.set(-0.225, 0.285, 0.185); pin.rotation.z = -0.28; head.add(pin);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ell(pin, std(i % 2 ? '#ffe199' : '#ffd27c', { roughness: 0.72 }), Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0, 0.06, 0.043, 0.025, [0, 0, a]); }
    ell(pin, std('#fff6dd', { roughness: 0.7 }), 0, 0, 0.025, 0.032, 0.032, 0.025);
    ell(head, std('#7eaf7c', { roughness: 0.84 }), -0.155, 0.315, 0.175, 0.075, 0.04, 0.03, [0, 0, -0.6]);
  }

  // glasses for Zhixia, Qiaoqiao and Chenbo
  let glasses = null;
  if (look.glasses) {
    glasses = new THREE.Group(); head.add(glasses);
    const gm = std(id === 'zhixia' ? '#c49a67' : '#80685a', { roughness: 0.35, metalness: 0.45 });
    for (const side of [-1, 1]) {
      const ring = mesh(glasses, new THREE.TorusGeometry(0.064, 0.008, 6, 20), gm, side * 0.108, 0.15, 0.278);
      ring.castShadow = false;
      mesh(glasses, new THREE.CylinderGeometry(0.007, 0.007, 0.075, 6), gm, side * 0.178, 0.155, 0.263, null, [0, 0, Math.PI / 2 - 0.25]).castShadow = false;
    }
    mesh(glasses, new THREE.CapsuleGeometry(0.007, 0.055, 3, 5), gm, 0, 0.158, 0.281, null, [0, 0, Math.PI / 2]).castShadow = false;
  }

  // hats
  if (look.hat === 'sunhat') {
    const hat = new THREE.Group(); hat.position.set(0, 0.41, 0); hat.rotation.x = -0.06; head.add(hat);
    mesh(hat, new THREE.CylinderGeometry(0.49, 0.5, 0.036, 30), std('#f2d18b', { roughness: 0.92 }), 0, 0, 0);
    mesh(hat, new THREE.CylinderGeometry(0.22, 0.265, 0.2, 22), std('#f5dc9c', { roughness: 0.92 }), 0, 0.11, 0);
    mesh(hat, new THREE.TorusGeometry(0.25, 0.032, 7, 24), std(palette.ribbon, { roughness: 0.85 }), 0, 0.055, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0.28, 0.04, 0.04, 0.085, 0.07, 0.025, [0, 0.6, 0.3]);
  } else if (look.hat === 'cap') {
    const hat = new THREE.Group(); hat.position.set(0, 0.405, 0); hat.rotation.x = -0.05; head.add(hat);
    ell(hat, std(palette.top, { roughness: 0.82 }), 0, 0, -0.02, 0.305, 0.16, 0.29);
    ell(hat, std(palette.top, { roughness: 0.82 }), 0, -0.025, 0.255, 0.235, 0.045, 0.21);
    ell(hat, std(palette.topLight || palette.top, { roughness: 0.82 }), 0, 0.12, 0.04, 0.12, 0.035, 0.16);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0, 0.121, 0.04, 0.048, 0.027, 0.05);
  } else if (look.hat === 'beret') {
    const hat = new THREE.Group(); hat.position.set(0, 0.39, -0.015); hat.rotation.z = -0.1; hat.rotation.x = -0.05; head.add(hat);
    ell(hat, std(palette.top, { roughness: 0.86 }), 0, 0.02, -0.02, 0.33, 0.125, 0.29);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0, 0.0, -0.012, 0.28, 0.03, 0.25);
    mesh(hat, new THREE.CapsuleGeometry(0.014, 0.055, 3, 5), std(palette.top, { roughness: 0.86 }), 0, 0.145, 0.02);
  }

  // Grandpa Chen's beard and moustache
  if (look.beard) {
    ell(head, std(palette.hairLight, { roughness: 0.9 }), 0, -0.005, 0.19, 0.155, 0.105, 0.075);
    ell(head, std(palette.hairLight, { roughness: 0.9 }), 0, 0.062, 0.26, 0.075, 0.028, 0.025);
    for (const side of [-1, 1]) ell(head, std(palette.hairLight, { roughness: 0.9 }), side * 0.075, 0.065, 0.262, 0.065, 0.023, 0.022, [0, 0, side * 0.25]);
  }

  // Camera for the seaside photographer
  let cameraProp = null;
  if (look.camera) {
    cameraProp = new THREE.Group(); cameraProp.position.set(-0.03, 1.17, 0.235); cameraProp.rotation.x = -0.12; upper.add(cameraProp);
    mesh(cameraProp, new THREE.BoxGeometry(0.26, 0.18, 0.12), std(palette.bag, { roughness: 0.55 }), 0, 0, 0);
    mesh(cameraProp, new THREE.CylinderGeometry(0.075, 0.085, 0.13, 18), std('#323c4b', { roughness: 0.38, metalness: 0.35 }), 0.02, -0.005, 0.1, null, [Math.PI / 2, 0, 0]);
    mesh(cameraProp, new THREE.CylinderGeometry(0.047, 0.047, 0.13, 18), std('#7c9eb2', { roughness: 0.15, metalness: 0.4 }), 0.02, -0.005, 0.122, null, [Math.PI / 2, 0, 0]);
    mesh(cameraProp, new THREE.BoxGeometry(0.06, 0.045, 0.03), std('#f6d687', { roughness: 0.55 }), -0.08, 0.105, 0.01);
    // strap looping around neck
    const strapCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.14, 1.39, 0.12), new THREE.Vector3(-0.27, 1.28, 0.21), new THREE.Vector3(-0.17, 1.12, 0.28), new THREE.Vector3(-0.1, 1.17, 0.27)]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.018, 5, false), std(palette.bag, { roughness: 0.72 })); strap.castShadow = false; upper.add(strap);
  }
  // Tote bag for Qiaoqiao
  if (look.bag === 'tote') {
    const bm = std(palette.bag, { roughness: 0.8 });
    mesh(upper, new THREE.BoxGeometry(0.25, 0.3, 0.12), bm, -0.36, 0.82, 0.0, null, [0, 0, 0.08]);
    mesh(upper, new THREE.TorusGeometry(0.13, 0.018, 6, 20, Math.PI), bm, -0.36, 0.99, 0.0, null, [0, Math.PI / 2, 0]);
  }
  // round glasses and blush for topiary Linshen are already generic

  // silhouette props to tell their stories
  let prop = null;
  if (id === 'xiaoman') {
    prop = new THREE.Group(); prop.position.set(0.34, 1.28, 0.08); upper.add(prop);
    mesh(prop, new THREE.CylinderGeometry(0.013, 0.016, 0.72, 8), std('#c09a64', { roughness: 0.7 }), 0, 0.2, 0);
    const pinwheel = new THREE.Group(); pinwheel.position.set(0, 0.59, 0); pinwheel.rotation.x = 0.08; prop.add(pinwheel);
    const cols = ['#f09b82', '#f7d27c', '#8bc2b7', '#f7b6c5'];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.ConeGeometry(0.13, 0.34, 3, 1); geo.rotateX(Math.PI / 2);
      const blade = mesh(pinwheel, geo, std(cols[i], { roughness: 0.82, side: THREE.DoubleSide }), 0, 0, 0);
      blade.rotation.z = i * Math.PI / 2; blade.position.set(Math.sin(i * Math.PI / 2) * 0.15, Math.sin(i * Math.PI / 2 + Math.PI) * -0.08, 0);
    }
    ell(pinwheel, std('#fff4d9', { roughness: 0.7 }), 0, 0, 0.05, 0.055, 0.055, 0.04);
    prop.userData.wheel = pinwheel;
  }
  if (id === 'azhan') {
    // small tripod and camera bag on the sand beside him
    prop = new THREE.Group(); prop.position.set(-0.52, 0.08, -0.02); upper.add(prop);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const leg = mesh(prop, new THREE.CylinderGeometry(0.015, 0.02, 0.6, 6), std('#6f5948', { roughness: 0.7 }), Math.cos(a) * 0.09, 0.28, Math.sin(a) * 0.09); leg.rotation.z = Math.cos(a) * 0.27; leg.rotation.x = -Math.sin(a) * 0.27; }
    mesh(prop, new THREE.BoxGeometry(0.18, 0.12, 0.12), std('#484e60', { roughness: 0.5 }), 0, 0.6, 0);
    mesh(prop, new THREE.CylinderGeometry(0.045, 0.05, 0.12, 14), std('#2f3a47', { roughness: 0.35 }), 0.04, 0.6, 0.11, null, [Math.PI / 2, 0, 0]);
  }

  const rig = {
    id, root, upper, head, legs, arms, eyes, brows, mouth, ponytail, glasses, hairBack, prop, look, style, phase: id.length * 1.37,
    _motion: 0, _walk: 0, _baseMouthY: mouth.position.y,
  };
  root.userData.rig = rig;
  return rig;
}

/** Smooth, lively and sometimes sleepy body language. */
export function updateHumanRig(rig, { elapsed, dt = 0.016, move = 0, energy = 1, walkSpeed = 0 }) {
  const id = rig.id;
  const isZhixia = id === 'zhixia';
  const isWanqing = id === 'wanqing';
  const isNpc = !isZhixia && !isWanqing;
  rig._motion += (Math.min(1, move) - rig._motion) * Math.min(1, dt * 10);
  const motion = rig._motion;
  rig._walk += dt * motion * (5.8 + walkSpeed * 0.45);
  const w = rig._walk * 1.85;
  const phase = rig.phase;
  const tired = isZhixia ? THREE.MathUtils.clamp(0.24 + (0.86 - Math.max(0, energy)) * 1.35, 0.2, 1.0) : 0;
  const lively = isWanqing ? 1 : isNpc ? (rig.look.child ? 0.95 : 0.25) : 0;

  const swing = Math.sin(w) * (isWanqing ? 0.62 : 0.48) * motion;
  rig.legs[0].rotation.x = swing;
  rig.legs[1].rotation.x = -swing;
  rig.arms[0].rotation.x = -swing * 0.74;
  rig.arms[1].rotation.x = swing * 0.74;
  rig.arms[0].rotation.z = 0.1 + lively * 0.07 - motion * 0.03;
  rig.arms[1].rotation.z = -(0.1 + lively * 0.07 - motion * 0.03);

  const breathe = Math.sin(elapsed * 1.55 + phase) * 0.009;
  const bounceIdle = isWanqing ? Math.abs(Math.sin(elapsed * 2.05 + phase)) * 0.03 : (rig.look.child ? Math.abs(Math.sin(elapsed * 2.4 + phase)) * 0.022 : 0);
  const bounceWalk = Math.abs(Math.sin(w)) * (isWanqing ? 0.06 : 0.038) * motion;
  rig.upper.position.y = breathe + bounceIdle * (1 - motion) + bounceWalk;
  rig.upper.rotation.x = 0.025 * motion + tired * 0.105 + (isZhixia ? 0.02 : 0) - lively * 0.018;
  rig.upper.rotation.z = Math.sin(w) * 0.022 * motion + (isWanqing ? Math.sin(elapsed * 1.4 + phase) * 0.016 : 0);
  rig.head.rotation.x = -0.025 + tired * 0.095 + Math.sin(elapsed * 1.15 + phase) * 0.012;
  rig.head.rotation.z = isWanqing ? Math.sin(elapsed * 1.48 + phase) * 0.04 : Math.sin(elapsed * 0.8 + phase) * 0.014;
  rig.head.rotation.y = isWanqing ? Math.sin(elapsed * 0.85 + phase) * 0.045 : Math.sin(elapsed * 0.56 + phase) * 0.018;
  if (rig.ponytail) {
    rig.ponytail.rotation.x = 0.2 + Math.sin(elapsed * 2.1 + phase) * 0.075 + motion * 0.18 + Math.sin(w * 2) * 0.06 * motion;
    rig.ponytail.rotation.z = Math.sin(elapsed * 2.65 + phase) * 0.075 + Math.sin(w) * 0.08 * motion;
  }
  if (rig.hairBack) rig.hairBack.rotation.z = (isWanqing ? Math.sin(elapsed * 1.48 + phase) * 0.021 : 0) + Math.sin(w) * 0.008 * motion;
  // sleepy / smiling eyes
  const blinkCycle = (elapsed * 0.19 + phase * 0.173) % 1;
  const blink = blinkCycle > 0.965 ? 0.13 : 1;
  const eyeOpen = isZhixia ? 1 - tired * 0.34 : 1;
  for (const eye of rig.eyes) eye.scale.y = Math.max(0.13, eyeOpen * blink) * (isWanqing ? 1.04 : 1);
  for (let i = 0; i < rig.brows.length; i++) {
    const side = i === 0 ? -1 : 1;
    rig.brows[i].rotation.z = Math.PI / 2 + side * (0.1 + (isZhixia ? tired * 0.12 : 0));
    rig.brows[i].position.y = 0.248 - (isZhixia ? tired * 0.01 : 0);
  }
  rig.mouth.scale.x = (isWanqing ? 1.18 : isZhixia ? 0.94 - tired * 0.12 : 0.95);
  rig.mouth.scale.y = 0.72 + (isWanqing ? 0.1 : 0);
  rig.mouth.position.y = rig._baseMouthY - (isZhixia ? tired * 0.007 : 0);
  // a little pinwheel spins at the park
  if (rig.prop && rig.prop.userData.wheel) rig.prop.userData.wheel.rotation.z += dt * 0.55;
}

export function createNPC(id) {
  const rig = createHuman(id);
  // give each NPC their own gentle energy level
  rig._npcEnergy = { xiaoman: 1, chenbo: 0.5, linshen: 0.95, aze: 0.9, qiaoqiao: 0.8, azhan: 0.55 }[id] ?? 0.7;
  return rig;
}

export function createCompanion(id) {
  return createHuman(id);
}

/** Floating name card above a character. */
export function createNameTag(text, options = {}) {
  const { accent = '#ffe0a0', heart = false } = options;
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 140;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 140);
  const pad = 16, pillH = 98, pillY = 20, w = 512 - pad * 2;
  ctx.fillStyle = 'rgba(38,51,63,0.68)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(pad, pillY, w, pillH, 49) : ctx.rect(pad, pillY, w, pillH); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,228,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(pad + 5, pillY + 5, w - 10, pillH - 10, 44) : ctx.rect(pad + 5, pillY + 5, w - 10, pillH - 10); ctx.stroke();
  // accent dot or tiny heart
  ctx.fillStyle = accent;
  if (heart) {
    ctx.save(); ctx.translate(72, 69); ctx.scale(0.55, 0.55); ctx.beginPath(); ctx.moveTo(0, 35); ctx.bezierCurveTo(-60, -15, -20, -58, 0, -25); ctx.bezierCurveTo(20, -58, 60, -15, 0, 35); ctx.fill(); ctx.restore();
  } else { ctx.beginPath(); ctx.arc(70, 69, 13, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#fff7e9'; ctx.font = '700 60px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 268, 72);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true, toneMapped: false });
  const sprite = new THREE.Sprite(mat); sprite.scale.set(1.95, 0.53, 1); sprite.renderOrder = 30;
  return sprite;
}

export function attachNameTag(rig, text, options = {}) {
  const sprite = createNameTag(text, options);
  const scale = rig.root.scale.x || 1;
  sprite.position.set(0, 2.2 / scale, 0);
  sprite.scale.set(1.9 / scale, 0.52 / scale, 1);
  rig.root.add(sprite); rig.nameTag = sprite; return sprite;
}
