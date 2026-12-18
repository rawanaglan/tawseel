// =====================================================================
// Tawseel core: safe HTML, API calls, messages, dialogs, forms, charts.
// =====================================================================

// ------------------------------------------------------------------ safe HTML
class Raw { constructor(v) { this.v = v; } toString() { return this.v; } }
export const raw = v => new Raw(v);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtVal = v => v == null || v === false ? '' : v instanceof Raw ? v.v : Array.isArray(v) ? v.map(fmtVal).join('') : esc(v);
/** Tagged template: every ${value} is escaped unless wrapped in raw() or produced by html``. */
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < values.length) out += fmtVal(values[i]); });
  return raw(out);
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function mount(el, content) { el.innerHTML = String(content); return el; }
let uidCounter = 0;
export const uid = () => `u${++uidCounter}`;

// ------------------------------------------------------------------ API
export const session = { user: null, onExpired: null };

export async function request(method, url, body) {
  let res;
  try {
    res = await fetch('/api' + url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    return { ok: false, message: "Tawseel can't reach the server.", fix: 'Make sure the website is running in Visual Studio, then refresh this page.' };
  }
  if (res.status === 401) {
    session.onExpired?.();
    return { ok: false, code: 401, message: 'You are signed out.', fix: 'Sign in again to continue.' };
  }
  if (res.status === 403) return { ok: false, code: 403, message: "This page isn't for your account type.", fix: 'Use the menu to go back to your home page.' };
  if (res.status === 400) return { ok: false, code: 400, message: 'Some of the information is missing or in the wrong format.', fix: 'Check the form and try again.' };
  try { return await res.json(); }
  catch { return { ok: false, message: 'The server sent an unexpected answer.', fix: 'Refresh the page and try again.' }; }
}

/** Loads page data. Shows a message and throws if it fails. */
export async function load(url) {
  const r = await request('GET', url);
  if (!r.ok) { toast(r); const e = new Error(r.message); e.reply = r; throw e; }
  return r.data;
}

/** Performs an action and always tells the user how it went. */
export async function act(method, url, body, button) {
  if (button) busy(button, true);
  const r = await request(method, url, body);
  if (button) busy(button, false);
  toast(r);
  return r;
}

export function busy(button, on) {
  if (!button) return;
  button.disabled = on;
  button.classList.toggle('is-busy', on);
  button.setAttribute('aria-busy', on ? 'true' : 'false');
}

// ------------------------------------------------------------------ toasts
export function toast(reply) {
  if (!reply?.message) return;
  let host = $('.toasts');
  if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.append(host); }
  const t = document.createElement('div');
  t.className = 'toast' + (reply.ok ? '' : ' error');
  t.setAttribute('role', reply.ok ? 'status' : 'alert');
  mount(t, html`${icon(reply.ok ? 'check' : 'alert', 'ico')}
    <div><strong>${reply.message}</strong>${reply.fix ? html`<div class="fix">${reply.fix}</div>` : ''}</div>
    <button aria-label="Close message">×</button>`);
  t.querySelector('button').onclick = () => t.remove();
  host.append(t);
  setTimeout(() => t.remove(), reply.ok ? 5000 : 10000);
}

// ------------------------------------------------------------------ dialogs
export function openModal({ title, body, actions = [], wide = false, danger = false, onMount }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const titleId = uid();
  mount(backdrop, html`<div class="modal ${wide ? 'wide' : ''} ${danger ? 'danger' : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
    <header><h2 id="${titleId}">${title}</h2><button class="btn quiet icon-btn" data-close aria-label="Close">${icon('x')}</button></header>
    <div class="body">${body}</div>
    ${actions.length ? html`<footer>${actions.map((a, i) => html`<button class="btn ${a.kind || ''}" data-action="${i}" ${a.type === 'submit' ? raw('type="submit"') : ''}>${a.label}</button>`)}</footer>` : ''}
  </div>`);
  const previous = document.activeElement;
  const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('mousedown', e => { if (e.target === backdrop) close(); });
  $$('[data-close]', backdrop).forEach(b => b.onclick = close);
  const modal = $('.modal', backdrop);
  actions.forEach((a, i) => { $(`[data-action="${i}"]`, backdrop).onclick = e => a.onClick ? a.onClick(e, { close, modal }) : close(); });
  document.body.append(backdrop);
  onMount?.({ close, modal });
  (modal.querySelector('input, select, textarea') || modal.querySelector('footer .btn:last-child') || modal).focus();
  return { close, modal };
}

