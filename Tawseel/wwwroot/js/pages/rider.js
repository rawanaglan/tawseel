// =====================================================================
// Rider component (3.4.e - 3.4.g)
// =====================================================================
import {
  html, $, $$, mount, load, act, icon, plate, money, fmtDateTime, fmtTime, fmtDate, stars, starBars,
  rangePicker, wireHold, wireTips,
} from '../core.js';

const nav = [
  { page: 'home', label: 'My deliveries', icon: 'bike', count: true },
  { page: 'performance', label: 'My performance', icon: 'chart' },
];

const STEPS = ['Assigned', 'Picked Up', 'Delivered'];

function task(d) {
  const picked = d.status === 'Picked Up';
  return html`<article class="task" data-delivery="${d.delivery_id}">
    <div class="row between">
      <div><h3>Order #${d.order_id}</h3><span class="muted small">Assigned ${fmtDateTime(d.assigned_at)}</span></div>
      ${plate(d.zone_name)}
    </div>
    <ol class="journey" style="grid-template-columns:repeat(3,1fr);list-style:none;padding:0" aria-label="Progress: ${d.status}">
      ${STEPS.map((s, i) => {
        const at = STEPS.indexOf(d.status);
        return html`<li class="step ${i < at ? 'done' : i === at ? 'now' : ''}"><span class="dot"></span>${s}</li>`;
      })}
    </ol>
    <div class="route">
      <span class="pin"></span><div><strong>${d.business_name}</strong><div class="muted small">Pick up</div></div>
      <span class="stem"></span><span></span>
      <span class="pin home"></span><div><strong>${d.customer_name}</strong><div class="muted small">${d.address_description}</div></div>
    </div>
    <p class="small muted">${picked ? 'Next: hand it to the customer.' : 'Next: collect it from the business.'}</p>
    <button class="hold ${picked ? 'go' : ''}" data-hold="${picked ? 'deliver' : 'pickup'}">
      <span class="fill"></span><span>${picked ? 'Hold to confirm delivery' : 'Hold to confirm pick-up'}</span></button>
  </article>`;
}

