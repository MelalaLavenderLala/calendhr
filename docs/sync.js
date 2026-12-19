// Sign-in and sync for the web version. Each account has one document, users/{uid}, holding the
// same JSON file the Mac app saves (field "data") and when it last changed (field "updated", ms).
// The Mac app reads and writes that same document, so both always show the same classes.
const cfg = window.CALENDHR_FIREBASE || {};
const app = window.Calendhr;

const state = {
  configured: !!cfg.apiKey,
  user: null, error: '', syncing: false, statusText: '',
  // 'owner', 'dev', 'mod' or '' (see roleOf). A Dev or Mod role works once the email is verified.
  role: '', verified: false,
  push() {},
  async signIn() {}, async signUp() {}, async signOut() {}, async resetPassword() {}, async sendVerification() {},
  async sendReport() { throw new Error('Couldn’t reach the report server. Check your internet and try again.'); },
};
window.CalendhrSync = state;

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

function friendly(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/missing-password': 'Enter your password.',
    'auth/weak-password': 'Use a password with 6 or more characters.',
    'auth/email-already-in-use': 'There’s already an account with that email. Try Sign In.',
    'auth/invalid-credential': 'The email or password is wrong.',
    'auth/wrong-password': 'The email or password is wrong.',
    'auth/user-not-found': 'No account with that email. Try Create Account.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    'auth/network-request-failed': 'Couldn’t reach the internet.',
    'permission-denied': 'Your account isn’t allowed to read these classes.',
    'unavailable': 'Offline. Changes will sync when you’re back online.',
  };
  return map[code] || (e && e.message) || String(e);
}

if (state.configured) start().catch(e => { state.error = friendly(e); app.refreshAccount(); });

