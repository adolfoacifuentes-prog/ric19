// Datos normativos usados por la app. Fuente principal: Pliego Técnico Normativo RIC N°19
// "Puesta en servicio" (SEC, DS N°8/2019). Cada criterio indica su referencia exacta.

export const REF_INFORME = 'RIC N°19, 8.1.2.3';

// 6.2 — Revisión documental (la inspección debe constatar estos puntos).
export const DOCUMENTAL = [
  { id: '6.2.1', texto: 'El proyecto de la instalación cumple con el reglamento y sus pliegos técnicos' },
  { id: '6.2.2', texto: 'Lo declarado en el proyecto eléctrico se ajusta a la instalación ejecutada en terreno' },
  { id: '6.2.3', texto: 'Materiales, aparatos, equipos y accesorios de la instalación fija elegidos e instalados según reglamento, pliegos e instrucciones del fabricante' },
  { id: '6.2.4', texto: 'Materiales, aparatos, equipos y accesorios instalados cuentan con las certificaciones o autorizaciones exigidas' },
  { id: '6.2.5', texto: 'Fichas técnicas e instrucciones de instalación de los fabricantes concuerdan con lo instalado y con la normativa vigente' },
  { id: '6.2.6', texto: 'La instalación no presenta daños ni riesgos visibles para personas o bienes' },
];

// 6.3 — Inspección visual: comprobaciones mínimas.
export const INSPECCION = [
  { id: '6.3.1', texto: 'Medidas de protección contra choques eléctricos, incluidas distancias de seguridad (barreras, envolventes, obstáculos, alejamiento)' },
  { id: '6.3.2', texto: 'Barreras cortafuegos, sellos y protección contra la propagación del fuego y los efectos térmicos' },
  { id: '6.3.3', texto: 'Conductores elegidos e instalados según corrientes admisibles, caídas de tensión y conexionado de puesta a tierra del proyecto' },
  { id: '6.3.4', texto: 'Dispositivos de protección y control presentes, bien elegidos, instalados y regulados' },
  { id: '6.3.5', texto: 'Dispositivos de seccionamiento y mando apropiados y bien ubicados' },
  { id: '6.3.6', texto: 'Equipos y medidas de protección apropiados a las influencias externas (clima, contaminación, altura, explosión, sol)' },
  { id: '6.3.7', texto: 'Identificación de neutro y conductor de protección, de circuitos y etiquetado de conductores activos según código de colores' },
  { id: '6.3.8', texto: 'Seccionamiento unipolar, bipolar, tripolar o tetrapolar correcto en fases y neutro' },
  { id: '6.3.9', texto: 'Rotulado de tableros, diagrama unilineal, señalética de emergencia y carteles de aviso' },
  { id: '6.3.10', texto: 'Identificación de circuitos, protecciones, interruptores, bornes, barras, regletas, alimentadores y conductores' },
  { id: '6.3.11', texto: 'Unión mecánica y aislación de conexiones, con uso correcto de terminales' },
  { id: '6.3.12', texto: 'Conductores de protección y uniones equipotenciales de protección y suplementarias' },
  { id: '6.3.13', texto: 'Sistemas de emergencia y respaldo implementados, operativos y señalizados' },
  { id: '6.3.14', texto: 'Emplazamiento adecuado (clima, contaminación, explosión, sol) y fijación de canalizaciones' },
  { id: '6.3.15', texto: 'Accesibilidad para operación y mantenimiento, y distancias de seguridad' },
];

// Tabla 19.1 — Valores mínimos de resistencia de aislamiento (7.3.2).
export const AISLAMIENTO = [
  { id: 'mbts', texto: 'MBTS / MBTP', ensayoV: 250, minMOhm: 0.25 },
  { id: 'hasta500', texto: 'Hasta 500 V (220 / 380 V)', ensayoV: 500, minMOhm: 0.5 },
  { id: 'sobre500', texto: 'Superior a 500 V', ensayoV: 1000, minMOhm: 1.0 },
  { id: 'reducido', texto: 'Ensayo reducido a 250 V (7.3.6, equipos no desconectables)', ensayoV: 250, minMOhm: 1.0 },
];

