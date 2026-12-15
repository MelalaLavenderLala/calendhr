// Calendhr on the web: the same week calendar as the Mac app, in one page.
// Classes are kept in this browser (localStorage). When you sign in, sync.js keeps them in step with
// your account, so the Mac app and this page show the same classes. The saved format is the Mac app's own.
'use strict';

// ---------- Constants ----------

const PALETTE = [
  ['Clay', '#C9805F'], ['Honey', '#CB9D45'], ['Sage', '#7C9E78'], ['Moss', '#939B5A'],
  ['Lake', '#6B90B1'], ['Plum', '#9A7BA4'], ['Rose', '#C98894'], ['Stone', '#8D8984'],
];
const HOUR_STEPS = [40, 48, 56, 68, 84, 104, 128];
const HOUR_NAMES = ['Snug', 'Compact', 'Normal', 'Roomy', 'Spacious', 'Tall', 'Tallest'];
const DEFAULT_HOUR = 56;
const MIN_READABLE = 44;       // a short class is drawn at least this tall, so its name stays readable
const DEFAULTS = {
  appearance: 'light', theme: 'paper', accent: '', weekStartsMonday: false, hourHeight: DEFAULT_HOUR, exactTimes: false,
  resizeChangesTime: true, snapMinutes: 15, newClassMinutes: 60, dimPast: true,
  reminderMinutes: 5, notify: false, sidebar: true,
};

// ---------- Small helpers ----------

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
})).toUpperCase();
const pad = n => String(n).padStart(2, '0');
/// The Mac app only reads real UUIDs, so anything else gets a fresh one.
const validID = v => { const s = String(v || '').toUpperCase(); return /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(s) ? s : uuid(); };

// The app used to be called Homeroom: carry this browser's saved classes and settings over once.
// The old copies stay as they are.
try {
  for (let n = localStorage.length - 1; n >= 0; n--) {
    const key = localStorage.key(n);
    if (key && key.startsWith('homeroom.')) {
      const to = 'calendhr.' + key.slice(9);
      if (localStorage.getItem(to) == null) localStorage.setItem(to, localStorage.getItem(key));
    }
  }
} catch {}
const LS = {
  get(k, d) { try { const v = localStorage.getItem('calendhr.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('calendhr.' + k, JSON.stringify(v)); } catch {} },
};

// ---------- Icons ----------
// One set of line icons, modeled on the Mac app's (SF Symbols), all drawn in the text color.

const svg = (d, cls = '') => `<svg viewBox="0 0 20 20" class="ico ${cls}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const GEAR = '<path d="M10 6.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Zm7.2 4.4-1.5-.3a5.9 5.9 0 0 1-.6 1.5l.9 1.3-1.6 1.6-1.3-.9c-.5.3-1 .5-1.5.6l-.3 1.5H8.7l-.3-1.5a5.9 5.9 0 0 1-1.5-.6l-1.3.9-1.6-1.6.9-1.3a5.9 5.9 0 0 1-.6-1.5l-1.5-.3V8.8l1.5-.3c.1-.5.3-1 .6-1.5l-.9-1.3 1.6-1.6 1.3.9c.5-.3 1-.5 1.5-.6l.3-1.5h2.6l.3 1.5c.5.1 1 .3 1.5.6l1.3-.9 1.6 1.6-.9 1.3c.3.5.5 1 .6 1.5l1.5.3v2.4Z"/>';
const I = {
  gear: GEAR,
  sidebar: '<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M7.5 3.5v13"/>',
  chevronLeft: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
  chevronRight: '<path d="M7.5 4.5 13 10l-5.5 5.5"/>',
  chevronDown: '<path d="M5 7.5l5 5 5-5"/>',
  compress: '<rect x="3" y="7.5" width="14" height="5" rx="1.5"/><path d="M10 1.8v3.6M8.2 3.8 10 5.4l1.8-1.6M10 18.2v-3.6M8.2 16.2 10 14.6l1.8 1.6"/>',
  expand: '<rect x="3" y="5" width="14" height="10" rx="1.5"/><path d="M10 7.3v5.4M8.4 8.9 10 7.3l1.6 1.6M8.4 11.1 10 12.7l1.6-1.6"/>',
  ruler: '<rect x="2.5" y="6.5" width="15" height="7" rx="1.5"/><path d="M5.5 6.5v3M8.5 6.5v2M11.5 6.5v3M14.5 6.5v2"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
  pencil: '<path d="M13.6 3.6a1.8 1.8 0 0 1 2.6 2.6L7 15.4l-3.4.9.9-3.4z"/><path d="M12.3 4.9l2.8 2.8"/>',
  trash: '<path d="M3.8 5.5h12.4M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5"/><path d="M5.3 5.5l.8 10.6a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4l.8-10.6"/><path d="M8.4 8.5v6M11.6 8.5v6"/>',
  copy: '<rect x="7" y="2.8" width="9.5" height="11" rx="1.8"/><path d="M13 14.5v.8a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8V8a1.8 1.8 0 0 1 1.8-1.8H7"/>',
  check: '<path d="M4.5 10.5l3.6 3.6 7.4-8.2"/>',
  video: '<rect x="2.3" y="5.3" width="10.7" height="9.4" rx="2.2"/><path d="M13 8.7l4.2-2.4v7.4L13 11.3"/>',
  link: '<path d="M8.6 11.4a3 3 0 0 0 4.2 0l2.7-2.7a3 3 0 0 0-4.2-4.2l-1.1 1.1"/><path d="M11.4 8.6a3 3 0 0 0-4.2 0l-2.7 2.7a3 3 0 0 0 4.2 4.2l1.1-1.1"/>',
  arrowUpRight: '<path d="M6 14 14 6M7.5 6H14v6.5"/>',
  circle: '<circle cx="10" cy="10" r="6.8"/>',
  checkCircle: '<circle cx="10" cy="10" r="7.5" fill="currentColor" stroke="none"/><path d="M6.8 10.2l2.2 2.2 4.3-4.6" stroke="var(--paper)" stroke-width="1.8"/>',
  arrowCircle: '<circle cx="10" cy="10" r="7"/><path d="M6.8 10h6.2M10.5 7.4 13 10l-2.5 2.6"/>',
  xmark: '<path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>',
  repeat: '<path d="M15.6 10a5.6 5.6 0 1 1-1.7-4"/><path d="M14.4 2.8v3.6h-3.6"/>',
  warn: '<path d="M8.7 3.8a1.5 1.5 0 0 1 2.6 0l6 10.6a1.5 1.5 0 0 1-1.3 2.2H4a1.5 1.5 0 0 1-1.3-2.2z"/><path d="M10 8v3.6M10 14.2v.1"/>',
  warnFill: '<path d="M8.7 3.8a1.5 1.5 0 0 1 2.6 0l6 10.6a1.5 1.5 0 0 1-1.3 2.2H4a1.5 1.5 0 0 1-1.3-2.2z" fill="currentColor"/><path d="M10 8v3.6M10 14.2v.1" stroke="var(--paper)" stroke-width="1.8"/>',
  cup: '<path d="M4.5 6.5h9v3.8a4.5 4.5 0 0 1-9 0z"/><path d="M13.5 7.6h1a2 2 0 0 1 0 4h-1.3"/><path d="M2.8 16.5h14.4"/>',
  eye: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.5"/>',
  eyeSlash: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.5"/><path d="M3.5 3.5l13 13"/>',
  person: '<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="8.2" r="2.6"/><path d="M5 15.5c1.2-2 2.9-3 5-3s3.8 1 5 3"/>',
  calendar: '<rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M3 8.5h14M7 2.8v3M13 2.8v3"/>',
  updown: '<path d="M10 3v14M7 6l3-3 3 3M7 14l3 3 3-3"/>',
  bell: '<path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.2 1.5H4.3z"/><path d="M8.3 17a1.8 1.8 0 0 0 3.4 0"/>',
  help: '<circle cx="10" cy="10" r="7.5"/><path d="M7.9 7.9a2.2 2.2 0 0 1 4.2.8c0 1.5-2.1 1.9-2.1 3.1"/><circle cx="10" cy="14.2" r=".6" fill="currentColor" stroke="none"/>',
  tray: '<path d="M3 11.5 5 4.5h10l2 7v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5z"/><path d="M3 11.5h4l1 2h4l1-2h4"/>',
};
const icon = (name, cls) => svg(I[name], cls);
const EYE = icon('eye'), EYE_OFF = icon('eyeSlash');
const ICONS = {
  account: icon('person'), general: icon('gear'), calendar: icon('calendar'),
  resizing: icon('updown'), reminders: icon('bell'), backup: icon('tray'), help: icon('help'),
};
/// Fills the icons written into the page as <span data-icon="name">.
function fillStaticIcons() { document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); }); }

// ---------- Dates ----------

const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const weekday = k => dateOf(k).getDay() + 1;  // 1 = Sunday
const at = (k, m) => { const d = dateOf(k); d.setMinutes(m); return d; };
const todayKey = () => keyOf(new Date());
const weekdayOrder = () => S.settings.weekStartsMonday ? [2, 3, 4, 5, 6, 7, 1] : [1, 2, 3, 4, 5, 6, 7];
function startOfWeek(k) {
  const wd = weekday(k);
  return addDays(k, -(S.settings.weekStartsMonday ? (wd + 5) % 7 : wd - 1));
}

const fmtTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const fmtHour = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
const fmt = (d, o) => new Intl.DateTimeFormat(undefined, o).format(d);
const clock = m => fmtTime.format(new Date(2000, 0, 1, Math.floor(m / 60) % 24, m % 60));
const range = (s, e) => `${clock(s)} – ${clock(e)}`;
const duration = m => { const h = Math.floor(m / 60), r = m % 60; return h === 0 ? `${r} min` : r === 0 ? `${h} hr` : `${h} hr ${r} min`; };
const hourLabel = h => h === 12 ? 'Noon' : fmtHour.format(new Date(2000, 0, 1, h));
const shortDay = k => fmt(dateOf(k), { weekday: 'short', month: 'short', day: 'numeric' });
const wdName = wd => fmt(new Date(2023, 0, wd), { weekday: 'short' });  // Jan 1 2023 was a Sunday
const joinedList = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1] : (a[0] || '');
const spelled = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n] || String(n);

// ---------- Colors ----------

function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(a, b, f) {  // f = how much of b
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - f) + y[i] * f).toString(16).padStart(2, '0')).join('');
}
const pIndex = i => ((i % PALETTE.length) + PALETTE.length) % PALETTE.length;
// A class color is a palette slot (0–7) or, from the color wheel, any color: stored in the same number
// as CUSTOM + 0xRRGGBB, so the saved file and sync stay the same shape.
const CUSTOM = 0x1000000;
const isCustom = i => i >= CUSTOM && i < CUSTOM * 2;
const customIndex = hex => CUSTOM + parseInt(hex.slice(1), 16);
const colorOf = i => isCustom(i) ? '#' + (i - CUSTOM).toString(16).padStart(6, '0').toUpperCase() : PALETTE[pIndex(i)][1];
const HEX = /^#[0-9A-F]{6}$/i;
function isDark() {
  const a = S.settings.appearance;
  return a === 'dark' || (a === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}
// Themes are whole looks: fonts, corners, buttons and a few touches of their own (ruled notebook
// paper, typewriter labels…), each in a light and a dark version. Colors: page, sidebar, today, lines,
// ink (three strengths), accent, accent on ink. Same as the Mac app. The fonts come with every Mac;
// other computers fall back to the nearest thing they have.
const SYS_SERIF = '"New York", ui-serif, "Iowan Old Style", Georgia, serif';
const SYS_SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif';
const AVENIR = '"Avenir Next", Avenir, "Segoe UI", "Nunito", system-ui, sans-serif';
const THEMES = {
  paper:      { name: 'Paper', display: SYS_SERIF, body: SYS_SANS, corners: 1,
                light: ['#FBF8F3', '#F3EEE6', '#F9F2E7', '#EAE3D8', '#3A332D', '#887E75', '#B8AEA3', '#BF6449', '#F3B7A0'],
                dark:  ['#201D1A', '#1A1816', '#25211D', '#2F2A25', '#EAE2D7', '#9E948A', '#675F57', '#D9876B', '#A9492F'] },
  notebook:   { name: 'Notebook', display: 'Noteworthy, "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive', body: AVENIR, corners: .5,
                light: ['#FDFBF5', '#F6F2E6', '#F8F3E6', '#E4E0D2', '#26314A', '#6E7690', '#A9AEBE', '#3C6DB4', '#BCD1F0'],
                dark:  ['#1E2622', '#19201C', '#232C27', '#2E3832', '#E9EEE6', '#9DA89F', '#5F6B63', '#8FB8E8', '#2F5C94'] },
  typewriter: { name: 'Typewriter', display: '"American Typewriter", "Courier Prime", "Courier New", monospace', body: '"American Typewriter", "Courier Prime", "Courier New", monospace', corners: 0,
                light: ['#F3F0E8', '#E9E5DA', '#EEEADF', '#D8D2C4', '#1F1D1A', '#6D675E', '#A8A196', '#C2392C', '#F2B3AB'],
                dark:  ['#171615', '#121110', '#1D1B19', '#2C2925', '#ECE6DA', '#9A9387', '#625C53', '#E8685B', '#8E2A20'] },
  studio:     { name: 'Studio', display: AVENIR, body: AVENIR, corners: 1.7,
                light: ['#F7F7FA', '#EEEEF4', '#F1F0F8', '#E2E1EA', '#22212C', '#74727F', '#AEACB8', '#6E5BD0', '#CEC6F2'],
                dark:  ['#16151C', '#121117', '#1C1B24', '#282633', '#E9E8F0', '#9897A6', '#5D5B6A', '#A596F0', '#4E3EAE'] },
  library:    { name: 'Library', display: 'Baskerville, "Libre Baskerville", "Baskerville Old Face", Georgia, serif', body: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif', corners: .4,
                light: ['#F7F1E6', '#EDE4D3', '#F2EADB', '#E2D6C1', '#36291F', '#85735F', '#B9A891', '#9C3D33', '#E7B3A9'],
                dark:  ['#1F1914', '#1A1511', '#261F18', '#33291F', '#EDE1CF', '#A59580', '#6B5D4C', '#D07A6C', '#8A3028'] },
};
const curTheme = () => THEMES[S.settings.theme] || THEMES.paper;
const THEME_VARS = ['--paper', '--sidebar', '--today', '--line', '--ink', '--ink-soft', '--ink-faint', '--accent', '--accent-on-ink'];
// The theme color from the wheel tints the whole theme: page, sidebar, lines, text and buttons, each a
// soft mix of your color into the right light or dark base. The theme's fonts and shapes stay. Same as the Mac app.
// Dark or white text, whichever reads better on a filled color (WCAG contrast).
function onColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff';
  const n = parseInt(m[1], 16), lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0625 ? '#fff' : '#1d1a17';
}
function tintedColors(c, dark) {
  return dark
    ? [mix(c, '#161616', 0.9), mix(c, '#111111', 0.9), mix(c, '#1C1C1C', 0.86), mix(c, '#262626', 0.84),
       mix(c, '#F0F0F0', 0.88), mix(c, '#999999', 0.84), mix(c, '#5A5A5A', 0.84), mix(c, '#FFFFFF', 0.2), mix(c, '#000000', 0.35)]
    : [mix(c, '#FFFFFF', 0.94), mix(c, '#FFFFFF', 0.87), mix(c, '#FFFFFF', 0.9), mix(c, '#DDDDDD', 0.8),
       mix(c, '#1A1A1A', 0.82), mix(c, '#777777', 0.8), mix(c, '#B0B0B0', 0.8), c, mix(c, '#FFFFFF', 0.6)];
}
const themeColors = () => {
  const acc = HEX.test(S.settings.accent || '') ? S.settings.accent : null;
  return acc ? tintedColors(acc, isDark()) : curTheme()[isDark() ? 'dark' : 'light'];
};
function evVars(i) {
  const c = colorOf(i), dark = isDark();
  const paper = themeColors()[0];
  const fill = mix(c, paper, dark ? 0.68 : 0.78), strong = mix(c, paper, dark ? 0.58 : 0.70);
  const ink = mix(c, dark ? '#F6EFE6' : '#2A231E', 0.55);
  return `--c:${c};--fill:${fill};--fill-strong:${strong};--evink:${ink}`;
}

// ---------- State ----------

const S = {
  events: [],
  homework: [],
  dismissedBanners: new Set(),
  hidden: new Set(LS.get('hidden', [])),
  settings: Object.assign({}, DEFAULTS, LS.get('settings', {})),
  weekStart: null,
  focusKey: todayKey(),
  popoverId: null,
  undo: [], redo: [],
  drag: null,
  pending: null,
  toast: null,
  editor: null,
  placed: new Map(),
  acct: { mode: 'in', show: false, email: '' },   // the sign-in form: signing in or making an account
};

function loadLocal() {
  const f = LS.get('classes', null);
  S.events = f && Array.isArray(f.events) ? f.events.map(normalizeEvent).filter(Boolean) : [];
  S.homework = f && Array.isArray(f.homework) ? f.homework.map(normalizeHomework).filter(Boolean) : [];
  if (f && JSON.stringify(f.events) !== JSON.stringify(S.events)) LS.set('classes', saveFile());  // keep fixed-up IDs stable
}

/// Fills in every field the Mac app expects, so the same file works in both.
function normalizeEvent(e) {
  if (!e || typeof e.name !== 'string' || typeof e.date !== 'string') return null;
  const out = {
    id: validID(e.id),
    name: e.name, topic: e.topic || '', colorIndex: Number(e.colorIndex) || 0,
    date: e.date, start: Number(e.start) || 0, end: Number(e.end) || 0,
    repeatsWeekly: !!e.repeatsWeekly, weekdays: Array.isArray(e.weekdays) ? e.weekdays.map(Number) : [],
    exceptions: Array.isArray(e.exceptions) ? e.exceptions.map(String) : [],
    links: Array.isArray(e.links) ? e.links.map(l => ({ id: validID(l.id), label: String(l.label || ''), url: String(l.url || '') })) : [],
    notes: e.notes || '',
  };
  if (e.until) out.until = e.until;
  if (e.boxMinutes) out.boxMinutes = Number(e.boxMinutes);
  if (out.end <= out.start) out.end = out.start + 60;
  return out;
}

/// The saved file; the settings in it are the ones that follow you to the Mac app and other browsers.
const saveFile = () => ({ version: 1, events: S.events, homework: S.homework, settings: syncedSettings() });

// Synced everywhere you sign in. Reminders and the sidebar stay per device (notifications and screen size differ).
const SYNCED = ['appearance', 'theme', 'accent', 'weekStartsMonday', 'hourHeight', 'exactTimes', 'newClassMinutes', 'dimPast', 'resizeChangesTime', 'snapMinutes'];
const VALID = {
  appearance: v => ['light', 'dark', 'system'].includes(v),
  theme: v => typeof v === 'string' && v in THEMES,
  accent: v => v === '' || (typeof v === 'string' && HEX.test(v)),
  weekStartsMonday: v => typeof v === 'boolean',
  hourHeight: v => HOUR_STEPS.includes(v),
  exactTimes: v => typeof v === 'boolean',
  newClassMinutes: v => [30, 45, 60, 90, 120].includes(v),
  dimPast: v => typeof v === 'boolean',
  resizeChangesTime: v => typeof v === 'boolean',
  snapMinutes: v => [5, 10, 15, 30].includes(v),
};
function syncedSettings() {
  const out = {};
  for (const k of SYNCED) out[k] = S.settings[k];
  out.hidden = [...S.hidden].sort();
  return out;
}
/// Settings that came from your account; returns whether anything changed.
function applySyncedSettings(st) {
  if (!st || typeof st !== 'object') return false;
  let changed = false;
  const wasMonday = S.settings.weekStartsMonday;
  for (const k of SYNCED) {
    if (k in st && VALID[k](st[k]) && S.settings[k] !== st[k]) { S.settings[k] = st[k]; changed = true; }
  }
  if (Array.isArray(st.hidden)) {
    const h = st.hidden.map(String).sort();
    if (JSON.stringify(h) !== JSON.stringify([...S.hidden].sort())) { S.hidden = new Set(h); LS.set('hidden', h); changed = true; }
  }
  if (changed) {
    LS.set('settings', S.settings);
    if (wasMonday !== S.settings.weekStartsMonday) { S.weekStart = startOfWeek(S.focusKey); mmMonth = null; }
  }
  return changed;
}
const pushSettings = () => window.CalendhrSync?.push(saveFile());

/// Every change goes through here, so Undo can take it back and sync can send it.
const snapshot = () => JSON.stringify({ e: S.events, h: S.homework });
function restore(json) { const v = JSON.parse(json); S.events = v.e; S.homework = v.h; }
function change(fn) {
  S.undo.push(snapshot());
  if (S.undo.length > 60) S.undo.shift();
  S.redo = [];
  fn(S.events);
  persist();
}
function persist(fromRemote = false) {
  LS.set('classes', saveFile());
  if (!fromRemote) window.CalendhrSync?.push(saveFile());
  scheduleReminders();
  render();
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(snapshot());
  restore(S.undo.pop());
  persist(); toast('Undone', false);
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(snapshot());
  restore(S.redo.pop());
  persist(); toast('Redone', false);
}

function setSetting(k, v) {
  S.settings[k] = v;
  LS.set('settings', S.settings);
  if (SYNCED.includes(k)) pushSettings();
}

// ---------- Queries ----------

const eventKey = e => e.name.trim().toLowerCase();
function occurs(e, k) {
  if (!e.repeatsWeekly) return e.date === k;
  return k >= e.date && (!e.until || k <= e.until) && e.weekdays.includes(weekday(k)) && !e.exceptions.includes(k);
}
function occ(e, day) {
  return {
    event: e, day, start: e.start, end: e.end,
    id: e.repeatsWeekly ? `${e.id}|${day}` : e.id,
    startDate: at(day, e.start), endDate: at(day, e.end),
  };
}
function occurrences(k, includeHidden = false) {
  return S.events.filter(e => (includeHidden || !S.hidden.has(eventKey(e))) && occurs(e, k))
    .map(e => occ(e, k)).sort((a, b) => a.start - b.start);
}
const weekDays = () => Array.from({ length: 7 }, (_, i) => addDays(S.weekStart, i));

/// Lays out the week (the Mac app's rules): late classes continue at the top of the next day, overlaps come
/// from real times, and side-by-side columns use the drawn size so blocks never cover each other.
function layout(days, minMinutes) {
  const res = { placed: [], overlaps: [] };
  days.forEach((k, i) => {
    let pieces = occurrences(k).map(o => ({ occ: o, top: o.start, bottom: Math.min(o.end, 1440), cont: false }));
    pieces = pieces.concat(occurrences(addDays(k, -1)).filter(o => o.end > 1440)
      .map(o => ({ occ: o, top: 0, bottom: o.end - 1440, cont: true })));
    for (const p of pieces) {
      const box = !p.cont && p.occ.event.boxMinutes ? Math.min(p.top + p.occ.event.boxMinutes, 1440) : 0;
      p.vb = Math.max(p.bottom, p.top + minMinutes, box);
    }
    const overlapping = new Set();
    for (let a = 0; a < pieces.length; a++) for (let b = a + 1; b < pieces.length; b++) {
      const lo = Math.max(pieces[a].top, pieces[b].top), hi = Math.min(pieces[a].bottom, pieces[b].bottom);
      if (lo < hi) { overlapping.add(a); overlapping.add(b); res.overlaps.push({ day: i, from: lo, to: hi }); }
    }
    const order = pieces.map((_, j) => j).sort((a, b) => pieces[a].top - pieces[b].top || pieces[b].vb - pieces[a].vb);
    let group = [], groupEnd = -1;
    const flush = () => {
      const colEnds = [], assigned = [];
      for (const j of group) {
        let c = colEnds.findIndex(end => end <= pieces[j].top);
        if (c < 0) { colEnds.push(pieces[j].vb); c = colEnds.length - 1; } else colEnds[c] = pieces[j].vb;
        assigned.push([j, c]);
      }
      for (const [j, c] of assigned) {
        const p = pieces[j];
        res.placed.push({ occ: p.occ, dayIndex: i, col: c, cols: colEnds.length, top: p.top, bottom: p.bottom,
          cont: p.cont, overlaps: overlapping.has(j), id: p.cont ? p.occ.id + '|after-midnight' : p.occ.id });
      }
      group = [];
    };
    for (const j of order) {
      if (group.length && pieces[j].top >= groupEnd) { flush(); groupEnd = -1; }
      group.push(j); groupEnd = Math.max(groupEnd, pieces[j].vb);
    }
    if (group.length) flush();
  });
  return res;
}

function upcoming(now, limit, days = 14, includeHidden = false) {
  const out = [], today = keyOf(now);
  for (let i = -1; i < days && out.length < limit; i++) {
    out.push(...occurrences(addDays(today, i), includeHidden).filter(o => o.endDate > now));
  }
  return out.slice(0, limit);
}

function classSummaries() {
  const map = new Map();
  for (const e of S.events) { const k = eventKey(e); if (!map.has(k)) map.set(k, []); map.get(k).push(e); }
  return [...map.keys()].sort().map(k => {
    const list = map.get(k), first = list[0];
    const withLinks = list.find(e => e.links.length) || first;
    const days = new Set(list.filter(e => e.repeatsWeekly).flatMap(e => e.weekdays));
    const names = weekdayOrder().filter(d => days.has(d)).map(wdName);
    const schedule = names.length ? names.join(' · ') : (list.length === 1 ? 'Once' : `${list.length} times`);
    return { id: k, name: first.name, colorIndex: first.colorIndex, schedule, links: withLinks.links };
  });
}

function repeatText(e) {
  let s = 'Every ' + joinedList(weekdayOrder().filter(d => e.weekdays.includes(d)).map(wdName));
  if (e.until) s += ' until ' + fmt(dateOf(e.until), { month: 'short', day: 'numeric' });
  return s;
}

// ---------- Links ----------

function normalizedURL(raw) {
  const s = (raw || '').trim();
  if (!s) return '';
  if (s.includes('://') || s.startsWith('mailto:') || s.startsWith('tel:')) return s;
  return 'https://' + s;
}
/// Only ordinary links open: never javascript:, data: or vbscript: (a shared or imported file could carry one).
function safeURL(u) {
  try {
    const p = new URL(u);
    return ['javascript:', 'data:', 'vbscript:'].includes(p.protocol) ? null : p.href;
  } catch { return null; }
}
const linkHost = l => { try { return new URL(l.url).host.replace(/^www\./, ''); } catch { return l.url; } };
const linkTitle = l => l.label || linkHost(l);
const isVideo = l => ['zoom', 'meet.google', 'teams', 'webex', 'whereby'].some(x => l.url.toLowerCase().includes(x));
function openLink(l) { const u = safeURL(l.url); if (u) window.open(u, '_blank', 'noopener'); }
function linkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)"'\]])/g, m => {
    const u = safeURL(m.replace(/&amp;/g, '&'));
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${m}</a>` : m;
  });
}

