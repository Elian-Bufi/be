/**
 * Quién ve qué. Una sola función lo decide, y **lo que no está previsto no se ve**.
 *
 * - El entrenador y la nutricionista nunca reciben un diagnóstico, un análisis, un remedio ni un texto libre. Reciben lo
 *   que puede, lo que todavía no y cuándo avisar, y solo si lo firmó un médico y sigue vigente. Sale de una lista
 *   cerrada de frases (`FRASES`): así no hay forma de que se cuele el motivo en una nota.
 * - Si no hay nada para ellos, no se enteran de que existe.
 * - La dirección no ve a nadie: su única puerta es `tableroDeDireccion`, que cuenta.
 */
import { esFechaCivil } from './comun';
import { veElCuidador, type PermisoDeCuidador } from './persona';

export const AREAS_MEDICAS = ['clinica', 'cardiologia', 'traumatologia', 'endocrinologia', 'reumatologia', 'anestesia', 'cirugia', 'guardia'] as const;
export type AreaMedica = (typeof AREAS_MEDICAS)[number];
export type Rol = AreaMedica | 'farmacia' | 'laboratorio' | 'enfermeria' | 'kinesiologia' | 'nutricion' | 'entrenador' | 'persona' | 'cuidador' | 'direccion';

export type ClaseDeDato = 'analisis' | 'medida' | 'remedio' | 'alergia' | 'operacion' | 'imagen' | 'consulta' | 'vida';

/** Todo · solo lo que necesita para su tarea · solo las indicaciones · nada. */
export type Nivel = 'todo' | 'su-parte' | 'indicaciones' | 'nada';

