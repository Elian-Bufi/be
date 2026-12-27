/**
 * El filtro entre lo que BE sabe de una persona y lo que ve el asistente (DL-257).
 *
 * Son dos pasos. Primero se arma un resumen **de cero**, solo con los campos de esta lista: lo que BE sume mañana no sale
 * hasta que alguien lo agregue acá. No van nombres, fechas, edad, sexo, kilos ni textos libres; los días se cuentan en
 * semanas y las cargas y las medidas, en cuánto cambiaron. Lo que comió va en promedios redondeados (`revision.mjs`). Después una red mira el texto final: si quedó un nombre, una
 * fecha, un correo o un identificador que no es del catálogo, no sale nada.
 *
 * Esto **no** vuelve anónimo el dato: el profesional puede volver a unirlo con su persona, y por eso sigue siendo personal
 * (08 §22).
 */
import { comidasGuardadas } from './comidas.mjs';
import { sinTildes } from './catalogo.mjs';
import { loGuardado } from './rutina.mjs';

export const SEMANAS = 6;
const DIA_MS = 86_400_000;
const alCinco = (v, paso) => Math.round(v / paso) * paso;
const unDecimal = (v) => Math.round(v * 10) / 10;
const cambio = (de, a) => unDecimal(((a - de) / de) * 100);
const promedio = (l) => (l.length > 0 ? unDecimal(l.reduce((a, b) => a + b, 0) / l.length) : null);

// ─── Los rótulos que escribe el profesional ──────────────────────────────────

/** Un rótulo pasa solo si todas sus palabras son de esta lista; si no, se lo llama por su número. */
const PALABRAS = new Set(
  (
    'dia dias de del la el los y con sin en para todos todas semana entrenamiento descanso libre ' +
    'desayuno almuerzo merienda cena colacion colaciones media manana tarde noche snack pre post entreno opcion comida plato ' +
    'superior inferior torso pierna piernas empuje tiron traccion cuerpo completo full body brazos hombros espalda pecho gluteos abdomen core cardio ' +
    'base fuerza hipertrofia volumen adaptacion descarga pico mantenimiento definicion resistencia potencia tecnica fase bloque sesion ' +
    'lunes martes miercoles jueves viernes sabado domingo a b c d e f i ii iii iv'
  ).split(' '),
);
export function rotulo(texto, siNo) {
  const palabras = sinTildes(texto ?? '').split(/[^a-z0-9ñ]+/).filter(Boolean);
  return palabras.length > 0 && palabras.every((p) => PALABRAS.has(p) || /^\d{1,2}$/.test(p)) ? texto.trim() : siNo;
}
const INTENSIDAD_CONOCIDA = /^(zona [1-5]|esfuerzo \d{1,2} de 10)$/i;

// ─── Entrenamiento ───────────────────────────────────────────────────────────

const registroVigente = (e) => (e.effectiveView.kind === 'CORRECTED' ? (e.corrections.find((c) => c.correctionId === e.effectiveView.correctionId)?.correction ?? e.original) : e.original);
/** La última serie de cada vez, que es la que dibuja el gráfico de BE. La carga va frente a la de la primera vez, en porcentaje. */
function ultimasSeriesDe(veces) {
  const primera = veces.find((v) => v.ultima.load?.value > 0)?.ultima.load;
  return veces.map(({ semana, ultima: s }) => ({
    semana,
    carga: primera && s.load?.value > 0 && s.load.unit === primera.unit ? cambio(primera.value, s.load.value) : null,
    repeticiones: s.completedRepetitions ?? null,
    segundos: s.durationSeconds ?? null,
    rir: s.rir ?? null,
  }));
}
/** Lo que pedía el plan para esa última serie, si hizo el ejercicio indicado. */
function loIndicadoEn(ejecucion, versionId) {
  const pedido = ejecucion.plannedSession?.prescriptions?.find((p) => p.exerciseVersionId === versionId);
  const serie = pedido?.sets?.filter((s) => s.setKind !== 'WARM_UP').at(-1);
  if (!serie) return null;
  // El objetivo de cada serie, si el plan lo tiene (DL-122); si no, la intensidad del ejercicio.
  const delEjercicio = pedido.intensity?.criterion === 'RIR' ? pedido.intensity.target.value : null;
  return { repeticiones: serie.target?.repetitions ?? serie.repetitions ?? null, rir: serie.target ? serie.target.rir ?? null : delEjercicio };
}
const semanaDe = (fecha, inicio) => Math.floor((Date.parse(fecha) - Date.parse(inicio)) / DIA_MS / 7) + 1;
const nombrePublico = (ficha, siNo) => (ficha && !ficha.propio ? ficha.nombre : siNo);