// ---------- Toast ----------

function toast(text, undoable = true) {
  const id = Math.random();
  S.toast = { id, text, undoable };
  const wrap = $('#toast-wrap');
  wrap.innerHTML = `<div class="toast" role="status"><span>${esc(text)}</span>${undoable ? '<button class="hover-btn" id="toast-undo">Undo</button>' : ''}</div>`;
  $('#toast-undo')?.addEventListener('click', () => { undo(); });
  setTimeout(() => { if (S.toast?.id === id) { S.toast = null; wrap.innerHTML = ''; } }, 5000);
}

// ---------- Theme ----------

function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const c = themeColors();
  const t = curTheme(), root = document.documentElement;
  THEME_VARS.forEach((v, i) => root.style.setProperty(v, c[i]));
  root.style.setProperty('--on-accent', onColor(c[7]));
  root.style.setProperty('--serif', t.display);
  root.style.setProperty('--sans', t.body);
  root.style.setProperty('--rs', t.corners);
  root.dataset.look = S.settings.theme in THEMES ? S.settings.theme : 'paper';
  $('meta[name="theme-color"]').content = c[0];
  document.documentElement.style.setProperty('--hour', S.settings.hourHeight + 'px');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.settings.appearance === 'system') render(); });

// ---------- Rendering ----------

const hh = () => S.settings.hourHeight;
const minMinutes = () => Math.ceil(MIN_READABLE / hh() * 60);
const snapM = () => S.settings.snapMinutes;
const snap = m => Math.round(m / snapM()) * snapM();

function render() {
  applyTheme();
  $('#app').classList.toggle('no-sidebar', !S.settings.sidebar);
  renderTop();
  renderSoon();
  renderDayHeader();
  renderGutter();
  renderGrid();
  renderSidebar();
  // With no class picked (a second click on it, say), its details close too.
  if (S.popoverId) renderPopover(); else $('#popover').hidden = true;
}

function renderTop() {
  const days = weekDays(), first = dateOf(days[0]), last = dateOf(days[6]);
  const sameMonth = first.getMonth() === last.getMonth();
  const main = sameMonth ? fmt(first, { month: 'long' }) : `${fmt(first, { month: 'short' })} – ${fmt(last, { month: 'short' })}`;
  $('#week-title').innerHTML = `${esc(main)} <span class="yr">${last.getFullYear()}</span>`;
  $('#today-btn').disabled = S.weekStart === startOfWeek(todayKey());
  const z = HOUR_STEPS.indexOf(hh());
  $('#zoom-out').disabled = hh() <= HOUR_STEPS[0];
  $('#zoom-in').disabled = hh() >= HOUR_STEPS[HOUR_STEPS.length - 1];
  $('#exact-btn').setAttribute('aria-pressed', String(S.settings.exactTimes));
  const note = $('#week-note');
  const any = days.some(k => occurrences(k).length);
  note.classList.remove('warn');
  if (S.settings.exactTimes && any) {
    const n = layout(days, 0).overlaps.length;
    note.innerHTML = (n === 0 ? icon('check', 'inline') + ' Exact times · no overlaps this week'
      : icon('warn', 'inline') + ` Exact times · ${spelled(n).toLowerCase()} overlap${n === 1 ? '' : 's'} this week`);
    if (n) note.classList.add('warn');
  } else if (!any) {
    note.innerHTML = icon('cup', 'inline') + ' ' + (S.events.length ? 'A quiet week. Click any time to add a class.' : 'Your week is wide open. Click any time to add a class.');
  } else note.textContent = '';
  void z;
}

function renderDayHeader() {
  const today = todayKey();
  const sbw = $('#grid-scroll').offsetWidth - $('#grid-scroll').clientWidth;
  $('#dayheader').style.setProperty('--sbw', sbw + 'px');
  $('#dayheader').innerHTML = '<div class="spacer"></div>' + weekDays().map(k => {
    const d = dateOf(k);
    const cls = k === today ? 'today' : k < today ? 'past' : '';
    return `<div class="dh ${cls}"><span class="wd">${esc(fmt(d, { weekday: 'short' }))}</span><span class="dn">${d.getDate()}</span></div>`;
  }).join('');
}

function nowMinutes() { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); }

