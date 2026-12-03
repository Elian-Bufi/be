/**
 * DL-212 · la lógica del editor de una Plantilla de BE en Administración, sin React (para probarla sin la pantalla): el
 * borrador (lo que se escribe, como texto), lo que falta o está mal con su campo, el contenido que va a la API (API-TPB-05 y
 * 06) y si cambió algo. Los textos son los del dominio (`COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.problemas`).
 */
import {
  COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION,
  SEMANAS_MAXIMAS_DE_LA_PLANTILLA_DE_BE,
  type ContenidoDePlantillaDeBe,
  type CrearPlantillaDeBeRequest,
  type DivisionDeLaPlantillaDeBe,
  type PlantillaDeBeParaAdministrar,
  type VersionarPlantillaDeBeRequest,
} from '@be/domain';

const P = COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.problemas;

type Progresion = NonNullable<ContenidoDePlantillaDeBe['phases'][number]['progression']>;
export type ModeloEnElEditor = 'NINGUNA' | 'LINEAR' | 'DOUBLE' | 'OTRA';

export interface EjercicioDelBorrador {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly wger: string | null;
  readonly nombre: string;
  /** `false`: dado de baja o fuera del catálogo de este entorno (hay que cambiarlo para guardar). */
  readonly disponible: boolean;
  readonly series: string;
  /** «10» o «8-10». */
  readonly repeticiones: string;
  /** Vacío: un accesorio. */
  readonly porcentaje: string;
  readonly descanso: string;
  readonly aproximaciones: string;
}

export interface SesionDelBorrador {
  readonly clave: string;
  readonly nombre: string;
  readonly ejercicios: readonly EjercicioDelBorrador[];
}

export interface FaseDelBorrador {
  readonly clave: string;
  readonly nombre: string;
  readonly proposito: string;
  readonly semanas: string;
  readonly modelo: ModeloEnElEditor;
  readonly paso: string;
  readonly rangoDesde: string;
  readonly rangoHasta: string;
  /** Vacío: sin descarga. */
  readonly descarga: string;
  /** La progresión que vino, para no perder lo que el editor no muestra (otro modelo, el modo de la descarga). */
  readonly original: Progresion | null;
  readonly sesiones: readonly SesionDelBorrador[];
}

export interface BorradorDePlantilla {
  readonly nombre: string;
  readonly descripcion: string;
  readonly division: DivisionDeLaPlantillaDeBe;
  readonly dias: string;
  readonly diasSugeridos: string;
  readonly intensidad: 'PERCENT_RM' | 'NONE';
  readonly fases: readonly FaseDelBorrador[];
}

export interface ProblemaDelFormulario {
  readonly campo: string;
  readonly texto: string;
}

let contador = 0;
/** Una clave para la lista de React, que no cambia mientras se edita. */
export const claveDeRenglon = (): string => `r${Date.now().toString(36)}${(++contador).toString(36)}`;

const numeroEnTexto = (n: number | null | undefined): string => (n === null || n === undefined ? '' : String(n).replace('.', ','));
/** Un número escrito con coma o punto; `null` si no se lee. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}
const leerEntero = (texto: string): number | null => {
  const n = leerNumero(texto);
  return n !== null && Number.isInteger(n) ? n : null;
};

/** «10» → 10; «8-10» (o «8 a 10», «8–10») → { min: 8, max: 10 }; lo demás, `null`. */
export function leerRepeticiones(texto: string): number | { min: number; max: number } | null {
  const t = texto.trim();
  const rango = /^(\d{1,3})\s*(?:-|–|a)\s*(\d{1,3})$/.exec(t);
  if (rango) return { min: Number(rango[1]), max: Number(rango[2]) };
  return /^\d{1,3}$/.test(t) ? Number(t) : null;
}

export const ejercicioNuevo = (e: { readonly exerciseId: string; readonly nombre: string }): EjercicioDelBorrador => ({
  clave: claveDeRenglon(),
  exerciseId: e.exerciseId,
  wger: null,
  nombre: e.nombre,
  disponible: true,
  series: '3',
  repeticiones: '10',
  porcentaje: '',
  descanso: '90',
  aproximaciones: '',
});