async function start() {
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
  ]);
  const fb = initializeApp(cfg);
  const a = auth.getAuth(fb);
  const db = fs.initializeFirestore(fb, { localCache: fs.persistentLocalCache() });

  let unsub = null, lastSent = '', pushTimer = null;
  const ref = uid => fs.doc(db, 'users', uid);

  const write = async file => {
    if (!state.user) return;
    const data = JSON.stringify(file);
    if (data === lastSent) return;
    lastSent = data;
    state.syncing = true; app.refreshAccount();
    try {
      await fs.setDoc(ref(state.user.uid), { data, updated: Date.now() });
      state.error = '';
    } catch (e) { state.error = friendly(e); lastSent = ''; }
    state.syncing = false; app.refreshAccount();
  };

  // Once a day, notes that this account used Calendhr on the web, for the owner's dashboard.
  // It holds dates, a class count and the theme only: no names, emails or class details.
  let activityDay = '';
  const recordActivity = async () => {
    const uid = state.user?.uid, today = new Date().toISOString().slice(0, 10);
    if (!uid || activityDay === today) return;
    activityDay = today;
    try {
      const r = fs.doc(db, 'activity', uid), snap = await fs.getDoc(r);
      const old = snap.exists() ? snap.data() : {}, now = Date.now(), f = app.getFile();
      await fs.setDoc(r, {
        first: old.first || now, last: now, lastWeb: now, lastMac: old.lastMac || 0,
        days: [...new Set([...(old.days || []), today])].sort().slice(-60),
        classes: (f.events || []).length, theme: String(f.settings?.theme || 'paper').slice(0, 20),
      });
    } catch {}
  };
  setInterval(recordActivity, 60 * 60 * 1000);

  // Report an Issue: one note in reports/, read on the Dashboard by the owner and the Devs and Mods.
  // It works signed in or not. The email goes along only when the person ticks "let the developer reply".
  // A report with offensive words (wordfilter.js) is marked flagged: only the owner's account sees it.
  state.sendReport = async ({ kind, text, details, reply }) => {
    const u = state.user;
    text = String(text).slice(0, 4000); details = String(details || '').slice(0, 600);
    try {
      await fs.addDoc(fs.collection(db, 'reports'), {
        kind, text, details, platform: 'web', created: Date.now(), done: false,
        flagged: reportIsOffensive(text + ' ' + details),
        uid: u ? u.uid : '', email: u && reply ? (u.email || '') : '',
      });
    } catch (e) {
      throw new Error(e?.code === 'permission-denied' ? 'Reports can’t be sent right now. Please try again later.'
        : 'Couldn’t send the report. Check your internet and try again.');
    }
  };

  // Sends the latest copy (classes and settings) shortly after the last change.
  state.push = () => { clearTimeout(pushTimer); pushTimer = setTimeout(() => write(app.getFile()), 400); };
  // Signing in on purpose merges this browser's classes into the account; reopening the page doesn't.
  let justSignedIn = false;
  state.signIn = (email, pass) => { justSignedIn = true; return auth.signInWithEmailAndPassword(a, email, pass).catch(e => { justSignedIn = false; throw new Error(friendly(e)); }); };
  state.signUp = (email, pass) => { justSignedIn = true; return auth.createUserWithEmailAndPassword(a, email, pass).catch(e => { justSignedIn = false; throw new Error(friendly(e)); }); };
  state.resetPassword = email => {
    if (!email) throw new Error('Type your email above first.');
    return auth.sendPasswordResetEmail(a, email).catch(e => { throw new Error(friendly(e)); });
  };
  state.signOut = () => auth.signOut(a);
  state.sendVerification = () => a.currentUser && auth.sendEmailVerification(a.currentUser).catch(e => { throw new Error(friendly(e)); });

  auth.onAuthStateChanged(a, async user => {
    unsub?.(); unsub = null; lastSent = '';
    state.user = user ? { uid: user.uid, email: user.email } : null;
    state.error = ''; state.role = ''; state.verified = !!user?.emailVerified;
    app.refreshAccount();
    if (!user) return;
    roleOf(user, fs, db).then(r => { if (state.user?.uid === user.uid) { state.role = r; app.refreshAccount(); } });

    try {
      const snap = await fs.getDoc(ref(user.uid));
      const remote = snap.exists() ? JSON.parse(snap.data().data || '{}') : null;
      if (justSignedIn || !remote) {
        // Keep the classes from both sides: what's in the account plus anything only in this browser.
        const merged = app.mergeRemote(remote || { events: [] });
        if (!remote || JSON.stringify([merged.events, merged.homework]) !== JSON.stringify([remote.events || [], remote.homework || []])) await write(merged);
        else lastSent = snap.data().data;
      } else {
        lastSent = snap.data().data;
        app.applyRemote(remote);
      }
      justSignedIn = false;
    } catch (e) { state.error = friendly(e); app.refreshAccount(); }
    recordActivity();

    // From now on, changes made anywhere show up here right away.
    unsub = fs.onSnapshot(ref(user.uid), snap => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const raw = snap.data().data || '';
      if (raw === lastSent) return;
      try { lastSent = raw; app.applyRemote(JSON.parse(raw)); state.error = ''; } catch {}
      app.refreshAccount();
    }, e => { state.error = friendly(e); app.refreshAccount(); });
  });
}

// Who this account is to Calendhr: 'owner' (cfg.ownerUid, or a verified email matching cfg.ownerEmailHash),
// 'dev' or 'mod' (picked by the owner on the Dashboard, saved at roles/{email}), or ''.
async function roleOf(user, fs, db) {
  if (user.uid === cfg.ownerUid) return 'owner';
  const email = (user.email || '').toLowerCase();
  if (!email) return '';
  if (user.emailVerified && cfg.ownerEmailHash && await sha256(email) === cfg.ownerEmailHash) return 'owner';
  try {
    const snap = await fs.getDoc(fs.doc(db, 'roles', email));
    const r = snap.exists() ? snap.data().role : '';
    return r === 'dev' || r === 'mod' ? r : '';
  } catch { return ''; }
}
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
