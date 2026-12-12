/* Mi cotización: link personalizado que el estudio manda al cliente.
   El token viaja en el fragmento (#…) para que no quede en registros ni en el «referer».
   El cliente ajusta solo lo que el estudio permitió; cada cambio se guarda en el servidor, que vuelve
   a calcular el total con los precios de la cotización. El total que se muestra al final siempre es el del servidor. */
(() => {
  'use strict';
  const S = window.SITE || {};
  const $ = (s, c = document) => c.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { money } = window.JADoc;
  const E = window.JAEngine;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((LOCAL ? (localStorage.getItem('ja_api') || 'http://localhost:8795/api/v2') : (S.adminApi || 'https://jorge-arreola-fotografia-admin.pages.dev/api/v2')) || '').replace(/\/+$/, '');
  const token = (location.hash.match(/[A-Za-z0-9_-]{30,80}/) || [''])[0];
  const ICON = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" stroke="currentColor" stroke-width="1.6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" stroke="currentColor" stroke-width="1.6"/></svg>'
  };
  const main = $('#content');
  let L = null, studio = {}, sel = null, timer = null, saving = false, pendingSave = false, state = 'ok';

  const api = async (method, body) => {
    const r = await fetch(API + '/public/enlace', { method, cache: 'no-store', headers: { authorization: 'Link ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || 'No se pudo conectar con el estudio.'); e.status = r.status; throw e; }
    return d;
  };
  const toast = m => { const t = $('#cz-toast'); if (!t) return; t.textContent = m; t.classList.add('is-on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('is-on'), 2600); };
  function fatal(msg) {
    main.removeAttribute('aria-busy');
    main.innerHTML = `<section class="cz-sec cz-ivory cz-top"><p class="cz-eyebrow">Cotización personalizada</p><h1 class="cz-display">No pudimos abrir <em>su cotización</em></h1><p class="cz-lead">${esc(msg)}</p>
      ${S.whatsapp ? `<p style="margin-top:24px"><a class="cz-btn cz-btn--wa" href="https://wa.me/${esc(S.whatsapp)}" target="_blank" rel="noopener">Escribir por WhatsApp</a></p>` : ''}</section>`;
  }

  const snap = () => L.snapshot, cat = () => snap().categories[0], pkg = () => snap().packages[0];
  const svc = id => snap().services.find(s => s.id === id);
  const included = id => { const it = pkg()?.items.find(i => i.service === id); return it ? it.qty : 0; };
  const quote = () => E.computeQuote(snap(), sel);
  const stepper = (key, val, min, max, label) => `<div class="cz-stepper" role="group" aria-label="${esc(label)}">
      <button type="button" data-q="${esc(key)}" data-d="-1" aria-label="Menos ${esc(label)}"${val <= min ? ' disabled' : ''}>${ICON.minus}</button>
      <output aria-live="polite">${val}</output>
      <button type="button" data-q="${esc(key)}" data-d="1" aria-label="Más ${esc(label)}"${val >= max ? ' disabled' : ''}>${ICON.plus}</button></div>`;
  const priceTag = s => {
    const p = s.pricing;
    if (p.type === 'custom') return 'A cotizar';
    if (p.type === 'block') return included(s.id) || p.first_price === null ? `+${money(p.price)} c/${p.block_size}` : `${money(p.first_price)} las primeras ${p.block_size} · +${money(p.price)} c/${p.block_size} más`;
    return money(p.price) + (['unit', 'hour', 'person', 'camera'].includes(p.type) ? ` c/${p.unit_label || 'u.'}` : '');
  };

  function rows() {
    const editable = L.status === 'activo', al = L.allowed, out = [];
    const c = cat(), p = pkg();
    if (al.hours && editable) {
      if (p) { const xr = c.extra_hour[p.coverage.type]; if (xr != null) out.push(`<div class="cz-line"><div><strong>Horas adicionales</strong><small>${money(xr)} por hora · incluidas: ${esc(p.coverage.hours ? p.coverage.hours + ' h' : 'según itinerario')}</small></div>${stepper('extra_hours', sel.coverage.extra_hours || 0, 0, 12, 'horas adicionales')}</div>`); }
      else { const h0 = c.base?.[sel.coverage.type]?.hours ?? c.hours.min; out.push(`<div class="cz-line"><div><strong>Horas de cobertura</strong><small>Cobertura inicial: ${h0} h · ${money(c.extra_hour[sel.coverage.type] || 0)} por hora adicional</small></div>${stepper('hours', sel.coverage.hours, h0, c.hours.max, 'horas')}</div>`); }
    }
    for (const id of al.services) {
      const s = svc(id); if (!s) continue;
      const inc = included(id), qty = Math.max(inc, sel.items[id] || 0), many = (s.qty?.max || 1) > 1;
      const ctl = !editable ? `<span class="cz-inc">${qty ? (many ? qty : 'Incluido') : '—'}</span>`
        : many ? stepper('svc:' + id, qty, inc, s.qty.max, s.name)
        : inc ? `<span class="cz-inc">${ICON.check} Incluido</span>`
        : `<label class="cz-check"><input type="checkbox" data-svc="${esc(id)}"${qty ? ' checked' : ''}><span aria-hidden="true">${ICON.check}</span><em class="sr">${esc(s.name)}</em></label>`;
      out.push(`<div class="cz-row${!many && !inc ? ' cz-row--check' : ''}${qty ? ' is-on' : ''}">${!many && !inc && editable ? ctl : ''}<div class="cz-row__txt"><strong>${esc(s.name)}</strong>${s.description ? `<p>${esc(s.description)}</p>` : ''}${inc && many ? `<small class="cz-row__inc">Incluidas: ${inc}</small>` : ''}</div>
        <em class="cz-row__price">${esc(priceTag(s))}</em>${many || inc || !editable ? ctl : ''}</div>`);
    }
    return out.join('');
  }

  function render() {
    const c = cat(), p = pkg(), q = quote(), first = L.client.name;
    main.removeAttribute('aria-busy');
    main.innerHTML = `<section class="cz-sec cz-ivory cz-top" id="mi-cot">
      <header class="cz-head"><p class="cz-eyebrow">Cotización personalizada · ${esc(c.name)}</p>
        <h1 class="cz-display">${first ? `${esc(first)}, su <em>cotización</em>` : 'Su <em>cotización</em>'}</h1>
        <p class="cz-lead">${L.status === 'activo' ? 'Ajusten lo que necesiten: cada cambio se guarda automáticamente y el estudio lo ve al momento.' : 'El estudio pausó los cambios de esta cotización. Si necesitan ajustar algo, escríbannos por WhatsApp.'}</p></header>
      <div class="cz-bgrid"><div class="cz-groups">
        <div class="cz-chosen">${p?.image ? `<span style="background-image:url('${esc(/^https?:/.test(p.image) ? p.image : '../' + p.image)}')"></span>` : ''}<div><small>${p ? 'Paquete de partida' : 'Armado a su medida'}</small><strong>${esc(p ? p.name : c.name)}</strong>${p ? `<em>${money(p.promo_price ?? p.price)} MXN</em>` : ''}</div></div>
        ${q.included.length ? `<section class="cz-list"><h3 class="cz-list__h">Incluido<small>Ya está en el precio</small></h3><ul class="cz-pd__list">${q.included.map(i => `<li><strong>${esc(i.label)}</strong>${i.unit ? `<span>${esc(i.unit)}</span>` : ''}</li>`).join('')}</ul></section>` : ''}
        ${L.allowed.services.length || L.allowed.hours ? `<section class="cz-list"><h3 class="cz-list__h">Puede ajustar<small>Servicios que el estudio habilitó para ustedes</small></h3><div class="cz-rows">${rows()}</div></section>` : ''}
        ${L.conditions ? `<section class="cz-list"><h3 class="cz-list__h">Condiciones</h3><p class="cz-note" style="white-space:pre-line">${esc(L.conditions)}</p></section>` : ''}
      </div>
      <aside class="cz-ticket" aria-live="polite"><h3>Su cotización</h3><p class="cz-ticket__sub">${esc(q.title || c.name)}${q.hours ? ` · ${q.hours} h` : ''}</p>
        <ul class="cz-ticket__rows">${q.lines.map(l => `<li class="is-${esc(l.status)}"><span>${esc(l.label)}</span><i></i><b>${esc(JADoc.amountText(l))}</b></li>`).join('')}</ul>
        <div class="cz-ticket__total"><span>Total</span><strong>${money(q.total)}</strong></div>
        ${q.deposit_pct ? `<div class="cz-ticket__dep"><span>Anticipo ${q.deposit_pct}%</span><b>${money(q.deposit)}</b><span>Saldo</span><b>${money(q.balance)}</b></div>` : ''}
        ${q.pending.length ? `<p class="cz-ticket__note">El estudio les confirma: ${esc(q.pending.join(', ').toLowerCase())}.</p>` : ''}
        <p class="cz-ticket__note" id="mc-state">${stateText()}</p>
        ${S.whatsapp || studio.whatsapp ? `<a class="cz-btn cz-btn--gold cz-btn--full" href="https://wa.me/${esc(studio.whatsapp || S.whatsapp)}?text=${encodeURIComponent('Hola, ya revisé mi cotización personalizada de ' + c.name.toLowerCase() + '.')}" target="_blank" rel="noopener">Confirmar por WhatsApp</a>` : ''}
      </aside></div>
      <div class="cz-bar" aria-live="polite"><div><small>Total</small><strong>${money(q.total)}</strong></div><span class="cz-bar__state">${stateText()}</span></div>
    </section>`;
  }
  const stateText = () => state === 'saving' ? 'Guardando cambios…' : state === 'err' ? 'No se pudo guardar. Revisen su conexión; lo intentaremos de nuevo.' : L.client_updated_at ? `Cambios guardados · ${new Date(L.client_updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Los cambios se guardan automáticamente.';
  const setState = s => { state = s; const a = $('#mc-state'), b = $('.cz-bar__state'); if (a) a.textContent = stateText(); if (b) b.textContent = stateText(); };

  async function save() {
    if (saving) { pendingSave = true; return; }
    saving = true; setState('saving');
    try {
      const r = await api('PUT', { selection: { items: sel.items, coverage: sel.coverage, removed: sel.removed, travel: sel.travel } });
      L = r.link; if (!pendingSave) { sel = JSON.parse(JSON.stringify(L.selection)); }
      state = 'ok'; render();
    } catch (e) {
      if (e.status === 423 || e.status === 410 || e.status === 404) { toast(e.message); return load(); }
      setState('err'); clearTimeout(timer); timer = setTimeout(save, 5000);
    } finally { saving = false; if (pendingSave) { pendingSave = false; save(); } }
  }
  const schedule = () => { render(); setState('saving'); clearTimeout(timer); timer = setTimeout(save, 700); };

  main.addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b || !L || L.status !== 'activo') return;
    const k = b.dataset.q, d = Number(b.dataset.d), c = cat();
    if (k === 'extra_hours') sel.coverage.extra_hours = Math.min(12, Math.max(0, (sel.coverage.extra_hours || 0) + d));
    else if (k === 'hours') { const h0 = c.base?.[sel.coverage.type]?.hours ?? c.hours.min; sel.coverage.hours = Math.min(c.hours.max, Math.max(h0, sel.coverage.hours + d)); }
    else if (k.startsWith('svc:')) { const id = k.slice(4), s = svc(id), inc = included(id), cur = Math.max(inc, sel.items[id] || 0), nv = Math.min(s.qty.max, Math.max(inc, cur + d * (s.qty.step || 1))); if (nv > inc) sel.items[id] = nv; else delete sel.items[id]; }
    schedule();
    const again = $(`[data-q="${CSS.escape(k)}"][data-d="${d}"]`); if (again && !again.disabled) again.focus({ preventScroll: true });
  });
  main.addEventListener('change', e => {
    const t = e.target; if (!t.dataset.svc || !L || L.status !== 'activo') return;
    if (t.checked) sel.items[t.dataset.svc] = 1; else delete sel.items[t.dataset.svc];
    schedule(); $(`[data-svc="${CSS.escape(t.dataset.svc)}"]`)?.focus({ preventScroll: true });
  });
  addEventListener('beforeunload', e => { if (state === 'saving' || state === 'err') { e.preventDefault(); e.returnValue = ''; } });

  async function load() {
    if (!token) return fatal('El link está incompleto. Ábranlo tal como se los mandó el estudio.');
    try { const r = await api('GET'); L = r.link; studio = r.studio || {}; sel = JSON.parse(JSON.stringify(L.selection)); render(); }
    catch (e) { fatal(e.message); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
})();