function renderGutter() {
  const showsNow = weekDays().includes(todayKey());
  const nm = nowMinutes();
  let html = '';
  for (let h = 1; h < 24; h++) {
    if (showsNow && Math.abs(nm - h * 60) < 16) continue;  // the hour steps aside for the current time
    html += `<div class="hl ${h === 12 ? 'noon' : ''}" style="top:${h * hh()}px">${esc(hourLabel(h))}</div>`;
  }
  if (showsNow) html += `<div class="now-label" style="top:${nm / 60 * hh()}px">${esc(fmtTime.format(new Date()))}</div>`;
  $('#gutter').innerHTML = html;
}

function renderGrid() {
  const daysEl = $('#days');
  const days = weekDays(), colW = daysEl.clientWidth / 7, H = hh(), exact = S.settings.exactTimes;
  daysEl.classList.toggle('exact', exact);
  const lay = layout(days, minMinutes());
  S.placed = new Map(lay.placed.map(p => [p.id, p]));
  const today = todayKey();
  let html = '';
  const ti = days.indexOf(today);
  if (ti >= 0) html += `<div class="today-col" style="left:${ti * colW}px;width:${colW}px"></div>`;

  for (const p of lay.placed) html += eventHTML(p, days, colW, H, exact);

  if (exact) for (const r of lay.overlaps) {
    const y = r.from / 60 * H, h = Math.max((r.to - r.from) / 60 * H, 4);
    html += `<div class="overlap-bar" style="left:${r.day * colW + colW - 7}px;top:${y}px;height:${h}px" title="Overlap, ${esc(range(r.from, r.to))}"></div>`;
  }
  // The time line runs behind classes (one that's on now tints the part that's passed); the dot stays on top.
  if (ti >= 0) html += `<div class="now-line" style="left:${ti * colW}px;width:${colW}px;top:${nowMinutes() / 60 * H - 0.75}px"></div>`
    + `<div class="now-dot" style="left:${ti * colW}px;top:${nowMinutes() / 60 * H}px"></div>`;
  daysEl.innerHTML = html;
}

function eventHTML(p, days, colW, H, exact) {
  const o = p.occ, e = o.event;
  let dayIdx = p.dayIndex, start = p.top, end = p.bottom, col = p.col, cols = p.cols, shownEnd = o.end;
  let shownStart = p.cont ? o.start : p.top;
  const pend = S.pending && S.pending.occ.id === o.id && !p.cont ? S.pending : null;
  if (pend) {
    dayIdx = days.indexOf(pend.day); start = pend.start; end = Math.min(pend.end, 1440); shownEnd = pend.end;
    shownStart = pend.start; col = 0; cols = 1;
    if (dayIdx < 0) return '';
  }
  const timeEnd = end;
  if (!p.cont && e.boxMinutes) end = Math.max(end, Math.min(start + e.boxMinutes, 1440));
  const usable = exact ? colW - 10 : colW, w = usable / cols, room = exact ? 7 : 0;
  const x = dayIdx * colW + col * w + room;
  const y = start / 60 * H;
  const h = Math.max((end - start) / 60 * H - 2, MIN_READABLE - 2);
  const cardW = Math.max(w - 6 - room, 12);
  const compact = h < 40, tall = h > 70;
  const selected = S.popoverId === p.id;
  const past = S.settings.dimPast && o.endDate < new Date();
  const timeText = p.cont ? `until ${clock(shownEnd)}` : (compact ? clock(shownStart) : range(shownStart, shownEnd));
  const repeat = e.repeatsWeekly && !compact ? ' ' + icon('repeat', 'tiny') : '';
  const z = selected ? 50 : 1 + Math.round(start / 20);
  const vars = evVars(e.colorIndex);
  const nowM = nowMinutes(), nowIn = !pend && days[dayIdx] === todayKey() && nowM >= start && nowM < timeEnd;
  const nowVar = nowIn ? `;--now:${(nowM - start) / 60 * H}px` : '';
  let out = `<div class="ev ${compact ? 'compact' : ''} ${tall ? 'tall' : ''} ${selected ? 'selected' : ''} ${past ? 'past' : ''} ${nowIn ? 'now-in' : ''}"
    data-pid="${esc(p.id)}" style="${vars}${nowVar};left:${x + 2}px;top:${y}px;width:${cardW}px;height:${h}px;z-index:${z}"
    title="${esc(e.name)}, ${esc(range(o.start, o.end))}" role="button" tabindex="0"
    aria-label="${esc(e.name)}, ${esc(range(o.start, o.end))}${exact && p.overlaps ? ', overlaps another class' : ''}">
    <div class="body"><div class="name">${esc(e.name)}</div><div class="time">${esc(timeText)}${repeat}</div>
    ${!compact && e.topic && h > 62 ? `<div class="topic">${esc(e.topic)}</div>` : ''}</div>
    ${exact && p.overlaps ? `<span class="warn">${icon('warnFill')}</span>` : ''}
    ${!p.cont && o.end <= 1440 ? '<div class="resize" data-resize="1"></div>' : ''}
  </div>`;
  if (exact) {
    const bh = Math.max((timeEnd - start) / 60 * H - 1, 3);
    const open = (p.cont ? ' open-top' : '') + (!p.cont && o.end > 1440 ? ' open-bottom' : '');
    out += `<div class="bracket${open}" data-bracket="${esc(p.id)}" style="--c:${colorOf(e.colorIndex)};left:${x + 2 - room}px;top:${y}px;height:${bh}px"></div>`;
  }
  return out;
}

// ---------- Sidebar ----------

function renderSidebar() {
  const now = new Date(), hour = now.getHours();
  const hello = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = occurrences(todayKey()), left = today.filter(o => o.endDate > now).length;
  const summary = !today.length ? 'No classes today.' : left === 0 ? "That's everything for today."
    : `${spelled(left)} ${left === 1 ? 'class' : 'classes'} left today.`;
  $('#greeting').innerHTML = `<div class="hello">${hello}</div>
    <div class="date">${esc(fmt(now, { weekday: 'long', month: 'long', day: 'numeric' }))}</div>
    <div class="summary">${esc(summary)}</div>`;

  const up = upcoming(now, 5);
  let html = '<div class="section-label">Up next</div>';
  if (!up.length) {
    html += `<div class="empty-note">${S.events.length ? 'Nothing in the next two weeks.' : 'Your next class will show up here, ready to join.'}</div>`;
  } else {
    const n = up[0], e = n.event, live = n.startDate <= now;
    const link = e.links[0];
    html += `<div class="next-card" style="--c:${colorOf(e.colorIndex)}">
      <div class="name">${esc(e.name)}</div>
      <div class="when">${live ? '<span class="live">Live now</span> · ' : esc(whenText(n, now)) + ' · '}${esc(range(n.start, n.end))}</div>
      ${e.topic ? `<div class="topic">${esc(e.topic)}</div>` : ''}
      ${link ? `<button class="cozy primary" style="--btn:${colorOf(e.colorIndex)};--on-btn:${onColor(colorOf(e.colorIndex))}" data-join="0">${icon(isVideo(link) ? 'video' : 'arrowUpRight')}${isVideo(link) ? 'Join class' : 'Open link'}</button>` : ''}
    </div>`;
    if (up.length > 1) {
      html += '<div class="up-list">' + up.slice(1).map((u, i) => `<button class="up-row" data-up="${i + 1}" style="--c:${colorOf(u.event.colorIndex)}">
        <span class="d">${esc(fmt(dateOf(u.day), { weekday: 'short' }))}</span><span class="dot"></span>
        <span class="n">${esc(u.event.name)}</span><span class="t">${esc(clock(u.start))}</span></button>`).join('') + '</div>';
    }
  }
  const upEl = $('#upnext');
  upEl.innerHTML = html;
  upEl.querySelector('[data-join]')?.addEventListener('click', () => openLink(up[0].event.links[0]));
  upEl.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => reveal(up[+b.dataset.up])));
  upEl.querySelector('.next-card .name')?.addEventListener('click', () => reveal(up[0]));

  renderHomework();
  renderMiniMonth();
  renderClassList();
}

function whenText(o, now) {
  const mins = Math.round((o.startDate - now) / 60000);
  if (mins < 60) return `In ${Math.max(mins, 1)} min`;
  const k = o.day, t = todayKey();
  if (k === t) return 'Today';
  if (k === addDays(t, 1)) return 'Tomorrow';
  return fmt(dateOf(k), { weekday: 'long' });
}

let mmMonth = null;  // first day of the month shown in the mini calendar
function renderMiniMonth() {
  if (!mmMonth) { const d = dateOf(S.focusKey); mmMonth = keyOf(new Date(d.getFullYear(), d.getMonth(), 1)); }
  const m = dateOf(mmMonth), today = todayKey();
  const gridStart = startOfWeek(mmMonth);
  const week = new Set(weekDays());
  let cells = weekdayOrder().map(wd => `<div class="mm-wd">${esc(wdName(wd).slice(0, 1))}</div>`).join('');
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      const k = addDays(gridStart, r * 7 + c), d = dateOf(k);
      const first = occurrences(k)[0];
      const cls = [k === today ? 'today' : '', d.getMonth() !== m.getMonth() ? 'out' : '', week.has(k) ? 'mm-week-on' : ''].join(' ');
      cells += `<button class="mm-day ${cls}" data-day="${k}" aria-label="${esc(fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }))}"
        style="${first ? '--c:' + colorOf(first.event.colorIndex) : ''}"><span class="num">${d.getDate()}</span><span class="dot"></span></button>`;
    }
  }
  const el = $('#minimonth');
  el.innerHTML = `<div class="mm-head"><span class="m">${esc(fmt(m, { month: 'long' }))}</span><span class="y">${m.getFullYear()}</span>
    <button class="hover-btn" data-mm="-1" aria-label="Previous month" title="Previous month">${icon('chevronLeft')}</button>
    <button class="hover-btn" data-mm="1" aria-label="Next month" title="Next month">${icon('chevronRight')}</button></div>
    <div class="mm-grid">${cells}</div>`;
  el.querySelectorAll('[data-mm]').forEach(b => b.addEventListener('click', () => {
    const d = dateOf(mmMonth); d.setMonth(d.getMonth() + Number(b.dataset.mm)); mmMonth = keyOf(d); renderMiniMonth();
  }));
  el.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => jump(b.dataset.day)));
}

function renderClassList() {
  const list = classSummaries();
  const el = $('#classlist');
  if (!list.length) {
    el.innerHTML = '<div class="section-label">Classes</div><div class="empty-note">Each class you add gets a row here. You can hide one for a while, or change its color.</div><button class="hover-btn import-link">Import from a calendar…</button>';
    el.querySelector('.import-link').onclick = importCalendar;
    return;
  }
  el.innerHTML = '<div class="section-label">Classes</div>' + list.map(s => {
    const hid = S.hidden.has(s.id);
    return `<div class="class-row ${hid ? 'hidden-class' : ''}" data-key="${esc(s.id)}">
      <button class="swatch" style="--c:${colorOf(s.colorIndex)}" data-color title="Change ${esc(s.name)}'s color" aria-label="Change ${esc(s.name)}'s color"></button>
      <span class="n">${esc(s.name)}</span><span class="s">${esc(s.schedule)}</span>
      <button class="hover-btn eye" data-jump title="Jump to ${esc(s.name)}’s next class" aria-label="Jump to ${esc(s.name)}">${icon('arrowCircle')}</button>
      <button class="hover-btn eye" data-eye title="${hid ? 'Show' : 'Hide'} ${esc(s.name)} ${hid ? 'on' : 'from'} the calendar" aria-label="${hid ? 'Show' : 'Hide'} ${esc(s.name)}">${hid ? EYE_OFF : EYE}</button>
    </div>`;
  }).join('');
  el.querySelectorAll('[data-eye]').forEach(b => b.addEventListener('click', () => {
    const k = b.closest('.class-row').dataset.key;
    S.hidden.has(k) ? S.hidden.delete(k) : S.hidden.add(k);
    LS.set('hidden', [...S.hidden]); pushSettings(); render();
  }));
  el.insertAdjacentHTML('beforeend', '<button class="hover-btn import-link">Import from a calendar…</button>');
  el.querySelector('.import-link').onclick = importCalendar;
  el.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => jumpToClass(b.closest('.class-row').dataset.key)));
  el.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', ev => {
    ev.stopPropagation();
    const row = b.closest('.class-row'), k = row.dataset.key;
    el.querySelector('.palette-pop')?.remove();
    const pop = document.createElement('div');
    pop.className = 'palette-pop';
    pop.innerHTML = PALETTE.map(([n, c], i) => `<button style="--c:${c}" data-i="${i}" title="${n}" aria-label="${n}"></button>`).join('')
      + '<button class="wheel-sw" data-wheel title="Any color…" aria-label="Pick any color"></button>';
    row.appendChild(pop);
    pop.addEventListener('click', e2 => {
      if (e2.target.dataset?.wheel != null) {
        const cur = S.events.find(x => eventKey(x) === k);
        openWheel(b, colorOf(cur ? cur.colorIndex : 0), hex => change(evs => evs.forEach(x => { if (eventKey(x) === k) x.colorIndex = customIndex(hex); })));
        return;
      }
      const i = e2.target.dataset?.i; if (i == null) return;
      change(evs => evs.forEach(x => { if (eventKey(x) === k) x.colorIndex = Number(i); }));
    });
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }));
  }));
}

// ---------- Navigation ----------

function jump(k) {
  closePopover();
  S.focusKey = k;
  const ws = startOfWeek(k);
  if (ws !== S.weekStart) { S.weekStart = ws; mmMonth = null; render(); scrollToFirstClass(); }
  else render();
}
function shiftWeek(n) { closePopover(); S.weekStart = addDays(S.weekStart, 7 * n); S.focusKey = addDays(S.focusKey, 7 * n); mmMonth = null; render(); }
function zoom(dir) {
  const i = HOUR_STEPS.findIndex(h => h >= hh() - 0.5);
  const next = clamp((i < 0 ? 2 : i) + dir, 0, HOUR_STEPS.length - 1);
  const sc = $('#grid-scroll'), centerMin = (sc.scrollTop + sc.clientHeight / 2) / hh() * 60;
  setSetting('hourHeight', HOUR_STEPS[next]); render();
  sc.scrollTop = centerMin / 60 * hh() - sc.clientHeight / 2;
}
function scrollToFirstClass() {
  const starts = weekDays().flatMap(k => occurrences(k)).map(o => o.start);
  const h = starts.length ? clamp(Math.floor(Math.min(...starts) / 60) - 1, 0, 16) : 13;
  $('#grid-scroll').scrollTop = h * hh();
}
/// The class's next meeting from now, or its latest one if it has none ahead.
function nearestOccurrence(key) {
  const list = S.events.filter(e => eventKey(e) === key);
  if (!list.length) return null;
  const today = todayKey(), nm = nowMinutes();
  for (let i = 0; i < 800; i++) {
    const k = addDays(today, i);
    const o = list.filter(e => occurs(e, k)).map(e => occ(e, k)).sort((a, b) => a.start - b.start)
      .find(o => i > 0 || o.end > nm);
    if (o) return o;
  }
  for (let i = 1; i < 800; i++) {
    const k = addDays(today, -i);
    const os = list.filter(e => occurs(e, k)).map(e => occ(e, k)).sort((a, b) => b.start - a.start);
    if (os.length) return os[0];
  }
  return null;
}
function jumpToClass(key) {
  if (S.hidden.has(key)) { S.hidden.delete(key); LS.set('hidden', [...S.hidden]); pushSettings(); }
  const o = nearestOccurrence(key);
  if (o) reveal(o); else render();
}
function reveal(o) {
  jump(o.day);
  $('#grid-scroll').scrollTop = Math.max(0, Math.floor(o.start / 60) - 1) * hh();
  setTimeout(() => { S.popoverId = o.id; render(); }, 60);
}