const sesionNueva = (n: number): SesionDelBorrador => ({ clave: claveDeRenglon(), nombre: `Sesión ${n}`, ejercicios: [] });

/** Una fase nueva: copia las sesiones y los ejercicios de la anterior (como las de la semilla), o vacía si es la primera. */
export function faseNueva(anterior: FaseDelBorrador | null, n: number): FaseDelBorrador {
  return {
    clave: claveDeRenglon(),
    nombre: `Fase ${n}`,
    proposito: '',
    semanas: anterior?.semanas ?? '4',
    modelo: anterior && anterior.modelo !== 'OTRA' ? anterior.modelo : 'NINGUNA',
    paso: anterior?.paso ?? '2,5',
    rangoDesde: anterior?.rangoDesde ?? '',
    rangoHasta: anterior?.rangoHasta ?? '',
    descarga: '',
    original: null,
    sesiones: anterior ? anterior.sesiones.map((s) => ({ ...s, clave: claveDeRenglon(), ejercicios: s.ejercicios.map((e) => ({ ...e, clave: claveDeRenglon() })) })) : [sesionNueva(1)],
  };
}
export { sesionNueva };

/** El borrador de una plantilla que se edita (su contenido vigente), o vacío para el alta. */
export function borradorDe(p: PlantillaDeBeParaAdministrar | null): BorradorDePlantilla {
  if (!p) {
    return { nombre: '', descripcion: '', division: 'FULL_BODY', dias: '3', diasSugeridos: '', intensidad: 'PERCENT_RM', fases: [faseNueva(null, 1)] };
  }
  const c = p.content;
  return {
    nombre: c.name,
    descripcion: c.description,
    division: c.split,
    dias: String(c.daysPerWeek),
    diasSugeridos: c.suggestedDays,
    intensidad: c.intensity,
    fases: c.phases.map((f, i) => {
      const g = f.progression;
      const modelo: ModeloEnElEditor = !g ? 'NINGUNA' : g.model === null ? 'NINGUNA' : g.model === 'LINEAR' || g.model === 'DOUBLE' ? g.model : 'OTRA';
      return {
        clave: claveDeRenglon(),
        nombre: f.name,
        proposito: f.purpose,
        semanas: String(f.weeks),
        modelo,
        paso: numeroEnTexto(g?.loadStep ?? 2.5),
        rangoDesde: numeroEnTexto(g?.repRange?.min),
        rangoHasta: numeroEnTexto(g?.repRange?.max),
        descarga: numeroEnTexto(g?.deload?.week),
        original: g,
        sesiones: f.sessions.map((s, j) => ({
          clave: claveDeRenglon(),
          nombre: s.label,
          ejercicios: s.exercises.map((e, k) => ({
            clave: claveDeRenglon(),
            exerciseId: e.exerciseId ?? null,
            wger: e.wger ?? null,
            nombre: e.name,
            // La lectura de la plantilla dice si cada uno está en el catálogo de este entorno (API-TPB-03).
            disponible: p.phases[i]?.sessions[j]?.exercises[k]?.exerciseId != null,
            series: String(e.sets),
            repeticiones: typeof e.repetitions === 'number' ? String(e.repetitions) : `${e.repetitions.min}-${e.repetitions.max}`,
            porcentaje: numeroEnTexto(e.oneRepMaxShare),
            descanso: String(e.restSeconds),
            aproximaciones: e.warmUpSets === undefined ? '' : String(e.warmUpSets),
          })),
        })),
      };
    }),
  };
}

/** Los identificadores de los campos de un ejercicio, de una sesión y de una fase (para los errores y el foco). */
export const campoDeLaFase = (f: Pick<FaseDelBorrador, 'clave'>, campo: string): string => `fase-${f.clave}-${campo}`;
export const campoDeLaSesion = (s: Pick<SesionDelBorrador, 'clave'>, campo: string): string => `sesion-${s.clave}-${campo}`;
export const campoDelEjercicio = (e: Pick<EjercicioDelBorrador, 'clave'>, campo: string): string => `ejercicio-${e.clave}-${campo}`;

