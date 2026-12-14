/**
 * DL-236 · las salidas web del informe de revisión (RF-INF-15 a 18; tableros 11 y 12 del lienzo del informe): la
 * presentación, el PDF y el recap. Acá van las reglas, sin React, para probarlas solas; las pantallas, en `salidas*.tsx`.
 * Todo sale de la lectura para las salidas (API-INF-06): lo que ya no se ve llega «no disponible» y así se dibuja.
 */
import { claveDelGraficoDelInforme, nombreCortoDeMetrica, type HallazgoLeido, type InformeParaLasSalidas, type ProgresoLeido } from '@be/domain';
import { graficoConDiasSinRegistro, graficoDeLaInstantanea, graficoDelRecap } from './instantanea-reglas';

export type Salida = 'presentacion' | 'pdf' | 'recap';
export const SALIDAS: readonly Salida[] = ['presentacion', 'pdf', 'recap'];

/**
 * La dirección de una salida: la persona por `id`, como el resto de la ficha (DL-041), y la revisión. Con el área
 * (DL-245), si la salida no se puede abrir, el aviso vuelve a la revisión y no a la ficha.
 */
export const hrefDeLaSalida = (salida: Salida, asesoradoId: string, reviewId: string, area: 'nutrition' | 'training' | null = null): string =>
  `/pro/advisees/report?id=${encodeURIComponent(asesoradoId)}&review=${encodeURIComponent(reviewId)}&salida=${salida}${area ? `&area=${area}` : ''}`;

export const salidaDeLaDireccion = (valor: string | null): Salida => (SALIDAS.includes(valor as Salida) ? (valor as Salida) : 'presentacion');

/** Lo que se decidió, en palabras (las del armado y las del formulario de siempre). */
export const TEXTO_DEL_RESULTADO: Readonly<Record<InformeParaLasSalidas['decision']['result'], string>> = {
  MAINTAIN: 'Mantener el plan',
  ADJUST: 'Ajustar el plan',
  REPLACE: 'Sustituir el plan',
  RESCHEDULE_REVIEW: 'Reprogramar la revisión',
  CHANGE_OBJECTIVE: 'Cambiar el objetivo',
  FINALIZE: 'Finalizar el seguimiento',
};

export const NOMBRE_DEL_AREA_EN_LA_SALIDA: Readonly<Record<InformeParaLasSalidas['area'], string>> = { NUTRITION: 'Nutrición', TRAINING: 'Entrenamiento' };

/** El pie de la presentación y del PDF (RF-INF-09): un día sin registro es un día sin dato. */
export const PIE_DE_LOS_DIAS_SIN_REGISTRO = 'Los días sin registro no cuentan como cero.';

/**
 * DL-244 (revisión del PR 421): si los gráficos de un hallazgo tienen algún día sin registro. La nota «no cuenta como
 * cero» va solo donde hay un círculo hueco que explicar. Un gráfico sin instantánea (un informe de antes, dibujado en vivo)
 * puede tenerlos: se dice, como antes. En el recap, el gráfico y el carril que muestra (`graficoDelRecap`).
 */
export function hallazgoConDiasSinRegistro(informe: Pick<InformeParaLasSalidas, 'chartData'>, h: HallazgoLeido, enElRecap = false): boolean {
  const e = h.evidence;
  if (e.kind !== 'CHARTS') return false;
  const graficos = enElRecap ? [e.charts.find((g) => g.availability === 'AVAILABLE') ?? e.charts[0]!] : e.charts;
  return graficos.some((g) => {
    if (g.availability !== 'AVAILABLE') return false;
    const guardado = graficoDeLaInstantanea(informe.chartData, claveDelGraficoDelInforme(g.graph));
    if (!guardado) return true;
    return graficoConDiasSinRegistro(enElRecap ? graficoDelRecap(guardado) : guardado, informe.chartData?.dataAsOf);
  });
}

/** Si algún hallazgo del informe tiene días sin registro: el pie de la presentación y el del PDF lo dicen solo entonces. */
export const informeConDiasSinRegistro = (informe: Pick<InformeParaLasSalidas, 'chartData' | 'findings'>): boolean => informe.findings.some((h) => hallazgoConDiasSinRegistro(informe, h));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const partes = (f: string) => ({ anio: Number(f.slice(0, 4)), mes: Number(f.slice(5, 7)), dia: Number(f.slice(8, 10)) });

