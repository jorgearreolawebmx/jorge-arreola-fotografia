/* Panel del fotógrafo — Jorge Arreola Fotografía (etapa 3).
   Habla con la API v2 de Cloudflare. Las fotos viajan del navegador directo a Google Drive. */
(() => {
  'use strict';
  const S = window.SITE || {};
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((LOCAL && localStorage.getItem('ja_api')) || (LOCAL ? 'http://localhost:8795/api/v2' : '') || S.adminApi
    || 'https://jorge-arreola-fotografia-admin.pages.dev/api/v2').replace(/\/+$/, '');
  const MAX_BYTES = 200 * 1024 * 1024, BATCH = 50, PARALLEL = 3, MIN_PASS = 10;
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff', gif: 'image/gif' };

  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const icon = {
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    left: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 4l16 16M9.9 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.3 7.6C3.9 9.4 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    upload: '<svg class="dropzone__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    layout: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    min: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  /* ================================================================ sesión y API */
  const store = sessionStorage;
  let token = store.getItem('ja_token') || '', tokenExp = Number(store.getItem('ja_token_exp')) || 0;
  let mustChange = store.getItem('ja_must_change') === '1';
  const saveToken = (t, exp) => { token = t; tokenExp = exp; store.setItem('ja_token', t); store.setItem('ja_token_exp', String(exp)); };
  const clearToken = () => { token = ''; tokenExp = 0; ['ja_token', 'ja_token_exp', 'ja_must_change'].forEach(k => store.removeItem(k)); };

  class ApiError extends Error { constructor(msg, status, data) { super(msg); this.status = status; this.data = data; } }
  async function api(method, path, body) {
    if (path.startsWith('admin/') && !token) throw new ApiError('Sesión cerrada.', 401);   // ya no hay sesión: no repetir avisos
    let r;
    try {
      r = await fetch(`${API}/${path}`, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch { throw new ApiError('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.', 0); }
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && path.startsWith('admin/')) { sessionEnded(data.error); throw new ApiError(data.error || 'Sesión vencida.', 401, data); }
    if (!r.ok && r.status !== 207) throw new ApiError(data.error || `Error ${r.status}`, r.status, data);
    return data;
  }

  /* ================================================================ avisos y diálogos */
  function toast(msg, kind = '') {
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' toast--' + kind : ''); t.textContent = msg;
    $('#toasts').append(t); setTimeout(() => t.remove(), kind === 'err' ? 7000 : 3800);
  }
  const fail = e => { if (e && e.status !== 401) toast(e.message || String(e), 'err'); };

  const dlg = $('#dlg');
  /** Abre un diálogo. onSubmit(form) puede lanzar un error (se muestra) o devolver el resultado. */
  function openDialog({ title, body, submit = 'Guardar', cancel = 'Cancelar', danger = false, wide = false, extra = '', onOpen, onSubmit }) {
    return new Promise(resolve => {
      dlg.className = 'dlg' + (wide ? ' dlg--wide' : '');
      dlg.innerHTML = `<form method="dialog" novalidate>
        <div class="dlg__head"><h2>${esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="Cerrar">${icon.close}</button></div>
        <div class="dlg__body">${body}<p class="dlg__err" role="alert"></p></div>
        <div class="dlg__foot">${extra}${cancel ? `<button class="btn" type="button" data-close>${esc(cancel)}</button>` : ''}${submit ? `<button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" type="submit">${esc(submit)}</button>` : ''}</div></form>`;
      const form = $('form', dlg), err = $('.dlg__err', dlg);
      let done = false;
      const finish = v => { if (done) return; done = true; if (dlg.open) dlg.close(); resolve(v); };
      $$('[data-close]', dlg).forEach(b => b.addEventListener('click', () => finish(null)));
      dlg.onclose = () => { if (!dlg.open) finish(null); }; /* un cierre atrasado del diálogo anterior no cierra este */
      dlg.oncancel = () => finish(null);
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        const btn = $('button[type=submit]', form); err.textContent = '';
        if (btn) btn.disabled = true;
        try { finish(onSubmit ? await onSubmit(form) : true); }
        catch (e) { err.textContent = e.message || String(e); }
        finally { if (btn) btn.disabled = false; }
      });
      dlg.showModal();
      onOpen && onOpen(dlg, finish);
      const first = $('input:not([type=hidden]):not([type=checkbox]),textarea,select', dlg);
      if (first && !matchMedia('(pointer:coarse)').matches) first.focus();
    });
  }
  const askText = ({ title, label, value = '', submit = 'Guardar', hint = '', multiline = false, required = true }) => openDialog({
    title, submit,
    body: `<label class="field"><span class="field__label">${esc(label)}</span>${multiline ? `<textarea name="v" maxlength="4000">${esc(value)}</textarea>` : `<input name="v" value="${esc(value)}" maxlength="120" autocomplete="off">`}${hint ? `<span class="field__hint">${esc(hint)}</span>` : ''}</label>`,
    onSubmit: f => { const v = f.v.value.trim(); if (required && !v) throw new Error('Escribe un nombre.'); return v; }
  });
  const askConfirm = ({ title, text, submit = 'Confirmar', danger = true }) => openDialog({ title, submit, danger, body: `<p>${text}</p>` });

  /* ================================================================ acceso */
  const loginEl = $('#login'), appEl = $('#app');
  function showLogin(msg = '') {
    appEl.hidden = true; loginEl.hidden = false; document.title = 'Acceso · Jorge Arreola Fotografía';
    $('#login-error').textContent = msg; $('#login-shutter').className = 'shutter';
    setTimeout(() => $('#login-pass').focus(), 50);
  }
  function sessionEnded(msg) { clearToken(); stopAllUploads(); showLogin(msg || 'Tu sesión terminó. Vuelve a entrar.'); }
  $('[data-toggle-pass]').addEventListener('click', e => {
    const i = $('#login-pass'), show = i.type === 'password';
    i.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Ocultar' : 'Ver';
    e.currentTarget.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
  });
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pass = $('#login-pass').value, btn = $('#login-btn'), sh = $('#login-shutter'), card = $('#login-form');
    if (!pass) { $('#login-error').textContent = 'Escribe la contraseña.'; return; }
    btn.disabled = true; btn.textContent = 'Entrando…'; sh.className = 'shutter is-busy'; $('#login-error').textContent = '';
    try {
      const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.token) throw new Error(d.error || 'No se pudo entrar.');
      saveToken(d.token, d.expires_at); mustChange = !!d.must_change_password; store.setItem('ja_must_change', mustChange ? '1' : '0');
      $('#login-pass').value = ''; sh.className = 'shutter is-open';
      setTimeout(startApp, 450);
    } catch (err) {
      sh.className = 'shutter';
      $('#login-error').textContent = err.message === 'Failed to fetch' ? 'No hay conexión con el servidor.' : err.message;
      card.classList.remove('is-shake'); void card.offsetWidth; card.classList.add('is-shake');
      $('#login-pass').select();
    } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
  });

  /* ================================================================ estado y árbol */
  let tree = { categories: [] };
  const openNodes = new Set(JSON.parse(localStorage.getItem('ja_open') || '[]'));
  const saveOpen = () => localStorage.setItem('ja_open', JSON.stringify([...openNodes]));
  const find = {
    cat: id => tree.categories.find(c => c.id === id),
    sec: id => { for (const c of tree.categories) { const s = c.sections.find(x => x.id === id); if (s) return { cat: c, sec: s }; } return null; },
    gal: id => { for (const c of tree.categories) for (const s of c.sections) { const g = s.galleries.find(x => x.id === id); if (g) return { cat: c, sec: s, gal: g }; } return null; }
  };
  const allGalleries = () => tree.categories.flatMap(c => c.sections.flatMap(s => s.galleries.map(g => ({ ...g, cat: c, sec: s }))));

  async function loadTree() { tree = await api('GET', 'admin/tree'); renderSide(); }

  function renderSide() {
    if (drag?.on && $('#side').contains(drag.list)) { redrawAfterDrag.add(renderSide); return; }
    const r = route();
    const active = (t, id) => r.type === t && r.id === id ? ' is-active' : '';
    const libCount = tree.categories.reduce((n, c) => n + (c.library_count || 0), 0);
    const toggle = (key, label) => `<button class="t-toggle" type="button" data-act="toggle" data-key="${key}" aria-expanded="${openNodes.has(key)}" aria-label="${openNodes.has(key) ? 'Contraer' : 'Expandir'} ${esc(label)}">${icon.chev}</button>`;
    $('#side').innerHTML = `
      <a class="nav-link${r.type === 'home' ? ' is-active' : ''}" href="#/">Inicio</a>
      <a class="nav-link${r.type === 'library' ? ' is-active' : ''}" href="#/biblioteca">Biblioteca <span class="count">${libCount || ''}</span></a>
      <a class="nav-link${r.type === 'tarifario' ? ' is-active' : ''}" href="#/tarifario">Cotizador de precios</a>
      <a class="nav-link${r.type === 'seo' && r.tab !== 'google' ? ' is-active' : ''}" href="#/seo">SEO del sitio</a>
      <a class="nav-link${r.type === 'seo' && r.tab === 'google' ? ' is-active' : ''}" href="#/seo/google">Reseñas y Google</a>
      <div class="side__label"><span>Portafolio</span><span class="side__hint" title="Arrastra para cambiar el orden (en celular, mantén presionado)">arrastra para ordenar</span></div>
      <ul class="tree" data-sort="cat">${tree.categories.map(c => `
        <li data-sort-id="${esc(c.id)}"><div class="t-row${active('cat', c.id)}" data-drop="cat:${esc(c.id)}">${toggle('c:' + c.id, c.name)}
          <a href="#/c/${encodeURIComponent(c.id)}"><span class="t-name">${esc(c.name)}</span></a></div>
          ${openNodes.has('c:' + c.id) ? `<ul data-sort="sec:${esc(c.id)}">${c.sections.map(s => `
            <li data-sort-id="${esc(s.id)}"><div class="t-row${active('sec', s.id)}" data-drop="sec:${esc(s.id)}">${toggle('s:' + s.id, s.name)}
              <a href="#/s/${encodeURIComponent(s.id)}"><span class="t-name">${esc(s.name)}</span></a></div>
              ${openNodes.has('s:' + s.id) ? `<ul data-sort="gal:${esc(s.id)}">${s.galleries.map(g => `
                <li data-sort-id="${esc(g.id)}"><div class="t-row t-gal${active('gal', g.id)}" data-drop="gal:${esc(g.id)}"><a href="#/g/${encodeURIComponent(g.id)}" title="${esc(g.name)}"><span class="dot${g.visible ? ' dot--on' : ''}" title="${g.visible ? 'Publicada' : 'Oculta'}"></span><span class="t-name">${esc(g.name)}</span></a><span class="count">${g.photo_count || ''}</span></div></li>`).join('') || '<li class="t-empty">Sin galerías</li>'}</ul>` : ''}
            </li>`).join('') || '<li class="t-empty">Sin secciones</li>'}</ul>` : ''}
        </li>`).join('')}</ul>
      <button class="btn btn--ghost side__add" type="button" data-act="new-category">${icon.plus} Nueva categoría</button>`;
  }

  $('#side').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) { if (e.target.closest('a') && innerWidth < 1024) closeNav(); return; }
    if (b.dataset.act === 'toggle') { const k = b.dataset.key; openNodes.has(k) ? openNodes.delete(k) : openNodes.add(k); saveOpen(); renderSide(); }
    if (b.dataset.act === 'new-category') newCategory();
  });

  /* Menú lateral en tablet/móvil */
  const navBtn = $('#nav-toggle'), scrim = $('#scrim');
  const openNav = () => { document.body.classList.add('nav-open'); navBtn.setAttribute('aria-expanded', 'true'); scrim.hidden = false; };
  const closeNav = () => { document.body.classList.remove('nav-open'); navBtn.setAttribute('aria-expanded', 'false'); scrim.hidden = true; };
  navBtn.addEventListener('click', () => document.body.classList.contains('nav-open') ? closeNav() : openNav());
  scrim.addEventListener('click', closeNav);

  /* Cuenta */
  const accBtn = $('#account-btn'), accMenu = $('#account-menu');
  accBtn.addEventListener('click', e => { e.stopPropagation(); accMenu.hidden = !accMenu.hidden; accBtn.setAttribute('aria-expanded', String(!accMenu.hidden)); });
  document.addEventListener('click', () => { accMenu.hidden = true; accBtn.setAttribute('aria-expanded', 'false'); });
  accMenu.addEventListener('click', e => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'password') changePassword();
    if (a === 'logout') logout();
  });
  async function logout() {
    if (uploadsBusy() && !await askConfirm({ title: 'Hay fotos subiéndose', text: 'Si cierras sesión ahora se cancelarán las subidas pendientes.', submit: 'Cerrar sesión' })) return;
    await api('POST', 'auth/logout').catch(() => {});
    clearToken(); stopAllUploads(); location.hash = '#/'; showLogin('Cerraste sesión.');
  }
  function changePassword() {
    openDialog({
      title: 'Cambiar contraseña', submit: 'Cambiar contraseña',
      body: `<label class="field"><span class="field__label">Contraseña actual</span><input type="password" name="cur" autocomplete="current-password" required></label>
        <label class="field"><span class="field__label">Nueva contraseña</span><input type="password" name="n1" autocomplete="new-password" minlength="${MIN_PASS}" required><span class="field__hint">Al menos ${MIN_PASS} caracteres. Las demás sesiones abiertas se cerrarán.</span></label>
        <label class="field"><span class="field__label">Repite la nueva contraseña</span><input type="password" name="n2" autocomplete="new-password" required></label>`,
      onSubmit: async f => {
        if (f.n1.value.length < MIN_PASS) throw new Error(`La nueva contraseña debe tener al menos ${MIN_PASS} caracteres.`);
        if (f.n1.value !== f.n2.value) throw new Error('Las dos contraseñas nuevas no coinciden.');
        const r = await api('POST', 'auth/password', { current_password: f.cur.value, new_password: f.n1.value });
        saveToken(r.token, r.expires_at); mustChange = false; store.setItem('ja_must_change', '0');
        return true;
      }
    }).then(ok => { if (ok) { toast('Contraseña cambiada.', 'ok'); if (route().type === 'home') render(); } });
  }

  /* ================================================================ rutas */
  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [a, b] = h.split('/');
    if (a === 'biblioteca') return { type: 'library' };
    if (a === 'tarifario') return { type: 'tarifario', tab: b || '' };
    if (a === 'seo') return { type: 'seo', tab: b || '' };
    if (a === 'c' && b) return { type: 'cat', id: b };
    if (a === 's' && b) return { type: 'sec', id: b };
    if (a === 'g' && b) return { type: 'gal', id: b };
    return { type: 'home' };
  }
  const main = $('#main');
  let renderSeq = 0;
  async function render() {
    const r = route(), seq = ++renderSeq;
    renderSide();
    // Al navegar se abre la rama correspondiente del árbol.
    if (r.type === 'sec') { const f = find.sec(r.id); if (f) openNodes.add('c:' + f.cat.id); }
    if (r.type === 'gal') { const f = find.gal(r.id); if (f) { openNodes.add('c:' + f.cat.id); openNodes.add('s:' + f.sec.id); } }
    if (r.type === 'cat') openNodes.add('c:' + r.id);
    saveOpen(); renderSide();
    try {
      if (r.type === 'home') await viewHome(seq);
      else if (r.type === 'library') await viewLibrary(seq);
      else if (r.type === 'tarifario') await window.JATarifarioAdmin.view(main, tarifarioCtx, r.tab);
      else if (r.type === 'seo') await window.JASeoAdmin.view(main, tarifarioCtx, r.tab);
      else if (r.type === 'cat') viewCategory(r.id);
      else if (r.type === 'sec') viewSection(r.id);
      else if (r.type === 'gal') await viewGallery(r.id, seq);
    } catch (e) { if (seq === renderSeq) main.innerHTML = `<div class="notice notice--err">${esc(e.message)}</div>`; }
  }
  let lastHash = location.hash;
  addEventListener('hashchange', () => {
    // Cambios sin guardar en el tarifario: preguntar antes de salir (cambiar de pestaña dentro del tarifario no pierde nada).
    const leaving = lastHash.startsWith('#/tarifario') && !location.hash.startsWith('#/tarifario');
    if (leaving && window.JATarifarioAdmin?.dirty() && !confirm('Tienes cambios sin guardar en el cotizador. ¿Salir sin guardarlos?')) { history.replaceState(null, '', lastHash); return; }
    if (leaving) window.JATarifarioAdmin?.discard();
    lastHash = location.hash;
  });
  addEventListener('hashchange', () => { if (!token) return; selected.clear(); sorting = false; render(); main.focus({ preventScroll: true }); scrollTo(0, 0); });

  const crumbs = parts => `<nav class="crumbs" aria-label="Ruta">${parts.map((p, i) => (i ? `<span aria-hidden="true">›</span>` : '') + (p.href ? `<a href="${p.href}">${esc(p.label)}</a>` : `<span>${esc(p.label)}</span>`)).join('')}</nav>`;
  const visBadge = v => v ? '<span class="badge badge--ok">Visible</span>' : '<span class="badge">Oculta</span>';

  /* ---------------------------------------------------------------- inicio */
  async function viewHome(seq) {
    const gals = allGalleries();
    const photos = gals.reduce((n, g) => n + (g.photo_count || 0), 0);
    const recent = [...gals].sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0)).slice(0, 8);
    main.innerHTML = `
      <div class="vhead"><div class="vhead__title"><h1>Hola, Jorge</h1><p class="vhead__sub">Organiza tu portafolio: arrastra fotos desde tu computadora a cualquier galería del menú.</p></div>
        <div class="actions"><button class="btn btn--accent" data-act="new-gallery">${icon.plus} Nueva galería</button><button class="btn" type="button" data-act="lib-pick">${LIB} Agregar desde la biblioteca</button></div></div>
      ${mustChange ? `<div class="notice notice--warn"><span>Sigues usando la contraseña inicial. Te recomendamos cambiarla.</span><button class="btn btn--sm" data-act="password">Cambiar contraseña</button></div>` : ''}
      <div id="drive-status" class="notice notice--warn"><span>Revisando la conexión con Google Drive…</span></div>
      <section class="covercard" data-cover-card="inicio">${coverThumb('inicio')}
        <div class="covercard__body"><span class="pfolio__eyebrow">Foto principal del sitio</span><h2>Portada de Inicio</h2>
          <p>${coverState('inicio')} Ajusta qué parte de la foto se ve en computadora y en celular.</p>
          <div class="actions"><button class="btn btn--accent" type="button" data-act="cover" data-key="inicio">${CROP} Encuadrar imagen</button></div></div></section>
      <section class="card covers-all"><div class="card__row"><h2 style="margin:0">Portadas de cada página</h2></div>
        <p class="vhead__sub" style="margin:6px 0 14px">La foto grande con el nombre de la categoría (por ejemplo «MATERNITY»). Toca una para encuadrarla o cambiarla.</p>
        <div class="covers-all__grid">${tree.categories.map(c => `<div class="covers-all__item">${coverThumb(c.id)}
          <div class="covers-all__meta"><strong>${esc(c.name)}</strong><button class="btn btn--sm" type="button" data-act="cover" data-key="${esc(c.id)}">${CROP} Encuadrar</button></div></div>`).join('')}</div></section>
      <div class="stats">
        <div class="stat"><b>${tree.categories.length}</b><span>Categorías</span></div>
        <div class="stat"><b>${gals.length}</b><span>Galerías</span></div>
        <div class="stat"><b>${tree.categories.reduce((n, c) => n + c.sections.length, 0)}</b><span>Secciones</span></div>
        <div class="stat"><b>${photos}</b><span>Fotos en galerías</span></div>
      </div>
      <div class="card"><div class="card__row"><h2 style="margin:0">Galerías recientes</h2></div>
        <div style="margin-top:14px">${recent.length ? `<div class="gcards">${recent.map(g => galleryCard(g, true)).join('')}</div>` : '<div class="empty">Todavía no hay galerías. Crea la primera con «Nueva galería».</div>'}</div></div>`;
    api('GET', 'admin/drive-status').then(d => {
      if (seq !== renderSeq) return;
      const el = $('#drive-status'); if (!el) return;
      el.className = 'notice ' + (d.ok ? 'notice--ok' : 'notice--err');
      el.innerHTML = d.ok
        ? `<span>Google Drive conectado: las fotos se guardan en <strong>JORGE ARREOLA FOTOGRAFÍA</strong>.</span><a class="btn btn--sm" href="https://drive.google.com/drive/folders/${esc(d.root_folder_id)}" target="_blank" rel="noopener">Abrir carpeta en Drive</a>`
        : `<span>Google Drive no está listo para subir fotos: ${esc(d.error || 'sin detalle')}</span>`;
    }).catch(e => { const el = $('#drive-status'); if (el && e.status !== 401) { el.className = 'notice notice--err'; el.textContent = 'No se pudo revisar Google Drive: ' + e.message; } });
  }

  function galleryCard(g, withPath = false) {
    const f = withPath ? (g.cat ? g : find.gal(g.id) && { ...g, ...find.gal(g.id) }) : null;
    return `<article class="gcard" data-drop="gal:${esc(g.id)}" data-id="${esc(g.id)}"${withPath ? '' : ` data-sort-id="${esc(g.id)}"`}>${withPath ? '' : '<span class="gcard__grip" aria-hidden="true" title="Arrastra para cambiar el orden">⠿</span>'}
      <a class="gcard__img" href="#/g/${encodeURIComponent(g.id)}" aria-label="Abrir ${esc(g.name)}">${g.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="gcard__ph">Sin fotos todavía<br>Arrastra fotos aquí</span>'}</a>
      <div class="gcard__body"><a class="gcard__name" href="#/g/${encodeURIComponent(g.id)}">${esc(g.name)}</a>
        <div class="gcard__meta"><span>${f && f.cat ? esc(f.cat.name + ' · ' + f.sec.name) : plural(g.photo_count || 0, 'foto', 'fotos')}</span>${g.visible ? '<span class="badge badge--ok">En el sitio</span>' : '<span class="badge">No se muestra</span>'}</div>
      </div></article>`;
  }

  /* ---------------------------------------------------------------- categoría */
  function viewCategory(id) {
    const c = find.cat(id);
    if (!c) { main.innerHTML = '<div class="notice notice--err">Esta categoría ya no existe.</div>'; return; }
    main.innerHTML = `${crumbs([{ label: 'Inicio', href: '#/' }, { label: 'Categoría' }])}
      <div class="vhead"><div class="vhead__title"><h1>${esc(c.name)}</h1>
        <p class="vhead__sub">${plural(c.sections.length, 'sección', 'secciones')} · ${plural(c.sections.reduce((n, s) => n + s.galleries.length, 0), 'galería', 'galerías')}</p></div>
        <div class="actions">
          <button class="btn btn--accent" data-act="new-section">${icon.plus} Nueva sección</button>
          <button class="btn" type="button" data-act="lib-pick">${LIB} Agregar desde la biblioteca</button>
          <button class="btn" data-act="rename-cat">${icon.edit} Renombrar</button>
          <button class="btn btn--danger" data-act="delete-cat">${icon.trash} Eliminar</button>
        </div></div>
      <section class="covercard" data-cover-card="${esc(c.id)}">${coverThumb(c.id)}
        <div class="covercard__body"><span class="pfolio__eyebrow">Foto principal de la página</span><h2>Portada de ${esc(c.name)}</h2>
          <p>${coverState(c.id)} Ajusta qué parte de la foto se ve en computadora y en celular, o elige otra foto.</p>
          <div class="actions"><button class="btn btn--accent" type="button" data-act="cover" data-key="${esc(c.id)}">${CROP} Encuadrar imagen</button></div></div></section>
      ${portfolioBlock(c)}
      ${c.sections.length ? `<h2 class="subhead">Secciones y subgalerías <small>Arrastra para cambiar el orden</small></h2><ul class="rows" data-sort="sec:${esc(c.id)}">${c.sections.map((s, i) => `
        <li class="rowi" data-drop="sec:${esc(s.id)}" data-sort-id="${esc(s.id)}"><span class="grip" aria-hidden="true">⠿</span>
          <a class="rowi__main" href="#/s/${encodeURIComponent(s.id)}"><strong>${esc(s.name)}</strong><span>${plural(s.galleries.length, 'galería', 'galerías')}</span></a>
          <span class="rowi__tools">
            <button class="icon-btn" data-act="rename-sec" data-id="${esc(s.id)}" aria-label="Renombrar ${esc(s.name)}">${icon.edit}</button>
          </span></li>`).join('')}</ul>` : '<div class="empty">Esta categoría todavía no tiene secciones. Crea una con «Nueva sección».</div>'}`;
  }

  /* Página pública de cada categoría (las de siempre tienen su propia dirección) */
  const PUBLIC_PAGE = { fifteen: 'fifteen', wedding: 'wedding', portraits: 'portrait', babies: 'bebes' };
  const KNOWN_CATS = ['wedding', 'fifteen', 'portraits', 'lingerie', 'maternity', 'babies', 'advertising', 'gastronomy', 'corporate', 'muertos'];
  const publicCatUrl = id => KNOWN_CATS.includes(id) ? `../${PUBLIC_PAGE[id] || id}/index.html` : '../categoria/index.html?id=' + encodeURIComponent(id);
  const portfolioOf = c => { const s = c.sections.find(x => x.slug === 'portafolio'); return s && s.galleries.find(g => g.slug === 'portafolio') || null; };
  /** El portafolio de la categoría: las fotos que se ven en su página pública. */
  function portfolioBlock(c) {
    const g = portfolioOf(c), n = g?.photo_count || 0;
    return `<section class="pfolio" data-drop="${g ? 'gal:' + esc(g.id) : 'cat:' + esc(c.id)}">
      <a class="pfolio__img" href="${g ? '#/g/' + encodeURIComponent(g.id) : '#/c/' + encodeURIComponent(c.id)}" ${g ? '' : 'data-act="open-portfolio"'} aria-label="Abrir el portafolio de ${esc(c.name)}">${g?.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="pfolio__ph">Sin fotos todavía</span>'}</a>
      <div class="pfolio__body"><span class="pfolio__eyebrow">Página pública de la categoría</span>
        <h2>Portafolio de ${esc(c.name)}</h2>
        <p>${n ? `${plural(n, 'foto', 'fotos')} en la página de ${esc(c.name)}. Ábrelo para subir, quitar, reemplazar u ordenar.` : `Todavía no tiene fotos: mientras esté vacío, la página muestra un aviso elegante. Sube aquí las fotos de ${esc(c.name)}.`} También puedes arrastrar fotos sobre este recuadro.</p>
        <div class="actions"><button class="btn btn--accent" type="button" data-act="open-portfolio">${g ? 'Abrir portafolio' : icon.plus + ' Crear portafolio y subir fotos'}</button>
          <button class="btn" type="button" data-act="lib-pick" data-portfolio="${esc(c.id)}">${LIB} Agregar desde la biblioteca</button>
          <a class="btn" href="${publicCatUrl(c.id)}" target="_blank" rel="noopener">${icon.eye} Ver página</a></div></div></section>`;
  }

  /* ---------------------------------------------------------------- sección */
  function viewSection(id) {
    const f = find.sec(id);
    if (!f) { main.innerHTML = '<div class="notice notice--err">Esta sección ya no existe.</div>'; return; }
    const { cat: c, sec: s } = f;
    main.innerHTML = `${crumbs([{ label: 'Inicio', href: '#/' }, { label: c.name, href: '#/c/' + encodeURIComponent(c.id) }])}
      <div class="vhead"><div class="vhead__title"><h1>${esc(s.name)}</h1>
        ${s.description ? `<p class="vhead__sub">${esc(s.description)}</p>` : ''}</div>
        <div class="actions">
          <button class="btn btn--accent" data-act="new-gallery-here">${icon.plus} Nueva galería</button>
          <button class="btn" type="button" data-act="lib-pick">${LIB} Agregar desde la biblioteca</button>
          <button class="btn" data-act="edit-sec">${icon.edit} Editar</button>
          <button class="btn btn--danger" data-act="delete-sec">${icon.trash} Eliminar</button>
        </div></div>
      <div data-drop="sec:${esc(s.id)}" style="border-radius:var(--radius)">
      ${s.galleries.length ? `${s.galleries.length > 1 ? '<p class="hint">Arrastra las galerías para cambiar el orden (en celular, mantén presionada una galería).</p>' : ''}<div class="gcards" data-sort="gal:${esc(s.id)}">${s.galleries.map(g => galleryCard(g)).join('')}</div>` : `<div class="empty">Sin galerías. Crea una, arrastra fotos aquí para crearla al momento o <button class="linkbtn" type="button" data-act="lib-pick">agrega fotos desde la biblioteca</button>.</div>`}</div>`;
  }

  /* ---------------------------------------------------------------- galería */
  let gal = null, photos = [], sorting = false;
  const selected = new Set();

  async function viewGallery(id, seq) {
    if (!gal || gal.id !== id) main.innerHTML = '<p class="muted">Cargando galería…</p>';
    const d = await api('GET', 'admin/galleries/' + encodeURIComponent(id));
    if (seq !== renderSeq) return;
    gal = d.gallery; photos = d.photos;
    drawGallery();
  }

  function drawGallery() {
    const g = gal;
    main.innerHTML = `${crumbs([{ label: 'Inicio', href: '#/' }, { label: g.category?.name || '', href: '#/c/' + encodeURIComponent(g.category?.id || '') }, { label: g.section?.name || '', href: '#/s/' + encodeURIComponent(g.section_id) }])}
      <div class="vhead"><div class="vhead__title"><h1>${esc(g.name)}</h1>
          ${g.visible ? '<span class="badge badge--ok">Se ve en el sitio</span>' : '<span class="badge">No se muestra</span>'}
          ${g.description ? `<p class="vhead__sub">${esc(g.description)}</p>` : ''}</div>
        <div class="actions">
          ${g.visible ? '' : `<button class="btn btn--accent" data-act="publish">${icon.eye} Mostrar en el sitio</button>`}
          <button class="btn btn--accent" data-act="design">${icon.layout} Diseño y animación</button>
          ${g.visible ? `<a class="btn" href="../galeria/index.html?id=${encodeURIComponent(g.id)}" target="_blank" rel="noopener">${icon.eye} Ver en el sitio</a>` : ''}
          <button class="btn" data-act="edit-gal">${icon.edit} Editar</button>
          ${g.drive_folder_url ? `<a class="btn" href="${esc(g.drive_folder_url)}" target="_blank" rel="noopener">Carpeta en Drive</a>` : ''}
          <button class="btn btn--danger" data-act="delete-gal">${icon.trash} Eliminar</button>
        </div></div>
      <div class="dropzone" data-drop="gal:${esc(g.id)}">${icon.upload}
        <div class="dropzone__text"><strong>Arrastra aquí fotos o una carpeta completa</strong><span>JPG, PNG, WEBP, HEIC, TIFF · hasta 200 MB por foto · se guardan en Google Drive</span></div>
        <div class="dropzone__btns"><button class="btn btn--primary" data-act="pick">Elegir fotos</button><button class="btn" type="button" data-act="lib-pick">${LIB} Agregar desde la biblioteca</button></div></div>
      <div class="gtool"><span class="gtool__count" id="pcount"></span>
        <div class="actions">${photos.length ? `<button class="btn btn--sm" data-act="select-all">${selected.size === photos.length ? 'Quitar selección' : 'Seleccionar todas'}</button>` : ''}</div></div>
      <div id="selbar"></div>
      <ul class="pgrid" id="pgrid" data-sort="photo:${esc(g.id)}"></ul>`;
    drawPhotos();
  }

  function drawPhotos() {
    const grid = $('#pgrid'); if (!grid) return;
    if (drag?.on && grid.contains(drag.list)) { redrawAfterDrag.add(drawPhotos); return; }
    for (const id of [...selected]) if (!photos.some(p => p.id === id)) selected.delete(id);
    grid.className = 'pgrid' + (selected.size ? ' is-selecting' : '');
    grid.innerHTML = photos.map((p, i) => `
      <li class="ptile${selected.has(p.id) ? ' is-selected' : ''}${p.visible ? '' : ' is-hidden'}" data-id="${esc(p.id)}" data-sort-id="${esc(p.id)}">
        <button class="ptile__img" type="button" data-act="open" aria-label="Editar ${esc(p.filename || 'foto ' + (i + 1))}"><img src="${esc(p.thumb)}" alt="${esc(p.alt)}" loading="lazy" draggable="false" referrerpolicy="no-referrer" style="object-position:${p.crop_x}% ${p.crop_y}%"></button>
        <label class="ptile__check" title="Seleccionar"><input type="checkbox" data-act="check" ${selected.has(p.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(p.filename || 'foto')}"></label>
        <button type="button" class="ptile__del" data-act="del-photo" title="Eliminar esta foto" aria-label="Eliminar ${esc(p.filename || 'foto ' + (i + 1))}">${icon.trash}</button>
        <span class="ptile__badges">${gal.cover_photo_id === p.id ? '<span>Portada</span>' : ''}${p.visible ? '' : '<span>Oculta</span>'}</span>
        <span class="ptile__name">${esc(p.filename || '')}</span>
      </li>`).join('');
    $('#pcount').textContent = photos.length ? `${plural(photos.length, 'foto', 'fotos')}${photos.length > 1 ? ' · arrastra una foto para cambiar el orden (en celular, mantén presionada)' : ''}` : 'Esta galería no tiene fotos todavía.';
    const one = selected.size === 1 ? photos.find(p => p.id === [...selected][0]) : null;
    $('#selbar').innerHTML = selected.size ? `<div class="selbar"><strong>${plural(selected.size, 'foto seleccionada', 'fotos seleccionadas')}</strong>
      ${one ? `<button class="btn btn--sm" data-act="sel-frame">${CROP} Encuadrar imagen</button><button class="btn btn--sm" data-act="sel-cover">Usar como portada</button>` : ''}
      <button class="btn btn--sm" data-act="sel-move">Mover a otra galería</button>
      <button class="btn btn--sm btn--danger" data-act="sel-delete">Eliminar</button>
      <button class="btn btn--sm" data-act="sel-clear">Cancelar</button></div>` : '';
  }

  function refreshCover() { loadTree().catch(() => {}); }

  /* ================================================================ acciones de las vistas */
  main.addEventListener('change', e => {
    if (e.target.dataset.act === 'check') {
      const id = e.target.closest('.ptile').dataset.id;
      e.target.checked ? selected.add(id) : selected.delete(id); drawPhotos();
    }
  });
  main.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b || b.dataset.act === 'check') return;
    const act = b.dataset.act, r = route();
    try {
      switch (act) {
        case 'password': return changePassword();
        case 'new-gallery': return newGallery({});
        /* categoría */
        case 'new-section': return newSection(r.id);
        case 'rename-cat': return renameCategory(r.id);
        case 'delete-cat': return deleteCategory(r.id);
        case 'cover': return coverEditor(b.dataset.key);
        case 'sel-frame': return editPhoto([...selected][0]);
        case 'open-portfolio': {
          e.preventDefault();
          const res = await api('POST', `admin/categories/${encodeURIComponent(r.id)}/portfolio`);
          await loadTree(); location.hash = '#/g/' + encodeURIComponent(res.gallery_id); return;
        }
        case 'rename-sec': return editSection(b.dataset.id);
        /* sección */
        case 'new-gallery-here': return newGallery({ sectionId: r.id });
        case 'edit-sec': return editSection(r.id);
        case 'delete-sec': return deleteSection(r.id);
        /* galería */
        case 'pick': return pickFiles(files => enqueue(gal, files));
        case 'publish': await api('POST', `admin/galleries/${gal.id}/publish`); toast('La galería ya se ve en el sitio.', 'ok'); await loadTree(); return viewGallery(gal.id, renderSeq);
        case 'design': return designEditor();
        case 'edit-gal': return editGallery();
        case 'delete-gal': return deleteGallery();
        case 'del-photo': return deletePhotos([b.closest('.ptile').dataset.id]);
        case 'select-all': if (selected.size === photos.length) selected.clear(); else photos.forEach(p => selected.add(p.id)); return drawGallery();
        case 'open': {
          const id = b.closest('.ptile').dataset.id;
          if (sorting) return;
          if (selected.size) { selected.has(id) ? selected.delete(id) : selected.add(id); return drawPhotos(); }
          return editPhoto(id);
        }
        case 'sel-clear': selected.clear(); return drawGallery();
        case 'sel-cover': await api('PUT', 'admin/galleries/' + gal.id, { cover_photo_id: [...selected][0] }); gal.cover_photo_id = [...selected][0]; selected.clear(); toast('Portada actualizada.', 'ok'); drawGallery(); return refreshCover();
        case 'sel-move': return movePhotos([...selected]);
        case 'sel-delete': return deletePhotos([...selected]);
        /* biblioteca */
        case 'lib-pick': return addFromLibrary(b.dataset.portfolio ? { portfolioCat: b.dataset.portfolio }
          : r.type === 'gal' ? { galleryId: r.id } : r.type === 'sec' ? { sectionId: r.id } : r.type === 'cat' ? { catId: r.id } : {});
        case 'lib-more': return libraryMore();
        case 'lib-add': return libraryAdd();
        case 'lib-clear': libSel.clear(); return drawLibrary();
        case 'lib-open': { const id = b.closest('.ptile').dataset.id; libSel.has(id) ? libSel.delete(id) : libSel.add(id); return drawLibrary(); }
      }
    } catch (err) { fail(err); }
  });

  /* ---------- categorías ---------- */
  async function newCategory() {
    const name = await askText({ title: 'Nueva categoría', label: 'Nombre', hint: 'Por ejemplo: Bodas, XV años, Retratos.', submit: 'Crear' });
    if (!name) return;
    try { const r = await api('POST', 'admin/categories', { name }); await loadTree(); openNodes.add('c:' + r.id); saveOpen(); location.hash = '#/c/' + encodeURIComponent(r.id); toast('Categoría creada.', 'ok'); } catch (e) { fail(e); }
  }
  async function renameCategory(id) {
    const c = find.cat(id); const name = await askText({ title: 'Renombrar categoría', label: 'Nombre', value: c.name });
    if (!name || name === c.name) return;
    const r = await api('PUT', 'admin/categories/' + encodeURIComponent(id), { name });
    driveNote(r, 'Categoría renombrada.'); await loadTree(); render();
  }
  async function deleteCategory(id) {
    const c = find.cat(id);
    if (c.sections.length || c.library_count) {
      return openDialog({ title: 'No se puede eliminar todavía', submit: '', cancel: 'Entendido', body: `<p>«${esc(c.name)}» todavía tiene ${plural(c.sections.length, 'sección', 'secciones')}${c.library_count ? ` y ${plural(c.library_count, 'foto', 'fotos')} en la biblioteca` : ''}.</p><p>Elimina o mueve su contenido primero, o usa «Ocultar» para que no aparezca en el sitio.</p>` });
    }
    if (!await askConfirm({ title: 'Eliminar categoría', text: `¿Eliminar la categoría «${esc(c.name)}»? Está vacía; no se borra nada de Google Drive.`, submit: 'Eliminar' })) return;
    await api('DELETE', 'admin/categories/' + encodeURIComponent(id)); toast('Categoría eliminada.', 'ok'); await loadTree(); location.hash = '#/';
  }
  /* ---------- secciones ---------- */
  async function newSection(catId) {
    const name = await askText({ title: 'Nueva sección', label: 'Nombre', hint: 'Por ejemplo: Save the Date, Wedding Day.', submit: 'Crear' });
    if (!name) return;
    const r = await api('POST', 'admin/sections', { category_id: catId, name }); await loadTree();
    toast('Sección creada.', 'ok'); location.hash = '#/s/' + encodeURIComponent(r.id);
  }
  async function editSection(id) {
    const s = find.sec(id).sec;
    const res = await openDialog({
      title: 'Editar sección',
      body: `<label class="field"><span class="field__label">Nombre</span><input name="name" value="${esc(s.name)}" maxlength="120"></label>
        <label class="field"><span class="field__label">Descripción (opcional)</span><textarea name="desc" maxlength="2000">${esc(s.description || '')}</textarea></label>`,
      onSubmit: async f => { const name = f.name.value.trim(); if (!name) throw new Error('Escribe el nombre.'); return api('PUT', 'admin/sections/' + id, { name, description: f.desc.value.trim() }); }
    });
    if (res) { driveNote(res, 'Sección actualizada.'); await loadTree(); render(); }
  }
  async function deleteSection(id) {
    const { cat, sec } = find.sec(id);
    const n = sec.galleries.length;
    if (!await askConfirm({ title: 'Eliminar sección', text: n ? `«${esc(sec.name)}» tiene ${plural(n, 'galería', 'galerías')}. Se eliminarán del panel y sus fotos pasarán a la Biblioteca. <strong>No se borra nada de Google Drive.</strong>` : `¿Eliminar la sección «${esc(sec.name)}»?`, submit: 'Eliminar sección' })) return;
    await api('DELETE', `admin/sections/${id}${n ? '?force=1' : ''}`); toast('Sección eliminada.', 'ok'); await loadTree(); location.hash = '#/c/' + encodeURIComponent(cat.id);
  }
  /* ---------- galerías ---------- */
  /** Selector categoría → sección → galería (o una nueva). Devuelve la galería elegida/creada. */
  async function chooseGallery({ title = 'Elegir galería', text = '', catId, sectionId, exclude, submit = 'Continuar', allowNew = true, onlyNew = false } = {}) {
    if (!tree.categories.length) { toast('Primero crea una categoría.', 'err'); return null; }
    if (sectionId) catId = find.sec(sectionId)?.cat.id;
    catId = catId || tree.categories[0].id;
    return openDialog({
      title, submit,
      body: `${text ? `<p>${text}</p>` : ''}
        <label class="field"><span class="field__label">Categoría</span><select name="cat">${tree.categories.map(c => `<option value="${esc(c.id)}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field"><span class="field__label">Sección</span><select name="sec"></select></label>
        <label class="field"><span class="field__label">Galería</span><select name="gal"></select></label>
        <label class="field" data-newname hidden><span class="field__label">Nombre de la nueva galería</span><input name="newname" maxlength="120" placeholder="Por ejemplo: Carlos y Fer"></label>`,
      onOpen: d => {
        const f = $('form', d);
        const fillSec = keep => {
          const c = find.cat(f.cat.value);
          f.sec.innerHTML = c.sections.map(s => `<option value="${esc(s.id)}" ${s.id === keep ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || '<option value="">(sin secciones: crea una primero)</option>';
          fillGal();
        };
        const fillGal = () => {
          const s = find.sec(f.sec.value)?.sec; const gs = onlyNew ? [] : (s?.galleries || []).filter(g => g.id !== exclude);
          f.gal.innerHTML = gs.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('') + (allowNew && s ? '<option value="__new">＋ Nueva galería…</option>' : '');
          f.gal.closest('label').hidden = onlyNew;
          if (!gs.length && allowNew && s) f.gal.value = '__new';
          $('[data-newname]', d).hidden = f.gal.value !== '__new';
        };
        f.cat.onchange = () => fillSec(); f.sec.onchange = fillGal;
        f.gal.onchange = () => { $('[data-newname]', d).hidden = f.gal.value !== '__new'; if (f.gal.value === '__new') f.newname.focus(); };
        fillSec(sectionId);
      },
      onSubmit: async f => {
        if (!f.sec.value) throw new Error('Esta categoría no tiene secciones. Crea una sección primero.');
        if (f.gal.value === '__new') {
          const name = f.newname.value.trim(); if (!name) throw new Error('Escribe el nombre de la nueva galería.');
          const r = await api('POST', 'admin/galleries', { section_id: f.sec.value, name });
          await loadTree(); return find.gal(r.id).gal;
        }
        if (!f.gal.value) throw new Error('Elige una galería.');
        return find.gal(f.gal.value).gal;
      }
    });
  }
  async function newGallery({ sectionId, catId }) {
    const s = sectionId ? find.sec(sectionId) : null;
    if (!s) {
      const g = await chooseGallery({ title: 'Nueva galería', submit: 'Crear', catId, onlyNew: true, text: 'Elige dónde va la galería y escribe su nombre. Se verá en el sitio en cuanto le subas fotos.' });
      if (g) { toast('Galería creada.', 'ok'); location.hash = '#/g/' + encodeURIComponent(g.id); }
      return;
    }
    const name = await askText({ title: 'Nueva galería en ' + s.sec.name, label: 'Nombre de la galería', hint: 'Por ejemplo: Carlos y Fer. Se verá en el sitio en cuanto le subas fotos.', submit: 'Crear' });
    if (!name) return;
    const r = await api('POST', 'admin/galleries', { section_id: sectionId, name }); await loadTree();
    toast('Galería creada.', 'ok'); location.hash = '#/g/' + encodeURIComponent(r.id);
  }
  async function editGallery() {
    const g = gal; const here = find.gal(g.id);
    const res = await openDialog({
      title: 'Editar galería',
      body: `<label class="field"><span class="field__label">Nombre</span><input name="name" value="${esc(g.name)}" maxlength="120"></label>
        <label class="field"><span class="field__label">Descripción (opcional)</span><textarea name="desc" maxlength="4000">${esc(g.description || '')}</textarea></label>
        <label class="field"><span class="field__label">Sección</span><select name="sec">${tree.categories.map(c => `<optgroup label="${esc(c.name)}">${c.sections.map(s => `<option value="${esc(s.id)}" ${s.id === g.section_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <span class="field__hint">Si cambias el nombre o la sección, la carpeta en Google Drive se renombra o se mueve igual.</span></label>`,
      onSubmit: async f => {
        const name = f.name.value.trim(); if (!name) throw new Error('Escribe el nombre.');
        return api('PUT', 'admin/galleries/' + g.id, { name, description: f.desc.value.trim(), section_id: f.sec.value });
      }
    });
    if (!res) return;
    driveNote(res, 'Galería actualizada.'); await loadTree(); if (here) viewGallery(g.id, renderSeq);
  }
  async function deleteGallery() {
    const g = gal, n = photos.length;
    const res = await openDialog({
      title: 'Eliminar galería', submit: 'Eliminar galería', danger: true,
      body: `<p>¿Qué hacemos con ${n ? `las ${plural(n, 'foto', 'fotos')} de` : ''} «${esc(g.name)}»?</p>
        ${n ? `<label class="check"><input type="radio" name="mode" value="keep" checked> Conservarlas en la Biblioteca (no se borra nada de Drive)</label>
        <label class="check"><input type="radio" name="mode" value="trash"> Mandarlas a la papelera de Google Drive (recuperables 30 días)</label>` : '<p class="muted">La galería está vacía.</p>'}`,
      onSubmit: f => (n ? f.mode.value : 'keep')
    });
    if (!res) return;
    if (res === 'trash' && n) {
      const r = await api('POST', `admin/galleries/${g.id}/photos`, { action: 'delete', photo_ids: photos.map(p => p.id) });
      if (r.failed?.length) { toast(`No se pudieron borrar ${r.failed.length} fotos de Drive; la galería se conserva.`, 'err'); return viewGallery(g.id, renderSeq); }
    }
    await api('DELETE', 'admin/galleries/' + g.id);
    toast(res === 'trash' ? 'Galería eliminada y fotos enviadas a la papelera de Drive.' : 'Galería eliminada. Sus fotos están en la Biblioteca.', 'ok');
    gal = null; await loadTree(); location.hash = '#/s/' + encodeURIComponent(g.section_id);
  }
  function driveNote(res, okMsg) { if (res && res.drive_synced === false) toast(res.drive_warning || 'No se pudo actualizar Google Drive.', 'err'); else toast(okMsg, 'ok'); }

  /* ---------- fotos ---------- */
  async function setVisible(ids, visible) {
    for (const id of ids) { await api('PUT', 'admin/photos/' + id, { visible }); const p = photos.find(x => x.id === id); if (p) p.visible = visible ? 1 : 0; }
    selected.clear(); drawGallery(); toast(visible ? 'Fotos visibles.' : 'Fotos ocultas en el sitio.', 'ok');
  }
  async function movePhotos(ids) {
    const target = await chooseGallery({ title: `Mover ${plural(ids.length, 'foto', 'fotos')}`, submit: 'Mover', sectionId: gal.section_id, exclude: gal.id, text: 'Las fotos se quitan de esta galería y se agregan a la elegida. Los archivos se quedan en Google Drive.' });
    if (!target) return;
    await api('POST', `admin/galleries/${gal.id}/photos`, { action: 'remove', photo_ids: ids });
    await api('POST', `admin/galleries/${target.id}/photos`, { action: 'add', photo_ids: ids });
    selected.clear(); toast(`${plural(ids.length, 'foto movida', 'fotos movidas')} a «${target.name}».`, 'ok');
    await loadTree(); viewGallery(gal.id, renderSeq);
  }
  async function deletePhotos(ids) {
    if (!await askConfirm({ title: `Eliminar ${plural(ids.length, 'foto', 'fotos')}`, text: `Se quitarán de la galería y del sitio. Las que están guardadas en Google Drive irán a su <strong>papelera</strong> (se pueden recuperar durante 30 días).`, submit: 'Eliminar' })) return;
    const r = await api('POST', `admin/galleries/${gal.id}/photos`, { action: 'delete', photo_ids: ids });
    selected.clear();
    if (r.failed?.length) toast(`${r.deleted} eliminadas; ${r.failed.length} no se pudieron borrar de Drive.`, 'err');
    else toast(`${plural(r.deleted, 'foto eliminada', 'fotos eliminadas')}.`, 'ok');
    await loadTree(); viewGallery(gal.id, renderSeq);
  }

  /** Editor de una foto: nombre (también en Drive), texto alternativo, encuadre, punto de enfoque, zoom, visibilidad. */
  async function editPhoto(id) {
    let p = photos.find(x => x.id === id); if (!p) return;
    const idx = photos.indexOf(p);
    const base = (p.filename || '').replace(/\.[A-Za-z0-9]{2,5}$/, ''), ext = ((p.filename || '').match(/\.[A-Za-z0-9]{2,5}$/) || [''])[0];
    const res = await openDialog({
      title: 'Editar foto', wide: true, submit: 'Guardar',
      extra: `<button class="btn btn--danger" type="button" data-x="delete">${icon.trash} Eliminar</button>
        <button class="btn" type="button" data-x="replace">Reemplazar archivo</button>
        ${gal.cover_photo_id === p.id ? '' : '<button class="btn" type="button" data-x="cover">Usar como portada</button>'}
        <span style="flex:1"></span>`,
      body: `<div class="ed">
        <div><div class="ed__stage" id="ed-stage"><img src="${esc(p.src)}" alt="" referrerpolicy="no-referrer"><span class="ed__focal" id="ed-focal" style="left:${p.crop_x}%;top:${p.crop_y}%"></span></div>
          <p class="field__hint" style="margin:8px 0 0">Toca o haz clic en la foto para elegir el punto que siempre debe verse al recortarla.</p>
          <div class="ed__nav"><button class="btn btn--sm" type="button" data-x="prev" ${idx ? '' : 'disabled'}>${icon.left} Anterior</button><span class="small muted" style="align-self:center">${idx + 1} de ${photos.length}</span><button class="btn btn--sm" type="button" data-x="next" ${idx < photos.length - 1 ? '' : 'disabled'}>Siguiente ${icon.right}</button></div></div>
        <div>
          <label class="field"><span class="field__label">Nombre del archivo</span><span style="display:flex;align-items:center;gap:6px"><input name="filename" value="${esc(base)}" maxlength="170" autocomplete="off"><span class="muted small">${esc(ext)}</span></span><span class="field__hint">También se cambia en Google Drive.</span></label>
          <label class="field"><span class="field__label">Descripción para buscadores y accesibilidad</span><textarea name="alt" maxlength="300" rows="3" placeholder="Ej. Novios abrazados al atardecer en la playa">${esc(p.alt)}</textarea></label>
          <label class="field"><span class="field__label">Encuadre preferido</span><select name="frame">
            ${[['auto', 'Automático (según la foto)'], ['portrait', 'Vertical'], ['landscape', 'Horizontal'], ['square', 'Cuadrado']].map(([v, l]) => `<option value="${v}" ${p.frame_mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field"><span class="field__label">Acercamiento: <output id="ed-zoom-v">${Number(p.zoom).toFixed(2)}×</output></span><input type="range" name="zoom" min="1" max="3" step="0.05" value="${p.zoom}"></label>
          <p class="field__label" style="margin:0 0 6px">Así se recorta</p><div class="ed__preview" aria-hidden="true">${[['Vertical', 64, 86], ['Horizontal', 110, 73], ['Cuadrado', 76, 76]].map(([l, w, h]) => `<div><div class="ed__pv" style="width:${w}px;height:${h}px"><img src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer"></div><small>${l}</small></div>`).join('')}</div>

          <input type="hidden" name="cx" value="${p.crop_x}"><input type="hidden" name="cy" value="${p.crop_y}">
        </div></div>`,
      onOpen: (d, finish) => {
        const f = $('form', d), stage = $('#ed-stage', d), focal = $('#ed-focal', d);
        const preview = () => {
          const z = Number(f.zoom.value); $('#ed-zoom-v', d).textContent = z.toFixed(2) + '×';
          $$('.ed__pv img', d).forEach(img => { img.style.objectPosition = `${f.cx.value}% ${f.cy.value}%`; img.style.transformOrigin = `${f.cx.value}% ${f.cy.value}%`; img.style.transform = `scale(${z})`; });
        };
        stage.addEventListener('click', e => {
          const img = $('img', stage).getBoundingClientRect();
          const x = Math.min(100, Math.max(0, ((e.clientX - img.left) / img.width) * 100)), y = Math.min(100, Math.max(0, ((e.clientY - img.top) / img.height) * 100));
          f.cx.value = Math.round(x); f.cy.value = Math.round(y);
          const sr = stage.getBoundingClientRect();
          focal.style.left = ((img.left - sr.left) + img.width * x / 100) / sr.width * 100 + '%';
          focal.style.top = ((img.top - sr.top) + img.height * y / 100) / sr.height * 100 + '%';
          preview();
        });
        $('img', stage).addEventListener('load', () => {
          const img = $('img', stage).getBoundingClientRect(), sr = stage.getBoundingClientRect();
          focal.style.left = ((img.left - sr.left) + img.width * p.crop_x / 100) / sr.width * 100 + '%';
          focal.style.top = ((img.top - sr.top) + img.height * p.crop_y / 100) / sr.height * 100 + '%';
        });
        f.zoom.addEventListener('input', preview); preview();
        $$('[data-x]', d).forEach(btn => btn.addEventListener('click', () => finish({ extra: btn.dataset.x })));
      },
      onSubmit: async f => {
        const name = f.filename.value.trim(); if (!name) throw new Error('Escribe el nombre del archivo.');
        const r = await api('PUT', 'admin/photos/' + p.id, { filename: name + ext, alt_text: f.alt.value.trim(), frame_mode: f.frame.value, zoom: Number(f.zoom.value), crop_x: Number(f.cx.value), crop_y: Number(f.cy.value), visible: true });
        return { saved: r };
      }
    });
    if (!res) return;
    if (res.saved) {
      Object.assign(p, res.saved.photo); drawPhotos();
      toast(res.saved.drive_synced ? 'Foto guardada (nombre actualizado también en Drive).' : 'Foto guardada.', 'ok'); return;
    }
    const x = res.extra;
    if (x === 'prev' || x === 'next') return editPhoto(photos[idx + (x === 'prev' ? -1 : 1)].id);
    if (x === 'cover') { await api('PUT', 'admin/galleries/' + gal.id, { cover_photo_id: p.id }).catch(fail); gal.cover_photo_id = p.id; drawPhotos(); refreshCover(); return toast('Portada actualizada.', 'ok'); }
    if (x === 'delete') { selected.clear(); return deletePhotos([p.id]).catch(fail); }
    if (x === 'replace') return pickFiles(files => enqueue(gal, files.slice(0, 1), { replacePhotoId: p.id }), false);
  }

  /* ---------------------------------------------------------------- biblioteca */
  let lib = { items: [], total: 0, category: '', q: '' }; const libSel = new Set();
  async function viewLibrary(seq) {
    lib.items = []; libSel.clear();
    main.innerHTML = `${crumbs([{ label: 'Inicio', href: '#/' }])}
      <div class="vhead"><div class="vhead__title"><h1>Biblioteca</h1><p class="vhead__sub">Fotos de tu Drive que todavía no están en ninguna galería. Selecciónalas para agregarlas a una.</p></div></div>
      <div class="lib-filters"><select class="input" id="lib-cat" aria-label="Categoría"><option value="">Todas las categorías</option>${tree.categories.map(c => `<option value="${esc(c.id)}" ${lib.category === c.id ? 'selected' : ''}>${esc(c.name)} (${c.library_count || 0})</option>`).join('')}</select>
        <input class="input" id="lib-q" type="search" placeholder="Buscar por nombre de archivo" value="${esc(lib.q)}" aria-label="Buscar"></div>
      <div id="libsel"></div><ul class="pgrid is-selecting" id="libgrid"></ul><div id="libmore" style="margin-top:16px;text-align:center"></div>`;
    $('#lib-cat').onchange = e => { lib.category = e.target.value; viewLibrary(renderSeq); };
    let t; $('#lib-q').oninput = e => { clearTimeout(t); t = setTimeout(() => { lib.q = e.target.value.trim(); libraryLoad(true); }, 350); };
    await libraryLoad(true, seq);
  }
  async function libraryLoad(reset, seq = renderSeq) {
    if (reset) { lib.items = []; libSel.clear(); }
    const qs = new URLSearchParams({ limit: '60', offset: String(lib.items.length) });
    if (lib.category) qs.set('category', lib.category); if (lib.q) qs.set('q', lib.q);
    const d = await api('GET', 'admin/library?' + qs);
    if (seq !== renderSeq) return;
    lib.items.push(...d.items); lib.total = d.total; drawLibrary();
  }
  const libraryMore = () => libraryLoad(false);
  function drawLibrary() {
    const grid = $('#libgrid'); if (!grid) return;
    grid.innerHTML = lib.items.map(p => `<li class="ptile${libSel.has(p.id) ? ' is-selected' : ''}" data-id="${esc(p.id)}"><button class="ptile__img" type="button" data-act="lib-open" aria-pressed="${libSel.has(p.id)}" aria-label="Seleccionar ${esc(p.filename)}"><img src="${esc(p.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button><span class="ptile__name">${esc(p.filename)}</span></li>`).join('')
      || '<li class="empty" style="grid-column:1/-1">No hay fotos sueltas en la biblioteca.</li>';
    $('#libmore').innerHTML = lib.items.length < lib.total ? `<button class="btn" data-act="lib-more">Cargar más (${lib.total - lib.items.length} restantes)</button>` : (lib.total ? `<span class="small muted">${plural(lib.total, 'foto', 'fotos')}</span>` : '');
    $('#libsel').innerHTML = libSel.size ? `<div class="selbar"><strong>${plural(libSel.size, 'foto seleccionada', 'fotos seleccionadas')}</strong><button class="btn btn--sm" data-act="lib-add">Agregar a una galería</button><button class="btn btn--sm" data-act="lib-clear">Cancelar</button></div>` : '';
  }
  async function libraryAdd() {
    const ids = [...libSel];
    const target = await chooseGallery({ title: `Agregar ${plural(ids.length, 'foto', 'fotos')} a una galería`, submit: 'Agregar', catId: lib.category || undefined });
    if (!target) return;
    await api('POST', `admin/galleries/${target.id}/photos`, { action: 'add', photo_ids: ids });
    toast(`${plural(ids.length, 'foto agregada', 'fotos agregadas')} a «${target.name}».`, 'ok');
    await loadTree(); libraryLoad(true);
  }

  /* ---------- agregar desde la biblioteca (desde cualquier lugar del panel) ---------- */
  const LIB = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5h11v11H4zM8 19h12V8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m5.5 14 3-3.2 2.5 2.4 1.6-1.4 1.9 2.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  /** Diálogo con las fotos sueltas de la biblioteca: filtro por categoría, búsqueda, «cargar más» y selección. Devuelve las fotos elegidas. */
  function pickFromLibrary({ title = 'Agregar desde la biblioteca', submit = 'Agregar fotos', catId = '', multiple = true, text = '' } = {}) {
    const st = { items: [], total: 0, cat: catId, q: '', sel: new Map(), seq: 0 };
    let d = null;
    const draw = () => {
      if (!d) return;
      $('[data-lp-grid]', d).innerHTML = st.items.map(p => `<li><button type="button" class="lp__ph${st.sel.has(p.id) ? ' is-on' : ''}" data-lp="${esc(p.id)}" aria-pressed="${st.sel.has(p.id)}" title="${esc(p.filename)}"><img src="${esc(p.thumb)}" alt="${esc(p.filename || 'Foto')}" loading="lazy" referrerpolicy="no-referrer"><span class="lp__chk" aria-hidden="true">✓</span></button></li>`).join('')
        || `<li class="lp__empty">${st.cat || st.q ? 'No hay fotos sueltas con este filtro. Prueba con «Todas las categorías».' : 'La biblioteca está vacía: todas tus fotos ya están en alguna galería.'}</li>`;
      $('[data-lp-more]', d).innerHTML = st.items.length < st.total ? `<button class="btn btn--sm" type="button" data-lp-act="more">Cargar más (${st.total - st.items.length} restantes)</button>` : '';
      $('[data-lp-count]', d).textContent = (st.total ? plural(st.total, 'foto en la biblioteca', 'fotos en la biblioteca') : '') + (st.sel.size ? ` · ${plural(st.sel.size, 'seleccionada', 'seleccionadas')}` : (multiple ? ' · toca las fotos para elegirlas' : ' · toca una foto para elegirla'));
    };
    const load = async reset => {
      const seq = ++st.seq;
      if (reset) { st.items = []; $('[data-lp-grid]', d).innerHTML = '<li class="lp__empty">Cargando fotos…</li>'; $('[data-lp-more]', d).innerHTML = ''; }
      const qs = new URLSearchParams({ limit: '60', offset: String(st.items.length) });
      if (st.cat) qs.set('category', st.cat); if (st.q) qs.set('q', st.q);
      try {
        const r = await api('GET', 'admin/library?' + qs);
        if (seq !== st.seq || !d?.open) return;
        st.items.push(...r.items); st.total = r.total; draw();
      } catch (e) { if (seq === st.seq && d) $('[data-lp-grid]', d).innerHTML = `<li class="lp__empty">${esc(e.message)}</li>`; }
    };
    return openDialog({
      title, submit, wide: true,
      body: `<div class="lp">${text ? `<p>${text}</p>` : ''}
        <div class="lib-filters"><select class="input" data-lp-cat aria-label="Categoría"><option value="">Todas las categorías</option>${tree.categories.map(c => `<option value="${esc(c.id)}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)} (${c.library_count || 0})</option>`).join('')}</select>
          <input class="input" data-lp-q type="search" placeholder="Buscar por nombre de archivo" aria-label="Buscar en la biblioteca"></div>
        <p class="lp__count" data-lp-count></p>
        <ul class="lp__grid" data-lp-grid></ul><div class="lp__more" data-lp-more></div></div>`,
      onOpen: dlg => {
        d = dlg; const box = $('.lp', d);
        $('[data-lp-cat]', d).onchange = e => { st.cat = e.target.value; load(true); };
        let t; $('[data-lp-q]', d).oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value.trim(); load(true); }, 350); };
        box.addEventListener('click', e => {
          if (e.target.closest('[data-lp-act=more]')) return load(false);
          const b = e.target.closest('[data-lp]'); if (!b) return;
          const p = st.items.find(x => x.id === b.dataset.lp); if (!p) return;
          if (!multiple) st.sel.clear();
          st.sel.has(p.id) ? st.sel.delete(p.id) : st.sel.set(p.id, p);
          draw();
        });
        load(true);
      },
      onSubmit: () => {
        if (!st.sel.size) throw new Error(multiple ? 'Toca al menos una foto para agregarla.' : 'Toca una foto para elegirla.');
        return [...st.sel.values()];
      }
    });
  }
  /** Agrega fotos de la biblioteca a una galería, a la sección/categoría (eligiendo o creando galería) o al portafolio. */
  async function addFromLibrary({ galleryId, sectionId, catId, portfolioCat } = {}) {
    const ownerCat = portfolioCat || catId || (galleryId && find.gal(galleryId)?.cat.id) || (sectionId && find.sec(sectionId)?.cat.id) || '';
    const hasOwn = ownerCat && (find.cat(ownerCat)?.library_count || 0) > 0;
    const where = galleryId ? `a «${find.gal(galleryId)?.gal.name || gal?.name || 'esta galería'}»` : portfolioCat ? `al portafolio de ${find.cat(portfolioCat)?.name || 'la categoría'}` : '';
    const picked = await pickFromLibrary({ title: 'Agregar desde la biblioteca' + (where ? ' ' + where : ''), catId: hasOwn ? ownerCat : '' });
    if (!picked?.length) return;
    let g = null;
    if (galleryId) g = find.gal(galleryId)?.gal || (gal?.id === galleryId ? gal : null);
    else if (portfolioCat) { const res = await api('POST', `admin/categories/${encodeURIComponent(portfolioCat)}/portfolio`); await loadTree(); g = find.gal(res.gallery_id)?.gal; }
    else g = await chooseGallery({ sectionId, catId, title: `¿A qué galería van ${(picked.length === 1 ? 'esta foto' : 'estas ' + picked.length + ' fotos')}?`, submit: 'Agregar fotos' });
    if (!g) return;
    await api('POST', `admin/galleries/${encodeURIComponent(g.id)}/photos`, { action: 'add', photo_ids: picked.map(p => p.id) });
    toast(`${plural(picked.length, 'foto agregada', 'fotos agregadas')} a «${g.name}». Ya se ve en el sitio.`, 'ok');
    await loadTree();
    const r = route();
    if (r.type === 'gal' && r.id === g.id) return viewGallery(g.id, renderSeq);
    location.hash = '#/g/' + encodeURIComponent(g.id);
  }

  /* ================================================================ subir fotos */
  const picker = $('#file-pick');
  function pickFiles(cb, multiple = true) {
    picker.multiple = multiple; picker.value = '';
    picker.onchange = () => { const files = [...picker.files]; picker.value = ''; if (files.length) cb(files); };
    picker.click();
  }
  const extOf = n => (String(n).match(/\.([A-Za-z0-9]+)$/) || [])[1]?.toLowerCase() || '';
  const mimeOf = f => (/^image\//.test(f.type) && MIME[extOf(f.name)] ? (f.type === 'image/jpg' ? 'image/jpeg' : f.type) : MIME[extOf(f.name)] || f.type || '');
  const isPhoto = f => !!MIME[extOf(f.name)] || /^image\/(jpeg|png|webp|heic|heif|tiff|gif)$/.test(f.type);

  const queue = []; let active = 0, qMin = false, qSeq = 0;
  const uploadsBusy = () => queue.some(it => ['waiting', 'preparing', 'ready', 'uploading', 'saving'].includes(it.status));
  addEventListener('beforeunload', e => { if (uploadsBusy()) { e.preventDefault(); e.returnValue = ''; } });

  /** Encola archivos para una galería. Valida en el navegador antes de pedir nada al servidor. */
  function enqueue(g, files, opts = {}) {
    const photosOnly = files.filter(isPhoto), skipped = files.length - photosOnly.length;
    if (skipped) toast(`Se omitieron ${plural(skipped, 'archivo que no es foto', 'archivos que no son fotos')}.`, 'err');
    if (!photosOnly.length) return;
    const items = photosOnly.map(file => ({ key: ++qSeq, file, galleryId: g.id, galleryName: g.name, status: 'waiting', progress: 0, replace: opts.replacePhotoId || null, error: '',
      thumbUrl: /^image\/(jpeg|png|webp|gif)$/.test(file.type) && file.size < 40e6 ? URL.createObjectURL(file) : '' }));
    for (const it of items) if (it.file.size > MAX_BYTES) { it.status = 'error'; it.error = 'Supera 200 MB'; } else if (!it.file.size) { it.status = 'error'; it.error = 'Archivo vacío'; }
    let prev = Promise.resolve();
    for (const it of items) { it.after = prev; it.finished = new Promise(r => { it.finish = r; }); prev = it.finished; if (it.status === 'error') it.finish(); }
    queue.push(...items); qMin = false; drawQueue();
    prepare(items.filter(it => it.status === 'waiting'));
  }
  /** Pide a Cloudflare las sesiones de subida (crea las carpetas en Drive) en lotes de 50. */
  async function prepare(items) {
    const byGallery = new Map();
    for (const it of items) { if (!byGallery.has(it.galleryId)) byGallery.set(it.galleryId, []); byGallery.get(it.galleryId).push(it); }
    for (const [gid, list] of byGallery) {
      for (let i = 0; i < list.length; i += BATCH) {
        const chunk = list.slice(i, i + BATCH).filter(it => it.status === 'waiting');
        if (!chunk.length) continue;
        chunk.forEach(it => { it.status = 'preparing'; }); drawQueue();
        try {
          const r = await api('POST', `admin/galleries/${encodeURIComponent(gid)}/uploads`, { files: chunk.map(it => ({ name: it.file.name, size: it.file.size, mime_type: mimeOf(it.file) })), ...(chunk[0].replace ? { replace_photo_id: chunk[0].replace } : {}) });
          chunk.forEach((it, k) => { if (it.status === 'preparing') { it.url = r.uploads[k].upload_url; it.status = 'ready'; } });
        } catch (e) { chunk.forEach(it => { if (it.status === 'preparing') { it.status = 'error'; it.error = e.message; it.finish?.(); } }); }
        drawQueue(); pump();
      }
    }
  }
  function pump() {
    while (active < PARALLEL) {
      const it = queue.find(x => x.status === 'ready'); if (!it) break;
      active++; send(it).finally(() => { if (it.status !== 'done') it.finish?.(); active--; pump(); drawQueue(); if (!uploadsBusy()) allDone(); });
    }
  }
  function send(it) {
    return new Promise(resolve => {
      const x = new XMLHttpRequest(); it.xhr = x; it.status = 'uploading'; it.progress = 0; drawQueue();
      x.open('PUT', it.url);
      x.setRequestHeader('content-type', mimeOf(it.file) || 'application/octet-stream');
      x.upload.onprogress = e => { if (e.lengthComputable) { it.progress = e.loaded / e.total; drawQueue(); } };
      x.onerror = () => { it.status = 'error'; it.error = 'Se interrumpió la conexión con Google Drive'; resolve(); };
      x.onabort = () => { it.status = 'canceled'; resolve(); };
      x.onload = async () => {
        let file = {}; try { file = JSON.parse(x.responseText || '{}'); } catch {}
        if (x.status < 200 || x.status >= 300 || !file.id) { it.status = 'error'; it.error = `Google Drive rechazó la foto (${x.status})`; return resolve(); }
        it.status = 'saving'; it.progress = 1; drawQueue();
        await Promise.race([it.after, new Promise(r => setTimeout(r, 120000))]);   // respeta el orden elegido
        try {
          const dim = await imageSize(it.file);
          const r = await api('POST', `admin/galleries/${encodeURIComponent(it.galleryId)}/uploads/complete`, { file_id: file.id, ...dim, ...(it.replace ? { replace_photo_id: it.replace } : {}) });
          it.status = 'done'; it.photo = r.photo; it.finish?.(); uploaded(it);
        } catch (e) { it.status = 'error'; it.error = e.message; it.fileId = file.id; }
        resolve();
      };
      x.send(it.file);
    });
  }
  async function imageSize(file) {
    try { const b = await createImageBitmap(file); const d = { width: b.width, height: b.height }; b.close?.(); return d; } catch { return {}; }
  }
  function uploaded(it) {
    const tg = find.gal(it.galleryId)?.gal; if (tg && !it.replace) tg.photo_count = (tg.photo_count || 0) + 1;
    if (gal && gal.id === it.galleryId && route().type === 'gal') {
      if (it.replace) { const i = photos.findIndex(p => p.id === it.photo.id); if (i >= 0) photos[i] = it.photo; }
      else if (!photos.some(p => p.id === it.photo.id)) photos.push(it.photo);
      scheduleDraw();
    }
  }
  let drawTimer = 0;
  function scheduleDraw() { clearTimeout(drawTimer); drawTimer = setTimeout(() => { if (route().type === 'gal' && $('#pgrid')) { if (photos.length && !$('[data-act=select-all]', main)) drawGallery(); else drawPhotos(); } renderSide(); }, 250); }
  async function allDone() {
    const fresh = queue.filter(it => !it.reported && ['done', 'error'].includes(it.status)); fresh.forEach(it => { it.reported = true; });
    const done = fresh.filter(it => it.status === 'done').length, errs = fresh.filter(it => it.status === 'error').length;
    if (done) toast(errs ? `${plural(done, 'foto subida', 'fotos subidas')}; ${errs} con error.` : `${plural(done, 'foto subida', 'fotos subidas')} a Google Drive.`, errs ? 'err' : 'ok');
    await loadTree().catch(() => {});
    if (gal && route().type === 'gal') viewGallery(gal.id, renderSeq).catch(() => {});
  }
  function stopAllUploads() { queue.forEach(it => { if (it.xhr && it.status === 'uploading') it.xhr.abort(); if (['waiting', 'ready', 'preparing'].includes(it.status)) it.status = 'canceled'; }); }

  let qFrame = 0;
  function drawQueue() {
    if (qFrame) return;
    qFrame = requestAnimationFrame(() => {
      qFrame = 0;
      const el = $('#queue');
      if (!queue.length) { el.hidden = true; return; }
      const done = queue.filter(it => it.status === 'done').length, err = queue.filter(it => it.status === 'error').length;
      const busy = uploadsBusy(), total = queue.filter(it => it.status !== 'canceled').length;
      const prog = queue.filter(it => it.status !== 'canceled' && it.status !== 'error').reduce((s, it) => s + (it.status === 'done' ? 1 : it.progress * .97), 0) / Math.max(1, total - err);
      const names = [...new Set(queue.map(it => it.galleryName))].join(', ');
      el.hidden = false; el.classList.toggle('is-min', qMin);
      el.innerHTML = `<div class="queue__head"><div class="queue__title">${busy ? `Subiendo ${done} de ${total - err}` : `Listo: ${plural(done, 'foto subida', 'fotos subidas')}`}${err ? ` · ${err} con error` : ''}<span>${esc(names)} · Google Drive</span></div>
          ${err ? '<button class="btn btn--sm" data-q="retry-all">Reintentar</button>' : ''}
          <button class="icon-btn" data-q="min" aria-label="${qMin ? 'Mostrar' : 'Minimizar'} lista">${icon.min}</button>
          ${busy ? '' : `<button class="icon-btn" data-q="close" aria-label="Cerrar">${icon.close}</button>`}</div>
        <div class="queue__bar"><i style="width:${Math.round(prog * 100)}%"></i></div>
        <ul class="queue__list">${queue.slice().reverse().map(it => {
          const st = { waiting: 'En espera', preparing: 'Preparando carpeta en Drive…', ready: 'En espera', uploading: `Subiendo ${Math.round(it.progress * 100)}%`, saving: 'Guardando en la galería…', done: it.replace ? 'Reemplazada' : 'Subida', error: it.error || 'Error', canceled: 'Cancelada' }[it.status];
          return `<li class="qi"><span class="qi__thumb" ${it.thumbUrl ? `style="background-image:url('${it.thumbUrl}')"` : ''}></span>
            <div style="min-width:0"><div class="qi__name">${esc(it.file.name)}</div><div class="qi__status ${it.status === 'error' ? 'is-err' : it.status === 'done' ? 'is-ok' : ''}">${esc(st)}</div>
            ${['uploading', 'saving'].includes(it.status) ? `<div class="qi__prog"><i style="width:${Math.round(it.progress * 100)}%"></i></div>` : ''}</div>
            ${['waiting', 'ready', 'uploading', 'preparing'].includes(it.status) ? `<button class="icon-btn" data-q="cancel" data-k="${it.key}" aria-label="Cancelar ${esc(it.file.name)}">${icon.close}</button>` : it.status === 'error' && it.file.size <= MAX_BYTES && it.file.size ? `<button class="btn btn--sm" data-q="retry" data-k="${it.key}">Reintentar</button>` : '<span></span>'}</li>`;
        }).join('')}</ul>`;
    });
  }
  $('#queue').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const it = queue.find(x => x.key === Number(b.dataset.k));
    if (b.dataset.q === 'min') { qMin = !qMin; drawQueue(); }
    if (b.dataset.q === 'close') { queue.forEach(x => x.thumbUrl && URL.revokeObjectURL(x.thumbUrl)); queue.length = 0; drawQueue(); }
    if (b.dataset.q === 'cancel' && it) { if (it.xhr && it.status === 'uploading') it.xhr.abort(); else { it.status = 'canceled'; it.finish?.(); } drawQueue(); }
    const retry = list => { list.forEach(x => { x.status = 'waiting'; x.error = ''; x.url = null; x.progress = 0; x.after = Promise.resolve(); x.finished = new Promise(r => { x.finish = r; }); }); drawQueue(); prepare(list); };
    if (b.dataset.q === 'retry' && it) retry([it]);
    if (b.dataset.q === 'retry-all') retry(queue.filter(x => x.status === 'error' && x.file.size && x.file.size <= MAX_BYTES));
  });

  /* ---------- arrastrar desde el escritorio o una carpeta ---------- */
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  let dragDepth = 0, overEl = null;
  const setOver = el => { if (overEl === el) return; overEl?.classList.remove('is-over'); overEl = el; el?.classList.add('is-over'); };
  const dropHint = el => {
    const t = el?.dataset.drop || '';
    if (t.startsWith('gal:')) return 'Se subirán a «' + (find.gal(t.slice(4))?.gal.name || 'esta galería') + '»';
    if (t.startsWith('sec:')) return 'Elegirás o crearás una galería en «' + (find.sec(t.slice(4))?.sec.name || 'esta sección') + '»';
    if (t.startsWith('cat:')) return 'Elegirás o crearás una galería en «' + (find.cat(t.slice(4))?.name || 'esta categoría') + '»';
    return gal && route().type === 'gal' ? 'Se subirán a «' + gal.name + '»' : 'sobre una galería, sección o categoría';
  };
  document.addEventListener('dragenter', e => { if (!hasFiles(e) || !token) return; dragDepth++; document.body.classList.add('is-dragging'); if (innerWidth < 1024 && !document.body.classList.contains('nav-open') && route().type !== 'gal') openNav(); });
  document.addEventListener('dragleave', e => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('is-dragging'); setOver(null); } });
  document.addEventListener('dragover', e => {
    if (!hasFiles(e) || !token) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    const t = e.target.closest?.('[data-drop]'); setOver(t); $('#dropveil-hint').textContent = dropHint(t);
  });
  document.addEventListener('drop', async e => {
    if (!hasFiles(e) || !token) return;
    e.preventDefault();
    const target = e.target.closest?.('[data-drop]')?.dataset.drop || '';
    dragDepth = 0; document.body.classList.remove('is-dragging'); setOver(null);
    const files = await filesFromDrop(e.dataTransfer);
    if (!files.length) return toast('No se encontraron archivos.', 'err');
    try {
      if (target.startsWith('gal:')) return enqueue(find.gal(target.slice(4)).gal, files);
      if (!target && gal && route().type === 'gal') return enqueue(gal, files);
      const opts = target.startsWith('sec:') ? { sectionId: target.slice(4) } : target.startsWith('cat:') ? { catId: target.slice(4) } : {};
      const n = files.filter(isPhoto).length;
      const g = await chooseGallery({ ...opts, title: `¿A qué galería van ${(n === 1 ? 'esta foto' : 'estas ' + n + ' fotos')}?`, submit: 'Subir fotos' });
      if (g) { enqueue(g, files); if (route().type !== 'gal' || route().id !== g.id) location.hash = '#/g/' + encodeURIComponent(g.id); }
    } catch (err) { fail(err); }
  });
  /** Lee los archivos soltados, incluidas carpetas completas (y sus subcarpetas). */
  async function filesFromDrop(dt) {
    const plain = [...(dt.files || [])];
    const entries = [...(dt.items || [])].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.()).filter(Boolean);
    if (!entries.some(en => en.isDirectory)) return plain;
    const out = [];
    const walk = async en => {
      if (en.isFile) { out.push(await new Promise((res, rej) => en.file(res, rej)).catch(() => null)); return; }
      if (en.isDirectory) {
        const reader = en.createReader();
        for (;;) { const batch = await new Promise(res => reader.readEntries(res, () => res([]))); if (!batch.length) break; for (const c of batch) await walk(c); }
      }
    };
    for (const en of entries) await walk(en);
    return out.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
  }

  /** Las fotos que ya se veían en el sitio (config.js) se registran como galería «Portafolio» de su categoría. */
  async function importSitePhotos() {
    const CAT = { portrait: 'portraits' };
    const list = Object.entries(S.galleries || {}).flatMap(([key, items]) => (items || []).map(i => ({ category: CAT[key] || key, src: i.src, alt: i.alt || '', w: i.w, h: i.h })));
    try {
      const r = await api('POST', 'admin/import-site-photos', { photos: list });
      if (r.imported) { toast(`Listo: las ${r.imported} fotos que ya estaban en tu sitio ahora están en el panel (galería «Portafolio» de cada categoría).`, 'ok'); await loadTree(); render(); }
    } catch (e) { if (e.status !== 401) toast('No se pudieron traer las fotos actuales del sitio: ' + e.message, 'err'); }
  }

  /* ================================================================ diseño de la galería */
  const STYLE_INFO = {
    grid: ['Cuadrícula', 'Fotos del mismo tamaño en filas'], masonry: ['Mosaico', 'Columnas que respetan cada foto'],
    editorial: ['Editorial', 'Una grande y luego en pares'], single: ['Una por pantalla', 'Cada foto ocupa la pantalla'],
    vertical: ['Vertical', 'Una debajo de otra'], carousel: ['Carrusel', 'Se desliza de lado'],
    magazine: ['Revista', 'Tamaños combinados'], free: ['Libre', 'Acomódalas arrastrando'],
    parallax: ['Columnas en movimiento', 'Cada columna se desliza a su ritmo']
  };
  const OPT = {
    aspect: { original: 'Original de cada foto', '1:1': 'Cuadrada 1:1', '4:5': 'Vertical 4:5', '2:3': 'Vertical 2:3', '3:2': 'Horizontal 3:2', '16:9': 'Panorámica 16:9' },
    anim: { none: 'Sin animación', fade: 'Aparecer suave', zoom: 'Acercamiento', 'slide-up': 'Subir', 'slide-left': 'Entrar de lado', stagger: 'Una tras otra', reveal: 'Cortina', grow: 'Crecer al aparecer' },
    ease: { smooth: 'Suave', ease: 'Natural', 'ease-out': 'Frenado', 'ease-in-out': 'Entrada y salida' },
    hover: { none: 'Nada', zoom: 'Acercar', lift: 'Elevar', brighten: 'Iluminar', grayscale: 'Blanco y negro → color' },
    mobile: { same: 'Igual que en computadora', single: 'Una por fila', grid: 'Cuadrícula', carousel: 'Carrusel' },
    title: { top: 'Arriba', spaced: 'Letras espaciadas', big: 'Grande, detrás de las fotos', hidden: 'Sin título' }
  };
  async function designEditor() {
    if (!window.JAGallery) { toast('No se pudo cargar la vista previa. Recarga la página.', 'err'); return; }
    const g = gal, presets = tree.layout_options?.presets || {};
    let L = JSON.parse(JSON.stringify(g.layout_draft || {})), view = 'd', ctl = null, timer = 0;
    const range = (k, label, min, max, step = 1, unit = '') => `<label class="dz-f"><span>${label} <output data-o="${k}"></output>${unit}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}"></label>`;
    const select = (k, label, opts) => `<label class="dz-f"><span>${label}</span><select data-k="${k}">${Object.entries(opts).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
    const colorIn = (k, label) => `<label class="dz-f dz-f--color"><span>${label}</span><input type="color" data-k="${k}"></label>`;
    const body = `<div class="dz">
      <div class="dz__ctl">
        <fieldset class="dz-g"><legend>Diseños de referencia</legend><div class="dz-refs">
          <button type="button" class="btn btn--sm" data-ref="portfolio">Portafolio · mosaico que crece</button>
          <button type="button" class="btn btn--sm" data-ref="subgallery">Subgalería · columnas en movimiento</button></div></fieldset>
        <fieldset class="dz-g"><legend>Estilo</legend><div class="dz-styles">${Object.entries(STYLE_INFO).map(([k, [t, d]]) => `<button type="button" class="dz-style" data-style="${k}"><i class="dz-ico dz-ico--${k}"><b></b><b></b><b></b><b></b><b></b></i><strong>${t}</strong><small>${d}</small></button>`).join('')}</div></fieldset>
        <fieldset class="dz-g"><legend>Tamaño y espacio</legend>
          ${range('columns', 'Columnas', 1, 6)}${range('columns_tablet', 'Columnas en tableta', 1, 4)}${range('gap', 'Espacio entre fotos', 0, 120, 1, ' px')}
          ${select('aspect', 'Forma de las fotos', OPT.aspect)}${range('image_scale', 'Tamaño de cada foto', 40, 100, 1, ' %')}
          ${range('max_width', 'Ancho máximo (0 = toda la pantalla)', 0, 2400, 50, ' px')}${range('padding_x', 'Margen a los lados', 0, 240, 1, ' px')}${range('padding_y', 'Margen arriba y abajo', 0, 240, 1, ' px')}</fieldset>
        <fieldset class="dz-g"><legend>Colores y bordes</legend>
          ${colorIn('background', 'Fondo')}${colorIn('text_color', 'Texto')}${range('border_width', 'Grosor del borde', 0, 24, 1, ' px')}${colorIn('border_color', 'Color del borde')}${range('border_radius', 'Esquinas redondeadas', 0, 48, 1, ' px')}
          ${select('title_position', 'Título de la galería', OPT.title)}
          <label class="dz-f dz-f--check"><input type="checkbox" data-k="captions"><span>Mostrar el texto de cada foto debajo</span></label></fieldset>
        <fieldset class="dz-g"><legend>Animación</legend>
          ${select('animation.type', 'Entrada de las fotos', OPT.anim)}${range('animation.duration', 'Duración', 150, 3000, 50, ' ms')}${range('animation.intensity', 'Intensidad', 0, 100, 1, ' %')}
          ${range('animation.stagger', 'Pausa entre fotos', 0, 600, 10, ' ms')}${select('animation.easing', 'Movimiento', OPT.ease)}${select('hover', 'Al pasar el cursor', OPT.hover)}</fieldset>
        <fieldset class="dz-g"><legend>En celular</legend>
          ${select('mobile.style', 'Estilo en celular', OPT.mobile)}${range('mobile.columns', 'Columnas', 1, 3)}${range('mobile.gap', 'Espacio entre fotos', 0, 60, 1, ' px')}${range('mobile.padding_x', 'Margen a los lados', 0, 60, 1, ' px')}</fieldset>
      </div>
      <div class="dz__prev">
        <div class="dz-bar"><div class="seg" role="group" aria-label="Ver como">
          <button type="button" data-view="d" class="is-on">Computadora</button><button type="button" data-view="t">Tableta</button><button type="button" data-view="m">Celular</button></div>
          <button type="button" class="btn btn--sm" data-replay>Repetir animación</button></div>
        <p class="dz-hint" data-free-hint hidden>Estilo libre: arrastra cada foto para moverla y usa el punto dorado de la esquina para cambiar su tamaño.</p>
        <div class="dz-stage"><div class="dz-canvas"><div class="dz-gal"></div></div></div>
      </div></div>`;
    const get = k => k.split('.').reduce((o, x) => o?.[x], L);
    const setv = (k, v) => { const ks = k.split('.'); const last = ks.pop(); const o = ks.reduce((a, x) => (a[x] = a[x] || {}), L); o[last] = v; };
    const res = await openDialog({
      title: `Diseño · ${g.name}`, submit: 'Guardar y mostrar en el sitio', wide: true,
      body,
      onOpen: d => {
        d.classList.add('dlg--design');
        const stage = $('.dz-stage', d), canvas = $('.dz-canvas', d), host = $('.dz-gal', d);
        const sync = () => {
          $$('[data-k]', d).forEach(inp => { const v = get(inp.dataset.k); if (inp.type === 'checkbox') inp.checked = !!v; else if (v !== undefined) inp.value = v; });
          $$('output[data-o]', d).forEach(o => { o.textContent = get(o.dataset.o); });
          $$('.dz-style', d).forEach(b => b.classList.toggle('is-on', b.dataset.style === L.style));
          $('[data-free-hint]', d).hidden = L.style !== 'free' || view === 'm';
        };
        const VW = { d: 1280, t: 800, m: 390 };
        const fit = () => {
          const w = VW[view], k = Math.min(1, (stage.clientWidth - 2) / w);
          canvas.style.width = w + 'px'; canvas.style.transform = `scale(${k})`; canvas.style.marginLeft = Math.max(0, (stage.clientWidth - w * k) / 2) + 'px';
          stage.style.setProperty('--dz-h', Math.ceil(host.offsetHeight * k) + 'px');
        };
        const draw = () => {
          ctl?.destroy();
          ctl = window.JAGallery.render(host, { gallery: g, photos: photos.filter(p => p.visible), layout: L, edit: { onFreeChange: items => { L.free_items = items; } } });
          requestAnimationFrame(fit);
        };
        const later = () => { clearTimeout(timer); timer = setTimeout(draw, 140); };
        new ResizeObserver(fit).observe(host);
        addEventListener('resize', fit);
        d.addEventListener('input', e => {
          const k = e.target.dataset.k; if (!k) return;
          setv(k, e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? Number(e.target.value) : e.target.value);
          sync(); later();
        });
        d.addEventListener('click', e => {
          const st = e.target.closest('[data-style]');
          if (st) { L = { ...L, ...(presets[st.dataset.style] || {}), style: st.dataset.style }; sync(); draw(); }
          const ref = e.target.closest('[data-ref]'), refL = ref && tree.layout_options?.[ref.dataset.ref];
          if (refL) { L = { ...JSON.parse(JSON.stringify(refL)), free_items: L.free_items }; sync(); draw(); }
          const v = e.target.closest('[data-view]');
          if (v) { view = v.dataset.view; $$('[data-view]', d).forEach(b => b.classList.toggle('is-on', b === v)); sync(); draw(); }
          if (e.target.closest('[data-replay]')) draw();
        });
        sync(); draw();
      },
      onSubmit: async () => api('PUT', 'admin/galleries/' + g.id, { layout_draft: L })
    });
    ctl?.destroy(); ctl = null;
    if (!res) return;
    toast('Diseño guardado: así se ve ya en el sitio.', 'ok');
    await loadTree(); viewGallery(g.id, renderSeq);
  }

  /* ================================================================ encuadre de portadas */
  /* Las fotos grandes de Inicio y de cada categoría: posición (x, y en %) y acercamiento.
     El sitio usa exactamente el mismo cálculo, así que la vista previa es lo que se verá. */
  const CROP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const COVER_DEFAULT = { inicio: { x: 65, y: 4 }, fifteen: { x: 50, y: 22 }, wedding: { x: 40, y: 4 } };
  function originalCover(key) {
    const pos = COVER_DEFAULT[key] || { x: 50, y: 0 };
    if (key === 'inicio') return { src: '../assets/img/hero-main-wedding.jpg', ...pos };
    return { src: KNOWN_CATS.includes(key) ? `../assets/img/covers/${key}.jpg` : '', ...pos };
  }
  function coverOf(key) {
    const o = originalCover(key), cv = tree.covers?.[key];
    return { src: cv?.src || o.src, x: cv?.x ?? o.x, y: cv?.y ?? o.y, zoom: cv?.zoom ?? 1, custom: !!cv, own: !!cv?.src };
  }
  const coverThumb = key => { const c = coverOf(key); return `<button class="covercard__img" type="button" data-act="cover" data-key="${esc(key)}" aria-label="Encuadrar imagen" ${c.src ? `style="background-image:url('${esc(c.src)}');background-position:${c.x}% ${c.y}%;background-size:${Math.round(c.zoom * 100)}% auto"` : ''}>${c.src ? '' : '<span>Sin portada<br>Elige una foto</span>'}</button>`; };
  const coverState = key => { const c = coverOf(key); return !c.src ? 'Esta página todavía no tiene foto de portada.' : c.custom ? `Encuadre personalizado${c.zoom > 1 ? ` · acercamiento ${c.zoom.toFixed(2)}×` : ''}${c.own ? ' · foto elegida en el panel' : ''}.` : 'Encuadre original.'; };
  const absUrl = u => new URL(u, new URL('../', location.href)).href;

  async function coverEditor(key) {
    const isHome = key === 'inicio', cat = isHome ? null : find.cat(key);
    if (!isHome && !cat) return toast('Esta categoría ya no existe.', 'err');
    const orig = originalCover(key), now = coverOf(key);
    const st = { x: now.x, y: now.y, zoom: now.zoom, src: tree.covers?.[key]?.src || '' };
    let nat = null, d = null;
    const ac = new AbortController(); /* el diálogo se reutiliza: al cerrar se quitan estos eventos */
    const cur = () => st.src || orig.src;
    const title = isHome ? 'Jorge Arreola' : cat.name + '.';
    const frame = (cls, label, ratio) => `<figure class="cz__f ${cls}"><figcaption>${label}</figcaption>
      <div class="cz__frame" data-frame style="aspect-ratio:${ratio}"><div class="cz__bg"></div><span class="cz__title">${esc(title)}</span><span class="cz__empty">Elige una foto</span></div></figure>`;
    const body = `<div class="cz">
      <div class="cz__frames">${frame('cz__f--d', 'Así se ve en computadora', isHome ? '16/9' : '16/7')}${frame('cz__f--m', 'En celular', isHome ? '390/844' : '390/600')}</div>
      <p class="cz__hint">Arrastra la foto dentro de cualquiera de los dos recuadros para moverla. Usa el acercamiento para recortar más.</p>
      <div class="cz__ctl">
        <label class="dz-f"><span>Acercamiento <output data-o="zoom"></output></span><input type="range" data-k="zoom" min="1" max="3" step="0.01"></label>
        <label class="dz-f"><span>Mover a los lados <output data-o="x"></output></span><input type="range" data-k="x" min="0" max="100" step="0.5"></label>
        <label class="dz-f"><span>Mover arriba / abajo <output data-o="y"></output></span><input type="range" data-k="y" min="0" max="100" step="0.5"></label>
      </div>
      <div class="actions cz__acts">
        <button class="btn btn--sm" type="button" data-c="center">Centrar</button>
        ${orig.src ? '<button class="btn btn--sm" type="button" data-c="orig">Volver a la foto y encuadre originales</button>' : ''}
        <button class="btn btn--sm" type="button" data-c="pick">Cambiar foto…</button>
        <button class="btn btn--sm" type="button" data-c="pick-lib">${LIB} Elegir de la biblioteca</button>
      </div>
      <div class="cz__pick" hidden></div></div>`;
    const draw = () => {
      if (!d) return;
      const src = cur();
      $$('[data-frame]', d).forEach(fr => {
        const bg = $('.cz__bg', fr);
        fr.classList.toggle('is-empty', !src);
        bg.style.backgroundImage = src ? `url("${src.replace(/"/g, '%22')}")` : 'none';
        bg.style.backgroundPosition = `${st.x}% ${st.y}%`;
        if (nat) { const k = Math.max(fr.clientWidth / nat.w, fr.clientHeight / nat.h) * st.zoom; bg.style.backgroundSize = `${Math.ceil(nat.w * k)}px ${Math.ceil(nat.h * k)}px`; }
        else bg.style.backgroundSize = 'cover';
      });
      $$('[data-k]', d).forEach(i => { i.value = st[i.dataset.k]; });
      $('[data-o=zoom]', d).textContent = st.zoom.toFixed(2) + '×';
      $('[data-o=x]', d).textContent = Math.round(st.x) + ' %';
      $('[data-o=y]', d).textContent = Math.round(st.y) + ' %';
    };
    const loadNat = () => { nat = null; draw(); const src = cur(); if (!src) return; const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => { if (cur() === src) { nat = { w: im.naturalWidth, h: im.naturalHeight }; draw(); } }; im.src = src; };
    const libSt = { items: [], total: 0, cat: isHome ? '' : (cat.library_count ? cat.id : '') };
    async function showLibPicker(more = false) {
      if (!d) return;
      const box = $('.cz__pick', d); box.hidden = false;
      if (!more) { libSt.items = []; box.innerHTML = '<p class="muted">Cargando la biblioteca…</p>'; }
      const qs = new URLSearchParams({ limit: '60', offset: String(libSt.items.length) }); if (libSt.cat) qs.set('category', libSt.cat);
      let r; try { r = await api('GET', 'admin/library?' + qs); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
      if (!d || !box.isConnected) return;
      libSt.items.push(...r.items); libSt.total = r.total;
      box.innerHTML = `<div class="cz__pickbar"><p class="cz__pickh">Elige la foto de portada de la biblioteca:</p>
          <select class="input" data-c-libcat aria-label="Categoría"><option value="">Todas las categorías</option>${tree.categories.map(c => `<option value="${esc(c.id)}" ${c.id === libSt.cat ? 'selected' : ''}>${esc(c.name)} (${c.library_count || 0})</option>`).join('')}</select></div>
        ${libSt.items.length ? `<div class="cz__grid">${libSt.items.map(ph => `<button type="button" data-src="${esc(absUrl(ph.src_large || ph.src))}" title="${esc(ph.filename || '')}"><img src="${esc(ph.thumb)}" alt="${esc(ph.filename || 'Foto')}" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : '<p class="muted">No hay fotos en la biblioteca con este filtro.</p>'}
        ${libSt.items.length < libSt.total ? `<div style="margin-top:10px;text-align:center"><button class="btn btn--sm" type="button" data-c="lib-more">Cargar más (${libSt.total - libSt.items.length} restantes)</button></div>` : ''}`;
      $('[data-c-libcat]', box).onchange = e => { libSt.cat = e.target.value; showLibPicker(); };
    }
    async function showPicker() {
      if (!d) return;
      const box = $('.cz__pick', d); box.hidden = false;
      box.innerHTML = '<p class="muted">Cargando fotos…</p>';
      const gals = isHome ? allGalleries() : cat.sections.flatMap(s => s.galleries);
      const list = [];
      for (const g of gals.filter(g => g.photo_count)) {
        try { const r = await api('GET', 'admin/galleries/' + encodeURIComponent(g.id)); r.photos.forEach(ph => list.push({ ...ph, gname: g.name })); } catch (e) { fail(e); }
        if (list.length >= 120) break;
      }
      if (!d || !box.isConnected) return;
      box.innerHTML = list.length ? `<p class="cz__pickh">Elige la foto de portada (${isHome ? 'de cualquier galería' : 'de las galerías de ' + esc(cat.name)}):</p>
        <div class="cz__grid">${list.map(ph => `<button type="button" data-src="${esc(absUrl(ph.src_large || ph.src))}" title="${esc(ph.gname + ' · ' + (ph.filename || ''))}"><img src="${esc(ph.thumb)}" alt="${esc(ph.alt || ph.filename || 'Foto')}" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>`
        : `<p class="muted">${isHome ? 'Todavía no hay fotos en las galerías.' : 'Esta categoría todavía no tiene fotos: súbelas a su Portafolio y vuelve aquí.'}</p>`;
    }
    const res = await openDialog({
      title: 'Encuadrar imagen · ' + (isHome ? 'Portada de Inicio' : 'Portada de ' + cat.name), wide: true, submit: 'Guardar encuadre',
      body,
      onOpen: dlg => {
        d = dlg; d.classList.add('dlg--design');
        d.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; st[k] = Number(e.target.value); draw(); }, { signal: ac.signal });
        d.addEventListener('click', e => {
          const c = e.target.closest('[data-c]')?.dataset.c;
          if (c === 'center') { st.x = 50; st.y = 50; draw(); }
          if (c === 'orig') { st.src = ''; st.x = orig.x; st.y = orig.y; st.zoom = 1; loadNat(); }
          if (c === 'pick') showPicker();
          if (c === 'pick-lib') showLibPicker();
          if (c === 'lib-more') showLibPicker(true);
          const pick = e.target.closest('.cz__grid [data-src]');
          if (pick) { st.src = pick.dataset.src; st.x = 50; st.y = 50; st.zoom = 1; $$('.cz__grid button', d).forEach(b => b.classList.toggle('is-on', b === pick)); loadNat(); $('.cz__frames', d).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
        }, { signal: ac.signal });
        /* mover arrastrando dentro de la vista previa (mouse y táctil) */
        $$('[data-frame]', d).forEach(fr => {
          let start = null;
          fr.addEventListener('pointerdown', e => { if (!nat) return; e.preventDefault(); try { fr.setPointerCapture(e.pointerId); } catch {} start = { px: e.clientX, py: e.clientY, x: st.x, y: st.y }; fr.classList.add('is-grabbing'); });
          fr.addEventListener('pointermove', e => {
            if (!start) return;
            const k = Math.max(fr.clientWidth / nat.w, fr.clientHeight / nat.h) * st.zoom;
            const rx = nat.w * k - fr.clientWidth, ry = nat.h * k - fr.clientHeight;
            if (rx > 1) st.x = Math.min(100, Math.max(0, start.x - (e.clientX - start.px) / rx * 100));
            if (ry > 1) st.y = Math.min(100, Math.max(0, start.y - (e.clientY - start.py) / ry * 100));
            draw();
          });
          const end = () => { start = null; fr.classList.remove('is-grabbing'); };
          fr.addEventListener('pointerup', end); fr.addEventListener('pointercancel', end);
        });
        if ('ResizeObserver' in window) { const ro = new ResizeObserver(draw); ro.observe($('.cz__frames', d)); ac.signal.addEventListener('abort', () => ro.disconnect()); }
        loadNat();
      },
      onSubmit: async () => {
        if (!cur()) throw new Error('Elige primero una foto para la portada.');
        return api('PUT', 'admin/covers/' + encodeURIComponent(key), { x: st.x, y: st.y, zoom: st.zoom, ...(st.src ? { src: st.src } : {}) });
      }
    });
    ac.abort(); d = null;
    if (!res) return;
    tree.covers = res.covers;
    toast('Encuadre guardado: así se verá la portada en el sitio (puede tardar unos segundos en actualizarse).', 'ok');
    render();
  }

  /* ================================================================ ordenar arrastrando */
  /* Funciona igual en categorías, secciones, galerías y fotos: con el mouse basta arrastrar;
     en celular o tableta se mantiene presionado un momento y luego se arrastra.
     Con el teclado: Alt + flechas. El orden se guarda solo y, si falla, todo vuelve a como estaba. */
  let drag = null, eatClick = 0;
  const redrawAfterDrag = new Set();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SORT_SKIP = 'input,select,textarea,label,.t-toggle';
  const sortItems = list => [...list.children].filter(n => n.dataset.sortId);
  const sortIds = list => sortItems(list).map(n => n.dataset.sortId);
  const reorderBy = (arr, ids) => arr.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  function scrollParent(el) {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
    }
    return null;
  }
  document.addEventListener('pointerdown', e => {
    if (drag || !token || e.button > 0 || !e.isPrimary) return;
    const item = e.target.closest('[data-sort-id]'), list = item?.parentElement;
    if (!item || !list?.dataset.sort || e.target.closest(SORT_SKIP) || sortItems(list).length < 2) return;
    drag = { item, list, x: e.clientX, y: e.clientY, pid: e.pointerId, touch: e.pointerType !== 'mouse', on: false, timer: 0 };
    if (drag.touch) { item.classList.add('is-pressing'); drag.timer = setTimeout(startDrag, 330); }
  });
  document.addEventListener('pointermove', e => {
    const d = drag; if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < (d.touch ? 10 : 6)) return;
      if (d.touch) return endDrag(true); /* se movió antes de tiempo: es desplazamiento normal */
      startDrag();
    }
    e.preventDefault();
    moveDrag(e.clientX, e.clientY);
  }, { passive: false });
  document.addEventListener('touchmove', e => { if (drag?.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pid) endDrag(false); });
  document.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pid) endDrag(true); });
  document.addEventListener('contextmenu', e => { if (drag) e.preventDefault(); });
  document.addEventListener('selectstart', e => { if (drag?.on) e.preventDefault(); });
  /* los enlaces e imágenes no deben iniciar el arrastre nativo del navegador dentro de las listas */
  document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-sort] [data-sort-id]')) e.preventDefault(); });
  document.addEventListener('click', e => { if (eatClick && Date.now() - eatClick < 450) { e.preventDefault(); e.stopPropagation(); } eatClick = 0; }, true);

  function startDrag() {
    const d = drag; if (!d || d.on) return;
    d.item.classList.remove('is-pressing');
    if (!d.item.isConnected) { drag = null; return; }
    d.on = true; d.before = sortIds(d.list); d.css = d.item.getAttribute('style');
    const r = d.item.getBoundingClientRect();
    d.ox = d.x - r.left; d.oy = d.y - r.top; d.lx = d.x; d.ly = d.y;
    d.horiz = sortItems(d.list).some(n => n !== d.item && Math.abs(n.getBoundingClientRect().top - r.top) < 4);
    const ph = document.createElement(d.item.tagName === 'LI' ? 'li' : 'div');
    ph.className = 'sort-ph'; ph.setAttribute('aria-hidden', 'true');
    ph.style.width = r.width + 'px'; ph.style.height = r.height + 'px';
    d.ph = ph; d.item.before(ph);
    Object.assign(d.item.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '2500', pointerEvents: 'none' });
    const a = d.item.getBoundingClientRect(); d.fx = r.left - a.left; d.fy = r.top - a.top; /* por si un contenedor tiene transform */
    d.item.style.left = (r.left + d.fx) + 'px'; d.item.style.top = (r.top + d.fy) + 'px';
    d.item.classList.add('is-lifted');
    document.body.classList.add('is-sorting');
    d.scroller = scrollParent(d.list);
    if (d.touch) navigator.vibrate?.(12);
    d.raf = requestAnimationFrame(autoScroll);
  }
  function moveDrag(x, y) {
    const d = drag; d.lx = x; d.ly = y;
    d.item.style.left = (x - d.ox + d.fx) + 'px'; d.item.style.top = (y - d.oy + d.fy) + 'px';
    const others = sortItems(d.list).filter(n => n !== d.item); if (!others.length) return;
    let over = null, rr = null;
    for (const n of others) { const b = n.getBoundingClientRect(); if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) { over = n; rr = b; break; } }
    if (!over) {
      const lr = d.list.getBoundingClientRect(), first = others[0], last = others[others.length - 1];
      if (x < lr.left - 40 || x > lr.right + 40) return;
      if (y > last.getBoundingClientRect().bottom && y < lr.bottom + 60) placeAt(last, true);
      else if (y < first.getBoundingClientRect().top && y > lr.top - 60) placeAt(first, false);
      return;
    }
    placeAt(over, d.horiz ? x > rr.left + rr.width / 2 : y > rr.top + rr.height / 2);
  }
  const nextItem = (n, dir) => { let m = n; do m = dir > 0 ? m.nextElementSibling : m.previousElementSibling; while (m && m === drag.item); return m; };
  function placeAt(ref, after) {
    const d = drag;
    if (nextItem(ref, after ? 1 : -1) === d.ph) return;
    const sib = sortItems(d.list).filter(n => n !== d.item);
    const first = new Map(sib.map(n => [n, n.getBoundingClientRect()]));
    if (after) ref.after(d.ph); else ref.before(d.ph);
    if (reduceMotion) return;
    for (const n of sib) {
      const a = first.get(n), b = n.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }
  function autoScroll() {
    const d = drag; if (!d?.on) return;
    const box = d.scroller ? d.scroller.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const edge = 70; let v = 0;
    if (d.ly < box.top + edge) v = -Math.ceil((box.top + edge - d.ly) / 5);
    else if (d.ly > box.bottom - edge) v = Math.ceil((d.ly - box.bottom + edge) / 5);
    if (v) { if (d.scroller) d.scroller.scrollTop += v; else scrollBy(0, v); moveDrag(d.lx, d.ly); }
    d.raf = requestAnimationFrame(autoScroll);
  }
  function endDrag(cancel) {
    const d = drag; drag = null; if (!d) return;
    clearTimeout(d.timer); cancelAnimationFrame(d.raf); d.item.classList.remove('is-pressing');
    if (!d.on) return;
    eatClick = Date.now();
    document.body.classList.remove('is-sorting');
    const from = d.item.getBoundingClientRect();
    if (cancel) d.ph.remove(); else d.ph.replaceWith(d.item);
    if (d.css == null) d.item.removeAttribute('style'); else d.item.setAttribute('style', d.css);
    d.item.classList.remove('is-lifted');
    const to = d.item.getBoundingClientRect();
    if (!reduceMotion) d.item.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(1.03)`, boxShadow: '0 18px 40px rgba(0,0,0,.2)' }, { transform: 'none', boxShadow: '0 0 0 rgba(0,0,0,0)' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
    const ids = sortIds(d.list);
    if (!cancel && ids.join('\n') !== d.before.join('\n')) saveSort(d.list, ids, d.before);
    const pending = [...redrawAfterDrag]; redrawAfterDrag.clear(); pending.forEach(fn => fn());
  }
  /* teclado: Alt + flechas mueve el elemento enfocado */
  document.addEventListener('keydown', e => {
    if (!e.altKey || drag || !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
    const item = e.target.closest?.('[data-sort-id]'), list = item?.parentElement; if (!list?.dataset.sort) return;
    const items = sortItems(list), i = items.indexOf(item), j = i + (/Up|Left/.test(e.key) ? -1 : 1);
    if (j < 0 || j >= items.length) return;
    e.preventDefault();
    const before = sortIds(list);
    if (j < i) items[j].before(item); else items[j].after(item);
    e.target.focus();
    saveSort(list, sortIds(list), before);
  });

  /* aviso «Guardando orden…» */
  const savePill = (() => {
    let el = null, t = 0;
    return (state, msg) => {
      if (!el) { el = document.createElement('div'); el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.append(el); }
      clearTimeout(t); el.textContent = msg; el.className = 'savepill is-on savepill--' + state;
      if (state !== 'busy') t = setTimeout(() => el.classList.remove('is-on'), state === 'err' ? 4000 : 1800);
    };
  })();
  let sortChain = Promise.resolve();
  function saveSort(list, ids, before) {
    const kind = list.dataset.sort, cut = kind.indexOf(':'), type = cut < 0 ? kind : kind.slice(0, cut), parent = cut < 0 ? '' : kind.slice(cut + 1);
    const fromSide = $('#side').contains(list);
    const revert = () => { if (!list.isConnected) return; before.forEach(id => { const n = sortItems(list).find(x => x.dataset.sortId === id); if (n) list.append(n); }); };
    savePill('busy', 'Guardando orden…');
    sortChain = sortChain.then(async () => {
      try {
        if (type === 'cat') { await api('POST', 'admin/categories/reorder', { ids }); reorderBy(tree.categories, ids); }
        else if (type === 'sec') { await api('POST', 'admin/sections/reorder', { category_id: parent, ids }); const c = find.cat(parent); if (c) reorderBy(c.sections, ids); }
        else if (type === 'gal') { await api('POST', 'admin/galleries/reorder', { section_id: parent, ids }); const f = find.sec(parent); if (f) reorderBy(f.sec.galleries, ids); }
        else if (type === 'photo') { await api('POST', `admin/galleries/${encodeURIComponent(parent)}/photos`, { action: 'reorder', ids }); if (gal && gal.id === parent) reorderBy(photos, ids); refreshCover(); }
        savePill('ok', 'Orden guardado ✓');
        if (type !== 'photo') { renderSide(); if (fromSide && ['cat', 'sec'].includes(route().type)) render(); }
      } catch (err) {
        revert(); savePill('err', 'No se pudo guardar el orden; quedó como estaba.'); fail(err);
        if (type !== 'photo') loadTree().then(() => { if (['cat', 'sec'].includes(route().type)) render(); }).catch(() => {});
        else if (gal && gal.id === parent) { reorderBy(photos, before); drawPhotos(); }
      }
    });
  }

  /* ================================================================ cotizador (módulo en cotizador-admin.js) */
  const tarifarioCtx = {
    api, toast, fail, openDialog, askConfirm, esc, icon, LIB,
    pickPhoto: async () => { const r = await pickFromLibrary({ title: 'Elegir foto de la biblioteca', submit: 'Usar esta foto', multiple: false }); return r && r[0] ? absUrl(r[0].src_large || r[0].src) : ''; },
    upload: async blob => {
      let r;
      try { r = await fetch(`${API}/admin/tarifario/images`, { method: 'POST', headers: { 'content-type': blob.type, authorization: 'Bearer ' + token }, body: blob }); }
      catch { throw new ApiError('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.', 0); }
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) { sessionEnded(d.error); throw new ApiError(d.error || 'Sesión vencida.', 401); }
      if (!r.ok) throw new ApiError(d.error || `Error ${r.status}`, r.status);
      return d.url;
    },
    siteUrl: u => !u ? '' : /^https?:/.test(u) ? u : absUrl('../' + u)
  };

  /* ================================================================ arranque */
  async function startApp() {
    loginEl.hidden = true; appEl.hidden = false; document.title = 'Panel · Jorge Arreola Fotografía';
    try { await loadTree(); } catch (e) { if (e.status !== 401) { main.innerHTML = `<div class="notice notice--err">${esc(e.message)}</div>`; } return; }
    render();
    if (!tree.site_photos_imported) importSitePhotos();
  }
  function init() {
    const logoW = S.logos?.w ? '../' + S.logos.w : '../assets/img/logo-blanco.png', logoN = S.logos?.n ? '../' + S.logos.n : '../assets/img/logo-cafe.png';
    $('#login-logo').src = logoW; $('#top-logo').src = logoN;
    if (token && tokenExp > Date.now() + 60000) startApp(); else { clearToken(); showLogin(); }
    addEventListener('beforeunload', e => { if (window.JATarifarioAdmin?.dirty()) { e.preventDefault(); e.returnValue = ''; } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