/** Lo que falta o está mal, con su campo. Vacío: se puede guardar. */
export function problemasDelBorrador(b: BorradorDePlantilla, idDe: (campo: string) => string): ProblemaDelFormulario[] {
  const problemas: ProblemaDelFormulario[] = [];
  const mal = (campo: string, texto: string) => problemas.push({ campo: idDe(campo), texto });
  if (!b.nombre.trim()) mal('nombre', P.faltaElNombre);
  const dias = leerEntero(b.dias);
  if (dias === null || dias < 1 || dias > 7) mal('dias', P.dias);
  if (b.fases.length === 0) mal('fases', P.sinFases);
  let total = 0;
  for (const f of b.fases) {
    if (!f.nombre.trim()) mal(campoDeLaFase(f, 'nombre'), P.faltaElNombreDeLaFase);
    const semanas = leerEntero(f.semanas);
    if (semanas === null || semanas < 1 || semanas > 26) mal(campoDeLaFase(f, 'semanas'), P.semanas);
    total += semanas ?? 0;
    if (f.modelo === 'LINEAR' || f.modelo === 'DOUBLE') {
      const paso = leerNumero(f.paso);
      if (paso === null || paso > 50) mal(campoDeLaFase(f, 'paso'), P.pasoDeCarga);
    }
    if (f.modelo === 'DOUBLE') {
      const desde = leerEntero(f.rangoDesde);
      const hasta = leerEntero(f.rangoHasta);
      if (desde === null || hasta === null || desde < 1 || hasta > 50 || hasta <= desde) mal(campoDeLaFase(f, 'rango'), P.rango);
    }
    if (f.descarga.trim()) {
      const semana = leerEntero(f.descarga);
      if (semana === null || semana < 1 || (semanas !== null && semana > semanas)) mal(campoDeLaFase(f, 'descarga'), P.descarga);
    }
    if (f.sesiones.length === 0) mal(campoDeLaFase(f, 'sesiones'), P.sinSesiones);
    for (const s of f.sesiones) {
      if (!s.nombre.trim()) mal(campoDeLaSesion(s, 'nombre'), P.faltaElNombreDeLaSesion);
      if (s.ejercicios.length === 0) mal(campoDeLaSesion(s, 'ejercicios'), P.sinEjercicios);
      for (const e of s.ejercicios) {
        if (!e.disponible) mal(campoDelEjercicio(e, 'nombre'), COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.ejercicioNoDisponible);
        const series = leerEntero(e.series);
        if (series === null || series < 1 || series > 20) mal(campoDelEjercicio(e, 'series'), P.series);
        const reps = leerRepeticiones(e.repeticiones);
        if (reps === null || (typeof reps === 'number' ? reps < 1 || reps > 100 : reps.min < 1 || reps.max > 100 || reps.max <= reps.min)) mal(campoDelEjercicio(e, 'repeticiones'), P.repeticiones);
        const conPorcentaje = e.porcentaje.trim() !== '';
        if (conPorcentaje) {
          const pct = leerNumero(e.porcentaje);
          if (b.intensidad === 'NONE') mal(campoDelEjercicio(e, 'porcentaje'), P.porcentajeSinIntensidad);
          else if (pct === null || pct < 1 || pct > 100) mal(campoDelEjercicio(e, 'porcentaje'), P.porcentaje);
        }
        const descanso = leerEntero(e.descanso);
        if (descanso === null || descanso > 900) mal(campoDelEjercicio(e, 'descanso'), P.descanso);
        if (e.aproximaciones.trim()) {
          const n = leerEntero(e.aproximaciones);
          if (n === null || n > 5 || (n > 0 && !conPorcentaje)) mal(campoDelEjercicio(e, 'aproximaciones'), P.aproximaciones);
        }
      }
    }
  }
  if (total > SEMANAS_MAXIMAS_DE_LA_PLANTILLA_DE_BE) mal('fases', P.semanas);
  return problemas;
}

