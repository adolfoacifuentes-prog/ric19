// Genera el informe A4 como HTML imprimible y abre el diálogo de impresión ("Guardar como PDF").
import { esc, fechaCL, urlFoto, textoSobre, fmt } from './util.js';
import { DOCUMENTAL, INSPECCION, ENSAYOS, ETAPAS, AISLAMIENTO, REF_INFORME, IMAGENES_RIC18, FOTO_POR_CIRCUITO, RECINTO, EMERGENCIA_LUX, ipcc } from './normas.js';
import { evaluarFila, evaluarTablero, resultadoEnsayo, resumen, noConformidades, numMed, esNueva, ensayosDe, conDocumental, conFuncional, imagenesDe, evaluarRecinto, evaluarEmergencia, fmtLux } from './modelo.js';

const TXT = { P: 'Cumple', F: 'No cumple', NA: 'N/A', C: 'Conforme', NC: 'No conforme', '': 'Pendiente' };
const CLS = { P: 'ok', C: 'ok', F: 'mal', NC: 'mal', NA: 'na', '': 'pend' };
const r = (v) => `<span class="r r-${CLS[v ?? '']}">${TXT[v ?? '']}</span>`;
const fila = (k, v) => `<tr><th>${k}</th><td>${esc(v) || '—'}</td></tr>`;
const parrafos = (t) => esc(t).split(/\n+/).filter(Boolean).map((p) => `<p>${p}</p>`).join('');

