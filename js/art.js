// Hand-drawn inline SVG icons and portraits. No external art is loaded.
import { CHARACTERS, NPCS } from './content.js';

const ICON_PATHS = {
  sun: '<circle cx="12" cy="12" r="4.1"/><path d="M12 2.2v2.3M12 19.5v2.3M2.2 12h2.3M19.5 12h2.3M5.1 5.1l1.6 1.6M17.3 17.3l1.6 1.6M18.9 5.1l-1.6 1.6M6.7 17.3l-1.6 1.6"/>',
  cloud: '<path d="M6.6 18.6h10.7a4.1 4.1 0 0 0 .6-8.2A6.2 6.2 0 0 0 6.1 9.2a4.8 4.8 0 0 0 .5 9.4Z"/>',
  rain: '<path d="M6.7 15.7h10.5a3.8 3.8 0 0 0 .6-7.6A5.9 5.9 0 0 0 6.2 6.7a4.6 4.6 0 0 0 .5 9Z"/><path d="M8.1 18.5l-.8 2.1M12.3 18.5l-.8 2.1M16.5 18.5l-.8 2.1"/>',
  moon: '<path d="M20.2 15.5A8.7 8.7 0 0 1 8.5 3.8 8.8 8.8 0 1 0 20.2 15.5Z"/><path d="M17.2 3.4v2.2M16.1 4.5h2.2M7.4 3.3v1.5M6.65 4.05h1.5"/>',
  sunrise: '<path d="M3.2 18.5h17.6M6.2 15.2a6.5 6.5 0 0 1 11.6 0M12 3.3v3M4.6 6.2l1.8 1.8M19.4 6.2l-1.8 1.8M1.8 11.7h2.1M20.1 11.7h2.1"/>',
  sunset: '<path d="M3.2 18.5h17.6M6.2 15.2a6.5 6.5 0 0 1 11.6 0M12 9V4.2M9.6 6.6L12 4.2l2.4 2.4M4.6 6.7l1.5 1.5M19.4 6.7l-1.5 1.5"/>',
  house: '<path d="M3 11.4 12 4l9 7.4"/><path d="M5.2 10v9.5h13.6V10M9.8 19.5v-5.6h4.4v5.6"/>',
  park: '<path d="M12 21v-7M8 16.3h8"/><path d="M12 3.2c-2.1 0-3.8 1.7-3.8 3.8 0 .2 0 .5.1.7a3.6 3.6 0 0 0 .9 7.1h5.6a3.6 3.6 0 0 0 .9-7.1c.1-.2.1-.5.1-.7 0-2.1-1.7-3.8-3.8-3.8Z"/>',
  company: '<path d="M4.5 20.5V5.2h10v15.3M14.5 10h5v10.5M2.8 20.5h18.4"/><path d="M7.4 8.1h1.3M10.4 8.1h1.3M7.4 11.2h1.3M10.4 11.2h1.3M7.4 14.3h1.3M10.4 14.3h1.3M17 13.4h.2M17 16h.2M10.6 20.5v-3.2h1.7v3.2"/>',
  market: '<path d="M4 9.3h16l-1.1-4.2H5.1L4 9.3Z"/><path d="M5 9.3v10h14v-10M8.2 19.3v-5.2h7.6v5.2M8.6 5.1l-.5 4.2M12 5.1v4.2M15.4 5.1l.5 4.2"/><path d="M4.3 9.3c0 1.3.8 2 1.8 2s1.8-.8 1.8-2c0 1.2.8 2 1.9 2s1.8-.8 1.8-2c0 1.2.8 2 1.9 2s1.8-.8 1.8-2c0 1.2.8 2 1.9 2s1.8-.8 1.8-2"/>',
  supermarket: '<path d="M2.7 4h2.1l2 11.3h10.5l1.8-7.9H6"/><circle cx="9.2" cy="19.2" r="1.4"/><circle cx="16.5" cy="19.2" r="1.4"/><path d="M9.4 8.7h7.8"/>',
  seaside: '<path d="M2.8 16.2c2.2 0 2.2 1.8 4.6 1.8s2.4-1.8 4.6-1.8 2.4 1.8 4.6 1.8 2.4-1.8 4.6-1.8M3.4 20c2.2 0 2.2 1.2 4.4 1.2M14 20c2.2 0 2.2 1.2 4.4 1.2"/><circle cx="16.7" cy="6.6" r="2.7"/><path d="M10.5 12.2 17 6.7M3.7 11.6c1.2-.9 2.7-1.3 4.2-1.2M5.2 13.4c.8-.3 1.6-.4 2.4-.2"/>',
  plaza: '<path d="M12 21V9M12 13c-1.7-3.3-4.8-4.2-7-3.7 1.3 2.8 3.9 4.4 7 3.7ZM12 11.3c1.8-3.6 5.1-4.2 7.3-3.5-1.5 2.9-4.2 4.3-7.3 3.5Z"/><circle cx="12" cy="5.4" r="2.8"/>',
  fingerprint: '<path d="M5.3 9.7a8.5 8.5 0 0 1 13.5 1.8M5.9 13.2a6.4 6.4 0 0 1 11.4-1.4M8 15.5a3.8 3.8 0 0 1 7.4-.5c.2 2.8-.3 4.9-1.2 6.7M11.1 15.1c.5 2.5 0 4.2-.9 6M3.5 15c.5 2 .5 3.8-.1 5.5M19 15.4c-.2 2-.8 3.5-1.5 4.7"/>',
  document: '<path d="M6.2 3h8l4 4v14H6.2V3Z"/><path d="M14.2 3v4h4M9 11h6M9 14.5h6M9 18h4"/>',
  meeting: '<path d="M4 9.2a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2ZM20 9.2a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2ZM12 7.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z"/><path d="M1.8 18.8c0-3.7 1.2-6.3 3.4-6.3 1 0 1.8.4 2.4 1.2M22.2 18.8c0-3.7-1.2-6.3-3.4-6.3-1 0-1.8.4-2.4 1.2M8 20.2c0-4.3 1.6-7.4 4-7.4s4 3.1 4 7.4"/><path d="M9.6 20.2h4.8"/>',
  tea: '<path d="M5 9.5h11v5.3a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9.5ZM16 11h1.5a2.7 2.7 0 0 1 0 5.4H16M8.5 6c-.8-1 .8-1.6 0-2.7M12 6c-.8-1 .8-1.6 0-2.7M3.2 21.2h16"/>',
  letter: '<rect x="3.2" y="5.5" width="17.6" height="13" rx="2"/><path d="m3.8 6.4 8.2 6.5 8.2-6.5M8 19.2h8"/>',
  breakfast: '<path d="M4 12.3h12v4.3a4.3 4.3 0 0 1-4.3 4.3H8.3A4.3 4.3 0 0 1 4 16.6v-4.3ZM16.2 13.6h1.6a2.7 2.7 0 0 1 0 5.4h-1.9M7.2 9.2c0-2.6 2.3-2.8 2.3-5M11.7 9.2c0-2.6 2.3-2.8 2.3-5"/><path d="M2.5 21.4h17"/>',
  vegetable: '<path d="M19.6 3.7c-4.7.2-8.9 1.6-11.4 4.4-2 2.2-2.2 5.2-.6 7.4 2.1 2.9 6.2 2.7 8.8.1 2.8-2.7 3.8-7.3 3.2-11.9Z"/><path d="M4.3 20.3c2.2-4.2 5.5-7.4 9.7-9.4M12.2 8.3c.3-1.7 1-3 2.1-4.1M14.4 10.3c1.4-.2 2.7-.2 3.8.2"/>',
  milk: '<path d="M7.2 3.7h7.6l1.6 4.6v11.3a1.7 1.7 0 0 1-1.7 1.7H7.3a1.7 1.7 0 0 1-1.7-1.7V8.3l1.6-4.6Z"/><path d="M5.8 8.5h10.5M9 3.8V2.2h4v1.6M8.6 13.2h3.2M10.2 11.8v2.9M13.1 16.8h.4"/>',
  broom: '<path d="m16.7 3.1 4.2 4.2M13.1 6.2l4.7 4.7M5.2 20.9l6.3-9.7 2.4 1.5-4.7 9.3H5.2Z"/><path d="m11.5 11.2 4.7 4.7M6.4 20.9h13.2"/>',
  flower: '<path d="M12 20.4v-7.6M12 15c-2.8-.1-4.7-1.7-5.5-4.2 2.8-.5 4.8.7 5.5 4.2ZM12 16c2.8-.1 4.7-1.7 5.5-4.2-2.8-.5-4.8.7-5.5 4.2Z"/><path d="M12 11.1c-1.8-1.6-2-4.1-.8-5.8 1.8.6 2.7 2.4 2.2 4.4 1.6-1.7 4-1.8 5.7-.4-1.1 1.9-3.2 2.5-5.3 1.4-.2 1.4-1.1 2.4-2.4 2.8-1.3-.4-2.2-1.4-2.4-2.8-1.8 1.2-4 .8-5.3-1.1 1.7-1.5 4.2-1.3 5.7.4"/>',
  heart: '<path d="M12 20.3S3.3 15.2 3.3 8.8A4.8 4.8 0 0 1 12 5.8a4.8 4.8 0 0 1 8.7 3c0 6.4-8.7 11.5-8.7 11.5Z"/>',
  'heart-filled': '<path fill="currentColor" stroke="none" d="M12 20.7S3.1 15.4 3.1 8.8A4.9 4.9 0 0 1 12 5.9a4.9 4.9 0 0 1 8.9 2.9c0 6.6-8.9 11.9-8.9 11.9Z"/>',
  sparkle: '<path d="M12 2.7c.5 4.6 2.6 7.2 7.3 8.1-4.7.9-6.8 3.5-7.3 8.2-.5-4.7-2.6-7.3-7.3-8.2 4.7-.9 6.8-3.5 7.3-8.1ZM19.3 16.2c.2 1.7 1 2.6 2.7 3-1.7.4-2.5 1.3-2.7 3-.2-1.7-1-2.6-2.7-3 1.7-.4 2.5-1.3 2.7-3Z"/>',
  map: '<path d="m3.2 6 5.5-2.3 6.6 2.4 5.5-2.3v14.2l-5.5 2.3-6.6-2.4-5.5 2.3V6ZM8.7 3.7v14.2M15.3 6.1v14.2"/>',
  journal: '<path d="M5.3 4.4c2.2-.9 4.7-.9 6.7.6 2-1.5 4.5-1.5 6.7-.6v14c-2.2-.9-4.7-.9-6.7.6-2-1.5-4.5-1.5-6.7-.6v-14ZM12 5v14"/><path d="M8.2 8.5h1.4M8.2 11.5h1.4M14.4 8.5h1.4M14.4 11.5h1.4"/>',
  announcement: '<path d="M4 10.4v3.2h3l7.8 4.4V6L7 10.4H4ZM17.3 8.3a4.3 4.3 0 0 1 0 7.4M19 5.4a7.8 7.8 0 0 1 0 13.2"/><path d="m7 14 1.3 5.3h2.3L9.5 15"/>',
  updates: '<path d="M4.1 12a7.9 7.9 0 0 1 13.5-5.6L20 8.8M19.9 12a7.9 7.9 0 0 1-13.5 5.6L4 15.2"/><path d="M20 4.2v4.6h-4.6M4 19.8v-4.6h4.6"/>',
  settings: '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.4.9a7.6 7.6 0 0 0-2.6-1.5L14 1.9h-4L9.6 5a7.6 7.6 0 0 0-2.6 1.5l-2.4-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.4-.9a7.6 7.6 0 0 0 2.6 1.5l.4 3.1h4l.4-3.1a7.6 7.6 0 0 0 2.6-1.5l2.4.9 2-3.4-2-1.5Z"/>',
  volume: '<path d="M4 9.5h3.4L12 5.8v12.4L7.4 14.5H4v-5ZM15.3 9a4.2 4.2 0 0 1 0 6M17.8 6.3a8 8 0 0 1 0 11.4"/>',
  mute: '<path d="M4 9.5h3.4L12 5.8v12.4L7.4 14.5H4v-5ZM16 9.5l5 5M21 9.5l-5 5"/>',
  music: '<path d="M9.3 17.5V6.3l9.2-1.8v11.1M9.3 10.2l9.2-1.8"/><ellipse cx="6.7" cy="17.8" rx="2.7" ry="2.2"/><ellipse cx="15.9" cy="15.9" rx="2.7" ry="2.2"/>',
  play: '<path fill="currentColor" stroke="none" d="M8 5.6v12.8L19 12 8 5.6Z"/>',
  pause: '<path d="M8 5.3v13.4M16 5.3v13.4" stroke-width="3"/>',
  close: '<path d="m5.7 5.7 12.6 12.6M18.3 5.7 5.7 18.3"/>',
  'arrow-right': '<path d="M4 12h15.5M13.5 6l6 6-6 6"/>',
  'arrow-up': '<path d="M12 20V4.7M6 10.7l6-6 6 6"/>',
  'chevron-down': '<path d="m5 9 7 7 7-7"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  keyboard: '<rect x="2.3" y="6" width="19.4" height="12" rx="2.5"/><path d="M6 10h.1M9.3 10h.1M12.6 10h.1M15.9 10h.1M19 10h.1M7 14.6h10"/>',
  clock: '<circle cx="12" cy="12" r="8.7"/><path d="M12 7.2V12l3.4 2.1"/>',
  check: '<path d="m4.3 12.3 5.2 5.2L20 6.4"/>',
  sunrain: '<circle cx="9" cy="9" r="3.4"/><path d="M9 2.8v1.8M2.8 9h1.8M4.7 4.7l1.3 1.3M13.3 4.7l-1.3 1.3M9 13.9v1.2"/><path d="M11.4 17.2h5.5a3.2 3.2 0 0 0 .4-6.4 4.5 4.5 0 0 0-8.3-1.3"/><path d="M13.3 19.1l-.5 1.8M16.8 19.1l-.5 1.8"/>',
  wind: '<path d="M3.5 8.5h11.2a2.8 2.8 0 1 0-2.7-3.6M3.5 12.3h16.7a2.7 2.7 0 1 1-2.4 3.9M3.5 16h7a2.4 2.4 0 1 1-2.2 3.3"/>',
  pin: '<path d="M12 21s6.6-6.1 6.6-11.5a6.6 6.6 0 1 0-13.2 0C5.4 14.9 12 21 12 21Z"/><circle cx="12" cy="9.4" r="2.3"/>',
  leaf: '<path d="M20 4C12.5 4.2 5.2 6.4 4.2 12.9 3.4 18 8.9 20.4 13.2 17.7 17.7 14.9 19.7 9.4 20 4ZM4.7 19.6c2.9-4.8 6.7-8.2 11.9-11.4"/>',
  edit: '<path d="m4.2 19.8 4.3-1 10.6-10.6-3.3-3.3L5.2 15.5l-1 4.3ZM13.8 6.9l3.3 3.3M4 21h16" />',
  star: '<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.5l6.4-.9L12 2.8Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  reset: '<path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5L4 9M4 3.8V9h5.2"/>',
  home: '<path d="M3 11.4 12 4l9 7.4"/><path d="M5.2 10v9.5h13.6V10M9.8 19.5v-5.6h4.4v5.6"/>',
  back: '<path d="M20 12H4.5M10.5 6l-6 6 6 6"/>',
  'mouse-pointer': '<path d="m5.4 3.3 13.4 8.3-6.2 1.6-2.7 5.9L5.4 3.3Z"/>',
  joystick: '<circle cx="12" cy="12" r="8.7"/><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
};

