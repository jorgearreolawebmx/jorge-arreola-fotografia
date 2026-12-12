/* Tarifario de bodas — Jorge Arreola Fotografía.
   Todo el contenido (fotos, textos, precios, paquetes, servicios, promociones y condiciones) se
   administra en el panel → Tarifario y llega desde la API. Si el servidor no responde se usa
   assets/js/tarifario-data.js como respaldo.
   Reglas fijas: fotografía siempre con cámaras Full Frame; en fotografía + video las horas son
   compartidas; una cotización nunca aparta la fecha. */
(() => {
  'use strict';
  const S = window.SITE || {}, B = document.body, root = B.dataset.root || '';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const money = n => fmt.format(n || 0);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((LOCAL ? (localStorage.getItem('ja_api') || 'http://localhost:8795/api/v2') : S.adminApi) || '').replace(/\/+$/, '');
  const img = u => !u ? '' : /^https?:/.test(u) ? u : root + u;
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const pad = n => String(n).padStart(2, '0');
  const ARROW = '<span aria-hidden="true">↗</span>';

  let T = null;                 // tarifario
  const st = { mode: 'package', pkg: '', promo: '', service: 'photo', hours: 3, focus: '', level: 'basic', cams: 1, res: 'standard', xh: 0, extras: new Set() };

  /* ---------------------------------------------------------------- datos */
  async function load() {
    if (API) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(API + '/public/tarifario', { signal: ctl.signal, cache: 'no-cache' });
        clearTimeout(t);
        if (r.ok) { const d = await r.json(); if (d && d.tarifario) return d.tarifario; }
      } catch { /* respaldo */ }
    }
    return window.TARIFARIO_DEFAULT;
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const activePackages = () => T.packages.filter(p => p.active);
  const activeExtras = () => T.extras.filter(x => x.active);
  const activePromos = () => T.promotions.filter(p => p.active && (!p.start || p.start <= today()) && (!p.end || p.end >= today()))
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  const activeRes = () => T.resolutions.filter(r => r.active);
  const priceOf = p => p.price === null || p.price === undefined ? (p.price_text || 'A cotizar') : money(p.price);
  const builderOn = () => !!T.builder.enabled;

  /* ---------------------------------------------------------------- vista */
  const head = (sec, n, cls = '') => `<div class="tf-head ${cls}"><div><p class="tf-eyebrow"><span>${pad(n)}</span> — ${esc(sec.eyebrow)}</p>
    <h2>${esc(sec.title)}${sec.title_em ? `<em>${esc(sec.title_em)}</em>` : ''}</h2></div>${sec.text ? `<p class="tf-lead">${nl(sec.text)}</p>` : ''}</div>`;

  function render() {
    const pk = activePackages(), ex = activeExtras(), pr = activePromos(), h = T.hero, c = T.contact;
    let n = 0;
    const nav = [['paquetes', 'Paquetes', pk.length], ['cotizador', 'Cotizador', 1], ['promociones', 'Promociones', pr.length], ['extras', 'Adicionales', ex.length], ['contratacion', 'Contratación', T.terms.length]].filter(x => x[2]);
    $('#content').innerHTML = `
    <section class="tf-hero" id="inicio-tarifario">
      <div class="tf-hero__bg" style="background-image:url('${esc(img(h.image))}');background-position:${h.pos_x}% ${h.pos_y}%"></div>
      <div class="tf-hero__in tf-reveal">
        <p class="tf-eyebrow">${esc(h.eyebrow)}</p>
        <h1>${esc(h.title)}${h.title_em ? `<em>${esc(h.title_em)}</em>` : ''}</h1>
        ${h.text ? `<p class="tf-hero__text">${nl(h.text)}</p>` : ''}
        <div class="tf-hero__actions"><a class="tf-btn tf-btn--solid" href="#paquetes">Conocer paquetes ${ARROW}</a><a class="tf-btn tf-btn--line" href="#cotizador">${builderOn() ? 'Armar mi paquete' : 'Cotizar mi boda'} <span aria-hidden="true">↓</span></a></div>
      </div>
      <span class="tf-hero__sig">JAF · Xalapa</span>
    </section>
    <nav class="tf-subnav" aria-label="Secciones del tarifario"><div class="tf-subnav__in">${nav.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</div></nav>

    <section class="tf-intro tf-sec">
      <p class="tf-eyebrow tf-center tf-reveal">${esc(T.intro.eyebrow)}</p>
      <h2 class="tf-reveal">${esc(T.intro.title)}${T.intro.title_em ? `<em>${esc(T.intro.title_em)}</em>` : ''}</h2>
      ${T.intro.text ? `<p class="tf-lead tf-center tf-reveal">${nl(T.intro.text)}</p>` : ''}
      ${T.intro.stats.length ? `<div class="tf-stats tf-reveal">${T.intro.stats.map(s => `<div><strong>${esc(s.title)}</strong><span>${esc(s.text)}</span></div>`).join('')}</div>` : ''}
    </section>

    ${pk.length ? `<section class="tf-sec" id="paquetes">${head(T.packages_section, ++n)}
      <div class="tf-pkgs">${pk.map(p => `
        <article class="tf-pkg${p.featured ? ' is-featured' : ''} tf-reveal">
          <div class="tf-pkg__img">${p.image ? `<img src="${esc(img(p.image))}" alt="${esc(p.name)}" loading="lazy">` : ''}${p.category ? `<span class="tf-tag">${esc(p.category)}</span>` : ''}${p.featured ? '<span class="tf-star">El más elegido</span>' : ''}</div>
          <div class="tf-pkg__body">
            <h3>${esc(p.name)}</h3>${p.subtitle ? `<p class="tf-pkg__sub">${esc(p.subtitle)}</p>` : ''}
            <p class="tf-price">${p.price === null ? `<span class="tf-price__q">${esc(p.price_text || 'A cotizar')}</span>` : `${money(p.price)} <small>MXN</small>`}</p>
            ${p.items.length ? `<ul class="tf-list">${p.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
            ${p.note ? `<p class="tf-note">${esc(p.note)}</p>` : ''}
            <button class="tf-btn ${p.featured ? 'tf-btn--solid' : 'tf-btn--line'} tf-btn--full" type="button" data-pkg="${esc(p.id)}">Cotizar este paquete ${ARROW}</button>
          </div>
        </article>`).join('')}</div>
      ${T.packages_section.footnote ? `<p class="tf-foot">${esc(T.packages_section.footnote)}</p>` : ''}</section>` : ''}

    <section class="tf-split tf-sec">
      <div class="tf-split__img tf-reveal">${T.video.image ? `<img src="${esc(img(T.video.image))}" alt="Cobertura de video de una boda" loading="lazy">` : ''}</div>
      <div class="tf-split__copy tf-reveal">
        <p class="tf-eyebrow"><span>${pad(++n)}</span> — ${esc(T.video.eyebrow)}</p>
        <h2>${esc(T.video.title)}${T.video.title_em ? `<em>${esc(T.video.title_em)}</em>` : ''}</h2>
        ${T.video.text ? `<p class="tf-lead">${nl(T.video.text)}</p>` : ''}
        <div class="tf-levels">
          <article><span>01</span><div><h3>${esc(T.video.basic.title)}</h3><p>${esc(T.video.basic.description)}</p></div></article>
          <article class="is-pro"><span>02</span><div><h3>${esc(T.video.pro.title)}</h3><p>${esc(T.video.pro.description)}</p></div></article>
        </div>
        <p class="tf-honest"><strong>Transparencia:</strong> cada ${esc(T.video.camera_label.toLowerCase())} tiene un costo de ${money(T.video.camera_price)} MXN, hasta ${T.video.camera_max} adicionales. La producción multicámara se adapta al presupuesto y al resultado que desean.</p>
      </div>
    </section>

    <section class="tf-quality tf-sec">
      <div class="tf-reveal">
        <p class="tf-eyebrow">${esc(T.quality.eyebrow)}</p>
        <h2>${esc(T.quality.title)}${T.quality.title_em ? `<em>${esc(T.quality.title_em)}</em>` : ''}</h2>
        ${T.quality.text ? `<p class="tf-lead">${nl(T.quality.text)}</p>` : ''}${T.quality.text2 ? `<p class="tf-lead">${nl(T.quality.text2)}</p>` : ''}
        ${T.quality.quote ? `<blockquote>“${esc(T.quality.quote)}”</blockquote>` : ''}
      </div>
      <div class="tf-ff tf-reveal" aria-hidden="true"><div class="tf-ff__top"><span>JA</span><span>Estándar de marca</span></div><strong>Full<br>Frame</strong><span class="tf-ff__txt">Equipo profesional en todas las coberturas fotográficas</span><div class="tf-ff__bot"><span>Fotografía</span><span>01 / 01</span></div></div>
    </section>

    <section class="tf-sec tf-builder" id="cotizador">${head(T.builder, ++n)}
      <div class="tf-bgrid">
        <div class="tf-controls" id="tf-controls"></div>
        <aside class="tf-sum" id="tf-sum" aria-live="polite"></aside>
      </div>
      <div class="tf-client" id="tf-client" hidden>
        <div class="tf-client__head"><div><p class="tf-eyebrow">Su cotización</p><h3>Unos datos para preparar <em>su propuesta.</em></h3></div><button class="tf-x" type="button" data-act="close-client" aria-label="Cerrar">×</button></div>
        <div class="tf-form">
          <label class="tf-field"><span>Nombre de contacto</span><input id="tf-name" type="text" autocomplete="name" placeholder="Nombre y apellido" maxlength="80"></label>
          <label class="tf-field"><span>Teléfono de contacto</span><input id="tf-phone" type="tel" autocomplete="tel" placeholder="Número de WhatsApp" maxlength="20"></label>
          <label class="tf-field"><span>Fecha del evento</span><input id="tf-date" type="date" min="${today()}"></label>
          <label class="tf-field"><span>Lugar o salón</span><input id="tf-place" type="text" placeholder="Ciudad, iglesia o salón" maxlength="120"></label>
          <label class="tf-field tf-field--wide"><span>Comentarios</span><textarea id="tf-notes" rows="3" maxlength="600" placeholder="Cuéntenos qué tienen planeado para su día."></textarea></label>
        </div>
        <div class="tf-client__actions">
          <button class="tf-btn tf-btn--wa" type="button" data-act="wa">Enviar por WhatsApp ${ARROW}</button>
          <button class="tf-btn tf-btn--line" type="button" data-act="pdf">Guardar PDF</button>
          <button class="tf-btn tf-btn--line" type="button" data-act="jpg">Descargar imagen JPG</button>
          <button class="tf-btn tf-btn--ghost" type="button" data-act="copy">Copiar texto</button>
        </div>
        <p class="tf-note">La cotización no reserva la fecha. La disponibilidad se confirma al formalizar la contratación y recibir el anticipo.</p>
      </div>
    </section>

    ${pr.length ? `<section class="tf-sec" id="promociones">${head(T.promos_section, ++n)}
      <div class="tf-promos${pr.length === 1 ? ' is-one' : ''}">${pr.map(p => `
        <article class="tf-promo${p.featured ? ' is-featured' : ''} tf-reveal">
          ${p.image ? `<img src="${esc(img(p.image))}" alt="" loading="lazy">` : ''}
          <div class="tf-promo__body">${p.eyebrow ? `<span class="tf-tag tf-tag--inline">${esc(p.eyebrow)}</span>` : ''}
            <h3>${esc(p.title)}</h3>${p.description ? `<p>${nl(p.description)}</p>` : ''}
            <p class="tf-price tf-price--promo">${p.price !== null ? `${money(p.price)} <small>MXN</small>` : `<span class="tf-price__q">${esc(p.price_text || 'Precio por confirmar')}</span>`}</p>
            ${p.price !== null && p.price_text ? `<p class="tf-note">${esc(p.price_text)}</p>` : ''}
            ${p.end ? `<p class="tf-note">Vigente hasta el ${esc(longDate(p.end))}.</p>` : ''}
            <button class="tf-btn tf-btn--solid" type="button" data-promo="${esc(p.id)}">${esc(p.button_text || 'Consultar promoción')} ${ARROW}</button>
          </div>
        </article>`).join('')}</div></section>` : ''}

    ${ex.length ? `<section class="tf-sec" id="extras">${head(T.extras_section, ++n)}
      <div class="tf-extras">${ex.map((x, i) => `
        <article class="tf-extra tf-reveal">${x.image ? `<img src="${esc(img(x.image))}" alt="" loading="lazy">` : ''}
          <div class="tf-extra__body"><span class="tf-num">${pad(i + 1)}</span><h3>${esc(x.name)}</h3><strong class="tf-extra__price">${x.price === null ? 'A cotizar' : money(x.price) + ' MXN'}</strong><p>${esc(x.detail)}</p></div>
        </article>`).join('')}
        ${builderOn() && T.builder.extra_hour_price ? `<article class="tf-extra tf-reveal"><div class="tf-extra__body"><span class="tf-num">${pad(ex.length + 1)}</span><h3>Hora extra fotografía + video</h3><strong class="tf-extra__price">${money(T.builder.extra_hour_price)} MXN</strong><p>Por cada hora adicional de cobertura simultánea de fotografía y video.</p></div></article>` : ''}
        <article class="tf-extra tf-reveal"><div class="tf-extra__body"><span class="tf-num">${pad(ex.length + (builderOn() && T.builder.extra_hour_price ? 2 : 1))}</span><h3>${esc(T.video.camera_label)}</h3><strong class="tf-extra__price">${money(T.video.camera_price)} MXN</strong><p>Cada una incluye operador y amplía los ángulos y puntos de cobertura. Hasta ${T.video.camera_max} adicionales.</p></div></article>
      </div></section>` : ''}

    ${T.terms.length ? `<section class="tf-sec" id="contratacion">${head(T.terms_section, ++n)}
      <div class="tf-terms">${T.terms.map((t, i) => `<article class="tf-reveal"><span class="tf-num">${pad(i + 1)}</span><h3>${esc(t.title)}</h3><p>${nl(t.text)}</p></article>`).join('')}</div>
      ${T.terms_section.legal ? `<p class="tf-foot">${esc(T.terms_section.legal)}</p>` : ''}</section>` : ''}

    <section class="tf-contact">
      <div class="tf-reveal"><p class="tf-eyebrow">${esc(c.eyebrow)}</p><h2>${esc(c.title)}${c.title_em ? `<em>${esc(c.title_em)}</em>` : ''}</h2>${c.text ? `<p class="tf-lead">${nl(c.text)}</p>` : ''}</div>
      <div class="tf-contact__card tf-reveal"><strong>${esc(S.brand || 'Jorge Arreola Fotografía')}</strong>${c.address ? `<span>${esc(c.address)}</span>` : ''}${c.schedule ? `<span>${esc(c.schedule)}</span>` : ''}${c.note ? `<span>${esc(c.note)}</span>` : ''}
        <div class="tf-contact__btns">${c.whatsapp ? `<a class="tf-btn tf-btn--wa" href="https://wa.me/${esc(c.whatsapp)}?text=${encodeURIComponent('Hola, vi el tarifario de bodas y quiero información.')}" target="_blank" rel="noopener">WhatsApp ${esc(c.phone_display || '')} ${ARROW}</a>` : ''}<a class="tf-btn tf-btn--line" href="#cotizador">Crear una cotización ${ARROW}</a></div></div>
    </section>
    <div class="tf-bar" id="tf-bar" hidden><div><span>Subtotal estimado</span><strong id="tf-bar-total">$0</strong></div><a class="tf-btn tf-btn--solid" href="#tf-sum">Ver resumen</a></div>`;
    $('#content').setAttribute('aria-busy', 'false');
    renderControls(); update(); reveal(); watchBar();
  }

  function longDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* ---------------------------------------------------------------- cotizador */
  const SERVICES = { photo: ['Fotografía', 'Fotografía profesional Full Frame.', '✳'], video: ['Video', 'Producción de una o varias cámaras.', '▶'], combo: ['Fotografía + video', 'Ambos servicios durante las mismas horas.', '✳ + ▶'] };
  const serviceLabel = s => ({ photo: 'Fotografía profesional Full Frame', video: 'Video', combo: 'Fotografía + video' })[s];

  function renderControls() {
    const b = T.builder, pk = activePackages(), ex = activeExtras(), on = builderOn();
    if (!st.pkg && pk.length) st.pkg = (pk.find(p => p.featured) || pk[0]).id;
    if (!on && st.mode === 'custom') st.mode = 'package';
    st.hours = Math.min(b.max_hours, Math.max(b.min_hours, st.hours || b.default_hours));
    if (!st.focus) st.focus = b.focus_options[0] || '';
    const hoursOpts = []; for (let h = b.min_hours; h <= b.max_hours; h++) hoursOpts.push(h);
    const step = (num, title, sub, body, attrs = '') => `<div class="tf-step"${attrs}><div class="tf-step__h"><span>${pad(num)}</span><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div></div>${body}</div>`;
    let k = 0;
    const tabs = on ? `<div class="tf-tabs" role="tablist" aria-label="Tipo de cotización">
        <button type="button" role="tab" data-mode="package" aria-selected="${st.mode !== 'custom'}">Paquete establecido</button>
        <button type="button" role="tab" data-mode="custom" aria-selected="${st.mode === 'custom'}">Armar mi paquete</button></div>` : '';
    const promoBox = st.mode === 'promo' ? (() => { const p = T.promotions.find(x => x.id === st.promo); return p ? `<div class="tf-chosen"><span class="tf-tag tf-tag--inline">Promoción</span><strong>${esc(p.title)}</strong><button class="tf-link" type="button" data-mode="package">Cambiar a un paquete</button></div>` : ''; })() : '';
    const pkgStep = step(++k, 'Elijan su paquete', 'Precios publicados en el tarifario.', `<div class="tf-choices tf-choices--pkg">${pk.map(p => `
        <label class="tf-choice"><input type="radio" name="tf-pkg" value="${esc(p.id)}"${st.pkg === p.id && st.mode === 'package' ? ' checked' : ''}><span class="tf-choice__t">${esc(p.name)}</span><small>${esc(p.category)}</small><em>${p.price === null ? esc(p.price_text || 'A cotizar') : money(p.price)}</em></label>`).join('')}</div>`);
    const customSteps = on ? [
      step(++k, '¿Qué servicio necesitan?', 'Elijan una modalidad de cobertura.', `<div class="tf-choices">${Object.entries(SERVICES).map(([v, [t, s, i]]) => `
        <label class="tf-choice"><input type="radio" name="tf-svc" value="${v}"${st.service === v ? ' checked' : ''}><span class="tf-choice__i" aria-hidden="true">${i}</span><span class="tf-choice__t">${t}</span><small>${s}</small></label>`).join('')}</div>
        <p class="tf-info"><span>i</span>Al contratar fotografía y video juntos las horas son compartidas: ${st.hours} horas significan ${st.hours} horas de cobertura simultánea, no ${st.hours} horas por cada servicio.</p>`),
      step(++k, 'Definan la duración', 'Los bloques más largos tienen una tarifa promedio por hora más conveniente.', `<div class="tf-row">
        <label class="tf-field"><span>Horas de cobertura</span><select id="tf-hours">${hoursOpts.map(h => `<option value="${h}"${h === st.hours ? ' selected' : ''}>${h} ${h === 1 ? 'hora' : 'horas'}</option>`).join('')}</select></label>
        ${b.focus_options.length ? `<label class="tf-field"><span>¿Qué parte del evento?</span><select id="tf-focus">${b.focus_options.map(f => `<option${f === st.focus ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></label>` : ''}</div>`),
      step(++k, 'Nivel de producción de video', 'Aparece cuando contratan video.', `<div class="tf-choices tf-choices--2">
        <label class="tf-choice"><input type="radio" name="tf-lvl" value="basic"${st.level === 'basic' ? ' checked' : ''}><span class="tf-choice__t">${esc(T.video.basic.title)}</span><small>${esc(T.video.basic.description)}</small></label>
        <label class="tf-choice"><input type="radio" name="tf-lvl" value="pro"${st.level === 'pro' ? ' checked' : ''}><span class="tf-choice__t">${esc(T.video.pro.title)}</span><small>${esc(T.video.pro.description)}</small></label></div>
        <div class="tf-row" data-show="pro"><label class="tf-field"><span>${esc(T.video.camera_label)}s</span><select id="tf-cams">${Array.from({ length: T.video.camera_max }, (_, i) => i + 1).map(c => `<option value="${c}"${c === st.cams ? ' selected' : ''}>${c} ${c === 1 ? 'adicional' : 'adicionales'} · +${money(c * T.video.camera_price)}</option>`).join('')}</select></label></div>
        ${activeRes().length ? `<div class="tf-row"><label class="tf-field"><span>Resolución de grabación y entrega</span><select id="tf-res"><option value="standard">Resolución estándar</option>${activeRes().map(r => `<option value="${esc(r.id)}"${st.res === r.id ? ' selected' : ''}>${esc(r.label)} · ${r.price === null ? 'suplemento a cotizar' : '+' + money(r.price)}</option>`).join('')}</select></label></div>` : ''}`, ' data-show="video"'),
      ...(b.extra_hour_price && b.extra_hour_max ? [step(++k, 'Horas extra de fotografía + video', `${money(b.extra_hour_price)} MXN por hora adicional.`, `<div class="tf-row"><label class="tf-field"><span>Horas extra</span><select id="tf-xh">${Array.from({ length: b.extra_hour_max + 1 }, (_, i) => i).map(h => `<option value="${h}"${h === st.xh ? ' selected' : ''}>${h ? `${h} ${h === 1 ? 'hora extra' : 'horas extra'} · +${money(h * b.extra_hour_price)}` : 'Sin horas extra'}</option>`).join('')}</select></label></div>`, ' data-show="combo"')] : [])
    ] : [];
    const extrasStep = ex.length ? step(++k, 'Agreguen servicios adicionales', 'Seleccionen solamente lo que desean incluir.', `<div class="tf-extras-pick">${ex.map(x => `
        <label class="tf-check"><input type="checkbox" value="${esc(x.id)}"${st.extras.has(x.id) ? ' checked' : ''}><span><strong>${esc(x.name)}</strong><small>${esc(x.detail)}</small></span><em>${x.price === null ? 'A cotizar' : '+' + money(x.price)}</em></label>`).join('')}</div>`) : '';
    $('#tf-controls').innerHTML = tabs + promoBox + `<div data-pane="package"${st.mode === 'custom' ? ' hidden' : ''}>${st.mode === 'promo' ? '' : pkgStep}</div>` +
      (on ? `<div data-pane="custom"${st.mode === 'custom' ? '' : ' hidden'}>${customSteps.join('')}</div>` : '') + extrasStep +
      (on ? '' : `<p class="tf-info"><span>i</span>¿Necesitan una cobertura diferente? Escríbannos por WhatsApp y armamos una propuesta a su medida.</p>`);
    // Renumera los pasos visibles.
    syncVisibility();
  }

  function syncVisibility() {
    const c = $('#tf-controls'); if (!c) return;
    $$('[data-show="video"]', c).forEach(n => n.hidden = st.service === 'photo');
    $$('[data-show="pro"]', c).forEach(n => n.hidden = st.level !== 'pro');
    $$('[data-show="combo"]', c).forEach(n => n.hidden = st.service !== 'combo');
    let i = 0; $$('.tf-step', c).forEach(s => { if (!s.hidden && !s.closest('[hidden]')) $('.tf-step__h > span', s).textContent = pad(++i); });
  }

  function compute() {
    const b = T.builder, rows = [], extras = activeExtras().filter(x => st.extras.has(x.id));
    let total = 0, pending = [], title = '', items = [];
    const addExtras = () => extras.forEach(x => {
      if (x.price === null) { pending.push(x.name); rows.push([x.name, 'A cotizar']); items.push(`${x.name}: a cotizar`); }
      else { total += x.price; rows.push([x.name, money(x.price)]); items.push(`${x.name}: ${money(x.price)}`); }
    });
    if (st.mode === 'promo') {
      const p = T.promotions.find(x => x.id === st.promo);
      title = p ? p.title : 'Promoción';
      rows.push(['Promoción', title]);
      if (p?.description) items.push(p.description);
      if (p && p.price !== null) { total += p.price; rows.push(['Precio promocional', money(p.price)]); }
      else { pending.push('precio de la promoción'); rows.push(['Precio promocional', 'Por confirmar']); items.push('Precio y vigencia por confirmar con el estudio.'); }
      addExtras();
    } else if (st.mode === 'package') {
      const p = T.packages.find(x => x.id === st.pkg) || activePackages()[0];
      if (!p) return { rows: [['Paquete', 'Sin paquetes publicados']], total: 0, pending: ['paquete'], title: 'Cotización', items: [] };
      title = `${p.name}${p.category ? ' · ' + p.category : ''}`;
      rows.push(['Paquete', title]);
      if (p.price === null) { pending.push(p.name); rows.push(['Precio del paquete', p.price_text || 'A cotizar']); }
      else { total += p.price; rows.push(['Precio del paquete', money(p.price)]); }
      items.push(...p.items);
      addExtras();
    } else {
      const r = b.rates[st.service] || [], base = r[st.hours - 1] || 0, video = st.service !== 'photo';
      title = 'Paquete personalizado';
      total += base;
      rows.push(['Servicio', serviceLabel(st.service)]);
      if (st.focus) { rows.push(['Momento del evento', st.focus]); items.push(`Momento del evento: ${st.focus}`); }
      rows.push(['Duración', `${st.hours} ${st.hours === 1 ? 'hora' : 'horas'}${st.service === 'combo' ? ' compartidas' : ''}`]);
      rows.push(['Cobertura', money(base)]);
      items.unshift(`Servicio: ${serviceLabel(st.service)}`);
      items.push(`Duración: ${st.hours} ${st.hours === 1 ? 'hora' : 'horas'}${st.service === 'combo' ? ' compartidas para fotografía y video' : ''}`, `Cobertura personalizada: ${money(base)}`);
      if (video) {
        rows.push(['Producción de video', st.level === 'pro' ? 'Profesional multicámara' : 'Básica · una cámara']);
        items.push(`Producción de video: ${st.level === 'pro' ? 'profesional multicámara' : 'básica de una cámara'}`);
        if (st.level === 'pro') {
          const cams = Math.min(T.video.camera_max, Math.max(1, st.cams)), cost = cams * T.video.camera_price;
          total += cost; rows.push(['Cámaras adicionales', `${cams} · ${money(cost)}`]); items.push(`${T.video.camera_label}: ${cams} (${money(cost)})`);
        }
        const res = activeRes().find(x => x.id === st.res);
        if (res) {
          if (res.price === null) { pending.push(res.label); rows.push([res.label, 'A cotizar']); items.push(`${res.label}: suplemento a cotizar`); }
          else { total += res.price; rows.push([res.label, money(res.price)]); items.push(`${res.label}: ${money(res.price)}`); }
        }
      }
      if (st.service === 'combo' && st.xh) { const c = st.xh * b.extra_hour_price; total += c; rows.push(['Horas extra foto + video', `${st.xh} · ${money(c)}`]); items.push(`Horas extra de fotografía + video: ${st.xh} (${money(c)})`); }
      addExtras();
    }
    const deposit = Math.round(total * T.deposit_pct / 100);
    return { rows, total, deposit, pending, title, items };
  }

  function update() {
    syncVisibility();
    const q = compute(), mark = q.pending.length ? '*' : '';
    const onlyPending = q.total === 0 && q.pending.length;
    $('#tf-sum').innerHTML = `<div class="tf-sum__top"><span>Su propuesta</span><span class="tf-dot"></span></div><h3>Resumen de cotización</h3>
      <dl class="tf-sum__rows">${q.rows.map(([a, v]) => `<div><dt>${esc(a)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="tf-sum__total"><span>Subtotal estimado</span><strong>${onlyPending ? 'Por confirmar' : money(q.total) + mark}</strong></div>
      ${T.deposit_pct ? `<div class="tf-sum__dep"><span>Anticipo del ${T.deposit_pct}%</span><strong>${onlyPending ? 'Por confirmar' : money(q.deposit) + mark}</strong></div>` : ''}
      <p class="tf-sum__note">${q.pending.length ? `*Sin incluir: ${esc(q.pending.join(', '))} (a cotizar). El anticipo final se calcula al cerrar la cotización.` : 'Cotización estimada, sujeta a disponibilidad de fecha y confirmación de los detalles del evento.'}</p>
      <button class="tf-btn tf-btn--solid tf-btn--full" type="button" data-act="open-client">Preparar mi cotización ${ARROW}</button>
      <button class="tf-link" type="button" data-act="reset">Restablecer selección</button>
      <p class="tf-sum__ff">La fotografía se realiza siempre con equipo profesional Full Frame.</p>`;
    const bar = $('#tf-bar-total'); if (bar) bar.textContent = onlyPending ? 'Por confirmar' : money(q.total) + mark;
  }

  /* ---------------------------------------------------------------- texto, PDF, JPG y WhatsApp */
  const client = () => ({ name: $('#tf-name').value.trim(), phone: $('#tf-phone').value.trim(), date: $('#tf-date').value, place: $('#tf-place').value.trim(), notes: $('#tf-notes').value.trim() });
  const dateText = d => d ? longDate(d) : 'Por confirmar';
  function quoteLines() {
    const q = compute(), c = client(), pend = q.pending.length ? ` + ${q.pending.join(', ')} (a cotizar)` : '';
    const onlyPending = q.total === 0 && q.pending.length;
    return { q, c, lines: [
      'JORGE ARREOLA FOTOGRAFÍA', 'COTIZACIÓN DE BODA', '',
      `Contacto: ${c.name || 'Por confirmar'}`, `Teléfono: ${c.phone || 'Por confirmar'}`, `Fecha del evento: ${dateText(c.date)}`, `Lugar: ${c.place || 'Por confirmar'}`, '',
      q.title, ...q.items.map(i => `• ${i}`), '',
      `Subtotal estimado: ${onlyPending ? 'Por confirmar' : money(q.total) + ' MXN' + pend}`,
      ...(T.deposit_pct ? [`Anticipo estimado del ${T.deposit_pct}%: ${onlyPending ? 'Por confirmar' : money(q.deposit) + ' MXN' + (pend ? ' (se ajusta al cerrar la cotización)' : '')}`] : []), '',
      'La fotografía se realiza exclusivamente con cámaras profesionales Full Frame.',
      'La cotización no reserva la fecha. La reservación se formaliza mediante contrato y recepción del anticipo.',
      ...(c.notes ? ['', `Comentarios: ${c.notes}`] : []), '',
      [T.contact.address, T.contact.schedule].filter(Boolean).join(' · ')
    ] };
  }

  function printSheet() {
    const { q, c } = quoteLines(), onlyPending = q.total === 0 && q.pending.length;
    $('#tf-print').innerHTML = `<div class="tfp">
      <img class="tfp__logo" src="${esc(root + (S.logos?.k || 'assets/img/logo-negro.png'))}" alt="">
      <p class="tfp__sub">Fotografía · Xalapa, Veracruz</p><h1>Cotización de boda</h1>
      <div class="tfp__grid"><p><b>Contacto:</b> ${esc(c.name || 'Por confirmar')}</p><p><b>Teléfono:</b> ${esc(c.phone || 'Por confirmar')}</p><p><b>Fecha del evento:</b> ${esc(dateText(c.date))}</p><p><b>Lugar:</b> ${esc(c.place || 'Por confirmar')}</p></div>
      <h2>${esc(q.title)}</h2><ul>${q.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <table>${q.rows.map(([a, v]) => `<tr><td>${esc(a)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      <p class="tfp__total">Subtotal estimado: ${onlyPending ? 'Por confirmar' : money(q.total) + ' MXN'}${q.pending.length ? ` + ${esc(q.pending.join(', '))} (a cotizar)` : ''}</p>
      ${T.deposit_pct ? `<p><b>Anticipo estimado del ${T.deposit_pct}%:</b> ${onlyPending ? 'Por confirmar' : money(q.deposit) + ' MXN'}</p>` : ''}
      ${c.notes ? `<p><b>Comentarios:</b> ${esc(c.notes)}</p>` : ''}
      <p>La fotografía se realiza exclusivamente con cámaras profesionales Full Frame.</p>
      <p class="tfp__terms">Esta cotización es informativa y no reserva la fecha. La disponibilidad, los servicios definitivos, los tiempos de entrega y las condiciones se confirman mediante contrato de prestación de servicios y recepción del anticipo.</p>
      <p class="tfp__terms">${esc([T.contact.address, T.contact.schedule, T.contact.phone_display ? 'WhatsApp ' + T.contact.phone_display : ''].filter(Boolean).join(' · '))}</p></div>`;
  }

  async function jpg() {
    const { q, c } = quoteLines(), onlyPending = q.total === 0 && q.pending.length;
    try { await document.fonts.ready; } catch { /* sin fuentes web */ }
    const W = 1080, P = 80, cv = document.createElement('canvas'), x = cv.getContext('2d');
    const F = (w, s) => `${w} ${s}px Roboto, "Helvetica Neue", Arial, sans-serif`;
    const wrap = (text, font, max) => { x.font = font; const out = []; let line = ''; for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
    const blocks = [];
    const add = (text, font, color, gap = 10, lh = 1.4, indent = 0) => wrap(text, font, W - P * 2 - indent).forEach((l, i, a) => blocks.push({ l, font, color, h: parseInt(font.split(' ')[1]) * lh + (i === a.length - 1 ? gap : 0), indent }));
    add('COTIZACIÓN DE BODA', F(300, 26), '#D6B58A', 26);
    [['Contacto', c.name], ['Teléfono', c.phone], ['Fecha del evento', dateText(c.date)], ['Lugar', c.place]].forEach(([a, v]) => add(`${a}: ${v || 'Por confirmar'}`, F(300, 26), '#E8E4DE', 4));
    blocks.push({ h: 30 });
    add(q.title.toUpperCase(), F(300, 34), '#FFFFFF', 18);
    q.items.forEach(i => add('·  ' + i, F(300, 24), '#CFCFCF', 6, 1.4, 10));
    blocks.push({ h: 24, line: true });
    q.rows.forEach(([a, v]) => blocks.push({ pair: [a, v], h: 42 }));
    blocks.push({ h: 20, line: true });
    blocks.push({ pair: ['SUBTOTAL ESTIMADO', onlyPending ? 'Por confirmar' : money(q.total) + ' MXN'], h: 60, big: true });
    if (T.deposit_pct) blocks.push({ pair: [`ANTICIPO DEL ${T.deposit_pct}%`, onlyPending ? 'Por confirmar' : money(q.deposit) + ' MXN'], h: 50 });
    if (q.pending.length) add(`No incluye: ${q.pending.join(', ')} (a cotizar).`, F(300, 22), '#D6B58A', 10);
    blocks.push({ h: 20 });
    add('La fotografía se realiza exclusivamente con cámaras profesionales Full Frame. La cotización no reserva la fecha: la reservación se formaliza mediante contrato y anticipo.', F(300, 21), '#A9A49C', 12);
    add([T.contact.address, T.contact.schedule, T.contact.phone_display ? 'WhatsApp ' + T.contact.phone_display : ''].filter(Boolean).join(' · '), F(300, 21), '#A9A49C', 0);
    const logo = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = root + (S.logos?.w || 'assets/img/logo-blanco.png'); });
    const top = 210, H = Math.ceil(top + blocks.reduce((s, b) => s + b.h, 0) + P);
    cv.width = W; cv.height = H;
    x.fillStyle = '#1F1F1F'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(214,181,138,.55)'; x.lineWidth = 2; x.strokeRect(30, 30, W - 60, H - 60);
    if (logo) { const lw = 300, lh = lw * logo.naturalHeight / logo.naturalWidth; x.drawImage(logo, (W - lw) / 2, 70, lw, lh); }
    else { x.fillStyle = '#fff'; x.font = F(200, 40); x.textAlign = 'center'; x.fillText('JORGE ARREOLA FOTOGRAFÍA', W / 2, 120); x.textAlign = 'left'; }
    let y = top;
    for (const b of blocks) {
      if (b.line) { x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 1; x.beginPath(); x.moveTo(P, y + b.h / 2); x.lineTo(W - P, y + b.h / 2); x.stroke(); }
      else if (b.pair) {
        x.font = b.big ? F(300, 26) : F(300, 22); x.fillStyle = b.big ? '#D6B58A' : '#A9A49C'; x.fillText(b.pair[0], P, y + 30);
        x.font = b.big ? F(300, 40) : F(400, 24); x.fillStyle = '#FFFFFF'; x.textAlign = 'right'; x.fillText(b.pair[1], W - P, y + 30); x.textAlign = 'left';
      } else if (b.l) { x.font = b.font; x.fillStyle = b.color; x.fillText(b.l, P + b.indent, y + parseInt(b.font.split(' ')[1])); }
      y += b.h;
    }
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .92));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `Cotizacion-boda-${(c.name || 'Jorge-Arreola').replace(/[^\wÁÉÍÓÚÑáéíóúñ-]+/g, '-')}.jpg`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Imagen de la cotización descargada.');
  }

  function toast(msg) {
    const t = $('#tf-toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('is-on'), 3000);
  }
  const openClient = () => { const p = $('#tf-client'); p.hidden = false; p.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); };

  /* ---------------------------------------------------------------- eventos */
  function bind() {
    const content = $('#content');
    content.addEventListener('click', async e => {
      const t = e.target.closest('[data-pkg],[data-promo],[data-mode],[data-act]');
      if (!t) return;
      if (t.dataset.pkg) {
        st.mode = 'package'; st.pkg = t.dataset.pkg; renderControls(); update();
        $('#cotizador').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        return toast('Paquete seleccionado. Agreguen servicios o preparen su cotización.');
      }
      if (t.dataset.promo) {
        st.mode = 'promo'; st.promo = t.dataset.promo; renderControls(); update();
        const p = T.promotions.find(x => x.id === st.promo), n = $('#tf-notes');
        if (p && n && !n.value) n.value = `Me interesa la promoción: ${p.title}.`;
        return openClient();
      }
      if (t.dataset.mode) { st.mode = t.dataset.mode; renderControls(); update(); return; }
      const act = t.dataset.act;
      if (act === 'open-client') openClient();
      if (act === 'close-client') $('#tf-client').hidden = true;
      if (act === 'reset') { Object.assign(st, { mode: 'package', pkg: '', promo: '', service: 'photo', hours: T.builder.default_hours, focus: '', level: 'basic', cams: 1, res: 'standard', xh: 0 }); st.extras.clear(); renderControls(); update(); toast('La selección se restableció.'); }
      if (act === 'wa') {
        const msg = encodeURIComponent(quoteLines().lines.join('\n')), num = T.contact.whatsapp || S.whatsapp || '';
        window.open(`https://wa.me/${num}?text=${msg}`, '_blank', 'noopener');
      }
      if (act === 'pdf') { printSheet(); setTimeout(() => window.print(), 60); }
      if (act === 'jpg') { t.disabled = true; try { await jpg(); } catch { toast('No se pudo crear la imagen en este navegador.'); } finally { t.disabled = false; } }
      if (act === 'copy') {
        const text = quoteLines().lines.join('\n');
        try { await navigator.clipboard.writeText(text); }
        catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
        toast('Cotización copiada.');
      }
    });
    content.addEventListener('change', e => {
      const t = e.target;
      if (t.name === 'tf-pkg') { st.mode = 'package'; st.pkg = t.value; }
      else if (t.name === 'tf-svc') st.service = t.value;
      else if (t.name === 'tf-lvl') st.level = t.value;
      else if (t.id === 'tf-hours') { st.hours = Number(t.value); renderControls(); }
      else if (t.id === 'tf-focus') st.focus = t.value;
      else if (t.id === 'tf-cams') st.cams = Number(t.value);
      else if (t.id === 'tf-res') st.res = t.value;
      else if (t.id === 'tf-xh') st.xh = Number(t.value);
      else if (t.closest('.tf-extras-pick')) { t.checked ? st.extras.add(t.value) : st.extras.delete(t.value); }
      else return;
      update();
    });
    addEventListener('afterprint', () => { $('#tf-print').innerHTML = ''; });
  }

  function reveal() {
    const els = $$('.tf-reveal');
    if (reduce || !('IntersectionObserver' in window)) return els.forEach(n => n.classList.add('is-in'));
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { threshold: .12 });
    els.forEach(n => io.observe(n));
  }
  /* Barra inferior en celular: aparece mientras se usa el cotizador y el resumen no está a la vista. */
  function watchBar() {
    const bar = $('#tf-bar'), sec = $('#cotizador'), sum = $('#tf-sum');
    if (!('IntersectionObserver' in window)) return;
    let inSec = false, sumVis = false;
    const set = () => { bar.hidden = !(inSec && !sumVis && innerWidth < 1024); };
    new IntersectionObserver(([e]) => { inSec = e.isIntersecting; set(); }).observe(sec);
    new IntersectionObserver(([e]) => { sumVis = e.isIntersecting; set(); }).observe(sum);
    addEventListener('resize', set, { passive: true });
  }

  async function init() {
    T = await load();
    if (!T) { $('#content').innerHTML = '<section class="tf-sec"><p>No se pudo cargar el tarifario. Escríbenos por WhatsApp.</p></section>'; return; }
    st.hours = T.builder.default_hours;
    render(); bind();
    if (location.hash) { const target = document.getElementById(location.hash.slice(1)); if (target) setTimeout(() => target.scrollIntoView(), 350); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
