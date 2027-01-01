/**
 * Lo que le falta a cada vínculo aceptado para que el acceso sea efectivo, de lo que la persona puede ocuparse (pedido
 * de Dirección del 2026-10-17): su autorización al profesional, o el tratamiento de datos de salud (A3). Si el acceso no
 * es efectivo por otra razón (una que la persona no puede resolver), no se le pide nada.
 */
import type { Vinculo } from '@be/domain';

export interface PasoQueFalta {
  readonly vinculo: Vinculo;
  readonly que: 'autorizar' | 'tratamiento';
}

export function pasosQueFaltan(vinculos: readonly Vinculo[], a3Vigente: boolean): PasoQueFalta[] {
  const faltan: PasoQueFalta[] = [];
  for (const v of vinculos) {
    if (v.relationshipState !== 'ACEPTADO') continue;
    if (v.consentState === 'REQUIRED') faltan.push({ vinculo: v, que: 'autorizar' });
    else if (v.consentState === 'ACTIVE' && v.accessMode !== 'CONTEXTUAL' && !a3Vigente) faltan.push({ vinculo: v, que: 'tratamiento' });
  }
  return faltan;
}

/** Lo mismo, junto por profesional: un aviso por cada uno con todas sus áreas. `vinculo` es el primero, al que lleva «Completar». */
export interface PasoDelProfesional extends PasoQueFalta {
  readonly areas: readonly string[];
}

export function pasosPorProfesional(pasos: readonly PasoQueFalta[]): PasoDelProfesional[] {
  const juntos = new Map<string, { readonly vinculo: Vinculo; readonly que: PasoQueFalta['que']; readonly areas: string[] }>();
  for (const { vinculo, que } of pasos) {
    const clave = `${vinculo.professional.identityId}:${que}`;
    const suyo = juntos.get(clave);
    if (suyo) suyo.areas.push(vinculo.scope.label);
    else juntos.set(clave, { vinculo, que, areas: [vinculo.scope.label] });
  }
  return [...juntos.values()];
}
