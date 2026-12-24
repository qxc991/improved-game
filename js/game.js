// 《晴雨之间》 — the game itself: clock, weather, player, tasks, companions and days.
import * as THREE from 'three';
import {
  CHARACTERS, TASKS, STATIONS, NPCS, NPC_BY_ID, REST_ACTIONS, WEATHER_META,
  ZONES, ZONE_BY_ID, LANE_ZONE, locateZone, getCompanionMoment, COMPANION_DIALOGUE,
  COMPANION_REPEATS, COMPANION_SPOTS, getSkyDescriptor, getDayPhase, formatClock, getWeekday,
} from './content.js';
import { buildWorld } from './world.js';
import { SkySystem } from './sky.js';
import { createHuman, updateHumanRig, attachNameTag } from './characters.js';

const SAVE_PREFIX = 'qingyu-save-v1:';
const SETTINGS_KEY = 'qingyu-settings-v1';
const LAST_CHAR_KEY = 'qingyu-last-character';
const MINUTES_PER_SECOND = 2.4;
const DEFAULT_SETTINGS = { master: 0.84, music: 0.56, ambient: 0.54, sfx: 0.7, reduceMotion: false, showHints: true, cameraMode: 'first' };
const FIRST_PERSON = { eyeHeight: 1.75, fov: 68, pitchLimit: 1.15, mouseSens: 0.0022, dragSens: 0.0041 };
const TASK_ICON = { 'clock-in': 'fingerprint', document: 'document', meeting: 'meeting', 'tea-break': 'tea', 'sea-note': 'letter', breakfast: 'breakfast', 'veg-shopping': 'vegetable', 'milk-shopping': 'milk', 'tidy-up': 'broom', 'water-flowers': 'flower' };
const COMPANION_FACING = { home: -0.35, market: 0.45, supermarket: -0.4, park: 0.3, seaside: -0.28, company: 0.22 };

function readJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); if (!raw) return fallback; return JSON.parse(raw); } catch { return fallback; }
}
function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function angleLerp(current, target, alpha) { let diff = target - current; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2; return current + diff * alpha; }
function range(a, b) { return a + Math.random() * (b - a); }