// ---------- Popover ----------

function closePopover() { if (S.popoverId) { S.popoverId = null; $('#popover').hidden = true; render(); } }

function renderPopover() {
  const p = S.placed.get(S.popoverId);
  const pop = $('#popover');
  const card = p && $(`.ev[data-pid="${CSS.escape(p.id)}"]`);
  if (!p || !card) { pop.hidden = true; return; }
  const o = p.occ, e = o.event;
  const typing = document.activeElement?.id === 'pop-hw-input', typed = $('#pop-hw-input')?.value || '';
  const links = e.links.map((l, i) => `<div class="link-row">
      <span class="li">${icon(isVideo(l) ? 'video' : 'link')}</span>
      <div class="lt"><div class="a">${esc(linkTitle(l))}</div><div class="b">${esc(linkHost(l))}</div></div>
      <button class="hover-btn" data-copy="${i}" title="Copy link" aria-label="Copy link">${icon('copy')}</button>
      <button class="cozy small ${i === 0 ? 'primary' : ''}" style="--btn:${colorOf(e.colorIndex)};--on-btn:${onColor(colorOf(e.colorIndex))}" data-open="${i}" title="${esc(l.url)}">${i === 0 ? 'Join' : 'Open'}</button>
    </div>`).join('');
  pop.innerHTML = `<div class="pop-head" style="--c:${colorOf(e.colorIndex)}">
      <span class="dot"></span>
      <div class="titles"><div class="t">${esc(e.name)}</div>${e.topic ? `<div class="sub">${esc(e.topic)}</div>` : ''}</div>
      <div class="acts">
        <button class="hover-btn" data-act="edit" title="Edit class (E)" aria-label="Edit class">${icon('pencil')}</button>
        <button class="hover-btn danger" data-act="delete" title="Delete class (Delete)" aria-label="Delete class">${icon('trash')}</button>
      </div>
    </div>
    <div class="pop-when"><div>${esc(fmt(o.startDate, { weekday: 'long', month: 'long', day: 'numeric' }))}</div>
      <div class="soft">${esc(range(e.start, e.end))}  ·  ${esc(duration(e.end - e.start))}</div>
      ${e.repeatsWeekly ? `<div class="soft">${esc(repeatText(e))}</div>` : ''}</div>
    ${links ? `<div class="pop-links">${links}</div>` : ''}
    ${e.notes ? `<div class="pop-notes">${linkify(e.notes)}</div>` : ''}
    ${popoverHomework(o)}`;
  pop.hidden = false;
  const hwIn = $('#pop-hw-input');
  hwIn.value = typed;
  if (typing) hwIn.focus();
  hwIn.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || !hwIn.value.trim()) return;
    ev.preventDefault();
    const title = hwIn.value.trim(); hwIn.value = '';
    saveHomework({ id: validID(), title, classKey: eventKey(e), due: hwIn.dataset.due, done: false });
    $('#pop-hw-input')?.focus();
  });
  wireHomework(pop);
  const r = card.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = r.right + 10;
  if (left + pw > innerWidth - 8) left = r.left - pw - 10;
  if (left < 8) left = clamp(r.left, 8, innerWidth - pw - 8);
  pop.style.left = left + 'px';
  pop.style.top = clamp(r.top - 10, 8, innerHeight - ph - 8) + 'px';
  pop.querySelector('[data-act="edit"]').onclick = () => edit(o);
  pop.querySelector('[data-act="delete"]').onclick = () => askDelete(o);
  pop.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openLink(e.links[+b.dataset.open]));
  pop.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(e.links[+b.dataset.copy].url); b.innerHTML = icon('check'); b.title = 'Copied'; setTimeout(() => { b.innerHTML = icon('copy'); b.title = 'Copy link'; }, 1500); } catch {}
  });
}

function askDelete(o) {
  closePopover();
  if (!o.event.repeatsWeekly) return del(o, 'all');
  dialog(`Delete ${o.event.name}?`, 'This is a weekly class.', [
    [`Only on ${shortDay(o.day)}`, () => del(o, 'one')],
    ['Every week', () => del(o, 'all'), 'danger'],
  ]);
}
function del(o, scope) {
  change(evs => {
    const i = evs.findIndex(x => x.id === o.event.id);
    if (i < 0) return;
    if (o.event.repeatsWeekly && scope === 'one') evs[i].exceptions.push(o.day); else evs.splice(i, 1);
  });
  toast(o.event.repeatsWeekly && scope === 'one' ? `Skipped ${o.event.name} on ${shortDay(o.day)}` : `Deleted ${o.event.name}`);
}

// ---------- Small dialog ----------