/**
 * Confirms an action that can't be undone. Says what will happen.
 * With reasonLabel, the user must also write a reason. Resolves to { reason } or null.
 */
export function confirmAction({ title, intro, consequences = [], confirmLabel, danger = true, reasonLabel }) {
  return new Promise(resolve => {
    const specs = reasonLabel ? [{ name: 'reason', label: reasonLabel, type: 'textarea', required: true, max: 255 }] : [];
    let done = false;
    const { close, modal } = openModal({
      title, danger,
      body: html`${intro ? html`<p>${intro}</p>` : ''}
        ${consequences.length ? html`<ul class="consequences ${danger ? '' : 'neutral'}">${consequences.map(c => html`<li>${c}</li>`)}</ul>` : ''}
        ${specs.length ? html`<form class="form" style="margin-top:1rem" onsubmit="return false">${fields(specs)}</form>` : ''}`,
      actions: [
        { label: 'Keep it as it is', kind: 'quiet' },
        {
          label: confirmLabel, kind: danger ? 'danger' : 'blue',
          onClick: () => {
            let values = {};
            if (specs.length) { values = readForm($('form', modal), specs); if (!values) return; }
            done = true; close(); resolve(values);
          },
        },
      ],
    });
    const observer = new MutationObserver(() => { if (!modal.isConnected) { observer.disconnect(); if (!done) resolve(null); } });
    observer.observe(document.body, { childList: true });
    void close;
  });
}

/** A form inside a modal. onSubmit(values, button, close) returns true to close. */
export function formModal({ title, intro, specs, values = {}, submitLabel, wide, onSubmit }) {
  return openModal({
    title, wide,
    body: html`${intro ? html`<p class="muted" style="margin-bottom:1rem">${intro}</p>` : ''}<form class="form" novalidate>${fields(specs, values)}<button type="submit" hidden></button></form>`,
    actions: [
      { label: 'Cancel', kind: 'quiet' },
      { label: submitLabel, kind: 'blue', onClick: (e, m) => $('form', m.modal).requestSubmit() },
    ],
    onMount: ({ close, modal }) => {
      wireFields(modal);
      $('form', modal).addEventListener('submit', async e => {
        e.preventDefault();
        const v = readForm(e.target, specs);
        if (!v) return;
        const btn = $('footer .btn.blue', modal);
        if (await onSubmit(v, btn)) close();
      });
    },
  });
}

// ------------------------------------------------------------------ forms
/**
 * Field spec: { name, label, type, required, options:[{value,label}], min, max, step,
 *   placeholder, hint, check(value, all) -> error text, cols (wrap in grid) }
 * Types: text, email, password, number, money, date, time, select, textarea, phone, card, checkbox
 */
export function fields(specs, values = {}) {
  return specs.map(s => s.group
    ? html`<div class="cols">${fields(s.group, values)}</div>`
    : field(s, values[s.name]));
}

function field(s, value) {
  const id = uid();
  const v = value ?? s.value ?? '';
  const common = raw(`id="${id}" name="${esc(s.name)}" ${s.required ? 'aria-required="true"' : ''} aria-describedby="${id}-err ${id}-hint"`);
  let input;
  switch (s.type) {
    case 'select':
      input = html`<select ${common}>
        <option value="">${s.placeholder || 'Choose…'}</option>
        ${s.options.map(o => html`<option value="${o.value}" ${String(o.value) === String(v) ? raw('selected') : ''}>${o.label}</option>`)}
      </select>`;
      break;
    case 'textarea':
      input = html`<textarea ${common} maxlength="${s.max || 500}" placeholder="${s.placeholder || ''}">${v}</textarea>`;
      break;
    case 'checkbox':
      return html`<label class="check"><input type="checkbox" ${common} ${v ? raw('checked') : ''}> ${s.label}</label>`;
    case 'phone':
      input = html`<input ${common} type="tel" inputmode="numeric" maxlength="11" autocomplete="tel" placeholder="${s.placeholder || '01012345678'}" value="${v}">`;
      break;
    case 'card':
      input = html`<input ${common} type="text" inputmode="numeric" maxlength="16" autocomplete="cc-number" placeholder="16 digits" value="${v}">`;
      break;
    case 'money':
    case 'number':
      input = html`<input ${common} type="number" inputmode="decimal" step="${s.step ?? (s.type === 'money' ? '0.01' : '1')}" ${s.min != null ? raw(`min="${s.min}"`) : ''} ${s.max != null ? raw(`max="${s.max}"`) : ''} placeholder="${s.placeholder || ''}" value="${v}">`;
      break;
    case 'time':
      input = html`<input ${common} type="time" value="${String(v).slice(0, 5)}">`;
      break;
    case 'date':
      input = html`<input ${common} type="date" value="${String(v).slice(0, 10)}">`;
      break;
    case 'password':
      input = html`<input ${common} type="password" autocomplete="${s.autocomplete || 'current-password'}" maxlength="30" value="${v}">`;
      break;
    default:
      input = html`<input ${common} type="${s.type === 'email' ? 'email' : 'text'}" maxlength="${s.max || 100}" autocomplete="${s.autocomplete || 'off'}" placeholder="${s.placeholder || ''}" value="${v}">`;
  }
  return html`<div class="field" data-field="${s.name}" ${s.hidden ? raw('hidden') : ''}>
    <label for="${id}">${s.label}${s.required || s.looksRequired ? '' : html` <span class="opt">(optional)</span>`}</label>
    ${input}
    ${s.hint ? html`<span class="hint" id="${id}-hint">${s.hint}</span>` : ''}
    <span class="err" id="${id}-err" role="alert"></span>
  </div>`;
}

