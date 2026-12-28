'use client';

/** Lo que acompaña a la sesión, al costado, para mirar sin dejar de armar. Con más de una cosa, se elige cuál (`direccion.ts`). */
import { useSearchParams } from 'next/navigation';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../../lib/direccion';
import { Segmento } from '../../piezas/segmento';
import { Almanaque } from './almanaque';
import { useMesa } from './contexto';
import { LADOS, ladoPedido, type Lado } from './direccion';
import { Musculos } from './musculos';

const NOMBRE: Readonly<Record<Lado, string>> = { almanaque: 'Almanaque', musculos: 'Músculos' };

export function Costado() {
  const { abrir, persona } = useMesa();
  const pedido = ladoPedido(useSearchParams());
  // Una plantilla no tiene fechas: queda lo que trabaja cada músculo.
  const lado = persona ? pedido : 'musculos';
  const elegir = (l: Lado) => {
    const p = loQueDiceLaDireccion();
    p.set('lado', l);
    cambiarLaDireccion(`?${p.toString()}`);
  };
  return (
    <aside className="be-mesaent__costado" aria-label={NOMBRE[lado]}>
      {persona ? <Segmento etiqueta="Qué mirar al costado" valor={lado} opciones={LADOS.map((l) => ({ valor: l, texto: NOMBRE[l] }))} alElegir={elegir} /> : null}
      {lado === 'musculos' ? (
        <Musculos />
      ) : (
        <Almanaque
          cuantosMeses={2}
          cabeza={
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'almanaque' })}>
              Verlo entero
            </button>
          }
        />
      )}
    </aside>
  );
}
