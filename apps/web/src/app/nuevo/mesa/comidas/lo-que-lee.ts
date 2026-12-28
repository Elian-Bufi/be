/**
 * Un alimento de un plato, como lo lee la persona en la app, sin React (`test/nuevo-como-lo-recibe.test.mjs`): la cantidad del plan, si va
 * crudo o cocido, y la nota. Sin cantidad le llega solo el nombre. «Tal como se adquiere» no aclara nada al lado del nombre.
 */
import { cantidad, ETIQUETA_DE_PREPARACION, ETIQUETA_DE_UNIDAD } from '@be/domain';
import type { Opcion } from './estructura';

type Item = Opcion['items'][number];

export interface AlimentoQueLee {
  /** `null`: el plan no dice cuánto. */
  readonly cuanto: string | null;
  /** «Cocido · bien escurrido»; `null` si no hay nada que aclarar. */
  readonly detalle: string | null;
}

export function loQueLee({ quantity, preparationState, note }: Pick<Item, 'quantity'> & Partial<Pick<Item, 'preparationState' | 'note'>>): AlimentoQueLee {
  const estado = preparationState && preparationState !== 'AS_PURCHASED' ? ETIQUETA_DE_PREPARACION[preparationState] : null;
  return {
    cuanto: quantity && Number.isFinite(quantity.value) ? cantidad(quantity.value, ETIQUETA_DE_UNIDAD[quantity.unit]) : null,
    detalle: [estado, note?.trim()].filter(Boolean).join(' · ') || null,
  };
}
