/**
 * Lo que no deja guardar, dicho con su lugar. Los códigos son los del dominio, los de la API y los topes del contrato; las palabras son
 * las del editor anterior (`editor.tsx`, donde están adentro de la pantalla), sin nombrar lo que esta mesa no usa.
 */
import {
  lugarDelProblemaDeEntrenamiento,
  PROBLEMA_DEL_EDITOR_DE_ENTRENAMIENTO as N,
  PROBLEMA_DE_AGENDA,
  PROBLEMA_DE_BLOQUES,
  ubicacionDelProblemaDeEntrenamiento,
} from '@be/domain';
import { TEXTO_DE_LOS_TOPES } from '../../../pro/advisees/topes-del-plan';
import type { Bloques } from './borrador';
import type { Lugar } from './historia';

const TEXTOS: Readonly<Record<string, string>> = {
  BLOCK_REQUIRED: 'no tiene ninguna fase',
  SESSION_REQUIRED: 'no tiene sesiones',
  PRESCRIPTION_REQUIRED: 'no tiene ejercicios',
  PHASES_EXCEED_PLAN_WEEKS: 'las fases suman más semanas que el plan',
  ...PROBLEMA_DE_BLOQUES,
  SESSIONS_AND_MICROCYCLES_IN_BLOCK: 'las sesiones van adentro de cada semana',
  DUPLICATE_NODE_ID: 'hay un elemento repetido',
  WARM_UP_AFTER_WORKING_SET: 'las aproximaciones van antes de las series',
  INTENSITY_CRITERION_UNKNOWN: 'el esfuerzo va en RIR o en % del 1RM',
  INTENSITY_CRITERIA_COMBINED: 'va en RIR o en % del 1RM, no en los dos',
  PERCEIVED_EXERTION_AS_CRITERION: 'el esfuerzo percibido se registra al entrenar: no se indica',
  INTENSITY_TARGET_OUT_OF_RANGE: 'el esfuerzo está fuera de lo posible',
  SET_RIR_WITHOUT_RIR_CRITERION: 'un RIR por serie necesita que el ejercicio vaya en RIR',
  SET_RIR_OUT_OF_RANGE: 'el RIR de una serie va de 0 a 10',
  EXERCISE_REFERENCE_INVALID: 'el ejercicio no está en el catálogo',
  EXERCISE_NOT_AVAILABLE: 'el ejercicio ya no está disponible',
  OBJECTIVE_NOT_EFFECTIVE: 'usa un objetivo que ya no es el vigente',
  INVALID_TYPE: 'falta un número o no se entiende lo escrito',
  INVALID_UNION: 'falta un número o no se entiende lo escrito',
  TOO_SMALL: 'falta un dato, o el número es muy chico',
  TOO_BIG: 'el número es muy grande, o hay más elementos de los que admite un plan',
  NOT_MULTIPLE_OF: 'el número no es entero',
  [N.faltaElNombre]: 'falta el nombre',
  [N.faltaElObjetivo]: 'falta el esfuerzo, o no se entiende lo escrito',
  [N.repeticionesIlegibles]: 'las repeticiones van en un número o un rango, como 8-12',
  [N.cargaIlegible]: 'la carga no se entiende',
  [N.rirIlegible]: 'el RIR no se entiende',
  [N.descansoIlegible]: 'el descanso va como 02:30, o en segundos',
  [N.parametroIncompleto]: 'a un dato propio le falta el nombre o el valor',
  ...PROBLEMA_DE_AGENDA,
  ...TEXTO_DE_LOS_TOPES,
};

export interface ProblemaDicho {
  readonly clave: string;
  /** «Base → Pierna → Ejercicio 2: el descanso va como 02:30, o en segundos». */
  readonly texto: string;
  /** A dónde ir a corregirlo. `null`: es del plan entero. */
  readonly lugar: Lugar | null;
}

export const queDicen = (problemas: readonly { readonly code: string; readonly path: string }[], bloques: Bloques): readonly ProblemaDicho[] =>
  problemas.map((p, n) => {
    const l = lugarDelProblemaDeEntrenamiento(p.path);
    const donde = ubicacionDelProblemaDeEntrenamiento(p.path, bloques);
    return {
      clave: `${p.code}|${p.path}|${n}`,
      texto: `${donde}: ${TEXTOS[p.code] ?? 'hay un dato que BE no puede guardar'}.`,
      lugar: l.bloque === null ? null : { fase: l.bloque, micro: l.microciclo, sesion: l.sesion ?? 0 },
    };
  });
