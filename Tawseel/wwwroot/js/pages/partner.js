// =====================================================================
// Partner component (3.4.a - 3.4.d)
// =====================================================================
import {
  html, raw, $, $$, mount, load, act, request, icon, plate, money, num, hhmm, fields, readForm, wireFields,
  formModal, openModal, confirmAction, hbars, starBars, rangePicker, wireTips, emojiFor, toast,
} from '../core.js';

const nav = [
  { page: 'home', label: 'My business', icon: 'store' },
  { page: 'products', label: 'My products', icon: 'box' },
  { page: 'performance', label: 'Performance', icon: 'chart' },
];

const LIFECYCLE = ['Pending', 'Active', 'Suspended'];
const STATUS_TEXT = {
  Pending: 'An admin is reviewing your business. You can prepare your products meanwhile; customers will see them once you are approved.',
  Active: 'Customers in your zone can find you and order now.',
  Suspended: 'Customers can’t see or order from you. Your products were switched off. Only a Super Admin can reinstate you.',
  Rejected: 'Your registration was not approved. Correct your details and register again.',
};

async function businessSpecs(existing) {
  const z = await request('GET', '/zones');
  const zones = z.ok ? z.data : [];
  const type = existing?.business_type || 'Restaurant';
  return [
    { group: [
      { name: 'name', label: 'Business name', required: true, max: 100, article: 'the' },
      { name: 'businessType', label: 'Type', type: 'select', required: true, article: 'a',
        options: [{ value: 'Restaurant', label: 'Restaurant' }, { value: 'Pharmacy', label: 'Pharmacy' }] },
    ] },
    { group: [
      { name: 'cuisineType', label: 'Cuisine', looksRequired: true, max: 50, placeholder: 'e.g. Egyptian', hidden: type !== 'Restaurant',
        check: (v, all) => all.businessType === 'Restaurant' && !v ? 'Enter the cuisine.' : '' },
      { name: 'foodCategory', label: 'Food category', looksRequired: true, max: 50, placeholder: 'e.g. Grills', hidden: type !== 'Restaurant',
        check: (v, all) => all.businessType === 'Restaurant' && !v ? 'Enter the food category.' : '' },
      { name: 'pharmacyType', label: 'Pharmacy type', looksRequired: true, max: 50, placeholder: 'e.g. Retail', hidden: type !== 'Pharmacy',
        check: (v, all) => all.businessType === 'Pharmacy' && !v ? 'Enter the pharmacy type.' : '' },
    ] },
    { name: 'description', label: 'Short description', type: 'textarea', max: 255 },
    { group: [
      { name: 'zoneId', label: 'Zone', type: 'select', required: true, numeric: true, article: 'a',
        options: zones.map(x => ({ value: x.zone_id, label: x.zone_name })) },
      { name: 'expectedDeliveryTime', label: 'Delivery time (minutes)', type: 'number', required: true, min: 1, max: 300, article: 'the',
        hint: 'From order to the customer’s door' },
    ] },
    { group: [
      { name: 'openingHour', label: 'Opens at', type: 'time', required: true, article: 'the' },
      { name: 'closingHour', label: 'Closes at', type: 'time', required: true, article: 'the', hint: 'Same as opening time means open all day' },
    ] },
    { group: [
      { name: 'phone', label: 'Business phone', type: 'phone' },
      { name: 'linkWebsite', label: 'Website', max: 255, placeholder: 'www.example.com' },
    ] },
  ];
}

function wireTypeSwitch(root) {
  const sel = root.querySelector('[name=businessType]');
  const sync = () => {
    const t = sel.value;
    ['cuisineType', 'foodCategory'].forEach(n => { root.querySelector(`[data-field=${n}]`).hidden = t !== 'Restaurant'; });
    root.querySelector('[data-field=pharmacyType]').hidden = t !== 'Pharmacy';
  };
  sel.addEventListener('change', sync);
  sync();
}