/** Digits-only inputs for phone and card numbers. */
export function wireFields(root) {
  $$('input[inputmode="numeric"]', root).forEach(i => i.addEventListener('input', () => {
    const clean = i.value.replace(/\D/g, '');
    if (clean !== i.value) i.value = clean;
  }));
}

const today = () => new Date().toISOString().slice(0, 10);
const flat = specs => specs.flatMap(s => s.group ? flat(s.group) : [s]);

/** Checks the form before anything is sent. Returns the values, or null and shows errors. */
export function readForm(form, specs) {
  const all = {};
  const list = flat(specs);
  for (const s of list) {
    const el = form.elements[s.name];
    if (!el) continue;
    all[s.name] = s.type === 'checkbox' ? el.checked : s.type === 'password' ? el.value : el.value.trim();
  }
  let firstBad = null;
  for (const s of list) {
    const el = form.elements[s.name];
    if (!el) continue;
    const error = validate(s, all[s.name], all);
    const wrap = el.closest('.field');
    if (wrap) {
      wrap.classList.toggle('invalid', !!error);
      wrap.querySelector('.err').textContent = error || '';
      el.setAttribute('aria-invalid', error ? 'true' : 'false');
    }
    if (error && !firstBad) firstBad = el;
  }
  if (firstBad) { firstBad.focus(); return null; }
  const out = {};
  for (const s of list) out[s.name] = convert(s, all[s.name]);
  return out;
}

