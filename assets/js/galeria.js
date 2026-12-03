/* Galerías del panel del fotógrafo: un solo dibujante para el sitio público y la vista previa del panel.
   JAGallery.render(contenedor, { gallery, photos, layout, edit }) → { destroy() }
   Diseños: grid, masonry, editorial, single, vertical, carousel, magazine, free.
   El tamaño (móvil ≤ 640 px, tableta ≤ 1024 px) se mide sobre el contenedor, así la vista previa del
   panel muestra exactamente lo que verá cada dispositivo. */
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
    hover: 'none', free_items: {}
  };
  const merge = l => ({ ...DEF, ...(l || {}), mobile: { ...DEF.mobile, ...(l?.mobile || {}) }, animation: { ...DEF.animation, ...(l?.animation || {}) }, free_items: { ...(l?.free_items || {}) } });

  /* ---------- lightbox compartido ---------- */
  let lb, lbItems = [], lbCur = 0, lbFrom = null;
  function lightbox() {
    if (lb) return lb;
    lb = document.createElement('div');
    lb.className = 'jg-lb'; lb.hidden = true;
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Fotografía ampliada');
    lb.innerHTML = '<button class="jg-lb__x" type="button" aria-label="Cerrar">×</button><button class="jg-lb__p" type="button" aria-label="Anterior">‹</button><button class="jg-lb__n" type="button" aria-label="Siguiente">›</button><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.append(lb);
    const show = n => {
      lbCur = (n + lbItems.length) % lbItems.length;
      const it = lbItems[lbCur], im = lb.querySelector('img');
      im.src = it.src_large || it.src; im.alt = it.alt || '';
      lb.querySelector('figcaption').textContent = `${lbCur + 1} / ${lbItems.length}`;
    };
    const close = () => { lb.hidden = true; document.documentElement.classList.remove('jg-lock'); lbFrom?.focus?.({ preventScroll: true }); };
    lb._show = show; lb._close = close;
    lb.querySelector('.jg-lb__x').onclick = close;
    lb.querySelector('.jg-lb__p').onclick = () => show(lbCur - 1);
    lb.querySelector('.jg-lb__n').onclick = () => show(lbCur + 1);
    lb.addEventListener('click', e => { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });
    let x0 = null;
    lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(lbCur + (dx < 0 ? 1 : -1)); x0 = null; });
    document.addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(lbCur - 1);
      if (e.key === 'ArrowRight') show(lbCur + 1);
    });
    return lb;
  }
  function openLightbox(items, n) {
    const box = lightbox();
    lbItems = items; lbFrom = document.activeElement;
    box._show(n); box.hidden = false;
    document.documentElement.classList.add('jg-lock');
    box.querySelector('.jg-lb__x').focus();
  }

  /* ---------- dibujo ---------- */
  function render(el, { gallery = {}, photos = [], layout, edit = null } = {}) {
    const L = merge(layout);
    const list = photos.filter(p => p && p.src);
    el.classList.add('jg');
    el.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'jg__in';
    el.append(wrap);
    if (L.title_position === 'top' && (gallery.name || gallery.description)) {
      const head = document.createElement('header');
      head.className = 'jg__head';
      head.innerHTML = (gallery.name ? `<h2>${esc(gallery.name)}</h2>` : '') + (gallery.description ? `<p>${esc(gallery.description)}</p>` : '');
      wrap.append(head);
    }
    const body = document.createElement('div');
    body.className = 'jg__body';
    wrap.append(body);
    if (!list.length) { body.innerHTML = '<p class="jg__empty">Esta galería todavía no tiene fotografías.</p>'; }

    const set = (k, v) => el.style.setProperty(k, v);
    set('--jg-bg', L.background); set('--jg-fg', L.text_color);
    set('--jg-bw', L.border_width + 'px'); set('--jg-bc', L.border_color); set('--jg-br', L.border_radius + 'px');
    set('--jg-maxw', L.max_width ? L.max_width + 'px' : 'none'); set('--jg-pad-y', L.padding_y + 'px');
    set('--jg-scale', L.image_scale + '%');
    set('--jg-dur', L.animation.duration + 'ms'); set('--jg-ease', EASE[L.animation.easing] || EASE.smooth);
    const k = L.animation.intensity / 100;
    set('--jg-dist', Math.round(16 + 84 * k) + 'px'); set('--jg-zoom', (1 + 0.04 + 0.26 * k).toFixed(3));
    el.dataset.hover = L.hover;

    let current = '', io = null, ro = null, cleanup = [];
    const figure = (p, i, extra = '') => {
      const ratio = L.aspect !== 'original' ? RATIO[L.aspect] : (p.width && p.height ? `${p.width} / ${p.height}` : '');
      const fit = L.aspect !== 'original';
      const pos = `${p.crop_x ?? 50}% ${p.crop_y ?? 50}%`;
      const zoom = Number(p.zoom) > 1 ? `transform:scale(${Number(p.zoom)});transform-origin:${pos};` : '';
      return `<figure class="jg-item${fit ? ' is-fit' : ''}${extra}" data-i="${i}" data-id="${esc(p.id)}">
        <button type="button" class="jg-item__btn" aria-label="Ampliar fotografía ${i + 1}${p.alt ? ': ' + esc(p.alt) : ''}" style="${ratio && fit ? `aspect-ratio:${ratio};` : ''}">
          <img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async"${p.width && p.height ? ` width="${p.width}" height="${p.height}"` : ''}
            style="${fit ? `object-position:${pos};` : ''}${zoom}">
        </button></figure>`;
    };

    function draw() {
      const w = el.clientWidth || window.innerWidth;
      const bp = w <= 640 ? 'm' : w <= 1024 ? 't' : 'd';
      let style = L.style, cols = L.columns, gap = L.gap, padx = L.padding_x;
      if (bp === 't') { cols = style === 'free' ? cols : Math.min(cols, L.columns_tablet); padx = Math.min(padx, 32); }
      if (bp === 'm') {
        gap = L.mobile.gap; padx = L.mobile.padding_x; cols = L.mobile.columns;
        if (L.mobile.style !== 'same') style = L.mobile.style;
        else if (style === 'free') style = 'grid';
        if (style === 'single' && L.mobile.style !== 'same') { style = 'vertical'; cols = 1; }
      }
      if (['single', 'vertical'].includes(style)) cols = 1;
      if (style === 'editorial') cols = Math.max(1, Math.min(cols, bp === 'm' ? 1 : 3));
      set('--jg-gap', gap + 'px'); set('--jg-pad-x', padx + 'px'); set('--jg-cols', cols);
      const key = [style, cols, bp, w > 0 ? Math.round(w / 40) : 0].join('|');
      if (key === current) return;
      current = key;
      el.dataset.style = style; el.dataset.bp = bp;
      if (!list.length) return;
      body.className = 'jg__body jg--' + style;
      body.style.height = '';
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
      } else {
        body.innerHTML = list.map((p, i) => figure(p, i, style === 'editorial' && i % 3 === 0 && cols > 1 ? ' e-wide' : '')).join('');
      }
      animate();
    }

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
      if (type === 'none' || reduce() || !('IntersectionObserver' in window)) { items.forEach(n => n.classList.add('is-in')); return; }
      el.dataset.anim = type === 'stagger' ? 'slide-up' : type;
      let batch = 0, timer = null;
      io = new IntersectionObserver(entries => {
        entries.filter(x => x.isIntersecting).forEach(x => {
          const delay = (type === 'stagger' ? L.animation.stagger * 1.5 : L.animation.stagger) * batch++;
          x.target.style.transitionDelay = Math.min(delay, 1800) + 'ms';
          x.target.classList.add('is-in');
          io.unobserve(x.target);
          clearTimeout(timer); timer = setTimeout(() => { batch = 0; }, 120);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
      items.forEach(n => io.observe(n));
    }

    const onClick = e => {
      if (edit && L.style === 'free') return;
      const b = e.target.closest('.jg-item__btn');
      if (b) openLightbox(list, +b.closest('.jg-item').dataset.i);
    };
    el.addEventListener('click', onClick);
    cleanup.push(() => el.removeEventListener('click', onClick));
    if ('ResizeObserver' in window) {
      let raf = 0;
      ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { draw(); if (L.style === 'free' && el.dataset.style === 'free') placeFree(); }); });
      ro.observe(el);
    } else { const r = () => draw(); addEventListener('resize', r); cleanup.push(() => removeEventListener('resize', r)); }
    draw();
    return { destroy() { io?.disconnect(); ro?.disconnect(); cleanup.forEach(f => f()); el.innerHTML = ''; }, layout: L };
  }

  window.JAGallery = { render, openLightbox };
})();
