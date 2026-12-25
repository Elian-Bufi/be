import type { Alcance, Prisma } from '@prisma/client';
import { ALCANCES, CLAVE_DE_DOMINIO, fechaCivil, type SeguimientoDeUnaPersona, type SeguimientosResponse } from '@be/domain';
import type { PdpService } from '../autorizacion/pdp.service';
import type { ContextoDeSolicitud } from '../http/contexto';
import { despuesDelCursor, ORDEN_DE_LISTA, paginar, type ConsultaDeLista } from '../http/paginacion';
import { ZONA_POR_DEFECTO } from '../nutricion/zona';
import type { PrismaService } from '../prisma/prisma.service';
import type { ProcesoService } from '../proceso/proceso.service';
import { nombreDelPar, nombresDeAsesoradosPorPar } from '../vinculo/lectura';
import { actividadPorConjuntos, clavePar } from './hechos-de-actividad';
import { seguimientosAbiertosPorConjuntos } from './hechos-de-revision';

type Tx = Prisma.TransactionClient;

/**
 * API-CAR-02 — Cómo viene cada persona, de un vistazo (DL-252): el último registro, la revisión acordada que sigue en pie y
 * desde cuándo está el plan, por persona y área. Reglas de lectura:
 * - **La página es de personas,** de la vinculada más recientemente a la más antigua. El PDP decide y registra solo por las de
 *   la página: leer la lista entera decide una vez por cada una, y no hace falta un tope de personas.
 * - Un área con vínculo aceptado que el PDP deniega no aparece ni se explica: deja `partialView` en `true` (B10-08 §8.4).
 * - Los hechos se leen en una transacción y por conjuntos, con las mismas definiciones que la cartera y la cola. No hay una
 *   regla nueva: solo una fila por persona, tenga o no algo pendiente.
 */
const OPERACION = 'API-CAR-02';

interface ParPermitido {
  readonly asesoradoId: string;
  readonly alcance: Alcance;
  readonly relationshipId: string;
}

export async function leerSeguimientos(prisma: PrismaService, pdp: PdpService, procesos: ProcesoService, actorId: string, ctx: ContextoDeSolicitud, consulta: ConsultaDeLista<never>): Promise<SeguimientosResponse> {
  // 1. Las personas de la página: las que tienen algún alcance aceptado con este profesional (el vínculo es único por par).
  const vinculos = await prisma.vinculo.findMany({
    where: { profesionalId: actorId, alcances: { some: { estado: 'ACEPTADO' } }, ...despuesDelCursor(consulta.cursor) },
    select: { id: true, momentoDeRegistro: true, asesoradoId: true, alcances: { where: { estado: 'ACEPTADO' }, select: { alcance: true } } },
    orderBy: ORDEN_DE_LISTA,
    take: consulta.limit + 1,
  });
  const { pagina, page } = paginar(vinculos, consulta.limit);

  // 2. El PDP decide por persona y por alcance, y registra cada decisión (igual que API-CAR-01).
  let partialView = false;
  const permitidos: ParPermitido[] = [];
  for (const v of pagina) {
    const conVinculo = new Set(v.alcances.map((a) => a.alcance));
    const { porAlcance } = await pdp.decidirPorAlcance(OPERACION, actorId, v.asesoradoId, ctx);
    for (const alcance of ALCANCES) {
      const decision = conVinculo.has(alcance) ? porAlcance.find((d) => d.alcance === alcance)?.decision : undefined;
      if (!decision) continue;
      if (decision.permitida) permitidos.push({ asesoradoId: v.asesoradoId, alcance, relationshipId: decision.alcanceDeVinculoId });
      else partialView = true;
    }
  }

  // 3. Una foto: los hechos de la página en una transacción de lectura.
  const items = await prisma.$transaction((tx) => leerFilas(tx, procesos, actorId, permitidos));
  return { data: { today: fechaCivil(new Date().toISOString(), ZONA_POR_DEFECTO), timeZone: ZONA_POR_DEFECTO, partialView, items }, page };
}

async function leerFilas(tx: Tx, procesos: ProcesoService, profesionalId: string, permitidos: readonly ParPermitido[]): Promise<SeguimientoDeUnaPersona[]> {
  if (permitidos.length === 0) return [];
  const de = (alcance: Alcance): string[] => permitidos.filter((p) => p.alcance === alcance).map((p) => p.asesoradoId);
  const ids: Record<Alcance, string[]> = { NUTRICION: de('NUTRICION'), ENTRENAMIENTO: de('ENTRENAMIENTO'), ANTROPOMETRIA: de('ANTROPOMETRIA') };

  const nombres = await nombresDeAsesoradosPorPar(tx, permitidos.map((p) => ({ profesionalId, asesoradoId: p.asesoradoId })));
  const actividad = await actividadPorConjuntos(tx, profesionalId, ids);
  const abiertos = await seguimientosAbiertosPorConjuntos(tx, procesos, profesionalId, ids);

  // La versión vigente de cada plan, por su relación explícita (INV-06-110).
  const activadaEn = new Map<string, Date>();
  const planes = { select: { asesoradoId: true, versionEfectiva: { select: { momentoDeActivacion: true } } } } as const;
  const anotar = (alcance: Alcance, filas: readonly { asesoradoId: string; versionEfectiva: { momentoDeActivacion: Date | null } | null }[]): void => {
    for (const f of filas) if (f.versionEfectiva?.momentoDeActivacion) activadaEn.set(clavePar(f.asesoradoId, alcance), f.versionEfectiva.momentoDeActivacion);
  };
  if (ids.NUTRICION.length > 0) anotar('NUTRICION', await tx.planNutricional.findMany({ where: { profesionalId, asesoradoId: { in: ids.NUTRICION } }, ...planes }));
  if (ids.ENTRENAMIENTO.length > 0) anotar('ENTRENAMIENTO', await tx.planDeEntrenamiento.findMany({ where: { profesionalId, asesoradoId: { in: ids.ENTRENAMIENTO } }, ...planes }));

  return permitidos.map((p) => {
    const clave = clavePar(p.asesoradoId, p.alcance);
    const seguimiento = abiertos.get(clave);
    return {
      advisee: { identityId: p.asesoradoId, displayName: nombreDelPar(nombres, { profesionalId, asesoradoId: p.asesoradoId }) },
      relationshipId: p.relationshipId,
      domain: CLAVE_DE_DOMINIO[p.alcance],
      lastActivityAt: actividad.get(clave)?.lastActivityAt ?? null,
      // La acordada que sigue en pie: no la que resolvió una revisión aplicada después (REG-06-150).
      nextReviewDate: seguimiento && !seguimiento.resuelta ? (seguimiento.expectativa?.fechaObjetivo?.toISOString().slice(0, 10) ?? null) : null,
      // Cerrado el seguimiento, la última versión activada ya no es la vigente (06:4297; DL-088 punto 18).
      activeVersionSince: seguimiento ? (activadaEn.get(clave)?.toISOString() ?? null) : null,
    };
  });
}