// Tabla 19.2.1 — Zs máximo (Ω) a 220 V F-N, desconexión en 0,2 s. Ia = 5·In (B), 10·In (C), 20·In (D).
const ZS_TABLA = {
  2: [22, 11, 5.5], 4: [11, 5.5, 2.8], 6: [7.3, 3.65, 1.83], 10: [4.4, 2.2, 1.1],
  16: [2.8, 1.4, 0.7], 20: [2.2, 1.1, 0.55], 25: [1.8, 0.9, 0.45], 32: [1.4, 0.7, 0.34],
  35: [1.3, 0.65, 0.31], 40: [1.1, 0.55, 0.27], 50: [0.9, 0.45, 0.22], 63: [0.7, 0.35, 0.17],
};
export const CORRIENTES = Object.keys(ZS_TABLA).map(Number);
export const CURVAS = ['B', 'C', 'D'];

// Devuelve { max, ref } del Zs admisible para un circuito, o null si no hay criterio.
export function zsMaximo({ esquema, curva, In, dobleDif }) {
  if (esquema === 'TT') return { max: 80, ref: 'RIC N°19, Anexo 19.2 (esquema TT: Zs < 80 Ω)' };
  if (dobleDif) return { max: 80, ref: 'RIC N°19, 7.6.6.4 (doble diferencial, máx. 300 mA: Zs ≤ 80 Ω)' };
  const fila = ZS_TABLA[Number(In)];
  const i = CURVAS.indexOf(curva);
  if (!fila || i < 0) return null;
  return { max: fila[i], ref: `RIC N°19, Tabla 19.2.1 (curva ${curva}, ${In} A)` };
}

// Corriente de cortocircuito proyectada (Anexo 19.2): Ipcc = Vn · 1,06 / Zs
export const ipcc = (zs, vn = 220) => (zs > 0 ? (vn * 1.06) / zs : null);

export const CAIDA = { alimentador: 3, total: 5, ref: 'RIC N°03, 5.1.3' };
export const DIF_TIEMPO_MS = 300; // referencia IEC 61008-1 / 61009-1 a 1·IΔn (no fijado en RIC N°19)

// Instalación nueva: el informe se hace en 2 etapas.
// Etapa 1 (sin energía, para el TE1): revisión documental, inspección visual (6.1: antes de energizar) y los ensayos
// que se pueden medir sin tensión de red. Etapa 2 (empalme conectado): ensayos que requieren la instalación energizada.
export const ETAPAS = {
  1: { nombre: 'Etapa 1 — Sin energía', corto: 'Etapa 1', detalle: 'Inspección y mediciones sin energía, previas a la declaración TE1' },
  2: { nombre: 'Etapa 2 — Con energía', corto: 'Etapa 2', detalle: 'Mediciones con la instalación energizada (empalme conectado)' },
};
// Instalación nueva: qué se mide ahora. 'sin' = solo etapa 1 (informe inicial); 'con' = etapas 1 y 2 (informe completo).
export const ENERGIAS = {
  sin: { nombre: 'Sin energía', titulo: 'Sin energía — informe inicial', detalle: 'Para el TE1: revisión documental, inspección visual, continuidad, aislamiento y puesta a tierra' },
  con: { nombre: 'Con energía', titulo: 'Con energía — informe completo', detalle: 'Empalme conectado: todas las mediciones, sin y con energía' },
};
// Métodos de medición de la resistencia de puesta a tierra.
export const METODOS_PAT = [
  ['Caída de potencial 62 % (RIC N°06, Anexo 6.3)', 'Método del 62 %'],
  ['Tenazas (pinza de medición de tierra)', 'Método de tenazas'],
];
// Informe de imágenes: RIC N°18, 6.4.2 (texto y orden del pliego oficial SEC, Res. Ex. N°33.877 de 30/12/2020). aplica = valor inicial.
export const IMAGENES_RIC18 = [
  { id: '6.4.2.1', texto: 'Numeración de la propiedad', aplica: true },
  { id: '6.4.2.2', texto: 'Tablero general (puerta exterior, cubierta cubre equipo e instalación interior) junto a su rotulación (nombre de tablero, nombre de circuitos, equipos de medición, etc.)', aplica: true },
  { id: '6.4.2.3', texto: 'Tablero de distribución con lo indicado en el número 6.4.2.2', aplica: true },
  { id: '6.4.2.4', texto: 'Tablero de banco de condensadores (protecciones eléctricas, luces pilotos, equipos de medición y actuación, condensadores con sus datos técnicos, rotulación), en caso de contar con él', aplica: false },
  { id: '6.4.2.5', texto: 'Tablero de transferencia automática (protecciones, luces pilotos, equipos de medición, rotulación), en caso de contar con él', aplica: false },
  { id: '6.4.2.6', texto: 'Canalización (conductores, tuberías, bandejas, cajas de derivación, cajas de paso o accesorios de alimentadores generales)', aplica: true },
  { id: '6.4.2.7', texto: 'Canalización subterránea (cámaras subterráneas, disposición de conductores en tuberías junto a sus separadores, conductores y su tipo de aislación, tuberías y su clasificación, uniones y derivaciones, zanja donde se canalizaron los conductores, etc.)', aplica: false },
  { id: '6.4.2.8', texto: 'Canalización aérea (postes y su anclaje, disposición de conductores aéreos, conductores y su tipo de aislación, equipos de protección, uniones y derivaciones, etc.)', aplica: false },
  { id: '6.4.2.9.1', grupo: 'Sistema de puesta a tierra nuevo', texto: 'Imágenes de su construcción en las que se aprecie la profundidad de aterramiento, las dimensiones, uniones y camarillas de registro; imágenes panorámicas del lugar', aplica: true },
  { id: '6.4.2.9.2', grupo: 'Sistema de puesta a tierra nuevo', texto: 'En caso de unirse a un sistema de puesta a tierra: valores de las mediciones de puesta a tierra, junto a su ubicación y camarilla de registro o puntos accesibles', aplica: false },
  { id: '6.4.2.9.3', grupo: 'Sistema de puesta a tierra nuevo', texto: 'Imágenes de los equipos utilizados en la medición, mostrando algunas mediciones', aplica: true },
  { id: '6.4.2.9.4', grupo: 'Sistema de puesta a tierra nuevo', texto: 'Imágenes de la medición de resistencia de puesta a tierra, mostrando el valor final obtenido según el procedimiento del anexo 6.3 del RIC N°06', aplica: true },
  { id: '6.4.2.10', texto: 'Aparatos eléctricos (interruptores y enchufes junto a sus uniones y derivaciones al interior de cajas de derivación)', aplica: true },
  { id: '6.4.2.11', texto: 'Equipos de iluminación (luminarias interiores y exteriores indicando sus uniones, derivaciones y aterrizajes, además de su protección IP)', aplica: true },
  { id: '6.4.2.13', texto: 'Sistema de respaldo de energía: 1) tipo de sistema (UPS, generador, batería, etc.); 2) placa; 3) protecciones; 4) canalización de conductores; 5) señaléticas empleadas', aplica: false },
];
// Ensayos con foto por circuito en el informe de imágenes.
export const FOTO_POR_CIRCUITO = ['cont', 'ais', 'sep'];
export const ALCANCES = {
  nueva: { nombre: 'Instalación nueva', detalle: 'Luego eliges: sin energía (informe inicial para el TE1) o con energía (informe completo)' },
  ampliacion: { nombre: 'Ampliación / modificación', detalle: 'Informe completo en una sola etapa' },
};

