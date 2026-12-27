'use client';

/**
 * Descartar el borrador, solo o para empezar desde otro punto. Es lo único de la mesa que no se puede deshacer: por eso pregunta, y
 * dice qué se borra y qué no cambia (`descartar-el-borrador.ts`, los mismos textos y las mismas respuestas del editor anterior).
 */
import { COPY_DESCARTAR_LA_VERSION } from '@be/domain';
import { useState } from 'react';
import { api } from '../../../../lib/api';
import { diaEnUnaFrase } from '../../../../lib/formato';
import { useClaveDeIntento } from '../../../../lib/intento';
import { cuadroDelDescarte, resultadoDelDescarte, textoDelDescarteQueNoSeHizo } from '../../../pro/advisees/descartar-el-borrador';
import { insistir } from '../../datos/guardar';
import { olvidarLosPlanesDeAlguien, type UnaVersionActivada } from '../../datos/mesa-comidas';
import type { SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { siNoEspera } from '../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../piezas/ventana';
import type { BorradorAbierto } from './usar-borrador';

export function VentanaDeDescartar({
  token,
  sesionPerdida,
  borrador: b,
  numero,
  vigente,
  persona,
  paraEmpezar,
  alDescartar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  borrador: BorradorAbierto;
  /** El de esta versión, si se activara. */
  numero: number;
  vigente: UnaVersionActivada | null;
  persona: string;
  /** Se descarta para elegir otro punto de partida. */
  paraEmpezar: boolean;
  alDescartar: () => void;
  alCerrar: () => void;
}) {
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const cuadro = cuadroDelDescarte({ numero, vigente: vigente ? { numero: vigente.numero, desde: diaEnUnaFrase(vigente.activadaEl) } : null, sinGuardar: b.sucio, persona });

  const descartar = async () => {
    setEnviando(true);
    setFalla(null);
    const { planId, version } = b.version;
    const clave = intento.actual(`${planId}|${version}`);
    const r = await insistir(() => api.descartarBorradorDePlanNutricional(token, planId, version, clave));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    const noSeHizo = textoDelDescarteQueNoSeHizo(resultadoDelDescarte(r));
    if (noSeHizo === null) {
      olvidarLosPlanesDeAlguien();
      return alDescartar();
    }
    setEnviando(false);
    setFalla(noSeHizo);
    // Si cambió en otra pestaña o ya se activó, al cerrar la mesa lo dice con sus salidas.
    void b.releer();
  };

  return (
    <Ventana
      titulo={paraEmpezar ? 'Empezar desde otro punto' : cuadro.titulo}
      bajada={paraEmpezar ? 'Hay un borrador a la vez: para elegir otro comienzo, este se descarta.' : null}
      ancho="chica"
      enviando={enviando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void descartar())}>
            {enviando ? COPY_DESCARTAR_LA_VERSION.descartando : paraEmpezar ? 'Descartar y elegir' : cuadro.confirmar}
          </button>
        </>
      }
    >
      <div className="be-mesacom-descartar">
        {falla ? <Falla texto={falla} /> : null}
        {cuadro.parrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <strong>{COPY_DESCARTAR_LA_VERSION.noSeDeshace}</strong> {COPY_DESCARTAR_LA_VERSION.paraConservar}
        </p>
      </div>
    </Ventana>
  );
}
