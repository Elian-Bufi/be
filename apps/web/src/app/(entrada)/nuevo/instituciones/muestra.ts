/**
 * El Gimnasio Norte: un lugar inventado, con nombres y números inventados, para mostrar cómo se usaría BE en una institución.
 * Los ejercicios y lo que pide cada uno son los del catálogo de BE; las fotos, ilustraciones hechas para BE.
 */
import { seHacen, type EjercicioDeMuestra, type Maquina, type PersonaDeMuestra, type Profesional, type TramoDeMuestra } from './cuentas';
import datos from './muestra.json';

export const EJERCICIOS = datos.ejercicios as readonly EjercicioDeMuestra[];
export const PERSONAS = datos.personas as readonly PersonaDeMuestra[];
export const HISTORIA = datos.historia as readonly TramoDeMuestra[];

export const EQUIPO: readonly Profesional[] = [
  { id: 'tv', nombre: 'Tomás Vidal', area: 'E', parte: 60, cara: 'tomas' },
  { id: 'ms', nombre: 'Micaela Sosa', area: 'E', parte: 60, cara: 'micaela' },
  { id: 'pr', nombre: 'Paula Rey', area: 'N', parte: 70, cara: 'paula' },
  { id: 'ak', nombre: 'Andrés Ríos', area: 'E', parte: 55, cara: 'andres' },
  { id: 'bl', nombre: 'Bruno Ledesma', area: 'E', parte: 60, cara: 'bruno' },
  { id: 'lp', nombre: 'Lucía Peralta', area: 'N', parte: 70, seSuma: true, cara: 'lucia' },
];

/** Quien termina, y con quién sigue cada una de sus personas. La suya: sigue por su cuenta. `null`: todavía no eligió. */
export const SE_VA = 'bl';
export const ELIGEN: readonly (string | null)[] = ['tv', 'ms', 'bl', 'tv', 'ms', 'ak', 'tv', null];

export const PRECIO = { N: 42000, E: 36000, NE: 68000 } as const;

export const MAQUINAS: readonly Maquina[] = [
  { id: 'rack', nombre: 'Rack con barra', grupo: 'Peso libre', da: ['rack', 'barra', 'dominadas'] },
  { id: 'press-banca', nombre: 'Press de banca', grupo: 'Peso libre', da: ['pressb'] },
  { id: 'banco-reg', nombre: 'Banco regulable', grupo: 'Peso libre', da: ['banco', 'bancoi'] },
  { id: 'mancuernero', nombre: 'Mancuernero', grupo: 'Peso libre', da: ['mancuernas'] },
  { id: 'barras', nombre: 'Barra Z, hexagonal y landmine', grupo: 'Peso libre', da: ['barraZ', 'hexagonal', 'landmine', 'barra'] },
  { id: 'kettlebells', nombre: 'Kettlebells', grupo: 'Peso libre', da: ['kettlebell'] },
  { id: 'poleas', nombre: 'Torre de poleas', grupo: 'Poleas', da: ['poleaR', 'poleaD', 'poleaA', 'poleaB', 'dominadas'] },
  { id: 'jalon', nombre: 'Polea alta', grupo: 'Poleas', da: ['jalon', 'poleaA'] },
  { id: 'remo-bajo', nombre: 'Polea baja para remo', grupo: 'Poleas', da: ['remoB', 'poleaB'] },
  { id: 'prensa', nombre: 'Prensa a 45 grados', grupo: 'Piernas', da: ['prensa'] },
  { id: 'hack', nombre: 'Sentadilla hack', grupo: 'Piernas', da: ['hack'] },
  { id: 'cuadriceps', nombre: 'Extensión de cuádriceps', grupo: 'Piernas', da: ['ext'] },
  { id: 'femoral-sentado', nombre: 'Curl femoral sentado', grupo: 'Piernas', da: ['femS'] },
  { id: 'hip', nombre: 'Hip thrust en máquina', grupo: 'Piernas', da: ['hip'] },
  { id: 'smith', nombre: 'Smith', grupo: 'Torso', da: ['smith'] },
  { id: 'contractora', nombre: 'Contractora', grupo: 'Torso', da: ['contractora'] },
  { id: 'torre', nombre: 'Torre de dominadas y paralelas', grupo: 'Torso', da: ['dominadas', 'paralelas'] },
  { id: 'cinta', nombre: 'Cinta', grupo: 'Cardio', da: ['cinta'] },
  { id: 'remo-erg', nombre: 'Remo ergómetro', grupo: 'Cardio', da: ['remoerg'] },
  { id: 'cajon', nombre: 'Cajón', grupo: 'Funcional', da: ['cajon'] },
  { id: 'balones', nombre: 'Balones y bolsas de arena', grupo: 'Funcional', da: ['balon', 'bolsa'] },
  { id: 'trineo', nombre: 'Pista de trineo', grupo: 'Funcional', da: ['trineo'] },
];
export const GRUPOS = [...new Set(MAQUINAS.map((m) => m.grupo))];
export const ZONAS = ['Piernas', 'Espalda', 'Pecho', 'Hombros', 'Brazos', 'Abdomen', 'Cardio y más'] as const;
/** Lo que hay en cualquier piso, sin marcarlo. */
export const PISO: readonly string[] = ['piso', 'colchoneta', 'banda', 'rueda', 'pelota', 'soga', 'grip'];
export const TIENE_DE_ENTRADA: readonly string[] = [
  'rack', 'press-banca', 'banco-reg', 'mancuernero', 'barras', 'poleas', 'jalon', 'prensa', 'cuadriceps', 'femoral-sentado', 'contractora', 'cinta', 'cajon',
];

