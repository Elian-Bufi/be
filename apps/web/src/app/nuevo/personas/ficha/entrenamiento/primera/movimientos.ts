/**
 * Los movimientos de la primera sesión: cinco, uno por patrón, con lo que hay que mirar en cada uno. Sin React
 * (`test/nuevo-primera-sesion.test.mjs`). Los ejercicios se buscan por su nombre en el catálogo de BE: el que no está, no se ofrece.
 */
import { esConBarra, implementoDelEjercicio, type EjercicioEncontrado } from '@be/domain';

export type Patron = 'rodilla' | 'cadera' | 'empuje' | 'traccion' | 'tronco' | 'otro';
export const PATRONES: readonly (readonly [Exclude<Patron, 'otro'>, string])[] = [
  ['rodilla', 'Rodilla'],
  ['cadera', 'Cadera'],
  ['empuje', 'Empuje'],
  ['traccion', 'Tracción'],
  ['tronco', 'Tronco'],
];
export const NOMBRE_DEL_PATRON: Readonly<Record<Patron, string>> = { ...(Object.fromEntries(PATRONES) as Record<Exclude<Patron, 'otro'>, string>), otro: 'Otro' };

/** `empieza`: nunca entrenó o hace poco. `entrena`: ya sabe cuántas le quedan. Cambia si se estima y cuánto se sube. */
export type Camino = 'empieza' | 'entrena';
export type Equipo = 'gimnasio' | 'mancuernas' | 'nada';
export const NOMBRE_DEL_EQUIPO: Readonly<Record<Equipo, string>> = { gimnasio: 'Gimnasio completo', mancuernas: 'Mancuernas', nada: 'Sin equipo' };

/** Por patrón, del más simple al más exigente: el ejercicio, para quién y lo que pide. */
const HAY: Readonly<Record<Exclude<Patron, 'otro'>, readonly (readonly [string, Camino, Equipo])[]>> = {
  rodilla: [
    ['Sentadilla goblet con mancuerna', 'empieza', 'mancuernas'],
    ['Prensa de piernas', 'empieza', 'gimnasio'],
    ['Sentadilla al cajón', 'empieza', 'nada'],
    ['Sentadilla trasera con barra', 'entrena', 'gimnasio'],
    ['Sentadilla frontal con barra', 'entrena', 'gimnasio'],
    ['Sentadilla búlgara con mancuernas', 'entrena', 'mancuernas'],
    ['Sentadilla con peso corporal', 'empieza', 'nada'],
  ],
  cadera: [
    ['Peso muerto rumano con mancuernas', 'empieza', 'mancuernas'],
    ['Hip thrust con barra', 'empieza', 'gimnasio'],
    ['Puente de glúteos', 'empieza', 'nada'],
    ['Peso muerto convencional', 'entrena', 'gimnasio'],
    ['Peso muerto rumano con barra', 'entrena', 'gimnasio'],
  ],
  empuje: [
    ['Press de banca con mancuernas', 'empieza', 'mancuernas'],
    ['Press de pecho en máquina', 'empieza', 'gimnasio'],
    ['Flexiones inclinadas', 'empieza', 'nada'],
    ['Press de banca plano con barra', 'entrena', 'gimnasio'],
    ['Press de hombros con barra', 'entrena', 'gimnasio'],
    ['Flexiones de brazos', 'entrena', 'nada'],
  ],
  traccion: [
    ['Remo sentado en polea baja', 'empieza', 'gimnasio'],
    ['Jalón al pecho', 'empieza', 'gimnasio'],
    ['Remo con mancuerna a un brazo', 'empieza', 'mancuernas'],
    ['Remo inclinado con barra, agarre prono', 'entrena', 'gimnasio'],
    ['Dominadas con agarre prono', 'entrena', 'gimnasio'],
    ['Remo invertido', 'empieza', 'nada'],
  ],
  tronco: [
    ['Plancha sobre antebrazos', 'empieza', 'nada'],
    ['Bicho muerto', 'empieza', 'nada'],
    ['Press Pallof', 'empieza', 'gimnasio'],
    ['Plancha lateral', 'entrena', 'nada'],
  ],
};

/** Los que se ofrecen para sumar, además de los de cada patrón. */
export const DE_MAS: readonly string[] = ['Press de hombros con mancuernas', 'Zancadas con mancuernas', 'Curl femoral sentado', 'Elevaciones laterales con mancuernas', 'Jalón al pecho', 'Hip thrust con barra', 'Plancha lateral'];

