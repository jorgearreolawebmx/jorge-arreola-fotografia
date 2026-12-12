/* Documentos de cotización — PDF (impresión), imagen JPG y texto para WhatsApp.
   Lo usan la página del cotizador y el panel (cotizaciones guardadas), con el mismo formato.
   doc = { folio, created_at, valid_until, customer, result, category, studio, commercial, focus, logo: {black, white} } */
window.JADoc = (() => {
  'use strict';
  const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const money = n => fmt.format(n || 0);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GROUPS = [
    ['base', 'Paquete'], ['coverage', 'Cobertura'], ['cameras', 'Cámaras'], ['staff', 'Personal'], ['personal', 'Personal'],
    ['swap', 'Cambios al paquete'], ['credit', 'Ajustes al paquete'], ['fotografia', 'Fotografía'], ['sesiones', 'Sesiones'],
    ['edicion', 'Edición y cinematografía'], ['entregas', 'Productos de entrega'], ['adicionales', 'Complementos'],
    ['services', 'Servicios'], ['travel', 'Viáticos'], ['discount', 'Descuentos']
  ];
  const groupName = g => (GROUPS.find(x => x[0] === g) || [g, 'Otros'])[1];
  const amountText = l => l.status === 'included' ? 'Incluido' : l.status === 'pending' ? 'Por confirmar' : l.status === 'client' ? 'Lo cubren los clientes' : l.amount < 0 ? '−' + money(-l.amount) : money(l.amount);
  const longDate = v => { if (!v) return 'Por confirmar'; let d; if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, dd] = v.split('-').map(Number); d = new Date(y, m - 1, dd); } else d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const stamp = ms => ms ? new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const place = c => [c.venue, c.municipality, c.city, c.state].filter(Boolean).join(', ');
  const totalText = r => r.complete || r.total ? money(r.total) + (r.pending.length ? ' + conceptos por confirmar' : '') : 'Por confirmar';

  /** Agrupa las líneas del cálculo en secciones con nombre. */
  function sections(r) {
    const out = [];
    for (const l of r.lines) {
      const name = groupName(l.group);
      let s = out.find(x => x.name === name); if (!s) out.push(s = { name, lines: [] });
      s.lines.push(l);
    }
    return out;
  }

  function text(doc) {
    const r = doc.result, c = doc.customer || {};
    const L = [
      (doc.studio?.name || 'Jorge Arreola Fotografía').toUpperCase(),
      `COTIZACIÓN${doc.folio ? ' ' + doc.folio : ''} · ${(doc.category || '').toUpperCase()}`, '',
      `Cliente: ${c.name || 'Por confirmar'}`, `Teléfono: ${c.phone || 'Por confirmar'}`,
      ...(c.email ? [`Correo: ${c.email}`] : []),
      `Fecha del evento: ${longDate(c.event_date)}`, `Lugar: ${place(c) || 'Por confirmar'}`, ''
    ];
    L.push(r.title + (r.hours ? ` · ${r.hours} horas` : '') + (doc.focus ? ` · ${doc.focus}` : ''));
    if (r.included.length) { L.push('', 'Incluido en el paquete:'); r.included.forEach(i => L.push(`• ${i.label}${i.unit ? ' · ' + i.unit : ''} — Incluido`)); }
    for (const s of sections(r)) { L.push('', s.name + ':'); s.lines.forEach(l => L.push(`• ${l.label}: ${amountText(l)}`)); }
    L.push('', `TOTAL: ${totalText(r)}`);
    if (r.deposit_pct && r.total) L.push(`Anticipo (${r.deposit_pct}%): ${money(r.deposit)}`, `Saldo: ${money(r.balance)}`);
    if (c.comments) L.push('', `Comentarios: ${c.comments}`);
    L.push('', doc.commercial?.fullframe || '', doc.commercial?.disclaimer || '');
    if (doc.valid_until) L.push(`Vigencia de la cotización: hasta el ${stamp(doc.valid_until)}.`);
    return L.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
  }

  /* ---------------------------------------------------------------- PDF (impresión del navegador) */
  function ensurePrintBox() {
    let box = document.getElementById('jd-print');
    if (!box) {
      box = document.createElement('div'); box.id = 'jd-print'; document.body.append(box);
      const st = document.createElement('style');
      st.textContent = `#jd-print{display:none}
@media print{@page{size:letter;margin:14mm}body>*:not(#jd-print){display:none!important}#jd-print{display:block!important}
.jdp{font:10.5pt/1.5 Roboto,Arial,sans-serif;color:#1d1b18}
.jdp__head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.5pt solid #1d1b18;padding-bottom:10pt;margin-bottom:14pt}
.jdp__logo{height:38pt}.jdp__meta{text-align:right;font-size:9pt;color:#5d574f}.jdp__meta b{display:block;font-size:13pt;color:#1d1b18;letter-spacing:1pt}
.jdp h1{font:300 22pt/1.1 'Cormorant Garamond',Georgia,serif;margin:0 0 2pt}.jdp h1 em{color:#9b7a4e}
.jdp__sub{margin:0 0 12pt;color:#5d574f;font-size:9.5pt;letter-spacing:.6pt;text-transform:uppercase}
.jdp__client{display:grid;grid-template-columns:1fr 1fr;gap:3pt 18pt;margin:0 0 14pt;padding:9pt 11pt;background:#f4efe7}
.jdp__client p{margin:0}.jdp h2{margin:14pt 0 5pt;font-size:8.5pt;letter-spacing:1.6pt;text-transform:uppercase;color:#9b7a4e}
.jdp ul{margin:0;padding-left:13pt;columns:2;column-gap:20pt}.jdp li{break-inside:avoid}
.jdp table{width:100%;border-collapse:collapse}.jdp td{padding:3.5pt 0;border-bottom:.5pt solid #ddd5c9;vertical-align:top}.jdp td+td{text-align:right;white-space:nowrap;padding-left:12pt}
.jdp__tot{margin-top:12pt;margin-left:auto;width:58%}.jdp__tot td{font-size:10.5pt}.jdp__tot .big td{font-size:14pt;border-bottom:1.2pt solid #1d1b18;padding:6pt 0}
.jdp__legal{margin-top:16pt;font-size:8.5pt;color:#5d574f}.jdp__legal p{margin:0 0 4pt}}`;
      document.head.append(st);
      addEventListener('afterprint', () => { box.innerHTML = ''; });
    }
    return box;
  }
  function printHtml(doc, root = '') {
    const r = doc.result, c = doc.customer || {}, s = doc.studio || {};
    return `<div class="jdp">
      <div class="jdp__head"><img class="jdp__logo" src="${esc(root + (doc.logo?.black || 'assets/img/logo-negro.png'))}" alt="${esc(s.name || '')}">
        <div class="jdp__meta"><b>${esc(doc.folio || 'Cotización')}</b>Emitida el ${esc(stamp(doc.created_at || Date.now()))}${doc.valid_until ? `<br>Vigente hasta el ${esc(stamp(doc.valid_until))}` : ''}</div></div>
      <h1>Cotización de <em>${esc((doc.category || 'evento').toLowerCase())}</em></h1>
      <p class="jdp__sub">${esc(r.title)}${r.hours ? ` · ${r.hours} horas` : ''}${doc.focus ? ` · ${esc(doc.focus)}` : ''}</p>
      <div class="jdp__client"><p><b>Cliente:</b> ${esc(c.name || 'Por confirmar')}</p><p><b>Teléfono:</b> ${esc(c.phone || 'Por confirmar')}</p>
        <p><b>Fecha del evento:</b> ${esc(longDate(c.event_date))}</p><p><b>Lugar:</b> ${esc(place(c) || 'Por confirmar')}</p>${c.email ? `<p><b>Correo:</b> ${esc(c.email)}</p>` : ''}</div>
      ${r.included.length ? `<h2>Incluido en el paquete</h2><table>${r.included.map(i => `<tr><td>${esc(i.label)}${i.unit ? ' · ' + esc(i.unit) : ''}</td><td>Incluido</td></tr>`).join('')}</table>` : ''}
      ${sections(r).map(sec => `<h2>${esc(sec.name)}</h2><table>${sec.lines.map(l => `<tr><td>${esc(l.label)}${l.detail ? ` <small>(${esc(l.detail)})</small>` : ''}</td><td>${esc(amountText(l))}</td></tr>`).join('')}</table>`).join('')}
      <table class="jdp__tot"><tr><td>Subtotal</td><td>${money(r.subtotal)}</td></tr>${r.discount ? `<tr><td>Descuento</td><td>−${money(r.discount)}</td></tr>` : ''}
        <tr class="big"><td>Total</td><td>${esc(totalText(r))}</td></tr>
        ${r.deposit_pct && r.total ? `<tr><td>Anticipo (${r.deposit_pct}%)</td><td>${money(r.deposit)}</td></tr><tr><td>Saldo</td><td>${money(r.balance)}</td></tr>` : ''}</table>
      ${c.comments ? `<h2>Comentarios</h2><p>${esc(c.comments)}</p>` : ''}
      <div class="jdp__legal">${r.pending.length ? `<p>Conceptos por confirmar: ${esc(r.pending.join(', '))}.</p>` : ''}
        <p>${esc(doc.commercial?.fullframe || '')}</p><p><b>${esc(doc.commercial?.disclaimer || '')}</b></p>
        <p>${esc([s.name, s.address, s.schedule, s.phone_display ? 'WhatsApp ' + s.phone_display : '', s.email].filter(Boolean).join(' · '))}</p></div></div>`;
  }
  function print(doc, root = '') {
    const box = ensurePrintBox();
    box.innerHTML = printHtml(doc, root);
    const imgs = [...box.querySelectorAll('img')];
    Promise.all(imgs.map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; }))).then(() => setTimeout(() => window.print(), 50));
  }

  /* ---------------------------------------------------------------- JPG para compartir */
  async function jpg(doc, root = '') {
    const r = doc.result, c = doc.customer || {}, s = doc.studio || {};
    try { await document.fonts.ready; } catch { /* sin fuentes web */ }
    const W = 1080, P = 84, cv = document.createElement('canvas'), x = cv.getContext('2d');
    const SANS = (w, z) => `${w} ${z}px Roboto, "Helvetica Neue", Arial, sans-serif`, SERIF = (w, z, i = '') => `${i} ${w} ${z}px "Cormorant Garamond", Georgia, serif`;
    const wrap = (t, font, max) => { x.font = font; const out = []; let line = ''; for (const w of String(t).split(/\s+/)) { const k = line ? line + ' ' + w : w; if (x.measureText(k).width > max && line) { out.push(line); line = w; } else line = k; } if (line) out.push(line); return out; };
    const B = [];
    const txt = (t, font, color, gap = 8, lh = 1.38, indent = 0) => wrap(t, font, W - P * 2 - indent).forEach((l, i, a) => B.push({ l, font, color, h: parseInt(font.match(/(\d+)px/)[1]) * lh + (i === a.length - 1 ? gap : 0), indent }));
    txt(`COTIZACIÓN ${doc.folio || ''} · ${(doc.category || '').toUpperCase()}`, SANS(400, 22), '#D6B58A', 22);
    txt(r.title, SERIF(300, 64), '#FFFFFF', 6, 1.05);
    txt([r.hours ? `${r.hours} horas` : '', doc.focus].filter(Boolean).join(' · ') || ' ', SANS(300, 24), '#BDB6AB', 26);
    [['Cliente', c.name], ['Fecha', longDate(c.event_date)], ['Lugar', place(c)]].forEach(([a, v]) => txt(`${a}: ${v || 'Por confirmar'}`, SANS(300, 24), '#E8E4DE', 4));
    B.push({ h: 26, line: true });
    if (r.included.length) { txt('INCLUIDO EN EL PAQUETE', SANS(400, 19), '#D6B58A', 10); r.included.forEach(i => txt('·  ' + i.label + (i.unit ? ' · ' + i.unit : ''), SANS(300, 22), '#CFCAC2', 3, 1.36, 8)); B.push({ h: 18, line: true }); }
    for (const sec of sections(r)) { txt(sec.name.toUpperCase(), SANS(400, 19), '#D6B58A', 8); sec.lines.forEach(l => B.push({ pair: [l.label, amountText(l)], h: 40 })); B.push({ h: 12 }); }
    B.push({ h: 10, line: true });
    B.push({ pair: ['TOTAL', totalText(r)], h: 74, big: true });
    if (r.deposit_pct && r.total) { B.push({ pair: [`Anticipo (${r.deposit_pct}%)`, money(r.deposit)], h: 42 }); B.push({ pair: ['Saldo', money(r.balance)], h: 46 }); }
    B.push({ h: 16 });
    txt(`${doc.commercial?.fullframe || ''} ${doc.commercial?.disclaimer || ''}`, SANS(300, 20), '#A9A49C', 8);
    if (doc.valid_until) txt(`Vigente hasta el ${stamp(doc.valid_until)}.`, SANS(300, 20), '#A9A49C', 8);
    txt([s.address, s.phone_display ? 'WhatsApp ' + s.phone_display : ''].filter(Boolean).join(' · '), SANS(300, 20), '#A9A49C', 0);
    const logo = await new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = root + (doc.logo?.white || 'assets/img/logo-blanco.png'); });
    const top = 220, H = Math.ceil(top + B.reduce((t, b) => t + b.h, 0) + P);
    cv.width = W; cv.height = H;
    x.fillStyle = '#151515'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(214,181,138,.5)'; x.lineWidth = 2; x.strokeRect(32, 32, W - 64, H - 64);
    if (logo) { const lw = 300, lh = lw * logo.naturalHeight / logo.naturalWidth; x.drawImage(logo, (W - lw) / 2, 74, lw, lh); }
    else { x.fillStyle = '#fff'; x.font = SANS(200, 40); x.textAlign = 'center'; x.fillText((s.name || '').toUpperCase(), W / 2, 130); x.textAlign = 'left'; }
    let y = top;
    for (const b of B) {
      if (b.line) { x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(P, y + b.h / 2); x.lineTo(W - P, y + b.h / 2); x.stroke(); }
      else if (b.pair) {
        const right = b.pair[1]; x.font = b.big ? SERIF(300, 58) : SANS(400, 23); const rw = x.measureText(right).width;
        x.font = b.big ? SANS(400, 22) : SANS(300, 22); x.fillStyle = b.big ? '#D6B58A' : '#BDB6AB';
        const left = wrap(b.pair[0], x.font, W - P * 2 - rw - 30)[0];
        x.fillText(left, P, y + (b.big ? 48 : 28));
        x.font = b.big ? SERIF(300, 58) : SANS(400, 23); x.fillStyle = '#FFFFFF'; x.textAlign = 'right'; x.fillText(right, W - P, y + (b.big ? 52 : 28)); x.textAlign = 'left';
      } else if (b.l) { x.font = b.font; x.fillStyle = b.color; x.fillText(b.l, P + b.indent, y + parseInt(b.font.match(/(\d+)px/)[1])); }
      y += b.h;
    }
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .92));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `Cotizacion-${doc.folio || 'Jorge-Arreola'}-${(c.name || '').replace(/[^\wÁÉÍÓÚÑáéíóúñ-]+/g, '-')}.jpg`.replace(/-+\.jpg$/, '.jpg');
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return blob;
  }

  return { text, print, printHtml, jpg, sections, amountText, groupName, money, longDate };
})();