// Ensayos por tablero, en el orden de 7.1.3. tipo: 'circuito' = una fila por circuito; 'tablero' = un valor por tablero.
export const ENSAYOS = [
  { id: 'cont', etapa: 1, n: 1, nombre: 'Continuidad de conductores de protección y equipotenciales', corto: 'Continuidad PE',
    ref: 'RIC N°19, 7.2', tipo: 'circuito', unidad: 'Ω', criterio: 'Continuidad verificada (el pliego no fija un valor máximo)' },
  { id: 'ais', etapa: 1, n: 2, nombre: 'Resistencia de aislamiento', corto: 'Aislamiento',
    ref: 'RIC N°19, 7.3 y Tabla 19.1', tipo: 'circuito', unidad: 'MΩ', criterio: 'Según Tabla 19.1' },
  { id: 'sep', etapa: 1, n: 3, nombre: 'Protección por separación de circuitos (MBTS / MBTP)', corto: 'Separación circuitos',
    ref: 'RIC N°19, 7.4', tipo: 'tablero', unidad: 'MΩ', criterio: 'Separación de partes activas verificada' },
  { id: 'suelo', etapa: 2, n: 4, nombre: 'Resistencia / impedancia de suelos y paredes', corto: 'Suelos y paredes',
    ref: 'RIC N°19, 7.5 y Anexo 19.1', tipo: 'tablero', unidad: 'kΩ', criterio: 'Según medida de protección aplicada' },
  { id: 'pat', etapa: 1, n: '5.1', nombre: 'Desconexión automática: resistencia de puesta a tierra', corto: 'Puesta a tierra',
    ref: 'RIC N°19, 7.6.5 (métodos en RIC N°06, Anexo 6.3)', tipo: 'tablero', unidad: 'Ω', criterio: 'RA · IΔn ≤ 50 V (7.6.4.2) o límite del proyecto' },
  { id: 'zs', etapa: 2, n: '5.2', nombre: 'Desconexión automática: impedancia de bucle de falla (Zs)', corto: 'Impedancia bucle Zs',
    ref: 'RIC N°19, 7.6.6 y Tabla 19.2.1', tipo: 'circuito', unidad: 'Ω', criterio: 'Zs ≤ Zs máx. según curva e In' },
  { id: 'dif', etapa: 2, n: 6, nombre: 'Protectores diferenciales (protección complementaria)', corto: 'Diferenciales',
    ref: 'RIC N°19, 7.6.7, 7.7 y Anexo 19.3', tipo: 'circuito', unidad: 'mA', criterio: 'Disparo con I ≤ IΔn' },
  { id: 'pol', etapa: 2, n: 7, nombre: 'Ensayo de polaridad', corto: 'Polaridad',
    ref: 'RIC N°19, 7.8', tipo: 'circuito', unidad: '', criterio: 'Corte unipolar solo en conductores de fase' },
  { id: 'fases', etapa: 2, n: 8, nombre: 'Orden de fases', corto: 'Orden de fases',
    ref: 'RIC N°19, 7.9', tipo: 'tablero', unidad: '', criterio: 'Secuencia de fases respetada (circuitos polifásicos)' },
  { id: 'caida', etapa: 2, n: 9, nombre: 'Caída de tensión', corto: 'Caída de tensión',
    ref: 'RIC N°19, 7.10; límites RIC N°03, 5.1.3', tipo: 'circuito', unidad: '%', criterio: '≤ 5 % total en el punto más desfavorable' },
];

