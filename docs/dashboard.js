// The dashboard: how many people use Calendhr and how actively, what people sent with Report an
// Issue, and (for the owner) who's on the team. It reads the small activity notes each signed-in copy
// keeps (dates, a class count and the theme; no names, emails or class details).
// Who sees what (the Firestore rules enforce it):
//   owner: everything, flagged reports included, and the Team section to pick Devs and Mods.
//   Dev:   the numbers and the reports, minus flagged ones (offensive words, see wordfilter.js).
//   Mod:   the reports, minus flagged ones.
// Add ?demo to the address to see the page with made-up numbers (&as=dev or &as=mod for their view).
const cfg = window.CALENDHR_FIREBASE || {};
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const out = document.getElementById('out');
const updated = document.getElementById('updated');
const DAY = 86400000;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isoDay = t => new Date(t).toISOString().slice(0, 10);

// Wears the look picked in Calendhr on this browser: the same theme, appearance and theme color.
function applyLook() {
  let st = {};
  try { st = JSON.parse(localStorage.getItem('calendhr.settings') || '{}') || {}; } catch {}
  const a = st.appearance || 'light';
  const dark = a === 'dark' || (a === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const { id, theme, colors: c } = lookFor(st, dark), root = document.documentElement;
  const set = (k, v) => root.style.setProperty(k, v);
  set('--paper', c[0]); set('--card', c[1]); set('--line', c[3]);
  set('--ink', c[4]); set('--ink-soft', c[5]); set('--ink-faint', c[6]);
  set('--bar', c[7]); set('--bar-hover', mix(c[7], dark ? '#FFFFFF' : '#000000', 0.2)); set('--on-bar', onColor(c[7]));
  set('--serif', theme.display); set('--sans', theme.body); set('--rs', theme.corners);
  root.dataset.theme = dark ? 'dark' : 'light'; root.dataset.look = id;
}
applyLook();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyLook);
addEventListener('storage', e => { if (e.key === 'calendhr.settings') applyLook(); });

function message(html) { updated.textContent = ''; out.innerHTML = `<div class="msg">${html}</div>`; }

