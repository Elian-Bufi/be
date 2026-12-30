/**
 * Una rutina dicha en castellano ↔ la estructura con la que BE guarda una plantilla de entrenamiento.
 *
 * Lo que se cuenta (series por músculo y duración) sigue las reglas del dominio: `test/contra-el-dominio.test.mjs` compara
 * las dos cuentas y pasa lo armado por los contratos de verdad. Los kilos van solo si el profesional los dicta (DL-271).
 */
import { randomUUID } from 'node:crypto';
import { ErrorDeBe } from './be.mjs';

const MODELOS = { Lineal: 'LINEAR', 'Doble progresión': 'DOUBLE', Ondulante: 'UNDULATING' };
export const PROGRESIONES = Object.keys(MODELOS);
const DEL_DETALLE = { Lineal: ['aumento_de_carga', 'aumento_de_repeticiones'], 'Doble progresión': ['aumento_de_carga', 'repeticiones'], Ondulante: ['ondas'] };
/** De qué son los kilos: con mancuernas, «20 kg» puede ser cada una o las dos. */
const BASES = { 'de cada mancuerna': 'PER_IMPLEMENT', 'de una sola': 'SINGLE_IMPLEMENT', 'en total': 'TOTAL_EXTERNAL' };
export const LOS_KILOS_SON = Object.keys(BASES);
const SEGUNDOS_POR_REPETICION = 5;
const DURACION = 'Duración';
const INTENSIDAD = 'Intensidad';
/** Antes de DL-263 este conector anotaba el tiempo de una serie como un dato suelto del ejercicio, con este rótulo. Se sigue leyendo. */
const TIEMPO_DE_ANTES = 'Tiempo';

const lugar = (fase, sesion, ejercicio) => `${ejercicio.nombre}, en «${sesion.nombre}»${fase ? ` de «${fase.nombre}»` : ''}`;
export const ejerciciosDe = (rutina) => rutina.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios));

/** La rutina con cada ejercicio del catálogo en su lugar. Si un id no existe, no se arma nada. */
export function resolver(rutina, porId) {
  const faltan = [...new Set(ejerciciosDe(rutina).map((e) => e.id).filter((id) => !porId.has(id)))];
  if (faltan.length > 0) throw new ErrorDeBe(`No hay ejercicios en BE con estos id: ${faltan.join(', ')}. Buscalos de nuevo.`);
  return {
    ...rutina,
    fases: rutina.fases.map((f) => ({
      ...f,
      sesiones: f.sesiones.map((s) => ({ ...s, ejercicios: s.ejercicios.map((e) => ({ ...e, ficha: porId.get(e.id), nombre: porId.get(e.id).nombre })) })),
    })),
  };
}

