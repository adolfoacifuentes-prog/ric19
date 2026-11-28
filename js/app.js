import { db, pedirPersistencia } from './db.js';
import { $, $$, esc, uid, ahora, hoy, fechaCL, fechaHoraCL, leerRuta, escribirRuta, guardarFoto, cargarFotos, urlFoto, rutValido, rutFormato, avisar, preguntar, elegir, descargar, blobADataURL, dataURLABlob, textoSobre, folio, num } from './util.js';
import { DOCUMENTAL, INSPECCION, ENSAYOS, ETAPAS, ALCANCES, ENERGIAS, METODOS_PAT, IMAGENES_RIC18, FOTO_POR_CIRCUITO, RECINTOS_LUX, EMERGENCIA_LUX, CONCLUSIONES_E1, AISLAMIENTO, CURVAS, CORRIENTES, CONCLUSIONES, TIPOS_INSTALACION, ZONAS_RAPIDAS, FUNCIONAL_SUGERIDOS, ipcc } from './normas.js';
import { nuevoInforme, nuevoTablero, nuevoCircuito, evaluarFila, evaluarTablero, resultadoEnsayo, resumen, noConformidades, fotosDe, numMed, puntosPorEstado, esNueva, ensayosDe, etapaActiva, imagenesDe, iluminacionDe, nuevoRecinto, nuevaEmergencia, evaluarRecinto, evaluarEmergencia, fmtLux } from './modelo.js';
import { generarPDF } from './pdf.js';

const st = { perfil: null, inf: null, tab: 'obra', tablero: null, filtro: 'todos', buscar: '', timer: null };
const main = () => $('#app');

const TABS = [
  ['obra', '1. Obra'], ['instalador', '2. Instalador'], ['documental', '3. Documental'], ['inspeccion', '4. Inspección'],
  ['ensayos', '5. Ensayos'], ['funcional', '6. Funcional'], ['iluminacion', '7. Iluminación'], ['imagenes', '8. Imágenes'], ['cierre', '9. Cierre y PDF'],
];
const COLORES = ['#1F4E79', '#0B6E4F', '#7A1F1F', '#B45309', '#374151', '#4C1D95', '#0E7490', '#9CA3AF', '#FACC15', '#A7F3D0'];

function perfilVacio() {
  return {
    id: 'perfil',
    instalador: { nombre: '', rut: '', licencia: 'Clase A', profesion: '', telefono: '', correo: '', direccion: '' },
    firma: null,
    empresa: { aplica: false, nombre: '', rut: '', direccion: '', correo: '', web: '', logo: null },
    color: '#1F4E79',
    instrumentos: [],
  };
}

// ---------- Guardado ----------
function programarGuardado() {
  clearTimeout(st.timer);
  st.timer = setTimeout(guardarAhora, 400);
}
async function guardarAhora() {
  clearTimeout(st.timer);
  if (st.inf) { st.inf.actualizado = ahora(); await db.guardar('informes', st.inf); }
}
const guardarPerfil = () => db.guardar('ajustes', st.perfil);

// ---------- Piezas de interfaz ----------
const RES = { P: ['Cumple', 'ok'], F: ['No cumple', 'mal'], NA: ['N/A', 'na'], C: ['Conforme', 'ok'], NC: ['No conforme', 'mal'], '': ['Pendiente', 'pend'] };
const badge = (r) => `<span class="badge b-${RES[r ?? ''][1]}">${RES[r ?? ''][0]}</span>`;