export class Game {
  constructor({ canvas, audio }) {
    this.audio = audio; this.canvas = canvas; this.ui = null;
    this.mode = 'menu'; this.isPlaying = false; this.transitioning = false; this._busy = false;
    this.lastCharacter = (() => { try { const x = localStorage.getItem(LAST_CHAR_KEY); return x === 'wanqing' ? 'wanqing' : 'zhixia'; } catch { return 'zhixia'; } })();
    this.settings = { ...DEFAULT_SETTINGS, ...readJSON(SETTINGS_KEY, {}) };
    this.settings.reduceMotion = !!this.settings.reduceMotion; if (this.settings.showHints === undefined) this.settings.showHints = true;
    this.isMobile = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0 || innerWidth < 760;
    this.lowPower = this.isMobile && (navigator.hardwareConcurrency || 8) <= 6;
    this._applySettingsToBody();
    if (this.audio) this.audio.setVolumes({ master: this.settings.master, music: this.settings.music, ambient: this.settings.ambient, sfx: this.settings.sfx });

    /* renderer & scene */
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.lowPower, powerPreference: 'high-performance', alpha: false });
    // Three's synchronous shader-error readback can stall for seconds on some
    // GPU drivers. Keep diagnostics available with ?debug / ?debug=1, skip on normal boots.
    this.renderer.debug.checkShaderErrors = location.search.includes('debug');
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.35 : 1.8));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#a8d0ea');
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.12, 700);
    this.camera.rotation.order = 'YXZ';

    this.world = buildWorld(this.scene);
    this.sky = new SkySystem(this.scene, this.renderer, this.camera, this.world, { lowPower: this.lowPower });
    this.sky.setWeather('clear', true);

    /* townsfolk */
    this.npcRigs = new Map();
    for (const npc of NPCS) {
      const rig = createHuman(npc.id);
      rig.root.position.set(npc.x, this.world.groundHeightAt(npc.x, npc.z), npc.z);
      rig.root.rotation.y = npc.facing ?? 0.1;
      attachNameTag(rig, npc.name, { accent: '#ffe4b1' });
      this.scene.add(rig.root); this.npcRigs.set(npc.id, rig);
    }

    /* player & companion are (re)created when a day starts */
    this.playerRig = null; this.companionRig = null; this.player = { x: 0, z: 0, angle: Math.PI };
    this.viewMode = this.settings.cameraMode === 'third' ? 'third' : 'first';
    this.yaw = Math.PI; this.pitch = 0;
    this._lookDrag = { active: false, pointerId: null, lastX: 0, lastY: 0 };
    this._pointerLocked = false;
    this.velocity = new THREE.Vector2(0, 0); this.keys = new Set(); this.joystick = { active: false, pointerId: null, x: 0, y: 0 };
    this.state = null; this.currentZone = null; this.currentZoneId = null; this.currentInteraction = null;
    this._zoneBannerTimer = null; this._lastTime = 0; this.elapsed = 0; this._hudAcc = 0; this._saveAcc = 0; this._markerAcc = 0;
    this._camPos = new THREE.Vector3(); this._camLook = new THREE.Vector3(); this._camActive = false; this._camPosReady = false;
    this.menuHour = 17.55; this.menuFocus = { x: -21, y: 0, z: 28 };
    this._pendingNextWeather = null; this._dayEnding = false;

    /* glowing waypoint above the focused task */
    this._buildWaypointMarker();
    this._bindEvents();
    this._resize();
    this._updateMenuCamera(0, true);
    this.world.update(0, 0, { hours: this.menuHour, night: 0.15, rainAmount: 0 });
  }

  /* ================================================================== */
  /*  Setup helpers                                                     */
  /* ================================================================== */
  attachUI(ui) {
    this.ui = ui;
    ui.onStartCharacter = (id) => this.handleStartRequest(id);
    ui.onResetCharacter = (id) => this.startCharacter(id, { fresh: true });
    ui.onTaskFocus = (id) => this.focusTask(id);
    ui.onCharacterSelected = (id) => { this.lastCharacter = id; try { localStorage.setItem(LAST_CHAR_KEY, id); } catch {} };
    this._installDebug();
  }

  _applySettingsToBody() {
    document.body.classList.toggle('reduce-motion', !!this.settings.reduceMotion);
    document.body.classList.toggle('hide-hints', this.settings.showHints === false);
  }

  _buildWaypointMarker() {
    const g = new THREE.Group(); g.visible = false; g.name = 'waypoint-star';
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd688', transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.53, 36), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.76, 36), ringMat.clone()); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.065; g.add(ring2);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.24, 2.5, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd181', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    beam.position.y = 1.3; g.add(beam);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshStandardMaterial({ color: '#ffd88c', emissive: '#ffb74d', emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.15 }));
    gem.castShadow = false; g.add(gem);
    const haloMat = new THREE.SpriteMaterial({ map: this._glowTexture(), color: '#ffd88c', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const halo = new THREE.Sprite(haloMat); halo.scale.set(1.35, 1.35, 1); g.add(halo);
    const sparks = [];
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false })); g.add(s); sparks.push(s); }
    this.waypoint = { group: g, ring, ring2, beam, gem, halo, haloMat, sparks };
    this.scene.add(g);
  }

  _glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,240,205,.62)'); gr.addColorStop(.7, 'rgba(255,220,160,.14)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* ================================================================== */
  /*  Save / load settings                                              */
  /* ================================================================== */
  getSettings() { return { ...this.settings }; }
  setVolume(key, value) {
    this.settings[key] = clamp(Number(value) || 0, 0, 1);
    if (this.audio) this.audio.setVolume(key, this.settings[key]);
    writeJSON(SETTINGS_KEY, this.settings);
  }
  setSetting(key, value) {
    this.settings[key] = !!value; this._applySettingsToBody();
    if (key === 'reduceMotion') { this.ui?.updateHUD?.(true); }
    writeJSON(SETTINGS_KEY, this.settings);
  }

  /* ── 视角：第一人称 / 第三人称 ─────────────────────────────────── */
  _lookActive() {
    return this.mode === 'playing' && !!this.state && !this._busy && !this.transitioning &&
      !this._dayEnding && !this.ui?.isBlocking() && !this.ui?.isSummaryOpen?.();
  }
  setViewMode(mode) {
    if (mode !== 'first' && mode !== 'third') mode = 'first';
    this.viewMode = mode;
    this.settings.cameraMode = mode;
    writeJSON(SETTINGS_KEY, this.settings);
    if (this.playerRig) this.playerRig.root.visible = mode !== 'first';
    if (mode === 'third') {
      this.player.angle = this.yaw;
      if (this.playerRig) this.playerRig.root.rotation.y = this.yaw;
    }
    this._camPosReady = false;
    this._snapCamera();
    this.ui?.updateHUD?.(true);
  }
  toggleView() { this.setViewMode(this.viewMode === 'first' ? 'third' : 'first'); }
  _applyViewVisibility() {
    if (!this.playerRig) return;
    this.playerRig.root.visible = this.viewMode !== 'first';
  }
  _applyLook(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, -FIRST_PERSON.pitchLimit, FIRST_PERSON.pitchLimit);
  }

  _saveKey(id) { return SAVE_PREFIX + id; }
  _loadSave(id) {
    const raw = readJSON(this._saveKey(id), null);
    if (!raw || raw.characterId !== id || !raw.day) return null;
    const base = this._createState(id, { random: false });
    const s = { ...base, ...raw, tasks: { ...(raw.tasks || {}) }, player: { ...base.player, ...(raw.player || {}) }, talkedToday: raw.talkedToday || {}, memories: Array.isArray(raw.memories) ? raw.memories : [], items: Array.isArray(raw.items) ? raw.items : [], seenWeather: raw.seenWeather || {} };
    if (!this.world.canStand(s.player.x, s.player.z)) s.player = { ...base.player };
    if (!s.nextWeather || s.nextWeather === s.weather) s.nextWeather = this._pickNextWeather(s.weather);
    return s;
  }
  getSaveSummaries() {
    const out = {};
    for (const id of Object.keys(CHARACTERS)) { const s = this._loadSave(id); if (s) out[id] = { day: s.day, hours: s.hours, energy: s.energy, bond: s.bond || 0, memories: s.memories?.length || 0 }; }
    return out;
  }
  saveGame() {
    if (!this.state) return;
    try {
      const snap = { ...this.state, player: { ...this.state.player }, weatherMix: this.sky.getMix(), savedAt: Date.now(), version: 1 };
      writeJSON(this._saveKey(this.state.characterId), snap);
    } catch (err) { console.warn('[save] failed', err); }
  }
  getEnergyState() {
    const s = this.state; if (!s) return { note: '' }; const ch = CHARACTERS[s.characterId]; const ratio = s.energy / ch.energyMax;
    if (s.characterId === 'zhixia') {
      return { ratio, note: ratio < 0.3 ? '真的有点累了…去喝杯热茶，或回家歇一歇吧。' : ratio < 0.58 ? '今天也有点疲惫，慢慢走，没关系。' : '状态还不错，记得别太拼。' };
    }
    return { ratio, note: ratio < 0.5 ? '元气余额不足，喝口水歇一歇吧。' : ratio < 0.85 ? '还是元气满满，再给花浇点水！' : '元气满格，今天也热气腾腾！' };
  }
  _applyEffects(effect = {}, opts = {}) {
    const s = this.state; if (!s || !effect) return { energyDelta: 0 };
    const ch = CHARACTERS[s.characterId]; let energyDelta = 0;
    if (effect.energy) { this._adjustEnergy(effect.energy); energyDelta = effect.energy; if (!opts.silent) this.ui?.floatReaction(`${effect.energy > 0 ? '+' : ''}${effect.energy} ${s.characterId === 'zhixia' ? '精神' : '元气'}`, { tone: effect.energy > 0 ? 'energy' : 'tired' }); }
    if (effect.bond) { s.bond = (s.bond || 0) + effect.bond; if (!opts.silent) this.ui?.floatReaction(`默契 +${effect.bond}`, { tone: 'heart' }); }
    if (effect.item) { s.items = s.items || []; if (!s.items.includes(effect.item)) s.items.push(effect.item); }
    if (effect.minutes) this._addMinutes(effect.minutes);
    return { energyDelta };
  }
  _adjustEnergy(delta) { const s = this.state; if (!s) return; const ch = CHARACTERS[s.characterId]; s.energy = clamp(s.energy + delta, 8, ch.energyMax); }

  /* ================================================================== */
  /*  State creation                                                    */
  /* ================================================================== */
  _pickNextWeather(exclude = null) {
    const choices = [['clear', 47], ['cloudy', 32], ['rain', 21]].filter(([w]) => w !== exclude);
    let r = Math.random() * choices.reduce((a, [, w]) => a + w, 0); for (const [w, weight] of choices) { if (r < weight) return w; r -= weight; }
    return choices[0][0];
  }
  _weatherDuration(weather) { return weather === 'rain' ? range(30, 58) * 1.0 : weather === 'cloudy' ? range(38, 72) : range(48, 86); }
  _createState(characterId, { random = true } = {}) {
    const ch = CHARACTERS[characterId || 'zhixia']; const id = ch.id;
    const weather = random ? this._pickNextWeather(null) : 'clear'; const nextWeather = this._pickNextWeather(weather);
    return {
      version: 1, characterId: id, day: 1, hours: 7.5, weather, nextWeather, weatherRemaining: this._weatherDuration(weather), weatherMix: null,
      energy: ch.energyStart, tasks: {}, trackedTaskId: null, allDoneCelebrated: false, items: [], memories: [], bond: 0,
      talkedToday: {}, companionDay: 0, seenWeather: { [weather]: true }, player: { x: ch.start.x, z: ch.start.z, angle: Math.PI }, lastSaved: 0,
    };
  }
  _loadSaveOrDefault(id) { return this._loadSave(id) || this._createState(id); }
  handleStartRequest(id) { if (this._busy) return; this.startCharacter(id); }

  async startCharacter(id, { fresh = false } = {}) {
    if (this._busy) return; this._busy = true; this.ui?.setStartBusy(true);
    const ch = CHARACTERS[id] || CHARACTERS.zhixia;
    let s = fresh ? null : this._loadSave(ch.id); if (!s) s = this._createState(ch.id);
    const startZone = locateZone(s.player.x, s.player.z);
    // Call play() while the click gesture is still active, so browsers allow audio.
    if (this.audio) { this.audio.unlocked = true; this.audio.start(startZone.bgm || 'plaza'); }
    await this.fadeOut(420);
    this._applyState(s);
    await sleep(130);
    this.fadeIn();
    this._busy = false; this.ui?.setStartBusy(false);
  }

  _applyState(s) {
    this.state = s; this.mode = 'playing'; this.isPlaying = true; this.transitioning = false; this._dayEnding = false;
    this.lastCharacter = s.characterId; try { localStorage.setItem(LAST_CHAR_KEY, s.characterId); } catch {}
    document.body.classList.remove('is-landing'); document.body.classList.add('is-playing');
    this._ensureRigs(s.characterId);
    this.player = { ...s.player };
    this.yaw = this.player.angle ?? Math.PI; this.pitch = 0;
    this.velocity.set(0, 0); this.keys.clear(); this._resetJoystick();
    if (this.playerRig) {
      this.companionRig.root.visible = true;
      const gy = this.world.groundHeightAt(this.player.x, this.player.z);
      this.playerRig.root.position.set(this.player.x, gy, this.player.z); this.playerRig.root.rotation.y = this.player.angle ?? Math.PI;
      this._applyViewVisibility();
    }
    this.sky.setWeather(s.weather, true);
    if (s.weatherMix && ['clear', 'cloudy', 'rain'].includes(s.weather)) { this.sky.mix = { ...s.weatherMix }; const total = this.sky.mix.clear + this.sky.mix.cloudy + this.sky.mix.rain || 1; for (const k of ['clear', 'cloudy', 'rain']) this.sky.mix[k] /= total; }
    this.currentZoneId = null; this.currentZone = null; this.currentInteraction = null; this._camPosReady = false;
    if (this.ui) { this.ui.enterGame(); this.ui.setInteractionPrompt(null); }
    this._updateCompanionTransform(true);
    this._snapCamera();
    this._syncZone(true);
    const zone = this.getCurrentZone(); if (this.audio) { this.audio.setScene(zone.bgm || 'plaza'); this.audio.updateEnvironment({ hours: s.hours, rainAmount: this.sky.getRainAmount(), night: this.sky.env?.nightness || 0 }); }
    this._hudAcc = 0; this._saveAcc = 0; this._markerAcc = 0;
    this.saveGame();
  }

  _ensureRigs(characterId) {
    const cid = characterId === 'zhixia' ? 'wanqing' : 'zhixia';
    if (this.playerRig) { this.scene.remove(this.playerRig.root); this.playerRig = null; }
    if (this.companionRig) { this.scene.remove(this.companionRig.root); this.companionRig = null; }
    this.playerRig = createHuman(characterId); this.playerRig.root.position.set(this.player.x || 0, 0.05, this.player.z || 0); this.scene.add(this.playerRig.root);
    this.companionRig = createHuman(cid); attachNameTag(this.companionRig, CHARACTERS[cid].name, { heart: true, accent: '#ffd3b0' }); this.scene.add(this.companionRig.root);
    this.companionId = cid;
  }

  /* ================================================================== */
  /*  Day & weather clock                                               */
  /* ================================================================== */
  getCurrentZone() { return this.currentZone || locateZone(this.player?.x || -24, this.player?.z || 39.6); }
  _syncZone(force = false) {
    if (!this.state) return;
    const zone = locateZone(this.player.x, this.player.z);
    const id = zone.id;
    if (force || id !== this.currentZoneId) {
      const was = this.currentZoneId; this.currentZoneId = id; this.currentZone = zone;
      if (this.audio) { this.audio.setScene(zone.bgm || 'plaza'); }
      if (this.ui && (was !== null || force) && id !== 'lane') this.ui.showZoneBanner(zone);
      else if (this.ui && id === 'lane' && was !== 'lane') this.ui.showZoneBanner(zone);
    }
  }
  _advanceClock(dt) {
    const s = this.state; if (!s) return;
    const dm = dt * MINUTES_PER_SECOND;
    s.hours += dm / 60; s.weatherRemaining -= dm;
    if (s.hours >= 23.92) {
      s.hours = 23.92;
      if (!s._lateHintShown) { s._lateHintShown = true; this.ui?.toast('夜深了，回晴雨小筑歇息吧。', '走到家门廊前，可以翻到手账的最后一页，结束今天。', { tone: 'default', iconName: 'moon', duration: 4600 }); }
    }
    if (s.weatherRemaining <= 0.01) this._changeWeather();
  }
  _changeWeather() {
    const s = this.state; if (!s) return;
    const prev = s.weather; const next = s.nextWeather && s.nextWeather !== prev ? s.nextWeather : this._pickNextWeather(prev);
    s.weather = next; s.nextWeather = this._pickNextWeather(next); s.weatherRemaining = this._weatherDuration(next); s.seenWeather = s.seenWeather || {}; s.seenWeather[next] = true;
    this.sky.setWeather(next);
    const meta = { clear: { title: '云散开了，阳光重新落下来。', sub: '今天还有很长，慢慢走。', tone: 'clear', icon: 'sun' }, cloudy: { title: '云层悄悄聚拢，天阴下来了。', sub: '光线变得柔软，像世界把音量调小了一点。', tone: 'rain', icon: 'cloud' }, rain: { title: '滴答——下雨了。', sub: '立体的小雨滴正落向小镇，别忘了听听雨声。', tone: 'rain', icon: 'rain' } }[next];
    this.ui?.toast(meta.title, meta.sub, { tone: meta.tone, iconName: meta.icon, duration: 3900 });
    this.saveGame();
  }
  _addMinutes(minutes) {
    const s = this.state; if (!s) return;
    s.hours += minutes / 60; s.weatherRemaining -= minutes;
    if (s.hours >= 23.92) s.hours = 23.92;
    while (s.weatherRemaining <= 0.01) this._changeWeather();
  }
  skipMinutes(minutes = 15) {
    if (!this.state || this._busy) return;
    this._addMinutes(minutes);
    this.sky.update(0.016, this.elapsed, this.state.hours, { x: this.player.x, y: 0, z: this.player.z });
    this.ui?.toast(`时间悄悄走了 ${minutes} 分钟`, '云和天色已经向前挪了一小步。', { tone: 'clear', iconName: 'clock', duration: 2400 });
    this.ui?.updateHUD(true); this.saveGame();
  }
  getWeatherModel() {
    const s = this.state; if (!s) return null;
    const d = getSkyDescriptor(s.hours, s.weather); const phase = getDayPhase(s.hours);
    const activeTile = [];
    if (s.weather === 'rain') activeTile.push('rain'); else if (s.weather === 'cloudy') activeTile.push('cloudy');
    if (phase.id === 'day') { if (s.weather === 'clear') activeTile.push('clear'); } else activeTile.push(phase.id);
    return { descriptor: d, hours: s.hours, weather: s.weather, nextWeather: s.nextWeather, nextWeatherName: WEATHER_META[s.nextWeather]?.name || '晴天', nextChangeMinutes: Math.max(0, Math.round(s.weatherRemaining)), phaseName: d.phaseName, day: s.day, activeTile };
  }
  getActiveTask() {
    const s = this.state; if (!s) return null; const tasks = TASKS[s.characterId]; if (!tasks) return null;
    if (s.trackedTaskId) { const t = tasks.find((x) => x.id === s.trackedTaskId); if (t && !s.tasks?.[t.id]) return t; }
    return tasks.find((t) => !s.tasks?.[t.id]) || null;
  }
  focusTask(id) {
    const s = this.state; if (!s || s.tasks?.[id]) return; s.trackedTaskId = id; this.ui?.updateHUD(true); this.saveGame();
  }
  _bondLevel() { return clamp(1 + Math.floor((this.state?.bond || 0) / 6), 1, 5); }
  _relationLabel() { return ['刚搬来的邻居', '会一起吃饭的人', '开始心照不宣', '想把日子分一半给你', '藏不住的喜欢', '岁月漫长，和你慢慢走'][Math.max(0, this._bondLevel() - 1)]; }

  /* ================================================================== */
  /*  Task & rest actions                                               */
  /* ================================================================== */
  _beginTask(taskId) {
    const s = this.state; const task = TASKS[s.characterId]?.find((t) => t.id === taskId); if (!task || s.tasks?.[task.id]) return;
    this.audio?.playSfx('ui-open', { volume: 0.5 });
    this.ui.openActivity({
      kicker: task.kicker, title: task.title, activity: task.activity, action: task.action, duration: task.duration, icon: TASK_ICON[task.id] || 'sparkle',
    }, { onComplete: () => this._completeTask(task), onCancel: () => {} });
  }
  _completeTask(task) {
    const s = this.state; if (!s || !task || s.tasks?.[task.id]) return;
    s.tasks = s.tasks || {}; s.tasks[task.id] = true;
    if (s.trackedTaskId === task.id) s.trackedTaskId = null;
    const parts = []; const eff = task.effect || {};
    if (eff.energy) { this._adjustEnergy(eff.energy); parts.push(`${eff.energy > 0 ? '+' : ''}${eff.energy} ${s.characterId === 'zhixia' ? '精神' : '元气'}`); }
    if (eff.bond) { s.bond = (s.bond || 0) + eff.bond; parts.push(`默契 +${eff.bond}`); }
    if (eff.item) { s.items = s.items || []; if (!s.items.includes(eff.item)) s.items.push(eff.item); parts.push(`收下「${eff.item}」`); }
    this.audio?.playSfx('task-complete');
    this.ui.toast(`已完成 · ${task.short || task.title}`, parts.join(' · '), { tone: eff.energy < 0 ? 'default' : 'sage', iconName: 'check', duration: 4200 });
    this.ui.floatReaction('又做好了一件小事', { tone: eff.energy < 0 ? 'tired' : 'energy' });
    const tasks = TASKS[s.characterId]; const allDone = tasks.every((t) => s.tasks[t.id]);
    if (allDone && !s.allDoneCelebrated) {
      s.allDoneCelebrated = true; s.bond = (s.bond || 0) + 1;
      s.memories = s.memories || []; s.memories.push({ day: s.day, zone: '晴雨小镇', title: '把今天过成一首小诗', text: s.characterId === 'zhixia' ? '五件小事都做好了。原来认真生活，也可以这么轻。' : '五件小事都做好了。屋子亮晶晶，锅里热腾腾，心里也暖洋洋。' }); if (s.memories.length > 36) s.memories.shift();
      this.ui.toast('今天的五件小事，全部完成啦！', '默契 +1 · 回晴雨小筑歇一歇，把今天轻轻收进手账吧。', { tone: 'heart', iconName: 'heart', duration: 5200 });
      setTimeout(() => this.audio?.playSfx('heart', { volume: 0.8 }), 260);
      this.ui.floatReaction('今日圆满', { tone: 'heart' });
    }
    this.saveGame(); this.ui.updateHUD(true);
  }
  _beginRest(stationId) {
    const data = REST_ACTIONS[stationId]; if (!data) return;
    if (data.openJournal) { this.ui.openModal('journal'); return; }
    this.audio?.playSfx('ui-open', { volume: 0.45 });
    this.ui.openActivity({
      kicker: '给自己五分钟', title: data.title, activity: data.text, action: data.action, duration: data.duration, icon: stationId === 'park-rest' ? 'wind' : 'sparkle', quote: data.quote,
    }, {
      onComplete: () => {
        const r = this._applyEffects(data.effect, { silent: false });
        this.audio?.playSfx('heart', { volume: 0.55 });
        this.ui.toast('歇好了，再出发。', `${data.effect.energy > 0 ? `+${data.effect.energy} ${this.state.characterId === 'zhixia' ? '精神' : '元气'} · ` : ''}时间悄悄走了 ${data.effect.minutes || 0} 分钟`, { tone: 'sage', iconName: 'wind', duration: 3300 });
        this.saveGame(); this.ui.updateHUD(true);
      },
    });
  }
  _homeDoor() {
    const s = this.state; const ch = CHARACTERS[s.characterId]; const name = ch.name;
    const allDone = TASKS[s.characterId].every((t) => s.tasks?.[t.id]);
    const lines = [{ who: name, text: allDone ? '门廊上的风铃轻轻响了一声。五件小事都做好了……要收好今天了吗？' : '门廊上的风铃轻轻响了一声。今天还有几件小事没做也没关系，要收好今天了吗？' }];
    const choices = [
      { label: '翻开今天的手账，再看一眼', value: 'journal' },
      { label: '结束今天，回屋休息', value: 'sleep' },
      { label: '不着急，再吹一会儿晚风', value: 'stay' },
    ];
    this.ui.openDialogue({ lines, choices, onChoice: (choice) => {
      if (choice.value === 'journal') { setTimeout(() => { if (this.state && !this.ui.isBlocking()) this.ui.openModal('journal'); }, 220); return undefined; }
      if (choice.value === 'sleep') { setTimeout(() => { if (this.state && !this.ui.isBlocking()) this.endDay(); }, 260); return undefined; }
      return { who: name, text: '……嗯。那就再吹一会儿晚风吧。' };
    } });
  }

  /* ================================================================== */
  /*  NPC & companion conversations                                     */
  /* ================================================================== */
  _talkNPC(npcId) {
    const s = this.state; const npc = NPC_BY_ID[npcId]; if (!npc) return;
    s.talkedToday = s.talkedToday || {};
    const talked = !!s.talkedToday[npc.id];
    const lines = talked ? npc.repeat : (npc.linesByCharacter?.[s.characterId] || npc.lines);
    const choices = talked ? [] : (npc.choices || []);
    this.audio?.playSfx('ui-open', { volume: 0.4 });
    this.ui.openDialogue({
      lines, choices,
      onChoice: (choice) => {
        s.talkedToday[npc.id] = true;
        this._applyEffects(choice.effect || {}, { silent: false });
        s.npcHearts = s.npcHearts || {}; s.npcHearts[npc.id] = (s.npcHearts[npc.id] || 0) + 1;
        this.saveGame(); this.ui.updateHUD(true);
        return { who: npc.name, text: choice.reply || '……', speakerId: npc.id };
      },
      onDone: () => { if (talked) { /* idle chatter has no daily reward */ } },
    });
  }
  _talkCompanion() {
    const s = this.state; const moment = getCompanionMoment(s.characterId, s.hours); const who = moment.who; const whoCh = CHARACTERS[who];
    this.audio?.playSfx('ui-open', { volume: 0.4 });
    const special = s.companionDay !== s.day;
    if (!special) {
      const script = COMPANION_DIALOGUE[who]; const lines = script.repeat || [{ who: whoCh.name, text: COMPANION_REPEATS[who]?.[0] || '今天也慢慢来。' }];
      this.ui.openDialogue({ lines: [...lines], initialSpeaker: who });
      return;
    }
    const script = COMPANION_DIALOGUE[who][moment.key] || COMPANION_DIALOGUE[who].anywhere;
    this.ui.openDialogue({
      lines: script.lines, choices: script.choices, initialSpeaker: who,
      onChoice: (choice) => {
        s.companionDay = s.day;
        this._applyEffects(choice.effect || {}, { silent: false });
        s.memories = s.memories || []; s.memories.push({ day: s.day, zone: zoneDisplayName(moment.zone), title: moment.title || '和你的一个小瞬间', text: script.memory || '今天的风很轻，刚好够把一句话送到你心里。' }); if (s.memories.length > 36) s.memories.shift();
        this.audio?.playSfx('heart', { volume: 0.75 });
        this.ui.toast('心动瞬间已收进手账', `「${script.memory || '今天的风很轻。'}」`, { tone: 'heart', iconName: 'heart-filled', duration: 4600 });
        this.saveGame(); this.ui.updateHUD(true);
        return { who: whoCh.name, text: choice.reply || '……', speakerId: who };
      },
    });
  }

  /* ================================================================== */
  /*  Interaction lookup & execution                                    */
  /* ================================================================== */
  _findInteraction() {
    const s = this.state; if (!s || !this.playerRig) return null;
    const px = this.player.x, pz = this.player.z; const tasks = TASKS[s.characterId]; const candidates = [];
    for (const id of Object.keys(STATIONS)) {
      const st = STATIONS[id]; if (st.npcId) continue;
      const dist = Math.hypot(px - st.x, pz - st.z); if (dist > (st.reach || 2.6) + 0.05) continue;
      const task = tasks.find((t) => t.station === id);
      if (task) {
        if (s.tasks?.[task.id]) continue;
        candidates.push({ kind: 'task', key: `task:${task.id}`, taskId: task.id, stationId: id, x: st.x, z: st.z, reach: st.reach, dist, verb: st.verb, label: st.label, btnText: task.short || st.verb, icon: TASK_ICON[task.id] || 'sparkle' });
        continue;
      }
      if (REST_ACTIONS[id]) {
        const kind = id === 'home-rest' ? 'home' : 'rest';
        candidates.push({ kind, key: `station:${id}`, stationId: id, x: st.x, z: st.z, reach: st.reach, dist, verb: st.verb, label: st.label, icon: id === 'home-rest' ? 'house' : id === 'park-rest' ? 'wind' : 'sparkle', btnText: id === 'home-rest' ? '回家' : st.verb });
      }
    }
    for (const npc of NPCS) { const dist = Math.hypot(px - npc.x, pz - npc.z); if (dist <= (npc.reach || 2.7)) candidates.push({ kind: 'npc', key: `npc:${npc.id}`, npcId: npc.id, x: npc.x, z: npc.z, reach: npc.reach, dist, verb: '打个招呼', label: npc.name, btnText: '聊聊天', icon: 'heart' }); }
    const moment = getCompanionMoment(s.characterId, s.hours); const cdist = Math.hypot(px - moment.x, pz - moment.z);
    if (cdist <= 3.2) candidates.push({ kind: 'companion', key: 'companion', x: moment.x, z: moment.z, reach: 3.2, dist: cdist, verb: '说说话', label: CHARACTERS[moment.who].name, btnText: '说说话', icon: 'heart' });
    if (!candidates.length) return null;
    candidates.sort((a, b) => (a.dist / a.reach) - (b.dist / b.reach));
    return candidates[0];
  }
  performInteraction() {
    if (!this.state || this._busy || !this.ui || this.ui.isBlocking()) return false;
    const target = this._findInteraction(); if (!target) return false;
    this.velocity.set(0, 0); this.ui.setInteractionPrompt(null); this.currentInteraction = null;
    if (target.kind === 'task') this._beginTask(target.taskId);
    else if (target.kind === 'npc') this._talkNPC(target.npcId);
    else if (target.kind === 'companion') this._talkCompanion();
    else if (target.kind === 'rest') this._beginRest(target.stationId);
    else if (target.kind === 'home') this._homeDoor();
    return true;
  }

  /* ================================================================== */
  /*  Day end & next morning                                            */
  /* ================================================================== */
  endDay() {
    const s = this.state; if (!s || this._busy || this._dayEnding) return;
    this._dayEnding = true;
    const ch = CHARACTERS[s.characterId]; const tasks = TASKS[s.characterId]; const done = tasks.filter((t) => s.tasks?.[t.id]).length; const total = tasks.length; const allDone = done === total;
    this._pendingNextWeather = s.nextWeather && s.nextWeather !== s.weather ? s.nextWeather : this._pickNextWeather(s.weather);
    const note = allDone
      ? `今晚的风很温柔。明天会是${WEATHER_META[this._pendingNextWeather]?.name || '晴天'}，小镇已经替你准备好了新的五件小事。`
      : `没做完的事就先留在今天吧。明天会是${WEATHER_META[this._pendingNextWeather]?.name || '晴天'}，新的五件小事会重新写进手账。`;
    this.audio?.playSfx('finish-day', { volume: 0.85 });
    this.ui.showSummary({
      day: s.day, title: allDone ? '今天也被你好好度过了。' : '辛苦了，今天到这里也很好。',
      sub: allDone ? '五件小事都完成了。剩下的时间，就交给晚风和星星吧。' : '还有几件小事没来得及做？没关系，明天的小镇会有新的待办，也会有新的天气。',
      stats: [{ label: '完成待办', value: `${done} / ${total}` }, { label: '今日精神', value: `${Math.round((s.energy / ch.energyMax) * 100)}%` }, { label: '心动默契', value: `Lv.${this._bondLevel()}` }],
      note, button: `晚安，翻开第 ${s.day + 1} 天`,
    }, () => this.beginNextDay());
  }
  async beginNextDay() {
    if (this._busy || !this.state) return; this._busy = true; this.transitioning = true;
    await this.fadeOut(460);
    const s = this.state; const ch = CHARACTERS[s.characterId];
    s.day += 1; s.hours = 7.4; s.energy = ch.energyStart; s.tasks = {}; s.trackedTaskId = null; s.allDoneCelebrated = false; s.talkedToday = {}; s.companionDay = 0; s._lateHintShown = false;
    s.weather = this._pendingNextWeather || this._pickNextWeather(null); s.nextWeather = this._pickNextWeather(s.weather); s.weatherRemaining = this._weatherDuration(s.weather); s.weatherMix = null; s.seenWeather = s.seenWeather || {}; s.seenWeather[s.weather] = true;
    s.player = { x: ch.start.x, z: ch.start.z, angle: Math.PI }; this.player = { ...s.player }; this.velocity.set(0, 0);
    this.yaw = Math.PI; this.pitch = 0;
    if (this.playerRig) { this.playerRig.root.position.set(this.player.x, this.world.groundHeightAt(this.player.x, this.player.z), this.player.z); this.playerRig.root.rotation.y = Math.PI; }
    this.sky.setWeather(s.weather, true); this.currentZoneId = null; this.currentZone = null; this._camPosReady = false; this._snapCamera();
    this.saveGame(); this.ui.updateHUD(true); this.ui.setInteractionPrompt(null); this._syncZone(true);
    this.ui.clearToasts(); this.ui.hideZoneBanner();
    const meta = { clear: { title: '新的一天，阳光刚刚好。', tone: 'clear', icon: 'sunrise' }, cloudy: { title: '新的一天，云朵软绵绵的。', tone: 'rain', icon: 'cloud' }, rain: { title: '新的一天，窗外在下小雨。', tone: 'rain', icon: 'rain' } }[s.weather];
    await sleep(320); this.fadeIn(); this._busy = false; this.transitioning = false; this._dayEnding = false;
    this.ui.toast(`第 ${s.day} 天 · ${WEATHER_META[s.weather].name}`, `${meta.title} 今天想以怎样的节奏度过呢？`, { tone: meta.tone, iconName: meta.icon, duration: 4200 });
  }

  async returnToMenu() {
    if (this._busy) return; this._busy = true; this.saveGame(); this.ui?.closeModal();
    await this.fadeOut(400);
    if (this.audio) this.audio.stop();
    this.mode = 'menu'; this.isPlaying = false; this.state = null; this.currentZone = null; this.currentZoneId = null; this.currentInteraction = null; this.transitioning = false; this._dayEnding = false;
    if (this.playerRig) this.playerRig.root.visible = false; if (this.companionRig) this.companionRig.root.visible = false;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this._pointerLocked = false; this._lookDrag.active = false;
    document.body.classList.remove('is-playing'); document.body.classList.add('is-landing');
    this.sky.setWeather('clear', true); this._updateMenuCamera(this.elapsed, true); this.sky.update(0.016, this.elapsed, this.menuHour, this.menuFocus);
    this.ui?.enterLanding({ saves: this.getSaveSummaries(), lastCharacter: this.lastCharacter });
    this.ui?.refreshLandingSaves(this.getSaveSummaries());
    await sleep(320); this.fadeIn(); this._busy = false;
  }
  restartCurrentCharacter() { if (this.state) this.startCharacter(this.state.characterId, { fresh: true }); }

  /* ================================================================== */
  /*  Player, companion, camera                                         */
  /* ================================================================== */
  _resetJoystick() { this.joystick.active = false; this.joystick.pointerId = null; this.joystick.x = 0; this.joystick.y = 0; if (this.joystickKnob) this.joystickKnob.style.transform = 'translate(0px, 0px)'; }
  _updatePlayer(dt) {
    const s = this.state; if (!s || !this.playerRig) return; const ch = CHARACTERS[s.characterId]; const rig = this.playerRig;
    const blocked = this.ui?.isBlocking() || this._busy || !!this.ui?.isSummaryOpen?.();
    let ix = 0, iz = 0;
    if (!blocked) {
      if (this.keys.has('w') || this.keys.has('arrowup')) iz -= 1; if (this.keys.has('s') || this.keys.has('arrowdown')) iz += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1; if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
      ix += this.joystick.x; iz += this.joystick.y;
      const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
    }
    const moving = Math.hypot(ix, iz) > 0.06;
    const running = moving && this.keys.has('shift');
    const energyRatio = s.energy / ch.energyMax;
    let speed = running ? ch.runSpeed : ch.walkSpeed; if (s.characterId === 'zhixia' && energyRatio < 0.28) speed *= 0.84; if (this.world.onPierDeck(this.player.x, this.player.z)) speed *= 0.95;
    let targetVx, targetVz;
    if (this.viewMode === 'first' && !blocked) {
      // 第一人称：按视线方向前后左右（前进 = -iz，右移 = ix）
      const fwd = -iz;
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const rx = -fz, rz = fx;
      targetVx = (fx * fwd + rx * ix) * speed;
      targetVz = (fz * fwd + rz * ix) * speed;
    } else {
      targetVx = blocked ? 0 : ix * speed; targetVz = blocked ? 0 : iz * speed;
    }
    const smooth = Math.min(1, dt * (moving ? 11 : 15));
    this.velocity.x += (targetVx - this.velocity.x) * smooth; this.velocity.y += (targetVz - this.velocity.y) * smooth;
    if (blocked) { this.velocity.x = 0; this.velocity.y = 0; }
    const p = this.player; const stepX = this.velocity.x * dt, stepZ = this.velocity.y * dt;
    if (stepX !== 0) { const nx = p.x + stepX; if (this.world.canStand(nx, p.z, 0.32)) p.x = nx; else this.velocity.x = 0; }
    if (stepZ !== 0) { const nz = p.z + stepZ; if (this.world.canStand(p.x, nz, 0.32)) p.z = nz; else this.velocity.y = 0; }
    const vlen = Math.hypot(this.velocity.x, this.velocity.y);
    if (this.viewMode === 'first') {
      p.angle = this.yaw;
    } else if (vlen > 0.22) { const target = Math.atan2(this.velocity.x, this.velocity.y); p.angle = angleLerp(p.angle ?? Math.PI, target, Math.min(1, dt * 10)); }
    s.player.x = p.x; s.player.z = p.z; s.player.angle = p.angle;
    const groundY = this.world.groundHeightAt(p.x, p.z);
    rig.root.position.x = p.x; rig.root.position.z = p.z; rig.root.position.y += (groundY - rig.root.position.y) * Math.min(1, dt * 12 + 0.02); rig.root.rotation.y = p.angle ?? Math.PI;
    updateHumanRig(rig, { elapsed: this.elapsed, dt, move: Math.min(1, vlen / ch.walkSpeed), energy: energyRatio, walkSpeed: speed });
  }
  _updatePlayerEnergy(dt) {
    const s = this.state; if (!s) return; const ch = CHARACTERS[s.characterId];
    const moving = Math.hypot(this.velocity.x, this.velocity.y) > 0.4;
    if (moving) {
      let drain = s.characterId === 'zhixia' ? 0.125 : 0.045;
      if (this.currentZoneId === 'company' && s.characterId === 'zhixia') drain += 0.03;
      s.energy = clamp(s.energy - drain * dt, 5, ch.energyMax);
    } else {
      s.energy = clamp(s.energy + (s.characterId === 'zhixia' ? 0.004 : 0.018) * dt, 5, ch.energyMax);
    }
  }
  _updateCompanionTransform(snap = false) {
    const s = this.state; if (!s || !this.companionRig) return;
    const moment = getCompanionMoment(s.characterId, s.hours); this.currentMoment = moment;
    const root = this.companionRig.root; const gy = this.world.groundHeightAt(moment.x, moment.z);
    if (snap) root.position.set(moment.x, gy, moment.z); else { root.position.x += (moment.x - root.position.x) * 0.1; root.position.z += (moment.z - root.position.z) * 0.1; root.position.y += (gy - root.position.y) * 0.1; }
    const targetFace = COMPANION_FACING[moment.zone] ?? 0.1; root.rotation.y += (targetFace - root.rotation.y) * 0.08;
    root.visible = this.mode === 'playing' && !!s;
  }
  _snapCamera() {
    this._camPosReady = false; this._updateCamera(0.016, true);
  }
  _cameraParams() {
    const aspect = this.camera.aspect || 1; const portrait = aspect < 0.82; const short = window.innerHeight < 560;
    // 第三人称为 2D 纸片人全身取景：机位贴近角色身后、视线落在腰胯高度，保证头脚完整入镜。
    return portrait
      ? { fov: 52, height: 1.9, back: 5.2, lookBack: 1.2, lookY: 1.05, side: 0 }
      : short
        ? { fov: 46, height: 1.85, back: 4.4, lookBack: 1.3, lookY: 1.05, side: 0 }
        : { fov: 42, height: 1.9, back: 4.6, lookBack: 1.4, lookY: 1.05, side: 0 };
  }
  _updateCamera(dt, snap = false) {
    const s = this.state; if (!s) return; const p = this.player; const gy = this.world.groundHeightAt(p.x, p.z);
    if (this.viewMode === 'first') {
      const bob = this.settings.reduceMotion ? 0 : Math.sin(this.elapsed * 1.1) * 0.018;
      this.camera.fov = FIRST_PERSON.fov; this.camera.updateProjectionMatrix();
      this.camera.position.set(p.x, gy + FIRST_PERSON.eyeHeight + bob, p.z);
      // Movement/save yaw uses player.angle: yaw=π is north. A Three camera
      // looks down local -Z, so its Y rotation is half a turn behind that
      // convention: camera forward = (-sin ry, -cos ry) = (sin yaw, cos yaw).
      this.camera.rotation.set(this.pitch, this.yaw - Math.PI, 0);
      return;
    }
    const par = this._cameraParams();
    this.camera.fov = par.fov; this.camera.updateProjectionMatrix();
    const bob = this.settings.reduceMotion ? 0 : Math.sin(this.elapsed * 1.1) * 0.035;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const desiredPos = new THREE.Vector3(p.x - fx * par.back + this.velocity.x * 0.1, gy + par.height + bob, p.z - fz * par.back + this.velocity.y * 0.08);
    const desiredLook = new THREE.Vector3(p.x + fx * par.lookBack + this.velocity.x * 0.2, gy + par.lookY, p.z + fz * par.lookBack);
    if (snap || !this._camPosReady) { this._camPos.copy(desiredPos); this._camLook.copy(desiredLook); this._camPosReady = true; }
    else { const kp = 1 - Math.exp(-dt * 4.2), kl = 1 - Math.exp(-dt * 5.2); this._camPos.lerp(desiredPos, kp); this._camLook.lerp(desiredLook, kl); }
    this.camera.position.copy(this._camPos); this.camera.lookAt(this._camLook);
  }
  _updateMenuCamera(time, snap = false) {
    const aspect = this.camera.aspect || 1; const portrait = aspect < 0.82;
    this.camera.fov = portrait ? 53 : 44; this.camera.updateProjectionMatrix();
    const dx = Math.sin(time * 0.045) * 2.8, dz = Math.cos(time * 0.037) * 1.3;
    const px = (portrait ? 1.5 : -3.5) + dx, py = (portrait ? 10.8 : 10.2) + Math.sin(time * 0.07) * 0.16, pz = (portrait ? 52.5 : 50.6) + dz;
    if (snap || !this._menuCamPos) { this._menuCamPos = new THREE.Vector3(px, py, pz); this._menuCamLook = new THREE.Vector3(-21.5, portrait ? 4.0 : 3.8, 28.0); }
    else { this._menuCamPos.lerp(new THREE.Vector3(px, py, pz), 0.02); this._menuCamLook.lerp(new THREE.Vector3(-21.5 + Math.sin(time * 0.035) * 0.6, portrait ? 4.0 : 3.8, 28.0), 0.02); }
    this.camera.position.copy(this._menuCamPos); this.camera.lookAt(this._menuCamLook);
  }

  /* ================================================================== */
  /*  Waypoint marker & minimap helpers                                 */
  /* ================================================================== */
  _updateWaypoint(dt) {
    if (!this.waypoint) return;
    if (!this.state || this.mode !== 'playing') { this.waypoint.group.visible = false; return; }
    const task = this.getActiveTask();
    if (!task) { this.waypoint.group.visible = false; return; }
    const st = STATIONS[task.station]; if (!st) { this.waypoint.group.visible = false; return; }
    const g = this.waypoint.group; g.visible = true; g.position.set(st.x, this.world.groundHeightAt(st.x, st.z), st.z);
    const t = this.elapsed; const gemY = (st.look?.y ?? 1.7) + Math.sin(t * 2.1) * 0.07; this.waypoint.gem.position.y = gemY; this.waypoint.gem.rotation.y = t * 1.1; this.waypoint.halo.position.y = gemY;
    this.waypoint.ring.rotation.z = t * 0.4; this.waypoint.ring.scale.setScalar(1 + 0.06 * Math.sin(t * 2.4)); this.waypoint.ring2.scale.setScalar(1 + 0.08 * Math.sin(t * 2.4 + 1.2)); this.waypoint.ring2.material.opacity = 0.32 + 0.18 * Math.sin(t * 2.4);
    this.waypoint.beam.material.opacity = 0.11 + 0.035 * Math.sin(t * 2.0);
    this.waypoint.sparks.forEach((s, i) => { const a = t * 1.3 + i * 2.094; s.position.set(Math.cos(a) * 0.46, gemY + Math.sin(t * 2.2 + i * 2.1) * 0.22, Math.sin(a) * 0.46); });
  }
  getMinimapTarget() { const t = this.getActiveTask(); if (!t) return null; const st = STATIONS[t.station]; return st ? { x: st.x, z: st.z } : null; }
  getMinimapCompanion() { const s = this.state; if (!s) return null; const m = this.currentMoment || getCompanionMoment(s.characterId, s.hours); return { x: m.x, z: m.z }; }
  getJournalModel() {
    const s = this.state; if (!s) return null; const ch = CHARACTERS[s.characterId]; const tasks = TASKS[s.characterId]; const companionId = s.characterId === 'zhixia' ? 'wanqing' : 'zhixia'; const companion = CHARACTERS[companionId];
    const bondHearts = Math.min(6, Math.max(0, Math.round((s.bond || 0) / 2)));
    return {
      state: s, character: ch, tasks, doneCount: tasks.filter((t) => s.tasks?.[t.id]).length, total: tasks.length, memories: [...(s.memories || [])].slice().reverse(),
      bond: s.bond || 0, bondHearts, companion: { id: companionId, name: companion.name, roleLong: companion.roleLong, role: companion.role }, companionBond: s.bond || 0, relationLabel: this._relationLabel(),
      npcs: NPCS.map((n) => ({ id: n.id, name: n.name, role: n.role, zoneName: ZONE_BY_ID[n.zone]?.name || '晴雨小镇', talkedToday: !!s.talkedToday?.[n.id] })),
    };
  }

  /* ================================================================== */
  /*  Events                                                            */
  /* ================================================================== */
  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 120));
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => { this.keys.delete(e.key.toLowerCase()); });
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.saveGame(); });
    window.addEventListener('beforeunload', () => this.saveGame());

    const joystick = document.getElementById('joystick'); const knob = document.getElementById('joystick-knob');
    this.joystickKnob = knob;
    const updateJoy = (e) => {
      if (!this.joystick.active || e.pointerId !== this.joystick.pointerId || !joystick) return;
      const rect = joystick.getBoundingClientRect(); const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2; const dx = e.clientX - cx, dy = e.clientY - cy; const maxR = rect.width * 0.3;
      let nx = dx / maxR, ny = dy / maxR; const mag = Math.hypot(nx, ny); if (mag > 1) { nx /= mag; ny /= mag; }
      this.joystick.x = nx; this.joystick.y = ny; if (knob) knob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`; if (Math.hypot(nx, ny) > 0.18) document.body.classList.add('has-moved');
    };
    joystick?.addEventListener('pointerdown', (e) => {
      if (!this.ui || this.ui.isBlocking() || this.mode !== 'playing') return;
      e.preventDefault(); this.joystick.active = true; this.joystick.pointerId = e.pointerId; joystick.setPointerCapture?.(e.pointerId); if (knob) knob.style.transition = 'none'; updateJoy(e);
    });
    joystick?.addEventListener('pointermove', updateJoy);
    const endJoy = (e) => { if (!this.joystick.active || (e.pointerId !== undefined && e.pointerId !== this.joystick.pointerId)) return; this.joystick.active = false; this.joystick.pointerId = null; this.joystick.x = 0; this.joystick.y = 0; if (knob) { knob.style.transition = 'transform .22s var(--ease-out)'; knob.style.transform = 'translate(0px, 0px)'; } };
    joystick?.addEventListener('pointerup', endJoy); joystick?.addEventListener('pointercancel', endJoy); joystick?.addEventListener('lostpointercapture', endJoy);
    document.getElementById('interact-btn')?.addEventListener('click', () => { if (this.performInteraction()) this.audio?.playSfx('ui-click', { volume: 0.35 }); });

    /* 第一人称：指针锁定 + 拖拽/触屏拖动转视角 */
    this.canvas.addEventListener('click', () => {
      if (this._lookActive() && !this.isMobile && !this._pointerLocked) {
        try { this.canvas.requestPointerLock?.(); } catch { /* 无指针锁定时走拖拽降级 */ }
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this._pointerLocked = document.pointerLockElement === this.canvas;
      if (!this._pointerLocked) { this._lookDrag.active = false; this._lookDrag.pointerId = null; }
    });
    document.addEventListener('mousemove', (e) => {
      if (!this._pointerLocked || !this._lookActive()) return;
      this._applyLook(-e.movementX * FIRST_PERSON.mouseSens, -e.movementY * FIRST_PERSON.mouseSens);
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this._lookActive() || this._pointerLocked) return;
      this._lookDrag.active = true; this._lookDrag.pointerId = e.pointerId;
      this._lookDrag.lastX = e.clientX; this._lookDrag.lastY = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this._lookDrag.active || e.pointerId !== this._lookDrag.pointerId || !this._lookActive()) return;
      const dx = e.clientX - this._lookDrag.lastX, dy = e.clientY - this._lookDrag.lastY;
      this._lookDrag.lastX = e.clientX; this._lookDrag.lastY = e.clientY;
      this._applyLook(-dx * FIRST_PERSON.dragSens, -dy * FIRST_PERSON.dragSens);
    });
    const endDrag = (e) => { if (!this._lookDrag.active || (e.pointerId !== undefined && e.pointerId !== this._lookDrag.pointerId)) return; this._lookDrag.active = false; this._lookDrag.pointerId = null; };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  _onKeyDown(e) {
    const key = e.key; const lower = key.toLowerCase(); const target = e.target;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
    const ui = this.ui; if (!ui) return;
    if (typing) { if (key === 'Escape') target.blur?.(); return; }
    // Dialogue has priority.
    if (ui.isDialogueOpen()) {
      if (key === 'Enter' || key === ' ' || lower === 'e') { e.preventDefault(); ui.advanceDialogue(); }
      else if (/^[1-9]$/.test(key)) ui.chooseDialogueIndex(Number(key) - 1);
      else if (key === 'Escape') ui.closeDialogue();
      return;
    }
    if (ui.activity) { if (key === 'Escape') { e.preventDefault(); ui.cancelActivity(); } else if (key === 'Enter' && !ui.activity.running) { e.preventDefault(); ui._confirmActivity(); } return; }
    if (ui.isSummaryOpen()) { if (key === 'Enter' || key === ' ') { e.preventDefault(); ui.el.summary_next?.click(); } return; }
    if (ui.modalKind) { if (key === 'Escape') { e.preventDefault(); ui.closeModal(); } else if (lower === 'm' && ui.modalKind === 'music') { /* leave mute shortcut for gameplay */ } return; }
    if (this.mode !== 'playing' || !this.state) return;
    if (key === 'Shift') { this.keys.add('shift'); return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(lower)) { this.keys.add(lower); if (lower.startsWith('arrow')) e.preventDefault(); return; }
    if (lower === 'v') { e.preventDefault(); this.toggleView(); return; }
    if (lower === 'e' || key === 'Enter') { e.preventDefault(); this.performInteraction(); return; }
    if (lower === 'j') { e.preventDefault(); this.keys.clear(); this.velocity.set(0, 0); ui.openModal('journal'); return; }
    if (key === 'Escape') { this.keys.clear(); ui.openModal('settings'); return; }
    if (lower === 'm') { const muted = this.audio?.toggleMute(); if (ui._hudCache) ui._hudCache.muted = undefined; ui.updateHUD(true); this.ui.toast(muted ? '已静音' : '声音已恢复', muted ? '按 M 可以随时打开声音。' : '小镇的声音继续陪你慢慢走。', { iconName: muted ? 'mute' : 'volume', duration: 1800 }); }
    if (lower === 'k') { /* secret: no-op */ }
  }
  _resize() {
    const w = window.innerWidth, h = window.innerHeight; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.35 : 1.8)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this._camPosReady = false;
  }
  fadeOut(ms = 430) { const el = document.getElementById('fade-layer'); el?.classList.add('is-dark'); return sleep(ms); }
  fadeIn() { document.getElementById('fade-layer')?.classList.remove('is-dark'); }

  /* ================================================================== */
  /*  Main loop                                                         */
  /* ================================================================== */
  run() {
    this._lastTime = performance.now();
    const tick = (now) => {
      this._raf = requestAnimationFrame(tick);
      let dt = (now - this._lastTime) / 1000; this._lastTime = now; if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
      try { this.frame(dt, now / 1000); } catch (err) { console.error('[frame]', err); }
    };
    this._raf = requestAnimationFrame(tick);
  }

  frame(dt, now) {
    this.elapsed += dt; const ui = this.ui;
    if (this.mode === 'menu' || !this.state) {
      const env = this.sky.update(dt, this.elapsed, this.menuHour, this.menuFocus);
      this.world.update(dt, this.elapsed, { hours: this.menuHour, night: env.lampOn, rainAmount: env.rainAmount });
      this._updateMenuCamera(this.elapsed, false);
      for (const rig of this.npcRigs.values()) updateHumanRig(rig, { elapsed: this.elapsed, dt, move: 0, energy: rig._npcEnergy ?? 0.8 });
      this.waypoint.group.visible = false;
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const s = this.state; const ch = CHARACTERS[s.characterId]; const blocked = !!ui?.isBlocking() || this._busy || this._dayEnding;
    // Time & actions freeze gently under dialogues and menus.
    if (!blocked && !this.transitioning) { this._advanceClock(dt); this._updatePlayerEnergy(dt); }
    this._updatePlayer(dt);
    this._syncZone(false);
    this._updateCompanionTransform(false);
    if (this.companionRig) updateHumanRig(this.companionRig, { elapsed: this.elapsed + 3.3, dt, move: 0, energy: 0.92, walkSpeed: 0 });
    for (const rig of this.npcRigs.values()) updateHumanRig(rig, { elapsed: this.elapsed, dt, move: 0, energy: rig._npcEnergy ?? 0.8 });

    const focus = { x: this.player.x, y: 0, z: this.player.z };
    const env = this.sky.update(dt, this.elapsed, s.hours, focus);
    this.world.update(dt, this.elapsed, { hours: s.hours, night: env.lampOn, rainAmount: env.rainAmount });
    if (this.audio) { this.audio.updateEnvironment({ hours: s.hours, rainAmount: env.rainAmount, night: env.nightness }); this.audio.update(dt); }
    document.documentElement.style.setProperty('--rain-strength', env.rainAmount.toFixed(3));
    this._updateCamera(dt, !this._camPosReady);
    this._updateWaypoint(dt);
    this.currentInteraction = blocked ? null : this._findInteraction();
    if (ui) {
      if (blocked) ui.setInteractionPrompt(null); else ui.setInteractionPrompt(this.currentInteraction ? { kind: this.currentInteraction.kind, id: this.currentInteraction.key, verb: this.currentInteraction.verb, label: this.currentInteraction.label, btnText: this.currentInteraction.btnText, icon: this.currentInteraction.icon } : null);
      this._hudAcc += dt; if (this._hudAcc > 0.115) { this._hudAcc = 0; ui.updateHUD(); ui.drawMinimap(now); }
    }
    if (!blocked) { this._saveAcc += dt; if (this._saveAcc > 8) { this._saveAcc = 0; this.saveGame(); } }
    this.renderer.render(this.scene, this.camera);
  }

  /* ================================================================== */
  /*  Debug / preview hooks (also useful for automated checks)          */
  /* ================================================================== */
  _findStandPoint(x, z, reach, preferAngle = null) {
    const angles = []; const base = preferAngle ?? Math.atan2(z - z + 1, 0); // south-facing default offset
    for (let i = 0; i < 36; i++) angles.push(i * Math.PI * 2 / 36);
    // prefer camera-facing (south) positions first
    angles.sort((a, b) => Math.cos(a - Math.PI / 2) - Math.cos(b - Math.PI / 2));
    for (let r = 0.7; r <= reach - 0.3; r += 0.28) {
      for (const a of angles) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (this.world.canStand(px, pz, 0.32)) return { x: px, z: pz }; }
    }
    return null;
  }
  _debugTargetPosition(targetId) {
    if (!this.state) return null;
    if (targetId === 'companion') { const m = getCompanionMoment(this.state.characterId, this.state.hours); return { x: m.x, z: m.z, reach: 3.2 }; }
    if (NPC_BY_ID[targetId]) { const n = NPC_BY_ID[targetId]; return { x: n.x, z: n.z, reach: n.reach || 2.7 }; }
    const id = targetId.replace(/^task:/, '').replace(/^station:/, '');
    const t = TASKS[this.state.characterId]?.find((x) => x.id === id); const st = t ? STATIONS[t.station] : STATIONS[id];
    if (!st) return null; return { x: st.x, z: st.z, reach: st.reach || 2.7 };
  }
  _installDebug() {
    const game = this;
    window.__qingyu = {
      get game() { return game; }, get state() { return game.state; },
      start: (id, opts = {}) => game.startCharacter(id, opts),
      teleport: (x, z, angle) => { if (!game.state) return; game.player.x = x; game.player.z = z; if (angle !== undefined) { game.player.angle = angle; game.yaw = angle; } game.velocity.set(0, 0); if (game.playerRig) { game.playerRig.root.position.set(x, game.world.groundHeightAt(x, z), z); if (angle !== undefined) game.playerRig.root.rotation.y = angle; } game.currentZoneId = null; game._camPosReady = false; game._snapCamera(); },
      setViewMode: (m) => game.setViewMode(m),
      setYaw: (rad) => { if (!game.state) return; game.yaw = rad; game.player.angle = rad; if (game.playerRig) game.playerRig.root.rotation.y = rad; game._snapCamera(); },
      setPitch: (rad) => { game.pitch = clamp(rad, -FIRST_PERSON.pitchLimit, FIRST_PERSON.pitchLimit); },
      turn: (dYaw, dPitch) => game._applyLook(dYaw, dPitch),
      placeNear: (targetId, back = 0.6) => { if (!game.state) return null; const t = game._debugTargetPosition(targetId); if (!t) return null; const p = game._findStandPoint(t.x, t.z, t.reach - back); if (!p) return null; game.player.x = p.x; game.player.z = p.z; game.velocity.set(0, 0); if (game.playerRig) game.playerRig.root.position.set(p.x, game.world.groundHeightAt(p.x, p.z), p.z); game.currentZoneId = null; game._camPosReady = false; return p; },
      setTime: (hours) => { if (!game.state) return; game.state.hours = hours; game.sky.update(0.016, game.elapsed, hours, { x: game.player.x, y: 0, z: game.player.z }); game.ui?.updateHUD(true); },
      setWeather: (weather, { instant = true } = {}) => { if (!game.state) return; game.state.weather = weather; game.state.nextWeather = game._pickNextWeather(weather); game.state.weatherRemaining = 90; game.sky.setWeather(weather, instant); if (instant) game.state.weatherMix = null; game.ui?.updateHUD(true); },
      skipMinutes: (n = 15) => game.skipMinutes(n),
      nearest: () => game.currentInteraction,
      interact: () => game.performInteraction(),
      completeTask: (taskId) => { if (!game.state) return; const t = TASKS[game.state.characterId].find((x) => x.id === taskId); if (t) game._completeTask(t); },
      finishAllTasks: () => { if (!game.state) return; for (const t of TASKS[game.state.characterId]) if (!game.state.tasks[t.id]) game._completeTask(t); },
      endDay: () => game.endDay(), nextDay: () => game.beginNextDay(), menu: () => game.returnToMenu(),
      snapshot: () => ({ mode: game.mode, busy: game._busy, characterId: game.state?.characterId, day: game.state?.day, hours: game.state?.hours, weather: game.state?.weather, nextWeather: game.state?.nextWeather, energy: game.state?.energy, tasks: game.state?.tasks, bond: game.state?.bond, player: game.state?.player, viewMode: game.viewMode, yaw: game.yaw, pitch: game.pitch, nearest: game.currentInteraction?.key || null, zone: game.currentZoneId, uiBlocked: game.ui?.isBlocking(), rain: game.sky?.getRainAmount() }),
    };
  }
}

function zoneDisplayName(zone) { return zone === 'home' ? '晴雨小筑' : zone === 'market' ? '朝露菜场' : zone === 'supermarket' ? '晴日超市' : zone === 'park' ? '风铃公园' : zone === 'seaside' ? '听海栈道' : zone === 'company' ? '晨星创意' : '晴雨小镇'; }
