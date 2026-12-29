/**
 * Con qué figura se dibujan las medidas. La regla de DL-208, salvo para quien contestó «Prefiero no decirlo» (OK de Elián del
 * 2026-12-29): ahí no se deduce de sus mediciones ni se pone una por omisión; la elige la persona. Puro.
 */
import type { SexoDeLaLamina, SexoParaLosCalculos } from '@be/domain';
import { figuraQueSeDibuja } from '../../figura-de-la-persona';

export interface FiguraDeLasMedidas {
  /** `null`: todavía no se sabe, o la persona no eligió. */
  readonly sexo: SexoDeLaLamina | null;
  /** Falta que la persona elija. */
  readonly falta: boolean;
  /** La eligió la persona: la puede cambiar. */
  readonly laEligio: boolean;
}

export function figuraDeLasMedidas(delPerfil: SexoParaLosCalculos | null | undefined, deLaToma: SexoDeLaLamina | null, elegida: SexoDeLaLamina | null | undefined): FiguraDeLasMedidas {
  if (delPerfil === undefined) return { sexo: null, falta: false, laEligio: false };
  if (delPerfil !== 'NO_INDICA') return { sexo: figuraQueSeDibuja({ delPerfil, deLaToma }).sexo, falta: false, laEligio: false };
  return { sexo: elegida ?? null, falta: elegida === null, laEligio: Boolean(elegida) };
}
