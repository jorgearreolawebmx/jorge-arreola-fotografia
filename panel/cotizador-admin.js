/* Panel → Cotizador de precios y paquetes.
   Catálogo (categorías, tarifas, servicios, entregas, paquetes, promociones, viáticos, preguntas, condiciones
   y ajustes) con «Guardar y publicar», y la bandeja de cotizaciones que envían los clientes.
   El servidor revisa todo al guardar: lo que se publique sin precio queda como borrador. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const money = n => n === null || n === undefined || n === '' ? 'Sin precio' : fmt.format(n);
  const clone = o => JSON.parse(JSON.stringify(o));
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const uid = p => `${slug(p) || 'item'}-${Math.random().toString(36).slice(2, 6)}`;

  let C = null, W = null, base = '', tab = 'ajustes', root = null, saving = false, warnings = [];
  const open = new Set();
  const filt = { svc: '', pkg: '' };
  const dirty = () => !!W && JSON.stringify(W) !== base;

  const TABS = [
    ['ajustes', 'Ajustes y textos'], ['categorias', 'Categorías y tarifas'], ['servicios', 'Servicios'], ['entregas', 'Productos de entrega'],
    ['paquetes', 'Paquetes'], ['promociones', 'Promociones'], ['viaticos', 'Viáticos'], ['faq', 'Preguntas frecuentes'],
    ['condiciones', 'Condiciones'], ['medios', 'Biblioteca de medios'], ['cotizaciones', 'Cotizaciones'], ['enlaces', 'Cotizaciones personalizadas']
  ];
  const STATUS = [['published', 'Publicado'], ['draft', 'Borrador'], ['off', 'Desactivado']];
  const GROUPS = [['fotografia', 'Fotografía'], ['sesiones', 'Sesiones'], ['personal', 'Personal'], ['edicion', 'Edición y cinematografía'], ['adicionales', 'Servicios adicionales'], ['entregas', 'Productos de entrega']];
  const PRICING = [['fixed', 'Precio fijo'], ['unit', 'Por unidad'], ['hour', 'Por hora'], ['person', 'Por persona'], ['camera', 'Por cámara'], ['block', 'Por bloques (ej. 100 fotos)'], ['percent', 'Porcentaje del total'], ['custom', 'A cotizar (sin precio)']];
  const COV = [['photo', 'Fotografía'], ['video', 'Video'], ['combo', 'Fotografía + video']];
  const MODES = [['mandatory', 'Obligatorio'], ['optional', 'Opcional (se puede quitar)'], ['substitutable', 'Sustituible']];
  const QST = [['nueva', 'Nueva'], ['enviada', 'Enviada'], ['pendiente', 'Pendiente'], ['negociacion', 'En negociación'], ['aceptada', 'Aceptada'], ['rechazada', 'Rechazada'], ['vencida', 'Vencida']];
  const label = (arr, v) => (arr.find(x => x[0] === v) || [, v])[1];
  const TAGS = ['Bodas', 'Ceremonias', 'Recepciones', 'XV años', 'Bautizos', 'Cumpleaños', 'Estudio', 'Locación', 'Fotografía editorial', 'Video', 'Detalles'];
  // Las fotos de las galerías del sitio se etiquetan según su categoría.
  const CAT_TAGS = { wedding: ['Bodas'], fifteen: ['XV años'], portraits: ['Estudio'], maternity: ['Estudio'], babies: ['Bautizos'], advertising: ['Fotografía editorial'], gastronomy: ['Detalles'], corporate: ['Fotografía editorial'], lingerie: ['Estudio'], muertos: ['Fotografía editorial'] };
  const mstate = { tag: '', q: '' };

  /* ---------------------------------------------------------------- rutas de datos */
  const get = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), W);
  function set(path, value) { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], W)[last] = value; }
  function parse(el) {
    const t = el.dataset.t || 'text';
    if (t === 'bool') return el.checked;
    if (t === 'int') { const n = parseInt(el.value, 10); return Number.isFinite(n) ? n : 0; }
    if (t === 'half' || t === 'halfnull') { const n = Math.round(parseFloat(String(el.value).replace(',', '.')) * 2) / 2; return Number.isFinite(n) && n > 0 ? n : (t === 'half' ? 1 : null); }
    if (t === 'intnull') { const n = parseInt(el.value, 10); return Number.isFinite(n) ? n : null; }
    if (t === 'money') { const n = parseInt(String(el.value).replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : 0; }
    if (t === 'moneynull') { const v = String(el.value).replace(/[^\d]/g, ''); return v === '' ? null : parseInt(v, 10); }
    if (t === 'lines') return el.value.split('\n').map(s => s.trim()).filter(Boolean);
    return el.value;
  }

  /* ---------------------------------------------------------------- piezas de formulario */
  const E = v => C.esc(v);
  const fld = (path, lbl, { type = 'text', hint = '', max = 300, area = false, rows = 3, ph = '', cls = '' } = {}) => {
    const v = get(path), num = ['money', 'moneynull', 'int', 'intnull', 'half', 'halfnull'].includes(type);
    const val = num ? (v === null || v === undefined ? '' : String(v)) : type === 'lines' ? (v || []).join('\n') : (v ?? '');
    const input = area || type === 'lines'
      ? `<textarea data-k="${path}" data-t="${type}" rows="${rows}" maxlength="${max * (type === 'lines' ? 30 : 1)}" placeholder="${E(ph)}">${E(val)}</textarea>`
      : `<input data-k="${path}" data-t="${type}" value="${E(val)}" ${num ? (type.startsWith('half') ? 'inputmode="decimal"' : 'inputmode="numeric"') : ''} maxlength="${max}" placeholder="${E(ph)}" autocomplete="off">`;
    return `<label class="field ${cls}"><span class="field__label">${lbl}</span>${type === 'money' || type === 'moneynull' ? `<span class="ta-money"><span>$</span>${input}<span>MXN</span></span>` : input}${hint ? `<span class="field__hint">${hint}</span>` : ''}</label>`;
  };
  const sel = (path, lbl, opts, { hint = '', redraw = true } = {}) => `<label class="field"><span class="field__label">${lbl}</span><select data-k="${path}"${redraw ? ' data-redraw' : ''}>${opts.map(([v, t]) => `<option value="${E(v)}"${String(get(path) ?? '') === String(v) ? ' selected' : ''}>${E(t)}</option>`).join('')}</select>${hint ? `<span class="field__hint">${hint}</span>` : ''}</label>`;
  const chk = (path, lbl, hint = '') => `<label class="check ta-check"><input type="checkbox" data-k="${path}" data-t="bool"${get(path) ? ' checked' : ''}><span>${lbl}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const heading = (path, { text = true } = {}) => `<div class="ta-grid3">${fld(path + '.eyebrow', 'Texto pequeño superior', { max: 60 })}${fld(path + '.title', 'Título', { max: 90 })}${fld(path + '.title_em', 'Título en cursiva (color arena)', { max: 90 })}</div>${text ? fld(path + '.text', 'Texto', { area: true, max: 700 }) : ''}`;
  const card = (title, body, { sub = '' } = {}) => `<section class="card ta-card"><h2>${title}</h2>${sub ? `<p class="ta-sub">${sub}</p>` : ''}${body}</section>`;
  const GRIP = '<span class="ta-grip" aria-hidden="true" title="Arrastra para cambiar el orden">⠿</span>';
  const statusBadge = s => `<span class="badge ta-st ta-st--${E(s)}">${E(label(STATUS, s))}</span>`;

  function imgField(path, lbl, { hint = '', focal = '' } = {}) {
    const v = get(path), src = C.siteUrl(v);
    const fx = focal ? get(focal + '.pos_x') : 50, fy = focal ? get(focal + '.pos_y') : 50;
    return `<div class="ta-img" data-img="${path}" data-focal="${focal}">
      <div class="ta-img__pv" ${src ? `style="background-image:url('${E(src)}');background-position:${fx}% ${fy}%"` : ''}>${src ? '' : '<span>Sin foto</span>'}${focal && src ? `<i class="ta-img__dot" style="left:${fx}%;top:${fy}%"></i>` : ''}</div>
      <div class="ta-img__side"><span class="field__label">${lbl}</span>
        <div class="ta-img__btns">
          <button class="btn btn--sm btn--accent" type="button" data-img-act="upload">${C.icon.plus} Subir foto</button>
          <button class="btn btn--sm" type="button" data-img-act="lib">${C.LIB} Biblioteca</button>
          ${v ? `<button class="btn btn--sm btn--ghost" type="button" data-img-act="clear">${C.icon.trash} Quitar</button>` : ''}
        </div>
        ${focal && src ? `<div class="ta-grid2 ta-focal"><label class="field"><span class="field__label">Encuadre horizontal</span><input type="range" min="0" max="100" data-k="${focal}.pos_x" data-t="int" value="${fx}"></label>
          <label class="field"><span class="field__label">Encuadre vertical</span><input type="range" min="0" max="100" data-k="${focal}.pos_y" data-t="int" value="${fy}"></label></div>` : ''}
        ${hint ? `<span class="field__hint">${hint}</span>` : ''}</div></div>`;
  }

  /* ---------------------------------------------------------------- listas */
  const catName = id => (W.categories.find(c => c.id === id) || {}).name || id;
  const svcName = id => (W.services.find(s => s.id === id) || {}).name || id;
  function summary(list, x) {
    if (list === 'categories') return `<strong>${E(x.name)}</strong><span>${E(x.tagline || '')}</span>`;
    if (list === 'services') return `<strong>${E(x.name)}</strong><span>${E(label(GROUPS, x.group))} · ${priceText(x)} · ${x.categories.includes('*') ? 'Todas las categorías' : x.categories.map(catName).join(', ')}</span>`;
    if (list === 'packages') return `<strong>${E(x.name)}</strong><span>${E(catName(x.category))} · ${E(label(W.tiers.map(t => [t.id, t.name]), x.tier))} · ${money(x.price)}${x.promo_price !== null && x.promo_price !== undefined ? ' → promoción ' + money(x.promo_price) : ''}${x.featured ? ' · Destacado' : ''}</span>`;
    if (list === 'promotions') return `<strong>${E(x.title)}</strong><span>${E(catName(x.category))} · ${money(x.price)}${x.end ? ' · hasta ' + E(x.end) : ''}</span>`;
    if (list === 'faqs') return `<strong>${E(x.q || 'Sin pregunta')}</strong><span>${E((x.a || '').slice(0, 80))}…</span>`;
    if (list === 'terms') return `<strong>${E(x.title || 'Sin título')}</strong><span>${E((x.text || '').slice(0, 80))}…</span>`;
    return '';
  }
  function priceText(s) {
    const p = s.pricing;
    if (p.type === 'custom') return 'A cotizar';
    if (p.price === null || p.price === undefined) return 'Sin precio';
    if (p.type === 'block') return `${money(p.first_price ?? p.price)} los primeros ${p.block_size}, +${money(p.price)} c/${p.block_size}`;
    if (p.type === 'percent') return p.price + '%';
    return money(p.price) + (p.type === 'fixed' ? '' : ' c/' + (p.unit_label || label(PRICING, p.type).replace('Por ', '')));
  }
  function itemCard(list, i, body) {
    const x = get(list)[i], key = list + ':' + i, img = x.image ? C.siteUrl(x.image) : '';
    const numbered = list === 'terms' || list === 'faqs';
    return `<li class="ta-item${x.status && x.status !== 'published' ? ' is-off' : ''}" data-idx="${i}">
      <details${open.has(key) ? ' open' : ''} data-key="${key}"><summary>${GRIP}${numbered ? `<span class="ta-item__n">${String(i + 1).padStart(2, '0')}</span>` : `<span class="ta-item__th"${img ? ` style="background-image:url('${E(img)}')"` : ''}></span>`}
        <span class="ta-item__sum" data-sum="${list}.${i}">${summary(list, x)}</span>${x.status ? statusBadge(x.status) : ''}<span class="ta-item__chev">${C.icon.chev}</span></summary>
        <div class="ta-item__body">${body}</div></details></li>`;
  }
  const tools = (list, i, { dup = true } = {}) => `<div class="ta-tools">${dup ? `<button class="btn btn--sm" type="button" data-list-act="dup" data-list="${list}" data-i="${i}">Duplicar</button>` : ''}
      <button class="btn btn--sm btn--danger" type="button" data-list-act="del" data-list="${list}" data-i="${i}">${C.icon.trash} Eliminar</button></div>`;
  const addBtn = (list, txt) => `<button class="btn btn--accent" type="button" data-list-act="add" data-list="${list}">${C.icon.plus} ${txt}</button>`;

  /* Categorías a las que aplica un servicio (casillas). */
  function catChecks(path) {
    const v = get(path) || [], all = v.includes('*');
    return `<div class="field"><span class="field__label">Disponible en</span><div class="ta-chips">
      <label class="ta-chip"><input type="checkbox" data-cats="${path}" value="*"${all ? ' checked' : ''}><span>Todas</span></label>
      ${W.categories.map(c => `<label class="ta-chip"><input type="checkbox" data-cats="${path}" value="${E(c.id)}"${all || v.includes(c.id) ? ' checked' : ''}${all ? ' disabled' : ''}><span>${E(c.name)}</span></label>`).join('')}</div></div>`;
  }

  /* Servicios incluidos en un paquete. */
  function pkgItems(i) {
    const p = W.packages[i], path = `packages.${i}.items`;
    const opts = W.services.filter(s => s.categories.includes('*') || s.categories.includes(p.category));
    const svcOpts = [['', 'Elegir servicio…'], ...opts.map(s => [s.id, `${s.name}${s.status !== 'published' ? ' (borrador)' : ''}`])];
    return `<div class="ta-items"><span class="field__label">Servicios incluidos <small>(lo incluido nunca se cobra dos veces; el cliente solo paga la diferencia)</small></span>
      <ol class="ta-pkitems">${p.items.map((it, j) => {
        const s = W.services.find(x => x.id === it.service), alts = s ? opts.filter(x => x.id !== s.id && x.group === s.group) : [];
        return `<li><div class="ta-grid4">
          ${sel(`${path}.${j}.service`, 'Servicio', svcOpts)}
          ${fld(`${path}.${j}.qty`, s && s.pricing.type === 'block' ? `Cantidad (${E(s.pricing.unit_label || 'unidades')})` : 'Cantidad', { type: 'int', max: 5 })}
          ${sel(`${path}.${j}.mode`, 'Tipo', MODES)}
          ${it.mode === 'optional' ? fld(`${path}.${j}.credit`, 'Descuento si lo quitan', { type: 'moneynull', hint: 'Vacío o 0 = no se descuenta.' }) : '<span></span>'}</div>
          ${it.mode !== 'mandatory' && alts.length ? `<div class="field"><span class="field__label">Se puede cambiar por <small>(el cliente paga solo la diferencia)</small></span><div class="ta-chips">${alts.map(a => `<label class="ta-chip"><input type="checkbox" data-alt="${path}.${j}" value="${E(a.id)}"${it.alternatives.includes(a.id) ? ' checked' : ''}><span>${E(a.name)}</span></label>`).join('')}</div></div>` : ''}
          <button class="icon-btn ta-pkitems__x" type="button" data-list-act="del" data-list="${path}" data-i="${j}" aria-label="Quitar servicio">${C.icon.close}</button></li>`;
      }).join('')}</ol>
      <button class="btn btn--sm" type="button" data-list-act="add" data-list="${path}">${C.icon.plus} Agregar servicio incluido</button></div>`;
  }
  function pkgPreview(p) {
    if (!window.JAEngine) return '';
    try {
      const q = window.JAEngine.computeQuote(W, { category: p.category, mode: 'package', package: p.id });
      return `<p class="ta-preview">Así lo verá el cliente: <b>${q.total ? money(q.total) : 'sin precio'}</b>${q.deposit ? ` · anticipo ${money(q.deposit)}` : ''} · ${q.included.length} conceptos incluidos${p.price === null ? ' · <span class="ta-warn">Sin precio: no se publica hasta que tenga uno.</span>' : ''}</p>`;
    } catch { return ''; }
  }

  /* ---------------------------------------------------------------- pestañas */
  function viewTab() {
    const T = W;
    if (tab === 'ajustes') return card('Datos del estudio', `<div class="ta-grid2">${fld('studio.name', 'Nombre', { max: 80 })}${fld('studio.whatsapp', 'WhatsApp que recibe las cotizaciones', { max: 15, hint: 'Con lada de país, solo números. Ej. 529613805924' })}
        ${fld('studio.phone_display', 'Teléfono como se muestra', { max: 30 })}${fld('studio.email', 'Correo', { max: 120 })}</div>
        ${fld('studio.address', 'Dirección', { max: 160 })}<div class="ta-grid2">${fld('studio.schedule', 'Horario', { max: 120 })}${fld('studio.note', 'Nota', { max: 160 })}</div>`)
      + card('Reglas comerciales', `<div class="ta-grid2">${fld('commercial.deposit_pct', 'Anticipo (%)', { type: 'int', max: 3, hint: 'Se usa para calcular anticipo y saldo.' })}${fld('commercial.validity_days', 'Vigencia de la cotización (días)', { type: 'int', max: 3 })}</div>
        ${fld('commercial.disclaimer', 'Aviso en cada cotización', { area: true, rows: 2, max: 400, hint: 'Debe decir que la cotización no reserva la fecha.' })}
        ${fld('commercial.fullframe', 'Frase Full Frame', { max: 200 })}`)
      + card('Niveles de paquete', `<p class="ta-sub">Cambia el nombre de cada nivel (Básico, Intermedio, Pro, Elite).</p><div class="ta-grid4">${T.tiers.map((t, i) => fld(`tiers.${i}.name`, `Nivel ${i + 1}`, { max: 30 })).join('')}</div>`)
      + card('Textos de la página', `<h3 class="ta-h3">Encabezado «Nuestros paquetes» (lo primero que ven)</h3>${heading('page.packages')}<h3 class="ta-h3">Preguntas frecuentes</h3>${heading('page.faq', { text: false })}
        <h3 class="ta-h3">Condiciones</h3>${heading('page.terms', { text: false })}${fld('page.terms.legal', 'Nota legal al final', { area: true, rows: 2, max: 600 })}`)
      + card('Cobertura en todo México', imgField('page.national.image', 'Foto de la sección') + heading('page.national'));

    if (tab === 'categorias') return card('Categorías de evento', `<p class="ta-sub">Cada categoría tiene sus horas, tarifas por hora y cámaras. Las tarifas vacías se muestran «por confirmar» y no se suman al total.</p>
        <ol class="ta-list" data-sortable="categories">${T.categories.map((c, i) => {
          const hrs = []; for (let h = Math.max(1, Math.ceil(c.hours.min)); h <= c.hours.max; h++) hrs.push(h);
          return itemCard('categories', i, `${imgField(`categories.${i}.image`, 'Foto de la categoría')}
          <div class="ta-grid2">${fld(`categories.${i}.name`, 'Nombre', { max: 40 })}${sel(`categories.${i}.status`, 'Estado', STATUS)}</div>
          ${fld(`categories.${i}.tagline`, 'Frase corta', { max: 90 })}${fld(`categories.${i}.description`, 'Descripción', { area: true, rows: 2, max: 400 })}
          <p class="field__hint">Enlace directo: /cotizador/?evento=${E(c.id)}</p>
          <div class="ta-grid3">${fld(`categories.${i}.hours.min`, 'Horas mínimas', { type: 'half', max: 4 })}${fld(`categories.${i}.hours.max`, 'Horas máximas', { type: 'half', max: 4 })}${fld(`categories.${i}.hours.default`, 'Horas al abrir', { type: 'half', max: 4 })}</div>
          <span class="field__label">Tarifa mínima <small>(eventos pequeños: p. ej. 1.5 horas por $1,500; se suma la hora adicional y reemplaza a la tabla)</small></span>
          <div class="ta-grid3">${COV.map(([k, t]) => `<div><strong>${t}</strong><div class="ta-grid2">${fld(`categories.${i}.base.${k}.hours`, 'Horas', { type: 'halfnull', max: 4 })}${fld(`categories.${i}.base.${k}.price`, 'Precio', { type: 'moneynull' })}</div></div>`).join('')}</div>
          <span class="field__label">Precio total por duración <small>(si no hay tarifa mínima)</small></span>
          <div class="ta-rates"><table><thead><tr><th>Horas</th><th>Fotografía</th><th>Video</th><th>Foto + video <small>(horas compartidas)</small></th></tr></thead>
            <tbody>${hrs.map(h => `<tr><th>${h} h</th>${['photo', 'video', 'combo'].map(k => `<td><span class="ta-money"><span>$</span><input data-k="categories.${i}.rates.${k}.${h - 1}" data-t="moneynull" value="${c.rates[k][h - 1] ?? ''}" inputmode="numeric" placeholder="—" aria-label="${label(COV, k)} ${h} horas"></span></td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <span class="field__label">Hora adicional <small>(se usa en paquetes y para duraciones mayores a la tabla)</small></span>
          <div class="ta-grid3">${COV.map(([k, t]) => fld(`categories.${i}.extra_hour.${k}`, t, { type: 'moneynull' })).join('')}</div>
          <span class="field__label">Cámaras adicionales</span>
          <div class="ta-cams">${['photo', 'video'].map(k => `<div><strong>${k === 'photo' ? 'Fotografía' : 'Video'}</strong><div class="ta-grid2">${fld(`categories.${i}.cameras.${k}.price`, 'Precio por cámara adicional', { type: 'moneynull' })}${fld(`categories.${i}.cameras.${k}.max`, 'Máximo de cámaras', { type: 'int', max: 1 })}</div>
            ${chk(`categories.${i}.cameras.${k}.operator_included`, 'El precio incluye operador', 'Si no, se suma el servicio de personal elegido abajo.')}
            ${get(`categories.${i}.cameras.${k}.operator_included`) ? '' : sel(`categories.${i}.cameras.${k}.operator_service`, 'Servicio de operador', [['', 'Ninguno'], ...T.services.filter(s => s.group === 'personal').map(s => [s.id, s.name])])}</div>`).join('')}</div>
          ${fld(`categories.${i}.focus`, '¿Qué parte del evento? (una opción por renglón)', { type: 'lines', rows: 4, max: 70, hint: 'Solo describe el itinerario; no cambia el precio.' })}
          ${tools('categories', i)}`);
        }).join('')}</ol>${addBtn('categories', 'Nueva categoría')}`);

    if (tab === 'servicios' || tab === 'entregas') {
      const ent = tab === 'entregas', groups = ent ? GROUPS.filter(g => g[0] === 'entregas') : GROUPS.filter(g => g[0] !== 'entregas');
      const f = ent ? 'entregas' : filt.svc;
      return card(ent ? 'Productos de entrega' : 'Catálogo de servicios', `<p class="ta-sub">${ent ? 'Impresiones, cajas, USB, disco duro, álbumes y entregas digitales. «Por bloques» cobra el primer bloque a un precio y cada bloque adicional a otro (ej. 100 fotos + caja $1,200; cada 100 más $600).' : 'Servicios que el cliente puede sumar o que forman parte de un paquete. Un servicio publicado necesita precio; los «A cotizar» se muestran sin sumar al total.'}</p>
        ${ent ? '' : `<div class="ta-filter">${[['', 'Todos'], ...groups].map(([k, t]) => `<button type="button" class="ta-pill${filt.svc === k ? ' is-on' : ''}" data-filter="svc" data-v="${k}">${t}</button>`).join('')}</div>`}
        <ol class="ta-list" data-sortable="services">${T.services.map((s, i) => (f ? s.group === f : s.group !== 'entregas') ? itemCard('services', i, `
          <div class="ta-grid2">${fld(`services.${i}.name`, 'Nombre', { max: 80 })}${sel(`services.${i}.status`, 'Estado', STATUS)}</div>
          <div class="ta-grid2">${sel(`services.${i}.group`, 'Sección', ent ? GROUPS : groups.concat(GROUPS.filter(g => g[0] === 'entregas')))}${sel(`services.${i}.pricing.type`, 'Forma de cobro', PRICING)}</div>
          ${s.pricing.type === 'custom' ? '' : `<div class="ta-grid3">
            ${s.pricing.type === 'block' ? fld(`services.${i}.pricing.first_price`, `Primer bloque de ${s.pricing.block_size}`, { type: 'moneynull' }) : ''}
            ${fld(`services.${i}.pricing.price`, s.pricing.type === 'block' ? 'Cada bloque adicional' : s.pricing.type === 'percent' ? 'Porcentaje' : 'Precio', { type: s.pricing.type === 'percent' ? 'intnull' : 'moneynull' })}
            ${s.pricing.type === 'block' ? fld(`services.${i}.pricing.block_size`, 'Tamaño del bloque', { type: 'int', max: 4 }) : ''}
            ${['unit', 'hour', 'person', 'camera', 'block'].includes(s.pricing.type) ? fld(`services.${i}.pricing.unit_label`, 'Unidad (ej. fotografías, horas)', { max: 30 }) : ''}</div>`}
          ${s.pricing.type !== 'fixed' && s.pricing.type !== 'percent' && s.pricing.type !== 'custom' ? `<div class="ta-grid2">${fld(`services.${i}.qty.max`, 'Cantidad máxima', { type: 'int', max: 5 })}${fld(`services.${i}.qty.step`, 'Aumenta de', { type: 'int', max: 4 })}</div>` : ''}
          ${catChecks(`services.${i}.categories`)}
          ${fld(`services.${i}.description`, 'Descripción corta', { area: true, rows: 2, max: 300 })}
          ${fld(`services.${i}.details`, 'Detalles (se ven en «Detalles»)', { area: true, rows: 3, max: 1200 })}
          ${fld(`services.${i}.note`, 'Nota interna / condición', { max: 200 })}
          ${imgField(`services.${i}.image`, 'Foto (opcional)')}
          ${tools('services', i)}`) : '').join('')}</ol>${addBtn('services', ent ? 'Nuevo producto de entrega' : 'Nuevo servicio')}`);
    }

    if (tab === 'paquetes') {
      const tierOpts = T.tiers.map(t => [t.id, t.name]);
      return card('Paquetes', `<p class="ta-sub">Cada paquete tiene precio base, cobertura, cámaras y servicios incluidos. Sin precio se guarda como borrador. «Personalizar» permite al cliente agregar o cambiar lo que marques como opcional o sustituible.</p>
        <div class="ta-filter">${[['', 'Todos'], ...T.categories.map(c => [c.id, c.name])].map(([k, t]) => `<button type="button" class="ta-pill${filt.pkg === k ? ' is-on' : ''}" data-filter="pkg" data-v="${E(k)}">${E(t)}</button>`).join('')}</div>
        <ol class="ta-list" data-sortable="packages">${T.packages.map((p, i) => !filt.pkg || p.category === filt.pkg ? itemCard('packages', i, `
          ${pkgPreview(p)}
          ${imgField(`packages.${i}.image`, 'Foto del paquete', { focal: `packages.${i}.image_pos`, hint: 'Elige una foto real del servicio. Ajusta el encuadre con las barras.' })}
          ${fld(`packages.${i}.image_alt`, 'Descripción de la foto (texto alternativo para Google y lectores de pantalla)', { max: 160 })}
          <div class="ta-grid2">${fld(`packages.${i}.name`, 'Nombre', { max: 80 })}${sel(`packages.${i}.status`, 'Estado', STATUS)}</div>
          <div class="ta-grid2">${sel(`packages.${i}.category`, 'Categoría', T.categories.map(c => [c.id, c.name]))}${sel(`packages.${i}.tier`, 'Nivel', tierOpts)}</div>
          ${fld(`packages.${i}.tagline`, 'Frase corta', { max: 160 })}${fld(`packages.${i}.description`, 'Descripción', { area: true, rows: 3, max: 900 })}
          <div class="ta-grid2">${fld(`packages.${i}.price`, 'Precio', { type: 'moneynull' })}${fld(`packages.${i}.promo_price`, 'Precio promocional (opcional)', { type: 'moneynull', hint: 'Si lo llenas, el precio normal aparece tachado.' })}</div>
          <span class="field__label">Cobertura incluida</span>
          <div class="ta-grid4">${sel(`packages.${i}.coverage.type`, 'Tipo', COV)}${fld(`packages.${i}.coverage.hours`, 'Horas (vacío = según itinerario)', { type: 'halfnull', max: 4 })}${fld(`packages.${i}.coverage.photo_cams`, 'Cámaras de foto', { type: 'int', max: 1 })}${fld(`packages.${i}.coverage.video_cams`, 'Cámaras de video', { type: 'int', max: 1 })}</div>
          ${fld(`packages.${i}.coverage.label`, 'Texto de la cobertura (opcional)', { max: 120, ph: 'Ej. 9 horas continuas de fotografía y video' })}
          ${pkgItems(i)}
          ${fld(`packages.${i}.text_items`, 'Otros puntos incluidos (uno por renglón)', { type: 'lines', rows: 4, max: 160 })}
          ${fld(`packages.${i}.conditions`, 'Condiciones del paquete', { area: true, rows: 2, max: 600 })}
          <div class="ta-checks">${chk(`packages.${i}.featured`, 'Paquete insignia', 'Se muestra a lo ancho con foto grande.')}</div>
          ${tools('packages', i)}`) : '').join('')}</ol>${addBtn('packages', 'Nuevo paquete')}`);
    }

    if (tab === 'promociones') return card('Promociones', `<p class="ta-sub">Las fechas son opcionales: fuera de ellas la promoción se oculta sola. Sin precio no se publica.</p>
        <ol class="ta-list" data-sortable="promotions">${T.promotions.map((p, i) => itemCard('promotions', i, `
          ${imgField(`promotions.${i}.image`, 'Imagen o banner')}
          <div class="ta-grid2">${fld(`promotions.${i}.title`, 'Título', { max: 120 })}${sel(`promotions.${i}.status`, 'Estado', STATUS)}</div>
          <div class="ta-grid3">${sel(`promotions.${i}.category`, 'Categoría', T.categories.map(c => [c.id, c.name]))}${sel(`promotions.${i}.coverage_type`, 'Cobertura', COV)}${fld(`promotions.${i}.price`, 'Precio', { type: 'moneynull' })}</div>
          ${fld(`promotions.${i}.description`, 'Descripción', { area: true, max: 800 })}
          <div class="ta-grid2"><label class="field"><span class="field__label">Inicia</span><input type="date" data-k="promotions.${i}.start" value="${E(p.start)}"></label>
            <label class="field"><span class="field__label">Termina</span><input type="date" data-k="promotions.${i}.end" value="${E(p.end)}"></label></div>
          ${tools('promotions', i)}`)).join('') || '<li class="empty">No hay promociones.</li>'}</ol>${addBtn('promotions', 'Nueva promoción')}`);

    if (tab === 'viaticos') return card('Viáticos y cobertura nacional', `<p class="ta-sub">Fuera de la zona local, el cliente elige: A) el estudio cotiza los viáticos (tú capturas los montos en cada cotización) o B) los clientes los proporcionan. El sitio nunca inventa montos.</p>
        ${fld('travel.local_area', 'Zona sin viáticos', { max: 120 })}${fld('travel.intro', 'Texto para eventos foráneos', { area: true, rows: 2, max: 500 })}
        <div class="ta-grid2">${fld('travel.studio_text', 'Opción A · lo cotiza el estudio', { area: true, rows: 3, max: 400 })}${fld('travel.client_text', 'Opción B · lo proporcionan los clientes', { area: true, rows: 3, max: 400 })}</div>
        <span class="field__label">Conceptos</span><div class="ta-grid3">${T.travel.concepts.map((c, i) => fld(`travel.concepts.${i}.name`, `Concepto ${i + 1}`, { max: 40 })).join('')}</div>`);

    if (tab === 'faq') return card('Preguntas frecuentes', `<p class="ta-sub">Se muestran como acordeón; las cinco primeras también aparecen en «¿Por qué nuestro trabajo cuesta lo que cuesta?».</p>
        <ol class="ta-list" data-sortable="faqs">${T.faqs.map((f, i) => itemCard('faqs', i, `<div class="ta-grid2">${fld(`faqs.${i}.q`, 'Pregunta', { max: 160 })}${sel(`faqs.${i}.status`, 'Estado', STATUS)}</div>${fld(`faqs.${i}.a`, 'Respuesta', { area: true, rows: 5, max: 2000 })}${tools('faqs', i, { dup: false })}`)).join('')}</ol>${addBtn('faqs', 'Nueva pregunta')}`);

    if (tab === 'medios') {
      const list = (T.media || []).map((m, i) => [m, i]).filter(([m]) => (!mstate.tag || m.tags.includes(mstate.tag)) && (!mstate.q || (m.title + ' ' + m.src).toLowerCase().includes(mstate.q.toLowerCase())));
      return card('Biblioteca de medios', `<p class="ta-sub">Fotografías propias del estudio para las portadas de paquetes, categorías y promociones. Etiquétalas para encontrarlas rápido. Las fotos de las galerías del sitio también aparecen al elegir una portada.</p>
        <div class="ta-media__bar"><button class="btn btn--accent" type="button" data-media="upload">${C.icon.plus} Subir foto</button><button class="btn" type="button" data-media="drive">${C.LIB} Agregar de la biblioteca de Drive</button>
          <input class="input" type="search" data-media-q placeholder="Buscar por nombre" value="${E(mstate.q)}" aria-label="Buscar en la biblioteca de medios"></div>
        <div class="ta-filter">${[['', 'Todas'], ...TAGS.map(t => [t, t])].map(([k, t]) => `<button type="button" class="ta-pill${mstate.tag === k ? ' is-on' : ''}" data-mtag="${E(k)}">${E(t)}</button>`).join('')}</div>
        <ul class="ta-media">${list.map(([m, i]) => `<li class="ta-media__it"><div class="ta-media__ph" style="background-image:url('${E(C.siteUrl(m.src))}')"></div>
          ${fld(`media.${i}.title`, 'Nombre', { max: 120 })}
          <div class="ta-media__tags">${TAGS.map(t => `<label class="ta-tag${m.tags.includes(t) ? ' is-on' : ''}"><input type="checkbox" data-mt="${i}" value="${E(t)}"${m.tags.includes(t) ? ' checked' : ''}>${E(t)}</label>`).join('')}</div>
          <button class="btn btn--sm btn--ghost" type="button" data-media="del" data-i="${i}">${C.icon.trash} Quitar de la biblioteca</button></li>`).join('') || '<li class="muted">No hay fotos con este filtro.</li>'}</ul>`);
    }
    if (tab === 'condiciones') return card('Condiciones de contratación', `<ol class="ta-list" data-sortable="terms">${T.terms.map((x, i) => itemCard('terms', i, `${fld(`terms.${i}.title`, 'Título', { max: 60 })}${fld(`terms.${i}.text`, 'Texto', { area: true, rows: 4, max: 900 })}${tools('terms', i, { dup: false })}`)).join('')}</ol>${addBtn('terms', 'Nueva condición')}`);
    return '';
  }

  /* ---------------------------------------------------------------- pintar */
  const saveMsg = () => dirty() ? 'Tienes cambios sin guardar' : (W.updated_at ? 'Todo guardado · ' + new Date(W.updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Catálogo inicial (aún sin guardar)');
  function paint() {
    const y = scrollY;
    root.innerHTML = `<div class="vhead"><div class="vhead__title"><h1>Cotizador de precios y paquetes</h1><p class="vhead__sub">Catálogo, tarifas y cotizaciones de <a href="../cotizador/index.html" target="_blank" rel="noopener">tu página del cotizador</a>. Al guardar se publica en el sitio.</p></div>
        <div class="actions"><a class="btn" href="../cotizador/index.html" target="_blank" rel="noopener">${C.icon.eye} Ver cotizador</a></div></div>
      <nav class="ta-tabs" aria-label="Partes del cotizador">${TABS.map(([k, t]) => `<a href="#/tarifario/${k}" class="${k === tab ? 'is-on' : ''}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
      ${warnings.length && tab !== 'cotizaciones' ? `<div class="notice notice--warn ta-warnings"><strong>Revisado al guardar:</strong><ul>${warnings.map(w => `<li>${E(w)}</li>`).join('')}</ul></div>` : ''}
      <div class="ta-body">${tab === 'cotizaciones' ? '<div id="ta-quotes"><p class="muted">Cargando cotizaciones…</p></div>' : tab === 'enlaces' ? '<section class="card ta-card"><h2>Cotizaciones personalizadas · links para clientes</h2><div id="ta-links"><p class="muted">Cargando…</p></div></section>' : viewTab()}</div>
      ${tab === 'cotizaciones' || tab === 'enlaces' ? '' : `<div class="ta-save${dirty() ? ' is-dirty' : ''}" id="ta-save"><span class="ta-save__msg">${saveMsg()}</span>
        <button class="btn btn--ghost" type="button" data-ta="discard"${dirty() ? '' : ' hidden'}>Descartar</button>
        <button class="btn btn--primary" type="button" data-ta="save"${dirty() || !W.updated_at ? '' : ' disabled'}>${saving ? 'Guardando…' : 'Guardar y publicar'}</button></div>`}`;
    scrollTo(0, y);
    if (tab === 'cotizaciones') Q.load();
    if (tab === 'enlaces') LK.load();
  }
  function refreshSave() {
    const bar = $('#ta-save'); if (!bar) return;
    const d = dirty();
    bar.classList.toggle('is-dirty', d);
    $('.ta-save__msg', bar).textContent = saveMsg();
    $('[data-ta=discard]', bar).hidden = !d;
    const s = $('[data-ta=save]', bar); s.disabled = saving || !(d || !W.updated_at); s.textContent = saving ? 'Guardando…' : 'Guardar y publicar';
  }

  /* ---------------------------------------------------------------- fotos */
  async function optimize(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Elige una foto JPG, PNG o WebP.');
    const bmp = await createImageBitmap(file);
    for (const [max, q] of [[2000, .86], [1700, .8], [1400, .74]]) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      let blob = await new Promise(ok => cv.toBlob(ok, 'image/webp', q));
      if (!blob || blob.type !== 'image/webp') blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));
      if (blob && blob.size <= 1300 * 1024) return blob;
    }
    throw new Error('La foto es demasiado grande. Prueba con otra.');
  }
  const pickFile = () => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp'; i.onchange = () => ok(i.files[0] || null); i.click(); });
  async function imageAction(box, act, btn) {
    const path = box.dataset.img;
    if (act === 'clear') { set(path, ''); paint(); return; }
    let url = '';
    if (act === 'lib') url = await mediaPicker();
    if (act === 'upload') {
      const f = await pickFile(); if (!f) return;
      btn.disabled = true; btn.textContent = 'Subiendo…';
      try { url = await C.upload(await optimize(f)); } catch (e) { btn.disabled = false; return C.fail(e); }
    }
    if (!url) return;
    set(path, url); paint();
    C.toast('Foto lista. Recuerda «Guardar y publicar».', 'ok');
  }

  /* ---------------------------------------------------------------- biblioteca de medios */
  let galleryCache = null;
  async function galleryPhotos() {
    if (galleryCache) return galleryCache;
    const out = [];
    try {
      const site = await C.api('GET', 'public/site');
      for (const c of site.categories || []) for (const sec of c.sections || []) for (const g of sec.galleries || []) {
        try {
          const r = await C.api('GET', 'public/gallery?id=' + encodeURIComponent(g.id));
          const photos = r.photos || r.gallery?.photos || [];
          photos.forEach((ph, k) => out.push({ src: ph.src_large || ph.src, thumb: ph.thumb || ph.src, title: `${c.name} · ${g.name} ${k + 1}`, tags: CAT_TAGS[c.id] || [] }));
        } catch { /* galería sin acceso: se omite */ }
      }
    } catch { /* sin conexión: solo la biblioteca de medios */ }
    return (galleryCache = out);
  }
  function mediaPicker() {
    const st = { tag: '', q: '', pick: null, gal: [] };
    let d = null;
    const all = () => [...(W.media || []).map(m => ({ src: m.src, thumb: C.siteUrl(m.src), title: m.title, tags: m.tags, own: true })), ...st.gal];
    const draw = () => {
      const items = all().filter(m => (!st.tag || m.tags.includes(st.tag)) && (!st.q || m.title.toLowerCase().includes(st.q.toLowerCase())));
      $('[data-mp-grid]', d).innerHTML = items.map((m, k) => `<li><button type="button" class="lp__ph${st.pick === m.src ? ' is-on' : ''}" data-mp="${E(m.src)}" title="${E(m.title)}"><img src="${E(m.thumb)}" alt="${E(m.title)}" loading="lazy" referrerpolicy="no-referrer"></button></li>`).join('') || '<li class="lp__empty">No hay fotos con este filtro.</li>';
      const sel = all().find(m => m.src === st.pick);
      $('[data-mp-pv]', d).innerHTML = sel ? `<img src="${E(sel.own ? C.siteUrl(sel.src) : sel.src)}" alt="" referrerpolicy="no-referrer"><p><strong>${E(sel.title)}</strong><br><small>${E(sel.tags.join(' · ') || 'Sin etiquetas')}</small></p>` : '<p class="muted">Toca una foto para verla en grande.</p>';
    };
    return C.openDialog({
      title: 'Elegir foto de la biblioteca de medios', submit: 'Usar esta foto', wide: true,
      body: `<div class="lp"><div class="lib-filters"><select class="input" data-mp-tag aria-label="Etiqueta"><option value="">Todas las etiquetas</option>${TAGS.map(t => `<option>${E(t)}</option>`).join('')}</select>
          <input class="input" data-mp-q type="search" placeholder="Buscar" aria-label="Buscar foto"></div>
        <div class="ta-mp"><ul class="lp__grid" data-mp-grid><li class="lp__empty">Cargando fotos…</li></ul><div class="ta-mp__pv" data-mp-pv></div></div>
        <p class="muted" style="margin-top:10px">Incluye la biblioteca de medios y las fotos publicadas en tus galerías. <button type="button" class="btn btn--sm" data-mp-drive>${C.LIB} Fotos sueltas de Drive</button></p></div>`,
      onOpen: dlg => {
        d = dlg; draw();
        galleryPhotos().then(g => { st.gal = g; if (d.open) draw(); });
        $('[data-mp-tag]', d).onchange = e => { st.tag = e.target.value; draw(); };
        $('[data-mp-q]', d).oninput = e => { st.q = e.target.value.trim(); draw(); };
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-mp]'); if (b) { st.pick = b.dataset.mp; draw(); return; }
          if (e.target.closest('[data-mp-drive]')) { const u = await C.pickPhoto(); if (u) { st.gal.unshift({ src: u, thumb: u, title: 'Foto de Drive', tags: [] }); st.pick = u; draw(); } }
        });
      },
      onSubmit: () => { if (!st.pick) throw new Error('Toca una foto para elegirla.'); return st.pick; }
    });
  }
  async function mediaAction(act, i, btn) {
    if (!W.media) W.media = [];
    if (act === 'del') { W.media.splice(i, 1); return paint(); }
    let url = '';
    if (act === 'drive') url = await C.pickPhoto();
    if (act === 'upload') {
      const f = await pickFile(); if (!f) return;
      btn.disabled = true; btn.textContent = 'Subiendo…';
      try { url = await C.upload(await optimize(f)); } catch (e) { btn.disabled = false; return C.fail(e); }
    }
    if (!url) return;
    W.media.unshift({ id: uid('medio'), src: url, title: 'Nueva foto', tags: mstate.tag ? [mstate.tag] : [] });
    paint(); C.toast('Foto agregada. Ponle nombre y etiquetas, y recuerda «Guardar y publicar».', 'ok');
  }

  /* ---------------------------------------------------------------- crear, duplicar, eliminar, ordenar */
  const NEW = {
    categories: () => ({ id: uid('categoria'), name: 'Nueva categoría', status: 'draft', image: '', tagline: '', description: '', hours: { min: 2, max: 10, default: 4 }, rates: { photo: Array(24).fill(null), video: Array(24).fill(null), combo: Array(24).fill(null) }, base: { photo: { hours: null, price: null }, video: { hours: null, price: null }, combo: { hours: null, price: null } }, extra_hour: { photo: null, video: null, combo: null }, cameras: { photo: { price: null, max: 2, operator_included: true, operator_service: '' }, video: { price: null, max: 2, operator_included: true, operator_service: '' } }, focus: [] }),
    services: () => ({ id: uid('servicio'), group: tab === 'entregas' ? 'entregas' : (filt.svc || 'adicionales'), name: 'Nuevo servicio', categories: ['*'], pricing: { type: 'fixed', price: null, unit_label: '', block_size: 1, first_price: null }, description: '', details: '', image: '', qty: { min: 0, max: 1, step: 1 }, status: 'draft', note: '' }),
    packages: () => ({ id: uid('paquete'), category: filt.pkg || W.categories[0].id, tier: W.tiers[0].id, name: 'Nuevo paquete', status: 'draft', featured: false, tagline: '', description: '', image: '', gallery: [], price: null, promo_price: null, coverage: { type: 'photo', hours: null, photo_cams: 1, video_cams: 0, label: '' }, items: [], text_items: [], conditions: '' }),
    promotions: () => ({ id: uid('promo'), category: W.categories[0].id, status: 'draft', title: 'Nueva promoción', description: '', image: '', price: null, coverage_type: 'photo', start: '', end: '' }),
    faqs: () => ({ id: uid('pregunta'), status: 'published', q: 'Nueva pregunta', a: '' }),
    terms: () => ({ title: 'Nueva condición', text: '' }),
    item: () => ({ service: '', qty: 1, mode: 'mandatory', credit: null, alternatives: [] })
  };
  async function listAction(act, list, i) {
    const arr = get(list), isItems = /\.items$/.test(list);
    if (act === 'add') {
      arr.push(isItems ? NEW.item() : NEW[list]());
      if (!isItems) { open.clear(); open.add(list + ':' + (arr.length - 1)); }
      paint();
      if (!isItems) { const last = $$(`[data-sortable="${list}"] > li`, root).pop(); last && last.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
    if (act === 'dup') {
      const c = clone(arr[i]); if (c.id) c.id = uid(c.name || c.title || list); if (c.name) c.name += ' (copia)'; if (c.title) c.title += ' (copia)'; if (c.status) c.status = 'draft';
      arr.splice(i + 1, 0, c); open.clear(); open.add(list + ':' + (i + 1));
    }
    if (act === 'del') {
      const x = arr[i];
      if (!isItems) {
        const name = x.name || x.title || x.q || 'este elemento';
        let extra = '';
        if (list === 'categories') { const n = W.packages.filter(p => p.category === x.id).length; if (W.categories.length < 2) return C.toast('Debe quedar al menos una categoría.', 'err'); if (n) extra = ` También se eliminarán sus ${n} paquete(s).`; }
        if (list === 'services') { const n = W.packages.filter(p => p.items.some(it => it.service === x.id)).length; if (n) extra = ` Está incluido en ${n} paquete(s): se quitará de ellos.`; }
        if (!await C.askConfirm({ title: 'Eliminar', text: `¿Eliminar «${C.esc(name)}»?${extra} Se quitará del sitio al guardar. Para ocultarlo sin borrarlo, cambia su estado a «Desactivado».`, submit: 'Eliminar' })) return;
        if (list === 'categories') { W.packages = W.packages.filter(p => p.category !== x.id); W.promotions = W.promotions.filter(p => p.category !== x.id); W.services.forEach(s => { s.categories = s.categories.filter(c => c !== x.id); if (!s.categories.length) s.categories = ['*']; }); }
        if (list === 'services') W.packages.forEach(p => { p.items = p.items.filter(it => it.service !== x.id); p.items.forEach(it => { it.alternatives = it.alternatives.filter(a => a !== x.id); }); });
      }
      arr.splice(i, 1); open.clear();
    }
    paint();
  }
  /* Arrastrar ⠿ para ordenar. Con filtros solo se reordenan los elementos visibles entre sí. */
  function startSort(e, grip) {
    const li = grip.closest('[data-idx]'), ol = li?.parentElement;
    if (!ol?.dataset.sortable) return;
    e.preventDefault();
    const items = () => [...ol.children].filter(n => n.dataset.idx !== undefined);
    const before = items().map(n => +n.dataset.idx);
    li.classList.add('is-dragging');
    const move = ev => {
      for (const n of items()) { if (n === li) continue; const r = n.getBoundingClientRect(); if (ev.clientY > r.top && ev.clientY < r.bottom) { ol.insertBefore(li, ev.clientY < r.top + r.height / 2 ? n : n.nextSibling); break; } }
      if (ev.clientY < 70) scrollBy(0, -12); else if (ev.clientY > innerHeight - 70) scrollBy(0, 12);
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      li.classList.remove('is-dragging');
      const after = items().map(n => +n.dataset.idx);
      if (after.join() !== before.join()) {
        const arr = get(ol.dataset.sortable), slots = [...before].sort((a, b) => a - b), moved = after.map(k => arr[k]);
        slots.forEach((s, j) => { arr[s] = moved[j]; });
        open.clear();
      }
      paint();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* ---------------------------------------------------------------- eventos */
  function bind() {
    root.addEventListener('input', e => {
      if (e.target.matches && e.target.matches('[data-media-q]')) { mstate.q = e.target.value; clearTimeout(window.__taMq); window.__taMq = setTimeout(() => { paint(); const q = $('[data-media-q]', root); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 300); return; }
      const el = e.target.closest('[data-k]'); if (!el || el.tagName === 'SELECT') return;
      set(el.dataset.k, parse(el));
      const m = el.dataset.k.match(/^(categories|services|packages|promotions|faqs|terms)\.(\d+)\./);
      if (m) { const s = $(`[data-sum="${m[1]}.${m[2]}"]`, root); if (s) s.innerHTML = summary(m[1], W[m[1]][+m[2]]); }
      if (el.type === 'range') { const box = el.closest('.ta-img'), f = box.dataset.focal; const pv = $('.ta-img__pv', box), dot = $('.ta-img__dot', box); pv.style.backgroundPosition = `${get(f + '.pos_x')}% ${get(f + '.pos_y')}%`; if (dot) { dot.style.left = get(f + '.pos_x') + '%'; dot.style.top = get(f + '.pos_y') + '%'; } }
      refreshSave();
    });
    root.addEventListener('change', e => {
      if (e.target.dataset && e.target.dataset.mt !== undefined) { const m = W.media[Number(e.target.dataset.mt)], t = e.target.value; m.tags = e.target.checked ? [...new Set([...m.tags, t])] : m.tags.filter(x => x !== t); e.target.closest('.ta-tag').classList.toggle('is-on', e.target.checked); refreshSave(); return; }
      const t = e.target;
      if (t.dataset.cats) {
        const path = t.dataset.cats; let v = get(path).filter(x => x !== '*');
        if (t.value === '*') v = t.checked ? ['*'] : W.categories.map(c => c.id);
        else { v = t.checked ? [...new Set([...v, t.value])] : v.filter(x => x !== t.value); if (!v.length) v = ['*']; }
        set(path, v); paint(); return;
      }
      if (t.dataset.alt) { const it = get(t.dataset.alt); it.alternatives = t.checked ? [...new Set([...it.alternatives, t.value])] : it.alternatives.filter(a => a !== t.value); refreshSave(); return; }
      const el = t.closest('[data-k]'); if (!el) return;
      if (el.tagName === 'SELECT') set(el.dataset.k, el.value);
      if (/^categories\.\d+\.hours\.(min|max|default)$/.test(el.dataset.k)) {
        const h = get(el.dataset.k.replace(/\.(min|max|default)$/, '')); h.min = Math.min(23, Math.max(1, h.min)); h.max = Math.min(24, Math.max(h.min, h.max)); h.default = Math.min(h.max, Math.max(h.min, h.default));
      }
      if (/\.pricing\.type$/.test(el.dataset.k)) { const p = get(el.dataset.k.replace(/\.type$/, '')); if (p.type === 'block' && p.block_size < 2) p.block_size = 100; if (p.type === 'custom') p.price = null; }
      if (/\.items\.\d+\.service$/.test(el.dataset.k)) set(el.dataset.k.replace(/\.service$/, '.alternatives'), []);
      if (el.type === 'checkbox' || el.hasAttribute('data-redraw') || /hours\.(min|max)$|\.(price|promo_price)$/.test(el.dataset.k)) paint(); else refreshSave();
    });
    root.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.key) d.open ? open.add(d.dataset.key) : open.delete(d.dataset.key); }, true);
    root.addEventListener('pointerdown', e => { const g = e.target.closest('.ta-grip'); if (g && e.button === 0) startSort(e, g); });
    root.addEventListener('click', async e => {
      if (e.target.closest('.ta-grip')) { e.preventDefault(); return; }
      const ib = e.target.closest('[data-img-act]'); if (ib) return imageAction(ib.closest('[data-img]'), ib.dataset.imgAct, ib).catch(C.fail);
      const lkb = e.target.closest('[data-lk]'); if (lkb && lkb.tagName === 'BUTTON') return LK.act(lkb.dataset.lk, lkb.dataset.id, lkb).catch(C.fail);
      const mb = e.target.closest('[data-media]'); if (mb) return mediaAction(mb.dataset.media, Number(mb.dataset.i), mb).catch(C.fail);
      const tb = e.target.closest('[data-mtag]'); if (tb) { mstate.tag = tb.dataset.mtag; return paint(); }
      const lb = e.target.closest('[data-list-act]'); if (lb) { e.preventDefault(); return listAction(lb.dataset.listAct, lb.dataset.list, Number(lb.dataset.i)); }
      const fb = e.target.closest('[data-filter]'); if (fb) { filt[fb.dataset.filter] = fb.dataset.v; open.clear(); return paint(); }
      const a = e.target.closest('[data-ta]')?.dataset.ta;
      if (a === 'save') return save();
      if (a === 'discard') { if (await C.askConfirm({ title: 'Descartar cambios', text: '¿Volver a la última versión guardada?', submit: 'Descartar' })) { W = JSON.parse(base); paint(); } }
      Q.click(e);
    });
  }

  async function save() {
    if (saving) return;
    W.packages.forEach(p => { p.items = p.items.filter(it => it.service); });
    saving = true; refreshSave();
    try {
      const r = await C.api('PUT', 'admin/cotizador', { cotizador: W });
      W = r.cotizador; base = JSON.stringify(W); warnings = r.warnings || [];
      C.toast(warnings.length ? 'Guardado. Revisa los avisos: algunos elementos quedaron como borrador.' : 'Cotizador guardado y publicado. En menos de un minuto se ve en el sitio.', warnings.length ? '' : 'ok');
    } catch (e) { C.fail(e); }
    finally { saving = false; paint(); }
  }

  /* ================================================================ cotizaciones de clientes */
  /* ---------------------------------------------------------------- cotizaciones personalizadas (links para clientes) */
  const LST = [['activo', 'Activo'], ['desactivado', 'Desactivado (solo lectura)'], ['revocado', 'Revocado']];
  const linkUrl = t => new URL('../mi-cotizacion/#' + t, location.href).href;
  const LK = {
    rows: [], busy: false,
    async load() {
      const box = $('#ta-links'); if (!box) return;
      try { const r = await C.api('GET', 'admin/enlaces'); LK.rows = r.links; LK.draw(); }
      catch (e) { box.innerHTML = `<div class="notice notice--err">${E(e.message)}</div>`; }
    },
    draw() {
      const box = $('#ta-links'); if (!box) return;
      const catName = id => (W.categories.find(c => c.id === id) || {}).name || id;
      const pkgName = id => (W.packages.find(p => p.id === id) || {}).name || id;
      const when = t => t ? new Date(t).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
      box.innerHTML = `<div class="ta-media__bar"><button class="btn btn--accent" type="button" data-lk="new">${C.icon.plus} Nueva cotización personalizada</button>
          <span class="muted">Genera un link único para cada cliente. El cliente solo modifica lo que tú permitas y el total se calcula en el servidor.</span></div>
        ${LK.rows.length ? `<div class="ta-tablewrap"><table class="ta-table"><thead><tr><th>Cliente</th><th>Categoría</th><th>Punto de partida</th><th>Total</th><th>Último cambio del cliente</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
          ${LK.rows.map(r => `<tr><td><strong>${E(r.client.name)}</strong><br><small>${E(r.client.phone)}${r.client.event_date ? ' · ' + E(r.client.event_date) : ''}</small></td>
            <td>${E(catName(r.category))}</td><td>${r.base.mode === 'package' ? E(pkgName(r.base.package)) : 'Desde cero'}<br><small>${r.selected} servicio${r.selected === 1 ? '' : 's'} agregados · ${r.changes} cambio${r.changes === 1 ? '' : 's'} del cliente</small></td>
            <td><strong>${money(r.total)}</strong></td><td>${when(r.client_updated_at)}<br><small>Actualizada ${when(r.updated_at)}</small></td>
            <td><span class="badge ta-st ta-st--${r.status === 'activo' ? 'published' : r.status === 'revocado' ? 'off' : 'draft'}">${E(label(LST, r.status))}</span></td>
            <td class="ta-acts">
              <button class="btn btn--sm" type="button" data-lk="view" data-id="${E(r.id)}">${C.icon.eye} Ver y editar</button>
              ${r.status !== 'revocado' ? `<button class="btn btn--sm" type="button" data-lk="copy" data-id="${E(r.id)}">Copiar link</button>
              <a class="btn btn--sm" href="https://wa.me/${E(String(r.client.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '52$1'))}?text=${encodeURIComponent(`Hola ${r.client.name.split(' ')[0]}, te compartimos tu cotización personalizada de Jorge Arreola Fotografía. Puedes ajustarla aquí y se guarda sola: ${linkUrl(r.token)}`)}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
              <button class="btn btn--sm" type="button" data-lk="${r.status === 'activo' ? 'off' : 'on'}" data-id="${E(r.id)}">${r.status === 'activo' ? 'Desactivar' : 'Activar'}</button>
              <button class="btn btn--sm btn--ghost" type="button" data-lk="revoke" data-id="${E(r.id)}">Revocar link</button>` : ''}
              <button class="btn btn--sm" type="button" data-lk="dup" data-id="${E(r.id)}">Duplicar</button>
              <button class="btn btn--sm btn--ghost" type="button" data-lk="del" data-id="${E(r.id)}">${C.icon.trash} Eliminar</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Todavía no hay cotizaciones personalizadas.</p>'}`;
    },
    form(L = null) {
      const cats = W.categories.filter(c => c.status === 'published');
      const cat = L ? L.category : (cats[0] || {}).id, cl = L ? L.client : {};
      const pk = L ? L.base : { mode: 'package', package: '' }, al = L ? L.allowed : { services: [], hours: true }, pr = L ? L.prices : { services: {}, extra_hour: {}, package: null };
      const svcs = W.services.filter(s => s.status === 'published' && (s.categories.includes('*') || s.categories.includes(cat)) && s.addable !== false);
      const pkgs = W.packages.filter(p => p.status === 'published' && p.category === cat);
      const priceOf = s => s.pricing.type === 'block' && s.pricing.first_price !== null ? s.pricing.first_price : s.pricing.price;
      return `<div class="lk-form">
        <fieldset class="lk-fs"><legend>Cliente y evento</legend><div class="ta-grid2">
          <label class="field"><span class="field__label">Nombre</span><input name="name" value="${E(cl.name || '')}" maxlength="80" required></label>
          <label class="field"><span class="field__label">Teléfono (WhatsApp)</span><input name="phone" value="${E(cl.phone || '')}" inputmode="tel" maxlength="16" required></label>
          <label class="field"><span class="field__label">Correo (opcional)</span><input name="email" type="email" value="${E(cl.email || '')}" maxlength="120"></label>
          <label class="field"><span class="field__label">Fecha del evento</span><input name="event_date" type="date" value="${E(cl.event_date || '')}"></label>
          <label class="field"><span class="field__label">Lugar</span><input name="place" value="${E(cl.place || '')}" maxlength="160"></label>
          <label class="field"><span class="field__label">Tipo de evento</span><select name="category"${L ? ' disabled' : ''} data-lk-cat>${cats.map(c => `<option value="${E(c.id)}"${c.id === cat ? ' selected' : ''}>${E(c.name)}</option>`).join('')}</select></label></div></fieldset>
        <fieldset class="lk-fs"><legend>Punto de partida</legend>
          <label class="field"><select name="base"${L ? ' disabled' : ''}><option value="">Construido desde cero</option>${pkgs.map(p => `<option value="${E(p.id)}"${pk.mode === 'package' && pk.package === p.id ? ' selected' : ''}>${E(p.name)} · ${money(p.price)}</option>`).join('')}</select></label>
          <div class="ta-grid2"><label class="field"><span class="field__label">Precio especial del paquete (opcional)</span><input name="pkg_price" inputmode="numeric" value="${pr.package ?? ''}" placeholder="Precio de catálogo"></label>
          <label class="field"><span class="field__label">Precio especial de hora adicional (opcional)</span><input name="xh" inputmode="numeric" value="${pr.extra_hour?.photo ?? pr.extra_hour?.combo ?? ''}" placeholder="Tarifa de catálogo"></label></div>
          <label class="check"><input type="checkbox" name="hours"${al.hours ? ' checked' : ''}> El cliente puede cambiar las horas</label></fieldset>
        <fieldset class="lk-fs"><legend>Servicios que el cliente puede modificar</legend><p class="muted">Marca lo que podrá agregar o ajustar. Si escribes un precio, ese será su precio en esta cotización (el cliente no puede cambiarlo).</p>
          <ul class="lk-svcs">${svcs.map(s => `<li><label class="check"><input type="checkbox" name="svc" value="${E(s.id)}"${al.services.includes(s.id) ? ' checked' : ''}> <span>${E(s.name)}<small> · catálogo ${money(priceOf(s))}</small></span></label>
            <input class="lk-price" name="p_${E(s.id)}" inputmode="numeric" value="${pr.services?.[s.id] ?? ''}" placeholder="Precio especial" aria-label="Precio especial de ${E(s.name)}"></li>`).join('')}</ul></fieldset>
        <fieldset class="lk-fs"><legend>Condiciones para este cliente</legend><textarea name="conditions" rows="3" maxlength="2000">${E(L ? L.conditions : '')}</textarea></fieldset></div>`;
    },
    read(f, L) {
      const n = v => { const s = String(v || '').replace(/[^\d]/g, ''); return s === '' ? null : Number(s); };
      const services = [...f.querySelectorAll('[name=svc]:checked')].map(i => i.value), prices = { services: {}, extra_hour: {}, package: n(f.pkg_price.value) };
      for (const i of f.querySelectorAll('.lk-price')) { const v = n(i.value); if (v !== null) prices.services[i.name.slice(2)] = v; }
      const xh = n(f.xh.value); if (xh !== null) prices.extra_hour = { photo: xh, video: xh, combo: xh };
      const client = { name: f.elements.namedItem('name').value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), event_date: f.event_date.value, place: f.place.value.trim() };
      if (client.name.length < 2) throw new Error('Escribe el nombre del cliente.');
      if (client.phone.replace(/\D/g, '').length < 10) throw new Error('Escribe un teléfono de 10 dígitos.');
      const body = { client, allowed: { services, hours: f.hours.checked, travel: true }, prices, conditions: f.conditions.value };
      if (!L) { body.category = f.category.value; body.base = f.base.value ? { mode: 'package', package: f.base.value } : { mode: 'custom' }; }
      return body;
    },
    async create() {
      if (dirty()) C.toast('Tienes cambios del catálogo sin guardar: la cotización usa los precios ya publicados.', 'warn');
      const r = await C.openDialog({
        title: 'Nueva cotización personalizada', submit: 'Crear y generar link', wide: true, body: LK.form(),
        onOpen: d => {
          const wire = () => { d.querySelector('[data-lk-cat]').onchange = e => {
            const f = d.querySelector('form'), client = { name: f.elements.namedItem('name').value, phone: f.phone.value, email: f.email.value, event_date: f.event_date.value, place: f.place.value };
            d.querySelector('.lk-form').outerHTML = LK.form({ category: e.target.value, client, base: { mode: 'package', package: '' }, allowed: { services: [], hours: true }, prices: {}, conditions: f.conditions.value }).replace(/ disabled/g, '');
            wire();
          }; };
          wire();
        },
        onSubmit: f => C.api('POST', 'admin/enlaces', LK.read(f))
      });
      if (!r) return;
      await LK.load(); LK.share(r.link);
    },
    share(L) {
      const url = linkUrl(L.token);
      C.openDialog({ title: 'Link listo', submit: '', cancel: 'Cerrar', body: `<p>Comparte este link con <strong>${E(L.client.name)}</strong>. Cada cambio que haga se guarda y lo verás en esta lista.</p>
        <label class="field"><span class="field__label">Link de la cotización</span><input readonly value="${E(url)}" onfocus="this.select()"></label>
        <p style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn--primary" type="button" data-copy="${E(url)}">Copiar link</button>
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/${E(String(L.client.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '52$1'))}?text=${encodeURIComponent(`Hola ${L.client.name.split(' ')[0]}, te compartimos tu cotización personalizada de Jorge Arreola Fotografía. Puedes ajustarla aquí y se guarda sola: ${url}`)}">Enviar por WhatsApp</a>
        <a class="btn" target="_blank" rel="noopener" href="${E(url)}">Abrir como cliente</a></p>`,
        onOpen: d => d.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) navigator.clipboard.writeText(b.dataset.copy).then(() => C.toast('Link copiado.', 'ok')); }) });
    },
    async view(id) {
      const { link: L } = await C.api('GET', 'admin/enlaces/' + id);
      const when = t => new Date(t).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
      const r = L.result;
      const extra = `<div class="lk-view"><h3>Selección actual · ${money(r.total)}</h3>
          <ul class="lk-lines">${r.lines.map(l => `<li><span>${E(l.label)}</span><b>${E(l.amount === null || l.amount === undefined ? 'Por confirmar' : money(l.amount))}</b></li>`).join('')}</ul>
          ${r.included.length ? `<p class="muted">Incluye: ${r.included.map(i => E(i.label)).join(' · ')}</p>` : ''}
          <h3>Historial de cambios</h3><ol class="lk-hist">${[...L.history].reverse().map(h => `<li><strong>${h.actor === 'cliente' ? 'Cliente' : 'Estudio'}</strong> · ${when(h.at)} · ${money(h.total)}<br><small>${(h.changes || []).map(E).join(' · ')}</small></li>`).join('')}</ol></div>`;
      const res = await C.openDialog({ title: `Cotización de ${L.client.name}`, submit: L.status === 'revocado' ? '' : 'Guardar cambios', cancel: 'Cerrar', wide: true,
        body: (L.status === 'revocado' ? '<div class="notice notice--warn">Este link está revocado. Duplica la cotización para generar uno nuevo.</div>' : '') + extra + (L.status === 'revocado' ? '' : LK.form(L)),
        onSubmit: f => C.api('PUT', 'admin/enlaces/' + id, LK.read(f, L)) });
      if (res) { C.toast('Cotización actualizada.', 'ok'); LK.load(); }
    },
    async act(a, id, btn) {
      const row = LK.rows.find(r => r.id === id);
      if (a === 'new') return LK.create();
      if (a === 'view') return LK.view(id);
      if (a === 'copy') { await navigator.clipboard.writeText(linkUrl(row.token)); return C.toast('Link copiado.', 'ok'); }
      if (a === 'off' || a === 'on') { await C.api('PUT', 'admin/enlaces/' + id, { status: a === 'on' ? 'activo' : 'desactivado' }); C.toast(a === 'on' ? 'El cliente puede volver a modificarla.' : 'El cliente ya no puede modificarla (sí puede verla).', 'ok'); return LK.load(); }
      if (a === 'revoke') { if (!await C.askConfirm({ title: 'Revocar link', text: `El link de ${E(row.client.name)} dejará de funcionar de inmediato. La cotización y su historial se conservan.`, submit: 'Revocar' })) return; await C.api('POST', `admin/enlaces/${id}/revocar`); C.toast('Link revocado.', 'ok'); return LK.load(); }
      if (a === 'dup') { const r = await C.api('POST', `admin/enlaces/${id}/duplicar`); await LK.load(); return LK.share(r.link); }
      if (a === 'del') { if (!await C.askConfirm({ title: 'Eliminar cotización', text: `Se eliminará la cotización de ${E(row.client.name)} con su historial, y su link dejará de funcionar. No se puede deshacer.`, submit: 'Eliminar' })) return; await C.api('DELETE', 'admin/enlaces/' + id); return LK.load(); }
    }
  };

  const Q = {
    f: { q: '', status: '', category: '', from: '', to: '' }, list: [], cur: null,
    async load() {
      const box = $('#ta-quotes'); if (!box) return;
      const qs = new URLSearchParams(Object.entries(this.f).filter(([, v]) => v)).toString();
      try { const r = await C.api('GET', 'admin/cotizaciones' + (qs ? '?' + qs : '')); this.list = r.quotes; }
      catch (e) { box.innerHTML = `<div class="notice notice--err">${E(e.message)}</div>`; return; }
      this.cur ? this.detail(this.cur.id) : this.paintList();
    },
    paintList() {
      const box = $('#ta-quotes'); if (!box) return;
      const f = this.f;
      box.innerHTML = card('Cotizaciones recibidas', `<form class="ta-qfilter" data-qfilter>
          <label class="field"><span class="field__label">Buscar</span><input name="q" value="${E(f.q)}" placeholder="Nombre, teléfono o folio" maxlength="80"></label>
          <label class="field"><span class="field__label">Estado</span><select name="status"><option value="">Todos</option>${QST.map(([k, t]) => `<option value="${k}"${f.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label class="field"><span class="field__label">Categoría</span><select name="category"><option value="">Todas</option>${W.categories.map(c => `<option value="${E(c.id)}"${f.category === c.id ? ' selected' : ''}>${E(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span class="field__label">Desde</span><input type="date" name="from" value="${E(f.from)}"></label>
          <label class="field"><span class="field__label">Hasta</span><input type="date" name="to" value="${E(f.to)}"></label>
          <button class="btn btn--primary" type="submit">Buscar</button></form>
        ${this.list.length ? `<div class="ta-qtable"><table><thead><tr><th>Folio</th><th>Recibida</th><th>Cliente</th><th>Categoría</th><th>Evento</th><th class="num">Total</th><th>Estado</th></tr></thead><tbody>
          ${this.list.map(q => `<tr data-quote="${E(q.id)}" tabindex="0"><td><b>${E(q.folio)}</b></td><td>${new Date(q.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: '2-digit' })}</td>
            <td>${E(q.customer_name)}<small>${E(q.customer_phone)}</small></td><td>${E(catName(q.category))}</td><td>${q.event_date ? E(JADoc.longDate(q.event_date)) : '—'}</td><td class="num">${q.total ? money(q.total) : 'Por confirmar'}</td><td><span class="ta-qs ta-qs--${E(q.status)}">${E(label(QST, q.status))}</span></td></tr>`).join('')}</tbody></table></div>`
          : '<p class="muted">No hay cotizaciones con esos filtros.</p>'}`, { sub: 'Lo que los clientes generan en el sitio. Cada cotización guarda los precios del momento: si cambias tarifas, las cotizaciones anteriores no cambian.' });
    },
    doc(q) {
      const cat = (q.snapshot.categories || []).find(c => c.id === q.selection.category);
      return { folio: q.folio, created_at: q.created_at, valid_until: q.valid_until, customer: q.customer, result: q.result, category: cat ? cat.name : q.selection.category, studio: q.snapshot.studio, commercial: q.snapshot.commercial, focus: q.selection.focus || '', logo: { black: 'assets/img/logo-negro.png', white: 'assets/img/logo-blanco.png' } };
    },
    async detail(id) {
      const box = $('#ta-quotes'); if (!box) return;
      let q;
      try { q = (await C.api('GET', 'admin/cotizaciones/' + id)).quote; } catch (e) { return C.fail(e); }
      this.cur = q;
      const r = q.result, c = q.customer, a = q.admin || {}, tr = q.selection.travel || {}, concepts = q.snapshot.travel?.concepts || [];
      const status = q.expired ? 'vencida' : q.status;
      box.innerHTML = `<button class="btn btn--ghost ta-back" type="button" data-q-act="back">← Todas las cotizaciones</button>
        <section class="card ta-card ta-qd"><div class="ta-qd__head"><div><p class="ta-sub">Folio</p><h2>${E(q.folio)}</h2><p class="ta-sub">Recibida el ${E(JADoc.longDate(q.created_at))} · vigente hasta el ${E(JADoc.longDate(q.valid_until))}${q.expired ? ' · <b>vencida</b>' : ''}</p></div>
          <label class="field"><span class="field__label">Estado</span><select data-q-status>${QST.map(([k, t]) => `<option value="${k}"${status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
          <div class="ta-qd__acts"><button class="btn btn--accent" type="button" data-q-act="wa">WhatsApp al cliente</button><button class="btn" type="button" data-q-act="pdf">PDF</button><button class="btn" type="button" data-q-act="jpg">JPG</button><button class="btn" type="button" data-q-act="copy">Copiar texto</button><button class="btn" type="button" data-q-act="dup">Duplicar</button><button class="btn btn--danger" type="button" data-q-act="del">${C.icon.trash} Eliminar</button></div></section>
        <div class="ta-qd__grid">
          <section class="card ta-card"><h2>Datos del cliente</h2><form data-q-form="customer" class="ta-grid2">
            ${[['name', 'Nombre', 80], ['phone', 'Teléfono', 20], ['email', 'Correo', 120], ['event_date', 'Fecha del evento', 10, 'date'], ['state', 'Estado', 60], ['city', 'Ciudad', 80], ['municipality', 'Municipio', 80], ['venue', 'Lugar', 140]].map(([k, l, m, ty]) => `<label class="field"><span class="field__label">${l}</span><input name="${k}" type="${ty || 'text'}" value="${E(c[k] || '')}" maxlength="${m}"></label>`).join('')}
            <label class="field ta-span2"><span class="field__label">Comentarios</span><textarea name="comments" rows="3" maxlength="1200">${E(c.comments || '')}</textarea></label>
            <div class="ta-span2"><button class="btn btn--primary" type="submit">Guardar datos</button></div></form></section>
          <section class="card ta-card"><h2>Ajustes del estudio</h2><form data-q-form="admin">
            <div class="ta-grid2"><label class="field"><span class="field__label">Ubicación</span><select name="travel_scope"><option value="local"${tr.scope !== 'foraneo' ? ' selected' : ''}>Zona local</option><option value="foraneo"${tr.scope === 'foraneo' ? ' selected' : ''}>Foráneo</option></select></label>
              <label class="field"><span class="field__label">Viáticos</span><select name="travel_mode"><option value="studio"${tr.mode !== 'client' ? ' selected' : ''}>A · Los cotiza el estudio</option><option value="client"${tr.mode === 'client' ? ' selected' : ''}>B · Los proporcionan los clientes</option></select></label></div>
            <div class="ta-grid3">${concepts.map(k => `<label class="field"><span class="field__label">${E(k.name)}</span><span class="ta-money"><span>$</span><input name="ta_${E(k.id)}" inputmode="numeric" value="${a.travel_amounts?.[k.id] ?? ''}" placeholder="Por confirmar"><span>MXN</span></span></label>`).join('')}</div>
            <p class="field__hint">Solo aplican si el evento es foráneo y el estudio cotiza los viáticos. Vacío = «por confirmar».</p>
            <div class="ta-grid2"><label class="field"><span class="field__label">Descuento</span><span class="ta-money"><span>$</span><input name="discount" inputmode="numeric" value="${a.discount || ''}"><span>MXN</span></span></label>
              <label class="field"><span class="field__label">Motivo del descuento</span><input name="discount_label" maxlength="60" value="${E(a.discount_label || '')}"></label></div>
            <label class="field"><span class="field__label">Notas internas</span><textarea name="notes" rows="3" maxlength="2000">${E(a.notes || '')}</textarea></label>
            <button class="btn btn--primary" type="submit">Recalcular y guardar</button></form></section>
        </div>
        <section class="card ta-card"><h2>Desglose · ${E(r.title || '')}</h2>
          ${r.included.length ? `<p class="field__label">Incluido</p><ul class="ta-qinc">${r.included.map(i => `<li>${E(i.label)}${i.unit ? ' · ' + E(i.unit) : ''} <em>Incluido</em></li>`).join('')}</ul>` : ''}
          ${JADoc.sections(r).map(s => `<p class="field__label">${E(s.name)}</p><table class="ta-qlines">${s.lines.map(l => `<tr class="is-${E(l.status)}"><td>${E(l.label)}${l.detail ? `<small>${E(l.detail)}</small>` : ''}</td><td>${E(JADoc.amountText(l))}</td></tr>`).join('')}</table>`).join('')}
          <table class="ta-qlines ta-qtot"><tr><td>Subtotal</td><td>${money(r.subtotal)}</td></tr>${r.discount ? `<tr><td>Descuento${a.discount_label ? ' · ' + E(a.discount_label) : ''}</td><td>−${money(r.discount)}</td></tr>` : ''}<tr class="big"><td>Total</td><td>${r.total || r.complete ? money(r.total) : 'Por confirmar'}</td></tr>
            ${r.total ? `<tr><td>Anticipo (${r.deposit_pct}%)</td><td>${money(r.deposit)}</td></tr><tr><td>Saldo</td><td>${money(r.balance)}</td></tr>` : ''}</table>
          ${r.pending.length ? `<p class="notice notice--warn">Por confirmar: ${E(r.pending.join(', '))}.</p>` : ''}
          <p class="field__hint">Precios guardados con la cotización (motor v${E(q.snapshot.engine || 3)}). Cambiar las tarifas del catálogo no modifica esta cotización.</p></section>
        ${q.history?.length ? `<section class="card ta-card"><h2>Historial</h2><ul class="ta-hist">${q.history.map(h => `<li>${new Date(h.at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · ${E(label(QST, h.status))}${h.from ? ' (copia de ' + E(h.from) + ')' : ''}</li>`).join('')}</ul></section>` : ''}`;
      scrollTo(0, 0);
      $('[data-q-status]', box).addEventListener('change', e => this.put({ status: e.target.value }, 'Estado actualizado.'));
      $$('[data-q-form]', box).forEach(f => f.addEventListener('submit', ev => {
        ev.preventDefault(); const d = Object.fromEntries(new FormData(f));
        if (f.dataset.qForm === 'customer') {
          if (d.name.trim().length < 2) return C.toast('Escribe el nombre del cliente.', 'err');
          return this.put({ customer: d }, 'Datos del cliente guardados.');
        }
        const ta = {}; concepts.forEach(k => { ta[k.id] = d['ta_' + k.id]; });
        this.put({ admin: { travel_amounts: ta, discount: d.discount, discount_label: d.discount_label, notes: d.notes, travel_scope: d.travel_scope, travel_mode: d.travel_mode } }, 'Cotización recalculada.');
      }));
    },
    async put(body, msg) {
      try { await C.api('PUT', 'admin/cotizaciones/' + this.cur.id, body); C.toast(msg, 'ok'); this.detail(this.cur.id); } catch (e) { C.fail(e); }
    },
    async click(e) {
      const row = e.target.closest('[data-quote]'); if (row) return this.detail(row.dataset.quote);
      const act = e.target.closest('[data-q-act]')?.dataset.qAct; if (!act) return;
      const q = this.cur;
      if (act === 'back') { this.cur = null; return this.load(); }
      if (!q) return;
      const doc = this.doc(q);
      if (act === 'wa') { let ph = String(q.customer.phone || '').replace(/\D/g, ''); if (ph.length === 10) ph = '52' + ph; window.open(`https://wa.me/${ph}?text=${encodeURIComponent(JADoc.text(doc))}`, '_blank', 'noopener'); }
      if (act === 'pdf') JADoc.print(doc, '../');
      if (act === 'jpg') { try { await JADoc.jpg(doc, '../'); } catch (x) { C.fail(x); } }
      if (act === 'copy') { try { await navigator.clipboard.writeText(JADoc.text(doc)); C.toast('Texto copiado.', 'ok'); } catch (x) { C.fail(x); } }
      if (act === 'dup') { try { const r = await C.api('POST', `admin/cotizaciones/${q.id}/duplicar`); C.toast(`Copia creada: ${r.quote.folio}.`, 'ok'); this.detail(r.quote.id); } catch (x) { C.fail(x); } }
      if (act === 'del') {
        if (!await C.askConfirm({ title: 'Eliminar cotización', text: `¿Eliminar la cotización ${C.esc(q.folio)} de ${C.esc(q.customer.name)}? No se puede deshacer.`, submit: 'Eliminar' })) return;
        try { await C.api('DELETE', 'admin/cotizaciones/' + q.id); C.toast('Cotización eliminada.', 'ok'); this.cur = null; this.load(); } catch (x) { C.fail(x); }
      }
    }
  };
  document.addEventListener('submit', e => {
    const f = e.target.closest && e.target.closest('[data-qfilter]'); if (!f) return;
    e.preventDefault(); Object.assign(Q.f, Object.fromEntries(new FormData(f))); Q.load();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-quote]')) Q.detail(e.target.dataset.quote); });

  /* ---------------------------------------------------------------- entrada */
  async function view(main, ctx, t) {
    C = ctx; tab = TABS.some(x => x[0] === t) ? t : 'ajustes';
    if (tab !== 'cotizaciones') Q.cur = null;
    main.innerHTML = '<div class="ta"><p class="muted">Cargando el cotizador…</p></div>';
    root = main.firstElementChild;
    if (!W) { const r = await C.api('GET', 'admin/cotizador'); W = r.cotizador; base = JSON.stringify(W); }
    if (!root.isConnected) return;
    bind(); paint();
  }
  window.JATarifarioAdmin = { view, dirty, discard: () => { W = null; base = ''; open.clear(); warnings = []; } };
})();
