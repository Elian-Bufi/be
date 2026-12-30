/**
 * Lo que trabajó cada músculo, para verlo sobre su cuerpo en 3D: el mapa, la ficha de cada uno y qué coincidió con descansar poco o
 * llegar cerca del fallo. Sin React ni red (`test/nuevo-antropo-lo-entrenado.test.mjs`).
 *
 * - **La cuenta es la de BE:** una serie vale 1 en el músculo principal del ejercicio y ½ en los que acompañan (DL-196). Acá van además
 *   por separado, directas e indirectas, enteras.
 * - **Por semana, de verdad:** se divide por todas las semanas de esas fechas, también las que no entrenó. Las de antes de su primera
 *   sesión no cuentan: de esas no se sabe.
 * - **Lo que no se sabe no es cero.** Lo que contó con palabras va en cada músculo que trabajó, sin series; los ejercicios sin músculos
 *   cargados se dicen aparte.
 * - **Descanso y esfuerzo dicen qué coincidió, nunca por qué.** Se compara siempre con la misma carga; con pocas sesiones de un lado no
 *   se dice nada, y una diferencia chica o que puede ser azar se dice como que no la hay (`comparar`).
 */
import { diasEntreFechas, esZonaMuscular, numero, PESO_DEL_ROL, sumarDias, valorDeEpleyALaVista, type IdDeZonaMuscular } from '@be/domain';
import { nivelDeLaSemana } from '../../../plantillas/lectura';
import { realizada, serieEnPalabras, type EjercicioHecho, type Serie, type Sesion, type Unidad, type ZonasDeCadaUno } from '../general/entrenamiento';

/** Cuántas semanas se miran juntas. */
export const SEMANAS_DEL_MAPA = [1, 4, 12] as const;
export type SemanasDelMapa = (typeof SEMANAS_DEL_MAPA)[number];
/** Hasta cuántos días es volver pronto a un músculo. */
export const VOLVER_PRONTO = 2;
/** Hasta cuántas repeticiones en reserva es llegar cerca del fallo. */
export const CERCA_DEL_FALLO = 1;
/** Días de cada lado: con menos no se compara. */
export const SESIONES_PARA_COMPARAR = 6;
/** En repeticiones: por debajo no se habla de diferencia. */
export const DIFERENCIA_QUE_SE_DICE = 0.5;
/**
 * De la primera a la última serie se pide más: quien cree que le queda menos de lo que le queda parece llegar cerca del fallo y después
 * caer menos, y eso solo ya da un tercio de repetición.
 */
export const DIFERENCIA_EN_LA_SESION = 1;
/** Cuántas veces su error tiene que ser la diferencia. Más que las 2 de siempre: se miran muchos músculos, y alguno daría por azar. */
const ERRORES = 2.5;
/** Entre una estimación y la de antes tiene que haber pasado algo de tiempo. */
const DIAS_ENTRE_ESTIMACIONES = 28;

export interface SeriesDelMusculo {
  readonly directas: number;
  readonly indirectas: number;
  /** Con la cuenta de BE: las directas enteras y las indirectas a la mitad. */
  readonly porSemana: number;
  /** Sale de `porSemana`, ya redondeado: el color no contradice al número. */
  readonly nivel: 0 | 1 | 2 | 3 | 4;
  /** Días en que hizo un ejercicio de este músculo y lo contó con palabras: esas series no están. */
  readonly conPalabras: number;
}
export interface MapaEntrenado {
  readonly desde: string;
  readonly hasta: string;
  /** Por cuántas se dividió. */
  readonly semanas: number;
  readonly sinEntrenar: number;
  readonly sesiones: number;
  /** Las sesiones que contó enteras con palabras: pudieron trabajar cualquier músculo. */
  readonly contadas: number;
  /** Los ejercicios que contó con palabras, y tienen músculos. */
  readonly conPalabras: readonly string[];
  /** Los que hizo y no tienen músculos cargados. */
  readonly sinMusculos: readonly string[];
  /** Un músculo que no está no tiene ninguna anotada. */
  readonly zonas: Readonly<Partial<Record<IdDeZonaMuscular, SeriesDelMusculo>>>;
}

