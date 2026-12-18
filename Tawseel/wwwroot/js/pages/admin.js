// =====================================================================
// Admin component (3.2 accounts & governance, 3.3 zones & insights)
// =====================================================================
import {
  html, raw, $, $$, mount, load, act, session, icon, plate, money, num, fmtDate, fmtDateTime, isoDate,
  formModal, confirmAction, hbars, donut, rangePicker, wireTips, stars,
} from '../core.js';

const nav = [
  { page: 'home', label: 'Dashboard', icon: 'zap' },
  { page: 'approvals', label: 'Approvals', icon: 'check', count: true },
  { page: 'businesses', label: 'Businesses', icon: 'store' },
  { page: 'customers', label: 'Customers', icon: 'users' },
  { page: 'vouchers', label: 'Vouchers', icon: 'ticket' },
  { page: 'admins', label: 'Admins', icon: 'shield' },
  { page: 'zones', label: 'Zones', icon: 'map' },
  { page: 'compare', label: 'Zone comparison', icon: 'chart' },
  { page: 'revenue', label: 'Daily revenue', icon: 'money' },
  { page: 'riders', label: 'Riders', icon: 'bike' },
  { page: 'market', label: 'Market', icon: 'star' },
];

const me = () => session.admin || {};
const isSuper = () => me().role === 'Super Admin';
const myZone = () => me().zone_name;
/** A Zone Admin can act on businesses in their zone; a Super Admin on all. */
const canManageZone = zoneName => isSuper() || zoneName === myZone();

async function refreshPending(ctx) {
  try { ctx.setCount('approvals', (await load('/admin/pending')).length); } catch { /* page shows it */ }
}

const statusBadge = s => html`<span class="badge ${{ Active: 'good', Pending: 'warn', Suspended: 'bad', Rejected: 'bad', Blacklisted: 'bad' }[s] || ''}">${s}</span>`;