/** Con `vezPorVez` (la revisión, DL-267) suma la última serie de cada vez y lo que pedía el plan. */
export function entrenamientoDe(contexto, porId, { vezPorVez = false } = {}) {
  // Lo que se hizo puede citar una versión anterior del ejercicio: su id sale de la sesión indicada.
  const porVersion = new Map([...porId.values()].map((f) => [f.versionId, f]));
  for (const e of contexto.registeredExecutions) for (const p of e.plannedSession?.prescriptions ?? []) if (porId.has(p.exerciseId)) porVersion.set(p.exerciseVersionId, porId.get(p.exerciseId));
  const inicio = contexto.period.start;
  const porSemana = Array.from({ length: SEMANAS }, () => 0);
  const ejercicios = new Map();
  const cambiados = new Map();
  let noHechas = 0;
  let sinDetalle = 0;
  for (const e of contexto.registeredExecutions) {
    const r = registroVigente(e);
    if (r.sessionCondition === 'NOT_COMPLETED') {
      noHechas++;
      continue;
    }
    const semana = semanaDe(e.date, inicio);
    if (semana >= 1 && semana <= SEMANAS) porSemana[semana - 1]++;
    for (const x of r.exercises ?? []) {
      const hecho = porVersion.get(x.performedExerciseVersionId);
      if (x.substituted) {
        const clave = `${nombrePublico(porVersion.get(x.prescribedExerciseVersionId), 'un ejercicio propio')} por ${nombrePublico(hecho, 'un ejercicio propio')}`;
        cambiados.set(clave, (cambiados.get(clave) ?? 0) + 1);
      }
      const series = (x.sets ?? []).filter((s) => s.setKind !== 'WARM_UP');
      if (series.length === 0) continue;
      if (!hecho || hecho.propio) {
        sinDetalle++;
        continue;
      }
      const conCarga = series.filter((s) => s.load && s.load.value > 0);
      const mayor = conCarga.reduce((a, s) => (!a || s.load.value > a.load.value ? s : a), null);
      const rir = series.map((s) => s.rir).filter((v) => typeof v === 'number');
      const lista = ejercicios.get(hecho.id) ?? [];
      lista.push({ fecha: e.date, semana, series: series.length, carga: mayor?.load ?? null, repeticiones: mayor?.completedRepetitions ?? null, rir: promedio(rir), ultima: series.at(-1), indicado: x.substituted ? null : loIndicadoEn(e, x.prescribedExerciseVersionId) });
      ejercicios.set(hecho.id, lista);
    }
  }
  const progreso = [...ejercicios].map(([id, veces]) => {
    veces.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const [primera, ultima] = [veces.find((v) => v.carga), veces.findLast((v) => v.carga)];
    const comparable = primera && ultima && primera !== ultima && primera.carga.unit === ultima.carga.unit;
    const rir = veces.slice(-3).map((v) => v.rir).filter((v) => v !== null);
    return {
      id,
      nombre: porId.get(id).nombre,
      veces: veces.length,
      ...(comparable
        ? { cambio_de_carga_en_porcentaje: cambio(primera.carga.value, ultima.carga.value), entre_semanas: [primera.semana, ultima.semana], repeticiones: [primera.repeticiones, ultima.repeticiones] }
        : {}),
      ...(rir.length > 0 ? { rir_de_las_ultimas_veces: promedio(rir) } : {}),
      series_la_ultima_vez: veces.at(-1).series,
      ...(vezPorVez ? { ultimas_series: ultimasSeriesDe(veces), indicado: veces.findLast((v) => v.indicado)?.indicado ?? null } : {}),
    };
  });
  return {
    sesiones_hechas_por_semana: porSemana,
    sesiones_registradas_como_no_realizadas: noHechas,
    ejercicios: progreso.sort((a, b) => b.veces - a.veces),
    ...(sinDetalle > 0 ? { veces_con_un_ejercicio_que_no_esta_en_el_catalogo_de_be: sinDetalle } : {}),
    ...(cambiados.size > 0 ? { cambios_de_ejercicio: [...cambiados].map(([que, veces]) => ({ que, veces })) } : {}),
  };
}