export interface Estimacion {
  readonly valor: number;
  readonly unidad: Unidad;
  readonly dia: string;
  /** «50 kg × 7», y cuántas le quedaban: la serie de la que sale. */
  readonly serie: string;
  readonly reserva: number;
  /** Lo que la mueve una repetición de diferencia en la reserva. */
  readonly ruido: number;
}
export interface EjercicioDelMusculo {
  readonly id: string;
  readonly nombre: string;
  readonly directo: boolean;
  readonly series: number;
  readonly dias: number;
  /** Si alguna vez lo contó con palabras: qué dijo la última, y cuántos días. */
  readonly contado: { readonly dice: string; readonly dias: number } | null;
  /** La serie más pesada de esas fechas; sin carga, la más larga. */
  readonly mejor: string | null;
  /** El 1RM que estima BE, donde lo estima: el último hasta ahí, y el primero de las doce semanas de antes. */
  readonly rm: { readonly ultimo: Estimacion; readonly antes: Estimacion | null } | null;
}
export type QueSeVio = 'pocas' | 'igual' | 'menos' | 'mas';
export interface Comparacion {
  readonly que: QueSeVio;
  /** Cuántas repeticiones más pudo de un lado que del otro. */
  readonly diferencia: number;
  /** Los dos lados, en días: los que se compararon; si fueron pocos, todos los que hubo. */
  readonly uno: number;
  readonly otro: number;
}
export interface MusculoEntrenado extends SeriesDelMusculo {
  readonly semanas: number;
  /** Las que contó enteras con palabras, en esas fechas. */
  readonly contadas: number;
  /** Días con trabajo directo, por semana. */
  readonly diasPorSemana: number;
  /** La última vez que lo trabajó en forma directa, hasta ese día y desde que hay sesiones. */
  readonly ultima: { readonly dia: string; readonly hace: number } | null;
  /** De las directas con el esfuerzo anotado, cuántas quedaron cerca del fallo. */
  readonly cerca: { readonly series: number; readonly de: number };
  readonly ejercicios: readonly EjercicioDelMusculo[];
  /** Desde cuándo se compara: con todo lo que hizo hasta ese día. */
  readonly comparaDesde: string;
  /** Volver pronto (`uno`) o darle más días (`otro`). */
  readonly descanso: Comparacion;
  /** Después de haber llegado cerca del fallo (`uno`) o no (`otro`). */
  readonly esfuerzo: Comparacion;
  /** De la primera a la última serie de la misma sesión, según si la primera quedó cerca del fallo (`uno`) o no (`otro`). */
  readonly enLaSesion: Comparacion;
}

export interface LoEntrenado {
  /** `null`: de esas fechas no se sabe. */
  readonly mapa: (hasta: string, semanas: SemanasDelMapa) => MapaEntrenado | null;
  readonly musculo: (zona: IdDeZonaMuscular, hasta: string, semanas: SemanasDelMapa) => MusculoEntrenado | null;
}

type Rol = 'PRIMARY' | 'SECONDARY';

