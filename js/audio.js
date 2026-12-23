// Original soundtrack player for 《晴雨之间》.
// BGM crossfades by district; environment layers are mixed from weather, time and place.

const AMB_BASE = {
  park: { birds: 0.58, town: 0.14 },
  home: { home: 0.5, birds: 0.18, town: 0.06 },
  company: { office: 0.46, town: 0.02 },
  market: { market: 0.48, town: 0.08 },
  supermarket: { supermarket: 0.48, town: 0.03 },
  seaside: { waves: 0.64, birds: 0.09, town: 0.03 },
  plaza: { town: 0.38, birds: 0.28 },
  lane: { town: 0.42, birds: 0.34 },
};

export const DEFAULT_VOLUMES = { master: 0.84, music: 0.56, ambient: 0.54, sfx: 0.7 };

export class AudioEngine {
  constructor() {
    this.manifest = null;
    this.ready = false;
    this.unlocked = false;
    this.active = false;
    this.muted = false;
    this.ducked = false;
    this.volumes = { ...DEFAULT_VOLUMES };
    this.bgm = new Map();
    this.amb = new Map();
    this.sfx = new Map();
    this.levels = new Map();
    this.meta = new Map();
    this.zone = 'plaza';
    this.rain = 0; this.night = 0; this.hours = 10;
    this._lastNonZero = new Set();
  }

  async init() {
    if (this.ready) return this;
    try {
      const res = await fetch('assets/audio/manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('manifest not found');
      this.manifest = await res.json();
    } catch (err) {
      console.warn('[audio] could not load manifest', err);
      return this;
    }
    for (const item of this.manifest.tracks) {
      // BGM 不抢首屏带宽：进入页面只建对象，需要播放时再按需加载。
      const a = new Audio(item.file); a.preload = 'none'; a.loop = true; a.volume = 0; a.crossOrigin = null;
      this.bgm.set(item.id, a); this.levels.set(`bgm:${item.id}`, 0); this.meta.set(`bgm:${item.id}`, item);
    }
    for (const item of this.manifest.ambience) {
      // 环境声同样按需加载，切到对应天气 / 地点时才拉取。
      const a = new Audio(item.file); a.preload = 'none'; a.loop = true; a.volume = 0;
      this.amb.set(item.id, a); this.levels.set(`amb:${item.id}`, 0); this.meta.set(`amb:${item.id}`, item);
    }
    for (const item of this.manifest.sfx) {
      // SFX 体积很小，保留自动预取，首击即响。
      const a = new Audio(item.file); a.preload = 'auto'; a.volume = 0;
      this.sfx.set(item.id, a);
    }
    this.ready = true;
    return this;
  }

  setVolumes(v = {}) { Object.assign(this.volumes, v); }
  setVolume(key, value) { this.volumes[key] = Math.max(0, Math.min(1, value)); }
  getVolumes() { return { ...this.volumes }; }
  setMuted(muted) { this.muted = !!muted; return this.muted; }
  toggleMute() { this.muted = !this.muted; return this.muted; }
  setDucked(ducked) { this.ducked = !!ducked; }

  /** Call from a user gesture (start button). Unmutes and lets looping layers begin. */
  start(zone = 'plaza') {
    if (!this.ready) return;
    this.unlocked = true; this.active = true; this.zone = zone;
    for (const [id, a] of this.bgm) {
      if (id === zone) { a.preload = 'auto'; a.play().catch(() => {}); }
    }
  }
  stop() {
    this.active = false;
    for (const a of [...this.bgm.values(), ...this.amb.values()]) { try { a.pause(); a.currentTime = 0; } catch {} }
    for (const k of this.levels.keys()) this.levels.set(k, 0);
  }

  setScene(zoneId) { this.zone = zoneId || 'plaza'; }
  updateEnvironment({ hours = 10, rainAmount = 0, night = 0 } = {}) { this.hours = hours; this.rain = Math.max(0, Math.min(1, rainAmount)); this.night = Math.max(0, Math.min(1, night)); }

  /** Recompute the target levels for BGM and ambience. Called every frame. */
  _targets() {
    const out = new Map();
    const mv = this.muted ? 0 : this.volumes.master * this.volumes.music * (this.ducked ? 0.24 : 1);
    const av = this.muted ? 0 : this.volumes.master * this.volumes.ambient * (this.ducked ? 0.24 : 1);
    if (!this.active) return out;
    const bgmId = this.bgm.has(this.zone) ? this.zone : 'plaza';
    // softly reduce BGM a little in heavy rain so the rain stays present
    out.set(`bgm:${bgmId}`, 0.6 * mv * (1 - this.rain * 0.12));
    const base = AMB_BASE[this.zone] || AMB_BASE.lane;
    const day = Math.max(0, 1 - this.night * 1.15);
    const rainy = Math.max(0, 1 - this.rain);
    for (const [id, v] of Object.entries(base)) {
      let lvl = v;
      if (id === 'birds') lvl *= day * rainy;
      if (id === 'town') lvl *= (0.82 + 0.18 * day) * (0.75 + 0.25 * rainy);
      if (id === 'waves') lvl *= (0.86 + 0.14 * (1 - this.night));
      if (id === 'market') lvl *= (0.6 + 0.4 * (1 - this.night));
      if (id === 'office' || id === 'supermarket' || id === 'home') lvl *= (0.75 + 0.25 * (1 - this.night));
      out.set(`amb:${id}`, lvl * av);
    }
    // night crickets in the open air
    if (this.night > 0.42 && ['park', 'home', 'plaza', 'lane', 'seaside'].includes(this.zone)) {
      out.set('amb:night', 0.37 * this.night * (1 - this.rain * 0.68) * av);
    }
    // rain is the guest of honour
    if (this.rain > 0.015) out.set('amb:rain', Math.min(1, this.rain * 0.92) * av);
    return out;
  }

  /** dt in seconds */
  update(dt) {
    if (!this.ready || !this.active) return;
    const targets = this._targets();
    const fade = 1 - Math.exp(-dt * 1.8);
    const allIds = [...this.levels.keys()];
    for (const key of allIds) {
      const [kind, id] = key.split(':');
      const target = targets.get(key) || 0;
      let lvl = this.levels.get(key) || 0;
      lvl += (target - lvl) * Math.min(1, fade);
      if (lvl < 0.0005) lvl = 0;
      this.levels.set(key, lvl);
      const a = kind === 'bgm' ? this.bgm.get(id) : this.amb.get(id);
      if (!a) continue;
      a.volume = Math.max(0, Math.min(1, lvl));
      if (target > 0.001) {
        // 这条音轨当前需要发声：放开预取并在已解锁时播放；未加载完也会由 play() 触发加载。
        if (a.preload !== 'auto') a.preload = 'auto';
        if (this.unlocked && a.paused) { a.play().catch(() => {}); }
      } else if (lvl < 0.002 && !a.paused) {
        // fade fully before pausing so there's never a click
        a.pause();
      }
    }
  }

  playSfx(name, options = {}) {
    if (!this.ready || !this.unlocked || this.muted) return;
    const template = this.sfx.get(name) || this.sfx.values().next().value;
    if (!template) return;
    const a = template.cloneNode(true);
    a.volume = Math.max(0, Math.min(1, (options.volume ?? 1) * this.volumes.master * this.volumes.sfx));
    a.play().catch(() => {});
  }

  /** Start a preview track for the in-game music room. Keeps game audio ducked while open. */
  previewSources() { return this.manifest ? { bgm: this.manifest.tracks, amb: this.manifest.ambience, sfx: this.manifest.sfx } : null; }
}