const pages = {
  // 3.4.e availability + 3.4.f active deliveries: what do I do next?
  home: {
    title: 'My deliveries',
    async render(view, _p, ctx) {
      const [{ profile, ratings }, deliveries] = await Promise.all([load('/rider/profile'), load('/rider/deliveries')]);
      ctx.setCount('home', deliveries.length);
      const next = deliveries[0];
      mount(view, html`
        <section class="rider-hero">
          <div class="stack" style="--gap:.4rem">
            <h2>${profile.rider_name}</h2>
            <p>${profile.vehicle_type}, plate ${profile.plate_no}. You ride in ${profile.zone_name}.</p>
            <p>${ratings?.avg_rating != null ? html`<span class="stars" style="color:var(--sun)">${stars(ratings.avg_rating)}</span> ${Number(ratings.avg_rating).toFixed(2)} from ${ratings.ratings_count} ratings` : 'No ratings yet'}</p>
          </div>
          <button class="switch-big" role="switch" id="avail" aria-checked="${!!profile.is_available}">
            <span class="track"></span><span id="availText">${profile.is_available ? 'Online' : 'Offline'}</span></button>
        </section>

        <div class="page-head" style="margin-top:1.8rem"><div><h1>${deliveries.length ? 'What to do next' : 'No active deliveries'}</h1>
          <p>${deliveries.length
            ? `${deliveries.length} active ${deliveries.length === 1 ? 'delivery' : 'deliveries'}. Oldest first. Hold a button to confirm, so a stray tap can't change an order.`
            : profile.is_available ? 'You are online. New orders in your zone will appear here.' : 'You are offline. Go online to receive orders.'}</p></div>
          <button class="btn" id="refresh">Refresh</button></div>

        ${next ? html`<div class="grid two">${deliveries.map(task)}</div>` : html`<div class="empty"><h3>All clear.</h3><p>Nothing to pick up or deliver right now.</p></div>`}
      `);
      $('#refresh', view).onclick = () => ctx.reload();
      $('#avail', view).onclick = async e => {
        const want = e.currentTarget.getAttribute('aria-checked') !== 'true';
        const r = await act('POST', '/rider/availability', { isAvailable: want }, e.currentTarget);
        if (r.ok) ctx.reload();
      };
      $$('[data-delivery]', view).forEach(card => {
        const id = card.dataset.delivery;
        const btn = $('[data-hold]', card);
        wireHold(btn, async () => {
          const r = await act('POST', `/rider/deliveries/${id}/${btn.dataset.hold}`, undefined, btn);
          if (r.ok) ctx.reload();
        });
      });
    },
  },

  // 3.4.g How much did I earn, how fast am I, how do customers rate me?
  performance: {
    title: 'My performance',
    async render(view) {
      mount(view, html`
        <div class="page-head"><div><h1>My performance</h1><p>Earnings, speed and ratings for the period you choose.</p></div></div>
        <div id="range" style="margin-bottom:1.2rem"></div>
        <div id="out"></div>`);
      const out = $('#out', view);
      rangePicker($('#range', view), async ({ from, to }) => {
        mount(out, html`<div class="skeleton" style="height:120px"></div>`);
        const d = await load(`/rider/performance?from=${from}&to=${to}`);
        const e = d.earnings || {};
        const delivered = d.history.filter(h => h.status === 'Delivered' && h.tracking_time != null);
        const avgRide = delivered.length ? delivered.reduce((s, h) => s + h.tracking_time, 0) / delivered.length : null;
        const fastest = delivered.length ? Math.min(...delivered.map(h => h.tracking_time)) : null;
        const r = d.ratings || {};
        mount(out, html`
          <div class="grid three">
            <div class="stat good"><span class="label">You earned</span><span class="value">${money(e.total_earnings)}</span>
              <span class="note">80% of ${money(e.total_delivery_fees)} in delivery fees</span></div>
            <div class="stat"><span class="label">Deliveries completed</span><span class="value">${e.completed_deliveries || 0}</span>
              <span class="note">${fmtDate(from)} to ${fmtDate(to)}</span></div>
            <div class="stat"><span class="label">Average ride</span><span class="value">${avgRide != null ? Math.round(avgRide) : '–'}<small>min</small></span>
              <span class="note">${fastest != null ? `Fastest: ${fastest} min, from pick-up to door` : 'No delivered orders in this period'}</span></div>
          </div>
          <div class="grid two" style="margin-top:1rem">
            <section class="panel"><header><h2>How customers rate you</h2><p>All time</p></header>
              <div class="row" style="gap:1.5rem;align-items:flex-start">
                <div><div class="stat" style="border:0;padding:0"><span class="value">${r.avg_rating != null ? Number(r.avg_rating).toFixed(2) : '–'}</span>
                  <span class="note">${r.ratings_count || 0} ratings</span></div></div>
                <div class="grow">${starBars(r)}</div>
              </div></section>
            <section class="panel"><header><h2>Delivery history</h2><p>${d.history.length} finished in this period</p></header>
              ${d.history.length ? html`<div class="table-wrap"><table class="data"><thead><tr><th>Order</th><th>Business</th><th>Result</th><th class="n">Ride</th></tr></thead>
                <tbody>${d.history.map(h => html`<tr><td>#${h.order_id}<div class="muted small">${fmtDateTime(h.assigned_at)}</div></td><td>${h.business_name}</td>
                  <td>${h.status === 'Delivered' ? html`<span class="badge good">Delivered ${fmtTime(h.delivered_at)}</span>` : html`<span class="badge bad">Cancelled</span>`}</td>
                  <td class="n">${h.tracking_time != null ? `${h.tracking_time} min` : '–'}</td></tr>`)}</tbody></table></div>`
              : html`<p class="muted">No finished deliveries in this period.</p>`}</section>
          </div>`);
        wireTips(out);
      }, 'year');
    },
  },
};

export default {
  nav, pages,
  onShell: async ctx => { try { ctx.setCount('home', (await load('/rider/deliveries')).length); } catch { /* shown on page */ } },
};
