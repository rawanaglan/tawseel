// =====================================================================
// Customer component (3.5 and 3.6)
// =====================================================================
import {
  html, raw, $, $$, mount, load, act, request, icon, plate, money, num, fmtDate, fmtDateTime, fmtTime,
  parseDate, ago, stars, emojiFor, coverColor, formModal, confirmAction, openModal, fields, readForm,
  wireFields, wireTips, toast, busy,
} from '../core.js';

const nav = [
  { page: 'home', label: 'Home', icon: 'home' },
  { page: 'explore', label: 'Explore', icon: 'search' },
  { page: 'cart', label: 'Cart', icon: 'cart', count: true },
  { page: 'orders', label: 'My orders', icon: 'receipt', count: true },
  { page: 'favorites', label: 'Favorites', icon: 'heart' },
  { page: 'addresses', label: 'My addresses', icon: 'pin' },
  { page: 'cards', label: 'My cards', icon: 'card' },
];

// ------------------------------------------------------------------ shared bits
async function refreshCounts(ctx) {
  const r = await request('GET', '/customer/home');
  if (!r.ok) return;
  ctx.setCount('cart', r.data.cartCount || 0);
  ctx.setCount('orders', r.data.orders.filter(o => o.status === 'Placed' || o.status === 'In Progress').length);
}

function businessCard(b) {
  const type = b.business_type;
  const emoji = emojiFor(b.food_category, b.cuisine_type, b.pharmacy_type, type, b.business_name);
  return html`<a class="business-card" href="#/customer/business/${b.business_id}">
    <div class="cover" style="background:${coverColor(b.business_id)}">
      <span aria-hidden="true">${emoji}</span>
      ${plate(b.zone_name)}
      <span class="open">${b.is_open_now ? html`<span class="badge good live">Open now</span>` : html`<span class="badge bad">Closed</span>`}</span>
    </div>
    <div class="info">
      <h3>${b.business_name}</h3>
      <div class="meta">
        <span>${type === 'Pharmacy' ? `${b.pharmacy_type || ''} pharmacy` : [b.cuisine_type, b.food_category].filter(Boolean).join(', ')}</span>
      </div>
      <div class="meta">
        ${b.avg_rating != null ? html`<span><span class="stars">★</span> ${Number(b.avg_rating).toFixed(1)} (${b.ratings_count})</span>` : html`<span>No ratings yet</span>`}
        ${b.expected_delivery_time ? html`<span>${icon('clock')} ${b.expected_delivery_time} min</span>` : ''}
        ${b.same_zone === 0 ? html`<span class="badge warn">Other zone</span>` : ''}
      </div>
    </div>
  </a>`;
}

const finalPrice = p => Number(p.final_price ?? (p.price - (p.discount_amount || 0)));

function noAddress() {
  return html`<div class="empty"><h3>Where should we deliver?</h3>
    <p>Add your address first. Businesses, carts and delivery fees all follow your active address.</p>
    <a class="btn blue" href="#/customer/addresses">${icon('pin')} Add an address</a></div>`;
}

async function addToCart(productId, quantity, notes, button, ctx) {
  const r = await act('POST', '/customer/cart/items', { productId, quantity, notes }, button);
  if (r.ok) refreshCounts(ctx);
  return r.ok;
}

async function toggleFavorite(itemId, itemType, button) {
  const r = await act('POST', '/customer/favorites', { itemId, itemType }, button);
  if (r.ok && button) button.setAttribute('aria-pressed', String(r.data.favorite));
  return r;
}

// ------------------------------------------------------------------ ETA prediction (3.6.c)
/**
 * Predicts when a part of an order arrives, from data the database already has:
 * the business's expected delivery time, and the real average ride time in the zone
 * (ZoneDeliveryPerformance: time from pick-up to delivery of delivered orders).
 */
function predictArrival(part, order, zonePerf) {
  const promise = Number(part.expected_delivery_time) || 40;
  const zoneRide = zonePerf?.avg_tracking_time != null ? Math.round(Number(zonePerf.avg_tracking_time)) : null;
  const ride = zoneRide ?? Math.round(promise / 2);
  const prep = Math.max(promise - ride, 5);
  let at, basis;
  if (part.status === 'Picked Up' && part.picked_up_at) {
    at = new Date(parseDate(part.picked_up_at).getTime() + ride * 60000);
    basis = `Picked up at ${fmtTime(part.picked_up_at)}. Rides in ${order.zone_name} take ${ride} min on average${zoneRide != null ? ` across ${zonePerf.delivery_count} deliveries` : ''}.`;
  } else {
    const start = parseDate(part.assigned_at || order.order_date);
    at = new Date(start.getTime() + (prep + ride) * 60000);
    basis = `${part.business_name} needs about ${prep} min to get it ready (its ${promise}-min promise minus the ride), then the ride takes ${ride} min${zoneRide != null ? `, the real average in ${order.zone_name}` : ''}.`;
  }
  const late = Date.now() > at.getTime();
  return { at, basis, late, minutesLeft: Math.round((at.getTime() - Date.now()) / 60000) };
}

function journey(part, orderDate) {
  const steps = [
    ['Placed', orderDate], ['Rider assigned', part.assigned_at], ['Picked up', part.picked_up_at], ['Delivered', part.delivered_at],
  ];
  const order = { 'Placed': 0, 'Assigned': 1, 'Picked Up': 2, 'Delivered': 3 };
  if (part.status === 'Cancelled') {
    return html`<div class="journey" aria-label="Cancelled">
      <div class="step done"><span class="dot"></span>Placed<time>${fmtTime(orderDate)}</time></div>
      <div class="step cancel"><span class="dot"></span>Cancelled</div><div class="step"></div><div class="step"></div></div>`;
  }
  const at = order[part.status] ?? 0;
  return html`<ol class="journey" style="list-style:none;padding:0" aria-label="Progress: ${part.status}">
    ${steps.map(([label, t], i) => html`<li class="step ${i < at || (i === at && at === 3) ? 'done' : i === at ? 'now' : ''}">
      <span class="dot"></span>${label}<time>${t ? fmtTime(t) : ''}</time></li>`)}
  </ol>`;
}