/** El plan vigente en el formato de `guardar_rutina`, sin sus textos: sirve para cambiarle algo y guardarlo como plantilla. */
export function planDeEntrenamiento(plan, porId) {
  const deVersion = new Map(plan.blocks.flatMap((b) => [...(b.microcycles ?? []).flatMap((m) => m.sessions), ...(b.sessions ?? [])].flatMap((s) => s.prescriptions.map((p) => [p.exerciseVersionId, p.exerciseId]))));
  const { fases } = loGuardado({ name: undefined, description: null, structure: { blocks: plan.blocks }, planning: null }, (v) => ({ id: deVersion.get(v) }));
  return {
    fases: fases.map((f, n) => ({
      nombre: rotulo(f.nombre, `Fase ${n + 1}`),
      sesiones: f.sesiones.map((s, k) => {
        const vueltas = [...new Set(s.ejercicios.map((e) => e.vueltas).filter(Boolean))];
        return {
          nombre: rotulo(s.nombre, `Sesión ${k + 1}`),
          ejercicios: s.ejercicios.map(({ id, series, repeticiones, segundos, minutos, intensidad, rir, porcentaje_rm, descanso_segundos, por_lado, vueltas: v }) =>
            Object.fromEntries(
              Object.entries({
                id: porId.has(id) ? id : undefined,
                nombre: nombrePublico(porId.get(id), 'Un ejercicio propio'),
                series,
                repeticiones,
                segundos: typeof segundos === 'number' ? segundos : undefined,
                minutos,
                intensidad: INTENSIDAD_CONOCIDA.test(intensidad ?? '') ? intensidad : undefined,
                rir,
                porcentaje_rm,
                descanso_segundos,
                por_lado,
                vueltas: v ? `Vueltas ${vueltas.indexOf(v) + 1}` : undefined,
              }).filter(([, x]) => x !== undefined),
            ),
          ),
        };
      }),
    })),
  };
}

// ─── Nutrición ───────────────────────────────────────────────────────────────

/** Una diferencia más chica que esto es de la balanza, no de lo que se comió. */
const DIFERENCIA_QUE_CUENTA = 0.1;

export function nutricionDe(contexto, alimentos) {
  const publicos = new Set([...alimentos.values()].filter((a) => a.nivel !== 'YOURS').map((a) => a.nombre));
  const dias = contexto.descriptiveContrast.days;
  const comidas = new Map();
  const cantidades = new Map();
  let fueraDelPlan = 0;
  for (const d of dias) {
    const yaContadas = new Set(d.meals.flatMap((m) => m.differentMealExecutionIds ?? []));
    fueraDelPlan += (d.outsidePrescription ?? []).filter((x) => !yaContadas.has(x.executionId)).length;
    d.meals.forEach((m, n) => {
      const nombre = rotulo(m.label, `Comida ${n + 1}`);
      const c = comidas.get(nombre) ?? { con_una_opcion_del_plan: 0, con_otra_cosa: 0 };
      if (m.state === 'REGISTERED') c.con_una_opcion_del_plan++;
      if ((m.differentMealExecutionIds?.length ?? 0) > 0) c.con_otra_cosa++;
      comidas.set(nombre, c);
      for (const q of m.quantityDifferences ?? []) {
        if (!q.difference || !publicos.has(q.name) || Math.abs(q.difference) < q.prescribed.value * DIFERENCIA_QUE_CUENTA) continue;
        const x = cantidades.get(q.name) ?? { de_mas: 0, de_menos: 0 };
        x[q.difference > 0 ? 'de_mas' : 'de_menos']++;
        cantidades.set(q.name, x);
      }
    });
  }
  const o = contexto.objective;
  const macro = (x) => (x?.unit === 'g/day' ? alCinco(x.value, 5) : null);
  return {
    dias_con_algun_registro: dias.filter((d) => d.dataState === 'HAS_DATA').length,
    dias_del_periodo: dias.length,
    comidas: Object.fromEntries(comidas),
    otras_comidas_fuera_del_plan: fueraDelPlan,
    // Una vez no dice nada: solo lo que se repite.
    cantidades_distintas_a_las_indicadas: [...cantidades]
      .filter(([, x]) => x.de_mas + x.de_menos >= 3)
      .sort((a, b) => b[1].de_mas + b[1].de_menos - (a[1].de_mas + a[1].de_menos))
      .slice(0, 8)
      .map(([alimento, x]) => ({ alimento, ...x })),
    ...(o
      ? {
          objetivo_por_dia: {
            kcal: o.estimatedEnergyRequirement?.unit === 'kcal/day' ? alCinco(o.estimatedEnergyRequirement.value, 50) : null,
            proteinas: macro(o.macronutrientDistribution?.protein),
            carbohidratos: macro(o.macronutrientDistribution?.carbohydrate),
            grasas: macro(o.macronutrientDistribution?.fat),
          },
          // Si empezó a mitad del período, lo de antes se comió con otro objetivo: compararlo sin decirlo engaña.
          ...(o.effectiveFrom?.slice(0, 10) > contexto.period?.start ? { objetivo_desde_la_semana: semanaDe(o.effectiveFrom.slice(0, 10), contexto.period.start) } : {}),
        }
      : {}),
  };
}

