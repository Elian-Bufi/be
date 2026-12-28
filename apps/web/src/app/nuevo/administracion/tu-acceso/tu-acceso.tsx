'use client';

/**
 * La seguridad de tu acceso: hasta cuándo vale la sesión, los códigos de recuperación que te quedan y el autenticador. Cambiar
 * cualquiera de los dos pide la contraseña otra vez.
 */
import { COPY_ADMINISTRACION } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { dia, horaDelDia } from '../../../../lib/formato';
import { useTuAcceso } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { GenerarCodigos } from '../acceso/codigos';
import { ReemplazarElAutenticador } from '../acceso/configurar';

const S = COPY_ADMINISTRACION.seguridad;
const POCOS = 3;

export function TuAcceso() {
  const { lectura, releer } = useTuAcceso();
  const [encima, setEncima] = useState<'codigos' | 'autenticador' | null>(null);
  const acceso = lectura.tipo === 'lista' ? lectura.valor : null;
  const quedan = acceso?.recoveryCodesRemaining ?? null;
  const vence = acceso ? new Date(acceso.session.expiresAt) : null;
  return (
    <>
      <header className="be-cabeza">
        <h1>{S.titulo}</h1>
      </header>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, S.noLeida)} reintentar={() => releer(true)} /> : null}
      <div className="be-admin-columna">
        <Cosa titulo="Tu sesión">
          {vence ? <p>{S.sesionVence(dia(vence.toISOString()), horaDelDia(vence))}</p> : null}
          <p className="be-nota">{S.vigencia}</p>
        </Cosa>
        <Cosa titulo={S.codigosVigentes} boton={COPY_ADMINISTRACION.codigos.regenerar} alTocar={() => setEncima('codigos')}>
          {quedan === null ? null : (
            <p data-pocos={quedan <= POCOS ? '' : undefined}>
              {S.restantes(quedan)}
              {quedan <= POCOS ? ' Generá unos nuevos.' : ''}
            </p>
          )}
          <p className="be-nota">Cada uno sirve una sola vez, para entrar si perdés el autenticador.</p>
        </Cosa>
        <Cosa titulo={S.autenticador} boton={COPY_ADMINISTRACION.configuracion.reemplazar} alTocar={() => setEncima('autenticador')}>
          <p className="be-nota">{S.autenticadorAyuda}</p>
        </Cosa>
        <Cosa titulo="Si perdés el acceso">
          <p className="be-nota">{S.perdiste}</p>
        </Cosa>
      </div>
      {encima === 'codigos' ? <GenerarCodigos alCerrar={() => setEncima(null)} /> : null}
      {encima === 'autenticador' ? <ReemplazarElAutenticador alCerrar={() => setEncima(null)} /> : null}
    </>
  );
}

function Cosa({ titulo, boton, alTocar, children }: { titulo: string; boton?: string; alTocar?: () => void; children: ReactNode }) {
  return (
    <section className="be-admin-cosa">
      <div>
        <h2>{titulo}</h2>
        {children}
      </div>
      {boton ? (
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alTocar}>
          {boton}
        </button>
      ) : null}
    </section>
  );
}
