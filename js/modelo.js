// Estructura de un informe RIC N°19 y evaluación automática de los ensayos.
import { uid, folio, ahora, hoy, num } from './util.js';
import { DOCUMENTAL, INSPECCION, ENSAYOS, AISLAMIENTO, zsMaximo, CAIDA, DIF_TIEMPO_MS, FUNCIONAL_SUGERIDOS, IMAGENES_RIC18, RECINTO, EMERGENCIA_LUX } from './normas.js';

export function nuevoCircuito(n = 1) {
  return { id: 'c_' + uid(), nombre: `C${String(n).padStart(2, '0')}`, descripcion: '', curva: 'C', In: 16, idn: 30 };
}

export function nuevoTablero(nombre = 'Tablero General (TG)', tension = '220') {
  const ensayos = {};
  for (const e of ENSAYOS) ensayos[e.id] = { aplica: !['sep', 'suelo'].includes(e.id) && !(e.id === 'fases' && tension !== '380'), fotos: [], obs: '', filas: {} };
  ensayos.ais.nivel = 'hasta500';
  return { id: 't_' + uid(), nombre, ubicacion: '', dobleDif: false, fotos: [], circuitos: [nuevoCircuito(1)], ensayos };
}

// alcance: 'nueva' (2 etapas: sin energía para el TE1 y con energía) o 'ampliacion' (informe completo).
export function nuevoInforme(perfil = {}, alcance = 'ampliacion', energia = 'sin') {
  const ins = perfil.instalador || {};
  return {
    id: 'i_' + uid(), folio: folio(), tipo: 'RIC19', estado: 'borrador', creado: ahora(), actualizado: ahora(),
    verificacion: 'inicial', alcance, energia: alcance === 'nueva' ? energia : '',
    obra: { nombre: '', direccion: '', comuna: '', propietario: '', rutPropietario: '', potencia: '', tension: '220', esquema: 'TN-S', tipo: 'Habitacional', fecha: hoy(), fechaEtapa2: '', gps: null },
    instalador: { nombre: ins.nombre || '', rut: ins.rut || '', licencia: ins.licencia || 'Clase A', profesion: ins.profesion || '', telefono: ins.telefono || '', correo: ins.correo || '' },
    instrumentos: (perfil.instrumentos || []).filter((x) => x.activo !== false).map((x) => ({ ...x })),
    empresaAplica: perfil.empresa?.aplica ?? false,
    memoria: '',
    documental: Object.fromEntries(DOCUMENTAL.map((d) => [d.id, { estado: '', obs: '' }])),
    inspeccion: Object.fromEntries(INSPECCION.map((d) => [d.id, { estado: '', obs: '', fotos: [] }])),
    tableros: [nuevoTablero('Tablero General (TG)')],
    funcional: FUNCIONAL_SUGERIDOS.slice(0, 3).map((t) => ({ id: 'p_' + uid(), punto: t, estado: '', obs: '', fotos: [] })),
    fotosObra: [],
    conclusion: '', conclusionE1: '', conclusionE2: '',
    observaciones: '',
  };
}

// Número medido, aceptando lecturas tipo ">999" o "<0,1".
export const numMed = (v) => num(String(v ?? '').replace(/[<>≥≤\s]/g, ''));

// ---------- Etapas (instalación nueva) ----------
export const esNueva = (inf) => inf.alcance === 'nueva';
// Informe de imágenes (RIC N°18, 6.4): crea los puntos que falten (informes antiguos).
export function imagenesDe(inf) {
  inf.imagenes ||= {};
  for (const d of IMAGENES_RIC18) inf.imagenes[d.id] ||= { aplica: d.aplica, fotos: [], obs: '' };
  return inf.imagenes;
}
// Instalación nueva sin energía: solo se trabaja la etapa 1 (devuelve 1); en otro caso todo (0).
export const etapaActiva = (inf) => (esNueva(inf) && inf.energia === 'sin' ? 1 : 0);
// etapa: 0 = todo el informe; 1 o 2 = solo esa etapa (en una ampliación siempre es todo).
// Documental e inspección visual van en la etapa 1; pruebas funcionales en la etapa 2.
const en = (inf, etapa, de) => !etapa || !esNueva(inf) || de === etapa;
export const ensayosDe = (inf, etapa = 0) => ENSAYOS.filter((e) => en(inf, etapa, e.etapa));
export const conDocumental = (inf, etapa = 0) => en(inf, etapa, 1);
export const conFuncional = (inf, etapa = 0) => en(inf, etapa, 2);

