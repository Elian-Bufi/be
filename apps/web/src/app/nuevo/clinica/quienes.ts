/** Quiénes rodean a la persona, con el permiso que tiene cada uno. El nivel lo da el dominio: acá solo se dice quién es y por qué. */
import type { DatoDelEquipo, LoQueVe, QuienMira } from '@be/domain/dist/clinica';
import { EQUIPO, HIJA, PERSONA } from './caso';
import { cuando, NOMBRE_DEL_AREA } from './lectura';

export interface UnoDelEquipo {
  readonly id: string;
  readonly nombre: string;
  /** Quién es, si se sabe. */
  readonly persona?: string;
  readonly quien: QuienMira;
  readonly porQue: string;
  /** Por qué no le llega un dato que, por su trabajo, no le toca. */
  readonly porQueNo?: string;
}
export const NIVEL: Readonly<Record<LoQueVe['nivel'], string>> = { todo: 'Lo ve entero', 'su-parte': 'Ve su parte', indicaciones: 'Recibe qué puede hacer', nada: 'No lo ve' };

const SIN_INDICACION = 'Solo recibe qué puede hacer, firmado por un médico, y de esto no hay ninguna indicación firmada.';
const MEDICO = 'La atiende y tiene un turno o un pase vigente con ella.';
export const losDelEquipo = (): readonly UnoDelEquipo[] => [
  { id: 'clinica', nombre: 'Clínica médica', persona: EQUIPO.clinica, quien: { rol: 'clinica', laAtiende: true }, porQue: MEDICO },
  { id: 'cardiologia', nombre: 'Cardiología', persona: EQUIPO.cardiologia, quien: { rol: 'cardiologia', laAtiende: true }, porQue: MEDICO },
  { id: 'traumatologia', nombre: 'Traumatología', persona: EQUIPO.traumatologia, quien: { rol: 'traumatologia', laAtiende: true }, porQue: MEDICO },
  { id: 'anestesia', nombre: 'Anestesia', quien: { rol: 'anestesia', laAtiende: true }, porQue: MEDICO },
  { id: 'otra', nombre: 'Otra médica', quien: { rol: 'endocrinologia', laAtiende: false }, porQue: 'Es médica de la misma clínica, pero no la atiende: no tiene un turno, un pase ni un plan con ella. El título no alcanza.' },
  { id: 'farmacia', nombre: 'Farmacia', quien: { rol: 'farmacia', laAtiende: true }, porQue: 'Revisa lo que toma. De un análisis o de una operación ve solo lo que hace falta para eso, con un título y un texto escritos para farmacia.' },
  { id: 'laboratorio', nombre: 'Laboratorio', quien: { rol: 'laboratorio', laAtiende: true }, porQue: 'Ve los análisis. Lo demás de la historia no le hace falta para trabajar.', porQueNo: 'Ve los análisis, y esto no es un análisis.' },
  { id: 'enfermeria', nombre: 'Enfermería', quien: { rol: 'enfermeria', laAtiende: true }, porQue: 'Ve lo que necesita para cuidarla en el momento. De un análisis, solo si hay que avisarle a alguien.' },
  { id: 'kinesiologia', nombre: 'Kinesiología', quien: { rol: 'kinesiologia', laAtiende: true }, porQue: 'Trabaja el mismo movimiento que se opera. Lo que no es del movimiento no le llega.', porQueNo: 'Trabaja el movimiento, y esto no es del movimiento.' },
  { id: 'nutricion', nombre: 'Nutrición', quien: { rol: 'nutricion', laAtiende: true }, porQueNo: SIN_INDICACION, porQue: 'Nunca recibe qué tiene, un análisis ni un remedio. Recibe lo que puede hacer, lo que todavía no y cuándo avisar, firmado por un médico y con vencimiento.' },
  { id: 'entrenador', nombre: 'Entrenamiento', quien: { rol: 'entrenador', laAtiende: true }, porQueNo: SIN_INDICACION, porQue: 'Nunca recibe qué tiene, un análisis ni un remedio. Recibe lo que puede hacer, lo que todavía no y cuándo avisar, firmado por un médico y con vencimiento.' },
  { id: 'persona', nombre: PERSONA.nombre, quien: { rol: 'persona', laAtiende: true }, porQue: 'Es su historia: la ve entera.' },
  { id: 'hija', nombre: 'Su hija', persona: HIJA.nombre, quien: { rol: 'cuidador', laAtiende: false, permiso: HIJA.permiso }, porQue: `${PERSONA.nombre} le dio permiso a ${HIJA.nombre} para ver sus operaciones y lo que toma, hasta el ${cuando(HIJA.permiso.vence)}. Lo puede retirar cuando quiera.` },
  { id: 'direccion', nombre: 'La dirección', quien: { rol: 'direccion', laAtiende: false }, porQue: 'Necesita saber cómo trabaja la clínica, no qué le pasa a cada persona. Recibe cuentas redondeadas de un mes cerrado.' },
];

/** De qué parte del cuerpo sale cada dato, con la clave de `DONDE`. El que no está no señala un lugar, y no se enciende ninguno. */
export const DE_QUE_PARTE: Readonly<Record<string, string>> = { hombro: 'Tendón roto en el hombro derecho', creatinina: 'creatinina' };
/** En qué se convirtió el dato al llegar, dicho corto: si es una parte, con el título que se escribió para esa persona. */
export const loQueLlega = ({ quien }: UnoDelEquipo, ve: LoQueVe): string => (quien.rol === 'direccion' ? 'Ve cuántos, nunca quién' : ve.nivel === 'su-parte' ? ve.titulo : { todo: 'Lo ve entero', indicaciones: 'Qué puede y qué todavía no', nada: 'No le llega' }[ve.nivel]);

const juntar = (l: readonly string[]): string => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
/** Por qué ese dato no le llega, en una frase. Quién ve qué lo decide el dominio: esto lo explica. */
export function porQueNoLeLlega(uno: UnoDelEquipo, dato: DatoDelEquipo): string {
  const { rol, laAtiende } = uno.quien;
  if (rol === 'direccion') return 'Recibe cuentas de toda la clínica, nunca algo de una persona.';
  if (rol !== 'cuidador' && !laAtiende) return 'No tiene un turno, un pase ni un plan con ella: el título no alcanza.';
  if (dato.soloPara) return `${PERSONA.nombre} eligió que lo vea solo ${juntar(dato.soloPara.map((a) => NOMBRE_DEL_AREA[a]))}.`;
  if (rol === 'cuidador') return `${PERSONA.nombre} le dio permiso para ver sus operaciones y lo que toma, y esto es otra cosa.`;
  return uno.porQueNo ?? 'Para su trabajo no le hace falta.';
}
/** Los que no lo reciben, juntos si es por lo mismo. */
export function aQuienNo(todos: readonly { readonly uno: UnoDelEquipo; readonly ve: LoQueVe }[], dato: DatoDelEquipo): readonly { readonly quienes: string; readonly porQue: string }[] {
  const por = new Map<string, string[]>();
  for (const { uno, ve } of todos) if (ve.nivel === 'nada') por.set(porQueNoLeLlega(uno, dato), [...(por.get(porQueNoLeLlega(uno, dato)) ?? []), uno.nombre]);
  return [...por].map(([porQue, quienes]) => ({ quienes: juntar(quienes.map((n, i) => (i ? n.replace(/^(Su|La|Otra) /, (p) => p.toLowerCase()) : n))), porQue }));
}
