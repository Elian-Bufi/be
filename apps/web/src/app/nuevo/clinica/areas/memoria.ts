/**
 * Lo que se hizo hoy en una mesa, para que se vea en las demás.
 * - Vive en la memoria de esta página: al recargar no queda nada, y **nunca se guarda en el navegador**.
 * - Un resultado mirado entra en la historia como un hecho más, con las reglas del dominio. Nada se pisa.
 * - Un aviso escrito va solo a quien puede leer un dato de salud. Al gimnasio y a la mesa les llegan frases firmadas, y nada más.
 */
import { type AreaMedica, agregarHecho, esMuyAlta, firmaParaAfuera, FRASES, historiaDesde, serieDe, SOLO_INDICACIONES, tomaDeHoy, type DatoDelEquipo, type Historia, type IdDeFrase, type Presion } from '@be/domain/dist/clinica';
import { useSyncExternalStore } from 'react';
import { DATOS, EQUIPO, HECHOS, HOY, PERSONA } from '../caso';
import { VALORES } from '../lectura';
import { profesional } from './sistemas';

export type ValorQueSeMiraHoy = 'creatinina' | 'potasio' | 'hemoglobina';
/** Un resultado mirado hoy, y desde qué mesa. El primero que lo mira es el que queda. */
export interface Mirada {
  readonly valor: ValorQueSeMiraHoy;
  readonly area: AreaMedica;
}
export interface Aviso {
  readonly id: string;
  readonly de: string;
  readonly para: string;
  readonly dice: string;
  /** A qué hora se avisó, si fue por teléfono. */
  readonly hora?: string;
  /** No espera al turno: va antes que todo lo demás. */
  readonly urgente?: boolean;
}
/** Lo que ella contestó hoy en el mostrador de Farmacia. `null`: falta preguntarle. Los días van de 0, lunes, a 6. */
export interface LoQueContesto {
  readonly metotrexato: number | null;
  readonly folico: number | null;
  readonly ibuprofeno: readonly number[] | null;
  /** Lo que dice la caja de levotiroxina que está usando. */
  readonly caja: 50 | 75 | null;
}
/** Lo que tomó Enfermería hoy. `como`: lo que se cumplió de cómo se toma. */
export interface ControlDeHoy {
  /** El promedio, hecho con `tomas`. Solo no alcanza: una toma muy alta puede quedar escondida adentro. */
  readonly presion: Presion;
  readonly tomas: readonly Presion[];
  readonly brazo: 'derecho' | 'izquierdo';
  readonly como: readonly string[];
  readonly peso: number | null;
}
/** Lo que se está escribiendo, tal cual. Si se va a otra mesa y vuelve, sigue ahí. */
export interface LoQueSeEscribe {
  readonly van: readonly (readonly [alta: string, baja: string])[];
  readonly como: readonly string[];
  readonly brazo: ControlDeHoy['brazo'] | null;
  readonly peso: string;
}
/** Lo que Reumatología encontró hoy al revisar las articulaciones, cada una con su lado: «der-mcf2». `null`: todavía no la revisó. */
export interface Articulaciones {
  readonly hinchadas: readonly string[];
  readonly duelen: readonly string[];
}
export interface LoDeHoy {
  /** Los resultados que se miraron hoy, en el orden en que se miraron. */
  readonly mirados: readonly Mirada[];
  /** Las frases que firmó Cardiología para el gimnasio y la mesa. */
  readonly frases: readonly IdDeFrase[];
  /** Hasta dónde llegó hoy el brazo, si Kinesiología lo midió. */
  readonly grados: number | null;
  readonly avisos: readonly Aviso[];
  readonly contesto: LoQueContesto;
  readonly control: ControlDeHoy | null;
  readonly escribe: LoQueSeEscribe;
  /** Las tomas de hoy anteriores a la que vale: volver a medir no las borra. */
  readonly antes: readonly Presion[];
  /** Lo que ya está listo para la operación. */
  readonly listo: readonly string[];
  readonly articulaciones: Articulaciones | null;
  /** Cuánto hizo hoy de cada ejercicio, en series o en minutos. */
  readonly sesion: Readonly<Record<string, number>>;
}
const NADA_ESCRITO: LoQueSeEscribe = { van: [['', ''], ['', ''], ['', '']], como: [], brazo: null, peso: '' };
const NADA: LoDeHoy = { mirados: [], frases: [], grados: null, avisos: [], contesto: { metotrexato: null, folico: null, ibuprofeno: null, caja: null }, control: null, escribe: NADA_ESCRITO, antes: [], listo: [], articulaciones: null, sesion: {} };
let hoy: LoDeHoy = NADA;
const escuchan = new Set<() => void>();
const cambiar = (v: Partial<LoDeHoy>): void => {
  hoy = { ...hoy, ...v };
  escuchan.forEach((f) => f());
};
const con = <T>(lista: readonly T[], x: T, va: boolean): readonly T[] => (va ? [...lista.filter((y) => y !== x), x] : lista.filter((y) => y !== x));

