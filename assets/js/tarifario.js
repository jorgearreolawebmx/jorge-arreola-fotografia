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
  const st = { mode: '', pkg: '', promo: '', service: 'photo', hours: 3, focus: '', level: 'basic', cams: 1, res: 'standard', xh: 0, extras: new Set() };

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
    const nav = [['paquetes', 'Paquetes', pk.length], ['cotizador', 'Cotizar', 1], ['promociones', 'Promociones', pr.length], ['extras', 'Adicionales', ex.length], ['contratacion', 'Contratación', T.terms.length]].filter(x => x[2]);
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
        <aside class="tf-ticket" id="tf-sum" aria-live="polite"></aside>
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
  const SERVICES = { photo: ['Fotografía', 'Fotografía profesional Full Frame', 'cam'], video: ['Video', 'Una o varias cámaras de video', 'vid'], combo: ['Fotografía + video', 'Ambos, durante las mismas horas', 'both'] };
  const serviceLabel = s => ({ photo: 'Fotografía profesional Full Frame', video: 'Video', combo: 'Fotografía + video' })[s];
  const ICO = {
    cam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
    vid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M16 10.5l5-3v9l-5-3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  ICO.both = `<span class="tf-ico2">${ICO.cam}${ICO.vid}</span>`;
  const camRow = n => `<span class="tf-cams" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i ? 'is-extra' : ''}">${ICO.vid}</i>`).join('')}</span>`;
  const stepper = (key, val, min, max, label) => `<div class="tf-stepper" role="group" aria-label="${esc(label)}">
      <button type="button" data-step="${key}" data-d="-1" aria-label="Menos"${val <= min ? ' disabled' : ''}>−</button><output>${val}</output>
      <button type="button" data-step="${key}" data-d="1" aria-label="Más"${val >= max ? ' disabled' : ''}>+</button></div>`;

  function renderControls() {
    const b = T.builder, pk = activePackages(), ex = activeExtras(), on = builderOn();
    if (!st.pkg && pk.length) st.pkg = (pk.find(p => p.featured) || pk[0]).id;
    if (!on && st.mode === 'custom') st.mode = 'package';
    st.hours = Math.min(b.max_hours, Math.max(b.min_hours, st.hours || b.default_hours));
    if (!st.focus) st.focus = b.focus_options[0] || '';
    const step = (id, title, sub, body, attrs = '') => `<section class="tf-step" id="tf-step-${id}"${attrs}><header class="tf-step__h"><span class="tf-step__n"></span><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div></header>${body}</section>`;
    const custom = st.mode === 'custom';

    const modes = on ? `<div class="tf-modes" role="tablist" aria-label="¿Cómo quieren cotizar?">
        <button type="button" role="tab" class="tf-mode" data-mode="custom" aria-selected="${custom}"><span class="tf-mode__bg" style="background-image:url('${esc(img(b.images.combo))}')"></span>
          <span class="tf-mode__in"><small>A su medida</small><strong>Armar mi paquete</strong><em>Elijan servicio, horas y extras</em></span><span class="tf-mode__ok">${ICO.check}</span></button>
        <button type="button" role="tab" class="tf-mode" data-mode="package" aria-selected="${!custom}"><span class="tf-mode__bg" style="background-image:url('${esc(img((pk.find(p => p.featured) || pk[0] || {}).image || b.images.photo))}')"></span>
          <span class="tf-mode__in"><small>Precio cerrado</small><strong>Paquetes listos</strong><em>${pk.length} paquetes con todo incluido</em></span><span class="tf-mode__ok">${ICO.check}</span></button></div>` : '';

    const promo = st.mode === 'promo' ? T.promotions.find(x => x.id === st.promo) : null;
    const promoBox = promo ? `<div class="tf-chosen">${promo.image ? `<span class="tf-chosen__img" style="background-image:url('${esc(img(promo.image))}')"></span>` : ''}<div><span class="tf-tag tf-tag--inline">Promoción elegida</span><strong>${esc(promo.title)}</strong></div><button class="tf-link" type="button" data-mode="package">Ver paquetes</button></div>` : '';

    const pkgStep = step('paquete', 'Elijan su paquete', 'Precio cerrado con todo lo que incluye.', `<div class="tf-pkpick">${pk.map(p => `
        <label class="tf-pk"><input type="radio" name="tf-pkg" value="${esc(p.id)}"${st.pkg === p.id && st.mode === 'package' ? ' checked' : ''}>
          <span class="tf-pk__img"${p.image ? ` style="background-image:url('${esc(img(p.image))}')"` : ''}></span>
          <span class="tf-pk__txt"><small>${esc(p.category)}</small><strong>${esc(p.name)}</strong><span>${p.items.length} servicios incluidos</span></span>
          <em>${p.price === null ? esc(p.price_text || 'A cotizar') : money(p.price)}</em><span class="tf-ok">${ICO.check}</span></label>`).join('')}</div>`);

    const range = (b.max_hours - b.min_hours) || 1, pct = ((st.hours - b.min_hours) / range) * 100;
    const rate = (b.rates[st.service] || [])[st.hours - 1] || 0;
    const customSteps = on ? [
      step('servicio', '¿Qué desean contratar?', 'Toda la fotografía se realiza con cámaras profesionales Full Frame.', `<div class="tf-svc">${Object.entries(SERVICES).map(([v, [t, s, i]]) => `
        <label class="tf-svc__c"><input type="radio" name="tf-svc" value="${v}"${st.service === v ? ' checked' : ''}>
          <span class="tf-svc__bg" style="background-image:url('${esc(img(b.images[v]))}')"></span>
          <span class="tf-svc__in"><span class="tf-svc__ico">${ICO[i]}</span><strong>${t}</strong><small>${s}</small><em>desde ${money((b.rates[v] || [])[b.min_hours - 1] || 0)}</em></span><span class="tf-ok">${ICO.check}</span></label>`).join('')}</div>`),
      step('horas', 'Duración de la cobertura', st.service === 'combo' ? 'Horas compartidas: fotografía y video trabajan al mismo tiempo.' : 'Mientras más horas, menor el precio promedio por hora.', `
        <div class="tf-dur">
          <div class="tf-dur__big"><strong>${st.hours}</strong><span>${st.hours === 1 ? 'hora' : 'horas'}${st.service === 'combo' ? '<br>compartidas' : ''}</span></div>
          <div class="tf-dur__ctl">
            <div class="tf-dur__row"><button type="button" class="tf-round" data-step="hours" data-d="-1" aria-label="Menos horas"${st.hours <= b.min_hours ? ' disabled' : ''}>−</button>
              <input type="range" id="tf-hours" min="${b.min_hours}" max="${b.max_hours}" step="1" value="${st.hours}" style="--p:${pct}%" aria-label="Horas de cobertura">
              <button type="button" class="tf-round" data-step="hours" data-d="1" aria-label="Más horas"${st.hours >= b.max_hours ? ' disabled' : ''}>+</button></div>
            <div class="tf-dur__ticks" aria-hidden="true">${Array.from({ length: b.max_hours - b.min_hours + 1 }, (_, i) => `<span class="${b.min_hours + i === st.hours ? 'is-on' : ''}">${b.min_hours + i}</span>`).join('')}</div>
            <p class="tf-dur__price"><strong>${money(rate)}</strong> por la cobertura · ≈ ${money(Math.round(rate / st.hours))} por hora</p>
          </div>
        </div>
        ${b.focus_options.length ? `<p class="tf-mini">¿Qué parte del evento cubrimos?</p><div class="tf-chips">${b.focus_options.map(f => `<label class="tf-chip"><input type="radio" name="tf-focus" value="${esc(f)}"${f === st.focus ? ' checked' : ''}><span>${esc(f)}</span></label>`).join('')}</div>` : ''}`),
      step('video', 'Producción de video', 'El alcance depende de cuántas cámaras y operadores graban.', `<div class="tf-lvls">
          <label class="tf-lvl"><input type="radio" name="tf-lvl" value="basic"${st.level === 'basic' ? ' checked' : ''}>${camRow(1)}<strong>${esc(T.video.basic.title)}</strong><small>${esc(T.video.basic.description)}</small><em>Incluido</em><span class="tf-ok">${ICO.check}</span></label>
          <label class="tf-lvl"><input type="radio" name="tf-lvl" value="pro"${st.level === 'pro' ? ' checked' : ''}>${camRow(1 + (st.level === 'pro' ? st.cams : 2))}<strong>${esc(T.video.pro.title)}</strong><small>${esc(T.video.pro.description)}</small><em>+${money(T.video.camera_price)} por cámara</em><span class="tf-ok">${ICO.check}</span></label></div>
        <div class="tf-line" data-show="pro"><div><strong>${esc(T.video.camera_label)}s</strong><small>Cada una con su operador · hasta ${T.video.camera_max}</small></div>${stepper('cams', st.cams, 1, T.video.camera_max, T.video.camera_label)}<em>+${money(st.cams * T.video.camera_price)}</em></div>
        ${activeRes().length ? `<p class="tf-mini">Resolución de grabación y entrega</p><div class="tf-chips"><label class="tf-chip"><input type="radio" name="tf-res" value="standard"${st.res === 'standard' ? ' checked' : ''}><span>Estándar · incluida</span></label>${activeRes().map(r => `<label class="tf-chip"><input type="radio" name="tf-res" value="${esc(r.id)}"${st.res === r.id ? ' checked' : ''}><span>${esc(r.label.replace(/^Grabación y entrega\s*/i, ''))} · ${r.price === null ? 'a cotizar' : '+' + money(r.price)}</span></label>`).join('')}</div>` : ''}`, ' data-show="video"'),
      ...(b.extra_hour_price && b.extra_hour_max ? [step('extra-horas', 'Horas extra', 'Para fiestas que se alargan: fotografía y video juntos.', `<div class="tf-line"><div><strong>Horas extra foto + video</strong><small>${money(b.extra_hour_price)} por hora</small></div>${stepper('xh', st.xh, 0, b.extra_hour_max, 'Horas extra')}<em>${st.xh ? '+' + money(st.xh * b.extra_hour_price) : 'Sin horas extra'}</em></div>`, ' data-show="combo"')] : [])
    ] : [];

    const extrasStep = ex.length ? step('extras', 'Complementen su paquete', 'Toquen los que quieran sumar.', `<div class="tf-xpick">${ex.map(x => `
        <label class="tf-xc"><input type="checkbox" value="${esc(x.id)}"${st.extras.has(x.id) ? ' checked' : ''}>${x.image ? `<span class="tf-xc__img" style="background-image:url('${esc(img(x.image))}')"></span>` : ''}
          <span class="tf-xc__txt"><strong>${esc(x.name)}</strong><small>${esc(x.detail)}</small></span><em>${x.price === null ? 'A cotizar' : '+' + money(x.price)}</em><span class="tf-switch" aria-hidden="true"></span></label>`).join('')}</div>`) : '';

    const steps = custom ? customSteps : [st.mode === 'promo' ? '' : pkgStep];
    $('#tf-controls').innerHTML = modes + promoBox + `<nav class="tf-prog" aria-label="Pasos"></nav>` + steps.join('') + extrasStep +
      (on ? '' : `<p class="tf-info"><span>i</span>¿Necesitan una cobertura diferente? Escríbannos por WhatsApp y armamos una propuesta a su medida.</p>`);
    syncVisibility();
  }

  function syncVisibility() {
    const c = $('#tf-controls'); if (!c) return;
    $$('[data-show="video"]', c).forEach(n => n.hidden = st.service === 'photo');
    $$('[data-show="pro"]', c).forEach(n => n.hidden = st.level !== 'pro');
    $$('[data-show="combo"]', c).forEach(n => n.hidden = st.service !== 'combo');
    const vis = $$('.tf-step', c).filter(s => !s.hidden);
    vis.forEach((s, i) => { $('.tf-step__n', s).textContent = pad(i + 1); });
    const prog = $('.tf-prog', c);
    if (prog) prog.innerHTML = vis.length > 1 ? vis.map((s, i) => `<a href="#${s.id}"><span>${pad(i + 1)}</span>${esc($('h3', s).textContent.replace(/^¿|\?$/g, ''))}</a>`).join('') : '';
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

  let shownTotal = null;
  function countTo(el, to, suffix) {
    const from = shownTotal ?? to; shownTotal = to;
    if (reduce || from === to) { el.textContent = money(to) + suffix; return; }
    const t0 = performance.now(), d = 450;
    const tick = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = money(Math.round(from + (to - from) * e)) + suffix; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  function update() {
    syncVisibility();
    const q = compute(), mark = q.pending.length ? '*' : '';
    const onlyPending = q.total === 0 && q.pending.length;
    const d = new Date();
    $('#tf-sum').innerHTML = `<div class="tf-ticket__top"><span>JA · Cotización</span><span>${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}</span></div>
      <h3>Su propuesta</h3><p class="tf-ticket__sub">${esc(q.title)}</p>
      <ul class="tf-ticket__rows">${q.rows.filter(r => !/^(Paquete|Promoción|Servicio)$/.test(r[0])).map(([a, v]) => `<li><span>${esc(a)}</span><i></i><b>${esc(v)}</b></li>`).join('')}</ul>
      <div class="tf-ticket__cut" aria-hidden="true"></div>
      <div class="tf-ticket__total"><span>Total estimado</span><strong id="tf-total">${onlyPending ? 'Por confirmar' : money(q.total) + mark}</strong></div>
      ${T.deposit_pct ? `<div class="tf-ticket__dep"><span>Anticipo para apartar la fecha · ${T.deposit_pct}%</span><b>${onlyPending ? 'Por confirmar' : money(q.deposit) + mark}</b></div>` : ''}
      <p class="tf-ticket__note">${q.pending.length ? `*Sin incluir: ${esc(q.pending.join(', '))} (a cotizar).` : 'Precio estimado, sujeto a disponibilidad de la fecha.'}</p>
      <button class="tf-btn tf-btn--dark tf-btn--full" type="button" data-act="open-client">Solicitar esta cotización ${ARROW}</button>
      <button class="tf-link" type="button" data-act="reset">Empezar de nuevo</button>
      <p class="tf-ticket__ff">${ICO.cam} Fotografía siempre con equipo Full Frame</p>`;
    if (!onlyPending) countTo($('#tf-total'), q.total, mark); else shownTotal = null;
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
      const sb = e.target.closest('[data-step]');
      if (sb) {
        const k = sb.dataset.step, dlt = Number(sb.dataset.d), b = T.builder;
        if (k === 'hours') st.hours = Math.min(b.max_hours, Math.max(b.min_hours, st.hours + dlt));
        if (k === 'cams') st.cams = Math.min(T.video.camera_max, Math.max(1, st.cams + dlt));
        if (k === 'xh') st.xh = Math.min(b.extra_hour_max, Math.max(0, st.xh + dlt));
        keep(renderControls, sb); update(); return;
      }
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
      if (t.dataset.mode) { st.mode = t.dataset.mode; keep(renderControls); update(); return; }
      const act = t.dataset.act;
      if (act === 'open-client') openClient();
      if (act === 'close-client') $('#tf-client').hidden = true;
      if (act === 'reset') { Object.assign(st, { mode: builderOn() ? 'custom' : 'package', pkg: '', promo: '', service: 'photo', hours: T.builder.default_hours, focus: '', level: 'basic', cams: 1, res: 'standard', xh: 0 }); st.extras.clear(); renderControls(); update(); toast('La selección se restableció.'); }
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
    // Mientras arrastran el control de horas, el número y el precio cambian al instante.
    content.addEventListener('input', e => {
      if (e.target.id !== 'tf-hours') return;
      st.hours = Number(e.target.value); liveHours(); update();
    });
    content.addEventListener('change', e => {
      const t = e.target;
      if (t.name === 'tf-pkg') { st.mode = 'package'; st.pkg = t.value; }
      else if (t.name === 'tf-svc') { st.service = t.value; keep(renderControls); }
      else if (t.name === 'tf-lvl') { st.level = t.value; keep(renderControls); }
      else if (t.id === 'tf-hours') { st.hours = Number(t.value); keep(renderControls); }
      else if (t.name === 'tf-focus') st.focus = t.value;
      else if (t.name === 'tf-res') st.res = t.value;
      else if (t.closest('.tf-xpick')) { t.checked ? st.extras.add(t.value) : st.extras.delete(t.value); }
      else return;
      update();
    });
    addEventListener('afterprint', () => { $('#tf-print').innerHTML = ''; });
  }

  /* Arrastrando el control de horas: solo se actualizan número, marcas y precio (sin volver a pintar). */
  function liveHours() {
    const c = $('#tf-step-horas'), b = T.builder; if (!c) return;
    const rate = (b.rates[st.service] || [])[st.hours - 1] || 0, r = $('#tf-hours', c);
    $('.tf-dur__big strong', c).textContent = st.hours;
    $('.tf-dur__big span', c).innerHTML = (st.hours === 1 ? 'hora' : 'horas') + (st.service === 'combo' ? '<br>compartidas' : '');
    $$('.tf-dur__ticks span', c).forEach(n => n.classList.toggle('is-on', Number(n.textContent) === st.hours));
    $('.tf-dur__price', c).innerHTML = `<strong>${money(rate)}</strong> por la cobertura · ≈ ${money(Math.round(rate / st.hours))} por hora`;
    r.style.setProperty('--p', ((st.hours - b.min_hours) / ((b.max_hours - b.min_hours) || 1)) * 100 + '%');
    $$('[data-step="hours"]', c).forEach(n => { n.disabled = Number(n.dataset.d) < 0 ? st.hours <= b.min_hours : st.hours >= b.max_hours; });
  }

  /* Vuelve a pintar los controles sin que la página salte ni se pierda el foco. */
  function keep(fn, btn, range) {
    const y = scrollY, a = btn ? `[data-step="${btn.dataset.step}"][data-d="${btn.dataset.d}"]` : range ? '#tf-hours' : null;
    fn(); scrollTo(0, y);
    if (a) { const n = $(a); if (n && !n.disabled) n.focus({ preventScroll: true }); }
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
    st.hours = T.builder.default_hours; st.mode = builderOn() ? 'custom' : 'package';
    render(); bind();
    if (location.hash) { const target = document.getElementById(location.hash.slice(1)); if (target) setTimeout(() => target.scrollIntoView(), 350); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