/** Lo que no se puede guardar, dicho con su lugar. Vacío: se puede. */
export function problemasDe(rutina) {
  const p = [];
  for (const f of rutina.fases) {
    const semanaDeDescarga = f.descarga?.semana;
    if (semanaDeDescarga && f.semanas && semanaDeDescarga > f.semanas) p.push(`La descarga de «${f.nombre}» cae en la semana ${semanaDeDescarga} y la fase dura ${f.semanas}.`);
    if (f.progresion?.modelo === 'Doble progresión' && !f.progresion.repeticiones) p.push(`La doble progresión de «${f.nombre}» necesita el rango de repeticiones.`);
    if (f.progresion?.modelo === 'Ondulante' && !f.progresion.ondas) p.push(`La progresión ondulante de «${f.nombre}» necesita las tres ondas, en % de la carga de trabajo.`);
    if (f.descarga?.series_menos && f.descarga.porcentaje_de_la_carga) p.push(`La descarga de «${f.nombre}» es con menos carga o con menos series, no las dos.`);
    const { modelo, ...detalle } = f.progresion ?? {};
    const sobra = Object.keys(detalle).find((k) => detalle[k] !== undefined && !DEL_DETALLE[modelo].includes(k));
    if (sobra) p.push(`La progresión de «${f.nombre}» es ${modelo.toLowerCase()} y ahí no va ${sobra}.`);
    for (const s of f.sesiones) {
      const vistos = new Set();
      let anterior = null;
      s.ejercicios.forEach((e, n) => {
        const donde = lugar(f, s, e);
        const maneras = [e.repeticiones, e.segundos, e.minutos].filter((x) => x !== undefined).length;
        if (maneras !== 1) p.push(`${donde}: lleva repeticiones, segundos o minutos, uno solo.`);
        const cardio = e.ficha.grupo === 'CARDIO';
        if (e.minutos !== undefined && !cardio) p.push(`${donde}: los minutos son para el cardio; acá van repeticiones o segundos.`);
        if (cardio && e.minutos === undefined) p.push(`${donde}: es cardio y se indica en minutos.`);
        if (e.intensidad !== undefined && !cardio) p.push(`${donde}: la intensidad con palabras es para el cardio; acá va rir o porcentaje_rm.`);
        if (cardio && ((e.series ?? 1) !== 1 || e.rir !== undefined || e.porcentaje_rm !== undefined)) p.push(`${donde}: el cardio va en una sola serie, sin RIR ni % RM.`);
        if (e.rir !== undefined && e.porcentaje_rm !== undefined) p.push(`${donde}: lleva RIR o % RM, no los dos.`);
        if (e.segundos !== undefined && (e.rir !== undefined || e.porcentaje_rm !== undefined)) p.push(`${donde}: un ejercicio por tiempo no lleva RIR ni % RM.`);
        if (!cardio && e.series === undefined) p.push(`${donde}: faltan las series.`);
        if (e.los_kilos_son !== undefined && e.kilos === undefined) p.push(`${donde}: «los_kilos_son» va con los kilos.`);
        if (cardio && e.kilos !== undefined) p.push(`${donde}: el cardio no lleva kilos.`);
        if (e.kilos !== undefined && e.porcentaje_rm !== undefined) p.push(`${donde}: lleva kilos o % RM, no los dos. Con % RM, los kilos salen del 1RM de cada persona al darle la plantilla.`);
        if (Array.isArray(e.kilos) && e.series !== undefined && e.kilos.length !== e.series) p.push(`${donde}: son ${e.series} series y hay kilos para ${e.kilos.length}. Va uno por serie, o uno solo para todas.`);
        if (e.vueltas !== anterior && e.vueltas !== undefined) {
          if (vistos.has(e.vueltas)) p.push(`${donde}: los ejercicios de «${e.vueltas}» tienen que ir seguidos.`);
          vistos.add(e.vueltas);
          const juntos = s.ejercicios.slice(n).filter((x) => x.vueltas === e.vueltas);
          if (juntos.length < 2) p.push(`${donde}: «${e.vueltas}» necesita dos ejercicios o más para ir en vueltas.`);
          if (new Set(juntos.map((x) => x.series)).size > 1) p.push(`${donde}: los ejercicios de «${e.vueltas}» llevan la misma cantidad de series, que son las vueltas.`);
          if (juntos.some((x) => x.ficha.grupo === 'CARDIO')) p.push(`${donde}: el cardio no va en vueltas.`);
        }
        anterior = e.vueltas;
      });
    }
  }
  return p;
}

const enKilos = (value) => ({ value, unit: 'kg' });
export const tieneKilos = (rutina) => ejerciciosDe(rutina).some((e) => e.kilos !== undefined);