function dialog(title, text, choices, onCancel) {
  const root = $('#overlay-root');
  const el = document.createElement('div');
  el.className = 'backdrop';
  el.innerHTML = `<div class="card dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}
    <div class="acts">${choices.map((c, i) => `<button class="cozy ${i === 0 ? 'primary' : ''} ${c[2] || ''}" data-i="${i}">${esc(c[0])}</button>`).join('')}
    <button class="cozy" data-cancel>Cancel</button></div></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); };
  const cancel = () => { close(); onCancel?.(); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } };
  document.addEventListener('keydown', onKey, true);
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('[data-cancel]')) return cancel();
    const b = e.target.closest('[data-i]'); if (!b) return;
    close(); choices[+b.dataset.i][1]();
  });
  root.appendChild(el);
  el.querySelector('[data-i="0"]').focus();
}

// ---------- Report an Issue ----------

const REPORT_KINDS = [['bug', 'Something isn’t working'], ['idea', 'An idea or request'], ['other', 'Something else']];

/// What goes along with a report when "Include app details" is ticked: nothing personal.
function reportDetails() {
  const st = S.settings;
  return `Web · ${navigator.userAgent} · window ${innerWidth}×${innerHeight} · theme ${st.theme || 'paper'}, ${isDark() ? 'dark' : 'light'}` +
    ` · ${S.events.length} classes · exact times ${st.exactTimes ? 'on' : 'off'}`;
}

function openReport() {
  const sync = window.CalendhrSync, user = sync?.user;
  const el = document.createElement('div');
  el.className = 'backdrop';
  el.innerHTML = `<div class="card dialog report-form" role="dialog" aria-modal="true" aria-labelledby="rp-title">
    <h3 id="rp-title">Report an Issue</h3>
    <p>Tell the developer what happened or what you’d like. Every report gets read.</p>
    <div class="hw-fields">
      <label for="rp-kind">Type</label>
      <select id="rp-kind">${REPORT_KINDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
    </div>
    <label class="rp-label" for="rp-text">What happened?</label>
    <textarea class="boxed" id="rp-text" maxlength="4000" placeholder="What did you do, what happened, and what did you expect instead?"></textarea>
    <label class="rp-check"><input type="checkbox" id="rp-details" checked>
      <span>Include app details<span class="soft">Your browser, window size, theme and number of classes. No class names or links.</span></span></label>
    ${user ? `<label class="rp-check"><input type="checkbox" id="rp-reply">
      <span>Let the developer reply<span class="soft">Sends your email, ${esc(user.email)}, with the report.</span></span></label>` : ''}
    <div class="rp-error" id="rp-error" role="alert" hidden></div>
    <div class="hw-acts"><span class="spacer"></span>
      <button class="cozy" data-cancel>Cancel</button>
      <button class="cozy primary" id="rp-send">Send Report</button>
    </div></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  el.addEventListener('pointerdown', ev => { el.dataset.down = ev.target === el ? '1' : ''; });
  el.addEventListener('click', e => {
    if ((e.target === el && el.dataset.down) || e.target.closest('[data-cancel]')) close();
  });
  $('#overlay-root').appendChild(el);
  const text = $('#rp-text'), send = $('#rp-send'), err = $('#rp-error');
  const kind = $('#rp-kind');
  kind.onchange = () => {
    text.placeholder = kind.value === 'bug' ? 'What did you do, what happened, and what did you expect instead?'
      : kind.value === 'idea' ? 'What would you like Calendhr to do?' : 'What would you like to tell the developer?';
    $('label[for="rp-text"]').textContent = kind.value === 'bug' ? 'What happened?' : kind.value === 'idea' ? 'Your idea' : 'Your message';
  };
  text.focus();
  send.onclick = async () => {
    if (!text.value.trim()) {
      err.textContent = 'Write a few words about it first.'; err.hidden = false; text.focus(); return;
    }
    send.disabled = true; send.textContent = 'Sending…'; err.hidden = true;
    try {
      await sync.sendReport({ kind: kind.value, text: text.value.trim(),
        details: $('#rp-details').checked ? reportDetails() : '', reply: !!$('#rp-reply')?.checked });
      close(); toast('Thanks! Your report was sent.', false);
    } catch (e) {
      err.textContent = e.message || String(e); err.hidden = false;
      send.disabled = false; send.textContent = 'Send Report';
    }
  };
}

// ---------- Moving, resizing and creating on the grid ----------

function gridPoint(ev) {
  const r = $('#days').getBoundingClientRect();
  return { x: ev.clientX - r.left, y: ev.clientY - r.top };
}
const colWidth = () => $('#days').clientWidth / 7;

function moveTarget(o, d) {
  const days = weekDays(), colW = colWidth();
  const idx = clamp(Math.floor(d.cur.x / colW), 0, 6);
  const dur = o.end - o.start;
  const latest = o.end > 1440 ? 1440 - snapM() : 1440 - dur;
  const dy = d.cur.y - d.startPt.y;
  const s = clamp(snap(o.start + Math.round(dy / hh() * 60)), 0, latest);
  return { day: days[idx], start: s, end: s + dur, idx };
}
function resizeEnd(o, d) {
  return clamp(snap(o.end + Math.round((d.cur.y - d.startPt.y) / hh() * 60)), o.start + snapM(), 1440);
}
function boxResizeEnd(o, d) {
  const drawn = Math.max(o.end - o.start, o.event.boxMinutes || 0, minMinutes());
  return clamp(snap(o.start + drawn + Math.round((d.cur.y - d.startPt.y) / hh() * 60)), o.end, 1440);
}

function onGridDown(ev) {
  if (ev.button !== 0 || S.pending) return;
  const daysEl = $('#days');
  const card = ev.target.closest('.ev');
  const pt = gridPoint(ev);
  if (card) {
    const p = S.placed.get(card.dataset.pid);
    if (!p) return;
    S.drag = { kind: ev.target.closest('[data-resize]') ? 'resize' : 'press', p, card, startPt: pt, cur: pt, startClient: { x: ev.clientX, y: ev.clientY } };
  } else {
    // With a class's details open, clicking empty space only closes them, like the editor.
    if (S.popoverId) { ev.preventDefault(); return closePopover(); }
    const colW = colWidth(), idx = clamp(Math.floor(pt.x / colW), 0, 6);
    const anchor = clamp(Math.floor(pt.y / hh() * 60 / snapM()) * snapM(), 0, 1440 - snapM());
    S.drag = { kind: 'create', idx, anchor, startPt: pt, cur: pt, moved: false };
  }
  daysEl.setPointerCapture(ev.pointerId);
  ev.preventDefault();
}

function onGridMove(ev) {
  const d = S.drag; if (!d) return;
  d.cur = gridPoint(ev);
  autoScroll(ev);
  if (d.kind === 'press') {
    if (Math.hypot(ev.clientX - d.startClient.x, ev.clientY - d.startClient.y) < 3 || d.p.cont) return;
    d.kind = 'move';
    if (S.popoverId) { S.popoverId = null; $('#popover').hidden = true; }
    d.card.classList.add('lifted');
    $(`.bracket[data-bracket="${CSS.escape(d.p.id)}"]`)?.remove();
  }
  if (d.kind === 'move') drawMove(d);
  else if (d.kind === 'resize') drawResize(d);
  else if (d.kind === 'create') drawCreate(d);
}

function drawMove(d) {
  const o = d.p.occ;
  d.card.style.transform = `translate(${d.cur.x - d.startPt.x}px, ${d.cur.y - d.startPt.y}px) scale(.97)`;
  const t = moveTarget(o, d), colW = colWidth(), H = hh();
  const y = t.start / 60 * H, h = Math.max((Math.min(t.end, 1440) - t.start) / 60 * H - 2, MIN_READABLE - 2);
  const vars = evVars(o.event.colorIndex);
  const daysEl = $('#days');
  let g = $('.ghost', daysEl), go = $('.ghost-outline', daysEl), tag = $('.ghost-tag', daysEl);
  if (!g) {
    g = document.createElement('div'); g.className = 'ghost'; daysEl.appendChild(g);
    go = document.createElement('div'); go.className = 'ghost-outline'; daysEl.appendChild(go);
    tag = document.createElement('div'); tag.className = 'ghost-tag'; daysEl.appendChild(tag);
  }
  for (const el of [g, go]) { el.style.cssText = `${vars};left:${t.idx * colW + 3}px;top:${y}px;width:${colW - 6}px;height:${h}px`; }
  const above = y > 28, last = t.idx === 6;
  tag.style.cssText = `${vars};top:${above ? y - 26 : y + h + 4}px;` + (last ? `right:${3}px` : `left:${t.idx * colW + 3}px`);
  tag.innerHTML = `<span class="dot"></span>${t.day !== o.day ? `<b>${esc(fmt(dateOf(t.day), { weekday: 'short' }))}</b>` : ''}
    <span>${esc(range(t.start, t.end))}</span><span class="dur">${esc(duration(t.end - t.start))}</span>`;
  const time = $('.time', d.card);
  if (time) time.textContent = d.card.classList.contains('compact') ? clock(t.start) : range(t.start, t.end);
}

function drawResize(d) {
  const o = d.p.occ, H = hh();
  if (S.settings.resizeChangesTime) {
    const end = resizeEnd(o, d);
    d.card.style.height = Math.max((end - o.start) / 60 * H - 2, MIN_READABLE - 2) + 'px';
    const time = $('.time', d.card); if (time) time.textContent = range(o.start, end);
  } else {
    d.card.style.height = Math.max((boxResizeEnd(o, d) - o.start) / 60 * H - 2, MIN_READABLE - 2) + 'px';
  }
}

function drawCreate(d) {
  const cur = clamp(snap(d.cur.y / hh() * 60), 0, 1440);
  if (Math.abs(d.cur.y - d.startPt.y) > 4) d.moved = true;
  if (!d.moved) return;
  let s = d.anchor, e = d.anchor + snapM();
  if (cur > d.anchor) e = Math.max(cur, d.anchor + snapM()); else s = cur;
  d.sel = { s, e };
  const colW = colWidth(), H = hh();
  let el = $('.selection', $('#days'));
  if (!el) { el = document.createElement('div'); el.className = 'selection'; $('#days').appendChild(el); }
  el.style.cssText = `left:${d.idx * colW + 3}px;top:${s / 60 * H}px;width:${colW - 6}px;height:${Math.max((e - s) / 60 * H - 2, 16)}px`;
  el.textContent = range(s, e);
}

function autoScroll(ev) {
  const sc = $('#grid-scroll'), r = sc.getBoundingClientRect();
  if (ev.clientY < r.top + 36) sc.scrollTop -= 10;
  else if (ev.clientY > r.bottom - 36) sc.scrollTop += 10;
}

function onGridUp(ev) {
  const d = S.drag; if (!d) return;
  S.drag = null;
  const o = d.p?.occ;
  if (d.kind === 'press') {
    S.popoverId = S.popoverId === d.p.id ? null : d.p.id;
    render(); return;
  }
  if (d.kind === 'move') {
    const t = moveTarget(o, d);
    return finish(o, t.day, t.start, t.end, false);
  }
  if (d.kind === 'resize') {
    if (S.settings.resizeChangesTime) return finish(o, o.day, o.start, resizeEnd(o, d), true);
    if (Math.abs(d.cur.y - d.startPt.y) >= hh() / 8) return setBox(o, boxResizeEnd(o, d) - o.start);
    return render();
  }
  if (d.kind === 'create') {
    const day = weekDays()[d.idx];
    $('.selection', $('#days'))?.remove();
    if (d.moved && d.sel) return newClass(day, d.sel.s, d.sel.e);
    const st = clamp(Math.floor(d.anchor / 30) * 30, 0, 1440 - 30);
    return newClass(day, st, st + S.settings.newClassMinutes);
  }
}

function finish(o, day, start, end, resized) {
  if (day === o.day && start === o.start && end === o.end) return render();
  if (o.event.repeatsWeekly) {
    // Hold the class where it was dropped until "this one or every week" is answered.
    S.pending = { occ: o, day, start, end };
    render();
    dialog(resized ? `Change ${o.event.name}'s time` : `Move ${o.event.name}`, 'This is a weekly class.', [
      [`Only on ${shortDay(o.day)}`, () => { S.pending = null; move(o, day, start, end, 'one', resized); }],
      ['Every week', () => { S.pending = null; move(o, day, start, end, 'all', resized); }],
    ], () => { S.pending = null; render(); });
    return;
  }
  move(o, day, start, end, 'all', resized);
}

function move(o, day, start, end, scope, resized) {
  change(evs => {
    const i = evs.findIndex(x => x.id === o.event.id); if (i < 0) return;
    const e = evs[i];
    if (!e.repeatsWeekly) { e.date = day; e.start = start; e.end = end; }
    else if (scope === 'one') {
      e.exceptions.push(o.day);
      const copy = JSON.parse(JSON.stringify(e));
      Object.assign(copy, { id: uuid(), repeatsWeekly: false, weekdays: [], exceptions: [], date: day, start, end });
      delete copy.until;
      evs.push(copy);
    } else {
      const oldWD = weekday(o.day), newWD = weekday(day);
      if (oldWD !== newWD) {
        const s = new Set(e.weekdays); s.delete(oldWD); s.add(newWD); e.weekdays = [...s].sort();
        if (day < e.date) e.date = day;
      }
      e.start = start; e.end = end;
    }
  });
  const what = o.event.repeatsWeekly ? (scope === 'one' ? ` on ${shortDay(day)}` : ' every week') : '';
  toast(resized ? `${o.event.name}${what} now runs ${range(start, end)}` : `Moved ${o.event.name}${what}`);
}

function setBox(o, minutes) {
  const box = minutes > o.end - o.start ? minutes : undefined;
  if (box === o.event.boxMinutes) return render();
  change(evs => { const e = evs.find(x => x.id === o.event.id); if (!e) return; if (box) e.boxMinutes = box; else delete e.boxMinutes; });
  toast(box ? `Made ${o.event.name}'s block taller. Still ${range(o.start, o.end)}` : `${o.event.name}'s block is back to its real length`);
}

// ---------- Editor ----------

function newClass(day, start, end) {
  closePopover();
  const used = new Set(S.events.map(e => pIndex(e.colorIndex)));
  const color = PALETTE.findIndex((_, i) => !used.has(i));
  const days = weekDays(), t = todayKey();
  const k = day || (days.includes(t) ? t : days[0]);
  const s = start ?? 15 * 60;
  openEditor({
    editingID: null, isSeries: false, name: '', topic: '', colorIndex: color >= 0 ? color : S.events.length % PALETTE.length,
    colorTouched: false, day: k, start: s, end: end ?? s + S.settings.newClassMinutes, repeats: false,
    weekdays: [weekday(k)], hasEnd: false, until: addDays(k, 91), links: [{ id: uuid(), label: '', url: '' }], notes: '',
  });
}
function edit(o) {
  closePopover();
  const e = o.event;
  openEditor({
    editingID: e.id, isSeries: e.repeatsWeekly, name: e.name, topic: e.topic, colorIndex: e.colorIndex, colorTouched: true,
    day: e.date, start: e.start, end: e.end, repeats: e.repeatsWeekly, weekdays: [...e.weekdays],
    hasEnd: !!e.until, until: e.until || addDays(e.date, 91),
    links: e.links.length ? e.links.map(l => ({ ...l })) : [{ id: uuid(), label: '', url: '' }], notes: e.notes,
  });
}

const draftErrors = d => ({
  name: !d.name.trim(),
  time: d.end <= d.start || d.end - d.start > 720,
});
const toHM = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const fromHM = v => { const [h, m] = (v || '0:0').split(':').map(Number); return h * 60 + m; };

function openEditor(d) {
  S.editor = d;
  const el = document.createElement('div');
  el.className = 'backdrop';
  el.id = 'editor';
  $('#overlay-root').appendChild(el);
  // Clicking outside the editor saves and closes it (a new class with no name is simply dropped).
  el.addEventListener('pointerdown', ev => { if (ev.target === el) el.dataset.downOutside = '1'; else delete el.dataset.downOutside; });
  el.addEventListener('click', ev => { if (ev.target === el && el.dataset.downOutside) clickedOutside(); });
  renderEditor(true);
}
function closeEditor() { S.editor = null; $('#editor')?.remove(); }
function clickedOutside() {
  const d = S.editor, err = draftErrors(d);
  if (!err.name && !err.time) return saveDraft();
  if (!d.editingID && err.name) return closeEditor();
  const c = $('#editor .card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
}

function renderEditor(first = false) {
  const d = S.editor, el = $('#editor'); if (!d || !el) return;
  const active = document.activeElement?.dataset?.f;
  const sel = active ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  const err = draftErrors(d);
  const sums = classSummaries();
  const bodyTop = el.querySelector('.body')?.scrollTop || 0;
  const wdBtns = weekdayOrder().map(wd => `<button type="button" class="${d.weekdays.includes(wd) ? 'on' : ''}" data-wd="${wd}" aria-pressed="${d.weekdays.includes(wd)}">${esc(wdName(wd).slice(0, 2))}</button>`).join('');
  // Only the first draw plays the opening animation; later redraws (a click inside) stay put.
  el.innerHTML = `<div class="card editor ${first ? '' : 'still'}" role="dialog" aria-modal="true" aria-label="${d.editingID ? 'Edit class' : 'New class'}">
    <div class="head"><h2>${d.editingID ? 'Edit class' : 'New class'}</h2><div class="sub" id="ed-sub"></div></div>
    <div class="body">
      <div class="group-box">
        <div class="frow name-row"><label for="ed-name">Class</label>
          <input class="field grow" id="ed-name" data-f="name" placeholder="Name, e.g. AP Biology" value="${esc(d.name)}" autocomplete="off">
          ${sums.length ? '<button type="button" class="hover-btn" id="ed-pick" title="Pick one of your classes (fills in its color and links)" aria-label="Pick one of your classes">' + icon('chevronDown') + '</button>' : ''}
        </div>
        <div class="frow"><label for="ed-topic">Topic</label><input class="field grow" id="ed-topic" data-f="topic" placeholder="Optional" value="${esc(d.topic)}"></div>
        <div class="frow"><span class="lbl">Color</span><div class="swatches">${PALETTE.map(([n, c], i) =>
          `<button type="button" class="${!isCustom(d.colorIndex) && pIndex(d.colorIndex) === i ? 'on' : ''}" style="--c:${c};--on-c:${onColor(c)}" data-color="${i}" title="${n}" aria-label="${n}">${!isCustom(d.colorIndex) && pIndex(d.colorIndex) === i ? icon('check', 'bold') : ''}</button>`).join('')}<button type="button" class="wheel-sw ${isCustom(d.colorIndex) ? 'on' : ''}" id="ed-wheel" style="--c:${isCustom(d.colorIndex) ? colorOf(d.colorIndex) : 'transparent'};--on-c:${isCustom(d.colorIndex) ? onColor(colorOf(d.colorIndex)) : '#fff'}" title="Any color…" aria-label="Pick any color">${isCustom(d.colorIndex) ? icon('check', 'bold') : ''}</button></div></div>
      </div>
      <div class="group-box">
        <div class="frow"><label for="ed-day">${d.repeats ? 'Starts' : 'Date'}</label><span class="grow"></span><input type="date" class="boxed" id="ed-day" data-f="day" value="${d.day}"></div>
        <div class="frow"><label for="ed-start">From</label><span class="grow"></span><input type="time" class="boxed" id="ed-start" data-f="start" step="300" value="${toHM(d.start)}"></div>
        <div class="frow"><label for="ed-end">To</label><span class="grow"></span><input type="time" class="boxed" id="ed-end" data-f="end" step="300" value="${toHM(d.end)}"></div>
        <div class="frow" id="ed-timenote" ${!err.time && d.end <= 1440 ? 'hidden' : ''}></div>
        <div class="frow"><span class="grow">Repeats every week</span><label class="switch"><input type="checkbox" id="ed-repeats" ${d.repeats ? 'checked' : ''}><span></span></label></div>
        ${d.repeats ? `<div class="frow"><span class="lbl">On</span><div class="weekdays">${wdBtns}</div></div>
          <div class="frow"><span class="grow">Stops on a date</span><label class="switch"><input type="checkbox" id="ed-hasend" ${d.hasEnd ? 'checked' : ''}><span></span></label></div>
          ${d.hasEnd ? `<div class="frow"><label for="ed-until">Last class</label><span class="grow"></span><input type="date" class="boxed" id="ed-until" data-f="until" min="${d.day}" value="${d.until}"></div>` : ''}` : ''}
      </div>
      <div class="group-title">Links</div>
      <div class="group-box">
        ${d.links.map((l, i) => `<div class="frow link-edit">
          <input class="field left lab" data-f="label" data-i="${i}" placeholder="Label" value="${esc(l.label)}" aria-label="Link label">
          <input class="field left url" data-f="url" data-i="${i}" placeholder="Paste the class link" value="${esc(l.url)}" aria-label="Link">
          <button type="button" class="hover-btn danger" data-rmlink="${i}" title="Remove this link" aria-label="Remove this link">${icon('xmark')}</button></div>`).join('')}
        <div class="frow"><button type="button" class="hover-btn" id="ed-addlink" style="color:var(--accent);margin-left:-5px">Add another link</button></div>
      </div>
      <div class="soft-note" style="margin:-8px 4px 0">The first link becomes the Join button.</div>
      <div class="group-title">Notes</div>
      <textarea class="boxed" data-f="notes" id="ed-notes" aria-label="Notes">${esc(d.notes)}</textarea>
      ${d.isSeries ? '<div class="soft-note">Changes apply to every week of this class.</div>' : ''}
    </div>
    <div class="foot">
      ${d.editingID ? '<button type="button" class="hover-btn danger" id="ed-delete" style="color:#d0453a">Delete…</button>' : ''}
      <span class="spacer"></span>
      <button type="button" class="cozy" id="ed-cancel">Cancel</button>
      <button type="button" class="cozy primary" id="ed-save">${d.editingID ? 'Save' : 'Add Class'}</button>
    </div>
  </div>`;
  refreshEditorMeta();
  wireEditor(el);
  el.querySelector('.body').scrollTop = bodyTop;
  if (first) { if (!d.editingID) $('#ed-name').focus(); }
  else if (active) {
    const f = el.querySelector(`[data-f="${active}"]${document.activeElement?.dataset?.i ? `[data-i="${document.activeElement.dataset.i}"]` : ''}`);
    if (f) { f.focus(); try { if (sel) f.setSelectionRange(sel[0], sel[1]); } catch {} }
  }
}

function refreshEditorMeta() {
  const d = S.editor, err = draftErrors(d);
  $('#ed-sub').textContent = `${fmt(dateOf(d.day), { weekday: 'long', month: 'long', day: 'numeric' })} · ${range(d.start, d.end)}`;
  const note = $('#ed-timenote');
  if (err.time) {
    note.hidden = false;
    note.innerHTML = `<span class="err">${d.end - d.start > 720 ? "That's over 12 hours. Check the start and end times." : 'The end time needs to be after the start time.'}</span>`;
  } else if (d.end > 1440) {
    note.hidden = false;
    note.innerHTML = `<span class="soft-note">Ends the next day at ${esc(clock(d.end))} (${esc(duration(d.end - d.start))}).</span>`;
  } else note.hidden = true;
  $('#ed-save').disabled = err.name || err.time;
}

function wireEditor(el) {
  const d = S.editor;
  el.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('input', () => {
    const f = inp.dataset.f, i = inp.dataset.i;
    if (f === 'name') {
      d.name = inp.value;
      // Typing the name of a class you already have fills in its color and links.
      const s = !d.editingID && classSummaries().find(x => x.id === inp.value.trim().toLowerCase());
      if (s && !d.used) { useClass(s, true); return; }
    } else if (f === 'topic') d.topic = inp.value;
    else if (f === 'notes') d.notes = inp.value;
    else if (f === 'label' || f === 'url') d.links[i][f] = inp.value;
    else if (f === 'day' && inp.value) {
      const oldWD = weekday(d.day);
      d.day = inp.value;
      if (d.weekdays.length === 1 && d.weekdays[0] === oldWD) d.weekdays = [weekday(d.day)];
      if (d.until < d.day) d.until = addDays(d.day, 91);
    } else if (f === 'until' && inp.value) d.until = inp.value;
    else if (f === 'start' && inp.value) {
      const dur = Math.max(d.end - d.start, snapM());   // moving the start keeps the class's length
      d.start = fromHM(inp.value); d.end = d.start + dur;
      $('#ed-end').value = toHM(d.end);
    } else if (f === 'end' && inp.value) {
      let m = fromHM(inp.value);
      if (m <= d.start) m += 1440;  // an end at or before the start means the class runs past midnight
      d.end = m;
    }
    refreshEditorMeta();
  }));
  el.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { d.colorIndex = +b.dataset.color; d.colorTouched = true; renderEditor(); });
  $('#ed-wheel').onclick = e => openWheel(e.currentTarget, colorOf(d.colorIndex), hex => { d.colorIndex = customIndex(hex); d.colorTouched = true; renderEditor(); });
  el.querySelectorAll('[data-wd]').forEach(b => b.onclick = () => {
    const wd = +b.dataset.wd;
    d.weekdays = d.weekdays.includes(wd) ? d.weekdays.filter(x => x !== wd) : [...d.weekdays, wd];
    renderEditor();
  });
  $('#ed-repeats').onchange = e => { d.repeats = e.target.checked; if (d.repeats && !d.weekdays.length) d.weekdays = [weekday(d.day)]; renderEditor(); };
  const he = $('#ed-hasend'); if (he) he.onchange = e => { d.hasEnd = e.target.checked; renderEditor(); };
  el.querySelectorAll('[data-rmlink]').forEach(b => b.onclick = () => { d.links.splice(+b.dataset.rmlink, 1); renderEditor(); });
  $('#ed-addlink').onclick = () => { d.links.push({ id: uuid(), label: '', url: '' }); renderEditor(); el.querySelector(`[data-f="url"][data-i="${d.links.length - 1}"]`)?.focus(); };
  $('#ed-cancel').onclick = closeEditor;
  $('#ed-save').onclick = saveDraft;
  const del = $('#ed-delete'); if (del) del.onclick = () => {
    dialog(`Delete ${d.name}?`, d.isSeries ? 'Every week of this class will be removed.' : '', [['Delete', () => {
      const e = S.events.find(x => x.id === d.editingID); closeEditor();
      if (e) { change(evs => { const i = evs.findIndex(x => x.id === e.id); if (i >= 0) evs.splice(i, 1); }); toast(`Deleted ${e.name}`); }
    }, 'danger']]);
  };
  const pick = $('#ed-pick'); if (pick) pick.onclick = ev => {
    ev.stopPropagation();
    const row = pick.closest('.name-row');
    row.querySelector('.suggest')?.remove();
    const m = document.createElement('div'); m.className = 'suggest';
    m.innerHTML = classSummaries().map(s => `<button type="button" data-k="${esc(s.id)}" style="--c:${colorOf(s.colorIndex)}"><span class="dot"></span>${esc(s.name)}</button>`).join('');
    row.appendChild(m);
    m.onclick = e2 => { const b = e2.target.closest('[data-k]'); if (b) useClass(classSummaries().find(s => s.id === b.dataset.k), false); };
    setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }));
  };
}

