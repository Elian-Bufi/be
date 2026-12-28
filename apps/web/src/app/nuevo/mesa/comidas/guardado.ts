/**
 * Un guardado del borrador, de punta a punta y sin React: lo que se manda, y qué quiere decir cada respuesta. Son las mismas reglas
 * del editor anterior (`editor.tsx`, `guardar`), con sus módulos:
 * - **La versión que se tenía viaja siempre** (`expectedVersion`): si en BE hay otra, contesta 409 y no pisa nada.
 * - **Un 409 no siempre es otra pestaña.** Si antes un guardado de acá se quedó sin respuesta, puede ser ese, que sí llegó. Se relee
 *   y se compara con lo que se mandó (`es-lo-que-mande.ts`): si es, se sigue desde ahí y se manda lo que se escribió después.
 * - **Sin respuesta no se sabe nada:** ni «guardado» ni «conflicto». Queda anotado lo que se mandó, y se reintenta.
 * - **El objetivo vigente** va si el borrador cita uno anterior, igual que antes. Si no, no va.
 */
import { detalleDelFallo, falloDeGuardado, type DetalleDelFallo, type EditarBorradorRequest, type Resultado, type VersionDePlan } from '@be/domain';
import { conLosIdentificadoresNuevos, cualMande, huellaDelGuardado, type CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import { conLaPorcionArmada } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import { aEntrada, cuerpoGuardado, type Problema } from './borrador';
import type { Estructura } from './estructura';

/** Lo que hay que mandar. */
export interface ParaGuardar {
  readonly base: VersionDePlan;
  readonly estructura: Estructura;
  /** `''` o `null`: sin fecha. */
  readonly proximaRevision: string | null;
  /** El objetivo que rige hoy; `null` si todavía no se leyó. */
  readonly objetivoVigente: string | null;
}

/** El borrador salió de un objetivo que ya no rige: así no se activa, hasta que se guarda citando el de hoy. */
export const citaOtroObjetivo = (base: Pick<VersionDePlan, 'objectiveVersionId'>, vigente: string | null): boolean => !!vigente && vigente !== base.objectiveVersionId;

/** El pedido, igual al del editor anterior. */
export function pedidoDeGuardado({ base, estructura, proximaRevision, objetivoVigente }: ParaGuardar): EditarBorradorRequest {
  return {
    expectedVersion: base.version,
    changes: { dayTypes: estructura },
    nextReviewAt: proximaRevision || null,
    ...(objetivoVigente && citaOtroObjetivo(base, objetivoVigente) ? { objectiveVersionId: objetivoVigente } : {}),
  };
}

const cuerpoDe = (p: ParaGuardar): CuerpoDelGuardado => {
  const pedido = pedidoDeGuardado(p);
  return { estructura: p.estructura, proximaRevision: pedido.nextReviewAt ?? null, objetivo: pedido.objectiveVersionId ?? p.base.objectiveVersionId };
};

export type Desenlace =
  | { readonly tipo: 'guardado' }
  /** En BE hay otra versión, que no es de acá. `alla`: cómo quedó, si se pudo leer. */
  | { readonly tipo: 'cambio-en-otro-lado'; readonly alla: VersionDePlan | null }
  /** El borrador ya no está: se descartó o se reemplazó. */
  | { readonly tipo: 'ya-no-esta' }
  /** Ya no es un borrador: se activó. */
  | { readonly tipo: 'ya-se-activo' }
  | { readonly tipo: 'fallo'; readonly detalle: DetalleDelFallo; readonly problemas: readonly Problema[] }
  /** Se cerró la sesión, o dejó de poder ver a esta persona. */
  | { readonly tipo: 'salir' };

export interface Operaciones {
  readonly guardar: (pedido: EditarBorradorRequest) => Promise<Resultado<{ readonly data: VersionDePlan }>>;
  readonly releer: () => Promise<Resultado<{ readonly data: VersionDePlan }>>;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** «21:43». */
  readonly hora: () => string;
}

/** Algo que BE confirmó: lo que se mandó y la versión que dejó, con los identificadores de lo nuevo. */
export interface Acuse {
  readonly mandada: Estructura;
  readonly version: VersionDePlan;
}
export interface ComoTermino {
  readonly desenlace: Desenlace;
  /** En orden. Puede haber uno aunque el desenlace no sea «guardado»: el de antes había llegado y el de ahora, no se sabe. */
  readonly acuses: readonly Acuse[];
  /** Lo que se mandó y nunca tuvo respuesta, para el próximo 409. */
  readonly sinRespuesta: readonly CuerpoDelGuardado[];
}

const es = (r: Resultado<unknown>, codigo: string): boolean => !r.ok && r.tipo === 'API' && r.codigo === codigo;

export async function guardarElBorrador(lo: ParaGuardar, antesSinRespuesta: readonly CuerpoDelGuardado[], hacer: Operaciones, esReenvio = false): Promise<ComoTermino> {
  const cuerpo = cuerpoDe(lo);
  const r = await hacer.guardar(pedidoDeGuardado(lo));
  const termina = (desenlace: Desenlace, sinRespuesta = antesSinRespuesta): ComoTermino => ({ desenlace, acuses: [], sinRespuesta });
  const quedo = (version: VersionDePlan): ComoTermino => ({ desenlace: { tipo: 'guardado' }, acuses: [{ mandada: lo.estructura, version }], sinRespuesta: [] });
  if (hacer.sesionPerdida(r)) return termina({ tipo: 'salir' });
  if (r.ok) return quedo(r.datos.data);
  if (es(r, 'RESOURCE_NOT_FOUND')) return termina({ tipo: 'ya-no-esta' });
  if (es(r, 'PLAN_NOT_EDITABLE')) return termina({ tipo: 'ya-se-activo' });
  if (es(r, 'VERSION_CONFLICT')) {
    const actual = await hacer.releer();
    if (hacer.sesionPerdida(actual)) return termina({ tipo: 'salir' });
    if (!actual.ok) {
      if (es(actual, 'RESOURCE_NOT_FOUND')) return termina({ tipo: 'ya-no-esta' });
      // Con algo mandado sin respuesta, puede ser eso mismo: no se afirma que cambió en otro lado.
      if (antesSinRespuesta.length > 0) return termina({ tipo: 'fallo', detalle: { ...detalleDelFallo(actual, hacer.hora()), motivo: 'SIN_RESPUESTA' }, problemas: [] });
      return termina({ tipo: 'cambio-en-otro-lado', alla: null });
    }
    const guardada = actual.datos.data;
    if (guardada.state === 'ACTIVATED') return termina({ tipo: 'ya-se-activo' });
    const guardado = cuerpoGuardado(guardada);
    // Una receta que viajó sin sus alimentos vuelve con la porción que armó BE: se compara con ella.
    const comparable = (m: CuerpoDelGuardado): CuerpoDelGuardado => ({ ...m, estructura: conLaPorcionArmada(m.estructura as Estructura, guardado.estructura as Estructura) });
    // Lo que hay allá es lo mismo que se quería guardar, lo haya mandado quien lo haya mandado: no hay nada que elegir.
    if (huellaDelGuardado(comparable(cuerpo)) === huellaDelGuardado(guardado)) return quedo(guardada);
    const cual = esReenvio ? -1 : cualMande(guardado, antesSinRespuesta.map(comparable));
    if (cual < 0) return termina({ tipo: 'cambio-en-otro-lado', alla: guardada });
    const elDeAntes: Acuse = { mandada: antesSinRespuesta[cual]!.estructura as Estructura, version: guardada };
    const fin = await guardarElBorrador({ ...lo, base: guardada, estructura: conSusIdentificadores(lo.estructura, [elDeAntes]) }, [], hacer, true);
    return { ...fin, acuses: [elDeAntes, ...fin.acuses] };
  }
  const detalle = detalleDelFallo(r, hacer.hora());
  return termina({ tipo: 'fallo', detalle, problemas: r.tipo === 'API' ? r.issues : [] }, falloDeGuardado(r) === 'SIN_RESPUESTA' ? [...antesSinRespuesta, cuerpo] : antesSinRespuesta);
}

/**
 * Lo que hay en pantalla, con los identificadores que puso BE. Sin ellos, el guardado siguiente crearía de nuevo lo que ya se creó.
 * Sirve también para lo que recuerda deshacer.
 */
export const conSusIdentificadores = (e: Estructura, acuses: readonly Acuse[]): Estructura => acuses.reduce((x, a) => conLosIdentificadoresNuevos(x, a.mandada, aEntrada(a.version)), e);

/** Si se mandó algo que todavía no tenía identificador: recién ahí la respuesta trae alguno nuevo. */
export const llevaNuevos = (e: Estructura): boolean => e.some((d) => !d.dayTypeId || d.meals.some((m) => !m.mealId || m.options.some((o) => !o.optionId || o.items.some((it) => !it.itemId))));
