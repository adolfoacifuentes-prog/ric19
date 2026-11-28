// Almacenamiento local en el dispositivo (IndexedDB). Nada sale del teléfono/PC.
// Stores: informes (objetos JSON), fotos (Blob JPEG), ajustes (perfil, etc.).
const NOMBRE = 'ric19-informes';
let dbPromesa;

function abrir() {
  if (!dbPromesa) {
    dbPromesa = new Promise((ok, mal) => {
      const req = indexedDB.open(NOMBRE, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('informes', { keyPath: 'id' });
        db.createObjectStore('fotos', { keyPath: 'id' });
        db.createObjectStore('ajustes', { keyPath: 'id' });
      };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => mal(req.error);
    });
  }
  return dbPromesa;
}

async function tx(store, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(store, modo);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r && 'result' in r ? r.result : undefined);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  });
}

export const db = {
  todos: (store) => tx(store, 'readonly', (s) => s.getAll()),
  leer: (store, id) => tx(store, 'readonly', (s) => s.get(id)),
  guardar: (store, obj) => tx(store, 'readwrite', (s) => s.put(obj)),
  borrar: (store, id) => tx(store, 'readwrite', (s) => s.delete(id)),
};

// Pide al navegador que no borre los datos por falta de espacio.
export async function pedirPersistencia() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch {}
  return false;
}
