'use client';

/** Retirar un alimento tuyo: deja de ofrecerse, y lo que ya lo cita lo conserva. No se puede volver a poner, así que se pregunta. */
import { COPY_MIS_ALIMENTOS as C, type AlimentoPropio } from '@be/domain';
import { useState } from 'react';
import { useRetirarUno } from '../datos/alimentos';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';

export function RetirarUno({ token, sesionPerdida, propio, alRetirar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; propio: AlimentoPropio; alRetirar: () => void; alCerrar: () => void }) {
  const { guardando, retirar, alIrse } = useRetirarUno(token, sesionPerdida);
  const [error, setError] = useState<string | null>(null);
  const confirmar = async () => {
    setError(null);
    const r = await retirar(propio);
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alRetirar();
  };
  return (
    <Ventana
      titulo={C.retirarTitulo(propio.name)}
      ancho="chica"
      enviando={guardando}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(guardando, () => void confirmar())}>
            {guardando ? C.retirando : C.retirar}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <p>{C.retirarQuePasa}</p>
    </Ventana>
  );
}
