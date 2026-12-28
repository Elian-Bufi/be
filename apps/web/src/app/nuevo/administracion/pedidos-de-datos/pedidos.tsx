'use client';

/** Los pedidos sobre sus datos: saber cuáles hay, corregir uno o borrarlos. Primero los que esperan respuesta, por vencimiento. */
import { fechaCivil } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { dia } from '../../../../lib/formato';
import { cuantasHay, usePedidosDeDatos, type EstadoDelPedido } from '../../datos/administracion';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { deUnPedidoDeDatos, ZONA } from '../cola';
import { EN_PEDIDOS_DE_DATOS, ESTADOS_DE_LOS_PEDIDOS, type EstadoQueSeMira } from '../direccion';
import { ListaLeida, Renglon } from '../piezas';
import { PedidoDeDatosAbierto } from './un-pedido';

const ESTADO: Readonly<Record<EstadoQueSeMira, { readonly texto: string; readonly es: EstadoDelPedido | null; readonly vacio: string }>> = {
  'por-responder': { texto: 'Por responder', es: 'RECEIVED', vacio: 'No hay pedidos por responder.' },
  hechos: { texto: 'Hechos', es: 'RESOLVED', vacio: 'Todavía no se hizo ninguno.' },
  'no-se-pudo': { texto: 'No se pudo hacer', es: 'REJECTED', vacio: 'No hay ninguno que no se haya podido hacer.' },
  todos: { texto: 'Todos', es: null, vacio: 'Todavía nadie pidió nada sobre sus datos.' },
};

export function PedidosDeDatos() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_PEDIDOS_DE_DATOS, useSearchParams());
  const { es, vacio } = ESTADO[filtros.estado];
  const lista = usePedidosDeDatos(es);
  const esperan = cuantasHay(usePedidosDeDatos('RECEIVED'));
  const hoy = fechaCivil(new Date().toISOString(), ZONA);
  const id = abierto?.startsWith('datos.') ? abierto.slice('datos.'.length) : null;
  return (
    <>
      <header className="be-cabeza">
        <div className="be-admin-con-ayuda">
          <h1>Pedidos de datos</h1>
          <ExplicacionAPedido nombre="Qué plazos hay" lugar="esquina" conCartel={false}>
            La Ley 25.326 da diez días corridos para decir qué datos hay y cinco días hábiles para corregirlos o borrarlos. El vencimiento de cada pedido ya lo tiene en cuenta.
          </ExplicacionAPedido>
        </div>
      </header>
      <div className="be-filtros">
        <Segmento
          etiqueta="Cuáles se miran"
          valor={filtros.estado}
          opciones={ESTADOS_DE_LOS_PEDIDOS.map((e) => ({ valor: e, texto: ESTADO[e].texto, ...(e === 'por-responder' && esperan ? { cuantas: esperan.n, alMenos: esperan.alMenos } : {}) }))}
          alElegir={(estado) => filtrar(() => ({ estado }))}
        />
      </div>
      <ListaLeida lista={lista} que="los pedidos de datos" vacio={<p className="be-vacio">{vacio}</p>}>
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((p) => {
              const c = deUnPedidoDeDatos(p, hoy);
              const cosa = p.state === 'RECEIVED' ? c : { ...c, apuro: null, accion: 'Ver', cuando: `${p.state === 'RESOLVED' ? 'hecho' : 'no se pudo'}${p.resolvedAt ? `, ${dia(p.resolvedAt)}` : ''}` };
              return <Renglon key={p.requestId} cosa={cosa} conIcono={false} abierto={p.requestId === id} alAbrir={abrir} />;
            })}
          </ul>
        )}
      </ListaLeida>
      {id ? <PedidoDeDatosAbierto id={id} lista={lista} hoy={hoy} alCerrar={cerrar} /> : null}
    </>
  );
}