const ROLE_NAME = { owner: 'Owner', dev: 'Dev', mod: 'Mod' };
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function load() {
  const q = new URLSearchParams(location.search);
  if (q.has('demo')) {
    const role = ROLE_NAME[q.get('as')] ? q.get('as') : 'owner';
    show(role, role === 'mod' ? null : demoData(), true);
    // The buttons work on the sample only: nothing is saved.
    const none = async () => {};
    showReports(demoReports().filter(r => role === 'owner' || !r.flagged), role, { done: none, remove: role === 'mod' ? null : none });
    if (role === 'owner') showTeam(demoTeam(), { set: none, remove: none });
    return;
  }
  if (!cfg.apiKey) return message('Sign-in isn’t set up for this site.');
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
  ]);
  const fb = initializeApp(cfg);
  const a = auth.getAuth(fb);
  const db = fs.getFirestore(fb);
  const signOutButton = () => { const b = document.getElementById('signout'); if (b) b.onclick = () => auth.signOut(a); };
  auth.onAuthStateChanged(a, async user => {
    if (!user) return message('Sign in on <a href="./">Calendhr</a> first, then come back to this page.');
    const email = (user.email || '').toLowerCase();
    let role = '';
    if (user.uid === cfg.ownerUid || (user.emailVerified && email && await sha256(email) === cfg.ownerEmailHash)) role = 'owner';
    else if (email) {
      try { const r = await fs.getDoc(fs.doc(db, 'roles', email)); role = r.exists() ? r.data().role : ''; } catch {}
    }
    if (!ROLE_NAME[role]) {
      message('This dashboard is for the Calendhr team. You’re signed in as ' + esc(user.email || 'an account') +
        ', which isn’t on it. <button class="link" id="signout">Sign out</button>');
      return signOutButton();
    }
    if (role !== 'owner' && !user.emailVerified) {
      message(`You’re a ${ROLE_NAME[role]}. Verify your email first: <button class="link" id="verify">send me a link</button>, ` +
        'click it, then sign out and back in on Calendhr.');
      document.getElementById('verify').onclick = async e => {
        try { await auth.sendEmailVerification(user); e.target.replaceWith('link sent, check your email'); }
        catch (err) { e.target.replaceWith('couldn’t send it: ' + (err.message || err)); }
      };
      return;
    }
    try {
      let rows = null;
      if (role !== 'mod') rows = (await fs.getDocs(fs.collection(db, 'activity'))).docs.map(d => d.data());
      show(role, rows, false);
    } catch (e) {
      return message((e && e.code) === 'permission-denied'
        ? 'Your role isn’t turned on yet: the database rules need publishing. <button class="link" id="signout">Sign out</button>'
        : 'Couldn’t load the numbers: ' + esc(e.message || e));
    }
    try {
      // Devs and Mods ask only for reports that aren't flagged; the rules refuse them the rest.
      const col = fs.collection(db, 'reports');
      const rs = await fs.getDocs(role === 'owner' ? col : fs.query(col, fs.where('flagged', '==', false)));
      showReports(rs.docs.map(d => ({ id: d.id, ...d.data() })), role, {
        done: (id, v) => fs.updateDoc(fs.doc(db, 'reports', id), { done: v }),
        remove: role === 'mod' ? null : id => fs.deleteDoc(fs.doc(db, 'reports', id)),
      });
    } catch (e) {
      showReports(null, role, null, (e && e.code) === 'permission-denied'
        ? 'Reports aren’t turned on for your role yet: the database rules need publishing.'
        : 'Couldn’t load the reports: ' + esc(e.message || e));
    }
    if (role !== 'owner') return;
    const teamAct = {
      set: (em, r) => fs.setDoc(fs.doc(db, 'roles', em), { role: r, added: Date.now() }),
      remove: em => fs.deleteDoc(fs.doc(db, 'roles', em)),
    };
    try {
      const ts = await fs.getDocs(fs.collection(db, 'roles'));
      showTeam(ts.docs.map(d => ({ email: d.id, ...d.data() })), teamAct);
    } catch (e) {
      showTeam(null, null, (e && e.code) === 'permission-denied'
        ? 'The Team list isn’t turned on yet: the database rules need publishing.'
        : 'Couldn’t load the team: ' + esc(e.message || e));
    }
  });
}