export const FUNCIONAL_SUGERIDOS = [
  'Interruptores y enchufes operan correctamente',
  'Botón de prueba de protectores diferenciales',
  'Encendido de todos los circuitos de alumbrado',
  'Motores, mandos y enclavamientos',
  'Sistema de alumbrado de emergencia',
  'Sistemas de monitoreo y control',
];

export const CONCLUSIONES = [
  'La instalación fue inspeccionada y ensayada según el Pliego Técnico Normativo RIC N°19. Todos los ensayos aplicables resultaron conformes.',
  'Las observaciones detectadas fueron corregidas en terreno y los ensayos afectados se repitieron conforme al punto 7.1.6 del RIC N°19, con resultado conforme.',
  'La instalación presenta no conformidades que deben corregirse antes de declarar su conformidad (RIC N°19, 8.1.2.2).',
  'Se recomienda verificar periódicamente la instalación según RIC N°19, sección 8.2.',
];

export const CONCLUSIONES_E1 = [
  'La inspección visual y los ensayos sin energía (continuidad de conductores de protección, resistencia de aislamiento y puesta a tierra) resultaron conformes. La instalación se encuentra en condiciones de ser declarada (TE1) y energizada.',
  'Una vez conectado el empalme se completarán los ensayos con la instalación energizada (informe completo), conforme a RIC N°19, 7.1.3.',
  'Se detectaron no conformidades que deben corregirse antes de la declaración de la instalación (RIC N°19, 8.1.2.2).',
];

export const TIPOS_INSTALACION = ['Habitacional', 'Comercial', 'Industrial', 'Educacional / Salud', 'Otra'];
export const ZONAS_RAPIDAS = ['Tablero General (TG)', 'Tablero Distribución Alumbrado (TDA)', 'Tablero Fuerza (TDF)', 'Tablero Clima', 'Sala de Bombas', 'Subtablero'];

// Tensión de ensayo de aislamiento por defecto según sistema
export const aislamientoPorDefecto = () => 'hasta500';