const pages = {
  // 3.2.a home + 3.3.a dashboard: is the platform healthy today, is anything wrong?
  home: {
    title: 'Dashboard',
    async render(view, _p, ctx) {
      const d = await load('/admin/dashboard');
      const h = d.health || {};
      const bad = d.mismatches.length > 0;
      refreshPending(ctx);
      const vitals = [
        ['Active businesses', h.active_businesses, 'open to customers', h.active_businesses > 0],
        ['Riders online', h.available_riders, 'available right now', h.available_riders > 0],
        ['Orders today', h.orders_today, 'placed since midnight', true],
        ['Average delivery today', h.avg_delivery_time_today != null ? Math.round(h.avg_delivery_time_today) : '–', h.avg_delivery_time_today != null ? 'minutes, pick-up to door' : 'no deliveries yet today', true],
        ['Low ratings today', h.low_ratings_today, '1 or 2 stars', !(h.low_ratings_today > 0)],
      ];
      const problems = vitals.filter(v => !v[3]).length + (bad ? 1 : 0);
      mount(view, html`
        <div class="page-head"><div><h1>${me().admin_name ? `Hello, ${me().admin_name.split(' ')[0]}.` : 'Dashboard'}</h1>
          <p>You are ${isSuper() ? 'a Super Admin, managing every zone' : html`a Zone Admin for ${plate(myZone())}`}.</p></div></div>

        ${bad ? html`<div class="alert" role="alert">${icon('alert', 'ico')}
            <div><strong>${d.mismatches.length} order${d.mismatches.length > 1 ? 's have' : ' has'} totals that don't add up.</strong>
              <div>The order total, its parts and its payment should match. Check these before anything else.</div></div>
            <a class="btn danger" href="#mismatches" onclick="document.getElementById('mismatches').scrollIntoView({behavior:'smooth'});return false">See orders</a></div>`
          : html`<div class="alert calm">${icon('check', 'ico')}<div><strong>Every order total matches its parts and its payment.</strong><div>Checked every order just now.</div></div><span></span></div>`}

        <section class="panel" style="margin-top:1.2rem">
          <header><div><h2>${problems ? `Today needs attention` : 'The platform is healthy today'}</h2><p>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
            <svg class="heartbeat ${problems ? 'bad' : ''}" viewBox="0 0 300 46" style="max-width:300px" aria-hidden="true"><path d="M0 23 H95 L105 8 L117 40 L127 4 L137 30 L145 23 H300"/></svg></header>
          <div class="vitals">${vitals.map(([label, value, note, ok]) => html`<div class="stat ${ok ? '' : 'bad'}">
            <span class="label">${label}</span><span class="value">${value ?? 0}</span>
            <span class="note">${ok ? '' : html`<strong style="color:var(--brick)">Check this. </strong>`}${note}</span></div>`)}</div>
        </section>

        ${bad ? html`<section class="panel" id="mismatches" style="margin-top:1.2rem"><header><h2>Orders that don't add up</h2><p>Expected = parts + delivery fees − voucher</p></header>
          <div class="table-wrap"><table class="data"><thead><tr><th>Order</th><th class="n">Expected</th><th class="n">Order total</th><th class="n">Payment</th><th>Problem</th></tr></thead>
          <tbody>${d.mismatches.map(m => html`<tr><td>#${m.order_id}</td><td class="n">${money(m.expected_total)}</td><td class="n">${money(m.order_total)}</td>
            <td class="n">${m.payment_amount != null ? money(m.payment_amount) : '–'}</td>
            <td>${m.payment_amount == null ? 'No payment recorded' : Number(m.order_total) !== Number(m.expected_total) ? 'Total differs from its parts' : 'Payment differs from total'}</td></tr>`)}</tbody></table></div></section>` : ''}

        <div class="grid three" style="margin-top:1.2rem">
          <a class="panel" href="#/admin/approvals" style="text-decoration:none;color:inherit"><h3>${icon('check')} Approvals</h3><p class="muted">Review businesses waiting to join.</p></a>
          <a class="panel" href="#/admin/compare" style="text-decoration:none;color:inherit"><h3>${icon('chart')} Zone comparison</h3><p class="muted">Which zone is strongest, which needs help.</p></a>
          <a class="panel" href="#/admin/revenue" style="text-decoration:none;color:inherit"><h3>${icon('money')} Daily revenue</h3><p class="muted">Where a day's money came from.</p></a>
        </div>`);
    },
  },

  // 3.2.b Approve or reject from the same page
  approvals: {
    title: 'Approvals',
    async render(view, _p, ctx) {
      const list = await load('/admin/pending');
      ctx.setCount('approvals', list.length);
      mount(view, html`
        <div class="page-head"><div><h1>Waiting for approval</h1><p>${list.length ? `${list.length} business${list.length > 1 ? 'es want' : ' wants'} to join.` : 'Nothing waiting.'} ${isSuper() ? '' : `You can review businesses in ${myZone()}.`}</p></div></div>
        ${!list.length ? html`<div class="empty"><h3>All caught up.</h3><p>New registrations will show here.</p></div>` : ''}
        <div class="grid two">${list.map(b => {
          const mine = canManageZone(b.zone_name);
          return html`<article class="panel stack" style="--gap:.8rem">
            <div class="row between"><h2>${b.business_name}</h2>${plate(b.zone_name)}</div>
            <p class="muted">${b.business_type} registered by ${b.partner_name}</p>
            ${mine ? html`<div class="row"><button class="btn blue" data-approve="${b.business_id}">${icon('check')} Approve</button>
                <button class="btn" data-reject="${b.business_id}" data-name="${b.business_name}">Reject</button></div>`
              : html`<p class="small"><span class="badge plain">Outside your zone</span> The admin of ${b.zone_name} or a Super Admin reviews it.</p>`}
          </article>`;
        })}</div>`);
      $$('[data-approve]', view).forEach(b => b.onclick = async () => { if ((await act('POST', `/admin/businesses/${b.dataset.approve}/approve`, undefined, b)).ok) ctx.reload(); });
      $$('[data-reject]', view).forEach(b => b.onclick = async () => {
        const ok = await confirmAction({
          title: `Reject ${b.dataset.name}?`,
          consequences: ['The business won’t appear to customers.', 'The partner sees it as Rejected and can correct the details and register again.'],
          confirmLabel: 'Reject business',
        });
        if (ok && (await act('POST', `/admin/businesses/${b.dataset.reject}/reject`)).ok) ctx.reload();
      });
    },
  },

  // 3.2.c Browse by status and type; suspend; reinstate (Super Admin)
  businesses: {
    title: 'Businesses',
    async render(view, params, ctx) {
      const [status = '', type = ''] = params.map(p => decodeURIComponent(p)).map(p => p === 'any' ? '' : p);
      const d = await load(`/admin/businesses?status=${encodeURIComponent(status)}&type=${encodeURIComponent(type)}`);
      const reasons = Object.fromEntries(d.suspended.map(s => [s.business_id, s.suspension_reason]));
      const seg = (name, value, options) => html`<div class="segmented" role="group" aria-label="${name}">${options.map(([v, label]) => html`<button data-${name}="${v}" aria-pressed="${v === value}">${label}</button>`)}</div>`;
      mount(view, html`
        <div class="page-head"><div><h1>Businesses</h1><p>${d.businesses.length} shown.</p></div></div>
        <div class="row" style="margin-bottom:1rem">
          ${seg('status', status, [['', 'Any status'], ['Active', 'Active'], ['Pending', 'Pending'], ['Suspended', 'Suspended'], ['Rejected', 'Rejected']])}
          ${seg('type', type, [['', 'Any type'], ['Restaurant', 'Restaurants'], ['Pharmacy', 'Pharmacies']])}
        </div>
        ${d.businesses.length ? html`<div class="table-wrap"><table class="data"><thead><tr><th>Business</th><th>Type</th><th>Zone</th><th>Partner</th><th>Hours</th><th>Status</th><th></th></tr></thead>
          <tbody>${d.businesses.map(b => html`<tr>
            <td><strong>${b.business_name}</strong>${reasons[b.business_id] ? html`<div class="small" style="color:var(--brick)">Suspended: ${reasons[b.business_id]}</div>` : ''}</td>
            <td>${b.business_type}</td><td>${plate(b.zone_name)}</td><td>${b.partner_name}</td>
            <td class="nowrap">${String(b.opening_hour).slice(0, 5)} to ${String(b.closing_hour).slice(0, 5)}</td>
            <td>${statusBadge(b.status)}</td>
            <td class="n nowrap">
              ${b.status === 'Active' && canManageZone(b.zone_name) ? html`<button class="btn sm danger" data-suspend="${b.business_id}" data-name="${b.business_name}">Suspend</button>` : ''}
              ${b.status === 'Suspended' && isSuper() ? html`<button class="btn sm blue" data-reinstate="${b.business_id}">Reinstate</button>` : ''}
              ${b.status === 'Pending' && canManageZone(b.zone_name) ? html`<a class="btn sm" href="#/admin/approvals">Review</a>` : ''}
            </td></tr>`)}</tbody></table></div>`
        : html`<div class="empty"><h3>No businesses match.</h3><p>Choose another status or type.</p></div>`}`);
      const goFilter = (st, ty) => ctx.go(`admin/businesses/${st || 'any'}/${ty || 'any'}`);
      $$('[data-status]', view).forEach(b => b.onclick = () => goFilter(b.dataset.status, type));
      $$('[data-type]', view).forEach(b => b.onclick = () => goFilter(status, b.dataset.type));
      $$('[data-suspend]', view).forEach(b => b.onclick = async () => {
        const v = await confirmAction({
          title: `Suspend ${b.dataset.name}?`,
          intro: 'Only a Super Admin can reinstate it later.',
          consequences: [
            'Customers can no longer see or order from it.',
            'All its products are switched off.',
            'Its orders that haven’t been picked up are cancelled, and card or wallet payments are refunded to the customers’ wallets.',
          ],
          reasonLabel: 'Reason (the partner will see this)',
          confirmLabel: 'Suspend business',
        });
        if (v && (await act('POST', `/admin/businesses/${b.dataset.suspend}/suspend`, { reason: v.reason })).ok) ctx.reload();
      });
      $$('[data-reinstate]', view).forEach(b => b.onclick = async () => { if ((await act('POST', `/admin/businesses/${b.dataset.reinstate}/reinstate`, undefined, b)).ok) ctx.reload(); });
    },
  },

  // 3.2.e/f Customers: blacklist with a reason, lift a blacklist I set, issue vouchers
  customers: {
    title: 'Customers',
    async render(view, _p, ctx) {
      const d = await load('/admin/customers');
      const myId = session.user.userId;
      const bl = Object.fromEntries(d.blacklisted.map(b => [b.customer_id, b]));
      mount(view, html`
        <div class="page-head"><div><h1>Customers</h1><p>${d.customers.length} customers, ${d.blacklisted.length} blacklisted.${isSuper() ? '' : ` You can blacklist customers with an address in ${myZone()}.`}</p></div>
          <a class="btn" href="#/admin/vouchers">${icon('ticket')} Vouchers</a></div>
        <div class="table-wrap"><table class="data"><thead><tr><th>Customer</th><th>Username</th><th>Active zone</th><th>Status</th><th></th></tr></thead>
          <tbody>${d.customers.map(c => {
            const entry = bl[c.customer_id];
            return html`<tr><td><strong>${c.customer_name}</strong><div class="muted small">${c.email}</div>
                ${entry ? html`<div class="small" style="color:var(--brick)">“${entry.reason}”, by ${entry.blacklisted_by}</div>` : ''}</td>
              <td>${c.username}</td><td>${c.active_zone ? plate(c.active_zone) : html`<span class="muted">No address</span>`}</td>
              <td>${statusBadge(c.account_status)}</td>
              <td class="n nowrap">
                ${c.account_status === 'Active' ? html`<button class="btn sm" data-voucher="${c.customer_id}">${icon('ticket')} Voucher</button>
                  <button class="btn sm danger" data-blacklist="${c.customer_id}" data-name="${c.customer_name}">Blacklist</button>` : ''}
                ${entry && entry.admin_id === myId ? html`<button class="btn sm blue" data-lift="${c.customer_id}" data-name="${c.customer_name}">Lift blacklist</button>` : ''}
                ${entry && entry.admin_id !== myId ? html`<span class="small muted">Only ${entry.blacklisted_by} can lift it</span>` : ''}
              </td></tr>`;
          })}</tbody></table></div>`);
      $$('[data-voucher]', view).forEach(b => b.onclick = () => voucherForm(d.customers, Number(b.dataset.voucher), ctx));
      $$('[data-blacklist]', view).forEach(b => b.onclick = async () => {
        const v = await confirmAction({
          title: `Blacklist ${b.dataset.name}?`,
          intro: 'Only you will be able to lift it later.',
          consequences: [
            'They can no longer sign in, start carts or check out.',
            'Their orders that haven’t been picked up are cancelled, and card or wallet payments go back to their wallet.',
            'All their unused vouchers are deleted.',
          ],
          reasonLabel: 'Reason',
          confirmLabel: 'Blacklist customer',
        });
        if (v && (await act('POST', `/admin/customers/${b.dataset.blacklist}/blacklist`, { reason: v.reason })).ok) ctx.reload();
      });
      $$('[data-lift]', view).forEach(b => b.onclick = async () => {
        const ok = await confirmAction({
          title: `Lift the blacklist on ${b.dataset.name}?`, danger: false,
          consequences: ['They can sign in and order again.', 'Deleted vouchers are not restored.'],
          confirmLabel: 'Lift blacklist',
        });
        if (ok && (await act('POST', `/admin/customers/${b.dataset.lift}/lift`)).ok) ctx.reload();
      });
    },
  },

  // 3.2.e Vouchers
  vouchers: {
    title: 'Vouchers',
    async render(view, _p, ctx) {
      const [vouchers, d] = await Promise.all([load('/admin/vouchers'), load('/admin/customers')]);
      const names = Object.fromEntries(d.customers.map(c => [c.customer_id, c.customer_name]));
      mount(view, html`
        <div class="page-head"><div><h1>Active vouchers</h1><p>Unused vouchers that haven’t expired.</p></div>
          <button class="btn primary" id="issue">${icon('plus')} Issue a voucher</button></div>
        ${vouchers.length ? html`<div class="grid three">${vouchers.map(v => html`<div class="voucher" style="cursor:default">
            ${icon('ticket')}<div class="grow"><code>${v.promo_code}</code><div class="small muted">For ${names[v.customer_id] || 'customer #' + v.customer_id}, until ${fmtDate(v.expiry_date)}</div></div>
            <strong>${v.is_percentage ? `${Number(v.amount)}%` : money(v.amount)}</strong></div>`)}</div>`
          : html`<div class="empty"><h3>No active vouchers.</h3><p>Issue one to reward a customer.</p></div>`}`);
      $('#issue', view).onclick = () => voucherForm(d.customers, null, ctx);
    },
  },

  // 3.2.d Create admins, move Zone Admins (Super Admin only)
  admins: {
    title: 'Admins', superOnly: true,
    async render(view, _p, ctx) {
      const [admins, zones] = await Promise.all([load('/admin/admins'), load('/admin/zones')]);
      const zoneOptions = zones.map(z => ({ value: z.zone_id, label: z.zone_name }));
      mount(view, html`
        <div class="page-head"><div><h1>Admins</h1><p>Super Admins manage everything. Zone Admins manage the businesses and customers of one zone.</p></div>
          <button class="btn primary" id="create">${icon('plus')} Create an admin</button></div>
        <div class="table-wrap"><table class="data"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Zone</th><th></th></tr></thead>
          <tbody>${admins.map(a => html`<tr class="${a.admin_id === session.user.userId ? 'is-me' : ''}"><td><strong>${a.admin_name}</strong>${a.admin_id === session.user.userId ? html` <span class="badge info plain">You</span>` : ''}</td>
            <td>${a.username}</td><td>${a.role}</td><td>${a.zone_name ? plate(a.zone_name) : html`<span class="muted">All zones</span>`}</td>
            <td class="n">${a.role === 'Zone Admin' ? html`<button class="btn sm" data-move="${a.admin_id}" data-name="${a.admin_name}">${icon('map')} Move to a zone</button>` : ''}</td></tr>`)}</tbody></table></div>`);
      $('#create', view).onclick = () => {
        const specs = [
          { group: [
            { name: 'firstName', label: 'First name', required: true, max: 30, article: 'the' },
            { name: 'middleName', label: 'Middle name', max: 30 },
            { name: 'lastName', label: 'Last name', required: true, max: 30, article: 'the' },
          ] },
          { group: [
            { name: 'username', label: 'Username', required: true, max: 30, article: 'a' },
            { name: 'email', label: 'Email', type: 'email', required: true, article: 'an' },
          ] },
          { group: [
            { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'new-password', minLength: 6, article: 'a' },
            { name: 'phone', label: 'Phone', type: 'phone' },
            { name: 'dob', label: 'Date of birth', type: 'date', notFuture: true },
          ] },
          { group: [
            { name: 'role', label: 'Role', type: 'select', required: true, article: 'a', options: [{ value: 'Zone Admin', label: 'Zone Admin' }, { value: 'Super Admin', label: 'Super Admin' }] },
            { name: 'zoneId', label: 'Zone', type: 'select', numeric: true, looksRequired: true, options: zoneOptions,
              hint: 'Zone Admins only', check: (v, all) => all.role === 'Zone Admin' && !v ? 'Choose the zone this admin manages.' : '' },
          ] },
        ];
        const m = formModal({
          title: 'Create an admin', specs, wide: true, submitLabel: 'Create admin', values: { role: 'Zone Admin' },
          onSubmit: async (v, btn) => {
            if (v.role === 'Super Admin') v.zoneId = null;
            const r = await act('POST', '/admin/admins', v, btn); if (r.ok) ctx.reload(); return r.ok;
          },
        });
        const role = $('[name=role]', m.modal), zone = $('[data-field=zoneId]', m.modal);
        const sync = () => { zone.hidden = role.value !== 'Zone Admin'; };
        role.onchange = sync; sync();
      };
      $$('[data-move]', view).forEach(b => b.onclick = () => formModal({
        title: `Move ${b.dataset.name}`, submitLabel: 'Move admin',
        intro: 'They will manage the businesses and customers of the new zone.',
        specs: [{ name: 'zoneId', label: 'New zone', type: 'select', required: true, numeric: true, options: zoneOptions, article: 'a' }],
        onSubmit: async (v, btn) => { const r = await act('POST', `/admin/admins/${b.dataset.move}/zone`, v, btn); if (r.ok) ctx.reload(); return r.ok; },
      }));
    },
  },

  // 3.3.b Zones and fees
  zones: {
    title: 'Zones',
    async render(view, _p, ctx) {
      const zones = await load('/admin/zones');
      mount(view, html`
        <div class="page-head"><div><h1>Zones</h1><p>Each business and address belongs to one zone. Customers pay the zone's fee once per business in an order.</p></div>
          ${isSuper() ? html`<button class="btn primary" id="create">${icon('plus')} Add a zone</button>` : ''}</div>
        <div class="grid three">${zones.map(z => html`<div class="panel stack" style="--gap:.7rem">
          <div class="row between">${plate(z.zone_name, { size: '' })}</div>
          <div class="stat" style="border:0;padding:0"><span class="label">Delivery fee</span><span class="value">${money(z.delivery_fee)}</span></div>
          ${isSuper() ? html`<button class="btn sm" data-fee="${z.zone_id}" data-name="${z.zone_name}" data-value="${z.delivery_fee}">${icon('edit')} Change fee</button>` : ''}
        </div>`)}</div>
        ${isSuper() ? '' : html`<p class="muted" style="margin-top:1rem">Only a Super Admin can add zones or change fees.</p>`}`);
      $('#create', view) && ($('#create', view).onclick = () => formModal({
        title: 'Add a zone', submitLabel: 'Add zone',
        specs: [{ name: 'zoneName', label: 'Zone name', required: true, max: 50, article: 'the' },
          { name: 'deliveryFee', label: 'Delivery fee (EGP)', type: 'money', required: true, min: 0, article: 'the' }],
        onSubmit: async (v, btn) => { const r = await act('POST', '/admin/zones', v, btn); if (r.ok) ctx.reload(); return r.ok; },
      }));
      $$('[data-fee]', view).forEach(b => b.onclick = () => formModal({
        title: `Delivery fee in ${b.dataset.name}`, submitLabel: 'Save fee',
        intro: 'New orders use the new fee. Orders already placed keep theirs.',
        specs: [{ name: 'newFee', label: 'New fee (EGP)', type: 'money', required: true, min: 0, article: 'the' }],
        values: { newFee: b.dataset.value },
        onSubmit: async (v, btn) => { const r = await act('POST', `/admin/zones/${b.dataset.fee}/fee`, v, btn); if (r.ok) ctx.reload(); return r.ok; },
      }));
    },
  },

  // 3.3.c Which zone is strongest and which needs help?
  compare: {
    title: 'Zone comparison',
    async render(view) {
      mount(view, html`<div class="page-head"><div><h1>Which zone is strongest?</h1><p>Businesses, orders, delivery speed and commission, side by side for the period you choose.</p></div></div>
        <div id="range" style="margin-bottom:1.2rem"></div><div id="out"></div>`);
      const out = $('#out', view);
      rangePicker($('#range', view), async ({ from, to }) => {
        mount(out, html`<div class="skeleton" style="height:200px"></div>`);
        const d = await load(`/admin/insights/zones?from=${from}&to=${to}`);
        const byId = (list, id) => list.find(x => x.zone_id === id) || {};
        const rows = d.zones.map(z => {
          const b = byId(d.businesses, z.zone_id), del = byId(d.delivery, z.zone_id), o = byId(d.orders, z.zone_id);
          return {
            name: z.zone_name, businesses: b.business_count || 0, orders: o.number_of_orders || 0,
            avgOrder: o.avg_order_total != null ? Number(o.avg_order_total) : null, commission: Number(o.platform_commission || 0),
            deliveries: del.delivery_count || 0, speed: del.avg_tracking_time != null ? Number(del.avg_tracking_time) : null,
          };
        });
        // Rank each zone on each measure (faster delivery is better), then add the ranks up.
        const measures = [['businesses', 1], ['orders', 1], ['commission', 1], ['speed', -1]];
        rows.forEach(r => { r.score = 0; });
        measures.forEach(([k, dir]) => {
          const vals = rows.filter(r => r[k] != null).sort((a, b) => dir * (b[k] - a[k]));
          vals.forEach((r, i) => { r.score += rows.length - i; });
        });
        const ranked = [...rows].sort((a, b) => b.score - a.score);
        const best = ranked[0], worst = ranked[ranked.length - 1];
        const ext = (k, dir) => {
          const vals = rows.map(r => r[k]).filter(v => v != null);
          if (!vals.length) return {};
          return { best: dir > 0 ? Math.max(...vals) : Math.min(...vals), worst: dir > 0 ? Math.min(...vals) : Math.max(...vals) };
        };
        const e = { businesses: ext('businesses', 1), orders: ext('orders', 1), commission: ext('commission', 1), speed: ext('speed', -1) };
        const cls = (k, v) => v == null ? '' : v === e[k].best ? 'best' : v === e[k].worst && e[k].best !== e[k].worst ? 'worst' : '';
        const why = r => {
          const parts = [];
          if (r.orders === e.orders.best) parts.push('most orders');
          if (r.commission === e.commission.best && r.commission > 0) parts.push('highest commission');
          if (r.speed != null && r.speed === e.speed.best) parts.push('fastest deliveries');
          if (r.businesses === e.businesses.best) parts.push('most active businesses');
          return parts;
        };
        const help = r => {
          const parts = [];
          if (!r.businesses) parts.push('no active businesses');
          if (!r.orders) parts.push('no orders in this period');
          if (r.speed != null && r.speed === e.speed.worst && e.speed.best !== e.speed.worst) parts.push('slowest deliveries');
          return parts.length ? parts : ['lowest overall score'];
        };
        mount(out, html`
          <div class="grid two">
            <div class="alert calm">${icon('star', 'ico')}<div><strong>Strongest: ${best.name}</strong><div>${why(best).join(', ') || 'best overall score'}.</div></div>${plate(best.name)}</div>
            <div class="alert warn">${icon('alert', 'ico')}<div><strong>Needs help: ${worst.name}</strong><div>${help(worst).join(', ')}.</div></div>${plate(worst.name)}</div>
          </div>
          <section class="panel" style="margin-top:1rem"><header><h2>Scoreboard</h2><p>▲ best and ▼ weakest in each column. Delivery speed and active businesses are all-time; orders and commission are for this period.</p></header>
            <div class="table-wrap"><table class="data scoreboard"><thead><tr><th>Zone</th><th class="n">Active businesses</th><th class="n">Orders</th><th class="n">Average order</th><th class="n">Commission (10%)</th><th class="n">Deliveries</th><th class="n">Average delivery</th></tr></thead>
            <tbody>${ranked.map(r => html`<tr><td>${plate(r.name)}</td>
              <td class="n ${cls('businesses', r.businesses)}">${r.businesses}</td>
              <td class="n ${cls('orders', r.orders)}">${r.orders}</td>
              <td class="n">${r.avgOrder != null ? money(r.avgOrder) : '–'}</td>
              <td class="n ${cls('commission', r.commission)}">${money(r.commission)}</td>
              <td class="n">${r.deliveries}</td>
              <td class="n ${cls('speed', r.speed)}">${r.speed != null ? `${Math.round(r.speed)} min` : '–'}</td></tr>`)}</tbody></table></div></section>
          <div class="grid two" style="margin-top:1rem">
            <section class="panel"><header><h2>Commission by zone</h2><p>${fmtDate(from)} to ${fmtDate(to)}</p></header>
              ${hbars(rows.map(r => ({ label: r.name, value: r.commission, display: money(r.commission), note: `${r.orders} orders` })))}</section>
            <section class="panel"><header><h2>Average delivery time</h2><p>Minutes from pick-up to door. Shorter is better.</p></header>
              ${hbars(rows.filter(r => r.speed != null).map(r => ({ label: r.name, value: r.speed, display: `${Math.round(r.speed)} min`, note: `${r.deliveries} deliveries`, series: 's2' })))}</section>
          </div>`);
        wireTips(out);
      }, 'year');
    },
  },

  // 3.3.d Where did the money of this day come from, and how much did the platform earn?
  revenue: {
    title: 'Daily revenue',
    async render(view, params, ctx) {
      const day = params[0] || isoDate(new Date());
      const d = await load(`/admin/insights/revenue?date=${day}`);
      const rows = d.rows;
      const sum = k => rows.reduce((s, r) => s + Number(r[k] || 0), 0);
      const gross = sum('gross_sales'), fees = sum('delivery_fees'), commission = sum('platform_commission'), parts = sum('number_of_suborders');
      const byType = ['Restaurant', 'Pharmacy'].map((t, i) => ({ label: t === 'Restaurant' ? 'Restaurants' : 'Pharmacies', value: rows.filter(r => r.business_type === t).reduce((s, r) => s + Number(r.gross_sales), 0), series: i ? 's2' : 's1' })).filter(x => x.value > 0);
      const top = [...rows].sort((a, b) => b.gross_sales - a.gross_sales)[0];
      const shift = n => { const x = new Date(day + 'T00:00:00'); x.setDate(x.getDate() + n); return isoDate(x); };
      mount(view, html`
        <div class="page-head"><div><h1>Where did the money come from?</h1><p>Sales, delivery fees and the platform's 10% commission for one day. Cancelled parts are left out.</p></div></div>
        <div class="row" style="margin-bottom:1.2rem">
          <button class="btn" id="prev">Previous day</button>
          <input class="input" type="date" id="day" value="${day}" style="width:auto" aria-label="Day">
          <button class="btn" id="next">Next day</button>
          ${d.days.length ? html`<span class="muted small" style="margin-left:.5rem">Days with orders:</span><div class="chips">${d.days.map(x => html`<button class="chip" data-day="${String(x.order_day).slice(0, 10)}" aria-pressed="${String(x.order_day).slice(0, 10) === day}">${fmtDate(x.order_day)}<span class="count">${x.orders}</span></button>`)}</div>` : ''}
        </div>
        ${!rows.length ? html`<div class="empty"><h3>No sales on ${fmtDate(day)}.</h3><p>Pick one of the days with orders above, or another date.</p></div>` : html`
        <div class="grid three">
          <div class="stat good"><span class="label">Platform earned</span><span class="value">${money(commission)}</span><span class="note">10% commission on ${money(gross)} of sales</span></div>
          <div class="stat"><span class="label">Sales</span><span class="value">${money(gross)}</span><span class="note">${parts} order part${parts === 1 ? '' : 's'}</span></div>
          <div class="stat"><span class="label">Delivery fees</span><span class="value">${money(fees)}</span><span class="note">Riders keep 80% of these</span></div>
        </div>
        <p style="margin:1.2rem 0;font-size:1.05rem">Most of the money came from <strong>${top.business_type === 'Restaurant' ? 'restaurants' : 'pharmacies'} in ${top.zone_name}</strong>, ${money(top.gross_sales)} or ${Math.round(top.gross_sales / gross * 100)}% of the day's sales.</p>
        <div class="grid two">
          <section class="panel"><header><h2>By business type</h2></header>${donut(byType, { sub: 'sales' })}</section>
          <section class="panel"><header><h2>By zone and type</h2></header>
            <div class="table-wrap"><table class="data"><thead><tr><th>Zone</th><th>Type</th><th class="n">Parts</th><th class="n">Sales</th><th class="n">Delivery</th><th class="n">Commission</th></tr></thead>
            <tbody>${rows.map(r => html`<tr><td>${plate(r.zone_name)}</td><td>${r.business_type}</td><td class="n">${r.number_of_suborders}</td><td class="n">${money(r.gross_sales)}</td><td class="n">${money(r.delivery_fees)}</td><td class="n"><strong>${money(r.platform_commission)}</strong></td></tr>`)}</tbody></table></div></section>
        </div>`}`);
      wireTips(view);
      $('#prev', view).onclick = () => ctx.go(`admin/revenue/${shift(-1)}`);
      $('#next', view).onclick = () => ctx.go(`admin/revenue/${shift(1)}`);
      $('#day', view).onchange = e => e.target.value && ctx.go(`admin/revenue/${e.target.value}`);
      $$('[data-day]', view).forEach(b => b.onclick = () => ctx.go(`admin/revenue/${b.dataset.day}`));
    },
  },

  // 3.3.e Who are the best riders, and who is falling behind?
  riders: {
    title: 'Riders',
    async render(view) {
      mount(view, html`<div class="page-head"><div><h1>Who are the best riders?</h1><p>Completed deliveries in the period you choose, and ratings over all time.</p></div></div>
        <div id="range" style="margin-bottom:1.2rem"></div><div id="out"></div>`);
      const out = $('#out', view);
      rangePicker($('#range', view), async ({ from, to }) => {
        mount(out, html`<div class="skeleton" style="height:200px"></div>`);
        const d = await load(`/admin/insights/riders?from=${from}&to=${to}`);
        const topIds = new Set(d.top.map(t => t.rider_id));
        const behind = d.all.filter(r => (r.avg_rating != null && Number(r.avg_rating) < 3.5) || (!topIds.has(r.rider_id)));
        const podium = [d.top[1], d.top[0], d.top[2]];
        mount(out, html`
          <div class="grid two">
            <section class="panel"><header><h2>Top riders</h2><p>${fmtDate(from)} to ${fmtDate(to)}</p></header>
              ${d.top.length ? html`<div class="podium">${podium.map((t, i) => t ? html`<div class="spot"><strong>${t.rider_name}</strong>
                  <span class="muted small">${t.completed_delivery_count} deliveries</span><div class="block">${t.rider_rank}</div></div>` : html`<div class="spot"></div>`)}</div>
                ${d.top.length > 3 ? html`<ol start="4" style="margin:1rem 0 0;padding-left:1.4rem">${d.top.slice(3).map(t => html`<li><strong>${t.rider_name}</strong>, ${t.completed_delivery_count} deliveries</li>`)}</ol>` : ''}`
                : html`<div class="empty"><p>No completed deliveries in this period.</p></div>`}</section>
            <section class="panel"><header><h2>Falling behind</h2><p>Not in the top riders for this period, or rated below 3.5</p></header>
              ${behind.length ? html`<div class="stack" style="--gap:.7rem">${behind.map(r => html`<div class="row between">
                  <div><strong>${r.rider_name}</strong> ${plate(r.zone_name)}</div>
                  <div class="row" style="gap:.4rem">
                    ${!topIds.has(r.rider_id) ? html`<span class="badge warn">No deliveries in period</span>` : ''}
                    ${r.avg_rating != null && Number(r.avg_rating) < 3.5 ? html`<span class="badge bad">Rated ${Number(r.avg_rating).toFixed(1)}</span>` : ''}
                  </div></div>`)}</div>`
                : html`<p class="muted">Everyone is doing well.</p>`}</section>
          </div>
          <section class="panel" style="margin-top:1rem"><header><h2>All riders</h2><p>All time</p></header>
            <div class="table-wrap"><table class="data"><thead><tr><th>Rider</th><th>Zone</th><th class="n">Completed deliveries</th><th>Rating</th></tr></thead>
            <tbody>${d.all.map(r => html`<tr><td><strong>${r.rider_name}</strong></td><td>${plate(r.zone_name)}</td><td class="n">${r.completed_deliveries}</td>
              <td>${r.avg_rating != null ? html`<span class="stars">${stars(r.avg_rating)}</span> ${Number(r.avg_rating).toFixed(2)}` : html`<span class="muted">Not rated yet</span>`}</td></tr>`)}</tbody></table></div></section>`);
      }, 'year');
    },
  },

  // 3.3.f What sells most, and which businesses do customers love or avoid?
  market: {
    title: 'Market',
    async render(view) {
      const d = await load('/admin/insights/market');
      const rated = d.ratings.filter(r => r.ratings_count > 0);
      const loved = rated.filter(r => Number(r.avg_rating) >= 4);
      const avoided = [...rated].filter(r => Number(r.avg_rating) < 4).sort((a, b) => a.avg_rating - b.avg_rating);
      const unrated = d.ratings.filter(r => !r.ratings_count);
      mount(view, html`
        <div class="page-head"><div><h1>What sells, and what customers think</h1><p>Top products by units sold across all orders, and each business's average rating.</p></div></div>
        <div class="grid two">
          <section class="panel"><header><h2>Top selling products</h2><p>Units sold, cancelled parts left out</p></header>
            ${hbars(d.products.map(p => ({ label: p.product_name, value: p.units_sold, display: `${p.units_sold} sold`, note: `${p.business_name}, ${money(p.total_revenue)} revenue`, series: p.business_type === 'Pharmacy' ? 's2' : '' })), { labelWidth: 170 })}
            <div class="legend" style="margin-top:.6rem"><span><i style="background:var(--s1)"></i>Restaurant</span><span><i style="background:var(--s2)"></i>Pharmacy</span></div></section>
          <section class="panel"><header><h2>Loved</h2><p>Rated 4 or more</p></header>
            ${loved.length ? html`<div class="stack" style="--gap:.7rem">${loved.map(r => html`<div class="row between"><strong>${r.business_name}</strong><span><span class="stars">${stars(r.avg_rating)}</span> ${Number(r.avg_rating).toFixed(2)} <span class="muted small">(${r.ratings_count})</span></span></div>`)}</div>` : html`<p class="muted">No business is rated 4 or more yet.</p>`}
            <h2 style="margin:1.4rem 0 .8rem">Avoided</h2>
            ${avoided.length ? html`<div class="stack" style="--gap:.7rem">${avoided.map(r => html`<div class="row between"><strong>${r.business_name}</strong><span><span class="badge bad">${Number(r.avg_rating).toFixed(2)}</span> <span class="muted small">(${r.ratings_count})</span></span></div>`)}</div>` : html`<p class="muted">No business is rated below 4.</p>`}
            ${unrated.length ? html`<p class="muted small" style="margin-top:1rem">Not rated yet: ${unrated.map(u => u.business_name).join(', ')}.</p>` : ''}
          </section>
        </div>`);
      wireTips(view);
    },
  },
};