// The page for a role: Owner and Dev get the numbers (rows); a Mod gets the reports only.
function show(role, rows, demo) {
  if (rows) render(rows, demo);
  else {
    out.innerHTML = '<section class="card" id="reports"><h2>Reports</h2><p class="note">Loading…</p></section>';
    updated.textContent = (demo ? 'Sample data · ' : '') + 'Updated ' + new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  updated.textContent += ` · You’re ${role === 'owner' ? 'the Owner' : 'a ' + ROLE_NAME[role]}`;
  if (role === 'owner') document.getElementById('reports')
    .insertAdjacentHTML('afterend', '<section class="card" id="team"><h2>Team</h2><p class="note">Loading…</p></section>');
}

function render(rows, demo) {
  const now = Date.now(), today = isoDay(now);
  const within = (t, days) => t && t >= now - days * DAY;
  const total = rows.length;
  const activeToday = rows.filter(r => (r.days || []).includes(today)).length;
  const week = rows.filter(r => within(r.last, 7)).length;
  const month = rows.filter(r => within(r.last, 30)).length;
  const newWeek = rows.filter(r => within(r.first, 7)).length;

  // People active on each of the last 30 days.
  const daily = [];
  for (let i = 29; i >= 0; i--) {
    const d = isoDay(now - i * DAY);
    daily.push({ d, n: rows.filter(r => (r.days || []).includes(d)).length });
  }

  const recent = rows.filter(r => within(r.last, 30));
  const web = recent.filter(r => within(r.lastWeb, 30)), mac = recent.filter(r => within(r.lastMac, 30));
  const both = recent.filter(r => within(r.lastWeb, 30) && within(r.lastMac, 30)).length;
  const where = [['Web only', web.length - both], ['Mac only', mac.length - both], ['Both', both]];
  const themes = {};
  rows.forEach(r => { const t = r.theme || 'paper'; themes[t] = (themes[t] || 0) + 1; });
  const themeRows = Object.entries(themes).sort((x, y) => y[1] - x[1]).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]);
  const avgClasses = total ? (rows.reduce((s, r) => s + (r.classes || 0), 0) / total) : 0;

  updated.textContent = (demo ? 'Sample data, not real numbers · ' : '') +
    'Updated ' + new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  const tile = (n, l) => `<div class="tile"><div class="n">${n}</div><div class="l">${l}</div></div>`;
  const bars = (list, max) => `<div class="rows">${list.map(([k, v]) => `
    <div class="row"><span class="k">${esc(k)}</span>
      <span class="track"><span class="fill" style="width:${max ? Math.round(v / max * 100) : 0}%"></span></span>
      <span class="v">${v}</span></div>`).join('')}</div>`;

  out.innerHTML = `
    <div class="tiles">
      ${tile(total, 'Accounts')}
      ${tile(activeToday, 'Active today')}
      ${tile(week, 'Active in the last 7 days')}
      ${tile(month, 'Active in the last 30 days')}
      ${tile(newWeek, 'New in the last 7 days')}
    </div>
    <section class="card">
      <h2>Active people per day</h2>
      <p class="note">Last 30 days. Each person counts once a day, whether on the web, the Mac or both. Days follow UTC time, so everyone shares the same calendar day.</p>
      <div class="chart" id="chart"></div>
      <details><summary>Show as a table</summary>
        <table><tr><th>Day</th><th>Active people</th></tr>
        ${daily.slice().reverse().map(x => `<tr><td>${fmtDay(x.d)}</td><td>${x.n}</td></tr>`).join('')}</table>
      </details>
    </section>
    <div class="split">
      <section class="card">
        <h2>Where they use it</h2>
        <p class="note">People active in the last 30 days.</p>
        ${bars(where, Math.max(1, ...where.map(w => w[1])))}
      </section>
      <section class="card">
        <h2>Themes</h2>
        <p class="note">All accounts. They have ${avgClasses.toFixed(1)} classes each on average.</p>
        ${bars(themeRows, Math.max(1, ...themeRows.map(t => t[1])))}
      </section>
    </div>
    <section class="card" id="reports"><h2>Reports</h2><p class="note">Loading…</p></section>
    <p class="note" style="margin-top:20px">Only people signed in to an account are counted. Someone using
      Calendhr without signing in isn’t. An account shows up after it opens Calendhr once with this version.</p>`;
  drawChart(document.getElementById('chart'), daily);
}

// What people sent with Report an Issue: open ones first, newest first.
const KIND = { bug: 'Problem', idea: 'Idea', other: 'Other' };
function showReports(list, role, act, problem) {
  const el = document.getElementById('reports'); if (!el) return;
  if (!list) { el.innerHTML = `<h2>Reports</h2><p class="note">${problem}</p>`; return; }
  list.sort((a, b) => (a.done - b.done) || (b.created - a.created));
  const open = list.filter(r => !r.done).length;
  const when = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const hidden = role === 'owner' ? ' Reports with offensive words are marked Flagged: only you can see those.'
    : ' Reports with offensive words are left out; only the owner sees them.';
  el.innerHTML = `<h2>Reports</h2>
    <p class="note">${list.length ? `${open} open, ${list.length - open} done.` : 'Nothing yet.'} Sent from Settings → Help → Report an Issue.${hidden}</p>
    ${list.map(r => `<article class="report ${r.done ? 'done' : ''}" data-id="${esc(r.id)}">
      <div class="rhead"><span class="kind ${esc(r.kind)}">${esc(KIND[r.kind] || 'Other')}</span>${r.flagged ? '<span class="kind flag" title="Offensive words. Only you can see this report.">Flagged</span>' : ''}
        <span class="meta">${esc(when(r.created))} · ${r.platform === 'mac' ? 'Mac app' : 'Website'}${r.uid ? ' · signed in' : ''}</span>
        <span class="acts">${act ? `<button class="link" data-done>${r.done ? 'Reopen' : 'Mark done'}</button>
          ${act.remove ? '<button class="link" data-del>Delete</button>' : ''}` : ''}</span></div>
      <p class="rtext">${esc(r.text)}</p>
      ${r.email ? `<p class="rmeta">Reply to <a href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Your Calendhr report')}">${esc(r.email)}</a></p>` : ''}
      ${r.details ? `<p class="rmeta">${esc(r.details)}</p>` : ''}
    </article>`).join('')}`;
  if (!act) return;
  const fail = (b, e) => { b.disabled = false; alert('Couldn’t save that: ' + (e.message || e)); };
  el.querySelectorAll('.report').forEach(a => {
    const r = list.find(x => x.id === a.dataset.id);
    const done = a.querySelector('[data-done]');
    done.onclick = async () => {
      done.disabled = true;
      try { await act.done(r.id, !r.done); } catch (e) { return fail(done, e); }
      r.done = !r.done; showReports(list, role, act);
    };
    const del = a.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      if (!confirm('Delete this report? It can’t be brought back.')) return;
      del.disabled = true;
      try { await act.remove(r.id); } catch (e) { return fail(del, e); }
      list.splice(list.indexOf(r), 1); showReports(list, role, act);
    };
  });
}

