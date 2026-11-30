/**
 * WP-SUSCRIPCIONES (DL-206) · las piezas que comparten «Tu suscripción» y lo comercial de Administración:
 * - el chip del estado de una suscripción: la palabra y un ícono (ningún color dice «bien» o «mal»; GUIA-UX-UI I.6);
 * - el aviso del modo prueba: «Modo prueba: no se cobra dinero real.» y, sin Mercado Pago, que el pago es simulado.
 */
import { COPY_SUSCRIPCIONES, ESTADO_DE_SUSCRIPCION_EN_PALABRAS, type ConfiguracionDePagos, type EstadoDeSuscripcion } from '@be/domain';
import { Icono } from './icono';

export function ChipDeEstado({ estado }: { estado: EstadoDeSuscripcion }) {
  const icono = estado === 'ACTIVE' ? 'tilde' : estado === 'PENDING' ? 'espera' : estado === 'PAUSED' ? 'pendientes' : 'cerrar';
  return (
    <span className={`chip-de-estado chip-de-estado--${estado.toLowerCase()}`} data-estado={estado}>
      <Icono nombre={icono} tamano={15} />
      {ESTADO_DE_SUSCRIPCION_EN_PALABRAS[estado]}
    </span>
  );
}

export function AvisoDeModoPrueba({ pagos }: { pagos: ConfiguracionDePagos }) {
  if (pagos.mode !== 'TEST') return null;
  return (
    <div className="aviso-de-modo-prueba" role="note" data-modo-prueba>
      <Icono nombre="info" tamano={18} />
      <p>
        <strong>{COPY_SUSCRIPCIONES.modoPrueba}</strong>
        {pagos.provider === 'SIMULATED' ? <span className="nota"> {COPY_SUSCRIPCIONES.simulado}</span> : null}
      </p>
    </div>
  );
}
