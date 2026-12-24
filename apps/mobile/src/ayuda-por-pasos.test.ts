/**
 * La ayuda por pasos (pedido de Dirección del 2026-12-01: «no un video, una explicación por secciones»). Se prueba la
 * lógica pura (`ayuda-por-pasos.ts`): avanzar, retroceder, los bordes, «Listo» y lo que lee TalkBack; los pasos de las
 * cinco funciones más usadas (`pasos-de-las-ayudas.ts`): de 2 a 3, cortos, sin palabras que califiquen y con botones
 * que existen; y, leyendo el código, que la pieza de `ui.tsx` es el mismo (?) plegado y que cada pantalla la monta.
 *
 * Mutaciones verificadas: dejar que «Siguiente» pase del último o «Anterior» del primero, que «Listo» pliegue antes del
 * último, nombrar en un paso un botón que la pantalla no dibuja o sacar la ayuda de una pantalla ponen en rojo su prueba.
 *
 * Uso: cd apps/mobile && npx jest src/ayuda-por-pasos.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import {
  COPY_COMPARTIR,
  COPY_ENTRENAMIENTO_POR_SERIE,
  COPY_REGISTRO_DE_COMIDAS,
  terminosProhibidosDeAntropometriaEn,
  terminosProhibidosDeEntrenamientoEn,
  terminosProhibidosDeFormulariosEn,
  terminosProhibidosEn,
} from '@be/domain';
import {
  AYUDA_PLEGADA,
  ayudaTras,
  controlesDelPaso,
  etiquetaDelPaso,
  indiceDelPaso,
  MAXIMO_DE_PASOS,
  MINIMO_DE_PASOS,
  sonPasosValidos,
  TEXTOS_DE_LA_AYUDA_POR_PASOS,
  type AccionDeLaAyuda,
  type EstadoDeLaAyuda,
  type PasoDeAyuda,
} from './ayuda-por-pasos';
import { ACCIONES_DE_LA_SERIE, AYUDA_DE_LA_COMIDA_DEL_PLAN, AYUDA_DE_MI_EVOLUCION, AYUDA_DE_QUIEN_VE_QUE, ayudaDeLaComidaDiferente, pasosDeLaSesion, VISTAS_DE_MI_EVOLUCION } from './pasos-de-las-ayudas';
import { TEXTOS_DE_LA_VUELTA } from './textos-de-la-vuelta';
import { TEXTOS_DEL_DESCANSO } from './textos-del-descanso';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const leer = (...partes: string[]): string => readFileSync(join(__dirname, ...partes), 'utf8');
const sinComentarios = (codigo: string): string => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const TRES: readonly PasoDeAyuda[] = [
  { titulo: 'Uno', texto: 'El primero.' },
  { titulo: 'Dos', texto: 'El segundo.' },
  { titulo: 'Tres', texto: 'El tercero.' },
];
const recorrer = (acciones: readonly AccionDeLaAyuda['tipo'][], total = 3, desde: EstadoDeLaAyuda = AYUDA_PLEGADA): EstadoDeLaAyuda => acciones.reduce((e, tipo) => ayudaTras(e, { tipo }, total), desde);

describe('la lógica de los pasos', () => {
  test('de 2 a 3 pasos, cada uno con título y texto', () => {
    expect([MINIMO_DE_PASOS, MAXIMO_DE_PASOS]).toEqual([2, 3]);
    expect(sonPasosValidos(TRES)).toBe(true);
    expect(sonPasosValidos(TRES.slice(0, 2))).toBe(true);
    expect(sonPasosValidos(TRES.slice(0, 1))).toBe(false);
    expect(sonPasosValidos([...TRES, { titulo: 'Cuatro', texto: 'De más.' }])).toBe(false);
    expect(sonPasosValidos([TRES[0]!, { titulo: '  ', texto: 'Sin título.' }])).toBe(false);
    expect(sonPasosValidos([TRES[0]!, { titulo: 'Sin texto', texto: '' }])).toBe(false);
  });

  test('empieza plegada en el paso 1; el encabezado la abre y la pliega sin cambiar de paso', () => {
    expect(AYUDA_PLEGADA).toEqual({ abierta: false, indice: 0 });
    expect(recorrer(['alternar'])).toEqual({ abierta: true, indice: 0 });
    expect(recorrer(['alternar', 'siguiente', 'alternar'])).toEqual({ abierta: false, indice: 1 });
    expect(recorrer(['alternar', 'siguiente', 'alternar', 'alternar'])).toEqual({ abierta: true, indice: 1 });
  });

  test('«Siguiente» avanza hasta el último y no se pasa; «Anterior» vuelve hasta el primero y no se pasa', () => {
    expect(recorrer(['alternar', 'siguiente']).indice).toBe(1);
    expect(recorrer(['alternar', 'siguiente', 'siguiente']).indice).toBe(2);
    expect(recorrer(['alternar', 'siguiente', 'siguiente', 'siguiente', 'siguiente']).indice).toBe(2);
    expect(recorrer(['alternar', 'siguiente', 'siguiente', 'anterior']).indice).toBe(1);
    expect(recorrer(['alternar', 'anterior', 'anterior']).indice).toBe(0);
    // En el borde no cambia nada: el mismo estado, sin volver a dibujar.
    const primero = recorrer(['alternar']);
    expect(ayudaTras(primero, { tipo: 'anterior' }, 3)).toBe(primero);
    const ultimo = recorrer(['alternar', 'siguiente', 'siguiente']);
    expect(ayudaTras(ultimo, { tipo: 'siguiente' }, 3)).toBe(ultimo);
    // Con dos pasos, el segundo ya es el último.
    expect(recorrer(['alternar', 'siguiente', 'siguiente'], 2).indice).toBe(1);
  });

  test('«Listo» solo en el último: pliega la ayuda y la deja en el paso 1', () => {
    expect(recorrer(['alternar', 'siguiente', 'siguiente', 'listo'])).toEqual(AYUDA_PLEGADA);
    expect(recorrer(['alternar', 'siguiente', 'listo'], 2)).toEqual(AYUDA_PLEGADA);
    const enElMedio = recorrer(['alternar', 'siguiente']);
    expect(ayudaTras(enElMedio, { tipo: 'listo' }, 3)).toBe(enElMedio);
    // Al volver a abrirla, otra vez desde el principio.
    expect(recorrer(['alternar', 'siguiente', 'siguiente', 'listo', 'alternar'])).toEqual({ abierta: true, indice: 0 });
  });

  test('un índice fuera de los pasos se lleva al borde', () => {
    expect(indiceDelPaso(-1, 3)).toBe(0);
    expect(indiceDelPaso(7, 3)).toBe(2);
    expect(indiceDelPaso(1.6, 3)).toBe(1);
    expect(indiceDelPaso(Number.NaN, 3)).toBe(0);
    expect(indiceDelPaso(2, 0)).toBe(0);
    // Si la lista se achica con la ayuda abierta en el tercero, «Anterior» parte del último que queda.
    expect(ayudaTras({ abierta: true, indice: 2 }, { tipo: 'anterior' }, 2)).toEqual({ abierta: true, indice: 0 });
  });

  test('los controles: «Paso n de m», «Anterior» deshabilitado en el primero, «Listo» en el último y un puntito lleno', () => {
    expect(controlesDelPaso(0, 3)).toEqual({
      contador: 'Paso 1 de 3',
      anterior: { texto: 'Anterior', habilitado: false },
      siguiente: { texto: 'Siguiente', accion: 'siguiente' },
      puntos: [true, false, false],
    });
    expect(controlesDelPaso(1, 3)).toMatchObject({ contador: 'Paso 2 de 3', anterior: { habilitado: true }, siguiente: { texto: 'Siguiente', accion: 'siguiente' }, puntos: [false, true, false] });
    expect(controlesDelPaso(2, 3)).toMatchObject({ contador: 'Paso 3 de 3', anterior: { habilitado: true }, siguiente: { texto: 'Listo', accion: 'listo' }, puntos: [false, false, true] });
    expect(controlesDelPaso(1, 2).siguiente.texto).toBe(TEXTOS_DE_LA_AYUDA_POR_PASOS.listo);
  });

  test('TalkBack lee el paso entero: «Paso 1 de 3: título. texto»', () => {
    expect(etiquetaDelPaso(0, TRES)).toBe('Paso 1 de 3: Uno. El primero.');
    expect(etiquetaDelPaso(2, TRES)).toBe('Paso 3 de 3: Tres. El tercero.');
    // Un título que ya termina en un signo no suma otro punto.
    expect(etiquetaDelPaso(0, [{ titulo: '¿Y después?', texto: 'Esto.' }, TRES[1]!])).toBe('Paso 1 de 2: ¿Y después? Esto.');
    expect(etiquetaDelPaso(9, TRES)).toBe('Paso 3 de 3: Tres. El tercero.');
    expect(etiquetaDelPaso(0, [])).toBe('');
  });
});

/** Las cinco ayudas, como las monta cada pantalla. */
const AYUDAS: readonly { readonly nombre: string; readonly pasos: readonly PasoDeAyuda[] }[] = [
  { nombre: 'comida del plan', pasos: AYUDA_DE_LA_COMIDA_DEL_PLAN.pasos },
  { nombre: 'comida diferente', pasos: ayudaDeLaComidaDiferente('Almuerzo').pasos },
  { nombre: 'sesión en RIR', pasos: pasosDeLaSesion('RIR') },
  { nombre: 'sesión en RPE', pasos: pasosDeLaSesion('RPE') },
  { nombre: 'sesión sin esfuerzo por serie', pasos: pasosDeLaSesion(null) },
  { nombre: 'quién ve qué', pasos: AYUDA_DE_QUIEN_VE_QUE.pasos },
  { nombre: 'mi evolución', pasos: AYUDA_DE_MI_EVOLUCION.pasos },
];
const R = COPY_REGISTRO_DE_COMIDAS;
const V = TEXTOS_DE_LA_VUELTA;

