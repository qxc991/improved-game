// 《晴雨之间》公共冒烟测试（Playwright Core + 本机 Edge / Chrome）。
//
// 用法：
//   node tools/smoke-test.mjs
//   EDGE_PATH=/path/to/msedge.exe node tools/smoke-test.mjs   # 浏览器不在默认位置时覆盖
//
// 本脚本自启一个独立端口的零依赖静态服务器，不依赖 .local/ 下的任何调试脚本。
// 覆盖：标题屏、进入游戏、HUD、移动、一次真实待办活动、游戏内 BGM 实际推进、
//       手机竖屏（390x844）触屏完成早餐与手账弹窗、手机横屏（844x390）布局不重叠、
//       原声带试听室曲目数量；全程收集 console error / pageerror / HTTP 4xx-5xx。

import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVE = path.join(ROOT, 'tools', 'serve.mjs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* 浏览器探测                                                          */
/* ------------------------------------------------------------------ */
function detectBrowser() {
  const env = process.env.EDGE_PATH || process.env.BROWSER_PATH;
  if (env && fs.existsSync(env)) return env;

  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    );
  } else {
    candidates.push('microsoft-edge', 'edge', 'google-chrome', 'chrome', 'chromium', 'chromium-browser');
  }
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  // PATH 上再找一轮
  const names = process.platform === 'win32'
    ? ['msedge', 'edge', 'chrome', 'chromium']
    : ['microsoft-edge', 'edge', 'google-chrome', 'chrome', 'chromium', 'chromium-browser'];
  for (const name of names) {
    try {
      const cmd = process.platform === 'win32' ? 'where' : 'command -v';
      const out = execFileSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const first = out.split(/\r?\n/)[0].trim();
      if (first && fs.existsSync(first)) return first;
    } catch { /* not on PATH */ }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 独立静态服务器                                                      */
/* ------------------------------------------------------------------ */
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`, { method: 'HEAD' });
      if (res.status > 0) return;
    } catch { /* not up yet */ }
    await sleep(120);
  }
  throw new Error(`本地服务器在端口 ${port} 上启动超时`);
}

/* ------------------------------------------------------------------ */
/* 断言与收集                                                          */
/* ------------------------------------------------------------------ */
const failures = [];
const checks = [];
function check(name, cond, detail = '') {
  checks.push(name);
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(`${name}${detail ? ' — ' + detail : ''}`);
    console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function attachCollectors(page) {
  const errors = [];
  const httpErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('response', (r) => { if (r.status() >= 400) httpErrors.push(`${r.status()} ${r.url()}`); });
  return { errors, httpErrors };
}

const ready = (page) => page.waitForFunction(() => window.__qingyuReady === true, null, { timeout: 30000 });
const waitPlaying = (page) => page.waitForFunction(
  () => window.__qingyu?.snapshot().mode === 'playing' && !window.__qingyu.snapshot().busy,
  null, { timeout: 12000 },
);
const snap = (page) => page.evaluate(() => window.__qingyu.snapshot());

async function placeNear(page, id, back = 0.45) {
  const p = await page.evaluate(([id, back]) => window.__qingyu.placeNear(id, back), [id, back]);
  if (!p) throw new Error(`找不到 ${id} 的站位点`);
  await sleep(230);
}

async function nearestIs(page, prefix) {
  await page.waitForFunction(
    (pre) => { const n = window.__qingyu.snapshot().nearest; return n && n.startsWith(pre); },
    prefix, { timeout: 5000 },
  );
}

async function completeActivity(page) {
  await page.waitForFunction(() => !document.getElementById('activity-layer').classList.contains('hidden'), null, { timeout: 4000 });
  await page.click('#activity-confirm');
  await page.waitForFunction(() => document.getElementById('activity-layer').classList.contains('hidden'), null, { timeout: 8000 });
  await sleep(200);
}

/* ------------------------------------------------------------------ */
/* 主流程                                                              */
/* ------------------------------------------------------------------ */
async function main() {
  const browserPath = detectBrowser();
  if (!browserPath) {
    console.error('未找到本机 Edge / Chrome。可用 EDGE_PATH 环境变量指定浏览器可执行文件。');
    process.exit(2);
  }
  console.log(`浏览器：${browserPath}`);

  const port = await freePort();
  const server = spawn(process.execPath, [SERVE, String(port)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (d) => process.stdout.write(`[serve] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`[serve] ${d}`));
  let browser;

  try {
    await waitForServer(port);
    const base = `http://127.0.0.1:${port}`;
    console.log(`\n本地服务器：${base}`);

    browser = await chromium.launch({
      executablePath: browserPath,
      headless: true,
      args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
      ignoreDefaultArgs: ['--disable-gpu'],
    });

    /* ---------- 桌面：标题屏 ---------- */
    console.log('\n[桌面] 标题屏');
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const dCol = attachCollectors(desktop);
    await desktop.goto(`${base}/`, { waitUntil: 'load' });
    await desktop.evaluate(() => localStorage.clear());
    await desktop.reload({ waitUntil: 'load' });
    await ready(desktop);
    await sleep(600);
    const cardCount = await desktop.locator('#character-cards .char-card').count();
    check('标题屏渲染出两位主角卡片', cardCount === 2, `cards=${cardCount}`);
    const heroText = await desktop.locator('#hero-title').innerText();
    check('标题屏主标题存在', heroText.includes('晴雨'), heroText);

    /* ---------- 桌面：进入游戏与 HUD ---------- */
    console.log('\n[桌面] 进入游戏与 HUD');
    await desktop.locator('.char-card[data-character="zhixia"]').click();
    await desktop.click('#start-btn');
    await waitPlaying(desktop);
    await sleep(500);
    let st = await snap(desktop);
    check('进入游戏后为游玩状态第 1 天', st.mode === 'playing' && st.day === 1, JSON.stringify(st));
    const hudVisible = await desktop.evaluate(() =>
      ['sky-card', 'task-card', 'task-list'].every((id) => !document.getElementById(id).classList.contains('hidden')));
    check('天气卡 / 待办卡 / 待办列表可见', hudVisible);
    const taskCount = await desktop.locator('#task-list .task-item').count();
    check('待办列表列出 5 件小事', taskCount === 5, `items=${taskCount}`);

    /* ---------- 桌面：移动 ---------- */
    console.log('\n[桌面] 移动');
    await desktop.evaluate(() => window.__qingyu.teleport(0, 24, Math.PI));
    const z0 = (await snap(desktop)).player.z;
    await desktop.keyboard.down('w');
    await sleep(900);
    await desktop.keyboard.up('w');
    await sleep(200);
    const z1 = (await snap(desktop)).player.z;
    check('按 W 向北移动，纵深坐标变化', z1 - z0 < -1, `Δz=${(z1 - z0).toFixed(2)}`);

    /* ---------- 桌面：第一人称 / 第三人称 ---------- */
    console.log('\n[桌面] 视角切换');
    st = await snap(desktop);
    check('默认进入第一人称视角', st.viewMode === 'first', JSON.stringify(st.viewMode));
    const firstHidden = await desktop.evaluate(() => window.__qingyu.game.playerRig.root.visible === false);
    check('第一人称下自身模型隐藏', firstHidden);
    const compVisible = await desktop.evaluate(() => !!window.__qingyu.game.companionRig && window.__qingyu.game.companionRig.root.visible === true);
    check('第一人称下同伴模型仍可见', compVisible);
    const fovFirst = await desktop.evaluate(() => window.__qingyu.game.camera.fov);
    check('第一人称垂直 FOV 约 68', Math.abs(fovFirst - 68) < 1.5, `fov=${fovFirst}`);
    const shaderCheck = await desktop.evaluate(() => window.__qingyu.game.renderer.debug.checkShaderErrors);
    check('默认关闭着色器同步错误检查（?debug 开启）', shaderCheck === false, `checkShaderErrors=${shaderCheck}`);
    const northDir = await desktop.evaluate(() => { const g = window.__qingyu.game; const ry = g.camera.rotation.y; return { fx: -Math.sin(ry), fz: -Math.cos(ry) }; });
    check('第一人称相机朝北（与移动方向一致）', Math.abs(northDir.fz + 1) < 1e-6 && Math.abs(northDir.fx) < 1e-6, JSON.stringify(northDir));

    // 转向后按 W 应朝视线方向（面朝东 +x）移动；先找一块东向无障碍的空地
    const spot = await desktop.evaluate(() => {
      const g = window.__qingyu.game;
      const cands = [[-24, 39.65], [-12, 30], [0, 24], [12, 30], [-12, 12], [12, 12], [-24, 24], [24, 24], [0, 18]];
      return cands.find(([x, z]) => g.world.canStand(x, z) && g.world.canStand(x + 3, z) && g.world.canStand(x + 6, z)) || null;
    });
    check('找到东向无障碍的测试空地', !!spot, JSON.stringify(spot));
    if (spot) {
      await desktop.evaluate(([x, z]) => { window.__qingyu.teleport(x, z, Math.PI / 2); window.__qingyu.setYaw(Math.PI / 2); }, spot);
      await sleep(120);
      const eastDir = await desktop.evaluate(() => { const g = window.__qingyu.game; const ry = g.camera.rotation.y; return { fx: -Math.sin(ry), fz: -Math.cos(ry) }; });
      check('第一人称相机朝东（视线与 yaw 一致）', Math.abs(eastDir.fx - 1) < 1e-6 && Math.abs(eastDir.fz) < 1e-6, JSON.stringify(eastDir));
      const st0 = await snap(desktop);
      const x0 = st0.player.x;
      await desktop.keyboard.down('w');
      await sleep(800);
      await desktop.keyboard.up('w');
      await sleep(150);
      const x1 = (await snap(desktop)).player.x;
      check('第一人称按 W 朝视线方向（东）移动', x1 - x0 > 1, `Δx=${(x1 - x0).toFixed(2)} yaw=${st0.yaw.toFixed(3)}`);
      await desktop.evaluate(() => window.__qingyu.setYaw(Math.PI));
    }

    // 调试 API 转头
    const yaw0 = (await snap(desktop)).yaw;
    await desktop.evaluate(() => window.__qingyu.turn(0.4, 0.1));
    const afterTurn = await snap(desktop);
    check('turn() 调试接口更新 yaw/pitch', Math.abs(afterTurn.yaw - yaw0 - 0.4) < 1e-6 && Math.abs(afterTurn.pitch - 0.1) < 1e-6, JSON.stringify(afterTurn));
    await desktop.evaluate(() => window.__qingyu.setPitch(0));

    // V 键切换到第三人称，自身模型可见；再切回第一人称
    await desktop.keyboard.press('v');
    await sleep(150);
    st = await snap(desktop);
    const thirdVisible = await desktop.evaluate(() => window.__qingyu.game.playerRig.root.visible === true);
    check('按 V 切到第三人称且模型可见', st.viewMode === 'third' && thirdVisible, JSON.stringify(st));
    const thirdAngle = await desktop.evaluate(() => { const g = window.__qingyu.game; return { rig: g.playerRig.root.rotation.y, angle: g.player.angle, yaw: g.yaw }; });
    check('第三人称模型朝向与视线一致', Math.abs(thirdAngle.rig - thirdAngle.yaw) < 1e-6 && Math.abs(thirdAngle.angle - thirdAngle.yaw) < 1e-6, JSON.stringify(thirdAngle));
    const thirdCam = await desktop.evaluate(() => { const g = window.__qingyu.game; const l = g._camLook, p = g._camPos; const dl = Math.hypot(l.x - p.x, l.z - p.z) || 1; const f = { x: Math.sin(g.yaw), z: Math.cos(g.yaw) }; return { look: { x: (l.x - p.x) / dl, z: (l.z - p.z) / dl }, f }; });
    check('第三人称机位看向前方（沿 yaw 视线）', Math.abs(thirdCam.look.x - thirdCam.f.x) < 0.05 && Math.abs(thirdCam.look.z - thirdCam.f.z) < 0.05, JSON.stringify(thirdCam));
    await desktop.keyboard.press('v');
    st = await snap(desktop);
    check('再按 V 切回第一人称', st.viewMode === 'first' && await desktop.evaluate(() => window.__qingyu.game.playerRig.root.visible === false), JSON.stringify(st));

    // 设置面板中的视角切换按钮
    await desktop.evaluate(() => window.__qingyu.game.setViewMode('third'));
    await desktop.locator('[data-open="settings"]').click();
    await sleep(300);
    const segBtns = await desktop.locator('.seg-btn').count();
    check('设置面板出现第一/第三人称切换按钮', segBtns === 2, `buttons=${segBtns}`);
    await desktop.locator('.seg-btn[data-cam="first"]').click();
    st = await snap(desktop);
    check('设置面板切回第一人称', st.viewMode === 'first', JSON.stringify(st));
    await desktop.click('#modal-close');
    await sleep(200);

    /* ---------- 桌面：一次真实待办活动 ---------- */
    console.log('\n[桌面] 真实待办活动');
    await placeNear(desktop, 'clock-in');
    await nearestIs(desktop, 'task:clock-in');
    await desktop.keyboard.press('e');
    await completeActivity(desktop);
    st = await snap(desktop);
    check('打卡待办完成并记入存档', !!st.tasks['clock-in'], JSON.stringify(st.tasks));

    /* ---------- 桌面：游戏内 BGM 实际推进 ---------- */
    console.log('\n[桌面] 游戏内 BGM');
    const bgmA = await desktop.evaluate(() => {
      const tracks = [...window.__qingyu.game.audio.bgm.entries()].filter(([, v]) => !v.paused);
      return tracks.map(([k, v]) => ({ id: k, t: v.currentTime }));
    });
    await sleep(1100);
    const bgmB = await desktop.evaluate(() => {
      const tracks = [...window.__qingyu.game.audio.bgm.entries()].filter(([, v]) => !v.paused);
      return tracks.map(([k, v]) => ({ id: k, t: v.currentTime }));
    });
    const bgmMap = (list) => Object.fromEntries(list.map((x) => [x.id, x.t]));
    const mapA = bgmMap(bgmA); const mapB = bgmMap(bgmB);
    const advancing = Object.keys(mapB).some((id) => mapA[id] !== undefined && mapB[id] > mapA[id] + 0.3);
    const bgmOk = bgmA.length > 0 && bgmB.length > 0 && advancing;
    check('至少一首 BGM 在播放且时间推进', bgmOk, JSON.stringify({ before: bgmA, after: bgmB }));

    /* ---------- 手机竖屏 390x844 ---------- */
    console.log('\n[手机] 竖屏 390x844');
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const mob = await mobCtx.newPage();
    const mCol = attachCollectors(mob);
    await mob.goto(`${base}/`, { waitUntil: 'load' });
    await mob.evaluate(() => localStorage.clear());
    await mob.reload({ waitUntil: 'load' });
    await ready(mob);
    await sleep(600);
    const portraitOverflow = await mob.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check('竖屏无横向溢出', portraitOverflow <= 0, `scrollWidth 超出 ${portraitOverflow}px`);
    await mob.locator('.char-card[data-character="wanqing"]').click();
    await mob.click('#start-btn');
    await waitPlaying(mob);
    await sleep(500);
    const touchMode = await mob.evaluate(() => document.body.classList.contains('touch-mode'));
    check('触屏模式下方向轮盘与互动按钮可见', touchMode &&
      await mob.evaluate(() => getComputedStyle(document.getElementById('joystick-wrap')).display !== 'none' &&
        getComputedStyle(document.getElementById('interact-btn')).display !== 'none'));

    // 触屏完成早餐
    await placeNear(mob, 'breakfast');
    await nearestIs(mob, 'task:breakfast');
    await mob.locator('#interact-btn').click();
    await completeActivity(mob);
    st = await snap(mob);
    check('触屏点击互动按钮完成早餐', !!st.tasks['breakfast'], JSON.stringify(st.tasks));

    // 手账弹窗正常打开/关闭
    await mob.locator('[data-open="journal"]').click();
    await sleep(400);
    const journalOpen = await mob.evaluate(() => !document.getElementById('modal-layer').classList.contains('hidden') &&
      document.querySelector('.modal-panel').getBoundingClientRect().width > 0);
    check('手账弹窗在竖屏正常打开', journalOpen);
    await mob.click('#modal-close');
    await sleep(200);

    /* ---------- 手机横屏 844x390 ---------- */
    console.log('\n[手机] 横屏 844x390');
    await mob.setViewportSize({ width: 844, height: 390 });
    await sleep(600);
    const landscapeOverflow = await mob.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check('横屏无横向溢出', landscapeOverflow <= 0, `scrollWidth 超出 ${landscapeOverflow}px`);
    const overlap = await mob.evaluate(() => {
      const box = (id) => document.getElementById(id)?.getBoundingClientRect();
      const task = box('task-card'); const joy = box('joystick-wrap'); const btn = box('interact-btn');
      const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return { joyTask: hit(task, joy), btnTask: hit(task, btn), task, joy, btn };
    });
    check('横屏轮盘不遮挡待办卡', !overlap.joyTask, JSON.stringify(overlap.task && overlap.joy));
    check('横屏互动按钮不遮挡待办卡', !overlap.btnTask, JSON.stringify(overlap.task && overlap.btn));

    /* ---------- 原声带试听室 ---------- */
    console.log('\n[试听室] audio.html');
    const audio = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const aCol = attachCollectors(audio);
    await audio.goto(`${base}/audio.html`, { waitUntil: 'load' });
    await audio.waitForFunction(() => window.__soundtrackReady === true, null, { timeout: 20000 });
    await sleep(300);
    const counts = await audio.evaluate(() => ({
      bgm: document.querySelectorAll('.bgm-card').length,
      amb: document.querySelectorAll('.amb-card').length,
      sfx: document.querySelectorAll('.sfx-item').length,
    }));
    check('试听室 7 首配乐 / 9 条环境声 / 6 个音效', counts.bgm === 7 && counts.amb === 9 && counts.sfx === 6, JSON.stringify(counts));
    const audioStatus = await audio.evaluate(async () => {
      const urls = [...document.querySelectorAll('audio')].map((a) => a.getAttribute('src'));
      const out = [];
      for (const u of urls.slice(0, 6)) { const r = await fetch(u, { method: 'HEAD' }); out.push([u.split('/').pop(), r.status]); }
      return out;
    });
    check('试听室音轨资源均返回 200', audioStatus.every(([, s]) => s === 200), JSON.stringify(audioStatus));

    /* ---------- 汇总 ---------- */
    const allCollected = [dCol, mCol, aCol];
    const consoleErrors = allCollected.flatMap((c) => c.errors);
    const httpErrors = allCollected.flatMap((c) => c.httpErrors);
    check('全程无 console error / pageerror', consoleErrors.length === 0, consoleErrors.join(' | '));
    check('全程无 HTTP 4xx / 5xx', httpErrors.length === 0, httpErrors.join(' | '));

    await browser.close();
    server.kill();

    console.log(`\n检查项 ${checks.length} 条，失败 ${failures.length} 条。`);
    if (failures.length) {
      console.error('冒烟测试未通过：\n - ' + failures.join('\n - '));
      process.exit(1);
    }
    console.log('冒烟测试全部通过 ✓');
  } catch (err) {
    console.error('冒烟测试运行异常：', err);
    if (browser) await browser.close().catch(() => {});
    server.kill();
    process.exit(1);
  }
}

main();
