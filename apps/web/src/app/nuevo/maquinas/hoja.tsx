'use client';

/**
 * La hoja para imprimir: una tarjeta por máquina, con su QR, lista para recortar y pegar. Va aparte de la página, como la del plan
 * (`components/hoja-del-plan.tsx`): en pantalla no se ve, y en el papel sale solo ella.
 */
import { codigoALaVista, enlaceDeLaMaquina, type Maquina } from '@be/domain';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CodigoQr } from '../../../components/codigo-qr';
import { Icono } from '../../../components/icono';
import { Casilla } from '../piezas/campo';
import { Cancelar, Ventana } from '../piezas/ventana';
import { cuantasMaquinas } from './lectura';

export function ImprimirCodigos({ gimnasio, maquinas, alCerrar }: { gimnasio: string; maquinas: readonly Maquina[]; alCerrar: () => void }) {
  const [sinLas, setSinLas] = useState<ReadonlySet<string>>(new Set());
  const [imprimiendo, setImprimiendo] = useState(false);
  const van = maquinas.filter((m) => !sinLas.has(m.machineId));
  const todas = van.length === maquinas.length;

  // Con la hoja puesta en la página se abre la impresión; al cerrarla, la hoja se va.
  useEffect(() => {
    if (!imprimiendo) return;
    const terminar = () => setImprimiendo(false);
    window.addEventListener('afterprint', terminar);
    const espera = window.setTimeout(() => window.print(), 0);
    return () => {
      window.clearTimeout(espera);
      window.removeEventListener('afterprint', terminar);
    };
  }, [imprimiendo]);

  return (
    <>
      <Ventana
        titulo="Imprimir los códigos"
        bajada="Ocho por hoja, para recortar y pegar en cada máquina."
        ancho="media"
        alCerrar={alCerrar}
        pie={
          <>
            <Cancelar />
            <button type="button" className="be-boton" aria-disabled={van.length === 0 || undefined} onClick={() => (van.length === 0 ? undefined : setImprimiendo(true))}>
              <Icono nombre="descargar" tamano={18} />
              {van.length > 0 ? `Imprimir ${cuantasMaquinas(van.length)}` : 'Imprimir'}
            </button>
          </>
        }
      >
        <div className="be-imprimir">
          {van[0] ? (
            <div className="be-imprimir__muestra" aria-hidden="true">
              <Tarjeta gimnasio={gimnasio} maquina={van[0]} />
            </div>
          ) : null}
          <p className="be-aparte">Lo impreso abre {window.location.host}. Si algún día el sitio cambia de dirección, hay que imprimirlos otra vez.</p>
          <fieldset className="be-imprimir__cuales">
            <legend className="visualmente-oculto">Cuáles se imprimen</legend>
            <Casilla marcada={todas} alCambiar={(si) => setSinLas(new Set(si ? [] : maquinas.map((m) => m.machineId)))}>
              Todas
            </Casilla>
            {maquinas.map((m) => (
              <Casilla
                key={m.machineId}
                marcada={!sinLas.has(m.machineId)}
                detalle={m.spot}
                alCambiar={(si) => {
                  const otras = new Set(sinLas);
                  if (si) otras.delete(m.machineId);
                  else otras.add(m.machineId);
                  setSinLas(otras);
                }}
              >
                {m.name}
              </Casilla>
            ))}
          </fieldset>
        </div>
      </Ventana>
      {imprimiendo
        ? createPortal(
            <div className="be-codigos-impresos">
              {van.map((m) => (
                <Tarjeta key={m.machineId} gimnasio={gimnasio} maquina={m} />
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function Tarjeta({ gimnasio, maquina }: { gimnasio: string; maquina: Maquina }) {
  return (
    <article className="be-tarjeta-de-maquina">
      <CodigoQr texto={enlaceDeLaMaquina(window.location.origin, maquina.code)} etiqueta={`Código QR de ${maquina.name}`} tamano={150} />
      <div>
        <p className="be-tarjeta-de-maquina__gimnasio">{gimnasio}</p>
        <p className="be-tarjeta-de-maquina__nombre">{maquina.name}</p>
        {maquina.spot ? <p className="be-tarjeta-de-maquina__lugar">{maquina.spot}</p> : null}
        <p className="be-tarjeta-de-maquina__que">Escaneá y mirá cómo se hace</p>
        <p className="be-tarjeta-de-maquina__codigo">
          <b>BE</b> {codigoALaVista(maquina.code)}
        </p>
      </div>
    </article>
  );
}