function campo(etq, ruta, obj, { tipo = 'text', ph = '', ayuda = '', clase = '', attrs = '', prefijo = 'b' } = {}) {
  const v = leerRuta(obj, ruta) ?? '';
  const ctl = tipo === 'textarea'
    ? `<textarea data-${prefijo}="${ruta}" placeholder="${esc(ph)}" rows="5" ${attrs}>${esc(v)}</textarea>`
    : `<input type="${tipo}" data-${prefijo}="${ruta}" value="${esc(v)}" placeholder="${esc(ph)}" ${attrs}>`;
  return `<label class="campo ${clase}"><span>${etq}</span>${ctl}${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;
}
function selector(etq, ruta, obj, opciones, { prefijo = 'b', clase = '' } = {}) {
  const v = String(leerRuta(obj, ruta) ?? '');
  return `<label class="campo ${clase}"><span>${etq}</span><select data-${prefijo}="${ruta}">${opciones.map((o) => {
    const [val, txt] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(val)}" ${String(val) === v ? 'selected' : ''}>${esc(txt)}</option>`;
  }).join('')}</select></label>`;
}
// Botones de opción única (segmentado). Al tocar el activo se limpia, salvo con fijo (siempre debe haber uno elegido).
function segmento(ruta, obj, opciones, { prefijo = 'b', fijo = false } = {}) {
  const v = leerRuta(obj, ruta) ?? '';
  return `<div class="seg">${opciones.map(([val, txt, cls = '']) =>
    `<button type="button" class="${cls} ${v === val ? 'on' : ''}" data-acc="set" data-${prefijo}="${ruta}" data-v="${esc(val)}"${fijo ? ' data-fijo="1"' : ''}>${txt}</button>`).join('')}</div>`;
}
function fotos(ruta, ids = [], max = 4, prefijo = 'b') {
  const puede = ids.length < max;
  return `<div class="fotos">
    ${ids.map((id) => `<figure><img data-foto="${id}" alt="foto"><button type="button" class="x" data-acc="quitarFoto" data-${prefijo}="${ruta}" data-id="${id}" aria-label="Quitar foto">×</button></figure>`).join('')}
    ${puede ? `<button type="button" class="foto-add" data-acc="foto" data-${prefijo}="${ruta}" data-max="${max}" data-cam="1">📷<span>Cámara</span></button>
    <button type="button" class="foto-add" data-acc="foto" data-${prefijo}="${ruta}" data-max="${max}">🖼<span>Galería</span></button>` : ''}
    <small class="cuenta">${ids.length} / ${max} fotos</small>
  </div>`;
}

// ---------- Inicio ----------
async function vistaInicio() {
  const lista = (await db.todos('informes')).sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  const datos = lista.map((i) => ({ i, r: resumen(i, etapaActiva(i)) }));
  const q = st.buscar.toLowerCase();
  const vis = datos.filter(({ i, r }) =>
    (st.filtro === 'todos' || (st.filtro === 'borrador' && i.estado !== 'finalizado') || (st.filtro === 'finalizado' && i.estado === 'finalizado') || (st.filtro === 'fallas' && r.fallas > 0)) &&
    (!q || [i.folio, i.obra.nombre, i.obra.direccion, i.obra.comuna, i.obra.propietario].join(' ').toLowerCase().includes(q)));
  const nFin = lista.filter((i) => i.estado === 'finalizado').length;
  const nombre = st.perfil.instalador.nombre;
  main().innerHTML = `
  <header class="portada">
    <div class="marca"><div class="logo-app">⚡</div><div><h1>Verificación RIC N°19</h1><p>${nombre ? esc(nombre) : 'Informes de verificación inicial'}</p></div></div>
    <button class="btn-claro" data-acc="ir" data-h="#/perfil">👤 Perfil</button>
    <div class="stats">
      <div><b>${lista.length}</b><span>Informes</span></div>
      <div><b>${lista.length - nFin}</b><span>En curso</span></div>
      <div><b class="t-mal">${datos.filter((d) => d.r.fallas).length}</b><span>Con fallas</span></div>
      <div><b class="t-ok">${nFin}</b><span>Finalizados</span></div>
    </div>
  </header>
  <section class="cuerpo">
    <button class="btn-grande" data-acc="nuevo">＋ Nuevo informe RIC N°19</button>
    ${!nombre ? `<div class="nota">Completa tu <a href="#/perfil">perfil de instalador</a> una vez: nombre, RUT, licencia, firma e instrumentos se cargarán en cada informe.</div>` : ''}
    <input class="buscar" type="search" id="buscar" placeholder="Buscar por folio, obra, dirección, comuna o propietario…" value="${esc(st.buscar)}">
    <div class="chips">${[['todos', 'Todos'], ['borrador', 'En curso'], ['finalizado', 'Finalizados'], ['fallas', 'Con fallas']].map(([k, t]) =>
      `<button class="chip ${st.filtro === k ? 'on' : ''}" data-acc="filtro" data-v="${k}">${t}</button>`).join('')}</div>
    <div class="tarjetas">
      ${vis.map(({ i, r }) => `
      <article class="tarjeta ${r.fallas ? 'con-fallas' : ''}">
        <div class="fila-sup"><span class="folio">${esc(i.folio)}</span>${i.estado === 'finalizado' ? '<span class="badge b-ok">Finalizado</span>' : '<span class="badge b-pend">En curso</span>'}</div>
        <h3>${esc(i.obra.nombre || 'Obra sin nombre')}</h3>
        <p class="sub">${esc([i.obra.direccion, i.obra.comuna].filter(Boolean).join(', ') || 'Sin dirección')}</p>
        <p class="sub"><span class="badge-alc">${ALCANCES[i.alcance || 'ampliacion'].nombre}</span>${esNueva(i) ? ` <span class="badge-alc">${(ENERGIAS[i.energia] || ENERGIAS.con).nombre}</span>` : ''}${esNueva(i) && !etapaActiva(i) ? ' ' + [1, 2].map((et) => { const re = resumen(i, et); return `${ETAPAS[et].corto}: ${re.fallas ? '✖ con fallas' : re.pend ? `${re.pend} pend.` : '✔ completa'}`; }).join(' · ') : ''}</p>
        <p class="sub">${esc(i.obra.tipo)} · ${i.obra.tension === '380' ? '380 V trifásico' : '220 V monofásico'}${i.obra.potencia ? ` · ${esc(i.obra.potencia)} kW` : ''} · ${i.tableros.length} tablero(s)</p>
        <div class="barra-res"><span class="t-ok">✔ ${r.ok}</span><span class="t-mal">✖ ${r.fallas}</span><span class="t-pend">… ${r.pend}</span></div>
        ${etapaActiva(i) === 1 ? `<button class="btn-continuar" data-acc="continuarCompleto" data-id="${i.id}">⚡ Continuar con informe completo<small>Empalme conectado: agregar las mediciones con energía</small></button>` : ''}
        <div class="acciones">
          <small>Act. ${fechaHoraCL(i.actualizado)}</small>
          <button class="btn-sec" data-acc="duplicar" data-id="${i.id}" title="Duplicar">⧉</button>
          <button class="btn-sec peligro" data-acc="borrar" data-id="${i.id}" title="Borrar">🗑</button>
          <button class="btn" data-acc="abrir" data-id="${i.id}">Abrir</button>
        </div>
      </article>`).join('') || `<p class="vacio">${lista.length ? 'Sin resultados para el filtro.' : 'Aún no hay informes. Crea el primero.'}</p>`}
    </div>
    <div class="respaldo">
      <h4>Respaldo</h4>
      <p>Los informes y fotos se guardan solo en este dispositivo. Exporta un respaldo de vez en cuando, o para pasarlos a otro equipo.</p>
      <button class="btn-sec" data-acc="exportar">⬇ Exportar respaldo</button>
      <label class="btn-sec">⬆ Importar respaldo<input type="file" accept=".json,application/json" id="importar" hidden></label>
    </div>
  </section>`;
  $('#buscar').addEventListener('input', (e) => { st.buscar = e.target.value; const pos = e.target.selectionStart; vistaInicio().then(() => { const b = $('#buscar'); b.focus(); b.setSelectionRange(pos, pos); }); });
  $('#importar').addEventListener('change', importar);
}

// ---------- Perfil ----------
async function vistaPerfil() {
  const p = st.perfil;
  const fondo = p.color, letra = textoSobre(p.color);
  main().innerHTML = `
  <header class="barra"><button class="atras" data-acc="ir" data-h="#/">←</button><div><small>Datos guardados en este dispositivo</small><h2>Perfil del instalador</h2></div></header>
  <section class="cuerpo">
    <div class="card"><h3>1. Instalador autorizado SEC</h3>
      ${campo('Nombre completo', 'instalador/nombre', p, { prefijo: 'p' })}
      <div class="dos">${campo('RUT', 'instalador/rut', p, { prefijo: 'p', ph: '12.345.678-9', ayuda: rutAyuda(p.instalador.rut) })}
      ${selector('Clase de licencia SEC', 'instalador/licencia', p, ['Clase A', 'Clase B', 'Clase C', 'Clase D'], { prefijo: 'p' })}</div>
      ${campo('Profesión / título', 'instalador/profesion', p, { prefijo: 'p', ph: 'Ej: Técnico en electricidad' })}
      <div class="dos">${campo('Teléfono', 'instalador/telefono', p, { prefijo: 'p', tipo: 'tel' })}${campo('Correo', 'instalador/correo', p, { prefijo: 'p', tipo: 'email' })}</div>
      ${campo('Dirección', 'instalador/direccion', p, { prefijo: 'p' })}
    </div>
    <div class="card"><h3>2. Firma</h3>
      <p class="ayuda">Dibuja tu firma con el dedo o sube una foto/PNG. Se imprime al final de cada informe.</p>
      ${p.firma ? `<div class="firma-vista"><img data-foto="${p.firma}" alt="firma"><button class="btn-sec peligro" data-acc="quitarFirma">Quitar firma</button></div>` : ''}
      <canvas id="pad" width="600" height="220" class="pad"></canvas>
      <div class="fila-btn"><button class="btn-sec" data-acc="limpiarPad">Limpiar</button><button class="btn" data-acc="guardarPad">Guardar firma dibujada</button>
      <label class="btn-sec">Subir imagen<input type="file" accept="image/*" id="firmaArchivo" hidden></label></div>
    </div>
    <div class="card"><h3>3. Empresa y color del informe</h3>
      <div class="vista-barra" style="background:${fondo};color:${letra}">VISTA PREVIA DE LA BARRA DEL PDF</div>
      <div class="colores">${COLORES.map((c) => `<button class="color ${c === p.color ? 'on' : ''}" style="background:${c}" data-acc="color" data-v="${c}" aria-label="${c}"></button>`).join('')}
        <label class="color-libre">Otro <input type="color" id="colorLibre" value="${p.color}"></label></div>
      <label class="check"><input type="checkbox" data-p="empresa/aplica" ${p.empresa.aplica ? 'checked' : ''}> Incluir datos de la empresa en el PDF</label>
      <div class="logo-fila">${p.empresa.logo ? `<img data-foto="${p.empresa.logo}" class="logo-vista" alt="logo"><button class="btn-sec peligro" data-acc="quitarLogo">Quitar logo</button>` : '<span class="ayuda">Sin logo</span>'}
        <label class="btn-sec">Subir logo<input type="file" accept="image/*" id="logoArchivo" hidden></label></div>
      ${campo('Nombre o razón social', 'empresa/nombre', p, { prefijo: 'p' })}
      <div class="dos">${campo('RUT empresa', 'empresa/rut', p, { prefijo: 'p', ayuda: rutAyuda(p.empresa.rut) })}${campo('Sitio web', 'empresa/web', p, { prefijo: 'p' })}</div>
      <div class="dos">${campo('Dirección', 'empresa/direccion', p, { prefijo: 'p' })}${campo('Correo', 'empresa/correo', p, { prefijo: 'p', tipo: 'email' })}</div>
    </div>
    <div class="card"><h3>4. Instrumentos</h3>
      <p class="ayuda">Los instrumentos activos se copian a cada informe nuevo (RIC N°19, 7.1.2: deben cumplir IEC 61557).</p>
      ${instrumentosHTML(p.instrumentos, 'p', true)}
      <button class="btn-sec" data-acc="addInstr" data-donde="perfil">＋ Agregar instrumento</button>
    </div>
    <p class="ayuda centro">Los cambios se guardan automáticamente.</p>
  </section>`;
  iniciarPad();
  $('#firmaArchivo').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; p.firma = await guardarFoto(f, { lado: 800 }); await guardarPerfil(); vistaPerfil(); });
  $('#logoArchivo').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; p.empresa.logo = await guardarFoto(f, { lado: 600, calidad: 0.9 }); await guardarPerfil(); vistaPerfil(); });
  $('#colorLibre').addEventListener('change', async (e) => { p.color = e.target.value; await guardarPerfil(); vistaPerfil(); });
  cargarFotos(main());
}
const rutAyuda = (r) => (!r ? '' : rutValido(r) ? '✔ RUT válido' : '✖ RUT no válido (dígito verificador)');

function instrumentosHTML(lista, prefijo, conActivo) {
  const base = prefijo === 'p' ? 'instrumentos' : 'instrumentos';
  const obj = prefijo === 'p' ? st.perfil : st.inf;
  if (!lista.length) return '<p class="vacio">Sin instrumentos registrados.</p>';
  return lista.map((x, i) => `<div class="instr">
    <div class="dos">${campo('Instrumento / modelo', `${base}/${i}/nombre`, obj, { prefijo, ph: 'Ej: Fluke 1664 FC' })}${campo('Función', `${base}/${i}/funcion`, obj, { prefijo, ph: 'Ej: Multifunción IEC 61557' })}</div>
    <div class="tres">${campo('N° de serie', `${base}/${i}/serie`, obj, { prefijo })}${campo('Certificado calibración', `${base}/${i}/certificado`, obj, { prefijo })}${campo('Vence calibración', `${base}/${i}/vence`, obj, { prefijo, tipo: 'date' })}</div>
    <div class="fila-btn">${conActivo ? `<label class="check"><input type="checkbox" data-${prefijo}="${base}/${i}/activo" ${x.activo !== false ? 'checked' : ''}> Usar en informes nuevos</label>` : ''}
    <button class="btn-sec peligro" data-acc="quitarInstr" data-i="${i}" data-donde="${prefijo === 'p' ? 'perfil' : 'informe'}">Quitar</button></div>
  </div>`).join('');
}

// ---------- Firma (pad) ----------
function iniciarPad() {
  const c = $('#pad'); if (!c) return;
  const ctx = c.getContext('2d');
  ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#0b2545';
  let dib = false, usado = false;
  const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)]; };
  c.addEventListener('pointerdown', (e) => { dib = true; usado = true; c.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); });
  c.addEventListener('pointermove', (e) => { if (dib) { ctx.lineTo(...pos(e)); ctx.stroke(); } });
  c.addEventListener('pointerup', () => { dib = false; });
  c._usado = () => usado;
}

// ---------- Informe ----------
async function vistaInforme(id, tab) {
  if (!st.inf || st.inf.id !== id) { st.inf = await db.leer('informes', id); st.tablero = null; }
  if (!st.inf) { location.hash = '#/'; return; }
  st.tab = tabsDe(st.inf).some(([k]) => k === tab) ? tab : 'obra';
  const inf = st.inf;
  main().innerHTML = `
  <header class="barra">
    <button class="atras" data-acc="ir" data-h="#/">←</button>
    <div class="titulo"><small>${esc(inf.folio)}${inf.estado === 'finalizado' ? ' · FINALIZADO' : ''}</small><h2>${esc(inf.obra.nombre || 'Obra sin nombre')}</h2></div>
    <button class="btn-claro" data-acc="pdf">PDF</button>
  </header>
  <nav class="tabs">${tabsDe(inf).map(([k, t]) => `<a href="#/informe/${inf.id}/${k}" class="${k === st.tab ? 'on' : ''}">${t}</a>`).join('')}</nav>
  <section class="cuerpo" id="contenido">${({ obra: tabObra, instalador: tabInstalador, documental: tabDocumental, inspeccion: tabInspeccion, ensayos: tabEnsayos, funcional: tabFuncional, iluminacion: tabIluminacion, imagenes: tabImagenes, cierre: tabCierre })[st.tab](inf)}</section>`;
  $('.tabs a.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  cargarFotos(main());
}

// Sin energía no hay pruebas funcionales ni de iluminación: se ocultan esas pestañas.
const tabsDe = (inf) => TABS.filter(([k]) => !(['funcional', 'iluminacion'].includes(k) && etapaActiva(inf) === 1))
  .map(([k, t], i) => [k, t.replace(/^\d+\./, `${i + 1}.`)]);

function siguiente(tab) {
  const T = tabsDe(st.inf), i = T.findIndex(([k]) => k === tab);
  return T[i + 1] ? `<a class="btn-siguiente" href="#/informe/${st.inf.id}/${T[i + 1][0]}">Siguiente: ${T[i + 1][1]} →</a>` : '';
}

function tabObra(inf) {
  const g = inf.obra.gps;
  inf.verificacion = 'inicial'; // Nueva y ampliación son siempre verificación inicial (RIC N°19, 8.1).
  return `<div class="card"><h3>Antecedentes de la instalación</h3>
    <span class="etq">Tipo de informe</span>${segmento('alcance', inf, [[inf.alcance || 'ampliacion', ALCANCES[inf.alcance || 'ampliacion'].nombre]], { fijo: true })}
    <small class="ayuda">${esNueva(inf) ? 'Instalación nueva: indica si mides sin energía o con el empalme conectado.' : ALCANCES[inf.alcance || 'ampliacion'].detalle + '.'}</small>
    ${esNueva(inf) ? `${segmento('energia', inf, Object.entries(ENERGIAS).map(([k, a]) => [k, a.titulo]), { fijo: true })}<small class="ayuda">${(ENERGIAS[inf.energia] || ENERGIAS.con).detalle}.</small>` : ''}
    ${campo('Nombre de la obra o proyecto', 'obra/nombre', inf, { attrs: 'data-titulo="1"' })}
    ${campo('Dirección', 'obra/direccion', inf, { ph: 'Calle, número, sector' })}
    <div class="dos">${campo('Comuna', 'obra/comuna', inf)}${campo(esNueva(inf) ? 'Fecha etapa 1 (sin energía)' : 'Fecha de inspección', 'obra/fecha', inf, { tipo: 'date' })}</div>
    ${esNueva(inf) && !etapaActiva(inf) ? `<div class="dos"><span></span>${campo('Fecha etapa 2 (con energía)', 'obra/fechaEtapa2', inf, { tipo: 'date', ayuda: 'Cuando el empalme esté conectado' })}</div>` : ''}
    <div class="dos">${campo('Propietario / mandante', 'obra/propietario', inf)}${campo('RUT propietario', 'obra/rutPropietario', inf, { ayuda: rutAyuda(inf.obra.rutPropietario) })}</div>
    <div class="dos">${campo('Potencia instalada (kW)', 'obra/potencia', inf, { tipo: 'text', attrs: 'inputmode="decimal"', ph: 'Ej: 10,5' })}
    ${selector('Tipo de instalación', 'obra/tipo', inf, TIPOS_INSTALACION)}</div>
    <span class="etq">Sistema de tensión</span>${segmento('obra/tension', inf, [['220', '220 V monofásico'], ['380', '380/220 V trifásico']], { fijo: true })}
    <span class="etq">Esquema de conexión a tierra</span>${segmento('obra/esquema', inf, [['TN-S', 'TN-S'], ['TT', 'TT'], ['IT', 'IT']], { fijo: true })}
    <small class="ayuda">El esquema define el criterio de impedancia de bucle (Tabla 19.2.1 para TN; &lt; 80 Ω para TT) y de puesta a tierra.</small>
    <span class="etq">Coordenadas GPS</span>
    <div class="gps">${g ? `<span>📍 ${g.lat.toFixed(6)}, ${g.lng.toFixed(6)} (±${Math.round(g.acc)} m)</span> <a href="https://maps.google.com/?q=${g.lat},${g.lng}" target="_blank" rel="noopener">Ver mapa</a>` : '<span class="ayuda">Sin coordenadas</span>'}
      <button class="btn-sec" data-acc="gps">${g ? 'Actualizar' : 'Capturar'} GPS</button></div>
  </div>
  <div class="card"><h3>Registro fotográfico de ejecución</h3>
    <p class="ayuda">Etapas principales: tableros, protecciones, canalizaciones, empalme, etc. (RIC N°19, 8.1.2.3, punto 2).</p>
    ${fotos('fotosObra', inf.fotosObra, 12)}
  </div>${siguiente('obra')}`;
}

function tabInstalador(inf) {
  return `<div class="card"><h3>Instalador responsable</h3>
    <p class="ayuda">Se cargó desde tu perfil. Lo que cambies aquí aplica solo a este informe.</p>
    ${campo('Nombre', 'instalador/nombre', inf)}
    <div class="dos">${campo('RUT', 'instalador/rut', inf, { ayuda: rutAyuda(inf.instalador.rut) })}${selector('Licencia SEC', 'instalador/licencia', inf, ['Clase A', 'Clase B', 'Clase C', 'Clase D'])}</div>
    <div class="dos">${campo('Teléfono', 'instalador/telefono', inf)}${campo('Correo', 'instalador/correo', inf)}</div>
    <label class="check"><input type="checkbox" data-b="empresaAplica" ${inf.empresaAplica ? 'checked' : ''}> Imprimir datos de la empresa (se toman del perfil)</label>
  </div>
  <div class="card"><h3>Instrumentos utilizados</h3>
    <p class="ayuda">RIC N°19, 7.1.2: los instrumentos deben basar sus métodos en IEC 61557.</p>
    ${instrumentosHTML(inf.instrumentos, 'b', false)}
    <div class="fila-btn"><button class="btn-sec" data-acc="addInstr" data-donde="informe">＋ Agregar instrumento</button>
    <button class="btn-sec" data-acc="cargarInstr">Cargar los del perfil</button></div>
  </div>${siguiente('instalador')}`;
}

function checklist(lista, base, inf, conFotos) {
  return lista.map((d) => {
    const it = inf[base][d.id];
    return `<div class="item ${it.estado === 'NC' ? 'item-mal' : ''}" id="it-${base}-${d.id}">
      <div class="item-cab"><b>${d.id}</b><span>${esc(d.texto)}</span></div>
      ${segmento(`${base}/${d.id}/estado`, inf, [['C', 'Conforme', 'ok'], ['NC', 'No conforme', 'mal'], ['NA', 'N/A', 'na']])}
      ${campo('Observación', `${base}/${d.id}/obs`, inf, { ph: it.estado === 'NC' ? 'Describe la falta y su corrección' : 'Opcional' })}
      ${conFotos ? fotos(`${base}/${d.id}/fotos`, it.fotos, 4) : ''}
    </div>`;
  }).join('');
}
const marcarTodo = (base) => `<button class="btn-sec" data-acc="todoConforme" data-base="${base}">Marcar pendientes como Conforme</button>`;

function tabDocumental(inf) {
  return `<div class="card"><h3>Revisión documental del proyecto</h3>
    <p class="ayuda">RIC N°19, 6.2 y 8.1.1.3: la inspección constata que el proyecto y lo ejecutado cumplen el reglamento.</p>
    ${marcarTodo('documental')}${checklist(DOCUMENTAL, 'documental', inf, false)}
  </div>
  <div class="card"><h3>Memoria / descripción de la instalación</h3>
    <p class="ayuda">Alcance de la verificación, empalme, tableros, alimentadores y condiciones de la inspección.</p>
    ${campo('Descripción técnica', 'memoria', inf, { tipo: 'textarea', ph: 'Ej: Instalación interior habitacional de 7 kW, empalme monofásico aéreo, un tablero general con 6 circuitos…' })}
    <button class="btn-sec" data-acc="plantillaMemoria">Rellenar con plantilla</button>
  </div>${siguiente('documental')}`;
}

function tabInspeccion(inf) {
  return `<div class="card"><h3>Inspección visual</h3>
    <p class="ayuda">RIC N°19, 6.1 y 6.3: se realiza antes de energizar y precede a los ensayos. Comprobaciones mínimas:</p>
    ${marcarTodo('inspeccion')}${checklist(INSPECCION, 'inspeccion', inf, true)}
  </div>${siguiente('inspeccion')}`;
}

// ---------- Ensayos por tablero ----------
function tabEnsayos(inf) {
  if (!inf.tableros.length) inf.tableros.push(nuevoTablero('Tablero General (TG)', inf.obra.tension));
  const t = inf.tableros.find((x) => x.id === st.tablero) || inf.tableros[0];
  st.tablero = t.id;
  const ti = inf.tableros.indexOf(t);
  const tb = `tableros/${ti}`;
  return `<div class="card">
    <h3>Tableros de la instalación</h3>
    <p class="ayuda">RIC N°19, 8.1.2.3: los ensayos se informan por cada tablero. Orden de ejecución según 7.1.3.</p>
    <div class="chips">${inf.tableros.map((x) => `<button class="chip ${x.id === t.id ? 'on' : ''}" data-acc="verTablero" data-id="${x.id}">${esc(x.nombre)} ${badgeTablero(x, inf)}</button>`).join('')}</div>
    <details class="agregar"><summary>＋ Agregar tablero</summary>
      <div class="chips">${ZONAS_RAPIDAS.map((z) => `<button class="chip" data-acc="addTablero" data-v="${esc(z)}">${esc(z)}</button>`).join('')}</div>
      <div class="fila-btn"><input id="nuevoTablero" placeholder="Otro nombre (ej: Subtablero casino)"><button class="btn-sec" data-acc="addTablero">Crear</button></div>
    </details>
  </div>
  <div class="card">
    <div class="dos">${campo('Nombre del tablero', `${tb}/nombre`, inf)}${campo('Ubicación', `${tb}/ubicacion`, inf, { ph: 'Ej: Muro cocina, nicho' })}</div>
    <label class="check"><input type="checkbox" data-b="${tb}/dobleDif" data-reval="1" ${t.dobleDif ? 'checked' : ''}> Doble protección diferencial en el retorno de falla (máx. 300 mA) — permite Zs ≤ 80 Ω (7.6.6.4)</label>
    <h4>Circuitos del tablero</h4>
    <div class="tabla-scroll"><table class="circuitos"><thead><tr><th>Circuito</th><th>Descripción</th><th>Curva</th><th>In (A)</th><th>IΔn (mA)</th><th></th></tr></thead><tbody>
    ${t.circuitos.map((c, ci) => `<tr>
      <td><input data-b="${tb}/circuitos/${ci}/nombre" value="${esc(c.nombre)}" class="corto"></td>
      <td><input data-b="${tb}/circuitos/${ci}/descripcion" value="${esc(c.descripcion)}" placeholder="Alumbrado, enchufes…"></td>
      <td><select data-b="${tb}/circuitos/${ci}/curva" data-rerender="1">${CURVAS.map((k) => `<option ${k === c.curva ? 'selected' : ''}>${k}</option>`).join('')}</select></td>
      <td><select data-b="${tb}/circuitos/${ci}/In" data-rerender="1">${CORRIENTES.map((k) => `<option ${String(k) === String(c.In) ? 'selected' : ''}>${k}</option>`).join('')}</select></td>
      <td><select data-b="${tb}/circuitos/${ci}/idn" data-rerender="1">${[['0', 'Sin dif.'], ['10', '10'], ['30', '30'], ['100', '100'], ['300', '300'], ['500', '500']].map(([v, x]) => `<option value="${v}" ${String(c.idn) === v ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
      <td><button class="x-fila" data-acc="quitarCircuito" data-i="${ci}" aria-label="Quitar circuito">×</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="fila-btn"><button class="btn-sec" data-acc="addCircuito">＋ Agregar circuito</button>
    ${inf.tableros.length > 1 ? '<button class="btn-sec peligro" data-acc="quitarTablero">Quitar este tablero</button>' : ''}</div>
    <h4>Fotos del tablero</h4>${fotos(`${tb}/fotos`, t.fotos, 6)}
  </div>
  ${esNueva(inf)
    ? (etapaActiva(inf) ? [1] : [1, 2]).map((et) => `<h3 class="etapa-tit">${ETAPAS[et].nombre}<small>${ETAPAS[et].detalle}</small></h3>${ensayosDe(inf, et).map((e) => tarjetaEnsayo(e, t, ti, inf)).join('')}`).join('')
    : ENSAYOS.map((e) => tarjetaEnsayo(e, t, ti, inf)).join('')}
  <div class="nota">RIC N°19, 7.1.6: si un ensayo da resultado negativo, tras corregir la falla se repite ese ensayo y todos los anteriores que pudieran haberse visto afectados.</div>
  ${siguiente('ensayos')}`;
}
function badgeTablero(t, inf) {
  const rs = ENSAYOS.map((e) => resultadoEnsayo(e, t, inf));
  return rs.includes('F') ? '<i class="punto mal"></i>' : rs.every((r) => r === 'P' || r === 'NA') ? '<i class="punto ok"></i>' : '';
}

function tarjetaEnsayo(e, t, ti, inf) {
  const ens = t.ensayos[e.id];
  const ruta = `tableros/${ti}/ensayos/${e.id}`;
  const res = resultadoEnsayo(e, t, inf);
  let cuerpo = '';
  if (ens.aplica) {
    if (e.id === 'ais') cuerpo += selector('Tensión del circuito / ensayo (Tabla 19.1)', `${ruta}/nivel`, inf, AISLAMIENTO.map((a) => [a.id, `${a.texto} → ${a.ensayoV} V DC, mín. ${String(a.minMOhm).replace('.', ',')} MΩ`]));
    if (e.tipo === 'circuito') cuerpo += filasCircuito(e, t, ti, inf);
    else cuerpo += filaTablero(e, t, ti, inf);
    cuerpo += campo('Observación', `${ruta}/obs`, inf, { ph: 'Opcional' }) + fotos(`${ruta}/fotos`, ens.fotos, 4);
  }
  return `<div class="card ensayo ${res === 'F' ? 'ensayo-mal' : ''}" id="ens-${e.id}">
    <div class="ensayo-cab"><span class="n-ens">${e.n}</span><div><h4>${e.nombre}</h4><small>${e.ref}</small></div><span data-res="${t.id}|${e.id}">${badge(res)}</span></div>
    <label class="check"><input type="checkbox" data-b="${ruta}/aplica" data-rerender="1" ${ens.aplica ? 'checked' : ''}> Aplica en este tablero</label>
    ${cuerpo}</div>`;
}

function filasCircuito(e, t, ti, inf) {
  const base = `tableros/${ti}/ensayos/${e.id}/filas`;
  const tri = inf.obra.tension === '380';
  return `<div class="filas">${t.circuitos.map((c) => {
    const f = t.ensayos[e.id].filas[c.id] || {};
    const ev = evaluarFila(e.id, f, c, t, inf);
    const r = `${base}/${c.id}`;
    const num = (k, etq, u) => `<label class="campo mini"><span>${etq}</span><input inputmode="decimal" data-b="${r}/${k}" data-reval="1" value="${esc(f[k] ?? '')}" placeholder="${u}"></label>`;
    let inputs = '';
    if (e.id === 'ais') inputs = num('fn', 'F–N', 'MΩ') + num('fpe', 'F–PE', 'MΩ') + num('npe', 'N–PE', 'MΩ') + (tri ? num('ff', 'F–F', 'MΩ') : '');
    else if (e.id === 'dif') inputs = num('valor', 'I disparo', 'mA') + num('t', 'Tiempo', 'ms');
    else if (e.id === 'zs') inputs = num('valor', 'Zs medido', 'Ω') + `<span class="ipcc" data-ipcc="${t.id}|${c.id}">${ipccTxt(f.valor)}</span>`;
    else if (e.id === 'pol') inputs = '';
    else inputs = num('valor', `Valor${e.unidad ? ` (${e.unidad})` : ''}`, e.unidad);
    const manual = !ev.auto && ev.res !== 'NA';
    return `<div class="fila-c" id="fila-${e.id}-${c.id}">
      <div class="fila-c-cab"><b>${esc(c.nombre)}</b><small>${esc(c.descripcion || '')} · ${c.curva}${c.In} A${Number(c.idn) ? ` · ${c.idn} mA` : ''}</small><span data-fila="${t.id}|${e.id}|${c.id}">${badge(ev.res)}</span></div>
      <div class="fila-c-datos">${inputs}</div>
      <small class="criterio" data-crit="${t.id}|${e.id}|${c.id}">${esc(ev.criterio)}</small>
      ${manual ? segmento(`${r}/res`, inf, [['P', 'Cumple', 'ok'], ['F', 'No cumple', 'mal'], ['NA', 'N/A', 'na']]) : ''}
      ${FOTO_POR_CIRCUITO.includes(e.id) && ev.res !== 'NA' ? `<div class="foto-circ">${fotos(`${r}/fotos`, f.fotos || [], 2)}</div>` : ''}
    </div>`;
  }).join('')}</div>`;
}
const ipccTxt = (v) => { const z = numMed(v); return z ? `Ipcc ≈ ${Math.round(ipcc(z))} A` : ''; };

function filaTablero(e, t, ti, inf) {
  const ruta = `tableros/${ti}/ensayos/${e.id}`;
  const ens = t.ensayos[e.id];
  const ev = evaluarTablero(e.id, ens, t, inf);
  let html = '';
  if (e.id === 'pat') html += `<div class="dos">${campo('Resistencia medida RA (Ω)', `${ruta}/valor`, inf, { attrs: 'inputmode="decimal" data-reval="1"' })}${campo('Límite del proyecto (Ω, opcional)', `${ruta}/limite`, inf, { attrs: 'inputmode="decimal" data-reval="1"' })}</div>
    <span class="etq">Método de medición</span>${segmento(`${ruta}/metodo`, inf, esNueva(inf) ? METODOS_PAT.slice(0, 1) : METODOS_PAT)}
    ${esNueva(inf) ? '<small class="ayuda">Instalación nueva: método del 62 %. El de tenazas requiere la puesta a tierra conectada a la red (circuito cerrado).</small>' : ''}`;
  else if (e.unidad) html += campo(`Valor medido (${e.unidad}, opcional)`, `${ruta}/valor`, inf, { attrs: 'inputmode="decimal"' });
  html += `<small class="criterio" data-crit="${t.id}|${e.id}">${esc(ev.criterio)}</small>`;
  if (!ev.auto) html += segmento(`${ruta}/res`, inf, [['P', 'Cumple', 'ok'], ['F', 'No cumple', 'mal']]);
  return html;
}

// Actualiza resultados sin redibujar (para no perder el foco al escribir).
function refrescarEnsayos() {
  const inf = st.inf, t = inf.tableros.find((x) => x.id === st.tablero);
  if (!t) return;
  for (const e of ENSAYOS) {
    const span = $(`[data-res="${t.id}|${e.id}"]`);
    if (span) span.innerHTML = badge(resultadoEnsayo(e, t, inf));
    $(`#ens-${e.id}`)?.classList.toggle('ensayo-mal', resultadoEnsayo(e, t, inf) === 'F');
    if (e.tipo === 'circuito') for (const c of t.circuitos) {
      const ev = evaluarFila(e.id, t.ensayos[e.id].filas[c.id], c, t, inf);
      const s = $(`[data-fila="${t.id}|${e.id}|${c.id}"]`); if (s) s.innerHTML = badge(ev.res);
      const k = $(`[data-crit="${t.id}|${e.id}|${c.id}"]`); if (k) k.textContent = ev.criterio;
      if (e.id === 'zs') { const ip = $(`[data-ipcc="${t.id}|${c.id}"]`); if (ip) ip.textContent = ipccTxt(t.ensayos.zs.filas[c.id]?.valor); }
    } else {
      const k = $(`[data-crit="${t.id}|${e.id}"]`); if (k) k.textContent = evaluarTablero(e.id, t.ensayos[e.id], t, inf).criterio;
    }
  }
}

// Informe de imágenes (RIC N°18, 6.4): fotos de la instalación ejecutada, en el orden del pliego.
function tabImagenes(inf) {
  const im = imagenesDe(inf);
  const obligatorio = num(inf.obra.potencia) > 10 || /edificio|conjunto|reuni|explosiv/i.test(inf.obra.tipo);
  let grupo = '';
  const items = IMAGENES_RIC18.map((d, i) => {
    const it = im[d.id];
    const cab = d.grupo && d.grupo !== grupo ? `<h4 class="img-grupo">6.4.2.9 ${esc(d.grupo)}</h4>` : '';
    grupo = d.grupo || '';
    return `${cab}<div class="item ${it.aplica ? '' : 'item-na'}" id="img-${i}">
      <label class="check"><input type="checkbox" data-b="imagenes/${d.id}/aplica" data-rerender="1" ${it.aplica ? 'checked' : ''}> <b>${d.id}</b>&nbsp;${esc(d.texto)}</label>
      ${it.aplica ? `${fotos(`imagenes/${d.id}/fotos`, it.fotos, 6)}${campo('Observación', `imagenes/${d.id}/obs`, inf, { ph: 'Opcional' })}` : ''}
    </div>`;
  }).join('');
  // Fotos de mediciones: se toman en Ensayos; aquí solo se cuentan.
  const med = ensayosDe(inf, etapaActiva(inf)).map((e) => {
    let n = 0;
    for (const t of inf.tableros) { const ens = t.ensayos[e.id]; if (!ens?.aplica) continue; n += ens.fotos.length; Object.values(ens.filas || {}).forEach((f) => { n += f.fotos?.length || 0; }); }
    return `<li>${e.n}. ${esc(e.corto)}${FOTO_POR_CIRCUITO.includes(e.id) ? ' <small>(por circuito)</small>' : ''}: <b>${n}</b> foto(s)</li>`;
  }).join('');
  return `<div class="card"><h3>Informe de imágenes (RIC N°18, 6.4)</h3>
    <p class="ayuda">${obligatorio ? '<b>Obligatorio para esta obra.</b> ' : ''}6.4.1: se exige cuando el proyecto requiere memoria explicativa (potencia sobre 10 kW, edificios o conjuntos habitacionales, locales de reunión de personas o ambientes explosivos, o empalme en media tensión). Se hace antes de comunicar la puesta en servicio (TE1).</p>
    <p class="ayuda">6.4.2.12: las imágenes son una representación de la instalación en general, según el equipamiento que tenga; no es necesario detallar tablero o circuito. Desmarca lo que no exista en la obra.</p>
    ${items}
  </div>
  <div class="card"><h3>Fotos de las mediciones</h3>
    <p class="ayuda">Se toman en <b>5. Ensayos</b>: en continuidad, aislamiento y separación de circuitos, una foto por circuito (C01 a C${String(Math.max(...inf.tableros.map((t) => t.circuitos.length), 1)).padStart(2, '0')}); en los demás, en la tarjeta del ensayo. En el PDF van en el orden de los ensayos.</p>
    <ul class="lista-med">${med}</ul>
  </div>
  ${siguiente('imagenes')}`;
}

// Medición de niveles de iluminación (RIC N°19, 7.1.3.11): recintos (RIC N°10, Anexo 10.1) y emergencia (RIC N°08, Tabla 8.3).
function resLux(r) {
  const L = r.L;
  return L ? `Ēm ${fmtLux(L.em, 0)} lux · Emín ${fmtLux(L.min, 0)} lux${L.n > 1 ? ` · U0 ${fmtLux(L.u0, 2)}` : ''} (${L.n} punto${L.n > 1 ? 's' : ''})` : '';
}
function tabIluminacion(inf) {
  const il = iluminacionDe(inf);
  const opcRecinto = (sel) => RECINTOS_LUX.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(([k, n, em]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(n)}${em ? ` — ${em} lux` : ''}</option>`).join('')}</optgroup>`).join('');
  const recintos = il.recintos.map((r, i) => {
    const ev = evaluarRecinto(r), ruta = `iluminacion/recintos/${i}`;
    return `<div class="item ${ev.res === 'F' ? 'item-mal' : ''}" id="lux-${r.id}">
      <div class="fila-btn">${campo('Recinto', `${ruta}/nombre`, inf, { clase: 'crece', ph: 'Ej: Oficina 1, pasillo 2° piso' })}<span data-lux="${r.id}">${badge(ev.res)}</span><button class="x-fila" data-acc="quitarLux" data-lista="recintos" data-i="${i}" aria-label="Quitar">×</button></div>
      <label class="campo"><span>Tipo de recinto o tarea (RIC N°10, Anexo 10.1)</span><select data-b="${ruta}/tipo" data-rerender="1">${opcRecinto(r.tipo)}</select></label>
      ${r.tipo === 'otro' ? campo('Ēm exigido (lux)', `${ruta}/emReq`, inf, { attrs: 'inputmode="decimal" data-relux="1"', ph: 'Según Anexo 10.1' }) : ''}
      ${campo('Lecturas del luxómetro (lux)', `${ruta}/lecturas`, inf, { attrs: 'inputmode="decimal" data-relux="1"', ph: 'Ej: 320 285 340 310', ayuda: 'Uno o varios puntos separados por espacio; con 2 o más se calcula la uniformidad U0 = Emín/Ēm.' })}
      <small class="criterio" data-luxcrit="${r.id}">${esc(ev.criterio)}</small><small class="criterio" data-luxval="${r.id}">${resLux(ev)}</small>
      ${fotos(`${ruta}/fotos`, r.fotos, 2)}
      ${campo('Observación', `${ruta}/obs`, inf, { ph: 'Opcional' })}
    </div>`;
  }).join('');
  const emerg = il.emergencia.map((e, i) => {
    const ev = evaluarEmergencia(e, il), ruta = `iluminacion/emergencia/${i}`;
    return `<div class="item ${ev.res === 'F' ? 'item-mal' : ''}" id="lux-${e.id}">
      <div class="fila-btn">${campo('Ubicación', `${ruta}/ubicacion`, inf, { clase: 'crece', ph: 'Ej: Salida principal, escalera norte' })}<span data-lux="${e.id}">${badge(ev.res)}</span><button class="x-fila" data-acc="quitarLux" data-lista="emergencia" data-i="${i}" aria-label="Quitar">×</button></div>
      <label class="campo"><span>Tipo (RIC N°08, 10.7 y Tabla 8.3)</span><select data-b="${ruta}/tipo" data-rerender="1">${Object.entries(EMERGENCIA_LUX).map(([k, t]) => `<option value="${k}" ${k === e.tipo ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</select></label>
      ${ev.manual ? segmento(`${ruta}/res`, inf, [['P', 'Cumple', 'ok'], ['F', 'No cumple', 'mal']])
        : `<div class="dos">${campo('Iluminancia medida (lux)', `${ruta}/lux`, inf, { attrs: 'inputmode="decimal" data-relux="1"' })}${e.tipo === 'riesgo' ? campo('Iluminación normal del área (lux)', `${ruta}/luxNormal`, inf, { attrs: 'inputmode="decimal" data-relux="1"' }) : campo('Autonomía medida (min)', `${ruta}/autonomia`, inf, { attrs: 'inputmode="decimal" data-relux="1"', ph: 'Opcional' })}</div>`}
      <small class="criterio" data-luxcrit="${e.id}">${esc(ev.criterio)}</small>
      ${fotos(`${ruta}/fotos`, e.fotos, 2)}
      ${campo('Observación', `${ruta}/obs`, inf, { ph: 'Opcional' })}
    </div>`;
  }).join('');
  return `<div class="card"><h3>Medición de niveles de iluminación</h3>
    <p class="ayuda">RIC N°19, 7.1.3.11: niveles de iluminación en los distintos recintos y ensayos del sistema de iluminación de emergencia y/o señalética de evacuación. Mide con luxómetro corregido en coseno y sensibilidad espectral, tolerancia ≤ 10 % (RIC N°08, Anexo 8.2); regístralo en Instrumentos.</p>
    <label class="check"><input type="checkbox" data-b="iluminacion/aplica" data-rerender="1" ${il.aplica ? 'checked' : ''}> Medir niveles de iluminación en recintos</label>
    ${il.aplica ? `<p class="ayuda">Niveles mínimos (Ēm y U0) del RIC N°10, Anexo 10.1, exigibles en locales comerciales e industriales (RIC N°10, 5.3). En vivienda elige "sin exigencia" para dejar solo el registro.</p>
    ${recintos || '<p class="vacio">Sin recintos medidos.</p>'}
    <button class="btn-sec" data-acc="addLux" data-lista="recintos">＋ Agregar recinto</button>` : ''}
  </div>
  <div class="card"><h3>Iluminación de emergencia y señalética</h3>
    <label class="check"><input type="checkbox" data-b="iluminacion/emAplica" data-rerender="1" ${il.emAplica ? 'checked' : ''}> La instalación tiene iluminación de emergencia o señalética de evacuación</label>
    ${il.emAplica ? `<label class="check"><input type="checkbox" data-b="iluminacion/aut2h" data-rerender="1" ${il.aut2h ? 'checked' : ''}> Edificio de más de 5 pisos o recinto asistencial o educacional (autonomía de evacuación 2 h)</label>
    <p class="ayuda">Corta la alimentación normal y mide en el punto más alejado de la fuente. Recuperación: 50 % en 5 s y 100 % en 60 s (Tabla 8.3).</p>
    ${emerg || '<p class="vacio">Sin puntos medidos.</p>'}
    <button class="btn-sec" data-acc="addLux" data-lista="emergencia">＋ Agregar punto de emergencia</button>` : ''}
  </div>
  ${siguiente('iluminacion')}`;
}
// Actualiza resultados de iluminación sin redibujar (para no perder el foco al escribir).
function refrescarLux() {
  const il = st.inf?.iluminacion;
  if (!il) return;
  for (const r of il.recintos) {
    const ev = evaluarRecinto(r);
    const b = $(`[data-lux="${r.id}"]`); if (b) b.innerHTML = badge(ev.res);
    const c = $(`[data-luxcrit="${r.id}"]`); if (c) c.textContent = ev.criterio;
    const v = $(`[data-luxval="${r.id}"]`); if (v) v.textContent = resLux(ev);
    $(`#lux-${r.id}`)?.classList.toggle('item-mal', ev.res === 'F');
  }
  for (const e of il.emergencia) {
    const ev = evaluarEmergencia(e, il);
    const b = $(`[data-lux="${e.id}"]`); if (b) b.innerHTML = badge(ev.res);
    const c = $(`[data-luxcrit="${e.id}"]`); if (c) c.textContent = ev.criterio;
    $(`#lux-${e.id}`)?.classList.toggle('item-mal', ev.res === 'F');
  }
}

function tabFuncional(inf) {
  return `<div class="card"><h3>Pruebas de funcionalidad</h3>
    ${esNueva(inf) ? `<p class="ayuda"><b>${ETAPAS[2].nombre}:</b> se hacen con el empalme conectado.</p>` : ''}
    <p class="ayuda">RIC N°19, 7.11: equipos, motores, mandos, enclavamientos, monitoreo/control y dispositivos de protección.</p>
    ${inf.funcional.map((f, i) => `<div class="item ${f.estado === 'F' ? 'item-mal' : ''}" id="fn-${f.id}">
      <div class="fila-btn">${campo('Punto verificado', `funcional/${i}/punto`, inf, { clase: 'crece' })}<button class="x-fila" data-acc="quitarFuncional" data-i="${i}" aria-label="Quitar">×</button></div>
      ${segmento(`funcional/${i}/estado`, inf, [['P', 'Cumple', 'ok'], ['F', 'No cumple', 'mal'], ['NA', 'N/A', 'na']])}
      ${campo('Observación', `funcional/${i}/obs`, inf)}
      ${fotos(`funcional/${i}/fotos`, f.fotos, 4)}
    </div>`).join('')}
    <div class="chips">${FUNCIONAL_SUGERIDOS.filter((s) => !inf.funcional.some((f) => f.punto === s)).map((s) => `<button class="chip" data-acc="addFuncional" data-v="${esc(s)}">＋ ${esc(s)}</button>`).join('')}
    <button class="chip" data-acc="addFuncional" data-v="">＋ Otro punto</button></div>
  </div>${siguiente('funcional')}`;
}

// Lista de puntos no conformes o pendientes, agrupada, con botón para ir a cada uno.
function listaPuntos(inf, tipo, etapa = 0) {
  const puntos = puntosPorEstado(inf, tipo, etapa);
  const grupos = {};
  puntos.forEach((p) => (grupos[p.grupo] ||= []).push(p));
  return `<div class="lista-puntos ${tipo}"><h4>${tipo === 'mal' ? 'No conformes' : 'Pendientes'} (${puntos.length})</h4>
    ${Object.entries(grupos).map(([g, ps]) => `<p class="grupo">${esc(g)}</p>${ps.map((p) =>
      `<button class="punto-ir" data-acc="irA" data-tab="${p.tab}" data-tablero="${p.tablero || ''}" data-ancla="${esc(p.ancla)}"><span>${esc(p.texto)}</span><b>Ir →</b></button>`).join('')}`).join('')}
  </div>`;
}

// Resumen de una etapa (0 = todo): contadores, listas para ir a cada punto y avisos.
function bloqueResumen(inf, etapa = 0) {
  const r = resumen(inf, etapa), nc = noConformidades(inf, etapa);
  const k = (t) => `${t}-${etapa}`;
  return `<div class="stats claro"><div><b>${r.total}</b><span>Puntos</span></div><div><b class="t-ok">${r.ok}</b><span>Conformes</span></div>
      <button class="stat-btn ${st.lista === k('mal') ? 'on' : ''}" data-acc="verLista" data-v="${k('mal')}" ${r.fallas ? '' : 'disabled'}><b class="t-mal">${r.fallas}</b><span>No conformes ${r.fallas ? '▾' : ''}</span></button>
      <button class="stat-btn ${st.lista === k('pend') ? 'on' : ''}" data-acc="verLista" data-v="${k('pend')}" ${r.pend ? '' : 'disabled'}><b class="t-pend">${r.pend}</b><span>Pendientes ${r.pend ? '▾' : ''}</span></button></div>
    ${st.lista === k('mal') && nc.length ? listaPuntos(inf, 'mal', etapa) : ''}
    ${st.lista === k('pend') && r.pend ? listaPuntos(inf, 'pend', etapa) : ''}
    ${nc.length ? `<div class="nota mal">${nc.length} no conformidad(es). RIC N°19, 8.1.2.2: toda falta debe corregirse antes de declarar la conformidad de la instalación. Toca "No conformes" para ir a cada una.</div>` : ''}
    ${r.pend ? `<div class="nota">Quedan ${r.pend} punto(s) pendientes. Toca "Pendientes" para ir a cada uno y marcarlo como Conforme, No conforme o N/A.</div>` : ''}
    ${!r.pend && !r.fallas && r.total ? '<div class="nota ok">✔ Todos los puntos están conformes.</div>' : ''}`;
}
const chipsConclusion = (lista, campoDestino) => `<div class="chips col">${lista.map((c, i) => `<button class="chip" data-acc="conclusion" data-campo="${campoDestino}" data-i="${i}">＋ ${esc(c)}</button>`).join('')}</div>`;
const btnFinalizar = (inf) => (inf.estado === 'finalizado'
  ? `<p>Informe finalizado. <button class="btn-sec" data-acc="reabrir">Volver a editar</button></p>`
  : `<button class="btn-sec" data-acc="finalizar">✔ Marcar como FINALIZADO</button>`);
const AYUDA_PDF = '<p class="ayuda">Se abre el diálogo de impresión: elige "Guardar como PDF". El PDF no reemplaza la declaración ante la SEC (TE1).</p>';

function tabCierre(inf) {
  if (!esNueva(inf)) {
    return `<div class="card"><h3>Resumen de la verificación</h3>${bloqueResumen(inf)}</div>
  <div class="card"><h3>Conclusión</h3>
    ${chipsConclusion(CONCLUSIONES, 'conclusion')}
    ${campo('Conclusión de la verificación', 'conclusion', inf, { tipo: 'textarea' })}
    ${campo('Observaciones y recomendaciones', 'observaciones', inf, { tipo: 'textarea' })}
  </div>
  <div class="card"><h3>Emitir informe</h3>${btnFinalizar(inf)}
    <button class="btn-grande" data-acc="pdf" data-parte="0">🖨 Generar PDF A4</button>${AYUDA_PDF}</div>`;
  }
  // Instalación nueva: informe inicial (solo sin energía, para el TE1) e informe completo (sin y con energía).
  const e1 = `<div class="card"><h3>${ETAPAS[1].nombre}</h3>
    <p class="ayuda">${ETAPAS[1].detalle}: revisión documental, inspección visual y ${ensayosDe(inf, 1).map((e) => e.corto.toLowerCase()).join(', ')}.</p>
    ${bloqueResumen(inf, 1)}
    <h4>Conclusión de la etapa 1</h4>${chipsConclusion(CONCLUSIONES_E1, 'conclusionE1')}
    ${campo('Conclusión etapa 1', 'conclusionE1', inf, { tipo: 'textarea' })}
    <button class="btn-grande" data-acc="pdf" data-parte="1">🖨 PDF informe inicial (sin energía) — para el TE1</button>
  </div>`;
  if (etapaActiva(inf) === 1) {
    return `${e1}${AYUDA_PDF}
  <div class="card"><h3>¿Ya conectaron el empalme?</h3>
    <p class="ayuda">Al pasar a <b>con energía</b> se agregan las mediciones de la etapa 2 y las pruebas funcionales. Lo medido sin energía se conserva y el informe completo incluirá ambas etapas.</p>
    <button class="btn-grande" data-acc="set" data-b="energia" data-v="con" data-fijo="1">⚡ Empalme conectado: pasar a con energía</button>
  </div>`;
  }
  return `${e1}
  <div class="card"><h3>${ETAPAS[2].nombre}</h3>
    <p class="ayuda">${ETAPAS[2].detalle}: ${ensayosDe(inf, 2).map((e) => e.corto.toLowerCase()).join(', ')} y pruebas funcionales.${inf.obra.fechaEtapa2 ? '' : ' Indica la fecha de la etapa 2 en la pestaña Obra.'}</p>
    ${bloqueResumen(inf, 2)}
    <h4>Conclusión de la etapa 2</h4>${chipsConclusion(CONCLUSIONES, 'conclusionE2')}
    ${campo('Conclusión etapa 2', 'conclusionE2', inf, { tipo: 'textarea' })}
    <p class="ayuda">Esta etapa se imprime dentro del informe completo, junto con la etapa 1.</p>
  </div>
  <div class="card"><h3>Informe completo — sin y con energía (final del proyecto)</h3>
    <p class="ayuda">Une la etapa 1 (sin energía) y la etapa 2 (con energía) en un solo documento, con las conclusiones de ambas.</p>
    ${bloqueResumen(inf, 0)}
    ${campo('Observaciones y recomendaciones', 'observaciones', inf, { tipo: 'textarea' })}
    ${btnFinalizar(inf)}
    <button class="btn-grande" data-acc="pdf" data-parte="0">🖨 PDF informe completo (sin y con energía)</button>${AYUDA_PDF}
  </div>`;
}

// ---------- Acciones ----------
const acciones = {
  ir: (b) => { location.hash = b.dataset.h; },
  async nuevo() {
    const alcance = await elegir('¿Qué tipo de instalación vas a verificar?', Object.entries(ALCANCES).map(([v, a]) => ({ v, titulo: a.nombre, detalle: a.detalle })));
    if (!alcance) return;
    let energia = 'sin';
    if (alcance === 'nueva') {
      energia = await elegir('Instalación nueva: ¿qué vas a medir?', Object.entries(ENERGIAS).map(([v, a]) => ({ v, titulo: a.titulo, detalle: a.detalle })));
      if (!energia) return;
    }
    const i = nuevoInforme(st.perfil, alcance, energia); await db.guardar('informes', i); st.inf = i; location.hash = `#/informe/${i.id}/obra`;
  },
  abrir: (b) => { location.hash = `#/informe/${b.dataset.id}/obra`; },
  // Instalación nueva ya con empalme: pasa el mismo informe a "con energía" para completar la etapa 2.
  async continuarCompleto(b) {
    const i = await db.leer('informes', b.dataset.id);
    if (!i || !(await preguntar('¿Le conectaron el empalme? Se agregarán las mediciones con energía y las pruebas funcionales. Lo medido sin energía se conserva.', { si: 'Continuar' }))) return;
    i.energia = 'con';
    if (!i.obra.fechaEtapa2) i.obra.fechaEtapa2 = hoy();
    i.actualizado = ahora(); await db.guardar('informes', i); st.inf = i;
    location.hash = `#/informe/${i.id}/ensayos`;
  },
  filtro: (b) => { st.filtro = b.dataset.v; vistaInicio(); },
  async duplicar(b) {
    const o = await db.leer('informes', b.dataset.id);
    const c = structuredClone(o);
    Object.assign(c, { id: 'i_' + uid(), folio: folio(), estado: 'borrador', creado: ahora(), actualizado: ahora() });
    c.obra.nombre = `${o.obra.nombre || 'Obra'} (copia)`;
    await db.guardar('informes', c); avisar('Informe duplicado'); vistaInicio();
  },
  async borrar(b) {
    const o = await db.leer('informes', b.dataset.id);
    if (!(await preguntar(`¿Borrar definitivamente el informe ${o.folio} "${o.obra.nombre || 'sin nombre'}" y sus fotos?\n\nNo se puede deshacer.`))) return;
    const otros = (await db.todos('informes')).filter((x) => x.id !== o.id);
    const usadas = new Set([...otros.flatMap(fotosDe), st.perfil.firma, st.perfil.empresa.logo]);
    for (const f of fotosDe(o)) if (!usadas.has(f)) await db.borrar('fotos', f);
    await db.borrar('informes', o.id); if (st.inf?.id === o.id) st.inf = null;
    avisar('Informe borrado'); vistaInicio();
  },
  async set(b) {
    const [obj, ruta, pref] = destino(b);
    const v = leerRuta(obj, ruta) === b.dataset.v && !b.dataset.fijo ? '' : b.dataset.v;
    escribirRuta(obj, ruta, v);
    await guardarDestino(pref);
    redibujar();
  },
  async foto(b) {
    const [obj, ruta, pref] = destino(b);
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (b.dataset.cam) inp.capture = 'environment'; else inp.multiple = true;
    inp.onchange = async () => {
      const lista = leerRuta(obj, ruta) || [];
      const libres = Number(b.dataset.max) - lista.length;
      const arch = [...inp.files].slice(0, libres);
      if (inp.files.length > libres) avisar(`Solo caben ${libres} foto(s) más aquí`, 'mal');
      for (const f of arch) lista.push(await guardarFoto(f));
      escribirRuta(obj, ruta, lista);
      await guardarDestino(pref); redibujar();
    };
    inp.click();
  },
  async quitarFoto(b) {
    const [obj, ruta, pref] = destino(b);
    escribirRuta(obj, ruta, (leerRuta(obj, ruta) || []).filter((x) => x !== b.dataset.id));
    await guardarDestino(pref); redibujar();
  },
  async gps(b) {
    if (!navigator.geolocation) return avisar('Este equipo no tiene GPS disponible', 'mal');
    b.textContent = 'Buscando…';
    navigator.geolocation.getCurrentPosition(async (p) => {
      st.inf.obra.gps = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, fecha: ahora() };
      await guardarAhora(); redibujar(); avisar('Coordenadas guardadas');
    }, (err) => { avisar('No se pudo obtener el GPS: ' + err.message, 'mal'); redibujar(); }, { enableHighAccuracy: true, timeout: 20000 });
  },
  async todoConforme(b) {
    const base = b.dataset.base;
    Object.values(st.inf[base]).forEach((it) => { if (!it.estado) it.estado = 'C'; });
    await guardarAhora(); redibujar();
  },
  async plantillaMemoria() {
    const o = st.inf.obra;
    const txt = `Verificación ${st.inf.verificacion === 'inicial' ? 'inicial' : 'periódica'} de la instalación ${o.tipo.toLowerCase()} "${o.nombre || '—'}", ubicada en ${[o.direccion, o.comuna].filter(Boolean).join(', ') || '—'}, con potencia instalada de ${o.potencia || '—'} kW, alimentada en ${o.tension === '380' ? '380/220 V trifásico' : '220 V monofásico'} con esquema ${o.esquema}.\n\nLa verificación comprende la revisión documental del proyecto, la inspección visual y los ensayos establecidos en el Pliego Técnico Normativo RIC N°19 (secciones 6 y 7), aplicados en ${st.inf.tableros.length} tablero(s): ${st.inf.tableros.map((t) => t.nombre).join(', ')}.`;
    st.inf.memoria = st.inf.memoria ? `${st.inf.memoria}\n\n${txt}` : txt;
    await guardarAhora(); redibujar();
  },
  verTablero: (b) => { st.tablero = b.dataset.id; redibujar(); },
  verLista: (b) => { st.lista = st.lista === b.dataset.v ? null : b.dataset.v; redibujar(); },
  // Ir al punto (pestaña, tablero y elemento) y resaltarlo.
  async irA(b) {
    if (b.dataset.tablero) st.tablero = b.dataset.tablero;
    st.irA = b.dataset.ancla;
    const h = `#/informe/${st.inf.id}/${b.dataset.tab}`;
    if (location.hash === h) { await render(h); resaltar(); } else location.hash = h; // hashchange llama a resaltar()
  },
  async addTablero(b) {
    const nombre = b.dataset.v || $('#nuevoTablero')?.value.trim();
    if (!nombre) return avisar('Escribe el nombre del tablero', 'mal');
    const t = nuevoTablero(nombre, st.inf.obra.tension);
    st.inf.tableros.push(t); st.tablero = t.id; await guardarAhora(); redibujar();
  },
  async quitarTablero() {
    const t = st.inf.tableros.find((x) => x.id === st.tablero);
    if (!(await preguntar(`¿Quitar "${t.nombre}" y todas sus mediciones?`))) return;
    st.inf.tableros = st.inf.tableros.filter((x) => x !== t); st.tablero = null; await guardarAhora(); redibujar();
  },
  async addCircuito() {
    const t = st.inf.tableros.find((x) => x.id === st.tablero);
    const ult = t.circuitos.at(-1);
    const c = nuevoCircuito(t.circuitos.length + 1);
    if (ult) Object.assign(c, { curva: ult.curva, In: ult.In, idn: ult.idn });
    t.circuitos.push(c); await guardarAhora(); redibujar();
  },
  async quitarCircuito(b) {
    const t = st.inf.tableros.find((x) => x.id === st.tablero);
    const c = t.circuitos[Number(b.dataset.i)];
    if (!(await preguntar(`¿Quitar el circuito ${c.nombre} y sus mediciones?`))) return;
    t.circuitos.splice(Number(b.dataset.i), 1);
    Object.values(t.ensayos).forEach((e) => delete e.filas[c.id]);
    await guardarAhora(); redibujar();
  },
  async addFuncional(b) { st.inf.funcional.push({ id: 'p_' + uid(), punto: b.dataset.v, estado: '', obs: '', fotos: [] }); await guardarAhora(); redibujar(); },
  async addLux(b) { const il = iluminacionDe(st.inf); il[b.dataset.lista].push(b.dataset.lista === 'recintos' ? nuevoRecinto() : nuevaEmergencia()); await guardarAhora(); redibujar(); },
  async quitarLux(b) {
    const l = iluminacionDe(st.inf)[b.dataset.lista], x = l[Number(b.dataset.i)];
    if ((x.lecturas || x.lux || x.fotos?.length) && !(await preguntar('¿Quitar este punto de iluminación y sus mediciones?'))) return;
    l.splice(Number(b.dataset.i), 1); await guardarAhora(); redibujar();
  },
  async quitarFuncional(b) { st.inf.funcional.splice(Number(b.dataset.i), 1); await guardarAhora(); redibujar(); },
  async conclusion(b) {
    const campo = b.dataset.campo || 'conclusion';
    const t = (campo === 'conclusionE1' ? CONCLUSIONES_E1 : CONCLUSIONES)[Number(b.dataset.i)];
    st.inf[campo] = st.inf[campo] ? `${st.inf[campo]}\n${t}` : t; await guardarAhora(); redibujar();
  },
  async finalizar() {
    const r = resumen(st.inf);
    if (r.pend && !(await preguntar(`Quedan ${r.pend} punto(s) pendientes. ¿Finalizar igual?`))) return;
    if (r.fallas && !(await preguntar(`Hay ${r.fallas} no conformidad(es). El RIC N°19 (8.1.2.2) exige corregirlas antes de declarar la conformidad. ¿Finalizar igual?`))) return;
    st.inf.estado = 'finalizado'; await guardarAhora(); redibujar(); avisar('Informe finalizado');
  },
  async reabrir() { st.inf.estado = 'borrador'; await guardarAhora(); redibujar(); },
  async pdf(b) {
    await guardarAhora();
    // Instalación nueva: el botón superior lleva a Cierre, donde se elige informe inicial o completo.
    if (etapaActiva(st.inf) === 1 && b.dataset.parte === undefined) { await generarPDF(st.inf, st.perfil, 1); return; }
    if (esNueva(st.inf) && b.dataset.parte === undefined) { location.hash = `#/informe/${st.inf.id}/cierre`; return; }
    await generarPDF(st.inf, st.perfil, Number(b.dataset.parte || 0));
  },
  async addInstr(b) {
    const nuevo = { id: uid(), nombre: '', funcion: '', serie: '', certificado: '', vence: '', activo: true };
    if (b.dataset.donde === 'perfil') { st.perfil.instrumentos.push(nuevo); await guardarPerfil(); } else { st.inf.instrumentos.push(nuevo); await guardarAhora(); }
    redibujar();
  },
  async quitarInstr(b) {
    const lista = b.dataset.donde === 'perfil' ? st.perfil.instrumentos : st.inf.instrumentos;
    lista.splice(Number(b.dataset.i), 1);
    if (b.dataset.donde === 'perfil') await guardarPerfil(); else await guardarAhora();
    redibujar();
  },
  async cargarInstr() {
    const ya = new Set(st.inf.instrumentos.map((x) => x.serie || x.nombre));
    st.perfil.instrumentos.filter((x) => !ya.has(x.serie || x.nombre)).forEach((x) => st.inf.instrumentos.push({ ...x }));
    await guardarAhora(); redibujar();
  },
  async color(b) { st.perfil.color = b.dataset.v; await guardarPerfil(); vistaPerfil(); },
  limpiarPad() { const c = $('#pad'); c.getContext('2d').clearRect(0, 0, c.width, c.height); },
  async guardarPad() {
    const c = $('#pad');
    if (!c._usado()) return avisar('Dibuja tu firma primero', 'mal');
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    st.perfil.firma = await guardarFoto(blob, { png: true }); await guardarPerfil(); avisar('Firma guardada'); vistaPerfil();
  },
  async quitarFirma() { st.perfil.firma = null; await guardarPerfil(); vistaPerfil(); },
  async quitarLogo() { st.perfil.empresa.logo = null; await guardarPerfil(); vistaPerfil(); },
  exportar,
};

// data-b = ruta en el informe; data-p = ruta en el perfil.
function destino(el) {
  if (el.dataset.p !== undefined) return [st.perfil, el.dataset.p, 'p'];
  return [st.inf, el.dataset.b, 'b'];
}
const guardarDestino = (pref) => (pref === 'p' ? guardarPerfil() : guardarAhora());

function redibujar() {
  const y = window.scrollY;
  const h = location.hash;
  const p = render(h);
  Promise.resolve(p).then(() => window.scrollTo(0, y));
}

// ---------- Respaldo ----------
async function exportar() {
  const informes = await db.todos('informes');
  const fotosT = await db.todos('fotos');
  const fotos = {};
  for (const f of fotosT) fotos[f.id] = await blobADataURL(f.blob);
  const datos = { app: 'ric19-informes', version: 1, exportado: ahora(), perfil: st.perfil, informes, fotos };
  descargar(`respaldo-ric19-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(datos));
  avisar(`Respaldo exportado: ${informes.length} informe(s), ${fotosT.length} foto(s)`);
}
async function importar(e) {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'ric19-informes') throw new Error('El archivo no es un respaldo de esta app');
    const existentes = new Set((await db.todos('informes')).map((x) => x.id));
    const nuevos = d.informes.filter((x) => !existentes.has(x.id));
    if (!(await preguntar(`El respaldo trae ${d.informes.length} informe(s); ${nuevos.length} son nuevos en este equipo. Los que ya existen no se tocan.\n\n¿Importar?`))) return;
    for (const [id, url] of Object.entries(d.fotos || {})) if (!(await db.leer('fotos', id))) await db.guardar('fotos', { id, blob: await dataURLABlob(url), creado: ahora() });
    for (const i of nuevos) await db.guardar('informes', i);
    if (!st.perfil.instalador.nombre && d.perfil) { st.perfil = d.perfil; await guardarPerfil(); }
    avisar(`Importados ${nuevos.length} informe(s)`); vistaInicio();
  } catch (err) { avisar('No se pudo importar: ' + err.message, 'mal'); }
}

// ---------- Eventos globales ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acc]');
  if (!b) return;
  e.preventDefault();
  const fn = acciones[b.dataset.acc];
  if (fn) Promise.resolve(fn(b)).catch((err) => { console.error(err); avisar('Error: ' + err.message, 'mal'); });
});

function alEscribir(e) {
  const el = e.target;
  if (!el.matches('[data-b],[data-p]') || el.matches('button')) return;
  const [obj, ruta, pref] = destino(el);
  if (!obj) return;
  const v = el.type === 'checkbox' ? el.checked : el.value;
  escribirRuta(obj, ruta, v);
  if (pref === 'p') { clearTimeout(st.timerP); st.timerP = setTimeout(guardarPerfil, 400); } else programarGuardado();
  if (el.dataset.titulo) $('.barra h2').textContent = v || 'Obra sin nombre';
  if (el.dataset.reval) refrescarEnsayos();
  if (el.dataset.relux) refrescarLux();
  // Ayuda de RUT en vivo
  if (/rut/i.test(ruta) && el.nextElementSibling?.tagName !== 'SMALL' && v) el.insertAdjacentHTML('afterend', '<small></small>');
  if (/rut/i.test(ruta) && el.nextElementSibling?.tagName === 'SMALL') el.nextElementSibling.textContent = rutAyuda(v);
}
document.addEventListener('input', alEscribir);
document.addEventListener('change', (e) => {
  const el = e.target;
  if (/rut/i.test(el.dataset.b || el.dataset.p || '') && rutValido(el.value)) { el.value = rutFormato(el.value); alEscribir(e); }
  if (el.dataset.rerender) { guardarDestino(destino(el)[2]).then(redibujar); }
  if (el.tagName === 'SELECT' && el.dataset.reval) refrescarEnsayos();
});
window.addEventListener('pagehide', () => { guardarAhora(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) guardarAhora(); });

// ---------- Rutas ----------
async function render(h = location.hash) {
  const [, vista, id, tab] = h.split('/');
  if (vista === 'perfil') return vistaPerfil();
  if (vista === 'informe' && id) return vistaInforme(id, tab);
  return vistaInicio();
}
window.addEventListener('hashchange', async () => { await guardarAhora(); await render(); if (st.irA) resaltar(); else window.scrollTo(0, 0); });

// Lleva la vista al punto elegido en el resumen y lo marca unos segundos.
function resaltar() {
  const el = document.getElementById(st.irA);
  st.irA = null;
  if (!el) return;
  el.scrollIntoView({ block: 'center' });
  el.classList.add('resaltado');
  setTimeout(() => el.classList.remove('resaltado'), 2600);
}

async function iniciar() {
  st.perfil = Object.assign(perfilVacio(), await db.leer('ajustes', 'perfil'));
  await render();
  pedirPersistencia();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
iniciar();

export { st, urlFoto };