// ---------- Evaluación ----------
// Resultado: 'P' (pasa), 'F' (no pasa), 'NA' (no aplica), '' (pendiente).
// Devuelve { res, criterio, auto, extra } para una fila de circuito.
export function evaluarFila(ensayoId, fila = {}, circuito, tablero, informe) {
  const manual = { res: fila.res || '', criterio: ENSAYOS.find((e) => e.id === ensayoId).criterio, auto: false };
  switch (ensayoId) {
    case 'ais': {
      const nivel = AISLAMIENTO.find((a) => a.id === (tablero.ensayos.ais.nivel || 'hasta500'));
      const vals = ['fn', 'fpe', 'npe', 'ff'].map((k) => numMed(fila[k])).filter((v) => v !== null);
      const criterio = `≥ ${String(nivel.minMOhm).replace('.', ',')} MΩ a ${nivel.ensayoV} V DC (Tabla 19.1)`;
      if (!vals.length) return { res: '', criterio, auto: true };
      const min = Math.min(...vals);
      return { res: min >= nivel.minMOhm ? 'P' : 'F', criterio, auto: true, extra: { min } };
    }
    case 'zs': {
      const lim = zsMaximo({ esquema: informe.obra.esquema, curva: circuito.curva, In: circuito.In, dobleDif: tablero.dobleDif });
      const v = numMed(fila.valor);
      if (!lim) return { ...manual, criterio: 'Sin valor tabulado para esta protección: evaluar Zs ≤ U0 / Ia' };
      const criterio = `Zs ≤ ${String(lim.max).replace('.', ',')} Ω — ${lim.ref}`;
      if (v === null) return { res: '', criterio, auto: true };
      return { res: v <= lim.max ? 'P' : 'F', criterio, auto: true, extra: { max: lim.max } };
    }
    case 'dif': {
      const idn = num(circuito.idn);
      if (!idn) return { res: 'NA', criterio: 'Circuito sin protector diferencial', auto: true };
      const i = numMed(fila.valor), t = numMed(fila.t);
      const criterio = `I disparo ≤ ${idn} mA (Anexo 19.3)` + ` · t ≤ ${DIF_TIEMPO_MS} ms a IΔn (ref. IEC 61008-1)`;
      if (i === null && t === null) return { res: fila.res || '', criterio, auto: i !== null };
      const okI = i === null || i <= idn, okT = t === null || t <= DIF_TIEMPO_MS;
      return { res: okI && okT ? 'P' : 'F', criterio, auto: true };
    }
    case 'caida': {
      const v = numMed(fila.valor);
      const criterio = `≤ ${CAIDA.total} % total en el punto más desfavorable (${CAIDA.ref})`;
      if (v === null) return { res: '', criterio, auto: true };
      return { res: v <= CAIDA.total ? 'P' : 'F', criterio, auto: true };
    }
    default:
      return manual; // cont, pol: resultado manual
  }
}

// Ensayos de un valor por tablero.
export function evaluarTablero(ensayoId, ens, tablero, informe) {
  if (ensayoId === 'pat') {
    const ra = numMed(ens.valor), limP = numMed(ens.limite);
    const idns = tablero.circuitos.map((c) => num(c.idn)).filter(Boolean);
    let lim = limP, criterio;
    if (limP !== null) criterio = `R ≤ ${String(limP).replace('.', ',')} Ω (límite del proyecto)`;
    else if (idns.length && informe.obra.esquema !== 'TN-S') {
      lim = Math.floor(50 / (Math.max(...idns) / 1000));
      criterio = `RA · IΔn ≤ 50 V → RA ≤ ${lim} Ω con IΔn ${Math.max(...idns)} mA (RIC N°19, 7.6.4.2)`;
    } else criterio = 'Indicar límite del proyecto para evaluar automáticamente';
    if (ra === null || lim === null) return { res: ens.res || '', criterio, auto: lim !== null };
    return { res: ra <= lim ? 'P' : 'F', criterio, auto: true };
  }
  return { res: ens.res || '', criterio: ENSAYOS.find((e) => e.id === ensayoId).criterio, auto: false };
}

// Resultado global de un ensayo en un tablero.
export function resultadoEnsayo(e, tablero, informe) {
  const ens = tablero.ensayos[e.id];
  if (!ens || !ens.aplica) return 'NA';
  if (e.tipo === 'tablero') return evaluarTablero(e.id, ens, tablero, informe).res;
  const rs = tablero.circuitos.map((c) => evaluarFila(e.id, ens.filas[c.id], c, tablero, informe).res);
  if (rs.includes('F')) return 'F';
  if (rs.length && rs.every((r) => r === 'P' || r === 'NA') && rs.includes('P')) return 'P';
  if (rs.length && rs.every((r) => r === 'NA')) return 'NA';
  return '';
}

