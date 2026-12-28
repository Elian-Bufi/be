'use client';

/**
 * Proponer una receta tuya al Recetario de BE. Si tiene foto, se lee entera la cesión y se la acepta: sin eso no se manda. BE registra
 * qué texto se aceptó.
 */
import { CESION_DE_LA_FOTO, COPY_RECETARIO, type RecetaDeLaLista } from '@be/domain';
import { useId, useState } from 'react';
import { useProponerla } from '../datos/recetas';
import type { SesionPerdida } from '../datos/usar-estante';
import { Casilla } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';

export function ProponerUna({ token, sesionPerdida, receta, alProponer, alCerrar }: { token: string; sesionPerdida: SesionPerdida; receta: RecetaDeLaLista; alProponer: () => void; alCerrar: () => void }) {
  const id = useId();
  /** Se acepta para la foto que se está mirando: si cambia en otro lado, hay que volver a aceptar. */
  const [aceptoPara, setAceptoPara] = useState<string | null>(null);
  const acepto = aceptoPara !== null && aceptoPara === receta.image?.mediaId;
  const [error, setError] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const { guardando, proponer, alIrse } = useProponerla(token, sesionPerdida);
  const conFoto = receta.image !== null;
  const mandar = async () => {
    if (conFoto && !acepto) {
      setError(COPY_RECETARIO.faltaAceptar);
      return document.querySelector<HTMLElement>(`[id='${id}'] input`)?.focus();
    }
    setError(null);
    const r = await proponer(receta, conFoto ? CESION_DE_LA_FOTO.version : null);
    if (!r) return;
    if ('noSePudo' in r) {
      setEnDuda(r.enDuda ?? false);
      return setError(r.noSePudo);
    }
    alProponer();
  };
  return (
    <Ventana
      titulo={COPY_RECETARIO.proponer}
      bajada={`«${receta.name}», versión ${receta.versionNumber}`}
      enviando={guardando}
      sinGuardar={enDuda ? 'la propuesta' : null}
      enDuda={enDuda}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(guardando, () => void mandar())}>
            {guardando ? COPY_RECETARIO.enviandoPropuesta : COPY_RECETARIO.enviarPropuesta}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <div className="be-formulario">
        <p>{COPY_RECETARIO.proponerQueEs}</p>
        {conFoto ? (
          <section id={id} className="be-cesion">
            <h3>{CESION_DE_LA_FOTO.titulo}</h3>
            <p>{CESION_DE_LA_FOTO.texto}</p>
            <Casilla marcada={acepto} alCambiar={(si) => setAceptoPara(si ? (receta.image?.mediaId ?? null) : null)} deshabilitada={guardando} detalle={`Versión del texto: ${CESION_DE_LA_FOTO.version}`}>
              {COPY_RECETARIO.aceptoLaCesion}
            </Casilla>
          </section>
        ) : null}
      </div>
    </Ventana>
  );
}