export function icon(name, size = 20, extraClass = '') {
  const body = ICON_PATHS[name] || ICON_PATHS.sparkle;
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* ---------------- portraits ---------------- */

const HERO_LOOK = {
  zhixia: { hair: 'bob', glasses: true, outfit: 'blazer', skinGlow: 'soft' },
  wanqing: { hair: 'ponytail', flowerPin: true, outfit: 'apron', skinGlow: 'sun' },
};

function npcProfile(id) {
  const npc = NPCS.find((n) => n.id === id) || NPCS[0];
  return { palette: npc.palette, look: npc.look, name: npc.name };
}

function defsFor(prefix, p, look) {
  return `
  <defs>
    <linearGradient id="${prefix}-skin" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${p.skin}"/><stop offset="1" stop-color="${p.skinShade}"/></linearGradient>
    <linearGradient id="${prefix}-hair" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${p.hairLight}"/><stop offset="0.45" stop-color="${p.hair}"/><stop offset="1" stop-color="${p.hair}"/></linearGradient>
    <linearGradient id="${prefix}-top" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${p.topLight || p.top}"/><stop offset="1" stop-color="${p.top}"/></linearGradient>
    <radialGradient id="${prefix}-blush"><stop offset="0" stop-color="#ef8f8c" stop-opacity=".62"/><stop offset="1" stop-color="#ef8f8c" stop-opacity="0"/></radialGradient>
  </defs>`;
}

function hairBack(p, look, prefix) {
  const fill = `url(#${prefix}-hair)`;
  if (look.hair === 'ponytail') {
    return `<path d="M220 94c29 9 43 38 37 75-5 32-27 54-47 57-2-25 2-44-3-68-4-22-14-36-27-48Z" fill="${p.hair}" opacity=".96"/><path d="M225 104c18 20 23 45 17 75" fill="none" stroke="${p.hairLight}" stroke-width="5" opacity=".42" stroke-linecap="round"/><path d="M75 152C67 88 99 55 151 55c55 0 92 31 82 99l4 34c-18 16-39 15-45-10l1-55-88 1-1 56c-7 22-29 23-45 9Z" fill="${fill}"/>`;
  }
  if (look.hair === 'bun') {
    return `<circle cx="151" cy="48" r="31" fill="${fill}"/><path d="M129 43c12-13 31-17 47-6" fill="none" stroke="${p.hairLight}" stroke-width="4" opacity=".5" stroke-linecap="round"/><path d="M77 154C69 91 100 57 151 57c54 0 88 30 81 97l2 25c-14 9-26 3-33-15l-1-43-95 1-2 43c-8 19-21 22-35 12Z" fill="${fill}"/>`;
  }
  if (look.hair === 'short') {
    return `<path d="M79 151C70 93 100 56 151 56c50 0 86 32 80 91-14 2-27-3-34-15l-3-27-87 0-2 29c-8 12-16 18-26 17Z" fill="${fill}"/>`;
  }
  return `<path d="M74 153C65 85 98 53 151 53c58 0 93 32 83 100l4 83c-3 20-24 27-43 17l-4-84-85 1 1 86c-22 10-45 0-46-21Z" fill="${fill}"/>`;
}

function outfitBody(p, look, prefix) {
  const top = `url(#${prefix}-top)`;
  const blouse = p.blouse || '#fff2e1';
  const apron = look.apron || (look.outfit === 'apron' ? p.ribbon : null);
  const isBlazer = look.outfit === 'blazer';
  let layer = '';
  if (isBlazer) {
    layer = `<path d="M121 246c-4 24-3 47 4 74h55c8-29 8-52 1-74l-30 24-30-24Z" fill="${blouse}"/><path d="M129 247l23 35-16 15-24-45Z" fill="${p.topLight || p.top}" opacity=".86"/><path d="M177 247l-23 35 16 15 24-45Z" fill="${p.topLight || p.top}" opacity=".86"/><path d="M150 281l-8 12 8 28 8-28Z" fill="${p.ribbon}"/>`;
  } else if (look.outfit === 'apron' || apron) {
    layer = `<path d="M112 246c-1 28 1 48 8 74h64c7-26 8-49 6-74l-39 26-39-26Z" fill="${blouse}"/><path d="M124 252l26 19 27-19c11 5 17 10 21 18l-8 6-10-8c-1 24-4 36-10 52h-41c-7-16-10-30-11-52l-11 8-8-6c4-8 10-14 25-18Z" fill="${apron || p.top}" opacity=".94"/><path d="M143 270c2 17 1 34-2 50M159 270c-2 17-1 34 2 50" fill="none" stroke="#fff6ea" stroke-width="2" opacity=".38" stroke-linecap="round"/>`;
  } else {
    layer = `<path d="M116 249c8 17 20 26 34 26s27-9 35-26" fill="none" stroke="${p.ribbon || p.topLight}" stroke-width="5" opacity=".65" stroke-linecap="round"/><path d="M142 249l8 14 8-14" fill="none" stroke="${blouse}" stroke-width="3" opacity=".8"/>`;
  }
  return `<path d="M47 320c2-43 28-68 75-76l28 0 28 0c48 8 73 33 75 76Z" fill="${top}"/><path d="M122 243c2 22 11 42 28 49 18-7 27-27 29-49-9-4-18-6-28-6s-20 2-29 6Z" fill="${p.skin}"/>${layer}`;
}

function frontHair(p, look, prefix) {
  const fill = `url(#${prefix}-hair)`;
  if (look.hair === 'ponytail') {
    return `<path d="M84 137c-2-49 24-75 66-75 39 0 70 21 70 67-18-13-25-27-31-40-11 21-37 29-67 26-9 8-22 19-38 22Z" fill="${fill}"/><path d="M200 146c8 17 13 42 10 66-11-13-14-36-9-50Z" fill="${p.hair}" opacity=".86"/><path d="M108 91c18-18 48-26 78-17" fill="none" stroke="${p.hairLight}" stroke-width="4" opacity=".48" stroke-linecap="round"/>`;
  }
  if (look.hair === 'bun') {
    return `<path d="M84 139c-1-49 24-74 66-74 39 0 69 22 71 65-11-6-19-19-24-31-22 17-61 26-92 15-6 9-13 19-21 25Z" fill="${fill}"/><path d="M117 94c16-12 44-18 65-9" fill="none" stroke="${p.hairLight}" stroke-width="4" opacity=".42" stroke-linecap="round"/>`;
  }
  if (look.hair === 'short') {
    return `<path d="M83 139c-3-50 23-75 68-75 40 0 68 21 70 64-13-7-25-15-32-26-16 16-47 25-76 17-8 11-18 17-30 20Z" fill="${fill}"/><path d="M113 91c20-15 48-19 71-8" fill="none" stroke="${p.hairLight}" stroke-width="4" opacity=".44" stroke-linecap="round"/>`;
  }
  return `<path d="M82 143c-4-53 25-82 70-82 44 0 73 25 71 70-13-8-24-20-29-38-16 20-46 30-81 22-6 12-18 23-31 28Z" fill="${fill}"/><path d="M114 86c21-13 48-17 70-8" fill="none" stroke="${p.hairLight}" stroke-width="4" opacity=".46" stroke-linecap="round"/><path d="M100 137c-5 24-5 45 2 65M202 136c5 23 4 44-3 63" fill="none" stroke="${p.hair}" stroke-width="8" stroke-linecap="round" opacity=".8"/>`;
}

function accessories(p, look, prefix) {
  let s = '';
  if (look.glasses) {
    s += `<g fill="none" stroke="${look.glassesColor || '#b78b5d'}" stroke-width="3.1"><circle cx="121" cy="156" r="17"/><circle cx="180" cy="156" r="17"/><path d="M138 155c4-4 8-4 12 0M104 153l-16-3M197 153l16-3"/></g>`;
  }
  if (look.flowerPin) {
    s += `<g transform="translate(210 111) rotate(16)"><path d="M0-13c5-8 14-3 10 4 9-4 14 5 6 10 8 4 4 14-4 10 1 9-10 11-12 3-6 7-16 1-10-6-10-1-10-12-1-12-5-8 5-16 11-9Z" fill="${p.accessory}" opacity=".96"/><circle r="4.3" fill="#fff4ce"/></g>`;
  }
  if (look.hat === 'sunhat') {
    s += `<ellipse cx="151" cy="93" rx="92" ry="22" fill="#f0cd7d" transform="rotate(-3 151 93)"/><path d="M92 88c5-44 29-62 62-62 34 0 54 20 59 60-37 11-82 12-121 2Z" fill="#f5da96"/><path d="M93 87c34 8 81 9 118 0" fill="none" stroke="${p.ribbon}" stroke-width="10"/><path d="M151 58c8 8 6 20 0 27" fill="none" stroke="${p.ribbon}" stroke-width="5" opacity=".8"/>`;
  }
  if (look.hat === 'cap') {
    s += `<path d="M83 100c0-37 28-56 68-56 38 0 65 18 68 53-42 12-91 13-136 3Z" fill="${p.top}"/><path d="M209 98c19 0 31 8 32 19-24 9-47 11-70 11 20-6 31-16 38-30Z" fill="${p.top}"/><path d="M143 42c16-5 34-2 48 8" fill="none" stroke="${p.topLight || p.top}" stroke-width="4" opacity=".6"/><circle cx="154" cy="54" r="6" fill="${p.ribbon}"/>`;
  }
  if (look.hat === 'beret') {
    s += `<path d="M91 96c-3-34 25-58 66-58 41 0 65 22 63 55-40 12-89 12-129 3Z" fill="${p.top}"/><path d="M150 39c1-7 7-10 13-8" fill="none" stroke="${p.top}" stroke-width="5" stroke-linecap="round"/><path d="M97 96c36 8 82 9 117 2" fill="none" stroke="${p.ribbon}" stroke-width="5" opacity=".72"/>`;
  }
  if (look.beard) {
    s += `<path d="M116 184c11 15 25 21 35 21s24-6 35-21c-7 24-19 39-35 39s-28-15-35-39Z" fill="${p.hairLight}" opacity=".9"/><path d="M143 187c4-4 10-4 14 0" fill="none" stroke="${p.hair}" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (look.freckles) {
    s += `<g fill="#cc8b71" opacity=".6"><circle cx="108" cy="175" r="1.6"/><circle cx="116" cy="180" r="1.4"/><circle cx="124" cy="175" r="1.4"/><circle cx="191" cy="175" r="1.6"/><circle cx="183" cy="180" r="1.4"/><circle cx="199" cy="179" r="1.4"/></g>`;
  }
  if (look.camera) {
    s += `<g><path d="M96 249c18 17 46 26 65 35 22-10 48-20 62-36" fill="none" stroke="${p.bag}" stroke-width="7" opacity=".86"/><rect x="109" y="271" width="84" height="48" rx="7" fill="${p.bag}" transform="rotate(-3 151 295)"/><circle cx="151" cy="296" r="16" fill="#3c4858" stroke="#f6e7d2" stroke-width="3" transform="rotate(-3 151 295)"/><circle cx="151" cy="296" r="7" fill="#6f94ab" transform="rotate(-3 151 295)"/><rect x="177" y="272" width="15" height="8" rx="2" fill="#f4d38e" transform="rotate(-3 151 295)"/></g>`;
  }
  return s;
}

function face(p, look, prefix) {
  const eyeColor = p.hair || '#4a3340';
  const sleepy = look.grandpa || look.child;
  const eyeY = 156;
  return `
    <ellipse cx="108" cy="177" rx="15" ry="9" fill="url(#${prefix}-blush)"/>
    <ellipse cx="193" cy="177" rx="15" ry="9" fill="url(#${prefix}-blush)"/>
    <g>
      <ellipse cx="121.5" cy="${eyeY}" rx="6.4" ry="${sleepy ? 8 : 9.2}" fill="${eyeColor}"/>
      <ellipse cx="180.5" cy="${eyeY}" rx="6.4" ry="${sleepy ? 8 : 9.2}" fill="${eyeColor}"/>
      <circle cx="123.7" cy="${eyeY - 3}" r="2.2" fill="#fff" opacity=".92"/>
      <circle cx="182.7" cy="${eyeY - 3}" r="2.2" fill="#fff" opacity=".92"/>
      <circle cx="119.5" cy="${eyeY + 4}" r="1" fill="#fff" opacity=".6"/>
      <circle cx="178.5" cy="${eyeY + 4}" r="1" fill="#fff" opacity=".6"/>
      <path d="M113 146c5-3 11-4 17-1M171 145c6-3 12-2 17 1" fill="none" stroke="${p.hair}" stroke-width="2.6" stroke-linecap="round"/>
    </g>
    <path d="M150 164c-1.4 5-2 8 .5 10 1.4.8 3.3.6 4.4-.2" fill="none" stroke="${p.skinShade}" stroke-width="2.1" stroke-linecap="round" opacity=".8"/>
    <path d="M139 188c3 5 8 7 12 7s9-2 12-7" fill="none" stroke="#b56b64" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M133 190c-1 6 2 10 7 11M170 190c1 6-2 10-7 11" fill="none" stroke="#f2b1a3" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>
  `;
}

export function portraitSVG(id, options = {}) {
  const { className = '', bg = true, framed = true } = options;
  const isHero = id === 'zhixia' || id === 'wanqing';
  let p; let look;
  if (isHero) {
    p = CHARACTERS[id].palette;
    look = HERO_LOOK[id];
  } else {
    const npc = npcProfile(id);
    p = npc.palette; look = npc.look;
  }
  const prefix = `pt-${id}`;
  const bgSvg = bg
    ? `<rect x="0" y="0" width="300" height="320" rx="28" fill="url(#${prefix}-bg)"/><circle cx="220" cy="75" r="102" fill="#fff" opacity=".2"/><circle cx="57" cy="275" r="110" fill="#fff" opacity=".13"/><path d="M0 263c57-38 89-19 136-5 62 20 103-31 164-10v72H0Z" fill="#fff" opacity=".15"/>`
    : '';
  const background = bg
    ? `<defs><linearGradient id="${prefix}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${isHero && id === 'wanqing' ? '#ffdfb5' : '#c5d8eb'}"/><stop offset=".58" stop-color="${isHero && id === 'wanqing' ? '#f6b7a1' : '#a9bddc'}"/><stop offset="1" stop-color="${isHero && id === 'wanqing' ? '#e9a194' : '#8da5cd'}"/></linearGradient></defs>`
    : '';
  return `<svg class="portrait-svg ${className}" viewBox="0 0 300 320" role="img" aria-label="${isHero ? CHARACTERS[id].name : npcProfile(id).name}的画像" xmlns="http://www.w3.org/2000/svg">${background}${defsFor(prefix, p, look)}${bgSvg}${hairBack(p, look, prefix)}${outfitBody(p, look, prefix)}<ellipse cx="150" cy="151" rx="68" ry="79" fill="url(#${prefix}-skin)"/><ellipse cx="81" cy="160" rx="13" ry="19" fill="${p.skin}"/><ellipse cx="219" cy="160" rx="13" ry="19" fill="${p.skin}"/><ellipse cx="81" cy="164" rx="6" ry="10" fill="${p.skinShade}" opacity=".45"/><ellipse cx="219" cy="164" rx="6" ry="10" fill="${p.skinShade}" opacity=".45"/>${frontHair(p, look, prefix)}${face(p, look, prefix)}${accessories(p, look, prefix)}</svg>`;
}

export function portraitMini(id) {
  return `<span class="mini-portrait" data-id="${id}">${portraitSVG(id, { bg: true, framed: false })}</span>`;
}

/** A small full-body silhouette walker for decorative vertical rules / loading. */
export function butterflySvg() {
  return `<svg viewBox="0 0 80 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M40 31c-11-24-29-19-25-3 2 9 14 14 25 3ZM40 31c11-24 29-19 25-3-2 9-14 14-25 3ZM40 31c-13 14-18 27-8 26 8-1 11-14 8-26ZM40 31c13 14 18 27 8 26-8-1-11-14-8-26Z"/><path d="M40 20v17"/></g></svg>`;
}