async function registerForm(host, existing, ctx) {
  const specs = await businessSpecs(existing);
  const values = existing ? {
    name: existing.business_name, businessType: existing.business_type, cuisineType: existing.cuisine_type,
    foodCategory: existing.food_category, pharmacyType: existing.pharmacy_type, description: existing.description,
    zoneId: existing.zone_id, expectedDeliveryTime: existing.expected_delivery_time,
    openingHour: existing.opening_hour, closingHour: existing.closing_hour, linkWebsite: existing.link_website,
  } : { businessType: 'Restaurant', openingHour: '10:00', closingHour: '23:00', expectedDeliveryTime: 30 };
  mount(host, html`<section class="panel"><header><div><h2>${existing ? 'Register your business again' : 'Register your business'}</h2>
      <p>${existing ? 'Your details are filled in. Fix what was wrong, then send it for review.' : 'An admin reviews it before customers can see it.'}</p></div></header>
    <form class="form" novalidate>${fields(specs, values)}
      <div class="row"><button class="btn primary lg" type="submit">Send for review</button></div></form></section>`);
  wireFields(host);
  wireTypeSwitch(host);
  $('form', host).onsubmit = async e => {
    e.preventDefault();
    const v = readForm(e.target, specs);
    if (!v) return;
    const r = await act('POST', '/partner/business', v, $('button[type=submit]', host));
    if (r.ok) ctx.reload();
  };
}