/** Un ejercicio, con lo que hace falta para la cuenta. */
export interface Ejercicio {
  readonly exerciseId: string;
  readonly nombre: string;
  readonly patron: Patron;
  /** Con qué se mide: kilos, segundos (planchas) o solo repeticiones (con su propio peso). */
  readonly mide: 'kg' | 'seg' | 'reps';
  readonly implemento: 'BARRA' | 'MANCUERNA' | 'MAQUINA' | 'OTRO';
}

const DE_LA_CLASIFICACION: Readonly<Record<string, Patron>> = { SQUAT: 'rodilla', LUNGE: 'rodilla', HINGE: 'cadera', PUSH: 'empuje', PULL: 'traccion', CORE: 'tronco' };
const LLEVA_CARGA: ReadonlySet<string> = new Set(['BARBELL', 'EZ_BAR', 'DUMBBELL', 'KETTLEBELL', 'MACHINE', 'CABLE']);

export function delCatalogo(e: Pick<EjercicioEncontrado, 'exerciseId' | 'name' | 'classification'>): Ejercicio {
  const c = e.classification;
  const equipo: readonly string[] = c?.equipment ?? [];
  const implemento = esConBarra(equipo, e.name) ? 'BARRA' : equipo.includes('DUMBBELL') ? 'MANCUERNA' : equipo.includes('MACHINE') || equipo.includes('CABLE') ? 'MAQUINA' : implementoDelEjercicio(e.name);
  return {
    exerciseId: e.exerciseId,
    nombre: e.name,
    patron: DE_LA_CLASIFICACION[c?.movementPattern ?? ''] ?? 'otro',
    // El remo invertido se cuelga de una barra: figura con ella, pero lo que se mueve es su propio peso.
    mide: /plancha/i.test(e.name) ? 'seg' : /invertido/i.test(e.name) || (equipo.length > 0 && !equipo.some((q) => LLEVA_CARGA.has(q))) ? 'reps' : 'kg',
    implemento,
  };
}

const alcanza = (hay: Equipo, pide: Equipo): boolean => hay === 'gimnasio' || pide === 'nada' || pide === hay;

/** Los que se ofrecen de un patrón con ese equipo, en su orden: solo los que están en el catálogo. */
export function losQueVan(patron: Patron, equipo: Equipo, catalogo: ReadonlyMap<string, Ejercicio>): readonly { readonly ejercicio: Ejercicio; readonly para: Camino }[] {
  if (patron === 'otro') return [];
  return HAY[patron].flatMap(([nombre, para, pide]) => {
    const ejercicio = catalogo.get(nombre);
    return ejercicio && alcanza(equipo, pide) ? [{ ejercicio: { ...ejercicio, patron }, para }] : [];
  });
}
/** El que se propone: el que ya está en su plan; si no, el primero de su nivel. */
export function elPropuesto(patron: Patron, camino: Camino, equipo: Equipo, catalogo: ReadonlyMap<string, Ejercicio>, enSuPlan: ReadonlySet<string> = new Set()): Ejercicio | null {
  const van = losQueVan(patron, equipo, catalogo);
  return (van.find((v) => enSuPlan.has(v.ejercicio.exerciseId)) ?? van.find((v) => v.para === camino) ?? van[0])?.ejercicio ?? null;
}

