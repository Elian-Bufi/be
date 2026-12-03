import { CodigoDeError, PLANTILLAS_DE_BE, referenciaDelEjercicioDeBe, type ContenidoGuardadoDePlantillaDeBe, type EjercicioResuelto, type EstadoDePlantillaDeBe, type PlantillaDeBe } from '@be/domain';
import type { Prisma } from '@prisma/client';
import { ErrorDeApi, errores } from '../http/errores';

type Cliente = Prisma.TransactionClient;

/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-01 a ET3-06) y DL-212 · las piezas de las Plantillas de BE que comparten el
 * profesional (API-TPB-01 y 02) y Administración (API-TPB-03 a 06):
 * - **las plantillas** (DL-212): viven en la base, en `plantilla_de_be` y `version_de_plantilla_de_be` (las cuatro de la
 *   semilla, sembradas por la migración 20261203120000; las demás, de Administración). La vigente de cada clave es la versión
 *   de número más alto;
 * - **el catálogo de este entorno:** cada ejercicio de la plantilla, por su número de wger (su ítem externo, DL-141 D-1: el
 *   del catálogo base o el que importó un profesional antes) o por su identidad (DL-212: uno del catálogo de todos, también
 *   uno que cargó Administración), a la versión vigente (la terminal de su cadena) si está disponible;
 * - **el estado:** la última decisión de Administración por clave; sin ninguna, se ofrece (ET3-D01).
 */

/** Una versión de una plantilla, como la guarda la base. */
export interface VersionLeida {
  readonly numero: number;
  readonly nombre: string;
  readonly momento: Date;
  /** `null`: la sembró BE. */
  readonly administradorId: string | null;
}

/** Una plantilla con su versión vigente (ya en la forma del dominio) y sus versiones, de la más nueva a la más vieja. */
export interface PlantillaLeida {
  readonly plantilla: PlantillaDeBe;
  readonly versiones: readonly VersionLeida[];
  readonly creada: Date;
}

/** El orden de la lista: las de la semilla en su orden de siempre, y después las nuevas por fecha de alta. */
const ORDEN_DE_LA_SEMILLA = new Map(PLANTILLAS_DE_BE.map((p, i) => [p.clave, i]));

/** Las plantillas de la base (todas, o las de esas claves), con su versión vigente y su historia. */
export async function plantillasDeBeLeidas(cliente: Cliente, claves?: readonly string[]): Promise<PlantillaLeida[]> {
  const donde = claves ? { clave: { in: [...claves] } } : {};
  // En serie: dentro de una transacción, las consultas van por la misma conexión.
  const plantillas = await cliente.plantillaDeBeGuardada.findMany({ where: donde, select: { clave: true, momentoDeRegistro: true } });
  const versiones = await cliente.versionDePlantillaDeBe.findMany({
    where: donde,
    orderBy: [{ clave: 'asc' }, { numero: 'desc' }],
    select: { clave: true, numero: true, nombre: true, contenido: true, administradorId: true, momentoDeRegistro: true },
  });
  const leidas: PlantillaLeida[] = [];
  for (const p of plantillas) {
    const deLaClave = versiones.filter((v) => v.clave === p.clave);
    const vigente = deLaClave[0];
    if (!vigente) continue;
    const contenido = vigente.contenido as unknown as ContenidoGuardadoDePlantillaDeBe;
    leidas.push({
      plantilla: { ...contenido, clave: p.clave, version: vigente.numero, nombre: vigente.nombre },
      versiones: deLaClave.map((v) => ({ numero: v.numero, nombre: v.nombre, momento: v.momentoDeRegistro, administradorId: v.administradorId })),
      creada: p.momentoDeRegistro,
    });
  }
  return leidas.sort(
    (a, b) =>
      (ORDEN_DE_LA_SEMILLA.get(a.plantilla.clave) ?? Infinity) - (ORDEN_DE_LA_SEMILLA.get(b.plantilla.clave) ?? Infinity) ||
      a.creada.getTime() - b.creada.getTime() ||
      a.plantilla.clave.localeCompare(b.plantilla.clave),
  );
}

/** Las versiones vigentes de cada clave (las que se ofrecen y administran), en el orden de la lista. */
export async function plantillasDeBeVigentes(cliente: Cliente): Promise<PlantillaDeBe[]> {
  return (await plantillasDeBeLeidas(cliente)).map((l) => l.plantilla);
}

/**
 * El catálogo de este entorno para esas plantillas: cada referencia (número de wger o identidad) al ejercicio de todos que
 * representa y a su versión vigente, si está disponible. Lo que no está, o está dado de baja, no vuelve (no entra al
 * aplicarla, y la pantalla lo dice).
 */