describe('los pasos de las cinco funciones más usadas', () => {
  test('cada ayuda tiene de 2 a 3 pasos, cortos: un título de pocas palabras y una o dos frases', () => {
    for (const { nombre, pasos } of AYUDAS) {
      expect([nombre, sonPasosValidos(pasos)]).toEqual([nombre, true]);
      for (const p of pasos) {
        expect([nombre, p.titulo, p.titulo.split(/\s+/).length <= 6]).toEqual([nombre, p.titulo, true]);
        // Las frases: lo que termina en punto, fuera de las comillas («¿Qué comiste?» no cuenta).
        const frases = p.texto.replace(/«[^»]*»/g, 'X').split(/[.!?](?:\s|$)/).filter((f) => f.trim() !== '');
        expect([nombre, p.titulo, frases.length <= 3]).toEqual([nombre, p.titulo, true]);
        expect([nombre, p.titulo, p.texto.length <= 260]).toEqual([nombre, p.titulo, true]);
      }
    }
  });

  test('ubican, no califican: ninguna palabra que prohíbe TEST-PRJ-009, ni cumplimiento, adherencia, racha o puntaje', () => {
    const textos = [
      ...[AYUDA_DE_LA_COMIDA_DEL_PLAN, ayudaDeLaComidaDiferente('Almuerzo'), AYUDA_DE_QUIEN_VE_QUE, AYUDA_DE_MI_EVOLUCION].map((a) => a.titulo),
      ...AYUDAS.flatMap((a) => a.pasos.flatMap((p) => [p.titulo, p.texto])),
      ...Object.values(TEXTOS_DE_LA_AYUDA_POR_PASOS).map((v) => (typeof v === 'function' ? v(1, 3) : v)),
    ];
    const hallazgos = textos.flatMap((t) =>
      [...terminosProhibidosEn(t), ...terminosProhibidosDeEntrenamientoEn(t), ...terminosProhibidosDeAntropometriaEn(t)].map((p) => `${p} en «${t}»`),
    );
    expect(hallazgos).toEqual([]);
    // La regla de los formularios (lo autoinformado no es una «medición») vale para todo menos «Mi evolución», donde las
    // tomas sí son mediciones del profesional.
    const deMiEvolucion = new Set(AYUDA_DE_MI_EVOLUCION.pasos.flatMap((p) => [p.titulo, p.texto]));
    expect(textos.filter((t) => !deMiEvolucion.has(t)).flatMap((t) => terminosProhibidosDeFormulariosEn(t))).toEqual([]);
    expect(textos.join(' ')).not.toMatch(/cumpli|adherencia|racha|puntaje|bien hecho|mal hecho|excelente|fallaste/i);
  });

  test('cada botón nombrado entre «» es uno que la app dibuja, con su nombre de hoy', () => {
    const nombrados = new Set(AYUDAS.flatMap((a) => a.pasos.flatMap((p) => [...p.texto.matchAll(/«([^»]+)»/g)].map((m) => m[1]!))));
    const reales = new Set<string>([
      R.comiEstaOpcion,
      R.comiLasPorcionesDelPlan,
      R.informarOtraCantidad,
      R.deshacer,
      R.comiAlgoDiferente,
      R.camara,
      R.galeria,
      R.queComiste,
      R.guardarComida('Almuerzo'),
      R.hoy,
      ACCIONES_DE_LA_SERIE.empezar,
      ACCIONES_DE_LA_SERIE.terminar,
      COPY_ENTRENAMIENTO_POR_SERIE.finalizarEntrenamiento,
      COPY_ENTRENAMIENTO_POR_SERIE.columnaRir,
      'RPE',
      V.cambiarEnPrivacidad,
      V.queIncluye,
      V.cambiarEnElVinculo,
      COPY_COMPARTIR.pedidos.si,
      COPY_COMPARTIR.pedidos.ahoraNo,
      VISTAS_DE_MI_EVOLUCION.mapa,
      VISTAS_DE_MI_EVOLUCION.progreso,
      VISTAS_DE_MI_EVOLUCION.indicadores,
      'Ver su progreso',
    ]);
    expect([...nombrados].filter((n) => !reales.has(n))).toEqual([]);
    // Los de la fila de la sesión llevan el número de la serie: «Terminar serie 2».
    expect(TEXTOS_DEL_DESCANSO.empezarSerie(2)).toBe(`${ACCIONES_DE_LA_SERIE.empezar} 2`);
    expect(TEXTOS_DEL_DESCANSO.terminarSerie(2)).toBe(`${ACCIONES_DE_LA_SERIE.terminar} 2`);
    expect(R.guardarComida('Almuerzo')).toBe('Guardar almuerzo');
  });

  test('y las pantallas los dibujan con esas mismas constantes', () => {
    const hoy = leer('pantallas', 'nutricion-hoy.tsx');
    for (const c of ['comiEstaOpcion', 'comiLasPorcionesDelPlan', 'informarOtraCantidad', 'deshacer', 'comiAlgoDiferente']) expect(hoy).toContain(`COPY_REGISTRO_DE_COMIDAS.${c}`);
    const diferente = leer('pantallas', 'comida-diferente.tsx');
    for (const c of ['camara', 'galeria', 'queComiste']) expect(diferente).toContain(`COPY_REGISTRO_DE_COMIDAS.${c}`);
    expect(diferente).toContain('textoDelBotonDeGuardar(estado, comida)');
    expect(leer('borrador-de-comida-diferente.ts')).toMatch(/case 'editando':\s*return COPY_REGISTRO_DE_COMIDAS\.guardarComida\(comida\);/);
    const entrenamiento = leer('pantallas', 'entrenamiento.tsx');
    expect(entrenamiento).toContain('texto={e.finalizarEntrenamiento}');
    expect(leer('descanso-automatico.ts')).toContain('T.terminarSerie');
    expect(leer('pantallas', 'sesion-enfocada.tsx')).toContain('COPY_ENTRENAMIENTO_POR_SERIE');
    const quien = leer('pantallas', 'quien-ve-que.tsx');
    for (const c of ['cambiarEnPrivacidad', 'queIncluye', 'cambiarEnElVinculo']) expect(quien).toContain(`T.${c}`);
    const compartir = leer('compartir.tsx');
    expect(compartir).toContain('C.pedidos.si');
    expect(compartir).toContain('C.pedidos.ahoraNo');
    expect(leer('pantallas', 'antropometria.tsx')).toContain('MAPA: VISTAS_DE_MI_EVOLUCION.mapa, PROGRESO: VISTAS_DE_MI_EVOLUCION.progreso, INDICADORES: VISTAS_DE_MI_EVOLUCION.indicadores');
    expect(leer('pantallas', 'figura-de-la-toma.tsx')).toContain('<Boton texto="Ver su progreso"');
  });

  test('la sesión nombra el esfuerzo en la notación del plan, y no lo nombra si el plan no lo pide', () => {
    const [, serie] = pasosDeLaSesion('RIR');
    expect(serie?.texto).toContain('«RIR»');
    expect(pasosDeLaSesion('RPE')[1]?.texto).toContain('«RPE»');
    expect(pasosDeLaSesion(null)[1]?.texto).not.toMatch(/RIR|RPE/);
  });
});