// ------------------------------------------------------------------ pages
const pages = {
  // 3.5.a Home: name, active address, wallet
  home: {
    title: 'Home',
    async render(view, _p, ctx) {
      const d = await load('/customer/home');
      const p = d.profile;
      ctx.setCount('cart', d.cartCount || 0);
      const live = d.orders.filter(o => o.status === 'Placed' || o.status === 'In Progress');
      ctx.setCount('orders', live.length);
      const hour = new Date().getHours();
      const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
      mount(view, html`
        <div class="page-head"><div><h1>${hello}, ${p.customer_name.split(' ')[0]}.</h1>
          <p>${p.active_address ? 'Here is what is happening around your address.' : 'Add an address to start ordering.'}</p></div>
          <a class="btn primary lg" href="#/customer/explore">${icon('search')} Find something to order</a></div>

        <div class="grid three">
          <div class="stat"><span class="label">Delivering to</span>
            ${p.active_address
              ? html`<div class="row" style="gap:.6rem;margin-top:.3rem">${plate(p.active_zone)}<strong>${p.active_address}</strong></div>
                     <a class="small" href="#/customer/addresses">Change address</a>`
              : html`<a class="btn blue sm" href="#/customer/addresses" style="justify-self:start;margin-top:.3rem">Add an address</a>`}
          </div>
          <div class="stat"><span class="label">Wallet balance</span><span class="value">${money(p.wallet_balance)}</span>
            <span class="note">Refunds land here. Pay with it at checkout.</span></div>
          <div class="stat"><span class="label">Cart</span><span class="value">${d.cartCount}<small>items</small></span>
            <a class="small" href="#/customer/cart">${d.cartCount ? 'Review and check out' : 'Your cart is empty'}</a></div>
        </div>

        ${live.length ? html`<section class="panel" style="margin-top:1.5rem"><header><h2>On the way</h2><a href="#/customer/orders">See all orders</a></header>
          <div class="stack">${live.map(o => html`<div class="row between"><div><strong>Order #${o.order_id}</strong>
            <span class="muted"> ${o.number_of_suborders} part${o.number_of_suborders > 1 ? 's' : ''}, placed ${ago(o.order_date)}</span></div>
            <span class="badge info live">${o.status}</span></div>`)}</div></section>` : ''}

        <section style="margin-top:1.8rem">
          <div class="row between" style="margin-bottom:.8rem"><h2>Picked for you</h2><span class="muted small">From the categories you order most, in your zone</span></div>
          ${d.recommended.length ? html`<div class="grid cards">${d.recommended.map(r => html`
            <div class="product">
              <div><h3>${r.product_name}</h3><div class="desc">${r.business_name}, ${r.category}</div></div>
              <span class="price">${money(r.final_price)}</span>
              <div class="actions"><button class="btn sm blue" data-add="${r.product_id}">${icon('plus')} Add to cart</button></div>
            </div>`)}</div>`
          : html`<div class="empty"><p>Order a few times and we'll suggest new things from the categories you like.</p></div>`}
        </section>

        ${d.favorites.length ? html`<section style="margin-top:1.8rem"><h2 style="margin-bottom:.8rem">Your favorite places</h2>
          <div class="chips">${d.favorites.map(f => html`<a class="chip" href="#/customer/business/${f.business_id}">♥ ${f.business_name}</a>`)}</div></section>` : ''}
      `);
      $$('[data-add]', view).forEach(b => b.onclick = () => addToCart(+b.dataset.add, 1, null, b, ctx));
    },
  },

  // 3.6.a Search by name, browse by category
  explore: {
    title: 'Explore',
    async render(view, params) {
      const d = await load('/customer/explore');
      if (!d.profile.active_address_id) { mount(view, html`<div class="page-head"><h1>Explore</h1></div>${noAddress()}`); return; }
      let category = decodeURIComponent(params[0] || '') || null;
      mount(view, html`
        <div class="page-head"><div><h1>What do you need?</h1>
          <p>Delivering to ${d.profile.active_address} in ${d.profile.active_zone}.</p></div></div>
        <form class="row" id="searchForm" role="search" style="margin-bottom:1rem">
          <input class="input grow" name="q" placeholder="Search a business, e.g. Pizza, Koshary, Pharmacy" aria-label="Search businesses" style="min-height:50px;font-size:1.05rem;max-width:640px">
          <button class="btn blue lg">${icon('search')} Search</button>
        </form>
        <div class="chips" id="cats" aria-label="Browse by category">
          ${d.categories.map(c => html`<button class="chip" data-cat="${c.category}" aria-pressed="${c.category === category}">${emojiFor(c.category)} ${c.category}<span class="count">${c.orderable_products}</span></button>`)}
        </div>
        <section id="results" style="margin-top:1.5rem"></section>`);

      const results = $('#results', view);
      const show = (title, list, note) => mount(results, html`<div class="row between" style="margin-bottom:.8rem"><h2>${title}</h2><span class="muted small">${note}</span></div>
        ${list.length ? html`<div class="grid cards">${list.map(b => businessCard(b))}</div>`
          : html`<div class="empty"><h3>Nothing found.</h3><p>Try a shorter word, or pick a category above.</p></div>`}`);

      const browse = async cat => {
        category = cat;
        $$('#cats .chip', view).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.cat === cat)));
        mount(results, html`<div class="grid cards">${[1, 2, 3].map(() => html`<div class="skeleton" style="height:200px"></div>`)}</div>`);
        const list = await load('/customer/browse?category=' + encodeURIComponent(cat));
        show(`${cat}`, list, 'Your zone first, then the fastest zones');
      };
      $$('#cats .chip', view).forEach(c => c.onclick = () => browse(c.dataset.cat));
      $('#searchForm', view).onsubmit = async e => {
        e.preventDefault();
        const q = e.target.q.value.trim();
        if (!q) { toast({ ok: false, message: 'Type what you are looking for.', fix: 'Enter part of a business name, like "pizza".' }); return; }
        $$('#cats .chip', view).forEach(c => c.setAttribute('aria-pressed', 'false'));
        const list = await load('/customer/search?q=' + encodeURIComponent(q));
        show(`Results for "${q}"`, list, 'Exact names first, then names that start with it');
      };
      if (category) browse(category); else if (d.categories[0]) browse(d.categories[0].category);
    },
  },

  // 3.6.a Business page with details, open now, rating, available products
  business: {
    title: 'Business',
    async render(view, params, ctx) {
      const id = Number(params[0]);
      const d = await load('/customer/businesses/' + id);
      const b = d.details, card = d.card || {};
      const inCart = Object.fromEntries(d.inCart.map(i => [i.product_id, i.quantity]));
      const favs = new Set(d.favoriteProducts.map(Number));
      const otherZone = d.profile.active_zone_id != null && card.zone_id !== d.profile.active_zone_id;
      const groups = {};
      d.products.forEach(p => (groups[p.category] ||= []).push(p));
      mount(view, html`
        <div class="panel" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
          <div style="background:${coverColor(id)};padding:1.6rem 1.5rem;display:flex;gap:1.2rem;align-items:center;flex-wrap:wrap">
            <span style="font-size:3.4rem" aria-hidden="true">${emojiFor(card.food_category, card.cuisine_type, card.pharmacy_type, card.business_type)}</span>
            <div class="grow"><h1>${b.business_name}</h1><p class="muted">${b.description || ''}</p></div>
            <button class="heart" id="favBiz" aria-pressed="${d.isFavorite}" aria-label="Favorite business" title="Add to favorites">${icon('heart')}</button>
          </div>
          <div class="row" style="padding:1rem 1.5rem;gap:1.2rem">
            ${plate(b.zone_name)}
            ${b.is_open_now ? html`<span class="badge good live">Open now</span>` : html`<span class="badge bad">Closed now</span>`}
            <span class="muted">Hours ${String(b.opening_hour).slice(0, 5)} to ${String(b.closing_hour).slice(0, 5)}${String(b.opening_hour) === String(b.closing_hour) ? ' (open all day)' : ''}</span>
            <span>${icon('clock')} About ${b.expected_delivery_time} min</span>
            <span>${d.rating?.avg_rating != null ? html`<span class="stars" aria-hidden="true">${stars(d.rating.avg_rating)}</span> ${Number(d.rating.avg_rating).toFixed(1)} from ${d.rating.ratings_count} rating${d.rating.ratings_count == 1 ? '' : 's'}` : 'No ratings yet'}</span>
            ${b.status !== 'Active' ? html`<span class="badge bad">${b.status}</span>` : ''}
          </div>
        </div>
        ${otherZone ? html`<div class="alert warn" style="margin-bottom:1.2rem">${icon('alert', 'ico')}<div><strong>${b.business_name} is in ${b.zone_name}, but your active address is in ${d.profile.active_zone}.</strong><div>Switch to an address in ${b.zone_name} to order from here.</div></div><a class="btn" href="#/customer/addresses">Change address</a></div>` : ''}
        ${!d.products.length ? html`<div class="empty"><h3>Nothing to order here right now.</h3><p>This business has no available products at the moment.</p></div>` : ''}
        ${Object.entries(groups).map(([cat, list]) => html`<section style="margin-bottom:1.6rem"><h2 style="margin-bottom:.8rem">${cat}</h2>
          <div class="grid two">${list.map(p => html`<article class="product" data-product="${p.product_id}">
            <div><h3>${p.product_name}</h3><div class="desc">${p.description || ''}</div></div>
            <div style="text-align:right"><div class="price">${p.discount_amount > 0 ? html`<s>${money(p.price)}</s>` : ''}${money(p.final_price)}</div>
              ${p.discount_amount > 0 ? html`<span class="badge good plain">Save ${money(p.discount_amount)}</span>` : ''}</div>
            <div class="actions">
              <div class="qty" role="group" aria-label="Quantity"><button data-minus aria-label="Less">−</button><output>1</output><button data-plus aria-label="More">+</button></div>
              <input class="input" data-notes placeholder="Note, e.g. no onions" maxlength="255" style="flex:1;min-width:120px;min-height:36px" aria-label="Note for ${p.product_name}">
              <button class="btn sm primary" data-add ${otherZone || !b.is_open_now ? raw('title="Not available to your address right now"') : ''}>${icon('plus')} Add</button>
              <button class="heart" data-fav aria-pressed="${favs.has(p.product_id)}" aria-label="Favorite ${p.product_name}">${icon('heart')}</button>
              ${inCart[p.product_id] ? html`<span class="badge info plain">${inCart[p.product_id]} in cart</span>` : ''}
            </div></article>`)}</div></section>`)}
      `);
      wireTips(view);
      $('#favBiz', view).onclick = e => toggleFavorite(id, 'Business', e.currentTarget);
      $$('[data-product]', view).forEach(el => {
        const pid = Number(el.dataset.product);
        const out = $('output', el);
        let q = 1;
        const max = 10 - (inCart[pid] || 0);
        $('[data-minus]', el).onclick = () => { q = Math.max(1, q - 1); out.textContent = q; };
        $('[data-plus]', el).onclick = () => {
          if (q >= max) { toast({ ok: false, message: 'You can order at most 10 of one product.', fix: max <= 0 ? 'You already have 10 in your cart.' : `You can add ${max} more.` }); return; }
          q++; out.textContent = q;
        };
        $('[data-fav]', el).onclick = e => toggleFavorite(pid, 'Product', e.currentTarget);
        $('[data-add]', el).onclick = async e => {
          if (await addToCart(pid, q, $('[data-notes]', el).value.trim() || null, e.currentTarget, ctx)) ctx.reload();
        };
      });
      document.title = `${b.business_name} · Tawseel`;
    },
  },

  // 3.5.d Cart
  cart: {
    title: 'Cart',
    async render(view, _p, ctx) {
      const d = await load('/customer/cart');
      const p = d.profile;
      if (!p.active_address_id) { mount(view, html`<div class="page-head"><h1>Your cart</h1></div>${noAddress()}`); return; }
      const groups = {};
      d.items.forEach(i => (groups[i.business_name] ||= []).push(i));
      const total = d.items.reduce((s, i) => s + Number(i.line_total), 0);
      ctx.setCount('cart', d.items.reduce((s, i) => s + i.quantity, 0));
      mount(view, html`
        <div class="page-head"><div><h1>Your cart</h1>
          <p>This cart belongs to your active address, ${p.active_address}. Changing your active address switches carts.</p></div>
          ${d.items.length ? html`<a class="btn primary lg" href="#/customer/checkout">Review total and check out</a>` : ''}</div>
        ${d.cartId == null ? html`<div class="empty"><h3>You don't have a cart for this address yet.</h3>
            <p>Start one now, or just add a product from any business in ${p.active_zone} and we'll open it for you.</p>
            <div class="row"><button class="btn blue" id="startCart">${icon('cart')} Start a cart</button><a class="btn" href="#/customer/explore">Explore businesses</a></div></div>`
        : !d.items.length ? html`<div class="empty"><h3>Your cart is empty.</h3><p>Add products from businesses in ${p.active_zone}.</p><a class="btn blue" href="#/customer/explore">Explore businesses</a></div>`
        : html`<div class="stack">${Object.entries(groups).map(([biz, items]) => html`<section class="panel">
            <header><h2>${biz}</h2><a href="#/customer/business/${items[0].business_id}">Add more from here</a></header>
            <div class="table-wrap"><table class="data"><thead><tr><th>Product</th><th>Note</th><th class="n">Qty</th><th class="n">Price</th><th class="n">Total</th><th></th></tr></thead>
            <tbody>${items.map(i => html`<tr>
              <td><strong>${i.product_name}</strong>${i.is_available ? '' : html` <span class="badge bad">No longer available</span>`}</td>
              <td class="muted">${i.notes || ''}</td><td class="n">${i.quantity}</td><td class="n">${money(i.unit_price)}</td><td class="n"><strong>${money(i.line_total)}</strong></td>
              <td class="n"><button class="btn sm quiet" data-remove="${i.product_id}" data-name="${i.product_name}">${icon('trash')} Remove</button></td></tr>`)}</tbody></table></div>
          </section>`)}
          <div class="row between panel tight"><span>Items total, before delivery and vouchers</span><strong class="price">${money(total)}</strong></div></div>`}
      `);
      $('#startCart', view) && ($('#startCart', view).onclick = async e => { if ((await act('POST', '/customer/cart', undefined, e.currentTarget)).ok) ctx.reload(); });
      $$('[data-remove]', view).forEach(b => b.onclick = async () => {
        if ((await act('DELETE', '/customer/cart/items/' + b.dataset.remove, undefined, b)).ok) { ctx.reload(); }
      });
    },
  },

  // 3.5.e Checkout: what exactly will I pay, and why?
  checkout: {
    title: 'Checkout',
    async render(view, _p, ctx) {
      const d = await load('/customer/checkout');
      if (!d.items.length) {
        mount(view, html`<div class="page-head"><h1>Checkout</h1></div><div class="empty"><h3>Your cart is empty.</h3><p>Add products before checking out.</p><a class="btn blue" href="#/customer/explore">Explore businesses</a></div>`);
        return;
      }
      const fee = Number(d.zone?.delivery_fee || 0);
      const byBiz = {};
      d.items.forEach(i => (byBiz[i.business_id] ||= { name: i.business_name, items: [] }).items.push(i));
      const bizCount = Object.keys(byBiz).length;
      const todayIso = new Date().toISOString().slice(0, 10);
      const usableCards = d.cards.filter(c => String(c.expiration_date).slice(0, 10) >= todayIso);
      const problems = [];
      d.items.filter(i => !i.is_available).forEach(i => problems.push(`${i.product_name} is no longer available. Remove it from your cart.`));
      d.businesses.forEach(b => {
        if (b.status !== 'Active') problems.push(`${b.business_name} isn't taking orders. Remove its products.`);
        else if (!b.is_open_now) problems.push(`${b.business_name} is closed now (opens ${String(b.opening_hour).slice(0, 5)}).`);
        if (b.zone_id !== d.profile.active_zone_id) problems.push(`${b.business_name} is in ${b.zone_name}, not your zone. Remove its products or change address.`);
      });

      const state = { voucher: null, method: d.profile.wallet_balance > 0 ? 'Wallet' : 'Cash', card: usableCards[0]?.card_id ?? null };
      const voucherFor = id => d.vouchers.find(v => v.voucher_id === id);
      const totals = () => {
        const discount = state.voucher ? Number(voucherFor(state.voucher).discount) : 0;
        const fees = fee * bizCount;
        return { discount, fees, total: Number(d.subtotal) + fees - discount };
      };

      mount(view, html`
        <div class="page-head"><div><h1>Check out</h1><p>See exactly how your total is built before you place the order.</p></div></div>
        ${problems.length ? html`<div class="alert" style="margin-bottom:1.2rem">${icon('alert', 'ico')}<div><strong>Fix these before you can place the order</strong><ul style="margin:.3rem 0 0;padding-left:1.1rem">${problems.map(p => html`<li>${p}</li>`)}</ul></div><a class="btn" href="#/customer/cart">Edit cart</a></div>` : ''}
        <div class="grid" style="grid-template-columns:minmax(0,1.1fr) minmax(300px,.9fr);align-items:start" id="co">
          <div class="stack" style="--gap:1.2rem">
            <section class="panel"><header><h2>Deliver to</h2><a href="#/customer/addresses">Change</a></header>
              <div class="row">${plate(d.profile.active_zone)}<strong>${d.profile.active_address}</strong></div></section>

            <section class="panel"><header><h2>Pay with</h2><p>Wallet balance ${money(d.profile.wallet_balance)}</p></header>
              <div class="pay-options" role="group" aria-label="Payment method">
                ${[['Cash', 'Pay the rider'], ['Card', usableCards.length ? `${usableCards.length} saved` : 'No valid card saved'], ['Wallet', money(d.profile.wallet_balance)]]
                  .map(([m, sub]) => html`<button class="pay-option" data-method="${m}" aria-pressed="${state.method === m}"><strong>${m}</strong><span>${sub}</span></button>`)}
              </div>
              <div id="cardPick" style="margin-top:1rem"></div>
              <p class="small" id="walletNote" style="margin-top:.6rem"></p>
            </section>

            <section class="panel"><header><h2>Voucher</h2><p>Optional. We show what each one saves on this cart.</p></header>
              ${d.vouchers.length ? html`<div class="stack" style="--gap:.5rem">
                ${d.vouchers.map(v => html`<button class="voucher" data-voucher="${v.voucher_id}" aria-pressed="false">
                  ${icon('ticket')}<div class="grow"><code>${v.promo_code}</code><div class="small muted">${v.is_percentage ? `${Number(v.amount)}% off` : `${money(v.amount)} off`}, until ${fmtDate(v.expiry_date)}</div></div>
                  <strong>−${money(v.discount)}</strong></button>`)}
              </div>` : html`<p class="muted">You have no vouchers right now.</p>`}
            </section>
          </div>
          <div style="position:sticky;top:90px">
            <div class="receipt" id="receipt" aria-live="polite"></div>
            <button class="btn primary lg" id="place" style="width:100%;margin-top:1rem" ${problems.length ? raw('disabled') : ''}></button>
          </div>
        </div>`);
      if (innerWidth < 900) $('#co', view).style.gridTemplateColumns = '1fr';

      const drawCards = () => {
        const box = $('#cardPick', view);
        if (state.method !== 'Card') { box.innerHTML = ''; return; }
        if (!d.cards.length) { mount(box, html`<div class="empty"><p>You have no saved cards.</p><a class="btn sm blue" href="#/customer/cards">Add a card</a></div>`); return; }
        mount(box, html`<div class="field"><label for="cardSel">Card</label><select id="cardSel">
          ${d.cards.map(c => {
            const expired = String(c.expiration_date).slice(0, 10) < todayIso;
            return html`<option value="${c.card_id}" ${expired ? raw('disabled') : ''} ${c.card_id === state.card ? raw('selected') : ''}>•••• ${c.last_four_digits}, ${c.card_holder_name}${expired ? ' (expired)' : `, expires ${fmtDate(c.expiration_date)}`}</option>`;
          })}</select></div>`);
        $('#cardSel', box).onchange = e => { state.card = Number(e.target.value); };
      };

      const draw = () => {
        const t = totals();
        $$('.pay-option', view).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.method === state.method)));
        $$('.voucher', view).forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.voucher) === state.voucher)));
        $('#walletNote', view).textContent = state.method === 'Wallet' && Number(d.profile.wallet_balance) < t.total
          ? `Your wallet has ${money(d.profile.wallet_balance)}, which is less than ${money(t.total)}. Choose Cash or Card.` : '';
        const v = state.voucher ? voucherFor(state.voucher) : null;
        mount($('#receipt', view), html`
          <h2>Tawseel</h2><p class="sub">${new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <hr class="rule">
          ${Object.values(byBiz).map(g => html`
            <div class="line biz reveal"><span>${g.name}</span></div>
            ${g.items.map(i => html`<div class="line reveal"><span>${i.quantity} × ${i.product_name}</span><span>${money(i.line_total)}</span></div>`)}
            <div class="line fee reveal"><span>Delivery to ${d.zone?.zone_name}</span><span>${money(fee)}</span></div>`)}
          <hr class="rule">
          <div class="line"><span>Items</span><span>${money(d.subtotal)}</span></div>
          <div class="line"><span>Delivery, ${bizCount} × ${money(fee)}</span><span>${money(t.fees)}</span></div>
          ${v ? html`<div class="line disc reveal"><span>Voucher ${v.promo_code}</span><span>−${money(t.discount)}</span></div>` : ''}
          <hr class="rule">
          <div class="total"><span>Total</span><span>${money(t.total)}</span></div>
          <p class="why">Each business sends its own rider, so delivery is charged once per business (${bizCount}). ${v ? `The voucher applies to the items only, not to delivery.` : 'Add a voucher to lower the items total.'} Paying by ${state.method.toLowerCase()}.</p>`);
        $('#place', view).textContent = `Place order, ${money(t.total)}`;
        drawCards();
      };

      $$('.pay-option', view).forEach(b => b.onclick = () => { state.method = b.dataset.method; draw(); });
      $$('.voucher', view).forEach(b => b.onclick = () => { const id = Number(b.dataset.voucher); state.voucher = state.voucher === id ? null : id; draw(); });
      $('#place', view).onclick = async e => {
        if (state.method === 'Card' && !state.card) { toast({ ok: false, message: 'Choose a card to pay with.', fix: 'Pick a saved card, add one, or choose Cash or Wallet.' }); return; }
        const r = await act('POST', '/customer/checkout', { voucherId: state.voucher, paymentMethod: state.method, cardId: state.card }, e.currentTarget);
        if (r.ok) { refreshCounts(ctx); ctx.go('customer/orders'); }
      };
      draw();
    },
  },

  // 3.6.c-e My orders: where is it, when will it arrive, cancel, reorder, feedback
  orders: {
    title: 'My orders',
    async render(view, _p, ctx) {
      const d = await load('/customer/orders');
      const perf = Object.fromEntries(d.zones.map(z => [z.zone_name, z]));
      const live = d.orders.filter(o => o.status === 'Placed' || o.status === 'In Progress');
      ctx.setCount('orders', live.length);
      const card = o => {
        const cancellable = (o.status === 'Placed' || o.status === 'In Progress') && !o.parts.some(p => p.status === 'Picked Up' || p.status === 'Delivered');
        const statusBadge = { 'Placed': 'info live', 'In Progress': 'info live', 'Delivered': 'good', 'Cancelled': 'bad' }[o.status] || '';
        return html`<article class="panel order" id="order-${o.order_id}">
          <div class="order-head"><div><h3>Order #${o.order_id}</h3>
            <p class="muted small">${fmtDateTime(o.order_date)}, ${o.number_of_suborders} part${o.number_of_suborders > 1 ? 's' : ''}, paid by ${(o.payment_method || '').toLowerCase()}</p></div>
            <div class="row">${plate(o.zone_name)}<span class="badge ${statusBadge}">${o.status}</span></div></div>
          ${o.parts.map(p => {
            const arriving = p.status === 'Assigned' || p.status === 'Picked Up' || p.status === 'Placed';
            const e = arriving ? predictArrival(p, o, perf[o.zone_name]) : null;
            return html`<div class="part">
              <div class="row between"><strong>${p.business_name}</strong><span class="muted small">${money(p.total_price)} + ${money(p.delivery_fee)} delivery${p.rider_name ? `, rider ${p.rider_name}` : ''}</span></div>
              ${journey(p, o.order_date)}
              ${e ? html`<div class="eta ${e.late ? 'late' : ''}">${icon('clock')}<div>
                  <div class="clock">${e.late ? `Running late` : `${fmtTime(e.at)}`}</div>
                  <div class="small">${e.late ? `It was expected at ${fmtDateTime(e.at)}.` : `Arrives in about ${e.minutesLeft} min.`}</div>
                  <details><summary>How we estimate this</summary>${e.basis}</details></div></div>` : ''}
              ${p.status === 'Delivered' ? html`<div class="row">
                ${p.has_feedback ? html`<span class="badge good plain">You reviewed this</span>` : html`<button class="btn sm" data-feedback="${o.order_id}/${p.suborder_id}" data-name="${p.business_name}">${icon('star')} Review ${p.business_name}</button>`}
                ${p.rider_rating ? html`<span class="badge good plain">Rider rated ${p.rider_rating}/5</span>` : p.rider_name ? html`<button class="btn sm" data-rate="${o.order_id}/${p.suborder_id}" data-name="${p.rider_name}">${icon('bike')} Rate ${p.rider_name}</button>` : ''}
              </div>` : ''}
            </div>`;
          })}
          <div class="row between" style="border-top:1px solid var(--line);padding-top:.9rem">
            <div><span class="muted">Total </span><strong class="price">${money(o.total_amount)}</strong>
              ${o.discount_amount > 0 ? html` <span class="badge good plain">voucher −${money(o.discount_amount)}</span>` : ''}
              ${o.refunded_amount > 0 ? html` <span class="badge info plain">refunded ${money(o.refunded_amount)}</span>` : ''}</div>
            <div class="row">
              ${cancellable ? html`<button class="btn sm danger" data-cancel="${o.order_id}">Cancel order</button>` : ''}
              <button class="btn sm" data-reorder="${o.order_id}">${icon('repeat')} Order again</button>
            </div>
          </div>
        </article>`;
      };
      mount(view, html`
        <div class="page-head"><div><h1>My orders</h1><p>Each business in an order travels separately, so every part shows its own progress and arrival time.</p></div></div>
        ${!d.orders.length ? html`<div class="empty"><h3>No orders yet.</h3><p>Your orders and their progress will show here.</p><a class="btn blue" href="#/customer/explore">Find something to order</a></div>` : ''}
        ${live.length ? html`<h2 style="margin-bottom:.8rem">On the way</h2><div class="stack">${live.map(card)}</div>` : ''}
        ${d.orders.length > live.length ? html`<h2 style="margin:1.8rem 0 .8rem">Past orders</h2><div class="stack">${d.orders.filter(o => !live.includes(o)).map(card)}</div>` : ''}
      `);

      const byId = id => d.orders.find(o => o.order_id === Number(id));
      $$('[data-cancel]', view).forEach(b => b.onclick = async () => {
        const o = byId(b.dataset.cancel);
        const refund = Number(o.total_amount) - Number(o.refunded_amount || 0);
        const ok = await confirmAction({
          title: `Cancel order #${o.order_id}?`,
          intro: "This can't be undone.",
          consequences: [
            `All ${o.parts.filter(p => p.status !== 'Cancelled').length} part(s) of the order are cancelled and the riders are released.`,
            o.payment_method === 'Cash' ? 'You chose cash, so nothing was charged and nothing needs refunding.' : `${money(refund)} goes back to your Tawseel wallet right away.`,
            ...(o.discount_amount > 0 ? ['The voucher you used becomes usable again.'] : []),
          ],
          confirmLabel: o.payment_method === 'Cash' ? 'Cancel order' : `Cancel and refund ${money(refund)}`,
        });
        if (ok && (await act('POST', `/customer/orders/${o.order_id}/cancel`)).ok) ctx.reload();
      });
      $$('[data-reorder]', view).forEach(b => b.onclick = () => {
        const o = byId(b.dataset.reorder);
        const sameZone = d.addresses.filter(a => a.zone_name === o.zone_name);
        formModal({
          title: `Order #${o.order_id} again`,
          intro: `We copy the items that are still available into a new cart at the address you choose. The order came from ${o.zone_name}, so pick an address there. It becomes your active address.`,
          specs: [{ name: 'addressId', label: 'Deliver to', type: 'select', required: true, numeric: true, article: 'an', placeholder: sameZone.length ? 'Choose an address' : `You have no address in ${o.zone_name}`,
            options: d.addresses.map(a => ({ value: a.address_id, label: `${a.description}, ${a.zone_name}${a.zone_name === o.zone_name ? '' : ' (other zone)'}${a.is_active ? ', active' : ''}` })) }],
          values: { addressId: sameZone[0]?.address_id },
          submitLabel: 'Make the cart',
          onSubmit: async (v, btn) => {
            const r = await act('POST', `/customer/orders/${o.order_id}/reorder`, v, btn);
            if (r.ok) { refreshCounts(ctx); ctx.go('customer/cart'); }
            return r.ok;
          },
        });
      });
      $$('[data-feedback]', view).forEach(b => b.onclick = () => feedbackModal(b.dataset.feedback, b.dataset.name, ctx));
      $$('[data-rate]', view).forEach(b => b.onclick = () => rateRiderModal(b.dataset.rate, b.dataset.name, ctx));
    },
  },

  // 3.6.b Favorites and recommendations
  favorites: {
    title: 'Favorites',
    async render(view, _p, ctx) {
      const d = await load('/customer/favorites');
      mount(view, html`
        <div class="page-head"><div><h1>Favorites</h1><p>Tap the heart on any business or product to keep it here.</p></div></div>
        <section><h2 style="margin-bottom:.8rem">Places</h2>
          ${d.businesses.length ? html`<div class="grid cards">${d.businesses.map(b => businessCard(b))}</div>`
            : html`<div class="empty"><p>No favorite places yet. Open a business and tap the heart.</p></div>`}</section>
        <section style="margin-top:1.8rem"><h2 style="margin-bottom:.8rem">Products</h2>
          ${d.products.length ? html`<div class="grid cards">${d.products.map(p => html`<div class="product">
              <div><h3>${p.product_name}</h3><div class="desc">${p.business_name}</div></div>
              ${p.is_orderable ? html`<span class="badge good">Can order</span>` : html`<span class="badge bad">Unavailable</span>`}
              <div class="actions">
                ${p.is_orderable ? html`<button class="btn sm blue" data-add="${p.product_id}">${icon('plus')} Add to cart</button>` : ''}
                <button class="btn sm quiet" data-unfav="${p.product_id}">Remove from favorites</button></div></div>`)}</div>`
            : html`<div class="empty"><p>No favorite products yet.</p></div>`}</section>
        <section style="margin-top:1.8rem"><h2 style="margin-bottom:.3rem">Recommended for you</h2>
          <p class="muted" style="margin-bottom:.8rem">New products in your zone, from the categories you order most.</p>
          ${d.recommended.length ? html`<div class="grid cards">${d.recommended.map(r => html`<div class="product">
              <div><h3>${r.product_name}</h3><div class="desc">${r.business_name}, ${r.category}</div></div>
              <span class="price">${money(r.final_price)}</span>
              <div class="actions"><button class="btn sm blue" data-add="${r.product_id}">${icon('plus')} Add to cart</button>
                <button class="heart" data-favp="${r.product_id}" aria-pressed="false" aria-label="Favorite ${r.product_name}">${icon('heart')}</button></div></div>`)}</div>`
            : html`<div class="empty"><p>Order a few times and we'll recommend new things.</p></div>`}</section>`);
      $$('[data-add]', view).forEach(b => b.onclick = () => addToCart(+b.dataset.add, 1, null, b, ctx));
      $$('[data-unfav]', view).forEach(b => b.onclick = async () => { if ((await toggleFavorite(+b.dataset.unfav, 'Product', b)).ok) ctx.reload(); });
      $$('[data-favp]', view).forEach(b => b.onclick = () => toggleFavorite(+b.dataset.favp, 'Product', b));
    },
  },

  // 3.5.b Addresses
  addresses: {
    title: 'My addresses',
    async render(view, _p, ctx) {
      const d = await load('/customer/addresses');
      const zoneOptions = d.zones.map(z => ({ value: z.zone_id, label: `${z.zone_name} (delivery ${money(z.delivery_fee)})` }));
      const specs = [
        { name: 'description', label: 'Address', required: true, max: 150, placeholder: 'Street, building, apartment', article: 'the' },
        { name: 'zoneId', label: 'Zone', type: 'select', required: true, numeric: true, options: zoneOptions, article: 'a' },
      ];
      mount(view, html`
        <div class="page-head"><div><h1>My addresses</h1><p>Your active address decides which businesses you see, your cart, and the delivery fee.</p></div>
          <button class="btn primary" id="add">${icon('plus')} Add an address</button></div>
        ${!d.addresses.length ? html`<div class="empty"><h3>No addresses yet.</h3><p>Add one so we know where to deliver.</p></div>` : ''}
        <div class="grid three">${d.addresses.map(a => html`<div class="address-card ${a.is_active ? 'active' : ''}">
          <div class="row between">${plate(a.zone_name)}${a.is_active ? html`<span class="badge info">Active</span>` : ''}</div>
          <strong style="font-size:1.05rem">${a.description}</strong>
          <div class="row" style="gap:.4rem">
            ${a.is_active ? '' : html`<button class="btn sm blue" data-activate="${a.address_id}">Deliver here</button>`}
            <button class="btn sm" data-edit="${a.address_id}">${icon('edit')} Edit</button>
            <button class="btn sm quiet" data-delete="${a.address_id}">${icon('trash')} Delete</button>
          </div></div>`)}</div>`);
      $('#add', view).onclick = () => formModal({
        title: 'Add an address', specs, submitLabel: 'Add address', intro: 'It becomes your active address.',
        onSubmit: async (v, btn) => { const r = await act('POST', '/customer/addresses', v, btn); if (r.ok) ctx.reload(); return r.ok; },
      });
      const find = id => d.addresses.find(a => a.address_id === Number(id));
      $$('[data-activate]', view).forEach(b => b.onclick = async () => { if ((await act('POST', `/customer/addresses/${b.dataset.activate}/activate`, undefined, b)).ok) { ctx.reload(); refreshCounts(ctx); } });
      $$('[data-edit]', view).forEach(b => b.onclick = () => {
        const a = find(b.dataset.edit);
        formModal({
          title: 'Edit address', specs, values: { description: a.description, zoneId: a.zone_id }, submitLabel: 'Save address',
          onSubmit: async (v, btn) => { const r = await act('PUT', `/customer/addresses/${a.address_id}`, v, btn); if (r.ok) ctx.reload(); return r.ok; },
        });
      });
      $$('[data-delete]', view).forEach(b => b.onclick = async () => {
        const a = find(b.dataset.delete);
        const ok = await confirmAction({
          title: `Delete ${a.description}?`, intro: "This can't be undone.",
          consequences: [
            'The address is removed from your account.',
            ...(a.is_active ? ['It is your active address, so your oldest remaining address becomes active.'] : []),
            'Addresses used by a cart or an order are kept for your records and can’t be deleted.',
          ],
          confirmLabel: 'Delete address',
        });
        if (ok && (await act('DELETE', `/customer/addresses/${a.address_id}`)).ok) ctx.reload();
      });
    },
  },

  // 3.5.c Cards (only the last 4 digits are ever shown)
  cards: {
    title: 'My cards',
    async render(view, _p, ctx) {
      const cards = await load('/customer/cards');
      const todayIso = new Date().toISOString().slice(0, 10);
      const specs = [
        { name: 'cardNo', label: 'Card number', type: 'card', required: true, article: 'the' },
        { name: 'cardHolderName', label: 'Name on card', required: true, max: 100, article: 'the' },
        { name: 'expirationDate', label: 'Expiry date', type: 'date', required: true, notPast: true, article: 'the' },
      ];
      mount(view, html`
        <div class="page-head"><div><h1>My cards</h1><p>We only ever show the last 4 digits of a card.</p></div>
          <button class="btn primary" id="add">${icon('plus')} Save a card</button></div>
        ${!cards.length ? html`<div class="empty"><h3>No saved cards.</h3><p>Save a card to pay with it at checkout.</p></div>` : ''}
        <div class="grid three">${cards.map(c => {
          const expired = String(c.expiration_date).slice(0, 10) < todayIso;
          return html`<div class="card-visual ${expired ? 'expired' : ''}">
            <div class="row between"><strong>Tawseel card</strong>${expired ? html`<span class="badge bad">Expired</span>` : ''}</div>
            <div class="digits">•••• •••• •••• ${c.last_four_digits}</div>
            <div class="row between small"><span>${c.card_holder_name}</span><span>${expired ? 'Expired' : 'Expires'} ${fmtDate(c.expiration_date)}</span></div></div>`;
        })}</div>`);
      $('#add', view).onclick = () => formModal({
        title: 'Save a card', specs, submitLabel: 'Save card',
        onSubmit: async (v, btn) => { const r = await act('POST', '/customer/cards', v, btn); if (r.ok) ctx.reload(); return r.ok; },
      });
    },
  },
};

