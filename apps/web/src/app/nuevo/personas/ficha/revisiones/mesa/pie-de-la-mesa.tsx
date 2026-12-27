'use client';

/**
 * El pie de lo que se escribe: cómo va el guardado, descartar y registrar.
 * - **Registrar y aplicar son dos actos,** y se pueden hacer de una vez: el botón dice qué hace con lo que se decidió. «Solo registrar»
 *   la deja escrita y sin aplicar.
 * - **Cerrar el seguimiento no va de una vez:** se registra, y la revisión abierta pregunta antes de cerrarlo.
 * - **Nada dice que quedó guardado antes de que BE lo confirme.**
 */
import type { ReactNode } from 'react';
import { horaEnZona } from '../../../../../../lib/formato';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import type { Resultado } from '../lectura';
import type { FotoDelBorrador } from './borrador';
import { enPocasPalabras, type LoEscrito } from './reglas';

const Y_APLICARLA: Readonly<Partial<Record<Resultado, string>>> = {
  MAINTAIN: 'Registrar y seguir con el plan',
  ADJUST: 'Registrar y preparar el plan',
  REPLACE: 'Registrar y preparar el plan',
  CHANGE_OBJECTIVE: 'Registrar y emitir el objetivo',
  RESCHEDULE_REVIEW: 'Registrar y acordar la fecha',
};

function comoVa<M>({ como, rechazo, guardadoA, escrito }: FotoDelBorrador<M>, zona: string, vacio: boolean): string {
  if (como === 'aca') return vacio ? '' : 'Queda en esta pestaña hasta que la registres.';
  if (como === 'no-se-pudo') return `No se pudo guardar el borrador. ${rechazo ?? 'Se vuelve a intentar solo.'}`;
  if (como === 'guardando' || como === 'pendiente') return 'Guardando el borrador…';
  return guardadoA && escrito ? `Borrador guardado a las ${horaEnZona(guardadoA, zona)}.` : '';
}

export function PieDeLaMesa<M>({
  foto,
  zona,
  vacio,
  mandando,
  noSePudo,
  cuantoFalta,
  nombreDe,
  cancelar,
  alRegistrar,
  alDescartar,
  alSeguirConLoDeAca,
  alSeguirConLoOtro,
}: {
  foto: FotoDelBorrador<M>;
  zona: string;
  /** No hay nada escrito: no hay qué descartar. */
  vacio: boolean;
  mandando: boolean;
  /** Lo que contestó BE a la última vez que se quiso registrar. */
  noSePudo: string | null;
  cuantoFalta: number;
  nombreDe: (r: Resultado) => string;
  /** «Cancelar», mientras no se sabe si quedó registrada. */
  cancelar: ReactNode;
  alRegistrar: (yAplicarla: boolean) => void;
  alDescartar: () => void;
  alSeguirConLoDeAca: () => void;
  alSeguirConLoOtro: () => void;
}) {
  const resultado = foto.escrito?.resultado ?? null;
  const yAplicarla = resultado ? (Y_APLICARLA[resultado] ?? null) : null;
  const enDuda = foto.registrando === 'en-duda';
  if (foto.otro) return <Choque otro={foto.otro} noSePudo={noSePudo} zona={zona} nombreDe={nombreDe} alSeguirConLoDeAca={alSeguirConLoDeAca} alSeguirConLoOtro={alSeguirConLoOtro} />;
  return (
    <div className="be-revisar-pie">
      {enDuda || noSePudo ? (
        <p className="be-rev-no-se-pudo" role="alert">
          {enDuda ? 'Se cortó la conexión y no sabemos si quedó registrada. Volvé a intentar: si ya había quedado, no se registra dos veces.' : noSePudo}
        </p>
      ) : cuantoFalta > 0 ? (
        <p className="be-revisar-pie__falta" role="status">
          {cuantoFalta === 1 ? 'Falta una cosa: está marcada.' : `Faltan ${cuantoFalta} cosas: están marcadas.`}
        </p>
      ) : null}
      <div className="be-revisar-pie__estado" data-vacio={vacio ? '' : undefined}>
        <p className="be-nota" aria-live="polite" data-falla={foto.como === 'no-se-pudo' ? '' : undefined}>
          {comoVa(foto, zona, vacio)}
        </p>
        {!vacio && !enDuda ? (
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" {...siNoEspera(mandando, alDescartar)}>
            Descartar
          </button>
        ) : null}
      </div>
      <div className="be-revisar-pie__botones">
        {yAplicarla && !enDuda ? (
          <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(mandando, () => alRegistrar(false))}>
            Solo registrar
          </button>
        ) : enDuda ? (
          cancelar
        ) : null}
        <button type="button" className="be-boton" {...siNoEspera(mandando, () => alRegistrar(yAplicarla !== null))}>
          {mandando ? 'Registrando…' : enDuda ? 'Volver a intentar' : (yAplicarla ?? 'Registrar la revisión')}
        </button>
      </div>
    </div>
  );
}

/** Otra pestaña, u otra computadora, guardó en el medio. */
function Choque({ otro, noSePudo, zona, nombreDe, alSeguirConLoDeAca, alSeguirConLoOtro }: { otro: { readonly escrito: LoEscrito | null; readonly guardadoA: string | null }; noSePudo: string | null; zona: string; nombreDe: (r: Resultado) => string; alSeguirConLoDeAca: () => void; alSeguirConLoOtro: () => void }) {
  return (
    <div className="be-revisar-pie" role="alert">
      <p>
        {otro.escrito ? (
          <>
            <strong>Este borrador se guardó desde otro lado{otro.guardadoA ? ` a las ${horaEnZona(otro.guardadoA, zona)}` : ''}.</strong> Tiene {enPocasPalabras(otro.escrito, nombreDe)}. Lo que escribiste acá todavía no se guardó.
          </>
        ) : (
          <>
            <strong>Este borrador ya no está.</strong> Se descartó o se registró desde otro lado: si ya la registraste, no hace falta otra. Lo que escribiste acá sigue a la vista.
          </>
        )}
      </p>
      {noSePudo ? <p className="be-nota">{noSePudo}</p> : null}
      <div className="be-revisar-pie__botones">
        <button type="button" className="be-boton be-boton--secundario" onClick={alSeguirConLoOtro}>
          {otro.escrito ? 'Usar lo otro' : 'Empezar de nuevo'}
        </button>
        <button type="button" className="be-boton" onClick={alSeguirConLoDeAca}>
          {otro.escrito ? 'Quedarme con lo de acá' : 'Seguir con lo de acá'}
        </button>
      </div>
    </div>
  );
}