// The owner's Team: who's a Dev or Mod, by email. Only the owner's account sees or changes it.
function showTeam(list, act, problem) {
  const el = document.getElementById('team'); if (!el) return;
  const intro = `<h2>Team</h2><p class="note">Devs see the numbers and the reports. Mods see the reports and can mark them done.
    Neither sees flagged reports. A role starts working once that person signs in to Calendhr with that email and verifies it.</p>`;
  if (!list) { el.innerHTML = intro + `<p class="note">${problem}</p>`; return; }
  list.sort((a, b) => a.email.localeCompare(b.email));
  const opts = r => ['dev', 'mod'].map(v => `<option value="${v}"${v === r ? ' selected' : ''}>${ROLE_NAME[v]}</option>`).join('');
  el.innerHTML = intro + `
    <form class="team-add" id="team-add">
      <input type="email" id="t-email" placeholder="Their email" autocomplete="off" aria-label="Email" required>
      <select id="t-role" aria-label="Role">${opts('mod')}</select>
      <button class="btn" type="submit">Add</button>
    </form>
    <p class="terr" id="t-err" hidden></p>
    ${list.length ? list.map(m => `<div class="member" data-email="${esc(m.email)}">
      <span class="em">${esc(m.email)}</span>
      <select data-role aria-label="Role for ${esc(m.email)}">${opts(m.role)}</select>
      <button class="link" data-rm>Remove</button></div>`).join('') : '<p class="note">No one yet.</p>'}`;
  if (!act) return;
  const err = el.querySelector('#t-err');
  const fail = e => { err.hidden = false; err.textContent = 'Couldn’t save that: ' + (e.message || e); };
  el.querySelector('#team-add').onsubmit = async e => {
    e.preventDefault();
    const em = el.querySelector('#t-email').value.trim().toLowerCase(), r = el.querySelector('#t-role').value;
    if (!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(em)) { err.hidden = false; err.textContent = 'That email doesn’t look right.'; return; }
    try {
      await act.set(em, r);
      const old = list.find(m => m.email === em);
      if (old) old.role = r; else list.push({ email: em, role: r, added: Date.now() });
      showTeam(list, act);
    } catch (x) { fail(x); }
  };
  el.querySelectorAll('.member').forEach(row => {
    const m = list.find(x => x.email === row.dataset.email);
    row.querySelector('[data-role]').onchange = async e => {
      try { await act.set(m.email, e.target.value); m.role = e.target.value; } catch (x) { fail(x); e.target.value = m.role; }
    };
    row.querySelector('[data-rm]').onclick = async () => {
      if (!confirm(`Take ${m.email} off the team?`)) return;
      try { await act.remove(m.email); list.splice(list.indexOf(m), 1); showTeam(list, act); } catch (x) { fail(x); }
    };
  });
}

function demoTeam() {
  return [{ email: 'helper@example.com', role: 'mod', added: 0 }, { email: 'coder@example.com', role: 'dev', added: 0 }];
}