function voucherForm(customers, customerId, ctx) {
  const active = customers.filter(c => c.account_status === 'Active');
  const specs = [
    { name: 'customerId', label: 'Customer', type: 'select', required: true, numeric: true, article: 'a',
      options: active.map(c => ({ value: c.customer_id, label: `${c.customer_name} (${c.username})` })) },
    { group: [
      { name: 'promoCode', label: 'Promo code', required: true, max: 30, placeholder: 'e.g. SUMMER10', article: 'a' },
      { name: 'kind', label: 'Discount type', type: 'select', required: true, article: 'a',
        options: [{ value: 'fixed', label: 'Fixed amount (EGP)' }, { value: 'percent', label: 'Percentage (%)' }] },
    ] },
    { group: [
      { name: 'amount', label: 'Amount', type: 'money', required: true, min: 0.01, article: 'the',
        check: (v, all) => all.kind === 'percent' && (Number(v) < 1 || Number(v) > 100) ? 'A percentage must be from 1 to 100.' : '' },
      { name: 'expiryDate', label: 'Expires on', type: 'date', required: true, notPast: true, article: 'the' },
    ] },
  ];
  formModal({
    title: 'Issue a voucher', specs, submitLabel: 'Issue voucher',
    values: { customerId, kind: 'fixed' },
    onSubmit: async (v, btn) => {
      const r = await act('POST', '/admin/vouchers', { customerId: v.customerId, promoCode: v.promoCode.toUpperCase(), isPercentage: v.kind === 'percent', amount: v.amount, expiryDate: v.expiryDate }, btn);
      if (r.ok) ctx.reload();
      return r.ok;
    },
  });
}

export default {
  nav, pages,
  onShell: ctx => refreshPending(ctx),
  commands: ctx => [
    { label: 'Issue a voucher', icon: 'ticket', where: 'Action', run: () => ctx.go('admin/vouchers') },
    { label: 'Suspended businesses', icon: 'ban', where: 'Filter', run: () => ctx.go('admin/businesses/Suspended/any') },
    { label: 'Pending businesses', icon: 'store', where: 'Filter', run: () => ctx.go('admin/businesses/Pending/any') },
  ],
};