function prescripcionDe(e, prescriptionId) {
  const cardio = e.minutos !== undefined;
  const parametros = cardio
    ? [{ label: DURACION, value: e.minutos, unit: 'min' }, ...(e.intensidad ? [{ label: INTENSIDAD, value: e.intensidad, unit: null }] : [])]
    : [];
  const r = e.repeticiones;
  const repetitions = e.segundos !== undefined ? { seconds: e.segundos } : r === undefined ? null : r.desde === r.hasta ? { value: r.desde } : { min: r.desde, max: r.hasta };
  const criterio = e.rir !== undefined ? ['RIR', e.rir] : e.porcentaje_rm !== undefined ? ['PERCENT_RM', e.porcentaje_rm] : null;
  return {
    prescriptionId,
    exerciseVersionId: e.ficha.versionId,
    sets: Array.from({ length: cardio ? 1 : e.series }, (_, n) => ({ repetitions, ...(Array.isArray(e.kilos) ? { suggestedLoad: enKilos(e.kilos[n]) } : {}) })),
    ...(typeof e.kilos === 'number' ? { suggestedLoad: enKilos(e.kilos) } : {}),
    ...(e.los_kilos_son ? { loadBasis: BASES[e.los_kilos_son] } : {}),
    intensity: criterio ? { criterion: criterio[0], target: { value: criterio[1] } } : null,
    professionalParameters: parametros,
    ...(e.nota ? { note: e.nota } : {}),
    ...(e.descanso_segundos !== undefined ? { restSeconds: e.descanso_segundos } : {}),
    ...(e.por_lado ? { repetitionBasis: 'PER_SIDE' } : {}),
  };
}

function sesionDe(s, nuevoId) {
  const grupos = new Map();
  for (const e of s.ejercicios) {
    if (e.vueltas === undefined || grupos.has(e.vueltas)) continue;
    grupos.set(e.vueltas, { groupId: `g-${grupos.size + 1}`, label: e.vueltas, kind: 'ROUNDS', rounds: e.series });
  }
  const prescriptions = s.ejercicios.map((e) => ({ ...prescripcionDe(e, nuevoId()), ...(e.vueltas !== undefined ? { exerciseGroupId: grupos.get(e.vueltas).groupId } : {}) }));
  return { sessionId: nuevoId(), label: s.nombre, ...(s.indicaciones ? { instructions: s.indicaciones } : {}), prescriptions, ...(grupos.size > 0 ? { exerciseGroups: [...grupos.values()] } : {}) };
}

function reglaDe(f, blockId) {
  const { progresion: m, descarga: d } = f;
  if (!m && !d) return [];
  return [
    {
      blockId,
      model: m ? MODELOS[m.modelo] : null,
      loadStep: m && m.modelo !== 'Ondulante' ? (m.aumento_de_carga ?? null) : null,
      repStep: m?.modelo === 'Lineal' ? (m.aumento_de_repeticiones ?? null) : null,
      repRange: m?.modelo === 'Doble progresión' ? { min: m.repeticiones.desde, max: m.repeticiones.hasta } : null,
      waves: m?.modelo === 'Ondulante' ? m.ondas : null,
      deload: d ? { week: d.semana, mode: d.series_menos ? 'SETS' : 'LOAD', workingLoadShare: d.porcentaje_de_la_carga ?? 80, setsRemoved: d.series_menos ?? 1 } : null,
      prescriptionIds: null,
    },
  ];
}

/** Lo que se le manda a BE: la estructura y la planificación, con los mismos identificadores en las dos. Sin `copySuggestedLoads`, BE saca los kilos. */
export function paraGuardar(rutina, nuevoId = randomUUID) {
  const blocks = rutina.fases.map((f) => ({ blockId: nuevoId(), label: f.nombre, ...(f.proposito ? { purpose: f.proposito } : {}), sessions: f.sesiones.map((s) => sesionDe(s, nuevoId)) }));
  const todas = blocks.flatMap((b) => b.sessions.flatMap((s) => s.prescriptions));
  const conRm = todas.filter((p) => p.intensity?.criterion === 'PERCENT_RM').length;
  const conRir = todas.filter((p) => p.intensity?.criterion === 'RIR').length;
  // Sin esto, un ejercicio sin criterio heredaría el del plan y se leería como un dato que falta. A lo que va por tiempo BE no se lo pide.
  const sinCriterio = todas.filter((p) => p.intensity === null && !p.sets.every((s) => s.repetitions?.seconds)).map((p) => p.prescriptionId);
  const intensidad = conRm + conRir === 0 ? 'NONE' : conRm > conRir ? 'PERCENT_RM' : 'RIR';
  const semanas = rutina.fases.map((f) => f.semanas ?? null);
  const progresiones = rutina.fases.flatMap((f, n) => reglaDe(f, blocks[n].blockId));
  return {
    structure: { blocks },
    ...(tieneKilos(rutina) ? { copySuggestedLoads: true } : {}),
    planning: {
      weeks: semanas.includes(null) ? null : semanas.reduce((a, b) => a + b, 0),
      phases: blocks.map((b, n) => ({ blockId: b.blockId, weeks: semanas[n] })),
      ...(progresiones.length > 0 ? { progressions: progresiones } : {}),
      ...(intensidad !== 'RIR' ? { intensity: intensidad } : {}),
      ...(intensidad !== 'NONE' && sinCriterio.length > 0 ? { withoutIntensity: sinCriterio } : {}),
    },
  };
}