function demoReports() {
  const now = Date.now();
  return [
    { id: 'a', kind: 'bug', text: 'When I click a class twice the details box stays open.', platform: 'web', created: now - 3 * 3600000, done: false, uid: 'x', email: 'student@example.com', details: 'Web · Safari · window 1280×800 · theme paper, light · 6 classes' },
    { id: 'b', kind: 'idea', text: 'Could homework show on the menu bar too?', platform: 'mac', created: now - 2 * DAY, done: false, uid: '', email: '', details: '' },
    { id: 'c', kind: 'other', text: 'Love the typewriter theme!', platform: 'web', created: now - 5 * DAY, done: true, uid: 'y', email: '', details: '' },
    { id: 'd', kind: 'other', text: 'this app is trash and so are you, idiot', platform: 'web', created: now - 6 * 3600000, done: false, uid: '', email: '', details: '', flagged: true },
  ];
}

function fmtDay(d) {
  return new Date(d + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

// One series, so no legend: bars in one color, a hover tip for each day, light grid lines.
function drawChart(el, daily) {
  const W = 800, H = 220, L = 34, B = 26, T = 8;
  const max = Math.max(4, ...daily.map(x => x.n));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * Math.ceil(max / step);
  const colW = (W - L) / daily.length, bw = Math.max(4, colW - 4);
  const y = v => T + (H - T - B) * (1 - v / top);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Active people per day for the last 30 days">`;
  for (let v = 0; v <= top; v += step) {
    svg += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`;
    svg += `<text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  daily.forEach((x, i) => {
    const cx = L + i * colW, h = y(0) - y(x.n);
    const r = Math.min(4, bw / 2, h);
    // Rounded top, square bottom on the baseline.
    const path = x.n ? `M${cx + 2},${y(0)} V${y(x.n) + r} Q${cx + 2},${y(x.n)} ${cx + 2 + r},${y(x.n)} H${cx + 2 + bw - r} Q${cx + 2 + bw},${y(x.n)} ${cx + 2 + bw},${y(x.n) + r} V${y(0)} Z` : '';
    svg += `<g class="col" data-i="${i}"><rect x="${cx}" y="${T}" width="${colW}" height="${H - T - B}" fill="transparent"/>` +
      (path ? `<path class="bar" d="${path}"/>` : '') + `</g>`;
    if (i % 5 === 4 || i === daily.length - 1) {
      svg += `<text class="axis" x="${cx + colW / 2}" y="${H - 8}" text-anchor="middle">${new Date(x.d + 'T12:00:00Z').toLocaleDateString([], { month: 'short', day: 'numeric' })}</text>`;
    }
  });
  svg += `</svg><div class="tip" hidden></div>`;
  el.innerHTML = svg;
  const tip = el.querySelector('.tip'), svgEl = el.querySelector('svg');
  el.querySelectorAll('.col').forEach(g => {
    g.addEventListener('mouseenter', () => {
      const i = +g.dataset.i, x = daily[i], box = svgEl.getBoundingClientRect(), s = box.width / W;
      g.classList.add('hover');
      tip.innerHTML = `<b>${x.n}</b> active · ${fmtDay(x.d)}`;
      tip.style.left = (L + (i + 0.5) * colW) * s + 'px';
      tip.style.top = y(x.n) * s + 'px';
      tip.hidden = false;
    });
    g.addEventListener('mouseleave', () => { g.classList.remove('hover'); tip.hidden = true; });
  });
}

// Made-up numbers for ?demo, so the page can be checked without real data.
function demoData() {
  const now = Date.now(), list = [], themes = ['paper', 'paper', 'notebook', 'typewriter', 'studio', 'library'];
  for (let i = 0; i < 37; i++) {
    const first = now - Math.floor(((i * 7919) % 60)) * DAY, days = [];
    for (let d = 0; d < 30; d++) if ((i * 31 + d * 17) % 5 < 2 && now - d * DAY >= first) days.push(isoDay(now - d * DAY));
    const last = days.length ? Date.parse(days[0] + 'T12:00:00Z') : first;
    list.push({ first, last, lastWeb: i % 3 ? last : 0, lastMac: i % 2 ? last : 0, days: days.sort(),
      classes: 3 + (i % 7), theme: themes[i % themes.length] });
  }
  return list;
}

load().catch(e => message('Couldn’t load the numbers: ' + esc(e.message || e)));
