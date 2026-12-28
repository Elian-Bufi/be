'use client';

/**
 * El pie de la mesa: cómo está el guardado, dicho siempre, y las salidas. «Guardado» recién cuando contestó BE. Si algo no deja guardar,
 * se nombra cada cosa y se va a su lugar tocándola; si falló, se puede reintentar.
 */
import { COPY_GUARDADO, estadoDeGuardado, textoDelDetalleDelFallo } from '@be/domain';
import { useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { siNoEspera } from '../../piezas/si-no-espera';
import { useMesa } from './contexto';
import { queDicen, type ProblemaDicho } from './problemas';

export function Pie({ salida }: { salida: string }) {
  const { borrador, persona, mirar, abrir, nombreDe } = useMesa();
  const { sucio, guardando, fallo, guardadoA, impide, choque, yaNoEsta, estado, guardarYa } = borrador;
  const [verQueFalta, setVerQueFalta] = useState(false);
  const dicho = estadoDeGuardado({ guardando, sucio, puedeGuardar: impide.length === 0, fallo: fallo !== null, motivoDelFallo: fallo?.motivo ?? null, conflicto: choque !== null, guardadoA });
  const nada = !sucio && !guardando && !guardadoA && !fallo && !choque;
  const falta = queDicen(impide, estado.bloques, nombreDe);
  const hayQueCompletar = falta.length > 0 && !yaNoEsta;
  const irA = (p: ProblemaDicho) => {
    if (!p.lugar) return;
    mirar(p.lugar);
    if (p.ejercicio !== null) abrir({ que: 'ejercicio', ejercicio: p.ejercicio });
  };
  return (
    <footer className="be-mesaent__pie">
      {hayQueCompletar && verQueFalta ? (
        <ul className="be-mesaent__falta" aria-label="Lo que falta para guardar">
          {falta.map((p) => (
            <li key={p.clave}>
              {p.lugar ? (
                <button type="button" onClick={() => irA(p)}>
                  {p.texto}
                </button>
              ) : (
                p.texto
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="be-mesaent__estado" data-como={yaNoEsta ? 'fallo' : dicho.tipo}>
        <p role="status">{yaNoEsta ? 'Este borrador ya no está: acá no se guarda más.' : nada ? 'Se guarda solo. Podés cerrar y seguir después.' : dicho.texto}</p>
        {hayQueCompletar ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={verQueFalta} onClick={() => setVerQueFalta((v) => !v)}>
            {verQueFalta ? 'Ocultar' : `Ver qué falta (${falta.length})`}
          </button>
        ) : null}
        {fallo && !choque && !yaNoEsta ? (
          <>
            <button key="reintentar" type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, () => void guardarYa())}>
              {COPY_GUARDADO.reintentar}
            </button>
            <small className="be-nota">{textoDelDetalleDelFallo(fallo)}</small>
          </>
        ) : null}
      </div>
      <Enlace href={salida} className="be-boton be-boton--secundario">
        Seguir después
      </Enlace>
      <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => abrir({ que: 'recibe' })}>
        Cómo lo recibe
      </button>
      <button type="button" className="be-boton" {...siNoEspera(yaNoEsta, () => abrir({ que: 'activar' }))}>
        {persona ? 'Revisar y activar' : 'Revisar y guardar'}
      </button>
    </footer>
  );
}