/** `leidoDesde`: lo de antes no se leyó. `null`: no hay ninguna sesión. */
export function loEntrenado({ sesiones, zonas, leidoDesde, hoy }: { readonly sesiones: readonly Sesion[]; readonly zonas: ZonasDeCadaUno; readonly leidoDesde: string; readonly hoy: string }): LoEntrenado | null {
  const hechas = sesiones.filter((s) => realizada(s) && s.dia >= leidoDesde && s.dia <= hoy).sort((a, b) => a.dia.localeCompare(b.dia));
  const empezo = hechas[0]?.dia;
  if (empezo === undefined) return null;
  const roles = new Map<string, ReadonlyMap<IdDeZonaMuscular, Rol>>();
  const rolesDe = (id: string): ReadonlyMap<IdDeZonaMuscular, Rol> => {
    let suyos = roles.get(id);
    if (!suyos) {
      const r = new Map<IdDeZonaMuscular, Rol>();
      for (const z of zonas.get(id) ?? []) if (esZonaMuscular(z.zoneId) && r.get(z.zoneId) !== 'PRIMARY') r.set(z.zoneId, z.role);
      roles.set(id, (suyos = r));
    }
    return suyos;
  };

  const tramo = (hasta: string, semanas: SemanasDelMapa) => {
    if (hasta < empezo) return null;
    // De la más nueva para atrás, las que caben enteras desde su primera sesión; si ninguna, la que va.
    const enteras = Math.min(semanas, Math.max(1, Math.floor((diasEntreFechas(empezo, hasta) + 1) / 7)));
    const desde = sumarDias(hasta, 1 - enteras * 7);
    return { desde, semanas: enteras, suyas: hechas.filter((s) => s.dia >= desde && s.dia <= hasta) };
  };
  const cuantas = (directas: number, indirectas: number, conPalabras: number, semanas: number): SeriesDelMusculo => {
    const suma = directas * PESO_DEL_ROL.PRIMARY + indirectas * PESO_DEL_ROL.SECONDARY;
    const porSemana = suma === 0 ? 0 : Math.max(0.1, Math.round((suma / semanas) * 10) / 10);
    return { directas, indirectas, porSemana, nivel: nivelDeLaSemana(porSemana), conPalabras };
  };
  const laContoEntera = (s: Sesion): boolean => s.contado !== null && s.ejercicios.every((e) => !loHizo(e));

  const mapa: LoEntrenado['mapa'] = (hasta, cuantasSemanas) => {
    const t = tramo(hasta, cuantasSemanas);
    if (!t) return null;
    const suma = new Map<IdDeZonaMuscular, { directas: number; indirectas: number; dias: Set<string> }>();
    const [sinMusculos, conPalabras] = [new Set<string>(), new Set<string>()];
    for (const { s, e } of t.suyas.flatMap((s) => s.ejercicios.filter(loHizo).map((e) => ({ s, e })))) {
      const suyos = rolesDe(e.id);
      if (e.series.length === 0) {
        if (suyos.size > 0) conPalabras.add(e.nombre);
      } else if (suyos.size === 0) sinMusculos.add(e.nombre);
      for (const [zona, rol] of suyos) {
        const van = suma.get(zona) ?? { directas: 0, indirectas: 0, dias: new Set<string>() };
        van[rol === 'PRIMARY' ? 'directas' : 'indirectas'] += e.series.length;
        if (e.series.length === 0) van.dias.add(s.dia);
        suma.set(zona, van);
      }
    }
    const conSesion = new Set(t.suyas.map((s) => Math.floor(diasEntreFechas(s.dia, hasta) / 7)));
    return {
      desde: t.desde,
      hasta,
      semanas: t.semanas,
      sinEntrenar: t.semanas - conSesion.size,
      sesiones: t.suyas.length,
      contadas: t.suyas.filter(laContoEntera).length,
      conPalabras: [...conPalabras],
      sinMusculos: [...sinMusculos],
      zonas: Object.fromEntries([...suma].map(([zona, { directas, indirectas, dias }]) => [zona, cuantas(directas, indirectas, dias.size, t.semanas)])),
    };
  };

  const musculo: LoEntrenado['musculo'] = (zona, hasta, cuantasSemanas) => {
    const t = tramo(hasta, cuantasSemanas);
    if (!t) return null;
    const rolDe = (e: EjercicioHecho): Rol | undefined => (loHizo(e) ? rolesDe(e.id).get(zona) : undefined);
    const directos = (s: Sesion): EjercicioHecho[] => s.ejercicios.filter((e) => rolDe(e) === 'PRIMARY');
    const hastaAhi = hechas.filter((s) => s.dia <= hasta);

    const suyos = new Map<string, { nombre: string; directo: boolean; series: Serie[]; dias: Set<string>; contado: { dice: string; dias: number } | null }>();
    const diasConPalabras = new Set<string>();
    for (const s of t.suyas)
      for (const e of s.ejercicios) {
        const rol = rolDe(e);
        if (!rol) continue;
        const van = suyos.get(e.id) ?? { nombre: e.nombre, directo: rol === 'PRIMARY', series: [], dias: new Set<string>(), contado: null };
        van.series.push(...e.series);
        if (e.series.length > 0) van.dias.add(s.dia);
        else {
          diasConPalabras.add(s.dia);
          van.contado = { dice: e.contado!, dias: (van.contado?.dias ?? 0) + 1 };
        }
        suyos.set(e.id, van);
      }
    const total = (directo: boolean): number => [...suyos.values()].reduce((n, e) => n + (e.directo === directo ? e.series.length : 0), 0);
    const conEsfuerzo = [...suyos.values()].flatMap((e) => (e.directo ? e.series.flatMap((s) => (s.rir === null ? [] : [s.rir])) : []));
    const ultima = hastaAhi.findLast((s) => directos(s).length > 0)?.dia;
    return {
      ...cuantas(total(true), total(false), diasConPalabras.size, t.semanas),
      semanas: t.semanas,
      contadas: t.suyas.filter(laContoEntera).length,
      diasPorSemana: new Set(t.suyas.filter((s) => directos(s).length > 0).map((s) => s.dia)).size / t.semanas,
      ultima: ultima === undefined ? null : { dia: ultima, hace: diasEntreFechas(ultima, hasta) },
      cerca: { series: conEsfuerzo.filter((r) => r <= CERCA_DEL_FALLO).length, de: conEsfuerzo.length },
      ejercicios: [...suyos]
        .map(([id, e]) => ({ id, nombre: e.nombre, directo: e.directo, series: e.series.length, dias: e.dias.size, contado: e.contado, mejor: laMejor(e.series), rm: elRm(hastaAhi, id, hasta) }))
        .sort((a, b) => Number(b.directo) - Number(a.directo) || b.series - a.series || a.nombre.localeCompare(b.nombre, 'es')),
      comparaDesde: empezo,
      ...loQueCoincidio(hastaAhi.map((s) => ({ dia: s.dia, directos: directos(s) })).filter((s) => s.directos.length > 0)),
    };
  };
  return { mapa, musculo };
}

