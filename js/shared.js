// RUN: Python - Shared JavaScript

// ===== DOM Helper =====
const $ = id => document.getElementById(id);

// ===== Local Storage Wrapper =====
const store = {
  get(k, d) {
    try { return JSON.parse(localStorage.getItem(k)) ?? d }
    catch (e) { return d }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {}
    try { globalThis.__runSync && globalThis.__runSync(k) } catch (e) {}
  }
};

// ===== Motion Preference =====
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));

// ===== HTML Escaping =====
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ===== Course Data (loaded async) =====
let courseData = null;
let allLessons = [];

async function loadCourseData() {
  if (courseData) return courseData;
  const res = await fetch('/data/course.json');
  courseData = await res.json();
  allLessons = courseData.levels.flatMap((l, i) => {
    let k = 0;
    return l.lessons.map((t, j) =>
      Array.isArray(t)
        ? { id: t[1], lv: i, n: j + 1, t: t[0], lvName: l.name, total: l.lessons.length }
        : { id: `l${i + 1}-${++k}`, lv: i, n: j + 1, t, lvName: l.name, total: l.lessons.length }
    );
  });
  return courseData;
}

// ===== Progress Helpers =====
const doneOf = id => store.get('run.p.' + id, []);
const isDone = id => doneOf(id).length === 4;

// ===== Navigation Rendering =====
function renderNav(currentPage = '') {
  const navHtml = `
    <a class="logo" href="/"><i></i>RUN<small>Read · Upgrade · Navigate</small></a>
    <div class="links">
      <a href="/course"${currentPage === 'course' ? ' style="color:var(--ink)"' : ''}>Explore</a>
      <a href="/progress" class="acct" id="acctBtn" aria-label="My progress">
        <span class="acct-i" id="acctI">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4"/>
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>
          </svg>
        </span>
        <span class="acct-t">My progress</span>
      </a>
      <a class="btn go" href="/lesson/l1-1" style="min-height:40px;padding:0 16px">Jump in</a>
    </div>
  `;
  const nav = document.querySelector('nav');
  if (nav) nav.innerHTML = navHtml;
}