/** Deshacer lo que miró otra mesa no se puede: cada una deshace lo suyo. */
export const mirarUnResultado = (valor: ValorQueSeMiraHoy, va: boolean, area: AreaMedica = 'cardiologia'): void => {
  const ya = hoy.mirados.find((m) => m.valor === valor);
  if (va ? !ya : ya?.area === area) cambiar({ mirados: va ? [...hoy.mirados, { valor, area }] : hoy.mirados.filter((m) => m !== ya) });
};
/** Quién lo miró hoy, si alguien. */
export const loMiroHoy = (h: Pick<LoDeHoy, 'mirados'>, valor: string): AreaMedica | null => h.mirados.find((m) => m.valor === valor)?.area ?? null;
export const firmarUnaFrase = (f: IdDeFrase, va: boolean): void => cambiar({ frases: con(hoy.frases, f, va) });
export const contestar = (que: Partial<LoQueContesto>): void => cambiar({ contesto: { ...hoy.contesto, ...que } });
/** Guarda la toma, con el promedio hecho acá. Si no se puede, devuelve por qué. */
export function guardarElControl(c: Omit<ControlDeHoy, 'presion'>): string | null {
  const cuenta = tomaDeHoy(c.tomas);
  if (!cuenta.ok) return cuenta.motivo;
  if (cuenta.faltaOtra) return 'Las dos dieron distinto: falta una tercera.';
  cambiar({ control: { ...c, presion: cuenta.promedio } });
  return null;
}
export const escribirElControl = (que: Partial<LoQueSeEscribe>): void => cambiar({ escribe: { ...hoy.escribe, ...que } });
/** Se escribió mal: vuelve lo escrito, para arreglarlo. */
export const corregirElControl = (): void => cambiar({ control: null });
/** Se mide otra vez: lo que dio antes sigue siendo de hoy. */
export const tomarlaDeNuevo = (): void => cambiar({ antes: [...hoy.antes, ...(hoy.control?.tomas ?? [])], control: null, escribe: NADA_ESCRITO });
/** Las tomas muy altas de hoy, aunque el promedio no lo sea y aunque después haya bajado. */
export const lasMuyAltas = (h: Pick<LoDeHoy, 'antes' | 'control'>): readonly Presion[] => [...h.antes, ...(h.control?.tomas ?? [])].filter(esMuyAlta);
export const tenerListo = (id: string, va: boolean): void => cambiar({ listo: con(hoy.listo, id, va) });
export const revisarArticulaciones = (articulaciones: Articulaciones | null): void => cambiar({ articulaciones });
export const marcarUnaArticulacion = (que: keyof Articulaciones, id: string): void => {
  const ya = hoy.articulaciones ?? { hinchadas: [], duelen: [] };
  cambiar({ articulaciones: { ...ya, [que]: con(ya[que], id, !ya[que].includes(id)) } });
};
/** Con cero, el ejercicio sale de la sesión. */
export const anotarEnLaSesion = (ejercicio: string, cuanto: number): void => cambiar({ sesion: Object.fromEntries(Object.entries({ ...hoy.sesion, [ejercicio]: cuanto }).filter(([, n]) => n > 0)) });
export const medirElBrazo = (grados: number | null): void => cambiar({ grados });
/** Devuelve si salió. A quien solo recibe indicaciones no se le escribe: ahí no hay forma de saber qué diría el texto. */
export function avisar(a: Aviso): boolean {
  const para = profesional(a.para);
  if (!para?.quien.laAtiende || SOLO_INDICACIONES.includes(para.quien.rol)) return false;
  cambiar({ avisos: [...hoy.avisos.filter((x) => x.id !== a.id), a] });
  return true;
}
/** Del gimnasio a quien firmó esa frase. El área se resuelve acá adentro: quien avisa no se entera de cuál es. */
export function avisarAQuienFirmo(frase: string, a: Omit<Aviso, 'para'>): boolean {
  const firmo = [...DATOS, loQueFirmoCardiologia(hoy.frases)].find((d) => d.indicacion?.frases.some((f) => FRASES[f].dice === frase))?.indicacion?.firma.area;
  return firmo ? avisar({ ...a, para: firmo }) : false;
}
export const retirarElAviso = (id: string): void => cambiar({ avisos: hoy.avisos.filter((a) => a.id !== id) });
export const empezarDeNuevo = (): void => cambiar(NADA);
export const loDeHoy = (): LoDeHoy => hoy;
const escuchar = (f: () => void) => {
  escuchan.add(f);
  return () => void escuchan.delete(f);
};
export const useLoDeHoy = (): LoDeHoy => useSyncExternalStore(escuchar, loDeHoy, () => NADA);

