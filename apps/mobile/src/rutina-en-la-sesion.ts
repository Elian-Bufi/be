/**
 * «Ver rutina» en la sesión en curso de la APK, como lógica pura: DL-214, crítica E09 de la 0.33 («quedó sosa»). La hoja
 * (`pantallas/rutina-de-la-sesion.tsx`) muestra cada ejercicio con su imagen, el calentamiento en un renglón, las series
 * efectivas con su plan, una barra de lo registrado y su estado al completar. Acá se arman los renglones.
 *
 * - **El plan de cada serie**, en el orden reps · peso · esfuerzo: «3 reps · 125 kg · RIR 2» («8–10 reps», «RPE 8» en un plan
 *   en RPE). Lo que el plan no indica se omite: un faltante no es un cero. Sin nada, «Sin indicar». Una serie de más, sin
 *   plan, se lista como «Serie 5 · sin planificar».
 * - **Lo registrado**, si difiere de lo indicado, va debajo y tenue: «Registrada: 2 reps · 125 kg · RIR 3». Lo indicado y lo
 *   registrado lado a lado; nada se califica.
 * - **El calentamiento** (DL-178) es un solo renglón, sin importar cuántas series tenga, con su tilde cuando todas están
 *   registradas. No cuenta en la barra.
 * - **La barra** es la cuenta de las series efectivas planificadas con registro, como «N de M series registradas»: no es un
 *   puntaje ni un porcentaje (T13).
 */
import { COPY_ENTRENAMIENTO_POR_SERIE, numero, soloRepeticiones, tiempoDeLaSerie } from '@be/domain';
import { esfuerzoParaMostrar, rotuloDelEsfuerzo, type NotacionDelEsfuerzo } from './esfuerzo-en-la-app';
import { tiempoParaLeer } from './esquema-de-la-sesion';
import { segundosQuePideElPlan, type FilaDeLaTabla } from './series-de-la-sesion';

/** Lo que se ve y lo que lee TalkBack de un plan o de una serie registrada. */
export interface RenglonDeLaRutina {
  readonly texto: string;
  readonly paraLeer: string;
}

const unidadParaLeer = (unidad: string): string => (unidad === 'kg' ? 'kilos' : unidad === 'lb' ? 'libras' : unidad);

function partes(d: { readonly repeticiones: string | null; readonly repeticionesParaLeer: string | null; readonly carga: { readonly value: number; readonly unit: string } | null; readonly esfuerzo: number | null }, notacion: NotacionDelEsfuerzo): RenglonDeLaRutina {
  const esfuerzo = d.esfuerzo === null ? null : esfuerzoParaMostrar(d.esfuerzo, notacion);
  const rotulo = rotuloDelEsfuerzo(notacion);
  const texto = [d.repeticiones, d.carga ? `${numero(d.carga.value)} ${d.carga.unit}` : null, esfuerzo === null ? null : `${rotulo} ${esfuerzo}`].filter((x): x is string => x !== null);
  const paraLeer = [d.repeticionesParaLeer, d.carga ? `${numero(d.carga.value)} ${unidadParaLeer(d.carga.unit)}` : null, esfuerzo === null ? null : `${rotulo} ${esfuerzo}`].filter((x): x is string => x !== null);
  const sin = COPY_ENTRENAMIENTO_POR_SERIE.sinObjetivo;
  return { texto: texto.length > 0 ? texto.join(' · ') : sin, paraLeer: paraLeer.length > 0 ? paraLeer.join(', ') : sin };
}

/** El plan de una serie: «3 reps · 125 kg · RIR 2»; sin nada indicado, «Sin indicar». */
export function renglonDelPlan(objetivo: FilaDeLaTabla['objetivo'], notacion: NotacionDelEsfuerzo = 'RIR'): RenglonDeLaRutina {
  const reps = soloRepeticiones(objetivo?.repetitions);
  // DL-263: lo que se hace en la serie puede ser un tiempo: va en el mismo lugar.
  const segundos = segundosQuePideElPlan(objetivo);
  return partes(
    {
      repeticiones: segundos !== null ? tiempoDeLaSerie(segundos) : reps === null ? null : 'value' in reps ? `${numero(reps.value, 0)} reps` : `${numero(reps.min, 0)}–${numero(reps.max, 0)} reps`,
      repeticionesParaLeer: segundos !== null ? tiempoParaLeer(segundos) : reps === null ? null : 'value' in reps ? `${numero(reps.value, 0)} ${reps.value === 1 ? 'repetición' : 'repeticiones'}` : `de ${numero(reps.min, 0)} a ${numero(reps.max, 0)} repeticiones`,
      carga: objetivo?.suggestedLoad ?? null,
      esfuerzo: objetivo?.rir ?? null,
    },
    notacion,
  );
}