// ===== Auth Module (ME) =====
const ME = (() => {
  const SKIP = /^run\.(voice|wide|tab\.)/;
  let sb = null, user = null, syncState = '';

  const paintAcctBtn = () => {
    const b = $('acctBtn');
    if (!b) return;
    const name = user && (user.user_metadata?.full_name || user.email || '');
    b.classList.toggle('on', !!user);
    if (user) {
      $('acctI').textContent = (name.trim()[0] || '✓').toUpperCase();
    } else {
      $('acctI').innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
    }
    b.setAttribute('aria-label', user ? 'My progress (signed in)' : 'My progress');
  };

  const localData = () => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('run.') && !SKIP.test(k)) o[k] = localStorage.getItem(k);
    }
    return o;
  };

  const merge = (k, a, b) => {
    if (a == null) return b;
    if (b == null) return a;
    try {
      const x = JSON.parse(a), y = JSON.parse(b);
      if (/^run\.(p|pd)\./.test(k) && Array.isArray(x) && Array.isArray(y))
        return JSON.stringify([...new Set([...y, ...x])].sort((m, n) => m - n));
      if (/^run\.qz\./.test(k) && x && y && typeof x === 'object')
        return JSON.stringify({ ...y, ...x });
    } catch (e) {}
    return a;
  };

  let timer = null, pulling = false;

  const push = async () => {
    if (!sb || !user || pulling) return;
    clearTimeout(timer);
    timer = null;
    const { error } = await sb.from('progress').upsert({
      user_id: user.id,
      data: localData(),
      updated_at: new Date().toISOString()
    });
    syncState = error ? 'Could not sync just now. It will try again.' : 'Synced just now';
    if (error) console.warn(error);
  };

  const pull = async () => {
    pulling = true;
    try {
      const { data, error } = await sb.from('progress').select('data').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const remote = (data && data.data) || {}, local = localData();
      new Set([...Object.keys(remote), ...Object.keys(local)]).forEach(k => {
        if (SKIP.test(k)) return;
        const v = merge(k, local[k], remote[k]);
        if (v != null && v !== local[k]) localStorage.setItem(k, v);
      });
    } catch (e) {
      console.warn(e);
      syncState = 'Could not load your saved progress.';
    }
    pulling = false;
    await push();
  };

  globalThis.__runSync = k => {
    if (!user || pulling || SKIP.test(k)) return;
    clearTimeout(timer);
    timer = setTimeout(push, 2500);
  };

  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && timer) push();
  });

  const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  const renderProgressAuth = (container) => {
    if (!container) return;
    if (!sb) {
      container.innerHTML = `<h3>Keep it on every device</h3>
        <p>RUN works without an account. Sign in only if you want your progress to follow you to your phone, laptop or anywhere else.</p>
        <p id="meOff">Sign-in is switched on when RUN runs on its own website.</p>`;
      return;
    }
    if (user) {
      const name = user.user_metadata?.full_name || '', email = user.email || '';
      container.innerHTML = `<h3>Your account</h3>
        <div class="me-who">
          <span class="acct-i">${esc((name || email).trim()[0] || '✓').toUpperCase()}</span>
          <span><b>${esc(name || email)}</b>${name ? `<span>${esc(email)}</span>` : ''}</span>
        </div>
        <p>Your progress, saved code and quiz answers are synced. Open RUN on any device and sign in to carry on.</p>
        <p class="me-msg" id="meMsg">${esc(syncState)}</p>
        <button class="btn" id="meOut">Sign out</button>`;
    } else {
      container.innerHTML = `<h3>Keep it on every device</h3>
        <p>RUN works without an account. Sign in only if you want your progress to follow you to your phone, laptop or anywhere else. What you have done on this device comes with you.</p>
        <div class="me-form">
          <button class="btn google" id="meGoogle">${G}Continue with Google</button>
          <div class="me-or">or get a sign-in link by email</div>
          <input type="email" id="meEmail" placeholder="you@example.com" autocomplete="email" inputmode="email">
          <button class="btn go" id="meLink">Email me a sign-in link</button>
          <p class="me-msg" id="meMsg"></p>
        </div>`;
    }
  };

  const msg = (t, err) => {
    const m = $('meMsg');
    if (m) { m.textContent = t; m.classList.toggle('err', !!err); }
  };

  const loadLib = () => new Promise((ok, no) => {
    if (window.supabase) return ok();
    const s = document.createElement('script');
    s.src = '/js/supabase.js';
    s.onload = ok;
    s.onerror = no;
    document.head.append(s);
  });

  const start = async (onAuthChange) => {
    let cfg = null;
    try {
      const r = await fetch('/api/config', { cache: 'no-store' });
      if (r.ok && /json/.test(r.headers.get('content-type') || '')) cfg = await r.json();
    } catch (e) {}
    if (!cfg || !cfg.url || !cfg.key) return;
    try { await loadLib(); } catch (e) { return; }
    sb = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    sb.auth.onAuthStateChange((ev, session) => {
      const was = user && user.id;
      user = session ? session.user : null;
      if (user && user.id !== was) {
        syncState = 'Syncing…';
        setTimeout(pull, 0);
      }
      if (!user) syncState = '';
      paintAcctBtn();
      if (onAuthChange) onAuthChange(user, syncState);
    });

    document.addEventListener('click', async e => {
      const t = e.target.closest('#meGoogle,#meLink,#meOut');
      if (!t || !sb) return;
      const back = location.origin + location.pathname;
      if (t.id === 'meGoogle') {
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
        if (error) msg(error.message, true);
      }
      if (t.id === 'meLink') {
        const email = $('meEmail').value.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Please type your email address.', true);
        t.disabled = true;
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back } });
        t.disabled = false;
        msg(error ? error.message : `Check ${email} for a link from RUN, then tap it to sign in.`, !!error);
      }
      if (t.id === 'meOut') {
        await push();
        await sb.auth.signOut();
      }
    });
  };

  const getUser = () => user;
  const getSyncState = () => syncState;
  const isSignedIn = () => !!user;

  return { start, paintAcctBtn, renderProgressAuth, getUser, getSyncState, isSignedIn };
})();

// ===== Hash Route Redirect =====
function redirectHashToPath() {
  const hash = location.hash;
  if (hash && hash.startsWith('#l')) {
    const lessonId = hash.slice(1);
    history.replaceState(null, '', `/lesson/${lessonId}`);
    return true;
  }
  if (hash === '#course') {
    history.replaceState(null, '', '/course');
    return true;
  }
  if (hash === '#me') {
    history.replaceState(null, '', '/progress');
    return true;
  }
  return false;
}

// Export for modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { $, store, calm, sleep, esc, loadCourseData, doneOf, isDone, renderNav, ME, redirectHashToPath, allLessons };
}