// ---------- Iluminación (RIC N°19, 7.1.3.11) ----------
// Niveles mínimos por recinto: RIC N°10, Anexo 10.1 (Ēm = iluminancia media mantenida, U0 = uniformidad Emín/Ēm).
// Aplica a locales comerciales e industriales (RIC N°10, 5.3). em: null = sin exigencia (solo registro); 0 = la indica el usuario.
export const RECINTOS_LUX = [
  ['Zonas de tráfico y áreas comunes', [
    ['pasillo', 'Áreas de circulación y pasillos', 100, 0.40], ['escalera', 'Escaleras, escaleras mecánicas', 150, 0.40],
    ['ascensor', 'Ascensores, montacargas', 100, 0.40], ['rampa', 'Rampas / tramos de carga', 150, 0.40],
    ['cantina', 'Cantinas, despensas', 200, 0.40], ['descanso', 'Salas de descanso', 100, 0.40],
    ['ejercicio', 'Salas para ejercicio físico', 300, 0.40], ['bano', 'Vestuarios, salas de lavado, baños, servicios', 200, 0.40],
    ['enfermeria', 'Enfermería', 500, 0.60], ['medica', 'Salas para atención médica', 500, 0.60],
    ['mecanismos', 'Salas de material, salas de mecanismos', 200, 0.40], ['contadores', 'Sala de correos, cuadro de contadores', 500, 0.60],
    ['bodega', 'Almacenes y cuartos de almacén', 100, 0.40], ['expedicion', 'Manipulación de paquetes y expedición', 300, 0.60],
  ]],
  ['Oficinas', [
    ['copias', 'Archivos, copias, etc.', 300, 0.40], ['escritura', 'Escritura, lectura, tratamiento de datos', 500, 0.60],
    ['dibujo', 'Dibujo técnico', 750, 0.70], ['cad', 'Puestos de trabajo CAD', 500, 0.60],
    ['reuniones', 'Salas de conferencias y reuniones', 500, 0.60], ['recepcion', 'Mostrador de recepción', 300, 0.60],
    ['archivo', 'Archivos', 200, 0.40],
  ]],
  ['Establecimientos minoristas', [
    ['ventas', 'Área de ventas', 300, 0.40], ['cajas', 'Área de cajas', 500, 0.60], ['envolver', 'Mesa de envolver', 500, 0.60],
  ]],
  ['Lugares de pública concurrencia', [
    ['hall', 'Hall de entrada', 100, 0.40], ['guardarropa', 'Guardarropas', 200, 0.40], ['salon', 'Salones', 200, 0.40],
    ['taquilla', 'Oficinas de taquillas', 300, 0.60], ['conserjeria', 'Recepción / caja, conserjería (hoteles)', 300, 0.60],
    ['cocina', 'Cocinas', 500, 0.60], ['autoservicio', 'Restaurante autoservicio', 200, 0.40], ['buffet', 'Buffet', 300, 0.60],
    ['conferencia', 'Sala de conferencias', 500, 0.60], ['pasillohotel', 'Pasillos (restaurantes y hoteles)', 100, 0.40],
    ['feria', 'Ferias, pabellones de exposiciones', 300, 0.40],
  ]],
  ['Establecimientos educativos', [
    ['juegos', 'Jardín infantil: sala de juegos, guardería', 300, 0.40], ['aula', 'Aulas, aulas de tutoría', 300, 0.60],
    ['aulanoche', 'Aulas nocturnas y educación de adultos', 500, 0.60], ['auditorio', 'Auditorio, sala de lectura', 500, 0.60],
    ['laboratorio', 'Aulas de prácticas y laboratorios', 500, 0.60], ['informatica', 'Aulas de informática', 300, 0.60],
    ['profesores', 'Sala de profesores', 300, 0.60], ['biblioteca', 'Biblioteca: salas de lectura', 500, 0.60],
    ['gimnasio', 'Salas de deportes, gimnasios', 300, 0.60], ['cantinaesc', 'Cantinas escolares', 200, 0.40],
  ]],
  ['Establecimientos sanitarios', [
    ['espera', 'Salas de espera', 200, 0.40], ['pasillodia', 'Pasillos durante el día', 100, 0.40], ['pasillonoche', 'Pasillos durante la noche', 50, 0.40],
  ]],
  ['Otros', [
    ['vivienda', 'Vivienda / recinto sin exigencia (solo registro)', null, null], ['otro', 'Otro recinto del Anexo 10.1 (indicar Ēm)', 0, 0],
  ]],
];
export const RECINTO = Object.fromEntries(RECINTOS_LUX.flatMap(([, l]) => l.map(([k, n, em, u0]) => [k, { n, em, u0 }])));

// Iluminación de emergencia: RIC N°08, Tabla 8.3 y punto 10.7. min = lux mínimos; aut = autonomía mínima (h).
export const EMERGENCIA_LUX = {
  evac: { n: 'Evacuación: vía de escape (zona central, a nivel de suelo)', min: 1, aut: 1 },
  evac5: { n: 'Evacuación: equipos de extinción/alarma, cajas de empalme y tableros (10.7 a y h)', min: 5, aut: 1 },
  anti: { n: 'Antipánico: local vacío, a nivel de suelo (sin franja de 0,5 m)', min: 0.5, aut: 1 },
  riesgo: { n: 'Zona de trabajo riesgoso (10 % del normal, mín. 15 lux)', min: 15, aut: 0 },
  senal: { n: 'Señalética de evacuación (verificación de funcionamiento)', min: null, aut: 1 },
};