function useClass(s, keepName) {
  const d = S.editor;
  d.used = true;
  if (!keepName) d.name = s.name;
  d.colorIndex = s.colorIndex; d.colorTouched = true;
  if (s.links.length && d.links.every(l => !l.url.trim())) d.links = s.links.map(l => ({ ...l, id: uuid() }));
  renderEditor();
}

function saveDraft() {
  const d = S.editor, err = draftErrors(d);
  if (err.name || err.time) return;
  const name = d.name.trim();
  const links = d.links.map(l => ({ id: l.id, label: l.label.trim(), url: normalizedURL(l.url) })).filter(l => l.url);
  const isNew = !d.editingID;
  let saved;
  change(evs => {
    let e = evs.find(x => x.id === d.editingID);
    if (!e) { e = { id: uuid(), exceptions: [] }; evs.push(e); }
    Object.assign(e, {
      name, topic: d.topic.trim(), colorIndex: d.colorIndex, date: d.day, start: d.start, end: d.end,
      repeatsWeekly: d.repeats, weekdays: d.repeats ? (d.weekdays.length ? [...d.weekdays].sort() : [weekday(d.day)]) : [],
      links, notes: d.notes.trim(),
    });
    if (d.repeats && d.hasEnd) e.until = d.until; else delete e.until;
    Object.assign(e, normalizeEvent(e));
    saved = e;
  });
  S.hidden.delete(eventKey(saved)); LS.set('hidden', [...S.hidden]);
  closeEditor();
  const days = weekDays();
  if (!days.includes(d.day) && !(saved.repeatsWeekly && d.day < days[0])) jump(d.day);
  toast(isNew ? `Added ${name}` : `Saved ${name}`);
}

// ---------- Settings ----------

const SECTIONS = [
  ['account', 'Account'], ['general', 'General'], ['calendar', 'Calendar'],
  ['resizing', 'Moving & resizing'], ['reminders', 'Reminders'], ['backup', 'Your classes'], ['help', 'Help'],
];