/** El día civil de un instante en la zona de la revisión: «registrado el…» no puede pasar al día siguiente a las 21 h. */
export const fechaEnLaZona = (instante: string, zona: string): string => new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instante));

/** «21/12». */
export const fechaCorta = (f: string): string => `${partes(f).dia}/${partes(f).mes}`;
/** «21.12», el número grande de «Lo que sigue» en el recap. */
export const fechaDelRecap = (f: string): string => `${partes(f).dia}.${partes(f).mes}`;
/** «7 de diciembre de 2026». */
export const fechaLarga = (f: string): string => `${partes(f).dia} de ${MESES[partes(f).mes - 1]} de ${partes(f).anio}`;
/** «del 27 de noviembre al 7 de diciembre». */
export function periodoEnPalabras(start: string, end: string): string {
  const a = partes(start);
  const b = partes(end);
  if (start === end) return `el ${a.dia} de ${MESES[a.mes - 1]}`;
  return a.mes === b.mes ? `del ${a.dia} al ${b.dia} de ${MESES[b.mes - 1]}` : `del ${a.dia} de ${MESES[a.mes - 1]} al ${b.dia} de ${MESES[b.mes - 1]}`;
}
/**
 * DL-244 · El período que se muestra en el pie de la presentación y en la cabecera del PDF: el de los gráficos («Mostrar
 * desde»), del primer día que muestra alguno al último. Sin gráficos, el de la revisión; nunca más corto que ella.
 */
export function periodoQueSeMuestra(
  revision: { readonly start: string; readonly end: string },
  hallazgos: readonly HallazgoLeido[],
): { start: string; end: string } {
  let { start, end } = revision;
  for (const h of hallazgos) {
    if (h.evidence.kind !== 'CHARTS') continue;
    if (h.evidence.period.start < start) start = h.evidence.period.start;
    if (h.evidence.period.end > end) end = h.evidence.period.end;
  }
  return { start, end };
}
/** «7/12 al 14/12», o «14/12» solo si es un día (nunca «14/12 al 14/12»); con `conAnio`, el año al final. */
export function periodoEnNumeros(start: string, end: string, conAnio = false): string {
  const anio = conAnio ? `/${end.slice(0, 4)}` : '';
  return start === end ? `${fechaCorta(end)}${anio}` : `${fechaCorta(start)} al ${fechaCorta(end)}${anio}`;
}
/** «27 nov — 7 dic», la píldora de la portada del recap; «14 dic» solo, si es un día. */
export const periodoCorto = (start: string, end: string): string => {
  const corta = (f: string) => `${partes(f).dia} ${MESES[partes(f).mes - 1]!.slice(0, 3)}`;
  return start === end ? corta(end) : `${corta(start)} — ${corta(end)}`;
};

/** El primer nombre, para hablarle a la persona («Carolina, esto vimos…»). Con «Ocultar nombres», la referencia entera. */
export const primerNombre = (nombre: string): string => (/·/.test(nombre) ? nombre : (nombre.trim().split(/\s+/)[0] ?? nombre));

