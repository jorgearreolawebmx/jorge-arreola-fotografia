/* Cotizador de precios y paquetes — Jorge Arreola Fotografía.
   Recorrido principal: ver paquetes y precios → «Ver detalles» (desglose) o «Elegir»
   → personalizar en tres grupos (Cobertura, Servicios adicionales, Entrega) → solicitar la cotización.
   Debajo de los paquetes, y con menos peso: construir desde cero o cotizar solo por horas.
   El catálogo llega de la API del panel (respaldo: assets/js/cotizador-data.js) y todas las cuentas las hace
   el motor compartido (assets/js/cotizador-engine.js), el mismo que usa el servidor al guardar. */
(() => {
  'use strict';
  const S = window.SITE || {}, root = document.body.dataset.root || '';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { money } = window.JADoc;
  const E = window.JAEngine;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((LOCAL ? (localStorage.getItem('ja_api') || 'http://localhost:8795/api/v2') : S.adminApi) || '').replace(/\/+$/, '');
  const img = u => !u ? '' : /^https?:/.test(u) ? u : root + u;
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const pad = n => String(n).padStart(2, '0');
  const ARROW = '<span class="cz-arr" aria-hidden="true">→</span>';
  const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const STATES = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];
  const COV = { photo: 'Fotografía', video: 'Video', combo: 'Foto + video' };
  /* Los tres grupos de personalización. */
  const GROUPS = {
    cobertura: { title: 'Cobertura', sub: 'Horas, cámaras y personal adicional', svc: ['personal'] },
    complementos: { title: 'Servicios adicionales', sub: 'Sesiones, drone, video y otros servicios', svc: ['sesiones', 'fotografia', 'edicion', 'adicionales'] },
    entrega: { title: 'Entrega', sub: 'Impresiones, ampliaciones, álbumes, USB y disco duro', svc: ['entregas'] }
  };

  let K = null;
  const st = { cat: '', mode: '', pkg: '', promo: '', cov: { type: 'photo', hours: 4, photo_cams: 1, video_cams: 0, extra_hours: 0 }, focus: '', items: {}, removed: new Set(), swaps: {}, travel: { scope: 'local', mode: 'studio' }, open: '' };
  let saved = null;

  /* ================================================================ datos */
  async function load() {
    if (API) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(API + '/public/cotizador', { signal: ctl.signal, cache: 'no-cache' });
        clearTimeout(t);
        if (r.ok) { const d = await r.json(); if (d && d.cotizador) return d.cotizador; }
      } catch { /* respaldo */ }
    }
    return window.COTIZADOR_DEFAULT;
  }
  const cat = () => K.categories.find(c => c.id === st.cat) || K.categories[0];
  const tierIdx = id => { const i = K.tiers.findIndex(t => t.id === id); return i < 0 ? 99 : i; };
  const tierName = id => (K.tiers.find(t => t.id === id) || {}).name || '';
  const priceOf = p => p.promo_price ?? p.price;
  const pkgs = (c = st.cat) => K.packages.filter(p => p.category === c && typeof priceOf(p) === 'number').sort((a, b) => tierIdx(a.tier) - tierIdx(b.tier));
  const svc = id => K.services.find(s => s.id === id);
  const forCat = s => s.addable !== false && (s.categories.includes('*') || s.categories.includes(st.cat));
  const curPkg = () => st.mode === 'package' ? K.packages.find(p => p.id === st.pkg) : null;
  const pkgItem = id => { const p = curPkg(); return p ? p.items.find(i => i.service === id) : null; };
  const includedQty = id => { const it = pkgItem(id); return it && !(it.mode === 'optional' && st.removed.has(id)) ? it.qty : 0; };
  const hasBase = (c, k) => !!(c.base && c.base[k] && typeof c.base[k].price === 'number' && typeof c.base[k].hours === 'number');
  const typeKnown = (c, k) => hasBase(c, k) || (c.rates[k] || []).some(v => typeof v === 'number');
  const rateKnown = c => ['photo', 'video', 'combo'].some(k => typeKnown(c, k));
  const minHours = (c, k) => (hasBase(c, k) ? c.base[k].hours : c.hours.min);
  const hrsText = h => String(h);
  const pos = p => p.image_pos ? `object-position:${Number(p.image_pos.pos_x) || 0}% ${Number(p.image_pos.pos_y) || 0}%` : '';
  /** Duraciones posibles para un tipo de cobertura: desde la mínima, de hora en hora. */
  const hourList = (c, k) => { const out = []; for (let h = minHours(c, k); h <= c.hours.max && out.length < 9; h += 1) out.push(h); return out; };

  function selection() {
    return {
      category: st.cat, mode: st.mode, package: st.pkg, promo: st.promo, focus: st.focus,
      coverage: { ...st.cov }, items: { ...st.items }, removed: [...st.removed], swaps: { ...st.swaps },
      travel: { scope: st.travel.scope, mode: st.travel.mode }
    };
  }
  const quote = () => E.computeQuote(K, selection());
  // Medición (solo si el estudio configuró GA4): nunca se envían datos personales.
  const track = (ev, params) => { try { window.jaTrack && window.jaTrack(ev, params); } catch { /* sin medición */ } };

  function choosePackage(id) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    st.cat = p.category; st.mode = 'package'; st.pkg = id; st.promo = ''; st.items = {}; st.removed.clear(); st.swaps = {};
    st.cov = { type: p.coverage.type, hours: p.coverage.hours, photo_cams: p.coverage.photo_cams, video_cams: p.coverage.video_cams, extra_hours: 0 };
  }
  function startCustom(mode) {
    const c = cat();
    st.mode = mode; st.pkg = ''; st.promo = ''; st.items = {}; st.removed.clear(); st.swaps = {};
    const t0 = ['photo', 'combo', 'video'].find(k => typeKnown(c, k)) || 'photo';
    st.cov = { type: t0, hours: Math.max(minHours(c, t0), c.hours.default), photo_cams: t0 === 'video' ? 0 : 1, video_cams: t0 === 'photo' ? 0 : 1, extra_hours: 0 };
    st.focus = c.focus[0] || '';
  }

  /* ================================================================ página */
  function render() {
    const P = K.page, s = K.studio, h = P.packages;
    $('#content').innerHTML = `
    <section class="cz-sec cz-ivory cz-top" id="paquetes" aria-labelledby="cz-title">
      <header class="cz-head">
        <p class="cz-eyebrow">${esc(h.eyebrow)}</p>
        <h1 class="cz-display cz-display--xl" id="cz-title">${esc(h.title)} ${h.title_em ? `<em>${esc(h.title_em)}</em>` : ''}</h1>
        ${h.text ? `<p class="cz-lead">${nl(h.text)}</p>` : ''}
      </header>
      <div class="cz-tabs" role="tablist" aria-label="Tipo de evento">${K.categories.map(c => `<button type="button" role="tab" id="tab-${esc(c.id)}" aria-controls="cz-pkgs" data-cat="${esc(c.id)}">${esc(c.name)}</button>`).join('')}<span class="cz-tabs__ink" aria-hidden="true"></span></div>
      <div id="cz-pkgs" role="tabpanel"></div>
      <div class="cz-alt" id="cz-alt"></div>
    </section>

    <section class="cz-sec cz-ivory2 cz-custom" id="cotizar" hidden></section>

    <section class="cz-national" id="mexico">
      <div class="cz-national__img rv-mask"><div data-par="0.1" style="background-image:url('${esc(img(P.national.image))}')"></div></div>
      <div class="cz-national__copy">
        <p class="cz-eyebrow cz-eyebrow--light">${esc(P.national.eyebrow)}</p>
        <h2 class="cz-display">${esc(P.national.title)} <em>${esc(P.national.title_em)}</em></h2>
        <p class="cz-lead">${nl(P.national.text)}</p>
      </div>
    </section>

    ${K.faqs.length ? `<section class="cz-sec cz-ivory" id="preguntas">
      <div class="cz-faqwrap"><header class="cz-head"><p class="cz-eyebrow">${esc(P.faq.eyebrow)}</p><h2 class="cz-display">${esc(P.faq.title)} ${P.faq.title_em ? `<em>${esc(P.faq.title_em)}</em>` : ''}</h2></header>
        <div class="cz-faq">${K.faqs.map((f, i) => `
          <div class="cz-acc"><h3><button type="button" class="cz-acc__btn" aria-expanded="false" aria-controls="faq-${esc(f.id)}" id="faqb-${esc(f.id)}"><span class="cz-num">${pad(i + 1)}</span><span>${esc(f.q)}</span><i>${ICON.plus}</i></button></h3>
            <div class="cz-acc__panel" id="faq-${esc(f.id)}" role="region" aria-labelledby="faqb-${esc(f.id)}"><div><p>${nl(f.a)}</p></div></div></div>`).join('')}</div></div>
    </section>` : ''}

    <section class="cz-sec" id="contratacion">
      <header class="cz-head"><p class="cz-eyebrow">${esc(P.terms.eyebrow)}</p><h2 class="cz-display">${esc(P.terms.title)} ${P.terms.title_em ? `<em>${esc(P.terms.title_em)}</em>` : ''}</h2></header>
      ${K.terms.length ? `<div class="cz-terms">${K.terms.map((t, i) => `<article><span class="cz-num">${pad(i + 1)}</span><h3>${esc(t.title)}</h3><p>${nl(t.text)}</p></article>`).join('')}</div>` : ''}
      <div class="cz-contact__card"><strong>${esc(s.name)}</strong>${s.address ? `<span>${esc(s.address)}</span>` : ''}${s.schedule ? `<span>${esc(s.schedule)}</span>` : ''}
        ${s.whatsapp ? `<a class="cz-btn cz-btn--wa" href="https://wa.me/${esc(s.whatsapp)}?text=${encodeURIComponent('Hola, vi sus paquetes y quiero información.')}" target="_blank" rel="noopener">${WA_ICON}<span>WhatsApp ${esc(s.phone_display || '')}</span></a>` : ''}</div>
      ${P.terms.legal ? `<p class="cz-foot">${esc(P.terms.legal)}</p>` : ''}
    </section>

    <div class="cz-bar" id="cz-bar" hidden><button type="button" data-act="summary"><span>Total · ver desglose</span><strong id="cz-bar-total">$0</strong></button><button class="cz-btn cz-btn--gold" type="button" data-act="request">Solicitar</button></div>`;
    $('#content').setAttribute('aria-busy', 'false');
    renderPackages(); split(); reveal(); parallax(); watchBar();
  }

  /* ---------------------------------------------------------------- paquetes */
  /* Lo que incluye un paquete, sin repetir: la lista del estudio manda; la cobertura y los servicios se agregan si no están ya dichos. */
  const highlights = p => {
    const txt = p.text_items || [], low = txt.map(t => t.toLowerCase()), said = w => low.some(t => t.includes(w));
    if (txt.length >= 4) return txt;            // el estudio ya escribió la lista completa
    const cov = p.coverage.label || (p.coverage.hours ? `${p.coverage.hours} horas de ${E.COVERAGE_LABEL[p.coverage.type].toLowerCase()}` : E.COVERAGE_LABEL[p.coverage.type]);
    const items = p.items.map(i => { const s = svc(i.service); if (!s) return '';
      if (s.id === 'entrega-digital' && (said('digital') || said('galería') || said('drive'))) return '';
      const name = s.pricing.type === 'block' ? `${i.qty} ${s.name.toLowerCase()}` : s.name;
      return said(s.name.toLowerCase().replace(/^sesión /, '').replace(/ \(.*$/, '')) ? '' : name; });
    return [/\bhoras?\b/i.test(txt.join(' ')) && /horas?/.test(cov) ? '' : cov, ...items, ...txt].filter(Boolean);
  };
  const priceHtml = p => p.promo_price !== null && p.promo_price !== undefined ? `<s>${money(p.price)}</s> ${money(p.promo_price)}` : money(p.price);

  function renderPackages() {
    const c = cat(), list = pkgs(), elite = list.filter(p => p.featured), rest = list.filter(p => !p.featured);
    $$('.cz-tabs [data-cat]').forEach(b => { const on = b.dataset.cat === st.cat; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    moveInk();
    const promoList = K.promotions.filter(p => p.category === st.cat && typeof p.price === 'number');
    const box = $('#cz-pkgs');
    box.setAttribute('aria-labelledby', 'tab-' + st.cat);
    box.innerHTML = list.length || promoList.length ? `
      ${list.length ? `<div class="cz-pkgs">${rest.map((p, i) => `
        <article class="cz-pkg" style="--i:${i}">
          <div class="cz-pkg__img"><img src="${esc(img(p.image))}" alt="${esc(p.image_alt || p.name)}" style="${pos(p)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async"></div>
          <div class="cz-pkg__body"><p class="cz-tier">${esc(tierName(p.tier))}</p><h2>${esc(p.name)}</h2>
            <p class="cz-pkg__price">${priceHtml(p)} <small>MXN</small></p>
            <p class="cz-pkg__tag">${esc(p.tagline || p.description)}</p>
            <ul class="cz-pkg__list">${highlights(p).slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <div class="cz-pkg__acts"><button class="cz-btn cz-btn--line" type="button" data-choose="${esc(p.id)}">Ver detalles</button><button class="cz-btn cz-btn--dark" type="button" data-pick="${esc(p.id)}">Elegir ${ARROW}</button></div></div>
        </article>`).join('')}
      ${elite.map(p => `
        <article class="cz-elite">
          <div class="cz-elite__img"><img src="${esc(img(p.image))}" alt="${esc(p.image_alt || p.name)}" style="${pos(p)}" loading="lazy" decoding="async"></div>
          <div class="cz-elite__copy">
            <p class="cz-eyebrow cz-eyebrow--light">${esc(tierName(p.tier))} · Paquete insignia</p>
            <h2 class="cz-display">${esc(p.name)}</h2>
            <p class="cz-elite__price"><strong>${priceHtml(p)}</strong><small>MXN · anticipo ${money(Math.round(priceOf(p) * K.commercial.deposit_pct / 100))}</small></p>
            <p class="cz-lead">${esc(p.tagline || p.description)}</p>
            <ul class="cz-elite__list">${highlights(p).slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <div class="cz-pkg__acts"><button class="cz-btn cz-btn--line cz-btn--light" type="button" data-choose="${esc(p.id)}">Ver detalles</button><button class="cz-btn cz-btn--gold" type="button" data-pick="${esc(p.id)}">Elegir ${ARROW}</button></div>
          </div>
        </article>`).join('')}</div>` : ''}
      ${promoList.map(p => `<article class="cz-promo">${p.image ? `<div class="cz-promo__img"><img src="${esc(img(p.image))}" alt="" loading="lazy"></div>` : ''}
        <div><p class="cz-tier">Promoción</p><h2>${esc(p.title)}</h2><p class="cz-pkg__price">${money(p.price)} <small>MXN</small></p><p class="cz-pkg__tag">${esc(p.description)}</p>
          <button class="cz-btn cz-btn--dark" type="button" data-promo="${esc(p.id)}">Elegir promoción ${ARROW}</button></div></article>`).join('')}`
      : `<div class="cz-empty"><h2>${esc(c.name)}</h2><p>${esc(c.description || '')} Cuéntennos de su evento y les enviamos una propuesta con precios.</p>
          ${K.studio.whatsapp ? `<a class="cz-btn cz-btn--wa" href="https://wa.me/${esc(K.studio.whatsapp)}?text=${encodeURIComponent(`Hola, quiero una propuesta de ${c.name.toLowerCase()}.`)}" target="_blank" rel="noopener">${WA_ICON}<span>Pedir propuesta por WhatsApp</span></a>` : ''}</div>`;
    // Alternativas, con menos peso visual y solo donde hay tarifas para calcular.
    $('#cz-alt').innerHTML = rateKnown(c) ? `<div class="cz-build">
        <div class="cz-build__txt"><p class="cz-eyebrow">A su medida · ${esc(c.name)}</p>
          <h3 class="cz-build__t">Construir mi paquete <em>desde cero</em></h3>
          <p>Elijan servicio por servicio: cobertura, horas, personal, entregas y productos. El total se calcula al momento con las tarifas del estudio.</p></div>
        <div class="cz-build__acts"><button type="button" class="cz-btn cz-btn--gold" data-start="custom">Comenzar a construir ${ARROW}</button>
          <button type="button" class="cz-link" data-start="hours">Cotizar únicamente por horas</button></div></div>` : '';
    if (!reduce && box.dataset.ready) { box.classList.remove('is-swap'); void box.offsetWidth; box.classList.add('is-swap'); }
    box.dataset.ready = '1';
  }
  function moveInk() {
    const b = $('.cz-tabs [aria-selected="true"]'), ink = $('.cz-tabs__ink'); if (!b || !ink) return;
    ink.style.width = b.offsetWidth + 'px'; ink.style.transform = `translateX(${b.offsetLeft}px)`;
  }

  /* ---------------------------------------------------------------- personalización */
  const stepper = (key, val, min, max, label, sub = '') => `<div class="cz-stepper" role="group" aria-label="${esc(label)}">
      <button type="button" data-q="${esc(key)}" data-d="-1" aria-label="Menos ${esc(label)}"${val <= min ? ' disabled' : ''}>${ICON.minus}</button>
      <output aria-live="polite">${val}${sub ? `<small>${esc(sub)}</small>` : ''}</output>
      <button type="button" data-q="${esc(key)}" data-d="1" aria-label="Más ${esc(label)}"${val >= max ? ' disabled' : ''}>${ICON.plus}</button></div>`;
  const priceTag = s => {
    const p = s.pricing;
    if (p.type === 'custom') return 'A cotizar';
    if (p.type === 'block') return includedQty(s.id) || p.first_price === null ? `+${money(p.price)} c/${p.block_size} adicionales` : `${money(p.first_price)} las primeras ${p.block_size} · +${money(p.price)} c/${p.block_size} más`;
    if (p.type === 'percent') return `${p.price}%`;
    return money(p.price) + (['unit', 'hour', 'person', 'camera'].includes(p.type) ? ` c/${p.unit_label || 'u.'}` : '');
  };

  function serviceRow(s) {
    const it = pkgItem(s.id), inc = includedQty(s.id), want = st.items[s.id] || 0, qty = Math.max(inc, want);
    const many = s.qty.max > 1, removed = it && st.removed.has(s.id);
    let control, note = '';
    if (it && !many) control = `<span class="cz-inc">${ICON.check} Incluido</span>`;
    else if (many) control = stepper('svc:' + s.id, qty, inc, s.qty.max, s.name);
    else control = st.mode === 'custom' ? `<label class="cz-check"><input type="checkbox" data-svc="${esc(s.id)}"${qty ? ' checked' : ''}><span aria-hidden="true">${ICON.check}</span><em class="sr">${esc(s.name)}</em></label>`
      : `<label class="cz-switch"><input type="checkbox" data-svc="${esc(s.id)}"${qty ? ' checked' : ''}><span aria-hidden="true"></span><em class="sr">${esc(s.name)}</em></label>`;
    if (it && many) note = `<small class="cz-row__inc">Incluidas: ${it.qty}${want > inc ? ` · agregan ${want - inc}` : ''}</small>`;
    if (it && it.mode === 'optional') note += `<label class="cz-mini-check"><input type="checkbox" data-remove="${esc(s.id)}"${removed ? ' checked' : ''}> No lo necesito${it.credit ? ` (−${money(it.credit)})` : ''}</label>`;
    if (it && it.alternatives.length && !removed) note += `<label class="cz-mini-sel">Cambiar por <select data-swap="${esc(s.id)}"><option value="">${esc(s.name)}</option>${it.alternatives.map(a => { const x = svc(a); return x ? `<option value="${esc(a)}"${st.swaps[s.id] === a ? ' selected' : ''}>${esc(x.name)} · +${money(Math.max(0, (E.serviceCost(x, 1) || 0) - (E.serviceCost(s, 1) || 0)))}</option>` : ''; }).join('')}</select></label>`;
    return `<div class="cz-row${st.mode === 'custom' && !many && !it ? ' cz-row--check' : ''}${qty && !removed ? ' is-on' : ''}">
      <div class="cz-row__txt"><strong>${esc(s.name)}</strong>${s.description ? `<p>${esc(s.description)}</p>` : ''}${note}</div>
      <em class="cz-row__price">${it && !many ? '' : esc(priceTag(s))}</em>${control}</div>`;
  }

  function groupBody(g) {
    const c = cat(), p = curPkg(), parts = [];
    if (g === 'cobertura') {
      if (p) {
        const xr = c.extra_hour[p.coverage.type];
        if (xr !== null && xr !== undefined) parts.push(`<div class="cz-line"><div><strong>Horas adicionales</strong><small>${money(xr)} por hora · incluidas: ${esc(p.coverage.label || (p.coverage.hours ? p.coverage.hours + ' h' : 'según itinerario'))}</small></div>${stepper('extra_hours', st.cov.extra_hours, 0, 12, 'horas adicionales', 'h')}</div>`);
      } else if (st.mode === 'custom' || st.mode === 'hours') {
        const names = { photo: 'Fotografía de evento', video: 'Video de evento', combo: 'Fotografía + video de evento' };
        parts.push(`<div class="cz-rows" role="radiogroup" aria-label="Tipo de cobertura">${Object.keys(COV).filter(k => typeKnown(c, k)).map(k => {
          const on = st.cov.type === k, h0 = minHours(c, k), r0 = E.coverageRate(c, k, h0), extra = on ? Math.max(0, st.cov.hours - h0) : 0, xr = c.extra_hour[k];
          return `<div class="cz-row cz-row--check${on ? ' is-on' : ''}"><label class="cz-check"><input type="radio" name="cz-cov" value="${k}"${on ? ' checked' : ''}><span aria-hidden="true">${ICON.check}</span><em class="sr">${esc(names[k])}</em></label>
            <div class="cz-row__txt"><strong>${esc(names[k])}</strong><p>Cobertura inicial: ${hrsText(h0)} horas${xr ? ` · hora adicional ${money(xr)}` : ''}</p>
            ${on ? `<div class="cz-line cz-line--in"><div><strong>Horas adicionales</strong><small>Total: ${hrsText(st.cov.hours)} horas</small></div>${stepper('cov_hours', extra, 0, Math.max(0, c.hours.max - h0), 'horas adicionales', 'h')}</div>` : ''}</div>
            <em class="cz-row__price">${r0 !== null ? money(r0) : 'A cotizar'}</em></div>`; }).join('')}</div>
          <p class="cz-rate">${(() => { const r = E.coverageRate(c, st.cov.type, st.cov.hours); return r !== null ? `<strong>${money(r)}</strong> por ${st.cov.hours} horas` : 'Esta duración se cotiza con el estudio.'; })()}${st.cov.type === 'combo' ? ' · horas compartidas de foto y video' : ''}</p>`);
        if (c.focus.length) parts.push(`<p class="cz-mini">¿Qué parte del evento?</p><div class="cz-chips">${c.focus.map(f => `<label class="cz-chip2"><input type="radio" name="cz-focus" value="${esc(f)}"${f === st.focus ? ' checked' : ''}><span>${esc(f)}</span></label>`).join('')}</div>`);
      } else {
        parts.push(`<div class="cz-seg" role="radiogroup" aria-label="Tipo de cobertura">${Object.entries(COV).filter(([k]) => typeKnown(c, k)).map(([k, t]) => `<label class="${st.cov.type === k ? 'is-on' : ''}"><input type="radio" name="cz-cov" value="${k}"${st.cov.type === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`);
        const hrs = hourList(c, st.cov.type);
        const r = E.coverageRate(c, st.cov.type, st.cov.hours);
        parts.push(`<p class="cz-mini">Duración</p><div class="cz-hours">${hrs.map(h => `<button type="button" class="cz-chip${h === st.cov.hours ? ' is-on' : ''}" data-hours="${h}" aria-pressed="${h === st.cov.hours}">${hrsText(h)} h</button>`).join('')}</div>
          <p class="cz-rate">${r !== null ? `<strong>${money(r)}</strong> por ${st.cov.hours} horas` : 'Esta duración se cotiza con el estudio.'}${st.cov.type === 'combo' ? ' · horas compartidas de foto y video' : ''}</p>`);
        if (c.focus.length) parts.push(`<p class="cz-mini">¿Qué parte del evento?</p><div class="cz-chips">${c.focus.map(f => `<label class="cz-chip2"><input type="radio" name="cz-focus" value="${esc(f)}"${f === st.focus ? ' checked' : ''}><span>${esc(f)}</span></label>`).join('')}</div>`);
      }
      const incP = p ? p.coverage.photo_cams : (st.cov.type !== 'video' ? 1 : 0), incV = p ? p.coverage.video_cams : (st.cov.type !== 'photo' ? 1 : 0);
      for (const [kind, inc] of [['photo', incP], ['video', incV]]) {
        const cfg = c.cameras[kind]; if (!inc || cfg.price === null || cfg.max <= inc) continue;
        const val = Math.max(inc, st.cov[kind + '_cams'] || 0);
        parts.push(`<div class="cz-line"><div><strong>Cámaras de ${kind === 'photo' ? 'fotografía' : 'video'}</strong><small>${inc} incluida${inc > 1 ? 's' : ''} · adicional ${money(cfg.price)}${cfg.operator_included ? ' con operador' : ''}</small></div>${stepper(kind + '_cams', val, inc, cfg.max, 'cámaras de ' + (kind === 'photo' ? 'fotografía' : 'video'))}</div>`);
      }
    }
    if (st.mode !== 'hours') {
      const list = K.services.filter(s => GROUPS[g].svc.includes(s.group) && (pkgItem(s.id) || (forCat(s) && (s.pricing.price !== null || s.pricing.type === 'custom'))));
      if (list.length) parts.push(`<div class="cz-rows">${list.map(serviceRow).join('')}</div>`);
    }
    return parts.join('') || '<p class="cz-note">Sin opciones disponibles en este grupo.</p>';
  }
  function groupCount(g) {
    let n = K.services.filter(s => GROUPS[g].svc.includes(s.group) && ((st.items[s.id] || 0) > includedQty(s.id) || st.removed.has(s.id) || st.swaps[s.id])).length;
    if (g === 'cobertura') {
      const p = curPkg(), incP = p ? p.coverage.photo_cams : (st.cov.type !== 'video' ? 1 : 0), incV = p ? p.coverage.video_cams : (st.cov.type !== 'photo' ? 1 : 0);
      n += (st.cov.extra_hours ? 1 : 0) + ((st.cov.photo_cams || 0) > incP ? 1 : 0) + ((st.cov.video_cams || 0) > incV ? 1 : 0);
    }
    return n;
  }

  function renderCustom() {
    const sec = $('#cotizar');
    if (!st.mode) { sec.hidden = true; sec.innerHTML = ''; return; }
    sec.hidden = false;
    const p = curPkg(), promo = st.mode === 'promo' ? K.promotions.find(x => x.id === st.promo) : null;
    const groups = st.mode === 'promo' ? [] : st.mode === 'hours' ? ['cobertura'] : ['cobertura', 'complementos', 'entrega'];
    const chosen = p ? [p.image, `${tierName(p.tier)} · ${cat().name}`, p.name, priceOf(p), 'Cambiar']
      : promo ? [promo.image, 'Promoción', promo.title, promo.price, 'Cambiar']
      : ['', cat().name, st.mode === 'hours' ? 'Cotización por horas' : 'Paquete construido desde cero', null, 'Ver paquetes'];
    sec.innerHTML = `<header class="cz-head"><p class="cz-eyebrow">${p || promo ? 'Personalización' : 'A su medida'}</p><h2 class="cz-display">${p || promo ? 'Ajusten su <em>paquete</em>' : st.mode === 'custom' ? 'Construyan su <em>paquete</em>' : 'Armen su <em>cobertura</em>'}</h2>
        <p class="cz-lead">${p ? 'Todo lo incluido ya está en el precio. Abran un grupo solo si quieren agregar algo.' : st.mode === 'custom' ? 'Marquen cada servicio que necesitan y ajusten cantidades y horas. Solo aparecen los servicios de ' + esc(cat().name.toLowerCase()) + '.' : 'Elijan cobertura y servicios; el precio se actualiza al momento.'}</p></header>
      <div class="cz-bgrid"><div class="cz-groups">
        <div class="cz-chosen">${chosen[0] ? `<span style="background-image:url('${esc(img(chosen[0]))}')"></span>` : ''}<div><small>${esc(chosen[1])}</small><strong>${esc(chosen[2])}</strong>${chosen[3] !== null ? `<em>${money(chosen[3])} MXN</em>` : ''}</div><button type="button" class="cz-link" data-act="change">${chosen[4]}</button></div>
        ${st.mode === 'custom' ? groups.map(g => `<section class="cz-list" data-list="${g}"><h3 class="cz-list__h">${GROUPS[g].title}<small>${GROUPS[g].sub}</small></h3>${groupBody(g)}</section>`).join('') :
        groups.map(g => { const open = st.open === g, n = groupCount(g); return `<section class="cz-step${open ? ' is-open' : ''}" data-step="${g}">
          <h3 class="cz-step__h"><button type="button" class="cz-step__btn" aria-expanded="${open}" aria-controls="panel-${g}" data-toggle-step="${g}"><span class="cz-step__t">${GROUPS[g].title}<small>${GROUPS[g].sub}</small></span>${n ? `<span class="cz-step__aside">${n} ${n > 1 ? 'cambios' : 'cambio'}</span>` : ''}<i>${ICON.chev}</i></button></h3>
          <div class="cz-step__panel" id="panel-${g}" role="region"><div><div class="cz-step__body">${groupBody(g)}</div></div></div></section>`; }).join('')}
      </div><aside class="cz-ticket" id="cz-sum" aria-live="polite"></aside></div>`;
    summary();
  }

  /* ---------------------------------------------------------------- resumen */
  let shown = null;
  function countTo(el, to) {
    const from = shown ?? to; shown = to;
    if (reduce || from === to || !el) { if (el) el.textContent = money(to); return; }
    const t0 = performance.now(), d = 480;
    const tick = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = money(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  const row = l => `<li class="is-${esc(l.status)}"><span>${esc(l.label)}</span><i></i><b>${esc(JADoc.amountText(l))}</b></li>`;
  function summary() {
    const box = $('#cz-sum'); if (!box) return;
    const q = quote(), has = q.total > 0, t = st.travel, T = K.travel;
    const base = q.lines.filter(l => l.group === 'base' || (l.group === 'coverage' && !/adicional/i.test(l.label)));
    const travel = q.lines.filter(l => l.group === 'travel');
    const extras = q.lines.filter(l => !base.includes(l) && !travel.includes(l));
    box.innerHTML = `<h3>Su cotización</h3><p class="cz-ticket__sub">${esc(q.title || cat().name)}${q.hours ? ` · ${q.hours} h` : ''}</p>
      <ul class="cz-ticket__rows">${base.map(row).join('')}
        ${q.included.length ? `<li class="is-inc"><details><summary>Incluye ${q.included.length} servicios ${ICON.chev}</summary><ul>${q.included.map(i => `<li>${esc(i.label)}${i.unit ? ` · ${esc(i.unit)}` : ''}</li>`).join('')}</ul></details></li>` : ''}
        ${extras.length ? `<li class="cz-ticket__g">Adicionales</li>${extras.map(row).join('')}` : ''}</ul>
      <div class="cz-ticket__loc"><p class="cz-ticket__g">Lugar del evento</p>
        <div class="cz-seg cz-seg--dark"><label class="${t.scope === 'local' ? 'is-on' : ''}"><input type="radio" name="cz-scope" value="local"${t.scope === 'local' ? ' checked' : ''}><span>${esc(T.local_area.split(',')[0])} y zona</span></label><label class="${t.scope === 'foraneo' ? 'is-on' : ''}"><input type="radio" name="cz-scope" value="foraneo"${t.scope === 'foraneo' ? ' checked' : ''}><span>Otra ciudad</span></label></div>
        ${t.scope === 'foraneo' ? `<div class="cz-seg cz-seg--dark cz-seg--sm"><label class="${t.mode === 'studio' ? 'is-on' : ''}"><input type="radio" name="cz-tmode" value="studio"${t.mode === 'studio' ? ' checked' : ''}><span>Viáticos: los cotiza el estudio</span></label><label class="${t.mode === 'client' ? 'is-on' : ''}"><input type="radio" name="cz-tmode" value="client"${t.mode === 'client' ? ' checked' : ''}><span>Los cubrimos nosotros</span></label></div>
          <ul class="cz-ticket__rows">${travel.map(row).join('')}</ul>` : ''}</div>
      <div class="cz-ticket__total"><span>Total</span><strong id="cz-total">${has || q.complete ? money(q.total) : '—'}</strong></div>
      ${has && q.deposit_pct ? `<div class="cz-ticket__dep"><span>Anticipo ${q.deposit_pct}%</span><b>${money(q.deposit)}</b><span>Saldo</span><b>${money(q.balance)}</b></div>` : ''}
      ${q.pending.length ? `<p class="cz-ticket__note">El estudio les confirma: ${esc(q.pending.join(', ').toLowerCase())}.</p>` : ''}
      <button class="cz-btn cz-btn--gold cz-btn--full" type="button" data-act="request">Solicitar mi cotización ${ARROW}</button>
      <button class="cz-link cz-ticket__more" type="button" data-act="breakdown">Ver desglose completo</button>`;
    if (has) countTo($('#cz-total'), q.total); else shown = null;
    const bar = $('#cz-bar-total'); if (bar) bar.textContent = has ? money(q.total) : '—';
  }
  function refresh(focusSel) {
    const y = scrollY, a = document.activeElement;
    const sel = focusSel || (a && a.dataset && (a.dataset.q ? `[data-q="${a.dataset.q}"][data-d="${a.dataset.d}"]` : a.dataset.hours ? `[data-hours="${a.dataset.hours}"]` : a.dataset.toggleStep ? `[data-toggle-step="${a.dataset.toggleStep}"]` : ''));
    renderCustom(); scrollTo(0, y);
    if (sel) { const n = $(sel); if (n && !n.disabled) n.focus({ preventScroll: true }); }
  }

  /* ================================================================ ventanas */
  function openDialog({ eyebrow = '', title = '', html = '', cls = '' } = {}) {
    const d = document.createElement('dialog');
    d.className = 'cz-dlg ' + cls; d.setAttribute('aria-labelledby', 'czd-t');
    d.innerHTML = `<div class="cz-dlg__box"><header class="cz-dlg__head"><div>${eyebrow ? `<p class="cz-eyebrow">${esc(eyebrow)}</p>` : ''}<h2 id="czd-t" class="cz-display">${title}</h2></div>
      <button type="button" class="cz-dlg__x" data-close aria-label="Cerrar">${ICON.close}</button></header><div class="cz-dlg__body">${html}</div></div>`;
    document.body.append(d);
    const opener = document.activeElement;
    const close = after => {
      if (d.classList.contains('is-closing')) return;
      d.classList.add('is-closing'); d.classList.remove('is-open');
      setTimeout(() => {
        d.close(); d.remove(); document.documentElement.classList.remove('cz-lock');
        if (typeof after === 'function') after(); else if (opener && opener.focus) opener.focus({ preventScroll: true });
      }, reduce ? 0 : 300);
    };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) close(); });
    let y0 = null; const box = $('.cz-dlg__box', d), headEl = $('.cz-dlg__head', d);
    headEl.addEventListener('pointerdown', e => { if (innerWidth < 640 && !e.target.closest('button')) { y0 = e.clientY; box.style.transition = 'none'; headEl.setPointerCapture(e.pointerId); } });
    headEl.addEventListener('pointermove', e => { if (y0 !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
    headEl.addEventListener('pointerup', e => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; box.style.transition = ''; box.style.transform = ''; if (dy > 110) close(); });
    d.showModal(); document.documentElement.classList.add('cz-lock');
    requestAnimationFrame(() => d.classList.add('is-open'));
    d.czClose = close;
    return d;
  }

  /* Elegir un paquete: pasa a la personalización. */
  function hirePackage(id) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    choosePackage(id); st.open = ''; renderCustom(); go('cotizar'); toast(`${p.name} elegido.`);
    track('select_package', { category: p.category, package_id: p.id, value: p.price, currency: 'MXN' }); track('begin_quote', { category: p.category, mode: 'package' });
    setTimeout(() => $('#cotizar .cz-step__btn')?.focus({ preventScroll: true }), reduce ? 0 : 500);
  }

  /* Ficha técnica: qué cubre el paquete, sin términos vagos. */
  const VIDEO_IDS = ['highlight-4', 'video-resumen', 'pelicula-1h', 'reel-vertical'];
  function specSheet(p) {
    const cv = p.coverage, rows = [], it = id => p.items.find(i => i.service === id);
    rows.push(['Servicio', E.COVERAGE_LABEL[cv.type]]);
    rows.push(['Horas', cv.label || (cv.hours ? `${cv.hours} horas de cobertura` : 'Según itinerario')]);
    const cams = [cv.photo_cams ? `${cv.photo_cams} de fotografía` : '', cv.video_cams ? `${cv.video_cams} de video` : ''].filter(Boolean).join(' · ');
    if (cams) rows.push(['Cámaras', cams]);
    const staff = [cv.photo_cams ? `${cv.photo_cams} fotógrafo${cv.photo_cams > 1 ? 's' : ''}` : '', cv.video_cams ? `${cv.video_cams} videógrafo${cv.video_cams > 1 ? 's' : ''}` : ''].filter(Boolean).join(' y ');
    if (staff) rows.push(['Personal', staff]);
    if (p.photos_edited) rows.push(['Fotografías editadas', `${p.photos_edited} fotografías finales`]);
    const vids = p.items.filter(i => VIDEO_IDS.includes(i.service)).map(i => { const s = svc(i.service); return s ? s.name + (i.detail ? ` · ${i.detail}` : '') : ''; }).filter(Boolean);
    if (cv.type !== 'photo' || vids.length) rows.push(['Video', vids.length ? vids.join(' + ') : 'Según paquete']);
    const prints = p.items.filter(i => { const s = svc(i.service); return s && s.group === 'entregas' && i.service !== 'entrega-digital'; }).map(i => { const s = svc(i.service); return s.pricing.type === 'block' ? `${i.qty} ${s.name.toLowerCase()}` : s.name; });
    rows.push(['Impresos y productos', prints.length ? prints.join(' · ') : 'No incluidos (se pueden agregar)']);
    rows.push(['Entrega', 'Galería digital privada' + (it('usb') ? ' + memoria USB' : '')]);
    const extras = p.items.filter(i => { const s = svc(i.service); return s && !VIDEO_IDS.includes(i.service) && s.group !== 'entregas'; }).map(i => svc(i.service).name);
    if (extras.length) rows.push(['Extras incluidos', extras.join(' · ')]);
    return `<dl class="cz-spec">${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  }

  /* «Ver detalles»: desglose completo y «Elegir este paquete». */
  function packageDialog(id) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    const pr = priceOf(p), dep = Math.round(pr * K.commercial.deposit_pct / 100);
    const cams = [p.coverage.photo_cams ? `${p.coverage.photo_cams} cámara${p.coverage.photo_cams > 1 ? 's' : ''} de fotografía` : '', p.coverage.video_cams ? `${p.coverage.video_cams} cámara${p.coverage.video_cams > 1 ? 's' : ''} de video` : ''].filter(Boolean).join(' · ');
    const d = openDialog({ eyebrow: `${tierName(p.tier)} · ${cat().name}`, title: esc(p.name), cls: 'cz-dlg--wide', html: `
      <div class="cz-pd">
        <div class="cz-pd__img"><img src="${esc(img(p.image))}" alt="${esc(p.image_alt || p.name)}" style="${pos(p)}"></div>
        <div class="cz-pd__copy">
          <p class="cz-pd__price"><strong>${priceHtml(p)}</strong> MXN</p>
          <dl class="cz-pd__pay"><div><dt>Anticipo ${K.commercial.deposit_pct}%</dt><dd>${money(dep)}</dd></div><div><dt>Saldo</dt><dd>${money(pr - dep)}</dd></div></dl>
          ${p.description ? `<p class="cz-lead">${esc(p.description)}</p>` : ''}
          ${specSheet(p)}
          <p class="cz-mini">Incluye</p>
          <ul class="cz-pd__list">${(p.text_items.length ? p.text_items : p.items.map(it => { const s = svc(it.service); return s ? s.name + (it.detail ? ' · ' + it.detail : '') : ''; }).filter(Boolean)).map(t => `<li><strong>${esc(t)}</strong></li>`).join('')}</ul>
          ${p.conditions ? `<p class="cz-note">${esc(p.conditions)}</p>` : ''}
          <div class="cz-pd__actions"><button class="cz-btn cz-btn--gold cz-btn--full" type="button" data-hire>Elegir este paquete ${ARROW}</button>
            <p class="cz-note">Después pueden agregar horas, complementos o entregas. ${esc(K.commercial.disclaimer)}</p></div>
        </div></div>` });
    $('[data-hire]', d).addEventListener('click', () => d.czClose(() => hirePackage(id)));;
  }
  function breakdownDialog() {
    const q = quote();
    const d = openDialog({ eyebrow: cat().name, title: `Desglose · <em>${esc(q.title || 'su selección')}</em>`, html: `
      ${q.included.length ? `<p class="cz-mini">Incluido</p><ul class="cz-bd__inc">${q.included.map(i => `<li>${ICON.check}<span>${esc(i.label)}${i.unit ? ` · ${esc(i.unit)}` : ''}</span></li>`).join('')}</ul>` : ''}
      ${JADoc.sections(q).map(s => `<p class="cz-mini">${esc(s.name)}</p><table class="cz-bd">${s.lines.map(l => `<tr class="is-${esc(l.status)}"><td>${esc(l.label)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</td><td>${esc(JADoc.amountText(l))}</td></tr>`).join('')}</table>`).join('')}
      <table class="cz-bd cz-bd--tot"><tr><td>Subtotal</td><td>${money(q.subtotal)}</td></tr>${q.discount ? `<tr><td>Descuento</td><td>−${money(q.discount)}</td></tr>` : ''}<tr class="big"><td>Total</td><td>${q.total || q.complete ? money(q.total) : '—'}</td></tr>
        ${q.total && q.deposit_pct ? `<tr><td>Anticipo (${q.deposit_pct}%)</td><td>${money(q.deposit)}</td></tr><tr><td>Saldo</td><td>${money(q.balance)}</td></tr>` : ''}</table>
      ${q.pending.length ? `<p class="cz-note">El estudio les confirma: ${esc(q.pending.join(', ').toLowerCase())}. No se suman al total hasta confirmarse.</p>` : ''}
      <p class="cz-note">${esc(K.commercial.disclaimer)}</p>
      <button class="cz-btn cz-btn--gold cz-btn--full" type="button" data-req>Solicitar mi cotización ${ARROW}</button>` });
    $('[data-req]', d).addEventListener('click', () => d.czClose(() => requestDialog()));
  }

  function requestDialog() {
    const q = quote(), local = st.travel.scope === 'local';
    const d = openDialog({ eyebrow: `${q.title || cat().name}${q.total ? ' · ' + money(q.total) : ''}`, title: 'Sus <em>datos</em>', html: `
      <form class="cz-form cz-form--2" id="cz-client" novalidate>
        <label class="cz-field"><span>Nombre *</span><input name="name" required maxlength="80" autocomplete="name"></label>
        <label class="cz-field"><span>WhatsApp *</span><input name="phone" required type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="10 dígitos"></label>
        <label class="cz-field"><span>Fecha del evento</span><input name="event_date" type="date" min="${new Date().toISOString().slice(0, 10)}"></label>
        <label class="cz-field"><span>Correo (opcional)</span><input name="email" type="email" maxlength="120" autocomplete="email"></label>
        <label class="cz-field"><span>Estado</span><select name="state"><option value="">Elijan</option>${STATES.map(s => `<option${local && s === 'Veracruz' ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="cz-field"><span>Ciudad</span><input name="city" maxlength="80" value="${local ? 'Xalapa' : ''}" autocomplete="address-level2"></label>
        <label class="cz-field"><span>Municipio</span><input name="municipality" maxlength="80"></label>
        <label class="cz-field"><span>Lugar del evento</span><input name="venue" maxlength="140" placeholder="Iglesia, salón o jardín"></label>
        <label class="cz-field cz-field--wide"><span>Comentarios</span><textarea name="comments" rows="2" maxlength="1200"></textarea></label>
        <label class="cz-hp" aria-hidden="true">No llenar<input name="website" tabindex="-1" autocomplete="off"></label>
        <p class="cz-form__err" role="alert" hidden></p>
        <div class="cz-field--wide cz-form__actions"><button class="cz-btn cz-btn--gold cz-btn--full" type="submit">Generar mi cotización ${ARROW}</button><p class="cz-note">${esc(K.commercial.disclaimer)}</p></div>
      </form>` });
    const f = $('#cz-client', d);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(f)), err = $('.cz-form__err', f), btn = $('[type=submit]', f);
      const bad = data.name.trim().length < 2 ? 'Escriban su nombre.' : data.phone.replace(/\D/g, '').length < 10 ? 'Escriban un WhatsApp de 10 dígitos.' : '';
      if (bad) { err.hidden = false; err.textContent = bad; (data.name.trim().length < 2 ? f.name : f.phone).focus(); return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Generando…';
      const customer = { name: data.name, phone: data.phone, email: data.email, event_date: data.event_date, state: data.state, city: data.city, municipality: data.municipality, venue: data.venue, comments: data.comments };
      let res = null;
      try {
        const r = await fetch(API + '/public/cotizaciones', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ selection: selection(), customer, website: data.website }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'No se pudo guardar la cotización.');
        res = j; track('quote_complete', { category: st.cat, mode: st.mode, value: j.result ? j.result.total : undefined, currency: 'MXN' });
      } catch (x) {
        if (/teléfono|nombre|categoría|muchas/i.test(x.message)) { err.hidden = false; err.textContent = x.message; btn.disabled = false; btn.innerHTML = `Generar mi cotización ${ARROW}`; return; }
      }
      const q2 = res && res.result ? res.result : quote();
      saved = { folio: res?.folio || '', created_at: res?.created_at || Date.now(), valid_until: res?.valid_until || Date.now() + K.commercial.validity_days * 86400000, customer, result: q2, category: cat().name, studio: K.studio, commercial: K.commercial, focus: st.mode !== 'package' ? st.focus : '', logo: { black: S.logos?.k || 'assets/img/logo-negro.png', white: S.logos?.w || 'assets/img/logo-blanco.png' } };
      d.czClose(() => doneDialog(!res));
    });
    setTimeout(() => f.name.focus(), 60);
  }
  function doneDialog(offline) {
    const s = saved, q = s.result;
    const d = openDialog({ eyebrow: s.folio ? `Folio ${s.folio}` : 'Cotización', title: `¡Listo, ${esc(s.customer.name.split(' ')[0])}!`, html: `
      <div class="cz-done"><p class="cz-done__total"><span>Total</span><strong>${q.total || q.complete ? money(q.total) : '—'}</strong>${q.total && q.deposit_pct ? `<small>Anticipo ${q.deposit_pct}%: ${money(q.deposit)} · Saldo ${money(q.balance)}</small>` : ''}</p>
        <p>${offline ? 'Pueden enviarla por WhatsApp o descargarla.' : `Folio <b>${esc(s.folio)}</b>, vigente hasta el ${esc(new Date(s.valid_until).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }))}.`} Envíenla por WhatsApp para confirmar disponibilidad.</p>
        <div class="cz-done__actions">
          <button class="cz-btn cz-btn--wa" type="button" data-doc="wa">${WA_ICON}<span>Enviar por WhatsApp</span></button>
          <button class="cz-btn cz-btn--line" type="button" data-doc="pdf">Descargar PDF</button>
          <button class="cz-btn cz-btn--line" type="button" data-doc="jpg">Descargar imagen</button></div>
        <p class="cz-note">${esc(K.commercial.disclaimer)}</p></div>` });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-doc]'); if (!b) return;
      if (b.dataset.doc === 'wa') window.open(`https://wa.me/${K.studio.whatsapp}?text=${encodeURIComponent(JADoc.text(s))}`, '_blank', 'noopener');
      if (b.dataset.doc === 'pdf') JADoc.print(s, root);
      if (b.dataset.doc === 'jpg') { b.disabled = true; try { await JADoc.jpg(s, root); toast('Imagen descargada.'); } catch { toast('No se pudo crear la imagen en este navegador.'); } b.disabled = false; }
    });
  }

  function toast(msg) {
    const t = $('#cz-toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('is-on'), 2600);
  }
  function go(id) { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
  function setCategory(id) {
    st.cat = id; st.mode = ''; st.pkg = ''; st.promo = ''; st.items = {}; st.removed.clear(); st.swaps = {};
    renderPackages(); renderCustom(); track('view_category', { category: id });
    history.replaceState(null, '', '?evento=' + encodeURIComponent(id) + location.hash);
  }

  /* ================================================================ eventos */
  function bind() {
    const content = $('#content');
    content.addEventListener('click', e => {
      const t = e.target;
      const tabB = t.closest('.cz-tabs [data-cat]'); if (tabB) { if (tabB.dataset.cat !== st.cat) setCategory(tabB.dataset.cat); return; }
      const ch = t.closest('[data-choose]'); if (ch) return packageDialog(ch.dataset.choose);
      const pb = t.closest('[data-pick]'); if (pb) return hirePackage(pb.dataset.pick);
      const pr = t.closest('[data-promo]'); if (pr) { st.mode = 'promo'; st.promo = pr.dataset.promo; st.pkg = ''; st.items = {}; renderCustom(); go('cotizar'); return; }
      const sb = t.closest('[data-start]'); if (sb) { track('begin_quote', { category: st.cat, mode: sb.dataset.start }); startCustom(sb.dataset.start); st.open = 'cobertura'; renderCustom(); go('cotizar'); return; }
      const ts = t.closest('[data-toggle-step]'); if (ts) return toggleStep(ts.dataset.toggleStep);
      const hb = t.closest('[data-hours]'); if (hb) { st.cov.hours = Number(hb.dataset.hours); refresh(); return; }
      const qb = t.closest('[data-q]');
      if (qb) {
        const k = qb.dataset.q, dl = Number(qb.dataset.d), c = cat();
        if (k === 'extra_hours') st.cov.extra_hours = Math.min(12, Math.max(0, st.cov.extra_hours + dl));
        else if (k === 'cov_hours') { const h0 = minHours(c, st.cov.type); st.cov.hours = Math.min(c.hours.max, Math.max(h0, st.cov.hours + dl)); }
        else if (k === 'photo_cams' || k === 'video_cams') { const p = curPkg(), kind = k.slice(0, 5), inc = p ? p.coverage[k] : 1; st.cov[k] = Math.min(Math.max(inc, c.cameras[kind].max), Math.max(inc, Math.max(inc, st.cov[k] || 0) + dl)); }
        else if (k.startsWith('svc:')) { const s = svc(k.slice(4)), inc = includedQty(s.id), cur = Math.max(inc, st.items[s.id] || 0); const nv = Math.min(s.qty.max, Math.max(inc, cur + dl * (s.qty.step || 1))); if (nv > inc) st.items[s.id] = nv; else delete st.items[s.id]; }
        refresh(); return;
      }
      const a = t.closest('[data-act]')?.dataset.act;
      if (a === 'request') return requestDialog();
      if (a === 'summary' || a === 'breakdown') return breakdownDialog();
      if (a === 'change') { go('paquetes'); return; }
      const acc = t.closest('.cz-acc__btn'); if (acc) { const open = acc.getAttribute('aria-expanded') !== 'true'; acc.setAttribute('aria-expanded', String(open)); acc.closest('.cz-acc').classList.toggle('is-open', open); }
    });
    content.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('.cz-tabs [data-cat]'); if (!b || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      const tabs = $$('.cz-tabs [data-cat]'), i = tabs.indexOf(b);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault(); tabs[n].focus(); setCategory(tabs[n].dataset.cat);
    });
    content.addEventListener('change', e => {
      const t = e.target;
      if (t.name === 'cz-cov') { st.cov.type = t.value; { const hl = hourList(cat(), t.value); if (!hl.includes(st.cov.hours)) st.cov.hours = hl.reduce((a, h) => Math.abs(h - st.cov.hours) < Math.abs(a - st.cov.hours) ? h : a, hl[0]); } st.cov.photo_cams = t.value === 'video' ? 0 : 1; st.cov.video_cams = t.value === 'photo' ? 0 : 1; refresh(`input[name="cz-cov"][value="${t.value}"]`); return; }
      if (t.name === 'cz-focus') { st.focus = t.value; return; }
      if (t.name === 'cz-scope') { st.travel.scope = t.value; summary(); $(`input[name="cz-scope"][value="${t.value}"]`)?.focus(); return; }
      if (t.name === 'cz-tmode') { st.travel.mode = t.value; summary(); $(`input[name="cz-tmode"][value="${t.value}"]`)?.focus(); return; }
      if (t.dataset.svc) { if (t.checked) { st.items[t.dataset.svc] = 1; track('add_service', { category: st.cat, service_id: t.dataset.svc }); } else delete st.items[t.dataset.svc]; refresh(`[data-svc="${t.dataset.svc}"]`); return; }
      if (t.dataset.remove) { t.checked ? st.removed.add(t.dataset.remove) : st.removed.delete(t.dataset.remove); delete st.swaps[t.dataset.remove]; refresh(`[data-remove="${t.dataset.remove}"]`); return; }
      if (t.dataset.swap) { if (t.value) st.swaps[t.dataset.swap] = t.value; else delete st.swaps[t.dataset.swap]; refresh(`[data-swap="${t.dataset.swap}"]`); }
    });
    addEventListener('resize', moveInk, { passive: true });
  }
  function toggleStep(id) {
    const sec = document.querySelector(`[data-step="${CSS.escape(id)}"]`); if (!sec) return;
    const open = !sec.classList.contains('is-open');
    $$('.cz-step.is-open').forEach(s => { if (s !== sec) { s.classList.remove('is-open'); $('.cz-step__btn', s).setAttribute('aria-expanded', 'false'); } });
    sec.classList.toggle('is-open', open); $('.cz-step__btn', sec).setAttribute('aria-expanded', String(open));
    st.open = open ? id : '';
    if (open) setTimeout(() => { const r = sec.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * .6) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, reduce ? 0 : 380);
  }

  /* ================================================================ animación */
  function split() {
    $$('[data-split]:not(.is-split)').forEach(h => {
      const walk = n => [...n.childNodes].forEach(c => {
        if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) f.append(w); else { const s = document.createElement('span'); s.className = 'w'; s.innerHTML = `<span>${esc(w)}</span>`; f.append(s); } }); c.replaceWith(f); }
        else if (c.nodeType === 1) walk(c);
      });
      walk(h); h.classList.add('is-split', 'rv-words');
      $$('.w > span', h).forEach((s, i) => s.style.setProperty('--i', i));
    });
  }
  let io = null;
  function reveal() {
    const els = $$('.rv:not(.is-in), .rv-mask:not(.is-in), .rv-words:not(.is-in)');
    if (reduce || !('IntersectionObserver' in window)) return els.forEach(n => n.classList.add('is-in'));
    io = io || new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { threshold: .08, rootMargin: '0px 0px -4% 0px' });
    els.forEach(n => io.observe(n));
  }
  function parallax() {
    if (reduce || !matchMedia('(pointer: fine)').matches || innerWidth < 900) return;
    let tick = false;
    const run = () => { tick = false; $$('[data-par]').forEach(n => { const r = n.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const k = Number(n.dataset.par) || .1; n.style.transform = `translate3d(0,${((r.top + r.height / 2 - innerHeight / 2) * -k).toFixed(1)}px,0) scale(${1 + k})`; }); };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true }); run();
  }
  /* Barra inferior en celular mientras se personaliza y el resumen no está a la vista. */
  function watchBar() {
    const bar = $('#cz-bar'); if (!('IntersectionObserver' in window)) return;
    let inSec = false, sumVis = false, so = null;
    const set = () => { bar.hidden = !(st.mode && inSec && !sumVis && innerWidth < 1024); };
    new IntersectionObserver(([e]) => { inSec = e.isIntersecting; set(); }).observe($('#cotizar'));
    const watchSum = () => { const s = $('#cz-sum'); if (so) so.disconnect(); sumVis = false; if (s) { so = new IntersectionObserver(([e]) => { sumVis = e.isIntersecting; set(); }); so.observe(s); } set(); };
    new MutationObserver(watchSum).observe($('#cotizar'), { childList: true, attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', set, { passive: true });
  }

  async function init() {
    K = await load();
    if (!K || !K.categories || !K.categories.length) { $('#content').innerHTML = '<section class="cz-sec"><p>No se pudo cargar el cotizador. Escríbannos por WhatsApp.</p></section>'; return; }
    const want = new URLSearchParams(location.search).get('evento');
    st.cat = K.categories.some(c => c.id === want) ? want : (K.categories.find(c => c.id === 'bodas') || K.categories[0]).id;
    render(); bind();
    if (location.hash && !['#paquetes', '#cotizar'].includes(location.hash)) { const target = document.getElementById(location.hash.slice(1)); if (target) setTimeout(() => target.scrollIntoView(), 300); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