export function resumen(inf, etapa = 0) {
  let total = 0, ok = 0, fallas = 0, pend = 0;
  const contar = (r) => { if (r === 'NA') return; total++; if (r === 'P' || r === 'C') ok++; else if (r === 'F' || r === 'NC') fallas++; else pend++; };
  if (conDocumental(inf, etapa)) {
    Object.values(inf.documental).forEach((d) => contar(d.estado));
    Object.values(inf.inspeccion).forEach((d) => contar(d.estado));
  }
  inf.tableros.forEach((t) => ensayosDe(inf, etapa).forEach((e) => contar(resultadoEnsayo(e, t, inf))));
  if (conFuncional(inf, etapa)) inf.funcional.forEach((f) => contar(f.estado));
  if (conFuncional(inf, etapa)) puntosLux(inf).forEach((p) => contar(p.res));
  return { total, ok, fallas, pend };
}

// Lista de no conformidades (para conclusiones y recordatorio de 7.1.6).
export function noConformidades(inf, etapa = 0) {
  const out = [];
  if (conDocumental(inf, etapa)) {
    for (const d of DOCUMENTAL) if (inf.documental[d.id]?.estado === 'NC') out.push(`${d.id} ${d.texto}`);
    for (const d of INSPECCION) if (inf.inspeccion[d.id]?.estado === 'NC') out.push(`${d.id} ${d.texto}`);
  }
  for (const t of inf.tableros) for (const e of ensayosDe(inf, etapa)) if (resultadoEnsayo(e, t, inf) === 'F') out.push(`${t.nombre}: ${e.corto} (${e.ref})`);
  if (conFuncional(inf, etapa)) for (const f of inf.funcional) if (f.estado === 'F') out.push(`Prueba funcional: ${f.punto}`);
  if (conFuncional(inf, etapa)) for (const p of puntosLux(inf)) if (p.res === 'F') out.push(`Iluminación: ${p.texto} (${p.ref})`);
  return out;
}

// Puntos no conformes ('mal') o pendientes ('pend') con su ubicación en la app, para saltar a ellos desde el resumen.
// Usa los mismos criterios que resumen().
export function puntosPorEstado(inf, tipo, etapa = 0) {
  const quiere = (r) => (tipo === 'mal' ? r === 'F' || r === 'NC' : r === '' || r === undefined);
  const out = [];
  if (conDocumental(inf, etapa)) {
    for (const d of DOCUMENTAL) if (quiere(inf.documental[d.id]?.estado)) out.push({ texto: `${d.id} ${d.texto}`, grupo: 'Revisión documental', tab: 'documental', ancla: `it-documental-${d.id}` });
    for (const d of INSPECCION) if (quiere(inf.inspeccion[d.id]?.estado)) out.push({ texto: `${d.id} ${d.texto}`, grupo: 'Inspección visual', tab: 'inspeccion', ancla: `it-inspeccion-${d.id}` });
  }
  for (const t of inf.tableros) for (const e of ensayosDe(inf, etapa)) if (quiere(resultadoEnsayo(e, t, inf))) {
    const c = e.tipo === 'circuito' ? t.circuitos.find((c) => quiere(evaluarFila(e.id, t.ensayos[e.id].filas[c.id], c, t, inf).res)) : null;
    out.push({ texto: `${e.corto}${c ? ` — ${c.nombre}` : ''}`, grupo: `Ensayos · ${t.nombre}`, tab: 'ensayos', tablero: t.id, ancla: c ? `fila-${e.id}-${c.id}` : `ens-${e.id}` });
  }
  if (conFuncional(inf, etapa)) inf.funcional.forEach((f) => { if (quiere(f.estado)) out.push({ texto: f.punto || 'Punto sin nombre', grupo: 'Pruebas funcionales', tab: 'funcional', ancla: `fn-${f.id}` }); });
  if (conFuncional(inf, etapa)) puntosLux(inf).forEach((p) => { if (quiere(p.res)) out.push({ texto: p.texto, grupo: 'Iluminación', tab: 'iluminacion', ancla: p.ancla }); });
  return out;
}

