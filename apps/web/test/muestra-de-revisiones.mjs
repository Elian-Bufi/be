/**
 * Una persona con historia, para probar sus revisiones: dos objetivos y dos versiones del plan de comidas, uno de entrenamiento, y una
 * revisión de cada clase. Tiene la forma de lo que devuelve la API: se comprueba contra sus contratos. No es de nadie.
 */
import { register } from 'node:module';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const D = await import('../../../packages/domain/dist/index.js');
const L = await import('../src/app/nuevo/personas/ficha/revisiones/lectura.ts');

export const HOY = '2026-12-25';
export const ZONA = 'America/Argentina/Buenos_Aires';
/** El espacio que no se corta. */
export const U = '\u00a0';
export const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
export const [ANA, PRO, OTRO] = [1, 2, 3].map(id);
const AUTOR = { identityId: PRO, displayName: 'Quien mira' };
/** Al mediodía de ese día. */
const instante = (dia, hora = '15:00') => `${dia}T${hora}:00.000Z`;

// ─── Lo que rigió ─────────────────────────────────────────────────────────────────────────────

const g = (value) => ({ unit: 'g/day', value });
const objetivoDeComidas = (n, dia, kcal, [p, c, gr], anterior, porQue, vigente = false) =>
  D.VersionDeObjetivoSchema.parse({
    objectiveId: id(200),
    versionId: id(n),
    predecessorVersionId: anterior,
    adviseeId: ANA,
    evaluationId: id(201),
    effectiveFrom: instante(dia),
    effectiveUntil: null,
    estimatedEnergyRequirement: { unit: 'kcal/day', value: kcal },
    macronutrientDistribution: { protein: g(p), carbohydrate: g(c), fat: g(gr) },
    mealDistribution: null,
    rationale: porQue,
    methodStatement: null,
    authoredBy: AUTOR,
    createdAt: instante(dia),
    isEffective: vigente,
  });
/** Dos: el del comienzo, sin una revisión, y el que dejó la de mayo. */
export const OBJETIVOS = L.deLosObjetivosDeComidas([objetivoDeComidas(212, '2026-05-16', 1600, [125, 167, 48], id(211), 'Más corto.', true), objetivoDeComidas(211, '2026-01-10', 2050, [125, 241, 65], null, 'Empezar.')], ZONA);
const plan = (n, activado, anterior, objetivo, vigente = false) => ({ planId: id(n), state: activado ? 'ACTIVATED' : 'DRAFT', activatedAt: activado ? instante(activado) : null, isEffective: vigente, predecessorPlanId: anterior, objectiveVersionId: id(objetivo) });
/** La versión 1, la 2 que dejó la de mayo y se activó al otro día, y un borrador. */
export const PLANES = L.deLasVersiones([plan(223, null, id(222), 212), plan(222, '2026-05-17', id(221), 212, true), plan(221, '2026-01-10', null, 211)], ZONA);
export const RIGIO = { planes: PLANES, objetivos: OBJETIVOS };

export const RIGIO_EN_ENTRENAMIENTO = {
  planes: L.deLasVersiones([plan(321, '2026-01-12', null, 311, true)], ZONA),
  objetivos: L.deLosObjetivosDeEntrenamiento(
    [
      D.VersionDeObjetivoDeEntrenamientoSchema.parse({
        objectiveId: id(300),
        versionId: id(311),
        predecessorVersionId: null,
        adviseeId: ANA,
        evaluationId: id(301),
        effectiveFrom: instante('2026-01-12'),
        effectiveUntil: null,
        objective: { statement: 'Mejorar la sentadilla.' },
        rationale: 'Volver a entrenar.',
        authoredBy: AUTOR,
        createdAt: instante('2026-01-12'),
        isEffective: true,
      }),
    ],
    ZONA,
  ),
};

// ─── Las revisiones ───────────────────────────────────────────────────────────────────────────

const aplicacion = (dia, mas = {}) => ({ appliedAt: instante(dia, '15:30'), eventId: id(900), type: 'CONTINUIDAD', processId: id(901), processStateAfter: 'ABIERTO', createdPlanId: null, createdObjectiveVersionId: null, ...mas });
export const unaRevision = (n, dia, [desde, hasta], mas = {}) =>
  D.RevisionSchema.parse({
    reviewId: id(n),
    version: 'v1',
    adviseeId: ANA,
    processId: id(901),
    period: { start: desde, end: hasta, timeZone: ZONA },
    evidenceReferences: [],
    interpretation: 'Registró casi todos los días.',
    result: 'MAINTAIN',
    rationale: 'Viene bien así.',
    nextAction: { description: 'Seguimos igual.', nextReviewAt: null },
    author: AUTOR,
    recordedAt: instante(dia),
    application: aplicacion(dia),
    ...mas,
  });
/** De Nutrición: la que cambió el objetivo, una que siguió igual y una sin aplicar, con informe. */
export const DE_COMIDAS = [
  unaRevision(403, '2026-12-14', ['2026-11-16', '2026-12-13'], {
    result: 'ADJUST',
    interpretation: '1. Come menos los domingos\nCuatro de cuatro.\n\n2. El peso se quedó quieto',
    application: null,
    nextAction: { description: 'Sumar una colación.', nextReviewAt: '2027-01-20' },
    report: { version: 1, recordedAt: instante('2026-12-14'), findings: 2 },
  }),
  unaRevision(402, '2026-08-08', ['2026-05-17', '2026-08-07']),
  unaRevision(401, '2026-05-16', ['2026-01-10', '2026-05-15'], { result: 'CHANGE_OBJECTIVE', rationale: 'Sobra margen.', application: aplicacion('2026-05-16', { createdPlanId: id(222), createdObjectiveVersionId: id(212) }) }),
];
const contexto = (previousReviews, estado, objective = null) => ({ period: { start: HOY, end: HOY, timeZone: ZONA }, objective, activePlanVersions: [], previousReviews, process: estado && { processId: id(901), state: estado } });
export const COMIDAS = L.elSeguimiento('nutricion', contexto(DE_COMIDAS, 'ABIERTO'), ZONA);
export const ENTRENAMIENTO = L.elSeguimiento('entrenamiento', contexto([unaRevision(501, '2026-06-15', ['2026-05-17', '2026-06-14'])], 'ABIERTO'), ZONA);
export const conRevisiones = (area, revisiones, estado = 'ABIERTO') => L.elSeguimiento(area, contexto(revisiones, estado), ZONA);
export const LA = Object.fromEntries(COMIDAS.revisiones.map((r) => [Number(r.id.slice(0, 8)), r]));
