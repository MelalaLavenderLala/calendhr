// The owner's dashboard: how many people use Calendhr and how actively. It reads the small activity
// notes each signed-in copy keeps (dates, a class count and the theme; no names, emails or class
// details). The Firestore rules let only the owner's account read them all.
// Add ?demo to the address to see the page with made-up numbers.
const cfg = window.CALENDHR_FIREBASE || {};
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const out = document.getElementById('out');
const updated = document.getElementById('updated');
const DAY = 86400000;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isoDay = t => new Date(t).toISOString().slice(0, 10);

function message(html) { updated.textContent = ''; out.innerHTML = `<div class="msg">${html}</div>`; }

async function load() {
  if (new URLSearchParams(location.search).has('demo')) return render(demoData(), true);
  if (!cfg.apiKey) return message('Sign-in isn’t set up for this site.');
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
  ]);
  const fb = initializeApp(cfg);
  const a = auth.getAuth(fb);
  const db = fs.getFirestore(fb);
  auth.onAuthStateChanged(a, async user => {
    if (!user) return message('Sign in on <a href="./">Calendhr</a> with the owner’s account first, then come back to this page.');
    try {
      const snap = await fs.getDocs(fs.collection(db, 'activity'));
      render(snap.docs.map(d => d.data()), false);
    } catch (e) {
      if ((e && e.code) === 'permission-denied') {
        message('Only the owner’s account can see this dashboard. You’re signed in with a different one. ' +
          '<button class="link" id="signout">Sign out</button>');
        document.getElementById('signout').onclick = () => auth.signOut(a);
      } else message('Couldn’t load the numbers: ' + esc(e.message || e));
    }
  });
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
      <p class="note">Last 30 days. Each person counts once a day, whether on the web, the Mac or both.</p>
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
    <p class="note" style="margin-top:20px">Only people signed in to an account are counted. Someone using
      Calendhr without signing in isn’t. An account shows up after it opens Calendhr once with this version.</p>`;
  drawChart(document.getElementById('chart'), daily);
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
