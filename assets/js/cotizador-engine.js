/* GENERADO por tools/sync-engine.mjs desde functions/api/v2/_engine.js (repositorio del administrador).
   No editar aquí: cambiar el original y volver a generar. */
window.JAEngine = (() => {
// Motor de precios del cotizador — Jorge Arreola Fotografía.
// Un solo lugar para todas las cuentas: lo usan la página pública, el panel y el servidor (que vuelve
// a calcular cada cotización recibida y guarda una copia de los precios usados).
// Este archivo es la fuente; tools/sync-engine.mjs genera assets/js/cotizador-engine.js para el sitio.
//
// Reglas:
//  · Lo incluido en un paquete no se vuelve a cobrar: solo se cobra la diferencia de cantidad.
//  · Eventos pequeños y XV: tarifa mínima por un bloque de horas (cat.base) + hora adicional, por media hora.
//  · En fotografía + video las horas son compartidas (se usa la tarifa conjunta).
//  · Horas adicionales = máx(0, solicitadas − incluidas) × tarifa por hora del tipo de cobertura.
//  · Cámaras adicionales = máx(0, solicitadas − incluidas) × precio por cámara (+ operador si se configura así).
//  · Un precio vacío nunca se inventa: el concepto queda «Por confirmar» y no se suma.
//  · Una cotización no aparta la fecha.

const ENGINE_VERSION = 4;

const num = v => typeof v === 'number' && Number.isFinite(v);
const clampInt = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };

const COVERAGE_LABEL = { photo: 'Fotografía', video: 'Video', combo: 'Fotografía + video' };

/** Precio de q unidades de un servicio según su forma de cobro. null = por confirmar. */
function serviceCost(s, q) {
  if (!s || q <= 0) return 0;
  const p = s.pricing || {};
  switch (p.type) {
    case 'fixed': return num(p.price) ? p.price : null;
    case 'block': {
      const size = Math.max(1, p.block_size || 1), blocks = Math.ceil(q / size);
      const first = num(p.first_price) ? p.first_price : p.price;
      if (!num(first) || (blocks > 1 && !num(p.price))) return null;
      return first + (blocks - 1) * (blocks > 1 ? p.price : 0);
    }
    case 'percent': return null;              // se calcula al final sobre el subtotal
    case 'custom': return null;
    default: return num(p.price) ? p.price * q : null;   // unit, hour, person, camera
  }
}

/** Tarifa de cobertura para h horas. Usa la tabla; si faltan horas al final y hay tarifa por hora extra, la extiende. */
function coverageRate(cat, type, h) {
  const extraH = cat.extra_hour && cat.extra_hour[type];
  const b = cat.base && cat.base[type];
  if (b && num(b.price) && num(b.hours)) {
    // Tarifa mínima (p. ej. 1.5 horas por $1,500) más la hora adicional, proporcional por media hora.
    if (h < b.hours) return null;
    if (h === b.hours) return b.price;
    return num(extraH) ? Math.round(b.price + (h - b.hours) * extraH) : null;
  }
  if (!Number.isInteger(h)) return null;
  const t = (cat.rates && cat.rates[type]) || [];
  if (num(t[h - 1])) return t[h - 1];
  let last = -1;
  for (let i = Math.min(h - 1, t.length) - 1; i >= 0; i--) if (num(t[i])) { last = i; break; }
  const extra = cat.extra_hour && cat.extra_hour[type];
  if (last >= 0 && num(extra)) return t[last] + (h - (last + 1)) * extra;
  return null;
}

const unitText = (s, q) => {
  const u = s.pricing && s.pricing.unit_label;
  if (s.pricing && s.pricing.type === 'fixed') return '';
  return `${q}${u ? ' ' + u : ''}`;
};

/**
 * Calcula una cotización.
 * @param {object} K  catálogo (categories, services, packages, promotions, commercial)
 * @param {object} sel selección: { category, mode: 'package'|'custom'|'hours'|'promo', package, promo,
 *   coverage: { type, hours, photo_cams, video_cams, extra_hours }, items: { [serviceId]: qty },
 *   removed: [serviceId], swaps: { [serviceId]: altId }, travel: { scope, mode, amounts?, status? }, discount? }
 */
function computeQuote(K, sel) {
  sel = sel || {};
  const cat = (K.categories || []).find(c => c.id === sel.category) || (K.categories || [])[0];
  const out = { category: cat ? { id: cat.id, name: cat.name } : null, title: '', lines: [], included: [], pending: [], subtotal: 0, discount: 0, total: 0, deposit: 0, balance: 0, deposit_pct: (K.commercial && K.commercial.deposit_pct) ?? 50, hours: null, coverage: null, errors: [] };
  if (!cat) { out.errors.push('Sin categoría'); return out; }
  const S = new Map((K.services || []).map(s => [s.id, s]));
  const line = (group, label, amount, extra = {}) => {
    const l = { group, label, amount: amount === undefined ? null : amount, status: extra.status || (amount === null ? 'pending' : 'charged'), detail: extra.detail || '', qty: extra.qty ?? null, id: extra.id || null };
    if (l.status === 'pending') out.pending.push(label);
    out.lines.push(l); return l;
  };
  const mode = ['package', 'custom', 'hours', 'promo'].includes(sel.mode) ? sel.mode : 'custom';
  const cov = sel.coverage || {};
  const included = new Map();           // servicio → cantidad incluida
  let type = 'photo', incPhoto = 0, incVideo = 0, hours = null, pkg = null;

  /* ---------------- base: paquete, promoción o cobertura por horas */
  if (mode === 'package') {
    pkg = (K.packages || []).find(p => p.id === sel.package && p.category === cat.id);
    if (!pkg) { out.errors.push('Elijan un paquete'); }
    else {
      out.title = pkg.name;
      const price = num(pkg.promo_price) ? pkg.promo_price : pkg.price;
      line('base', `Paquete ${pkg.name}`, num(price) ? price : null, { detail: num(pkg.promo_price) && num(pkg.price) ? `Precio promocional (regular ${pkg.price})` : '' });
      type = pkg.coverage?.type || 'photo';
      incPhoto = pkg.coverage?.photo_cams ?? (type !== 'video' ? 1 : 0);
      incVideo = pkg.coverage?.video_cams ?? (type !== 'photo' ? 1 : 0);
      hours = num(pkg.coverage?.hours) ? pkg.coverage.hours : null;
      const removed = new Set(Array.isArray(sel.removed) ? sel.removed : []), swaps = sel.swaps || {};
      for (const it of pkg.items || []) {
        const s = S.get(it.service); if (!s) continue;
        const q = Math.max(1, it.qty || 1);
        if (it.mode === 'optional' && removed.has(it.service)) {
          if (num(it.credit) && it.credit > 0) line('credit', `Sin ${s.name}`, -it.credit, { status: 'credit', id: s.id });
          continue;
        }
        const alt = it.mode !== 'mandatory' && swaps[it.service] && (it.alternatives || []).includes(swaps[it.service]) ? S.get(swaps[it.service]) : null;
        if (alt) {
          const a = serviceCost(alt, 1), o = serviceCost(s, 1);
          const diff = a === null ? null : Math.max(0, a - (o || 0));
          line('swap', `${alt.name} en lugar de ${s.name}`, diff, { id: alt.id, status: diff === null ? 'pending' : diff ? 'charged' : 'included' });
          included.set(alt.id, (included.get(alt.id) || 0) + 1);
          out.included.push({ id: alt.id, label: alt.name, qty: 1, unit: '' });
          continue;
        }
        included.set(it.service, (included.get(it.service) || 0) + q);
        out.included.push({ id: s.id, label: it.detail ? `${s.name} · ${it.detail}` : s.name, qty: q, unit: unitText(s, q) });
      }
      // Un texto del paquete que repite un servicio incluido no se lista dos veces: se queda el más descriptivo.
      for (const t of pkg.text_items || []) {
        const low = t.toLowerCase(), dup = out.included.find(x => { const l = x.label.toLowerCase(); return low.startsWith(l) || l.startsWith(low); });
        if (dup) { if (t.length > dup.label.length) dup.label = t; continue; }
        out.included.push({ id: null, label: t, qty: null, unit: '' });
      }
      const xh = clampInt(cov.extra_hours || 0, 0, 24);
      if (xh) {
        const r = cat.extra_hour && cat.extra_hour[type];
        line('coverage', `Horas adicionales de ${COVERAGE_LABEL[type].toLowerCase()}`, num(r) ? r * xh : null, { qty: xh, detail: num(r) ? `${xh} × ${r}` : '' });
      }
      out.hours = hours === null ? null : hours + xh;
      out.extra_hours = xh;
    }
  } else if (mode === 'promo') {
    const pr = (K.promotions || []).find(p => p.id === sel.promo);
    if (!pr) out.errors.push('Promoción no disponible');
    else { out.title = pr.title; line('base', pr.title, num(pr.price) ? pr.price : null, { detail: 'Promoción' }); type = pr.coverage_type || 'photo'; incPhoto = type !== 'video' ? 1 : 0; incVideo = type !== 'photo' ? 1 : 0; }
  } else {
    type = ['photo', 'video', 'combo'].includes(cov.type) ? cov.type : 'photo';
    const H = cat.hours || { min: 1, max: 12 };
    const hv = Math.round(Number(cov.hours || H.default || H.min) * 2) / 2;
    hours = Math.min(Math.max(H.max || 12, 1), Math.max(H.min || 1, Number.isFinite(hv) ? hv : (H.min || 1)));
    const b0 = cat.base && cat.base[type];
    if (b0 && num(b0.hours) && num(b0.price) && hours < b0.hours) hours = b0.hours;   // la tarifa mínima fija la duración mínima
    out.title = mode === 'hours' ? 'Cobertura por horas' : 'Paquete a la medida';
    const r = coverageRate(cat, type, hours);
    line('coverage', `${COVERAGE_LABEL[type]} · ${hours} ${hours === 1 ? 'hora' : 'horas'}${type === 'combo' ? ' compartidas' : ''}`, r, { qty: hours });
    incPhoto = type !== 'video' ? 1 : 0; incVideo = type !== 'photo' ? 1 : 0;
    out.hours = hours;
  }
  out.coverage = type;

  /* ---------------- cámaras adicionales */
  const cams = (kind, inc, req) => {
    const cfg = (cat.cameras && cat.cameras[kind]) || {};
    if (!inc && !(kind === 'photo' ? type !== 'video' : type !== 'photo')) return;
    const max = Math.max(inc, cfg.max || inc || 1);
    const want = clampInt(req ?? inc, inc, max), extra = want - inc;
    if (inc) out.included.push({ id: `cams-${kind}`, label: kind === 'photo' ? 'Cámaras de fotografía' : 'Cámaras de video', qty: inc, unit: inc === 1 ? '1 cámara' : `${inc} cámaras` });
    if (!extra) return;
    const p = num(cfg.price) ? cfg.price * extra : null;
    line('cameras', `${extra} ${kind === 'photo' ? 'cámara' : 'cámara'}${extra > 1 ? 's' : ''} adicional${extra > 1 ? 'es' : ''} de ${kind === 'photo' ? 'fotografía' : 'video'}${cfg.operator_included ? ' con operador' : ''}`, p, { qty: extra, detail: num(cfg.price) ? `${extra} × ${cfg.price}` : '' });
    if (!cfg.operator_included && cfg.operator_service) {
      const op = S.get(cfg.operator_service);
      if (op) { const c = serviceCost(op, extra); line('staff', `${op.name} (para cámara adicional)`, c, { qty: extra, id: op.id }); }
    }
  };
  if (mode !== 'promo') { cams('photo', incPhoto, cov.photo_cams); cams('video', incVideo, cov.video_cams); }

  /* ---------------- servicios, sesiones, edición, entregas */
  const items = sel.items && typeof sel.items === 'object' ? sel.items : {};
  const percent = [];
  for (const [id, raw] of Object.entries(items)) {
    const s = S.get(id);
    if (!s || s.addable === false) continue;
    if (s.categories && !s.categories.includes('*') && !s.categories.includes(cat.id)) continue;
    const inc = included.get(id) || 0;
    const q = clampInt(raw, 0, Math.max(s.qty?.max ?? 1, inc));
    if (q <= inc) continue;
    if (s.pricing?.type === 'percent') { percent.push(s); continue; }
    const c1 = serviceCost(s, q), c0 = serviceCost(s, inc), amt = c1 === null || c0 === null ? null : c1 - c0;
    const extraQ = q - inc;
    const label = inc ? `${s.name}: ${extraQ}${s.pricing?.unit_label ? ' ' + s.pricing.unit_label : ''} adicionales (incluidas ${inc})` : (s.pricing?.type === 'fixed' ? s.name : `${s.name} · ${unitText(s, q)}`);
    line(s.group || 'services', label, amt, { qty: q, id: s.id });
  }

  /* ---------------- viáticos */
  const tv = sel.travel || {};
  if (tv.scope === 'foraneo') {
    const concepts = (K.travel && K.travel.concepts) || [{ id: 'transporte', name: 'Transporte' }, { id: 'hospedaje', name: 'Hospedaje' }, { id: 'alimentacion', name: 'Alimentación' }];
    for (const c of concepts) {
      if (tv.mode === 'client') line('travel', c.name, 0, { status: 'client', detail: 'Lo proporcionan los clientes', id: c.id });
      else {
        const a = tv.amounts && num(tv.amounts[c.id]) ? tv.amounts[c.id] : null;
        line('travel', c.name, a, { detail: a === null ? 'Lo cotiza el estudio' : 'Cotizado por el estudio', id: c.id });
      }
    }
  }

  /* ---------------- totales */
  const sum = () => out.lines.reduce((t, l) => t + (num(l.amount) ? l.amount : 0), 0);
  for (const s of percent) {
    const base = sum(), p = s.pricing.price;
    line(s.group || 'services', `${s.name} (${p}%)`, num(p) ? Math.round(base * p / 100) : null, { id: s.id });
  }
  out.subtotal = Math.max(0, sum());
  const disc = num(sel.discount) ? Math.min(out.subtotal, Math.max(0, Math.round(sel.discount))) : 0;
  if (disc) out.lines.push({ group: 'discount', label: sel.discount_label || 'Descuento', amount: -disc, status: 'credit', detail: '', qty: null, id: null });
  out.discount = disc;
  out.total = Math.max(0, out.subtotal - disc);
  out.deposit = Math.round(out.total * out.deposit_pct / 100);
  out.balance = out.total - out.deposit;
  out.complete = out.pending.length === 0 && !out.errors.length;
  return out;
}

return { ENGINE_VERSION, COVERAGE_LABEL, serviceCost, coverageRate, computeQuote };
})();