// ------------------------------------------------------------------ feedback & rating modals (3.6.e)
function starInput(name, label) {
  return html`<fieldset class="field" style="border:0;padding:0;margin:0" data-field="${name}"><legend style="font-weight:600;font-size:.9rem;color:var(--ink-2);margin-bottom:.3rem">${label}</legend>
    <div class="row" style="gap:.2rem" role="radiogroup">${[1, 2, 3, 4, 5].map(n => html`<label style="cursor:pointer;font-size:2rem;line-height:1" title="${n} star${n > 1 ? 's' : ''}">
      <input type="radio" name="${name}" value="${n}" class="sr-only"><span class="stars" data-star="${n}" style="color:var(--line-strong)">★</span></label>`)}</div>
    <span class="err" role="alert"></span></fieldset>`;
}
function wireStars(root, name) {
  const paint = v => $$(`[data-star]`, root).forEach(s => s.style.color = Number(s.dataset.star) <= v ? '' : 'var(--line-strong)');
  $$(`input[name="${name}"]`, root).forEach(i => i.addEventListener('change', () => paint(Number(i.value))));
}
function readStars(root, name) {
  const v = $(`input[name="${name}"]:checked`, root)?.value;
  const err = $(`[data-field="${name}"] .err`, root);
  err.textContent = v ? '' : 'Choose 1 to 5 stars.';
  return v ? Number(v) : null;
}

