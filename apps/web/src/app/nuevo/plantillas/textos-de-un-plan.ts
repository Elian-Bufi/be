/**
 * Sacar de un plan los textos que no se eligió llevar, para que pase a una plantilla. Sin React y para las dos áreas
 * (`test/nuevo-plantillas.test.mjs`); qué textos hay en cada una lo dice el dominio (DL-108 D-3).
 */
import { vaciarLoQueViaja, vaciarNota, type LoQueViajaALaPlantilla, type NotaDeLaEstructura } from '@be/domain';

export interface TextosDeUnaEstructura<E> {
  /** Los nombres, los parámetros y las referencias, en orden de lectura. */
  readonly nombres: (e: E) => readonly LoQueViajaALaPlantilla[];
  readonly notas: (e: E) => readonly NotaDeLaEstructura[];
}

export function sinLosQueNoVan<E extends object>(e: E, seLlevan: ReadonlySet<string>, { nombres, notas }: TextosDeUnaEstructura<E>): E {
  let r = e;
  // Los nombres, de a uno y volviendo a mirar: el que queda («Sesión A») depende de los de al lado, y no puede repetirse.
  for (let quedan = nombres(e).length; quedan > 0; quedan -= 1) {
    const x = nombres(r).find((y) => y.tipo === 'NOMBRE' && !seLlevan.has(y.lugar));
    if (!x) break;
    r = vaciarLoQueViaja(r, x);
  }
  for (const n of notas(r)) if (!seLlevan.has(n.lugar)) r = vaciarNota(r, n.lugar);
  // Los parámetros, del último al primero: quitar uno corre a los que le siguen.
  for (const x of [...nombres(r)].reverse()) if (x.tipo !== 'NOMBRE' && !seLlevan.has(x.lugar)) r = vaciarLoQueViaja(r, x);
  return r;
}