/** El plan vigente en el formato de `guardar_plan_de_comidas`, sin sus textos. */
export function planDeComidas(plan, alimentos, recetas) {
  // Una receta del Recetario de BE es pública, y va como tal; una propia no sale, porque su nombre es un texto libre.
  const { plan: leido } = comidasGuardadas({ name: '', description: null, structure: { dayTypes: plan.dayTypes }, items: {} }, alimentos, recetas);
  return {
    dias: leido.dias.map((d, n) => ({
      nombre: rotulo(d.nombre, `Tipo de día ${n + 1}`),
      comidas: d.comidas.map((c, k) => ({
        nombre: rotulo(c.nombre, `Comida ${k + 1}`),
        opciones: c.opciones.map((o, j) => ({
          nombre: `Opción ${j + 1}`,
          ...(o.recetas ? { recetas: o.recetas } : {}),
          ...(o.adapta_receta ? { adapta_receta: o.adapta_receta } : {}),
          ...(o.alimentos
            ? {
                alimentos: o.alimentos.map(({ id, cantidad, estado }) => {
                  const a = alimentos.get(id);
                  return { ...(a ? { id } : {}), nombre: a && a.nivel !== 'YOURS' ? a.nombre : 'Un alimento propio', ...(cantidad ? { cantidad } : {}), ...(estado ? { estado } : {}) };
                }),
              }
            : {}),
        })),
      })),
    })),
  };
}

// ─── Antropometría ───────────────────────────────────────────────────────────

const MEDIDAS = { peso: 'peso', 'perimetro-cintura': 'cintura', 'suma-6-pliegues-isak': 'suma de seis pliegues' };
/** Cuánto cambió cada medida, en porcentaje: ni el valor ni la fecha. Dos tomas que no se comparan no se comparan. */
export function medidasDe(evolucion) {
  const r = {};
  for (const [codigo, nombre] of Object.entries(MEDIDAS)) {
    const serie = evolucion.metrics.find((m) => m.metricCode === codigo)?.series.filter((p) => p.correctionState === 'EFFECTIVE') ?? [];
    const ultima = serie.at(-1);
    const primera = serie.find((p) => p.comparabilityGroup === ultima?.comparabilityGroup && p.unit === ultima.unit);
    if (!primera || primera === ultima || !(primera.value > 0)) continue;
    r[nombre] = { cambio_en_porcentaje: cambio(primera.value, ultima.value), en_semanas: Math.max(1, Math.round((Date.parse(ultima.occurredAt) - Date.parse(primera.occurredAt)) / DIA_MS / 7)) };
  }
  return r;
}

// ─── La red ──────────────────────────────────────────────────────────────────

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const FECHA = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
/** Lo que no debería estar en un texto que sale. Vacío si está limpio. Se dice qué clase de dato es, nunca el dato. */
export function loQueNoDebeSalir(texto, nombres, idsDelCatalogo) {
  const mal = [];
  const palabras = new Set(sinTildes(texto).split(/[^a-z0-9ñ]+/));
  const prohibidas = nombres.flatMap((n) => sinTildes(n ?? '').split(/[^a-z0-9ñ]+/)).filter((p) => p.length >= 3 && p !== 'lic' && p !== 'dra');
  if (prohibidas.some((p) => palabras.has(p))) mal.push('un nombre');
  if ((texto.match(UUID) ?? []).some((id) => !idsDelCatalogo.has(id.toLowerCase()))) mal.push('un identificador');
  const sinIds = texto.replace(UUID, '');
  if (FECHA.test(sinIds)) mal.push('una fecha');
  if (/\S@\S/.test(sinIds)) mal.push('un correo');
  if (/\d{7,}/.test(sinIds)) mal.push('un número largo');
  return mal;
}