/** Con series, o contado con palabras: el que no hizo no trabaja nada. */
const loHizo = (e: EjercicioHecho): boolean => e.series.length > 0 || e.contado !== null;

function laMejor(series: readonly Serie[]): string | null {
  // Kilos y libras no se ordenan entre ellos: vale la unidad de la última serie con carga.
  const unidad = series.findLast((s) => (s.carga ?? 0) > 0)?.unidad;
  const suyas = unidad ? series.filter((s) => s.unidad === unidad && (s.carga ?? 0) > 0) : series.filter((s) => s.reps !== null || s.segundos !== null);
  const [mejor] = [...suyas].sort((a, b) => (b.carga ?? 0) - (a.carga ?? 0) || (b.reps ?? 0) - (a.reps ?? 0) || (b.segundos ?? 0) - (a.segundos ?? 0));
  return mejor ? serieEnPalabras(mejor, false) : null;
}

function elRm(sesiones: readonly Sesion[], id: string, hasta: string): EjercicioDelMusculo['rm'] {
  const todas = sesiones.flatMap((s) =>
    s.ejercicios.flatMap((e): Estimacion[] => {
      const { rm } = e;
      if (e.id !== id || !rm) return [];
      // La serie de la que salió: a igual carga, la primera (DL-171).
      const [serie] = e.series
        .filter((x) => x.unidad === rm.unidad && x.carga !== null && x.reps !== null && x.rir !== null && valorDeEpleyALaVista({ carga: x.carga, repeticiones: x.reps, rir: x.rir, unidad: rm.unidad }) === rm.valor)
        .sort((a, b) => b.carga! - a.carga!);
      return serie ? [{ ...rm, dia: s.dia, serie: serieEnPalabras(serie, false), reserva: serie.rir!, ruido: serie.carga! / 30 }] : [];
    }),
  );
  const ultimo = todas.at(-1);
  if (!ultimo) return null;
  const desde = sumarDias(hasta, 1 - 12 * 7);
  const antes = todas.find((x) => x.unidad === ultimo.unidad && x.dia >= desde && diasEntreFechas(x.dia, ultimo.dia) >= DIAS_ENTRE_ESTIMACIONES);
  return { ultimo, antes: antes ?? null };
}

// ─── Descanso y esfuerzo ──────────────────────────────────────────────────────────────────────