function validate(s, v, all) {
  const label = s.label.toLowerCase();
  if (s.type === 'checkbox') return s.check?.(v, all) || '';
  if (v === '' || v == null) {
    if (!s.required) return '';
    return s.type === 'select' ? `Choose ${s.article ?? 'a'} ${label}.` : `Enter ${s.article ?? 'the'} ${label}.`;
  }
  if (s.type === 'phone' && !/^\d{11}$/.test(v)) return 'Phone numbers have exactly 11 digits, like 01012345678.';
  if (s.type === 'card' && !/^\d{16}$/.test(v)) return 'Card numbers have exactly 16 digits.';
  if (s.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter an email like name@mail.com.';
  if (s.type === 'number' || s.type === 'money') {
    const n = Number(v);
    if (!Number.isFinite(n)) return 'Enter a number.';
    if (s.type === 'number' && s.integer !== false && !Number.isInteger(n)) return 'Enter a whole number.';
    if (s.min != null && n < s.min) return `Enter ${s.min} or more.`;
    if (s.max != null && n > s.max) return `Enter ${s.max} or less.`;
    if (s.type === 'money' && Math.round(n * 100) !== n * 100 && Math.abs(Math.round(n * 100) - n * 100) > 1e-6) return 'Use at most 2 decimals.';
  }
  if (s.type === 'date') {
    if (Number.isNaN(new Date(v).getTime())) return 'Enter a valid date.';
    if (s.notPast && v < today()) return 'Choose today or a later date.';
    if (s.notFuture && v > today()) return "This date can't be in the future.";
  }
  if (s.minLength && v.length < s.minLength) return `Use at least ${s.minLength} characters.`;
  return s.check?.(v, all) || '';
}

function convert(s, v) {
  if (s.type === 'checkbox') return !!v;
  if (v === '' || v == null) return null;
  if (s.type === 'number' || s.type === 'money') return Number(v);
  if (s.type === 'time') return v.length === 5 ? v + ':00' : v;
  if (s.type === 'select' && s.numeric) return Number(v);
  return v;
}

// ------------------------------------------------------------------ formatting
const moneyFmt = new Intl.NumberFormat('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = v => `EGP ${moneyFmt.format(Number(v || 0))}`;
export const num = v => new Intl.NumberFormat('en').format(Number(v || 0));
export const parseDate = v => v ? new Date(String(v).length === 10 ? v + 'T00:00:00' : v) : null;
export const fmtDate = v => v ? parseDate(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const fmtDateTime = v => v ? parseDate(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
export const fmtTime = v => v ? parseDate(v).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
export const hhmm = t => t ? String(t).slice(0, 5) : '';
export const isoDate = d => {
  const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return x.toISOString().slice(0, 10);
};
export function ago(v) {
  const mins = Math.round((Date.now() - parseDate(v).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60); if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24); if (d < 31) return `${d} day${d > 1 ? 's' : ''} ago`;
  const m = Math.round(d / 30); return `${m} month${m > 1 ? 's' : ''} ago`;
}
export const stars = r => r == null ? '' : '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

// ------------------------------------------------------------------ Cairo flavour
const ZONE_AR = { 'maadi': 'المعادي', 'zamalek': 'الزمالك', 'new cairo': 'القاهرة الجديدة', 'heliopolis': 'مصر الجديدة',
  'dokki': 'الدقي', 'nasr city': 'مدينة نصر', 'mohandessin': 'المهندسين', 'downtown': 'وسط البلد', 'giza': 'الجيزة',
  'sheikh zayed': 'الشيخ زايد', '6th of october': 'السادس من أكتوبر', 'garden city': 'جاردن سيتي', 'shubra': 'شبرا' };
/** A zone or place name as a Cairo enamel street plate (Arabic + English when known). */
export function plate(name, { size = 'sm', kind = '' } = {}) {
  if (!name) return '';
  const ar = ZONE_AR[String(name).toLowerCase()];
  return html`<span class="plate ${size} ${kind}" title="${name}">${ar ? html`<span class="ar" lang="ar">${ar}</span>` : ''}<span class="en">${name}</span></span>`;
}

const CATEGORY_EMOJI = [
  [/pizza/i, '🍕'], [/sushi|seafood|japanese/i, '🍣'], [/grill|kebab|meat/i, '🍢'], [/dessert|sweet|konafa/i, '🍮'],
  [/koshary|egyptian|main/i, '🍲'], [/sandwich/i, '🥙'], [/soup/i, '🍜'], [/vitamin/i, '💊'], [/pain/i, '💊'],
  [/hygiene|sanit|mask/i, '🧴'], [/pharm/i, '⚕️'], [/coffee/i, '☕'], [/burger/i, '🍔'], [/fast/i, '🍟'],
];
export function emojiFor(...hints) {
  const text = hints.filter(Boolean).join(' ');
  for (const [re, e] of CATEGORY_EMOJI) if (re.test(text)) return e;
  return '🛍️';
}
/** A stable cover colour per business, picked from a small set of Cairo tones. */
const COVERS = ['#F7E3B0', '#D8E4FB', '#D7F0E5', '#F9DCD3', '#E8E1F7', '#F3EBD8'];
const COVERS_DARK = ['#3B3214', '#1C2A55', '#123A2E', '#3E2320', '#2A2246', '#332D1D'];
export function coverColor(id) {
  const dark = document.documentElement.dataset.theme === 'dark';
  return (dark ? COVERS_DARK : COVERS)[Number(id) % COVERS.length];
}

// ------------------------------------------------------------------ icons (inline, no downloads)
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  store: '<path d="M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6"/>',
  box: '<path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5c2.6.2 4.5 2 5 5"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3zM14 4v12"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h5l4.5 8M12 9l-2-4H7"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h12L22 7H6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.3 3.9 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.3 0 5.8 3.3 4.5 6.8C19.5 15.4 12 20 12 20z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  alert: '<path d="M12 3 2 20h20zM12 10v4M12 17v.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  pill: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="m9 8.3 5.5 7.6" />',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  repeat: '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4"/>',
  tag: '<path d="M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01"/>',
};
export function icon(name, cls = '') {
  return raw(`<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`);
}

// ------------------------------------------------------------------ charts (SVG, hover tooltips)
let tipEl;
function showTip(e, text) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.append(tipEl); }
  tipEl.innerHTML = text;
  tipEl.style.display = 'block';
  const x = Math.min(e.clientX + 14, innerWidth - tipEl.offsetWidth - 8);
  tipEl.style.left = x + 'px';
  tipEl.style.top = (e.clientY + 14) + 'px';
}
const hideTip = () => { if (tipEl) tipEl.style.display = 'none'; };
/** Wires hover tooltips for any element with data-tip inside root. */
export function wireTips(root) {
  $$('[data-tip]', root).forEach(el => {
    el.addEventListener('mousemove', e => showTip(e, el.dataset.tip));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', e => { const r = el.getBoundingClientRect(); showTip({ clientX: r.right, clientY: r.top }, el.dataset.tip); });
    el.addEventListener('blur', hideTip);
  });
}
const tipText = (title, line) => esc(`<strong>${esc(title)}</strong>${esc(line)}`);

/**
 * Horizontal bars, one series. items: [{ label, value, display, note, series }]
 * Values are labelled directly at the end of each bar; hover shows the note.
 */
export function hbars(items, { format = num, max, labelWidth = 140, height = 26 } = {}) {
  if (!items.length) return html`<p class="muted">No data for this period.</p>`;
  const W = 520, gap = 10, top = 4;
  const H = top + items.length * (height + gap);
  const m = max ?? Math.max(...items.map(i => Number(i.value) || 0), 1);
  const plotW = W - labelWidth - 100;
  return html`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart">
    ${items.map((it, i) => {
      const y = top + i * (height + gap);
      const w = Math.max(2, (Number(it.value) || 0) / m * plotW);
      const label = String(it.label).length > 17 ? String(it.label).slice(0, 16) + '…' : it.label;
      return html`<g tabindex="0" data-tip="${raw(tipText(it.label, ': ' + (it.display ?? format(it.value)) + (it.note ? ' · ' + it.note : '')))}">
        <text class="label" x="${labelWidth - 10}" y="${y + height / 2 + 4}" text-anchor="end">${label}</text>
        <rect class="bar ${it.series || ''}" x="${labelWidth}" y="${y}" width="${w}" height="${height}" rx="4"/>
        <text class="val" x="${labelWidth + w + 8}" y="${y + height / 2 + 4}">${it.display ?? format(it.value)}</text>
        <rect class="hit" x="0" y="${y - gap / 2}" width="${W}" height="${height + gap}"/>
      </g>`;
    })}
  </svg>`;
}

/** Donut for a part-to-whole of 2-3 named parts. parts: [{ label, value, series }] */
export function donut(parts, { center, sub, format = money } = {}) {
  const total = parts.reduce((s, p) => s + Number(p.value || 0), 0);
  if (!total) return html`<p class="muted">No data for this day.</p>`;
  const R = 70, r = 46, C = 90;
  let angle = -Math.PI / 2;
  const arcs = parts.map(p => {
    const frac = Number(p.value) / total;
    const a0 = angle, a1 = angle + frac * Math.PI * 2 - (parts.length > 1 ? 0.03 : 0);
    angle += frac * Math.PI * 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const pt = (rad, a) => `${C + rad * Math.cos(a)} ${C + rad * Math.sin(a)}`;
    const d = frac >= 0.999
      ? `M ${pt(R, 0)} A ${R} ${R} 0 1 1 ${pt(R, Math.PI)} A ${R} ${R} 0 1 1 ${pt(R, 0)} M ${pt(r, 0)} A ${r} ${r} 0 1 0 ${pt(r, Math.PI)} A ${r} ${r} 0 1 0 ${pt(r, 0)}`
      : `M ${pt(R, a0)} A ${R} ${R} 0 ${large} 1 ${pt(R, a1)} L ${pt(r, a1)} A ${r} ${r} 0 ${large} 0 ${pt(r, a0)} Z`;
    return { ...p, d, frac };
  });
  return html`<div class="row" style="gap:1.5rem;align-items:center">
    <svg class="chart" viewBox="0 0 180 180" style="width:180px;flex:none" role="img" aria-label="Share by type">
      ${arcs.map(a => html`<path class="bar ${a.series || ''}" d="${a.d}" fill-rule="evenodd" tabindex="0" data-tip="${raw(tipText(a.label, ': ' + format(a.value) + ' (' + Math.round(a.frac * 100) + '%)'))}"/>`)}
      <text x="90" y="88" text-anchor="middle" class="val" style="font-size:19px;font-family:var(--font-display)">${center ?? 'EGP ' + num(Math.round(total))}</text>
      <text x="90" y="108" text-anchor="middle">${sub ?? 'total'}</text>
    </svg>
    <div class="legend" style="display:grid;gap:.5rem">${arcs.map(a => html`<span><i style="background:var(--${a.series || 's1'})"></i><strong>${a.label}</strong> ${format(a.value)} <span class="muted">(${Math.round(a.frac * 100)}%)</span></span>`)}</div>
  </div>`;
}

/** Star distribution, 5 to 1, as thin bars with counts. */
export function starBars(o) {
  const rows = [['5', o?.five_star], ['4', o?.four_star], ['3', o?.three_star], ['2', o?.two_star], ['1', o?.one_star]];
  const max = Math.max(1, ...rows.map(r => r[1] || 0));
  return html`<div style="display:grid;gap:.45rem">${rows.map(([s, c]) => html`
    <div class="row" style="gap:.6rem;flex-wrap:nowrap" data-tip="${raw(tipText(s + ' stars', ': ' + (c || 0) + ' ratings'))}" tabindex="0">
      <span class="nowrap" style="width:2.6rem">${s} ★</span>
      <div class="meter grow"><i style="width:${(c || 0) / max * 100}%"></i></div>
      <span class="num" style="width:1.5rem;text-align:right">${c || 0}</span>
    </div>`)}</div>`;
}

// ------------------------------------------------------------------ date range picker (shared by reports)
const RANGE_PRESETS = [
  ['7d', 'Last 7 days', () => [addDays(new Date(), -6), new Date()]],
  ['30d', 'Last 30 days', () => [addDays(new Date(), -29), new Date()]],
  ['90d', 'Last 90 days', () => [addDays(new Date(), -89), new Date()]],
  ['year', 'This year', () => [new Date(new Date().getFullYear(), 0, 1), new Date()]],
  ['all', 'All time', () => [new Date(2020, 0, 1), new Date()]],
];
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

/**
 * Renders a period picker (presets + custom dates) into host and calls onChange({from, to})
 * with ISO dates. The start date can't be after the end date.
 */
export function rangePicker(host, onChange, initial = '90d') {
  let [f, t] = RANGE_PRESETS.find(p => p[0] === initial)[2]();
  let from = isoDate(f), to = isoDate(t), preset = initial;
  const draw = () => {
    mount(host, html`<div class="row" style="gap:.6rem">
      <div class="segmented" role="group" aria-label="Period">${RANGE_PRESETS.map(([k, label]) => html`<button type="button" data-p="${k}" aria-pressed="${preset === k}">${label}</button>`)}</div>
      <label class="row small" style="gap:.4rem">From <input class="input" type="date" data-from value="${from}" style="min-height:36px;width:auto"></label>
      <label class="row small" style="gap:.4rem">to <input class="input" type="date" data-to value="${to}" style="min-height:36px;width:auto"></label>
    </div>`);
    $$('[data-p]', host).forEach(b => b.onclick = () => {
      preset = b.dataset.p;
      const [a, z] = RANGE_PRESETS.find(p => p[0] === preset)[2]();
      from = isoDate(a); to = isoDate(z); draw(); onChange({ from, to });
    });
    const changed = () => {
      const a = $('[data-from]', host).value, z = $('[data-to]', host).value;
      if (!a || !z) return;
      if (a > z) { toast({ ok: false, message: 'The start date is after the end date.', fix: 'Pick a start date on or before the end date.' }); return; }
      from = a; to = z; preset = null; draw(); onChange({ from, to });
    };
    $('[data-from]', host).onchange = changed;
    $('[data-to]', host).onchange = changed;
  };
  draw();
  onChange({ from, to });
}

/** A press-and-hold button: fires onConfirm only after a full hold, so a stray tap can't mark a delivery. */
export function wireHold(button, onConfirm, ms = 900) {
  button.style.setProperty('--hold-ms', ms + 'ms');
  let timer = null;
  const start = e => {
    if (button.disabled || timer) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (e.type === 'keydown') e.preventDefault();
    button.classList.add('holding');
    timer = setTimeout(() => { timer = null; button.classList.remove('holding'); onConfirm(); }, ms);
  };
  const stop = () => { if (timer) { clearTimeout(timer); timer = null; } button.classList.remove('holding'); };
  button.addEventListener('pointerdown', start);
  button.addEventListener('keydown', start);
  ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach(ev => button.addEventListener(ev, stop));
  button.addEventListener('click', e => e.preventDefault());
}