export async function catalogoDeLasPlantillasDeBe(cliente: Cliente, plantillas: readonly PlantillaDeBe[]): Promise<Map<string, EjercicioResuelto>> {
  const ejercicios = plantillas.flatMap((p) => p.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios)));
  const wger = [...new Set(ejercicios.flatMap((e) => (e.exerciseId || !e.wger ? [] : [e.wger])))];
  const ids = [...new Set(ejercicios.flatMap((e) => (e.exerciseId ? [e.exerciseId.toLowerCase()] : [])))].filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (wger.length === 0 && ids.length === 0) return new Map();
  const items = wger.length ? await cliente.itemExternoDeCatalogo.findMany({ where: { proveedor: 'WGER', idExterno: { in: wger }, ejercicioId: { not: null } }, select: { idExterno: true, ejercicioId: true } }) : [];
  const porEjercicio = new Map<string, string[]>();
  for (const i of items) porEjercicio.set(i.ejercicioId!, [...(porEjercicio.get(i.ejercicioId!) ?? []), i.idExterno]);
  for (const id of ids) porEjercicio.set(id, [...(porEjercicio.get(id) ?? []), id]);
  // La versión vigente es la terminal de la cadena (no la de momento más nuevo); del catálogo de todos (nunca la carga a
  // mano de un profesional) y disponible.
  const vigentes = await cliente.versionDeEjercicio.findMany({
    where: { ejercicioId: { in: [...porEjercicio.keys()] }, sucesora: { is: null }, disponibilidad: 'DISPONIBLE', ejercicio: { procedencia: { not: 'PROFESSIONAL_MANUAL' } } },
    select: { id: true, ejercicioId: true, nombre: true },
  });
  const m = new Map<string, EjercicioResuelto>();
  for (const v of vigentes) for (const ref of porEjercicio.get(v.ejercicioId) ?? []) m.set(ref, { exerciseId: v.ejercicioId, exerciseVersionId: v.id, nombre: v.nombre });
  return m;
}

/** Las referencias de la plantilla que no están disponibles en el catálogo de este entorno, con su lugar. */
export function ejerciciosQueNoEstan(p: PlantillaDeBe, catalogo: ReadonlyMap<string, EjercicioResuelto>): { fase: number; sesion: number; ejercicio: number }[] {
  return p.fases.flatMap((f, i) => f.sesiones.flatMap((s, j) => s.ejercicios.flatMap((e, k) => (catalogo.has(referenciaDelEjercicioDeBe(e)) ? [] : [{ fase: i, sesion: j, ejercicio: k }]))));
}

export interface DecisionLeida {
  readonly estado: EstadoDePlantillaDeBe;
  readonly motivo: string | null;
  readonly momento: Date;
  readonly administradorId: string;
}

/** Las decisiones de Administración por clave, de la más nueva a la más vieja. */
export async function decisionesSobreLasPlantillasDeBe(cliente: Cliente): Promise<Map<string, DecisionLeida[]>> {
  const filas = await cliente.decisionSobrePlantillaDeBe.findMany({ orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }] });
  const m = new Map<string, DecisionLeida[]>();
  for (const f of filas) {
    const lista = m.get(f.clave) ?? [];
    lista.push({ estado: f.estado === 'RETIRADA' ? 'WITHDRAWN' : 'PUBLISHED', motivo: f.motivo, momento: f.momentoDeRegistro, administradorId: f.administradorId });
    m.set(f.clave, lista);
  }
  return m;
}

/** El estado vigente de una clave: la última decisión, o publicada si no hay ninguna. */
export const estadoVigente = (decisiones: ReadonlyMap<string, readonly DecisionLeida[]>, clave: string): EstadoDePlantillaDeBe => decisiones.get(clave)?.[0]?.estado ?? 'PUBLISHED';

/**
 * La plantilla que se pide aplicar (API-TPB-02): la de esa clave y versión. Una clave que no existe es el 404 de lo
 * inexistente; otra versión que la vigente, 409 (la pantalla vuelve a leer); una retirada, 422 TEMPLATE_ARCHIVED.
 */
export async function plantillaDeBeParaAplicar(cliente: Cliente, clave: string, version: number): Promise<PlantillaDeBe> {
  const [leida] = /^BE-[A-Z0-9-]{2,60}$/.test(clave) ? await plantillasDeBeLeidas(cliente, [clave]) : [];
  if (!leida) throw errores.recursoNoEncontrado();
  const vigente = leida.plantilla;
  if (vigente.version !== version) {
    throw new ErrorDeApi(409, CodigoDeError.RESOURCE_CONFLICT, 'Esa plantilla de BE cambió desde que la viste. Volvé a mirarla.', { currentVersion: vigente.version }, 'BE_TEMPLATE_VERSION_CHANGED');
  }
  if (estadoVigente(await decisionesSobreLasPlantillasDeBe(cliente), clave) === 'WITHDRAWN') {
    throw new ErrorDeApi(422, CodigoDeError.TEMPLATE_ARCHIVED, 'Administración retiró esa plantilla de BE: ya no se aplica.');
  }
  return vigente;
}
