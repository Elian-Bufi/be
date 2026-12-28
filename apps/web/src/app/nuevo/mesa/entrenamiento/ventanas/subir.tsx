'use client';

/**
 * Los que están para subir la carga, en las sesiones de la fase que se mira: cuánto subiría cada uno y por qué. Van tildados; se destilda
 * el que no, y se suben juntos. Es un solo cambio, y se deshace de una vez.
 * Si de esa sesión escribió algo, se lee ahí mismo y ese va sin tildar; si no se pudo leer, se dice y van todos sin tildar.
 */
import { cantidad } from '@be/domain';
import { useState } from 'react';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { nombreDeSesion } from '../cambios';
import { useMesa } from '../contexto';
import { loQueEscribio, losQueEstanParaSubir, sinNadaQueLeer, subirlos } from '../la-ultima-vez';
import type { PropsDeUnaVentana } from './index';

export function VentanaDeSubir({ alCerrar }: PropsDeUnaVentana) {
  const { borrador, lugar, sesiones, nombreDe, loQueHizo, hoy, cambiar } = useMesa();
  const [todos] = useState(() => losQueEstanParaSubir(borrador.estado, lugar, borrador.citados, nombreDe, loQueHizo.veces, hoy));
  /** Lo que se tocó a mano. Lo demás va como dice si hay algo para leer. */
  const [tocados, setTocados] = useState<ReadonlyMap<string, boolean>>(new Map());
  const vaTildado = (x: (typeof todos)[number]) => tocados.get(x.clave) ?? sinNadaQueLeer(loQueHizo.notas, x.ejecucion);
  const van = todos.filter(vaTildado);
  const tildar = (clave: string, si: boolean) => setTocados(new Map(tocados).set(clave, si));
  const subir = () => {
    cambiar((e) => subirlos(e, lugar, van), { que: van.length === 1 ? `«${van[0]!.nombre}» quedó en ${cantidad(van[0]!.a, van[0]!.unidad)}.` : `Subiste la carga de ${van.length} ejercicios.` });
    alCerrar();
  };
  return (
    <Ventana
      titulo="Para subir la carga"
      bajada="La última vez de esa sesión anotó todas las series como las pide el plan, o con más. Vos decidís cuáles suben."
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" disabled={van.length === 0} onClick={subir}>
            {van.length === 1 ? 'Subir 1' : `Subir ${van.length}`}
          </button>
        </>
      }
    >
      {loQueHizo.fallaDeLasNotas ? <Falla texto={`${textoDelPorQue(loQueHizo.fallaDeLasNotas, 'lo que escribió en esas sesiones')} Por eso van sin tildar.`} reintentar={loQueHizo.releerLasNotas} /> : null}
      <ul className="be-mesaent-subir">
        {todos.map((x) => (
          <li key={x.clave}>
            <Casilla
              marcada={vaTildado(x)}
              alCambiar={(si) => tildar(x.clave, si)}
              detalle={
                <>
                  {sesiones.length > 1 ? `${nombreDeSesion(sesiones[x.sesion]!, x.sesion)}. ` : ''}
                  {x.porQue}
                  {loQueEscribio(loQueHizo.notas, x.ejecucion).map((texto, n) => (
                    <span key={n} data-nota="">
                      En esa sesión escribió: «{texto}»
                    </span>
                  ))}
                </>
              }
            >
              {x.nombre}
            </Casilla>
            <strong>
              <span className="visualmente-oculto">De </span>
              {cantidad(x.de, x.unidad)} <span aria-hidden="true">→</span>
              <span className="visualmente-oculto"> a </span> {cantidad(x.a, x.unidad)}
            </strong>
          </li>
        ))}
      </ul>
    </Ventana>
  );
}