interface Trabajo {
  readonly dia: string;
  readonly directos: readonly EjercicioHecho[];
}
/** Lo que podía hacer con esa carga: las repeticiones de la primera serie más pesada y las que le quedaban. */
interface Marca {
  readonly dia: string;
  readonly carga: number;
  readonly unidad: Unidad;
  readonly podia: number;
}
const lasMasPesadas = (e: EjercicioHecho): Serie[] => {
  const unidad = e.series.find((s) => (s.carga ?? 0) > 0)?.unidad;
  const conCarga = e.series.filter((s) => s.unidad === unidad && (s.carga ?? 0) > 0);
  const tope = Math.max(0, ...conCarga.map((s) => s.carga!));
  return conCarga.filter((s) => s.carga === tope);
};
function laMarca(dia: string, e: EjercicioHecho): Marca | null {
  const [s] = lasMasPesadas(e);
  return s?.unidad && s.reps !== null && s.rir !== null ? { dia, carga: s.carga!, unidad: s.unidad, podia: s.reps + s.rir } : null;
}

/** Para comparar: solo se comparan entre sí las del mismo `grupo`. */
export interface Fila {
  readonly grupo: string;
  readonly dia: string;
  readonly uno: boolean;
  readonly y: number;
}

function loQueCoincidio(trabajos: readonly Trabajo[]): Pick<MusculoEntrenado, 'descanso' | 'esfuerzo' | 'enLaSesion'> {
  const marcas = new Map<string, Marca[]>();
  const rachas = new Map<string, number>();
  const [descanso, esfuerzo, enLaSesion]: [Fila[], Fila[], Fila[]] = [[], [], []];
  trabajos.forEach(({ dia, directos }, i) => {
    const anterior = trabajos.slice(0, i).findLast((x) => x.dia < dia);
    const suyas = directos.flatMap((e) => {
      const m = laMarca(dia, e);
      return m ? [{ id: e.id, m }] : [];
    });
    for (const { id, m } of suyas) {
      const igual = (x: Marca): boolean => x.carga === m.carga && x.unidad === m.unidad;
      const deAntes = marcas.get(id) ?? [];
      const ultima = deAntes.at(-1);
      if (!ultima || !igual(ultima)) rachas.set(id, (rachas.get(id) ?? 0) + 1);
      if (!anterior) continue;
      // Mientras no cambió la carga: las veces que volvió pronto contra las que no, en ese mismo tramo.
      descanso.push({ grupo: `${id} ${rachas.get(id)}`, dia, uno: diasEntreFechas(anterior.dia, dia) <= VOLVER_PRONTO, y: m.podia });
      // Contra la de antes de esa sesión y no contra esa: la vez que llegó al fallo pudo ser un mal día, y cualquier otra parecería mejor.
      const base = deAntes.findLast((x) => x.dia < anterior.dia);
      const esfuerzos = anterior.directos.flatMap((e) => (e.series.length > 0 ? e.series.map((s) => s.rir) : [null]));
      if (!base || !igual(base)) continue;
      const uno = esfuerzos.some((r) => r !== null && r <= CERCA_DEL_FALLO);
      if (uno || esfuerzos.every((r) => r !== null)) esfuerzo.push({ grupo: '', dia, uno, y: m.podia - base.podia });
    }
    for (const { id, m } of suyas) marcas.set(id, [...(marcas.get(id) ?? []), m]);
    for (const e of directos) {
      const pesadas = lasMasPesadas(e);
      const [primera, final] = [pesadas[0], pesadas.at(-1)];
      // Con lo que le quedaba en las dos puntas: guardarse en la primera no es poder menos.
      if (pesadas.length < 2 || !primera || !final || primera.rir === null || primera.reps === null || final.rir === null || final.reps === null) continue;
      enLaSesion.push({ grupo: e.id, dia, uno: primera.rir <= CERCA_DEL_FALLO, y: final.reps + final.rir - primera.reps - primera.rir });
    }
  });
  return { descanso: comparar(descanso), esfuerzo: comparar(esfuerzo), enLaSesion: comparar(enLaSesion, DIFERENCIA_EN_LA_SESION) };
}

/**
 * La diferencia entre los dos lados adentro de cada grupo, y si se puede decir. Lo de un mismo día cuenta como una sola vez: varios
 * ejercicios comparten el buen o el mal día. Un grupo con un solo lado no dice nada.
 */
