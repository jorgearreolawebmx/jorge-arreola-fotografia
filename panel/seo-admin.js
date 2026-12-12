/* Panel → SEO y presencia en Google, y Reseñas.
   Títulos, descripciones, canónicas, imagen para redes, texto alternativo, indexación y palabras clave
   de referencia por página, con vista previa del resultado de Google. También guarda el sitemap, el estado
   de Search Console y del perfil (lo anota el estudio: no hay conexión directa con las API de Google),
   el enlace y el QR de reseñas, y las plantillas para pedir opiniones a clientes reales. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  let C = null, S = null, base = '', root = null, view = 'seo', saving = false;
  const dirty = () => !!S && JSON.stringify(S) !== base;
  const E = v => C.esc(v);
  const get = p => p.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  const set = (p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; };
  const fld = (path, label, { max = 300, area = false, hint = '', ph = '' } = {}) => `<label class="field"><span class="field__label">${label}</span>${area
    ? `<textarea data-s="${path}" rows="3" maxlength="${max}" placeholder="${E(ph)}">${E(get(path) ?? '')}</textarea>` : `<input data-s="${path}" value="${E(get(path) ?? '')}" maxlength="${max}" placeholder="${E(ph)}">`}${hint ? `<span class="field__hint">${hint}</span>` : ''}</label>`;
  const SITE = 'https://jorge-arreola-fotografia.com';
  const fill = (t, name = 'Nombre') => String(t || '').replace(/\{nombre\}/g, name).replace(/\{link\}/g, S.google.review_url || '[enlace de reseñas]');

  function snippet(p) {
    const t = p.title.length > 60 ? p.title.slice(0, 58) + '…' : p.title, d = p.description.length > 158 ? p.description.slice(0, 156) + '…' : p.description;
    return `<div class="seo-serp" aria-label="Vista previa en Google"><span class="seo-serp__site">Jorge Arreola Fotografía</span><span class="seo-serp__url">${E(p.canonical.replace(/^https:\/\//, '').replace(/\/$/, '').replace(/\//g, ' › '))}</span>
      <strong class="seo-serp__t">${E(t)}</strong><p class="seo-serp__d">${E(d)}</p></div>
      <p class="field__hint">Título: ${p.title.length} caracteres (se recomienda menos de 60) · Descripción: ${p.description.length} (se recomienda 120–158). Google puede mostrar otro texto.</p>`;
  }
  function seoView() {
    return `${S.pages.map((p, i) => `<section class="card ta-card"><h2>${E(p.name)} <small class="muted">${E(p.path)}</small></h2>${snippet(p)}
        <div class="ta-grid2">${fld(`pages.${i}.title`, 'Título SEO', { max: 120 })}${fld(`pages.${i}.canonical`, 'URL canónica', { max: 600 })}</div>
        ${fld(`pages.${i}.description`, 'Meta descripción', { max: 300, area: true })}
        <div class="ta-grid2">${fld(`pages.${i}.og_image`, 'Imagen para redes sociales (ruta o URL)', { max: 600 })}${fld(`pages.${i}.image_alt`, 'Texto alternativo de la imagen', { max: 160 })}</div>
        ${fld(`pages.${i}.keywords`, 'Palabras clave objetivo (solo referencia editorial; no se publican)', { max: 300 })}
        <label class="check"><input type="checkbox" data-s="pages.${i}.index" ${p.index ? 'checked' : ''}> Permitir que Google indexe esta página</label></section>`).join('')}
      <section class="card ta-card"><h2>Google Analytics 4</h2><p class="ta-sub">No hay Analytics instalado en el sitio. Si el estudio crea una propiedad GA4, escribe aquí su ID de medición (G-…) y el sitio empezará a medir visitas, categoría consultada, paquete elegido, inicio y fin de cotización, servicios agregados y clics en WhatsApp. No se envían nombres, teléfonos ni correos.</p>
        ${fld('analytics.ga4_id', 'ID de medición de GA4', { max: 20, ph: 'G-XXXXXXXXXX' })}</section>`;
  }
  function googleView() {
    const g = S.google, qr = g.review_qr ? C.siteUrl(g.review_qr) : '';
    return `<section class="card ta-card"><h2>Reseñas de Google</h2><p class="ta-sub">Pide opiniones a todos tus clientes reales, sin descuentos ni regalos a cambio y sin pedir solo opiniones positivas.</p>
        ${fld('google.review_url', 'Enlace directo para dejar reseña (del Perfil de Negocio → «Pedir reseñas»)', { max: 600, ph: 'https://g.page/r/…/review' })}
        <div class="seo-acts"><button class="btn btn--primary" type="button" data-g="copy"${g.review_url ? '' : ' disabled'}>Copiar enlace</button>
          ${g.review_url ? `<a class="btn" href="${E(g.review_url)}" target="_blank" rel="noopener">Abrir enlace</a>` : ''}</div>
        <div class="seo-qr">${qr ? `<img src="${E(qr)}" alt="Código QR para dejar una reseña en Google" width="180" height="180">` : '<div class="seo-qr__empty">Sin QR todavía</div>'}
          <div><p class="field__hint">El QR lleva al mismo enlace de reseñas. Puedes subir el que descarga Google desde el perfil.</p>
          <div class="seo-acts"><button class="btn" type="button" data-g="qr-up">${C.icon.plus} Subir QR</button>${qr ? `<a class="btn" href="${E(qr)}" download="qr-resenas-jorge-arreola.png">Descargar QR</a>` : ''}</div></div></div></section>
      <section class="card ta-card"><h2>Plantillas para clientes</h2><p class="ta-sub">Úsalas después de entregar la galería. {nombre} y {link} se reemplazan solos.</p>
        ${fld('templates.review_whatsapp', 'Mensaje de WhatsApp para pedir la reseña', { max: 700, area: true })}
        <div class="ta-grid2"><label class="field"><span class="field__label">Nombre del cliente</span><input data-g-name placeholder="Ej. Ana"></label><label class="field"><span class="field__label">WhatsApp del cliente</span><input data-g-phone inputmode="tel" placeholder="10 dígitos"></label></div>
        <div class="seo-acts"><button class="btn btn--primary" type="button" data-g="wa"${g.review_url ? '' : ' disabled'}>Enviar solicitud por WhatsApp</button><button class="btn" type="button" data-g="copy-msg">Copiar mensaje</button></div>
        ${fld('templates.thanks', 'Mensaje de agradecimiento', { max: 700, area: true })}<div class="seo-acts"><button class="btn" type="button" data-g="copy-thanks">Copiar agradecimiento</button></div></section>
      <section class="card ta-card"><h2>Presencia en Google</h2><p class="ta-sub">Datos que anotas tú: el panel no se conecta a Search Console ni al Perfil de Negocio.</p>
        <div class="ta-grid2">${fld('google.sitemap_url', 'URL del sitemap', { max: 600 })}${fld('google.profile_url', 'Enlace del Perfil de Negocio', { max: 600 })}</div>
        <p class="seo-acts"><a class="btn" href="${E(g.sitemap_url)}" target="_blank" rel="noopener">Ver sitemap</a><a class="btn" href="https://search.google.com/search-console" target="_blank" rel="noopener">Abrir Search Console</a><a class="btn" href="https://business.google.com/" target="_blank" rel="noopener">Abrir Perfil de Negocio</a></p>
        ${fld('google.search_console', 'Estado de Search Console (propiedad, sitemap enviado, fecha)', { max: 1200, area: true })}
        ${fld('google.index_status', 'Estado de indexación conocido por página', { max: 3000, area: true })}
        ${fld('google.notes', 'Pendientes y notas', { max: 3000, area: true })}</section>`;
  }
  function paint() {
    const y = scrollY;
    root.innerHTML = `<div class="vhead"><div class="vhead__title"><h1>${view === 'seo' ? 'SEO del sitio' : 'Reseñas y presencia en Google'}</h1><p class="vhead__sub">${view === 'seo' ? 'Cómo aparece cada página en Google y en redes sociales.' : 'Enlace y QR de reseñas, plantillas y estado de Search Console y del Perfil de Negocio.'}</p></div></div>
      <nav class="ta-tabs"><a href="#/seo" class="${view === 'seo' ? 'is-on' : ''}">SEO por página</a><a href="#/seo/google" class="${view === 'google' ? 'is-on' : ''}">Reseñas y presencia en Google</a></nav>
      <div class="ta-body">${view === 'seo' ? seoView() : googleView()}</div>
      <div class="ta-save${dirty() ? ' is-dirty' : ''}"><span class="ta-save__msg">${dirty() ? 'Tienes cambios sin guardar' : S.updated_at ? 'Todo guardado' : 'Valores iniciales (aún sin guardar)'}</span>
        <button class="btn btn--primary" type="button" data-g="save"${dirty() || !S.updated_at ? '' : ' disabled'}>${saving ? 'Guardando…' : 'Guardar'}</button></div>`;
    scrollTo(0, y);
  }
  const refreshSave = () => { const b = $('.ta-save', root); if (!b) return; b.classList.toggle('is-dirty', dirty()); $('.ta-save__msg', b).textContent = dirty() ? 'Tienes cambios sin guardar' : 'Todo guardado'; $('[data-g=save]', b).disabled = !dirty() && !!S.updated_at; };
  async function save() {
    saving = true; paint();
    try { const r = await C.api('PUT', 'admin/seo', { seo: S }); S = r.seo; base = JSON.stringify(S); C.toast('Guardado. Los textos se aplican en el sitio al cargar cada página.', 'ok'); }
    catch (e) { C.fail(e); } finally { saving = false; paint(); }
  }
  async function act(a) {
    const name = $('[data-g-name]', root)?.value.trim() || 'Nombre';
    if (a === 'save') return save();
    if (a === 'copy') { await navigator.clipboard.writeText(S.google.review_url); return C.toast('Enlace copiado.', 'ok'); }
    if (a === 'copy-msg') { await navigator.clipboard.writeText(fill(S.templates.review_whatsapp, name)); return C.toast('Mensaje copiado.', 'ok'); }
    if (a === 'copy-thanks') { await navigator.clipboard.writeText(fill(S.templates.thanks, name)); return C.toast('Agradecimiento copiado.', 'ok'); }
    if (a === 'wa') { const ph = ($('[data-g-phone]', root)?.value || '').replace(/\D/g, ''); const to = ph.length === 10 ? '52' + ph : ph; window.open(`https://wa.me/${to}?text=${encodeURIComponent(fill(S.templates.review_whatsapp, name))}`, '_blank', 'noopener'); return; }
    if (a === 'qr-up') {
      const f = await new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp'; i.onchange = () => ok(i.files[0] || null); i.click(); });
      if (!f) return; const url = await C.upload(f); S.google.review_qr = url; paint(); C.toast('QR listo. Recuerda «Guardar».', 'ok');
    }
  }
  async function viewFn(el, ctx, sub) {
    C = ctx; root = el; view = sub === 'google' ? 'google' : 'seo';
    if (!S) { el.innerHTML = '<p class="muted">Cargando…</p>'; const r = await C.api('GET', 'admin/seo'); S = r.seo; base = JSON.stringify(S); }
    paint();
    if (el.dataset.seoWired) return; el.dataset.seoWired = '1';
    el.addEventListener('input', e => { const t = e.target; if (!t.dataset.s) return; set(t.dataset.s, t.type === 'checkbox' ? t.checked : t.value); const m = t.dataset.s.match(/^pages\.(\d+)\./); if (m) { const card = t.closest('.card'); const sn = card && card.querySelector('.seo-serp'); if (sn) { sn.outerHTML = snippet(S.pages[+m[1]]).split('<p class="field__hint">')[0]; } } refreshSave(); });
    el.addEventListener('change', e => { const t = e.target; if (t.type === 'checkbox' && t.dataset.s) { set(t.dataset.s, t.checked); refreshSave(); } });
    el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && root === el && el.isConnected) act(b.dataset.g).catch(C.fail); });
  }
  window.JASeoAdmin = { view: viewFn, dirty };
})();
