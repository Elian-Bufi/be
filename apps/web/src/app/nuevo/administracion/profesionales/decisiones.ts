/**
 * Las decisiones sobre un área, ordenadas y dichas. Sin React ni red, con su prueba (`test/nuevo-admin-personas.test.mjs`). Las reglas
 * son las del dominio (`evaluarDecision`): acá se decide cómo se ofrecen.
 * - **El paso que sigue va primero** y es el único que se destaca; lo que corta va al final.
 * - **Verificar y habilitar, de una vez** (Dirección, 24/12): siguen siendo dos decisiones, y BE las guarda y las avisa por separado,
 *   pero quien verificó una matrícula casi siempre quiere las dos. Se puede verificar sin habilitar.
 */
import { DECISIONES_CON_MENSAJE_OBLIGATORIO, efectoDeLaDecision, ETIQUETA_DE_ALCANCE, evaluarDecision, type AreaDeLaFicha, type DecisionAdministrativa, type EfectoDeLaDecision, type EstadoDelArea } from '@be/domain';

/** Las que cortan o cierran: van al final y con otro color. */
export const CORTA: ReadonlySet<DecisionAdministrativa> = new Set(['REJECT', 'SUSPEND', 'WITHDRAW_ENABLEMENT']);
const LO_QUE_SIGUE: readonly DecisionAdministrativa[] = ['VERIFY', 'GRANT_ENABLEMENT', 'REINSTATE'];

export const pasoQueSigue = (disponibles: readonly DecisionAdministrativa[]): DecisionAdministrativa | null => LO_QUE_SIGUE.find((d) => disponibles.includes(d)) ?? null;
export function enOrden(disponibles: readonly DecisionAdministrativa[]): DecisionAdministrativa[] {
  const paso = pasoQueSigue(disponibles);
  const puesto = (d: DecisionAdministrativa) => (d === paso ? 0 : CORTA.has(d) ? 2 : 1);
  return [...disponibles].sort((a, b) => puesto(a) - puesto(b));
}

export const estadoDe = (a: Pick<AreaDeLaFicha, 'verification' | 'enablement'>): EstadoDelArea => ({ verificacion: a.verification.state, habilitacion: a.enablement.state });

/** Si al verificar un área se la puede habilitar en el mismo paso. */
export function seHabilitaJunto(estado: EstadoDelArea, decision: DecisionAdministrativa): boolean {
  if (decision !== 'VERIFY') return false;
  const verificada = evaluarDecision(estado, 'VERIFY', 'x', 'x');
  return verificada.permitida && evaluarDecision(verificada.despues, 'GRANT_ENABLEMENT', 'x', 'x').permitida;
}

/** Qué pasa al confirmar, o `null` si el área ya no lo admite. `juntas`: verificar y habilitar en el mismo paso. */
export function queVaAPasar(p: { readonly area: AreaDeLaFicha; readonly decision: DecisionAdministrativa; readonly profesional: string; readonly juntas: boolean }): EfectoDeLaDecision | null {
  const antes = estadoDe(p.area);
  const una = (decision: DecisionAdministrativa, desde: EstadoDelArea) => {
    const evaluacion = evaluarDecision(desde, decision, 'x', 'x');
    if (!evaluacion.permitida) return null;
    const comun = { decision, alcance: p.area.scope, profesional: p.profesional, antes: desde, evaluacion, personas: p.area.linkedPeople, mensajeObligatorio: DECISIONES_CON_MENSAJE_OBLIGATORIO.has(decision) };
    return { efecto: efectoDeLaDecision(comun), despues: evaluacion.despues };
  };
  const primera = una(p.decision, antes);
  if (!primera || !p.juntas) return primera?.efecto ?? null;
  const segunda = una('GRANT_ENABLEMENT', primera.despues);
  if (!segunda) return primera.efecto;
  const area = ETIQUETA_DE_ALCANCE[p.area.scope];
  return {
    ...segunda.efecto,
    titulo: `Verificar y habilitar · ${area} de ${p.profesional}`,
    confirmar: 'Verificar y habilitar',
    cambia: [primera.efecto.cambia[0]!, ...segunda.efecto.cambia],
    // Lo que una dice que sigue igual es lo que cambia la otra.
    sigueIgual: [...new Set([...primera.efecto.sigueIgual, ...segunda.efecto.sigueIgual])].filter((t) => !/^La (habilitación|verificación) no cambia\.$/.test(t)),
    avisos: [`El profesional recibe dos novedades, una por cada decisión. Tu texto va en la primera; el fundamento interno no viaja.`, ...segunda.efecto.avisos.slice(1)],
  };
}