// ─── Volver a leerla ─────────────────────────────────────────────────────────

const DE_LA_BASE = Object.fromEntries(Object.entries(BASES).map(([k, v]) => [v, k]));
const DEL_MODELO = Object.fromEntries(Object.entries(MODELOS).map(([k, v]) => [v, k]));
const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));

/** El tiempo anotado como se hacía antes de DL-263, en su lugar de ahora: en cada serie. */
function conElTiempoEnSuLugar(p) {
  const anotado = p.professionalParameters?.find((q) => q.label === TIEMPO_DE_ANTES && q.unit === 's' && Number.isInteger(q.value) && q.value > 0);
  if (!anotado || p.sets.some((s) => s.repetitions)) return p;
  return { ...p, sets: p.sets.map((s) => ({ ...s, repetitions: { seconds: anotado.value } })), professionalParameters: p.professionalParameters.filter((q) => q !== anotado) };
}

/**
 * El editor de BE repite en cada serie el RIR y el descanso del ejercicio. Si son iguales en todas, dicen lo mismo una sola
 * vez en el ejercicio; si alguna es distinta, quedan como están.
 */
function sinRepetir(guardado) {
  const p = conElTiempoEnSuLugar(guardado);
  const enTodas = (k) => (p.sets.length > 0 && p.sets.every((s) => (s[k] ?? null) === (p.sets[0][k] ?? null)) ? (p.sets[0][k] ?? null) : null);
  const [rir, descanso] = [enTodas('rir'), enTodas('restSeconds')];
  const sobraRir = rir !== null && p.intensity?.criterion === 'RIR' && p.intensity.target.value === rir;
  const sobraDescanso = descanso !== null && (p.restSeconds ?? descanso) === descanso;
  return {
    ...p,
    ...(sobraDescanso ? { restSeconds: descanso } : {}),
    sets: p.sets.map((s) => ({ ...s, ...(sobraRir ? { rir: undefined } : {}), ...(sobraDescanso ? { restSeconds: undefined } : {}) })),
  };
}
/**
 * Los kilos, dichos de una sola manera: en el ejercicio si son los mismos en todas las series, y si no, en cada una. La serie que no los
 * dice toma los del ejercicio; con `null` no lleva, aunque el ejercicio los tenga (DL-122).
 */
function conLosKilosUnaVez(p) {
  const deCadaUna = p.sets.map((s) => (s.suggestedLoad === undefined ? (p.suggestedLoad ?? null) : s.suggestedLoad));
  const iguales = deCadaUna.length > 0 && deCadaUna.every((c) => c?.value === deCadaUna[0]?.value && c?.unit === deCadaUna[0]?.unit);
  return { ...p, suggestedLoad: iguales ? deCadaUna[0] : null, sets: p.sets.map((s, n) => ({ ...s, suggestedLoad: iguales ? undefined : deCadaUna[n] })) };
}
const sinRepetirEn = (structure) => ({
  ...structure,
  blocks: structure.blocks.map((b) => ({ ...b, ...(b.sessions ? { sessions: b.sessions.map((s) => ({ ...s, prescriptions: s.prescriptions.map((p) => conLosKilosUnaVez(sinRepetir(p))) })) } : {}) })),
});