function feedbackModal(path, name, ctx) {
  const specs = [
    { name: 'headline', label: 'Headline', required: true, max: 100, placeholder: 'e.g. Hot and fast', article: 'a' },
    { name: 'description', label: 'Tell others more', type: 'textarea', max: 500 },
  ];
  openModal({
    title: `Review ${name}`,
    body: html`<form class="form" novalidate>${starInput('rating', 'Your rating')}${fields(specs)}</form>`,
    actions: [{ label: 'Cancel', kind: 'quiet' }, {
      label: 'Post review', kind: 'blue', onClick: async (e, { close, modal }) => {
        const form = $('form', modal);
        const rating = readStars(form, 'rating');
        const v = readForm(form, specs);
        if (!v || !rating) return;
        const r = await act('POST', `/customer/orders/${path.split('/')[0]}/parts/${path.split('/')[1]}/feedback`, { ...v, rating }, e.currentTarget);
        if (r.ok) { close(); ctx.reload(); }
      },
    }],
    onMount: ({ modal }) => wireStars(modal, 'rating'),
  });
}

function rateRiderModal(path, name, ctx) {
  openModal({
    title: `Rate ${name}`,
    body: html`<form class="form">${starInput('riderRating', 'How was the delivery?')}</form>`,
    actions: [{ label: 'Cancel', kind: 'quiet' }, {
      label: 'Rate rider', kind: 'blue', onClick: async (e, { close, modal }) => {
        const v = readStars(modal, 'riderRating');
        if (!v) return;
        const [o, s] = path.split('/');
        const r = await act('POST', `/customer/orders/${o}/parts/${s}/rate-rider`, { riderRating: v }, e.currentTarget);
        if (r.ok) { close(); ctx.reload(); }
      },
    }],
    onMount: ({ modal }) => wireStars(modal, 'riderRating'),
  });
}

export default {
  nav,
  pages,
  onShell: ctx => refreshCounts(ctx),
  commands: ctx => [
    { label: 'Check out my cart', icon: 'receipt', where: 'Action', run: () => ctx.go('customer/checkout') },
    { label: 'Add an address', icon: 'pin', where: 'Action', run: () => ctx.go('customer/addresses') },
  ],
};
