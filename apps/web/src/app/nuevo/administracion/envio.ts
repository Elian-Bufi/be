/**
 * Lo que se manda desde una ventana de Administración, sin React ni red, con su prueba (`test/nuevo-admin-personas.test.mjs`).
 *
 * Si se cortó la conexión no se sabe si quedó. Desde ahí, y hasta que BE lo aclare, **reintentar manda exactamente lo mismo, con la
 * misma clave**: ni una letra cambiada ni un «no se pudo» del servicio lo vuelven otro pedido. Así no quedan dos iguales para todos, ni
 * se le echa la culpa a otra persona de lo que se hizo acá.
 */
import { enviosSinRepetir } from '../datos/una-vez';

export type Hacer<R> = (token: string, clave: string) => Promise<R>;

export function unEnvioPorVez<R>(p: {
  readonly nuevaClave: () => string;
  readonly pedir: (hacer: (token: string) => Promise<R>) => Promise<R>;
  readonly esIncierto: (r: R) => boolean;
  readonly noAclara: (r: R) => boolean;
  /** Lo que se manda puede cambiar aunque el anterior haya quedado en duda: otra imagen es otra subida. */
  readonly puedeCambiar: boolean;
  readonly esperar?: (ms: number) => Promise<unknown>;
}) {
  const envios = enviosSinRepetir<R>(p.nuevaClave, p, p.esperar);
  let pendiente: { readonly cual: string; readonly hacer: Hacer<R> } | null = null;
  return {
    mandar: async (que: unknown, hacer: Hacer<R>): Promise<{ readonly r: R; readonly enDuda: boolean }> => {
      const va = pendiente && !p.puedeCambiar ? pendiente : { cual: JSON.stringify(que), hacer };
      const quedo = await envios.mandar(va.cual, (clave) => p.pedir((token) => va.hacer(token, clave)));
      pendiente = quedo.enDuda ? va : null;
      return quedo;
    },
  };
}
