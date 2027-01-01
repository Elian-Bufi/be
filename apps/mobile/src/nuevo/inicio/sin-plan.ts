/**
 * Lo que dice Inicio cuando todavía no hay ningún plan: una sola frase para las dos áreas, con quién lo puede armar.
 *
 * Solo nombra a quien hoy tiene el acceso efectivo, que lo dice la API (`accessMode`). Si al vínculo le falta un paso de la
 * persona, lo avisa «Falta un paso», arriba, y acá no se repite. Puro: lo prueba `sin-plan.test.ts`.
 */
import { COPY_DATOS_DEL_PERFIL, type DatoDelPerfil, type Vinculo } from '@be/domain';

const AREAS = [
  ['NUTRICION', 'Nutrición'],
  ['ENTRENAMIENTO', 'Entrenamiento'],
] as const;

/** «Completá tus datos»: nombra solo los que faltan. */
export const paraQueSonLosQueFaltan = (faltan: readonly DatoDelPerfil[]): string =>
  faltan.length > 1
    ? COPY_DATOS_DEL_PERFIL.tarjeta.cuerpo
    : faltan[0] === 'SEXO'
      ? 'Tu sexo, para los cálculos de energía y de composición corporal. No es obligatorio.'
      : 'Tu celular, para que tus profesionales puedan escribirte. No es obligatorio.';

export const SIN_PLAN_NI_VINCULO = 'Todavía no tenés un plan. Cuando un profesional te acompañe y active uno, lo vas a ver acá.';

/** `null`: hay vínculos, pero ninguno puede armar un plan todavía. `yoId`: quien también es profesional no se nombra a sí mismo. */
export function quienArmaElPlan(vinculos: readonly Vinculo[], yoId: string): string | null {
  const suyos = vinculos.filter((v) => v.relationshipState === 'ACEPTADO' && v.professional.identityId !== yoId && AREAS.some(([codigo]) => codigo === v.scope.code));
  if (suyos.length === 0) return SIN_PLAN_NI_VINCULO;
  const pueden = suyos.filter((v) => v.accessMode === 'CONTEXTUAL');
  if (pueden.length === 0) return null;
  const frases = [...new Set(pueden.map((v) => v.professional.identityId))].map((id) => {
    const deEl = pueden.filter((v) => v.professional.identityId === id);
    const areas = AREAS.filter(([codigo]) => deEl.some((v) => v.scope.code === codigo)).map(([, nombre]) => nombre);
    return `${deEl[0]?.professional.displayName} ya puede armar tu plan de ${areas.join(' y de ')}.`;
  });
  return `${frases.join(' ')} Cuando esté activo, lo vas a ver acá.`;
}
