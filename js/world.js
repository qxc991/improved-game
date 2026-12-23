// The little town of 晴雨小镇: every building, flower, lamp and ripple is made from code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NPCS, STATIONS, COMPANION_SPOTS } from './content.js';

export const WORLD_BOUNDS = { minX: -51.5, maxX: 51.5, minZ: -47.2, maxZ: 83.65 };
export const PIER = { top: 0.33, shoreZ: 56.35, endZ: 83.9 };

function seeded(seed = 1234567) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const rand = seeded(20261223);
const rr = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

function angleLerp(current, target, alpha) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function buildWorld(scene) {
  const group = new THREE.Group();
  group.name = 'qingyu-town';
  scene.add(group);

  const boxes = [];
  const circles = [];
  const animated = {
    trees: [], waterJets: [], ripples: [], smoke: [], ducks: [], chimes: [], boats: [],
    seagulls: [], butterflies: [], clouds: [], fountains: [], spinning: [],
  };
  const specialMats = {};
  const walkableDecor = [];

  const solidBox = (minX, maxX, minZ, maxZ, tag = '') => boxes.push({ minX, maxX, minZ, maxZ, tag });
  const solidRect = (cx, cz, w, d, tag = '') => solidBox(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, tag);
  const solidCircle = (x, z, r, tag = '') => circles.push({ x, z, r, tag });

  /* ------------------------------------------------------------------ */
  /*  Common materials & little mesh helpers                            */
  /* ------------------------------------------------------------------ */

  const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, ...opts });
  const mat = {
    wallCream: M('#f8ecd9', { roughness: 0.92 }),
    wallWhite: M('#fbf5ea', { roughness: 0.9 }),
    wallMint: M('#dceee4', { roughness: 0.9 }),
    trim: M('#fff8ee', { roughness: 0.75 }),
    wood: M('#c99569', { roughness: 0.83 }),
    woodDark: M('#996b4d', { roughness: 0.85 }),
    woodLight: M('#e3c49d', { roughness: 0.86 }),
    woodPale: M('#f0ddc3', { roughness: 0.9 }),
    terracotta: M('#d78269', { roughness: 0.86 }),
    terracottaLight: M('#e89a7e', { roughness: 0.85 }),
    coral: M('#e89079', { roughness: 0.86 }),
    coralDeep: M('#cb7163', { roughness: 0.88 }),
    blush: M('#f2b6ad', { roughness: 0.9 }),
    peach: M('#f4c7a1', { roughness: 0.9 }),
    butter: M('#f3d984', { roughness: 0.88 }),
    green: M('#78af7b', { roughness: 1 }),
    greenLight: M('#9fcd8d', { roughness: 1 }),
    greenDark: M('#4b8067', { roughness: 1 }),
    leaf: M('#6aa472', { roughness: 1 }),
    leafDark: M('#4a8162', { roughness: 1 }),
    trunk: M('#946e54', { roughness: 1 }),
    trunkDark: M('#765640', { roughness: 1 }),
    stone: M('#d8d0c3', { roughness: 0.95 }),
    stoneLight: M('#e6ded2', { roughness: 0.93 }),
    stoneBlue: M('#9bb2c5', { roughness: 0.9 }),
    sand: M('#f2dcb7', { roughness: 0.98 }),
    rock: M('#9b9891', { roughness: 0.97, flatShading: true }),
    rockWarm: M('#b8a28d', { roughness: 0.97, flatShading: true }),
    metalDark: M('#39434f', { roughness: 0.55, metalness: 0.45 }),
    metalLight: M('#e7e7e0', { roughness: 0.36, metalness: 0.55 }),
    navy: M('#3f4f70', { roughness: 0.72 }),
    glassDark: M('#37536f', { roughness: 0.2, metalness: 0.3, emissive: '#7da5cf', emissiveIntensity: 0.16 }),
    glassBlue: M('#7ba9c8', { roughness: 0.16, metalness: 0.36, emissive: '#a5c7df', emissiveIntensity: 0.1 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#73bdd8', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.08 }),
    waterDeep: new THREE.MeshPhysicalMaterial({ color: '#5dabc9', roughness: 0.1, metalness: 0.12, transparent: true, opacity: 0.86 }),
    waterJet: new THREE.MeshBasicMaterial({ color: '#d9f4ff', transparent: true, opacity: 0.68, depthWrite: false }),
    glassWarm: M('#ffd699', { roughness: 0.24, metalness: 0.08, emissive: '#ffc570', emissiveIntensity: 0.5, transparent: true, opacity: 0.92 }),
    glassWarmSoft: M('#ffe0b3', { roughness: 0.25, metalness: 0.05, emissive: '#ffcd86', emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }),
    bulb: M('#fff3c7', { roughness: 0.3, emissive: '#ffc16a', emissiveIntensity: 1.25 }),
    lantern: new THREE.MeshStandardMaterial({ color: '#ea7961', roughness: 0.72, emissive: '#ff7a52', emissiveIntensity: 0.65 }),
    lanternCream: new THREE.MeshStandardMaterial({ color: '#ffe3ad', roughness: 0.72, emissive: '#ffc77d', emissiveIntensity: 0.55 }),
    path: M('#d8cbbb', { roughness: 0.95 }),
    pathLight: M('#e7dcc9', { roughness: 0.93 }),
    lawn: M('#9ecf8a', { roughness: 1 }),
    lawnDark: M('#88bc7a', { roughness: 1 }),
    soil: M('#9a7b60', { roughness: 1 }),
    cloud: M('#fff7ec', { roughness: 1, emissive: '#ffd5b0', emissiveIntensity: 0.12 }),
  };
  mat.glassWarm.userData.baseEmissive = 0.5;
  mat.glassWarmSoft.userData.baseEmissive = 0.35;
  mat.bulb.userData.baseEmissive = 1.25;

  const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
  const icoGeo = new THREE.IcosahedronGeometry(1, 1);

  function add(parent, geo, material, x = 0, y = 0, z = 0, opts = {}) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rz) m.rotation.z = opts.rz;
    if (opts.scale) m.scale.setScalar(opts.scale);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    parent.add(m);
    return m;
  }

  function box(parent, w, h, d, material, x, y, z, opts = {}) {
    const geo = opts.round
      ? new RoundedBoxGeometry(w, h, d, opts.segments || 2, Math.min(opts.round, Math.min(w, h, d) * 0.45))
      : new THREE.BoxGeometry(w, h, d);
    return add(parent, geo, material, x, y, z, opts);
  }

  function cyl(parent, rt, rb, h, material, x, y, z, opts = {}) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, opts.seg || 18, 1, !!opts.open);
    return add(parent, geo, material, x, y, z, opts);
  }

  function ball(parent, r, material, x, y, z, opts = {}) {
    const m = add(parent, opts.ico ? icoGeo : sphereGeo, material, x, y, z, opts);
    m.scale.set(r * (opts.sx || 1), r * (opts.sy || 1), r * (opts.sz || 1));
    return m;
  }

  function cone(parent, r, h, material, x, y, z, opts = {}) {
    const geo = new THREE.ConeGeometry(r, h, opts.seg || 16, 1, !!opts.open);
    return add(parent, geo, material, x, y, z, opts);
  }

  function plane(parent, w, h, material, x, y, z, opts = {}) {
    const geo = new THREE.PlaneGeometry(w, h);
    return add(parent, geo, material, x, y, z, { cast: false, receive: false, ...opts });
  }

  function canvasTexture(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function starPath(ctx, cx, cy, r, n = 4, inner = 0.4) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n - Math.PI / 2;
      const rad = i % 2 ? r * inner : r;
      const x = cx + Math.cos(a) * rad; const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function signTexture({ title, subtitle = '', bg = '#fff4e3', fg = '#44506a', accent = '#e69a7e', motif = 'sun', yText = 0.48, titleSize }) {
    return canvasTexture(1024, 256, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = bg;
      roundRectPath(ctx, 6, 6, W - 12, H - 12, 42); ctx.fill();
      ctx.strokeStyle = accent; ctx.globalAlpha = 0.62; ctx.lineWidth = 5;
      roundRectPath(ctx, 20, 20, W - 40, H - 40, 32); ctx.stroke(); ctx.globalAlpha = 1;
      // little hand-drawn ornaments either side of the title
      for (const side of [0, 1]) {
        const xx = side ? W - 88 : 88;
        ctx.save(); ctx.translate(xx, H * 0.48);
        if (motif === 'sun') {
          ctx.fillStyle = accent; ctx.globalAlpha = 0.28;
          ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = '#f6c76d';
          ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#f6c76d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 23, Math.sin(a) * 23); ctx.lineTo(Math.cos(a) * 31, Math.sin(a) * 31); ctx.stroke(); }
        } else if (motif === 'wave') {
          ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.8;
          for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(-36, k * 12 + 6); ctx.bezierCurveTo(-22, k * 12 - 14, -10, k * 12 + 22, 2, k * 12 + 4); ctx.bezierCurveTo(14, k * 12 - 12, 24, k * 12 + 16, 36, k * 12); ctx.stroke(); }
        } else if (motif === 'flower') {
          ctx.fillStyle = accent; ctx.globalAlpha = 0.8;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 13, Math.sin(a) * 13, 11, 8, a, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = '#ffd978'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        } else if (motif === 'leaf') {
          ctx.fillStyle = accent; ctx.globalAlpha = 0.75;
          for (const ang of [-0.8, 0.8]) { ctx.save(); ctx.rotate(ang); ctx.beginPath(); ctx.ellipse(0, -14, 13, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        }
        ctx.restore();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const size = titleSize || (title.length >= 7 ? 86 : 102);
      ctx.fillStyle = fg;
      ctx.font = `700 ${size}px "LXGW WenKai", "STKaiti", "KaiTi", "Microsoft YaHei", sans-serif`;
      ctx.fillText(title, W / 2, H * yText);
      if (subtitle) {
        ctx.globalAlpha = 0.76;
        ctx.font = '600 31px "Cormorant Garamond", "Georgia", serif';
        ctx.letterSpacing = '5px';
        ctx.fillText(subtitle, W / 2 + 2, H * 0.8);
        ctx.letterSpacing = '0px'; ctx.globalAlpha = 1;
      }
    });
  }

  function makeSign(parent, opts, { x, y, z, w = 4, h = 1, thickness = 0.08, ry = 0 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = ry || 0;
    const tex = signTexture(opts);
    const backing = new THREE.Mesh(new RoundedBoxGeometry(w + 0.16, h + 0.16, thickness, 2, 0.08), mat.trim);
    backing.position.z = -thickness / 2 - 0.025; backing.castShadow = true; backing.receiveShadow = false; g.add(backing);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    front.position.z = 0.03; g.add(front);
    const backMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), backMat);
    back.rotation.y = Math.PI; back.position.z = -thickness - 0.035; g.add(back);
    parent.add(g);
    return g;
  }

  function plankTexture(base = '#d6b48b', dark = '#b58e6a', across = false) {
    const t = canvasTexture(256, 256, (ctx, W, H) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(90,60,35,0.07)';
        if (across) ctx.fillRect(0, i * 32, W, 32); else ctx.fillRect(i * 32, 0, 32, H);
        ctx.strokeStyle = dark; ctx.globalAlpha = 0.36; ctx.lineWidth = 2;
        ctx.beginPath(); if (across) { ctx.moveTo(0, i * 32 + 1); ctx.lineTo(W, i * 32 + 1); } else { ctx.moveTo(i * 32 + 1, 0); ctx.lineTo(i * 32 + 1, H); } ctx.stroke();
        ctx.globalAlpha = 0.2; ctx.strokeStyle = '#fff5e5'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, i * 32 + 4); ctx.lineTo(W, i * 32 + 4); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (let i = 0; i < 65; i++) {
        ctx.globalAlpha = rr(0.04, 0.12); ctx.strokeStyle = i % 2 ? '#7e5d42' : '#fff3dc'; ctx.lineWidth = 1;
        const xx = rand() * W, yy = rand() * H, len = 10 + rand() * 34;
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy + (rand() - 0.5) * 5); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function stripeTexture(a, b, count = 10, horizontal = false) {
    return canvasTexture(256, 64, (ctx, W, H) => {
      ctx.fillStyle = a; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = b;
      for (let i = 0; i < count; i++) {
        const x = (i / count) * W;
        if (horizontal) ctx.fillRect(0, (i / count) * H, W, H / count / 2);
        else ctx.fillRect(x, 0, W / count / 2, H);
      }
      ctx.strokeStyle = 'rgba(50,40,35,.13)'; ctx.lineWidth = 2;
      for (let i = 0; i <= count; i++) { const x = (i / count) * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    });
  }

  function stripeMat(a, b, count = 10, horizontal = false) {
    const map = stripeTexture(a, b, count, horizontal);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
  }

  function makeWetMaterial(material) {
    material.userData.wetBaseColor = material.color.clone();
    material.userData.wetBaseRoughness = material.roughness;
    return material;
  }

  const wetMats = [];
  mat.path = makeWetMaterial(mat.path);
  mat.pathLight = makeWetMaterial(mat.pathLight);
  mat.stoneLight = makeWetMaterial(mat.stoneLight);
  wetMats.push(mat.path, mat.pathLight);

  /* ------------------------------------------------------------------ */
  /*  Ground, lawn & paths                                              */
  /* ------------------------------------------------------------------ */

  const groundMat = new THREE.MeshStandardMaterial({ color: '#a6d38f', roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(190, 200), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, 20); ground.receiveShadow = true; ground.name = 'ground';
  group.add(ground);
  // a soft meadow rise pattern, just a few larger tinted patches
  const patchMatA = M('#b5dc9e', { roughness: 1, transparent: true, opacity: 0.32 });
  const patchMatB = M('#8fc581', { roughness: 1, transparent: true, opacity: 0.22 });
  for (const [x, z, sx, sz, m] of [[-32, 12, 22, 13, patchMatA], [4, 34, 18, 9, patchMatB], [-35, -32, 15, 10, patchMatB], [37, -39, 13, 11, patchMatA], [-13, -9, 9, 8, patchMatA], [42, 32, 14, 8, patchMatB]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 28), m);
    p.rotation.x = -Math.PI / 2; p.scale.set(sx, sz, 1); p.position.set(x, 0.002, z); p.receiveShadow = true; group.add(p);
  }

  function addPath(points, width = 3.8, material = mat.path, opts = {}) {
    const y = opts.y ?? 0.045;
    const p = new THREE.Group(); p.name = 'path';
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i]; const [x2, z2] = points[i + 1];
      const dx = x2 - x1, dz = z2 - z1; const len = Math.hypot(dx, dz) + width * 0.16;
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(len, width), material);
      seg.rotation.x = -Math.PI / 2; seg.rotation.z = -Math.atan2(dz, dx);
      seg.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); seg.receiveShadow = true; p.add(seg);
    }
    if (opts.rounds !== false) {
      for (const [x, z] of points) {
        const c = new THREE.Mesh(new THREE.CircleGeometry(width / 2, 24), material);
        c.rotation.x = -Math.PI / 2; c.position.set(x, y + 0.002, z); c.receiveShadow = true; p.add(c);
      }
    }
    group.add(p);
    return p;
  }

  // A slightly darker pebble border underneath makes paths feel set into the grass.
  const pathBorder = M('#c3b39f', { roughness: 1 });
  function pathWithBorder(points, width, material = mat.path) {
    addPath(points, width + 0.45, pathBorder, { y: 0.034, rounds: true });
    addPath(points, width, material, { y: 0.045, rounds: true });
  }

  // Main paths. (x, z) pairs are laid out like a little map in the README.
  pathWithBorder([[0, 14.8], [0, 44.95]], 4.6, mat.pathLight);
  pathWithBorder([[0, -4.2], [0, -47.1]], 4.8, mat.pathLight);
  pathWithBorder([[-50.5, 20.5], [22.2, 20.5]], 4.0, mat.path);
  pathWithBorder([[-4.6, 0.4], [-24, -2.3], [-24, -6.0]], 3.6, mat.path);
  pathWithBorder([[-24, -5.8], [-24, -16.6], [-25.1, -18.5]], 3.2, mat.pathLight);
  pathWithBorder([[-30.5, -19.8], [-40.2, -32.7]], 2.5, mat.pathLight);
  pathWithBorder([[-21.2, -22.9], [-15.8, -29.9]], 2.4, mat.pathLight);
  pathWithBorder([[-7.8, 8.5], [-20.2, 14.0], [-36, 19.8]], 3.5, mat.path);
  pathWithBorder([[0, -10.7], [49.3, -10.7]], 4.2, mat.path);
  pathWithBorder([[8.0, 7.8], [22.2, 15.6], [36.5, 22.0]], 3.5, mat.path);
  pathWithBorder([[-23.5, 38.15], [-23.5, 39.7], [-12.6, 39.7], [-12.6, 20.5]], 3.0, mat.pathLight);

  // Seaside: sand, boardwalk, pier and the animated ocean.
  const sandMat = makeWetMaterial(new THREE.MeshStandardMaterial({ color: '#f1ddbb', roughness: 0.98 }));
  const sand = box(group, 112, 0.1, 16.2, sandMat, 0, 0.02, 49.35, { receive: true, cast: false });
  sand.name = 'beach-sand';
  // a few gentle sand ripples
  for (let i = 0; i < 20; i++) {
    const ripple = new THREE.Mesh(new THREE.TorusGeometry(rr(1.0, 2.6), 0.035, 4, 14, Math.PI * rr(0.6, 1.2)), M('#e5caa2', { roughness: 1 }));
    ripple.rotation.x = -Math.PI / 2; ripple.rotation.z = rand() * Math.PI;
    ripple.position.set(rr(-46, 46), 0.075, rr(50.2, 55.6)); group.add(ripple);
  }

  const woodPlankTex = plankTexture('#d7b58e', '#a67f5c', true);
  woodPlankTex.repeat.set(28, 1);
  const boardwalkMat = makeWetMaterial(new THREE.MeshStandardMaterial({ map: woodPlankTex, color: '#fff5e8', roughness: 0.9 }));
  wetMats.push(boardwalkMat);
  const boardwalk = box(group, 104, 0.16, 4.3, boardwalkMat, 0, 0.085, 47.15, { receive: true });
  boardwalk.castShadow = false; boardwalk.name = 'seaside-boardwalk';
  for (const x of [-51, 51]) box(group, 0.25, 0.6, 4.3, mat.trim, x, 0.3, 47.15);

  // Ramp / sandy trail from boardwalk to pier
  addPath([[0, 49.2], [0, 56.5]], 3.2, M('#e8d2af', { roughness: 0.98 }), { y: 0.08, rounds: false });
  // main beach lane from the central path
  addPath([[0, 42.5], [0, 45.0]], 4.8, M('#e8d6ba', { roughness: 0.98 }), { y: 0.075, rounds: false });

  // Pier
  const pierTex = plankTexture('#d8b993', '#a98563', false); pierTex.repeat.set(2.4, 22);
  const pierMat = makeWetMaterial(new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.88, color: '#fff4e4' }));
  wetMats.push(pierMat);
  const pierTop = PIER.top;
  const pierCorridor = box(group, 5.3, 0.18, 23.2, pierMat, 0, pierTop - 0.09, 67.95, { receive: true });
  pierCorridor.castShadow = false; pierCorridor.name = 'listening-pier';
  const pierPlatform = box(group, 8.8, 0.18, 5.25, pierMat, 0, pierTop - 0.09, 81.6, { receive: true });
  pierPlatform.castShadow = false;
  const pierWood = M('#a57b58', { roughness: 0.92 });
  for (let z = 57.0; z <= 83.6; z += 2.25) {
    for (const sx of [-1, 1]) {
      if (z > 78.8) continue;
      cyl(group, 0.13, 0.17, 2.6, pierWood, sx * 2.45, -0.88, z, { seg: 8 });
      cyl(group, 0.14, 0.14, 0.64, mat.trim, sx * 2.45, pierTop + 0.34, z, { seg: 8 });
    }
  }
  for (const xx of [-3.9, 3.9]) for (const zz of [79.2, 81.5, 83.8]) cyl(group, 0.14, 0.17, 2.6, pierWood, xx, -0.88, zz, { seg: 8 });

  // pier railings (corridor and end platform)
  function railBar(x1, z1, x2, z2, y, h = 0.09, matr = mat.trim) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const m = box(group, 0.1, h, len + 0.08, matr, (x1 + x2) / 2, y, (z1 + z2) / 2, { round: 0.03, segments: 1 });
    m.rotation.y = Math.atan2(dx, dz); return m;
  }
  for (const sx of [-1, 1]) {
    for (const yy of [pierTop + 0.48, pierTop + 0.92]) railBar(sx * 2.58, 57.1, sx * 2.58, 78.9, yy, 0.075);
    for (let z = 57.2; z <= 78.8; z += 2.2) cyl(group, 0.07, 0.09, 0.94, mat.trim, sx * 2.58, pierTop + 0.47, z, { seg: 8 });
    // platform sides + far end
    for (const yy of [pierTop + 0.48, pierTop + 0.92]) {
      railBar(sx * 4.38, 79.0, sx * 4.38, 84.15, yy, 0.075);
      railBar(sx * 2.65, 84.18, sx * 4.38, 84.18, yy, 0.075);
    }
    for (const zz of [79.1, 81.6, 84.14]) cyl(group, 0.08, 0.1, 0.95, mat.trim, sx * 4.38, pierTop + 0.47, zz, { seg: 8 });
    cyl(group, 0.08, 0.1, 0.95, mat.trim, sx * 2.65, pierTop + 0.47, 84.18, { seg: 8 });
  }

  // Entry arch to the pier
  const arch = new THREE.Group(); arch.position.set(0, 0, 57.15); group.add(arch);
  for (const sx of [-1, 1]) {
    box(arch, 0.28, 4.1, 0.28, mat.trim, sx * 3.0, pierTop + 2.05, 0, { round: 0.08 });
    box(arch, 0.55, 0.32, 0.55, mat.trim, sx * 3.0, pierTop + 0.16, 0, { round: 0.08 });
    ball(arch, 0.22, mat.coral, sx * 3.0, pierTop + 4.2, 0);
  }
  box(arch, 6.8, 0.22, 0.32, mat.trim, 0, pierTop + 4.03, 0, { round: 0.08 });
  makeSign(arch, { title: '听海栈道', subtitle: 'LISTEN TO THE SEA', bg: '#f7f0e3', fg: '#395777', accent: '#72a6ce', motif: 'wave' }, { x: 0, y: pierTop + 3.25, z: 0.18, w: 5.1, h: 1.22 });
  // tiny nautical pennants
  for (let i = 0; i < 8; i++) {
    const col = i % 2 ? '#eea086' : '#f7e5b0';
    const g = new THREE.Group(); const px = -2.1 + i * 0.6;
    const geo = new THREE.ConeGeometry(0.2, 0.4, 3, 1); geo.rotateX(Math.PI);
    const tri = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide }));
    tri.position.set(px, pierTop + 3.75, 0.1); tri.rotation.z = 0.08 * Math.sin(i); arch.add(tri);
  }

  // Lighthouse on the rocks, far out at sea
  (function buildLighthouse() {
    const g = new THREE.Group(); g.position.set(34, 0.1, 72); group.add(g);
    const rockMat = [mat.rock, mat.rockWarm];
    for (const [x, z, s, sy, m] of [[0, 0, 5.0, 1.5, 0], [-3.4, 1.1, 3.2, 1.1, 1], [3.4, 1.0, 3.4, 1.25, 0], [1.9, -2.5, 2.8, 1.0, 1], [-2.4, -2.0, 2.6, 1.0, 0], [0.6, 3.2, 2.8, 0.9, 0]]) {
      ball(g, s, rockMat[m], x, 0.4 + sy * 0.15, z, { ico: true, sy, sx: 1.15, sz: 0.95 });
    }
    const white = M('#fff5e5', { roughness: 0.85 });
    const coral = M('#e78a74', { roughness: 0.86 });
    cyl(g, 1.45, 1.8, 11.8, white, 0, 6.5, 0, { seg: 28 });
    for (const yy of [3.1, 6.2, 9.3]) cyl(g, 1.73 - (yy - 3.1) * 0.022, 1.80 - (yy - 3.1) * 0.022, 1.2, coral, 0, yy, 0, { seg: 28 });
    cyl(g, 1.95, 1.95, 0.3, mat.trim, 0, 12.55, 0, { seg: 28 });
    // gallery rail
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; cyl(g, 0.035, 0.035, 0.64, mat.metalDark, Math.cos(a) * 1.82, 12.95, Math.sin(a) * 1.82, { seg: 6 }); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.05, 6, 48), mat.metalDark); rail.rotation.x = Math.PI / 2; rail.position.y = 13.26; g.add(rail);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fff1b8' });
    cyl(g, 0.95, 0.95, 1.45, lampMat, 0, 13.35, 0, { seg: 16 });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cyl(g, 0.045, 0.045, 1.5, mat.trim, Math.cos(a) * 0.98, 13.35, Math.sin(a) * 0.98, { seg: 6 }); }
    cone(g, 1.34, 1.55, coral, 0, 14.85, 0, { seg: 16 });
    ball(g, 0.2, mat.butter, 0, 15.72, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: '#ffd791', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    halo.position.set(0, 13.35, 0); halo.scale.set(11, 11, 1); g.add(halo); specialMats.lighthouseHalo = halo.material;
    // rotating beams
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe4a1', transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const beamGroup = new THREE.Group(); beamGroup.position.set(0, 13.35, 0); g.add(beamGroup);
    for (const dir of [-1, 1]) {
      const beamGeo = new THREE.ConeGeometry(2.0, 24, 16, 1, true);
      beamGeo.translate(0, -12, 0); beamGeo.rotateZ(Math.PI / 2 * dir);
      const b = new THREE.Mesh(beamGeo, beamMat); b.position.x = dir * 0.9; beamGroup.add(b);
    }
    animated.spinning.push({ node: beamGroup, speed: 0.16, mats: null });
    specialMats.beamMat = beamMat;
  })();

  // Ocean shader
  const seaUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color('#7cc8d9') },
    uDeep: { value: new THREE.Color('#316f9a') },
    uFoam: { value: new THREE.Color('#f4fdff') },
    uGlow: { value: new THREE.Color('#ffcf9a') },
    uNight: { value: 0 },
    uRain: { value: 0 },
  };
  function buildSeaGeometry() {
    const width = 210, depth = 126, nx = 70, nz = 42, z0 = 56.2;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = -width / 2 + (i / nx) * width; const z = z0 + (j / nz) * depth;
      pos.push(x, 0, z); uv.push(i / nx, j / nz);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals(); return geo;
  }
  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime; varying vec3 vWorld; varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.13 + uTime * 0.55) + sin(p.z * 0.21 - uTime * 0.38) * 0.55 + sin((p.x + p.z) * 0.41 + uTime * 0.7) * 0.24;
        p.y += w * 0.11;
        vec4 world = modelMatrix * vec4(p, 1.0); vWorld = world.xyz; vWave = w;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uGlow; uniform float uNight; uniform float uRain;
      varying vec3 vWorld; varying float vWave;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
      void main(){
        vec2 p = vWorld.xz;
        float d = smoothstep(56.0, 108.0, p.y);
        vec3 base = mix(uShallow, uDeep, d * 0.88);
        float crest = smoothstep(0.25, 0.9, vWave);
        float fine = noise(p * vec2(0.9, 1.7) + vec2(uTime * 0.16, -uTime * 0.11));
        float fine2 = noise(p * vec2(2.4, 3.3) + vec2(-uTime * 0.22, uTime * 0.14));
        base = mix(base, uFoam, crest * (0.09 + 0.07 * fine) + smoothstep(0.73, 0.85, fine2) * 0.15);
        // shoreline lace
        float shore = smoothstep(62.0, 56.35, p.y);
        float lace = noise(vec2(p.x * 1.6 + sin(uTime * 0.35 + p.y * 0.6) * 0.5, p.y * 3.9 - uTime * 0.46));
        float band = smoothstep(0.53, 0.67, lace) * shore * (0.55 + 0.45 * sin(p.y * 4.8 - uTime * 0.6 + noise(p * 0.13) * 2.0));
        base = mix(base, uFoam, clamp(band * 0.9, 0.0, 0.95));
        // little sun glints
        float glint = smoothstep(0.79, 0.94, noise(p * vec2(3.2, 5.0) + vec2(uTime * 0.42, uTime * 0.13)));
        float shimmer = glint * smoothstep(0.1, 0.7, fine) * (1.0 - uNight * 0.86) * (1.0 - uRain * 0.66);
        base += uGlow * shimmer * 0.55;
        base = mix(base, base * 0.66 + vec3(0.02, 0.04, 0.07), uRain * 0.34);
        gl_FragColor = vec4(base, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(buildSeaGeometry(), seaMat);
  sea.position.y = 0.17; sea.receiveShadow = false; sea.frustumCulled = false; sea.name = 'animated-sea'; group.add(sea);
  // foam lip where the water meets sand
  const foamMat = new THREE.MeshBasicMaterial({ color: '#f8fdff', transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 5; i++) {
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(104 - i * 9, 0.34), foamMat);
    lip.rotation.x = -Math.PI / 2; lip.position.set((i % 2 ? 1 : -1) * 1.7, 0.163 + i * 0.004, 56.25 + i * 0.36 + rr(-0.06, 0.06));
    lip.userData.foamPhase = i * 0.8; group.add(lip); animated.ripples.push({ type: 'foam', mesh: lip, phase: i * 0.8 });
  }

  /* ------------------------------------------------------------------ */
  /*  Textures for glows                                                */
  /* ------------------------------------------------------------------ */

  function makeGlowTexture() {
    return canvasTexture(128, 128, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.62)'); g.addColorStop(0.6, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
  }
  function makePoolTexture() {
    return canvasTexture(256, 256, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
      g.addColorStop(0, 'rgba(255,208,132,.78)'); g.addColorStop(0.35, 'rgba(255,190,112,.34)'); g.addColorStop(1, 'rgba(255,190,112,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
  }
  const glowTex = makeGlowTexture();
  const poolTex = makePoolTexture();
  const haloMat = new THREE.SpriteMaterial({ map: glowTex, color: '#ffd48a', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  specialMats.haloMat = haloMat; specialMats.poolMat = poolMat;
  const pointLights = [];
  function glowLight(x, y, z, color = '#ffcb84', strength = 15, distance = 12) {
    const light = new THREE.PointLight(color, 0, distance, 2);
    light.position.set(x, y, z); group.add(light); pointLights.push({ light, strength }); return light;
  }

  /* ------------------------------------------------------------------ */
  /*  Trees, flowers, bushes & lamps                                    */
  /* ------------------------------------------------------------------ */

  const flowerBuckets = new Map();
  function pushFlower(x, y, z, color, scale = 1) {
    if (!flowerBuckets.has(color)) flowerBuckets.set(color, []);
    flowerBuckets.get(color).push({ x, y, z, s: scale, ry: rand() * Math.PI * 2 });
  }
  function addFlowers(cx, cz, rx, rz, count, colors, opts = {}) {
    const y = opts.y ?? 0.22;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
      const x = cx + Math.cos(a) * r * rx, z = cz + Math.sin(a) * r * rz;
      const c = Array.isArray(colors) ? pick(colors) : colors;
      pushFlower(x, y + rr(-0.02, 0.05) + (opts.raise || 0), z, c, rr(0.78, 1.2) * (opts.scale || 1));
    }
  }
  function addFlowerBed(cx, cz, rx, rz, count, colors) {
    const border = box(group, rx * 2 + 0.35, 0.22, rz * 2 + 0.35, mat.stoneLight, cx, 0.11, cz, { round: 0.16, cast: false });
    box(group, rx * 2 + 0.05, 0.06, rz * 2 + 0.05, mat.soil, cx, 0.235, cz, { cast: false });
    addFlowers(cx, cz, rx * 0.9, rz * 0.9, count, colors, { y: 0.45 });
  }

  function addTree(x, z, opts = {}) {
    const kind = opts.kind || 'round';
    const s = opts.scale || 1;
    const root = new THREE.Group(); root.position.set(x, opts.baseY ?? 0.02, z); group.add(root);
    const trunkH = (kind === 'willow' ? 3.4 : 3.0) * s;
    cyl(root, 0.25 * s, 0.38 * s, trunkH, kind === 'blossom' ? mat.trunkDark : mat.trunk, 0, trunkH / 2, 0, { seg: 8 });
    // a little flared root
    cyl(root, 0.38 * s, 0.52 * s, 0.34 * s, kind === 'blossom' ? mat.trunkDark : mat.trunk, 0, 0.16 * s, 0, { seg: 8 });
    const crown = new THREE.Group(); crown.position.y = trunkH + 0.3 * s; root.add(crown);
    const palettes = {
      round: ['#6ca579', '#7fb783', '#93c88e', '#598f73'],
      blossom: ['#f3b4c7', '#f9c7d6', '#ffdce6', '#eca2bf'],
      pine: ['#4d8269', '#5e967d', '#6ca68d'],
      willow: ['#90c089', '#a5cf98', '#7ab27b'],
    };
    const cols = palettes[kind] || palettes.round;
    const mats = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: false }));
    if (kind === 'pine') {
      for (let i = 0; i < 4; i++) cone(crown, (1.7 - i * 0.27) * s, (1.8 - i * 0.1) * s, mats[i % mats.length], 0, i * 0.95 * s, 0, { seg: 9 });
    } else {
      const puffs = [
        [0, 0.7, 0, 1.75], [-1.25, 0.1, 0.2, 1.25], [1.2, 0.25, -0.1, 1.35], [0.3, 0.3, 1.1, 1.15],
        [-0.3, 0.25, -1.15, 1.2], [0.15, 1.8, 0.2, 1.05], [-1.65, -0.3, -0.65, 0.85], [1.55, -0.2, 0.75, 0.9],
      ];
      puffs.forEach(([px, py, pz, pr], i) => {
        const m = new THREE.Mesh(icoGeo, mats[i % mats.length]); m.position.set(px * s, py * s, pz * s); m.scale.setScalar(pr * s);
        m.scale.y *= kind === 'willow' ? 0.82 : 0.93; m.rotation.set(rand() * 2, rand() * 2, rand() * 2); m.castShadow = true; m.receiveShadow = false; crown.add(m);
      });
      if (kind === 'willow') {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.07 * s, 2.6 * s, 5), mats[i % mats.length]);
          strand.position.set(Math.cos(a) * 1.45 * s, -0.45 * s, Math.sin(a) * 1.45 * s); strand.rotation.z = 0.12 * Math.sin(a); strand.castShadow = false; crown.add(strand);
        }
      }
      if (kind === 'blossom' && opts.petals !== false) {
        const petalMat = new THREE.MeshBasicMaterial({ color: '#ffd6e0', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
        for (let i = 0; i < 14; i++) {
          const p = new THREE.Mesh(new THREE.CircleGeometry(rr(0.04, 0.08) * s, 5), petalMat);
          p.rotation.x = -Math.PI / 2; p.position.set(rr(-2.4, 2.4) * s, 0.07, rr(-2.4, 2.4) * s); root.add(p);
        }
      }
    }
    root.userData.sway = { phase: rand() * Math.PI * 2, amp: rr(0.018, 0.035), crown };
    animated.trees.push(root);
    if (opts.collide !== false) solidCircle(x, z, 0.44 * s, 'tree');
    return root;
  }

  function addBush(x, z, scale = 1, color = '#78ad7e') {
    const g = new THREE.Group(); g.position.set(x, 0.03, z); group.add(g);
    const ms = [color, '#8fc18a', '#6ba074', '#9dca90'].map((c) => M(c, { roughness: 1 }));
    for (let i = 0; i < 4; i++) ball(g, 0.6 * scale * rr(0.75, 1.15), ms[i], rr(-0.65, 0.65) * scale, rr(0.35, 0.7) * scale, rr(-0.45, 0.45) * scale, { ico: true, cast: true });
    return g;
  }
  function addBushRow(x1, z1, x2, z2, scale = 0.85) {
    const len = Math.hypot(x2 - x1, z2 - z1); const n = Math.max(2, Math.round(len / 1.0));
    for (let i = 0; i <= n; i++) addBush(x1 + (x2 - x1) * (i / n), z1 + (z2 - z1) * (i / n), scale * rr(0.85, 1.1));
  }

  function addLamp(x, z, opts = {}) {
    const g = new THREE.Group(); g.position.set(x, opts.y ?? 0.05, z); group.add(g);
    const h = opts.height || 3.1;
    cyl(g, 0.23, 0.32, 0.28, mat.metalDark, 0, 0.14, 0, { seg: 12 });
    cyl(g, 0.075, 0.11, h, opts.postMat || mat.metalDark, 0, h / 2, 0, { seg: 10 });
    cyl(g, 0.19, 0.14, 0.16, mat.metalDark, 0, h + 0.08, 0, { seg: 12 });
    ball(g, 0.27, mat.bulb, 0, h + 0.38, 0, { cast: false });
    cone(g, 0.32, 0.3, mat.metalDark, 0, h + 0.67, 0, { seg: 12 });
    ball(g, 0.07, mat.butter, 0, h + 0.86, 0, { cast: false });
    const halo = new THREE.Sprite(haloMat); halo.position.set(0, h + 0.38, 0); halo.scale.set(3.4, 3.4, 1); g.add(halo);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.035; g.add(pool);
    if (opts.collide !== false) solidCircle(x, z, 0.23, 'lamp');
    return g;
  }

  function addStringLights(parent, p1, p2, opts = {}) {
    const { count = 12, sag = 0.6, color = '#ffe4a2', size = 0.095, yOffset = 0 } = opts;
    const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22; const p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * sag; pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 4, false), mat.metalDark);
    wire.castShadow = false; parent.add(wire);
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1); const p = curve.getPoint(t);
      const bulbMat = new THREE.MeshBasicMaterial({ color });
      const b = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), bulbMat); b.position.copy(p); b.position.y -= size * 1.3 + yOffset; parent.add(b);
      const sp = new THREE.Sprite(haloMat); sp.position.copy(b.position); sp.scale.set(0.8, 0.8, 1); parent.add(sp);
    }
  }

  function addBench(x, z, ry = 0, opts = {}) {
    const g = new THREE.Group(); g.position.set(x, opts.y ?? 0.05, z); g.rotation.y = ry; group.add(g);
    const woodM = opts.wood || mat.wood;
    for (const xx of [-0.72, 0.72]) {
      box(g, 0.11, 0.5, 0.6, mat.metalDark, xx, 0.28, 0);
      box(g, 0.11, 0.95, 0.1, mat.metalDark, xx, 1.0, -0.35);
    }
    // seat slats
    for (let i = 0; i < 3; i++) box(g, 1.9, 0.075, 0.18, woodM, 0, 0.58, -0.2 + i * 0.22, { round: 0.035, segments: 1 });
    // back slats
    for (let i = 0; i < 3; i++) box(g, 1.9, 0.17, 0.07, woodM, 0, 0.95 + i * 0.21, -0.39, { round: 0.035, segments: 1 });
    if (opts.cushion) {
      box(g, 0.62, 0.09, 0.46, M(opts.cushion, { roughness: 0.95 }), -0.38, 0.68, 0.01, { round: 0.08 });
    }
    if (opts.collide !== false) solidCircle(x, z, 0.86, 'bench');
    return g;
  }

  function addRock(x, z, s = 1, material = mat.rock) {
    const g = new THREE.Group(); g.position.set(x, 0.02, z); group.add(g);
    ball(g, s, material, 0, s * 0.42, 0, { ico: true, sy: 0.62, sx: 1.2, sz: 0.95 });
    ball(g, s * 0.55, material === mat.rock ? mat.rockWarm : mat.rock, s * 0.7, s * 0.2, s * 0.15, { ico: true, sy: 0.7 });
    return g;
  }

  function addMailbox(x, z, color = '#e88c72') {
    const g = new THREE.Group(); g.position.set(x, 0.05, z); group.add(g);
    cyl(g, 0.07, 0.08, 1.15, mat.woodDark, 0, 0.57, 0, { seg: 8 });
    box(g, 0.45, 0.32, 0.62, M(color, { roughness: 0.72 }), 0, 1.25, 0, { round: 0.12 });
    cone(g, 0.34, 0.2, M(color, { roughness: 0.72 }), 0, 1.55, 0, { seg: 4, ry: Math.PI / 4 });
    box(g, 0.05, 0.3, 0.05, mat.butter, 0.26, 1.45, -0.05);
    solidCircle(x, z, 0.35, 'mailbox'); return g;
  }

  /* ------------------------------------------------------------------ */
  /*  HOME — 晴雨小筑                                                    */
  /* ------------------------------------------------------------------ */

  function buildHome() {
    const H = new THREE.Group(); H.name = 'home'; group.add(H);
    const hx = -24, hz = 28.5, baseY = 0.14;
    // deck & yard path
    const porchTex = plankTexture('#dcb891', '#b18c67', false); porchTex.repeat.set(10, 3);
    const porchMat = makeWetMaterial(new THREE.MeshStandardMaterial({ map: porchTex, color: '#fff5e7', roughness: 0.9 }));
    wetMats.push(porchMat);
    box(H, 16.4, 0.14, 4.7, porchMat, hx, 0.07, 35.85, { receive: true });
    box(H, 4.8, 0.09, 0.5, mat.woodLight, hx, 0.045, 38.4, { round: 0.03 });
    box(H, 2.5, 0.035, 1.15, M('#dfa89e', { roughness: 0.96 }), hx, 0.16, 35.1, { round: 0.02 });
    // body
    box(H, 15.0, 6.2, 10.0, mat.wallCream, hx, baseY + 3.1, hz, { round: 0.22, segments: 3 });
    box(H, 15.2, 0.45, 10.2, mat.stone, hx, 0.36, hz, { round: 0.08 });
    box(H, 15.25, 0.16, 10.1, mat.trim, hx, 3.55, hz, { round: 0.04 });
    // corner posts in soft peach wood
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(H, 0.22, 5.8, 0.22, M('#edd3b8', { roughness: 0.9 }), hx + sx * 7.38, baseY + 3.05, hz + sz * 4.86, { round: 0.06 });
    // roof
    const roof = makeGableRoof(16.2, 10.7, 2.9, mat.terracotta, 0.52);
    roof.position.set(hx, 6.46, hz); H.add(roof);
    // ridge cap & snowy-white scalloped eave
    const ridge = cyl(H, 0.15, 0.15, 17.35, mat.terracottaLight, hx, 9.39, hz, { seg: 10, rz: Math.PI / 2 });
    for (const sz of [-1, 1]) {
      const eave = box(H, 16.42, 0.18, 0.32, mat.trim, hx, 6.42, hz + sz * 5.82, { round: 0.06 });
      eave.rotation.x = 0;
    }
    // chimney & smoke
    box(H, 1.25, 3.2, 1.15, M('#cf8e78', { roughness: 0.9 }), -29.3, 9.15, 30.7, { round: 0.08 });
    box(H, 1.45, 0.24, 1.35, mat.trim, -29.3, 10.84, 30.7, { round: 0.05 });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshBasicMaterial({ color: '#fff8ed', transparent: true, opacity: 0, depthWrite: false });
      const puff = new THREE.Mesh(sphereGeo, m); puff.position.set(-29.3, 11.1, 30.7); puff.scale.setScalar(0.25); H.add(puff);
      animated.smoke.push({ mesh: puff, phase: i / 5 });
    }

    // windows
    function addWindow(x, y, w, h, opts = {}) {
      const z = 33.52; const framed = new THREE.Group(); framed.position.set(x, y, z); H.add(framed);
      box(framed, w + 0.34, h + 0.34, 0.11, mat.trim, 0, 0, 0.02, { round: 0.08 });
      box(framed, w, h, 0.09, opts.warm === false ? mat.glassBlue : mat.glassWarm, 0, 0, 0.09);
      // mullions
      box(framed, 0.075, h, 0.13, mat.trim, 0, 0, 0.15);
      box(framed, w, 0.075, 0.13, mat.trim, 0, 0, 0.15);
      box(framed, w + 0.45, 0.13, 0.27, mat.trim, 0, -h / 2 - 0.14, 0.16, { round: 0.05 });
      if (opts.shutters) {
        for (const sx of [-1, 1]) box(framed, 0.38, h + 0.12, 0.09, M('#e5a28c', { roughness: 0.89 }), sx * (w / 2 + 0.37), 0, 0.05, { round: 0.05 });
      }
      if (opts.flowerbox) {
        box(framed, w + 0.32, 0.3, 0.38, mat.woodLight, 0, -h / 2 - 0.33, 0.26, { round: 0.06 });
        for (let i = 0; i < 9; i++) {
          const px = -w / 2 + 0.15 + i * (w - 0.3) / 8;
          ball(framed, 0.1, i % 2 ? M('#f594a1') : M('#ffd580'), px, -h / 2 - 0.1, 0.31 + rr(-0.05, 0.05), { cast: false });
          ball(framed, 0.08, mat.leaf, px + 0.05, -h / 2 - 0.22, 0.28, { cast: false });
        }
      }
      return framed;
    }
    addWindow(-28.8, 2.38, 2.15, 1.7, { shutters: true, flowerbox: true });
    addWindow(-19.2, 2.38, 2.15, 1.7, { shutters: true, flowerbox: true });
    addWindow(-28.4, 5.06, 1.45, 1.2, {});
    addWindow(-19.6, 5.06, 1.45, 1.2, {});
    // round attic window
    const attic = new THREE.Group(); attic.position.set(hx, 5.08, 33.55); H.add(attic);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 8, 28), mat.trim); attic.add(ring);
    add(attic, new THREE.CircleGeometry(0.52, 24), mat.glassWarm, 0, 0, 0.02, { cast: false });
    box(attic, 0.06, 1.04, 0.05, mat.trim, 0, 0, 0.05); box(attic, 1.04, 0.06, 0.05, mat.trim, 0, 0, 0.05);

    // door
    box(H, 1.95, 2.78, 0.14, mat.trim, hx, 1.505, 33.57, { round: 0.38 });
    box(H, 1.55, 2.46, 0.12, M('#7ca89d', { roughness: 0.77 }), hx, 1.43, 33.66, { round: 0.42 });
    add(H, new THREE.CircleGeometry(0.28, 20), mat.glassWarm, hx, 2.08, 33.74, { cast: false });
    const doorknob = ball(H, 0.075, mat.butter, hx + 0.52, 1.36, 33.79); doorknob.castShadow = false;
    // heart wreath
    const heart = new THREE.Group(); heart.position.set(hx, 2.08, 33.78); H.add(heart);
    const hShape = new THREE.Shape(); hShape.moveTo(0, -0.05); hShape.bezierCurveTo(-0.26, 0.12, -0.3, 0.34, -0.14, 0.38); hShape.bezierCurveTo(-0.05, 0.4, 0, 0.34, 0, 0.28); hShape.bezierCurveTo(0, 0.34, 0.05, 0.4, 0.14, 0.38); hShape.bezierCurveTo(0.3, 0.34, 0.26, 0.12, 0, -0.05);
    const hGeo = new THREE.TorusGeometry(0.13, 0.025, 6, 14); // tiny decorative chain; heart uses tube-ish filled shape instead
    const heartMesh = new THREE.Mesh(new THREE.ShapeGeometry(hShape), new THREE.MeshStandardMaterial({ color: '#fff6e8', roughness: 0.85, side: THREE.DoubleSide }));
    heartMesh.scale.setScalar(0.72); heartMesh.position.y = -0.03; heart.add(heartMesh);

    // little sign
    makeSign(H, { title: '晴雨小筑', subtitle: 'SUNSHINE & RAIN COTTAGE', bg: '#fbf2e4', fg: '#66545e', accent: '#e39c82', motif: 'flower' }, { x: hx, y: 3.93, z: 33.7, w: 3.75, h: 0.96 });

    // porch posts + beam + string lights
    for (const sx of [-1, 1]) {
      box(H, 0.18, 3.25, 0.18, mat.trim, hx + sx * 8.05, 1.72, 37.93, { round: 0.06 });
      box(H, 0.4, 0.15, 0.4, mat.trim, hx + sx * 8.05, 0.22, 37.93, { round: 0.05 });
      ball(H, 0.17, mat.blush, hx + sx * 8.05, 3.36, 37.93);
      addBush(hx + sx * 8.05, 37.8, 0.26, '#83b889');
    }
    box(H, 16.65, 0.16, 0.18, mat.woodLight, hx, 3.4, 37.93, { round: 0.06 });
    addStringLights(H, [hx - 8.05, 3.36, 37.93], [hx + 8.05, 3.36, 37.93], { count: 11, sag: 0.52, size: 0.085 });
    glowLight(hx, 2.6, 36.2, '#ffc681', 22, 11);

    // Outdoor kitchen (left side of porch)
    const kx = -29.15, kz = 34.2;
    box(H, 4.35, 0.9, 1.28, M('#d6b795', { roughness: 0.85 }), kx, 0.61, kz, { round: 0.08 });
    box(H, 4.52, 0.12, 1.4, mat.stoneLight, kx, 1.11, kz, { round: 0.07 });
    for (const dx of [-1.35, -0.45, 0.45, 1.35]) {
      box(H, 0.74, 0.62, 0.04, M('#e9ceb0', { roughness: 0.86 }), kx + dx, 0.59, kz + 0.66, { round: 0.05 });
      ball(H, 0.045, mat.butter, kx + dx + 0.22, 0.64, kz + 0.69, { cast: false });
    }
    // little counter sign and shelf against wall
    box(H, 4.35, 0.1, 0.35, mat.woodLight, kx, 2.05, 33.79, { round: 0.04 });
    for (let i = 0; i < 4; i++) {
      cyl(H, 0.11, 0.13, rr(0.25, 0.38), [M('#f5d183'), M('#e69b86'), M('#a9cb9b'), M('#f8ebd2')][i], kx - 1.5 + i * 0.55, 2.3, 33.8, { seg: 10 });
      if (i < 3) ball(H, 0.1, mat.leaf, kx - 1.5 + i * 0.55, 2.53, 33.8, { cast: false });
    }
    // stove & pot
    box(H, 1.2, 0.06, 0.82, M('#3d464f', { roughness: 0.45, metalness: 0.35 }), kx - 0.55, 1.2, kz - 0.02, { round: 0.04 });
    for (const dx of [-0.3, 0.3]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 18), mat.metalDark); ring.rotation.x = Math.PI / 2; ring.position.set(kx - 0.55 + dx, 1.24, kz - 0.02); H.add(ring); }
    cyl(H, 0.26, 0.22, 0.29, M('#d98c75', { roughness: 0.6 }), kx - 0.55, 1.42, kz - 0.02, { seg: 18 });
    cyl(H, 0.29, 0.29, 0.055, mat.woodLight, kx - 0.55, 1.59, kz - 0.02, { seg: 18 });
    ball(H, 0.065, mat.butter, kx - 0.55, 1.64, kz - 0.02);
    box(H, 0.55, 0.045, 0.055, mat.metalDark, kx - 0.55, 1.67, kz - 0.02);
    // kettle + bowl + cutting board
    ball(H, 0.2, M('#d4ddd9', { roughness: 0.35, metalness: 0.28 }), kx + 0.75, 1.35, kz - 0.05, { sy: 0.85 });
    ball(H, 0.075, mat.metalDark, kx + 0.97, 1.39, kz - 0.05);
    box(H, 0.54, 0.055, 0.38, mat.woodLight, kx + 1.55, 1.2, kz + 0.05, { round: 0.05 });
    cyl(H, 0.17, 0.13, 0.11, M('#f7e9d5', { roughness: 0.6 }), kx + 1.55, 1.28, kz + 0.05, { seg: 16 });
    for (const [dx, cc] of [[-0.07, '#e9766b'], [0.03, '#f2bd58'], [0.09, '#82b677']]) ball(H, 0.065, M(cc, { roughness: 0.6 }), kx + 1.55 + dx, 1.34, kz + 0.05 + dx * 0.5);
    // steam puffs that wake up when the kitchen is used (and a faint always-on one)
    for (let i = 0; i < 4; i++) {
      const m = new THREE.MeshBasicMaterial({ color: '#fff7ed', transparent: true, opacity: 0.0, depthWrite: false });
      const s = new THREE.Mesh(sphereGeo, m); s.position.set(kx - 0.55, 1.75, kz - 0.02); s.scale.setScalar(0.12); H.add(s);
      animated.smoke.push({ mesh: s, phase: i / 4, kind: 'steam', base: new THREE.Vector3(kx - 0.55, 1.72, kz - 0.02) });
    }
    // pot collider
    solidBox(kx - 2.3, kx + 2.3, 33.55, 34.95, 'home-kitchen');

    // tidy console (right)
    const tx = -19.35, tz = 34.05;
    box(H, 2.55, 0.92, 0.72, M('#e5d1b7', { roughness: 0.86 }), tx, 0.62, tz, { round: 0.07 });
    box(H, 2.7, 0.12, 0.84, mat.stoneLight, tx, 1.13, tz, { round: 0.06 });
    box(H, 1.05, 0.58, 0.03, M('#f2e0c7', { roughness: 0.86 }), tx - 0.61, 0.62, tz + 0.38, { round: 0.04 });
    box(H, 1.05, 0.58, 0.03, M('#f2e0c7', { roughness: 0.86 }), tx + 0.61, 0.62, tz + 0.38, { round: 0.04 });
    ball(H, 0.045, mat.butter, tx - 0.23, 0.62, tz + 0.41, { cast: false }); ball(H, 0.045, mat.butter, tx + 0.23, 0.62, tz + 0.41, { cast: false });
    // vase & flowers
    cyl(H, 0.13, 0.18, 0.4, M('#a6c4c3', { roughness: 0.45 }), tx - 0.78, 1.39, tz, { seg: 16 });
    for (let i = 0; i < 5; i++) { const fx = tx - 0.78 + (i - 2) * 0.11; const stem = cyl(H, 0.012, 0.016, 0.55 + i * 0.03, mat.leafDark, fx, 1.78, tz + 0.02, { seg: 5 }); stem.rotation.z = (i - 2) * 0.09; ball(H, 0.095, [M('#ffd078'), M('#f5939f'), M('#fff1dc'), M('#f7b97c'), M('#f5939f')][i], fx + (i - 2) * 0.035, 2.08 + (i % 2) * 0.04, tz + 0.02, { cast: false }); }
    // books & basket
    for (let i = 0; i < 3; i++) box(H, 0.52, 0.09, 0.36, [M('#7d9db7'), M('#f3cda0'), M('#d09888')][i], tx + 0.35, 1.25 + i * 0.095, tz - 0.02, { round: 0.025, ry: (i - 1) * 0.13 });
    cyl(H, 0.27, 0.21, 0.26, M('#d2ab78', { roughness: 0.97 }), tx + 0.97, 1.31, tz, { seg: 12 });
    // broom leaning at wall
    const broom = new THREE.Group(); broom.position.set(-17.42, 0.14, 33.87); broom.rotation.z = -0.14; H.add(broom);
    cyl(broom, 0.035, 0.04, 2.1, mat.woodDark, 0, 1.05, 0, { seg: 8 });
    cone(broom, 0.31, 0.55, M('#e7c27f', { roughness: 0.96 }), 0, 0.3, 0, { seg: 10 });
    box(broom, 0.5, 0.09, 0.14, M('#dca45f', { roughness: 0.9 }), 0, 0.2, 0, { round: 0.04 });
    solidBox(tx - 1.35, tx + 1.35, 33.6, 34.6, 'home-tidy');

    // flower garden to the east (along the side path)
    const gx = -9.95, gz = 32.0;
    for (const dz of [-2.2, 1.75]) {
      box(H, 2.2, 0.56, 3.25, mat.stoneLight, gx, 0.28, gz + dz, { round: 0.12 });
      box(H, 1.95, 0.08, 3.0, mat.soil, gx, 0.58, gz + dz, { cast: false });
      addFlowers(gx, gz + dz, 0.85, 1.35, 36, ['#ffd37a', '#f696a2', '#fff4dd', '#dc91bd', '#f8b97a'], { y: 0.9, raise: 0 });
    }
    // small wooden garden arch
    for (const sz of [-2.4, 2.3]) { box(H, 0.12, 2.45, 0.12, mat.trim, -11.65, 1.26, gz + sz, { round: 0.05 }); }
    box(H, 0.14, 0.14, 5.05, mat.trim, -11.65, 2.5, gz, { round: 0.05 });
    for (let i = 0; i < 11; i++) ball(H, rr(0.11, 0.17), i % 2 ? M('#7fb581', { roughness: 1 }) : M('#f8bdca', { roughness: 0.9 }), -11.58 + rr(-0.06, 0.08), 2.58 + rr(-0.1, 0.15), gz - 2.3 + i * 0.45, { ico: true, cast: false });
    solidBox(gx - 1.2, gx + 1.2, gz - 3.95, gz + 3.5, 'flower-garden');
    // watering can & little potting bench near garden
    const can = new THREE.Group(); can.position.set(-11.15, 0.68, 29.0); H.add(can);
    cyl(can, 0.13, 0.17, 0.33, M('#7eaeb6', { roughness: 0.45, metalness: 0.25 }), 0, 0.18, 0, { seg: 12 });
    cyl(can, 0.035, 0.05, 0.46, M('#7eaeb6', { roughness: 0.45, metalness: 0.25 }), 0.24, 0.28, 0, { seg: 8, rz: -0.85 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 6, 18, Math.PI), M('#7eaeb6', { roughness: 0.45, metalness: 0.25 })); handle.position.set(-0.16, 0.26, 0); handle.rotation.z = Math.PI / 2; can.add(handle);

    // planters & mailbox & trees
    addBush(-14.75, 25.1, 0.75); addBush(-32.9, 24.2, 0.8); addBush(-13.1, 36.95, 0.8);
    addTree(-35.8, 36.6, { kind: 'round', scale: 1.05 });
    addTree(-36.1, 25.0, { kind: 'blossom', scale: 0.95 });
    addTree(-6.1, 36.7, { kind: 'blossom', scale: 0.9 });
    addTree(-5.6, 27.4, { kind: 'round', scale: 0.85 });
    addMailbox(-31.8, 39.15);
    addLamp(-15.95, 38.8, { y: 0.1, height: 2.8 });
    // roses on porch edge
    for (const xx of [-30.6, -17.3]) {
      cyl(H, 0.29, 0.23, 0.36, mat.terracotta, xx, 0.31, 38.3, { seg: 12 });
      for (let i = 0; i < 6; i++) { ball(H, 0.16, i % 2 ? M('#7fb181') : M('#f49baa'), xx + rr(-0.2, 0.2), 0.62 + rr(0, 0.2), 38.3 + rr(-0.15, 0.15), { ico: true, cast: false }); }
    }
    // porch colliders for posts
    solidCircle(-32.05, 37.93, 0.18, 'home-post'); solidCircle(-15.95, 37.93, 0.18, 'home-post');
    // house body
    solidBox(hx - 7.55, hx + 7.55, hz - 5.05, hz + 5.05, 'home');
    // window flower boxes add to instanced garden feeling
    addFlowers(-29.5, 38.2, 2.0, 0.4, 26, ['#ffd37a', '#f696a2', '#fff4dd'], { y: 0.3 });
    addFlowers(-17.6, 38.2, 2.0, 0.4, 26, ['#f696a2', '#fff4dd', '#ffd37a'], { y: 0.3 });
  }

  // Gable roof with ridge running along local X
  function makeGableRoof(width, depth, height, material, overhang = 0.7) {
    const w = width / 2 + overhang, d = depth / 2 + overhang;
    const verts = [
      -w, 0, -d, w, 0, -d, w, height, 0, -w, height, 0, // north slope
      w, 0, d, -w, 0, d, -w, height, 0, w, height, 0, // south slope
      -w, 0, -d, -w, 0, d, -w, height, 0, // west gable
      w, 0, d, w, 0, -d, w, height, 0, // east gable
    ];
    const idx = [0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const roofMaterial = material.clone(); roofMaterial.side = THREE.DoubleSide;
    const m = new THREE.Mesh(geo, roofMaterial); m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  buildHome();

  /* ------------------------------------------------------------------ */
  /*  PARK — 风铃公园                                                    */
  /* ------------------------------------------------------------------ */

  function addWindChime(parent, x, y, z, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    const capMat = mat.woodLight; const tubeMats = [M('#e8c67c', { roughness: 0.3, metalness: 0.55 }), M('#d4d7da', { roughness: 0.26, metalness: 0.65 }), M('#efd8a1', { roughness: 0.4, metalness: 0.45 })];
    cyl(g, 0.21 * scale, 0.24 * scale, 0.06 * scale, capMat, 0, 0, 0, { seg: 14 });
    const strings = new THREE.Group(); g.add(strings);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2; const len = (0.38 + (i % 3) * 0.13) * scale;
      const px = Math.cos(a) * 0.13 * scale, pz = Math.sin(a) * 0.13 * scale;
      cyl(strings, 0.008 * scale, 0.008 * scale, 0.18 * scale, mat.metalDark, px, -0.12 * scale, pz, { seg: 5, cast: false });
      cyl(strings, 0.035 * scale, 0.045 * scale, len, tubeMats[i % tubeMats.length], px, -(0.22 * scale + len / 2), pz, { seg: 7 });
    }
    cyl(strings, 0.012 * scale, 0.012 * scale, 0.74 * scale, mat.metalDark, 0, -0.52 * scale, 0, { seg: 5, cast: false });
    const sail = new THREE.Mesh(new THREE.CircleGeometry(0.11 * scale, 5), M('#f8efe0', { side: THREE.DoubleSide, roughness: 0.8 }));
    sail.position.set(0.08 * scale, -1.03 * scale, 0); sail.rotation.y = Math.PI / 2; strings.add(sail);
    g.userData.swing = { phase: rand() * Math.PI * 2, amp: rr(0.12, 0.28) };
    animated.chimes.push(g);
    return g;
  }

  function buildPark() {
    const P = new THREE.Group(); P.name = 'windchime-park'; group.add(P);
    // lawn
    box(P, 41.4, 0.07, 40.2, M('#97ca89', { roughness: 1 }), -26, 0.004, -25.4, { receive: true, cast: false });
    // perimeter hedges, with a welcome gap at the south gate
    const hedgeMat = M('#6fa778', { roughness: 1 });
    const hedgeMat2 = M('#7eb687', { roughness: 1 });
    const hedge = (cx, cz, w, d, mm = hedgeMat) => {
      box(P, w, 1.02, d, mm, cx, 0.51, cz, { round: 0.34, segments: 3 });
      solidRect(cx, cz, w, d, 'park-hedge');
    };
    hedge(-37.55, -5.1, 19.9, 0.82);
    hedge(-12.35, -5.1, 15.7, 0.82, hedgeMat2);
    hedge(-47.25, -25.5, 0.82, 41.2);
    hedge(-4.95, -25.5, 0.82, 41.2, hedgeMat2);
    hedge(-26.1, -46.15, 43.0, 0.82, hedgeMat2);
    // little pink and cream blossoms on the hedge tops
    for (let i = 0; i < 48; i++) {
      const side = i % 4;
      let x, z;
      if (side === 0) { x = rr(-46.4, -28.2); z = -5.06; }
      else if (side === 1) { x = rr(-19.3, -5.4); z = -5.06; }
      else if (side === 2) { x = -47.22; z = rr(-44.8, -6); }
      else { x = -4.98; z = rr(-44.8, -6); }
      if (Math.abs(x) < 27 && x > -48 && z === -5.06 && x > -20.2 && x < -27.8) continue;
      pushFlower(x, 1.08, z, pick(['#fff0d5', '#ffd3df', '#f6b6c6', '#ffe099']), rr(1.0, 1.55));
    }

    // gate + sign
    for (const sx of [-3.95, 3.95]) {
      box(P, 0.36, 3.65, 0.36, mat.trim, -24 + sx, 1.84, -5.0, { round: 0.1 });
      box(P, 0.7, 0.3, 0.7, mat.stoneLight, -24 + sx, 0.17, -5.0, { round: 0.1 });
      ball(P, 0.2, mat.coral, -24 + sx, 3.82, -5.0);
      solidCircle(-24 + sx, -5.0, 0.28, 'park-gate');
    }
    box(P, 8.6, 0.22, 0.24, mat.trim, -24, 3.13, -5.0, { round: 0.08 });
    makeSign(P, { title: '风铃公园', subtitle: 'WINDCHIME PARK', bg: '#f5f4e4', fg: '#3e6258', accent: '#e29982', motif: 'flower' }, { x: -24, y: 3.55, z: -4.83, w: 5.35, h: 1.25 });
    addWindChime(P, -26.75, 2.2, -4.55, 0.52);
    addWindChime(P, -21.25, 2.28, -4.55, 0.48);
    addStringLights(P, [-27.6, 2.8, -4.86], [-20.4, 2.8, -4.86], { count: 8, sag: 0.3, size: 0.07 });

    // circular pebble court around the fountain
    add(P, new THREE.CircleGeometry(7.55, 56), pathBorder, -27, 0.06, -24, { rx: -Math.PI / 2, cast: false });
    add(P, new THREE.CircleGeometry(7.2, 56), mat.pathLight, -27, 0.069, -24, { rx: -Math.PI / 2, cast: false });
    for (const [r1, r2, color] of [[4.98, 5.18, '#d6b5a4'], [6.15, 6.28, '#b9cfcd'], [6.8, 6.9, '#c9b09c']]) {
      add(P, new THREE.RingGeometry(r1, r2, 64), M(color, { roughness: 0.95 }), -27, 0.078, -24, { rx: -Math.PI / 2, cast: false });
    }
    addPath([[-24, -5.8], [-24, -17.6], [-25.4, -19.3]], 2.9, mat.pathLight, { y: 0.085 });
    addPath([[-30.8, -20.2], [-40.2, -32.7]], 2.45, mat.pathLight, { y: 0.075 });
    addPath([[-21.4, -22.5], [-15.8, -29.7]], 2.25, mat.pathLight, { y: 0.075 });

    // Fountain
    const F = new THREE.Group(); F.position.set(-27, 0.06, -24); P.add(F);
    cyl(F, 3.04, 3.22, 0.44, mat.stone, 0, 0.24, 0, { seg: 40 });
    cyl(F, 2.86, 2.82, 0.12, mat.stoneLight, 0, 0.5, 0, { seg: 40 });
    cyl(F, 2.58, 2.58, 0.06, mat.water, 0, 0.585, 0, { seg: 40 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.17, 10, 48), mat.stoneLight); rim.rotation.x = Math.PI / 2; rim.position.y = 0.62; F.add(rim);
    cyl(F, 0.44, 0.58, 1.36, mat.stone, 0, 1.24, 0, { seg: 18 });
    cyl(F, 1.06, 0.38, 0.34, mat.stoneLight, 0, 1.94, 0, { seg: 28 });
    cyl(F, 0.95, 0.95, 0.06, mat.water, 0, 2.13, 0, { seg: 28 });
    cyl(F, 0.14, 0.21, 0.55, mat.stoneLight, 0, 2.38, 0, { seg: 12 });
    ball(F, 0.19, mat.butter, 0, 2.73, 0);
    for (const [yy, r] of [[0.6, 2.56], [2.12, 0.94], [1.5, 0.6]]) { const ripple = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 5, 48), new THREE.MeshBasicMaterial({ color: '#e9fcff', transparent: true, opacity: 0.38, depthWrite: false })); ripple.rotation.x = Math.PI / 2; ripple.position.y = yy; F.add(ripple); animated.ripples.push({ type: 'fountain', mesh: ripple, phase: rand() * 6, baseScale: 1 }); }
    // water arcs
    const dropMat = new THREE.MeshBasicMaterial({ color: '#e5faff', transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 30; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), dropMat); F.add(d);
      animated.waterJets.push({ mesh: d, angle: (i / 30) * Math.PI * 2 + rr(-0.15, 0.15), phase: (i * 0.381966) % 1, speed: rr(0.36, 0.48), power: rr(0.82, 1.08) });
    }
    for (let i = 0; i < 4; i++) {
      const jet = cyl(F, 0.06, 0.11, 1.0, mat.waterJet, 0, 2.55, 0, { seg: 8, cast: false, open: true });
      jet.userData.jetPhase = i * 1.4; animated.waterJets.push({ mesh: jet, kind: 'jet', phase: i * 1.4 });
    }
    solidCircle(-27, -24, 3.22, 'fountain');

    // Gazebo
    const G = new THREE.Group(); G.position.set(-41, 0.06, -36.5); P.add(G);
    cyl(G, 4.05, 4.15, 0.16, mat.stoneLight, 0, 0.1, 0, { seg: 40 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const px = Math.cos(a) * 3.55, pz = Math.sin(a) * 3.55;
      box(G, 0.2, 3.0, 0.2, mat.trim, px, 1.66, pz, { round: 0.06 }); box(G, 0.46, 0.24, 0.46, mat.trim, px, 0.28, pz, { round: 0.06 }); box(G, 0.4, 0.18, 0.4, mat.trim, px, 3.16, pz, { round: 0.06 });
    }
    cone(G, 4.75, 2.35, M('#73b3a1', { roughness: 0.86 }), 0, 4.36, 0, { seg: 10 });
    const gRim = new THREE.Mesh(new THREE.TorusGeometry(4.12, 0.11, 8, 48), mat.trim); gRim.rotation.x = Math.PI / 2; gRim.position.y = 3.21; G.add(gRim);
    ball(G, 0.25, mat.butter, 0, 5.65, 0);
    cyl(G, 0.045, 0.055, 0.9, mat.metalDark, 0, 6.0, 0, { seg: 8 });
    ball(G, 0.15, mat.coral, 0.08, 6.34, 0);
    // central table with a book and a tiny vase
    cyl(G, 0.62, 0.72, 0.72, M('#f5e6d0', { roughness: 0.86 }), 0, 0.58, 0, { seg: 22 });
    cyl(G, 0.79, 0.79, 0.08, mat.stoneLight, 0, 0.98, 0, { seg: 24 });
    box(G, 0.36, 0.05, 0.28, M('#8eafbf', { roughness: 0.8 }), 0.15, 1.045, 0.1, { ry: -0.35 });
    cyl(G, 0.075, 0.09, 0.22, M('#a9c6c1', { roughness: 0.4 }), -0.27, 1.13, -0.05, { seg: 12 });
    ball(G, 0.09, M('#ffd17a'), -0.27, 1.3, -0.05); ball(G, 0.07, M('#f593a2'), -0.32, 1.27, -0.02);
    solidCircle(-41, -36.5, 0.86, 'gazebo-table');
    for (let i = 0; i < 6; i++) {
      const a1 = (i / 6) * Math.PI * 2 + Math.PI / 6, a2 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
      const p1 = [-41 + Math.cos(a1) * 3.55, 3.15, -36.5 + Math.sin(a1) * 3.55]; const p2 = [-41 + Math.cos(a2) * 3.55, 3.15, -36.5 + Math.sin(a2) * 3.55];
      addStringLights(G, [p1[0] - -41, p1[1] - .06, p1[2] - -36.5], [p2[0] - -41, p2[1] - .06, p2[2] - -36.5], { count: 3, sag: 0.35, size: 0.08 });
    }
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + 0.4; addWindChime(P, -41 + Math.cos(a) * 4.25, 3.1, -36.5 + Math.sin(a) * 4.25, 0.45);
    }

    // Pond with lilies, reeds and two little ducks
    const pond = { x: -11.5, z: -35.5, r: 4.6 };
    add(P, new THREE.CircleGeometry(pond.r, 56), mat.waterDeep, pond.x, 0.075, pond.z, { rx: -Math.PI / 2, cast: false });
    add(P, new THREE.RingGeometry(pond.r - 0.35, pond.r + 0.1, 56), M('#a5cbd9', { transparent: true, opacity: 0.48, roughness: 0.3 }), pond.x, 0.079, pond.z, { rx: -Math.PI / 2, cast: false });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2; const rad = pond.r + rr(-0.05, 0.2);
      const rk = ball(P, rr(0.34, 0.56), i % 3 ? mat.stone : mat.stoneBlue, pond.x + Math.cos(a) * rad, 0.12, pond.z + Math.sin(a) * rad, { ico: true, sy: 0.55, sx: 1.1, sz: 0.85 });
      rk.rotation.y = rand() * 3;
    }
    for (const [lx, lz, sc] of [[-12.6, -34.5, 0.7], [-10.1, -33.9, 0.5], [-13.4, -36.1, 0.4], [-9.2, -36.5, 0.6], [-12.1, -37.5, 0.45]]) {
      cyl(P, 0.38 * sc, 0.4 * sc, 0.03, M('#79b383', { roughness: 0.68 }), lx, 0.105, lz, { seg: 14 });
      for (let k = 0; k < 5; k++) { const a = k * 1.26; ball(P, 0.1 * sc, M('#ffd3dd', { roughness: 0.8 }), lx + Math.cos(a) * 0.12 * sc, 0.17, lz + Math.sin(a) * 0.12 * sc, { ico: true, cast: false }); }
      ball(P, 0.06 * sc, mat.butter, lx, 0.2, lz, { cast: false });
    }
    for (let i = 0; i < 16; i++) {
      const a = rr(0, Math.PI * 2), rad = pond.r - rr(0.0, 0.55); const rx = pond.x + Math.cos(a) * rad, rz = pond.z + Math.sin(a) * rad;
      const hh = rr(0.7, 1.35); cyl(P, 0.022, 0.035, hh, mat.green, rx, 0.08 + hh / 2, rz, { seg: 5, cast: false });
      if (i % 2 === 0) cyl(P, 0.055, 0.065, 0.24, M('#94725b', { roughness: 0.96 }), rx, 0.08 + hh - 0.05, rz, { seg: 8, cast: false });
    }
    for (const [dx, dz, sc] of [[-13.0, -34.2, 1], [-9.9, -36.7, 0.8]]) {
      const duck = new THREE.Group(); duck.position.set(dx, 0.11, dz); P.add(duck);
      ball(duck, 0.28, M('#fff8e7', { roughness: 0.9 }), 0, 0.19, 0, { sx: 1.25, sy: 0.8, sz: 1.0 });
      ball(duck, 0.17, M('#fff8e7', { roughness: 0.9 }), 0.22, 0.4, 0, { sy: 0.95 });
      cone(duck, 0.07, 0.18, M('#e8ad5d', { roughness: 0.8 }), 0.42, 0.36, 0, { rz: -Math.PI / 2, seg: 7 });
      ball(duck, 0.026, mat.metalDark, 0.27, 0.44, 0.13);
      ball(duck, 0.07, M('#fff8e7'), -0.2, 0.3, 0, { sy: 0.6, sz: 0.7 });
      duck.scale.setScalar(sc); duck.rotation.y = rr(-0.6, 0.6);
      animated.ducks.push({ node: duck, phase: rand() * 6, baseY: 0.11, baseX: dx, baseZ: dz });
    }
    solidCircle(pond.x, pond.z, pond.r + 0.25, 'pond');

    // benches
    addBench(-33.4, -18.8, 2.25, { cushion: '#f1c4a9' });
    addBench(-18.9, -20.5, -2.0, {});
    addBench(-31.9, -30.3, 0.4, {});

    // flowering borders around the paths; keep routes clear
    addFlowerBed(-32.4, -7.9, 1.6, 0.75, 32, ['#f7a4b4', '#ffd277', '#fff1dc', '#e993bd']);
    addFlowerBed(-15.6, -7.9, 1.6, 0.75, 32, ['#ffd277', '#fff1dc', '#f7a4b4', '#a4c7ee']);
    addFlowerBed(-34.0, -28.4, 2.2, 1.2, 60, ['#f7a4b4', '#ffd277', '#fff1dc', '#caa7d7', '#f2a071']);
    addFlowerBed(-19.7, -34.8, 1.7, 1.1, 48, ['#ffd277', '#fff1dc', '#f7a4b4', '#b8c5f2']);
    addFlowerBed(-8.1, -16.2, 1.4, 2.0, 50, ['#f7a4b4', '#ffd277', '#fff1dc', '#f2a071']);
    addFlowerBed(-43.1, -18.4, 1.25, 2.0, 40, ['#f7a4b4', '#ffd277', '#fff1dc', '#caa7d7']);
    // grass flower clouds
    for (const [x, z, rx, rz, n] of [[-38, -12.4, 4.0, 1.7, 50], [-26.5, -9.0, 3.4, 1.4, 40], [-11.2, -12.0, 2.5, 2.0, 32], [-32.6, -35.3, 3.2, 1.7, 42], [-24, -40.2, 4.2, 1.9, 55], [-7.5, -29.8, 1.4, 3.0, 28], [-11, -40.4, 2.8, 1.8, 40]]) {
      addFlowers(x, z, rx, rz, n, ['#fff0d5', '#ffd5df', '#ffe09a', '#efb0c3', '#f8e7f0'], { y: 0.2, scale: 0.8 });
    }

    // trees — enough blossom to make the park feel like a held breath
    const treeSpecs = [
      [-43.3, -11.0, 'blossom', 1.18], [-34.6, -8.8, 'blossom', 1.05], [-14.5, -10.0, 'round', 1.05], [-8.7, -12.5, 'blossom', 1.08],
      [-17.2, -15.8, 'blossom', 0.95], [-42.2, -21.0, 'round', 1.08], [-42.8, -27.5, 'blossom', 1.12], [-15.6, -22.5, 'round', 1.0],
      [-7.9, -24.5, 'blossom', 0.95], [-21.4, -34.8, 'round', 1.02], [-20.0, -42.1, 'blossom', 1.13], [-36.5, -43.5, 'round', 1.18],
      [-8.3, -42.0, 'round', 1.02], [-44.5, -43.7, 'blossom', 0.93], [-30.6, -42.3, 'willow', 1.14], [-6.8, -34.5, 'blossom', 0.97],
    ];
    for (const [x, z, kind, sc] of treeSpecs) addTree(x, z, { kind, scale: sc });
    // bushes around the pond and gazebo
    addBushRow(-43.7, -14.0, -44.2, -18.0, 0.8);
    addBush(-20.2, -32.3, 0.75); addBush(-6.8, -30.2, 0.65); addBush(-6.6, -19.0, 0.8); addBush(-45.2, -33.0, 0.7);
    addBush(-28.5, -44.0, 0.8); addBush(-23.0, -44.4, 0.75); addBush(-12.7, -44.1, 0.72);
    addRock(-17.3, -31.9, 0.55); addRock(-6.7, -26.2, 0.4); addRock(-44.1, -30.0, 0.5);

    // lamps
    for (const [x, z, h] of [[-29.1, -6.6, 3.0], [-18.8, -6.6, 3.0], [-26.1, -13.8, 2.9], [-31.6, -19.9, 2.9], [-20.8, -30.0, 2.8], [-37.4, -29.1, 2.9], [-37.2, -34.1, 2.8], [-16.2, -31.1, 2.8], [-22.2, -40.6, 2.8]]) addLamp(x, z, { height: h, y: 0.06 });
    glowLight(-27, 2.3, -24, '#ffd396', 10, 10);
    glowLight(-41, 2.8, -36.5, '#ffcc86', 16, 12);

    // butterflies in the flower borders
    function addButterfly(x, z, color) {
      const g = new THREE.Group(); g.position.set(x, 1.15, z); P.add(g);
      const wm = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.88, toneMapped: false });
      const wingGeo = new THREE.CircleGeometry(0.12, 8); wingGeo.scale(1.5, 0.8, 1);
      const l = new THREE.Mesh(wingGeo, wm); l.position.x = -0.15; l.rotation.y = 0.5; g.add(l);
      const r = new THREE.Mesh(wingGeo, wm); r.position.x = 0.15; r.rotation.y = -0.5; g.add(r);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.1, 3, 5), mat.metalDark); body.rotation.x = Math.PI / 2; g.add(body);
      animated.butterflies.push({ node: g, wingL: l, wingR: r, phase: rand() * 10, cx: x, cz: z, radius: rr(0.7, 1.4), speed: rr(0.3, 0.65), baseY: rr(0.85, 1.5), color });
    }
    addButterfly(-33.0, -28.4, '#fff5d4'); addButterfly(-19.8, -34.6, '#ffe7a6'); addButterfly(-15.8, -8.0, '#ffc1d3'); addButterfly(-32.4, -8.1, '#f5d4ff'); addButterfly(-8.3, -16.4, '#fff3bf'); addButterfly(-24.0, -40.1, '#ffccd8');
  }

  buildPark();

  /* ------------------------------------------------------------------ */
  /*  PLAZA — 晴雨广场 with the flower clock                            */
  /* ------------------------------------------------------------------ */

  function buildPlaza() {
    const PZ = new THREE.Group(); PZ.name = 'qingyu-plaza'; group.add(PZ);
    const cx = 0, cz = 5.5;
    // painted paving texture, generated on a canvas
    const plazaTex = canvasTexture(1024, 1024, (ctx, W, H) => {
      const c = W / 2;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#eadbc5'; ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e1d0b8'; ctx.beginPath(); ctx.arc(c, c, c * 0.92, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0e4d1'; ctx.beginPath(); ctx.arc(c, c, c * 0.88, 0, Math.PI * 2); ctx.fill();
      // 8 soft compass petals
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8; const long = i % 2 === 0;
        ctx.save(); ctx.translate(c, c); ctx.rotate(a);
        ctx.fillStyle = long ? (i % 4 === 0 ? 'rgba(124,165,170,.35)' : 'rgba(230,166,134,.28)') : 'rgba(255,249,235,.5)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(long ? c * 0.81 : c * 0.56, -c * (long ? 0.11 : 0.085)); ctx.lineTo(long ? c * 0.81 : c * 0.56, c * (long ? 0.11 : 0.085)); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,249,238,.75)'; ctx.lineWidth = 5;
      for (const r of [0.38, 0.59, 0.78, 0.9]) { ctx.beginPath(); ctx.arc(c, c, c * r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(168,142,121,.34)'; ctx.lineWidth = 2;
      for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * c * 0.91, c + Math.sin(a) * c * 0.91); ctx.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); ctx.stroke(); }
      // little mosaic dots
      for (let i = 0; i < 200; i++) {
        const a = rand() * Math.PI * 2, r = c * rr(0.4, 0.98);
        ctx.fillStyle = ['rgba(255,247,233,.8)', 'rgba(114,157,165,.45)', 'rgba(224,151,121,.45)', 'rgba(243,201,124,.55)'][i % 4];
        ctx.beginPath(); ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, rr(1.4, 4.2), 0, Math.PI * 2); ctx.fill();
      }
    });
    plazaTex.wrapS = plazaTex.wrapT = THREE.ClampToEdgeWrapping;
    const plazaMat = new THREE.MeshStandardMaterial({ map: plazaTex, transparent: true, roughness: 0.84, metalness: 0.02 });
    wetMats.push(plazaMat);
    const disk = add(PZ, new THREE.CircleGeometry(10.1, 80), plazaMat, cx, 0.071, cz, { rx: -Math.PI / 2, cast: false });
    // stone ring rim
    const rimM = new THREE.Mesh(new THREE.TorusGeometry(10.08, 0.16, 6, 80), mat.stoneLight); rimM.rotation.x = Math.PI / 2; rimM.position.set(cx, 0.07, cz); rimM.receiveShadow = true; PZ.add(rimM);

    // Flower clock
    const clock = new THREE.Group(); clock.position.set(cx, 0, cz); PZ.add(clock);
    cyl(clock, 2.68, 2.92, 0.34, mat.stoneLight, 0, 0.23, 0, { seg: 40 });
    const faceTex = canvasTexture(768, 768, (ctx, W, H) => {
      const c = W / 2; const g = ctx.createRadialGradient(c, c, 20, c, c, c); g.addColorStop(0, '#fff8e8'); g.addColorStop(0.72, '#f6ecd7'); g.addColorStop(1, '#e6d5bb');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c - 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ae8f7a'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(c, c, c * 0.87, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(174,143,122,.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c, c, c * 0.72, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2; const major = i % 5 === 0; const r1 = c * (major ? 0.7 : 0.77), r2 = c * 0.86;
        ctx.strokeStyle = major ? '#8d6f60' : 'rgba(141,111,96,.6)'; ctx.lineWidth = major ? 9 : 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); ctx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); ctx.stroke();
      }
      ctx.fillStyle = '#7c6358'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 70px "Cormorant Garamond", Georgia, serif';
      [['12', -Math.PI / 2], ['3', 0], ['6', Math.PI / 2], ['9', Math.PI]].forEach(([t, a]) => ctx.fillText(t, c + Math.cos(a) * c * 0.59, c + Math.sin(a) * c * 0.59));
      ctx.fillStyle = 'rgba(201,142,118,.14)'; ctx.beginPath(); ctx.arc(c, c, c * 0.23, 0, Math.PI * 2); ctx.fill();
      starPath(ctx, c, c, c * 0.13, 8, 0.38); ctx.fillStyle = 'rgba(196,145,98,.24)'; ctx.fill();
    });
    faceTex.anisotropy = 8;
    const face = add(clock, new THREE.CircleGeometry(2.14, 56), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.8 }), 0, 0.56, 0, { rx: -Math.PI / 2, cast: false });
    const faceRim = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.14, 8, 56), mat.trim); faceRim.rotation.x = Math.PI / 2; faceRim.position.y = 0.57; clock.add(faceRim);
    // ring of real 3D flowers
    const flowerCols = ['#ffcf6b', '#f3969e', '#fff3da', '#f0a3c0', '#f7ba74', '#caa7e0'];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2; const r = 2.42;
      ball(clock, 0.18, M(flowerCols[i % flowerCols.length], { roughness: 0.85 }), Math.cos(a) * r, 0.53, Math.sin(a) * r, { ico: true, sx: 1.08, sy: 0.65, sz: 1.08, cast: false });
      ball(clock, 0.13, M('#7bb082', { roughness: 0.95 }), Math.cos(a + 0.1) * (r + 0.17), 0.45, Math.sin(a + 0.1) * (r + 0.17), { ico: true, sy: 0.55, cast: false });
    }
    const hourHand = new THREE.Group(); hourHand.position.y = 0.62; clock.add(hourHand);
    const hh = box(hourHand, 0.13, 0.045, 0.95, mat.metalDark, 0, 0, -0.33, { round: 0.04, cast: false });
    const minuteHand = new THREE.Group(); minuteHand.position.y = 0.68; clock.add(minuteHand);
    const mh = box(minuteHand, 0.085, 0.04, 1.45, mat.navy, 0, 0, -0.53, { round: 0.03, cast: false });
    ball(clock, 0.17, mat.butter, 0, 0.72, 0, { sy: 0.55 });
    ball(clock, 0.07, mat.coralDeep, 0, 0.79, 0);
    solidCircle(cx, cz, 2.98, 'flower-clock');

    // benches
    addBench(-9.7, 2.8, 1.3, { cushion: '#f4c7a6' });
    addBench(9.5, 10.8, -2.1, {});
    addBench(11.9, 4.5, -1.7, {});
    // signpost with directions
    const sp = new THREE.Group(); sp.position.set(6.1, 0.06, 1.2); PZ.add(sp);
    cyl(sp, 0.11, 0.15, 3.35, mat.woodDark, 0, 1.68, 0, { seg: 10 });
    ball(sp, 0.2, mat.coral, 0, 3.42, 0);
    const destinations = [
      ['↖  风铃公园', '#e7f0db', '#46634e', '#8eb580'], ['↑  晨星创意', '#e4ebf5', '#405778', '#849ec4'],
      ['←  朝露菜场', '#fbe7dc', '#7b4f43', '#e69b7d'], ['→  晴日超市', '#e0f1eb', '#34645c', '#7cb9ad'],
      ['↓  听海栈道', '#e1eef6', '#3f6484', '#82b4d5'], ['↙  晴雨小筑', '#fbeadb', '#6e4d4f', '#e7a281'],
    ];
    destinations.forEach(([text, bg, fg, accent], i) => {
      const tex = canvasTexture(512, 90, (ctx, W, H) => {
        ctx.fillStyle = bg; roundRectPath(ctx, 3, 3, W - 6, H - 6, 22); ctx.fill();
        ctx.fillStyle = accent; roundRectPath(ctx, 12, 16, 10, H - 32, 5); ctx.fill();
        ctx.fillStyle = fg; ctx.font = '700 46px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, 48, H / 2 + 3);
      });
      const board = new THREE.Group(); board.position.set(0.25, 2.65 - i * 0.4, 0.12); board.rotation.y = (i % 2 ? 1 : -1) * 0.06; sp.add(board);
      box(board, 2.15, 0.36, 0.06, mat.trim, 0, 0, -0.02, { round: 0.06, cast: false });
      const f = plane(board, 2.08, 0.34, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), 0, 0, 0.025);
      const b = plane(board, 2.08, 0.34, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), 0, 0, -0.07, { ry: Math.PI });
    });
    solidCircle(6.1, 1.2, 0.3, 'signpost'); ball(sp, 0.16, mat.butter, 0, 0.16, 0);

    // bus shelter 晴雨站
    const bus = new THREE.Group(); bus.position.set(-6.6, 0.05, 15.4); PZ.add(bus);
    box(bus, 4.6, 0.16, 0.22, mat.trim, 0, 2.7, -0.88, { round: 0.06 });
    box(bus, 4.5, 2.45, 0.07, mat.glassBlue, 0, 1.4, -1.0, { cast: false });
    for (const xx of [-2.2, 2.2]) { box(bus, 0.11, 2.7, 0.11, mat.metalDark, xx, 1.35, -0.86, { round: 0.04 }); box(bus, 0.11, 2.7, 0.11, mat.metalDark, xx, 1.35, 0.86, { round: 0.04 }); solidCircle(-6.6 + xx, 16.26, 0.15, 'bus-post'); }
    box(bus, 2.8, 0.14, 0.8, mat.trim, 0, 0.95, -0.55, { round: 0.06 }); box(bus, 2.8, 0.15, 0.12, mat.trim, 0, 1.55, -0.95, { round: 0.05 });
    makeSign(bus, { title: '晴雨站', subtitle: 'SUNNY & RAINY STOP', bg: '#f8f1df', fg: '#526778', accent: '#edab86', motif: 'sun' }, { x: 0, y: 2.35, z: -0.83, w: 2.6, h: 0.65 });
    cyl(bus, 0.18, 0.22, 0.68, M('#5d8e88', { roughness: 0.8 }), 3.15, 0.36, 0.25, { seg: 14 });
    solidRect(-6.6, 15.4, 4.7, 2.0, 'bus-shelter');

    // bunting across the plaza
    const buntColors = ['#ee9e84', '#f4cc7a', '#8bbba8', '#91b4d6', '#f3b3bd', '#fff3da'];
    for (const xx of [-11.8, 11.8]) {
      cyl(PZ, 0.055, 0.075, 3.6, mat.metalDark, xx, 1.8, 0.3, { seg: 8 });
      solidCircle(xx, 0.3, 0.16, 'bunting-pole'); ball(PZ, 0.13, mat.butter, xx, 3.62, 0.3);
    }
    for (let line = 0; line < 2; line++) {
      const y1 = 3.35, zz = 0.3; const sag = 0.85;
      for (let i = 0; i < 30; i++) {
        const t1 = i / 30, t2 = (i + 1) / 30; const x1 = -11.8 + t1 * 23.6, x2 = -11.8 + t2 * 23.6;
        const yy1 = y1 - Math.sin(Math.PI * t1) * sag, yy2 = y1 - Math.sin(Math.PI * t2) * sag;
        if (i % 2 === 0) continue;
        const triShape = new THREE.Shape(); triShape.moveTo(-0.2, 0); triShape.lineTo(0.2, 0); triShape.lineTo(0, -0.42); triShape.closePath();
        const tri = new THREE.Mesh(new THREE.ShapeGeometry(triShape), new THREE.MeshStandardMaterial({ color: buntColors[(i + line * 2) % buntColors.length], roughness: 0.9, side: THREE.DoubleSide }));
        tri.position.set((x1 + x2) / 2, (yy1 + yy2) / 2, zz + line * 0.16); tri.rotation.z = Math.atan2(yy2 - yy1, x2 - x1); tri.castShadow = false; PZ.add(tri);
      }
      // cord
      const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(-11.8 + t * 23.6, y1 - Math.sin(Math.PI * t) * sag, zz + line * 0.16)); }
      const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 4, false), mat.metalDark); cord.castShadow = false; PZ.add(cord);
    }

    // trees, bushes, flowers and lamps around the plaza
    addTree(-11.5, -1.6, { kind: 'blossom', scale: 0.9 }); addTree(11.3, 0.0, { kind: 'round', scale: 1.0 }); addTree(11.6, 13.5, { kind: 'blossom', scale: 0.95 }); addTree(-11.2, 12.7, { kind: 'round', scale: 1.05 });
    addTree(-12.4, 8.6, { kind: 'round', scale: 0.75, collide: true });
    addBush(8.8, 13.8, 0.75); addBush(-3.0, 15.6, 0.55); addBush(3.1, 8.3, 0.42, '#7db58a');
    addFlowerBed(3.2, 10.5, 0.95, 0.55, 22, ['#ffd37a', '#f696a2', '#fff4dd']);
    addFlowerBed(-4.9, 2.7, 0.65, 0.45, 18, ['#ffe09a', '#f7a4b4', '#fff4dd']);
    addFlowers(-9.1, 11.0, 1.7, 1.25, 36, ['#ffd37a', '#f696a2', '#fff4dd', '#caa7e0'], { y: 0.2, scale: 0.8 });
    addFlowers(8.2, 3.0, 1.4, 1.1, 24, ['#ffd37a', '#fff4dd', '#f696a2'], { y: 0.2, scale: 0.8 });
    for (const [x, z, h] of [[-11.0, 5.2, 3.0], [10.7, 6.0, 3.0], [-2.7, -3.4, 2.9], [4.6, 14.3, 2.9]]) addLamp(x, z, { height: h });
    glowLight(0, 3.2, 5.5, '#ffd699', 16, 12);
    // little round topiary trees in pots
    for (const [x, z] of [[4.9, 3.8], [-7.2, 8.0]]) {
      cyl(PZ, 0.34, 0.28, 0.48, mat.terracotta, x, 0.26, z, { seg: 14 });
      cyl(PZ, 0.06, 0.08, 0.65, mat.trunk, x, 0.75, z, { seg: 8 });
      ball(PZ, 0.48, M('#80b580', { roughness: 1 }), x, 1.38, z, { ico: true });
      solidCircle(x, z, 0.3, 'topiary');
    }
    animated.flowerClock = { hourHand, minuteHand };
  }

  buildPlaza();

  /* ------------------------------------------------------------------ */
  /*  COMPANY — 晨星创意 & the open-air inspiration terrace              */
  /* ------------------------------------------------------------------ */

  function buildCompany() {
    const C = new THREE.Group(); C.name = 'aurora-creative'; group.add(C);
    const deckTex = plankTexture('#d8bfa1', '#b29272', false); deckTex.repeat.set(21, 6);
    const deckMat = makeWetMaterial(new THREE.MeshStandardMaterial({ map: deckTex, color: '#fff6e8', roughness: 0.9 }));
    wetMats.push(deckMat);
    box(C, 40.6, 0.14, 12.2, deckMat, 24.75, 0.07, -18.7, { receive: true });
    box(C, 40.6, 0.22, 0.22, mat.trim, 24.75, 0.14, -12.66, { round: 0.06 });
    // little step / threshold along the forecourt edge
    box(C, 8.0, 0.1, 0.7, mat.pathLight, 25, 0.04, -12.3, { round: 0.04 });

    const wall = M('#f4eee4', { roughness: 0.88 });
    const wallShade = M('#e7dfd3', { roughness: 0.9 });
    const officeGlass = new THREE.MeshStandardMaterial({ color: '#6f9fbe', roughness: 0.16, metalness: 0.38, emissive: '#ffd18e', emissiveIntensity: 0.18 });
    specialMats.officeGlass = officeGlass;
    // tower block
    box(C, 14.6, 19.25, 19.35, wall, 28.7, 0.14 + 9.625, -35.2, { round: 0.22, segments: 3 });
    box(C, 14.9, 0.36, 19.65, mat.trim, 28.7, 19.42, -35.2, { round: 0.08 });
    // glass wing
    box(C, 7.2, 14.2, 17.0, wallShade, 39.6, 0.14 + 7.1, -34.5, { round: 0.2, segments: 3 });
    box(C, 7.5, 0.34, 17.3, mat.trim, 39.6, 14.4, -34.5, { round: 0.08 });
    // vertical blue accent on the east wing
    box(C, 0.12, 13.4, 0.18, M('#799cc2', { roughness: 0.72 }), 43.22, 7.28, -30.0, { round: 0.04 });
    box(C, 0.12, 13.4, 0.18, M('#799cc2', { roughness: 0.72 }), 43.22, 7.28, -38.5, { round: 0.04 });

    // front curtain wall (cool glass) with a grid of crisp white frames
    const glassZ = -25.43;
    box(C, 11.9, 13.15, 0.12, officeGlass, 28.7, 12.5, glassZ, { cast: false });
    for (const gx of [22.85, 25.78, 28.7, 31.62, 34.55]) box(C, 0.14, 13.3, 0.23, mat.trim, gx, 12.5, glassZ + 0.04, { cast: false });
    for (const gy of [6.0, 9.3, 12.6, 15.9, 19.08]) box(C, 11.95, 0.17, 0.23, mat.trim, 28.7, gy, glassZ + 0.04, { cast: false });
    // a few lit office windows at any hour (they glow brighter at night)
    for (const [cx, cy, w, h, mm] of [[24.3, 7.65, 2.45, 2.75, mat.glassWarmSoft], [33.1, 10.95, 2.45, 2.75, mat.glassWarm], [24.3, 14.25, 2.45, 2.75, mat.glassWarmSoft], [33.1, 17.55, 2.45, 2.75, mat.glassWarm], [30.2, 7.65, 2.45, 2.75, mat.glassWarmSoft]]) {
      box(C, w, h, 0.09, mm, cx, cy, glassZ + 0.08, { cast: false });
      box(C, 0.07, h, 0.13, mat.trim, cx, cy, glassZ + 0.14, { cast: false });
    }
    // window reflections
    for (let i = 0; i < 8; i++) {
      const rx = 22.95 + i * 1.62; box(C, 0.06, 3.2 + (i % 3) * 0.7, 0.03, new THREE.MeshBasicMaterial({ color: '#d5edff', transparent: true, opacity: 0.2, toneMapped: false }), rx, 12.7 + (i % 2) * 1.8, glassZ + 0.14, { cast: false });
    }
    // west face windows (visible while walking up from the plaza)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
      const yy = 7.7 + r * 3.25, zz = -31.0 - k * 4.4;
      box(C, 0.1, 2.35, 2.55, r === 1 && k === 0 ? mat.glassWarmSoft : officeGlass, 21.36, yy, zz, { cast: false });
      box(C, 0.16, 2.48, 0.11, mat.trim, 21.31, yy, zz, { cast: false });
    }
    // glass wing curtain wall
    const wingZ = -25.91;
    box(C, 6.15, 12.65, 0.11, officeGlass, 39.6, 7.18, wingZ, { cast: false });
    for (const gx of [36.6, 38.1, 39.6, 41.1, 42.6]) box(C, 0.12, 12.8, 0.21, mat.trim, gx, 7.18, wingZ + 0.03, { cast: false });
    for (const gy of [1.3, 4.25, 7.15, 10.1, 13.1]) box(C, 6.2, 0.14, 0.21, mat.trim, 39.6, gy, wingZ + 0.03, { cast: false });
    for (const [cx, cy] of [[37.35, 5.7], [40.35, 11.6], [41.85, 8.6], [37.35, 11.6]]) box(C, 1.32, 2.55, 0.09, mat.glassWarmSoft, cx, cy, wingZ + 0.08, { cast: false });
    // gentle blue horizontal ledges
    box(C, 14.82, 0.14, 19.55, M('#8ca6c1', { roughness: 0.62 }), 28.7, 5.75, -35.2);
    box(C, 7.42, 0.14, 17.2, M('#8ca6c1', { roughness: 0.62 }), 39.6, 4.0, -34.5);

    // lobby band
    box(C, 14.65, 0.3, 0.26, mat.trim, 28.7, 4.1, -25.35, { round: 0.05 });
    for (const [x, w] of [[24.0, 4.4], [34.55, 4.4]]) {
      box(C, w, 3.2, 0.1, mat.glassWarmSoft, x, 2.28, -25.39, { cast: false });
      for (const dx of [-w / 2, 0, w / 2]) box(C, 0.13, 3.35, 0.21, mat.trim, x + dx, 2.28, -25.32, { cast: false });
      box(C, w + 0.05, 0.16, 0.21, mat.trim, x, 2.28, -25.32, { cast: false });
      box(C, w + 0.1, 0.2, 0.26, mat.trim, x, 0.78, -25.32, { cast: false });
    }
    // entrance doors centered at x=31
    box(C, 3.75, 3.45, 0.3, mat.trim, 31.0, 2.0, -25.28, { round: 0.06 });
    for (const [x, w] of [[30.05, 1.55], [31.95, 1.55]]) {
      box(C, w, 2.95, 0.12, M('#7ea8bf', { roughness: 0.16, metalness: 0.35, emissive: '#ffd18e', emissiveIntensity: 0.42 }), x, 1.82, -25.12, { cast: false });
      box(C, 0.055, 0.62, 0.08, mat.butter, x > 31 ? x - 0.55 : x + 0.55, 1.55, -25.03, { cast: false });
    }
    box(C, 0.1, 3.05, 0.17, mat.trim, 31.0, 1.82, -25.1, { cast: false });
    // canopy
    box(C, 9.9, 0.22, 3.15, mat.trim, 31.0, 4.22, -23.8, { round: 0.18, segments: 3 });
    for (const x of [26.4, 35.6]) { box(C, 0.22, 3.95, 0.22, mat.trim, x, 2.12, -22.38, { round: 0.06 }); solidCircle(x, -22.38, 0.2, 'canopy-pillar'); }
    for (let i = 0; i < 9; i++) { const spot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), mat.bulb); spot.rotation.x = Math.PI / 2; spot.position.set(27.6 + i * 0.85, 4.1, -23.7); C.add(spot); }
    makeSign(C, { title: '晨星创意', subtitle: 'AURORA CREATIVE', bg: '#f7f2e8', fg: '#365176', accent: '#7398c2', motif: 'sun', titleSize: 92 }, { x: 28.7, y: 5.15, z: -25.15, w: 8.75, h: 1.46 });
    // white star emblem beside the entrance
    const star = new THREE.Group(); star.position.set(38.1, 3.35, -25.06); C.add(star);
    cyl(star, 0.66, 0.66, 0.1, mat.trim, 0, 0, 0, { rx: Math.PI / 2, seg: 28 });
    const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.19 : 0.45; if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    const starMesh = new THREE.Mesh(new THREE.ShapeGeometry(starShape), M('#e5ae5f', { roughness: 0.5, metalness: 0.2 })); starMesh.position.z = 0.07; star.add(starMesh);

    // rooftop garden + solar panels
    for (const [x, z, sc] of [[24.2, -34.2, 0.6], [29.4, -40.2, 0.72], [33.5, -29.5, 0.55], [39.3, -31.4, 0.5]]) { cyl(C, 0.54, 0.4, 0.3, mat.stoneLight, x, 19.78, z, { seg: 14 }); ball(C, sc, M('#7bb085', { roughness: 1 }), x, 20.16 + sc * 0.1, z, { ico: true }); }
    for (const [x, z, ry] of [[37.9, -30.8, -0.18], [40.6, -30.8, -0.18], [37.9, -37.8, -0.18], [40.6, -37.8, -0.18]]) {
      const panel = box(C, 2.1, 0.08, 1.25, M('#3d5b7a', { roughness: 0.22, metalness: 0.4 }), x, 14.96, z, { rx: -0.24, ry, cast: false });
      box(C, 2.18, 0.05, 0.05, mat.trim, x, 15.24, z + 0.35, { cast: false });
    }

    // ---- terrace furniture ----
    // personal desk
    const desk = new THREE.Group(); desk.position.set(9.4, 0.14, -19.9); C.add(desk);
    box(desk, 3.05, 0.12, 1.48, M('#e5c59f', { roughness: 0.82 }), 0, 0.98, 0, { round: 0.08 });
    for (const sx of [-1.3, 1.3]) for (const sz of [-0.55, 0.55]) box(desk, 0.1, 0.92, 0.1, mat.woodDark, sx, 0.46, sz, { round: 0.04 });
    // monitor
    const screenTex = canvasTexture(768, 448, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e8f2fc'); g.addColorStop(1, '#fbeee0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#405a7d'; roundRectPath(ctx, 42, 40, W - 84, 86, 20); ctx.fill();
      ctx.fillStyle = '#fdf7ee'; ctx.font = '700 42px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.fillText('晨星创意 · 今日文档', 68, 98);
      ctx.fillStyle = '#f6f8fa'; roundRectPath(ctx, 42, 152, W - 84, 242, 18); ctx.fill();
      ctx.fillStyle = '#7e8fa4'; for (let i = 0; i < 5; i++) { roundRectPath(ctx, 75, 186 + i * 37, i === 0 ? 450 : 300 + (i % 3) * 90, 14, 7); ctx.fill(); }
      ctx.fillStyle = '#e6a685'; starPath(ctx, W - 128, 92, 24, 5, 0.45); ctx.fill();
      ctx.fillStyle = '#507fa6'; ctx.beginPath(); ctx.arc(W - 94, 354, 46, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff5e2'; ctx.font = '700 24px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.fillText('知夏', W - 94, 362);
    });
    const monitor = new THREE.Group(); monitor.position.set(0, 1.5, -0.27); monitor.rotation.x = -0.08; desk.add(monitor);
    box(monitor, 1.66, 0.99, 0.1, mat.metalDark, 0, 0.18, 0, { round: 0.07 });
    plane(monitor, 1.47, 0.83, new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0, 0.18, 0.058);
    cyl(desk, 0.075, 0.1, 0.3, mat.metalDark, 0, 1.17, -0.27, { seg: 10 }); box(desk, 0.52, 0.055, 0.38, mat.metalDark, 0, 1.03, -0.27, { round: 0.04 });
    // keyboard, mouse, mug, notebook, tiny plant
    box(desk, 0.92, 0.04, 0.27, mat.trim, -0.05, 1.06, 0.28, { round: 0.035, ry: 0.04 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ball(desk, 0.025, M('#9ca5ae', { roughness: 0.6 }), -0.38 + i * 0.19, 1.085, 0.2 + j * 0.07, { sy: 0.35, cast: false });
    ball(desk, 0.085, mat.trim, 0.65, 1.075, 0.28, { sy: 0.38, cast: false });
    cyl(desk, 0.1, 0.085, 0.23, M('#f1c26b', { roughness: 0.6 }), 1.14, 1.17, -0.28, { seg: 14 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 16, Math.PI), M('#f1c26b', { roughness: 0.6 })); handle.position.set(1.25, 1.17, -0.28); handle.rotation.z = -Math.PI / 2; desk.add(handle);
    box(desk, 0.54, 0.06, 0.4, M('#899fba', { roughness: 0.8 }), -1.02, 1.07, 0.12, { round: 0.04, ry: 0.18 });
    cyl(desk, 0.13, 0.16, 0.25, mat.terracotta, 1.08, 1.15, 0.3, { seg: 12 });
    for (let i = 0; i < 5; i++) { const leaf = ball(desk, 0.16, M('#79ad7d', { roughness: 1 }), 1.08 + Math.cos(i * 1.25) * 0.11, 1.42 + (i % 2) * 0.08, 0.3 + Math.sin(i * 1.25) * 0.11, { ico: true, sy: 0.9, cast: false }); }
    solidRect(9.4, -19.9, 3.25, 1.65, 'company-desk');
    addChair(C, 9.4, -18.2, 0.08, '#d9b68e');

    // meeting table
    const meet = new THREE.Group(); meet.position.set(15.6, 0.14, -19.5); C.add(meet);
    cyl(meet, 1.52, 1.52, 0.12, M('#f1e0c5', { roughness: 0.8 }), 0, 0.98, 0, { seg: 32 });
    cyl(meet, 0.18, 0.45, 0.9, mat.metalDark, 0, 0.5, 0, { seg: 16 });
    const mintRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 8, 40), M('#7db7a9', { roughness: 0.65 })); mintRing.rotation.x = Math.PI / 2; mintRing.position.y = 1.03; meet.add(mintRing);
    // papers, cups, little flower vase and a tablet
    for (const [x, z, ry] of [[-0.48, 0.35, 0.2], [0.52, -0.26, -0.4], [0.14, 0.72, 0.05]]) box(meet, 0.42, 0.025, 0.31, mat.trim, x, 1.07, z, { ry, round: 0.02 });
    for (const [x, z, col] of [[-0.23, -0.35, '#f0b66a'], [0.35, 0.4, '#a8c6c0']]) { cyl(meet, 0.085, 0.07, 0.17, M(col, { roughness: 0.6 }), x, 1.13, z, { seg: 12 }); }
    cyl(meet, 0.08, 0.1, 0.22, M('#a7c6c2', { roughness: 0.4 }), 0.1, 1.16, -0.75, { seg: 12 });
    ball(meet, 0.095, M('#f7adbb'), 0.1, 1.35, -0.75); ball(meet, 0.08, M('#ffd277'), 0.19, 1.32, -0.72);
    box(meet, 0.56, 0.04, 0.38, mat.metalDark, -0.15, 1.065, -0.55, { ry: -0.2, round: 0.03 });
    for (const [ang, ry] of [[0, 0], [Math.PI / 2, -Math.PI / 2], [Math.PI, Math.PI], [-Math.PI / 2, Math.PI / 2]]) {
      const r = 2.25; addChair(C, 15.6 + Math.cos(ang) * r, -19.5 + Math.sin(ang) * r, ry + Math.PI, '#d8b78f');
    }
    solidCircle(15.6, -19.5, 1.72, 'company-meeting');

    // tea cart
    const tea = new THREE.Group(); tea.position.set(37.4, 0.14, -20.3); C.add(tea);
    box(tea, 2.85, 0.1, 1.05, M('#e3c49f', { roughness: 0.82 }), 0, 1.0, 0, { round: 0.07 });
    box(tea, 2.85, 0.08, 0.86, M('#cfaa83', { roughness: 0.86 }), 0, 0.36, 0, { round: 0.06 });
    for (const sx of [-1.25, 1.25]) for (const sz of [-0.4, 0.4]) { box(tea, 0.07, 0.96, 0.07, mat.woodDark, sx, 0.52, sz, { round: 0.03 }); const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 14), mat.metalDark); wheel.rotation.y = Math.PI / 2; wheel.position.set(sx, 0.14, sz); tea.add(wheel); }
    // kettle, teapot, cups, tea tins, tray
    ball(tea, 0.26, M('#d5ddd6', { roughness: 0.3, metalness: 0.28 }), -0.82, 1.28, 0, { sy: 0.82 });
    ball(tea, 0.07, mat.metalDark, -0.55, 1.3, 0); cyl(tea, 0.035, 0.05, 0.32, mat.metalDark, -1.08, 1.3, 0, { rz: -0.9, seg: 8 });
    const h2 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 16, Math.PI), mat.metalDark); h2.position.set(-0.82, 1.45, 0); tea.add(h2);
    ball(tea, 0.22, M('#f2e7d2', { roughness: 0.4 }), -0.05, 1.26, 0.05, { sy: 0.82 }); ball(tea, 0.06, mat.coral, -0.05, 1.49, 0.05); cone(tea, 0.07, 0.2, M('#f2e7d2', { roughness: 0.4 }), 0.22, 1.27, 0.05, { rz: -1.0, seg: 9 });
    for (let i = 0; i < 3; i++) { cyl(tea, 0.1, 0.085, 0.16, M(i % 2 ? '#f7e4c4' : '#a7c6bd', { roughness: 0.55 }), 0.45 + i * 0.3, 1.14, 0.26 + (i % 2) * 0.08, { seg: 14 }); }
    for (const [x, c] of [[0.86, '#df9b80'], [1.1, '#e9c063'], [1.3, '#95b9a6']]) { box(tea, 0.19, 0.26, 0.19, M(c, { roughness: 0.6 }), x, 1.19, -0.28, { round: 0.04 }); }
    box(tea, 1.0, 0.04, 0.62, M('#8aa5ba', { roughness: 0.8 }), -0.35, 1.07, 0.15, { round: 0.04 });
    // little tea flag on the cart
    cyl(tea, 0.03, 0.04, 1.75, mat.woodDark, 1.36, 1.95, -0.44, { seg: 7 });
    const flagTex = canvasTexture(256, 200, (ctx, W, H) => { ctx.fillStyle = '#f9efd9'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#d69575'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, W - 12, H - 12); ctx.fillStyle = '#7a5b50'; ctx.textAlign = 'center'; ctx.font = '700 68px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.fillText('热茶', W / 2, 92); ctx.font = '600 32px Georgia'; ctx.fillText('TAKE A BREATH', W / 2, 152); });
    plane(tea, 0.72, 0.56, new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide, toneMapped: false }), 1.7, 2.58, -0.44);
    box(tea, 0.74, 0.06, 0.06, mat.woodDark, 1.69, 2.87, -0.44, { cast: false });
    solidRect(37.4, -20.3, 3.05, 1.2, 'company-tea');

    // planters + trees on the terrace
    function addPlanter(x, z, pole = false) {
      cyl(C, 0.48, 0.38, 0.62, mat.trim, x, 0.45, z, { seg: 18 });
      cyl(C, 0.45, 0.45, 0.06, mat.soil, x, 0.775, z, { seg: 18 });
      cyl(C, 0.055, 0.075, 1.35, mat.trunk, x, 1.42, z, { seg: 8 });
      for (let i = 0; i < 5; i++) ball(C, 0.42 + (i % 2) * 0.13, [M('#77ad7c'), M('#8fbd87'), M('#689d73')][i % 3], x + rr(-0.3, 0.3), 2.24 + rr(-0.2, 0.32), z + rr(-0.25, 0.25), { ico: true, sy: 0.92 });
      if (pole) cyl(C, 0.035, 0.045, 2.65, mat.metalDark, x, 2.0, z, { seg: 7 });
      solidCircle(x, z, 0.5, 'company-planter');
    }
    for (const [x, z, p] of [[5.3, -13.7, true], [44.3, -13.7, true], [5.3, -23.9, false], [44.3, -23.9, false]]) addPlanter(x, z, p);
    addStringLights(C, [5.3, 3.28, -13.7], [44.3, 3.28, -13.7], { count: 25, sag: 1.05, size: 0.075 });
    addBush(12.8, -23.1, 0.55); addBush(19.6, -23.5, 0.6); addBush(24.4, -22.9, 0.48);
    // bench near the west edge
    addBench(13.0, -22.2, 0.25, { y: 0.16, cushion: '#e7c1ab' });
    // blue welcome mat
    box(C, 3.2, 0.035, 1.4, M('#d5b8a3', { roughness: 0.96 }), 31, 0.16, -22.9, { round: 0.03 });
    glowLight(31, 3.2, -22.7, '#ffd08a', 25, 14);
    glowLight(9.4, 2.3, -19.2, '#ffd190', 12, 8);
    glowLight(37.4, 2.0, -19.4, '#ffd08a', 11, 8);
    // the building footprint
    solidBox(21.1, 43.5, -45.7, -25.1, 'company');
    // a distant echo of the company name on a little flag near the path
    cyl(C, 0.035, 0.05, 3.0, mat.metalDark, 4.0, 1.5, -13.7, { seg: 7 });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.62), new THREE.MeshStandardMaterial({ map: signTexture({ title: 'AURORA', subtitle: '', bg: '#5e7eaa', fg: '#fff7e8', accent: '#f4ce80', motif: 'sun', titleSize: 112 }), side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(4.53, 2.7, -13.7); C.add(flag);
    solidCircle(4.0, -13.7, 0.16, 'company-flag');
  }

  function addChair(parent, x, z, ry = 0, color = '#d9b68e') {
    const g = new THREE.Group(); g.position.set(x, 0.14, z); g.rotation.y = ry; parent.add(g);
    const mm = M(color, { roughness: 0.85 });
    box(g, 0.58, 0.1, 0.56, mm, 0, 0.57, 0, { round: 0.08 });
    box(g, 0.58, 0.57, 0.1, mm, 0, 0.93, -0.25, { round: 0.08 });
    for (const sx of [-0.22, 0.22]) for (const sz of [-0.2, 0.2]) box(g, 0.055, 0.54, 0.055, mat.metalDark, sx, 0.28, sz, { round: 0.02 });
    return g;
  }

  buildCompany();

  /* ------------------------------------------------------------------ */
  /*  WET MARKET — 朝露菜场                                              */
  /* ------------------------------------------------------------------ */

  function miniLabel(text, bg = '#fff8e8', fg = '#6b4d40', accent = '#e89679') {
    const tex = canvasTexture(512, 150, (ctx, W, H) => {
      ctx.fillStyle = bg; roundRectPath(ctx, 4, 4, W - 8, H - 8, 26); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.globalAlpha = 0.55; roundRectPath(ctx, 12, 12, W - 24, H - 24, 20); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 62px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.fillText(text, W / 2, H / 2 + 3);
    });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  }

  function produceBasket(parent, x, y, z, color, variant = 'tomato', count = 7) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    const basketMat = M('#c79e68', { roughness: 0.96 });
    cyl(g, 0.48, 0.37, 0.3, basketMat, 0, 0, 0, { seg: 18, open: true });
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.37, 18), basketMat); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -0.145; g.add(bottom);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 24), M('#b28855', { roughness: 0.93 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.15; g.add(rim);
    for (let i = 0; i < 3; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.44 - i * 0.025, 0.02, 5, 22), M('#a67b49', { roughness: 0.93 })); band.rotation.x = Math.PI / 2; band.position.y = -0.07 + i * 0.08; g.add(band); }
    const cMat = M(color, { roughness: variant === 'eggplant' || variant === 'grape' ? 0.45 : 0.72 });
    if (variant === 'leafy') {
      for (let i = 0; i < count; i++) {
        const leaf = ball(g, 0.27, i % 2 ? M('#72a965', { roughness: 0.94 }) : M('#92c46d', { roughness: 0.94 }), rr(-0.25, 0.25), 0.27 + rr(-0.04, 0.14), rr(-0.22, 0.22), { ico: true, sy: 0.62, sz: 1.3, cast: true }); leaf.rotation.set(rr(-0.5, 0.5), rand() * 3, rr(-0.5, 0.5));
      }
    } else if (variant === 'corn') {
      for (let i = 0; i < 5; i++) { const c = ball(g, 0.2, M('#f2c950', { roughness: 0.72 }), -0.24 + i * 0.12, 0.3 + (i % 2) * 0.08, rr(-0.16, 0.16), { sy: 0.55, sz: 2.1, ico: true }); c.rotation.y = rr(-0.5, 0.5); }
      for (let i = 0; i < 4; i++) { const leaf = ball(g, 0.19, M('#8fbd68'), rr(-0.3, 0.3), 0.28, rr(-0.2, 0.2), { ico: true, sy: 0.45, sz: 1.6 }); leaf.rotation.y = rr(-1, 1); }
    } else if (variant === 'eggplant') {
      for (let i = 0; i < count; i++) { const e = ball(g, 0.16, cMat, rr(-0.24, 0.24), 0.26 + rr(0, 0.12), rr(-0.22, 0.22), { sx: 0.9, sy: 0.82, sz: 1.65 }); e.rotation.y = rr(0, 3); ball(g, 0.055, M('#72975d'), e.position.x + 0.04, e.position.y + 0.14, e.position.z + 0.23 * Math.cos(e.rotation.y), { cast: false }); }
    } else if (variant === 'mushroom') {
      for (let i = 0; i < count; i++) { const xx = rr(-0.25, 0.25), zz = rr(-0.22, 0.22), yy = 0.26 + (i % 3) * 0.045; cyl(g, 0.06, 0.075, 0.16, M('#f7ecd8', { roughness: 0.85 }), xx, yy, zz, { seg: 9 }); ball(g, 0.16, M('#c9a27e', { roughness: 0.87 }), xx, yy + 0.12, zz, { sy: 0.45, ico: true }); }
    } else if (variant === 'watermelon') {
      for (let i = 0; i < 2; i++) { const wm = ball(g, 0.33, M('#6ead72', { roughness: 0.8 }), i ? 0.15 : -0.17, 0.34, i ? -0.05 : 0.1, { sy: 0.9, sz: 1.12 }); const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.022, 5, 18), M('#427d59', { roughness: 0.8 })); stripe.rotation.y = 0.5; stripe.position.copy(wm.position); g.add(stripe); }
    } else if (variant === 'orange' || variant === 'lemon' || variant === 'apple' || variant === 'tomato' || variant === 'peach') {
      const pal = variant === 'lemon' ? ['#f3d35f', '#f8df76'] : variant === 'apple' ? ['#d86e64', '#e99779'] : variant === 'peach' ? ['#f2aa8d', '#f7c0a2'] : variant === 'orange' ? ['#f0a14e', '#f5b55e'] : ['#e36f61', '#f28b70'];
      for (let i = 0; i < count; i++) {
        const ang = i * 2.4, rad = 0.13 + (i % 3) * 0.085; ball(g, 0.145, M(pal[i % 2], { roughness: 0.67 }), Math.cos(ang) * rad, 0.26 + (i % 2) * 0.1, Math.sin(ang) * rad, { sy: variant === 'lemon' ? 0.9 : 1 });
        if (i % 3 === 0) ball(g, 0.055, M('#5d9163', { roughness: 0.9 }), Math.cos(ang) * rad, 0.44 + (i % 2) * 0.06, Math.sin(ang) * rad, { ico: true, cast: false });
      }
    } else if (variant === 'grape') {
      for (let i = 0; i < 12; i++) ball(g, 0.1, i % 2 ? M('#8d77a7', { roughness: 0.52 }) : M('#a38bbc', { roughness: 0.52 }), rr(-0.2, 0.2), 0.25 + rr(0, 0.23), rr(-0.2, 0.2), { cast: false });
    } else {
      for (let i = 0; i < count; i++) ball(g, 0.16, cMat, rr(-0.24, 0.24), 0.25 + rr(0, 0.12), rr(-0.22, 0.22), {});
    }
    return g;
  }

  function buildMarket() {
    const MK = new THREE.Group(); MK.name = 'morning-dew-market'; group.add(MK);
    const floorTex = canvasTexture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#eedfc8'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { if ((i + j) % 2 === 0) { ctx.fillStyle = 'rgba(213,156,128,.23)'; ctx.fillRect(i * 64, j * 64, 64, 64); } ctx.strokeStyle = 'rgba(151,125,105,.25)'; ctx.lineWidth = 2; ctx.strokeRect(i * 64, j * 64, 64, 64); }
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 3);
    const floorMat = makeWetMaterial(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.86 })); wetMats.push(floorMat);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18.35, 15.5), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(-36, 0.091, 10.4); floor.receiveShadow = true; MK.add(floor);
    box(MK, 18.7, 0.1, 15.8, mat.stone, -36, 0.035, 10.4, { round: 0.12, receive: true, cast: false });

    // walls
    const woodPanel = M('#e6cfb0', { roughness: 0.9 });
    box(MK, 18.5, 4.0, 0.3, woodPanel, -36, 2.12, 2.75, { round: 0.08 });
    box(MK, 18.5, 0.95, 0.34, M('#89ad99', { roughness: 0.88 }), -36, 0.65, 2.75, { round: 0.06 });
    box(MK, 0.28, 3.6, 15.2, woodPanel, -45.05, 1.94, 10.4, { round: 0.06 });
    box(MK, 0.28, 3.6, 15.2, woodPanel, -26.95, 1.94, 10.4, { round: 0.06 });
    box(MK, 0.31, 0.85, 15.2, M('#89ad99', { roughness: 0.88 }), -45.02, 0.59, 10.4, { round: 0.04 });
    box(MK, 0.31, 0.85, 15.2, M('#89ad99', { roughness: 0.88 }), -26.98, 0.59, 10.4, { round: 0.04 });
    solidBox(-45.3, -26.7, 2.5, 3.0, 'market-back'); solidBox(-45.3, -44.8, 2.5, 18.3, 'market-left'); solidBox(-27.2, -26.7, 2.5, 18.3, 'market-right');
    // little shelves on the back wall with jars & hanging dried herbs
    for (const sy of [1.95, 2.75]) { box(MK, 13.0, 0.1, 0.35, mat.woodLight, -36, sy, 3.02, { round: 0.04 }); for (let i = 0; i < 12; i++) cyl(MK, rr(0.07, 0.13), 0.11, rr(0.18, 0.3), [M('#e8b771'), M('#88b2a2'), M('#e18a75'), M('#f4e2b9')][i % 4], -41.6 + i * 1.03, sy + 0.2, 3.02, { seg: 10 }); }
    for (let i = 0; i < 7; i++) { const hx = -42 + i * 2.05; cyl(MK, 0.015, 0.015, 0.55, mat.woodDark, hx, 4.25, 3.1, { seg: 5 }); ball(MK, 0.22, i % 2 ? M('#7ba47e', { roughness: 1 }) : M('#be8e68', { roughness: 0.96 }), hx, 3.93, 3.1, { ico: true, sy: 1.35, sz: 0.46 }); }

    // The central aisle stays open to the sky, so the camera can always look down into the stalls.
    // Each stall has its own striped awning; the welcome gate carries the big sign.
    box(MK, 19.3, 0.24, 0.24, mat.woodDark, -36, 4.62, 18.36, { round: 0.05 });
    makeSign(MK, { title: '朝露菜场', subtitle: 'MORNING DEW MARKET', bg: '#fff4e2', fg: '#7c5142', accent: '#86ab8e', motif: 'leaf', titleSize: 104 }, { x: -36, y: 5.48, z: 18.46, w: 7.9, h: 1.52 });
    // old timber roof framework above the entrance only (open in the middle)
    for (const [bx, bz, ry] of [[-43.0, 11.5, 0.2], [-29.0, 11.5, -0.2]]) {
      const beam = box(MK, 0.15, 0.15, 14.0, mat.woodDark, bx, 4.38, bz, { round: 0.04 });
      beam.rotation.y = ry; beam.rotation.x = 0.06;
    }
    for (const x of [-45.15, -26.85]) {
      box(MK, 0.22, 4.68, 0.22, mat.woodDark, x, 2.42, 18.1, { round: 0.06 });
      box(MK, 0.5, 0.3, 0.5, mat.stone, x, 0.24, 18.1, { round: 0.06 });
      solidCircle(x, 18.1, 0.25, 'market-post');
    }
    // striped valance under the front eave
    const valMat = stripeMat('#e8977e', '#fff1d9', 18, false);
    for (const [vx, vw] of [[-39.9, 8.2], [-30.8, 8.6]]) box(MK, vw, 0.42, 0.08, valMat, vx, 4.38, 18.42, { round: 0.02, cast: false });

    // Front / awning cloths for each stall
    const vegAwningTex = stripeMat('#88b789', '#fff4dc', 16, false);
    const fruitAwningTex = stripeMat('#f1c76e', '#fff6df', 12, false);
    const flowerAwningTex = stripeMat('#f1b2be', '#fff3e5', 14, false);

    // vegetable stall
    const VS = new THREE.Group(); VS.position.set(-37.3, 0.09, 0); MK.add(VS);
    box(VS, 8.95, 0.9, 1.3, M('#c89e70', { roughness: 0.88 }), 0, 0.56, 5.9, { round: 0.06 });
    box(VS, 9.15, 0.12, 1.58, mat.woodLight, 0, 1.06, 5.94, { round: 0.06 });
    for (const dx of [-3.3, -1.1, 1.1, 3.3]) box(VS, 1.95, 0.58, 0.04, M('#ead9bc', { roughness: 0.9 }), dx, 0.52, 6.57, { round: 0.04 });
    box(VS, 9.0, 0.15, 0.65, mat.woodLight, 0, 1.48, 3.65, { round: 0.05 });
    for (let i = 0; i < 9; i++) { const x = -3.9 + i * 0.98; ball(VS, 0.18, i % 2 ? M('#d9b06e') : M('#e7cf9d'), x, 1.78, 3.65, { ico: true, sy: 1.1 }); }
    // awnings
    const a1 = box(VS, 9.25, 0.07, 2.9, vegAwningTex, 0, 2.95, 4.95, { rx: 0.15, cast: true }); a1.castShadow = true;
    box(VS, 9.26, 0.32, 0.07, vegAwningTex, 0, 2.76, 6.4, { cast: false });
    for (const sx of [-4.3, 4.3]) cyl(VS, 0.04, 0.05, 2.25, mat.woodDark, sx, 1.32, 6.24, { seg: 7 });
    // produce baskets
    for (const [bx, variant, color, count] of [[-3.35, 'leafy', '#8ec271', 6], [-2.15, 'tomato', '#e46f61', 8], [-0.9, 'mushroom', '#caa37e', 9], [0.35, 'corn', '#f0c950', 5], [1.55, 'eggplant', '#76608e', 6], [2.85, 'leafy', '#8fc078', 7]]) {
      produceBasket(VS, bx, 1.3, 5.92, color, variant, count);
    }
    // tiny hanging price labels
    for (const [x, text, y] of [[-2.7, '青菜 3元', 2.38], [-0.25, '番茄 5元', 2.3], [2.15, '今早现摘', 2.42]]) {
      const tag = plane(VS, 1.45, 0.43, miniLabel(text, '#fff6df', '#654b3e', '#e19877'), x, y, 6.48, { cast: false });
      cyl(VS, 0.01, 0.01, 0.34, mat.woodDark, x - 0.6, y + 0.36, 6.48, { seg: 5, cast: false }); cyl(VS, 0.01, 0.01, 0.34, mat.woodDark, x + 0.6, y + 0.36, 6.48, { seg: 5, cast: false });
    }
    solidRect(-37.3, 4.95, 9.25, 3.9, 'market-veg-stall');

    // fruit stall (right side, near the entry)
    const FS = new THREE.Group(); FS.position.set(-29.25, 0.09, 0); MK.add(FS);
    box(FS, 3.65, 0.86, 1.1, M('#c9a172', { roughness: 0.88 }), 0, 0.54, 7.1, { round: 0.06 });
    box(FS, 3.85, 0.11, 1.38, mat.woodLight, 0, 1.01, 7.1, { round: 0.06 });
    for (const [bx, variant, color, count] of [[-1.15, 'watermelon', '#6cad72', 2], [-0.1, 'orange', '#f0a14e', 7], [1.05, 'apple', '#d86e64', 8]]) produceBasket(FS, bx, 1.24, 7.07, color, variant, count);
    box(FS, 3.9, 0.07, 2.15, fruitAwningTex, 0, 2.75, 7.0, { rx: 0.13 });
    box(FS, 3.9, 0.28, 0.07, fruitAwningTex, 0, 2.58, 7.96, { cast: false });
    for (const sx of [-1.76, 1.76]) cyl(FS, 0.04, 0.05, 1.68, mat.woodDark, sx, 1.02, 7.8, { seg: 7 });
    plane(FS, 1.3, 0.38, miniLabel('甜橙 4元', '#fff4d5', '#765034', '#e5a55d'), 0.25, 2.12, 7.74);
    solidRect(-29.25, 7.15, 3.85, 2.0, 'market-fruit-stall');

    // flower stall along the left wall
    const FL = new THREE.Group(); FL.position.set(-42.8, 0.09, 0); MK.add(FL);
    box(FL, 3.0, 0.84, 6.7, M('#d0ab7d', { roughness: 0.88 }), 0, 0.52, 12.2, { round: 0.06 });
    box(FL, 3.15, 0.1, 6.9, mat.woodLight, 0, 0.99, 12.2, { round: 0.06 });
    box(FL, 3.5, 0.07, 7.2, flowerAwningTex, 0, 2.94, 12.2, { rx: 0.07, rz: 10 * Math.PI / 180 });
    for (let i = 0; i < 5; i++) {
      const bz = 9.3 + i * 1.4; const bucket = cyl(FL, 0.38, 0.28, 0.45, [M('#b4cfce'), M('#e5ceb1'), M('#b1c6d9'), M('#e6b6a9'), M('#c8cbb5')][i], 0, 1.3, bz, { seg: 14 });
      for (let k = 0; k < 9; k++) { const a = k * 0.72 + i; const fx = Math.cos(a) * rr(0.04, 0.25), fz = Math.sin(a) * rr(0.04, 0.25); const hh = rr(0.45, 0.9); const stem = cyl(FL, 0.015, 0.02, hh, mat.greenDark, fx, 1.5 + hh / 2, bz + fz, { seg: 5, cast: false }); ball(FL, rr(0.11, 0.17), [M('#ffd175'), M('#f69aa8'), M('#fff1dd'), M('#d0a4dd'), M('#f5b47c'), M('#f29a80')][k % 6], fx + rr(-0.08, 0.08), 1.5 + hh + 0.03, bz + fz + rr(-0.08, 0.08), { ico: true, cast: false }); }
    }
    // wrapped bouquets & little potted plants
    for (const [bx, bz, c] of [[-1.05, 9.5, '#f4b2c4'], [-1.1, 10.5, '#f7d077'], [-1.03, 15.3, '#f19c84']]) { cone(FL, 0.24, 0.65, M('#e9d4bd', { roughness: 0.86 }), bx, 1.38, bz, { seg: 10, rx: Math.PI }); for (let k = 0; k < 5; k++) ball(FL, 0.15, M(c, { roughness: 0.85 }), bx + rr(-0.13, 0.13), 1.75 + rr(0, 0.12), bz + rr(-0.13, 0.13), { ico: true, cast: false }); }
    solidRect(-42.8, 12.2, 3.2, 7.0, 'market-flower-stall');
    // crates & pumpkins by the entrance
    const crateMat = M('#c7a171', { roughness: 0.93 });
    for (const [bx, bz, w, d] of [[-43.9, 17.15, 1.15, 0.8], [-42.55, 17.15, 1.15, 0.8]]) {
      box(MK, w, 0.48, d, crateMat, bx, 0.34, bz, { round: 0.05 }); for (let i = 0; i < 5; i++) ball(MK, 0.18, M('#e6a15e', { roughness: 0.72 }), bx + (i - 2) * 0.19, 0.67 + (i % 2) * 0.03, bz + rr(-0.15, 0.15), { sy: 0.9 }); solidRect(bx, bz, w + 0.1, d + 0.1, 'market-crate');
    }
    // lanterns
    const lanternPositions = [[-43.2, 3.95, 10.9], [-39.2, 4.0, 13.0], [-35.9, 3.85, 10.4], [-32.4, 4.02, 13.2], [-28.4, 3.95, 10.8], [-41.2, 3.85, 7.4], [-31.4, 4.02, 4.7]];
    lanternPositions.forEach(([x, y, z], i) => {
      cyl(MK, 0.014, 0.014, 0.46, mat.metalDark, x, y + 0.42, z, { seg: 5, cast: false });
      const lm = i % 2 ? mat.lantern : mat.lanternCream; const l = ball(MK, 0.26, lm, x, y, z, { sy: 0.92 }); ball(MK, 0.08, mat.butter, x, y + 0.26, z, { sy: 0.45 }); cyl(MK, 0.08, 0.09, 0.08, mat.woodDark, x, y - 0.27, z, { seg: 10 }); ball(MK, 0.05, mat.butter, x, y - 0.35, z, { sx: 0.5, sy: 1.25 });
    });
    // a red ribbon garland across the front
    addStringLights(MK, [-44.6, 4.0, 18.0], [-27.4, 4.0, 18.0], { count: 10, sag: 0.42, size: 0.07 });
    glowLight(-36, 3.2, 10.3, '#ffbd78', 26, 17);
    // warm shop cat basket / potted plants in front
    addBush(-44.4, 19.2, 0.55, '#7cb68d'); addBush(-27.6, 19.2, 0.5, '#eeb0a1');
    addLamp(-47.6, 20.9, { height: 2.8 }); addLamp(-24.4, 20.7, { height: 2.8 });
  }

  buildMarket();

  /* ------------------------------------------------------------------ */
  /*  SUPERMARKET — 晴日超市                                             */
  /* ------------------------------------------------------------------ */

  function buildSupermarket() {
    const S = new THREE.Group(); S.name = 'sunny-day-supermarket'; group.add(S);
    const porchMat = makeWetMaterial(mat.stoneLight.clone()); wetMats.push(porchMat);
    box(S, 23.1, 0.14, 4.48, porchMat, 36.5, 0.07, 19.24, { receive: true });
    box(S, 23.1, 0.2, 0.18, mat.trim, 36.5, 0.12, 21.45, { round: 0.06 });

    const wall = M('#f7efdf', { roughness: 0.9 });
    const mint = M('#73b4ab', { roughness: 0.82 });
    const mintPale = M('#b9ded6', { roughness: 0.88 });
    box(S, 20.8, 6.35, 15.4, wall, 36.6, 3.225, 9.2, { round: 0.26, segments: 3 });
    box(S, 21.05, 0.28, 15.65, mat.trim, 36.6, 6.5, 9.2, { round: 0.08 });
    box(S, 20.8, 1.05, 0.16, mintPale, 36.6, 0.68, 16.96, { round: 0.06 });
    // corner pilasters
    for (const x of [26.45, 46.75]) box(S, 0.45, 6.0, 0.35, mat.trim, x, 3.08, 16.98, { round: 0.08 });
    // front glass bays
    const glassY = 2.35, glassZ = 16.945;
    for (const [cx, w] of [[29.85, 5.85], [43.35, 5.85]]) {
      box(S, w, 2.8, 0.1, mat.glassWarmSoft, cx, glassY, glassZ, { cast: false });
      box(S, w + 0.34, 0.16, 0.22, mint, cx, glassY + 1.48, glassZ + 0.06, { round: 0.05 });
      box(S, w + 0.4, 0.2, 0.32, mat.trim, cx, glassY - 1.52, glassZ + 0.08, { round: 0.05 });
      for (const dx of [-w / 2 - 0.06, 0, w / 2 + 0.06]) box(S, 0.15, 2.93, 0.25, mint, cx + dx, glassY, glassZ + 0.07, { cast: false });
      box(S, 0.1, 2.8, 0.19, mint, cx, glassY, glassZ + 0.08, { cast: false });
      box(S, w, 0.1, 0.19, mint, cx, glassY - 0.15, glassZ + 0.08, { cast: false });
    }
    // window decals: a sunny face on the left, a milk bottle & heart on the right
    const decalMat = new THREE.MeshBasicMaterial({ color: '#fff8e7', transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false });
    const sunDecal = new THREE.Group(); sunDecal.position.set(29.8, 2.45, glassZ + 0.065); S.add(sunDecal);
    const ds = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 26), decalMat); sunDecal.add(ds);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const ray = box(sunDecal, 0.06, 0.28, 0.025, decalMat, Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0, { cast: false, rz: a - Math.PI / 2 }); ray.material = decalMat; }
    const decal2 = canvasTexture(400, 400, (ctx, W, H) => {
      ctx.strokeStyle = '#fff8e7'; ctx.fillStyle = '#fff8e7'; ctx.globalAlpha = 0.7; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // milk bottle
      ctx.beginPath(); ctx.moveTo(160, 100); ctx.lineTo(240, 100); ctx.lineTo(240, 150); ctx.lineTo(265, 188); ctx.lineTo(265, 310); ctx.lineTo(135, 310); ctx.lineTo(135, 188); ctx.lineTo(160, 150); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(135, 232); ctx.lineTo(265, 232); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(160, 80); ctx.lineTo(240, 80); ctx.stroke();
      ctx.beginPath(); ctx.arc(201, 270, 16, 0, Math.PI * 2); ctx.fill();
      ctx.font = '700 38px "LXGW WenKai", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('FRESH', 200, 345);
      // tiny heart
      ctx.save(); ctx.translate(322, 80); ctx.scale(.5, .5); ctx.beginPath(); ctx.moveTo(0, 35); ctx.bezierCurveTo(-60, -15, -20, -58, 0, -25); ctx.bezierCurveTo(20, -58, 60, -15, 0, 35); ctx.fill(); ctx.restore();
    });
    plane(S, 2.0, 2.0, new THREE.MeshBasicMaterial({ map: decal2, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }), 43.25, 2.4, glassZ + 0.07, { cast: false });
    // sliding doors
    box(S, 3.8, 3.32, 0.3, mint, 36.6, 1.78, 16.93, { round: 0.08 });
    for (const x of [35.78, 37.42]) {
      box(S, 1.45, 2.95, 0.14, mat.glassWarm, x, 1.68, 17.09, { cast: false });
      box(S, 0.055, 0.72, 0.08, mat.butter, x > 36.6 ? x - 0.5 : x + 0.5, 1.45, 17.19, { cast: false });
    }
    box(S, 0.08, 2.95, 0.14, mat.trim, 36.6, 1.68, 17.14, { cast: false });
    box(S, 1.1, 0.18, 0.05, mat.mint || M('#86c7a5', { roughness: 0.8 }), 36.6, 3.45, 17.11, { cast: false });
    const matTxt = canvasTexture(512, 96, (ctx, W, H) => { ctx.fillStyle = '#3e6b64'; ctx.font = '700 44px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('自动门  ·  欢迎光临', W / 2, H / 2); });
    plane(S, 2.7, 0.42, new THREE.MeshBasicMaterial({ map: matTxt, transparent: true, toneMapped: false }), 36.6, 3.72, 17.13, { cast: false });
    // awning
    const awningMat = stripeMat('#75b6ad', '#fff4e1', 20, false);
    box(S, 21.5, 0.12, 3.05, awningMat, 36.6, 4.22, 18.4, { rx: 0.15, cast: true });
    box(S, 21.5, 0.36, 0.08, awningMat, 36.6, 3.99, 19.9, { cast: false });
    box(S, 21.5, 0.08, 0.08, mat.trim, 36.6, 4.38, 16.9, { cast: false });
    for (const x of [25.9, 47.3]) cyl(S, 0.06, 0.07, 3.6, mat.trim, x, 1.95, 19.75, { seg: 8 });
    makeSign(S, { title: '晴日超市', subtitle: 'SUNNY DAY MARKET', bg: '#faf3e2', fg: '#35635e', accent: '#7eb9af', motif: 'leaf', titleSize: 104 }, { x: 36.6, y: 5.62, z: 17.12, w: 10.9, h: 1.68 });
    // rooftop sun ornament
    const sun = new THREE.Group(); sun.position.set(36.6, 7.65, 14.7); S.add(sun);
    cyl(sun, 0.88, 0.88, 0.16, M('#f4ca66', { roughness: 0.6 }), 0, 0, 0, { rx: Math.PI / 2, seg: 36 });
    cyl(sun, 0.58, 0.58, 0.19, M('#f7d988', { roughness: 0.6 }), 0, 0, 0.01, { rx: Math.PI / 2, seg: 28 });
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(sun, 0.17, 0.42, 0.14, M('#f4ca66', { roughness: 0.6 }), Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0, { rz: a - Math.PI / 2, round: 0.06, cast: false }); }
    ball(sun, 0.1, mat.coral, 0.24, 0.05, 0.13, { sz: 0.3 }); ball(sun, 0.1, mat.coral, -0.24, 0.05, 0.13, { sz: 0.3 }); const smile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 16, Math.PI), mat.coralDeep); smile.rotation.z = Math.PI; smile.position.set(0, -0.02, 0.14); sun.add(smile);
    // roof planters
    for (const [x, z, sc] of [[29.4, 15.9, 0.55], [44.0, 15.9, 0.62], [40.4, 13.2, 0.52]]) { cyl(S, 0.5, 0.4, 0.3, mat.stoneLight, x, 6.78, z, { seg: 14 }); ball(S, sc, M('#7bb188', { roughness: 1 }), x, 7.14, z, { ico: true }); }

    // milk display
    const fridge = new THREE.Group(); fridge.position.set(28.7, 0.14, 18.05); S.add(fridge);
    box(fridge, 3.15, 1.88, 0.16, M('#e7f2ed', { roughness: 0.8 }), 0, 1.08, -0.5, { round: 0.05 });
    for (const sx of [-1.5, 1.5]) box(fridge, 0.14, 1.9, 1.05, mat.trim, sx, 1.08, 0, { round: 0.05 });
    box(fridge, 3.17, 0.16, 1.12, mint, 0, 2.08, 0, { round: 0.07 });
    for (const sy of [0.4, 0.94, 1.48]) {
      box(fridge, 2.86, 0.07, 0.98, mat.trim, 0, sy, -0.02, { round: 0.02 });
      for (let k = 0; k < 4; k++) {
        const bx = -0.98 + k * 0.65, by = sy + 0.065;
        cyl(fridge, 0.085, 0.1, 0.34, M('#fff8ea', { roughness: 0.44 }), bx, by + 0.19, 0.1, { seg: 12 });
        cyl(fridge, 0.062, 0.062, 0.075, M('#7fb3cc', { roughness: 0.4 }), bx, by + 0.39, 0.1, { seg: 12 });
        cyl(fridge, 0.087, 0.087, 0.11, M(k % 2 ? '#f5c15f' : '#8bbfcf', { roughness: 0.52 }), bx, by + 0.19, 0.1, { seg: 12, open: true });
      }
    }
    plane(fridge, 2.55, 0.5, miniLabel('鲜奶 · FRESH MILK', '#e8f5ef', '#3d6a63', '#7db8ae'), 0, 2.28, 0.1);
    solidRect(28.7, 18.05, 3.2, 1.25, 'milk-display');

    // crates of produce on the right
    const crates = new THREE.Group(); crates.position.set(0, 0.14, 0); S.add(crates);
    const crateMat = M('#cba979', { roughness: 0.94 });
    for (const [cx, cz, cc, variant] of [[43.8, 18.5, '#e6a15a', 'orange'], [45.15, 18.5, '#d76d60', 'apple'], [44.45, 18.3, '#e9bf4f', 'lemon']]) {
      box(crates, 1.12, 0.5, 0.92, crateMat, cx, 0.42, cz, { round: 0.05 });
      for (let i = 0; i < 6; i++) ball(crates, 0.16, M(cc, { roughness: 0.68 }), cx + rr(-0.35, 0.35), 0.76 + (i % 2) * 0.04, cz + rr(-0.25, 0.25), { sy: 0.92 });
    }
    solidBox(43.2, 45.8, 17.82, 19.12, 'produce-crates');
    // two nested shopping carts, built from wire-like bars
    const cartMat = mat.metalLight;
    for (const [cx, rot] of [[40.98, 0.08], [41.55, -0.05]]) {
      const cart = new THREE.Group(); cart.position.set(cx, 0.14, 19.1); cart.rotation.y = rot; S.add(cart);
      box(cart, 0.64, 0.055, 1.08, cartMat, 0, 0.47, 0, { round: 0.03 });
      const wireMat = new THREE.MeshBasicMaterial({ color: '#ebeae1' });
      for (const sx of [-0.3, 0.3]) for (const sz of [-0.5, 0.5]) { const bar = cyl(cart, 0.022, 0.022, 0.54, wireMat, sx, 0.76, sz, { seg: 6, cast: false }); bar.rotation.x = -sz * 0.12; }
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 1.06), new THREE.MeshBasicMaterial({ color: '#dcded7', wireframe: true, transparent: true, opacity: 0.7 })); basket.position.y = 0.74; cart.add(basket);
      const handle = box(cart, 0.6, 0.055, 0.055, M('#f0a878', { roughness: 0.75 }), 0, 1.08, -0.62, { round: 0.02 });
      for (const sx of [-0.23, 0.23]) for (const sz of [-0.42, 0.42]) { const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.025, 6, 12), mat.metalDark); wheel.position.set(sx, 0.09, sz); cart.add(wheel); }
    }
    solidRect(41.25, 19.1, 1.1, 1.45, 'shopping-carts');

    // porch planters & little decorations
    for (const [x, z, c] of [[25.8, 20.8, '#ffd075'], [47.0, 20.9, '#f49aaa']]) {
      box(S, 0.92, 0.52, 0.92, mat.trim, x, 0.4, z, { round: 0.16 });
      box(S, 0.8, 0.06, 0.8, mat.soil, x, 0.67, z, {});
      for (let i = 0; i < 8; i++) { const a = i * 0.8; ball(S, 0.26, M(i % 3 ? '#7cb48a' : '#f7b0bc', { roughness: 0.92 }), x + Math.cos(a) * 0.25, 0.93 + (i % 2) * 0.12, z + Math.sin(a) * 0.25, { ico: true }); }
      solidCircle(x, z, 0.58, 'super-planter');
    }
    // doormat
    box(S, 2.6, 0.035, 1.1, M('#e9c6af', { roughness: 0.97 }), 36.6, 0.16, 17.92, { round: 0.03 });
    // trees & lamps on the street
    addTree(23.7, 11.0, { kind: 'round', scale: 0.92 }); addTree(48.8, 4.1, { kind: 'blossom', scale: 0.95 }); addTree(48.8, 24.0, { kind: 'blossom', scale: 0.9 });
    addTree(23.4, 25.6, { kind: 'round', scale: 0.86 });
    addBush(24.8, 17.7, 0.65); addBush(48.6, 19.0, 0.68); addBush(24.2, 8.0, 0.48);
    addLamp(24.5, 22.6, { height: 2.85 }); addLamp(48.2, 22.0, { height: 2.8 });
    addFlowers(26.3, 23.9, 1.7, 0.8, 24, ['#ffd075', '#f49aaa', '#fff4dd', '#f1b765'], { y: 0.2, scale: 0.8 });
    addFlowers(46.8, 25.5, 1.6, 0.75, 22, ['#ffd075', '#fff4dd', '#f49aaa'], { y: 0.2, scale: 0.8 });
    glowLight(36.6, 3.5, 19.1, '#ffd18e', 26, 15);
    glowLight(28.7, 2.5, 19.7, '#ffe0a9', 8, 6);
    solidBox(26.1, 47.1, 1.3, 17.15, 'supermarket');
  }

  buildSupermarket();

  /* ------------------------------------------------------------------ */
  /*  SEASIDE — 听海栈道, beach kiosk, parasols & sailboats             */
  /* ------------------------------------------------------------------ */

  function buildSeaside() {
    const B = new THREE.Group(); B.name = 'listen-to-the-sea'; group.add(B);
    // boardwalk lamps & a bench looking at the ocean
    for (const x of [-43.5, -30.0, -14.5, 14.5, 30.0, 43.5]) addLamp(x, 48.72, { y: 0.16, height: 3.05 });
    addBench(-4.8, 46.4, Math.PI, { y: 0.17, cushion: '#f0c3ab' });
    addBench(6.4, 48.3, 0, { y: 0.17 });

    // Beach kiosk 海风小铺
    const K = new THREE.Group(); K.position.set(-33.2, 0.05, 52.4); B.add(K);
    box(K, 5.6, 0.16, 4.3, mat.woodLight, 0, 0.12, 0, { round: 0.1 });
    box(K, 4.7, 2.75, 3.1, M('#f6e5c5', { roughness: 0.9 }), 0, 1.51, -0.1, { round: 0.15, segments: 3 });
    box(K, 4.85, 0.32, 3.25, mat.terracotta, 0, 2.95, -0.1, { round: 0.08 });
    // front opening & counter
    box(K, 2.95, 1.2, 0.1, M('#50717c', { roughness: 0.4, metalness: 0.15 }), 0, 1.82, 1.48, { cast: false });
    for (let i = 0; i < 3; i++) { box(K, 0.76, 0.2, 0.06, [M('#8cb9b6'), M('#f4c66e'), M('#e9977e')][i], -0.9 + i * 0.9, 1.62 + (i % 2) * 0.2, 1.55, { cast: false, round: 0.03 }); }
    box(K, 3.55, 0.12, 0.65, mat.woodLight, 0, 1.15, 1.56, { round: 0.06 });
    for (const sx of [-1.55, 1.55]) cyl(K, 0.055, 0.07, 1.0, mat.woodDark, sx, 0.67, 1.8, { seg: 7 });
    // awning
    const kAwning = stripeMat('#ee9b82', '#fff3dd', 14, false);
    box(K, 5.0, 0.1, 2.5, kAwning, 0, 3.18, 1.95, { rx: 0.16 });
    box(K, 5.0, 0.32, 0.07, kAwning, 0, 2.98, 3.16, { cast: false });
    makeSign(K, { title: '海风小铺', subtitle: 'SEA BREEZE', bg: '#faf0dc', fg: '#426274', accent: '#e7987c', motif: 'wave' }, { x: 0, y: 3.88, z: 1.35, w: 3.95, h: 0.92 });
    // surfboards
    for (const [x, rz, c] of [[2.92, -0.18, '#efa1a0'], [2.64, 0.08, '#88bdc5']]) {
      const sb = new THREE.Group(); sb.position.set(x, 1.5, 1.35); sb.rotation.z = rz; K.add(sb);
      const board = ball(sb, 0.32, M(c, { roughness: 0.52 }), 0, 0.9, 0, { sy: 3.05, sz: 0.28, sx: 1.0 });
      ball(sb, 0.08, M('#fff6e2', { roughness: 0.6 }), 0, 1.55, 0.1, { sy: 5.0, sz: 0.25 });
    }
    // beach ball and little sign
    const ballGroup = new THREE.Group(); ballGroup.position.set(-2.3, 0.36, 1.55); B.add(ballGroup);
    const stripeCols = ['#f7c96c', '#ee9981', '#86bfc3', '#fff4df'];
    for (let i = 0; i < 4; i++) { const bseg = new THREE.Mesh(new THREE.SphereGeometry(0.3, 15, 10, i * Math.PI / 2, Math.PI / 2), M(stripeCols[i], { roughness: 0.7 })); ballGroup.add(bseg); }
    solidRect(-33.2, 52.5, 5.65, 4.15, 'beach-kiosk');
    glowLight(-33.2, 3.0, 53.6, '#ffd18c', 16, 11);

    // Parasols, towels and books
    function addParasol(x, z, cA, cB, rot = 0, towel = '#7fb9c0') {
      const g = new THREE.Group(); g.position.set(x, 0.07, z); B.add(g);
      cyl(g, 0.055, 0.08, 3.1, mat.woodLight, 0, 1.55, 0, { seg: 10 });
      cyl(g, 0.22, 0.26, 0.12, mat.stoneLight, 0, 0.07, 0, { seg: 14 });
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.45, 0.75, 32, 1, true), new THREE.MeshStandardMaterial({ map: stripeTexture(cA, cB, 14), side: THREE.DoubleSide, roughness: 0.9 }));
      canopy.position.y = 3.1; canopy.rotation.y = rot; canopy.castShadow = true; g.add(canopy);
      const tip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 16), mat.woodLight); tip.rotation.x = Math.PI / 2; tip.position.y = 3.48; tip.scale.setScalar(0.35); g.add(tip);
      ball(g, 0.09, mat.butter, 0, 3.56, 0);
      // towel
      box(g, 1.0, 0.035, 2.0, M(towel, { roughness: 0.95 }), 1.15, 0.09, 0.15, { ry: -0.04, round: 0.02 });
      box(g, 0.16, 0.04, 2.0, M('#fff5e5', { roughness: 0.95 }), 1.15, 0.11, 0.15, { ry: -0.04, cast: false });
      box(g, 0.9, 0.06, 0.45, M('#fff4e0', { roughness: 0.96 }), 1.15, 0.14, -0.58, { round: 0.06, ry: -0.04 });
      box(g, 0.36, 0.05, 0.48, M('#8eabba', { roughness: 0.8 }), 1.42, 0.21, 0.5, { ry: 0.2, round: 0.02 });
      box(g, 0.45, 0.11, 0.33, M('#e9ba88', { roughness: 0.85 }), 0.56, 0.17, 0.9, { ry: 0.2, round: 0.03 });
      solidCircle(x, z, 0.24, 'parasol'); solidRect(x + 1.15, z + 0.15, 1.05, 2.05, 'beach-towel');
      return g;
    }
    addParasol(-12.8, 52.7, '#ee9a82', '#fff2de', 0.2, '#79b5bc');
    addParasol(11.0, 53.5, '#f3c56e', '#fff4df', 0.8, '#eaa792');
    addParasol(21.0, 51.8, '#8ebdc5', '#fff3de', 0.3, '#f1c476');

    // sandcastle
    const castle = new THREE.Group(); castle.position.set(4.9, 0.075, 51.8); B.add(castle);
    const scm = M('#ebd2a9', { roughness: 0.98 });
    cyl(castle, 0.62, 0.72, 0.4, scm, 0, 0.2, 0, { seg: 8 });
    for (const [x, z, hh] of [[-0.48, 0, 0.6], [0.48, 0, 0.6], [0, 0.38, 0.72], [0, -0.34, 0.5]]) { cyl(castle, 0.18, 0.22, hh, scm, x, 0.4 + hh / 2, z, { seg: 8 }); cone(castle, 0.27, 0.36, scm, x, 0.4 + hh + 0.12, z, { seg: 8 }); }
    cyl(castle, 0.026, 0.035, 0.65, mat.woodDark, 0, 1.72, 0.38, { seg: 6 }); const cflag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshStandardMaterial({ color: '#ee9a82', side: THREE.DoubleSide })); cflag.position.set(0.17, 1.93, 0.38); castle.add(cflag);
    solidCircle(4.9, 51.8, 0.85, 'sandcastle');

    // starfish, shells and driftwood
    function starfish(x, z, s, color) {
      const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? s * 0.28 : s; if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), M(color, { roughness: 0.9, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.rotation.z = rand() * 4; m.position.set(x, 0.088, z); m.receiveShadow = false; B.add(m);
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ball(B, 0.03, M('#fff1dc'), x + Math.cos(a) * s * 0.48, 0.1, z + Math.sin(a) * s * 0.48, { sy: 0.5, cast: false }); }
    }
    for (const [x, z, s, c] of [[-8.2, 50.3, 0.32, '#ef9b71'], [1.0, 54.3, 0.25, '#f2b376'], [15.6, 50.4, 0.3, '#e68f79'], [-24.0, 53.2, 0.27, '#f0aa73'], [26.2, 55.0, 0.24, '#ef9c87'], [-39.2, 50.1, 0.27, '#ef9b71']]) starfish(x, z, s, c);
    for (let i = 0; i < 22; i++) {
      const x = rr(-48, 48), z = rr(49.6, 55.8); if (Math.abs(x) < 2.2 && z > 49) continue;
      const sh = new THREE.Group(); sh.position.set(x, 0.09, z); sh.rotation.y = rand() * 6.28; B.add(sh);
      const sc = rr(0.08, 0.16); ball(sh, sc, M(pick(['#fbe9d1', '#f3c9b5', '#e8b5af', '#fff5e7']), { roughness: 0.65 }), 0, 0.04, 0, { sy: 0.55, sx: 1.1, sz: 0.85 }); cone(sh, sc * 0.68, sc * 1.15, M('#f8dfcd', { roughness: 0.65 }), 0, 0.11, -sc * 0.65, { rx: -1.1, seg: 7 });
    }
    // driftwood
    for (const [x, z, ry, len] of [[-5.4, 51.3, 0.5, 2.0], [27.2, 50.4, -0.35, 1.6]]) {
      const dw = cyl(B, 0.08, 0.13, len, M('#b5a18a', { roughness: 1 }), x, 0.14, z, { seg: 7 }); dw.rotation.z = Math.PI / 2; dw.rotation.y = ry;
      const br = cyl(B, 0.035, 0.06, 0.8, M('#b5a18a', { roughness: 1 }), x + 0.2, 0.18, z + 0.2, { seg: 6 }); br.rotation.z = 0.9; br.rotation.y = ry;
    }

    // pier-side warm lights and string lights
    for (const sx of [-1, 1]) {
      for (const z of [59.4, 64.2, 69.0, 73.8, 77.6]) { ball(B, 0.13, mat.bulb, sx * 2.55, pierTop + 1.18, z, { cast: false }); }
      addStringLights(B, [sx * 2.55, pierTop + 1.58, 58.1], [sx * 2.55, pierTop + 1.58, 78.6], { count: 10, sag: 0.26, size: 0.06 });
    }
    for (const sx of [-1, 1]) cyl(B, 0.05, 0.06, 2.1, mat.trim, sx * 4.16, pierTop + 1.12, 79.1, { seg: 8 });
    addStringLights(B, [-4.16, pierTop + 2.1, 79.1], [4.16, pierTop + 2.1, 84.0], { count: 11, sag: 0.45, size: 0.075 });
    // a heart-shaped pier-end art installation (two interlocking rings) on the far rail
    const rings = new THREE.Group(); rings.position.set(0, pierTop + 1.55, 84.12); B.add(rings);
    for (const sx of [-0.36, 0.36]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 30), M('#f2c06f', { roughness: 0.42, metalness: 0.35 })); r.position.x = sx; r.rotation.y = sx > 0 ? 0.25 : -0.25; rings.add(r);
    }
    // postbox station props
    const boxG = new THREE.Group(); boxG.position.set(-3.05, 0.09, 82.6); B.add(boxG);
    cyl(boxG, 0.11, 0.17, 0.9, mat.woodDark, 0, 0.45, 0, { seg: 10 });
    box(boxG, 0.72, 0.87, 0.58, M('#e88972', { roughness: 0.62 }), 0, 1.29, 0, { round: 0.16 });
    const lid = cyl(boxG, 0.42, 0.42, 0.72, M('#d77665', { roughness: 0.66 }), 0, 1.57, 0, { rx: Math.PI / 2, seg: 4, ry: Math.PI / 4 }); lid.rotation.z = Math.PI / 4; // small roof-like cap
    box(boxG, 0.46, 0.045, 0.05, mat.metalDark, 0, 1.42, 0.295);
    plane(boxG, 0.5, 0.22, miniLabel('寄给明天', '#fff5e4', '#875a4e', '#efb485'), 0, 1.13, 0.296);
    ball(boxG, 0.085, mat.butter, 0, 1.79, 0);
    // a little writing shelf & envelopes near the postbox
    box(B, 0.75, 0.07, 0.42, mat.woodLight, -2.05, pierTop + 1.04, 82.25, { round: 0.04 }); for (const sx of [-2.33, -1.77]) box(B, 0.06, 1.0, 0.06, mat.woodDark, sx, pierTop + 0.54, 82.25);
    box(B, 0.33, 0.025, 0.23, M('#fff5e3', { roughness: 0.8 }), -2.15, pierTop + 1.085, 82.25, { ry: 0.2 }); box(B, 0.08, 0.035, 0.08, M('#84b4c1', { roughness: 0.55 }), -1.9, pierTop + 1.1, 82.2);
    // bench where the other heroine likes to sit
    addBench(2.7, 83.15, Math.PI, { y: pierTop + 0.09, cushion: '#f3c7a7' });
    glowLight(0, pierTop + 2.0, 80.4, '#ffcf8c', 22, 13);
    glowLight(0, pierTop + 2.0, 65.5, '#ffd194', 10, 9);

    // Sailboats out at sea
    function addSailboat(x, z, scale = 1, ry = 0) {
      const g = new THREE.Group(); g.position.set(x, 0.17, z); g.rotation.y = ry; g.scale.setScalar(scale); B.add(g);
      const hull = ball(g, 1, M('#fff5e8', { roughness: 0.7 }), 0, 0.25, 0, { sx: 3.4, sy: 0.55, sz: 0.9 });
      box(g, 5.8, 0.12, 1.15, M('#d89d7c', { roughness: 0.8 }), 0, 0.56, 0, { round: 0.05 });
      cyl(g, 0.055, 0.075, 6.2, mat.woodDark, 0.3, 3.6, 0, { seg: 8 });
      // main sail & jib
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0.4, 6.45, 0, 0.4, 1.1, 0, 3.1, 1.2, 0], 3)); geo.setIndex([0, 1, 2]); geo.computeVertexNormals();
      const sail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#fff7e9', roughness: 0.86, side: THREE.DoubleSide })); g.add(sail);
      const geo2 = new THREE.BufferGeometry(); geo2.setAttribute('position', new THREE.Float32BufferAttribute([0.15, 5.9, 0, 0.15, 1.35, 0, -2.1, 1.35, 0], 3)); geo2.setIndex([0, 2, 1]); geo2.computeVertexNormals();
      const jib = new THREE.Mesh(geo2, new THREE.MeshStandardMaterial({ color: '#f4b7aa', roughness: 0.88, side: THREE.DoubleSide })); g.add(jib);
      animated.boats.push({ node: g, baseY: 0.17, phase: rand() * 7 });
    }
    addSailboat(-24, 82, 1.1, 0.3); addSailboat(18, 96, 1.5, -0.4); addSailboat(-42, 104, 1.25, 0.1);

    // Seagulls
    function addSeagull(radius, cx, cy, cz, speed, phase) {
      const g = new THREE.Group(); B.add(g); const white = M('#fffdf5', { roughness: 0.9, side: THREE.DoubleSide });
      ball(g, 0.18, white, 0, 0, 0, { sx: 1.35, sy: 0.55, sz: 0.55 });
      ball(g, 0.12, white, 0.24, 0.08, 0);
      const beak = cone(g, 0.035, 0.15, M('#e9b25a', { roughness: 0.8 }), 0.4, 0.08, 0, { rz: -Math.PI / 2, seg: 6 });
      const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.3, 0, 0.48, -0.22, 0, 0.55, 0, 0, 0, -0.22, 0, 0.55, -0.1, 0, -0.35], 3)); wingGeo.setIndex([0, 1, 2, 3, 4, 5, 0, 2, 1, 3, 5, 4]); wingGeo.computeVertexNormals();
      const wl = new THREE.Mesh(wingGeo, white); wl.position.set(0.05, 0.05, 0.05); wl.scale.z = -1; g.add(wl);
      const wr = new THREE.Mesh(wingGeo, white); wr.position.set(0.05, 0.05, -0.05); g.add(wr);
      animated.seagulls.push({ node: g, wl, wr, radius, cx, cy, cz, speed, phase });
    }
    addSeagull(14, -12, 15, 62, 0.18, 0.4); addSeagull(20, 3, 19, 68, -0.12, 2.0); addSeagull(10, 12, 12, 59, 0.22, 4.1); addSeagull(24, -24, 22, 75, 0.09, 1.2); addSeagull(16, 26, 17, 65, -0.15, 5.0);

    // rocks & low dune grass at the beach ends
    for (const [x, z, s] of [[-49.4, 52.8, 1.5], [-50.2, 54.0, 1.0], [49.4, 53.2, 1.55], [50.0, 54.6, 1.05], [48.7, 50.0, 0.75], [-48.9, 50.2, 0.8]]) { addRock(x, z, s, mat.rockWarm); solidCircle(x, z, s * 0.8, 'beach-rock'); }
    for (let i = 0; i < 36; i++) {
      const side = i % 2 ? 1 : -1; const x = side * rr(46.2, 51.5), z = rr(49.4, 56); const h = rr(0.35, 0.72);
      for (let k = 0; k < 4; k++) { const blade = cone(B, 0.055, h * rr(0.8, 1.2), M('#c7bb7c', { roughness: 0.98 }), x + rr(-0.15, 0.15), 0.1 + h / 2, z + rr(-0.15, 0.15), { seg: 4, cast: false }); blade.rotation.z = rr(-0.3, 0.3); blade.rotation.x = rr(-0.3, 0.3); }
    }
    addTree(-47.3, 42.8, { kind: 'round', scale: 0.84 }); addTree(47.5, 42.8, { kind: 'blossom', scale: 0.88 });
    addBush(-45.8, 44.0, 0.7); addBush(45.7, 43.3, 0.65);
    addFlowers(-45.4, 43.8, 1.8, 0.8, 25, ['#ffd075', '#f49aaa', '#fff4dd'], { y: 0.2, scale: 0.8 });
    // tiny footprints on the sand path
    for (let i = 0; i < 12; i++) { const f = new THREE.Mesh(new THREE.EllipseCurve ? new THREE.CircleGeometry(0.11, 10) : new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: '#e1c7a2', transparent: true, opacity: 0.5 })); f.rotation.x = -Math.PI / 2; f.scale.set(0.75, 1.45, 1); f.position.set((i % 2 ? 0.23 : -0.23), 0.083, 49.8 + i * 0.52); B.add(f); }
  }

  buildSeaside();

  /* ------------------------------------------------------------------ */
  /*  Flowers → two instanced draw calls                                */
  /* ------------------------------------------------------------------ */

  function flushFlowers() {
    const entries = [];
    for (const [color, arr] of flowerBuckets) for (const f of arr) entries.push({ ...f, color });
    const bloomGeo = new THREE.IcosahedronGeometry(1, 0);
    const bloomMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86, flatShading: true });
    const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, entries.length);
    blooms.castShadow = false; blooms.receiveShadow = false; blooms.frustumCulled = false;
    const stems = entries.filter((f) => f.y < 0.985);
    const stemGeo = new THREE.CylinderGeometry(0.018, 0.025, 1, 5); stemGeo.translate(0, 0.5, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#6c9f70', roughness: 1 });
    const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, stems.length); stemMesh.frustumCulled = false; stemMesh.castShadow = false;
    const dummy = new THREE.Object3D(); const col = new THREE.Color();
    entries.forEach((f, i) => {
      dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(0, f.ry, 0); dummy.scale.set(0.14 * f.s, 0.105 * f.s, 0.14 * f.s); dummy.updateMatrix(); blooms.setMatrixAt(i, dummy.matrix); col.set(f.color); blooms.setColorAt(i, col);
    });
    stems.forEach((f, i) => {
      dummy.position.set(f.x, 0.075, f.z); dummy.rotation.set(0, f.ry, 0); dummy.scale.set(f.s, Math.max(0.05, f.y - 0.075), f.s); dummy.updateMatrix(); stemMesh.setMatrixAt(i, dummy.matrix);
    });
    blooms.instanceMatrix.needsUpdate = true; if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
    stemMesh.instanceMatrix.needsUpdate = true;
    group.add(stemMesh, blooms);
    specialMats.flowerBloom = bloomMat; specialMats.flowerBloomBase = bloomMat.color.clone(); specialMats.flowerBloomWet = new THREE.Color('#b3c9c7');
  }
  flushFlowers();

  /* ------------------------------------------------------------------ */
  /*  Puddles & wet-town response                                       */
  /* ------------------------------------------------------------------ */

  const puddleMat = new THREE.MeshPhysicalMaterial({ color: '#9ec4dd', transparent: true, opacity: 0, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false });
  const puddleGroup = new THREE.Group(); group.add(puddleGroup);
  const puddleCircle = new THREE.CircleGeometry(1, 26);
  const puddleSpots = [[0, 12.4, 3.3, 1.5], [3.1, 6.9, 2.1, 1.2], [-4.9, 8.5, 2.5, 1.2], [-1.7, 18.0, 2.8, 1.2], [-13.1, 27.4, 1.6, 1.0], [-22.8, 22.1, 2.5, 1.03], [-34.0, 20.7, 2.3, 1.05], [-23.9, 36.4, 2.0, 1.15], [9.0, 17.7, 2.4, 1.15], [36.5, 22.4, 2.7, 1.1], [31.0, -14.2, 2.8, 1.15], [24.6, -10.6, 2.2, 1.0], [-24.8, -11.7, 2.2, 1.0], [-21.1, -25.9, 2.0, 1.2], [-12.0, -30.5, 1.7, 1.2], [-28.2, -8.2, 1.9, 1.05], [12.3, 47.1, 2.5, 0.9], [0, 63.8, 1.4, 1.9], [0, 74.8, 1.3, 1.8], [1.4, 81.5, 2.0, 1.2]];
  puddleSpots.forEach(([x, z, sx, sz], i) => {
    const m = new THREE.Mesh(puddleCircle, puddleMat); m.position.set(x, groundHeightAt(x, z) + 0.018, z); m.scale.set(sx, sz, 1); m.rotation.x = -Math.PI / 2; m.rotation.z = i * 1.7; m.renderOrder = 2; puddleGroup.add(m);
  });
  puddleGroup.visible = false;

  let wetAmount = -1;
  function applyWetness(a) {
    if (Math.abs(a - wetAmount) < 0.004) return; wetAmount = a;
    for (const m of wetMats) {
      if (!m.userData.wetBaseColor) continue;
      m.roughness = THREE.MathUtils.lerp(m.userData.wetBaseRoughness ?? 0.9, 0.24, a);
      m.color.copy(m.userData.wetBaseColor).lerp(new THREE.Color('#9eafc4'), a * 0.28);
    }
    sandMat.roughness = THREE.MathUtils.lerp(0.98, 0.65, a); sandMat.color.copy(new THREE.Color('#f1ddbb')).lerp(new THREE.Color('#d8c0a0'), a * 0.25);
    puddleMat.opacity = a * 0.56; puddleGroup.visible = a > 0.015;
    specialMats.flowerBloom.color.copy(specialMats.flowerBloomBase).lerp(specialMats.flowerBloomWet, a * 0.24);
  }

  /* ------------------------------------------------------------------ */
  /*  Ground height & collisions                                         */
  /* ------------------------------------------------------------------ */

  function onPierDeck(x, z) {
    if (Math.abs(x) <= 2.14 && z >= PIER.shoreZ - 0.35 && z <= 79.2) return true;
    if (Math.abs(x) <= 3.82 && z >= 78.75 && z <= 83.88) return true;
    return false;
  }

  function groundHeightAt(x, z) {
    if (z > PIER.shoreZ - 0.02) return onPierDeck(x, z) ? PIER.top : 0.07;
    if (x >= 25.0 && x <= 48.0 && z >= 17.02 && z <= 21.5) return 0.14;
    if (x >= 4.5 && x <= 45.0 && z >= -24.8 && z <= -12.55) return 0.14;
    if (x >= -32.2 && x <= -15.8 && z >= 33.4 && z <= 38.2) return 0.14;
    if (x >= -45.3 && x <= -26.8 && z >= 2.55 && z <= 18.2) return 0.09;
    if (z >= 45.0 && z <= 49.3) return 0.165;
    if (z >= 41.4) return 0.075;
    return 0.05;
  }

  function canStand(x, z, radius = 0.33) {
    if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > 83.88) return false;
    if (z > PIER.shoreZ && !onPierDeck(x, z)) return false;
    for (const c of circles) {
      const dx = x - c.x, dz = z - c.z, rr2 = c.r + radius;
      if (dx * dx + dz * dz < rr2 * rr2) return false;
    }
    for (const b of boxes) {
      if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /*  Living details                                                    */
  /* ------------------------------------------------------------------ */

  function update(dt, elapsed, info = {}) {
    const night = info.night ?? 0; const rainAmount = info.rainAmount ?? 0; const hours = info.hours ?? 12;
    applyWetness(rainAmount);
    // windows & lights
    mat.glassWarm.emissiveIntensity = 0.34 + night * 1.95;
    mat.glassWarmSoft.emissiveIntensity = 0.22 + night * 1.65;
    mat.bulb.emissiveIntensity = 0.65 + night * 1.65;
    mat.lantern.emissiveIntensity = 0.4 + night * 1.55;
    mat.lanternCream.emissiveIntensity = 0.35 + night * 1.35;
    if (specialMats.officeGlass) specialMats.officeGlass.emissiveIntensity = 0.12 + night * 0.9;
    haloMat.opacity = 0.07 + night * 0.82;
    poolMat.opacity = 0.015 + night * 0.72;
    for (const pl of pointLights) pl.light.intensity = pl.strength * (night + 0.05);
    if (specialMats.lighthouseHalo) specialMats.lighthouseHalo.opacity = night * 0.64;
    if (specialMats.beamMat) specialMats.beamMat.opacity = night * 0.24;
    // trees sway
    for (const t of animated.trees) {
      const sw = t.userData.sway; if (!sw) continue;
      sw.crown.rotation.z = Math.sin(elapsed * 0.55 + sw.phase) * sw.amp;
      sw.crown.rotation.x = Math.sin(elapsed * 0.42 + sw.phase * 1.7) * sw.amp * 0.55;
    }
    // smoke & steam
    for (const s of animated.smoke) {
      if (!s.base) s.base = s.mesh.position.clone();
      const t = ((elapsed * (s.kind === 'steam' ? 0.32 : 0.12) + s.phase) % 1 + 1) % 1;
      s.mesh.position.set(s.base.x + Math.sin(t * 4.2 + s.phase * 8) * (s.kind === 'steam' ? 0.07 : 0.34) + t * (s.kind === 'steam' ? 0.05 : 0.55), s.base.y + t * (s.kind === 'steam' ? 0.85 : 2.7), s.base.z + Math.cos(t * 3 + s.phase * 5) * 0.14);
      s.mesh.scale.setScalar((0.13 + t * (s.kind === 'steam' ? 0.2 : 0.62)) * (s.kind === 'steam' ? 1 : 1));
      s.mesh.material.opacity = Math.sin(Math.PI * t) * (s.kind === 'steam' ? 0.26 : 0.36) * (1 - rainAmount * 0.45);
    }
    // fountain droplets
    for (const j of animated.waterJets) {
      if (j.kind === 'jet') {
        j.mesh.scale.y = 1 + 0.22 * Math.sin(elapsed * 5.2 + j.phase * 2.1);
        continue;
      }
      const t = ((elapsed * j.speed + j.phase) % 1 + 1) % 1;
      const range = 0.2 + t * 2.05 * j.power;
      j.mesh.position.set(Math.cos(j.angle) * range, 2.65 + 1.58 * t - 3.55 * t * t, Math.sin(j.angle) * range);
      j.mesh.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.45);
    }
    for (const r of animated.ripples) {
      if (r.type === 'foam') { r.mesh.position.z += Math.sin(elapsed * 0.45 + r.phase) * 0.0008; continue; }
      if (r.type === 'fountain') { r.mesh.scale.setScalar(1 + 0.12 * Math.sin(elapsed * 1.2 + r.phase)); r.mesh.material.opacity = 0.26 + 0.12 * Math.sin(elapsed * 1.2 + r.phase); }
    }
    // ducks drift
    for (const d of animated.ducks) {
      d.node.position.y = d.baseY + Math.sin(elapsed * 1.1 + d.phase) * 0.024;
      d.node.position.x = d.baseX + Math.sin(elapsed * 0.17 + d.phase) * 0.55;
      d.node.position.z = d.baseZ + Math.cos(elapsed * 0.14 + d.phase) * 0.45;
      d.node.rotation.z = Math.sin(elapsed * 1.1 + d.phase) * 0.045;
      d.node.rotation.y = Math.sin(elapsed * 0.24 + d.phase) * 0.6 + 0.5;
    }
    for (const c of animated.chimes) { const s = c.userData.swing; if (!s) continue; c.rotation.z = Math.sin(elapsed * 1.45 + s.phase) * s.amp; c.rotation.x = Math.sin(elapsed * 1.1 + s.phase * 1.3) * s.amp * 0.55; }
    for (const b of animated.boats) { b.node.position.y = b.baseY + Math.sin(elapsed * 0.65 + b.phase) * 0.13; b.node.rotation.z = Math.sin(elapsed * 0.5 + b.phase) * 0.035; b.node.rotation.x = Math.cos(elapsed * 0.6 + b.phase) * 0.02; }
    for (const g of animated.seagulls) {
      const a = elapsed * g.speed + g.phase; g.node.position.set(g.cx + Math.cos(a) * g.radius, g.cy + Math.sin(a * 1.7) * 1.3, g.cz + Math.sin(a) * g.radius * 0.6); g.node.rotation.y = -a + (g.speed > 0 ? Math.PI : 0);
      const flap = Math.sin(elapsed * 4.8 + g.phase * 2) * 0.45; g.wr.rotation.x = flap; g.wl.rotation.x = -flap;
    }
    for (const b of animated.butterflies) {
      const a = elapsed * b.speed + b.phase; b.node.position.set(b.cx + Math.cos(a) * b.radius, b.baseY + Math.sin(a * 2.3) * 0.22, b.cz + Math.sin(a * 1.4) * b.radius); b.node.rotation.y = -a + 1;
      const flap = Math.sin(elapsed * 12 + b.phase) * 0.8; b.wingL.rotation.y = 0.5 + flap; b.wingR.rotation.y = -0.5 - flap;
    }
    for (const sp of animated.spinning) sp.node.rotation.y += dt * sp.speed;
    if (animated.flowerClock) {
      animated.flowerClock.hourHand.rotation.y = -(((hours % 12) + 12) % 12) / 12 * Math.PI * 2;
      animated.flowerClock.minuteHand.rotation.y = -(hours % 1) * Math.PI * 2;
    }
    seaUniforms.uTime.value = elapsed;
    // flowers slightly wake up in the rain (darker petals); already handled in wetness.
  }

  return {
    group, boxes, circles, specialMats, seaUniforms, seaMat, animated, pointLights, wetMats, puddleMat, puddleGroup,
    canStand, groundHeightAt, onPierDeck, update, applyWetness, WORLD_BOUNDS, PIER, hgtNear: (x, z) => groundHeightAt(x, z),
  };
}