/** Los de las series de trabajo: uno, o uno por serie. En libras, o si a alguna le faltan, no se dicen: acá no se podrían volver a escribir. */
function kilosDe(p) {
  const cargas = p.suggestedLoad ? [p.suggestedLoad] : p.sets.filter((s) => s.setKind !== 'WARM_UP').map((s) => s.suggestedLoad);
  if (cargas.length === 0 || cargas.some((c) => c?.unit !== 'kg')) return undefined;
  return p.suggestedLoad || cargas.every((c) => c.value === cargas[0].value) ? cargas[0].value : cargas.map((c) => c.value);
}

function ejercicioLeido(guardado, grupos, fichaDe) {
  const p = conLosKilosUnaVez(sinRepetir(guardado));
  const de = (rotulo) => p.professionalParameters?.find((q) => q.label === rotulo)?.value;
  // Las aproximaciones no son series de trabajo: contarlas acá diría una serie de más.
  const series = p.sets.filter((s) => s.setKind !== 'WARM_UP');
  const r = series[0]?.repetitions;
  const enTodas = (k) => (series.length > 0 && series.every((s) => s[k] === series[0][k]) ? series[0][k] : undefined);
  const minutos = de(DURACION);
  const cardio = typeof minutos === 'number';
  return limpio({
    id: fichaDe(p.exerciseVersionId)?.id,
    nombre: fichaDe(p.exerciseVersionId)?.nombre,
    series: cardio ? undefined : series.length,
    repeticiones: !r || 'seconds' in r ? undefined : 'value' in r ? { desde: r.value, hasta: r.value } : { desde: r.min, hasta: r.max },
    segundos: r?.seconds,
    minutos: cardio ? minutos : undefined,
    intensidad: cardio ? de(INTENSIDAD) : undefined,
    rir: p.intensity?.criterion === 'RIR' ? p.intensity.target.value : p.intensity ? undefined : enTodas('rir'),
    porcentaje_rm: p.intensity?.criterion === 'PERCENT_RM' ? p.intensity.target.value : undefined,
    kilos: kilosDe(p),
    los_kilos_son: DE_LA_BASE[p.loadBasis],
    descanso_segundos: p.restSeconds ?? enTodas('restSeconds'),
    por_lado: p.repetitionBasis === 'PER_SIDE' || undefined,
    vueltas: p.exerciseGroupId ? grupos.get(p.exerciseGroupId) : undefined,
    nota: p.note,
  });
}

/** Lo guardado en BE, con las palabras de la rutina. `fichaDe(versionId)` → `{ id, nombre }`. */
export function loGuardado({ name, description, structure, planning }, fichaDe) {
  return limpio({
    nombre: name,
    descripcion: description,
    fases: structure.blocks.map((b) => {
      const regla = planning?.progressions?.find((x) => x.blockId === b.blockId && x.prescriptionIds === null);
      return limpio({
        nombre: b.label,
        proposito: b.purpose,
        semanas: planning?.phases?.find((x) => x.blockId === b.blockId)?.weeks,
        progresion: regla?.model
          ? limpio({
              modelo: DEL_MODELO[regla.model],
              aumento_de_carga: regla.loadStep,
              aumento_de_repeticiones: regla.repStep,
              repeticiones: regla.repRange ? { desde: regla.repRange.min, hasta: regla.repRange.max } : undefined,
              ondas: regla.waves,
            })
          : undefined,
        descarga: regla?.deload
          ? { semana: regla.deload.week, ...(regla.deload.mode === 'SETS' ? { series_menos: regla.deload.setsRemoved } : { porcentaje_de_la_carga: regla.deload.workingLoadShare }) }
          : undefined,
        sesiones: [...(b.microcycles ?? []).flatMap((m) => m.sessions), ...(b.sessions ?? [])].map((s) => {
          const grupos = new Map((s.exerciseGroups ?? []).map((g) => [g.groupId, g.label]));
          return limpio({ nombre: s.label, indicaciones: s.instructions, ejercicios: s.prescriptions.map((p) => ejercicioLeido(p, grupos, fichaDe)) });
        }),
      });
    }),
  });
}

