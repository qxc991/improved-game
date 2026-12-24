// 2D 立绘纸片人：角色在 3D 世界里以始终面向镜头的 Sprite 呈现（2.5D）。
// 美术贴图由 character-art.js 用 Canvas/SVG 光栅化生成；对外保留原有
// createHuman / updateHumanRig / createNPC / createCompanion / attachNameTag 接口，
// rig.root / rig.nameTag / rig._npcEnergy 契约不变。
import * as THREE from 'three';
import { CHARACTERS, NPCS } from './content.js';
import { getCharacterArt } from './character-art.js';

function getLook(id) {
  if (id === 'zhixia') return { hair: 'bob', glasses: true, outfit: 'blazer', style: 'zhixia', scale: 1 };
  if (id === 'wanqing') return { hair: 'ponytail', flowerPin: true, outfit: 'apron', style: 'wanqing', scale: 1 };
  const npc = NPCS.find((n) => n.id === id);
  return { ...(npc?.look || {}), style: 'npc' };
}

/* 共享脚下柔和椭圆阴影贴图 */
let _shadowTex = null;
function shadowTexture() {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(40,32,44,0.5)');
  g.addColorStop(0.7, 'rgba(40,32,44,0.18)');
  g.addColorStop(1, 'rgba(40,32,44,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  _shadowTex = new THREE.CanvasTexture(c);
  _shadowTex.colorSpace = THREE.SRGBColorSpace;
  return _shadowTex;
}

/**
 * 创建一个 2D 立绘角色。返回的 rig 供 updateHumanRig() 与 game 代码驱动。
 * 贴图异步就绪；就绪前 sprite 保持透明，避免出现空白方块。
 */
export function createHuman(id, options = {}) {
  const isHero = id === 'zhixia' || id === 'wanqing';
  const npc = isHero ? null : NPCS.find((n) => n.id === id);
  const palette = isHero ? CHARACTERS[id].palette : npc.palette;
  const look = getLook(id);
  const scale = options.scale ?? look.scale ?? 1;

  const root = new THREE.Group(); root.name = `human-${id}`;
  root.scale.setScalar(scale);

  /* 立绘 Sprite（始终面向镜头） */
  const mat = new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    toneMapped: false, opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 5;
  root.add(sprite);

  /* 脚下椭圆阴影（贴地平面，不随镜头翻转） */
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 28),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.32, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.scale.set(0.34, 0.2, 1);
  shadow.renderOrder = 1;
  root.add(shadow);

  const rig = {
    id, root, sprite, shadow, look, style: look.style,
    phase: id.length * 1.37,
    _motion: 0, _walk: 0, _frame: 0, _art: null,
    /* 兼容旧 3D rig 的字段占位（纸片人不再使用） */
    upper: root, head: root, legs: [], arms: [], eyes: [], brows: [],
    mouth: null, ponytail: null, glasses: null, hairBack: null, prop: null,
  };

  getCharacterArt(id, palette, look).then((art) => {
    if (!root.parent && !rig._cancelled) return;
    rig._art = art;
    mat.map = art.open;
    mat.needsUpdate = true;
    sprite.scale.set(art.width, art.height, 1);
    sprite.position.y = art.height * (art.anchorY ?? 0.5);
    shadow.scale.set(art.width * 0.34, art.width * 0.2, 1);
    mat.opacity = 1;
  }).catch((err) => {
    console.error('[character-art] 立绘加载失败', id, err && err.message ? err.message : String(err));
  });

  root.userData.rig = rig;
  return rig;
}

/** 待机呼吸 / 眨眼 / 步态起伏与轻微摆动；疲惫姿态由能量与动画节奏体现。 */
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
  const lively = isWanqing ? 1 : isNpc ? (rig.look.child ? 0.95 : 0.25) : 0;

  const breath = Math.sin(elapsed * 1.55 + phase) * 0.015;
  const bounceIdle = isWanqing ? Math.abs(Math.sin(elapsed * 2.05 + phase)) * 0.03 : (rig.look.child ? Math.abs(Math.sin(elapsed * 2.4 + phase)) * 0.022 : 0);
  const bounceWalk = Math.abs(Math.sin(w)) * (isWanqing ? 0.06 : 0.04) * motion;
  const bob = breath + bounceIdle * (1 - motion) + bounceWalk;

  const sprite = rig.sprite;
  if (sprite && rig._art) {
    sprite.position.y = rig._art.height * (rig._art.anchorY ?? 0.5) + bob;
    // 走路左右轻摆 + 待机轻微晃动
    const sway = Math.sin(w) * 0.035 * motion + (isWanqing ? Math.sin(elapsed * 1.4 + phase) * 0.012 : 0);
    sprite.material.rotation = sway;
    // 帧：行走在步态 A/B 间交替；待机走睁眼/眨眼。
    const walking = motion > 0.45;
    const blinkCycle = (elapsed * 0.19 + phase * 0.173) % 1;
    const closed = blinkCycle > 0.965;
    let frame;
    if (walking) {
      frame = Math.floor(w / Math.PI) % 2 === 0 ? 2 : 3;
    } else {
      frame = closed ? 1 : 0;
    }
    if (frame !== rig._frame) {
      rig._frame = frame;
      const map = frame === 1 ? rig._art.closed : frame === 2 ? rig._art.walkA : frame === 3 ? rig._art.walkB : rig._art.open;
      sprite.material.map = map;
      sprite.material.needsUpdate = true;
    }
  }
  if (rig.shadow) {
    rig.shadow.material.opacity = 0.3 - bounceWalk * 1.4;
    const s = 1 + bounceWalk * 0.6;
    rig.shadow.scale.set((rig._art ? rig._art.width * 0.34 : 0.34) * s, (rig._art ? rig._art.width * 0.2 : 0.2) * s, 1);
  }
  void lively;
}

export function createNPC(id) {
  const rig = createHuman(id);
  rig._npcEnergy = { xiaoman: 1, chenbo: 0.5, linshen: 0.95, aze: 0.9, qiaoqiao: 0.8, azhan: 0.55 }[id] ?? 0.7;
  return rig;
}

export function createCompanion(id) {
  return createHuman(id);
}

/** 头顶浮动名牌。 */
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
  ctx.fillStyle = '#fff7e9'; ctx.font = '700 60px "LXGW WenKai", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