const MIRAR: Readonly<Record<string, readonly string[]>> = {
  'Sentadilla goblet con mancuerna': ['Talones apoyados todo el recorrido', 'Rodillas hacia donde miran los pies', 'El pecho alto cuando llega abajo'],
  'Prensa de piernas': ['La cadera no se despega del respaldo', 'Rodillas alineadas con los pies', 'Frena la bajada'],
  'Sentadilla al cajón': ['Toca el cajón, no se deja caer', 'Talones apoyados', 'Sube sin impulso del torso'],
  'Sentadilla trasera con barra': ['La barra baja derecha, sobre el medio del pie', 'Rodillas hacia donde miran los pies', 'La espalda llega firme abajo'],
  'Sentadilla frontal con barra': ['Codos altos toda la serie', 'Talones apoyados', 'El torso no se cae adelante'],
  'Peso muerto rumano con mancuernas': ['La cadera va atrás, no las rodillas adelante', 'Espalda larga', 'Las mancuernas, cerca de las piernas'],
  'Hip thrust con barra': ['Termina con la cadera extendida, sin arquear', 'Canillas verticales arriba', 'Mentón guardado'],
  'Puente de glúteos': ['Sube desde la cadera', 'No arquea la zona baja', 'Pausa corta arriba'],
  'Peso muerto convencional': ['La espalda no cambia al despegar', 'La barra pegada a las piernas', 'Cadera y hombros suben juntos'],
  'Peso muerto rumano con barra': ['La cadera va atrás', 'La barra roza las piernas', 'Frena antes de redondear la espalda'],
  'Press de banca con mancuernas': ['Hombros quietos contra el banco', 'Codos a mitad de camino, no abiertos', 'Baja parejo de los dos lados'],
  'Press de pecho en máquina': ['Hombros atrás y abajo', 'Codos apenas por debajo del hombro', 'Vuelve lento'],
  'Press de banca plano con barra': ['Pies firmes y hombros quietos', 'Toca siempre en el mismo lugar', 'Las muñecas, sobre los codos'],
  'Press de hombros con barra': ['Costillas abajo, sin arquear', 'La barra sube derecha', 'Termina con los brazos extendidos'],
  'Remo sentado en polea baja': ['El torso no se balancea', 'Los codos van atrás', 'Hombros lejos de las orejas'],
  'Jalón al pecho': ['Baja hacia el pecho, no a la nuca', 'Codos hacia abajo', 'Controla la vuelta'],
  'Remo con mancuerna a un brazo': ['La espalda queda plana', 'El codo va hacia la cadera', 'No gira el torso para subir'],
  'Remo inclinado con barra, agarre prono': ['El torso no se levanta en cada repetición', 'La barra llega al abdomen', 'La espalda, firme'],
  'Plancha sobre antebrazos': ['Una línea de hombros a talones', 'La cintura no se hunde', 'Respira durante la serie'],
  'Bicho muerto': ['La espalda baja no se despega', 'Alterna lento', 'Suelta el aire al estirar'],
  'Press Pallof': ['El torso no gira', 'Los brazos se estiran del todo', 'Pies y cadera quietos'],
};
const MIRAR_DEL_PATRON: Readonly<Record<Patron, readonly string[]>> = {
  rodilla: ['Talones apoyados', 'Rodillas hacia donde miran los pies', 'Baja con control'],
  cadera: ['El movimiento sale de la cadera', 'La espalda no cambia', 'Frena la bajada'],
  empuje: ['Hombros quietos', 'Recorrido completo', 'Vuelve lento'],
  traccion: ['El torso no se balancea', 'Los codos van atrás', 'Hombros lejos de las orejas'],
  tronco: ['La cintura no se hunde', 'Respira durante la serie', 'Mantiene la línea'],
  otro: ['Recorrido completo', 'Baja con control', 'Sin impulso'],
};
/** En qué fijarse mientras lo hace. */
export const queMirar = (e: Pick<Ejercicio, 'nombre' | 'patron'>): readonly string[] => MIRAR[e.nombre] ?? MIRAR_DEL_PATRON[e.patron];

/** Cómo lo hizo: lo que se ve, sin puntaje. `corregir`: conviene que salga antes de subir la carga. */
export const LO_QUE_SE_VE: Readonly<Record<Patron, readonly { readonly dice: string; readonly corregir: boolean }[]>> = {
  rodilla: [{ dice: 'Bajó hasta paralelo', corregir: false }, { dice: 'Se le van las rodillas hacia adentro', corregir: true }, { dice: 'Levanta los talones', corregir: true }],
  cadera: [{ dice: 'Mueve desde la cadera', corregir: false }, { dice: 'Redondea la espalda', corregir: true }, { dice: 'Dobla de más las rodillas', corregir: true }],
  empuje: [{ dice: 'Recorrido completo', corregir: false }, { dice: 'Abre los codos', corregir: true }, { dice: 'Despega la espalda', corregir: true }],
  traccion: [{ dice: 'Lleva los codos atrás', corregir: false }, { dice: 'Se balancea', corregir: true }, { dice: 'Sube los hombros', corregir: true }],
  tronco: [{ dice: 'Mantiene la línea', corregir: false }, { dice: 'Hunde la cintura', corregir: true }, { dice: 'Aguanta el aire', corregir: true }],
  otro: [{ dice: 'Recorrido completo', corregir: false }, { dice: 'Pierde el control al bajar', corregir: true }, { dice: 'Se ayuda con impulso', corregir: true }],
};