/** Las iniciales del profesional, para el monograma («SP»). */
export const iniciales = (nombre: string): string =>
  nombre
    .replace(/^(Lic|Dr|Dra|Prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase('es-AR'))
    .join('');

/** «en dos semanas», para la portada del recap («Carolina, esto vimos en dos semanas»). */
export function enCuantoTiempo(start: string, end: string): string {
  return tituloDeLaPortada(start, end).replace('Lo que vimos en esta semana', 'en una semana').replace('Lo que vimos en estas dos semanas', 'en dos semanas').replace('Lo que vimos ', '');
}

/** «Lo que vimos en estas dos semanas» según el largo del período. */
export function tituloDeLaPortada(start: string, end: string): string {
  const dias = Math.round((Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000) + 1;
  if (dias <= 8) return 'Lo que vimos en esta semana';
  if (dias <= 16) return 'Lo que vimos en estas dos semanas';
  if (dias <= 35) return 'Lo que vimos en este mes';
  return 'Lo que vimos en este tiempo';
}

// ─── La presentación ─────────────────────────────────────────────────────────────────────────────

export type Diapositiva = { readonly tipo: 'PORTADA' } | { readonly tipo: 'HALLAZGO'; readonly hallazgo: HallazgoLeido } | { readonly tipo: 'CIERRE' };

/** Portada, un hallazgo por pantalla y el cierre con lo que decidimos y la próxima revisión. */
export const diapositivas = (i: InformeParaLasSalidas): readonly Diapositiva[] => [{ tipo: 'PORTADA' }, ...i.findings.map((hallazgo) => ({ tipo: 'HALLAZGO' as const, hallazgo })), { tipo: 'CIERRE' }];

/** La pantalla del hallazgo que tiene esa señal (la letra salta a su hallazgo), o `null`. */
export function diapositivaDeLaLetra(i: InformeParaLasSalidas, letra: string): number | null {
  const L = letra.toLocaleUpperCase('es-AR');
  const k = i.findings.findIndex((h) => h.signals.some((s) => s.letter === L));
  return k < 0 ? null : k + 1;
}

/** Las teclas: ← y → mueven, Inicio y Fin van a los extremos, Esc sale, una letra va a su señal. */
export function teclaDeLaPresentacion(tecla: string, actual: number, total: number, i: InformeParaLasSalidas): { readonly ir: number } | { readonly salir: true } | { readonly letra: string; readonly ir: number } | null {
  if (tecla === 'ArrowRight' || tecla === 'PageDown' || tecla === ' ') return { ir: Math.min(total - 1, actual + 1) };
  if (tecla === 'ArrowLeft' || tecla === 'PageUp') return { ir: Math.max(0, actual - 1) };
  if (tecla === 'Home') return { ir: 0 };
  if (tecla === 'End') return { ir: total - 1 };
  if (tecla === 'Escape') return { salir: true };
  if (/^[a-z]$/i.test(tecla)) {
    const ir = diapositivaDeLaLetra(i, tecla);
    return ir === null ? null : { letra: tecla.toLocaleUpperCase('es-AR'), ir };
  }
  return null;
}

/** Lo que dice una señal debajo del gráfico: «Del 1 al 4 de diciembre», o su nombre si lo tiene. */
export function textoDeLaSenal(s: HallazgoLeido['signals'][number]): string {
  const cuando = s.kind === 'RANGE' ? periodoEnPalabras(s.start, s.end) : s.at.kind === 'DAY' ? periodoEnPalabras(s.at.date, s.at.date) : s.at.kind === 'SESSION' ? 'en una sesión' : s.siteKey ? `en la toma, ${nombreCortoDeMetrica(s.siteKey).toLocaleLowerCase('es-AR')}` : 'en la toma';
  const conMayuscula = cuando.charAt(0).toLocaleUpperCase('es-AR') + cuando.slice(1);
  return s.label ? `${s.label} · ${cuando}` : conMayuscula;
}

// ─── El cambio de una medida ─────────────────────────────────────────────────────────────────────

const conComa = (n: number, decimales: number) => n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: decimales });

/** «92 mm», «74,0 cm» → con la unidad, coma decimal. */
export const valorConUnidad = (v: { readonly value: number; readonly unit: string } | null): string => (v ? `${conComa(v.value, 1)} ${v.unit}`.trim() : '—');

/** Lo que dice un cambio que da cero (DL-245): «sin cambio», no «0 cm». */
export const SIN_CAMBIO = 'sin cambio';

/** «−6 mm», «+0,1 cm»: el signo de verdad (U+2212), nunca un color solo. Cero es «sin cambio», no «0 cm» (DL-245). */
export function diferencia(actual: { readonly value: number; readonly unit: string } | null, comparada: { readonly value: number; readonly unit: string } | null): string | null {
  if (!actual || !comparada || actual.unit !== comparada.unit) return null;
  const d = Math.round((actual.value - comparada.value) * 10) / 10;
  if (d === 0) return SIN_CAMBIO;
  return `${d > 0 ? '+' : '−'}${conComa(Math.abs(d), 1)} ${actual.unit}`.trim();
}