export function comparar(filas: readonly Fila[], minima: number = DIFERENCIA_QUE_SE_DICE): Comparacion {
  const grupos = new Map<string, Fila[]>();
  for (const f of filas) grupos.set(f.grupo, [...(grupos.get(f.grupo) ?? []), f]);
  const [uno, otro] = [new Set<string>(), new Set<string>()];
  const puntos: { dia: string; x: number; y: number }[] = [];
  for (const l of grupos.values()) {
    const x = l.filter((f) => f.uno).length / l.length;
    if (x === 0 || x === 1) continue;
    const y = l.reduce((a, f) => a + f.y, 0) / l.length;
    for (const f of l) {
      puntos.push({ dia: f.dia, x: (f.uno ? 1 : 0) - x, y: f.y - y });
      (f.uno ? uno : otro).add(f.dia);
    }
  }
  const lados = { uno: uno.size, otro: otro.size };
  if (Math.min(uno.size, otro.size) < SESIONES_PARA_COMPARAR) {
    const hubo = (lado: boolean): number => new Set(filas.filter((f) => f.uno === lado).map((f) => f.dia)).size;
    return { que: 'pocas', diferencia: 0, uno: hubo(true), otro: hubo(false) };
  }
  const xx = puntos.reduce((a, p) => a + p.x * p.x, 0);
  const diferencia = puntos.reduce((a, p) => a + p.x * p.y, 0) / xx;
  const porDia = new Map<string, number>();
  for (const p of puntos) porDia.set(p.dia, (porDia.get(p.dia) ?? 0) + p.x * (p.y - diferencia * p.x));
  const dias = porDia.size;
  const error = Math.sqrt(([...porDia.values()].reduce((a, v) => a + v * v, 0) * dias) / (dias - 1)) / xx;
  // El resto de la división no alcanza para callar una diferencia justa.
  const seVe = Math.abs(diferencia) >= minima - 1e-9 && Math.abs(diferencia) >= ERRORES * error;
  return { que: !seVe ? 'igual' : diferencia < 0 ? 'menos' : 'mas', diferencia, ...lados };
}

/** Lo que coincidió, para leerlo. Vacío: ninguna vez se pudo comparar nada. */
export function enPalabras({ descanso, esfuerzo, enLaSesion }: Pick<MusculoEntrenado, 'descanso' | 'esfuerzo' | 'enLaSesion'>): { readonly titulo: string; readonly dice: string }[] {
  if ([descanso, esfuerzo, enLaSesion].every((c) => c.uno + c.otro === 0)) return [];
  const sesiones = (n: number): string => (n === 1 ? '1 sesión' : `${numero(n)} sesiones`);
  const dice = (c: Comparacion, [uno, otro]: readonly [string, string], conDiferencia: (cuanto: string) => string): string => {
    if (c.que === 'pocas') return `Todavía no alcanza para comparar: ${sesiones(c.uno)} ${uno} y ${sesiones(c.otro)} ${otro}. Hacen falta ${SESIONES_PARA_COMPARAR} de cada una con el mismo ejercicio y la misma carga.`;
    if (c.que === 'igual') return `Sin diferencia clara: ${sesiones(c.uno)} ${uno} y ${sesiones(c.otro)} ${otro}.`;
    const n = Math.round(Math.abs(c.diferencia) * 10) / 10;
    return `${conDiferencia(`${numero(n, 1)} ${n === 1 ? 'repetición' : 'repeticiones'}`)} Son ${sesiones(c.uno)} ${uno} y ${sesiones(c.otro)} ${otro}.`;
  };
  const como = (c: Comparacion): string => (c.que === 'mas' ? 'más' : 'menos');
  return [
    {
      titulo: 'Volver pronto a este músculo',
      dice: dice(descanso, [`volviendo a los ${VOLVER_PRONTO} días o antes`, `dejando ${VOLVER_PRONTO + 1} días o más`], (n) => `Volviendo pronto pudo ${n} ${como(descanso)} que dejando más días.`),
    },
    {
      titulo: 'Después de llegar cerca del fallo',
      dice: dice(esfuerzo, ['después de llegar cerca del fallo', 'después de guardarse más'], (n) => `La vez siguiente pudo ${n} ${como(esfuerzo)} que después de guardarse más.`),
    },
    {
      titulo: 'Dentro de la misma sesión',
      dice: dice(enLaSesion, ['con la primera serie cerca del fallo', 'con la primera guardándose más'], (n) => `Con la primera serie cerca del fallo, en la última pudo ${n} ${como(enLaSesion)} que cuando en la primera se guardó más.`),
    },
  ];
}