function openSettings(section) {
  closePopover();
  const el = document.createElement('div');
  el.className = 'backdrop'; el.id = 'settings';
  el.innerHTML = `<div class="card settings" role="dialog" aria-modal="true" aria-label="Settings">
    <nav class="tabs"><h2>Settings</h2>
      ${SECTIONS.map(([id, t]) => `<button class="tab" data-tab="${id}"><span class="ti">${ICONS[id]}</span>${t}</button>`).join('')}
      <div class="close-row"><button class="cozy small" id="settings-close">Done</button></div>
    </nav>
    <div class="pages" id="settings-pages"></div></div>`;
  $('#overlay-root').appendChild(el);
  el.addEventListener('pointerdown', ev => { el.dataset.down = ev.target === el ? '1' : ''; });
  el.addEventListener('click', ev => { if (ev.target === el && el.dataset.down) closeSettings(); });
  $('#settings-close').onclick = closeSettings;
  renderSettings();
  const pages = $('#settings-pages');
  // The tabs jump to a section; scrolling by hand moves the highlight along.
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    S.jumpingUntil = Date.now() + 600; markTab(b.dataset.tab);
    pages.scrollTo({ top: $(`#sec-${b.dataset.tab}`).offsetTop - 22, behavior: 'smooth' });
  });
  pages.addEventListener('scroll', () => {
    if (Date.now() < (S.jumpingUntil || 0)) return;
    let cur = SECTIONS[0][0];
    for (const [id] of SECTIONS) if ($(`#sec-${id}`).offsetTop - 40 <= pages.scrollTop) cur = id;
    // Scrolled to the very end: the last section is the one showing, even if it can't reach the top.
    if (pages.scrollTop + pages.clientHeight >= pages.scrollHeight - 4) cur = SECTIONS[SECTIONS.length - 1][0];
    markTab(cur);
  });
  markTab(section || 'account');
  if (section) pages.scrollTop = $(`#sec-${section}`).offsetTop - 22;
}
function markTab(id) { document.querySelectorAll('#settings [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === id)); }
function closeSettings() { $('#settings')?.remove(); }

function srow(title, note, control) {
  return `<div class="srow"><div class="st"><div class="a">${title}</div>${note ? `<div class="b">${note}</div>` : ''}</div>${control}</div>`;
}
const sw = (id, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
const sel = (id, opts, v) => `<select id="${id}">${opts.map(([val, t]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;


// ---------- Color wheel ----------

function hsvToHex(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function hexToHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}

/// A small color wheel next to `anchor`: drag around it for the hue, in and out for how strong, and the
/// slider for how light. `onPick(hex)` runs when you let go, so one drag is one change (and one undo).
function openWheel(anchor, startHex, onPick) {
  $('#wheel-pop')?.remove();
  let [h, sat, v] = hexToHsv(HEX.test(startHex) ? startHex : '#BF6449');
  const pop = document.createElement('div');
  pop.id = 'wheel-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Pick a color');
  pop.innerHTML = `<div class="wheel"><div class="shade"></div><div class="knob"></div></div>
    <input type="range" class="light" min="25" max="100" aria-label="Lightness">
    <div class="wheel-foot"><span class="prev"></span><input class="field hex" maxlength="7" aria-label="Hex color" spellcheck="false"><button type="button" class="cozy small primary" data-done>Done</button></div>`;
  document.body.appendChild(pop);
  const wheel = pop.querySelector('.wheel'), knob = pop.querySelector('.knob'), shade = pop.querySelector('.shade');
  const light = pop.querySelector('.light'), hexIn = pop.querySelector('.hex'), prev = pop.querySelector('.prev');
  const cur = () => hsvToHex(h, sat, v);
  const draw = () => {
    const rad = (h - 90) * Math.PI / 180, R = wheel.clientWidth / 2;
    knob.style.left = R + Math.cos(rad) * sat * R + 'px'; knob.style.top = R + Math.sin(rad) * sat * R + 'px';
    knob.style.background = cur(); shade.style.opacity = 1 - v; prev.style.background = cur();
    light.value = Math.round(v * 100);
    light.style.setProperty('--hue', hsvToHex(h, sat, 1));
    if (document.activeElement !== hexIn) hexIn.value = cur();
  };
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(innerWidth - 228, r.left + r.width / 2 - 110)) + 'px';
  pop.style.top = (r.bottom + 300 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - 300)) + 'px';
  draw();
  let last = cur();
  const commit = () => { if (cur() !== last) { last = cur(); onPick(last); } };
  const at = ev => {
    const b = wheel.getBoundingClientRect(), R = b.width / 2;
    const dx = ev.clientX - b.left - R, dy = ev.clientY - b.top - R;
    h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360; sat = Math.min(1, Math.hypot(dx, dy) / R);
    draw();
  };
  wheel.onpointerdown = ev => { wheel.setPointerCapture(ev.pointerId); at(ev); wheel.onpointermove = at; };
  wheel.onpointerup = () => { wheel.onpointermove = null; commit(); };
  light.oninput = () => { v = light.value / 100; draw(); };
  light.onchange = commit;
  hexIn.oninput = () => { let x = hexIn.value.trim(); if (!x.startsWith('#')) x = '#' + x; if (HEX.test(x)) { [h, sat, v] = hexToHsv(x); draw(); } };
  hexIn.onchange = commit;
  const close = () => { pop.remove(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc, true); };
  const outside = ev => { if (!pop.contains(ev.target)) { commit(); close(); } };
  const esc = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
  pop.querySelector('[data-done]').onclick = () => { commit(); close(); };
  setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', esc, true); });
}

/// A tile per theme: a tiny page in its colors with "Aa" in its heading font, so you can see the look.
function themePicker(cur) {
  const dark = isDark();
  return `<div class="theme-pick" role="radiogroup" aria-label="Theme">${Object.entries(THEMES).map(([id, t]) => {
    const c = t[dark ? 'dark' : 'light'], r = 3 + 6 * Math.min(t.corners, 1.4);
    return `<button type="button" role="radio" aria-checked="${id === (cur || 'paper')}" data-theme-pick="${id}" title="${t.name}">
      <span class="sw" style="background:${c[0]};border-color:${id === 'typewriter' ? c[4] : c[3]};border-radius:${r}px"><span class="aa" style="color:${c[4]};font-family:${esc(t.display)};font-weight:${id === 'studio' ? 800 : 600}">Aa</span><span class="ac" style="background:${c[7]}"></span></span>
      <span class="nm">${t.name}</span></button>`;
  }).join('')}</div>`;
}
function renderSettings() {
  const pages = $('#settings-pages'); if (!pages) return;
  const top = pages.scrollTop;
  const st = S.settings;
  const sync = window.CalendhrSync;
  const hasBoxes = S.events.some(e => e.boxMinutes);
  let account;
  if (!sync || !sync.configured) {
    account = srow('Sign-in isn’t set up yet', 'Your classes are saved in this browser. Use Export and Import below to move them to the Mac app.', '');
  } else if (sync.user) {
    account = srow(`Signed in as ${esc(sync.user.email)}`, esc(sync.statusText || 'Your classes sync with the Mac app and any other browser you sign in on.'),
      '<button class="cozy small" id="acct-out">Sign Out</button>');
    if (sync.user.uid === (window.CALENDHR_FIREBASE || {}).ownerUid) {
      account += srow('Dashboard', 'How many people use Calendhr and how actively. Only your account can see it.',
        '<a class="cozy small" href="dashboard.html" target="_blank" rel="noopener" style="text-decoration:none">Open Dashboard</a>');
    }
  } else {
    const creating = S.acct.mode === 'up', shown = S.acct.show;
    const passField = (id, placeholder, auto) => `<div class="pass-field">
        <input class="boxed" id="${id}" type="${shown ? 'text' : 'password'}" autocomplete="${auto}" placeholder="${placeholder}">
        <button type="button" class="hover-btn eye-btn" data-eye-pass title="${shown ? 'Hide' : 'Show'} password" aria-label="${shown ? 'Hide' : 'Show'} password" aria-pressed="${shown}">${shown ? EYE_OFF : EYE}</button>
      </div>`;
    account = `<div class="account-form">
      <div class="soft-note">${creating ? 'Make an account to keep the same classes here and in the Mac app.' : 'Sign in to keep the same classes here and in the Mac app.'}</div>
      <input class="boxed" id="acct-email" type="email" autocomplete="${creating ? 'email' : 'username'}" placeholder="Email" value="${esc(S.acct.email)}">
      ${passField('acct-pass', creating ? 'Password (6 or more characters)' : 'Password', creating ? 'new-password' : 'current-password')}
      ${creating ? passField('acct-pass2', 'Type the password again', 'new-password') : ''}
      <div class="err" id="acct-err" ${sync.error ? '' : 'hidden'}>${esc(sync.error || '')}</div>
      <div class="acts">${creating
        ? '<button class="cozy primary small" id="acct-up">Create Account</button><span class="spacer"></span><button class="hover-btn" id="acct-mode">Have an account? Sign in</button>'
        : '<button class="cozy primary small" id="acct-in">Sign In</button><button class="hover-btn" id="acct-reset">Forgot password?</button><span class="spacer"></span><button class="hover-btn" id="acct-mode">New here? Create an account</button>'}
      </div></div>`;
  }
  pages.innerHTML = `
    <section id="sec-account"><h3>Account</h3><div class="group-box">${account}</div></section>
    <section id="sec-general"><h3>General</h3><div class="group-box">
      ${srow('Appearance', '', sel('s-appearance', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Match my device']], st.appearance))}
      <div class="srow theme-row"><div class="st"><div class="a">Theme</div><div class="b">Fonts, colors and shapes. Class colors stay the same.</div></div>${themePicker(st.theme)}</div>
      ${srow('Theme color', 'Tints the whole theme: page, sidebar, text and buttons.', `<span style="display:flex;gap:8px;align-items:center">${st.accent ? '<button class="hover-btn" id="s-accent-reset">Use the theme’s</button>' : ''}<button class="wheel-sw big ${st.accent ? 'on' : ''}" id="s-accent" style="--c:${st.accent || 'var(--accent)'}" title="Pick a theme color" aria-label="Pick a theme color"></button></span>`)}
      ${srow('Week starts on', '', sel('s-monday', [['false', 'Sunday'], ['true', 'Monday']], st.weekStartsMonday))}
    </div></section>
    <section id="sec-calendar"><h3>Calendar</h3><div class="group-box">
      ${srow('Hour height', 'Also on the toolbar, or the + and − keys.', sel('s-hour', HOUR_STEPS.map((h, i) => [h, HOUR_NAMES[i]]), st.hourHeight))}
      ${srow('Exact Times', 'A bracket beside each class shows its exact times; overlaps are marked (Shift+E).', sw('s-exact', st.exactTimes))}
      ${srow('New classes last', 'When you click an empty time or press N.', sel('s-newlen', [[30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1 hr 30 min'], [120, '2 hours']], st.newClassMinutes))}
      ${srow('Fade classes that are over', '', sw('s-dim', st.dimPast))}
    </div></section>
    <section id="sec-resizing"><h3>Moving &amp; resizing</h3><div class="group-box">
      ${srow('Resizing changes the class time', st.resizeChangesTime ? 'Dragging a class’s bottom edge changes when it ends.'
        : 'Dragging a class’s bottom edge only makes its block taller, so it’s easier to read. The time you set in the editor stays the same.', sw('s-resize', st.resizeChangesTime))}
      ${srow('Snap to', 'Moving and resizing step by this much.', sel('s-snap', [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes']], st.snapMinutes))}
      ${srow('Taller blocks', hasBoxes ? 'Some blocks were made taller than their class.' : 'No blocks have been made taller.', `<button class="cozy small" id="s-resetbox" ${hasBoxes ? '' : 'disabled'}>Reset All</button>`)}
    </div></section>
    <section id="sec-reminders"><h3>Reminders</h3><div class="group-box">
      ${srow('Notify me before class', 'While this page is open. Clicking the notification opens the class’s first link.', sw('s-notify', st.notify))}
      ${srow('How early', '', sel('s-lead', [[1, '1 minute before'], [5, '5 minutes before'], [10, '10 minutes before'], [15, '15 minutes before']], st.reminderMinutes))}
    </div></section>
    <section id="sec-backup"><h3>Your classes</h3><div class="group-box">
      ${srow('Backup', 'A copy of all your classes, links and notes. The Mac app opens the same file.', '<span style="display:flex;gap:8px"><button class="cozy small" id="s-export">Export…</button><button class="cozy small" id="s-import">Import…</button></span>')}
      ${srow('Import a calendar', 'Add classes from Google Calendar, Apple Calendar or any .ics file.', '<button class="cozy small" id="s-ics">Import Calendar…</button>')}
    </div></section>
    <section id="sec-help"><h3>Help</h3><div class="group-box">
      ${srow('Report an Issue', 'Something not working right, or an idea to make Calendhr better? It goes straight to the developer.', '<button class="cozy small" id="s-report">Report an Issue…</button>')}
    </div></section>`;
  pages.scrollTop = top;

  const on = (id, f) => { const x = $('#' + id); if (x) x.onchange = () => f(x); };
  $('#s-report').onclick = () => openReport();
  on('s-appearance', x => { setSetting('appearance', x.value); render(); renderSettings(); });
  const acb = $('#s-accent'); if (acb) acb.onclick = () => openWheel(acb, st.accent || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    hex => { setSetting('accent', hex.toUpperCase()); render(); renderSettings(); });
  const acr = $('#s-accent-reset'); if (acr) acr.onclick = () => { setSetting('accent', ''); render(); renderSettings(); };
  document.querySelectorAll('[data-theme-pick]').forEach(b => b.onclick = () => { setSetting('theme', b.dataset.themePick); render(); renderSettings(); });
  on('s-monday', x => { setSetting('weekStartsMonday', x.value === 'true'); S.weekStart = startOfWeek(S.focusKey); mmMonth = null; render(); });
  on('s-hour', x => { setSetting('hourHeight', Number(x.value)); render(); });
  on('s-exact', x => { setSetting('exactTimes', x.checked); render(); });
  on('s-newlen', x => setSetting('newClassMinutes', Number(x.value)));
  on('s-dim', x => { setSetting('dimPast', x.checked); render(); });
  on('s-resize', x => { setSetting('resizeChangesTime', x.checked); renderSettings(); });
  on('s-snap', x => setSetting('snapMinutes', Number(x.value)));
  on('s-lead', x => { setSetting('reminderMinutes', Number(x.value)); scheduleReminders(); });
  on('s-notify', async x => {
    if (x.checked && 'Notification' in window && Notification.permission !== 'granted') {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { x.checked = false; toast('Notifications are blocked for this site in your browser settings.', false); return; }
    }
    setSetting('notify', x.checked); scheduleReminders();
  });
  const rb = $('#s-resetbox'); if (rb) rb.onclick = () => {
    change(evs => evs.forEach(e => delete e.boxMinutes)); toast('All blocks are back to their real length'); renderSettings();
  };
  $('#s-export').onclick = exportBackup;
  $('#s-import').onclick = importBackup;
  $('#s-ics').onclick = () => { closeSettings(); importCalendar(); };

  const val = id => $('#' + id)?.value.trim();
  const showErr = m => { const e = $('#acct-err'); if (e) { e.hidden = !m; e.textContent = m || ''; } };
  const run = async (f) => { showErr(''); try { await f(); } catch (e) { showErr(e.message || String(e)); } };
  const bi = $('#acct-in'); if (bi) bi.onclick = () => run(() => sync.signIn(val('acct-email'), $('#acct-pass').value));
  const bu = $('#acct-up'); if (bu) bu.onclick = () => run(() => {
    if ($('#acct-pass').value !== $('#acct-pass2').value) throw new Error('The two passwords don\u2019t match.');
    return sync.signUp(val('acct-email'), $('#acct-pass').value);
  });
  // Switching between signing in and making an account (or showing the password) keeps what's typed.
  const keepTyped = () => { S.acct.email = $('#acct-email')?.value || ''; return [$('#acct-pass')?.value || '', $('#acct-pass2')?.value || '']; };
  const restore = ([a, b]) => { if ($('#acct-pass')) $('#acct-pass').value = a; if ($('#acct-pass2')) $('#acct-pass2').value = b; };
  const bm = $('#acct-mode'); if (bm) bm.onclick = () => {
    const typed = keepTyped(); S.acct.mode = S.acct.mode === 'up' ? 'in' : 'up'; renderSettings(); restore([typed[0], '']);
    $('#acct-email')?.focus();
  };
  document.querySelectorAll('[data-eye-pass]').forEach(b => b.onclick = () => {
    const typed = keepTyped(); S.acct.show = !S.acct.show; renderSettings(); restore(typed);
  });
  $('#acct-pass2')?.addEventListener('keydown', e => { if (e.key === 'Enter') bu?.click(); });
  const br = $('#acct-reset'); if (br) br.onclick = () => run(async () => { await sync.resetPassword(val('acct-email')); showErr(''); toast('Password reset email sent.', false); });
  const bo = $('#acct-out'); if (bo) bo.onclick = () => run(() => sync.signOut());
  $('#acct-pass')?.addEventListener('keydown', e => { if (e.key === 'Enter') (bi || bu)?.click(); });
}

// ---------- Backup ----------

function exportBackup() {
  const blob = new Blob([JSON.stringify(saveFile(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Calendhr Backup ${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Exported ${S.events.length} classes`, false);
}
function importBackup() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const f = JSON.parse(await inp.files[0].text());
      if (!f || !Array.isArray(f.events)) throw new Error();
      const evs = f.events.map(normalizeEvent).filter(Boolean);
      change(list => {
        list.splice(0, list.length, ...evs);
        if (Array.isArray(f.homework)) S.homework = f.homework.map(normalizeHomework).filter(Boolean);
      });
      toast(`Imported ${evs.length} classes`);
    } catch { toast("That file isn't a Calendhr backup.", false); }
  };
  inp.click();
}

// ---------- Reminders (while the page is open) ----------

let reminderTimers = [];
function scheduleReminders() {
  reminderTimers.forEach(clearTimeout); reminderTimers = [];
  if (!S.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date(), lead = S.settings.reminderMinutes * 60000;
  for (const o of upcoming(now, 30, 2, true)) {
    const wait = o.startDate - now - lead;
    if (wait < 0 || wait > 24 * 3600000) continue;
    reminderTimers.push(setTimeout(() => {
      const n = new Notification(o.event.name, { body: `${range(o.start, o.end)}${o.event.topic ? ' · ' + o.event.topic : ''}`, tag: o.id });
      n.onclick = () => { window.focus(); if (o.event.links[0]) openLink(o.event.links[0]); n.close(); };
    }, wait));
  }
}

// ---------- Homework ----------

function normalizeHomework(h) {
  if (!h || typeof h.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(h.due || '')) return null;
  return { id: validID(h.id), title: h.title, classKey: String(h.classKey || ''), due: h.due, done: !!h.done };
}
const className = key => S.events.find(e => eventKey(e) === key)?.name;
const classColor = key => { const e = S.events.find(x => eventKey(x) === key); return e ? colorOf(e.colorIndex) : 'var(--ink-soft)'; };

/// The first day after `day` that the class meets, within the next few months.
function nextMeetingDay(key, day) {
  const list = S.events.filter(e => eventKey(e) === key);
  if (!list.length) return null;
  for (let i = 1; i <= 120; i++) { const k = addDays(day, i); if (list.some(e => occurs(e, k))) return k; }
  return null;
}
function dueText(due, today) {
  if (due < today) return { text: 'Was due ' + fmt(dateOf(due), { month: 'short', day: 'numeric' }), urgent: true };
  if (due === today) return { text: 'Due today', urgent: true };
  if (due === addDays(today, 1)) return { text: 'Due tomorrow', urgent: false };
  if (due <= addDays(today, 6)) return { text: 'Due ' + fmt(dateOf(due), { weekday: 'long' }), urgent: false };
  return { text: 'Due ' + fmt(dateOf(due), { weekday: 'short', month: 'short', day: 'numeric' }), urgent: false };
}
function homeworkList(today) {
  const open = S.homework.filter(h => !h.done).sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
  const done = S.homework.filter(h => h.done && h.due >= today).sort((a, b) => a.due.localeCompare(b.due));
  return open.concat(done);
}
function hwRow(h, today, compact = false) {
  const d = dueText(h.due, today), name = className(h.classKey);
  return `<div class="hw-row ${h.done ? 'done' : ''}" data-hw="${esc(h.id)}" style="--c:${classColor(h.classKey)}">
    <button class="hw-check" data-hw-toggle title="${h.done ? 'Mark as not done' : 'Mark as done'}" aria-label="${h.done ? 'Mark as not done' : 'Mark as done'}: ${esc(h.title)}" aria-pressed="${h.done}">${icon(h.done ? 'checkCircle' : 'circle')}</button>
    <button class="hw-body" data-hw-edit title="Edit">
      <span class="t">${esc(h.title)}</span>
      <span class="s">${!compact && name ? esc(name) + ' · ' : ''}<span class="${!h.done && d.urgent ? 'urgent' : ''}">${esc(d.text)}</span></span>
    </button>
  </div>`;
}
function wireHomework(el) {
  el.querySelectorAll('[data-hw-toggle]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    const id = b.closest('[data-hw]').dataset.hw;
    change(() => { const h = S.homework.find(x => x.id === id); if (h) h.done = !h.done; });
  });
  el.querySelectorAll('[data-hw-edit]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    const h = S.homework.find(x => x.id === b.closest('[data-hw]').dataset.hw);
    if (h) homeworkForm(h, false);
  });
}
function renderHomework() {
  const today = todayKey(), items = homeworkList(today);
  const el = $('#homework');
  el.innerHTML = `<div class="section-label hw-head">Homework
      <button class="hover-btn" id="hw-add" title="Add homework" aria-label="Add homework">${icon('plus')}</button></div>
    ${items.length ? items.map(h => hwRow(h, today)).join('') : '<div class="empty-note">Nothing due. Add homework with +, or from a class’s details.</div>'}`;
  $('#hw-add').onclick = () => homeworkForm({ id: validID(), title: '', classKey: '', due: addDays(today, 1), done: false }, true);
  wireHomework(el);
}
function saveHomework(h) {
  const title = h.title.trim();
  if (!title) return;
  change(() => {
    const i = S.homework.findIndex(x => x.id === h.id);
    const item = { ...h, title };
    if (i >= 0) S.homework[i] = item; else S.homework.push(item);
  });
}
function deleteHomework(id) {
  const h = S.homework.find(x => x.id === id);
  change(() => { S.homework = S.homework.filter(x => x.id !== id); });
  toast(`Deleted ${h ? h.title : 'homework'}`);
}
function homeworkForm(h, isNew) {
  const item = { ...h };
  const el = document.createElement('div');
  el.className = 'backdrop';
  const classes = classSummaries();
  el.innerHTML = `<div class="card dialog hw-form" role="dialog" aria-modal="true" aria-label="${isNew ? 'New homework' : 'Edit homework'}">
    <h3>${isNew ? 'New homework' : 'Edit homework'}</h3>
    <input type="text" id="hw-title" placeholder="What's due?" value="${esc(item.title)}" autocomplete="off">
    <div class="hw-fields">
      <label for="hw-class">Class</label>
      <select id="hw-class"><option value="">No class</option>${classes.map(c => `<option value="${esc(c.id)}" ${c.id === item.classKey ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <label for="hw-due">Due</label>
      <input type="date" id="hw-due" value="${item.due}">
    </div>
    <div class="hw-acts">
      ${isNew ? '' : '<button class="hover-btn danger" data-del>Delete</button>'}
      <span class="spacer"></span>
      <button class="cozy" data-cancel>Cancel</button>
      <button class="cozy primary" data-save>${isNew ? 'Add' : 'Save'}</button>
    </div></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); };
  const save = () => {
    item.title = $('#hw-title').value; item.classKey = $('#hw-class').value;
    const due = $('#hw-due').value; if (/^\d{4}-\d{2}-\d{2}$/.test(due)) item.due = due;
    if (!item.title.trim()) { $('#hw-title').focus(); return; }
    close(); saveHomework(item);
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); save(); }
  };
  document.addEventListener('keydown', onKey, true);
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('[data-cancel]')) return close();
    if (e.target.closest('[data-save]')) return save();
    if (e.target.closest('[data-del]')) { close(); deleteHomework(item.id); }
  });
  $('#overlay-root').appendChild(el);
  // A new item for a class is due at that class's next meeting.
  if (isNew) $('#hw-class').onchange = () => {
    const d = nextMeetingDay($('#hw-class').value, todayKey());
    if (d) $('#hw-due').value = d;
  };
  $('#hw-title').focus();
}
/// In a class's details: what's due for it, and a line to add more (due at the next class).
function popoverHomework(o) {
  const key = eventKey(o.event), today = todayKey();
  const items = S.homework.filter(h => h.classKey === key && (!h.done || h.due >= today))
    .sort((a, b) => (a.done - b.done) || a.due.localeCompare(b.due));
  const next = nextMeetingDay(key, o.day) || addDays(o.day, 7);
  const when = dueText(next, today).text.replace(/^Due /, '');
  return `<div class="pop-hw"><div class="section-label">Homework</div>
    ${items.map(h => hwRow(h, today, true)).join('')}
    <div class="hw-add-line">${icon('plus')}<input type="text" id="pop-hw-input" data-due="${next}" placeholder="Add homework due ${esc(when)}" autocomplete="off"></div></div>`;
}

// ---------- Starting soon ----------

/// A band over the calendar from ten minutes before a class until ten minutes into it, with Join right there.
function renderSoon() {
  const now = new Date();
  const u = upcoming(now, 4).find(o => {
    const m = (o.startDate - now) / 60000;
    return m <= 10 && m > -10 && !S.dismissedBanners.has(o.id);
  });
  const el = $('#soon');
  if (!u) { if (el.innerHTML) el.innerHTML = ''; el.hidden = true; return; }
  const e = u.event, secs = Math.round((u.startDate - now) / 1000), link = e.links[0];
  const status = secs > 60 ? `Starts in ${Math.max(1, Math.round(secs / 60))} min · ${range(e.start, e.end)}`
    : secs > -60 ? `Starting now · ${range(e.start, e.end)}`
    : `Started ${Math.floor(-secs / 60)} min ago · until ${clock(e.end)}`;
  el.hidden = false;
  const fresh = el.dataset.id !== u.id;
  const html = `<div class="soon-band ${fresh ? 'fresh' : ''}" style="${evVars(e.colorIndex)}">
    <span class="soon-ico">${icon('bell')}</span>
    <div class="soon-text"><div class="n">${esc(e.name)}</div><div class="s">${esc(status)}</div></div>
    <button class="cozy small soon-details" style="--btn:${colorOf(e.colorIndex)};--on-btn:${onColor(colorOf(e.colorIndex))}">Details</button>
    ${link ? `<button class="cozy small primary soon-join" style="--btn:${colorOf(e.colorIndex)};--on-btn:${onColor(colorOf(e.colorIndex))}" title="${esc(link.url)}">${icon(isVideo(link) ? 'video' : 'arrowUpRight')}${isVideo(link) ? 'Join class' : 'Open link'}</button>` : ''}
    <button class="hover-btn soon-x" title="Hide this" aria-label="Hide this">${icon('xmark')}</button></div>`;
  if (el.dataset.html === html) return;
  el.dataset.html = html;
  el.dataset.id = u.id;
  el.innerHTML = html;
  el.querySelector('.soon-details').onclick = () => reveal(u);
  el.querySelector('.soon-join')?.addEventListener('click', () => openLink(link));
  el.querySelector('.soon-x').onclick = () => { S.dismissedBanners.add(u.id); renderSoon(); };
}

// ---------- Calendar import (.ics) ----------

/// Reads .ics calendars (Google, Apple, Outlook): one-off and weekly events from today on become classes.
function parseICS(text) {
  const lines = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && lines.length) lines[lines.length - 1] += raw.slice(1);
    else lines.push(raw);
  }
  const blocks = [];
  let cur = null, nested = 0;
  for (const l of lines) {
    const up = l.toUpperCase();
    if (up === 'BEGIN:VEVENT') { cur = []; nested = 0; continue; }
    if (up === 'END:VEVENT') { if (cur) blocks.push(cur); cur = null; continue; }
    if (!cur) continue;
    if (up.startsWith('BEGIN:')) { nested++; continue; }
    if (up.startsWith('END:')) { nested--; continue; }
    if (nested) continue;
    const p = icsProp(l); if (p) cur.push(p);
  }
  const today = todayKey(), items = [];
  let skipped = 0;
  const colorFor = new Map(S.events.map(e => [eventKey(e), e.colorIndex]));
  const used = new Set(S.events.map(e => ((e.colorIndex % PALETTE.length) + PALETTE.length) % PALETTE.length));
  for (const b of blocks) {
    const first = n => b.find(p => p.name === n);
    if (first('RECURRENCE-ID')) continue;
    if ((first('STATUS')?.value || '').toUpperCase() === 'CANCELLED') continue;
    const ds = first('DTSTART') && icsDate(first('DTSTART'));
    if (!ds) { skipped++; continue; }
    let endMs = null;
    const de = first('DTEND') && icsDate(first('DTEND'));
    if (de) endMs = de.ms;
    else if (first('DURATION')) { const s = icsDuration(first('DURATION').value); if (s) endMs = ds.ms + s * 1000; }
    if (!endMs || endMs <= ds.ms) endMs = ds.ms + 3600000;
    const mins = Math.round((endMs - ds.ms) / 60000);
    if (mins > 1440) { skipped++; continue; }
    const start = new Date(ds.ms), dayKey = keyOf(start), startMin = start.getHours() * 60 + start.getMinutes();
    const name = icsUnescape(first('SUMMARY')?.value || '').trim() || 'Untitled';
    const e = { id: validID(), name, topic: '', colorIndex: 0, date: dayKey, start: startMin, end: startMin + mins,
      repeatsWeekly: false, weekdays: [], exceptions: [], links: [], notes: '' };
    const rr = first('RRULE');
    if (rr) {
      const r = {};
      for (const part of rr.value.split(';')) { const [k, v] = part.split('='); if (v !== undefined) r[k.toUpperCase()] = v; }
      const freq = (r.FREQ || '').toUpperCase();
      if (!['WEEKLY', 'DAILY'].includes(freq) || Number(r.INTERVAL || 1) !== 1) { skipped++; continue; }
      // BYDAY is in the calendar's own time zone; move it if the start lands on another day here.
      const shift = weekday(dayKey) - ds.srcWeekday;
      const codes = { SU: 1, MO: 2, TU: 3, WE: 4, TH: 5, FR: 6, SA: 7 };
      let days = (r.BYDAY || '').split(',').map(x => codes[x.slice(-2).toUpperCase()]).filter(Boolean);
      if (!days.length) days = freq === 'DAILY' ? [1, 2, 3, 4, 5, 6, 7] : [ds.srcWeekday];
      e.weekdays = [...new Set(days.map(d => ((d - 1 + shift) % 7 + 7) % 7 + 1))].sort();
      e.repeatsWeekly = true;
      const u = r.UNTIL && icsDate({ name: 'UNTIL', params: {}, value: r.UNTIL });
      if (u) e.until = keyOf(new Date(u.ms));
      else if (r.COUNT) e.until = addDays(dayKey, Math.ceil(Number(r.COUNT) / e.weekdays.length) * 7 - 1);
      for (const ex of b.filter(p => p.name === 'EXDATE')) {
        for (const v of ex.value.split(',')) { const d = icsDate({ name: 'EXDATE', params: ex.params, value: v }); if (d) e.exceptions.push(keyOf(new Date(d.ms))); }
      }
      if (e.until && e.until < today) continue;
    } else if (dayKey < today) continue;

    if (S.events.some(x => eventKey(x) === eventKey(e) && x.date === e.date && x.start === e.start)) continue;

    const desc = icsUnescape(first('DESCRIPTION')?.value || '');
    const urls = [first('URL')?.value || '', icsUnescape(first('LOCATION')?.value || ''), desc]
      .flatMap(t => t.match(/https?:\/\/[^\s<>"')\]]+/g) || []);
    const links = [...new Set(urls)].map(u => ({ id: validID(), label: '', url: u }));
    e.links = links.filter(isVideo).concat(links.filter(l => !isVideo(l))).slice(0, 4);
    e.notes = desc.trim().slice(0, 1500);
    const k = eventKey(e);
    if (colorFor.has(k)) e.colorIndex = colorFor.get(k);
    else {
      let c = PALETTE.findIndex((_, i) => !used.has(i)); if (c < 0) c = colorFor.size % PALETTE.length;
      used.add(c); colorFor.set(k, c); e.colorIndex = c;
    }
    items.push({ event: e, include: true, summary: `${e.repeatsWeekly ? repeatText(e) : shortDay(e.date)} · ${clock(e.start)}` });
  }
  items.sort((a, b) => a.event.name.toLowerCase().localeCompare(b.event.name.toLowerCase()) || a.event.date.localeCompare(b.event.date));
  return { items, skipped };
}
function icsProp(line) {
  let q = false, c = -1;
  for (let i = 0; i < line.length; i++) { if (line[i] === '"') q = !q; if (line[i] === ':' && !q) { c = i; break; } }
  if (c < 0) return null;
  const head = line.slice(0, c).split(';'), params = {};
  for (const p of head.slice(1)) { const j = p.indexOf('='); if (j > 0) params[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ''); }
  return { name: head[0].toUpperCase(), params, value: line.slice(c + 1) };
}
/// A date-time as ms, with its weekday where it was written. All-day dates return null (they aren't classes).
function icsDate(p) {
  let v = p.value.trim();
  if ((p.params.VALUE || '').toUpperCase() === 'DATE' || v.length === 8) {
    if (!(p.name === 'UNTIL' || p.name === 'EXDATE') || v.length !== 8) return null;
    v += 'T120000';
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)/.exec(v);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1, 7).map(Number);
  const srcWeekday = new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 1;
  if (m[7]) return { ms: Date.UTC(y, mo - 1, d, h, mi, s), srcWeekday };
  const tz = p.params.TZID;
  if (tz) {
    try {
      const guess = Date.UTC(y, mo - 1, d, h, mi, s);
      let ms = guess - tzOffset(tz, guess);
      const off2 = tzOffset(tz, ms);
      ms = guess - off2;
      return { ms, srcWeekday };
    } catch {}
  }
  return { ms: new Date(y, mo - 1, d, h, mi, s).getTime(), srcWeekday };
}
function tzOffset(tz, ms) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
function icsDuration(s) {
  let total = 0, num = '', sawT = false;
  for (const ch of s.toUpperCase()) {
    if (/\d/.test(ch)) { num += ch; continue; }
    const n = Number(num) || 0; num = '';
    if (ch === 'W') total += n * 604800; else if (ch === 'D') total += n * 86400; else if (ch === 'T') sawT = true;
    else if (ch === 'H') total += n * 3600; else if (ch === 'M') total += sawT ? n * 60 : n * 2592000; else if (ch === 'S') total += n;
  }
  return total || null;
}
const icsUnescape = s => s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\;/g, ';').replace(/\\\\/g, '\\');

function importCalendar() {
  const el = document.createElement('div');
  el.className = 'backdrop';
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  let preview = null;
  const draw = () => {
    if (!preview) {
      el.innerHTML = `<div class="card dialog import-card" role="dialog" aria-modal="true" aria-label="Import a calendar">
        <h3>Import a calendar</h3>
        <p>Bring classes in from Google Calendar, Apple Calendar, Outlook or any .ics file. You’ll pick which ones to add.</p>
        <button class="cozy primary" data-pick>Choose a .ics File…</button>
        <p class="hint">Apple Calendar: File → Export. Google Calendar: Settings → your calendar → open the “Secret address in iCal format” link to download it. The Mac app can also read that link directly.</p>
        <div class="hw-acts"><span class="spacer"></span><button class="cozy" data-cancel>Cancel</button></div></div>`;
      return;
    }
    const n = preview.items.filter(i => i.include).length, all = n === preview.items.length;
    el.innerHTML = `<div class="card dialog import-card" role="dialog" aria-modal="true" aria-label="Pick classes to add">
      <h3>Pick classes to add</h3>
      <div class="imp-sub"><span>${preview.items.length} found in ${esc(preview.source)}${preview.skipped ? ` · ${preview.skipped} all-day or unusual events left out` : ''}</span>
        <button class="hover-btn" data-all>${all ? 'Select None' : 'Select All'}</button></div>
      <div class="imp-list">${preview.items.map((it, i) => `<button class="imp-row" data-i="${i}" aria-pressed="${it.include}">
        <span class="box">${it.include ? icon('check', 'bold') : ''}</span>
        <span class="dot" style="--c:${colorOf(it.event.colorIndex)}"></span>
        <span class="txt"><span class="n">${esc(it.event.name)}</span><span class="s">${esc(it.summary)}</span></span>
        ${it.event.links.length ? `<span class="li">${icon(isVideo(it.event.links[0]) ? 'video' : 'link')}</span>` : ''}</button>`).join('')}</div>
      <div class="hw-acts"><button class="hover-btn" data-back>Back</button><span class="spacer"></span>
        <button class="cozy" data-cancel>Cancel</button>
        <button class="cozy primary" data-add ${n ? '' : 'disabled'}>${n ? `Add ${n} ${n === 1 ? 'Class' : 'Classes'}` : 'Add Classes'}</button></div></div>`;
  };
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('[data-cancel]')) return close();
    if (e.target.closest('[data-pick]')) {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.ics,text/calendar';
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        const text = await f.text();
        if (!text.includes('BEGIN:VCALENDAR')) { toast("That file isn't a calendar (.ics).", false); return; }
        const r = parseICS(text);
        if (!r.items.length) { toast(`No new classes from today on in ${f.name}.`, false); return; }
        preview = { source: f.name, ...r }; draw();
      };
      inp.click();
      return;
    }
    if (!preview) return;
    const row = e.target.closest('[data-i]');
    if (row) { const it = preview.items[+row.dataset.i]; it.include = !it.include; draw(); return; }
    if (e.target.closest('[data-all]')) { const all = preview.items.every(i => i.include); preview.items.forEach(i => i.include = !all); draw(); return; }
    if (e.target.closest('[data-back]')) { preview = null; draw(); return; }
    if (e.target.closest('[data-add]')) {
      const add = preview.items.filter(i => i.include).map(i => i.event);
      close();
      if (!add.length) return;
      change(evs => evs.push(...add));
      toast(`Added ${add.length} ${add.length === 1 ? 'class' : 'classes'} from ${preview.source}`);
      const firstDay = add.map(x => x.date).sort()[0];
      jump(firstDay > todayKey() ? firstDay : todayKey());
    }
  });
  draw();
  $('#overlay-root').appendChild(el);
}

