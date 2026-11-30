'use client';

/**
 * El checkout del proveedor simulado (API-SUS-07 y 08): lo que vería el comprador en Mercado Pago —qué se paga, cuánto y
 * cada cuánto— con «Aprobar el pago» y «Rechazar el pago». Dice arriba que es modo prueba y que no mueve dinero. Después de
 * decidir, «Volver a BE» lleva a la dirección de retorno (la de «Tu suscripción», que consulta el estado sola).
 */
import { COPY, COPY_SUSCRIPCIONES, precioEnPalabras, type PagoSimuladoResponse } from '@be/domain';
import { useEffect, useState } from 'react';
import { Cargando } from '../../components/estados';
import { Aviso } from '../../components/formulario';
import { Icono } from '../../components/icono';
import { api } from '../../lib/api';

const P = COPY_SUSCRIPCIONES.pagoSimulado;
type Pago = PagoSimuladoResponse['data'];

export function PagoDePrueba() {
  const [id, setId] = useState<string | null>(null);
  const [pago, setPago] = useState<Pago | 'no-encontrado' | 'falla' | null>(null);
  const [decidiendo, setDecidiendo] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);

  useEffect(() => {
    const leido = new URLSearchParams(window.location.search).get('id');
    setId(leido);
    if (!leido) return setPago('no-encontrado');
    void api.pagoSimulado(leido).then((r) => setPago(r.ok ? r.datos.data : r.tipo === 'API' && r.status === 404 ? 'no-encontrado' : 'falla'));
  }, []);

  async function decidir(decision: 'APPROVE' | 'REJECT') {
    if (!id || decidiendo) return;
    setDecidiendo(true);
    setProblema(null);
    const r = await api.decidirPagoSimulado(id, { decision });
    setDecidiendo(false);
    if (r.ok) return setPago(r.datos.data);
    setProblema(r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION' ? P.cancelado : COPY.noDisponible);
  }

  if (pago === null) return <Cargando />;
  return (
    <div className="pago-de-prueba" data-pago-de-prueba>
      <p className="pago-de-prueba__marca">
        <Icono nombre="candado" tamano={18} />
        {P.marca}
      </p>
      <h1>{P.titulo}</h1>
      <div className="aviso-de-modo-prueba" role="note" data-modo-prueba>
        <Icono nombre="info" tamano={18} />
        <p>
          <strong>{COPY_SUSCRIPCIONES.modoPrueba}</strong> <span className="nota">{P.bajada}</span>
        </p>
      </div>
      {pago === 'no-encontrado' ? <p>{P.noEncontrado}</p> : null}
      {pago === 'falla' ? <p role="alert">{COPY.noDisponible}</p> : null}
      {typeof pago === 'object' ? (
        <section className="panel pago-de-prueba__detalle">
          <h2>{P.queSePaga}</h2>
          <p className="pago-de-prueba__motivo">{pago.reason}</p>
          <p className="pago-de-prueba__monto">
            <strong>{precioEnPalabras(pago.amount, pago.monthsPerCharge)}</strong>
          </p>
          <p className="nota" role="status" data-estado-del-pago={pago.state}>
            {pago.state === 'APPROVED' ? P.aprobado : pago.state === 'REJECTED' ? P.rechazado : pago.state === 'CANCELLED' ? P.cancelado : ''}
          </p>
          {problema ? (
            <Aviso tipo="error">
              <p>{problema}</p>
            </Aviso>
          ) : null}
          {pago.state === 'PENDING' || pago.state === 'REJECTED' ? (
            <div className="acciones">
              <button type="button" className="boton boton--primario" onClick={() => void decidir('APPROVE')} disabled={decidiendo} data-aprobar>
                {decidiendo ? P.decidiendo : P.aprobar}
              </button>
              <button type="button" className="boton boton--secundario" onClick={() => void decidir('REJECT')} disabled={decidiendo} data-rechazar>
                {P.rechazar}
              </button>
            </div>
          ) : null}
          {pago.returnUrl && pago.state !== 'PENDING' ? (
            <div className="acciones">
              {/* Como la back_url de Mercado Pago: se vuelve a BE con una navegación completa (la sesión se reanuda sola). */}
              <button type="button" className="boton boton--secundario" onClick={() => window.location.assign(pago.returnUrl as string)} data-volver-a-be>
                <Icono nombre="volver" tamano={18} />
                {P.volver}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
