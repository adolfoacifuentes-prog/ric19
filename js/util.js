import { db } from './db.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// Escapa texto para insertarlo en HTML.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Fecha local AAAA-MM-DD (no toISOString: en Chile, después de las 21:00 daría el día siguiente en UTC).
export const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const ahora = () => new Date().toISOString();
// Una fecha sola (AAAA-MM-DD) se muestra tal cual; new Date('AAAA-MM-DD') la toma como UTC y en Chile mostraría el día anterior.
export const fechaCL = (iso) => {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : new Date(iso).toLocaleDateString('es-CL');
};
export const fechaHoraCL = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' }) : '');

export function folio(prefijo = 'RIC19') {
  const d = new Date();
  const f = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${prefijo}-${f}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
}

// Número escrito con coma o punto -> Number (o null si vacío / inválido).
export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
export const fmt = (n, dec = 2) => (n === null || n === undefined ? '' : Number(n).toLocaleString('es-CL', { maximumFractionDigits: dec }));

// RUT chileno: validación por módulo 11.
export function rutValido(rut) {
  const limpio = String(rut || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return false;
  const cuerpo = limpio.slice(0, -1), dv = limpio.slice(-1);
  let suma = 0, mul = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) { suma += Number(cuerpo[i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
  const r = 11 - (suma % 11);
  return dv === (r === 11 ? '0' : r === 10 ? 'K' : String(r));
}
export function rutFormato(rut) {
  const l = String(rut || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (l.length < 2) return rut;
  const c = l.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${c}-${l.slice(-1)}`;
}

// Lee / escribe un valor por ruta 'a/b/0/c' (con '/', porque los puntos de la norma llevan '.').
export function leerRuta(obj, ruta) {
  return ruta.split('/').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function escribirRuta(obj, ruta, valor) {
  const k = ruta.split('/');
  let o = obj;
  for (let i = 0; i < k.length - 1; i++) {
    if (o[k[i]] == null || typeof o[k[i]] !== 'object') o[k[i]] = /^\d+$/.test(k[i + 1]) ? [] : {};
    o = o[k[i]];
  }
  o[k.at(-1)] = valor;
}

// ---------- Fotos ----------
// Reduce la imagen (lado mayor 1600 px, JPEG 0,8) para que el informe no pese demasiado.
export async function comprimir(archivo, lado = 1600, calidad = 0.8) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFFFFF'; // fondo blanco: un PNG transparente no queda negro al pasar a JPEG
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', calidad));
}

export async function guardarFoto(archivo, opciones) {
  const blob = archivo instanceof Blob && archivo.type === 'image/png' && opciones?.png ? archivo : await comprimir(archivo, opciones?.lado, opciones?.calidad);
  const id = 'f_' + uid();
  await db.guardar('fotos', { id, blob, creado: ahora() });
  return id;
}

const urls = new Map();
export async function urlFoto(id) {
  if (!id) return '';
  if (urls.has(id)) return urls.get(id);
  const f = await db.leer('fotos', id);
  if (!f) return '';
  const u = URL.createObjectURL(f.blob);
  urls.set(id, u);
  return u;
}
// Rellena todas las <img data-foto="id"> de un contenedor.
export async function cargarFotos(raiz) {
  await Promise.all($$('img[data-foto]', raiz).map(async (img) => { img.src = await urlFoto(img.dataset.foto); }));
}

export const blobADataURL = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
export const dataURLABlob = async (d) => (await fetch(d)).blob();

// Contraste automático de texto sobre un color de fondo.
export function textoSobre(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111111' : '#FFFFFF';
}

export function avisar(msg, tipo = 'ok') {
  const t = document.createElement('div');
  t.className = `aviso aviso-${tipo}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('visible'), 10);
  setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 300); }, 2600);
}

// Confirmación dentro de la app (window.confirm viene bloqueado en algunos navegadores integrados
// y responde "No" sin mostrarse). Devuelve una promesa con true/false.
export function preguntar(mensaje, { si = 'Sí, continuar', no = 'Cancelar' } = {}) {
  return new Promise((ok) => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo';
    fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><p></p><div class="modal-btn"><button type="button" class="btn-sec" data-r="0"></button><button type="button" class="btn peligro-fuerte" data-r="1"></button></div></div>`;
    fondo.querySelector('p').textContent = mensaje;
    fondo.querySelector('[data-r="0"]').textContent = no;
    fondo.querySelector('[data-r="1"]').textContent = si;
    const cerrar = (v) => { document.removeEventListener('keydown', tecla); fondo.remove(); ok(v); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(false); };
    fondo.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('[data-r]');
      if (b) cerrar(b.dataset.r === '1'); else if (e.target === fondo) cerrar(false);
    });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fondo);
    fondo.querySelector('[data-r="1"]').focus();
  });
}

// Ventana para elegir una opción. opciones: [{ v, titulo, detalle }]. Devuelve el valor elegido o null.
export function elegir(titulo, opciones) {
  return new Promise((ok) => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo';
    fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${esc(titulo)}</h3>
      ${opciones.map((o, i) => `<button type="button" class="opcion" data-i="${i}"><b>${esc(o.titulo)}</b><span>${esc(o.detalle || '')}</span></button>`).join('')}
      <div class="modal-btn"><button type="button" class="btn-sec" data-cancelar="1">Cancelar</button></div></div>`;
    const cerrar = (v) => { document.removeEventListener('keydown', tecla); fondo.remove(); ok(v); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(null); };
    fondo.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('.opcion');
      if (b) cerrar(opciones[Number(b.dataset.i)].v);
      else if (e.target.closest('[data-cancelar]') || e.target === fondo) cerrar(null);
    });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fondo);
  });
}

export function descargar(nombre, contenido, tipo = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
