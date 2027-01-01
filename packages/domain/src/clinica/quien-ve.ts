/**
 * Quién ve qué. Una sola función lo decide, y **lo que no está previsto no se ve**.
 *
 * - El entrenador y la nutricionista nunca reciben un diagnóstico, un análisis, un remedio ni un texto libre. Reciben lo
 *   que puede, lo que todavía no y cuándo avisar, y solo si lo firmó un médico y sigue vigente. Sale de una lista
 *   cerrada de frases (`FRASES`): así no hay forma de que se cuele el motivo en una nota.
 * - Si no hay nada para ellos, no se enteran de que existe.
 * - Farmacia, enfermería y kinesiología, cuando les toca una parte, reciben un título y un texto escritos para ellas: el título
 *   del dato puede ser el diagnóstico.
 * - La dirección no ve a nadie: su única puerta es `tableroDeDireccion`, que cuenta.
 */
import { diasEntre, esFechaCivil } from './comun';
import { veElCuidador, type PermisoDeCuidador } from './persona';

export const AREAS_MEDICAS = ['clinica', 'cardiologia', 'traumatologia', 'endocrinologia', 'reumatologia', 'anestesia', 'cirugia', 'guardia'] as const;
export type AreaMedica = (typeof AREAS_MEDICAS)[number];
export type Rol = AreaMedica | 'farmacia' | 'laboratorio' | 'enfermeria' | 'kinesiologia' | 'nutricion' | 'entrenador' | 'persona' | 'cuidador' | 'direccion';

export type ClaseDeDato = 'analisis' | 'medida' | 'remedio' | 'alergia' | 'operacion' | 'imagen' | 'movimiento' | 'consulta' | 'vida';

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
  // Lo que se mide y se trabaja en kinesiología: hasta dónde llega, cuántas sesiones y cómo terminó.
  movimiento: { enfermeria: 'nada', kinesiologia: 'todo', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  consulta: { enfermeria: 'su-parte', kinesiologia: 'nada', nutricion: 'indicaciones', entrenador: 'indicaciones' },
  vida: {},
};
/** Los que no pueden recibir otra cosa que indicaciones, diga lo que diga la matriz. */
export const SOLO_INDICACIONES: readonly Rol[] = ['entrenador', 'nutricion'];

type Cuando = 'puede' | 'todavia-no' | 'avisar';
/**
 * Las únicas frases que salen hacia el gimnasio y la mesa. Ninguna nombra una enfermedad, un remedio ni un número de laboratorio, y
 * ninguna cuenta lo que ya le pasó: «si vuelve a bajar de peso» dice que bajó.
 */
export const FRASES = {
  caminar: { para: 'entrenador', cuando: 'puede', dice: 'Caminar y bicicleta fija' },
  piernas: { para: 'entrenador', cuando: 'puede', dice: 'Piernas en máquina, sin sostener peso con las manos' },
  otroBrazo: { para: 'entrenador', cuando: 'puede', dice: 'El otro brazo, con una carga cómoda' },
  brazoHastaElHombro: { para: 'entrenador', cuando: 'puede', dice: 'Mover el brazo derecho hasta la altura del hombro, sin peso' },
  brazoArriba: { para: 'entrenador', cuando: 'todavia-no', dice: 'Levantar el brazo derecho por encima del hombro' },
  empujar: { para: 'entrenador', cuando: 'todavia-no', dice: 'Empujar o tirar con carga del lado derecho' },
  colgarse: { para: 'entrenador', cuando: 'todavia-no', dice: 'Colgarse o apoyar el peso en las manos' },
  avisarDolor: { para: 'entrenador', cuando: 'avisar', dice: 'Si el dolor del hombro pasa de 3 sobre 10 o sigue al día siguiente' },
  avisarFuerza: { para: 'entrenador', cuando: 'avisar', dice: 'Si de golpe no puede levantar el brazo' },
  avisarMareo: { para: 'entrenador', cuando: 'avisar', dice: 'Si se marea, le falta el aire o le duele el pecho: se frena y se llama' },
  comidasRepartidas: { para: 'nutricion', cuando: 'puede', dice: 'Repartir la comida en varias veces' },
  consistencia: { para: 'nutricion', cuando: 'puede', dice: 'Comida de cualquier consistencia' },
  dietaCorta: { para: 'nutricion', cuando: 'todavia-no', dice: 'Un plan con menos comida que la habitual' },
  suplementos: { para: 'nutricion', cuando: 'todavia-no', dice: 'Sumar suplementos o sales sin preguntarle antes al médico' },
  avisarPeso: { para: 'nutricion', cuando: 'avisar', dice: 'Si cambia de peso sin buscarlo' },
  avisarComeMenos: { para: 'nutricion', cuando: 'avisar', dice: 'Si come menos de la mitad por más de tres días' },
} as const satisfies Record<string, { readonly para: 'entrenador' | 'nutricion'; readonly cuando: Cuando; readonly dice: string }>;
export type IdDeFrase = keyof typeof FRASES;

