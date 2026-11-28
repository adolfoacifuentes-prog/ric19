# Verificación RIC N°19 — app de informes

Una app web instalable para hacer el informe de verificación inicial que pide el Pliego Técnico Normativo RIC N°19 (8.1.2.3). Funciona sin internet. Los datos y las fotos quedan solo en el equipo donde se usa.

## Qué hace

1. **Obra**: antecedentes, tipo de verificación (inicial o periódica), 220/380 V, esquema TN-S/TT/IT, GPS y fotos de la ejecución.
2. **Instalador**: datos y RUT validado, licencia SEC e instrumentos con su certificado de calibración (se cargan desde el perfil).
3. **Documental**: revisión del proyecto (6.2.1 a 6.2.6) y memoria descriptiva.
4. **Inspección**: los 15 puntos de 6.3, cada uno con Conforme, No conforme o N/A, observación y fotos.
5. **Ensayos**: por tablero y por circuito, en el orden de 7.1.3, con evaluación automática:
   - Aislamiento según la Tabla 19.1 (tensión de ensayo y mínimo en MΩ).
   - Impedancia de bucle Zs según la Tabla 19.2.1 (curva B/C/D e In). Con TT o doble diferencial el límite es 80 Ω. También calcula la Ipcc.
   - Diferenciales: I de disparo ≤ IΔn, y tiempo ≤ 300 ms como referencia de IEC 61008.
   - Puesta a tierra: RA·IΔn ≤ 50 V, o el límite del proyecto.
   - Caída de tensión ≤ 5 % (RIC N°03, 5.1.3).
   - Continuidad, polaridad, orden de fases, separación de circuitos y suelos/paredes se marcan a mano.
6. **Funcional**: pruebas de 7.11.
7. **Cierre**: resumen, lista de no conformidades (con aviso de 8.1.2.2 y 7.1.6), conclusiones rápidas y **PDF A4** con anexo fotográfico y firma.

## Usarla en el PC

En PowerShell:

    python -m http.server 8719 --directory D:\Cloude\APP_INFORME\app --bind 127.0.0.1

y abrir `http://localhost:8719`.

## Instalarla en el celular

Para que el celular la instale y funcione sin señal, la app tiene que estar publicada en una dirección **https**, por ejemplo en GitHub Pages, que es gratis. Después:

1. Abrir la dirección en Chrome del celular.
2. Menú ⋮ → **Instalar aplicación** (o "Agregar a pantalla principal").
3. Abrirla una vez con internet. Desde ahí funciona sin señal.

## Respaldo

Los informes quedan en el navegador del equipo. Desde la portada, **Exportar respaldo** descarga un `.json` con todos los informes y fotos. **Importar respaldo** los recupera en otro equipo o después de reinstalar.

## Generar el PDF

**Cierre y PDF → Generar PDF A4** abre el diálogo de impresión. Elegir **Guardar como PDF**. El nombre del archivo sale con el folio y la obra.

## Al modificar la app

Subir `VERSION` en `sw.js` (ej. `ric19-v2`) para que los equipos instalados descarguen los archivos nuevos.

## Archivos

- `js/normas.js`: datos del RIC N°19 (puntos 6.2 y 6.3, Tablas 19.1 y 19.2.1, ensayos y referencias).
- `js/modelo.js`: estructura del informe y evaluación automática.
- `js/app.js`: pantallas.
- `js/pdf.js`: informe imprimible.
- `js/db.js`: almacenamiento local (IndexedDB).
- `sw.js`: funcionamiento sin internet.
- `../ANALISIS_RIC19.md`: análisis del pliego y de la app de referencia.