type Fila = Partial<Record<Exclude<Rol, AreaMedica | 'persona' | 'cuidador'>, Nivel>>;
/** Los médicos que la atienden y la persona ven el dato. Para los demás, lo que no figura acá es «nada». */
const MATRIZ: Readonly<Record<ClaseDeDato, Fila>> = {
  analisis: { farmacia: 'su-parte', laboratorio: 'todo', enfermeria: 'su-parte', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  medida: { farmacia: 'nada', enfermeria: 'todo', kinesiologia: 'indicaciones', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  remedio: { farmacia: 'todo', enfermeria: 'todo', kinesiologia: 'indicaciones', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  alergia: { farmacia: 'todo', laboratorio: 'nada', enfermeria: 'todo', kinesiologia: 'su-parte', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  operacion: { farmacia: 'su-parte', enfermeria: 'todo', kinesiologia: 'todo', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  imagen: { kinesiologia: 'su-parte', enfermeria: 'nada', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  consulta: { enfermeria: 'su-parte', kinesiologia: 'nada', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  vida: {},
};
/** Los que no pueden recibir otra cosa que indicaciones, diga lo que diga la matriz. */
export const SOLO_INDICACIONES: readonly Rol[] = ['entrenador', 'nutricion'];

type Cuando = 'puede' | 'todavia-no' | 'avisar';
/** Las únicas frases que salen hacia el gimnasio y la mesa. Ninguna nombra una enfermedad, un remedio ni un número de laboratorio. */
export const FRASES = {
  caminar: { para: 'entrenador', cuando: 'puede', dice: 'Caminar y bicicleta fija' },
  piernas: { para: 'entrenador', cuando: 'puede', dice: 'Piernas en máquina, sin sostener peso con las manos' },
  otroBrazo: { para: 'entrenador', cuando: 'puede', dice: 'El otro brazo, con carga que no le haga apretar los dientes' },
  brazoHastaElHombro: { para: 'entrenador', cuando: 'puede', dice: 'Mover el brazo derecho hasta la altura del hombro, sin peso' },
  brazoArriba: { para: 'entrenador', cuando: 'todavia-no', dice: 'Levantar el brazo derecho por encima del hombro' },
  empujar: { para: 'entrenador', cuando: 'todavia-no', dice: 'Empujar o tirar con carga del lado derecho' },
  colgarse: { para: 'entrenador', cuando: 'todavia-no', dice: 'Colgarse o apoyar el peso en las manos' },
  avisarDolor: { para: 'entrenador', cuando: 'avisar', dice: 'Si el dolor del hombro pasa de 3 sobre 10 o sigue al día siguiente' },
  avisarFuerza: { para: 'entrenador', cuando: 'avisar', dice: 'Si de golpe no puede levantar el brazo' },
  avisarMareo: { para: 'entrenador', cuando: 'avisar', dice: 'Si se marea, le falta el aire o le duele el pecho: se frena y se llama' },
  comidasRepartidas: { para: 'nutricion', cuando: 'puede', dice: 'Repartir la comida en varias veces, sin dejar pasar la noche en blanco' },
  consistencia: { para: 'nutricion', cuando: 'puede', dice: 'Cualquier consistencia: mastica y traga bien' },
  dietaCorta: { para: 'nutricion', cuando: 'todavia-no', dice: 'Un plan para bajar de peso' },
  suplementos: { para: 'nutricion', cuando: 'todavia-no', dice: 'Sumar suplementos o sales sin preguntarle antes al médico' },
  avisarPeso: { para: 'nutricion', cuando: 'avisar', dice: 'Si vuelve a bajar de peso' },
  avisarComeMenos: { para: 'nutricion', cuando: 'avisar', dice: 'Si come menos de la mitad por más de tres días' },
} as const satisfies Record<string, { readonly para: 'entrenador' | 'nutricion'; readonly cuando: Cuando; readonly dice: string }>;
export type IdDeFrase = keyof typeof FRASES;

/** Lo que un médico firma para el gimnasio o para la mesa. Vence siempre: una indicación sin fecha se vuelve mentira. */
export interface Indicacion {
  readonly frases: readonly IdDeFrase[];
  readonly firma: { readonly nombre: string; readonly area: AreaMedica };
  readonly desde: string;
  readonly hasta: string;
}
export interface DatoDelEquipo {
  readonly id: string;
  readonly clase: ClaseDeDato;
  readonly titulo: string;
  /** Lo que dice el dato. Solo para quien ve todo. */
  readonly detalle: string;
  /** Lo justo, por rol, escrito por quien lo cargó. Si falta, ese rol no ve nada. */
  readonly parte?: Partial<Record<'farmacia' | 'enfermeria' | 'kinesiologia', string>>;
  readonly indicacion?: Indicacion | null;
  /** La persona eligió que lo vea una sola área (por ejemplo, su ánimo). */
  readonly soloPara?: readonly AreaMedica[] | null;
}
export interface QuienMira {
  readonly rol: Rol;
  /** La atiende hoy: tiene un turno, un pase o un plan vigente con ella. Sin eso no ve nada. */
  readonly laAtiende: boolean;
  readonly permiso?: PermisoDeCuidador | null;
}
export type LoQueVe =
  | { readonly nivel: 'todo'; readonly titulo: string; readonly detalle: string }
  | { readonly nivel: 'su-parte'; readonly titulo: string; readonly detalle: string }
  | { readonly nivel: 'indicaciones'; readonly puede: readonly string[]; readonly todaviaNo: readonly string[]; readonly avisar: readonly string[]; readonly firma: string; readonly hasta: string }
  | { readonly nivel: 'nada' };

const NADA: LoQueVe = { nivel: 'nada' };
const esMedico = (rol: Rol): rol is AreaMedica => (AREAS_MEDICAS as readonly string[]).includes(rol);

function indicaciones(rol: Rol, i: Indicacion | null | undefined, hoy: string): LoQueVe {
  if (!i || !esFechaCivil(hoy) || !esFechaCivil(i.desde) || !esFechaCivil(i.hasta) || hoy < i.desde || hoy > i.hasta || !esMedico(i.firma.area)) return NADA;
  // El kinesiólogo trabaja el mismo movimiento que el entrenador: recibe las mismas frases.
  const para = rol === 'nutricion' ? 'nutricion' : rol === 'entrenador' || rol === 'kinesiologia' ? 'entrenador' : null;
  const van = i.frases.filter((f) => Object.hasOwn(FRASES, f)).map((f) => FRASES[f]).filter((f) => f.para === para);
  if (!van.length) return NADA;
  const de = (cuando: Cuando) => van.filter((f) => f.cuando === cuando).map((f) => f.dice);
  return { nivel: 'indicaciones', puede: de('puede'), todaviaNo: de('todavia-no'), avisar: de('avisar'), firma: i.firma.nombre, hasta: i.hasta };
}

/** Lo que recibe ese rol de ese dato. Devuelve solo lo que puede ver: lo demás no viaja. */
export function queVe(quien: QuienMira, dato: DatoDelEquipo, hoy: string): LoQueVe {
  const todo: LoQueVe = { nivel: 'todo', titulo: dato.titulo, detalle: dato.detalle };
  if (quien.rol === 'persona') return todo;
  if (quien.rol === 'direccion') return NADA;
  if (quien.rol === 'cuidador') return !dato.soloPara && veElCuidador(quien.permiso ?? null, dato.clase, hoy).ve ? todo : NADA;
  if (quien.laAtiende !== true) return NADA;
  if (dato.soloPara) return esMedico(quien.rol) && dato.soloPara.includes(quien.rol) ? todo : NADA;
  if (esMedico(quien.rol)) return Object.hasOwn(MATRIZ, dato.clase) ? todo : NADA;
  const nivel: Nivel = (Object.hasOwn(MATRIZ, dato.clase) ? MATRIZ[dato.clase][quien.rol] : undefined) ?? 'nada';
  if (nivel === 'indicaciones') return indicaciones(quien.rol, dato.indicacion, hoy);
  if (SOLO_INDICACIONES.includes(quien.rol)) return NADA;
  if (nivel === 'todo') return todo;
  if (nivel === 'su-parte') {
    const texto = quien.rol === 'farmacia' || quien.rol === 'enfermeria' || quien.rol === 'kinesiologia' ? dato.parte?.[quien.rol] : undefined;
    return texto ? { nivel: 'su-parte', titulo: dato.titulo, detalle: texto } : NADA;
  }
  return NADA;
}

/** La lista de ese rol: lo que no ve ni siquiera figura. */
export const loQueVeDeTodo = (quien: QuienMira, datos: readonly DatoDelEquipo[], hoy: string): readonly LoQueVe[] => datos.map((d) => queVe(quien, d, hoy)).filter((v) => v.nivel !== 'nada');

/** Por debajo de esto, un grupo es chico: se podría adivinar quién es. */
export const GRUPO_MINIMO = 5;

export interface GrupoContado {
  readonly nombre: string;
  /** Personas del grupo. */
  readonly personas: number;
  /** Cuántas de ellas tienen lo que se cuenta. */
  readonly casos: number;
}
export interface FilaDelTablero {
  readonly nombre: string;
  /** `null`: no se muestra. No se dice si es por pocos, por casi todos o por todos. */
  readonly casos: number | null;
  readonly personas: number | null;
}
export interface Tablero {
  readonly filas: readonly FilaDelTablero[];
  /** Solo si no hay ninguna fila tapada: con el total se sacaría por resta. */
  readonly total: { readonly casos: number; readonly personas: number } | null;
}
/**
 * Lo único que ve la dirección: cuántos, por grupo, en un mes cerrado.
 * - Un grupo de menos de cinco no se muestra. Tampoco si los que tienen el dato, o los que no, son de uno a cuatro, ni si
 *   lo tienen todos: ahí contar es nombrar.
 * - Con una fila tapada no hay total.
 * - El mes es entero y ya terminó: con fechas a gusto se restan dos tableros y aparece una persona.
 * - Cada indicador tiene un solo corte. Otro corte del mismo número permitiría la misma resta, así que no se ofrece.
 */
export function tableroDeDireccion(e: { readonly mes: string; readonly hoy: string; readonly grupos: readonly GrupoContado[] }): Tablero | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.mes) || !esFechaCivil(e.hoy) || e.mes >= e.hoy.slice(0, 7)) return null;
  const entero = (n: number) => Number.isInteger(n) && n >= 0;
  if (!e.grupos.length || new Set(e.grupos.map((g) => g.nombre)).size !== e.grupos.length || !e.grupos.every((g) => entero(g.personas) && entero(g.casos) && g.casos <= g.personas)) return null;
  const pocos = (n: number) => n > 0 && n < GRUPO_MINIMO;
  const filas = e.grupos.map(({ nombre, personas, casos }): FilaDelTablero => {
    if (personas < GRUPO_MINIMO) return { nombre, casos: null, personas: null };
    return pocos(casos) || pocos(personas - casos) || casos === personas ? { nombre, casos: null, personas } : { nombre, casos, personas };
  });
  const suma = (k: 'casos' | 'personas') => e.grupos.reduce((s, g) => s + g[k], 0);
  return { filas, total: filas.some((f) => f.casos === null) ? null : { casos: suma('casos'), personas: suma('personas') } };
}