// ---------- Sync hooks (used by sync.js) ----------

window.Calendhr = {
  getFile: saveFile,
  /// Cloud classes arrived (from the Mac app or another browser).
  applyRemote(file) {
    const evs = (file.events || []).map(normalizeEvent).filter(Boolean);
    const hw = Array.isArray(file.homework) ? file.homework.map(normalizeHomework).filter(Boolean) : S.homework;
    const settingsChanged = applySyncedSettings(file.settings);
    if (!settingsChanged && JSON.stringify(evs) === JSON.stringify(S.events) && JSON.stringify(hw) === JSON.stringify(S.homework)) return;
    S.events = evs;
    S.homework = hw;
    persist(true);
    if (settingsChanged) renderSettings();
  },
  /// First sign-in on this device: keep classes from both sides.
  mergeRemote(file) {
    const remote = (file.events || []).map(normalizeEvent).filter(Boolean);
    const ids = new Set(remote.map(e => e.id));
    const merged = remote.concat(S.events.filter(e => !ids.has(e.id)));
    S.events = merged;
    const rhw = (Array.isArray(file.homework) ? file.homework : []).map(normalizeHomework).filter(Boolean);
    const hwIDs = new Set(rhw.map(h => h.id));
    S.homework = rhw.concat(S.homework.filter(h => !hwIDs.has(h.id)));
    applySyncedSettings(file.settings);
    LS.set('classes', saveFile());
    scheduleReminders(); render();
    return saveFile();
  },
  hasLocalClasses: () => S.events.length > 0,
  refreshAccount() { renderSettings(); renderSyncStatus(); },
};
function renderSyncStatus() {
  const s = window.CalendhrSync, el = $('#sync-status');
  if (!s || !s.configured || !s.user) { el.textContent = ''; el.title = ''; return; }
  el.textContent = s.error ? 'Sync problem' : s.syncing ? 'Syncing…' : 'Synced';
  el.classList.toggle('err', !!s.error);
  el.title = s.error || `Signed in as ${s.user.email}`;
}

// ---------- Start ----------

function init() {
  fillStaticIcons();
  loadLocal();
  S.weekStart = startOfWeek(todayKey());
  render();
  scrollToFirstClass();
  scheduleReminders();

  const daysEl = $('#days');
  daysEl.addEventListener('pointerdown', onGridDown);
  daysEl.addEventListener('pointermove', onGridMove);
  daysEl.addEventListener('pointerup', onGridUp);
  daysEl.addEventListener('pointercancel', () => { S.drag = null; render(); });
  daysEl.addEventListener('keydown', e => {
    const card = e.target.closest?.('.ev');
    if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); S.popoverId = card.dataset.pid; render(); }
  });

  $('#today-btn').onclick = () => jump(todayKey());
  $('#prev-btn').onclick = () => shiftWeek(-1);
  $('#next-btn').onclick = () => shiftWeek(1);
  $('#zoom-in').onclick = () => zoom(1);
  $('#zoom-out').onclick = () => zoom(-1);
  $('#exact-btn').onclick = () => { setSetting('exactTimes', !S.settings.exactTimes); render(); };
  $('#new-btn').onclick = () => newClass();
  $('#settings-btn').onclick = () => openSettings();
  $('#sync-status').onclick = () => openSettings('account');
  $('#sidebar-toggle').onclick = () => { setSetting('sidebar', !S.settings.sidebar); render(); };
  if (innerWidth <= 860 && S.settings.sidebar) { S.settings.sidebar = false; render(); }

  document.addEventListener('pointerdown', e => {
    if (S.popoverId && !e.target.closest('#popover') && !e.target.closest('.ev') && !e.target.closest('.backdrop')) closePopover();
  });
  $('#grid-scroll').addEventListener('scroll', () => { if (S.popoverId) renderPopover(); });
  addEventListener('resize', () => { render(); });
  addEventListener('storage', e => { if (e.key === 'calendhr.classes') { loadLocal(); render(); } });

  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, select')) {
      if (e.key === 'Escape' && S.editor) { e.preventDefault(); closeEditor(); }
      else if (e.key === 'Enter' && S.editor && e.target.tagName === 'INPUT') { e.preventDefault(); saveDraft(); }
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (S.editor) {
      if (e.key === 'Escape') closeEditor();
      else if (e.key === 'Enter') saveDraft();
      return;
    }
    if ($('#settings')) { if (e.key === 'Escape') closeSettings(); return; }
    if ($('.backdrop')) return;
    if (mod || e.altKey) return;
    const p = S.popoverId && S.placed.get(S.popoverId);
    if (e.key === 'Escape') closePopover();
    else if (p && e.key === 'e') { e.preventDefault(); edit(p.occ); }
    else if (p && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); askDelete(p.occ); }
    else if (e.key === 'n') { e.preventDefault(); newClass(); }
    else if (e.key === 't') jump(todayKey());
    else if (e.key === '[') shiftWeek(-1);
    else if (e.key === ']') shiftWeek(1);
    else if (e.key === 'E') { setSetting('exactTimes', !S.settings.exactTimes); render(); }
    else if (e.key === '=' || e.key === '+') zoom(1);
    else if (e.key === '-') zoom(-1);
    else if (e.key === '0') { setSetting('hourHeight', DEFAULT_HOUR); render(); }
  });

  // Keep "now", the greeting and Up next current.
  setInterval(() => { if (!S.drag && !S.editor) { renderGutter(); renderSidebar(); renderGrid(); if (S.popoverId) renderPopover(); } }, 30000);
  setInterval(scheduleReminders, 3600000);
  setInterval(() => { if (!S.drag) renderSoon(); }, 5000);
}

init();