/** La progresión de la fase, como la API: lo que el editor muestra y, de la que vino, lo que no muestra. */
function progresionDe(f: FaseDelBorrador): Progresion | null {
  if (f.modelo === 'OTRA') return f.original;
  const o = f.original;
  const semana = f.descarga.trim() ? leerEntero(f.descarga) : null;
  const deload = semana ? { week: semana, mode: o?.deload?.mode ?? 'LOAD', workingLoadShare: o?.deload?.workingLoadShare ?? 85, setsRemoved: o?.deload?.setsRemoved ?? 1 } : null;
  if (f.modelo === 'NINGUNA') return deload ? { model: null, loadStep: null, repStep: null, repRange: null, waves: null, deload } : null;
  const loadStep = leerNumero(f.paso) ?? 0;
  if (f.modelo === 'LINEAR') return { model: 'LINEAR', loadStep, repStep: o?.model === 'LINEAR' ? o.repStep : null, repRange: null, waves: null, deload };
  return { model: 'DOUBLE', loadStep, repStep: null, repRange: { min: leerEntero(f.rangoDesde) ?? 1, max: leerEntero(f.rangoHasta) ?? 2 }, waves: null, deload };
}

/** El contenido que va a la API (con el borrador ya sin problemas). */
export function contenidoDelBorrador(b: BorradorDePlantilla): ContenidoDePlantillaDeBe {
  return {
    name: b.nombre.trim(),
    description: b.descripcion.trim(),
    split: b.division,
    daysPerWeek: leerEntero(b.dias) ?? 1,
    suggestedDays: b.diasSugeridos.trim(),
    intensity: b.intensidad,
    phases: b.fases.map((f) => ({
      name: f.nombre.trim(),
      purpose: f.proposito.trim(),
      weeks: leerEntero(f.semanas) ?? 1,
      progression: progresionDe(f),
      sessions: f.sesiones.map((s) => ({
        label: s.nombre.trim(),
        exercises: s.ejercicios.map((e) => {
          const porcentaje = e.porcentaje.trim() ? leerNumero(e.porcentaje) : null;
          const aproximaciones = e.aproximaciones.trim() ? leerEntero(e.aproximaciones) : null;
          return {
            ...(e.exerciseId ? { exerciseId: e.exerciseId } : { wger: e.wger ?? '' }),
            name: e.nombre,
            sets: leerEntero(e.series) ?? 1,
            repetitions: leerRepeticiones(e.repeticiones) ?? 1,
            oneRepMaxShare: porcentaje,
            restSeconds: leerEntero(e.descanso) ?? 0,
            ...(aproximaciones !== null && porcentaje !== null ? { warmUpSets: aproximaciones } : {}),
          };
        }),
      })),
    })),
  };
}

/** Un valor como texto con las claves ordenadas y sin lo indefinido: para saber si algo cambió. */
export function canonico(x: unknown): string {
  const ordenar = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(ordenar)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([, y]) => y !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, y]) => [k, ordenar(y)]),
          )
        : v;
  return JSON.stringify(ordenar(x));
}

export const pedidoDeAlta = (b: BorradorDePlantilla): CrearPlantillaDeBeRequest => ({ content: contenidoDelBorrador(b) });

/** La versión nueva, contra la que se vio; `null` si no cambió nada. */
export function pedidoDeVersion(p: PlantillaDeBeParaAdministrar, b: BorradorDePlantilla): VersionarPlantillaDeBeRequest | null {
  const content = contenidoDelBorrador(b);
  if (canonico(content) === canonico(p.content)) return null;
  return { expectedVersion: p.version, content };
}

/** La clave de un envío: la misma para el mismo pedido (un reintento no duplica), otra para otro. */
export function claveDelEnvio(base: string, pedido: unknown): string {
  let h = 0;
  for (const ch of canonico(pedido)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return `${base}-${(h >>> 0).toString(36)}`.slice(0, 120);
}
