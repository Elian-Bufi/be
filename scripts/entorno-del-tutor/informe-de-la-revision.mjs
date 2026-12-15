// WP-ENTORNO-DEL-TUTOR · la revisión con informe de la muestra (15/12, para la defensa del 18/12): una revisión de
// Entrenamiento de Julieta a Valeria con su informe (DL-236), armada con lo que Valeria registró de verdad. Puro: recibe los
// hechos ya leídos (las sesiones como las devuelve la API, las tomas y las fechas de las versiones del plan) y devuelve el
// cuerpo de API-TRN-22 tal como lo manda el website del profesional. No toca la base ni la API (lo hace `cargar.mjs`).
//
// Las reglas del texto: en rioplatense; nunca «cumplimiento», «adherencia» ni «volumen»; un dato faltante no es cero (se
// dice «sin dato»); ningún diagnóstico. Cada número del texto sale de los hechos: si un hecho no está, la frase no va.

/** Las palabras que no van en un texto de BE (las reglas de la guía de textos). */
export const PALABRAS_QUE_NO_VAN = /cumplimiento|adherencia|volumen/i;

/** Los días que mira la revisión (doce semanas, menos que los 92 de API-TRN-21) y los que mira el gráfico antes de la descarga. */
export const DIAS_DE_LA_REVISION = 84;
export const DIAS_ANTES_DE_LA_MESETA = 7;
/** Una meseta es la misma mejor carga en al menos tantas sesiones seguidas. */
export const SESIONES_DE_LA_MESETA = 4;
/** Una medida que cambia menos que esto (relativo) entre dos tomas se lee como «casi igual» (la tolerancia de RD-05). */
export const CASI_IGUAL = 0.01;

const DIA = 86_400_000;
export const sumarDias = (fecha, n) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
/** La fecha civil de un instante en Buenos Aires. */
export const fechaEnBuenosAires = (instante) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instante));
/** «21/5»: el día y el mes, como se dice. */
export const diaYMes = (fecha) => `${Number(fecha.slice(8, 10))}/${Number(fecha.slice(5, 7))}`;
/** «41,25»: con coma y sin ceros de más. */
export const numero = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
const serie = (s) => (s.reps == null ? `${numero(s.carga)} kg (sin dato de repeticiones)` : `${numero(s.carga)} kg × ${s.reps}`);

/** El registro que vale de una sesión: la corrección vigente, o el original (REG-06-16). */
function registroVigente(e) {
  if (e.effectiveView?.kind === 'CORRECTED') return e.corrections.find((c) => c.correctionId === e.effectiveView.correctionId)?.correction ?? null;
  if (e.effectiveView?.kind === 'NOT_RESOLVABLE') return null;
  return e.original;
}

/**
 * La mejor serie de trabajo (sin las de calentamiento) de cada sesión registrada con ese ejercicio: la de más carga y, con la
 * misma carga, la de más repeticiones (como el progreso de fuerza del recap). Las sesiones sin carga escrita no cuentan:
 * no tienen dato, no son cero. En orden de fecha.
 */
