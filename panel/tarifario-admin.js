/* Panel → Tarifario de bodas. Edita fotos, textos, precios, paquetes (y los servicios de cada uno),
   servicios adicionales, video, cotizador, promociones, condiciones y contacto.
   Todo se guarda con «Guardar y publicar» y aparece en /cotizador/ en menos de un minuto. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const money = n => n === null || n === undefined || n === '' ? 'A cotizar' : fmt.format(n);
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = p => `${p}-${Math.random().toString(36).slice(2, 8)}`;

  let C = null, W = null, base = '', defaults = null, tab = 'portada', root = null, saving = false;
  const open = new Set();                        // tarjetas abiertas (lista:índice)
  const dirty = () => !!W && JSON.stringify(W) !== base;

  const TABS = [
    ['portada', 'Portada'], ['paquetes', 'Paquetes'], ['adicionales', 'Servicios adicionales'], ['video', 'Video y cámaras'],
    ['cotizador', 'Cotizador'], ['promociones', 'Promociones'], ['condiciones', 'Condiciones'], ['contacto', 'Contacto']
  ];

  /* ---------------------------------------------------------------- rutas de datos */
  const get = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), W);
  function set(path, value) {
    const ks = path.split('.'), last = ks.pop();
    const o = ks.reduce((o, k) => o[k], W);
    o[last] = value;
  }
  function parse(el) {
    const t = el.dataset.t || 'text';
    if (t === 'bool') return el.checked;
    if (t === 'int') { const n = parseInt(el.value, 10); return Number.isFinite(n) ? n : 0; }
    if (t === 'money') { const n = parseInt(String(el.value).replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : 0; }
    if (t === 'moneynull') { const v = String(el.value).replace(/[^\d]/g, ''); return v === '' ? null : parseInt(v, 10); }
    if (t === 'lines') return el.value.split('\n').map(s => s.trim()).filter(Boolean);
    return el.value;
  }

  /* ---------------------------------------------------------------- piezas de formulario */
  const E = v => C.esc(v);
  const fld = (path, label, { type = 'text', hint = '', max = 300, area = false, rows = 3, ph = '', cls = '' } = {}) => {
    const v = get(path);
    const val = type === 'moneynull' || type === 'money' ? (v === null || v === undefined ? '' : String(v)) : type === 'lines' ? (v || []).join('\n') : (v ?? '');
    const input = area || type === 'lines'
      ? `<textarea data-k="${path}" data-t="${type}" rows="${rows}" maxlength="${max * (type === 'lines' ? 20 : 1)}" placeholder="${E(ph)}">${E(val)}</textarea>`
      : `<input data-k="${path}" data-t="${type}" value="${E(val)}" ${type === 'money' || type === 'moneynull' || type === 'int' ? 'inputmode="numeric"' : ''} maxlength="${max}" placeholder="${E(ph)}" autocomplete="off">`;
    return `<label class="field ${cls}"><span class="field__label">${label}</span>${type === 'money' || type === 'moneynull' ? `<span class="ta-money"><span>$</span>${input}<span>MXN</span></span>` : input}${hint ? `<span class="field__hint">${hint}</span>` : ''}</label>`;
  };
  const chk = (path, label, hint = '') => `<label class="check ta-check"><input type="checkbox" data-k="${path}" data-t="bool"${get(path) ? ' checked' : ''}><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const heading = (path, { text = true, extra = '' } = {}) => `<div class="ta-grid2">${fld(path + '.eyebrow', 'Texto pequeño superior', { max: 60 })}${fld(path + '.title', 'Título (primera línea)', { max: 90 })}${fld(path + '.title_em', 'Título (segunda línea, en color arena)', { max: 90 })}</div>${text ? fld(path + '.text', 'Texto', { area: true, max: 700 }) : ''}${extra}`;
  const card = (title, body, { sub = '', id = '' } = {}) => `<section class="card ta-card"${id ? ` id="${id}"` : ''}><h2>${title}</h2>${sub ? `<p class="ta-sub">${sub}</p>` : ''}${body}</section>`;
  const GRIP = '<span class="ta-grip" aria-hidden="true" title="Arrastra para cambiar el orden">⠿</span>';

  function imgField(path, label, { hint = '', focal = '' } = {}) {
    const v = get(path), src = C.siteUrl(v);
    const fx = focal ? get(focal + '.pos_x') : 50, fy = focal ? get(focal + '.pos_y') : 50;
    return `<div class="ta-img" data-img="${path}">
      <div class="ta-img__pv" ${src ? `style="background-image:url('${E(src)}');background-position:${fx}% ${fy}%"` : ''}>${src ? '' : '<span>Sin foto</span>'}${focal && src ? `<i class="ta-img__dot" style="left:${fx}%;top:${fy}%"></i>` : ''}</div>
      <div class="ta-img__side"><span class="field__label">${label}</span>
        <div class="ta-img__btns">
          <button class="btn btn--sm btn--accent" type="button" data-img-act="upload">${C.icon.plus} Subir foto</button>
          <button class="btn btn--sm" type="button" data-img-act="lib">${C.LIB} Biblioteca</button>
          ${v ? `<button class="btn btn--sm btn--ghost" type="button" data-img-act="clear">${C.icon.trash} Quitar</button>` : ''}
        </div>
        ${focal && src ? `<div class="ta-grid2 ta-focal"><label class="field"><span class="field__label">Encuadre horizontal</span><input type="range" min="0" max="100" data-k="${focal}.pos_x" data-t="int" value="${fx}"></label>
          <label class="field"><span class="field__label">Encuadre vertical</span><input type="range" min="0" max="100" data-k="${focal}.pos_y" data-t="int" value="${fy}"></label></div>` : ''}
        ${hint ? `<span class="field__hint">${hint}</span>` : ''}</div></div>`;
  }

  /* Listas editables (paquetes, adicionales, promociones…) */
  function listTools(list, i, { dup = true } = {}) {
    return `<div class="ta-tools">${dup ? `<button class="btn btn--sm" type="button" data-list-act="dup" data-list="${list}" data-i="${i}">Duplicar</button>` : ''}
      <button class="btn btn--sm btn--danger" type="button" data-list-act="del" data-list="${list}" data-i="${i}">${C.icon.trash} Eliminar</button></div>`;
  }
  function itemsEditor(path) {
    const items = get(path) || [];
    return `<div class="ta-items"><span class="field__label">Servicios que incluye <small>(arrastra ⠿ para ordenar)</small></span>
      <ol class="ta-items__list" data-sortable="${path}">${items.map((it, j) => `<li data-idx="${j}">${GRIP}<input data-k="${path}.${j}" value="${E(it)}" maxlength="200" aria-label="Servicio ${j + 1}"><button class="icon-btn" type="button" data-item-act="del" data-path="${path}" data-i="${j}" aria-label="Quitar este servicio">${C.icon.close}</button></li>`).join('')}</ol>
      <button class="btn btn--sm" type="button" data-item-act="add" data-path="${path}">${C.icon.plus} Agregar servicio</button></div>`;
  }
  const statusBadge = o => o.active ? '<span class="badge badge--ok">Visible</span>' : '<span class="badge">Pausado</span>';
  function summary(list, x) {
    if (list === 'packages') return `<strong>${E(x.name)}</strong><span>${E(x.category || 'Sin categoría')} · ${money(x.price)}${x.featured ? ' · Destacado' : ''}</span>`;
    if (list === 'extras') return `<strong>${E(x.name)}</strong><span>${money(x.price)}</span>`;
    if (list === 'promotions') return `<strong>${E(x.title)}</strong><span>${x.price === null ? E(x.price_text || 'Precio por confirmar') : money(x.price)}${x.end ? ' · hasta ' + E(x.end) : ''}${x.featured ? ' · Destacada' : ''}</span>`;
    if (list === 'terms') return `<strong>${E(x.title || 'Sin título')}</strong><span>${E((x.text || '').slice(0, 70))}${(x.text || '').length > 70 ? '…' : ''}</span>`;
    return '';
  }
  function itemCard(list, i, body) {
    const x = W[list][i], key = list + ':' + i, img = x.image ? C.siteUrl(x.image) : '';
    return `<li class="ta-item${x.active === false ? ' is-off' : ''}" data-idx="${i}">
      <details${open.has(key) ? ' open' : ''} data-key="${key}"><summary>${GRIP}${list === 'terms' ? `<span class="ta-item__n">${String(i + 1).padStart(2, '0')}</span>` : `<span class="ta-item__th"${img ? ` style="background-image:url('${E(img)}')"` : ''}></span>`}
        <span class="ta-item__sum" data-sum="${list}.${i}">${summary(list, x)}</span>${'active' in x ? statusBadge(x) : ''}<span class="ta-item__chev">${C.icon.chev}</span></summary>
        <div class="ta-item__body">${body}</div></details></li>`;
  }

  /* ---------------------------------------------------------------- pestañas */
  function viewTab() {
    const T = W;
    if (tab === 'portada') return card('Portada del cotizador', imgField('hero.image', 'Foto de portada', { focal: 'hero', hint: 'Mueve el encuadre para elegir qué parte de la foto se ve. Se recomienda una foto horizontal grande.' }) + heading('hero'),
      { sub: 'Lo primero que ven sus clientes al abrir el cotizador.' })
      + card('Introducción', heading('intro') + `<div class="ta-stats"><span class="field__label">Datos destacados (hasta 4)</span>${T.intro.stats.map((s, i) => `<div class="ta-stat">${fld(`intro.stats.${i}.title`, 'Título', { max: 40 })}${fld(`intro.stats.${i}.text`, 'Texto', { max: 90 })}<button class="icon-btn" type="button" data-list-act="del" data-list="intro.stats" data-i="${i}" aria-label="Quitar">${C.icon.trash}</button></div>`).join('')}
        ${T.intro.stats.length < 4 ? `<button class="btn btn--sm" type="button" data-list-act="add" data-list="intro.stats">${C.icon.plus} Agregar dato</button>` : ''}</div>`);

    if (tab === 'paquetes') return card('Paquetes establecidos', `<p class="ta-sub">Toca un paquete para editar su foto, precio y los servicios que incluye. Arrastra ⠿ para cambiar el orden. «Pausar» lo oculta del sitio sin borrarlo.</p>
        <ol class="ta-list" data-sortable="packages">${T.packages.map((p, i) => itemCard('packages', i, `
          ${imgField(`packages.${i}.image`, 'Foto del paquete')}
          <div class="ta-grid2">${fld(`packages.${i}.name`, 'Nombre del paquete', { max: 70 })}${fld(`packages.${i}.category`, 'Etiqueta (ej. Fotografía + video)', { max: 40 })}</div>
          ${fld(`packages.${i}.subtitle`, 'Descripción corta', { max: 200 })}
          <div class="ta-grid2">${fld(`packages.${i}.price`, 'Precio', { type: 'moneynull', hint: 'Déjalo vacío para mostrar el texto de la derecha en lugar de un precio.' })}${fld(`packages.${i}.price_text`, 'Texto si no hay precio', { max: 60, ph: 'A cotizar' })}</div>
          ${itemsEditor(`packages.${i}.items`)}
          ${fld(`packages.${i}.note`, 'Nota al pie del paquete', { area: true, rows: 2, max: 400 })}
          <div class="ta-checks">${chk(`packages.${i}.active`, 'Mostrar en el sitio')}${chk(`packages.${i}.featured`, 'Destacar («El más elegido»)')}</div>
          ${listTools('packages', i)}`)).join('')}</ol>
        <button class="btn btn--accent" type="button" data-list-act="add" data-list="packages">${C.icon.plus} Nuevo paquete</button>`)
      + card('Textos de la sección', heading('packages_section') + fld('packages_section.footnote', 'Nota al final de los paquetes', { area: true, rows: 2, max: 400 }));

    if (tab === 'adicionales') return card('Servicios adicionales', `<p class="ta-sub">Se muestran como tarjetas y el cliente puede sumarlos a su cotización. Deja el precio vacío para mostrar «A cotizar».</p>
        <ol class="ta-list" data-sortable="extras">${T.extras.map((x, i) => itemCard('extras', i, `
          <div class="ta-grid2">${fld(`extras.${i}.name`, 'Nombre', { max: 70 })}${fld(`extras.${i}.price`, 'Precio', { type: 'moneynull' })}</div>
          ${fld(`extras.${i}.detail`, 'Descripción', { area: true, rows: 2, max: 300 })}
          ${imgField(`extras.${i}.image`, 'Foto (opcional)')}
          <div class="ta-checks">${chk(`extras.${i}.active`, 'Mostrar en el sitio')}</div>${listTools('extras', i)}`)).join('')}</ol>
        <button class="btn btn--accent" type="button" data-list-act="add" data-list="extras">${C.icon.plus} Nuevo servicio adicional</button>`)
      + card('Textos de la sección', heading('extras_section'));

    if (tab === 'video') return card('Video: producción básica y profesional', imgField('video.image', 'Foto de la sección') + heading('video')
        + `<div class="ta-grid2">${fld('video.basic.title', 'Producción básica · título', { max: 70 })}${fld('video.pro.title', 'Producción profesional · título', { max: 70 })}
          ${fld('video.basic.description', 'Producción básica · descripción', { area: true, max: 400 })}${fld('video.pro.description', 'Producción profesional · descripción', { area: true, max: 400 })}</div>`)
      + card('Cámaras adicionales', `<div class="ta-grid3">${fld('video.camera_label', 'Nombre', { max: 70 })}${fld('video.camera_price', 'Precio por cámara (con operador)', { type: 'money' })}${fld('video.camera_max', 'Máximo de cámaras adicionales', { type: 'int', max: 1 })}</div>`)
      + card('Resoluciones 4K / 8K', `<p class="ta-sub">Si el suplemento está vacío, el sitio muestra «A cotizar» y no lo suma al total.</p>
        ${T.resolutions.map((r, i) => `<div class="ta-res">${fld(`resolutions.${i}.label`, 'Nombre', { max: 70 })}${fld(`resolutions.${i}.price`, 'Suplemento', { type: 'moneynull', ph: 'A cotizar' })}${chk(`resolutions.${i}.active`, 'Ofrecer')}<button class="icon-btn" type="button" data-list-act="del" data-list="resolutions" data-i="${i}" aria-label="Quitar">${C.icon.trash}</button></div>`).join('')}
        <button class="btn btn--sm" type="button" data-list-act="add" data-list="resolutions">${C.icon.plus} Agregar resolución</button>`)
      + card('Estándar Full Frame', heading('quality', { text: false }) + fld('quality.text', 'Texto', { area: true, max: 700 }) + fld('quality.text2', 'Segundo párrafo', { area: true, max: 700 }) + fld('quality.quote', 'Frase destacada', { area: true, rows: 2, max: 300 }),
        { sub: 'La fotografía siempre es con cámaras Full Frame: es una regla fija de la marca.' });

    if (tab === 'cotizador') {
      const b = T.builder, hours = []; for (let h = b.min_hours; h <= b.max_hours; h++) hours.push(h);
      return card('Cotizador personalizado', `
        <div class="ta-switch${b.enabled ? ' is-on' : ''}">${chk('builder.enabled', 'Mostrar «Armar mi paquete» en el sitio', b.enabled ? 'Activo: los clientes pueden armar su paquete desde cero.' : 'Apagado: los clientes solo cotizan paquetes establecidos, promociones y adicionales.')}</div>
        ${b.enabled ? '' : '<div class="notice notice--warn">Las tarifas por horas de abajo son la propuesta inicial de la maqueta y aún no están aprobadas. Revísalas y después activa el cotizador.</div>'}
        <div class="ta-grid3">${fld('builder.min_hours', 'Horas mínimas', { type: 'int', max: 2 })}${fld('builder.max_hours', 'Horas máximas', { type: 'int', max: 2 })}${fld('builder.default_hours', 'Horas seleccionadas al abrir', { type: 'int', max: 2 })}</div>
        <span class="field__label">Precio total por bloque de horas</span>
        <div class="ta-rates"><table><thead><tr><th>Horas</th><th>Fotografía</th><th>Video básico</th><th>Foto + video <small>(horas compartidas)</small></th></tr></thead>
          <tbody>${hours.map(h => `<tr><th>${h} h</th>${['photo', 'video', 'combo'].map(k => `<td><span class="ta-money"><span>$</span><input data-k="builder.rates.${k}.${h - 1}" data-t="money" value="${b.rates[k][h - 1] ?? 0}" inputmode="numeric" aria-label="${k} ${h} horas"></span></td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="ta-sub">En fotografía + video las horas son compartidas: 6 horas = 6 horas de cobertura simultánea. Cada cámara adicional se suma aparte (pestaña «Video y cámaras»).</p>
        <div class="ta-grid2">${fld('builder.extra_hour_price', 'Hora extra de fotografía + video', { type: 'money' })}${fld('builder.extra_hour_max', 'Máximo de horas extra', { type: 'int', max: 1 })}</div>
        <span class="field__label">Fotos de cada tipo de servicio</span>
        <div class="ta-svcimgs">${imgField('builder.images.photo', 'Fotografía')}${imgField('builder.images.video', 'Video')}${imgField('builder.images.combo', 'Fotografía + video')}</div>
        ${fld('builder.focus_options', '¿Qué parte del evento? (una opción por renglón)', { type: 'lines', rows: 6, max: 70, hint: 'Solo describe el itinerario; no cambia el precio.' })}`)
        + card('Anticipo', fld('deposit_pct', 'Porcentaje de anticipo', { type: 'int', max: 3, hint: 'El sitio calcula el anticipo estimado con este porcentaje.' }))
        + card('Textos de la sección', heading('builder'));
    }

    if (tab === 'promociones') return card('Promociones', `<p class="ta-sub">Crea, edita, pausa o elimina promociones. Las fechas son opcionales: fuera de ellas la promoción se oculta sola.</p>
        <ol class="ta-list" data-sortable="promotions">${T.promotions.map((p, i) => itemCard('promotions', i, `
          ${imgField(`promotions.${i}.image`, 'Imagen o banner')}
          <div class="ta-grid2">${fld(`promotions.${i}.eyebrow`, 'Etiqueta', { max: 50, ph: 'Promoción especial' })}${fld(`promotions.${i}.title`, 'Título', { max: 120 })}</div>
          ${fld(`promotions.${i}.description`, 'Descripción', { area: true, max: 600 })}
          <div class="ta-grid2">${fld(`promotions.${i}.price`, 'Precio promocional', { type: 'moneynull', hint: 'Vacío = «por confirmar».' })}${fld(`promotions.${i}.price_text`, 'Texto del precio', { max: 90, hint: 'Si hay precio, aparece debajo como nota.' })}</div>
          <div class="ta-grid3">${fld(`promotions.${i}.button_text`, 'Texto del botón', { max: 40 })}
            <label class="field"><span class="field__label">Inicia</span><input type="date" data-k="promotions.${i}.start" value="${E(p.start)}"></label>
            <label class="field"><span class="field__label">Termina</span><input type="date" data-k="promotions.${i}.end" value="${E(p.end)}"></label></div>
          <div class="ta-checks">${chk(`promotions.${i}.active`, 'Activa (desmarca para pausarla)')}${chk(`promotions.${i}.featured`, 'Destacar')}</div>
          ${listTools('promotions', i)}`)).join('') || '<li class="empty">No hay promociones.</li>'}</ol>
        <button class="btn btn--accent" type="button" data-list-act="add" data-list="promotions">${C.icon.plus} Nueva promoción</button>`)
      + card('Textos de la sección', heading('promos_section'));

    if (tab === 'condiciones') return card('Condiciones de contratación', `<p class="ta-sub">Anticipo, disponibilidad, liquidación, entrega, contrato y cancelaciones.</p>
        <ol class="ta-list" data-sortable="terms">${T.terms.map((x, i) => itemCard('terms', i, `${fld(`terms.${i}.title`, 'Título', { max: 60 })}${fld(`terms.${i}.text`, 'Texto', { area: true, rows: 4, max: 700 })}${listTools('terms', i, { dup: false })}`)).join('')}</ol>
        <button class="btn btn--accent" type="button" data-list-act="add" data-list="terms">${C.icon.plus} Nueva condición</button>`)
      + card('Textos de la sección', heading('terms_section') + fld('terms_section.legal', 'Nota legal al final', { area: true, rows: 2, max: 600 }));

    if (tab === 'contacto') return card('WhatsApp y datos de atención', `<div class="ta-grid2">${fld('contact.whatsapp', 'WhatsApp que recibe las cotizaciones', { max: 15, hint: 'Con lada de país, solo números. Ej. 529613805924' })}${fld('contact.phone_display', 'Teléfono como se muestra', { max: 30 })}</div>
        ${fld('contact.address', 'Dirección', { max: 160 })}<div class="ta-grid2">${fld('contact.schedule', 'Horario', { max: 120 })}${fld('contact.note', 'Nota', { max: 160 })}</div>`)
      + card('Textos del cierre', heading('contact'));
    return '';
  }

  /* ---------------------------------------------------------------- pintar */
  function paint() {
    const y = scrollY;
    root.innerHTML = `<div class="vhead"><div class="vhead__title"><h1>Cotizador de precios y paquetes</h1><p class="vhead__sub">Fotos, precios, paquetes y promociones de <a href="../cotizador/index.html" target="_blank" rel="noopener">tu página del cotizador</a>. Al guardar se publica en el sitio.</p></div>
        <div class="actions"><a class="btn" href="../cotizador/index.html" target="_blank" rel="noopener">${C.icon.eye} Ver cotizador</a></div></div>
      <nav class="ta-tabs" aria-label="Partes del tarifario">${TABS.map(([k, t]) => `<a href="#/tarifario/${k}" class="${k === tab ? 'is-on' : ''}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
      <div class="ta-body">${viewTab()}</div>
      <div class="ta-save${dirty() ? ' is-dirty' : ''}" id="ta-save"><span class="ta-save__msg">${dirty() ? 'Tienes cambios sin guardar' : (W.updated_at ? 'Todo guardado · ' + new Date(W.updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Contenido inicial (aún sin guardar)')}</span>
        <button class="btn btn--ghost" type="button" data-ta="discard"${dirty() ? '' : ' hidden'}>Descartar</button>
        <button class="btn btn--primary" type="button" data-ta="save"${dirty() || !W.updated_at ? '' : ' disabled'}>${saving ? 'Guardando…' : 'Guardar y publicar'}</button></div>`;
    scrollTo(0, y);
  }
  function refreshSave() {
    const bar = $('#ta-save'); if (!bar) return;
    const d = dirty();
    bar.classList.toggle('is-dirty', d);
    $('.ta-save__msg', bar).textContent = d ? 'Tienes cambios sin guardar' : (W.updated_at ? 'Todo guardado · ' + new Date(W.updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Contenido inicial (aún sin guardar)');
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
  function pickFile() {
    return new Promise(ok => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp';
      i.onchange = () => ok(i.files[0] || null); i.click();
    });
  }
  async function imageAction(box, act, btn) {
    const path = box.dataset.img;
    if (act === 'clear') { set(path, ''); paint(); return refreshSave(); }
    let url = '';
    if (act === 'lib') url = await C.pickPhoto();
    if (act === 'upload') {
      const f = await pickFile(); if (!f) return;
      btn.disabled = true; btn.textContent = 'Subiendo…';
      try { url = await C.upload(await optimize(f)); }
      catch (e) { btn.disabled = false; return C.fail(e); }
    }
    if (!url) return;
    set(path, url); paint(); refreshSave();
    C.toast('Foto lista. Recuerda «Guardar y publicar».', 'ok');
  }

  /* ---------------------------------------------------------------- listas */
  const NEW = {
    packages: () => ({ id: uid('paquete'), active: true, featured: false, category: 'Fotografía', name: 'Nuevo paquete', subtitle: '', price: 0, price_text: '', image: '', has_video: false, items: ['Servicio incluido'], note: '' }),
    extras: () => ({ id: uid('extra'), active: true, name: 'Nuevo servicio', price: 0, detail: '', image: '' }),
    promotions: () => ({ id: uid('promo'), active: true, featured: false, eyebrow: 'Promoción especial', title: 'Nueva promoción', description: '', image: '', price: null, price_text: 'Consulten el precio promocional vigente', button_text: 'Consultar promoción', start: '', end: '' }),
    terms: () => ({ title: 'Nueva condición', text: '' }),
    resolutions: () => ({ id: uid('res'), label: 'Nueva resolución', price: null, active: true }),
    'intro.stats': () => ({ title: '', text: '' })
  };
  async function listAction(act, list, i) {
    const arr = get(list);
    if (act === 'add') {
      arr.push(NEW[list]()); open.clear(); open.add(list + ':' + (arr.length - 1)); paint(); refreshSave();
      const last = $$(`[data-sortable="${list}"] > li`, root).pop(); last && last.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (act === 'dup') { const c = clone(arr[i]); if (c.id) c.id = uid(String(c.id).replace(/-[a-z0-9]{6}$/, '')); if (c.name) c.name += ' (copia)'; if (c.title && list === 'promotions') c.title += ' (copia)'; arr.splice(i + 1, 0, c); open.clear(); open.add(list + ':' + (i + 1)); }
    if (act === 'del') {
      const x = arr[i], name = x.name || x.title || x.label || 'este elemento';
      if (['packages', 'extras', 'promotions', 'terms'].includes(list) && !await C.askConfirm({ title: 'Eliminar', text: `¿Eliminar «${C.esc(name)}»? Se quitará del sitio al guardar. Si solo quieres ocultarlo un tiempo, usa «Mostrar en el sitio».`, submit: 'Eliminar' })) return;
      arr.splice(i, 1); open.clear();
    }
    paint(); refreshSave();
  }

  /* Arrastrar ⠿ para ordenar (mouse y touch). */
  function startSort(e, grip) {
    const li = grip.closest('[data-idx]'), ol = li?.parentElement;
    if (!ol?.dataset.sortable) return;
    e.preventDefault();
    const items = () => [...ol.children].filter(n => n.dataset.idx !== undefined);
    const from = items().indexOf(li);
    li.classList.add('is-dragging');
    const move = ev => {
      const y = ev.clientY;
      for (const n of items()) {
        if (n === li) continue;
        const r = n.getBoundingClientRect();
        if (y > r.top && y < r.bottom) { ol.insertBefore(li, y < r.top + r.height / 2 ? n : n.nextSibling); break; }
      }
      if (y < 70) scrollBy(0, -12); else if (y > innerHeight - 70) scrollBy(0, 12);
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      li.classList.remove('is-dragging');
      const to = items().indexOf(li);
      if (to !== from) {
        const arr = get(ol.dataset.sortable); const [x] = arr.splice(from, 1); arr.splice(to, 0, x);
        open.clear();
      }
      paint(); refreshSave();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* ---------------------------------------------------------------- eventos */
  function bind() {
    root.addEventListener('input', e => {
      const el = e.target.closest('[data-k]'); if (!el) return;
      set(el.dataset.k, parse(el));
      const m = el.dataset.k.match(/^(packages|extras|promotions|terms)\.(\d+)\./);
      if (m) { const s = $(`[data-sum="${m[1]}.${m[2]}"]`, root); if (s) s.innerHTML = summary(m[1], W[m[1]][+m[2]]); }
      if (el.type === 'range') { const box = el.closest('.ta-img'); const pv = $('.ta-img__pv', box), dot = $('.ta-img__dot', box); pv.style.backgroundPosition = `${get('hero.pos_x')}% ${get('hero.pos_y')}%`; if (dot) { dot.style.left = get('hero.pos_x') + '%'; dot.style.top = get('hero.pos_y') + '%'; } }
      refreshSave();
    });
    root.addEventListener('change', e => {
      const el = e.target.closest('[data-k]'); if (!el) return;
      // Cambios que alteran la forma del formulario: volver a pintar.
      if (el.type === 'checkbox' || /^builder\.(min|max)_hours$/.test(el.dataset.k)) {
        if (/^builder\.(min|max)_hours$/.test(el.dataset.k)) {
          const b = W.builder; b.min_hours = Math.min(12, Math.max(1, b.min_hours)); b.max_hours = Math.min(12, Math.max(b.min_hours, b.max_hours));
          ['photo', 'video', 'combo'].forEach(k => { while (b.rates[k].length < 12) b.rates[k].push(b.rates[k][b.rates[k].length - 1] || 0); });
        }
        paint(); refreshSave();
      }
    });
    root.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.key) d.open ? open.add(d.dataset.key) : open.delete(d.dataset.key); }, true);
    root.addEventListener('pointerdown', e => { const g = e.target.closest('.ta-grip'); if (g && e.button === 0) startSort(e, g); });
    root.addEventListener('click', async e => {
      if (e.target.closest('.ta-grip')) { e.preventDefault(); return; }
      const ib = e.target.closest('[data-img-act]');
      if (ib) return imageAction(ib.closest('[data-img]'), ib.dataset.imgAct, ib).catch(C.fail);
      const lb = e.target.closest('[data-list-act]');
      if (lb) return listAction(lb.dataset.listAct, lb.dataset.list, Number(lb.dataset.i));
      const it = e.target.closest('[data-item-act]');
      if (it) {
        const arr = get(it.dataset.path);
        if (it.dataset.itemAct === 'add') { arr.push(''); paint(); const ins = $$(`[data-k^="${it.dataset.path}."]`, root); ins[ins.length - 1]?.focus(); }
        else { arr.splice(Number(it.dataset.i), 1); paint(); }
        return refreshSave();
      }
      const a = e.target.closest('[data-ta]')?.dataset.ta;
      if (a === 'save') return save();
      if (a === 'discard') { if (await C.askConfirm({ title: 'Descartar cambios', text: '¿Volver a la última versión guardada?', submit: 'Descartar' })) { W = JSON.parse(base); paint(); } }
    });
  }

  async function save() {
    if (saving) return;
    // Los servicios vacíos de cada paquete no se guardan.
    W.packages.forEach(p => { p.items = p.items.map(s => String(s).trim()).filter(Boolean); });
    saving = true; refreshSave();
    try {
      const r = await C.api('PUT', 'admin/tarifario', { tarifario: W });
      W = r.tarifario; base = JSON.stringify(W);
      C.toast('Cotizador guardado y publicado. En menos de un minuto se ve en el sitio.', 'ok');
    } catch (e) { C.fail(e); }
    finally { saving = false; paint(); }
  }

  /* ---------------------------------------------------------------- entrada */
  async function view(main, ctx, t) {
    C = ctx; tab = TABS.some(x => x[0] === t) ? t : 'portada';
    // Contenedor propio: sus eventos desaparecen al cambiar a otra vista del panel.
    main.innerHTML = '<div class="ta"><p class="muted">Cargando el cotizador…</p></div>';
    root = main.firstElementChild;
    if (!W) {
      const r = await C.api('GET', 'admin/tarifario');
      W = r.tarifario; defaults = r.defaults; base = JSON.stringify(W);
    }
    if (!root.isConnected) return;
    bind(); paint();
  }
  window.JATarifarioAdmin = {
    view, dirty,
    discard: () => { W = null; base = ''; open.clear(); }
  };
})();