/** Lo más que dura una indicación: seis meses. Con un «hasta 2099» no vencería nunca. */
export const DIAS_DE_UNA_INDICACION = 183;
/** Lo que un médico firma para el gimnasio o para la mesa. Vence siempre: una indicación sin fecha se vuelve mentira. */
export interface Indicacion {
  readonly frases: readonly IdDeFrase[];
  /** El área queda registrada y no sale: «Oncología» ya es un diagnóstico. */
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
  /** Lo justo, por rol, con un título neutro: los dos los escribe quien lo cargó, para ese rol. Si falta uno, no ve nada. */
  readonly parte?: Partial<Record<'farmacia' | 'enfermeria' | 'kinesiologia', { readonly titulo: string; readonly detalle: string }>>;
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

const QUIEN_LA_ATIENDE = 'médica o médico que la atiende';
/**
 * La firma que sale hacia el gimnasio y la mesa. Solo un nombre: si trae una coma, un número o una palabra de especialidad, va sin él.
 */
export function firmaParaAfuera(nombre: string): string {
  const limpio = nombre.trim().replace(/\s+/g, ' ');
  const esNombre = /^(?:Dra?\. )?[\p{L}]+(?:[ '’-][\p{L}]+){0,4}$/u.test(limpio) && limpio.length <= 50;
  const diceMas = /log[ií]a|[oó]log[oa]\b|iatr|cirug|cirujan|m[eé]dic|cl[ií]nic|guardia|cardio|onco|derma|neuro|trauma|servicio|unidad|hospital/i.test(limpio);
  return esNombre && !diceMas ? `${limpio}, ${QUIEN_LA_ATIENDE}` : `${QUIEN_LA_ATIENDE[0].toUpperCase()}${QUIEN_LA_ATIENDE.slice(1)}`;
}
function indicaciones(rol: Rol, i: Indicacion | null | undefined, hoy: string): LoQueVe {
  if (!i || !esFechaCivil(hoy) || !esFechaCivil(i.desde) || !esFechaCivil(i.hasta) || hoy < i.desde || hoy > i.hasta || diasEntre(i.desde, i.hasta)! > DIAS_DE_UNA_INDICACION || !esMedico(i.firma.area)) return NADA;
  // El kinesiólogo trabaja el mismo movimiento que el entrenador: recibe las mismas frases.
  const para = rol === 'nutricion' ? 'nutricion' : rol === 'entrenador' || rol === 'kinesiologia' ? 'entrenador' : null;
  const van = i.frases.filter((f) => Object.hasOwn(FRASES, f)).map((f) => FRASES[f]).filter((f) => f.para === para);
  if (!van.length) return NADA;
  const de = (cuando: Cuando) => van.filter((f) => f.cuando === cuando).map((f) => f.dice);
  return { nivel: 'indicaciones', puede: de('puede'), todaviaNo: de('todavia-no'), avisar: de('avisar'), firma: firmaParaAfuera(i.firma.nombre), hasta: i.hasta };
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
    const parte = quien.rol === 'farmacia' || quien.rol === 'enfermeria' || quien.rol === 'kinesiologia' ? dato.parte?.[quien.rol] : undefined;
    return parte?.titulo && parte.detalle ? { nivel: 'su-parte', titulo: parte.titulo, detalle: parte.detalle } : NADA;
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
  /** De cinco en cinco. `null`: no se muestra. No se dice si es por ninguno, por pocos, por casi todos o por todos. */
  readonly casos: number | null;
  readonly personas: number | null;
}
export interface Tablero {
  readonly filas: readonly FilaDelTablero[];
  /** Solo con las personas contadas una vez y sin ninguna fila tapada: con el total se sacaría por resta. */
  readonly total: { readonly casos: number; readonly personas: number } | null;
}
/** Todo lo que se muestra va al múltiplo de cinco más cercano: detrás de cada número hay cinco posibles. */
export const DE_A_CUANTOS = 5;
const deACinco = (n: number): number => Math.round(n / DE_A_CUANTOS) * DE_A_CUANTOS;
/**
 * Lo único que ve la dirección: cuántos, más o menos, por grupo, en un mes cerrado.
 * - Un grupo de menos de cinco no se muestra. Tampoco si los que tienen el dato, o los que no, son menos de cinco, **ni si son
 *   cero**: «0 de 6» dice lo de los seis igual que «6 de 6».
 * - Lo que se muestra va redondeado a cinco. Sin eso, 10 de 41 en un mes y 11 de 42 en el siguiente cuentan lo de quien entró.
 *   **No es una garantía:** de 12 a 13 se ve de 10 a 15, y quien sabe que entró una sola persona y que lo demás no cambió lo
 *   deduce. Le pasa a uno de cada cinco casos, y a cualquier redondeo fijo. Antes de mostrarle esto a alguien hay que decidir si
 *   alcanza, o si se cuenta por trimestre.
 * - El total no es la suma de las filas: una persona puede estar en dos áreas. Se cuenta aparte (`distintas`) o no va.
 * - Con una fila tapada no hay total.
 * - El mes es entero y ya terminó: con fechas a gusto se restan dos tableros y aparece una persona.
 * - Cada indicador tiene un solo corte. Otro corte del mismo número permitiría la misma resta, así que no se ofrece.
 */
export function tableroDeDireccion(e: { readonly mes: string; readonly hoy: string; readonly grupos: readonly GrupoContado[]; readonly distintas?: { readonly personas: number; readonly casos: number } | null }): Tablero | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.mes) || !esFechaCivil(e.hoy) || e.mes >= e.hoy.slice(0, 7)) return null;
  const entero = (n: number) => Number.isInteger(n) && n >= 0;
  const cierra = (g: { readonly personas: number; readonly casos: number }) => entero(g.personas) && entero(g.casos) && g.casos <= g.personas;
  if (!e.grupos.length || new Set(e.grupos.map((g) => g.nombre)).size !== e.grupos.length || !e.grupos.every(cierra)) return null;
  const seNota = (g: { readonly personas: number; readonly casos: number }) => g.casos < GRUPO_MINIMO || g.personas - g.casos < GRUPO_MINIMO;
  const filas = e.grupos.map((g): FilaDelTablero => ({ nombre: g.nombre, casos: seNota(g) ? null : deACinco(g.casos), personas: g.personas < GRUPO_MINIMO ? null : deACinco(g.personas) }));
  const d = e.distintas ?? null;
  const entre = (k: 'casos' | 'personas') => d !== null && d[k] >= Math.max(...e.grupos.map((g) => g[k])) && d[k] <= e.grupos.reduce((s, g) => s + g[k], 0);
  if (d && (!cierra(d) || !entre('casos') || !entre('personas'))) return null;
  return { filas, total: !d || seNota(d) || filas.some((f) => f.casos === null) ? null : { casos: deACinco(d.casos), personas: deACinco(d.personas) } };
}