// Todas las fotos referenciadas por un informe (para respaldo y borrado).
export function fotosDe(inf) {
  const ids = [...inf.fotosObra];
  Object.values(inf.inspeccion).forEach((d) => ids.push(...(d.fotos || [])));
  inf.funcional.forEach((f) => ids.push(...(f.fotos || [])));
  inf.tableros.forEach((t) => { ids.push(...t.fotos); Object.values(t.ensayos).forEach((e) => { ids.push(...(e.fotos || [])); Object.values(e.filas || {}).forEach((f) => ids.push(...(f.fotos || []))); }); });
  Object.values(inf.imagenes || {}).forEach((d) => ids.push(...(d.fotos || [])));
  const il = inf.iluminacion;
  if (il) [...il.recintos, ...il.emergencia].forEach((x) => ids.push(...(x.fotos || [])));
  return ids.filter(Boolean);
}

// ---------- Iluminación (RIC N°19, 7.1.3.11) ----------
export function iluminacionDe(inf) {
  inf.iluminacion ||= { aplica: true, recintos: [], emAplica: false, aut2h: false, emergencia: [] };
  return inf.iluminacion;
}
export const nuevoRecinto = () => ({ id: 'r_' + uid(), nombre: '', tipo: 'pasillo', emReq: '', lecturas: '', obs: '', fotos: [] });
export const nuevaEmergencia = () => ({ id: 'e_' + uid(), ubicacion: '', tipo: 'evac', lux: '', luxNormal: '', autonomia: '', res: '', obs: '', fotos: [] });

// Lecturas del luxómetro separadas por espacio, ";" o "/" (la coma es decimal). Devuelve Ēm (promedio), Emín y U0.
export function lecturasLux(txt) {
  const v = String(txt || '').trim().split(/[\s;/]+/).map((x) => numMed(x)).filter((x) => x !== null);
  if (!v.length) return null;
  const em = v.reduce((a, b) => a + b, 0) / v.length, min = Math.min(...v);
  return { n: v.length, em, min, u0: em ? min / em : 0 };
}
export const fmtLux = (x, d = 1) => (x === null || x === undefined ? '' : (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ','));

export function evaluarRecinto(r) {
  const t = RECINTO[r.tipo] || RECINTO.otro;
  const L = lecturasLux(r.lecturas);
  if (t.em === null) return { res: L ? 'P' : '', criterio: 'Sin nivel mínimo exigido: solo registro', L };
  const em = t.em === 0 ? num(r.emReq) : t.em, u0 = t.u0 || null;
  if (!em) return { res: '', criterio: 'Indica el Ēm exigido según RIC N°10, Anexo 10.1', L };
  const conU = u0 && L && L.n > 1;
  const criterio = `Ēm ≥ ${em} lux${conU ? ` y U0 ≥ ${fmtLux(u0, 2)}` : ''} — RIC N°10, Anexo 10.1`;
  if (!L) return { res: '', criterio, L };
  return { res: L.em >= em && (!conU || L.u0 >= u0) ? 'P' : 'F', criterio, L };
}

export function evaluarEmergencia(e, il) {
  const t = EMERGENCIA_LUX[e.tipo] || EMERGENCIA_LUX.evac;
  let min = t.min;
  if (e.tipo === 'riesgo') min = Math.max(15, (num(e.luxNormal) || 0) * 0.1);
  const aut = t.aut ? (il?.aut2h && e.tipo !== 'anti' ? 2 : t.aut) : 0;
  const partes = [];
  if (min !== null) partes.push(`≥ ${fmtLux(min)} lux`);
  if (aut) partes.push(`autonomía ≥ ${aut} h`);
  const criterio = `${min === null ? 'Enciende al cortar la alimentación normal' : ''}${min === null && aut ? '; ' : ''}${partes.join(' y ')} — RIC N°08, Tabla 8.3`;
  if (min === null) return { res: e.res || '', criterio, manual: true };
  const lux = numMed(e.lux), a = num(e.autonomia);
  if (lux === null) return { res: '', criterio };
  return { res: lux >= min && (!aut || a === null || a >= aut * 60) ? 'P' : 'F', criterio };
}

// Puntos de iluminación evaluados (para resumen, no conformidades y lista "Ir").
export function puntosLux(inf) {
  const il = inf.iluminacion;
  if (!il) return [];
  const out = [];
  if (il.aplica) il.recintos.forEach((r) => out.push({ texto: r.nombre || (RECINTO[r.tipo] || RECINTO.otro).n, res: evaluarRecinto(r).res, ref: 'RIC N°10, Anexo 10.1', ancla: `lux-${r.id}` }));
  if (il.emAplica) il.emergencia.forEach((e) => out.push({ texto: `Emergencia: ${e.ubicacion || (EMERGENCIA_LUX[e.tipo] || EMERGENCIA_LUX.evac).n}`, res: evaluarEmergencia(e, il).res, ref: 'RIC N°08, Tabla 8.3', ancla: `lux-${e.id}` }));
  return out;
}
