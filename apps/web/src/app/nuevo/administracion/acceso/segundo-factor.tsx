'use client';

/**
 * El segundo factor: el código del autenticador o, si se perdió, uno de recuperación, que sirve una sola vez. Va en dos lugares:
 * - **Al entrar,** en la página, con el plazo que queda para completarlo.
 * - **Después de 15 minutos sin actividad,** en una ventana encima de lo que se estaba haciendo (`CodigoDeNuevo`), que queda tal cual y
 *   tapado: al confirmar se sigue, con el foco donde estaba. No se cierra: sale con el código o cerrando la sesión.
 */
import { COPY_ADMINISTRACION, normalizarCodigoDelAutenticador, normalizarCodigoDeRecuperacion } from '@be/domain';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { horaDelDia } from '../../../../lib/formato';
import { useAdministracion } from '../../../../lib/sesion-administrativa';
import { Falla } from '../../piezas/falla';
import { useCerrarLaSesion } from '../usar-cerrar-la-sesion';
import { CampoDeAcceso } from './campo-de-acceso';
import { useUnPaso } from './usar-un-paso';

const S = COPY_ADMINISTRACION.segundoFactor;
const R = COPY_ADMINISTRACION.recuperacion;
/** Con tres o menos conviene generar otros. */
const POCOS = 3;

function PedirElCodigo({ idDelTitulo, enVentana = false }: { idDelTitulo: string; enVentana?: boolean }) {
  const { sesion, segundoFactor, avisar } = useAdministracion();
  const { cerrar, cerrando, problema } = useCerrarLaSesion();
  const [deRecuperacion, setDeRecuperacion] = useState(false);
  const paso = useUnPaso({
    forma: (escrito) => (deRecuperacion ? (normalizarCodigoDeRecuperacion(escrito) ? null : R.formaInvalida) : normalizarCodigoDelAutenticador(escrito) ? null : S.formaInvalida),
    mandar: (token, escrito) => (deRecuperacion ? apiAdministrativa.usarCodigoDeRecuperacion(token, escrito) : apiAdministrativa.verificarCodigo(token, escrito)),
    alValer: ({ data }) => {
      const quedan = 'recoveryCodesRemaining' in data ? (data.recoveryCodesRemaining as number | null) : null;
      if (deRecuperacion && quedan !== null) avisar([R.despues(quedan), quedan <= POCOS ? R.pocos : ''].join(' ').trim());
      segundoFactor(data.secondFactor);
    },
    // Con el autenticador bloqueado, el camino que queda es un código de recuperación.
    alFallar: (n) => {
      if (n.bloqueado) setDeRecuperacion(true);
    },
  });
  const { campo } = paso;
  useEffect(() => campo.current?.focus(), [campo, deRecuperacion]);
  if (!sesion || sesion.segundoFactor.state !== 'REQUIRED') return null;
  const plazo = sesion.segundoFactor.deadline;
  const Titulo = enVentana ? 'h2' : 'h1';
  return (
    <form className="be-formulario" onSubmit={paso.enviar} noValidate>
      <Titulo id={idDelTitulo}>{deRecuperacion ? R.titulo : S.titulo}</Titulo>
      <p className="be-nota">{plazo === null ? S.porInactividad : S.plazo(horaDelDia(new Date(plazo)))}</p>
      {paso.falla || problema ? <Falla texto={paso.falla ?? problema ?? ''} /> : null}
      <CampoDeAcceso
        key={deRecuperacion ? 'recuperacion' : 'autenticador'}
        que={deRecuperacion ? 'codigo' : 'autenticador'}
        etiqueta={deRecuperacion ? R.campo : S.campo}
        ayuda={deRecuperacion ? R.ayuda : S.ayuda}
        valor={paso.escrito}
        alCambiar={paso.escribir}
        error={paso.error}
        enviando={paso.enviando}
        referencia={campo}
      />
      <button type="submit" className="be-boton" aria-disabled={paso.enviando || undefined} aria-busy={paso.enviando}>
        {paso.enviando ? S.confirmando : S.confirmar}
      </button>
      <div className="be-admin-salidas">
        <button
          type="button"
          className="be-boton be-boton--secundario"
          onClick={() => {
            setDeRecuperacion((r) => !r);
            paso.deNuevo();
          }}
        >
          {deRecuperacion ? S.usarAutenticador : S.usarRecuperacion}
        </button>
        <button type="button" className="be-boton be-boton--quieto" onClick={() => void cerrar()} aria-busy={cerrando}>
          {cerrando ? COPY_ADMINISTRACION.sesion.cerrando : COPY_ADMINISTRACION.sesion.cerrar}
        </button>
      </div>
      {deRecuperacion ? <p className="be-nota">{COPY_ADMINISTRACION.seguridad.perdiste}</p> : null}
    </form>
  );
}

export function SegundoFactor() {
  const id = useId();
  return (
    <section className="be-admin-entrada" aria-labelledby={id}>
      <PedirElCodigo idDelTitulo={id} />
    </section>
  );
}

export function CodigoDeNuevo() {
  const id = useId();
  const cuadro = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = cuadro.current;
    const estaba = document.activeElement;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
      // Lo de atrás recién se destapa: antes de eso no se puede enfocar.
      requestAnimationFrame(() => {
        if (estaba instanceof HTMLElement && estaba.isConnected) estaba.focus();
      });
    };
  }, []);
  return (
    <dialog
      ref={cuadro}
      className="be-ventana be-ventana--chica be-admin-tapa"
      aria-labelledby={id}
      onCancel={(e) => e.preventDefault()}
      // El navegador puede cerrarla igual, con dos Escape seguidos: vuelve a abrirse.
      onClose={() => cuadro.current?.isConnected && !cuadro.current.open && cuadro.current.showModal()}
    >
      <div className="be-ventana__cuerpo">
        <PedirElCodigo idDelTitulo={id} enVentana />
      </div>
    </dialog>
  );
}