export function mejoresSeries(ejecuciones, versionDelEjercicio) {
  const salida = new Map();
  for (const e of ejecuciones) {
    const r = registroVigente(e);
    if (!r || r.sessionCondition === 'NOT_COMPLETED') continue;
    for (const x of r.exercises ?? []) {
      if (x.performedExerciseVersionId !== versionDelEjercicio || !x.sets) continue;
      for (const s of x.sets) {
        if (s.setKind === 'WARM_UP' || s.load?.value == null || s.load.unit !== 'kg') continue;
        const candidata = { fecha: e.date, ejecucionId: e.executionId, carga: Number(s.load.value), reps: s.completedRepetitions ?? null };
        const ya = salida.get(e.executionId);
        if (!ya || candidata.carga > ya.carga || (candidata.carga === ya.carga && (candidata.reps ?? -1) > (ya.reps ?? -1))) salida.set(e.executionId, candidata);
      }
    }
  }
  return [...salida.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

/** La meseta que termina en la última sesión antes de `antesDe`: la misma mejor carga en sesiones seguidas, o `null`. */
export function mesetaAntesDe(series, antesDe) {
  const previas = series.filter((s) => s.fecha < antesDe);
  const ultima = previas.at(-1);
  if (!ultima) return null;
  let k = previas.length - 1;
  while (k > 0 && previas[k - 1].carga === ultima.carga) k--;
  const tramo = previas.slice(k);
  return tramo.length >= SESIONES_DE_LA_MESETA ? { desde: tramo[0].fecha, hasta: ultima.fecha, carga: ultima.carga, reps: ultima.reps, sesiones: tramo.length } : null;
}

const MEDIDAS = [
  ['peso', 'peso', 'kg'],
  ['perimetro-cintura', 'cintura', 'cm'],
  ['perimetro-cadera', 'cadera', 'cm'],
  ['perimetro-muslo', 'muslo', 'cm'],
  ['perimetro-brazo-flexionado', 'brazo flexionado', 'cm'],
];

/**
 * El cuerpo de API-TRN-22 con su informe. `hechos`:
 * - `hoy`, `periodo` ({ start, end, timeZone }, el de API-TRN-21) y `proxima` (la fecha de la próxima revisión acordada, o `null`);
 * - `plan`: el nombre de la versión vigente; `descarga`: { desde, hasta } (las fechas de la semana de descarga) o `null`;
 * - `banca` y `sentadilla`: { ejercicioId, series } (las mejores series de `mejoresSeries`, de todo lo leído);
 * - `tomas`: las de la profesional, de la más vieja a la más nueva, cada una { id, fecha, medidas: { clave: valor } }.
 * Devuelve `{ cuerpo, resumen }`, o lanza si falta lo mínimo (sin series del press o sin dos tomas en el período).
 */
export function armarLaRevisionConInforme(hechos) {
  const { hoy, periodo, proxima, plan, descarga, banca, sentadilla, tomas } = hechos;
  const hallazgos = [];
  const recap = [];
  let letra = 0;
  const marca = () => String.fromCharCode(65 + letra++);

  // 1 · El press de banca: la meseta, la descarga y lo de después.
  const meseta = descarga ? mesetaAntesDe(banca.series, descarga.desde) : null;
  const despues = banca.series.filter((s) => (descarga ? s.fecha > descarga.hasta : s.fecha >= periodo.start));
  const primera = despues[0];
  const ultimaBanca = banca.series.at(-1);
  if (!ultimaBanca || !primera) throw new Error('No hay sesiones registradas del press de banca para armar el primer hallazgo.');
  const desdeBanca = sumarDias(meseta?.desde ?? descarga?.desde ?? periodo.start, -DIAS_ANTES_DE_LA_MESETA);
  const senales1 = [];
  const partes1 = [];
  if (meseta) {
    senales1.push({ kind: 'RANGE', start: meseta.desde, end: meseta.hasta, label: 'Misma carga' });
    partes1.push(`Del ${diaYMes(meseta.desde)} al ${diaYMes(meseta.hasta)}, tu mejor serie del press de banca quedó en ${numero(meseta.carga)} kg en ${meseta.sesiones} sesiones seguidas (${marca()}).`);
  }
  if (descarga) {
    senales1.push({ kind: 'RANGE', start: descarga.desde, end: descarga.hasta, label: 'Descarga' });
    partes1.push(`Después vino la semana de descarga (${marca()}) y el rango nuevo de 4 a 6 repeticiones: la primera sesión registrada fue de ${serie(primera)}, el ${diaYMes(primera.fecha)}.`);
  }
  senales1.push({ kind: 'POINT', at: { kind: 'DAY', date: ultimaBanca.fecha }, label: 'Última sesión' });
  partes1.push(`En la última sesión registrada, el ${diaYMes(ultimaBanca.fecha)}, llegaste a ${serie(ultimaBanca)} (${marca()}).`);
  partes1.push('El gráfico muestra la mejor serie de cada sesión registrada: una semana sin registro queda sin dato, no en cero.');
  const subioLaBanca = ultimaBanca.carga > (meseta?.carga ?? primera.carga);
  hallazgos.push({
    title: subioLaBanca ? 'El press de banca volvió a subir' : 'El press de banca, desde la descarga',
    explanation: partes1.join(' '),
    evidence: { kind: 'CHARTS', charts: [graficoDeCarga(banca.ejercicioId)], period: { start: desdeBanca, end: hoy } },
    signals: senales1,
  });
  recap.push({ finding: 1, phrase: meseta ? `Press de banca: de ${numero(meseta.carga)} kg a ${numero(ultimaBanca.carga)} kg` : `Press de banca: ${serie(ultimaBanca)}` });

  // 2 · La sentadilla en las doce semanas de la revisión.
  const enElPeriodo = sentadilla.series.filter((s) => s.fecha >= periodo.start && s.fecha <= periodo.end);
  const [desdeS, hastaS] = [enElPeriodo[0], enElPeriodo.at(-1)];
  let subioLaSentadilla = false;
  if (desdeS && hastaS && desdeS !== hastaS) {
    subioLaSentadilla = hastaS.carga > desdeS.carga;
    const verbo = subioLaSentadilla ? 'pasó' : hastaS.carga === desdeS.carga ? 'se mantuvo: fue' : 'pasó';
    hallazgos.push({
      title: subioLaSentadilla ? 'La sentadilla también subió' : hastaS.carga === desdeS.carga ? 'La sentadilla se mantuvo' : 'La sentadilla, con menos carga',
      explanation: `En estas doce semanas registraste ${enElPeriodo.length} sesiones con sentadilla. Tu mejor serie ${verbo} de ${serie(desdeS)} el ${diaYMes(desdeS.fecha)} a ${serie(hastaS)} el ${diaYMes(hastaS.fecha)} (${marca()}).`,
      evidence: { kind: 'CHARTS', charts: [graficoDeCarga(sentadilla.ejercicioId)], period: { start: periodo.start, end: periodo.end } },
      signals: [{ kind: 'POINT', at: { kind: 'DAY', date: hastaS.fecha }, label: 'Última sesión' }],
    });
    recap.push({ finding: hallazgos.length, phrase: `Sentadilla: de ${numero(desdeS.carga)} kg a ${numero(hastaS.carga)} kg` });
  }

  // 3 · La figura: la última toma del período frente a la primera del período.
  const tomasDelPeriodo = tomas.filter((t) => t.fecha >= periodo.start && t.fecha <= periodo.end);
  if (tomasDelPeriodo.length < 2) throw new Error('El período no tiene dos tomas para la figura.');
  const [antes, ahora] = [tomasDelPeriodo[0], tomasDelPeriodo.at(-1)];
  const medidas = MEDIDAS.filter(([clave]) => ahora.medidas[clave] != null || antes.medidas[clave] != null);
  const valor = (t, clave, unidad) => (t.medidas[clave] == null ? 'sin dato' : `${numero(t.medidas[clave])} ${unidad}`);
  const casiIgual = medidas.every(([clave]) => ahora.medidas[clave] != null && antes.medidas[clave] != null && Math.abs(ahora.medidas[clave] - antes.medidas[clave]) <= Math.abs(antes.medidas[clave]) * CASI_IGUAL);
  const cintura = medidas.some(([clave]) => clave === 'perimetro-cintura');
  hallazgos.push({
    title: casiIgual ? 'El peso y los perímetros, casi iguales' : 'El peso y los perímetros, toma a toma',
    explanation: [
      `Entre la toma del ${diaYMes(antes.fecha)} y la del ${diaYMes(ahora.fecha)}: ${medidas.map(([clave, nombre, unidad]) => `${nombre} ${valor(antes, clave, unidad)} → ${valor(ahora, clave, unidad)}`).join('; ')}${cintura ? ` (${marca()}, la cintura)` : ''}.`,
      'El objetivo de esta etapa es la fuerza: las medidas las miramos para acompañarla.',
    ].join(' '),
    evidence: { kind: 'FIGURE', currentTakeId: ahora.id, comparedTakeId: antes.id, measures: medidas.map(([clave]) => clave) },
    signals: cintura ? [{ kind: 'POINT', at: { kind: 'TAKE', takeId: ahora.id }, siteKey: 'perimetro-cintura', label: null }] : [],
  });

  // La decisión: mantener el plan, con lo que dicen los hallazgos.
  const subieron = [subioLaBanca ? 'tu press de banca' : null, subioLaSentadilla ? 'tu sentadilla' : null].filter(Boolean);
  const rationale = [
    subieron.length ? `${subieron.join(' y ').replace(/^./, (c) => c.toUpperCase())} ${subieron.length > 1 ? 'siguen' : 'sigue'} subiendo con el rango de 4 a 6.` : 'Las cargas se sostienen con el rango de 4 a 6.',
    casiIgual ? 'El peso y los perímetros casi no cambiaron.' : null,
    'Seguimos con el mismo plan.',
  ]
    .filter(Boolean)
    .join(' ');
  const cuerpo = {
    period: periodo,
    evidenceReferences: [],
    interpretation: '',
    result: 'MAINTAIN',
    rationale,
    nextAction: { description: `Seguir con «${plan}»: cuando completes las series del press de banca con ${numero(ultimaBanca.carga)} kg y el RIR indicado, subimos la carga.`, ...(proxima ? { nextReviewAt: proxima } : {}) },
    report: {
      findings: hallazgos,
      recap: {
        format: 'STORY_9_16',
        items: recap.slice(0, 3),
        includePhotos: false,
        includeMeasures: false,
        progress: { physical: null, strength: { metric: 'LOAD', exercises: [banca.ejercicioId, sentadilla.ejercicioId] }, consistency: { unit: 'SESSIONS' } },
      },
    },
  };
  return { cuerpo, resumen: { hallazgos: hallazgos.map((h) => h.title), meseta, ultimaBanca, tomas: [antes.fecha, ahora.fecha] } };
}

/** GR-03 de un ejercicio (carga, repeticiones y RIR alineados), en kg: el gráfico de Analizar que elegiría el profesional. */
const graficoDeCarga = (ejercicioId) => ({ kind: 'SUGGESTED', chartId: 'entrenamiento.carga-repeticiones-y-rir', exercise: { kind: 'FIXED', exerciseKey: `e:${ejercicioId}`, unit: 'kg', setIndex: null }, bodyMetric: null });

/** Todos los textos del cuerpo (los que lee la persona), para controlar las reglas. */
export const textosDe = (cuerpo) => [cuerpo.rationale, cuerpo.nextAction.description, ...cuerpo.report.findings.flatMap((h) => [h.title, h.explanation, ...h.signals.map((s) => s.label ?? '')]), ...cuerpo.report.recap.items.map((x) => x.phrase ?? '')];

/** «Ya»: la persona ya tiene una revisión con informe registrada ese día (en Buenos Aires). */
export const yaHayUnaConInforme = (revisiones, hoy) => revisiones.find((r) => r.report && fechaEnBuenosAires(r.recordedAt) === hoy) ?? null;
