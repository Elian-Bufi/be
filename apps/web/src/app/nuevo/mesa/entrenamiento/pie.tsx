'use client';

/**
 * El pie de la mesa: cómo está el guardado, dicho siempre, y las salidas. «Guardado» recién cuando contestó BE. Si algo no deja guardar,
 * se nombra cada cosa y se va a su lugar tocándola; si falló, se puede reintentar.
 */
import { COPY_GUARDADO, estadoDeGuardado, textoDelDetalleDelFallo } from '@be/domain';
import { useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { siNoEspera } from '../../piezas/si-no-espera';
import { useMesa } from './contexto';
import { queDicen } from './problemas';

export function Pie({ salida }: { salida: string }) {
  const { borrador, persona, mirar } = useMesa();
  const { sucio, guardando, fallo, guardadoA, impide, choque, yaNoEsta, estado, guardarYa } = borrador;
  const [verQueFalta, setVerQueFalta] = useState(false);
  const dicho = estadoDeGuardado({ guardando, sucio, puedeGuardar: impide.length === 0, fallo: fallo !== null, motivoDelFallo: fallo?.motivo ?? null, conflicto: choque !== null, guardadoA });
  const nada = !sucio && !guardando && !guardadoA && !fallo && !choque;
  const falta = queDicen(impide, estado.bloques);
  const hayQueCompletar = falta.length > 0 && !yaNoEsta;
  return (
    <footer className="be-mesaent__pie">
      {hayQueCompletar && verQueFalta ? (
        <ul className="be-mesaent__falta" aria-label="Lo que falta para guardar">
          {falta.map((p) => (
            <li key={p.clave}>
              {p.lugar ? (
                <button type="button" onClick={() => mirar(p.lugar!)}>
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
      {persona ? (
        // Revisar y activar todavía está en la versión anterior, con este mismo borrador.
        <Enlace href={`/pro/advisees/training?id=${encodeURIComponent(persona.id)}&vista=plan`} className="be-boton">
          Revisar y activar
          <Icono nombre="abrir" tamano={15} />
          <span className="visualmente-oculto">. Se abre en la versión anterior</span>
        </Enlace>
      ) : null}
    </footer>
  );
}
