// 2D 全身立绘（绘本风）：把每位角色绘成透明底 SVG，光栅化为 Sprite 贴图。
// 不加载外部美术资源；配色与发型/配饰完全来自 content.js 的 palette / look。
// 帧：0 睁眼待机 / 1 闭眼眨眼 / 2 步态 A / 3 步态 B（交替行走）。
import * as THREE from 'three';

const ART_W = 512;
const ART_H = 1024;

const _cache = new Map();

/* ------------------------------------------------------------------ */
/*  SVG 小助手                                                         */
/* ------------------------------------------------------------------ */
function E(x, y, rx, ry, fill, extra = '') {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
}
function C(x, y, r, fill, extra = '') {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
}
function P(d, fill, extra = '') {
  // 去除 extra 里重复带入的 fill="none" / fill='none'，避免 XML 重复属性。
  extra = extra.replace(/\s*fill=["']none["']/g, '');
  return `<path d="${d}" fill="${fill}" ${extra}/>`;
}
function R(x, y, w, h, rx, fill, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
}

/* 布局（512×1024）：约 5.7 头身，头 cy=218，脚 y≈880 */
const HEAD = { cx: 256, cy: 218, rx: 70, ry: 78 };

/* ------------------------------------------------------------------ */
/*  各层绘制                                                           */
/* ------------------------------------------------------------------ */

function backHair(p, look) {
  const hair = p.hair;
  const light = p.hairLight || p.hair;
  const h = look.hair;
  let s = '';
  if (h === 'ponytail') {
    // 脑后马尾束在右侧
    s += P('M316 150 C386 176 400 276 360 356 L324 324 C340 258 332 192 294 164 Z', hair, 'opacity=".96"');
    s += P('M348 190 C368 232 364 286 344 322', 'none', `stroke="${light}" stroke-width="6" opacity=".4" stroke-linecap="round"`);
  } else if (h === 'bun') {
    s += C(256, 80, 40, hair);
    s += C(256, 80, 18, light, 'opacity=".55"');
    s += P('M232 66 C246 52 272 50 288 64', 'none', `stroke="${light}" stroke-width="5" opacity=".5" stroke-linecap="round"`);
  }
  // 后脑长发（两侧垂到肩下）
  s += P('M178 214 C160 126 206 96 256 96 C306 96 352 126 334 214 L342 396 C324 424 296 416 286 390 L226 390 C216 416 188 424 170 396 Z', hair);
  return s;
}

function legsAndShoes(p, look, pose) {
  const trouser = look.boyish || look.grandpa;
  const legMat = trouser ? p.bottom : p.skin;
  const sock = p.blouse || '#fff2e1';
  const shoe = p.shoes || '#493e59';
  const sole = p.bottom || '#3a3345';
  // 步态：A 左腿前/右腿后，B 镜像；待机直立。
  const swing = pose === 1 ? 1 : pose === 2 ? -1 : 0;
  const lFwd = swing * 9, rFwd = -swing * 9;
  const lX = 226 + swing * 3, rX = 286 - swing * 3;
  let s = '';
  // 左腿（与右腿留缝，自然站姿）
  s += `<path d="M${lX - 16} 460 L${lX + 16} 460 L${lX + 15 + lFwd} 806 L${lX - 15 + lFwd} 806 Z" fill="${legMat}"/>`;
  // 右腿
  s += `<path d="M${rX - 16} 460 L${rX + 16} 460 L${rX + 15 - rFwd} 806 L${rX - 15 - rFwd} 806 Z" fill="${legMat}"/>`;
  if (!trouser) {
    // 白袜
    s += R(lX - 15, 748, 30, 58, 13, sock, 'opacity=".95"');
    s += R(rX - 15, 748, 30, 58, 13, sock, 'opacity=".95"');
  }
  // 左脚鞋（外撇，带鞋底）
  s += P(`M${lX - 26 + lFwd} 928 Q${lX - 28 + lFwd} 836 ${lX - 2 + lFwd} 836 L${lX + 14 + lFwd} 836 Q${lX + 26 + lFwd} 840 ${lX + 28 + lFwd} 900 L${lX + 26 + lFwd} 928 Z`, shoe);
  s += R(lX - 26 + lFwd, 916, 54, 12, 6, sole, 'opacity=".5"');
  // 右脚鞋
  s += P(`M${rX - 28 - rFwd} 928 Q${rX - 26 - rFwd} 840 ${rX - 14 - rFwd} 836 L${rX + 2 - rFwd} 836 Q${rX + 28 - rFwd} 836 ${rX + 26 - rFwd} 900 L${rX + 28 - rFwd} 928 Z`, shoe);
  s += R(rX - 28 - rFwd, 916, 54, 12, 6, sole, 'opacity=".5"');
  return s;
}

function bottom(p, look, pose) {
  if (look.boyish || look.grandpa) {
    return P('M198 470 L314 470 L320 558 L192 558 Z', p.bottom);
  }
  const hem = p.ribbon || '#fff7ed';
  let s = P('M178 466 L334 466 L362 602 L150 602 Z', p.bottom);
  // 裙摆荷叶边
  s += P('M150 584 L362 584 L362 602 L150 602 Z', hem, 'opacity=".5"');
  s += P('M150 584 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0', 'none', `stroke="${hem}" stroke-width="6" opacity=".7" stroke-linecap="round"`);
  return s;
}

function torso(p, look) {
  const blouse = p.blouse || '#fff2e1';
  let s = '';
  if (look.outfit === 'blazer') {
    // 西装外套
    s += P('M192 316 C212 300 300 300 320 316 L336 478 L176 478 Z', p.top);
    // 白衬衫 V 领
    s += P('M228 312 L256 378 L284 312 L284 430 L228 430 Z', blouse);
    // 翻领（左右）
    s += P('M198 318 L228 312 L244 368 L216 356 Z', p.topLight || p.top, 'opacity=".92"');
    s += P('M314 318 L284 312 L268 368 L296 356 Z', p.topLight || p.top, 'opacity=".92"');
    // 衬衫纽扣
    s += C(256, 396, 4, p.ribbon || p.top, 'opacity=".7"');
    s += C(256, 416, 4, p.ribbon || p.top, 'opacity=".7"');
    // 蝴蝶结
    s += P('M256 348 L236 336 L234 360 Z', p.ribbon);
    s += P('M256 348 L276 336 L278 360 Z', p.ribbon);
    s += C(256, 349, 7, p.ribbon);
    // 腰带 + 扣
    s += R(182, 456, 148, 18, 9, p.bottom || '#c9b493');
    s += R(246, 458, 20, 14, 4, p.accessory || '#f4c97a');
    // 斜挎包带 + 包
    s += P('M302 310 L188 470', 'none', `stroke="${p.bag}" stroke-width="9" stroke-linecap="round"`);
    s += R(156, 452, 66, 70, 12, p.bag);
    s += R(156, 452, 66, 18, 9, p.ribbon || p.bag);
    s += C(189, 486, 5, p.accessory || '#f4c97a');
  } else if (look.outfit === 'apron' || look.apron) {
    const apron = look.apron || p.ribbon || '#fff1d6';
    // 内搭上衣
    s += P('M192 316 C212 300 300 300 320 316 L336 478 L176 478 Z', p.top);
    // 围裙主体
    s += P('M216 330 L296 330 L304 478 L208 478 Z', apron, 'opacity=".97"');
    // 肩带
    s += P('M228 330 L228 308', 'none', `stroke="${apron}" stroke-width="10" stroke-linecap="round"`);
    s += P('M284 330 L284 308', 'none', `stroke="${apron}" stroke-width="10" stroke-linecap="round"`);
    // 围裙领口花边
    s += P('M216 330 L296 330 L296 346 L216 346 Z', '#fff6ea', 'opacity=".55"');
    // 胸前小口袋
    s += R(236, 396, 40, 34, 8, '#fff6ea', 'opacity=".35"');
    s += R(236, 396, 40, 10, 5, '#fff6ea', 'opacity=".5"');
    // 围裙纽扣
    s += C(256, 372, 4.5, p.accessory || '#ffd36f');
    s += C(256, 392, 4.5, p.accessory || '#ffd36f');
    // 下摆荷叶边
    s += P('M208 462 L304 462 L304 478 L208 478 Z', '#fff6ea', 'opacity=".45"');
  } else {
    // 普通上衣 + 领口 + 纽扣
    s += P('M192 316 C212 300 300 300 320 316 L336 478 L176 478 Z', p.top);
    s += P('M228 312 L256 366 L284 312', 'none', `stroke="${blouse}" stroke-width="6" stroke-linecap="round" opacity=".85"`);
    s += C(256, 392, 5, p.ribbon || p.accessory || '#f4c97a');
    s += C(256, 420, 5, p.ribbon || p.accessory || '#f4c97a');
    // 袖口收边
    s += R(184, 330, 16, 120, 8, p.topLight || p.top, 'opacity=".7"');
    s += R(312, 330, 16, 120, 8, p.topLight || p.top, 'opacity=".7"');
  }
  return s;
}

function arms(p, look, pose) {
  const sleeve = p.top;
  const swing = pose === 1 ? 1 : pose === 2 ? -1 : 0;
  // 左臂（画面左）：步态 B 前 / A 后；右臂镜像
  const lDy = -swing * 14, rDy = swing * 14;
  let s = '';
  // 左上臂袖管
  s += P('M188 322 C168 336 162 396 168 462 L188 468 C192 416 198 366 204 338 Z', sleeve);
  // 左前臂 + 袖口
  s += P('M168 456 C164 476 164 492 168 506 L188 504 C190 488 190 472 188 456 Z', p.skin, `transform="translate(0 ${lDy})"`);
  s += R(164, 452, 26, 16, 7, blouseCuff(p), `transform="translate(0 ${lDy})"`);
  // 左手（手掌 + 拇指/手指暗示）
  s += E(176, 520 + lDy, 17, 21, p.skin);
  s += E(187, 510 + lDy, 9, 11, p.skin, 'opacity=".9"');
  s += P('M168 516 L164 530', 'none', `stroke="${p.skinShade || p.skin}" stroke-width="3" opacity=".5" stroke-linecap="round"`);
  // 右上臂袖管
  s += P('M324 322 C344 336 350 396 344 462 L324 468 C320 416 314 366 308 338 Z', sleeve);
  // 右前臂 + 袖口
  s += P('M344 456 C348 476 348 492 344 506 L324 504 C322 488 322 472 324 456 Z', p.skin, `transform="translate(0 ${rDy})"`);
  s += R(322, 452, 26, 16, 7, blouseCuff(p), `transform="translate(0 ${rDy})"`);
  // 右手
  s += E(336, 520 + rDy, 17, 21, p.skin);
  s += E(325, 510 + rDy, 9, 11, p.skin, 'opacity=".9"');
  s += P('M344 516 L348 530', 'none', `stroke="${p.skinShade || p.skin}" stroke-width="3" opacity=".5" stroke-linecap="round"`);
  return s;
}
function blouseCuff(p) { return p.topLight || p.top; }

function headAndFace(p, look, closed) {
  const skin = p.skin;
  const skinShade = p.skinShade || p.skin;
  let s = '';
  // 耳朵
  s += E(182, 236, 14, 20, skin);
  s += E(330, 236, 14, 20, skin);
  s += E(182, 238, 7, 10, skinShade, 'opacity=".35"');
  s += E(330, 238, 7, 10, skinShade, 'opacity=".35"');
  // 脸
  s += E(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, skin);
  // 腮红（柔和径向）
  s += E(204, 258, 18, 11, '#ef8f8c', 'opacity=".34"');
  s += E(308, 258, 18, 11, '#ef8f8c', 'opacity=".34"');
  // 鼻
  s += P('M256 246 C254 254 252 258 256 261 C260 261 259 256 258 252', skinShade, 'opacity=".7"');
  const brow = p.hair;
  // 眉毛（柔和）
  s += P('M210 204 C220 198 234 198 242 203', 'none', `stroke="${brow}" stroke-width="6" stroke-linecap="round"`);
  s += P('M270 203 C278 198 292 198 302 204', 'none', `stroke="${brow}" stroke-width="6" stroke-linecap="round"`);

  if (closed) {
    s += P('M212 236 C218 242 232 242 238 236', 'none', `stroke="${brow}" stroke-width="5" stroke-linecap="round"`);
    s += P('M274 236 C280 242 294 242 300 236', 'none', `stroke="${brow}" stroke-width="5" stroke-linecap="round"`);
  } else {
    const eye = p.hair;
    for (const ex of [226, 286]) {
      // 眼白
      s += E(ex, 236, 13, 15, '#fffaf2');
      // 虹膜
      s += E(ex, 238, 9, 11, eye);
      // 瞳孔
      s += C(ex, 240, 4.6, '#352d3d');
      // 高光（主 + 次）
      s += C(ex - 3, 233, 3, '#fff', 'opacity=".95"');
      s += C(ex + 3, 242, 1.6, '#fff', 'opacity=".7"');
      // 上睫毛线
      s += P(`M${ex - 12} 228 C${ex - 4} 221 ${ex + 6} 221 ${ex + 12} 228`, 'none', `stroke="${eye}" stroke-width="4" stroke-linecap="round"`);
      // 下睫毛淡线
      s += P(`M${ex - 8} 246 C${ex - 2} 249 ${ex + 4} 249 ${ex + 9} 246`, 'none', `stroke="${eye}" stroke-width="2" opacity=".35" stroke-linecap="round"`);
    }
  }
  // 嘴（唇色 + 嘴角）
  if (look.outfit === 'apron') {
    s += P('M240 272 C248 282 264 282 272 272', 'none', 'stroke="#c4736a" stroke-width="5" stroke-linecap="round"');
    s += P('M244 276 C250 281 262 281 268 276', 'none', 'stroke="#f2b1a3" stroke-width="3" opacity=".6" stroke-linecap="round"');
  } else {
    s += P('M244 272 C250 278 262 278 268 272', 'none', 'stroke="#c4736a" stroke-width="5" stroke-linecap="round"');
    s += P('M248 276 C252 279 260 279 264 276', 'none', 'stroke="#f2b1a3" stroke-width="3" opacity=".6" stroke-linecap="round"');
  }
  // 胡须（陈伯）
  if (look.beard) {
    s += P('M200 258 C204 316 228 338 256 338 C284 338 308 316 312 258 C296 284 280 288 256 288 C232 288 216 284 200 258 Z', p.hairLight || p.hair, 'opacity=".95"');
    s += P('M240 272 C246 268 266 268 272 272', 'none', `stroke="${p.hair}" stroke-width="4" stroke-linecap="round"`);
  }
  return s;
}

function frontHair(p, look) {
  const hair = p.hair;
  const light = p.hairLight || p.hair;
  let s = '';
  const h = look.hair;
  if (h === 'ponytail') {
    s += P('M174 220 C178 136 218 102 256 102 C294 102 334 136 338 220 C320 182 306 170 294 182 C298 162 284 150 274 162 C268 144 250 144 246 162 C236 148 220 158 224 180 C208 168 194 182 184 206 Z', hair);
    s += P('M182 220 C178 264 182 304 194 328 L206 324 C198 294 196 260 198 230 Z', hair, 'opacity=".92"');
    s += P('M330 220 C334 264 330 304 318 328 L306 324 C314 294 316 260 314 230 Z', hair, 'opacity=".92"');
  } else if (h === 'bun') {
    s += P('M176 218 C180 138 218 104 256 104 C294 104 332 138 336 218 C316 180 294 168 274 180 C278 162 260 150 250 162 C238 148 222 158 224 178 C208 166 194 182 186 202 Z', hair);
  } else if (h === 'short') {
    s += P('M176 216 C180 142 216 108 256 108 C296 108 332 142 336 216 C314 182 294 172 276 184 C280 166 262 154 252 166 C240 152 224 160 226 180 C210 170 196 182 188 200 Z', hair);
  } else {
    s += P('M174 220 C178 134 218 100 256 100 C294 100 334 134 338 220 C320 182 306 170 294 182 C298 162 284 150 274 162 C268 144 250 144 246 162 C236 148 220 158 224 180 C208 168 194 182 184 206 Z', hair);
    s += P('M182 220 C178 266 182 308 196 334 L210 328 C200 296 198 258 200 228 Z', hair, 'opacity=".92"');
    s += P('M330 220 C334 266 330 308 316 334 L302 328 C312 296 314 258 312 228 Z', hair, 'opacity=".92"');
  }
  // 发丝高光
  s += P('M214 130 C232 116 272 114 292 130', 'none', `stroke="${light}" stroke-width="5" opacity=".5" stroke-linecap="round"`);
  s += P('M204 156 C214 140 232 132 246 134', 'none', `stroke="${light}" stroke-width="4" opacity=".35" stroke-linecap="round"`);
  return s;
}

function accessories(p, look, id) {
  let s = '';
  if (look.glasses) {
    const gm = p.bag || '#b78b5d';
    s += `<g fill="none" stroke="${gm}" stroke-width="6">
      <circle cx="224" cy="236" r="26"/>
      <circle cx="288" cy="236" r="26"/>
      <path d="M250 234 C254 230 262 230 266 234 M198 232 L178 226 M314 232 L334 226"/>
    </g>`;
    s += R(200, 222, 48, 26, 12, '#dfeef5', 'opacity=".14"');
    s += R(264, 222, 48, 26, 12, '#dfeef5', 'opacity=".14"');
  }
  if (look.flowerPin) {
    s += `<g transform="translate(320 164) rotate(16)">
      ${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="${Math.cos(a * Math.PI / 180) * 15}" cy="${Math.sin(a * Math.PI / 180) * 15}" rx="10" ry="8" fill="${p.accessory || '#ffe199'}" transform="rotate(${a})"/>`).join('')}
      <circle r="7" fill="#fff6dd"/>
    </g>`;
  }
  if (look.hat === 'sunhat') {
    s += `<ellipse cx="256" cy="116" rx="118" ry="25" fill="#f0cd7d" transform="rotate(-3 256 116)"/>`;
    s += P('M188 110 C194 64 224 44 256 44 C288 44 318 64 324 108 C288 120 226 121 188 110 Z', '#f5da96');
    s += P('M190 110 C226 118 286 119 322 108', 'none', `stroke="${p.ribbon || '#e9a17f'}" stroke-width="12"`);
  } else if (look.hat === 'cap') {
    s += P('M184 108 C184 68 218 48 256 48 C294 48 328 68 328 104 C286 118 228 118 184 108 Z', p.top);
    s += P('M328 104 C354 102 370 112 372 126 C342 138 314 138 288 130 C310 120 320 110 328 104 Z', p.top);
    s += C(256, 58, 7, p.ribbon || p.accessory);
  } else if (look.hat === 'beret') {
    s += P('M188 104 C184 64 222 40 260 42 C300 44 326 68 322 102 C284 116 226 116 188 104 Z', p.top);
    s += P('M258 42 C260 32 270 28 278 32', 'none', `stroke="${p.top}" stroke-width="6" stroke-linecap="round"`);
    s += P('M194 104 C230 112 280 112 318 102', 'none', `stroke="${p.ribbon || p.accessory}" stroke-width="6" opacity=".8"`);
  }
  if (look.camera) {
    s += P('M182 344 C206 360 306 360 330 344', 'none', `stroke="${p.bag}" stroke-width="8" opacity=".85"`);
    s += R(216, 356, 80, 52, 10, p.bag);
    s += C(256, 382, 16, '#3c4858', 'stroke="#f6e7d2" stroke-width="4"');
    s += C(256, 382, 8, '#6f94ab');
    s += R(282, 358, 16, 10, 3, '#f4d38e');
  }
  if (look.bag === 'tote') {
    s += R(316, 418, 58, 66, 10, p.bag);
    s += P('M326 418 C326 398 364 398 364 418', 'none', `stroke="${p.bag}" stroke-width="7"`);
  }
  if (id === 'xiaoman') {
    s += P('M172 506 L152 404', 'none', `stroke="#c09a64" stroke-width="8" stroke-linecap="round"`);
    const cols = ['#f09b82', '#f7d27c', '#8bc2b7', '#f7b6c5'];
    s += `<g transform="translate(148 388)">`;
    for (let i = 0; i < 4; i++) {
      s += `<ellipse cx="0" cy="-19" rx="12" ry="19" fill="${cols[i]}" transform="rotate(${i * 90})"/>`;
    }
    s += `<circle r="9" fill="#fff4d9"/></g>`;
  }
  if (look.freckles) {
    for (const [fx, fy] of [[214, 250], [224, 254], [234, 250], [278, 250], [288, 254], [298, 250]]) {
      s += C(fx, fy, 2.6, '#c98a6a', 'opacity=".55"');
    }
  }
  return s;
}

/** 组装全身 SVG（透明底）。frame: 0 睁眼 / 1 闭眼 / 2 步态A / 3 步态B。 */
export function fullBodySVG(id, p, look, frame = 0) {
  const closed = frame === 1;
  const pose = frame === 2 ? 1 : frame === 3 ? 2 : 0;
  const layers = [
    backHair(p, look),
    legsAndShoes(p, look, pose),
    bottom(p, look, pose),
    torso(p, look),
    arms(p, look, pose),
    headAndFace(p, look, closed),
    frontHair(p, look),
    accessories(p, look, id),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}">
    ${layers.join('\n')}
  </svg>`;
}

/* ------------------------------------------------------------------ */
/*  贴图缓存与光栅化                                                   */
/* ------------------------------------------------------------------ */

function rasterize(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = ART_W; canvas.height = ART_H;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, ART_W, ART_H);
      ctx.drawImage(img, 0, 0, ART_W, ART_H);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = (e) => reject(e);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/** 取某角色的帧贴图（待机睁眼/眨眼/步态A/步态B），带缓存。 */
export async function getCharacterArt(id, p, look) {
  if (_cache.has(id)) return _cache.get(id);
  const [open, closed, walkA, walkB] = await Promise.all([
    rasterize(fullBodySVG(id, p, look, 0)),
    rasterize(fullBodySVG(id, p, look, 1)),
    rasterize(fullBodySVG(id, p, look, 2)),
    rasterize(fullBodySVG(id, p, look, 3)),
  ]);
  const height = 1.78;
  // 鞋底位于画布 928/1024 处，Sprite 锚点按此对齐地面，避免人物悬空。
  const art = { open, closed, walkA, walkB, height, width: height * (ART_W / ART_H), anchorY: 928 / ART_H - 0.5 };
  _cache.set(id, art);
  return art;
}

/** 供调试/自查：当前已缓存的角色数。 */
export function cachedArtCount() { return _cache.size; }

if (typeof window !== 'undefined') {
  window.__qingyuArt = { fullBodySVG, cachedArtCount };
}
