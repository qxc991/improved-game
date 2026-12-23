// 原声带试听室 — mounts the original soundtrack from assets/audio/manifest.json.
import { icon } from './art.js';

const $ = (sel) => document.querySelector(sel);
const fmt = (sec) => { const s = Math.max(0, Math.floor(Number(sec) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zoneLabel = { plaza: '花钟广场 · 主题曲', park: '风铃公园', company: '晨星创意', market: '朝露菜场', supermarket: '晴日超市', seaside: '听海栈道', home: '晴雨小筑' };
const ambIcon = { rain: 'rain', birds: 'sun', waves: 'seaside', market: 'market', office: 'company', supermarket: 'supermarket', home: 'home', town: 'wind', night: 'moon' };
let currentAudio = null; let currentPlayer = null; const players = [];

function hydrateIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.getAttribute('data-icon'), 17); el.removeAttribute('data-icon'); });
}

function playerMarkup(src, duration, label, extraClass = '') {
  return `<div class="player ${extraClass}" data-audio-player data-duration="${Number(duration) || 0}">
    <button type="button" class="play-btn" aria-label="播放 ${esc(label)}" title="播放 / 暂停">${icon('play', 16)}</button>
    <div class="progress-wrap">
      <input type="range" class="progress-range" min="0" max="1000" step="1" value="0" aria-label="${esc(label)} 播放进度">
      <div class="time-row"><span class="time-now">0:00</span><span class="time-dur">${fmt(duration)}</span></div>
    </div>
    <audio preload="metadata" src="${esc(src)}"></audio>
  </div>`;
}

function renderBgm(tracks) {
  $('#bgm-grid').innerHTML = tracks.map((item, i) => `<article class="bgm-card" style="--accent:${esc(item.color || '#e9b16f')}">
    <div class="bgm-art">
      <span class="bgm-art-index">${String(i + 1).padStart(2, '0')}</span>
      <span class="bgm-art-zone">${esc(zoneLabel[item.id] || '晴雨小镇')}</span>
      <span class="bgm-art-glyph">${icon('music', 28)}</span>
      <svg class="bgm-wave" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 78 C32 22 55 22 83 69 S126 118 160 65 S205 18 233 65 S278 112 312 57 S345 43 360 65 L360 120 L0 120 Z"/><path d="M0 97 C38 50 63 61 92 88 S140 112 172 82 S215 51 246 81 S290 112 325 81 S352 69 360 79 L360 120 L0 120 Z" opacity=".5"/></svg>
    </div>
    <div class="bgm-info">
      <div class="bgm-heading"><div><h3 class="bgm-title">${esc(item.title)}</h3><div class="bgm-sub">${esc(item.subtitle || '')}</div></div><span class="bgm-duration">${fmt(item.duration)}</span></div>
      <p class="bgm-desc">${esc(item.description || '')}</p>
      <div class="bgm-meta"><span><b>${esc(item.bpm || '—')}</b> BPM</span><span>${esc(item.key || '')}</span>${(item.tags || []).map((t) => `<span class="bgm-tag">${esc(t)}</span>`).join('')}</div>
      ${playerMarkup(item.file, item.duration, item.title)}
    </div>
  </article>`).join('');
}

function renderAmbience(list) {
  $('#amb-grid').innerHTML = list.map((item) => `<article class="amb-card" style="--accent:${esc(item.color || '#7fa8ce')}">
    <div class="amb-head"><span class="amb-icon">${icon(ambIcon[item.id] || 'wind', 21)}</span><div><h3 class="amb-title">${esc(item.title)}</h3><div class="amb-sub">${esc(item.subtitle || '')}</div></div></div>
    <p class="amb-desc">${esc(item.description || '')}</p>
    ${playerMarkup(item.file, item.duration, item.title, 'compact')}
  </article>`).join('');
}

function renderSfx(list) {
  $('#sfx-grid').innerHTML = list.map((item) => `<div class="sfx-item">
    <button type="button" class="sfx-pill" aria-label="试听 ${esc(item.title)}"><span class="sfx-icon">${icon('play', 15)}</span><span class="sfx-text"><strong>${esc(item.title)}</strong><small>${esc(item.subtitle || '')}</small></span><span class="sfx-arrow">${icon('music', 14)}</span></button>
    <audio preload="metadata" src="${esc(item.file)}"></audio>
  </div>`).join('');
}

