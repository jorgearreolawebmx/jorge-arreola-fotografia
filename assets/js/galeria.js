/* Galerías del panel del fotógrafo: un solo dibujante para el sitio público y la vista previa del panel.
   JAGallery.render(contenedor, { gallery, photos, layout, edit }) → { destroy() }
   Diseños: grid, masonry, editorial, single, vertical, carousel, magazine, free, parallax (columnas en movimiento).
   El tamaño (móvil ≤ 640 px, tableta ≤ 1024 px) se mide sobre el contenedor, así la vista previa del
   panel muestra exactamente lo que verá cada dispositivo.
   Visor: la foto elegida "vuela" desde su lugar a una vista grande con título y tira de miniaturas. */
(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = { ease: 'ease', 'ease-out': 'ease-out', 'ease-in-out': 'ease-in-out', smooth: 'cubic-bezier(.2,.7,.2,1)' };
  const RATIO = { '1:1': '1 / 1', '4:5': '4 / 5', '3:2': '3 / 2', '2:3': '2 / 3', '16:9': '16 / 9' };
  const DEF = {
    style: 'grid', columns: 3, columns_tablet: 2, gap: 12, max_width: 1400, aspect: 'original', image_scale: 100, padding_x: 40, padding_y: 60,
    border_width: 0, border_color: '#ffffff', border_radius: 0, background: '#0c0c0c', text_color: '#ffffff', title_position: 'top',
    mobile: { style: 'same', columns: 1, gap: 8, padding_x: 16 }, animation: { type: 'fade', duration: 800, intensity: 50, stagger: 80, easing: 'smooth' },
    hover: 'none', captions: false, free_items: {}
  };
  const merge = l => ({ ...DEF, ...(l || {}), mobile: { ...DEF.mobile, ...(l?.mobile || {}) }, animation: { ...DEF.animation, ...(l?.animation || {}) }, free_items: { ...(l?.free_items || {}) } });
  const isDrive = u => /\/thumbnail\?id=/.test(u || '');
  const sized = (u, w) => (isDrive(u) ? u.replace(/sz=w\d+/, 'sz=w' + w) : u);
  const srcset = p => (isDrive(p.src) ? [400, 800, 1200, 1600].map(w => `${sized(p.src, w)} ${w}w`).join(', ') : '');
  const bigSrc = p => (isDrive(p.src) ? sized(p.src, Math.min(2400, Math.ceil(Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) / 400) * 400)) : (p.src_large || p.src));

  /* ================================================================== visor */
  let V = null;
  function viewer() {
    if (V) return V;
    const el = document.createElement('div');
    el.className = 'jg-v'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Fotografía ampliada');
    el.innerHTML = `<div class="jg-v__bg"></div>
      <header class="jg-v__top"><button class="jg-v__back" type="button" aria-label="Cerrar y volver a la galería"><svg viewBox="0 0 40 12" width="40" height="12" aria-hidden="true"><path d="M40 6H2M7 1L2 6l5 5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></button>
        <h2 class="jg-v__title"></h2><span class="jg-v__count"></span></header>
      <div class="jg-v__stage"><button class="jg-v__nav jg-v__nav--p" type="button" aria-label="Anterior">‹</button>
        <figure class="jg-v__fig"><img class="jg-v__img" alt=""><figcaption class="jg-v__cap"></figcaption></figure>
        <button class="jg-v__nav jg-v__nav--n" type="button" aria-label="Siguiente">›</button></div>
      <nav class="jg-v__strip" aria-label="Miniaturas"></nav>`;
    document.body.append(el);
    V = { el, img: el.querySelector('.jg-v__img'), strip: el.querySelector('.jg-v__strip'), items: [], cur: 0, from: null, source: null };
    const close = () => closeViewer();
    el.querySelector('.jg-v__back').onclick = close;
    el.querySelector('.jg-v__nav--p').onclick = () => go(V.cur - 1);
    el.querySelector('.jg-v__nav--n').onclick = () => go(V.cur + 1);
    el.querySelector('.jg-v__stage').addEventListener('click', e => { if (e.target.classList.contains('jg-v__stage')) close(); });
    V.strip.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) go(+b.dataset.n); });
    let x0 = null, y0 = 0;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(V.cur + (dx < 0 ? 1 : -1));
      else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
    });
    document.addEventListener('keydown', e => {
      if (el.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') go(V.cur - 1);
      if (e.key === 'ArrowRight') go(V.cur + 1);
    });
    return V;
  }
  function show(n, animate = true) {
    const v = V, list = v.items;
    v.cur = (n + list.length) % list.length;
    const p = list[v.cur];
    v.img.src = p.src; v.img.alt = p.alt || '';
    const big = bigSrc(p);
    if (big !== p.src) { const pre = new Image(); pre.onload = () => { if (list[v.cur] === p) v.img.src = big; }; pre.src = big; }
    v.el.querySelector('.jg-v__count').textContent = `${v.cur + 1} / ${list.length}`;
    v.el.querySelector('.jg-v__cap').textContent = p.alt || '';
    v.strip.querySelectorAll('[data-n]').forEach(b => { const on = +b.dataset.n === v.cur; b.classList.toggle('is-on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
    v.strip.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce() ? 'auto' : 'smooth' });
    if (animate && !reduce()) v.img.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  function go(n) { if (V && V.items.length > 1) show(n); }
  function openViewer(items, n, { title = '', background = '#111', color = '#fff', source = null } = {}) {
    const v = viewer();
    v.items = items; v.from = document.activeElement; v.source = source;
    v.el.style.setProperty('--jg-v-bg', background); v.el.style.setProperty('--jg-v-fg', color);
    v.el.querySelector('.jg-v__title').textContent = title;
    v.strip.innerHTML = items.map((p, i) => `<button type="button" data-n="${i}" aria-label="Fotografía ${i + 1}"><img src="${esc(p.thumb || sized(p.src, 400))}" alt="" loading="lazy"></button>`).join('');
    v.el.classList.toggle('is-single', items.length < 2);
    v.seq = (v.seq || 0) + 1;
    v.el.hidden = false;
    document.documentElement.classList.add('jg-lock');
    show(n, false);
    v.el.querySelector('.jg-v__back').focus({ preventScroll: true });
    if (reduce()) return;
    // la foto viaja desde su lugar en la galería hasta el centro
    const from = source?.getBoundingClientRect();
    v.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
    v.el.querySelector('.jg-v__strip').animate([{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 180, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    requestAnimationFrame(() => {
      const to = v.img.getBoundingClientRect();
      if (!from || !to.width || !from.width) return;
      const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2), s = from.width / to.width;
      v.img.animate([{ transform: `translate(${dx}px,${dy}px) scale(${s})` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }
  function closeViewer() {
    const v = V; if (!v || v.el.hidden) return;
    let fin = false; const seq = v.seq;
    const done = () => { if (fin || seq !== v.seq) return; fin = true; v.el.hidden = true; document.documentElement.classList.remove('jg-lock'); v.from?.focus?.({ preventScroll: true }); };
    if (reduce()) return done();
    v.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in' }).onfinish = done;
    setTimeout(done, 420); /* por si el navegador pausa la animación */
  }

  /* ================================================================== dibujo */
  function render(el, { gallery = {}, photos = [], layout, edit = null } = {}) {
    const L = merge(layout);
    const list = photos.filter(p => p && p.src);
    el.classList.add('jg');
    el.innerHTML = '';
    el.dataset.title = L.title_position;
    const wrap = document.createElement('div');
    wrap.className = 'jg__in';
    el.append(wrap);
    const name = gallery.name || '';
    if (name || gallery.description) {
      if (L.title_position === 'top' || L.title_position === 'spaced') {
        const head = document.createElement('header');
        head.className = 'jg__head' + (L.title_position === 'spaced' ? ' jg__head--spaced' : '');
        head.innerHTML = (name ? `<h2>${esc(name)}${L.title_position === 'spaced' ? '.' : ''}</h2>` : '') + (gallery.description ? `<p>${esc(gallery.description)}</p>` : '');
        wrap.append(head);
      } else if (L.title_position === 'big' && name) {
        const big = document.createElement('div');
        big.className = 'jg__big'; big.setAttribute('aria-hidden', 'true');
        big.innerHTML = `<span>${esc(name)}</span>`;
        wrap.append(big);
        const h = document.createElement('h2'); h.className = 'jg__sr'; h.textContent = name; wrap.append(h);
        if (gallery.description) { const d = document.createElement('p'); d.className = 'jg__desc'; d.textContent = gallery.description; wrap.append(d); }
      }
    }
    const body = document.createElement('div');
    body.className = 'jg__body';
    wrap.append(body);
    if (!list.length) { body.innerHTML = '<p class="jg__empty">Muy pronto compartiremos aquí nuevas fotografías.</p>'; }

    const set = (k, v) => el.style.setProperty(k, v);
    set('--jg-bg', L.background); set('--jg-fg', L.text_color);
    set('--jg-bw', L.border_width + 'px'); set('--jg-bc', L.border_color); set('--jg-br', L.border_radius + 'px');
    set('--jg-maxw', L.max_width ? L.max_width + 'px' : 'none'); set('--jg-pad-y', L.padding_y + 'px');
    set('--jg-scale', L.image_scale + '%');
    set('--jg-dur', L.animation.duration + 'ms'); set('--jg-ease', EASE[L.animation.easing] || EASE.smooth);
    const k = L.animation.intensity / 100;
    set('--jg-dist', Math.round(16 + 84 * k) + 'px'); set('--jg-zoom', (1 + 0.04 + 0.26 * k).toFixed(3));
    set('--jg-grow', (0.04 + 0.26 * k).toFixed(3));
    el.dataset.hover = L.hover;

    let current = '', io = null, ro = null, cleanup = [], cols = 1, parallaxCols = [];
    const figure = (p, i, extra = '') => {
      const ratio = L.aspect !== 'original' ? RATIO[L.aspect] : (p.width && p.height ? `${p.width} / ${p.height}` : '');
      const fit = L.aspect !== 'original';
      const pos = `${p.crop_x ?? 50}% ${p.crop_y ?? 50}%`;
      const zoom = Number(p.zoom) > 1 ? `transform:scale(${Number(p.zoom)});transform-origin:${pos};` : '';
      const set = srcset(p);
      const sizes = `(max-width:640px) ${Math.round(100 / Math.max(1, L.mobile.columns))}vw, ${Math.max(20, Math.round(100 / Math.max(1, cols)))}vw`;
      return `<figure class="jg-item${fit ? ' is-fit' : ''}${extra}" data-i="${i}" data-id="${esc(p.id)}">
        <button type="button" class="jg-item__btn" aria-label="Ampliar fotografía ${i + 1}${p.alt ? ': ' + esc(p.alt) : ''}" style="${ratio && fit ? `aspect-ratio:${ratio};` : ''}">
          <img src="${esc(p.src)}"${set ? ` srcset="${esc(set)}" sizes="${sizes}"` : ''} alt="${esc(p.alt)}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async"${i < 2 ? ' fetchpriority="high"' : ''}${p.width && p.height ? ` width="${p.width}" height="${p.height}"` : ''}
            style="${fit ? `object-position:${pos};` : ''}${zoom}">
        </button>${L.captions && p.alt ? `<figcaption class="jg-item__cap">${esc(p.alt)}</figcaption>` : ''}</figure>`;
    };

    function draw() {
      const w = el.clientWidth || window.innerWidth;
      const bp = w <= 640 ? 'm' : w <= 1024 ? 't' : 'd';
      let style = L.style, gap = L.gap, padx = L.padding_x;
      cols = L.columns;
      if (bp === 't') { cols = style === 'free' ? cols : Math.min(cols, L.columns_tablet); padx = Math.min(padx, 32); }
      if (bp === 'm') {
        gap = L.mobile.gap; padx = L.mobile.padding_x; cols = L.mobile.columns;
        if (L.mobile.style !== 'same') style = L.mobile.style;
        else if (style === 'free') style = 'grid';
        if (style === 'single' && L.mobile.style !== 'same') { style = 'vertical'; cols = 1; }
      }
      if (['single', 'vertical'].includes(style)) cols = 1;
      if (style === 'editorial') cols = Math.max(1, Math.min(cols, bp === 'm' ? 1 : 3));
      if (style === 'parallax' && cols < 2) style = 'masonry';
      set('--jg-gap', gap + 'px'); set('--jg-pad-x', padx + 'px'); set('--jg-cols', cols);
      const key = [style, cols, bp, w > 0 ? Math.round(w / 40) : 0].join('|');
      if (key === current) return;
      current = key;
      el.dataset.style = style; el.dataset.bp = bp;
      if (!list.length) return;
      body.className = 'jg__body jg--' + style;
      body.style.height = ''; body.style.paddingTop = ''; body.style.paddingBottom = '';
      parallaxCols = [];
      if (style === 'carousel') {
        body.innerHTML = `<div class="jg-track" tabindex="0" aria-label="Carrusel de fotografías">${list.map((p, i) => figure(p, i)).join('')}</div>
          <button class="jg-nav jg-nav--p" type="button" aria-label="Anterior">‹</button><button class="jg-nav jg-nav--n" type="button" aria-label="Siguiente">›</button>`;
        const track = body.querySelector('.jg-track');
        const step = dir => track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: reduce() ? 'auto' : 'smooth' });
        body.querySelector('.jg-nav--p').onclick = () => step(-1);
        body.querySelector('.jg-nav--n').onclick = () => step(1);
        track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
      } else if (style === 'magazine') {
        const pattern = i => (cols < 3 ? '' : [' m-big', '', '', ' m-tall', ' m-wide', '', ''][i % 7]);
        body.innerHTML = list.map((p, i) => figure(p, i, pattern(i))).join('');
        const inner = Math.min(el.clientWidth - padx * 2, L.max_width || 1e9);
        set('--jg-row', Math.max(120, Math.round(((inner - gap * (cols - 1)) / cols) * 0.8)) + 'px');
      } else if (style === 'free') {
        body.innerHTML = list.map((p, i) => figure(p, i)).join('');
        placeFree();
      } else if (style === 'parallax') {
        // las fotos se reparten en columnas (en orden de lectura) y cada columna se desplaza a su propia velocidad
        const groups = Array.from({ length: cols }, () => []);
        list.forEach((p, i) => groups[i % cols].push(figure(p, i)));
        body.innerHTML = groups.map((g, c) => `<div class="jg-col" data-c="${c}">${g.join('')}</div>`).join('');
        parallaxCols = [...body.querySelectorAll('.jg-col')];
        onScroll();
      } else {
        body.innerHTML = list.map((p, i) => figure(p, i, style === 'editorial' && i % 3 === 0 && cols > 1 ? ' e-wide' : '')).join('');
      }
      body.querySelectorAll('img').forEach(im => { if (im.complete && im.naturalWidth) im.classList.add('is-loaded'); else im.addEventListener('load', () => im.classList.add('is-loaded'), { once: true }); });
      animate();
    }

    /* columnas en movimiento (referencia: columnas alternas que avanzan a distinta velocidad) */
    const SPEEDS = [0, 1, 0.45, 0.8, 0.25, 0.6];
    let ticking = false;
    function onScroll() {
      if (!parallaxCols.length || reduce()) return;
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const r = body.getBoundingClientRect(), vh = innerHeight;
        const range = Math.min(r.height * 0.12, 420) * (0.3 + L.animation.intensity / 70);
        const progress = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        body.style.paddingTop = body.style.paddingBottom = Math.round(range / 2) + 'px';
        parallaxCols.forEach((col, c) => {
          const s = SPEEDS[c % SPEEDS.length];
          col.style.transform = `translate3d(0,${((0.5 - progress) * range * s * (c % 2 ? 1 : -1)).toFixed(1)}px,0)`;
        });
      });
    }
    addEventListener('scroll', onScroll, { passive: true, capture: true });
    cleanup.push(() => removeEventListener('scroll', onScroll, { capture: true }));

    function freePos(p, i) {
      const f = L.free_items[p.id];
      if (f) return f;
      return { x: (i % 3) * 34, y: Math.floor(i / 3) * 36, w: 30, z: 1 };
    }
    function placeFree() {
      let bottom = 0;
      body.querySelectorAll('.jg-item').forEach(fig => {
        const p = list[+fig.dataset.i], f = freePos(p, +fig.dataset.i);
        const ratio = L.aspect !== 'original' ? (s => { const [a, b] = s.split(':').map(Number); return b / a; })(L.aspect) : (p.width && p.height ? p.height / p.width : 1.25);
        Object.assign(fig.style, { left: f.x + '%', top: `calc(var(--jg-fw) * ${f.y / 100})`, width: f.w + '%', zIndex: f.z });
        bottom = Math.max(bottom, f.y + f.w * ratio);
      });
      body.style.setProperty('--jg-fw', body.clientWidth + 'px');
      body.style.height = `${Math.ceil(body.clientWidth * (bottom / 100)) + 8}px`;
      if (edit) enableFreeEdit();
    }

    function enableFreeEdit() {
      body.classList.add('is-editing');
      body.querySelectorAll('.jg-item').forEach(fig => {
        if (fig.querySelector('.jg-handle')) return;
        const h = document.createElement('span'); h.className = 'jg-handle'; h.title = 'Arrastra para cambiar el tamaño'; fig.append(h);
        fig.addEventListener('pointerdown', e => {
          if (e.button !== 0) return;
          e.preventDefault();
          const resize = e.target === h, id = fig.dataset.id, i = +fig.dataset.i;
          const start = { ...freePos(list[i], i) }, W = body.getBoundingClientRect().width || body.clientWidth, x0 = e.clientX, y0 = e.clientY;
          const maxZ = Math.max(1, ...Object.values(L.free_items).map(v => v.z || 1));
          if (!resize) start.z = Math.min(99, maxZ + 1);
          fig.setPointerCapture(e.pointerId);
          const move = ev => {
            const dx = (ev.clientX - x0) / W * 100, dy = (ev.clientY - y0) / W * 100;
            const f = resize
              ? { ...start, w: Math.round(Math.max(5, Math.min(100 - start.x, start.w + dx))) }
              : { ...start, x: Math.round(Math.max(0, Math.min(100 - start.w, start.x + dx))), y: Math.round(Math.max(0, start.y + dy)) };
            L.free_items[id] = f;
            placeFree();
          };
          const up = () => { fig.removeEventListener('pointermove', move); fig.removeEventListener('pointerup', up); edit.onFreeChange?.({ ...L.free_items }); };
          fig.addEventListener('pointermove', move); fig.addEventListener('pointerup', up);
        });
      });
    }

    function animate() {
      io?.disconnect();
      const type = L.animation.type;
      const items = [...body.querySelectorAll('.jg-item')];
      if (type === 'none' || reduce() || !('IntersectionObserver' in window)) { items.forEach(n => n.classList.add('is-in')); delete el.dataset.anim; return; }
      el.dataset.anim = type === 'stagger' ? 'slide-up' : type;
      let batch = 0, timer = null;
      io = new IntersectionObserver(entries => {
        entries.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left).forEach(x => {
          const delay = (type === 'stagger' ? L.animation.stagger * 1.5 : L.animation.stagger) * batch++;
          x.target.style.transitionDelay = Math.min(delay, 1800) + 'ms';
          x.target.classList.add('is-in');
          io.unobserve(x.target);
          clearTimeout(timer); timer = setTimeout(() => { batch = 0; }, 120);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
      items.forEach(n => io.observe(n));
    }

    const onClick = e => {
      if (edit && L.style === 'free') return;
      const b = e.target.closest('.jg-item__btn');
      if (!b) return;
      const fig = b.closest('.jg-item');
      openViewer(list, +fig.dataset.i, { title: name, background: L.background, color: L.text_color, source: b.querySelector('img') });
    };
    el.addEventListener('click', onClick);
    cleanup.push(() => el.removeEventListener('click', onClick));
    if ('ResizeObserver' in window) {
      let raf = 0;
      ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { draw(); if (L.style === 'free' && el.dataset.style === 'free') placeFree(); onScroll(); }); });
      ro.observe(el);
    } else { const r = () => draw(); addEventListener('resize', r); cleanup.push(() => removeEventListener('resize', r)); }
    draw();
    return { destroy() { io?.disconnect(); ro?.disconnect(); cleanup.forEach(f => f()); el.innerHTML = ''; }, layout: L };
  }

  window.JAGallery = { render, openLightbox: (items, n, opts) => openViewer(items, n, opts), closeViewer };
})();