const pages = {
  // 3.4.b My business and where it stands
  home: {
    title: 'My business',
    async render(view, _params, ctx) {
      const d = await load('/partner/business');
      const b = d.business;
      if (!b) {
        mount(view, html`<div class="page-head"><div><h1>Welcome to Tawseel</h1><p>Tell us about your restaurant or pharmacy to get started.</p></div></div><div id="reg"></div>`);
        await registerForm($('#reg', view), null, ctx);
        return;
      }
      const lifecycle = b.status === 'Rejected'
        ? html`<span class="st">Pending</span><span class="sep"></span><span class="st on">Rejected</span><span class="sep"></span><span class="st">Register again</span>`
        : LIFECYCLE.map((s, i) => html`${i ? html`<span class="sep"></span>` : ''}<span class="st ${s === b.status ? 'on' : ''}">${s}</span>`);
      mount(view, html`
        <div class="page-head"><div><h1>${b.business_name}</h1><p>${b.description || ''}</p></div>
          ${b.status !== 'Rejected' ? html`<button class="btn" id="edit">${icon('edit')} Update hours, website or phone</button>` : ''}</div>

        <section class="status-pass ${b.status}">
          <div class="stack" style="--gap:.5rem"><span class="muted">Your business is</span><span class="big">${b.status}</span>
            <p style="max-width:60ch">${STATUS_TEXT[b.status]}</p>
            ${b.status === 'Suspended' ? html`<div class="alert" style="margin-top:.4rem">${icon('alert', 'ico')}<div><strong>Reason given by the admin</strong><div>${b.suspension_reason}</div></div><span></span></div>` : ''}
          </div>
          <div style="font-size:3.5rem" aria-hidden="true">${emojiFor(b.food_category, b.cuisine_type, b.pharmacy_type, b.business_type)}</div>
          <div class="lifecycle" aria-label="Business status steps">${lifecycle}</div>
        </section>

        ${b.status === 'Rejected' ? html`<div id="reg" style="margin-top:1.5rem"></div>` : html`
        <div class="grid two" style="margin-top:1.5rem">
          <section class="panel"><header><h2>Details customers see</h2></header>
            <dl class="stack" style="--gap:.7rem;margin:0">
              <div class="row between"><dt class="muted">Zone</dt><dd style="margin:0">${plate(b.zone_name)}</dd></div>
              <div class="row between"><dt class="muted">Type</dt><dd style="margin:0">${b.business_type === 'Pharmacy' ? `${b.pharmacy_type} pharmacy` : `${b.cuisine_type} restaurant, ${b.food_category}`}</dd></div>
              <div class="row between"><dt class="muted">Hours</dt><dd style="margin:0">${hhmm(b.opening_hour) === hhmm(b.closing_hour) ? 'Open all day' : `${hhmm(b.opening_hour)} to ${hhmm(b.closing_hour)}`}</dd></div>
              <div class="row between"><dt class="muted">Delivery time</dt><dd style="margin:0">${b.expected_delivery_time} min</dd></div>
              <div class="row between"><dt class="muted">Website</dt><dd style="margin:0">${b.link_website || html`<span class="muted">None</span>`}</dd></div>
            </dl></section>
          <section class="panel"><header><h2>Phone numbers</h2><button class="btn sm" id="addPhone">${icon('plus')} Add a phone</button></header>
            ${d.phones.length ? html`<ul class="stack" style="--gap:.4rem;padding-left:1.1rem;margin:0">${d.phones.map(p => html`<li class="num">${p.phone}</li>`)}</ul>` : html`<p class="muted">No phone numbers yet.</p>`}
          </section>
        </div>
        <div class="row" style="margin-top:1.5rem"><a class="btn blue" href="#/partner/products">${icon('box')} Manage products</a><a class="btn" href="#/partner/performance">${icon('chart')} See performance</a></div>`}
      `);
      if (b.status === 'Rejected') { await registerForm($('#reg', view), b, ctx); return; }
      const infoSpecs = [
        { group: [
          { name: 'openingHour', label: 'Opens at', type: 'time', required: true, article: 'the' },
          { name: 'closingHour', label: 'Closes at', type: 'time', required: true, article: 'the' },
        ] },
        { name: 'linkWebsite', label: 'Website', max: 255 },
        { name: 'phone', label: 'Add a phone number', type: 'phone', hint: 'Leave empty to keep your phones as they are' },
      ];
      const openInfo = () => formModal({
        title: 'Update your details', specs: infoSpecs, submitLabel: 'Save details',
        values: { openingHour: b.opening_hour, closingHour: b.closing_hour, linkWebsite: b.link_website },
        onSubmit: async (v, btn) => { const r = await act('POST', '/partner/business/info', v, btn); if (r.ok) ctx.reload(); return r.ok; },
      });
      $('#edit', view).onclick = openInfo;
      $('#addPhone', view).onclick = () => formModal({
        title: 'Add a phone number', submitLabel: 'Add phone',
        specs: [{ name: 'phone', label: 'Phone number', type: 'phone', required: true, article: 'the' }],
        onSubmit: async (v, btn) => { const r = await act('POST', '/partner/business/info', v, btn); if (r.ok) ctx.reload(); return r.ok; },
      });
    },
  },

  // 3.4.c Manage products
  products: {
    title: 'My products',
    async render(view, _p, ctx) {
      const [{ business: b }, d] = await Promise.all([load('/partner/business'), load('/partner/products')]);
      if (!b) { mount(view, html`<div class="page-head"><h1>My products</h1></div><div class="empty"><h3>Register your business first.</h3><a class="btn blue" href="#/partner/home">Register my business</a></div>`); return; }
      const suspended = b.status === 'Suspended';
      const listId = 'cats';
      const specs = [
        { name: 'name', label: 'Product name', required: true, max: 100, article: 'the' },
        { name: 'description', label: 'Description', type: 'textarea', max: 255 },
        { group: [
          { name: 'category', label: 'Category', required: true, max: 50, article: 'a', hint: 'Pick an existing one or type a new one' },
          { name: 'price', label: 'Price (EGP)', type: 'money', required: true, min: 0.01, article: 'the' },
        ] },
        { name: 'isAvailable', label: 'Customers can order it now', type: 'checkbox' },
      ];
      const productForm = p => {
        const m = formModal({
          title: p ? `Edit ${p.product_name}` : 'Add a product', specs, submitLabel: p ? 'Save product' : 'Add product',
          values: p ? { name: p.product_name, description: p.description, category: p.category, price: p.price, isAvailable: p.is_available } : { isAvailable: true },
          onSubmit: async (v, btn) => {
            if (p && p.discount_amount > v.price / 2) {
              toast({ ok: false, message: `This product has a ${money(p.discount_amount)} discount, so the price can't go below ${money(p.discount_amount * 2)}.`, fix: 'Lower or remove the discount first, or keep a higher price.' });
              return false;
            }
            const r = await act('POST', '/partner/products', { productId: p?.product_id ?? null, ...v }, btn);
            if (r.ok) ctx.reload();
            return r.ok;
          },
        });
        const cat = $('[name=category]', m.modal);
        cat.setAttribute('list', listId);
        cat.insertAdjacentHTML('afterend', String(html`<datalist id="${listId}">${d.categories.map(c => html`<option value="${c.category}">`)}</datalist>`));
      };
      const groups = {};
      d.products.forEach(p => (groups[p.category] ||= []).push(p));
      mount(view, html`
        <div class="page-head"><div><h1>My products</h1><p>${d.products.length} products, ${d.products.filter(p => p.is_available).length} on your menu now.</p></div>
          <button class="btn primary" id="add" ${suspended ? raw('disabled title="Your business is suspended"') : ''}>${icon('plus')} Add a product</button></div>
        ${suspended ? html`<div class="alert" style="margin-bottom:1.2rem">${icon('alert', 'ico')}<div><strong>Your business is suspended.</strong><div>Products can't be changed or switched on until a Super Admin reinstates you.</div></div><span></span></div>` : ''}
        ${!d.products.length ? html`<div class="empty"><h3>Your menu is empty.</h3><p>Add your first product so customers have something to order.</p></div>` : ''}
        ${Object.entries(groups).map(([cat, list]) => html`<section class="panel" style="margin-bottom:1rem"><header><h2>${cat}</h2><span class="muted">${list.length}</span></header>
          <div class="table-wrap"><table class="data"><thead><tr><th>On menu</th><th>Product</th><th class="n">Price</th><th class="n">Discount</th><th class="n">Customer pays</th><th></th></tr></thead>
          <tbody>${list.map(p => html`<tr>
            <td><button class="toggle" role="switch" aria-checked="${!!p.is_available}" data-toggle="${p.product_id}" aria-label="${p.product_name} on menu"></button></td>
            <td><strong>${p.product_name}</strong><div class="muted small">${p.description || ''}</div></td>
            <td class="n">${money(p.price)}</td>
            <td class="n">${p.discount_amount > 0 ? html`<span class="badge good plain">−${money(p.discount_amount)}</span>` : html`<span class="muted">None</span>`}</td>
            <td class="n"><strong>${money(p.final_price)}</strong></td>
            <td class="n nowrap"><button class="btn sm" data-discount="${p.product_id}">${icon('tag')} Discount</button>
              <button class="btn sm quiet" data-edit="${p.product_id}">${icon('edit')} Edit</button></td></tr>`)}</tbody></table></div></section>`)}
      `);
      const find = id => d.products.find(p => p.product_id === Number(id));
      $('#add', view).onclick = () => productForm(null);
      $$('[data-edit]', view).forEach(b2 => b2.onclick = () => productForm(find(b2.dataset.edit)));
      $$('[data-toggle]', view).forEach(t => t.onclick = async () => {
        const p = find(t.dataset.toggle);
        const r = await act('POST', `/partner/products/${p.product_id}/status`, { isAvailable: !p.is_available }, t);
        if (r.ok) ctx.reload();
      });
      $$('[data-discount]', view).forEach(b2 => b2.onclick = () => discountModal(find(b2.dataset.discount), ctx));
    },
  },

  // 3.4.d Which products bring my revenue, and what do customers think?
  performance: {
    title: 'Performance',
    async render(view) {
      mount(view, html`<div class="page-head"><div><h1>How your business is doing</h1><p>Revenue by product for the period you choose, and what customers say.</p></div></div>
        <div id="range" style="margin-bottom:1.2rem"></div><div id="out"></div>`);
      const out = $('#out', view);
      rangePicker($('#range', view), async ({ from, to }) => {
        mount(out, html`<div class="skeleton" style="height:160px"></div>`);
        const d = await load(`/partner/performance?from=${from}&to=${to}`);
        if (!d) { mount(out, html`<div class="empty"><h3>Register your business first.</h3><a class="btn blue" href="#/partner/home">Register my business</a></div>`); return; }
        const total = d.sales.reduce((s, x) => s + Number(x.revenue_per_product), 0);
        const units = d.sales.reduce((s, x) => s + Number(x.units_sold), 0);
        const top = d.sales[0];
        const f = d.feedback || {};
        mount(out, html`
          <div class="grid three">
            <div class="stat good"><span class="label">Revenue</span><span class="value">${money(total)}</span><span class="note">Items sold, not counting delivery</span></div>
            <div class="stat"><span class="label">Units sold</span><span class="value">${num(units)}</span><span class="note">Across ${d.sales.length} products</span></div>
            <div class="stat"><span class="label">Your best seller</span><span class="value" style="font-size:1.4rem">${top ? top.product_name : '–'}</span>
              <span class="note">${top ? `${Math.round(top.revenue_per_product / total * 100)}% of your revenue` : 'No sales in this period'}</span></div>
          </div>
          <div class="grid two" style="margin-top:1rem">
            <section class="panel"><header><h2>Revenue by product</h2><p>Highest first</p></header>
              ${hbars(d.sales.map(s => ({ label: s.product_name, value: s.revenue_per_product, display: money(s.revenue_per_product), note: `${s.units_sold} sold` })))}</section>
            <section class="panel"><header><h2>What customers think</h2><p>All reviews</p></header>
              <div class="row" style="gap:1.5rem;align-items:flex-start">
                <div class="stat" style="border:0;padding:0"><span class="value">${f.avg_rating != null ? Number(f.avg_rating).toFixed(2) : '–'}</span><span class="note">${f.number_of_feedbacks || 0} reviews</span></div>
                <div class="grow">${starBars(f)}</div></div></section>
          </div>`);
        wireTips(out);
      }, 'year');
    },
  },
};

function discountModal(p, ctx) {
  const max = Math.floor(p.price * 50) / 100;
  const pct = v => p.price ? Math.round(v / p.price * 100) : 0;
  openModal({
    title: `Discount on ${p.product_name}`,
    body: html`<p class="muted">Price ${money(p.price)}. A discount can be up to half the price (${money(max)}).</p>
      <div class="form" style="margin-top:1rem">
        <input type="range" min="0" max="${max}" step="0.5" value="${p.discount_amount}" aria-label="Discount amount">
        <div class="field"><label for="disc">Discount (EGP)</label><input id="disc" type="number" min="0" max="${max}" step="0.01" value="${p.discount_amount}"><span class="err" role="alert"></span></div>
        <div class="panel tight row between"><span>Customer pays</span><strong class="price" id="pays"></strong></div>
      </div>`,
    actions: [
      ...(p.discount_amount > 0 ? [{ label: 'Remove discount', kind: 'quiet', onClick: async (e, { close }) => {
        const r = await act('POST', `/partner/products/${p.product_id}/discount`, { discountAmount: 0 }, e.currentTarget);
        if (r.ok) { close(); ctx.reload(); }
      } }] : []),
      { label: 'Save discount', kind: 'blue', onClick: async (e, { close, modal }) => {
        const input = $('#disc', modal);
        const v = Number(input.value);
        const err = $('.err', modal);
        if (input.value === '' || !Number.isFinite(v) || v < 0 || v > max) { err.textContent = `Enter an amount from 0 to ${money(max)}.`; input.focus(); return; }
        err.textContent = '';
        const r = await act('POST', `/partner/products/${p.product_id}/discount`, { discountAmount: v }, e.currentTarget);
        if (r.ok) { close(); ctx.reload(); }
      } },
    ],
    onMount: ({ modal }) => {
      const range = $('input[type=range]', modal), input = $('#disc', modal), pays = $('#pays', modal);
      const sync = v => { pays.textContent = `${money(p.price - (Number(v) || 0))} (${pct(Number(v) || 0)}% off)`; };
      range.oninput = () => { input.value = range.value; sync(range.value); };
      input.oninput = () => { range.value = input.value; sync(input.value); };
      sync(p.discount_amount);
    },
  });
}

export default { nav, pages };
