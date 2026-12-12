(() => {
  'use strict';
  const S = window.SITE || {}, B = document.body, root = B.dataset.root || '', page = B.dataset.page, home = page === 'home';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p = x => root + x, behavior = reduce ? 'auto' : 'smooth';
  document.documentElement.classList.add('js');
  // Las páginas con SEO propio (canónica en el HTML) conservan su título; las demás usan marca · sección.
  if (!document.querySelector('link[rel="canonical"]')) document.title = S.brand + (B.dataset.title ? ' · ' + B.dataset.title : '');
  const logo = (k, alt = '') => `<img src="${p(S.logos[k])}" width="1841" height="563" alt="${esc(alt)}">`;
  const waUrl = `https://wa.me/${S.whatsapp}`;
  // Icono oficial de WhatsApp (Simple Icons, CC0), en vector.
  const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  const accessHtml = cls => `<div class="${cls}">${(S.access || []).map(a => `<a class="btn-access" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.label)}</a>`).join('')}</div>`;
  const anchor = id => (home ? '' : p('index.html')) + '#' + id;
  const years = new Date().getFullYear();

  /* ---------- Componentes compartidos: header, menú emergente, pie ---------- */
  const secs = (S.categories || [
    {id:'fifteen',name:'XV años'},{id:'wedding',name:'Bodas'},{id:'muertos',name:'Día de Muertos'},
    {id:'lingerie',name:'Lencería'},{id:'maternity',name:'Maternidad'},{id:'advertising',name:'Publicidad'},
    {id:'portraits',name:'Retratos'},{id:'gastronomy',name:'Gastronomía'},{id:'corporate',name:'Corporativo'}
  ]).map(c => [c.id, c.name]);
  /* Página pública de cada categoría (las de siempre conservan su dirección; las nuevas usan categoria/) */
  const PAGE_OF = { fifteen: 'fifteen', wedding: 'wedding', portraits: 'portrait', babies: 'bebes' };
  const KNOWN = ['wedding', 'fifteen', 'portraits', 'lingerie', 'maternity', 'babies', 'advertising', 'gastronomy', 'corporate', 'muertos'];
  const catPage = id => (KNOWN.includes(id) ? p((PAGE_OF[id] || id) + '/index.html') : p('categoria/index.html') + '?id=' + encodeURIComponent(id));
  const INVITA = { url: 'https://invitaxalapa.jorge-arreola-fotografia.com/', label: 'Invitaciones digitales' };
  function menuItems(list) {
    return list.map(([id, t]) => `<li><a href="${catPage(id)}">${esc(t)}.</a></li>`).join('') +
      `<li><a href="${anchor('video')}">Video.</a></li><li><a class="menu__tarifario" href="${p('cotizador/index.html')}">Cotizador.</a></li><li><a class="menu__invita" href="${INVITA.url}" target="_blank" rel="noopener">${INVITA.label}.</a></li><li><a href="${p('contacto/index.html')}">Contacto.</a></li>`;
  }
  $('#site-header').innerHTML = `<header class="hdr" id="hdr"><div class="hdr__in">
    <ul class="social">${(S.social || []).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join('')}</ul>
    <a class="logo" href="${p('index.html')}" aria-label="${esc(S.brand)}, inicio">${logo('n', S.brand)}</a>
    <div class="hdr__end"><a class="hdr-quote" href="${p('cotizador/index.html')}">Cotizar</a><a class="shutter-link" href="${p('panel/index.html')}" aria-label="Acceso del fotógrafo" title="Acceso del fotógrafo"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M14.31 8l5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16L3.95 6.06M14.31 16H2.83M16.62 12l-5.74 9.94"/></svg></a>
    <button class="menubtn" type="button" aria-haspopup="dialog" aria-controls="menu" aria-expanded="false">Menu-Photo</button></div></div></header>`;
  const menu = document.createElement('div');
  menu.id = 'menu'; menu.className = 'menu'; menu.hidden = true;
  menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); menu.setAttribute('aria-label', 'Menú');
  menu.innerHTML = `<button class="menu__close" type="button" aria-label="Cerrar menú"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20" stroke="currentColor" stroke-width="1.2" fill="none"/></svg></button>
    <div class="menu__in"><div class="menu__brand">${logo('w', '')}<h2>${esc(S.brand)}</h2><p>Portfolio</p></div>
    <nav aria-label="Menú principal"><ul id="menu-list">${menuItems(secs)}</ul>${accessHtml('access')}</nav></div>`;
  B.append(menu);
  $('#site-footer').innerHTML = `<footer class="ftr"><div class="ftr__logo"><a href="${p('index.html')}" aria-label="${esc(S.brand)}, inicio">${logo('n', S.brand)}</a></div>
    <div class="ftr__in"><nav aria-label="Pie de página"><ul>${['fifteen', 'portrait', 'wedding'].map(k => `<li><a href="${p(k + '/index.html')}">${k}.</a></li>`).join('')}<li><a href="${p('cotizador/index.html')}">cotizador.</a></li><li><a href="${p('contacto/index.html')}">Contacto.</a></li></ul><ul class="ftr__svc">${[['bodas', 'Bodas'], ['xv-anos', 'XV años'], ['bautizos', 'Bautizos'], ['cumpleanos', 'Cumpleaños'], ['eventos', 'Eventos'], ['sesiones', 'Sesiones']].map(([k, t]) => `<li><a href="${p(k + '/')}">${t}</a></li>`).join('')}</ul></nav>
    <div>${accessHtml('ftr__access')}<p style="margin-top:14px"><a class="wa-btn" href="${waUrl}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp al ${esc(S.phoneDisplay)}">${WA_ICON}<span>WhatsApp ${esc(S.phoneDisplay)}</span></a></p><p><a href="mailto:${esc(S.email)}" style="text-transform:none">${esc(S.email)}</a><br>All Rights Reserved © ${years}${S.credit ? '<br>' + esc(S.credit) : ''}</p></div>
    <a class="up" href="#" aria-label="Volver arriba"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 15l7-7 7 7" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></a></div></footer>`;

  /* SEO del panel, enlace de reseñas y medición (GA4 solo si el estudio configuró un ID real). */
  (async () => {
    const loc = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), api = ((loc ? localStorage.getItem('ja_api') : S.adminApi) || '').replace(/\/+$/, ''); if (!api) return;
    let seo = null;
    try { const c = JSON.parse(sessionStorage.getItem('ja_seo') || 'null'); if (c && Date.now() - c.t < 600000) seo = c.v; } catch { /* sin caché */ }
    if (!seo) { try { const r = await fetch(api + '/public/seo'); if (r.ok) { seo = (await r.json()).seo; sessionStorage.setItem('ja_seo', JSON.stringify({ t: Date.now(), v: seo })); } } catch { return; } }
    if (!seo) return;
    const here = location.pathname.replace(/index\.html$/, ''), pg = (seo.pages || []).find(x => x.path === here || (x.path === '/' && here === '/'));
    if (pg) {
      if (pg.title && document.title !== pg.title) document.title = pg.title;
      const md = document.querySelector('meta[name="description"]'); if (md && pg.description) md.content = pg.description;
      const cn = document.querySelector('link[rel="canonical"]'); if (cn && pg.canonical) cn.href = pg.canonical;
      if (!pg.index && !document.querySelector('meta[name="robots"]')) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); }
    }
    if (seo.review_url && /^https:\/\//.test(seo.review_url)) {
      const f = document.querySelector('.ftr__in > div p'); if (f && !document.querySelector('.ftr__review')) f.insertAdjacentHTML('afterend', `<p class="ftr__review"><a href="${esc(seo.review_url)}" target="_blank" rel="noopener">Comparte tu experiencia en Google</a></p>`);
    }
    if (/^G-[A-Z0-9]{4,16}$/.test(seo.ga4_id || '')) {
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      gtag('js', new Date()); gtag('config', seo.ga4_id, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
      const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(seo.ga4_id); document.head.append(s);
      window.jaTrack = (ev, params = {}) => gtag('event', ev, params);
      document.addEventListener('click', e => { const a = e.target.closest('a[href*="wa.me/"]'); if (a) window.jaTrack('whatsapp_click', { page: here }); });
    }
  })();

  const ia = $('#intro-access'); if (ia) ia.outerHTML = accessHtml('access').replace('<div class="access">', `<div class="access"><a class="btn-access btn-access--quote" href="${p('cotizador/index.html')}">Cotizar precios y paquetes <span aria-hidden="true">↗</span></a>`);
  const hdr = $('#hdr'), btn = $('.menubtn');
  let last;
  const openMenu = () => { last = document.activeElement; menu.hidden = false; B.classList.add('lock'); btn.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => { menu.classList.add('is-open'); $('.menu__close', menu).focus(); }); };
  const closeMenu = () => { menu.classList.remove('is-open'); B.classList.remove('lock'); btn.setAttribute('aria-expanded', 'false'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, reduce ? 0 : 350); last && last.focus({ preventScroll: true }); };
  btn.addEventListener('click', openMenu);
  $('.menu__close', menu).addEventListener('click', closeMenu);
  menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); else if (e.target === menu) closeMenu(); });
  const focusables = c => $$('a[href],button:not([disabled]),input,select,textarea', c).filter(n => !n.closest('[hidden]'));
  document.addEventListener('keydown', e => {
    const open = !menu.hidden && menu.classList.contains('is-open');
    if (open && e.key === 'Escape') closeMenu();
    if (open && e.key === 'Tab') { const f = focusables(menu), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  /* ---------- Scroll cinematográfico de la home ----------
     En la referencia, el contenido de cada sección se desplaza normalmente,
     pero su fotografía permanece anclada al viewport y queda recortada por
     el límite de la sección. Esa diferencia de movimiento crea el efecto de
     paneles fotográficos que se revelan uno debajo del otro. */
  const scrollPanels = home ? $$('[data-scroll-panel]') : [];
  const scrollMedia = new Map();
  scrollPanels.forEach(section => {
    const computed = getComputedStyle(section);
    const backgroundImage = section.style.backgroundImage || computed.backgroundImage;
    // data-bg-x / data-bg-y define the photo's focal point. They are especially
    // important for portrait photos used as full-screen backgrounds: default
    // center-cropping can cut off the face or leave an awkward half-body crop.
    const focalX = section.dataset.bgX;
    const focalY = section.dataset.bgY;
    const backgroundPosition = (focalX !== undefined || focalY !== undefined)
      ? `${focalX !== undefined ? focalX : 50}% ${focalY !== undefined ? focalY : 50}%`
      : (section.style.backgroundPosition || computed.backgroundPosition || 'center center');
    const media = document.createElement('div');
    media.className = 'scroll-bg';
    media.setAttribute('aria-hidden', 'true');
    media.style.backgroundImage = backgroundImage;
    media.style.backgroundPosition = backgroundPosition;
    section.classList.add('has-scroll-bg');
    section.style.backgroundImage = 'none';
    section.style.backgroundPosition = 'center center';
    section.prepend(media);
    scrollMedia.set(section, media);
  });

  let scrollFrame = 0;
  const updateScrollMotion = () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      const y = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight || document.documentElement.clientHeight || 1;
      hdr.classList.toggle('is-scrolled', y > 50);

      scrollPanels.forEach(section => {
        const media = scrollMedia.get(section);
        if (!media) return;
        const rect = section.getBoundingClientRect();
        // La imagen queda fija mediante CSS (position:fixed + clip-path);
        // aquí solo se calcula el progreso del panel.
        const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
        section.style.setProperty('--scroll-progress', progress.toFixed(3));
      });
      scrollFrame = 0;
    });
  };
  addEventListener('scroll', updateScrollMotion, { passive: true });
  addEventListener('resize', updateScrollMotion, { passive: true });
  addEventListener('orientationchange', updateScrollMotion, { passive: true });
  updateScrollMotion();
  $('.up').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior }); });

  /* ---------- Fondo de video (Vimeo, opcional) ---------- */
  const vp = $('[data-video]');
  if (vp && S.vimeoId) {
    const f = document.createElement('iframe');
    f.src = `https://player.vimeo.com/video/${encodeURIComponent(S.vimeoId)}?background=1&autoplay=1&loop=1&muted=1`;
    f.className = 'bgvideo'; f.title = 'Video de fondo'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.setAttribute('allow', 'autoplay; fullscreen');
    const mediaLayer = scrollMedia.get(vp);
    (mediaLayer || vp).append(f);
  }

  /* ---------- Galerías: lo que el fotógrafo sube en el panel se ve aquí automáticamente ---------- */
  const API = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? (localStorage.getItem('ja_api') || 'http://localhost:8795/api/v2') : S.adminApi || '').replace(/\/+$/, '');
  const PAGE_CAT = { wedding: 'wedding', fifteen: 'fifteen', portrait: 'portraits', lenceria: 'lingerie', lingerie: 'lingerie', maternidad: 'maternity', maternity: 'maternity',
    babies: 'babies', publicidad: 'advertising', advertising: 'advertising', gastronomia: 'gastronomy', gastronomy: 'gastronomy', corporativo: 'corporate', corporate: 'corporate',
    'dia-de-muertos': 'muertos', muertos: 'muertos' };
  let galleryLib = null;
  const loadGalleryLib = () => galleryLib || (galleryLib = new Promise((ok, fail) => {
    if (window.JAGallery) return ok();
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = p('assets/css/galeria.css?v=11'); document.head.append(css);
    const js = document.createElement('script'); js.src = p('assets/js/galeria.js?v=11'); js.onload = () => ok(); js.onerror = fail; document.head.append(js);
  }));
  const getJson = async (path, ms = 9000) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(API + '/' + path, { signal: ctl.signal, headers: { accept: 'application/json' } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(d.error || 'Error ' + r.status), { status: r.status });
      return d;
    } finally { clearTimeout(t); }
  };
  const galleryUrl = g => p('galeria/index.html') + '?id=' + encodeURIComponent(g.id);
  const siteData = API ? getJson('public/site').catch(() => null) : Promise.resolve(null);

  /* El orden de las categorías que el fotógrafo arrastra en el panel se refleja en el menú y en el inicio */
  siteData.then(site => {
    const cats = site?.categories;
    if (!cats?.length) return;
    const list = $('#menu-list'); if (list) list.innerHTML = menuItems(cats.map(c => [c.id, c.name]));
    if (!home) return;
    const panels = cats.map(c => document.getElementById(c.id)).filter(n => n && n.matches('[data-scroll-panel]'));
    const after = panels.length ? panels.reduce((a, n) => (a.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING ? n : a)) : null;
    if (after) {
      const marker = document.createComment('categorías');
      after.before(marker);
      panels.forEach(n => marker.before(n));
      marker.remove();
    }
    const nav = $('.intro__nav');
    if (nav) cats.forEach(c => { const a = nav.querySelector(`a[href="#${CSS.escape(c.id)}"]`); if (a) nav.insertBefore(a, nav.querySelector('a[href="#video"]')); });
    dispatchEvent(new Event('scroll'));
  });

  /* ---------- Invitaciones digitales: solo en Inicio (el sitio de Invita Xalapa no se modifica) ---------- */
  /* Tres teléfonos derechos. Cada uno muestra al instante una captura ligera de su invitación;
     solo el del centro carga la invitación real encima (cuando termina de cargar aparece sin saltos)
     y al cambiar de teléfono la anterior se descarga, para que la página nunca se ponga lenta. */
  const INVITES = [
    { url: 'https://jorgearreolawebmx.github.io/abril-ricardo-nuestra-boda-invitacion-/', kind: 'Boda', name: 'Abril & Ricardo', shot: 'abril-ricardo' },
    { url: 'https://jorgearreolawebmx.github.io/Invitaci-n-Nicole-Mis-VX-A-os/', kind: 'XV años', name: 'Nicole', shot: 'nicole' },
    { url: 'https://jorgearreolawebmx.github.io/Allison-xv-a-os-invitaci-n-/', kind: 'XV años', name: 'Allison', shot: 'allison' }
  ];
  const IX_W = 390; /* ancho de pantalla de celular con el que se dibuja cada invitación */
  const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function invitaSection() {
    const s = document.createElement('section');
    s.className = 'invita';
    s.setAttribute('aria-labelledby', 'invita-title');
    s.innerHTML = `<div class="invita__in">
      <div class="invita__text reveal">
        <p class="invita__eyebrow">Nuevo servicio · Invita Xalapa</p>
        <h2 id="invita-title">¿Necesitas una invitación digital para <em>tu evento</em>?</h2>
        <p>Creamos invitaciones digitales interactivas y personalizadas para bodas, XV años, cumpleaños, bautizos y todo tipo de celebraciones.</p>
        <p class="invita__lead">Sorprende a tus invitados desde el primer momento con una invitación diseñada especialmente para tu evento.</p>
        <ul class="invita__feats">
          <li>${ico('M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2')}Interactiva</li>
          <li>${ico('M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4')}Personalizada</li>
          <li>${ico('M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z')}Música y animaciones</li>
          <li>${ico('M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z')}Diseño elegante</li>
        </ul>
        <div class="invita__btns">
          <a class="invita__btn" href="${INVITA.url}" target="_blank" rel="noopener">Conoce nuestras invitaciones<span aria-hidden="true">→</span></a>
          <button class="invita__try" type="button" data-try><span aria-hidden="true">▶</span> Probar invitación</button>
        </div>
      </div>
      <div class="ix reveal" role="region" aria-roledescription="carrusel" aria-label="Invitaciones de ejemplo">
        <div class="ix__stage">${INVITES.map((v, i) => `
          <div class="ix__phone" data-i="${i}">
            <div class="ix__screen"><img class="ix__poster" src="${p('assets/img/invitaciones/' + v.shot + '.webp')}" alt="Vista de la invitación ${esc(v.kind)} ${esc(v.name)}" width="520" height="1125" decoding="async">
              <iframe title="Invitación de ${esc(v.kind)}: ${esc(v.name)}" data-src="${v.url}" tabindex="-1" scrolling="no" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
            <button class="ix__hit" type="button" data-pick="${i}"></button>
          </div>`).join('')}</div>
        <button class="ix__nav ix__nav--p" type="button" data-step="-1" aria-label="Invitación anterior">${ico('M15 5l-7 7 7 7')}</button>
        <button class="ix__nav ix__nav--n" type="button" data-step="1" aria-label="Invitación siguiente">${ico('M9 5l7 7-7 7')}</button>
        <div class="ix__foot">
          <div class="ix__dots">${INVITES.map((v, i) => `<button type="button" data-pick="${i}" aria-label="Ver invitación ${esc(v.kind)} ${esc(v.name)}"></button>`).join('')}</div>
          <p class="ix__cap" aria-live="polite"></p>
        </div>
      </div></div>`;
    return s;
  }

  function invitaCarousel(sec) {
    const box = $('.ix', sec), stage = $('.ix__stage', box), phones = $$('.ix__phone', box), dots = $$('.ix__dots button', box), cap = $('.ix__cap', box);
    const n = phones.length;
    let cur = 0, started = false;
    const fit = () => { const sc = $('.ix__screen', box); if (sc.clientWidth) stage.style.setProperty('--ix-k', (sc.clientWidth / IX_W).toFixed(4)); };
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe($('.ix__screen', box)); else addEventListener('resize', fit);
    fit();
    /* Solo una invitación viva a la vez (la del centro); las demás se quedan con su captura. */
    const lite = navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let liveT = 0;
    const unload = i => {
      const f = $('iframe', phones[i]); phones[i].classList.remove('is-loaded');
      if (f.getAttribute('src')) setTimeout(() => { if (i !== cur) { f.removeAttribute('src'); f.src = 'about:blank'; f.removeAttribute('src'); } }, 650);
    };
    const load = i => {
      const f = $('iframe', phones[i]);
      if (lite || f.dataset.live === '1' && f.getAttribute('src')) return f;
      f.dataset.live = '1';
      f.onload = () => { if (f.getAttribute('src') && i === cur) setTimeout(() => phones[i].classList.add('is-loaded'), 350); };
      f.src = f.dataset.src;
      return f;
    };
    const goLive = () => { clearTimeout(liveT); liveT = setTimeout(() => { phones.forEach((ph, j) => { if (j !== cur) { $('iframe', ph).dataset.live = ''; unload(j); } }); load(cur); }, 700); };
    function show(i) {
      cur = (i + n) % n;
      phones.forEach((ph, j) => {
        let d = (j - cur + n) % n; if (d > n / 2) d -= n;
        ph.dataset.slot = d;
        const v = INVITES[j], hit = $('.ix__hit', ph);
        hit.setAttribute('aria-label', d ? `Mostrar al centro la invitación ${v.kind} ${v.name}` : `Probar la invitación ${v.kind} ${v.name}`);
      });
      dots.forEach((b, j) => b.setAttribute('aria-current', j === cur ? 'true' : 'false'));
      cap.innerHTML = `<b>${esc(INVITES[cur].kind)}</b> · ${esc(INVITES[cur].name)}`;
      if (started) goLive();
    }
    function start() {
      if (started) return; started = true;
      /* espera a que la página termine de cargar y esté tranquila antes de abrir la invitación real */
      const go = () => ('requestIdleCallback' in window ? requestIdleCallback(goLive, { timeout: 2500 }) : setTimeout(goLive, 800));
      document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
    }
    show(0);
    if ('IntersectionObserver' in window) {
      const io3 = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { start(); io3.disconnect(); } }, { rootMargin: '150px 0px' });
      io3.observe(box);
    } else start();

    let swipe = null, swiped = 0;
    stage.addEventListener('pointerdown', e => { swipe = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', e => {
      if (!swipe) return; const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = Date.now(); show(cur + (dx < 0 ? 1 : -1)); }
    });
    stage.addEventListener('pointercancel', () => { swipe = null; });
    box.addEventListener('click', e => {
      if (Date.now() - swiped < 400) return;
      const st = e.target.closest('[data-step]'); if (st) return show(cur + Number(st.dataset.step));
      const pk = e.target.closest('[data-pick]'); if (!pk) return;
      const i = Number(pk.dataset.pick);
      if (pk.classList.contains('ix__hit') && i === cur) return openInvite(cur);
      show(i);
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(cur + (e.key === 'ArrowRight' ? 1 : -1)); $(`.ix__phone[data-slot="0"] .ix__hit`, box)?.focus({ preventScroll: true }); }
    });
    $('[data-try]', sec).addEventListener('click', () => openInvite(cur));
  }

  /* Probar una invitación completa: sobres, música, animaciones y secciones funcionan dentro del visor */
  let inviteDlg = null;
  function openInvite(i) {
    const v = INVITES[i];
    if (!inviteDlg) {
      inviteDlg = document.createElement('dialog');
      inviteDlg.className = 'ixt';
      inviteDlg.setAttribute('aria-labelledby', 'ixt-title');
      inviteDlg.innerHTML = `<div class="ixt__bar"><p class="ixt__title" id="ixt-title"></p>
        <a class="ixt__open" target="_blank" rel="noopener">Abrir en pestaña nueva <span aria-hidden="true">↗</span></a>
        <button class="ixt__close" type="button" aria-label="Cerrar invitación">${ico('M6 6l12 12M18 6L6 18')}</button></div>
        <div class="ixt__body"><div class="ixt__phone"><iframe title="Invitación" allow="autoplay; fullscreen; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>`;
      document.body.append(inviteDlg);
      /* al cerrar se descarga la invitación para que su música se detenga */
      const cleanup = () => { const f = $('iframe', inviteDlg); if (f.getAttribute('src') !== 'about:blank') f.src = 'about:blank'; document.documentElement.classList.remove('ixt-lock'); };
      const close = () => { if (inviteDlg.open) inviteDlg.close(); cleanup(); };
      $('.ixt__close', inviteDlg).addEventListener('click', close);
      inviteDlg.addEventListener('click', e => { if (e.target === inviteDlg || e.target.classList.contains('ixt__body')) close(); });
      inviteDlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
      inviteDlg.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
      inviteDlg.addEventListener('close', cleanup);
    }
    $('.ixt__title', inviteDlg).innerHTML = `<b>${esc(v.kind)}</b> · ${esc(v.name)}`;
    $('.ixt__open', inviteDlg).href = v.url;
    $('iframe', inviteDlg).title = `Invitación de ${v.kind}: ${v.name}`;
    $('iframe', inviteDlg).src = v.url;
    document.documentElement.classList.add('ixt-lock');
    if (typeof inviteDlg.showModal === 'function') inviteDlg.showModal(); else { window.open(v.url, '_blank', 'noopener'); }
  }

  const invitaSpot = home ? $('#video') : null; /* la publicidad de Invita Xalapa solo va en Inicio */
  if (invitaSpot) {
    const font = document.createElement('link');
    font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;1,500&display=swap';
    document.head.append(font);
    const sec = invitaSection();
    invitaSpot.after(sec);
    invitaCarousel(sec);
    const io2 = 'IntersectionObserver' in window && !reduce ? new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io2.unobserve(x.target); } }), { threshold: .15 }) : null;
    $$('.reveal', sec).forEach(n => (io2 ? io2.observe(n) : n.classList.add('is-in')));
  }

  /* ---------- Encuadre de las portadas (se ajusta desde el panel: posición y acercamiento) ---------- */
  const framedCovers = [];
  function sizeCover(f) {
    const r = f.el.getBoundingClientRect(); if (!r.width || !r.height || !f.w) return;
    const k = Math.max(r.width / f.w, r.height / f.h) * (f.c.zoom || 1);
    f.el.style.backgroundSize = `${Math.ceil(f.w * k)}px ${Math.ceil(f.h * k)}px`;
  }
  function frameCover(el, c) {
    if (!el || !c) return;
    if (c.src) el.style.backgroundImage = `url("${String(c.src).replace(/["\\]/g, '')}")`;
    el.style.backgroundPosition = `${c.x ?? 50}% ${c.y ?? 50}%`;
    const url = (/url\(["']?([^"')]+)["']?\)/.exec(el.style.backgroundImage) || [])[1];
    if (!url || !(Number(c.zoom) > 1)) return;
    const img = new Image();
    img.onload = () => { const f = { el, c, w: img.naturalWidth, h: img.naturalHeight }; framedCovers.push(f); sizeCover(f); };
    img.src = url;
  }
  let coverTimer = 0;
  addEventListener('resize', () => { clearTimeout(coverTimer); coverTimer = setTimeout(() => framedCovers.forEach(sizeCover), 120); }, { passive: true });
  const coverKeyOf = el => (/covers\/([a-z0-9-]+)\.(?:jpe?g|png|webp)/i.exec(el.style.backgroundImage || '') || [])[1] || null;
  siteData.then(site => {
    const cv = site?.covers || {};
    if (!Object.keys(cv).length) return;
    scrollPanels.forEach(sec => { const key = sec.id === 'inicio' ? 'inicio' : (sec.dataset.coverCategory || sec.id); if (cv[key]) frameCover(scrollMedia.get(sec) || sec, cv[key]); });
    $$('.phero').forEach(el => { const key = coverKeyOf(el); if (key && cv[key]) frameCover(el, cv[key]); });
  });

  function staticGallery(gal) {
    const items = (S.galleries[gal.dataset.gallery] || []).map(i => ({ ...i, src: p(i.src) }));
    gal.innerHTML = items.map((i, n) => `<figure class="reveal"><button type="button" data-i="${n}" aria-label="Ampliar: ${esc(i.alt)}"><img src="${esc(i.src)}" alt="${esc(i.alt)}"${i.w ? ` width="${i.w}" height="${i.h}"` : ''} loading="lazy"></button></figure>`).join('');
    const lb = document.createElement('div');
    lb.className = 'lb'; lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Foto ampliada');
    lb.innerHTML = '<button class="lb__x" type="button" aria-label="Cerrar">×</button><button class="lb__p" type="button" aria-label="Anterior">‹</button><button class="lb__n" type="button" aria-label="Siguiente">›</button><figure><img alt=""><figcaption></figcaption></figure>';
    B.append(lb);
    let cur = 0, from;
    const show = n => { cur = (n + items.length) % items.length; const im = $('img', lb); im.src = items[cur].src; im.alt = items[cur].alt; $('figcaption', lb).textContent = `${cur + 1} / ${items.length}`; };
    const open = n => { from = document.activeElement; show(n); lb.hidden = false; B.classList.add('lock'); $('.lb__x', lb).focus(); };
    const close = () => { lb.hidden = true; B.classList.remove('lock'); from && from.focus({ preventScroll: true }); };
    gal.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) open(+b.dataset.i); });
    $('.lb__x', lb).onclick = close; $('.lb__p', lb).onclick = () => show(cur - 1); $('.lb__n', lb).onclick = () => show(cur + 1);
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    document.addEventListener('keydown', e => { if (lb.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
  }

  async function panelGalleries(gal, catId) {
    const [site] = await Promise.all([siteData.then(d => d || getJson('public/site')), loadGalleryLib()]);
    const cat = (site.categories || []).find(c => c.id === catId);
    const sections = (cat?.sections || []).map(s => ({ ...s, galleries: s.galleries.filter(g => g.photo_count > 0) })).filter(s => s.galleries.length);
    const isPortfolio = (s, g) => s.slug === 'portafolio' && g.slug === 'portafolio';
    const portfolio = sections.flatMap(s => s.galleries.filter(g => isPortfolio(s, g)))[0];
    // Mientras el panel no haya recibido las fotos de siempre, se quedan las fijas; después manda el panel.
    if (!site.site_photos_imported) staticGallery(gal); else { gal.className = ''; gal.innerHTML = ''; }
    gal.dataset.gallery = '';
    if (portfolio && site.site_photos_imported) {
      gal.innerHTML = '';
      const d = await getJson('public/gallery?id=' + encodeURIComponent(portfolio.id));
      window.JAGallery.render(gal, { gallery: { ...d.gallery, name: '', description: '' }, photos: d.photos, layout: d.gallery.layout });
    }
    const rest = sections.map(s => ({ ...s, galleries: s.galleries.filter(g => !isPortfolio(s, g)) })).filter(s => s.galleries.length);
    if (!portfolio && !rest.length && site.site_photos_imported && !(S.galleries || {})[gal.dataset.gallery || '']?.length) gal.innerHTML = '<p class="jg-msg jg-msg--soon">Muy pronto compartiremos aquí nuevas fotografías.</p>';
    if (!rest.length) return;
    const box = document.createElement('div');
    box.className = 'jg-sections';
    box.innerHTML = rest.map(s => `<section class="jg-sec"><h2 class="jg-sec__title">${esc(s.name)}</h2>${s.description ? `<p class="jg-sec__desc">${esc(s.description)}</p>` : ''}
      <div class="jg-cards">${s.galleries.map(g => `<a class="jg-card" href="${galleryUrl(g)}"><span class="jg-card__img">${g.cover ? `<img src="${esc(g.cover)}" alt="${esc(g.name)}" loading="lazy">` : ''}</span>
        <span class="jg-card__name">${esc(g.name)}</span><span class="jg-card__n">${g.photo_count} ${g.photo_count === 1 ? 'fotografía' : 'fotografías'}</span></a>`).join('')}</div></section>`).join('');
    gal.after(box);
  }

  const gal = $('[data-gallery]');
  if (gal) {
    if (API && PAGE_CAT[page]) panelGalleries(gal, PAGE_CAT[page]).catch(() => { if (gal.dataset.gallery) staticGallery(gal); });
    else staticGallery(gal);
  }

  /* ---------- Categorías creadas en el panel: categoria/index.html?id=… ---------- */
  const catHost = $('[data-category-page]');
  if (catHost) {
    const id = new URLSearchParams(location.search).get('id') || '';
    siteData.then(site => {
      const cat = site?.categories?.find(c => c.id === id);
      if (!cat) { $('[data-category-title]').textContent = 'Categoría no encontrada'; catHost.innerHTML = '<p class="jg-msg">Esta categoría no existe o cambió de nombre. <a class="link" href="' + p('index.html') + '">Volver al inicio</a></p>'; return; }
      document.title = S.brand + ' · ' + cat.name;
      $('[data-category-title]').textContent = cat.name + '.';
      const cover = site.covers?.[cat.id];
      if (cover?.src) {
        const head = $('.cat-head'), hero = document.createElement('section');
        hero.className = 'phero'; hero.innerHTML = `<div class="phero__in"><h1>${esc(cat.name)}.</h1></div>`;
        head.replaceWith(hero); frameCover(hero, cover);
      }
      catHost.dataset.gallery = 'none';
      return panelGalleries(catHost, cat.id);
    }).catch(() => { catHost.innerHTML = '<p class="jg-msg">No se pudo cargar esta categoría. Revisa tu conexión e inténtalo de nuevo.</p>'; });
  }

  /* ---------- Página de una galería: galeria/index.html?id=… ---------- */
  const jgPage = $('[data-jg-page]');
  if (jgPage) {
    const q = new URLSearchParams(location.search);
    const path = q.get('id') ? 'public/gallery?id=' + encodeURIComponent(q.get('id'))
      : `public/gallery?category=${encodeURIComponent(q.get('c') || '')}&section=${encodeURIComponent(q.get('s') || '')}&gallery=${encodeURIComponent(q.get('g') || '')}`;
    Promise.all([getJson(path), loadGalleryLib()]).then(([d]) => {
      const g = d.gallery;
      document.title = S.brand + ' · ' + g.name;
      $('[data-jg-crumb]').innerHTML = `<a href="${catPage(g.category.id)}">${esc(g.category.name)}</a> · ${esc(g.section.name)}`;
      window.JAGallery.render($('[data-jg-gallery]'), { gallery: g, photos: d.photos, layout: g.layout });
    }).catch(e => {
      $('[data-jg-gallery]').innerHTML = `<p class="jg-msg">${e.status === 404 ? 'Esta galería no existe o fue eliminada.' : 'No se pudo cargar la galería. Revisa tu conexión e inténtalo de nuevo.'}</p>`;
    });
  }

  /* ---------- Contacto: validación y envío real por WhatsApp o correo (APROXIMACIÓN) ---------- */
  const form = $('#cform');
  if (form) {
    const wa = /^\d{10,15}$/.test(S.whatsapp || ''), mail = /^\S+@\S+\.\S+$/.test(S.email || ''), st = $('#status');
    const direct = $('#direct');
    direct.innerHTML = (wa ? `<a class="btn btn--wa" href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">${WA_ICON}<span>Escribir por WhatsApp</span></a><span class="wanum">${esc(S.phoneDisplay)}</span><br>` : '') + (mail ? `<a class="link" href="mailto:${esc(S.email)}">${esc(S.email)}</a>` : '') +
      (wa || mail ? '' : '<p class="note">Falta configurar tu WhatsApp y correo en <code>assets/js/config.js</code>.</p>');
    const t = new URLSearchParams(location.search).get('tipo'); if (t && form.tipo.querySelector(`[value="${t}"]`)) form.tipo.value = t;
    const rules = { nombre: v => v.trim().length >= 2 || 'Escribe tu nombre.', correo: v => /^\S+@\S+\.\S+$/.test(v) || 'Escribe un correo válido, como nombre@dominio.com.', tipo: v => !!v || 'Elige el tipo de sesión.', mensaje: v => v.trim().length >= 10 || 'Cuéntame un poco más (mínimo 10 caracteres).' };
    const check = n => { const f = form[n], r = rules[n](f.value), e = $('#err-' + n); e.textContent = r === true ? '' : r; f.setAttribute('aria-invalid', r === true ? 'false' : 'true'); return r === true; };
    Object.keys(rules).forEach(n => { form[n].addEventListener('blur', () => check(n)); form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n); }); });
    form.addEventListener('submit', e => {
      e.preventDefault(); st.className = 'status';
      const bad = Object.keys(rules).filter(n => !check(n)); if (bad.length) { form[bad[0]].focus(); st.textContent = 'Revisa los campos marcados.'; st.classList.add('is-err'); return; }
      const via = e.submitter ? e.submitter.value : 'whatsapp', tipo = form.tipo.selectedOptions[0].text;
      const msg = `Hola, soy ${form.nombre.value.trim()}.\nSesión: ${tipo}\n${form.fecha.value ? 'Fecha: ' + form.fecha.value + '\n' : ''}${form.mensaje.value.trim()}\nMi correo: ${form.correo.value.trim()}${form.tel.value ? '\nTel: ' + form.tel.value.trim() : ''}`;
      if (via === 'whatsapp' && !wa) { st.textContent = 'WhatsApp aún no está configurado. Usa el envío por correo o edita assets/js/config.js.'; st.classList.add('is-err'); return; }
      if (via === 'correo' && !mail) { st.textContent = 'El correo aún no está configurado en assets/js/config.js.'; st.classList.add('is-err'); return; }
      if (via === 'whatsapp') window.open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      else location.href = `mailto:${S.email}?subject=${encodeURIComponent('Consulta de ' + tipo)}&body=${encodeURIComponent(msg)}`;
      st.textContent = via === 'whatsapp' ? 'Abrimos WhatsApp con tu mensaje listo. Solo falta que lo envíes.' : 'Abrimos tu app de correo con el mensaje listo. Solo falta que lo envíes.'; st.classList.add('is-ok');
    });
  }

  /* ---------- Aviso de aproximación + animaciones de entrada (fadeIn / fadeInLeft) ---------- */
  if (S.showApproxNotes && B.hasAttribute('data-approx')) {
    const a = document.createElement('button'); a.type = 'button'; a.className = 'approx'; a.textContent = 'Aproximación pendiente de verificar ✕';
    a.onclick = () => a.remove(); B.append(a);
  }
  const els = $$('.reveal,.reveal-left');
  if (reduce || !('IntersectionObserver' in window)) els.forEach(n => n.classList.add('is-in'));
  else { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { threshold: .15 }); els.forEach(n => io.observe(n)); }
})();