/** La dirección contra lo que busca la persona, en palabras (RN-INF-03). Lo que no va a favor no se dice «a favor». */
export const TEXTO_DE_LA_DIRECCION: Readonly<Record<'TOWARD_GOAL' | 'AWAY_FROM_GOAL' | 'NO_CHANGE' | 'UNKNOWN', string | null>> = {
  TOWARD_GOAL: 'a favor',
  AWAY_FROM_GOAL: 'en otra dirección',
  NO_CHANGE: 'se mantiene',
  UNKNOWN: null,
};

/** La dirección de una medida de la figura, si el recap la marcó en el progreso físico con las mismas tomas. */
export function direccionDeLaMedida(progreso: ProgresoLeido, clave: string, actualId: string, comparadaId: string): keyof typeof TEXTO_DE_LA_DIRECCION | null {
  const f = progreso.physical;
  if (!f || f.availability !== 'AVAILABLE' || f.currentTake?.takeId !== actualId || f.comparedTake?.takeId !== comparadaId) return null;
  return f.measures.find((m) => m.key === clave)?.direction ?? null;
}

// ─── El recap ──────────────────────────────────────────────────────────────────────────────────

export type FormatoDelRecap = InformeParaLasSalidas['recap']['format'];

/**
 * Las medidas de cada formato (RD-05). En la historia, Instagram tapa 250 px arriba y abajo: ahí no va nada que haya que
 * leer (las zonas seguras). En el carrusel no tapa nada: el margen es el del diseño.
 */
export const MEDIDAS_DEL_RECAP: Readonly<Record<FormatoDelRecap, { readonly ancho: number; readonly alto: number; readonly zonaSegura: number; readonly margen: number; readonly nombre: string }>> = {
  STORY_9_16: { ancho: 1080, alto: 1920, zonaSegura: 250, margen: 86, nombre: 'Historia 9:16' },
  CAROUSEL_4_5: { ancho: 1080, alto: 1350, zonaSegura: 0, margen: 86, nombre: 'Carrusel 4:5' },
};

export type PantallaDelRecap =
  | { readonly tipo: 'PORTADA' }
  | { readonly tipo: 'HALLAZGO'; readonly orden: number; readonly hallazgo: HallazgoLeido; readonly frase: string }
  | { readonly tipo: 'FISICO'; readonly medidas: NonNullable<ProgresoLeido['physical']>['measures'] }
  | { readonly tipo: 'FUERZA'; readonly ejercicios: NonNullable<ProgresoLeido['strength']>['exercises']; readonly metrica: NonNullable<ProgresoLeido['strength']>['metric'] }
  | { readonly tipo: 'CONSTANCIA'; readonly constancia: NonNullable<ProgresoLeido['consistency']> }
  | { readonly tipo: 'LO_QUE_SIGUE' }
  /** DL-240: lo que cambia, entero, cuando no entra en «Lo que sigue» (nunca cortado con «…» a la mitad). */
  | { readonly tipo: 'LO_QUE_SIGUE_COMPLETO'; readonly texto: string };

/** Lo que entra en la lámina de «Lo que sigue» como título; más largo, va entero en la lámina siguiente. */
export const LARGO_DE_LO_QUE_SIGUE_EN_UNA_LAMINA = 90;

/** El tamaño de la letra de un título del recap según su largo: no se corta, se achica. */
export const tamanoDelTitulo = (texto: string): 'grande' | 'mediano' | 'chico' => (texto.length > 70 ? 'chico' : texto.length > 40 ? 'mediano' : 'grande');

/**
 * Las pantallas del recap, en orden: la portada, hasta tres hallazgos (los que eligió el profesional, con su frase), las
 * pantallas de progreso que marcó y lo que sigue. Una pantalla de progreso se ofrece solo con lo que va a favor (RD-05:
 * lo que no va a favor no se ofrece como logro); si no hay nada a favor, no va.
 */