/** La misma cosa sin identificadores, sin lo vacío y sin el orden de las claves, para comparar. */
function esencia(x, llave = '') {
  if (Array.isArray(x)) {
    const l = x.map((y) => esencia(y));
    return l.length > 0 ? l : undefined;
  }
  if (x === null || typeof x !== 'object') return x ?? undefined;
  const r = {};
  for (const k of Object.keys(x).sort()) {
    if (['blockId', 'microcycleId', 'sessionId', 'prescriptionId', 'groupId', 'exerciseGroupId'].includes(k)) continue;
    const v = k === 'withoutIntensity' ? undefined : esencia(x[k], k);
    if (v !== undefined) r[k] = v;
  }
  return Object.keys(r).length > 0 || llave === '' ? r : undefined;
}

/**
 * `true` si con las palabras de acá se puede volver a escribir todo lo que hay en BE. Si el profesional cargó en el editor
 * algo que acá no tiene lugar (libras, aproximaciones, series distintas entre sí), es `false`: reescribirla lo borraría. También si
 * los kilos están en un borrador que no los va a conservar: escribirla de nuevo cambiaría lo que eligió.
 */
export function seConservaEntera(guardado, porId, fichaDe) {
  const leida = loGuardado(guardado, fichaDe);
  if (ejerciciosDe(leida).some((e) => !porId.has(e.id))) return false;
  if (guardado.structure.blocks.some((b) => (b.microcycles ?? []).length > 0)) return false;
  if (guardado.copySuggestedLoads === false && tieneKilos(leida)) return false;
  let rehecha;
  try {
    const r = resolver(leida, porId);
    if (problemasDe(r).length > 0) return false;
    rehecha = paraGuardar(r);
  } catch {
    return false;
  }
  const igual = (a, b) => JSON.stringify(esencia(a)) === JSON.stringify(esencia(b));
  const plan = (p) => {
    const semanas = (p?.phases ?? []).map((f) => f.weeks ?? 0);
    return { ...p, weeks: undefined, phases: semanas.some(Boolean) ? semanas : undefined };
  };
  return igual(rehecha.structure, sinRepetirEn(guardado.structure)) && igual(plan(rehecha.planning), plan(guardado.planning));
}

// ─── Las cuentas ─────────────────────────────────────────────────────────────

/** Series por semana de cada músculo: 1 si es principal y ½ si es secundario, con cada sesión una vez por semana. */
export function seriesPorMusculo(sesiones) {
  const series = new Map();
  const sinMusculos = [];
  for (const s of sesiones) {
    for (const e of s.ejercicios) {
      const roles = new Map();
      for (const z of e.ficha.zonas) roles.set(z.zoneId, z.role === 'PRIMARY' || roles.get(z.zoneId) === 'PRIMARY' ? 'PRIMARY' : 'SECONDARY');
      if (roles.size === 0 && e.ficha.grupo !== 'CARDIO') sinMusculos.push(e.nombre);
      for (const [zona, rol] of roles) series.set(zona, (series.get(zona) ?? 0) + (e.series ?? 1) * (rol === 'PRIMARY' ? 1 : 0.5));
    }
  }
  return { series, sinMusculos: [...new Set(sinMusculos)] };
}

const enMinutos = (segundos) => (segundos <= 0 ? 0 : Math.max(1, Math.round(segundos / 60)));
/** Los minutos de una sesión con la cuenta de BE: descansos, 5 segundos por repetición, lo que dura cada serie por tiempo y cardio. Lo que va por lado, dos veces. */
export function minutosDe(sesion) {
  let descansos = 0;
  let series = 0;
  let cardio = 0;
  for (const e of sesion.ejercicios) {
    if (e.minutos !== undefined) {
      cardio += e.minutos * 60;
      continue;
    }
    descansos += e.series * (e.descanso_segundos ?? 0);
    series += e.series * (e.por_lado ? 2 : 1) * (e.segundos ?? ((e.repeticiones.desde + e.repeticiones.hasta) / 2) * SEGUNDOS_POR_REPETICION);
  }
  return enMinutos(descansos) + enMinutos(series) + enMinutos(cardio);
}
