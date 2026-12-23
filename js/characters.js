// 3D heroines and townsfolk. Soft low-poly picture-book look, upgraded proportions and detail.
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
  box: new THREE.BoxGeometry(1, 1, 1),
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

function box(parent, mat, x, y, z, sx, sy, sz, rot) {
  return mesh(parent, GEO.box, mat, x, y, z, [sx, sy, sz], rot);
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

  /* materials — softer skin, gentle hair sheen */
  const skin = std(palette.skin, { roughness: 0.62 });
  const skinShade = std(palette.skinShade || palette.skin, { roughness: 0.7 });
  const hairMat = std(palette.hair, { roughness: 0.5 });
  const hairLightMat = std(palette.hairLight || palette.hair, { roughness: 0.42 });
  const topMat = std(palette.top, { roughness: 0.8 });
  const blouseMat = std(palette.blouse || '#fff2e1', { roughness: 0.84 });
  const bottomMat = std(palette.bottom, { roughness: 0.86 });
  const shoeMat = std(palette.shoes || '#493e59', { roughness: 0.55 });
  const eyeMat = std('#352d3d', { roughness: 0.25 });
  const irisMat = std(palette.hair, { roughness: 0.3 });
  const whiteMat = std('#fffaf2', { roughness: 0.3 });
  const browMat = std(palette.hair, { roughness: 0.6 });
  const pinkMat = std('#f0a69c', { roughness: 0.8, transparent: true, opacity: 0.46 });
  const mouthMat = std('#a85f63', { roughness: 0.55 });
  const style = look.style;
  const isZhixia = style === 'zhixia';
  const isWanqing = style === 'wanqing';

  /* ── legs: thigh, shin, shoe with sole ─────────────────────────── */
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.105, 0.86, 0); root.add(leg);
    const legIsSkin = isHero ? (id === 'zhixia' && look.tights ? false : true) : (look.boyish ? false : (look.apron ? true : false));
    const legMat = legIsSkin ? skin : bottomMat;
    mesh(leg, new THREE.CapsuleGeometry(0.075, 0.28, 5, 10), legMat, 0, -0.17, 0); // thigh
    mesh(leg, new THREE.CapsuleGeometry(0.058, 0.28, 5, 10), legMat, 0, -0.46, 0); // shin
    if (isWanqing) ell(leg, std('#fff3db', { roughness: 0.8 }), 0, -0.6, 0.04, 0.07, 0.05, 0.09); // white sock
    // shoe: sole + toe
    box(leg, shoeMat, 0, -0.715, 0.04, 0.13, 0.05, 0.21);
    ell(leg, shoeMat, 0, -0.68, 0.085, 0.075, 0.06, 0.105);
    legs.push(leg);
  }

  const upper = new THREE.Group(); root.add(upper);

  /* ── skirt / trousers ─────────────────────────────────────────── */
  if (!look.boyish) {
    const skirtMat = isWanqing ? std('#ec8f78', { roughness: 0.84 }) : isZhixia ? std(palette.bottom, { roughness: 0.86 }) : bottomMat;
    mesh(upper, new THREE.CylinderGeometry(0.21, 0.35, 0.42, 22), skirtMat, 0, 0.92, 0);
    // hem trim
    mesh(upper, new THREE.TorusGeometry(0.335, 0.018, 6, 26), std(palette.ribbon || '#fff7ed', { roughness: 0.85, transparent: true, opacity: 0.7 }), 0, 0.72, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
    if (isZhixia || isWanqing) {
      for (let i = 0; i < 7; i++) {
        const a = (-0.75 + i * 0.25) * Math.PI; const px = Math.sin(a) * 0.29, pz = Math.cos(a) * 0.29;
        box(upper, std('#fff7ed', { roughness: 0.9, transparent: true, opacity: 0.16 }), px, 0.92, pz, 0.012, 0.34, 0.01, [0, 0, Math.sin(a) * 0.1]);
      }
    }
    if (isWanqing) {
      mesh(upper, new THREE.CylinderGeometry(0.215, 0.3, 0.34, 18, 1, true, -0.92, 1.84), std('#fff1d6', { roughness: 0.86, side: THREE.DoubleSide }), 0, 0.96, 0.005);
      mesh(upper, new THREE.TorusGeometry(0.30, 0.02, 6, 24, 1.84), std('#fff1d6', { roughness: 0.86 }), 0, 0.77, 0.015, [1, 1, 1], [Math.PI / 2, 0, -Math.PI / 2 + 0.92]);
    }
  } else {
    // trousers
    mesh(upper, new THREE.CylinderGeometry(0.2, 0.22, 0.22, 18), bottomMat, 0, 0.98, 0);
  }

  /* ── torso: slim capsule with shoulder line ─────────────────────── */
  mesh(upper, new THREE.CapsuleGeometry(0.17, 0.3, 6, 14), isZhixia ? topMat : blouseMat, 0, 1.22, 0);
  for (const side of [-1, 1]) ell(upper, isZhixia ? topMat : blouseMat, side * 0.155, 1.36, 0, 0.085, 0.075, 0.09);

  if (isZhixia) {
    // blazer: blouse V panel, lapels, bow, buttons, belt, satchel
    box(upper, blouseMat, 0, 1.24, 0.16, 0.2, 0.32, 0.05);
    for (const side of [-1, 1]) {
      box(upper, std(palette.topLight || palette.top, { roughness: 0.8 }), side * 0.095, 1.39, 0.185, 0.1, 0.26, 0.04, [0, 0, side * -0.28]);
      ell(upper, std(palette.ribbon, { roughness: 0.86 }), side * 0.06, 1.42, 0.215, 0.07, 0.05, 0.03, [0, 0, side * -0.3]);
    }
    ell(upper, std(palette.ribbon, { roughness: 0.86 }), 0, 1.42, 0.225, 0.035, 0.035, 0.032);
    for (const yy of [1.16, 1.06]) ell(upper, std(palette.accessory, { roughness: 0.35, metalness: 0.25 }), 0.12, yy, 0.195, 0.023, 0.023, 0.015);
    mesh(upper, new THREE.CylinderGeometry(0.195, 0.21, 0.06, 20), std(palette.top, { roughness: 0.8 }), 0, 1.0, 0); // belt
    const bagMat = std(palette.bag, { roughness: 0.73 });
    mesh(upper, new THREE.CapsuleGeometry(0.065, 0.4, 4, 8), bagMat, 0.3, 0.8, 0.02, [1, 1, 0.62], [0.1, 0, -0.12]);
    box(upper, bagMat, 0.35, 0.8, 0.02, 0.21, 0.28, 0.1);
    box(upper, std(palette.ribbon, { roughness: 0.8 }), 0.35, 0.91, 0.02, 0.22, 0.06, 0.11);
    box(upper, bagMat, 0.06, 1.2, 0.183, 0.03, 0.9, 0.02, [0.04, 0, -0.71]); // slim diagonal strap
    box(upper, bagMat, 0, 1.2, -0.175, 0.028, 0.94, 0.022, [0, 0, 0.65]);
  } else if (isWanqing) {
    // apron bib, straps, waist tie, pocket, strawberry pin
    box(upper, std(palette.top, { roughness: 0.84 }), 0, 1.22, 0.16, 0.25, 0.32, 0.05);
    for (const side of [-1, 1]) box(upper, std(palette.top, { roughness: 0.84 }), side * 0.105, 1.42, 0.15, 0.055, 0.24, 0.04, [0, 0, side * -0.12]);
    ell(upper, std(palette.top, { roughness: 0.84 }), 0, 1.345, 0.19, 0.036, 0.036, 0.026);
    box(upper, std('#ffe1be', { roughness: 0.88 }), 0.04, 1.02, 0.17, 0.135, 0.1, 0.022);
    mesh(upper, new THREE.CylinderGeometry(0.195, 0.21, 0.06, 20), std(palette.ribbon, { roughness: 0.8 }), 0, 1.02, 0);
    for (const side of [-1, 1]) ell(upper, std(palette.ribbon, { roughness: 0.85 }), 0.19 + side * 0.075, 1.02, -0.13, 0.08, 0.055, 0.032, [0, 0.3, side * 0.5]);
    ell(upper, std(palette.ribbon, { roughness: 0.85 }), 0.19, 1.02, -0.13, 0.038, 0.038, 0.038);
    ell(upper, std('#f48d7c', { roughness: 0.75 }), -0.07, 1.24, 0.195, 0.026, 0.032, 0.016);
    ell(upper, std('#8bb67f', { roughness: 0.8 }), -0.07, 1.27, 0.198, 0.028, 0.014, 0.011);
  } else {
    const bib = look.apron ? std(look.apron, { roughness: 0.86 }) : null;
    mesh(upper, new THREE.TorusGeometry(0.11, 0.022, 6, 16, Math.PI), std(palette.blouse || '#fff0dc', { roughness: 0.82 }), 0, 1.44, 0.145, [1, 0.75, 1], [Math.PI / 2, 0, 0]);
    if (bib) {
      box(upper, bib, 0, 1.22, 0.165, 0.27, 0.32, 0.045);
      for (const side of [-1, 1]) box(upper, bib, side * 0.105, 1.42, 0.15, 0.055, 0.24, 0.04, [0, 0, side * -0.12]);
    } else {
      for (const yy of [1.22, 1.11]) ell(upper, std(palette.ribbon || palette.accessory, { roughness: 0.45, metalness: 0.15 }), 0.1, yy, 0.185, 0.02, 0.02, 0.014);
    }
    if (look.boyish) mesh(upper, new THREE.CylinderGeometry(0.19, 0.2, 0.06, 20), std(palette.bottom, { roughness: 0.85 }), 0, 1.0, 0);
  }

  /* ── arms: shoulder puff, upper arm, forearm, hand ──────────────── */
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.23, 1.36, 0); upper.add(arm);
    const sleeveMat = isZhixia ? topMat : std(palette.top, { roughness: 0.85 });
    ell(arm, sleeveMat, 0, 0.01, 0, 0.1, 0.105, 0.1); // shoulder puff
    mesh(arm, new THREE.CapsuleGeometry(0.06, 0.26, 5, 10), isZhixia ? topMat : sleeveMat, 0, -0.2, 0);
    mesh(arm, new THREE.CapsuleGeometry(0.05, 0.24, 5, 10), isZhixia ? blouseMat : skin, 0, -0.42, 0);
    ell(arm, skin, 0, -0.55, 0, 0.065, 0.075, 0.065); // hand
    arms.push(arm);
  }

  /* ── neck & head ───────────────────────────────────────────────── */
  mesh(upper, new THREE.CylinderGeometry(0.07, 0.08, 0.13, 14), skinShade, 0, 1.47, 0);
  const head = new THREE.Group(); head.position.set(0, 1.56, 0); upper.add(head);
  ell(head, skin, 0, 0.13, 0, 0.24, 0.26, 0.235);
  for (const side of [-1, 1]) ell(head, skin, side * 0.235, 0.12, 0.0, 0.04, 0.065, 0.045);

  /* cheeks, nose */
  for (const side of [-1, 1]) {
    ell(head, pinkMat, side * 0.155, 0.04, 0.2, 0.06, 0.038, 0.012, [0, side * 0.38, 0]);
  }
  ell(head, skinShade, 0, 0.075, 0.235, 0.021, 0.028, 0.018);

  /* ── eyes: sclera, iris, pupil, highlights, upper lash ──────────── */
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(side * 0.095, 0.12, 0.21); head.add(eye);
    ell(eye, whiteMat, 0, 0, 0.005, 0.05, 0.062, 0.018);
    ell(eye, irisMat, 0, 0, 0.016, 0.03, 0.036, 0.012);
    ell(eye, eyeMat, 0, 0, 0.024, 0.013, 0.017, 0.008);
    ell(eye, whiteMat, -side * 0.013, 0.018, 0.028, 0.012, 0.015, 0.008);
    ell(eye, whiteMat, side * 0.013, -0.012, 0.029, 0.006, 0.008, 0.006);
    mesh(eye, new THREE.TorusGeometry(0.044, 0.007, 5, 12, Math.PI), std(palette.hair, { roughness: 0.5 }), 0, 0.026, 0.02, [1.0, 0.7, 1.0], [0, 0, Math.PI * 0.04]);
    eyes.push(eye);
  }
  if (look.freckles) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) ell(head, skinShade, side * (0.13 + i * 0.025), 0.055 - (i % 2) * 0.02, 0.218, 0.007, 0.006, 0.004);
    }
  }

  /* brows */
  const brows = [];
  for (const side of [-1, 1]) {
    const brow = mesh(head, new THREE.CapsuleGeometry(0.008, 0.058, 3, 6), browMat, side * 0.098, 0.22, 0.215, null, [0, 0, Math.PI / 2 + side * 0.12]);
    brow.castShadow = false; brows.push(brow);
  }
  /* mouth: lip arc + lower lip */
  const mouth = mesh(head, new THREE.TorusGeometry(0.038, 0.01, 6, 16, Math.PI), mouthMat, 0, 0.02, 0.225, [1, 0.7, 1], [0, 0, Math.PI]);
  mouth.castShadow = false;
  ell(head, std('#c9787c', { roughness: 0.6 }), 0, -0.005, 0.222, 0.026, 0.01, 0.008);

  /* ── hair: layered cap, side locks, fringe ───────────────────────── */
  const hairBack = new THREE.Group(); head.add(hairBack);
  if (look.hair === 'ponytail') {
    ell(hairBack, hairMat, 0, 0.16, -0.055, 0.255, 0.26, 0.24);
    ell(hairBack, hairMat, 0, 0.0, -0.15, 0.22, 0.2, 0.13);
    for (const side of [-1, 1]) {
      ell(hairBack, hairMat, side * 0.205, 0.05, 0.04, 0.078, 0.2, 0.12);
      ell(hairBack, hairLightMat, side * 0.195, 0.15, 0.06, 0.06, 0.11, 0.11);
    }
  } else if (look.hair === 'bun') {
    ell(hairBack, hairMat, 0, 0.16, -0.05, 0.255, 0.25, 0.24);
    ell(hairBack, hairMat, 0, 0.04, -0.13, 0.22, 0.19, 0.13);
    ell(hairBack, hairMat, 0, 0.43, -0.06, 0.155, 0.145, 0.145);
    ell(hairBack, hairLightMat, 0, 0.33, -0.04, 0.185, 0.08, 0.17);
  } else if (look.hair === 'short') {
    ell(hairBack, hairMat, 0, 0.17, -0.04, 0.25, 0.245, 0.235);
    ell(hairBack, hairMat, 0, 0.04, -0.12, 0.215, 0.17, 0.13);
  } else { // bob
    ell(hairBack, hairMat, 0, 0.16, -0.045, 0.26, 0.26, 0.245);
    ell(hairBack, hairMat, 0, 0.02, -0.13, 0.235, 0.215, 0.13);
    for (const side of [-1, 1]) {
      ell(hairBack, hairMat, side * 0.21, 0.04, 0.005, 0.085, 0.2, 0.14);
      ell(hairBack, hairLightMat, side * 0.2, 0.1, 0.07, 0.055, 0.13, 0.08);
    }
  }
  // fringe / bangs
  const fringe = (strandX, strandY, rot, sx = 0.13, sy = 0.085) => {
    ell(hairBack, hairMat, strandX, strandY, 0.17, sx, sy, 0.075, [0, 0, rot]);
  };
  if (look.hair === 'ponytail') {
    fringe(-0.11, 0.27, -0.26); fringe(0.06, 0.29, 0.24); fringe(0.18, 0.22, 0.38, 0.07, 0.14);
    ell(hairBack, hairLightMat, 0.04, 0.33, 0.17, 0.095, 0.03, 0.05, [0, 0, 0.1]);
  } else if (look.hair === 'bun') {
    fringe(-0.12, 0.26, -0.28); fringe(0.07, 0.29, 0.18); fringe(0.19, 0.21, 0.3, 0.065, 0.15);
  } else if (look.hair === 'short') {
    fringe(-0.1, 0.27, -0.24); fringe(0.08, 0.29, 0.18);
    ell(hairBack, hairLightMat, 0.01, 0.26, 0.16, 0.13, 0.035, 0.06);
  } else {
    fringe(-0.09, 0.26, -0.2); fringe(0.07, 0.27, 0.2); fringe(0.18, 0.2, 0.32, 0.07, 0.14);
    ell(hairBack, hairLightMat, 0.01, 0.33, 0.16, 0.115, 0.03, 0.055, [0, 0, 0.06]);
  }

  /* ponytail — dynamic group */
  let ponytail = null;
  if (look.hair === 'ponytail') {
    ponytail = new THREE.Group(); ponytail.position.set(0, 0.22, -0.22); head.add(ponytail);
    ell(ponytail, hairMat, 0, -0.05, -0.09, 0.14, 0.2, 0.115, [0.38, 0, 0]);
    ell(ponytail, hairMat, 0.01, -0.25, -0.16, 0.12, 0.21, 0.1, [0.28, 0, 0.08]);
    ell(ponytail, hairMat, 0.02, -0.45, -0.2, 0.095, 0.2, 0.08, [0.15, 0, 0.06]);
    ell(ponytail, hairLightMat, 0.015, -0.2, -0.21, 0.05, 0.28, 0.03, [0.25, 0, 0.1]);
    ell(head, std(palette.ribbon, { roughness: 0.8 }), 0, 0.26, -0.23, 0.12, 0.08, 0.1);
    ell(head, std(palette.ribbon, { roughness: 0.8 }), 0, 0.3, -0.23, 0.075, 0.055, 0.07);
  }

  /* flower hair pin for Wanqing */
  if (look.flowerPin) {
    const pin = new THREE.Group(); pin.position.set(-0.2, 0.25, 0.16); pin.rotation.z = -0.28; head.add(pin);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ell(pin, std(i % 2 ? '#ffe199' : '#ffd27c', { roughness: 0.72 }), Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, 0.055, 0.04, 0.022, [0, 0, a]); }
    ell(pin, std('#fff6dd', { roughness: 0.7 }), 0, 0, 0.022, 0.03, 0.03, 0.022);
    ell(head, std('#7eaf7c', { roughness: 0.84 }), -0.14, 0.28, 0.15, 0.065, 0.035, 0.025, [0, 0, -0.6]);
  }

  /* glasses: frame + transparent reflective lens */
  let glasses = null;
  if (look.glasses) {
    glasses = new THREE.Group(); head.add(glasses);
    const gm = std(id === 'zhixia' ? '#c49a67' : '#80685a', { roughness: 0.35, metalness: 0.45 });
    const lens = new THREE.MeshStandardMaterial({ color: '#dfeef5', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.16, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const ring = mesh(glasses, new THREE.TorusGeometry(0.058, 0.007, 6, 20), gm, side * 0.095, 0.12, 0.235);
      ring.castShadow = false;
      const disc = mesh(glasses, new THREE.CircleGeometry(0.055, 20), lens, side * 0.095, 0.12, 0.233);
      disc.castShadow = false;
      mesh(glasses, new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), gm, side * 0.155, 0.125, 0.22, null, [0, 0, Math.PI / 2 - 0.25]).castShadow = false;
    }
    mesh(glasses, new THREE.CapsuleGeometry(0.006, 0.05, 3, 5), gm, 0, 0.125, 0.238, null, [0, 0, Math.PI / 2]).castShadow = false;
  }

  /* hats */
  if (look.hat === 'sunhat') {
    const hat = new THREE.Group(); hat.position.set(0, 0.36, 0); hat.rotation.x = -0.06; head.add(hat);
    mesh(hat, new THREE.CylinderGeometry(0.46, 0.47, 0.034, 30), std('#f2d18b', { roughness: 0.92 }), 0, 0, 0);
    mesh(hat, new THREE.CylinderGeometry(0.2, 0.24, 0.18, 22), std('#f5dc9c', { roughness: 0.92 }), 0, 0.1, 0);
    mesh(hat, new THREE.TorusGeometry(0.23, 0.03, 7, 24), std(palette.ribbon, { roughness: 0.85 }), 0, 0.05, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0.26, 0.035, 0.04, 0.08, 0.06, 0.022, [0, 0.6, 0.3]);
  } else if (look.hat === 'cap') {
    const hat = new THREE.Group(); hat.position.set(0, 0.355, 0); hat.rotation.x = -0.05; head.add(hat);
    ell(hat, std(palette.top, { roughness: 0.82 }), 0, 0, -0.02, 0.28, 0.15, 0.27);
    ell(hat, std(palette.top, { roughness: 0.82 }), 0, -0.02, 0.235, 0.215, 0.04, 0.19);
    ell(hat, std(palette.topLight || palette.top, { roughness: 0.82 }), 0, 0.11, 0.04, 0.11, 0.03, 0.15);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0, 0.111, 0.04, 0.044, 0.025, 0.045);
  } else if (look.hat === 'beret') {
    const hat = new THREE.Group(); hat.position.set(0, 0.345, -0.015); hat.rotation.z = -0.1; hat.rotation.x = -0.05; head.add(hat);
    ell(hat, std(palette.top, { roughness: 0.86 }), 0, 0.02, -0.02, 0.3, 0.115, 0.27);
    ell(hat, std(palette.ribbon, { roughness: 0.85 }), 0, 0.0, -0.012, 0.255, 0.028, 0.23);
    mesh(hat, new THREE.CapsuleGeometry(0.012, 0.05, 3, 5), std(palette.top, { roughness: 0.86 }), 0, 0.13, 0.02);
  }

  /* Grandpa Chen's beard and moustache */
  if (look.beard) {
    ell(head, std(palette.hairLight, { roughness: 0.9 }), 0, -0.01, 0.17, 0.14, 0.095, 0.065);
    ell(head, std(palette.hairLight, { roughness: 0.9 }), 0, 0.05, 0.24, 0.065, 0.025, 0.022);
    for (const side of [-1, 1]) ell(head, std(palette.hairLight, { roughness: 0.9 }), side * 0.065, 0.055, 0.245, 0.058, 0.02, 0.02, [0, 0, side * 0.25]);
  }

  /* camera prop for the seaside photographer */
  let cameraProp = null;
  if (look.camera) {
    cameraProp = new THREE.Group(); cameraProp.position.set(-0.03, 1.15, 0.22); cameraProp.rotation.x = -0.12; upper.add(cameraProp);
    box(cameraProp, std(palette.bag, { roughness: 0.55 }), 0, 0, 0, 0.24, 0.17, 0.11);
    mesh(cameraProp, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 18), std('#323c4b', { roughness: 0.38, metalness: 0.35 }), 0.02, -0.005, 0.09, null, [Math.PI / 2, 0, 0]);
    mesh(cameraProp, new THREE.CylinderGeometry(0.043, 0.043, 0.12, 18), std('#7c9eb2', { roughness: 0.15, metalness: 0.4 }), 0.02, -0.005, 0.11, null, [Math.PI / 2, 0, 0]);
    box(cameraProp, std('#f6d687', { roughness: 0.55 }), -0.075, 0.1, 0.01, 0.055, 0.04, 0.028);
    const strapCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.13, 1.37, 0.11), new THREE.Vector3(-0.25, 1.26, 0.2), new THREE.Vector3(-0.16, 1.1, 0.26), new THREE.Vector3(-0.09, 1.15, 0.25)]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.016, 5, false), std(palette.bag, { roughness: 0.72 })); strap.castShadow = false; upper.add(strap);
  }
  /* tote bag for Qiaoqiao */
  if (look.bag === 'tote') {
    const bm = std(palette.bag, { roughness: 0.8 });
    box(upper, bm, -0.34, 0.8, 0.0, 0.23, 0.28, 0.11);
    mesh(upper, new THREE.TorusGeometry(0.12, 0.016, 6, 20, Math.PI), bm, -0.34, 0.96, 0.0, null, [0, Math.PI / 2, 0]);
  }

  /* silhouette props to tell their stories */
  let prop = null;
  if (id === 'xiaoman') {
    prop = new THREE.Group(); prop.position.set(0.32, 1.24, 0.08); upper.add(prop);
    mesh(prop, new THREE.CylinderGeometry(0.012, 0.015, 0.68, 8), std('#c09a64', { roughness: 0.7 }), 0, 0.18, 0);
    const pinwheel = new THREE.Group(); pinwheel.position.set(0, 0.55, 0); pinwheel.rotation.x = 0.08; prop.add(pinwheel);
    const cols = ['#f09b82', '#f7d27c', '#8bc2b7', '#f7b6c5'];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.ConeGeometry(0.12, 0.32, 3, 1); geo.rotateX(Math.PI / 2);
      const blade = mesh(pinwheel, geo, std(cols[i], { roughness: 0.82, side: THREE.DoubleSide }), 0, 0, 0);
      blade.rotation.z = i * Math.PI / 2; blade.position.set(Math.sin(i * Math.PI / 2) * 0.14, Math.sin(i * Math.PI / 2 + Math.PI) * -0.07, 0);
    }
    ell(pinwheel, std('#fff4d9', { roughness: 0.7 }), 0, 0, 0.045, 0.05, 0.05, 0.035);
    prop.userData.wheel = pinwheel;
  }
  if (id === 'azhan') {
    prop = new THREE.Group(); prop.position.set(-0.48, 0.08, -0.02); upper.add(prop);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const leg = mesh(prop, new THREE.CylinderGeometry(0.014, 0.018, 0.56, 6), std('#6f5948', { roughness: 0.7 }), Math.cos(a) * 0.085, 0.26, Math.sin(a) * 0.085); leg.rotation.z = Math.cos(a) * 0.27; leg.rotation.x = -Math.sin(a) * 0.27; }
    box(prop, std('#484e60', { roughness: 0.5 }), 0, 0.56, 0, 0.17, 0.11, 0.11);
    mesh(prop, new THREE.CylinderGeometry(0.042, 0.047, 0.11, 14), std('#2f3a47', { roughness: 0.35 }), 0.04, 0.56, 0.1, null, [Math.PI / 2, 0, 0]);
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
    rig.brows[i].position.y = 0.22 - (isZhixia ? tired * 0.01 : 0);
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
