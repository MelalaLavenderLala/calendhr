// Homeroom on the web: the same week calendar as the Mac app, in one page.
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
  appearance: 'light', weekStartsMonday: false, hourHeight: DEFAULT_HOUR, exactTimes: false,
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

const LS = {
  get(k, d) { try { const v = localStorage.getItem('homeroom.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('homeroom.' + k, JSON.stringify(v)); } catch {} },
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
  tray: '<path d="M3 11.5 5 4.5h10l2 7v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5z"/><path d="M3 11.5h4l1 2h4l1-2h4"/>',
};
const icon = (name, cls) => svg(I[name], cls);
const EYE = icon('eye'), EYE_OFF = icon('eyeSlash');
const ICONS = {
  account: icon('person'), general: icon('gear'), calendar: icon('calendar'),
  resizing: icon('updown'), reminders: icon('bell'), backup: icon('tray'),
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
const colorOf = i => PALETTE[pIndex(i)][1];
function isDark() {
  const a = S.settings.appearance;
  return a === 'dark' || (a === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}
function evVars(i) {
  const c = colorOf(i), dark = isDark();
  const paper = dark ? '#201D1A' : '#FBF8F3';
  const fill = mix(c, paper, dark ? 0.68 : 0.78), strong = mix(c, paper, dark ? 0.58 : 0.70);
  const ink = mix(c, dark ? '#F6EFE6' : '#2A231E', 0.55);
  return `--c:${c};--fill:${fill};--fill-strong:${strong};--evink:${ink}`;
}

// ---------- State ----------

const S = {
  events: [],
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
const saveFile = () => ({ version: 1, events: S.events, settings: syncedSettings() });

// Synced everywhere you sign in. Reminders and the sidebar stay per device (notifications and screen size differ).
const SYNCED = ['appearance', 'weekStartsMonday', 'hourHeight', 'exactTimes', 'newClassMinutes', 'dimPast', 'resizeChangesTime', 'snapMinutes'];
const VALID = {
  appearance: v => ['light', 'dark', 'system'].includes(v),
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
const pushSettings = () => window.HomeroomSync?.push(saveFile());

/// Every change goes through here, so Undo can take it back and sync can send it.
function change(fn) {
  S.undo.push(JSON.stringify(S.events));
  if (S.undo.length > 60) S.undo.shift();
  S.redo = [];
  fn(S.events);
  persist();
}
function persist(fromRemote = false) {
  LS.set('classes', saveFile());
  if (!fromRemote) window.HomeroomSync?.push(saveFile());
  scheduleReminders();
  render();
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(JSON.stringify(S.events));
  S.events = JSON.parse(S.undo.pop());
  persist(); toast('Undone', false);
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(JSON.stringify(S.events));
  S.events = JSON.parse(S.redo.pop());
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
  $('meta[name="theme-color"]').content = dark ? '#201D1A' : '#FBF8F3';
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
  renderDayHeader();
  renderGutter();
  renderGrid();
  renderSidebar();
  if (S.popoverId) renderPopover();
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
  if (ti >= 0) html += `<div class="now-line" style="left:${ti * colW}px;width:${colW}px;top:${nowMinutes() / 60 * H - 0.75}px"></div>`;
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
  let out = `<div class="ev ${compact ? 'compact' : ''} ${tall ? 'tall' : ''} ${selected ? 'selected' : ''} ${past ? 'past' : ''}"
    data-pid="${esc(p.id)}" style="${vars};left:${x + 2}px;top:${y}px;width:${cardW}px;height:${h}px;z-index:${z}"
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
      ${link ? `<button class="cozy primary" style="--btn:${colorOf(e.colorIndex)}" data-join="0">${icon(isVideo(link) ? 'video' : 'arrowUpRight')}${isVideo(link) ? 'Join class' : 'Open link'}</button>` : ''}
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
    el.innerHTML = '<div class="section-label">Classes</div><div class="empty-note">Each class you add gets a row here. You can hide one for a while, or change its color.</div>';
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
  el.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => jumpToClass(b.closest('.class-row').dataset.key)));
  el.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', ev => {
    ev.stopPropagation();
    const row = b.closest('.class-row'), k = row.dataset.key;
    el.querySelector('.palette-pop')?.remove();
    const pop = document.createElement('div');
    pop.className = 'palette-pop';
    pop.innerHTML = PALETTE.map(([n, c], i) => `<button style="--c:${c}" data-i="${i}" title="${n}" aria-label="${n}"></button>`).join('');
    row.appendChild(pop);
    pop.addEventListener('click', e2 => {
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
  const links = e.links.map((l, i) => `<div class="link-row">
      <span class="li">${icon(isVideo(l) ? 'video' : 'link')}</span>
      <div class="lt"><div class="a">${esc(linkTitle(l))}</div><div class="b">${esc(linkHost(l))}</div></div>
      <button class="hover-btn" data-copy="${i}" title="Copy link" aria-label="Copy link">${icon('copy')}</button>
      <button class="cozy small ${i === 0 ? 'primary' : ''}" style="--btn:${colorOf(e.colorIndex)}" data-open="${i}" title="${esc(l.url)}">${i === 0 ? 'Join' : 'Open'}</button>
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
    ${e.notes ? `<div class="pop-notes">${linkify(e.notes)}</div>` : ''}`;
  pop.hidden = false;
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
  const wdBtns = weekdayOrder().map(wd => `<button type="button" class="${d.weekdays.includes(wd) ? 'on' : ''}" data-wd="${wd}" aria-pressed="${d.weekdays.includes(wd)}">${esc(wdName(wd).slice(0, 2))}</button>`).join('');
  el.innerHTML = `<div class="card editor" role="dialog" aria-modal="true" aria-label="${d.editingID ? 'Edit class' : 'New class'}">
    <div class="head"><h2>${d.editingID ? 'Edit class' : 'New class'}</h2><div class="sub" id="ed-sub"></div></div>
    <div class="body">
      <div class="group-box">
        <div class="frow name-row"><label for="ed-name">Class</label>
          <input class="field grow" id="ed-name" data-f="name" placeholder="Name, e.g. AP Biology" value="${esc(d.name)}" autocomplete="off">
          ${sums.length ? '<button type="button" class="hover-btn" id="ed-pick" title="Pick one of your classes (fills in its color and links)" aria-label="Pick one of your classes">' + icon('chevronDown') + '</button>' : ''}
        </div>
        <div class="frow"><label for="ed-topic">Topic</label><input class="field grow" id="ed-topic" data-f="topic" placeholder="Optional" value="${esc(d.topic)}"></div>
        <div class="frow"><span class="lbl">Color</span><div class="swatches">${PALETTE.map(([n, c], i) =>
          `<button type="button" class="${pIndex(d.colorIndex) === i ? 'on' : ''}" style="--c:${c}" data-color="${i}" title="${n}" aria-label="${n}">${pIndex(d.colorIndex) === i ? icon('check', 'bold') : ''}</button>`).join('')}</div></div>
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
  ['resizing', 'Moving & resizing'], ['reminders', 'Reminders'], ['backup', 'Your classes'],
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


function renderSettings() {
  const pages = $('#settings-pages'); if (!pages) return;
  const top = pages.scrollTop;
  const st = S.settings;
  const sync = window.HomeroomSync;
  const hasBoxes = S.events.some(e => e.boxMinutes);
  let account;
  if (!sync || !sync.configured) {
    account = srow('Sign-in isn’t set up yet', 'Your classes are saved in this browser. Use Export and Import below to move them to the Mac app.', '');
  } else if (sync.user) {
    account = srow(`Signed in as ${esc(sync.user.email)}`, esc(sync.statusText || 'Your classes sync with the Mac app and any other browser you sign in on.'),
      '<button class="cozy small" id="acct-out">Sign Out</button>');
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
      ${srow('Appearance', '', sel('s-appearance', [['light', 'Paper (light)'], ['dark', 'Evening (dark)'], ['system', 'Match my device']], st.appearance))}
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
    </div></section>`;
  pages.scrollTop = top;

  const on = (id, f) => { const x = $('#' + id); if (x) x.onchange = () => f(x); };
  on('s-appearance', x => { setSetting('appearance', x.value); render(); });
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
  a.download = `Homeroom Backup ${todayKey()}.json`;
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
      change(list => { list.splice(0, list.length, ...evs); });
      toast(`Imported ${evs.length} classes`);
    } catch { toast("That file isn't a Homeroom backup.", false); }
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

// ---------- Sync hooks (used by sync.js) ----------

window.Homeroom = {
  getFile: saveFile,
  /// Cloud classes arrived (from the Mac app or another browser).
  applyRemote(file) {
    const evs = (file.events || []).map(normalizeEvent).filter(Boolean);
    const settingsChanged = applySyncedSettings(file.settings);
    if (!settingsChanged && JSON.stringify(evs) === JSON.stringify(S.events)) return;
    S.events = evs;
    persist(true);
    if (settingsChanged) renderSettings();
  },
  /// First sign-in on this device: keep classes from both sides.
  mergeRemote(file) {
    const remote = (file.events || []).map(normalizeEvent).filter(Boolean);
    const ids = new Set(remote.map(e => e.id));
    const merged = remote.concat(S.events.filter(e => !ids.has(e.id)));
    S.events = merged;
    applySyncedSettings(file.settings);
    LS.set('classes', saveFile());
    scheduleReminders(); render();
    return saveFile();
  },
  hasLocalClasses: () => S.events.length > 0,
  refreshAccount() { renderSettings(); renderSyncStatus(); },
};
function renderSyncStatus() {
  const s = window.HomeroomSync, el = $('#sync-status');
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
  addEventListener('storage', e => { if (e.key === 'homeroom.classes') { loadLocal(); render(); } });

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
}

init();
