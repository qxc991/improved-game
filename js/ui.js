// DOM interface for 《晴雨之间》: HUD, dialogue, activity cards, modals, journal and minimap.
import {
  CHARACTERS, TASKS, NPCS, NPC_BY_ID, STATIONS, ZONES, ZONE_BY_ID, LANE_ZONE,
  ANNOUNCEMENTS, CHANGELOG, REST_ACTIONS, getSkyDescriptor, getDayPhase, formatClock, getWeekday,
} from './content.js';
import { icon, portraitSVG } from './art.js';

const ZONE_TAGLINES = {
  home: '家 · 一盏永远为你留着的灯',
  park: '公园 · 风铃、树影和一整个下午',
  company: '公司 · 把灵感写进字里行间',
  market: '菜市场 · 带着露水的烟火气',
  supermarket: '超市 · 把喜欢的都装进篮子',
  seaside: '海边 · 把太阳送进海里',
  plaza: '小镇中心 · 花钟按自己的节奏走',
  lane: '晴雨小镇 · 慢慢走，风景不会跑',
};
const TASK_ICON_BY_ID = {
  'clock-in': 'fingerprint', document: 'document', meeting: 'meeting', 'tea-break': 'tea', 'sea-note': 'letter',
  breakfast: 'breakfast', 'veg-shopping': 'vegetable', 'milk-shopping': 'milk', 'tidy-up': 'broom', 'water-flowers': 'flower',
};
const WEATHER_TILES = [
  { id: 'clear', name: '晴天', icon: 'sun', grad: 'linear-gradient(135deg,#8ec7f2,#f4d794)' },
  { id: 'cloudy', name: '阴天', icon: 'cloud', grad: 'linear-gradient(135deg,#a9b8c9,#d5dfe8)' },
  { id: 'rain', name: '雨天', icon: 'rain', grad: 'linear-gradient(135deg,#709bc2,#a8c9df)' },
  { id: 'dawn', name: '黎明', icon: 'sunrise', grad: 'linear-gradient(135deg,#7e94c8,#ffc2a9)' },
  { id: 'sunset', name: '夕阳', icon: 'sunset', grad: 'linear-gradient(135deg,#e78e88,#ffbf8b)' },
  { id: 'dusk', name: '黄昏', icon: 'sunset', grad: 'linear-gradient(135deg,#556296,#e399a0)' },
  { id: 'night', name: '黑夜', icon: 'moon', grad: 'linear-gradient(135deg,#273b72,#6f84b4)' },
];
const SPEAKER_ID_BY_NAME = { 林知夏: 'zhixia', 苏晚晴: 'wanqing' };
const fmtDuration = (sec) => { const s = Math.max(0, Math.round(sec || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class GameUI {
  constructor(game) {
    this.game = game;
    this.audio = game.audio;
    this.$ = (id) => document.getElementById(id);
    this.el = {};
    for (const id of [
      'landing-screen', 'game-ui', 'character-cards', 'start-btn', 'start-btn-label', 'reset-save-btn', 'hero-choose-btn',
      'hud-day', 'hud-weekday', 'hud-daymark', 'hud-time', 'hud-weather', 'hud-phase', 'hud-greeting', 'hud-sky-icon', 'hud-location', 'hud-forecast', 'day-arc-dot', 'sky-detail-btn',
      'task-toggle', 'task-body', 'task-count', 'task-chevron', 'task-progress-fill', 'task-list', 'energy-fill', 'energy-text', 'energy-note', 'energy-bar', 'energy-label', 'role-avatar', 'hud-role-name', 'hud-role-title', 'role-motto', 'task-title', 'task-card', 'sky-card',
      'quick-actions', 'audio-quick-toggle', 'minimap', 'minimap-zone', 'minimap-coord', 'tracker-card', 'tracker-text',
      'zone-banner', 'zone-banner-name', 'zone-banner-sub', 'toast-root', 'float-root', 'interaction-prompt', 'interaction-text', 'interaction-key',
      'controls-hint', 'joystick-wrap', 'joystick', 'joystick-knob', 'interact-btn', 'interact-btn-text', 'interact-btn-icon', 'touch-hint',
      'dialogue-layer', 'dialogue-portrait', 'dialogue-name', 'dialogue-role', 'dialogue-text', 'dialogue-choices', 'dialogue-next', 'dialogue-next-text', 'dialogue-close',
      'activity-layer', 'activity-card', 'activity-kicker', 'activity-icon', 'activity-title', 'activity-text', 'activity-bar-fill', 'activity-confirm', 'activity-quote', 'activity-cancel',
      'summary-layer', 'summary-moon', 'summary-eyebrow', 'summary-title', 'summary-sub', 'summary-stats', 'summary-note', 'summary-next', 'summary-next-text',
      'modal-layer', 'modal-panel', 'modal-content', 'modal-close', 'loading-screen',
    ]) this.el[id.replaceAll('-', '_')] = document.getElementById(id);
    this.el.modalPanel = this.el.modal_panel = document.querySelector('.modal-panel');
    this.selectedId = 'zhixia';
    this._saves = {};
    this.modalKind = null;
    this.modalOptions = {};
    this.modalReturnFocus = null;
    this.journalTab = 'today';
    this.musicTab = 'bgm';
    this.dialogue = null;
    this.activity = null;
    this.summaryNext = null;
    this._typingTimer = null;
    this._typing = false;
    this._typeText = '';
    this._typePos = 0;
    this._zoneTimer = null;
    this._toastSeq = 0;
    this._hudCache = {};
    this._taskSig = '';
    this._selectedMinimapSig = '';
    this._minimapClock = 0;
    this._starting = false;
    this._bind();
    this.hydrateStaticIcons();
    this.setupTouchMode();
  }

  /* ------------------------------------------------------------------ */
  /*  Boot & events                                                     */
  /* ------------------------------------------------------------------ */
  hydrateStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      const size = el.getAttribute('data-icon-size');
      el.innerHTML = icon(name, size ? Number(size) : 18);
      el.removeAttribute('data-icon');
      el.classList.add('has-icon');
    });
    // icons on buttons containing [data-icon] wrappers were replaced, so refresh cached refs
    this.el.audio_quick_toggle = this.el.audio_quick_toggle || this.$('audio-quick-toggle');
  }

  setupTouchMode() {
    const touch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
    if (touch) document.body.classList.add('touch-mode');
    this.isTouch = touch;
  }

  _bind() {
    document.addEventListener('click', (e) => {
      const opener = e.target.closest('[data-open]');
      if (opener) {
        e.preventDefault();
        const kind = opener.getAttribute('data-open');
        if (this.modalKind === kind) { this.closeModal(); return; }
        this.openModal(kind);
      }
    });
    this.el.hero_choose_btn?.addEventListener('click', () => {
      const panel = document.querySelector('.choose-panel');
      panel?.scrollIntoView({ behavior: document.body.classList.contains('reduce-motion') ? 'auto' : 'smooth', block: 'center' });
      setTimeout(() => this.el.character_cards?.querySelector('.char-card[aria-checked="true"]')?.focus({ preventScroll: true }), 420);
    });
    this.el.character_cards?.addEventListener('click', (e) => {
      const card = e.target.closest('.char-card');
      if (card) this.selectCharacter(card.getAttribute('data-character'));
    });
    this.el.character_cards?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const order = ['zhixia', 'wanqing']; const i = order.indexOf(this.selectedId);
      this.selectCharacter(order[(i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length]);
      this.el.character_cards.querySelector('.char-card[aria-checked="true"]')?.focus();
    });
    this.el.start_btn?.addEventListener('click', () => {
      if (this._starting) return;
      this.audio.playSfx('ui-click');
      this.onStartCharacter?.(this.selectedId);
    });
    this.el.reset_save_btn?.addEventListener('click', () => {
      const ch = CHARACTERS[this.selectedId];
      this.openModal('confirm', {
        kicker: 'A FRESH START', title: `要从第 1 天重新开始吗？`,
        text: `这会清空${ch.name}现有的存档。今天是第 ${this._saves[this.selectedId]?.day || 1} 天，风会重新吹过晴雨小镇。`,
        confirmLabel: '嗯，重新开始', cancelLabel: '还是继续吧',
        onConfirm: () => { this.onResetCharacter?.(this.selectedId); },
      });
    });
    this.el.task_toggle?.addEventListener('click', () => this.toggleTasks());
    this.el.task_list?.addEventListener('click', (e) => {
      const btn = e.target.closest('.task-item');
      if (!btn) return;
      const id = btn.getAttribute('data-task-id');
      if (btn.classList.contains('is-done')) return;
      this.audio.playSfx('ui-click', { volume: 0.55 });
      this.onTaskFocus?.(id);
    });
    this.el.sky_detail_btn?.addEventListener('click', () => this.openModal('weather'));
    this.el.audio_quick_toggle?.addEventListener('click', () => this.openModal('music'));

    // modal plumbing
    this.el.modal_close?.addEventListener('click', () => this.closeModal());
    this.el.modal_layer?.addEventListener('click', (e) => { if (e.target.closest('[data-close-modal]')) this.closeModal(); });
    this.el.modal_content?.addEventListener('click', (e) => this._onModalClick(e));
    this.el.modal_content?.addEventListener('input', (e) => this._onModalInput(e));
    this.el.modal_content?.addEventListener('change', (e) => this._onModalChange(e));
    this.el.modal_content?.addEventListener('play', (e) => {
      if (e.target && e.target.tagName === 'AUDIO') {
        this.el.modal_content.querySelectorAll('audio').forEach((a) => { if (a !== e.target) a.pause(); });
      }
    }, true);

    // dialogue
    this.el.dialogue_next?.addEventListener('click', () => this.advanceDialogue());
    this.el.dialogue_close?.addEventListener('click', () => this.closeDialogue());
    this.el.dialogue_text?.addEventListener('click', () => this.advanceDialogue());
    this.el.dialogue_choices?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-choice-index]');
      if (btn) this.chooseDialogueIndex(Number(btn.getAttribute('data-choice-index')));
    });

    // activity
    this.el.activity_cancel?.addEventListener('click', () => this.cancelActivity());
    this.el.activity_confirm?.addEventListener('click', () => this._confirmActivity());

    // summary
    this.el.summary_next?.addEventListener('click', () => {
      const n = this.summaryNext; this.summaryNext = null;
      this.el.summary_layer.classList.add('hidden'); this.el.summary_layer.setAttribute('aria-hidden', 'true');
      this.audio.playSfx('ui-click');
      n?.();
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Landing screen                                                    */
  /* ------------------------------------------------------------------ */
  enterLanding({ saves = {}, lastCharacter = 'zhixia' } = {}) {
    this.closeAllOverlays();
    this._saves = saves || {};
    if (this.audio) { this.audio.stop(); this.audio.setDucked(false); }
    this.el.game_ui.classList.add('hidden'); this.el.game_ui.setAttribute('aria-hidden', 'true');
    this.el.landing_screen.classList.remove('hidden');
    this.el.landing_screen.scrollTop = 0;
    this.hydrateStaticIcons();
    this.renderCharacterCards(lastCharacter);
  }

  renderCharacterCards(preferred) {
    const ids = ['zhixia', 'wanqing'];
    const valid = ids.includes(preferred) ? preferred : (ids.includes(this.selectedId) ? this.selectedId : 'zhixia');
    this.el.character_cards.innerHTML = ids.map((id) => {
      const ch = CHARACTERS[id]; const save = this._saves[id];
      return `<button type="button" class="char-card" role="radio" aria-checked="${id === valid}" aria-label="${ch.name}，${ch.role}${save ? '，有存档' : ''}" data-character="${id}">
        <div class="char-portrait">${portraitSVG(id)}
          <span class="char-role-badge">${ch.role}</span>
          <span class="char-check">${icon('check', 14)}</span>
          ${save ? `<span class="char-save-badge">存档 · 第 ${Number(save.day) || 1} 天</span>` : ''}
        </div>
        <div class="char-body">
          <div class="char-name-row"><strong class="char-name">${ch.name}</strong><span class="char-en">${ch.english}</span></div>
          <p class="char-tagline">${ch.tagline}</p>
          <div class="char-traits">${ch.traits.map((t) => `<span>${t}</span>`).join('')}</div>
          <p class="char-quote">${ch.quote}</p>
        </div>
      </button>`;
    }).join('');
    this.selectedId = valid;
    this._refreshStartButton();
  }

  _refreshStartButton() {
    const ch = CHARACTERS[this.selectedId]; const save = this._saves[this.selectedId];
    if (this.el.start_btn_label) this.el.start_btn_label.textContent = save ? `继续${ch.name}的第 ${Number(save.day) || 1} 天` : `以${ch.name}的身份，开始今天`;
    this.el.reset_save_btn?.classList.toggle('hidden', !save);
    this.el.character_cards?.querySelectorAll('.char-card').forEach((card) => {
      const on = card.getAttribute('data-character') === this.selectedId;
      card.setAttribute('aria-checked', String(on));
    });
    this.onCharacterSelected?.(this.selectedId);
  }

  selectCharacter(id) {
    if (!CHARACTERS[id] || id === this.selectedId) return;
    this.selectedId = id; this._refreshStartButton();
    this.audio.playSfx('ui-click', { volume: 0.5 });
  }

  setStartBusy(busy) {
    this._starting = !!busy;
    this.el.start_btn?.toggleAttribute('disabled', !!busy);
    this.el.reset_save_btn?.toggleAttribute('disabled', !!busy);
  }
  refreshLandingSaves(saves) { this._saves = saves || this._saves; this.renderCharacterCards(this.selectedId); }

  enterGame() {
    this.el.landing_screen.classList.add('hidden');
    this.el.game_ui.classList.remove('hidden'); this.el.game_ui.setAttribute('aria-hidden', 'false');
    this._hudCache = {}; this._taskSig = '';
    this.updateHUD(true);
  }

  /* ------------------------------------------------------------------ */
  /*  HUD                                                               */
  /* ------------------------------------------------------------------ */
  _setText(el, value) { if (el && el.textContent !== String(value)) el.textContent = String(value); }

  updateHUD(force = false) {
    const g = this.game; const s = g?.state; if (!s) return;
    const ch = CHARACTERS[s.characterId]; const descriptor = getSkyDescriptor(s.hours, s.weather);
    const phase = getDayPhase(s.hours); const zone = g.getCurrentZone();
    const minutes = Math.max(0, Math.round(s.weatherRemaining ?? 0));
    this._setText(this.el.hud_day, `第 ${s.day} 天`);
    this._setText(this.el.hud_weekday, getWeekday(s.day));
    this._setText(this.el.hud_daymark, String(s.day).padStart(2, '0'));
    this._setText(this.el.hud_time, formatClock(s.hours));
    this._setText(this.el.hud_weather, descriptor.title);
    this._setText(this.el.hud_phase, descriptor.phaseName);
    const greeting = s.weather === 'rain' ? (descriptor.phaseId === 'night' || descriptor.phaseId === 'dusk' ? '雨声把夜色洗得很轻。' : '听，雨在给小镇弹琴。') : s.weather === 'cloudy' ? '云层软软的，像一块没睡醒的棉花糖。' : phase.greeting + '，适合慢慢走。';
    this._setText(this.el.hud_greeting, greeting);
    const meta = { clear: '#f5cb7c', cloudy: '#b1becc', rain: '#86abc7' }[s.weather] || '#f5cb7c';
    const skyClass = s.weather === 'rain' ? 'is-rain' : s.weather === 'cloudy' ? 'is-cloud' : descriptor.phaseId === 'night' || descriptor.phaseId === 'dusk' ? 'is-night' : descriptor.phaseId === 'sunrise' ? 'is-sunrise' : descriptor.phaseId === 'sunset' ? 'is-sunset' : '';
    if (this._hudCache.skyIcon !== descriptor.icon || force) {
      this.el.hud_sky_icon.innerHTML = icon(descriptor.icon, 36); this._hudCache.skyIcon = descriptor.icon;
    }
    this.el.hud_sky_icon.className = `sky-icon ${skyClass}`;
    this.el.sky_card.style.setProperty('--sky-accent', `${meta}88`);
    this.el.day_arc_dot.style.left = `${Math.max(5, Math.min(95, (s.hours / 24) * 100))}%`;
    const loc = `${zone.name} · ${zone.kind}`;
    if (this._hudCache.location !== loc || force) {
      this.el.hud_location.innerHTML = `${icon('pin', 12)}${esc(zone.name)} <span class="loc-kind">· ${esc(zone.kind)}</span>`;
      this._hudCache.location = loc;
    }
    const forecast = s.weather === 'rain' ? `雨势渐歇 · 约 ${minutes} 分钟后` : `下一场天气 · 约 ${minutes} 分钟后`;
    this._setText(this.el.hud_forecast, forecast);
    this.el.sky_detail_btn.setAttribute('aria-label', `${descriptor.title}，${formatClock(s.hours)}，查看天空气象`);
    // role
    if (this._hudCache.charId !== s.characterId || force) {
      this._hudCache.charId = s.characterId;
      this.el.role_avatar.innerHTML = portraitSVG(s.characterId, { bg: true });
      this._setText(this.el.hud_role_name, ch.name); this._setText(this.el.hud_role_title, ch.role);
      this.el.role_motto.textContent = s.characterId === 'zhixia' ? '慢慢来，也很好。' : '今天也要热气腾腾！';
      this._setText(this.el.energy_label, s.characterId === 'zhixia' ? '精神' : '元气');
      this._setText(this.el.task_title, '今日待办');
    }
    const syncKey = `${s.characterId}|${s.day}|${Object.keys(s.tasks || {}).filter((k) => s.tasks[k]).join(',')}`;
    if (syncKey !== this._taskSig || force) { this._taskSig = syncKey; this.renderTasks(); }
    // energy
    const ratio = Math.max(0, Math.min(1, s.energy / ch.energyMax)); const pct = Math.round(ratio * 100);
    this.el.energy_fill.style.width = `${pct}%`;
    this.el.energy_bar.setAttribute('aria-valuenow', String(pct));
    this._setText(this.el.energy_text, `${pct}%`);
    const energyState = g.getEnergyState?.() || { note: '' };
    this._setText(this.el.energy_note, energyState.note || '');
    this.el.energy_fill.style.filter = ratio < 0.3 ? 'saturate(.75)' : 'none';
    // task count and focused state
    const tasks = TASKS[s.characterId]; const done = tasks.filter((t) => s.tasks?.[t.id]).length;
    this._setText(this.el.task_count, `${done} / ${tasks.length}`);
    this.el.task_progress_fill.style.width = `${(done / tasks.length) * 100}%`;
    const active = g.getActiveTask?.();
    this.el.task_list?.querySelectorAll('.task-item').forEach((btn) => {
      btn.classList.toggle('is-focused', !!active && btn.getAttribute('data-task-id') === active.id);
    });
    if (active) { this._setText(this.el.tracker_text, active.short || active.title); this.el.tracker_card.classList.remove('is-done'); }
    else { this._setText(this.el.tracker_text, '今日圆满，好好休息'); this.el.tracker_card.classList.add('is-done'); }
    this.el.tracker_text.closest('.tracker-card')?.setAttribute('aria-label', active ? `现在去做：${active.title}` : '今日待办全部完成');
    this._syncAudioQuickIcon();
  }

  renderTasks() {
    const g = this.game; const s = g?.state; if (!s) return;
    const tasks = TASKS[s.characterId];
    this.el.task_list.innerHTML = tasks.map((t) => {
      const done = !!s.tasks?.[t.id];
      return `<li><button type="button" class="task-item ${done ? 'is-done' : ''}" data-task-id="${t.id}" ${done ? 'aria-disabled="true"' : ''}>
        <span class="task-dot">${icon('check', 12)}</span>
        <span class="task-texts"><span class="task-name">${esc(t.title)}</span><span class="task-hint">${done ? '已经完成 · 做得很好' : esc(t.hint)}</span></span>
        <span class="task-arrow">${icon('chevron-right', 14)}</span>
      </button></li>`;
    }).join('');
    const active = g.getActiveTask?.();
    if (active) this.el.task_list.querySelectorAll('.task-item').forEach((b) => b.classList.toggle('is-focused', b.getAttribute('data-task-id') === active.id));
  }

  toggleTasks(force) {
    const collapsed = force !== undefined ? force : !this.el.task_card.classList.contains('collapsed');
    this.el.task_card.classList.toggle('collapsed', collapsed);
    this.el.task_toggle.setAttribute('aria-expanded', String(!collapsed));
    this.audio.playSfx('ui-click', { volume: 0.4 });
  }

  _syncAudioQuickIcon() {
    const muted = !!this.audio?.muted; if (this._hudCache.muted === muted) return; this._hudCache.muted = muted;
    this.el.audio_quick_toggle.innerHTML = `${icon(muted ? 'mute' : 'volume', 19)}<span>${muted ? '静音' : '声音'}</span>`;
    this.el.audio_quick_toggle.setAttribute('aria-label', muted ? '声音已静音，打开原声带' : '打开原声带');
  }

  setInteractionPrompt(prompt) {
    const p = prompt || null;
    if (!p) {
      if (!this._promptHidden) {
        this.el.interaction_prompt.setAttribute('hidden', ''); this._promptHidden = true;
        this.el.interact_btn.classList.remove('is-active'); this.el.interact_btn.classList.add('is-idle');
        this.el.interact_btn_text.textContent = '互动'; this.el.interact_btn.setAttribute('aria-label', '互动');
        this.el.interact_btn_icon.innerHTML = icon('sparkle', 25);
      }
      return;
    }
    const key = `${p.kind}|${p.id}|${p.verb}|${p.label}`;
    if (this._promptKey !== key) {
      this._promptKey = key;
      let html;
      if (p.kind === 'npc' || p.kind === 'companion') {
        html = `<span class="prompt-verb">${esc(p.verb || '聊聊天')}</span><em>· ${esc(p.label)}</em>`;
      } else if (p.kind === 'task') html = `<span class="prompt-verb">${esc(p.verb || '互动')}</span><em>· ${esc(p.label)}</em>`;
      else html = `<span class="prompt-verb">${esc(p.verb || '看看')}</span><em>· ${esc(p.label)}</em>`;
      this.el.interaction_text.innerHTML = html;
      this.el.interaction_key.textContent = 'E';
      const btnText = p.btnText || p.verb || '互动';
      this.el.interact_btn_text.textContent = btnText;
      this.el.interact_btn.setAttribute('aria-label', `${p.verb || '互动'}：${p.label}`);
      this.el.interact_btn_icon.innerHTML = icon(p.icon || 'sparkle', 25);
    }
    if (this._promptHidden) { this.el.interaction_prompt.removeAttribute('hidden'); this._promptHidden = false; }
    this.el.interact_btn.classList.add('is-active'); this.el.interact_btn.classList.remove('is-idle');
  }

  /* ------------------------------------------------------------------ */
  /*  Toasts, floating feelings, zone banner                            */
  /* ------------------------------------------------------------------ */
  toast(title, sub = '', { tone = 'default', iconName = 'sparkle', duration = 3600 } = {}) {
    const node = document.createElement('div'); node.className = `toast tone-${tone}`;
    node.innerHTML = `<span class="toast-icon">${icon(iconName, 15)}</span><div class="toast-main"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>`;
    this.el.toast_root.appendChild(node);
    while (this.el.toast_root.children.length > 3) this.el.toast_root.firstElementChild.remove();
    const id = ++this._toastSeq;
    setTimeout(() => {
      if (!node.isConnected) return;
      node.classList.add('is-leaving'); setTimeout(() => node.remove(), 380);
    }, duration);
    return id;
  }

  clearToasts() { this.el.toast_root.innerHTML = ''; }

  floatReaction(text, { tone = 'default', x = null, y = null } = {}) {
    const n = document.createElement('div'); n.className = `float-label tone-${tone}`;
    n.innerHTML = `${icon(tone === 'energy' ? 'sparkle' : tone === 'tired' ? 'moon' : 'heart', 13)}<span>${esc(text)}</span>`;
    const left = x ?? (43 + Math.random() * 14); const top = y ?? (45 + Math.random() * 7);
    n.style.left = `${left}%`; n.style.top = `${top}%`;
    this.el.float_root.appendChild(n); setTimeout(() => n.remove(), 2100);
  }

  showZoneBanner(zone) {
    if (!zone) return;
    clearTimeout(this._zoneTimer);
    this.el.zone_banner_name.textContent = zone.name;
    this.el.zone_banner_sub.textContent = ZONE_TAGLINES[zone.id] || `${zone.kind} · 晴雨小镇`;
    this.el.zone_banner.classList.add('is-visible');
    this._zoneTimer = setTimeout(() => this.el.zone_banner.classList.remove('is-visible'), 3600);
  }
  hideZoneBanner() { clearTimeout(this._zoneTimer); this.el.zone_banner.classList.remove('is-visible'); }

  /* ------------------------------------------------------------------ */
  /*  Dialogue                                                          */
  /* ------------------------------------------------------------------ */
  resolveSpeaker(who, explicitId = null) {
    const state = this.game?.state; const currentId = state?.characterId || 'zhixia';
    let id = explicitId;
    if (!id) {
      if (who === '你') id = currentId;
      else if (SPEAKER_ID_BY_NAME[who]) id = SPEAKER_ID_BY_NAME[who];
      else { const n = NPCS.find((x) => x.name === who); id = n ? n.id : null; }
    }
    if (!id) id = currentId;
    if (CHARACTERS[id]) return { id, name: CHARACTERS[id].name, role: CHARACTERS[id].roleLong };
    const npc = NPC_BY_ID[id]; if (npc) return { id, name: npc.name, role: npc.role };
    return { id: currentId, name: CHARACTERS[currentId].name, role: CHARACTERS[currentId].roleLong };
  }

  openDialogue({ lines, choices = [], onChoice = null, onDone = null, initialSpeaker = null } = {}) {
    if (!lines || !lines.length) return;
    this.closeDialogue(false, true);
    this.dialogue = { lines, choices: choices || [], onChoice, onDone, index: 0, choicesShown: false, busy: false, resolvedByChoice: false, lineDone: false };
    this.el.dialogue_layer.classList.remove('hidden'); this.el.dialogue_layer.setAttribute('aria-hidden', 'false');
    this.el.dialogue_choices.innerHTML = ''; this.el.dialogue_next.classList.remove('hidden');
    this._renderDialogueLine(initialSpeaker);
  }

  _renderDialogueLine(explicitSpeaker = null) {
    const d = this.dialogue; if (!d) return;
    const line = d.lines[d.index]; const sp = this.resolveSpeaker(line.who, line.speakerId || explicitSpeaker);
    this.el.dialogue_portrait.innerHTML = portraitSVG(sp.id, { bg: true });
    this.el.dialogue_portrait.dataset.speaker = sp.id;
    this.el.dialogue_name.textContent = sp.name; this.el.dialogue_role.textContent = sp.role;
    this.el.dialogue_choices.innerHTML = ''; d.choicesShown = false; d.lineDone = false;
    this.el.dialogue_next.classList.remove('hidden');
    this.el.dialogue_next_text.textContent = '继续';
    this.el.dialogue_text.classList.remove('is-complete');
    this._typeText = line.text || ''; this._typePos = 0; this._typing = true;
    this.el.dialogue_text.textContent = '';
    this.audio.playSfx('talk', { volume: 0.55 });
    clearInterval(this._typingTimer);
    if (document.body.classList.contains('reduce-motion')) { this._finishDialogueTyping(); return; }
    const chars = Array.from(this._typeText);
    this._typingTimer = setInterval(() => {
      if (!this.dialogue || !this._typing) { clearInterval(this._typingTimer); return; }
      this._typePos = Math.min(chars.length, this._typePos + 2);
      this.el.dialogue_text.textContent = chars.slice(0, this._typePos).join('');
      if (this._typePos >= chars.length) this._finishDialogueTyping();
    }, 28);
  }

  _finishDialogueTyping() {
    clearInterval(this._typingTimer); this._typingTimer = null; this._typing = false;
    if (!this.dialogue) return;
    this.el.dialogue_text.textContent = this._typeText; this.el.dialogue_text.classList.add('is-complete');
    this.dialogue.lineDone = true;
    const d = this.dialogue; const isLast = d.index >= d.lines.length - 1;
    if (isLast && d.choices.length) this._showDialogueChoices();
    else this.el.dialogue_next_text.textContent = isLast ? '收好这段话' : '继续';
  }

  _showDialogueChoices() {
    const d = this.dialogue; if (!d) return; d.choicesShown = true;
    this.el.dialogue_next.classList.add('hidden');
    this.el.dialogue_choices.innerHTML = d.choices.map((c, i) => `<button type="button" class="choice-btn" data-choice-index="${i}">${esc(c.label)}</button>`).join('');
    if (this.isTouch) this.el.dialogue_choices.querySelector('.choice-btn')?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }

  advanceDialogue() {
    const d = this.dialogue; if (!d || d.choicesShown || d.busy) return;
    if (this._typing) { this._finishDialogueTyping(); return; }
    if (!d.lineDone) { this._finishDialogueTyping(); return; }
    if (d.index < d.lines.length - 1) { d.index++; this._renderDialogueLine(); }
    else this.closeDialogue(!d.resolvedByChoice);
  }

  async chooseDialogueIndex(index) {
    const d = this.dialogue; if (!d || !d.choicesShown || d.busy) return;
    const choice = d.choices[index]; if (!choice) return;
    d.busy = true; this.el.dialogue_choices.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    this.audio.playSfx('ui-click', { volume: 0.55 });
    let reply = null;
    try { reply = await d.onChoice?.(choice, index); } catch (err) { console.warn('[dialogue] choice failed', err); }
    if (!this.dialogue) return;
    if (reply) {
      const r = typeof reply === 'string' ? { who: '旁白', text: reply } : reply;
      d.lines = [{ who: r.who || '旁白', text: r.text, speakerId: r.speakerId }]; d.choices = []; d.index = 0; d.choicesShown = false; d.resolvedByChoice = true; d.busy = false;
      this.el.dialogue_choices.innerHTML = '';
      this._renderDialogueLine(r.speakerId || null);
    } else {
      d.busy = false;
      this.closeDialogue(false, true);
    }
  }

  closeDialogue(callDone = true, silent = false) {
    const d = this.dialogue; if (!d) { return; }
    clearInterval(this._typingTimer); this._typingTimer = null; this._typing = false;
    this.dialogue = null;
    this.el.dialogue_layer.classList.add('hidden'); this.el.dialogue_layer.setAttribute('aria-hidden', 'true');
    this.el.dialogue_choices.innerHTML = '';
    if (callDone && !d.resolvedByChoice) { try { d.onDone?.(); } catch (err) { console.warn(err); } }
    if (!silent) this.audio?.playSfx('ui-click', { volume: 0.35 });
  }

  /* ------------------------------------------------------------------ */
  /*  Activity                                                          */
  /* ------------------------------------------------------------------ */
  openActivity(card, { onComplete = null, onCancel = null, iconName = 'sparkle' } = {}) {
    this.closeActivity(true);
    this.activity = { ...card, duration: card.duration ?? 1500, onComplete, onCancel, running: false, timer: null };
    this.el.activity_kicker.textContent = card.kicker || '晴雨小镇 · 日常';
    this.el.activity_icon.innerHTML = icon(card.icon || iconName, 36);
    this.el.activity_title.textContent = card.title || '一件小事';
    this.el.activity_text.textContent = card.activity || '';
    this.el.activity_quote.textContent = card.quote || '';
    this.el.activity_confirm.textContent = card.action || '开始';
    this.el.activity_confirm.disabled = false;
    this.el.activity_quote.style.visibility = card.quote ? 'visible' : 'hidden';
    this.el.activity_card.classList.remove('is-running');
    this.el.activity_bar_fill.style.transition = 'none'; this.el.activity_bar_fill.style.width = '0%';
    this.el.activity_layer.classList.remove('hidden'); this.el.activity_layer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => this.el.activity_confirm.focus({ preventScroll: true }));
  }

  _confirmActivity() {
    const d = this.activity; if (!d || d.running) return;
    this.audio.playSfx('ui-click', { volume: 0.55 });
    if (!d.duration) { const cb = d.onComplete; this.closeActivity(true); cb?.(); return; }
    d.running = true; this.el.activity_card.classList.add('is-running'); this.el.activity_confirm.disabled = true;
    const txt = this.el.activity_confirm.textContent; this.el.activity_confirm.dataset.label = txt; this.el.activity_confirm.textContent = '正在认真完成…';
    const bar = this.el.activity_bar_fill; bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth;
    bar.style.transition = `width ${d.duration}ms cubic-bezier(.25,.65,.35,1)`; bar.style.width = '100%';
    d.timer = setTimeout(() => {
      if (!this.activity) return; const cb = this.activity.onComplete;
      this.closeActivity(true); cb?.();
    }, d.duration + 60);
  }

  cancelActivity() {
    if (!this.activity || this.activity.running) return;
    const cb = this.activity.onCancel; this.closeActivity(true); cb?.();
  }

  closeActivity(silent = false) {
    const d = this.activity; if (d?.timer) clearTimeout(d.timer);
    this.activity = null;
    this.el.activity_layer.classList.add('hidden'); this.el.activity_layer.setAttribute('aria-hidden', 'true');
    this.el.activity_card.classList.remove('is-running');
    if (d && this.el.activity_confirm?.dataset?.label) this.el.activity_confirm.textContent = this.el.activity_confirm.dataset.label;
    if (!silent) this.audio?.playSfx('ui-click', { volume: 0.35 });
  }

  /* ------------------------------------------------------------------ */
  /*  Day summary                                                       */
  /* ------------------------------------------------------------------ */
  showSummary(data, onNext) {
    this.summaryNext = onNext;
    this.el.summary_moon.innerHTML = icon('moon', 41);
    this.el.summary_eyebrow.textContent = `GOOD NIGHT, DAY ${String(data.day).padStart(2, '0')}`;
    this.el.summary_title.textContent = data.title || '今天也被你好好度过了。';
    this.el.summary_sub.textContent = data.sub || '';
    this.el.summary_stats.innerHTML = (data.stats || []).map((s) => `<div class="summary-stat"><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join('');
    this.el.summary_note.textContent = data.note || '';
    this.el.summary_next_text.textContent = data.button || '翻开新的一天';
    this.el.summary_layer.classList.remove('hidden'); this.el.summary_layer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => this.el.summary_next.focus({ preventScroll: true }));
  }

  hideSummary() { this.el.summary_layer.classList.add('hidden'); this.el.summary_layer.setAttribute('aria-hidden', 'true'); this.summaryNext = null; }

  /* ------------------------------------------------------------------ */
  /*  Modals                                                            */
  /* ------------------------------------------------------------------ */
  openModal(kind, options = {}) {
    if (!kind) return;
    if (this.modalKind && this.modalKind !== 'confirm') this.modalReturnFocus = this.modalReturnFocus || document.activeElement;
    else if (!this.modalKind) this.modalReturnFocus = document.activeElement;
    if (this.modalKind === 'music' && kind !== 'music') this.pausePreviews();
    if (this.modalKind === 'confirm' && kind === 'confirm') { /* stack is not used; just replace */ }
    this.modalKind = kind; this.modalOptions = options || {};
    if (kind === 'journal') this.journalTab = options.tab || this.journalTab || 'today';
    if (kind === 'music') this.musicTab = options.tab || this.musicTab || 'bgm';
    const duck = kind === 'music';
    this.audio?.setDucked(duck);
    this.el.modal_panel.classList.toggle('narrow', ['confirm', 'weather'].includes(kind));
    this.el.modal_layer.classList.remove('hidden'); this.el.modal_layer.setAttribute('aria-hidden', 'false');
    this.renderModal();
    requestAnimationFrame(() => this.el.modal_panel.focus({ preventScroll: true }));
    if (kind !== 'confirm') this.audio?.playSfx('ui-open', { volume: 0.6 });
  }

  closeModal() {
    if (!this.modalKind) return;
    this.pausePreviews();
    this.el.modal_layer.classList.add('hidden'); this.el.modal_layer.setAttribute('aria-hidden', 'true');
    this.el.modal_content.innerHTML = '';
    this.audio?.setDucked(false);
    const prevKind = this.modalKind;
    this.modalKind = null; this.modalOptions = {};
    const back = this.modalReturnFocus; this.modalReturnFocus = null;
    if (back && typeof back.focus === 'function' && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch {} }
    if (prevKind !== 'confirm') this.audio?.playSfx('ui-click', { volume: 0.35 });
  }

  pausePreviews() {
    this.el.modal_content?.querySelectorAll('audio').forEach((a) => { try { a.pause(); } catch {} });
  }

  closeAllOverlays() {
    this.pausePreviews();
    if (this.modalKind) {
      this.el.modal_layer.classList.add('hidden'); this.el.modal_layer.setAttribute('aria-hidden', 'true'); this.el.modal_content.innerHTML = '';
      this.modalKind = null; this.modalOptions = {}; this.modalReturnFocus = null; this.audio?.setDucked(false);
    }
    if (this.dialogue) this.closeDialogue(false, true);
    if (this.activity) this.closeActivity(true);
    this.hideSummary();
    this.clearToasts();
    this.hideZoneBanner();
  }

  _onModalClick(e) {
    const cam = e.target.closest('[data-cam]');
    if (cam) { this.game?.setViewMode?.(cam.getAttribute('data-cam')); this.renderModal(); return; }
    const jtab = e.target.closest('[data-journal-tab]');
    if (jtab) { this.journalTab = jtab.getAttribute('data-journal-tab'); this.renderModal(); return; }
    const mtab = e.target.closest('[data-music-tab]');
    if (mtab) { this.pausePreviews(); this.musicTab = mtab.getAttribute('data-music-tab'); this.renderModal(); return; }
    if (e.target.closest('[data-weather-wait]')) { this.closeModal(); this.game?.skipMinutes?.(15); return; }
    if (e.target.closest('[data-confirm-cancel]')) { this.closeModal(); return; }
    const ok = e.target.closest('[data-confirm-ok]');
    if (ok) { const cb = this.modalOptions?.onConfirm; this.closeModal(); cb?.(); return; }
    const action = e.target.closest('[data-settings-action]');
    if (action) {
      const which = action.getAttribute('data-settings-action');
      if (which === 'music') { this.openModal('music'); }
      else if (which === 'menu') { this.closeModal(); this.game?.returnToMenu?.(); }
      else if (which === 'restart') {
        this.openModal('confirm', { kicker: 'A FRESH START', title: '从第 1 天重新开始吗？', text: '今天的五件小事、天气和心动瞬间都会重来。她会在同一个清晨，再次推开晴雨小筑的门。', confirmLabel: '重新开始今天', onConfirm: () => this.game?.restartCurrentCharacter?.() });
      }
      return;
    }
    const jump = e.target.closest('[data-modal-jump]');
    if (jump) {
      const target = jump.getAttribute('data-modal-jump');
      if (target === 'music') { this.openModal('music'); }
    }
  }

  _onModalInput(e) {
    const input = e.target;
    if (input && input.matches('input[data-volume]')) {
      const key = input.getAttribute('data-volume'); const val = Number(input.value) / 100;
      if (this.game?.setVolume) this.game.setVolume(key, val);
      else this.audio?.setVolume(key, val);
      input.style.setProperty('--val', `${input.value}%`);
      const out = input.closest('.setting-row')?.querySelector('output'); if (out) out.textContent = `${input.value}%`;
    }
  }

  _onModalChange(e) {
    const input = e.target;
    if (input && input.matches('input[data-setting]')) {
      const key = input.getAttribute('data-setting');
      this.game?.setSetting?.(key, input.checked);
    }
  }

  renderModal() {
    if (!this.modalKind) return;
    if (this.modalKind === 'confirm') {
      const o = this.modalOptions || {};
      this.el.modal_content.innerHTML = `<div class="modal-kicker">${esc(o.kicker || 'A LITTLE QUESTION')}</div><h2 id="modal-title" class="modal-title">${esc(o.title || '要这样做吗？')}</h2><p class="modal-lead">${esc(o.text || '')}</p><div class="settings-actions" style="margin-top:20px;"><button type="button" class="btn btn-primary" data-confirm-ok>${esc(o.confirmLabel || '确定')}</button><button type="button" class="btn btn-soft" data-confirm-cancel>${esc(o.cancelLabel || '再想想')}</button></div>`;
      this.el.modal_content.scrollTop = 0;
      return;
    }
    const html = { journal: () => this._journalHTML(), announcements: () => this._announcementsHTML(), updates: () => this._updatesHTML(), settings: () => this._settingsHTML(), weather: () => this._weatherHTML(), music: () => this._musicHTML(), confirm: () => '' }[this.modalKind]?.() || '';
    this.el.modal_content.innerHTML = html;
    this.el.modal_content.scrollTop = 0;
  }

  _announcementsHTML() {
    return `<div class="modal-kicker">TOWN NOTICEBOARD · 小镇公告栏</div><h2 id="modal-title" class="modal-title">见字如面，欢迎回家。</h2><p class="modal-lead">晴雨小镇的公告、小贴士和每一个值得记住的日子，都贴在这里。</p>
      ${ANNOUNCEMENTS.map((a) => `<article class="announcement-card tone-${a.tone}"><div class="announcement-top"><span class="announcement-tag">${esc(a.tag)}</span><span class="announcement-date">${esc(a.date)}</span></div><h3 class="announcement-title">${esc(a.title)}</h3><p class="announcement-lead">${esc(a.lead)}</p><div class="announcement-body">${a.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div><p class="announcement-sign">${esc(a.signature)}</p></article>`).join('')}`;
  }

  _updatesHTML() {
    return `<div class="modal-kicker">CHANGELOG · 更新日志</div><h2 id="modal-title" class="modal-title">晴雨小镇，又长出了新的风景。</h2><p class="modal-lead">每一次更新，都是给这里添一盏灯、一株花，或者一句想对你说的话。</p>
      ${CHANGELOG.map((c) => `<article class="changelog-entry"><div class="changelog-head"><span class="version-badge">v${esc(c.version)}</span><div><h3>${esc(c.name)}</h3><span class="changelog-date">${esc(c.date)} · ${esc(c.tag)}</span></div></div><p class="changelog-summary">${esc(c.summary)}</p>${c.groups.map((grp) => `<div class="changelog-group"><h4>${esc(grp.label)}</h4><ul>${grp.items.map((it) => `<li>${esc(it)}</li>`).join('')}</ul></div>`).join('')}</article>`).join('')}`;
  }

  _journalHTML() {
    const model = this.game?.getJournalModel?.();
    if (!model) return `<div class="modal-kicker">TODAY'S JOURNAL</div><h2 id="modal-title" class="modal-title">今日手账</h2><p class="modal-lead">开始新的一天后，这里会写下你的五件小事。</p>`;
    const { state, character, tasks, doneCount, total, memories, bond, companion, companionBond, npcs } = model;
    const tabs = [['today', '今日'], ['memories', '心动瞬间'], ['people', '牵挂的人']];
    const tabsHTML = `<div class="journal-tabs" role="tablist" aria-label="手账分类">${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${this.journalTab === id}" class="journal-tab ${this.journalTab === id ? 'is-active' : ''}" data-journal-tab="${id}">${label}${id === 'memories' && memories.length ? ` · ${memories.length}` : ''}</button>`).join('')}</div>`;
    let panel = '';
    if (this.journalTab === 'today') {
      panel = `<div class="journal-overview">
          <div class="journal-stat accent"><span>今日待办</span><strong>${doneCount} / ${total}</strong><small>${doneCount === total ? '今天的事都做好啦' : '慢慢来，一件一件来'}</small></div>
          <div class="journal-stat"><span>第几天</span><strong>${state.day}</strong><small>${getWeekday(state.day)} · ${character.role}</small></div>
          <div class="journal-stat"><span>此刻精神</span><strong>${Math.round((state.energy / character.energyMax) * 100)}%</strong><small>${character.id === 'zhixia' ? '记得歇一歇' : '元气进行时'}</small></div>
          <div class="journal-stat"><span>天气</span><strong style="font-family:var(--font-cn);font-size:18px;letter-spacing:.04em;">${getSkyDescriptor(state.hours, state.weather).title}</strong><small>${formatClock(state.hours)} · ${getSkyDescriptor(state.hours, state.weather).phaseName}</small></div>
        </div>
        <div class="modal-section-title"><span>今天的五件小事</span><small>${state.characterId === 'zhixia' ? '认真生活，也认真休息' : '把日子过得热气腾腾'}</small></div>
        <div class="journal-task-list">${tasks.map((t) => `<div class="journal-task ${state.tasks?.[t.id] ? 'is-done' : ''}"><span class="jdot">${icon('check', 12)}</span><div><strong>${esc(t.title)}</strong><small>${esc(t.hint)}</small></div><span class="jtag">${state.tasks?.[t.id] ? '已完成' : '待完成'}</span></div>`).join('')}</div>
        <div class="modal-section-title"><span>今日一句</span></div>
        <div class="memory-card"><div class="memory-meta"><span class="heart-dot">${icon('heart', 13)}</span><span>${esc(character.name)}的手账 · 第 ${state.day} 天</span></div><p style="margin-top:2px;">${esc(character.quote)}</p></div>`;
    } else if (this.journalTab === 'memories') {
      if (!memories.length) panel = `<div class="journal-empty">${icon('heart', 33)}<div>心动的瞬间还在路上。<br>去和晚晴、知夏说说话，或者到镇上和邻居们打个招呼吧。</div></div>`;
      else panel = memories.map((m) => `<article class="memory-card"><div class="memory-meta"><span class="heart-dot">${icon('heart', 13)}</span><span>第 ${m.day} 天 · ${esc(m.zone || '晴雨小镇')}</span></div><h4>${esc(m.title)}</h4><p>${esc(m.text)}</p></article>`).join('');
    } else {
      const hearts = Array.from({ length: 6 }, (_, i) => icon('heart-filled', 15, `heart-mark ${i < (model.bondHearts ?? 0) ? '' : 'is-off'}`)).join('');
      panel = `<div class="people-bond"><span class="people-avatar">${portraitSVG(companion.id, { bg: true })}</span><div class="bond-info"><strong>${esc(companion.name)}</strong><small>${esc(companion.roleLong || companion.role)} · ${esc(model.relationLabel)}</small><div class="bond-hearts" aria-label="默契 ${bond}">${hearts}</div></div><span class="people-npc" style="padding:0;background:none;border:none;margin:0;"><span class="npc-seen">默契 ${bond}</span></span></div>
        <div class="modal-section-title"><span>小镇上的邻居</span><small>${npcs.filter((n) => n.talkedToday).length} / ${npcs.length} 今天聊过</small></div>
        ${npcs.map((n) => `<div class="people-npc"><span class="npc-dot">${esc(n.name.slice(-1))}</span><div><strong>${esc(n.name)}</strong><small>${esc(n.role)} · ${esc(n.zoneName)}</small></div><span class="npc-seen ${n.talkedToday ? '' : 'is-new'}">${n.talkedToday ? '今天聊过' : '还没遇见'}</span></div>`).join('')}`;
    }
    return `<div class="modal-kicker">${esc(character.name)}的手账 · DAY ${String(state.day).padStart(2, '0')}</div><h2 id="modal-title" class="modal-title">把今天，轻轻收好。</h2><p class="modal-lead">天气、待办和心里的小事，都在这一页里。</p>${tabsHTML}<div class="journal-panel" role="tabpanel">${panel}</div>`;
  }

  _settingsHTML() {
    const settings = this.game?.getSettings?.() || { master: 0.84, music: 0.56, ambient: 0.54, sfx: 0.7, reduceMotion: false };
    const percent = (v) => Math.round((v ?? 0) * 100);
    const row = (key, label) => `<label class="setting-row"><span>${label}</span><input type="range" min="0" max="100" step="1" value="${percent(settings[key])}" data-volume="${key}" style="--val:${percent(settings[key])}%" aria-label="${label}"><output>${percent(settings[key])}%</output></label>`;
    const camMode = settings.cameraMode === 'third' ? 'third' : 'first';
    const camBtn = (m, label) => `<button type="button" data-cam="${m}" class="seg-btn ${camMode === m ? 'is-active' : ''}">${label}</button>`;
    return `<div class="modal-kicker">SETTINGS · 设置</div><h2 id="modal-title" class="modal-title">把这里，调成喜欢的样子。</h2><p class="modal-lead">声音、动态效果和操作方式，都可以按你的习惯调整。设置会自动保存。</p>
      <div class="settings-section"><h3>声音</h3>${row('master', '总音量')}${row('music', '背景音乐')}${row('ambient', '环境声')}${row('sfx', '界面音效')}</div>
      <div class="settings-section"><h3>体验</h3><div class="setting-row camera-row"><span>游玩视角</span><div class="seg-group">${camBtn('first', '第一人称')}${camBtn('third', '第三人称')}</div></div><div class="setting-toggles"><label class="check-row"><input type="checkbox" data-setting="reduceMotion" ${document.body.classList.contains('reduce-motion') ? 'checked' : ''}><span>减少动态效果（镜头不晃动、文字直接显示）</span></label><label class="check-row"><input type="checkbox" data-setting="showHints" ${settings.showHints !== false ? 'checked' : ''}><span>显示键盘操作提示</span></label></div></div>
      <div class="settings-help"><strong>怎么玩：</strong>电脑用 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 或方向键移动，点击场景锁定指针后移动鼠标（也可按住拖动）转动视角，<kbd>Shift</kbd> 小跑，<kbd>E</kbd> 互动，<kbd>V</kbd> 切换第一 / 第三人称，<kbd>J</kbd> 打开手账；手机拖动左下角轮盘移动，在屏幕空白处拖动可转动视角，点右下角按钮互动。走到闪着小金星的待办地点，按提示完成它。点击手账里的待办，可以切换带路的星星。</div>
      <div class="settings-actions"><button type="button" class="btn btn-soft" data-settings-action="music">${icon('music', 16)} 原声带试听室</button><button type="button" class="btn btn-soft" data-settings-action="menu">保存并回到标题</button><button type="button" class="btn btn-soft settings-danger" data-settings-action="restart">重新开始今天</button></div>`;
  }

  _weatherHTML() {
    const model = this.game?.getWeatherModel?.() || { descriptor: { title: '晴天', phaseName: '上午', icon: 'sun', caption: '日光清澈' }, hours: 10, weather: 'clear', nextWeather: 'cloudy', nextChangeMinutes: 35 };
    const activeId = model.activeTile;
    return `<div class="modal-kicker">SKY JOURNAL · 天空气象</div><h2 id="modal-title" class="modal-title">天空有自己的脾气。</h2><p class="modal-lead">在晴雨小镇，天光与天气自由组合：黎明、晴天、夕阳、黑夜，都可能遇见阴云或落雨。每一场变化都在实时渲染中缓缓发生。</p>
      <div class="weather-now"><span class="weather-big-icon">${icon(model.descriptor.icon, 37)}</span><div><h3>${esc(model.descriptor.title)} · ${esc(model.descriptor.phaseName)}</h3><p>${esc(model.descriptor.caption)}。${model.weather === 'rain' ? '地面已经湿润，3D 雨滴和涟漪正在落下。' : model.weather === 'cloudy' ? '云层遮住了部分日光，光线变得柔和。' : '阳光正照在小镇的屋顶和树梢上。'}</p></div></div>
      <div class="weather-tiles">${WEATHER_TILES.map((t) => `<div class="weather-tile ${activeId.includes(t.id) ? 'is-current' : ''}" title="${t.name}"><span class="wt-sky" style="background:${t.grad}">${icon(t.icon, 22)}</span><strong>${t.name}</strong><small>${t.id === 'clear' ? '日光清澈' : t.id === 'cloudy' ? '云层柔软' : t.id === 'rain' ? '立体雨滴' : t.id === 'dawn' ? '天光初醒' : t.id === 'sunset' ? '晚霞蜜糖' : t.id === 'dusk' ? '灯火初上' : '星河入梦'}</small></div>`).join('')}</div>
      <div class="weather-forecast"><strong>下一场天气 · ${esc(model.nextWeatherName)}</strong><p>大约 ${model.nextChangeMinutes} 分钟后，天空会换一种心情。天气是随机的，但风向总归在这里。<br><span style="opacity:.76">此刻是第 ${model.day} 天 ${esc(model.phaseName)} ${formatClock(model.hours)}。看见过的天空，也会被收进你的手账。</span></p></div>
      <div class="weather-actions"><button type="button" class="btn btn-primary" data-weather-wait>${icon('wind', 17)} 在风里等一会儿 · 15 分钟</button></div>`;
  }

  _musicHTML() {
    const manifest = this.audio?.manifest;
    if (!manifest) return `<div class="modal-kicker">ORIGINAL SOUNDTRACK</div><h2 id="modal-title" class="modal-title">原声带试听室</h2><p class="modal-lead">声音还在赶来的路上，请稍后再试。</p>`;
    const categories = { bgm: { list: manifest.tracks, label: '背景音乐', empty: '' }, amb: { list: manifest.ambience, label: '环境声', empty: '' }, sfx: { list: manifest.sfx, label: '小声音', empty: '' } };
    const cur = categories[this.musicTab] || categories.bgm;
    const rows = cur.list.map((item, i) => `<div class="music-row"><span class="music-num">${i + 1}</span><div class="music-info"><strong>${esc(item.title)} <span style="font-family:var(--font-latin);font-size:10px;font-weight:500;letter-spacing:.08em;color:#a29390;">${esc(item.subtitle || '')}</span></strong><small>${esc(item.description || '')}${item.bpm ? ` · ${item.bpm} BPM · ${esc(item.key || '')}` : ''}</small></div><audio controls preload="metadata" src="${esc(item.file)}" aria-label="试听 ${esc(item.title)}"></audio></div>`).join('');
    return `<div class="modal-kicker">ORIGINAL SOUNDTRACK · 原创原声带</div><h2 id="modal-title" class="modal-title">听，小镇的声音。</h2><p class="modal-lead">七首原创配乐、九条环境声与六个小音效，全部由代码从零合成，没有采样、没有版权曲。试听时，游戏里的声音会暂时退到一旁。</p>
      <div class="music-tabs" role="tablist">${Object.entries(categories).map(([id, c]) => `<button type="button" role="tab" aria-selected="${this.musicTab === id}" class="music-tab ${this.musicTab === id ? 'is-active' : ''}" data-music-tab="${id}">${c.label}</button>`).join('')}</div>
      <div class="music-list">${rows}</div>
      <div class="music-links"><a class="btn btn-soft" href="audio.html">${icon('music', 16)} 打开完整原声带试听室</a></div>
      <p class="music-credit">戴上耳机，听见风铃、细雨、潮汐和菜市场里偶尔的一声问候。<br>原创音乐与声音设计：本项目合成器；生成脚本见 tools/generate_audio.py。</p>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Minimap                                                           */
  /* ------------------------------------------------------------------ */
  drawMinimap(now = 0, force = false) {
    const g = this.game; const s = g?.state; const cvs = this.el.minimap; if (!s || !cvs) return;
    if (!force && now - this._minimapClock < 0.09) return; this._minimapClock = now;
    const ctx = cvs.getContext('2d'); const W = cvs.width, H = cvs.height; const X = (x) => 28 + ((x + 52) / 104) * 304; const Y = (z) => 20 + ((z + 48) / 132) * 320;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); const r = 38; ctx.beginPath(); ctx.moveTo(r, 0); ctx.arcTo(W, 0, W, H, r); ctx.arcTo(W, H, 0, H, r); ctx.arcTo(0, H, 0, 0, r); ctx.arcTo(0, 0, W, 0, r); ctx.closePath(); ctx.clip();
    // sea
    const seaG = ctx.createLinearGradient(0, Y(56), 0, H); seaG.addColorStop(0, '#b1d9dd'); seaG.addColorStop(0.55, '#8bbfd8'); seaG.addColorStop(1, '#6da5c7'); ctx.fillStyle = seaG; ctx.fillRect(0, 0, W, H);
    // land and beach
    ctx.fillStyle = '#a7cf97'; ctx.fillRect(0, 0, W, Y(42));
    const sandG = ctx.createLinearGradient(0, Y(40), 0, Y(57)); sandG.addColorStop(0, '#e8d9ad'); sandG.addColorStop(1, '#f2e3bd'); ctx.fillStyle = sandG; ctx.fillRect(0, Y(40), W, Y(57) - Y(40));
    // subtle waves in the sea
    ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#f3fcff'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const yy = Y(59 + i * 4.6) + Math.sin(x * 0.09 + i * 1.7) * 2.2; x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); } ctx.restore();
    // roads
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,246,225,.9)'; ctx.lineWidth = 8;
    const road = (pts) => { ctx.beginPath(); pts.forEach(([x, z], i) => { i ? ctx.lineTo(X(x), Y(z)) : ctx.moveTo(X(x), Y(z)); }); ctx.stroke(); };
    road([[0, -47], [0, 45]]); road([[-50, 20.5], [22, 20.5]]); road([[-4.6, 0.4], [-24, -2.3], [-24, -6]]); road([[0, -10.7], [49, -10.7]]); road([[8, 7.8], [22.2, 15.6], [36.5, 22]]); road([[-7.8, 8.5], [-20.2, 14], [-36, 19.8]]); road([[-23.5, 39.7], [-12.6, 39.7], [-12.6, 20.5]]);
    // zones & landmarks
    const rrRect = (x, y, w, h, rad, fill, stroke) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, rad) : ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } };
    rrRect(X(-31.5), Y(23.5), X(-16.5) - X(-31.5), Y(38) - Y(23.5), 8, '#e9a48e', 'rgba(255,255,255,.75)');
    ctx.beginPath(); ctx.ellipse(X(-27), Y(-24), (X(-4.8) - X(-27)) * 0.72, (Y(-5.5) - Y(-24)) * 0.78, 0, 0, Math.PI * 2); ctx.fillStyle = '#89bf8d'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(-27), Y(-24), 12, 0, Math.PI * 2); ctx.fillStyle = '#bfe7f1'; ctx.fill(); ctx.strokeStyle = '#fff8e8'; ctx.stroke();
    rrRect(X(21), Y(-45.5), X(43) - X(21), Y(-25) - Y(-45.5), 7, '#91aed1', 'rgba(255,255,255,.7)');
    rrRect(X(-45.5), Y(2.5), X(-26.5) - X(-45.5), Y(18) - Y(2.5), 7, '#e7b48e', 'rgba(255,255,255,.7)');
    rrRect(X(26), Y(1.3), X(47) - X(26), Y(17) - Y(17) + (Y(17) - Y(1.3)), 7, '#8fc9bb', 'rgba(255,255,255,.7)');
    ctx.beginPath(); ctx.arc(X(0), Y(5.5), 23, 0, Math.PI * 2); ctx.fillStyle = '#f4e7cf'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0), Y(5.5), 8, 0, Math.PI * 2); ctx.fillStyle = '#e9b26f'; ctx.fill(); ctx.strokeStyle = '#fff7e7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.strokeStyle = 'rgba(255,250,236,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(X(0), Y(56)); ctx.lineTo(X(0), Y(84)); ctx.stroke(); ctx.restore();
    // labels
    ctx.font = '600 20px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(58,72,86,.36)'; ctx.fillStyle = '#fffaf0';
    const label = (t, x, z) => { ctx.strokeText(t, X(x), Y(z)); ctx.fillText(t, X(x), Y(z)); };
    ctx.font = '700 21px "LXGW WenKai", "Microsoft YaHei", sans-serif';
    label('家', -24, 30.5); label('公园', -27, -24); label('公司', 32, -34); label('菜场', -36, 10.3); label('超市', 36.5, 9.6); label('海', 0, 68);
    ctx.font = '600 15px "LXGW WenKai", "Microsoft YaHei", sans-serif'; ctx.fillStyle = 'rgba(255,250,240,.94)'; ctx.strokeText('广场', X(-0.5), Y(11.8)); ctx.fillText('广场', X(-0.5), Y(11.8));
    ctx.strokeText('听海栈道', X(0), Y(79.5) - 11); ctx.fillText('听海栈道', X(0), Y(79.5) - 11);
    // task star
    const target = g.getMinimapTarget?.();
    if (target) {
      const tx = X(target.x), ty = Y(target.z), pulse = 1 + 0.13 * Math.sin(now * 1000 / 260);
      ctx.save(); ctx.translate(tx, ty); ctx.scale(pulse, pulse); ctx.shadowColor = 'rgba(255,207,106,.8)'; ctx.shadowBlur = 14; ctx.fillStyle = '#ffd27f'; ctx.strokeStyle = '#fff9ed'; ctx.lineWidth = 3;
      const star = (rr, inner = .45) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? rr * inner : rr; const px = Math.cos(a) * rad, py = Math.sin(a) * rad; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); };
      star(15); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // companion heart
    const comp = g.getMinimapCompanion?.();
    if (comp) {
      const cx = X(comp.x), cy = Y(comp.z); ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = '#f08e98'; ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 9); ctx.bezierCurveTo(-15, -2, -8, -14, 0, -5); ctx.bezierCurveTo(8, -14, 15, -2, 0, 9); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // player dot + facing wedge
    const px = X(s.player.x), py = Y(s.player.z); ctx.save(); ctx.translate(px, py); ctx.rotate(s.player.angle || 0); ctx.beginPath(); ctx.moveTo(0, 19); ctx.lineTo(-9, 3); ctx.lineTo(9, 3); ctx.closePath(); ctx.fillStyle = '#fff9ed'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fillStyle = '#3e526e'; ctx.fill(); ctx.strokeStyle = '#fff9ed'; ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fillStyle = '#ffd181'; ctx.fill();
    // soft vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, W * .34, W / 2, H / 2, W * .72); vg.addColorStop(0, 'rgba(30,45,60,0)'); vg.addColorStop(1, 'rgba(30,45,60,.22)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    this._setText(this.el.minimap_zone, g.getCurrentZone()?.name || '晴雨小镇');
    this._setText(this.el.minimap_coord, `${Math.round(s.player.x)}, ${Math.round(s.player.z)}`);
  }

  /* ------------------------------------------------------------------ */
  /*  Blocking & misc                                                   */
  /* ------------------------------------------------------------------ */
  isBlocking() { return !!(this.modalKind || this.dialogue || this.activity || this.summaryNext || !this.el.summary_layer.classList.contains('hidden')); }
  isDialogueOpen() { return !!this.dialogue; }
  isSummaryOpen() { return !this.el.summary_layer.classList.contains('hidden'); }
}