function setPlaying(p, playing) {
  if (!p) return;
  p.root.classList.toggle('is-playing', playing);
  const btn = p.playBtn; btn.innerHTML = icon(playing ? 'pause' : 'play', 16); btn.setAttribute('aria-label', `${playing ? '暂停' : '播放'} ${p.label}`);
}

function paintPlayer(p) {
  const dur = (isFinite(p.audio.duration) && p.audio.duration > 0) ? p.audio.duration : (p.duration || 0);
  const frac = dur > 0 ? Math.min(1, p.audio.currentTime / dur) : 0;
  p.range.value = String(Math.round(frac * 1000)); p.range.style.setProperty('--p', `${(frac * 100).toFixed(1)}%`);
  p.nowEl.textContent = fmt(p.audio.currentTime); if (dur > 0) p.durEl.textContent = fmt(dur);
}

function initPlayers() {
  document.querySelectorAll('[data-audio-player]').forEach((root) => {
    const audio = root.querySelector('audio'); const playBtn = root.querySelector('.play-btn'); const range = root.querySelector('.progress-range'); const nowEl = root.querySelector('.time-now'); const durEl = root.querySelector('.time-dur');
    const p = { root, audio, playBtn, range, nowEl, durEl, duration: Number(root.dataset.duration) || 0, label: playBtn.getAttribute('aria-label').replace(/^播放\s*/, '') };
    players.push(p);
    playBtn.addEventListener('click', () => { if (audio.paused) { if (currentAudio && currentAudio !== audio) currentAudio.pause(); audio.play().catch(() => {}); } else audio.pause(); });
    audio.addEventListener('play', () => {
      if (currentAudio && currentAudio !== audio) currentAudio.pause();
      currentAudio = audio; currentPlayer = p;
      document.querySelectorAll('.sfx-item.is-playing').forEach((el) => resetSfx(el));
      setPlaying(p, true);
    });
    audio.addEventListener('pause', () => setPlaying(p, false));
    audio.addEventListener('ended', () => { setPlaying(p, false); audio.currentTime = 0; paintPlayer(p); if (currentAudio === audio) currentAudio = null; });
    audio.addEventListener('loadedmetadata', () => { if (isFinite(audio.duration) && audio.duration > 0) { p.duration = audio.duration; durEl.textContent = fmt(audio.duration); } paintPlayer(p); });
    audio.addEventListener('timeupdate', () => paintPlayer(p));
    audio.addEventListener('error', () => { durEl.textContent = '无法载入'; });
    range.addEventListener('input', () => { const dur = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : p.duration; if (dur > 0) { audio.currentTime = (Number(range.value) / 1000) * dur; paintPlayer(p); } });
    range.style.setProperty('--p', '0%'); paintPlayer(p);
  });
}

function resetSfx(item) { item.classList.remove('is-playing'); const btn = item.querySelector('.sfx-pill'); const ic = item.querySelector('.sfx-icon'); if (ic) ic.innerHTML = icon('play', 15); if (btn) btn.setAttribute('aria-pressed', 'false'); }

function initSfx() {
  document.querySelectorAll('.sfx-item').forEach((item) => {
    const audio = item.querySelector('audio'); const btn = item.querySelector('.sfx-pill'); const iconSpan = item.querySelector('.sfx-icon');
    btn.addEventListener('click', () => {
      if (!audio.paused) { audio.pause(); resetSfx(item); return; }
      if (currentAudio) { currentAudio.pause(); currentAudio = null; }
      document.querySelectorAll('.sfx-item.is-playing').forEach((other) => { if (other !== item) resetSfx(other); });
      audio.currentTime = 0; audio.play().then(() => { item.classList.add('is-playing'); iconSpan.innerHTML = icon('pause', 15); btn.setAttribute('aria-pressed', 'true'); }).catch(() => {});
    });
    audio.addEventListener('ended', () => resetSfx(item)); audio.addEventListener('pause', () => resetSfx(item));
  });
}

async function boot() {
  hydrateIcons();
  let manifest;
  try { const res = await fetch('assets/audio/manifest.json', { cache: 'no-cache' }); if (!res.ok) throw new Error(`HTTP ${res.status}`); manifest = await res.json(); }
  catch (err) { document.querySelectorAll('.loading-line').forEach((el) => { el.textContent = '原声带还在赶来的路上，请刷新页面再试一次。'; }); console.warn('[soundtrack]', err); return; }
  renderBgm(manifest.tracks || []); renderAmbience(manifest.ambience || []); renderSfx(manifest.sfx || []);
  initPlayers(); initSfx();
  window.__soundtrackReady = true;
}
boot();
