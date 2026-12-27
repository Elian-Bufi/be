'use client';

/**
 * Descartar el borrador: es lo que no se puede deshacer, y se pregunta antes. Lo que ve la persona no cambia. Al terminar se vuelve a
 * su ficha, con el aviso.
 */
import { COPY_DESCARTAR_LA_VERSION as D, fechaCivil } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { dejarAvisoPara } from '../../../../../lib/aviso-al-llegar';
import { diaEnUnaFrase } from '../../../../../lib/formato';
import { cuadroDelDescarte } from '../../../../pro/advisees/descartar-el-borrador';
import { olvidarLosPlanes } from '../../../datos/personas';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useMesa } from '../contexto';
import { useDescartar } from '../usar-descartar';
import type { PropsDeUnaVentana } from './index';

const ZONA = 'America/Argentina/Buenos_Aires';

export function VentanaDeDescartar({ salida, alCerrar }: PropsDeUnaVentana & { salida: string }) {
  const router = useRouter();
  const { persona, borrador } = useMesa();
  const { descartando, descartar } = useDescartar();
  const [error, setError] = useState<string | null>(null);
  const vigente = persona?.vigente ?? null;
  const cuadro = cuadroDelDescarte({
    numero: persona?.numero ?? 1,
    vigente: vigente && { numero: vigente.numero, desde: diaEnUnaFrase(fechaCivil(vigente.activadaEl, ZONA)) },
    sinGuardar: borrador.sucio,
    persona: persona?.nombre ?? null,
  });
  const hacerlo = async () => {
    setError(null);
    const r = await descartar();
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    olvidarLosPlanes();
    dejarAvisoPara(salida, D.descartada(vigente?.numero ?? null));
    router.push(salida);
  };
  return (
    <Ventana
      titulo={persona?.numero === null ? '¿Descartar el borrador?' : cuadro.titulo}
      ancho="chica"
      enviando={descartando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {/* Un guardado en viaje cambia la versión sobre la que se descarta: se lo espera. */}
          <button type="button" className="be-boton" {...siNoEspera(descartando || borrador.guardando, () => void hacerlo())}>
            {descartando ? D.descartando : persona?.numero === null ? 'Descartarlo' : cuadro.confirmar}
          </button>
        </>
      }
    >
      <div className="be-formulario">
        {cuadro.parrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <strong>{D.noSeDeshace}</strong> {D.paraConservar}
        </p>
        {error ? <Falla texto={error} /> : null}
      </div>
    </Ventana>
  );
}