export function pantallasDelRecap(i: InformeParaLasSalidas): readonly PantallaDelRecap[] {
  const salida: PantallaDelRecap[] = [{ tipo: 'PORTADA' }];
  // DL-240: una lámina por hallazgo. Los que eligió el profesional para el recap, con su frase; si no eligió, todos.
  const elegidos = i.recap.items.length > 0 ? i.recap.items : i.findings.map((h) => ({ finding: h.number, phrase: null }));
  elegidos.forEach((it, k) => {
    const hallazgo = i.findings.find((h) => h.number === it.finding);
    if (hallazgo) salida.push({ tipo: 'HALLAZGO', orden: k + 1, hallazgo, frase: it.phrase?.trim() || hallazgo.title });
  });
  const p = i.progress;
  const fisicas = p.physical?.availability === 'AVAILABLE' ? p.physical.measures.filter((m) => m.achievement) : [];
  if (fisicas.length > 0) salida.push({ tipo: 'FISICO', medidas: fisicas });
  const fuerza = p.strength?.availability === 'AVAILABLE' ? p.strength.exercises.filter((e) => e.achievement) : [];
  if (p.strength && fuerza.length > 0) salida.push({ tipo: 'FUERZA', ejercicios: fuerza, metrica: p.strength.metric });
  if (p.consistency?.availability === 'AVAILABLE' && p.consistency.achievement) salida.push({ tipo: 'CONSTANCIA', constancia: p.consistency });
  salida.push({ tipo: 'LO_QUE_SIGUE' });
  const queCambia = i.decision.nextAction.description.trim();
  if (queCambia.length > LARGO_DE_LO_QUE_SIGUE_EN_UNA_LAMINA) salida.push({ tipo: 'LO_QUE_SIGUE_COMPLETO', texto: queCambia });
  return salida;
}

/** La base de un cambio del cuerpo: «frente a tu toma del 24/11». */
export const baseDeLaToma = (fecha: string | null, contra: 'PREVIOUS' | 'FIRST'): string =>
  fecha ? `frente a tu toma del ${fechaCorta(fecha)}` : contra === 'FIRST' ? 'frente a tu primera toma del período' : 'frente a tu toma anterior';

/**
 * El cambio principal, para un hallazgo del recap que no tiene nada que dibujar: el primero del progreso físico que va a
 * favor, con su unidad y su base. Sin eso, `null` (va solo el texto).
 */
export function cambioPrincipal(i: InformeParaLasSalidas): { readonly cambio: string; readonly medida: string; readonly base: string } | null {
  const f = i.progress.physical;
  if (!f || f.availability !== 'AVAILABLE') return null;
  const m = f.measures.find((x) => x.achievement && diferencia(x.current, x.compared) !== null);
  if (!m) return null;
  return { cambio: diferencia(m.current, m.compared)!, medida: nombreCortoDeMetrica(m.key), base: baseDeLaToma(f.comparedTake?.date ?? null, f.against) };
}

/** «12 de 14 días con registro», siempre con su base. */
export const textoDeLaConstancia = (c: NonNullable<ProgresoLeido['consistency']>): string => `${c.count} de ${c.base} ${c.unit === 'SESSIONS' ? 'sesiones de la agenda' : 'días con registro'}`;

/** Lo que entra de la explicación en una imagen del recap: el primer párrafo, cortado en una oración si es largo. */
export function explicacionDelRecap(explicacion: string, largo: number): string {
  const primero = (explicacion.split(/\n+/)[0] ?? '').trim();
  if (primero.length <= largo) return primero;
  const oraciones = primero.match(/[^.!?]+[.!?]+/g) ?? [];
  let salida = '';
  for (const o of oraciones) {
    if ((salida + o).trim().length > largo) break;
    salida += o;
  }
  return salida.trim() || `${primero.slice(0, largo - 1).replace(/\s+\S*$/, '')}…`;
}

/** El nombre del archivo que se descarga: «recap-carolina-1-de-5-9x16.png». */
export function archivoDelRecap(nombre: string, numero: number, total: number, formato: FormatoDelRecap): string {
  const limpio =
    primerNombre(nombre)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLocaleLowerCase('es-AR')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'persona';
  return `recap-${limpio}-${numero}-de-${total}-${formato === 'STORY_9_16' ? '9x16' : '4x5'}.png`;
}