/** Lo registrado en una serie, en el mismo orden que el plan. */
export function renglonDeLoRegistrado(registrada: NonNullable<FilaDeLaTabla['registrada']>, notacion: NotacionDelEsfuerzo = 'RIR'): RenglonDeLaRutina {
  const reps = registrada.completedRepetitions;
  return partes(
    {
      repeticiones: reps === null ? null : `${numero(reps, 0)} reps`,
      repeticionesParaLeer: reps === null ? null : `${numero(reps, 0)} ${reps === 1 ? 'repetición' : 'repeticiones'}`,
      carga: registrada.load,
      esfuerzo: registrada.rir,
    },
    notacion,
  );
}

export interface SerieEnLaRutina {
  /** El número efectivo (DL-178): 1, 2, 3 sin contar el calentamiento. */
  readonly numero: number;
  readonly planificada: boolean;
  /** El plan de la serie («3 reps · 125 kg · RIR 2»), o «sin planificar» en una serie de más. */
  readonly plan: string;
  readonly registrada: boolean;
  /** «Registrada: 2 reps · 125 kg · RIR 3», solo si difiere de lo indicado; `null` si no hay registro o es igual. */
  readonly registradaDistinta: string | null;
  /** Lo que lee TalkBack: «Serie 2: 3 repeticiones, 125 kilos, RIR 2. Registrada». */
  readonly paraLeer: string;
}

export interface EjercicioEnLaRutina {
  /** El calentamiento en un solo renglón, con `registrado` si todas sus series lo están; `null` si no tiene. */
  readonly calentamiento: { readonly registrado: boolean } | null;
  readonly efectivas: readonly SerieEnLaRutina[];
  /** Las efectivas planificadas con registro sobre las planificadas; `completo` cuando no falta ninguna. */
  readonly avance: { readonly registradas: number; readonly planificadas: number; readonly completo: boolean };
}

export const TEXTOS_DE_LA_RUTINA = {
  calentamiento: 'Calentamiento',
  calentamientoRegistrado: 'Calentamiento, registrado',
  calentamientoSinRegistrar: 'Calentamiento, sin registrar',
  sinPlanificar: 'sin planificar',
  serie: (n: number) => `Serie ${numero(n, 0)}`,
  registradaComo: (texto: string) => `Registrada: ${texto}`,
  registrada: 'Registrada',
  avance: (registradas: number, planificadas: number) => `${numero(registradas, 0)} de ${numero(planificadas, 0)}`,
  avanceParaLeer: (registradas: number, planificadas: number) => `${numero(registradas, 0)} de ${numero(planificadas, 0)} series registradas`,
  ahora: 'Ahora',
  pasarA: (nombre: string) => `Pasar a ${nombre}`,
  cerrar: 'Cerrar la rutina',
  volverALaSesion: 'Volver a la sesión',
  finalizar: 'Finalizar entrenamiento',
  reanudaParaCambiar: 'Reanudá la sesión para cambiar de ejercicio.',
} as const;

/**
 * Los renglones de un ejercicio en «Ver rutina», desde las filas de su tabla (`filasDelEjercicio`). En un cardio, el plan
 * no está en las series sino en la prescripción («15 min · zona 2», `cardioEnPalabras`): llega en `indicadoDelCardio` y
 * reemplaza al «Sin indicar» que daban sus series vacías (capturas del 14/12, la Caminata).
 */
export function renglonesDelEjercicio(filas: readonly FilaDeLaTabla[], notacion: NotacionDelEsfuerzo = 'RIR', indicadoDelCardio: string | null = null): EjercicioEnLaRutina {
  const t = TEXTOS_DE_LA_RUTINA;
  const registradaLaFila = (f: FilaDeLaTabla) => f.estado !== 'sin-registrar';
  const deCalentamiento = filas.filter((f) => f.tipo === 'WARM_UP');
  const efectivas = filas
    .filter((f) => f.tipo !== 'WARM_UP')
    .map((f): SerieEnLaRutina => {
      const n = f.numero ?? f.setIndex;
      const plan = f.planificada ? (indicadoDelCardio ? { texto: indicadoDelCardio, paraLeer: indicadoDelCardio } : renglonDelPlan(f.objetivo, notacion)) : null;
      const registro = f.registrada && registradaLaFila(f) ? renglonDeLoRegistrado(f.registrada, notacion) : null;
      const distinta = registro !== null && (plan === null || registro.texto !== plan.texto) ? t.registradaComo(registro.texto) : null;
      const lectura = [
        `${t.serie(n)}: ${plan ? plan.paraLeer : t.sinPlanificar}`,
        registradaLaFila(f) ? (registro && distinta ? `${t.registrada}: ${registro.paraLeer}` : t.registrada) : null,
      ].filter((x): x is string => x !== null);
      return { numero: n, planificada: f.planificada, plan: plan ? plan.texto : t.sinPlanificar, registrada: registradaLaFila(f), registradaDistinta: distinta, paraLeer: lectura.join('. ') };
    });
  const planificadas = efectivas.filter((s) => s.planificada);
  const registradas = planificadas.filter((s) => s.registrada).length;
  return {
    calentamiento: deCalentamiento.length > 0 ? { registrado: deCalentamiento.every(registradaLaFila) } : null,
    efectivas,
    avance: { registradas, planificadas: planificadas.length, completo: planificadas.length > 0 && registradas >= planificadas.length },
  };
}