// parte: 0 = informe completo; 1 o 2 = solo esa etapa (instalación nueva).
export async function generarPDF(inf, perfil, parte = 0) {
  const nueva = esNueva(inf);
  if (!nueva) parte = 0;
  const color = perfil.color || '#1F4E79', letra = textoSobre(color);
  const o = inf.obra, ins = inf.instalador, emp = perfil.empresa;
  const fotosAnexo = []; // otras fotos (inspección, tableros, funcional, obra): { id, titulo }
  const addFotos = (ids, titulo, lista = fotosAnexo) => (ids || []).forEach((id, i) => lista.push({ id, titulo: ids.length > 1 ? `${titulo} (${i + 1})` : titulo }));
  let sec = 0;
  const barra = (t) => `<h2 class="sec">${++sec}. ${t}</h2>`;

  if (parte !== 2) addFotos(inf.fotosObra, 'Ejecución de la instalación');
  const logo = emp.logo && inf.empresaAplica ? await urlFoto(emp.logo) : '';
  const firma = perfil.firma ? await urlFoto(perfil.firma) : '';
  const res = resumen(inf, parte), nc = noConformidades(inf, parte);

  let html = `
  <header class="cab">
    ${logo ? `<img src="${logo}" class="logo" alt="">` : ''}
    <div class="cab-txt"><h1>Informe de verificación ${inf.verificacion === 'inicial' ? 'inicial' : 'periódica'}</h1>
      ${parte === 1 ? '<h2 class="parte">Instalación nueva — Informe inicial sin energía (para la declaración TE1)</h2>' : parte ? `<h2 class="parte">${ETAPAS[parte].nombre}</h2>` : nueva ? '<h2 class="parte">Instalación nueva — Informe completo, sin y con energía (etapas 1 y 2)</h2>' : ''}
      <p>Inspección, pruebas y ensayos según Pliego Técnico Normativo RIC N°19 — Puesta en servicio (SEC)</p></div>
    <table class="cab-folio"><tr><th>Folio</th><td>${esc(inf.folio)}${parte ? `-P${parte}` : ''}</td></tr>
      ${nueva && parte !== 2 ? `<tr><th>Fecha etapa 1</th><td>${fechaCL(o.fecha)}</td></tr>` : ''}
      ${nueva && parte !== 1 ? `<tr><th>Fecha etapa 2</th><td>${fechaCL(o.fechaEtapa2) || '—'}</td></tr>` : ''}
      ${!nueva ? `<tr><th>Fecha</th><td>${fechaCL(o.fecha)}</td></tr>` : ''}
      <tr><th>Estado</th><td>${inf.estado === 'finalizado' ? 'Finalizado' : 'Borrador'}</td></tr></table>
  </header>

  ${barra('Antecedentes de la instalación')}
  <table class="kv">
    ${fila('Obra / proyecto', o.nombre)}${fila('Dirección', [o.direccion, o.comuna].filter(Boolean).join(', '))}
    ${fila('Propietario / mandante', [o.propietario, o.rutPropietario].filter(Boolean).join(' — RUT '))}
    ${fila('Tipo de instalación', o.tipo)}${fila('Alcance', nueva ? 'Instalación nueva' : 'Ampliación / modificación')}
    ${parte === 2 ? fila('Parte 1 del informe', `Folio ${inf.folio}-P1, del ${fechaCL(o.fecha)} (inspección y ensayos sin energía)`) : ''}${fila('Potencia instalada', o.potencia ? `${o.potencia} kW` : '')}
    ${fila('Sistema de tensión', o.tension === '380' ? '380/220 V trifásico' : '220 V monofásico')}${fila('Esquema de conexión a tierra', o.esquema)}
    ${o.gps ? fila('Coordenadas GPS', `${o.gps.lat.toFixed(6)}, ${o.gps.lng.toFixed(6)}`) : ''}
    ${fila('Tableros verificados', inf.tableros.map((t) => t.nombre).join(', '))}
  </table>

  ${barra('Instalador eléctrico responsable')}
  <table class="kv">${fila('Nombre', ins.nombre)}${fila('RUT', ins.rut)}${fila('Licencia SEC', ins.licencia)}${fila('Contacto', [ins.telefono, ins.correo].filter(Boolean).join(' · '))}
  ${inf.empresaAplica && emp.nombre ? fila('Empresa', [emp.nombre, emp.rut && `RUT ${emp.rut}`, emp.direccion, emp.correo, emp.web].filter(Boolean).join(' · ')) : ''}</table>

  ${barra('Instrumentos utilizados')}
  ${inf.instrumentos.length ? `<table class="t"><thead><tr><th>Instrumento / modelo</th><th>Función</th><th>N° serie</th><th>Certificado calibración</th><th>Vence</th></tr></thead><tbody>
    ${inf.instrumentos.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.funcion)}</td><td>${esc(x.serie)}</td><td>${esc(x.certificado)}</td><td>${fechaCL(x.vence)}</td></tr>`).join('')}</tbody></table>
    <p class="nota">Instrumentos según IEC 61557 (RIC N°19, 7.1.2).</p>` : '<p class="nota">No se registraron instrumentos.</p>'}

  ${inf.memoria ? `${barra('Descripción de la instalación y alcance')}${parrafos(inf.memoria)}` : ''}

  ${conDocumental(inf, parte) ? `${barra('Revisión documental del proyecto (RIC N°19, 6.2)')}
  <table class="t"><thead><tr><th class="w-id">Punto</th><th>Verificación</th><th class="w-res">Resultado</th><th>Observación</th></tr></thead><tbody>
  ${DOCUMENTAL.map((d) => `<tr><td>${d.id}</td><td>${esc(d.texto)}</td><td>${r(inf.documental[d.id].estado)}</td><td>${esc(inf.documental[d.id].obs)}</td></tr>`).join('')}</tbody></table>

  ${barra('Inspección visual (RIC N°19, 6.3)')}
  <table class="t"><thead><tr><th class="w-id">Punto</th><th>Comprobación</th><th class="w-res">Resultado</th><th>Observación</th></tr></thead><tbody>
  ${INSPECCION.map((d) => { const it = inf.inspeccion[d.id]; addFotos(it.fotos, `Inspección ${d.id}`); return `<tr><td>${d.id}</td><td>${esc(d.texto)}</td><td>${r(it.estado)}</td><td>${esc(it.obs)}</td></tr>`; }).join('')}</tbody></table>` : ''}

  ${barra(`Pruebas y ensayos por tablero (RIC N°19, 7)${parte ? ` — ${ETAPAS[parte].nombre}` : ''}`)}`;

  for (const t of inf.tableros) {
    addFotos(t.fotos, `${t.nombre}`);
    html += `<div class="tablero"><h3>${esc(t.nombre)}${t.ubicacion ? ` — ${esc(t.ubicacion)}` : ''}</h3>
      <table class="t"><thead><tr><th>Circuito</th><th>Descripción</th><th>Protección</th><th>Diferencial</th></tr></thead><tbody>
      ${t.circuitos.map((c) => `<tr><td>${esc(c.nombre)}</td><td>${esc(c.descripcion)}</td><td>Curva ${c.curva} · ${c.In} A</td><td>${Number(c.idn) ? `${c.idn} mA` : '—'}</td></tr>`).join('')}</tbody></table>
      <table class="t resumen-ens"><thead><tr><th class="w-id">N°</th><th>Ensayo</th><th>Referencia</th><th class="w-res">Resultado</th></tr></thead><tbody>
      ${ensayosDe(inf, parte).map((e) => `<tr><td>${e.n}</td><td>${e.nombre}${nueva && !parte ? ` <small>(etapa ${e.etapa})</small>` : ''}</td><td>${e.ref}</td><td>${r(resultadoEnsayo(e, t, inf))}</td></tr>`).join('')}</tbody></table>`;
    for (const e of ensayosDe(inf, parte)) {
      const ens = t.ensayos[e.id];
      if (!ens.aplica) continue;
      html += `<div class="ens"><h4>${e.n}. ${e.nombre} <small>${e.ref}</small></h4>`;
      if (e.tipo === 'circuito') {
        const tri = o.tension === '380';
        const cols = e.id === 'ais' ? ['F–N (MΩ)', 'F–PE (MΩ)', 'N–PE (MΩ)', ...(tri ? ['F–F (MΩ)'] : [])]
          : e.id === 'dif' ? ['I disparo (mA)', 't (ms)'] : e.id === 'zs' ? ['Zs (Ω)', 'Ipcc (A)'] : e.id === 'pol' ? [] : [`Valor${e.unidad ? ` (${e.unidad})` : ''}`];
        if (e.id === 'ais') { const n = AISLAMIENTO.find((a) => a.id === (ens.nivel || 'hasta500')); html += `<p class="nota">Tensión de ensayo ${n.ensayoV} V DC durante 1 minuto — ${esc(n.texto)} (Tabla 19.1, 7.3.2).</p>`; }
        html += `<table class="t"><thead><tr><th>Circuito</th>${cols.map((c) => `<th>${c}</th>`).join('')}<th>Criterio</th><th class="w-res">Resultado</th></tr></thead><tbody>`;
        for (const c of t.circuitos) {
          const f = ens.filas[c.id] || {}, ev = evaluarFila(e.id, f, c, t, inf);
          const vals = e.id === 'ais' ? ['fn', 'fpe', 'npe', ...(tri ? ['ff'] : [])].map((k) => f[k])
            : e.id === 'dif' ? [f.valor, f.t] : e.id === 'zs' ? [f.valor, numMed(f.valor) ? Math.round(ipcc(numMed(f.valor))) : ''] : e.id === 'pol' ? [] : [f.valor];
          html += `<tr><td>${esc(c.nombre)}</td>${vals.map((v) => `<td class="num">${esc(v ?? '') || '—'}</td>`).join('')}<td class="crit">${esc(ev.criterio)}</td><td>${r(ev.res)}</td></tr>`;
        }
        html += '</tbody></table>';
      } else {
        const ev = evaluarTablero(e.id, ens, t, inf);
        html += `<table class="t"><thead><tr><th>Valor medido</th>${e.id === 'pat' ? '<th>Método</th>' : ''}<th>Criterio</th><th class="w-res">Resultado</th></tr></thead><tbody>
          <tr><td class="num">${ens.valor ? `${esc(ens.valor)} ${e.unidad}` : '—'}</td>${e.id === 'pat' ? `<td>${esc(ens.metodo || '')}</td>` : ''}<td class="crit">${esc(ev.criterio)}</td><td>${r(ev.res)}</td></tr></tbody></table>`;
      }
      if (ens.obs) html += `<p class="obs">Obs.: ${esc(ens.obs)}</p>`;
      html += '</div>';
    }
    html += '</div>';
  }

  html += `${conFuncional(inf, parte) ? `${barra('Pruebas de funcionalidad (RIC N°19, 7.11)')}
  ${inf.funcional.length ? `<table class="t"><thead><tr><th>Punto verificado</th><th class="w-res">Resultado</th><th>Observación</th></tr></thead><tbody>
  ${inf.funcional.map((f) => { addFotos(f.fotos, `Prueba funcional: ${f.punto}`); return `<tr><td>${esc(f.punto)}</td><td>${r(f.estado)}</td><td>${esc(f.obs)}</td></tr>`; }).join('')}</tbody></table>` : '<p class="nota">Sin pruebas funcionales registradas.</p>'}` : ''}

  ${(() => {
    const il = inf.iluminacion;
    if (!conFuncional(inf, parte) || !il) return '';
    const rec = il.aplica ? il.recintos : [], em = il.emAplica ? il.emergencia : [];
    if (!rec.length && !em.length) return '';
    let h = barra('Medición de niveles de iluminación (RIC N°19, 7.1.3.11)');
    if (rec.length) h += `<p class="nota">Niveles mínimos según RIC N°10, Anexo 10.1 (Ēm: iluminancia media mantenida; U0: uniformidad Emín/Ēm).</p>
      <table class="t"><thead><tr><th>Recinto</th><th>Tipo / tarea</th><th>Lecturas (lux)</th><th>Ēm (lux)</th><th>Emín</th><th>U0</th><th>Criterio</th><th class="w-res">Resultado</th></tr></thead><tbody>
      ${rec.map((x) => { const ev = evaluarRecinto(x), L = ev.L; return `<tr><td>${esc(x.nombre) || '—'}</td><td>${esc((RECINTO[x.tipo] || RECINTO.otro).n)}</td><td class="num">${esc(x.lecturas) || '—'}</td><td class="num">${L ? fmtLux(L.em, 0) : '—'}</td><td class="num">${L ? fmtLux(L.min, 0) : '—'}</td><td class="num">${L && L.n > 1 ? fmtLux(L.u0, 2) : '—'}</td><td class="crit">${esc(ev.criterio)}</td><td>${r(ev.res)}</td></tr>${x.obs ? `<tr><td colspan="8" class="obs">Obs.: ${esc(x.obs)}</td></tr>` : ''}`; }).join('')}</tbody></table>`;
    if (em.length) h += `<h4>Iluminación de emergencia y señalética de evacuación (RIC N°08, Tabla 8.3)</h4>
      ${il.aut2h ? '<p class="nota">Edificio de más de 5 pisos o recinto asistencial/educacional: autonomía de evacuación 2 h.</p>' : ''}
      <table class="t"><thead><tr><th>Ubicación</th><th>Tipo</th><th>Medido (lux)</th><th>Autonomía (min)</th><th>Criterio</th><th class="w-res">Resultado</th></tr></thead><tbody>
      ${em.map((x) => { const ev = evaluarEmergencia(x, il); return `<tr><td>${esc(x.ubicacion) || '—'}</td><td>${esc((EMERGENCIA_LUX[x.tipo] || EMERGENCIA_LUX.evac).n)}</td><td class="num">${esc(x.lux) || '—'}</td><td class="num">${esc(x.autonomia) || '—'}</td><td class="crit">${esc(ev.criterio)}</td><td>${r(ev.res)}</td></tr>${x.obs ? `<tr><td colspan="6" class="obs">Obs.: ${esc(x.obs)}</td></tr>` : ''}`; }).join('')}</tbody></table>`;
    return h;
  })()}

  ${barra('Resumen de resultados')}
  <table class="t resumen"><tr><th>Puntos evaluados</th><th>Conformes</th><th>No conformes</th><th>Pendientes</th></tr>
  <tr><td>${res.total}</td><td>${res.ok}</td><td>${res.fallas}</td><td>${res.pend}</td></tr></table>
  ${nc.length ? `<p><b>No conformidades detectadas:</b></p><ul>${nc.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="nota">RIC N°19, 8.1.2.2: toda falta u omisión debe corregirse antes de declarar la conformidad. RIC N°19, 7.1.6: tras corregir, se repiten el ensayo fallido y los anteriores afectados.</p>` : ''}

  ${barra('Conclusión')}
  ${!nueva ? parrafos(inf.conclusion) || '<p>—</p>'
    : parte ? parrafos(inf[`conclusionE${parte}`]) || '<p>—</p>'
    : [1, 2].map((et) => `<h4>${ETAPAS[et].nombre}</h4>${parrafos(inf[`conclusionE${et}`]) || '<p>—</p>'}`).join('')}
  ${inf.observaciones && parte !== 1 ? `<h4>Observaciones y recomendaciones</h4>${parrafos(inf.observaciones)}` : ''}

  <div class="firma">
    ${firma ? `<img src="${firma}" alt="firma">` : '<div class="linea-firma"></div>'}
    <p><b>${esc(ins.nombre)}</b><br>${[ins.rut && `RUT ${esc(ins.rut)}`, `Instalador eléctrico autorizado SEC ${esc(ins.licencia)}`].filter(Boolean).join(' · ')}</p>
  </div>
  <p class="nota pie-legal">${parte === 1 ? 'Informe inicial: inspección y ensayos realizables sin energía. Los ensayos con la instalación energizada se registran en el informe completo, una vez conectado el empalme. '
    : parte === 2 ? `Parte 2 de 2: complementa la Parte 1 (folio ${esc(inf.folio)}-P1). ` : ''}Este informe registra la verificación ${inf.verificacion === 'inicial' ? 'inicial' : 'periódica'} exigida por ${REF_INFORME}. No reemplaza la declaración de puesta en servicio ante la Superintendencia.</p>`;

  // Informe de imágenes: A) instalación ejecutada (RIC N°18, 6.4.2), B) mediciones en el orden de los ensayos, C) otras.
  const grupos = [];
  if (parte !== 2) {
    const im = imagenesDe(inf);
    for (const d of IMAGENES_RIC18) {
      const it = im[d.id];
      if (!it.aplica || !it.fotos.length) continue;
      const l = []; addFotos(it.fotos, d.id, l);
      grupos.push({ cap: 'A', titulo: `${d.id} ${d.grupo ? `${d.grupo}: ` : ''}${d.texto}`, obs: it.obs, fotos: l });
    }
  }
  for (const e of ensayosDe(inf, parte)) {
    const varios = inf.tableros.length > 1;
    for (const t of inf.tableros) {
      const ens = t.ensayos[e.id];
      if (!ens.aplica) continue;
      const l = [];
      if (FOTO_POR_CIRCUITO.includes(e.id)) for (const c of t.circuitos) addFotos(ens.filas[c.id]?.fotos, `Circuito ${c.nombre}${c.descripcion ? ` — ${c.descripcion}` : ''}`, l);
      addFotos(ens.fotos, e.corto, l);
      if (l.length) grupos.push({ cap: 'B', titulo: `${e.n}. ${e.nombre}${varios ? ` — ${t.nombre}` : ''}`, fotos: l });
    }
  }
  const il = inf.iluminacion;
  if (il && conFuncional(inf, parte)) {
    const l = [];
    if (il.aplica) il.recintos.forEach((x) => addFotos(x.fotos, `Iluminación: ${x.nombre || (RECINTO[x.tipo] || RECINTO.otro).n}`, l));
    if (il.emAplica) il.emergencia.forEach((x) => addFotos(x.fotos, `Emergencia: ${x.ubicacion || (EMERGENCIA_LUX[x.tipo] || EMERGENCIA_LUX.evac).n}`, l));
    if (l.length) grupos.push({ cap: 'B', titulo: 'Medición de niveles de iluminación (7.1.3.11)', fotos: l });
  }
  if (fotosAnexo.length) grupos.push({ cap: 'C', titulo: 'Inspección visual, tableros y pruebas', fotos: fotosAnexo });
  if (grupos.length) {
    const CAP = { A: 'A. Instalación ejecutada (RIC N°18, 6.4.2)', B: 'B. Registro de mediciones (RIC N°19, 7)', C: 'C. Otras imágenes' };
    html += `<section class="anexo"><h2 class="sec">Anexo — Informe de imágenes (RIC N°18, 6.4)</h2>`;
    let cap = '';
    for (const g of grupos) {
      if (g.cap !== cap) { cap = g.cap; html += `<h3 class="cap-img">${CAP[cap]}</h3>`; }
      html += `<div class="grupo-img"><h4>${esc(g.titulo)}</h4>${g.obs ? `<p class="obs">Obs.: ${esc(g.obs)}</p>` : ''}<div class="grilla">`;
      for (const f of g.fotos) html += `<figure><img src="${await urlFoto(f.id)}" alt=""><figcaption>${esc(f.titulo)}</figcaption></figure>`;
      html += '</div></div>';
    }
    html += '</section>';
  }

  // Montar e imprimir
  let cont = document.getElementById('impresion');
  if (!cont) { cont = document.createElement('div'); cont.id = 'impresion'; document.body.appendChild(cont); }
  cont.style.setProperty('--c', color); cont.style.setProperty('--ct', letra);
  cont.innerHTML = html;
  await Promise.all([...cont.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((ok) => { img.onload = img.onerror = ok; }))));
  const titulo = document.title;
  document.title = `${inf.folio}${parte ? `-P${parte}` : ''} ${o.nombre || ''}`.trim();
  document.body.classList.add('imprimiendo');
  const fin = () => { document.body.classList.remove('imprimiendo'); document.title = titulo; window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin);
  setTimeout(() => window.print(), 50);
}
