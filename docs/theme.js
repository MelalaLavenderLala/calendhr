// Calendhr's looks, shared by the app (app.js) and the dashboard (dashboard.js). Same as the Mac app's Theme.

function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(a, b, f) {  // f = how much of b
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - f) + y[i] * f).toString(16).padStart(2, '0')).join('');
}
const HEX = /^#[0-9A-F]{6}$/i;

// Themes are whole looks: fonts, corners, buttons and a few touches of their own (ruled notebook
// paper, typewriter labels…), each in a light and a dark version. Colors: page, sidebar, today, lines,
// ink (three strengths), accent, accent on ink. Same as the Mac app. The fonts come with every Mac;
// other computers fall back to the nearest thing they have.
const SYS_SERIF = '"New York", ui-serif, "Iowan Old Style", Georgia, serif';
const SYS_SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif';
// Paper's headings: the Mac's rounded system face, or Nunito (loaded by the page) where that's missing.
const ROUNDED = 'ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif';
const AVENIR = '"Avenir Next", Avenir, "Segoe UI", "Nunito", system-ui, sans-serif';
const THEMES = {
  paper:      { name: 'Paper', display: ROUNDED, body: SYS_SANS, corners: 1,
                light: ['#F8FAFB', '#EEF2F4', '#EDF6F2', '#DFE5E9', '#1C2428', '#64707A', '#A3AEB6', '#23866A', '#A6DCCB'],
                dark:  ['#14181B', '#101315', '#17221F', '#242B30', '#E5EAEC', '#8E99A1', '#56616A', '#4FC09A', '#1C6A53'] },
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

// The theme color from the wheel tints the whole theme: page, sidebar, lines, text and buttons, each a
// soft mix of your color into the right light or dark base. The theme's fonts and shapes stay. Same as the Mac app.
function tintedColors(c, dark) {
  return dark
    ? [mix(c, '#161616', 0.9), mix(c, '#111111', 0.9), mix(c, '#1C1C1C', 0.86), mix(c, '#262626', 0.84),
       mix(c, '#F0F0F0', 0.88), mix(c, '#999999', 0.84), mix(c, '#5A5A5A', 0.84), mix(c, '#FFFFFF', 0.2), mix(c, '#000000', 0.35)]
    : [mix(c, '#FFFFFF', 0.94), mix(c, '#FFFFFF', 0.87), mix(c, '#FFFFFF', 0.9), mix(c, '#DDDDDD', 0.8),
       mix(c, '#1A1A1A', 0.82), mix(c, '#777777', 0.8), mix(c, '#B0B0B0', 0.8), c, mix(c, '#FFFFFF', 0.6)];
}
// Dark or white text, whichever reads better on a filled color (WCAG contrast).
function onColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff';
  const n = parseInt(m[1], 16), lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0625 ? '#fff' : '#1d1a17';
}

/// The look your settings pick: its theme (fonts, corners) and colors (page, sidebar, today, lines,
/// ink ×3, accent, accent on ink), with your theme color mixed in. The dashboard uses it too.
function lookFor(settings, dark) {
  const id = settings.theme in THEMES ? settings.theme : 'paper', t = THEMES[id];
  const acc = HEX.test(settings.accent || '') ? settings.accent : null;
  return { id, theme: t, colors: acc ? tintedColors(acc, dark) : t[dark ? 'dark' : 'light'] };
}
