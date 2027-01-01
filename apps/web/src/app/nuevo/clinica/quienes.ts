/** Quiénes rodean a la persona, con el permiso que tiene cada uno. El nivel lo da el dominio: acá solo se dice quién es y por qué. */
import type { LoQueVe, QuienMira } from '@be/domain/dist/clinica';
import { HIJA, PERSONA } from './caso';
import { cuando } from './lectura';

export interface UnoDelEquipo {
  readonly id: string;
  readonly nombre: string;
  readonly quien: QuienMira;
  readonly porQue: string;
}
export const NIVEL: Readonly<Record<LoQueVe['nivel'], string>> = { todo: 'Lo ve entero', 'su-parte': 'Ve su parte', indicaciones: 'Recibe qué puede hacer', nada: 'No lo ve' };

const MEDICO = 'La atiende y tiene un turno o un pase vigente con ella.';
export const losDelEquipo = (): readonly UnoDelEquipo[] => [
  { id: 'clinica', nombre: 'Clínica médica', quien: { rol: 'clinica', laAtiende: true }, porQue: MEDICO },
  { id: 'cardiologia', nombre: 'Cardiología', quien: { rol: 'cardiologia', laAtiende: true }, porQue: MEDICO },
  { id: 'traumatologia', nombre: 'Traumatología', quien: { rol: 'traumatologia', laAtiende: true }, porQue: MEDICO },
  { id: 'anestesia', nombre: 'Anestesia', quien: { rol: 'anestesia', laAtiende: true }, porQue: MEDICO },
  { id: 'otra', nombre: 'Otra médica', quien: { rol: 'endocrinologia', laAtiende: false }, porQue: 'Es médica de la misma clínica, pero no la atiende: no tiene un turno, un pase ni un plan con ella. El título no alcanza.' },
  { id: 'farmacia', nombre: 'Farmacia', quien: { rol: 'farmacia', laAtiende: true }, porQue: 'Revisa lo que toma. De un análisis o de una operación ve solo lo que hace falta para eso, con un título y un texto escritos para farmacia.' },
  { id: 'laboratorio', nombre: 'Laboratorio', quien: { rol: 'laboratorio', laAtiende: true }, porQue: 'Ve los análisis. Lo demás de la historia no le hace falta para trabajar.' },
  { id: 'enfermeria', nombre: 'Enfermería', quien: { rol: 'enfermeria', laAtiende: true }, porQue: 'Ve lo que necesita para cuidarla en el momento. De un análisis, solo si hay que avisarle a alguien.' },
  { id: 'kinesiologia', nombre: 'Kinesiología', quien: { rol: 'kinesiologia', laAtiende: true }, porQue: 'Trabaja el mismo movimiento que se opera. Lo que no es del movimiento no le llega.' },
  { id: 'nutricion', nombre: 'Nutrición', quien: { rol: 'nutricion', laAtiende: true }, porQue: 'Nunca recibe qué tiene, un análisis ni un remedio. Recibe lo que puede hacer, lo que todavía no y cuándo avisar, firmado por un médico y con vencimiento.' },
  { id: 'entrenador', nombre: 'Entrenamiento', quien: { rol: 'entrenador', laAtiende: true }, porQue: 'Nunca recibe qué tiene, un análisis ni un remedio. Recibe lo que puede hacer, lo que todavía no y cuándo avisar, firmado por un médico y con vencimiento.' },
  { id: 'persona', nombre: PERSONA.nombre, quien: { rol: 'persona', laAtiende: true }, porQue: 'Es su historia: la ve entera.' },
  { id: 'hija', nombre: 'Su hija', quien: { rol: 'cuidador', laAtiende: false, permiso: HIJA.permiso }, porQue: `${PERSONA.nombre} le dio permiso a ${HIJA.nombre} para ver sus operaciones y lo que toma, hasta el ${cuando(HIJA.permiso.vence)}. Lo puede retirar cuando quiera.` },
  { id: 'direccion', nombre: 'La dirección', quien: { rol: 'direccion', laAtiende: false }, porQue: 'Necesita saber cómo trabaja la clínica, no qué le pasa a cada persona. Recibe cuentas redondeadas de un mes cerrado.' },
];