// ─── Lo que cambia con eso ───

/** Anestesia la atiende y todavía no firmó ningún papel: su nombre no está en el equipo de la historia. */
const nombreDe = (area: AreaMedica): string => EQUIPO[area] ?? profesional(area).persona!;
const DE_BASE = historiaDesde(HECHOS, PERSONA.nacimiento);
export const POR_QUE_NO_HAY_HISTORIA: string | null = DE_BASE.ok ? null : DE_BASE.motivo;
/** La historia con lo que se miró hoy: cada resultado de ese valor queda revisado por quien lo miró. */
export function historiaDeHoy(mirados: LoDeHoy['mirados']): Historia {
  let h: Historia = DE_BASE.ok ? DE_BASE.historia : [];
  for (const { valor: v, area } of mirados) {
    const r = agregarHecho(h, {
      id: `mirada-de-hoy-${v}`,
      fecha: HOY,
      cargado: HOY,
      autor: { nombre: nombreDe(area), area },
      origen: 'consulta',
      clase: 'anotacion',
      titulo: `Miró ${VALORES[v].nombre.toLowerCase()}`,
      reviso: serieDe(h, v).map((p) => ({ hecho: p.hecho.id, valor: v })),
    });
    if (r.ok) h = r.historia;
  }
  return h;
}

/** Hasta cuándo valen las frases de hoy: el mismo día que las de Traumatología, el anterior a la operación. */
export const HASTA_LA_OPERACION = DATOS.find((d) => d.id === 'hombro')!.indicacion!.hasta;
/** Las frases de Cardiología, como un dato más del equipo. Quién las recibe lo decide `queVe`. */
export const loQueFirmoCardiologia = (frases: LoDeHoy['frases']): DatoDelEquipo => ({
  id: 'frases-de-cardiologia',
  clase: 'medida',
  titulo: 'Lo que firmó Cardiología hoy',
  detalle: 'Cuándo avisar y qué no sumar hasta la operación.',
  indicacion: { frases, firma: { nombre: EQUIPO.cardiologia!, area: 'cardiologia' }, desde: HOY, hasta: HASTA_LA_OPERACION },
});
/** La firma tal como le llega al gimnasio y a la mesa: sin la especialidad. */
export const LA_FIRMA_DE_CARDIOLOGIA = firmaParaAfuera(EQUIPO.cardiologia!);