interface EnLaSesion {
  readonly nombre: string;
  readonly foto: string;
}
export const SESION: readonly EnLaSesion[] = [
  { nombre: 'Prensa de piernas', foto: 'bb0634ac' },
  { nombre: 'Press de banca plano con barra', foto: 'b5a3ddca' },
  { nombre: 'Jalón al pecho', foto: '53773f98' },
  { nombre: 'Curl femoral sentado', foto: '8bea1fdd' },
  { nombre: 'Remo sentado en polea baja', foto: '9bdd27cf' },
];

export type ClaveDeSede = 'belgrano' | 'nunez' | 'olivos';
export interface Sede {
  readonly id: ClaveDeSede;
  readonly nombre: string;
  readonly ejercicios: number;
  readonly personas: number;
  readonly pagaron: number;
  /** Con cuántas se paga sola. */
  readonly alcanza: number;
  readonly deja: number;
  /** Por lo que se cambia cada ejercicio de la sesión; `null`: se hace igual. */
  readonly cambia: readonly (EnLaSesion | null)[];
}
const REMO = { nombre: 'Remo con mancuerna a un brazo', foto: '7b65324d' };
const PESO_MUERTO = { nombre: 'Peso muerto rumano con mancuernas', foto: '3f625674' };
export const SEDES: readonly Sede[] = [
  // Belgrano es el gimnasio del resto de la página: sus números salen de ahí.
  { id: 'belgrano', nombre: 'Belgrano', ejercicios: seHacen(EJERCICIOS, MAQUINAS, PISO, new Set(TIENE_DE_ENTRADA)).size, personas: PERSONAS.length, pagaron: PERSONAS.filter((p) => p.pago).length, alcanza: 25, deja: 194630, cambia: [null, null, null, null, REMO] },
  { id: 'nunez', nombre: 'Núñez', ejercicios: 196, personas: 31, pagaron: 28, alcanza: 28, deja: 9700, cambia: [null, null, null, PESO_MUERTO, null] },
  {
    id: 'olivos',
    nombre: 'Olivos',
    ejercicios: 168,
    personas: 23,
    pagaron: 19,
    alcanza: 21,
    deja: -13240,
    cambia: [{ nombre: 'Sentadilla goblet con mancuerna', foto: 'e675532c' }, null, { nombre: 'Dominadas asistidas con banda elástica', foto: '9c2ac709' }, PESO_MUERTO, REMO],
  },
];

export const MESES = ['agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;
export const ULTIMO_MES = MESES.length - 1;

export const fotoDe = (clave: string) => `/instituciones/${clave}.webp`;
/** Los retratos son ilustraciones hechas para BE: no son de nadie. */
export const caraDe = (cara: string) => `/instituciones/equipo/${cara}.webp`;