describe('la pieza y las pantallas (lectura del código)', () => {
  const ui = sinComentarios(leer('ui.tsx'));
  const pieza = ui.slice(ui.indexOf('export function AyudaPorPasos('), ui.indexOf('export function Desplegable('));

  test('es el mismo (?) plegado que «Ayuda», con su estado en la pantalla y sin escribir nada', () => {
    expect(pieza).toContain('<Desplegable titulo={titulo} variante="ayuda" icono="pregunta" control={{ abierto: estado.abierta, alternar: () => despachar({ tipo: \'alternar\' }) }}>');
    expect(pieza).toContain('useReducer((e: EstadoDeLaAyuda, a: AccionDeLaAyuda) => ayudaTras(e, a, total), AYUDA_PLEGADA)');
    expect(pieza).not.toMatch(/api\.|almacen|AsyncStorage|SecureStore/);
    // El desplegable controlado sigue anunciando su estado con la única fuente de la APK.
    const desplegable = ui.slice(ui.indexOf('export function Desplegable('), ui.indexOf('function Chevron('));
    expect(desplegable).toContain('const abierto = control ? control.abierto : abiertoPropio;');
    expect(desplegable).toMatch(/accesibilidadDelDesplegable\(abierto/);
    expect(desplegable).toContain('onPress={alternar}');
  });

  test('TalkBack: el paso se lee entero y otra vez al cambiar; los puntitos no se recorren; los botones son los de siempre', () => {
    expect(pieza).toContain('<View accessible accessibilityLabel={etiquetaDelPaso(indice, pasos)} accessibilityLiveRegion="polite">');
    expect(pieza).toContain('importantForAccessibility="no-hide-descendants"');
    expect(pieza).toContain('deshabilitado={!controles.anterior.habilitado}');
    expect(pieza).toContain("onPress={() => despachar({ tipo: 'anterior' })}");
    expect(pieza).toContain('onPress={() => despachar({ tipo: controles.siguiente.accion })}');
    // Los dos de los pasos y, desde el 2026-12-03, «Cerrar» en la hoja de `BotonDeAyuda` y «Ver la guía de nuevo» (la guía
    // de la primera vez, maqueta del 2026-12-03), que solo aparece si la pantalla tiene guía.
    expect((pieza.match(/<Boton\b/g) ?? []).length).toBe(4);
    expect(pieza).toContain('texto={verLaGuia.texto}');
    expect(pieza).toContain('<Boton texto="Cerrar" tipo="enlace" onPress={cerrar} />');
    // `Boton` da el rol de botón, el estado deshabilitado y los 48 dp de alto.
    const boton = ui.slice(ui.indexOf('export function Boton('), ui.indexOf('function TextoDeError('));
    expect(boton).toContain("accessibilityRole={tipo === 'enlace' ? 'link' : 'button'}");
    expect(boton).toContain('{...estadoParaElLector({ disabled: deshabilitado || ocupado');
    expect(ui).toMatch(/boton: \{ minHeight: 48,/);
  });

  test('los dos temas: los colores salen del tema, sin colores nuevos', () => {
    for (const estilo of ['contadorDelPaso', 'tituloDelPaso', 'puntoDelPaso', 'puntoDelPasoActual']) expect(ui).toMatch(new RegExp(`${estilo}: \\{[^}]*color: COLOR\\.\\w+|${estilo}: \\{[^}]*backgroundColor: COLOR\\.\\w+`));
    expect(pieza).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(sinComentarios(leer('pasos-de-las-ayudas.ts'))).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  test('cada pantalla registra su ayuda por pasos para el (?) de la cabecera (0.36 · A), con 2 o 3 pasos', () => {
    const montajes: readonly [string, RegExp][] = [
      ['pantallas/nutricion-hoy.tsx', /<AyudaEnLaCabecera titulo=\{AYUDA_DE_LA_COMIDA_DEL_PLAN\.titulo\} pasos=\{AYUDA_DE_LA_COMIDA_DEL_PLAN\.pasos\} \/>/],
      ['pantallas/comida-diferente.tsx', /<AyudaEnLaCabecera \{\.\.\.ayudaDeLaComidaDiferente\(comida\)\} \/>/],
      ['pantallas/sesion-enfocada.tsx', /<AyudaEnLaCabecera titulo=\{t\.ayudaTitulo\} pasos=\{pasosDeLaSesion\(pideElEsfuerzo \? notacion : null\)\}>/],
      ['pantallas/quien-ve-que.tsx', /<AyudaEnLaCabecera titulo=\{AYUDA_DE_QUIEN_VE_QUE\.titulo\} pasos=\{AYUDA_DE_QUIEN_VE_QUE\.pasos\} \/>/],
      ['pantallas/antropometria.tsx', /<AyudaEnLaCabecera titulo=\{AYUDA_DE_MI_EVOLUCION\.titulo\} pasos=\{AYUDA_DE_MI_EVOLUCION\.pasos\} \/>/],
    ];
    for (const [archivo, montaje] of montajes) {
      const codigo = sinComentarios(leer(...archivo.split('/')));
      expect([archivo, (codigo.match(montaje) ?? []).length]).toEqual([archivo, 1]);
      // Ninguna queda como desplegable en el cuerpo de la pantalla.
      expect([archivo, /<AyudaPorPasos\b/.test(codigo)]).toEqual([archivo, false]);
    }
    // La cabecera muestra el (?) solo si hay ayuda, al lado de la campana, con el nombre «Ayuda de esta pantalla».
    const cabecera = sinComentarios(leer('cabecera.tsx'));
    expect(cabecera).toContain("export const TEXTO_DE_LA_AYUDA = 'Ayuda de esta pantalla';");
    expect(cabecera).toMatch(/\{ayuda \? \(\s*<Pressable accessibilityRole="button" accessibilityLabel=\{TEXTO_DE_LA_AYUDA\}/);
    expect(cabecera.indexOf('nombre="pregunta"')).toBeLessThan(cabecera.indexOf('nombre="novedades"'));
    expect(cabecera).toContain('<HojaDeAyuda titulo={ayuda.titulo} pasos={ayuda.pasos} detalle={ayuda.detalle}');
    // Ninguna empieza abierta: la pieza no tiene cómo, y el estado inicial es el plegado.
    expect(pieza).not.toContain('abiertoAlInicio');
  });
  test('la sesión no pierde lo que explicaba: sigue entero en «Más detalle»', () => {
    const sesion = sinComentarios(leer('pantallas', 'sesion-enfocada.tsx'));
    const ayuda = sesion.slice(sesion.indexOf('export function AyudaDeLaTabla('), sesion.indexOf('</AyudaEnLaCabecera>'));
    for (const t of ['t.ayudaTildar', 't.ayudaRango', 't.ayudaDestildar', 't.ayudaTiempo', 'e.rirAyuda', 'esfuerzo.ayuda', 't.ayudaGuardado']) expect(ayuda).toContain(t);
    expect(pieza).toContain('<Desplegable titulo={MAS_DETALLE} variante="enlace">');
    expect(ui).toContain("export const MAS_DETALLE = 'Más detalle';");
  });

  test('«Mi evolución» conserva el «Cómo se lee» de cada vista', () => {
    const evolucion = sinComentarios(leer('pantallas', 'antropometria.tsx'));
    expect((evolucion.match(/<Ayuda>/g) ?? []).length).toBe(3);
  });
});
