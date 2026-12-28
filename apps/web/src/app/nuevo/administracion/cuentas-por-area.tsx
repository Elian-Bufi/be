'use client';

/** Cuántas cuentas hay en cada área: solo cantidades, nunca quiénes. Quien tiene dos áreas cuenta en las dos, y abajo una sola vez. */
import { COPY_ADMINISTRACION, ETIQUETA_DE_ALCANCE, numero } from '@be/domain';
import { ExplicacionAPedido } from '../../../components/explicacion-a-pedido';
import { horaDelDia } from '../../../lib/formato';
import { useCuentasPorArea } from '../datos/administracion';
import { textoDelPorQue } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { IconoDelAlcance } from './situacion';

const C = COPY_ADMINISTRACION.cuentasPorArea;

export function CuentasPorArea() {
  const { lectura, releer } = useCuentasPorArea();
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, C.noLeida)} reintentar={() => releer(true)} />;
  const cuentas = lectura.tipo === 'lista' ? lectura.valor : null;
  return (
    <section className="be-admin-cuentas" aria-labelledby="cuentas-por-area" aria-busy={!cuentas}>
      <div className="be-admin-con-ayuda">
        <h2 id="cuentas-por-area">{C.titulo}</h2>
        <ExplicacionAPedido nombre="A quién se cuenta" lugar="esquina" conCartel={false}>
          {C.definicion}
        </ExplicacionAPedido>
      </div>
      {cuentas ? (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">
                  <span className="visualmente-oculto">{C.area}</span>
                </th>
                <th scope="col">{C.personas}</th>
                <th scope="col">{C.profesionales}</th>
              </tr>
            </thead>
            <tbody>
              {cuentas.scopes.map((a) => (
                <tr key={a.scope}>
                  <th scope="row">
                    <span>
                      <IconoDelAlcance alcance={a.scope} />
                      {ETIQUETA_DE_ALCANCE[a.scope]}
                    </span>
                  </th>
                  <td>{numero(a.people)}</td>
                  <td>{numero(a.professionals)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Sin repetir</th>
                <td>{numero(cuentas.distinct.people)}</td>
                <td>{numero(cuentas.distinct.professionals)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="be-nota">
            {C.alMomento(horaDelDia(new Date(cuentas.asOf)))}
            {lectura.tipo === 'lista' && lectura.sinActualizar ? ' No se pudo volver a contar.' : ''}
          </p>
        </>
      ) : (
        <span className="be-espera be-admin-cuentas__que-vienen" />
      )}
    </section>
  );
}
