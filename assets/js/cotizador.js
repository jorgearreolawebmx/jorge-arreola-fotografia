/* Cotizador de precios y paquetes — Jorge Arreola Fotografía.
   El catálogo (categorías, paquetes, servicios, entregas, tarifas, viáticos, preguntas) se administra en
   el panel y llega desde la API; si no responde se usa assets/js/cotizador-data.js.
   Todas las cuentas las hace el motor compartido (assets/js/cotizador-engine.js), el mismo que usa el
   servidor para guardar la cotización. */
(() => {
  'use strict';
  const S = window.SITE || {}, root = document.body.dataset.root || '';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { money } = window.JADoc;
  const E = window.JAEngine;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((LOCAL ? (localStorage.getItem('ja_api') || 'http://localhost:8795/api/v2') : S.adminApi) || '').replace(/\/+$/, '');
  const img = u => !u ? '' : /^https?:/.test(u) ? u : root + u;
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const pad = n => String(n).padStart(2, '0');
  const ARROW = '<span class="cz-arr" aria-hidden="true">→</span>';
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
    vid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M16 10.5l5-3v9l-5-3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M12 11v6M12 7.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };
  const STATES = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];
  const COV = { photo: ['Fotografía', 'Cobertura fotográfica profesional Full Frame.', 'cam'], video: ['Video', 'Cobertura de video con una o varias cámaras.', 'vid'], combo: ['Fotografía + video', 'Ambos al mismo tiempo: las horas son compartidas.', 'both'] };
  const GROUP_STEPS = [
    ['personal', 'Personal', 'Fotógrafos, camarógrafos y asistentes adicionales.'],
    ['sesiones', 'Sesiones', 'Sesiones antes o después del evento.'],
    ['fotografia', 'Momentos y complementos de fotografía', 'Getting Ready, boda civil, detalles y decoración.'],
    ['edicion', 'Edición y cinematografía', 'Highlight, película, video documental y resolución de entrega.'],
    ['entregas', 'Productos de entrega', 'Impresiones, caja de madera, USB, disco duro y galería digital.'],
    ['adicionales', 'Complementos', 'Drone, invitación digital y otros servicios.']
  ];

  let K = null;
  const st = { cat: '', mode: 'package', pkg: '', promo: '', cov: { type: 'photo', hours: 3, photo_cams: 1, video_cams: 0, extra_hours: 0 }, focus: '', items: {}, removed: new Set(), swaps: {}, travel: { scope: 'local', mode: 'studio', state: '', city: '' }, open: 'paso-1' };
  let saved = null;          // última cotización guardada en el servidor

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
  const pkgs = () => K.packages.filter(p => p.category === st.cat).sort((a, b) => tierIdx(a.tier) - tierIdx(b.tier));
  const tierIdx = id => { const i = K.tiers.findIndex(t => t.id === id); return i < 0 ? 99 : i; };
  const tierName = id => (K.tiers.find(t => t.id === id) || {}).name || '';
  const svc = id => K.services.find(s => s.id === id);
  const forCat = s => s.addable !== false && (s.categories.includes('*') || s.categories.includes(st.cat));
  const groupSvcs = g => K.services.filter(s => s.group === g && forCat(s));
  const promos = () => K.promotions.filter(p => p.category === st.cat);
  const curPkg = () => st.mode === 'package' ? K.packages.find(p => p.id === st.pkg) : null;
  const includedQty = id => { const p = curPkg(); if (!p) return 0; const it = p.items.find(i => i.service === id); return it && !(it.mode === 'optional' && st.removed.has(id)) ? it.qty : 0; };
  const rateKnown = c => ['photo', 'video', 'combo'].some(k => (c.rates[k] || []).some(v => typeof v === 'number'));

  function selection() {
    return {
      category: st.cat, mode: st.mode, package: st.pkg, promo: st.promo, focus: st.focus,
      coverage: { ...st.cov }, items: { ...st.items }, removed: [...st.removed], swaps: { ...st.swaps },
      travel: { scope: st.travel.scope, mode: st.travel.mode }
    };
  }
  const quote = () => E.computeQuote(K, selection());

  function setCategory(id, { keepMode = false } = {}) {
    st.cat = id; const c = cat(), list = pkgs();
    st.items = {}; st.removed.clear(); st.swaps = {}; st.promo = '';
    st.focus = c.focus[0] || '';
    if (!keepMode || (st.mode === 'package' && !list.length)) st.mode = list.length ? 'package' : 'custom';
    if (st.mode === 'package') choosePackage((list.find(p => p.featured) || list[0]).id, false);
    else resetCoverage();
  }
  function resetCoverage() {
    const c = cat();
    st.cov = { type: st.cov.type || 'photo', hours: c.hours.default, photo_cams: 1, video_cams: 1, extra_hours: 0 };
    if (st.cov.type === 'photo') st.cov.video_cams = 0; if (st.cov.type === 'video') st.cov.photo_cams = 0;
  }
  function choosePackage(id, keepItems = true) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    st.mode = 'package'; st.pkg = id; st.removed.clear(); st.swaps = {};
    st.cov = { type: p.coverage.type, hours: p.coverage.hours, photo_cams: p.coverage.photo_cams, video_cams: p.coverage.video_cams, extra_hours: 0 };
    if (!keepItems) st.items = {};
    // Lo que el cliente ya había agregado y el paquete incluye se queda (el motor no lo cobra dos veces).
    for (const it of p.items) if (st.items[it.service] && st.items[it.service] <= it.qty) delete st.items[it.service];
  }

  /* ================================================================ vista general */
  const head = (sec, n, { light = false, center = false } = {}) => `<header class="cz-head${center ? ' cz-head--center' : ''}">
      <p class="cz-eyebrow"><span>${pad(n)}</span>${esc(sec.eyebrow)}</p>
      <h2 class="cz-display" data-split>${esc(sec.title)} ${sec.title_em ? `<em>${esc(sec.title_em)}</em>` : ''}</h2>
      ${sec.text ? `<p class="cz-lead">${nl(sec.text)}</p>` : ''}</header>`;

  function render() {
    const P = K.page, h = P.hero, s = K.studio;
    $('#content').innerHTML = `
    <section class="cz-hero" id="inicio">
      <div class="cz-hero__media rv-mask"><div class="cz-hero__img" data-par="0.12" style="background-image:url('${esc(img(h.image))}');background-position:${h.pos_x}% ${h.pos_y}%"></div></div>
      <div class="cz-hero__copy">
        <p class="cz-eyebrow cz-eyebrow--light rv">${esc(h.eyebrow)}</p>
        <h1 class="cz-display cz-display--xl" data-split>${esc(h.title)} ${h.title_em ? `<em>${esc(h.title_em)}</em>` : ''}</h1>
        ${h.text ? `<p class="cz-hero__text rv">${nl(h.text)}</p>` : ''}
        <div class="cz-hero__actions rv"><a class="cz-btn cz-btn--gold mag" href="#cotizador">Cotizar ahora ${ARROW}</a><a class="cz-btn cz-btn--ghost mag" href="#paquetes">Ver paquetes</a></div>
        <ul class="cz-hero__cats rv" aria-label="Tipos de evento">${K.categories.map(c => `<li><button type="button" data-cat="${esc(c.id)}" data-go="paquetes">${esc(c.name)}</button></li>`).join('')}</ul>
      </div>
      <p class="cz-hero__sig" aria-hidden="true">Full Frame · Editorial · Cine</p>
    </section>

    <nav class="cz-nav" aria-label="Secciones"><div class="cz-nav__in">
      <a href="#categorias">Eventos</a><a href="#paquetes">Paquetes</a><a href="#cotizador">Cotizar</a><a href="#mexico">Todo México</a><a href="#preguntas">Preguntas</a><a href="#contratacion">Contratación</a>
    </div></nav>

    <section class="cz-sec cz-intro cz-ivory">
      ${head(P.intro, 1)}
      <div class="cz-pillars">${P.intro.pillars.map((x, i) => `
        <article class="cz-pillar rv" style="--i:${i}"><div class="cz-pillar__img rv-mask">${x.image ? `<img src="${esc(img(x.image))}" alt="" loading="lazy" decoding="async">` : ''}</div>
          <span class="cz-num">${pad(i + 1)}</span><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></article>`).join('')}</div>
    </section>

    <section class="cz-sec cz-cats" id="categorias">
      <header class="cz-head"><p class="cz-eyebrow"><span>02</span>Tipos de evento</p><h2 class="cz-display" data-split>¿Qué vamos a <em>celebrar?</em></h2>
        <p class="cz-lead">Cada tipo de evento tiene su propio catálogo, paquetes y tarifas.</p></header>
      <div class="cz-catlist" role="tablist" aria-label="Tipo de evento">${K.categories.map((c, i) => `
        <button class="cz-cat rv" style="--i:${i}" type="button" role="tab" data-cat="${esc(c.id)}" aria-selected="${c.id === st.cat}">
          <span class="cz-cat__img"${c.image ? ` style="background-image:url('${esc(img(c.image))}')"` : ''}></span>
          <span class="cz-cat__txt"><small>${pad(i + 1)}</small><strong>${esc(c.name)}</strong><em>${esc(c.tagline)}</em></span></button>`).join('')}</div>
    </section>

    <section class="cz-sec cz-ivory" id="paquetes"></section>
    <section class="cz-sec cz-builder cz-ivory2" id="cotizador"></section>
    <section class="cz-sec cz-ivory" id="promociones" hidden></section>

    <section class="cz-national" id="mexico">
      <div class="cz-national__img rv-mask"><div data-par="0.1" style="background-image:url('${esc(img(P.national.image))}')"></div></div>
      <div class="cz-national__copy">
        <p class="cz-eyebrow cz-eyebrow--light rv">${esc(P.national.eyebrow)}</p>
        <h2 class="cz-display" data-split>${esc(P.national.title)} <em>${esc(P.national.title_em)}</em></h2>
        <p class="cz-lead rv">${nl(P.national.text)}</p>
        <ol class="cz-national__list rv">${K.travel.concepts.map((c, i) => `<li><span>${pad(i + 1)}</span>${esc(c.name)}</li>`).join('')}</ol>
        <a class="cz-btn cz-btn--gold mag rv" href="#paso-viaticos" data-open-step="viaticos">Cotizar fuera de Xalapa ${ARROW}</a>
      </div>
    </section>

    ${K.faqs.length ? `<section class="cz-sec cz-ivory" id="preguntas">
      <div class="cz-faqwrap">${head(P.faq, 5)}
        <div class="cz-faq">${K.faqs.map((f, i) => `
          <div class="cz-acc rv" style="--i:${i}"><h3><button type="button" class="cz-acc__btn" aria-expanded="false" aria-controls="faq-${esc(f.id)}" id="faqb-${esc(f.id)}"><span class="cz-num">${pad(i + 1)}</span><span>${esc(f.q)}</span><i>${ICON.plus}</i></button></h3>
            <div class="cz-acc__panel" id="faq-${esc(f.id)}" role="region" aria-labelledby="faqb-${esc(f.id)}"><div><p>${nl(f.a)}</p></div></div></div>`).join('')}</div></div>
    </section>` : ''}

    ${K.terms.length ? `<section class="cz-sec" id="contratacion">${head(P.terms, 6)}
      <div class="cz-terms">${K.terms.map((t, i) => `<article class="rv" style="--i:${i}"><span class="cz-num">${pad(i + 1)}</span><h3>${esc(t.title)}</h3><p>${nl(t.text)}</p></article>`).join('')}</div>
      ${P.terms.legal ? `<p class="cz-foot">${esc(P.terms.legal)}</p>` : ''}</section>` : ''}

    <section class="cz-sec cz-contact" id="contacto">
      <div>${head(P.contact, 7)}</div>
      <div class="cz-contact__card rv"><strong>${esc(s.name)}</strong>${s.address ? `<span>${esc(s.address)}</span>` : ''}${s.schedule ? `<span>${esc(s.schedule)}</span>` : ''}${s.note ? `<span>${esc(s.note)}</span>` : ''}${s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ''}
        <div class="cz-contact__btns">${s.whatsapp ? `<a class="cz-btn cz-btn--wa mag" href="https://wa.me/${esc(s.whatsapp)}?text=${encodeURIComponent('Hola, vi el cotizador de precios y paquetes y quiero información.')}" target="_blank" rel="noopener">WhatsApp ${esc(s.phone_display || '')}</a>` : ''}<a class="cz-btn cz-btn--line mag" href="#cotizador">Crear una cotización ${ARROW}</a></div></div>
    </section>

    <div class="cz-bar" id="cz-bar" hidden><button type="button" data-act="summary"><span>Total estimado</span><strong id="cz-bar-total">$0</strong></button><button class="cz-btn cz-btn--gold" type="button" data-act="request">Preparar cotización</button></div>`;
    $('#content').setAttribute('aria-busy', 'false');
    renderPackages(); renderBuilder(); renderPromos();
    split(); reveal(); parallax(); magnetic(); watchBar();
  }

  /* ================================================================ paquetes */
  function renderPackages() {
    const c = cat(), list = pkgs(), box = $('#paquetes');
    const elite = list.filter(p => p.featured), rest = list.filter(p => !p.featured);
    const price = p => p.promo_price !== null && p.promo_price !== undefined ? `<s>${money(p.price)}</s> ${money(p.promo_price)}` : money(p.price);
    const highlights = p => [p.coverage.label || (p.coverage.hours ? `${p.coverage.hours} horas de ${E.COVERAGE_LABEL[p.coverage.type].toLowerCase()}` : E.COVERAGE_LABEL[p.coverage.type]),
      ...p.items.map(i => { const s = svc(i.service); return s ? (s.pricing.type === 'block' ? `${i.qty} ${s.name.toLowerCase()}` : s.name) : ''; }), ...p.text_items].filter(Boolean);
    box.innerHTML = `${head({ ...K.page.packages, eyebrow: `${K.page.packages.eyebrow} · ${c.name}` }, 3)}
      ${list.length ? `
      <div class="cz-why rv"><button type="button" class="cz-link" data-act="why">${ICON.info} ¿Por qué nuestro trabajo cuesta lo que cuesta?</button></div>
      ${elite.map(p => `
        <article class="cz-elite rv" data-pkgcard="${esc(p.id)}">
          <div class="cz-elite__img rv-mask"><img src="${esc(img(p.image))}" alt="${esc(p.name)}" loading="lazy" decoding="async" data-par="0.06"></div>
          <div class="cz-elite__copy">
            <p class="cz-eyebrow cz-eyebrow--light"><span>${esc(tierName(p.tier))}</span>Paquete insignia</p>
            <h3 class="cz-display">${esc(p.name)}</h3>
            <p class="cz-lead">${esc(p.description || p.tagline)}</p>
            <ul class="cz-elite__list">${highlights(p).slice(0, 10).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <p class="cz-elite__price"><span>Inversión</span><strong>${price(p)}</strong><small>MXN · anticipo de ${money(Math.round((p.promo_price ?? p.price) * K.commercial.deposit_pct / 100))}</small></p>
            <div class="cz-elite__actions"><button class="cz-btn cz-btn--gold mag" type="button" data-pkg="${esc(p.id)}">Personalizar este paquete ${ARROW}</button><button class="cz-btn cz-btn--ghost" type="button" data-details="${esc(p.id)}">Ver detalles</button></div>
          </div>
        </article>`).join('')}
      ${rest.length ? `<div class="cz-pkgs">${rest.map((p, i) => `
        <article class="cz-pkg rv" style="--i:${i}" data-pkgcard="${esc(p.id)}">
          <div class="cz-pkg__img rv-mask"><img src="${esc(img(p.image))}" alt="${esc(p.name)}" loading="lazy" decoding="async"></div>
          <div class="cz-pkg__body"><p class="cz-tier">${esc(tierName(p.tier))}</p><h3>${esc(p.name)}</h3><p class="cz-pkg__tag">${esc(p.tagline)}</p>
            <p class="cz-pkg__price">${price(p)} <small>MXN</small></p>
            <ul class="cz-pkg__list">${highlights(p).slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <div class="cz-pkg__actions"><button class="cz-btn cz-btn--dark mag" type="button" data-pkg="${esc(p.id)}">Personalizar ${ARROW}</button><button class="cz-link" type="button" data-details="${esc(p.id)}">Ver detalles</button></div></div>
        </article>`).join('')}</div>` : ''}`
      : `<div class="cz-empty rv"><h3>Paquetes de ${esc(c.name.toLowerCase())} en preparación</h3><p>Mientras tanto, construyan su cobertura a la medida o escríbannos: les enviamos una propuesta para su evento.</p><a class="cz-btn cz-btn--dark" href="#cotizador">Construir mi cotización ${ARROW}</a></div>`}`;
    $$('.cz-cat', document).forEach(b => b.setAttribute('aria-selected', String(b.dataset.cat === st.cat)));
  }

  function renderPromos() {
    const box = $('#promociones'), list = promos();
    box.hidden = !list.length; if (!list.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<header class="cz-head"><p class="cz-eyebrow"><span>★</span>Promociones</p><h2 class="cz-display">Propuestas <em>especiales.</em></h2></header>
      <div class="cz-promos">${list.map(p => `<article class="cz-promo rv">${p.image ? `<div class="cz-promo__img rv-mask"><img src="${esc(img(p.image))}" alt="" loading="lazy"></div>` : ''}
        <div><h3>${esc(p.title)}</h3><p>${nl(p.description)}</p><p class="cz-pkg__price">${money(p.price)} <small>MXN</small></p>${p.end ? `<p class="cz-note">Vigente hasta el ${esc(JADoc.longDate(p.end))}.</p>` : ''}
          <button class="cz-btn cz-btn--dark" type="button" data-promo="${esc(p.id)}">Cotizar la promoción ${ARROW}</button></div></article>`).join('')}</div>`;
  }

  /* ================================================================ cotizador */
  const stepper = (key, val, min, max, label, sub = '') => `<div class="cz-stepper" role="group" aria-label="${esc(label)}">
      <button type="button" data-q="${esc(key)}" data-d="-1" aria-label="Menos ${esc(label)}"${val <= min ? ' disabled' : ''}>${ICON.minus}</button>
      <output aria-live="polite">${val}${sub ? `<small>${esc(sub)}</small>` : ''}</output>
      <button type="button" data-q="${esc(key)}" data-d="1" aria-label="Más ${esc(label)}"${val >= max ? ' disabled' : ''}>${ICON.plus}</button></div>`;
  const priceTag = s => {
    const p = s.pricing;
    if (p.type === 'custom') return 'A cotizar';
    if (p.type === 'block') return `${money(p.first_price ?? p.price)} · +${money(p.price)} c/${p.block_size}`;
    if (p.type === 'percent') return `${p.price}%`;
    if (p.price === null) return 'Por confirmar';
    return money(p.price) + (['unit', 'hour', 'person', 'camera'].includes(p.type) ? ` c/${p.unit_label || 'u.'}` : '');
  };

  function step(id, n, title, sub, body, { aside = '' } = {}) {
    const open = st.open === id;
    return `<section class="cz-step${open ? ' is-open' : ''}" id="paso-${id}" data-step="${id}">
      <h3 class="cz-step__h"><button type="button" class="cz-step__btn" aria-expanded="${open}" aria-controls="panel-${id}" data-toggle-step="${id}">
        <span class="cz-step__n">${pad(n)}</span><span class="cz-step__t">${esc(title)}<small>${esc(sub)}</small></span>${aside ? `<span class="cz-step__aside">${aside}</span>` : ''}<i>${ICON.chev}</i></button></h3>
      <div class="cz-step__panel" id="panel-${id}" role="region"><div><div class="cz-step__body">${body}</div></div></div></section>`;
  }

  function serviceRow(s) {
    const inc = includedQty(s.id), want = st.items[s.id] || 0, qty = Math.max(inc, want);
    const many = s.qty.max > 1, on = qty > 0;
    const det = s.details || s.description || s.image;
    const control = inc && !many
      ? `<span class="cz-inc">${ICON.check} Incluido</span>`
      : many ? stepper('svc:' + s.id, qty, inc, s.qty.max, s.name, s.pricing.unit_label || '')
        : `<label class="cz-switch"><input type="checkbox" data-svc="${esc(s.id)}"${on ? ' checked' : ''}><span aria-hidden="true"></span><em class="sr">${esc(s.name)}</em></label>`;
    const extraNote = inc && many ? `<small class="cz-row__inc">Incluidas en su paquete: ${inc}${want > inc ? ` · agregan ${want - inc}` : ''}</small>` : '';
    return `<div class="cz-row${on ? ' is-on' : ''}${inc ? ' is-inc' : ''}">
      ${s.image ? `<span class="cz-row__img" style="background-image:url('${esc(img(s.image))}')"></span>` : ''}
      <div class="cz-row__txt"><strong>${esc(s.name)}</strong>${s.description ? `<p>${esc(s.description)}</p>` : ''}${extraNote}
        ${det ? `<button type="button" class="cz-link cz-link--sm" data-svcinfo="${esc(s.id)}">Detalles</button>` : ''}</div>
      <em class="cz-row__price">${inc && !many ? 'Incluido' : esc(priceTag(s))}</em>${control}</div>`;
  }

  function renderBuilder() {
    const c = cat(), list = pkgs(), P = K.page.builder, q = quote();
    const p = curPkg();
    let n = 0; const steps = [];
    const modes = [
      list.length ? ['package', 'Personalizar un paquete', 'Partir de un paquete y ajustarlo'] : null,
      ['custom', 'Construir desde cero', 'Elegir cada servicio'],
      ['hours', 'Solo horas', 'Cotizar únicamente la cobertura']
    ].filter(Boolean);

    if (st.mode === 'package' && p) {
      steps.push(step('1', ++n, 'Paquete', p.name, `<div class="cz-pkpick">${list.map(x => `
          <label class="cz-pk${x.id === st.pkg ? ' is-on' : ''}"><input type="radio" name="cz-pkg" value="${esc(x.id)}"${x.id === st.pkg ? ' checked' : ''}>
            <span class="cz-pk__img" style="background-image:url('${esc(img(x.image))}')"></span><span class="cz-pk__t"><small>${esc(tierName(x.tier))}</small><strong>${esc(x.name)}</strong></span><em>${money(x.promo_price ?? x.price)}</em><span class="cz-ok">${ICON.check}</span></label>`).join('')}</div>
        <div class="cz-incl"><p class="cz-mini">Lo que incluye ${esc(p.name)}</p><ul>
          ${p.items.map(it => { const s = svc(it.service); if (!s) return ''; const removed = st.removed.has(it.service), swapped = st.swaps[it.service];
            return `<li class="${removed ? 'is-removed' : ''}"><span>${ICON.check}</span><div><strong>${esc(s.name)}${s.pricing.type === 'block' ? ` · ${it.qty} ${esc(s.pricing.unit_label)}` : ''}</strong>
              ${it.mode === 'mandatory' ? '<small>Incluido · forma parte del paquete</small>' : ''}
              ${it.mode === 'optional' ? `<label class="cz-mini-check"><input type="checkbox" data-remove="${esc(it.service)}"${removed ? ' checked' : ''}> No lo necesito${it.credit ? ` (−${money(it.credit)})` : ''}</label>` : ''}
              ${it.alternatives.length && !removed ? `<label class="cz-mini-sel">Cambiar por <select data-swap="${esc(it.service)}"><option value="">${esc(s.name)} (incluido)</option>${it.alternatives.map(a => { const x = svc(a); return x ? `<option value="${esc(a)}"${swapped === a ? ' selected' : ''}>${esc(x.name)}${x.pricing.price !== null ? ` · +${money(Math.max(0, (E.serviceCost(x, 1) || 0) - (E.serviceCost(s, 1) || 0)))}` : ''}</option>` : ''; }).join('')}</select></label>` : ''}
              </div></li>`; }).join('')}
          ${p.text_items.map(t => `<li><span>${ICON.check}</span><div><strong>${esc(t)}</strong></div></li>`).join('')}</ul>
          ${p.conditions ? `<p class="cz-note">${esc(p.conditions)}</p>` : ''}</div>`, { aside: money(p.promo_price ?? p.price) }));
      const xr = c.extra_hour[p.coverage.type];
      steps.push(step('2', ++n, 'Horas y cámaras', 'Amplíen la cobertura del paquete', `
        <div class="cz-line"><div><strong>Horas adicionales</strong><small>${p.coverage.label ? esc(p.coverage.label) + ' · ' : ''}${xr !== null ? money(xr) + ' por hora de ' + E.COVERAGE_LABEL[p.coverage.type].toLowerCase() : 'Tarifa por confirmar con el estudio'}</small></div>
          ${stepper('extra_hours', st.cov.extra_hours, 0, 12, 'horas adicionales', 'h')}</div>
        ${camerasBody(c, p.coverage.photo_cams, p.coverage.video_cams)}`));
    } else {
      steps.push(step('1', ++n, 'Tipo de cobertura', E.COVERAGE_LABEL[st.cov.type], `<div class="cz-cov">${Object.entries(COV).map(([k, [t, d, ic]]) => `
          <label class="cz-covc${st.cov.type === k ? ' is-on' : ''}"><input type="radio" name="cz-cov" value="${k}"${st.cov.type === k ? ' checked' : ''}>
            <span class="cz-covc__ico">${ic === 'both' ? ICON.cam + ICON.vid : ICON[ic]}</span><strong>${t}</strong><small>${d}</small><span class="cz-ok">${ICON.check}</span></label>`).join('')}</div>
        <button type="button" class="cz-link" data-act="diff">${ICON.info} Diferencias entre coberturas</button>`));
      const hrs = []; for (let h = c.hours.min; h <= Math.min(c.hours.max, 10); h++) hrs.push(h);
      const r = E.coverageRate(c, st.cov.type, st.cov.hours);
      steps.push(step('2', ++n, 'Duración', `${st.cov.hours} horas${st.cov.type === 'combo' ? ' compartidas' : ''}`, `
        <div class="cz-hours">${hrs.map(h => `<button type="button" class="cz-chip${h === st.cov.hours ? ' is-on' : ''}" data-hours="${h}" aria-pressed="${h === st.cov.hours}">${h} h</button>`).join('')}
          <div class="cz-hours__more">${stepper('hours', st.cov.hours, c.hours.min, 24, 'horas', 'horas')}</div></div>
        <p class="cz-rate">${r !== null ? `<strong>${money(r)}</strong> por ${st.cov.hours} horas de ${E.COVERAGE_LABEL[st.cov.type].toLowerCase()} · ≈ ${money(Math.round(r / st.cov.hours))} por hora` : `<strong>Tarifa por confirmar</strong> · el estudio les confirma el precio de esta duración.`}</p>
        ${st.cov.type === 'combo' ? `<p class="cz-note">${ICON.info} Horas compartidas: ${st.cov.hours} horas son ${st.cov.hours} horas de fotografía y video al mismo tiempo, no ${st.cov.hours} de cada servicio.</p>` : ''}
        ${c.focus.length ? `<p class="cz-mini">¿Qué parte del evento cubrimos?</p><div class="cz-chips">${c.focus.map(f => `<label class="cz-chip2"><input type="radio" name="cz-focus" value="${esc(f)}"${f === st.focus ? ' checked' : ''}><span>${esc(f)}</span></label>`).join('')}</div>` : ''}`,
        { aside: r !== null ? money(r) : 'Por confirmar' }));
      steps.push(step('3', ++n, 'Cámaras', 'Una incluida por servicio', camerasBody(c, st.cov.type !== 'video' ? 1 : 0, st.cov.type !== 'photo' ? 1 : 0)));
    }
    if (st.mode !== 'hours') for (const [g, t, d] of GROUP_STEPS) {
      const ss = groupSvcs(g);
      if (!ss.length) continue;
      const count = ss.filter(s => (st.items[s.id] || 0) > includedQty(s.id)).length;
      steps.push(step(g, ++n, t, d, `<div class="cz-rows">${ss.map(serviceRow).join('')}</div>`, { aside: count ? `${count} agregado${count > 1 ? 's' : ''}` : '' }));
    }
    steps.push(step('viaticos', ++n, 'Ubicación y viáticos', st.travel.scope === 'foraneo' ? `Fuera de ${K.travel.local_area}` : K.travel.local_area, travelBody()));

    $('#cotizador').innerHTML = `${head(P, 4)}
      <div class="cz-modes" role="tablist" aria-label="¿Cómo quieren cotizar?">${modes.map(([k, t, d]) => `<button type="button" role="tab" class="cz-mode${st.mode === k || (k === 'package' && st.mode === 'promo') ? ' is-on' : ''}" aria-selected="${st.mode === k}" data-mode="${k}"><strong>${t}</strong><small>${d}</small></button>`).join('')}</div>
      ${st.mode === 'promo' ? promoBanner() : ''}
      <div class="cz-bgrid">
        <div class="cz-steps">${st.mode === 'promo' ? '' : steps.join('')}
          ${!rateKnown(c) && st.mode !== 'package' ? `<p class="cz-note cz-note--box">${ICON.info} Las tarifas de ${esc(c.name.toLowerCase())} se confirman directamente con el estudio. Armen su solicitud y les enviamos la propuesta.</p>` : ''}</div>
        <aside class="cz-ticket" id="cz-sum" aria-live="polite"></aside>
      </div>`;
    summary(q);
  }

  function promoBanner() {
    const p = K.promotions.find(x => x.id === st.promo); if (!p) return '';
    return `<div class="cz-promo-on">${p.image ? `<span style="background-image:url('${esc(img(p.image))}')"></span>` : ''}<div><small>Promoción elegida</small><strong>${esc(p.title)}</strong></div><button class="cz-link" type="button" data-mode="${pkgs().length ? 'package' : 'custom'}">Cambiar</button></div>`;
  }

  function camerasBody(c, incP, incV) {
    const row = (kind, inc, val) => {
      const cfg = c.cameras[kind], extra = Math.max(0, val - inc);
      return `<div class="cz-line"><div><strong>${kind === 'photo' ? ICON.cam + ' Cámaras de fotografía' : ICON.vid + ' Cámaras de video'}</strong>
          <small>${inc} incluida${inc > 1 ? 's' : ''} · adicional: ${cfg.price !== null ? money(cfg.price) + (cfg.operator_included ? ' con operador' : ' + operador') : 'por confirmar'} · hasta ${Math.max(inc, cfg.max)}</small></div>
        ${stepper(kind + '_cams', val, inc, Math.max(inc, cfg.max), kind === 'photo' ? 'cámaras de fotografía' : 'cámaras de video')}
        ${extra ? `<em class="cz-line__amt">${cfg.price !== null ? '+' + money(extra * cfg.price) : 'Por confirmar'}</em>` : ''}</div>`;
    };
    return (incP ? row('photo', incP, Math.max(incP, st.cov.photo_cams || 0)) : '') + (incV ? row('video', incV, Math.max(incV, st.cov.video_cams || 0)) : '') +
      `<p class="cz-note">${ICON.info} No toda cámara adicional implica más personal: en cada caso se indica si incluye operador.</p>`;
  }

  function travelBody() {
    const t = st.travel, T = K.travel;
    return `<div class="cz-cov cz-cov--2">
        <label class="cz-covc${t.scope === 'local' ? ' is-on' : ''}"><input type="radio" name="cz-scope" value="local"${t.scope === 'local' ? ' checked' : ''}><strong>${esc(T.local_area)}</strong><small>Sin viáticos.</small><span class="cz-ok">${ICON.check}</span></label>
        <label class="cz-covc${t.scope === 'foraneo' ? ' is-on' : ''}"><input type="radio" name="cz-scope" value="foraneo"${t.scope === 'foraneo' ? ' checked' : ''}><strong>Otra ciudad o estado</strong><small>Cualquier parte de México.</small><span class="cz-ok">${ICON.check}</span></label></div>
      ${t.scope === 'foraneo' ? `<p class="cz-note">${esc(T.intro)}</p>
        <div class="cz-form cz-form--2"><label class="cz-field"><span>Estado</span><select id="cz-state"><option value="">Elijan el estado</option>${STATES.map(s => `<option${s === t.state ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
          <label class="cz-field"><span>Ciudad o municipio</span><input id="cz-city" value="${esc(t.city)}" maxlength="80" placeholder="Ej. San Pedro Cholula" autocomplete="address-level2"></label></div>
        <p class="cz-mini">¿Quién cubre transporte, hospedaje y alimentación?</p>
        <div class="cz-cov cz-cov--2">
          <label class="cz-covc${t.mode === 'studio' ? ' is-on' : ''}"><input type="radio" name="cz-tmode" value="studio"${t.mode === 'studio' ? ' checked' : ''}><strong>A · Los cotiza el estudio</strong><small>${esc(T.studio_text)}</small><span class="cz-ok">${ICON.check}</span></label>
          <label class="cz-covc${t.mode === 'client' ? ' is-on' : ''}"><input type="radio" name="cz-tmode" value="client"${t.mode === 'client' ? ' checked' : ''}><strong>B · Nosotros los proporcionamos</strong><small>${esc(T.client_text)}</small><span class="cz-ok">${ICON.check}</span></label></div>` : ''}`;
  }

  /* ---------------------------------------------------------------- resumen */
  let shown = null;
  function countTo(el, to) {
    const from = shown ?? to; shown = to;
    if (reduce || from === to || !el) { if (el) el.textContent = money(to); return; }
    const t0 = performance.now(), d = 520;
    const tick = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = money(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  function summary(q = quote()) {
    const sec = JADoc.sections(q), has = q.total > 0;
    $('#cz-sum').innerHTML = `<div class="cz-ticket__top"><span>${esc(K.studio.name)}</span><span>${esc(cat().name)}</span></div>
      <h3>Su presupuesto</h3><p class="cz-ticket__sub">${esc(q.title || 'Elijan sus servicios')}${q.hours ? ` · ${q.hours} h` : ''}</p>
      ${q.included.length ? `<details class="cz-ticket__inc"><summary>Incluye ${q.included.length} conceptos ${ICON.chev}</summary><ul>${q.included.map(i => `<li>${esc(i.label)}${i.unit ? ` · ${esc(i.unit)}` : ''}</li>`).join('')}</ul></details>` : ''}
      <div class="cz-ticket__rows">${sec.map(s => `<p class="cz-ticket__g">${esc(s.name)}</p><ul>${s.lines.map(l => `<li class="is-${l.status}"><span>${esc(l.label)}</span><i></i><b>${esc(JADoc.amountText(l))}</b></li>`).join('')}</ul>`).join('')}</div>
      <div class="cz-ticket__cut" aria-hidden="true"></div>
      <div class="cz-ticket__total"><span>Total estimado</span><strong id="cz-total">${has || q.complete ? money(q.total) : 'Por confirmar'}</strong>${q.pending.length && has ? '<small>+ conceptos por confirmar</small>' : ''}</div>
      ${has && q.deposit_pct ? `<div class="cz-ticket__dep"><span>Anticipo ${q.deposit_pct}%</span><b>${money(q.deposit)}</b><span>Saldo</span><b>${money(q.balance)}</b></div>` : ''}
      ${q.pending.length ? `<p class="cz-ticket__note">Por confirmar: ${esc(q.pending.join(', '))}.</p>` : ''}
      <button class="cz-btn cz-btn--gold cz-btn--full" type="button" data-act="request">Preparar mi cotización ${ARROW}</button>
      <div class="cz-ticket__links"><button class="cz-link" type="button" data-act="breakdown">Ver desglose</button><button class="cz-link" type="button" data-act="reset">Empezar de nuevo</button></div>
      <p class="cz-ticket__ff">${ICON.cam} ${esc(K.commercial.fullframe)}</p>`;
    if (has) countTo($('#cz-total'), q.total); else shown = null;
    const bar = $('#cz-bar-total'); if (bar) bar.textContent = has ? money(q.total) : 'Por confirmar';
    const el = $('#cz-sum'); if (el && !reduce) { el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); }
  }

  /* Vuelve a pintar el cotizador sin que la página salte. */
  function refresh(focusSel) {
    const y = scrollY, a = document.activeElement, sel = focusSel || (a && a.dataset && (a.dataset.q ? `[data-q="${a.dataset.q}"][data-d="${a.dataset.d}"]` : a.dataset.hours ? `[data-hours="${a.dataset.hours}"]` : a.dataset.toggleStep ? `[data-toggle-step="${a.dataset.toggleStep}"]` : ''));
    renderBuilder(); scrollTo(0, y);
    if (sel) { const n = $(sel); if (n && !n.disabled) n.focus({ preventScroll: true }); }
  }

  /* ================================================================ ventanas (dialog) */
  function openDialog({ eyebrow = '', title = '', html = '', cls = '', onClose } = {}) {
    const d = document.createElement('dialog');
    d.className = 'cz-dlg ' + cls;
    d.setAttribute('aria-labelledby', 'czd-t');
    d.innerHTML = `<div class="cz-dlg__box"><header class="cz-dlg__head"><div>${eyebrow ? `<p class="cz-eyebrow">${esc(eyebrow)}</p>` : ''}<h2 id="czd-t" class="cz-display">${title}</h2></div>
      <button type="button" class="cz-dlg__x" data-close aria-label="Cerrar">${ICON.close}</button></header><div class="cz-dlg__body">${html}</div></div>`;
    document.body.append(d);
    const opener = document.activeElement;
    const close = () => {
      if (d.classList.contains('is-closing')) return;
      d.classList.add('is-closing'); d.classList.remove('is-open');
      setTimeout(() => { d.close(); d.remove(); document.documentElement.classList.remove('cz-lock'); opener && opener.focus && opener.focus({ preventScroll: true }); onClose && onClose(); }, reduce ? 0 : 320);
    };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) close(); });
    // Panel inferior deslizable en celular: arrastrar hacia abajo para cerrar.
    let y0 = null; const box = $('.cz-dlg__box', d), headEl = $('.cz-dlg__head', d);
    headEl.addEventListener('pointerdown', e => { if (innerWidth < 720) { y0 = e.clientY; box.style.transition = 'none'; headEl.setPointerCapture(e.pointerId); } });
    headEl.addEventListener('pointermove', e => { if (y0 !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
    headEl.addEventListener('pointerup', e => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; box.style.transition = ''; box.style.transform = ''; if (dy > 110) close(); });
    d.showModal(); document.documentElement.classList.add('cz-lock');
    requestAnimationFrame(() => d.classList.add('is-open'));
    d.czClose = close;
    return d;
  }

  function packageDialog(id) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    const imgs = [p.image, ...(p.gallery || [])].filter(Boolean);
    const d = openDialog({ eyebrow: `${tierName(p.tier)} · ${cat().name}`, title: `${esc(p.name)}`, cls: 'cz-dlg--wide', html: `
      <div class="cz-pd">
        <div class="cz-pd__gal">${imgs.map((u, i) => `<button type="button" class="cz-pd__img${i ? '' : ' is-main'}" data-zoom="${esc(img(u))}" aria-label="Ampliar foto ${i + 1}"><img src="${esc(img(u))}" alt="" loading="lazy"></button>`).join('')}</div>
        <div class="cz-pd__copy">
          <p class="cz-lead">${esc(p.description || p.tagline)}</p>
          <p class="cz-pd__price">${p.promo_price !== null && p.promo_price !== undefined ? `<s>${money(p.price)}</s> ` : ''}<strong>${money(p.promo_price ?? p.price)}</strong> MXN<small>Anticipo de referencia del ${K.commercial.deposit_pct}%: ${money(Math.round((p.promo_price ?? p.price) * K.commercial.deposit_pct / 100))}</small></p>
          <p class="cz-mini">Cobertura</p><p>${esc(p.coverage.label || E.COVERAGE_LABEL[p.coverage.type])}${p.coverage.photo_cams ? ` · ${p.coverage.photo_cams} cámara${p.coverage.photo_cams > 1 ? 's' : ''} de fotografía` : ''}${p.coverage.video_cams ? ` · ${p.coverage.video_cams} cámara${p.coverage.video_cams > 1 ? 's' : ''} de video` : ''}</p>
          <p class="cz-mini">Incluye</p>
          <ul class="cz-pd__list">${p.items.map(it => { const s = svc(it.service); return s ? `<li><strong>${esc(s.name)}${s.pricing.type === 'block' ? ` · ${it.qty} ${esc(s.pricing.unit_label)}` : ''}</strong>${s.description ? `<span>${esc(s.description)}</span>` : ''}${it.mode !== 'mandatory' ? `<em>${it.mode === 'optional' ? 'Opcional' : 'Sustituible'}</em>` : ''}</li>` : ''; }).join('')}
            ${p.text_items.map(t => `<li><strong>${esc(t)}</strong></li>`).join('')}</ul>
          ${p.conditions ? `<p class="cz-mini">Condiciones</p><p class="cz-note">${esc(p.conditions)}</p>` : ''}
          <div class="cz-pd__actions"><button class="cz-btn cz-btn--gold" type="button" data-pkg="${esc(p.id)}" data-close>Personalizar este paquete ${ARROW}</button><button class="cz-link" type="button" data-act="why">¿Por qué este precio?</button></div>
        </div></div>` });
    d.addEventListener('click', e => {
      const z = e.target.closest('[data-zoom]'); if (z) { const m = $('.cz-pd__img.is-main', d); $$('.cz-pd__img', d).forEach(b => b.classList.toggle('is-main', b === z)); if (m !== z) z.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      const b = e.target.closest('[data-pkg]'); if (b) usePackage(b.dataset.pkg);
      if (e.target.closest('[data-act="why"]')) whyDialog();
    });
  }

  function whyDialog() {
    openDialog({ eyebrow: 'La razón del precio', title: '¿Por qué nuestro trabajo <em>cuesta lo que cuesta?</em>', html: `<div class="cz-why-list">${K.faqs.slice(0, 5).map((f, i) => `<article><span class="cz-num">${pad(i + 1)}</span><h3>${esc(f.q)}</h3><p>${nl(f.a)}</p></article>`).join('')}</div>` });
  }
  function diffDialog() {
    openDialog({ eyebrow: 'Coberturas', title: 'Diferencias entre <em>coberturas</em>', html: `<div class="cz-diff">
      <article><span>${ICON.cam}</span><h3>Fotografía</h3><p>Imágenes individuales con dirección, composición e iluminación profesional. Cámaras Full Frame y edición de autor.</p></article>
      <article><span>${ICON.vid}</span><h3>Video</h3><p>Una historia audiovisual con movimiento, sonido, montaje y ritmo. Con una cámara se registran los momentos principales; con varias, se suman ángulos y escenas.</p></article>
      <article><span>${ICON.cam}${ICON.vid}</span><h3>Fotografía + video</h3><p>Ambos servicios coordinados durante las mismas horas. La tarifa es conjunta: no se cobran las horas dos veces.</p></article>
      <article><span>×3</span><h3>Multicámara</h3><p>Más cámaras y operadores permiten ceremonia, invitados y detalles al mismo tiempo, y una edición con más variedad.</p></article></div>` });
  }
  function serviceDialog(id) {
    const s = svc(id); if (!s) return;
    openDialog({ eyebrow: priceTag(s), title: esc(s.name), html: `${s.image ? `<img class="cz-dlg__img" src="${esc(img(s.image))}" alt="" loading="lazy">` : ''}${s.description ? `<p class="cz-lead">${esc(s.description)}</p>` : ''}${s.details ? `<p>${nl(s.details)}</p>` : ''}${s.note ? `<p class="cz-note">${esc(s.note)}</p>` : ''}` });
  }
  function breakdownDialog() {
    const q = quote();
    openDialog({ eyebrow: cat().name, title: `Desglose · <em>${esc(q.title || 'su selección')}</em>`, html: breakdownHtml(q) });
  }
  function breakdownHtml(q) {
    return `${q.included.length ? `<p class="cz-mini">Incluido</p><ul class="cz-bd__inc">${q.included.map(i => `<li>${ICON.check}<span>${esc(i.label)}${i.unit ? ` · ${esc(i.unit)}` : ''}</span></li>`).join('')}</ul>` : ''}
      ${JADoc.sections(q).map(s => `<p class="cz-mini">${esc(s.name)}</p><table class="cz-bd">${s.lines.map(l => `<tr class="is-${l.status}"><td>${esc(l.label)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</td><td>${esc(JADoc.amountText(l))}</td></tr>`).join('')}</table>`).join('')}
      <table class="cz-bd cz-bd--tot"><tr><td>Subtotal</td><td>${money(q.subtotal)}</td></tr>${q.discount ? `<tr><td>Descuento</td><td>−${money(q.discount)}</td></tr>` : ''}<tr class="big"><td>Total</td><td>${q.total || q.complete ? money(q.total) : 'Por confirmar'}</td></tr>
        ${q.total && q.deposit_pct ? `<tr><td>Anticipo (${q.deposit_pct}%)</td><td>${money(q.deposit)}</td></tr><tr><td>Saldo</td><td>${money(q.balance)}</td></tr>` : ''}</table>
      ${q.pending.length ? `<p class="cz-note">Por confirmar: ${esc(q.pending.join(', '))}. No se suman al total hasta que el estudio los confirme.</p>` : ''}
      <p class="cz-note">${esc(K.commercial.disclaimer)}</p>`;
  }

  /* ---------------------------------------------------------------- datos del cliente y envío */
  function requestDialog() {
    const q = quote(), t = st.travel;
    const d = openDialog({ eyebrow: `${cat().name} · ${q.total ? money(q.total) : 'por confirmar'}`, title: 'Unos datos para preparar <em>su cotización.</em>', html: `
      <form class="cz-form cz-form--2" id="cz-client" novalidate>
        <label class="cz-field"><span>Nombre *</span><input name="name" required maxlength="80" autocomplete="name" placeholder="Nombre y apellido"></label>
        <label class="cz-field"><span>Teléfono / WhatsApp *</span><input name="phone" required type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="10 dígitos"></label>
        <label class="cz-field"><span>Correo electrónico (opcional)</span><input name="email" type="email" maxlength="120" autocomplete="email"></label>
        <label class="cz-field"><span>Fecha del evento</span><input name="event_date" type="date" min="${new Date().toISOString().slice(0, 10)}"></label>
        <label class="cz-field"><span>Estado</span><select name="state"><option value="">Elijan</option>${STATES.map(s => `<option${s === (t.scope === 'foraneo' ? t.state : 'Veracruz') ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="cz-field"><span>Ciudad</span><input name="city" maxlength="80" value="${esc(t.scope === 'foraneo' ? t.city : '')}" autocomplete="address-level2"></label>
        <label class="cz-field"><span>Municipio</span><input name="municipality" maxlength="80"></label>
        <label class="cz-field"><span>Lugar del evento</span><input name="venue" maxlength="140" placeholder="Iglesia, salón o jardín"></label>
        <label class="cz-field cz-field--wide"><span>Comentarios</span><textarea name="comments" rows="3" maxlength="1200" placeholder="Horarios, itinerario o lo que quieran contarnos."></textarea></label>
        <label class="cz-hp" aria-hidden="true">No llenar<input name="website" tabindex="-1" autocomplete="off"></label>
        <p class="cz-form__err" role="alert" hidden></p>
        <div class="cz-field--wide cz-form__actions"><button class="cz-btn cz-btn--gold" type="submit">Generar cotización ${ARROW}</button><p class="cz-note">${esc(K.commercial.disclaimer)}</p></div>
      </form>` });
    const f = $('#cz-client', d);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(f)), err = $('.cz-form__err', f), btn = $('[type=submit]', f);
      const bad = data.name.trim().length < 2 ? 'Escriban su nombre.' : data.phone.replace(/\D/g, '').length < 10 ? 'Escriban un teléfono de 10 dígitos.' : '';
      if (bad) { err.hidden = false; err.textContent = bad; (data.name.trim().length < 2 ? f.name : f.phone).focus(); return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Generando…';
      const customer = { name: data.name, phone: data.phone, email: data.email, event_date: data.event_date, state: data.state, city: data.city, municipality: data.municipality, venue: data.venue, comments: data.comments };
      let res = null;
      try {
        const r = await fetch(API + '/public/cotizaciones', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ selection: selection(), customer, website: data.website }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'No se pudo guardar la cotización.');
        res = j;
      } catch (x) {
        if (/teléfono|nombre|categoría|muchas/i.test(x.message)) { err.hidden = false; err.textContent = x.message; btn.disabled = false; btn.innerHTML = `Generar cotización ${ARROW}`; return; }
        res = null;    // sin conexión: la cotización se genera en el navegador sin folio
      }
      const q = res && res.result ? res.result : quote();
      saved = { folio: res?.folio || '', created_at: res?.created_at || Date.now(), valid_until: res?.valid_until || Date.now() + K.commercial.validity_days * 86400000, customer, result: q, category: cat().name, studio: K.studio, commercial: K.commercial, focus: st.mode !== 'package' ? st.focus : '', logo: { black: S.logos?.k || 'assets/img/logo-negro.png', white: S.logos?.w || 'assets/img/logo-blanco.png' } };
      d.czClose(); setTimeout(() => doneDialog(!res), reduce ? 0 : 330);
    });
    setTimeout(() => f.name.focus(), 60);
  }
  function doneDialog(offline) {
    const s = saved, q = s.result;
    openDialog({ eyebrow: s.folio ? `Folio ${s.folio}` : 'Cotización', title: `¡Listo, ${esc(s.customer.name.split(' ')[0])}! <em>Su cotización está preparada.</em>`, html: `
      <div class="cz-done"><p class="cz-done__total"><span>Total estimado</span><strong>${q.total || q.complete ? money(q.total) : 'Por confirmar'}</strong>${q.total && q.deposit_pct ? `<small>Anticipo ${q.deposit_pct}%: ${money(q.deposit)} · Saldo ${money(q.balance)}</small>` : ''}</p>
        <p>${offline ? 'No pudimos guardarla en nuestro sistema, pero pueden enviarla por WhatsApp o descargarla.' : `La guardamos con el folio <b>${esc(s.folio)}</b>. Vigencia: hasta el ${esc(new Date(s.valid_until).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }))}.`} Envíenla por WhatsApp para confirmar disponibilidad.</p>
        <div class="cz-done__actions">
          <button class="cz-btn cz-btn--wa" type="button" data-doc="wa">Enviar por WhatsApp ${ARROW}</button>
          <button class="cz-btn cz-btn--line" type="button" data-doc="pdf">Descargar PDF</button>
          <button class="cz-btn cz-btn--line" type="button" data-doc="jpg">Descargar imagen JPG</button>
          <button class="cz-link" type="button" data-doc="copy">Copiar texto</button></div>
        <p class="cz-note">${esc(K.commercial.disclaimer)}</p></div>` }).addEventListener('click', async e => {
      const b = e.target.closest('[data-doc]'); if (!b) return;
      const a = b.dataset.doc;
      if (a === 'wa') window.open(`https://wa.me/${K.studio.whatsapp}?text=${encodeURIComponent(JADoc.text(s))}`, '_blank', 'noopener');
      if (a === 'pdf') JADoc.print(s, root);
      if (a === 'jpg') { b.disabled = true; try { await JADoc.jpg(s, root); toast('Imagen descargada.'); } catch { toast('No se pudo crear la imagen en este navegador.'); } b.disabled = false; }
      if (a === 'copy') { try { await navigator.clipboard.writeText(JADoc.text(s)); } catch { const ta = document.createElement('textarea'); ta.value = JADoc.text(s); document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); } toast('Cotización copiada.'); }
    });
  }

  function toast(msg) {
    const t = $('#cz-toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('is-on'), 2800);
  }
  function usePackage(id) {
    const p = K.packages.find(x => x.id === id); if (!p) return;
    if (p.category !== st.cat) setCategory(p.category);
    choosePackage(id, false); st.open = '1'; renderPackages(); renderBuilder();
    go('cotizador'); toast(`${p.name} seleccionado. Ajústenlo como quieran.`);
  }
  function go(id) { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }

  /* ================================================================ eventos */
  function bind() {
    const content = $('#content');
    content.addEventListener('click', e => {
      const t = e.target;
      const catB = t.closest('[data-cat]');
      if (catB) {
        if (catB.dataset.cat !== st.cat) { setCategory(catB.dataset.cat); st.open = '1'; renderPackages(); renderBuilder(); renderPromos(); reveal(); }
        if (catB.dataset.go) go(catB.dataset.go); else if (catB.closest('.cz-catlist')) go('paquetes');
        return;
      }
      const pb = t.closest('[data-pkg]'); if (pb && !pb.closest('dialog')) return usePackage(pb.dataset.pkg);
      const db = t.closest('[data-details]'); if (db) return packageDialog(db.dataset.details);
      const pr = t.closest('[data-promo]');
      if (pr) { st.mode = 'promo'; st.promo = pr.dataset.promo; renderBuilder(); go('cotizador'); return; }
      const ts = t.closest('[data-toggle-step]');
      if (ts) { const id = ts.dataset.toggleStep; toggleStep(id); return; }
      const os = t.closest('[data-open-step]');
      if (os) { e.preventDefault(); st.open = os.dataset.openStep; if (st.mode === 'promo') st.mode = pkgs().length ? 'package' : 'custom'; renderBuilder(); go('paso-' + os.dataset.openStep); return; }
      const mb = t.closest('[data-mode]');
      if (mb) {
        const m = mb.dataset.mode;
        if (m === 'package') { const l = pkgs(); if (l.length) choosePackage((l.find(p => p.id === st.pkg) || l.find(p => p.featured) || l[0]).id); }
        else { st.mode = m; st.promo = ''; st.removed.clear(); st.swaps = {}; resetCoverage(); if (m === 'hours') st.items = {}; }
        st.open = '1'; refresh(`[data-mode="${m}"]`); return;
      }
      const hb = t.closest('[data-hours]'); if (hb) { st.cov.hours = Number(hb.dataset.hours); refresh(); return; }
      const qb = t.closest('[data-q]');
      if (qb) {
        const k = qb.dataset.q, dl = Number(qb.dataset.d), c = cat();
        if (k === 'hours') st.cov.hours = Math.min(24, Math.max(c.hours.min, st.cov.hours + dl));
        else if (k === 'extra_hours') st.cov.extra_hours = Math.min(12, Math.max(0, st.cov.extra_hours + dl));
        else if (k === 'photo_cams' || k === 'video_cams') { const p = curPkg(), kind = k.slice(0, 5), inc = p ? p.coverage[k] : 1; st.cov[k] = Math.min(Math.max(inc, c.cameras[kind].max), Math.max(inc, (Math.max(inc, st.cov[k] || 0)) + dl)); }
        else if (k.startsWith('svc:')) { const s = svc(k.slice(4)), inc = includedQty(s.id), cur = Math.max(inc, st.items[s.id] || 0); const nv = Math.min(s.qty.max, Math.max(inc, cur + dl * (s.qty.step || 1))); if (nv > inc) st.items[s.id] = nv; else delete st.items[s.id]; }
        refresh(); return;
      }
      const si = t.closest('[data-svcinfo]'); if (si) return serviceDialog(si.dataset.svcinfo);
      const a = t.closest('[data-act]')?.dataset.act;
      if (a === 'request') return requestDialog();
      if (a === 'summary') { if (innerWidth < 1024) breakdownDialog(); else go('cz-sum'); return; }
      if (a === 'breakdown') return breakdownDialog();
      if (a === 'why') return whyDialog();
      if (a === 'diff') return diffDialog();
      if (a === 'reset') { setCategory(st.cat); st.open = '1'; st.travel = { scope: 'local', mode: 'studio', state: '', city: '' }; refresh(); toast('La selección se restableció.'); return; }
      const acc = t.closest('.cz-acc__btn'); if (acc) toggleAcc(acc);
    });
    content.addEventListener('change', e => {
      const t = e.target;
      if (t.name === 'cz-pkg') { choosePackage(t.value); refresh(`input[name="cz-pkg"][value="${t.value}"]`); return; }
      if (t.name === 'cz-cov') { st.cov.type = t.value; const c = cat(); st.cov.photo_cams = t.value === 'video' ? 0 : Math.max(1, st.cov.photo_cams || 1); st.cov.video_cams = t.value === 'photo' ? 0 : Math.max(1, st.cov.video_cams || 1); void c; refresh(`input[name="cz-cov"][value="${t.value}"]`); return; }
      if (t.name === 'cz-focus') { st.focus = t.value; summary(); return; }
      if (t.name === 'cz-scope') { st.travel.scope = t.value; refresh(`input[name="cz-scope"][value="${t.value}"]`); return; }
      if (t.name === 'cz-tmode') { st.travel.mode = t.value; refresh(`input[name="cz-tmode"][value="${t.value}"]`); return; }
      if (t.id === 'cz-state') { st.travel.state = t.value; return; }
      if (t.dataset.svc) { if (t.checked) st.items[t.dataset.svc] = 1; else delete st.items[t.dataset.svc]; refresh(`[data-svc="${t.dataset.svc}"]`); return; }
      if (t.dataset.remove) { t.checked ? st.removed.add(t.dataset.remove) : st.removed.delete(t.dataset.remove); delete st.swaps[t.dataset.remove]; refresh(`[data-remove="${t.dataset.remove}"]`); return; }
      if (t.dataset.swap) { if (t.value) st.swaps[t.dataset.swap] = t.value; else delete st.swaps[t.dataset.swap]; refresh(`[data-swap="${t.dataset.swap}"]`); }
    });
    content.addEventListener('input', e => { if (e.target.id === 'cz-city') st.travel.city = e.target.value; });
  }

  function toggleStep(id) {
    const sec = document.querySelector(`[data-step="${CSS.escape(id)}"]`); if (!sec) return;
    const open = !sec.classList.contains('is-open');
    $$('.cz-step.is-open').forEach(s => { if (s !== sec) { s.classList.remove('is-open'); $('.cz-step__btn', s).setAttribute('aria-expanded', 'false'); } });
    sec.classList.toggle('is-open', open); $('.cz-step__btn', sec).setAttribute('aria-expanded', String(open));
    st.open = open ? id : '';
    if (open) setTimeout(() => { const r = sec.getBoundingClientRect(); if (r.top < 80 || r.top > innerHeight * .6) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, reduce ? 0 : 380);
  }
  function toggleAcc(btn) {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open)); btn.closest('.cz-acc').classList.toggle('is-open', open);
  }

  /* ================================================================ animación */
  /* Títulos: cada palabra entra con un pequeño retraso (solo transform y opacity). */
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
    io = io || new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
    els.forEach(n => io.observe(n));
  }
  /* Parallax moderado en escritorio (se desactiva en celular y con movimiento reducido). */
  function parallax() {
    if (reduce || !fine || innerWidth < 900) return;
    let tick = false;
    const run = () => {
      tick = false;
      $$('[data-par]').forEach(n => {
        const r = n.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
        const k = Number(n.dataset.par) || .1, off = (r.top + r.height / 2 - innerHeight / 2) * -k;
        n.style.transform = `translate3d(0,${off.toFixed(1)}px,0) scale(${1 + k})`;
      });
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true }); run();
  }
  /* Botones que siguen ligeramente al cursor. */
  function magnetic() {
    if (reduce || !fine) return;
    document.addEventListener('pointermove', e => {
      const b = e.target.closest && e.target.closest('.mag'); if (!b) return;
      const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - .5) * 8}px,${((e.clientY - r.top) / r.height - .5) * 6}px)`;
    });
    document.addEventListener('pointerout', e => { const b = e.target.closest && e.target.closest('.mag'); if (b && !b.contains(e.relatedTarget)) b.style.transform = ''; });
  }
  /* Barra inferior en celular: aparece en el cotizador cuando el resumen no está a la vista. */
  function watchBar() {
    const bar = $('#cz-bar');
    if (!('IntersectionObserver' in window)) return;
    let inSec = false, sumVis = false;
    const set = () => { bar.hidden = !(inSec && !sumVis && innerWidth < 1024); };
    new IntersectionObserver(([e]) => { inSec = e.isIntersecting; set(); }, { rootMargin: '-30% 0px -20% 0px' }).observe($('#cotizador'));
    const watchSum = () => { const s = $('#cz-sum'); if (s) new IntersectionObserver(([e]) => { sumVis = e.isIntersecting; set(); }).observe(s); };
    watchSum(); new MutationObserver(watchSum).observe($('#cotizador'), { childList: true });
    addEventListener('resize', set, { passive: true });
  }

  async function init() {
    K = await load();
    if (!K || !K.categories || !K.categories.length) { $('#content').innerHTML = '<section class="cz-sec"><p>No se pudo cargar el cotizador. Escríbannos por WhatsApp.</p></section>'; return; }
    const want = new URLSearchParams(location.search).get('evento');
    setCategory(K.categories.some(c => c.id === want) ? want : K.categories[0].id);
    st.open = '1';
    render(); bind();
    if (location.hash) { const target = document.getElementById(location.hash.slice(1)); if (target) setTimeout(() => target.scrollIntoView(), 350); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
