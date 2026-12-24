// Boot 《晴雨之间》: audio, 3D town, UI, loading screen and optional debug autostart.
import { Game } from './game.js';
import { GameUI } from './ui.js';
import { AudioEngine } from './audio.js';
import { LOADING_TIPS } from './content.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);

function setLoading(percent, tip) {
  const bar = $('loading-bar'); if (bar) bar.style.width = `${percent}%`;
  if (tip) { const t = $('loading-tip'); if (t) t.textContent = tip; }
}

async function boot() {
  let tipIndex = 0;
  setLoading(10, LOADING_TIPS[0]);
  const tipTimer = setInterval(() => { tipIndex = (tipIndex + 1) % LOADING_TIPS.length; setLoading(undefined, LOADING_TIPS[tipIndex]); }, 1100);

  const audio = new AudioEngine();
  try { await audio.init(); } catch (err) { console.warn('[boot] audio init', err); }
  setLoading(32, LOADING_TIPS[1]);

  // Make sure the sign-painting font is ready before the first canvas texture is drawn.
  try {
    const sample = '晴雨小筑风铃公园晨星创意朝露菜场晴日超市听海栈道海风小铺晴雨广场AURORA创意早晨好';
    await Promise.race([
      Promise.all([document.fonts.load('700 48px "LXGW WenKai"', sample), document.fonts.load('400 22px "LXGW WenKai"', sample)]).catch(() => {}),
      sleep(700),
    ]);
  } catch {}

  let game, ui;
  try {
    setLoading(54, LOADING_TIPS[2]);
    game = new Game({ canvas: $('world-canvas'), audio });
    setLoading(82, LOADING_TIPS[3]);
    ui = new GameUI(game);
    game.attachUI(ui);
    // Never hold the town behind a slow font download: font-display: swap lets the
    // interface update as soon as the two compact font files arrive.
    await Promise.race([document.fonts.ready.catch(() => {}), sleep(280)]);
    setLoading(96, '快好了，再等一小朵云的时间。');
    game.mode = 'menu';
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-landing');
    ui.enterLanding({ saves: game.getSaveSummaries(), lastCharacter: game.lastCharacter });
    game.run();
    setLoading(100, '欢迎来到晴雨小镇。');
    await sleep(140);
    clearInterval(tipTimer);
    const loading = $('loading-screen');
    loading.classList.add('is-done'); setTimeout(() => loading.classList.add('hidden'), 600);
    window.__qingyuReady = true;
    console.info('[晴雨之间] ready · v1.2.0');
  } catch (err) {
    clearInterval(tipTimer);
    console.error('[boot] failed', err);
    window.__qingyuBootError = String(err && err.stack || err);
    const ls = $('loading-screen'); if (ls) {
      ls.classList.remove('is-done');
      const tip = $('loading-tip'); if (tip) tip.textContent = '天空暂时没能铺开：浏览器未能创建 WebGL 场景。请开启硬件加速，或换一个支持 WebGL 2 的浏览器后再试。';
      const bar = $('loading-track'); if (bar) bar.style.display = 'none';
    }
    return;
  }

  // Optional automation/debug query: ?autostart=zhixia&hour=17.8&weather=rain&x=...&z=...
  if (params.get('autostart')) {
    const cid = params.get('autostart') === 'wanqing' ? 'wanqing' : 'zhixia';
    try {
      await game.startCharacter(cid, { fresh: params.get('fresh') !== '0' });
      if (params.get('hour')) window.__qingyu.setTime(Number(params.get('hour')));
      if (params.get('weather')) window.__qingyu.setWeather(params.get('weather'), { instant: true });
      if (params.get('x') !== null && params.get('z') !== null) window.__qingyu.teleport(Number(params.get('x')), Number(params.get('z')));
      if (params.get('skip')) window.__qingyu.skipMinutes(Number(params.get('skip')));
    } catch (err) { console.warn('[autostart]', err); }
  }
}

boot();
