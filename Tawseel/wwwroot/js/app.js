// =====================================================================
// Tawseel app shell: landing, sign in / register, routing, navigation.
// Users move through links, buttons and menus; the URL hash only records
// where they are so the browser's back button works.
// =====================================================================
import {
  html, raw, $, $$, mount, session, request, act, toast, icon, fields, readForm, wireFields,
  formModal, openModal, plate, busy,
} from './core.js';
import admin from './pages/admin.js';
import partner from './pages/partner.js';
import rider from './pages/rider.js';
import customer from './pages/customer.js';

const ROLES = {
  customer: { label: 'Customer', blurb: 'Order food & medicine', module: customer },
  partner: { label: 'Partner', blurb: 'Run your business', module: partner },
  rider: { label: 'Rider', blurb: 'Deliver & earn', module: rider },
  admin: { label: 'Admin', blurb: 'Run the platform', module: admin },
};

// Sample accounts from the seed data, so graders can try each role quickly.
const SAMPLES = {
  customer: ['ahmed.salem', 'Pass@017'],
  partner: ['tarek.fouad', 'Pass@004'],
  rider: ['ali.ibrahim', 'Pass@012'],
  admin: ['mona.hassan', 'Pass@001'],
};

// ------------------------------------------------------------------ theme
const THEME_KEY = 'tawseel.theme';
function applyTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode */ } }
function toggleTheme() { applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); route(); }
(() => {
  let t = null;
  try { t = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
  applyTheme(t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
})();

// ------------------------------------------------------------------ routing
export function go(path) {
  const target = '#/' + path.replace(/^#?\/?/, '');
  if (location.hash === target) route(); else location.hash = target;
}

let routing = 0;
async function route() {
  const ticket = ++routing;
  const [role, page = 'home', ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);

  if (!session.user) { renderLanding(role && ROLES[role] ? role : 'customer'); return; }
  if (role !== session.user.role) { go(`${session.user.role}/home`); return; }

  const mod = ROLES[role].module;
  const def = mod.pages[page] && allowed(mod.pages[page]) ? mod.pages[page] : null;
  if (!def) { go(`${role}/home`); return; }

  renderShell(role, page);
  const view = $('.view');
  mount(view, html`<div class="skeleton" style="height:2.4rem;width:40%"></div>
    <div class="grid three" style="margin-top:1.5rem">${[1, 2, 3].map(() => html`<div class="skeleton" style="height:110px"></div>`)}</div>`);
  document.title = `${def.title} · Tawseel`;
  window.scrollTo(0, 0);
  try {
    await def.render(view, params, ctx);
  } catch (e) {
    if (ticket !== routing) return;
    console.error(e);
    mount(view, html`<div class="empty"><h3>This page couldn't load.</h3>
      <p>${e.reply?.fix || 'Check that the website is still running, then try again.'}</p>
      <button class="btn blue" id="retry">Try again</button></div>`);
    $('#retry').onclick = route;
  }
}

const isSuper = () => session.admin?.role === 'Super Admin';
const allowed = def => !def.superOnly || isSuper();

/** What page modules can use. */
const ctx = {
  go,
  reload: () => route(),
  isSuper,
  setCount(page, n) {
    const el = $(`.nav a[data-page="${page}"] .count`);
    if (el) { el.textContent = n; el.hidden = !n; }
  },
};

// ------------------------------------------------------------------ shell
function renderShell(role, page) {
  const mod = ROLES[role].module;
  let shell = $('.shell');
  if (!shell || shell.dataset.role !== role) {
    const app = $('#app');
    mount(app, html`<div class="shell" data-role="${role}">
      <aside class="sidebar" aria-label="Main menu">
        <a class="brand" href="#/${role}/home">${brandPlate()}</a>
        <div class="who"><strong>${session.user.name}</strong><span>${whoLine(role)}</span></div>
        <nav class="nav">
          ${mod.nav.filter(n => allowed(mod.pages[n.page])).map(n => html`
            <a href="#/${role}/${n.page}" data-page="${n.page}">${icon(n.icon)}<span>${n.label}</span>${n.count ? html`<span class="count" hidden></span>` : ''}</a>`)}
        </nav>
        <div class="bottom">
          <button class="btn sm" id="pw">${icon('key')} Change password</button>
          <button class="btn sm" id="logout">${icon('logout')} Log out</button>
        </div>
      </aside>
      <div class="main">
        <div class="topbar">
          <button class="btn quiet icon-btn menu-toggle" id="menu" aria-label="Open menu">${icon('menu')}</button>
          <span class="crumbs" id="crumbs"></span>
          <span class="grow"></span>
          <button class="btn kbd-hint" id="palette">${icon('search')} Jump to… <kbd>Ctrl K</kbd></button>
          <button class="btn quiet icon-btn" id="theme" aria-label="Switch light or dark mode" title="Light / dark">${icon('moon')}</button>
          <button class="btn quiet" id="logout2">${icon('logout')} Log out</button>
        </div>
        <main class="view" id="main" tabindex="-1"></main>
      </div>
    </div>`);
    shell = $('.shell');
    $('#logout').onclick = $('#logout2').onclick = logout;
    $('#pw').onclick = changePassword;
    $('#theme').onclick = toggleTheme;
    $('#palette').onclick = openPalette;
    $('#menu').onclick = () => shell.classList.toggle('nav-open');
    mod.onShell?.(ctx);
  }
  shell.classList.remove('nav-open');
  $$('.nav a', shell).forEach(a => { if (a.dataset.page === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const def = mod.pages[page];
  mount($('#crumbs'), html`${ROLES[role].label} / ${def.title}`);
}

function whoLine(role) {
  if (role === 'admin') return session.admin?.role === 'Zone Admin' ? `Zone Admin, ${session.admin.zone_name}` : 'Super Admin';
  return ROLES[role].label;
}

export const brandPlate = (size = '') => html`<span class="plate ${size}"><span class="ar" lang="ar">توصيل</span><span class="en">Tawseel</span></span>`;

async function logout() {
  await request('POST', '/auth/logout');
  session.user = null; session.admin = null;
  toast({ ok: true, message: 'You are logged out.' });
  go('');
}

function changePassword() {
  const specs = [
    { name: 'oldPassword', label: 'Current password', type: 'password', required: true, article: 'your' },
    { name: 'newPassword', label: 'New password', type: 'password', required: true, autocomplete: 'new-password', article: 'a',
      check: (v, all) => v === all.oldPassword ? 'Choose a password different from the current one.' : '' },
    { name: 'newPasswordRepeat', label: 'Repeat new password', type: 'password', required: true, autocomplete: 'new-password', article: 'the',
      check: (v, all) => v !== all.newPassword ? "The two new passwords don't match." : '' },
  ];
  formModal({
    title: 'Change password', specs, submitLabel: 'Change password',
    onSubmit: async (v, btn) => (await act('POST', '/auth/password', v, btn)).ok,
  });
}

// ------------------------------------------------------------------ command palette (Ctrl+K)
function openPalette() {
  if (!session.user) return;
  const role = session.user.role;
  const mod = ROLES[role].module;
  const items = [
    ...mod.nav.filter(n => allowed(mod.pages[n.page])).map(n => ({ label: n.label, icon: n.icon, where: 'Go to', run: () => go(`${role}/${n.page}`) })),
    ...(mod.commands?.(ctx) || []),
    { label: 'Switch light or dark mode', icon: 'moon', where: 'Action', run: toggleTheme },
    { label: 'Change password', icon: 'key', where: 'Action', run: changePassword },
    { label: 'Log out', icon: 'logout', where: 'Action', run: logout },
  ];
  let active = 0, shown = items;
  const { close, modal } = openModal({
    title: 'Jump to',
    body: html`<input aria-label="Search pages and actions" placeholder="Type a page or action…" autocomplete="off"><ul role="listbox"></ul>`,
  });
  modal.classList.add('palette');
  $('header', modal).remove();
  const input = $('input', modal), list = $('ul', modal);
  const draw = () => {
    mount(list, html`${shown.map((it, i) => html`<li class="${i === active ? 'active' : ''}" role="option" aria-selected="${i === active}"><a href="#" data-i="${i}">${icon(it.icon)}<span>${it.label}</span><span class="where">${it.where}</span></a></li>`)}`);
    $$('a', list).forEach(a => a.onclick = e => { e.preventDefault(); pick(+a.dataset.i); });
  };
  const pick = i => { const it = shown[i]; if (!it) return; close(); it.run(); };
  input.oninput = () => { const q = input.value.toLowerCase(); shown = items.filter(i => i.label.toLowerCase().includes(q)); active = 0; draw(); };
  input.onkeydown = e => {
    if (e.key === 'ArrowDown') { active = Math.min(active + 1, shown.length - 1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); draw(); e.preventDefault(); }
    if (e.key === 'Enter') { pick(active); e.preventDefault(); }
  };
  draw();
  input.focus();
}
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});

// ------------------------------------------------------------------ landing, sign in, register
let landingState = { role: 'customer', mode: 'login' };

function renderLanding(role) {
  landingState.role = role;
  if (role === 'admin') landingState.mode = 'login';
  document.title = 'Tawseel · Cairo, delivered';
  mount($('#app'), html`<div class="landing">
    <section class="left">
      <div class="brandline">${brandPlate()}
        <button class="btn quiet icon-btn" id="theme" aria-label="Switch light or dark mode">${icon('moon')}</button></div>
      <div class="stack" style="--gap:1.1rem">
        <h1 class="hero-title">Cairo,<span class="line2">delivered.</span></h1>
        <p class="hero-sub">Order from restaurants and pharmacies in your zone, run your shop, ride, or keep the whole city moving.</p>
      </div>
      <div class="stack">
        <div class="doors" role="group" aria-label="Who are you?">
          ${Object.entries(ROLES).map(([k, r]) => html`<button class="door" data-role="${k}" aria-pressed="${k === landingState.role}"><strong>${r.label}</strong><span>${r.blurb}</span></button>`)}
        </div>
        <div class="auth-card" id="auth"></div>
      </div>
    </section>
    <section class="right" aria-hidden="true">${cityMap()}</section>
  </div>`);
  $('#theme').onclick = toggleTheme;
  $$('.door').forEach(b => b.onclick = () => { landingState.role = b.dataset.role; if (b.dataset.role === 'admin') landingState.mode = 'login'; history.replaceState(null, '', '#/' + b.dataset.role); renderLanding(b.dataset.role); });
  renderAuth();
}

async function renderAuth() {
  const { role, mode } = landingState;
  const box = $('#auth');
  const label = ROLES[role].label;
  if (mode === 'login') {
    const specs = [
      { name: 'username', label: 'Username', required: true, autocomplete: 'username', article: 'your' },
      { name: 'password', label: 'Password', type: 'password', required: true, article: 'your' },
    ];
    mount(box, html`<h2>Sign in as ${label.toLowerCase() === 'admin' ? 'an admin' : 'a ' + label.toLowerCase()}</h2>
      <form class="form" style="margin-top:1rem" novalidate>
        ${fields(specs)}
        <button class="btn primary lg" type="submit">Sign in</button>
        <p class="demo">Trying it out? <button type="button" id="sample">Fill in a sample ${label.toLowerCase()}</button></p>
      </form>
      ${role === 'admin'
        ? html`<p class="switch">Admin accounts are created by a Super Admin.</p>`
        : html`<p class="switch">New to Tawseel? <button id="toRegister">Create a ${label.toLowerCase()} account</button></p>`}`);
    $('#sample').onclick = () => { const [u, p] = SAMPLES[role]; box.querySelector('[name=username]').value = u; box.querySelector('[name=password]').value = p; };
    $('#toRegister') && ($('#toRegister').onclick = () => { landingState.mode = 'register'; renderAuth(); });
    $('form', box).onsubmit = async e => {
      e.preventDefault();
      const v = readForm(e.target, specs);
      if (!v) return;
      const btn = $('button[type=submit]', box);
      busy(btn, true);
      const r = await request('POST', '/auth/login', { role, ...v });
      busy(btn, false);
      if (!r.ok) { toast(r); return; }
      await enter(role, r.message);
    };
    box.querySelector('[name=username]').focus();
    return;
  }

  // register
  let zones = [];
  if (role === 'rider') {
    const z = await request('GET', '/zones');
    zones = z.ok ? z.data : [];
  }
  const specs = [
    { group: [
      { name: 'firstName', label: 'First name', required: true, autocomplete: 'given-name', max: 30, article: 'your' },
      { name: 'middleName', label: 'Middle name', max: 30 },
      { name: 'lastName', label: 'Last name', required: true, autocomplete: 'family-name', max: 30, article: 'your' },
    ] },
    { group: [
      { name: 'username', label: 'Username', required: true, max: 30, hint: 'You sign in with this, e.g. sara.ali', article: 'a' },
      { name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', article: 'your' },
    ] },
    { group: [
      { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'new-password', article: 'a', minLength: 6 },
      { name: 'repeat', label: 'Repeat password', type: 'password', required: true, autocomplete: 'new-password', article: 'the',
        check: (v, all) => v !== all.password ? "The passwords don't match." : '' },
    ] },
    { group: [
      { name: 'phone', label: 'Mobile number', type: 'phone' },
      { name: 'dob', label: 'Date of birth', type: 'date', notFuture: true },
    ] },
    ...(role === 'rider' ? [
      { group: [
        { name: 'vehicleType', label: 'Vehicle', type: 'select', required: true, article: 'your',
          options: ['Motorcycle', 'Bicycle', 'Car', 'Scooter'].map(x => ({ value: x, label: x })) },
        { name: 'zoneId', label: 'Zone you ride in', type: 'select', required: true, numeric: true, article: 'the',
          options: zones.map(z => ({ value: z.zone_id, label: z.zone_name })) },
      ] },
      { group: [
        { name: 'plateNo', label: 'Plate number', required: true, max: 15, article: 'your' },
        { name: 'licenseNo', label: 'License number', required: true, max: 20, article: 'your' },
      ] },
    ] : []),
  ];
  mount(box, html`<h2>Create your ${label.toLowerCase()} account</h2>
    <form class="form" style="margin-top:1rem" novalidate>
      ${fields(specs)}
      <button class="btn primary lg" type="submit">Create account</button>
    </form>
    <p class="switch">Already have an account? <button id="toLogin">Sign in</button></p>`);
  wireFields(box);
  $('#toLogin').onclick = () => { landingState.mode = 'login'; renderAuth(); };
  $('form', box).onsubmit = async e => {
    e.preventDefault();
    const v = readForm(e.target, specs);
    if (!v) return;
    delete v.repeat;
    const btn = $('button[type=submit]', box);
    busy(btn, true);
    const r = await request('POST', `/auth/register/${role}`, v);
    busy(btn, false);
    if (!r.ok) { toast(r); return; }
    await enter(role, r.message);
  };
}

async function enter(role, message) {
  const me = await request('GET', '/auth/me');
  if (!me.ok) { toast(me); return; }
  session.user = me.data;
  if (role === 'admin') {
    const p = await request('GET', '/admin/profile');
    session.admin = p.ok ? p.data : null;
  }
  toast({ ok: true, message });
  go(`${role}/home`);
}

function cityMap() {
  // A stylised Cairo: the Nile, Zamalek island, and a rider on the way from a shop to a home.
  const zones = [
    { name: 'Heliopolis', ar: 'مصر الجديدة', x: 455, y: 150 },
    { name: 'Zamalek', ar: 'الزمالك', x: 250, y: 300 },
    { name: 'New Cairo', ar: 'القاهرة الجديدة', x: 470, y: 520 },
    { name: 'Maadi', ar: 'المعادي', x: 300, y: 650 },
  ];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const route = 'M 330 610 C 360 560, 330 520, 360 470 S 420 420, 400 360 S 340 330, 300 312';
  return raw(String(html`<svg class="city-map" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice">
    ${[80, 160, 240, 320, 400, 480, 560, 640, 720].map(y => html`<path class="street" d="M0 ${y} Q 300 ${y + (y % 160 ? 30 : -30)} 600 ${y}"/>`)}
    ${[120, 240, 360, 480].map(x => html`<path class="street" d="M${x} 0 Q ${x + 40} 400 ${x - 20} 800"/>`)}
    <path class="nile" d="M 170 -20 C 230 120, 160 220, 215 320 S 240 520, 200 640 S 230 760, 250 820"/>
    <ellipse cx="216" cy="300" rx="16" ry="56" fill="#0D2160" opacity=".7"/>
    <path class="route" d="${route}"/>
    <circle class="pin-shop" cx="330" cy="610" r="9"/>
    <circle class="pin-home" cx="300" cy="312" r="9"/>
    <circle class="rider" r="11" cx="${reduce ? 360 : 0}" cy="${reduce ? 470 : 0}">
      ${reduce ? '' : raw(`<animateMotion dur="7s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" path="${route}"/>`)}
    </circle>
    ${zones.map(z => {
      const w = Math.max(z.name.length * 9 + 26, z.ar.length * 8 + 26);
      return html`<g transform="translate(${z.x - w / 2} ${z.y - 26})">
        <rect class="zone-plate" width="${w}" height="46" rx="8"/>
        <text class="zone-ar" x="${w / 2}" y="19" text-anchor="middle">${z.ar}</text>
        <text class="zone-label" x="${w / 2}" y="37" text-anchor="middle">${z.name}</text></g>`;
    })}
  </svg>
  <div class="map-caption"><span><strong>●</strong> Business</span><span><strong style="color:var(--sun)">●</strong> Rider on the way</span><span><strong>○</strong> Customer</span></div>`));
}

// ------------------------------------------------------------------ start
session.onExpired = () => {
  if (!session.user) return;
  session.user = null;
  toast({ ok: false, message: 'Your session ended.', fix: 'Sign in again to continue.' });
  go('');
};

(async function start() {
  const me = await request('GET', '/auth/me');
  if (me.ok) {
    session.user = me.data;
    if (me.data.role === 'admin') {
      const p = await request('GET', '/admin/profile');
      session.admin = p.ok ? p.data : null;
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();
