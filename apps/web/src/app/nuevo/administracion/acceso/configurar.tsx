'use client';

/**
 * Configurar el autenticador, en dos pasos: demostrar que sos vos y cargar BE en la aplicación de códigos.
 * - **La primera vez,** con el código de incorporación que dio el operador: es una página, antes de entrar.
 * - **Para reemplazarlo,** con la contraseña, desde «Seguridad de tu acceso»: es una ventana. El de antes vale hasta confirmar el nuevo.
 * Al confirmar, BE da los códigos de recuperación, que se ven una sola vez (`codigos.tsx`).
 */
import { COPY_ADMINISTRACION, normalizarCodigoDeIncorporacion, normalizarCodigoDelAutenticador, type ConfiguracionDelAutenticadorResponse } from '@be/domain';
import { useEffect, useId, useState } from 'react';
import { CodigoQr } from '../../../../components/codigo-qr';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { horaDelDia } from '../../../../lib/formato';
import { useAdministracion } from '../../../../lib/sesion-administrativa';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { useCerrarLaSesion } from '../usar-cerrar-la-sesion';
import { CampoDeAcceso } from './campo-de-acceso';
import { useUnPaso } from './usar-un-paso';

const C = COPY_ADMINISTRACION.configuracion;
const S = COPY_ADMINISTRACION.segundoFactor;
type PorCargar = ConfiguracionDelAutenticadorResponse['data'];

function usePasos(conCodigo: boolean, alTerminar: () => void) {
  const { segundoFactor, mostrarCodigos, avisar } = useAdministracion();
  const [porCargar, setPorCargar] = useState<PorCargar | null>(null);
  const [vencio, setVencio] = useState(false);
  const primero = useUnPaso({
    forma: (escrito) => (conCodigo ? (normalizarCodigoDeIncorporacion(escrito) ? null : C.formaIncorporacion) : escrito ? null : COPY_ADMINISTRACION.seguridad.faltaContrasena),
    mandar: (token, escrito) => apiAdministrativa.iniciarConfiguracion(token, conCodigo ? { codigoDeIncorporacion: escrito } : { contrasena: escrito }),
    alValer: ({ data }) => {
      setVencio(false);
      setPorCargar(data);
    },
  });
  const segundo = useUnPaso({
    forma: (escrito) => (normalizarCodigoDelAutenticador(escrito) ? null : S.formaInvalida),
    mandar: (token, escrito) => apiAdministrativa.confirmarConfiguracion(token, escrito),
    alValer: ({ data }) => {
      if (!conCodigo) avisar(C.reemplazado);
      mostrarCodigos(data.recoveryCodes);
      segundoFactor(data.secondFactor);
      alTerminar();
    },
    // Lo que se había empezado ya no vale: se vuelve al primer paso, y ahí se dice.
    alFallar: (n) => {
      if (n.falla !== C.vencida) return;
      setPorCargar(null);
      setVencio(true);
    },
    siYaNoCorresponde: C.vencida,
  });
  const { campo } = porCargar ? segundo : primero;
  useEffect(() => campo.current?.focus(), [campo]);
  return { porCargar, primero, segundo, falla: porCargar ? segundo.falla : (primero.falla ?? (vencio ? C.vencida : null)) };
}

function Pasos({ conCodigo, pasos: { porCargar, primero, segundo, falla } }: { conCodigo: boolean; pasos: ReturnType<typeof usePasos> }) {
  if (!porCargar)
    return (
      <>
        {falla ? <Falla texto={falla} /> : null}
        <p className="be-nota">{conCodigo ? C.paso1 : C.reemplazarAyuda}</p>
        <CampoDeAcceso
          que={conCodigo ? 'codigo' : 'contrasena'}
          etiqueta={conCodigo ? C.campoIncorporacion : COPY_ADMINISTRACION.entrada.contrasena}
          valor={primero.escrito}
          alCambiar={primero.escribir}
          error={primero.error}
          enviando={primero.enviando}
          referencia={primero.campo}
        />
      </>
    );
  return (
    <>
      {falla ? <Falla texto={falla} /> : null}
      <p className="be-nota">{C.paso2}</p>
      <div className="be-admin-qr">
        <CodigoQr texto={porCargar.otpauthUri} etiqueta={C.etiquetaQr} tamano={176} />
        <dl className="be-datos">
          <div>
            <dt>{C.clave}</dt>
            <dd className="be-admin-clave">{porCargar.secret.replace(/=+$/, '').match(/.{1,4}/g)?.join(' ')}</dd>
          </div>
          <div>
            <dt>{C.cuenta(porCargar.accountName, porCargar.issuer)}</dt>
            <dd>{C.datosDeLaClave}</dd>
          </div>
        </dl>
      </div>
      <CampoDeAcceso que="autenticador" etiqueta={S.campo} ayuda={C.paso3} valor={segundo.escrito} alCambiar={segundo.escribir} error={segundo.error} enviando={segundo.enviando} referencia={segundo.campo} />
      <p className="be-nota">{C.vence(horaDelDia(new Date(porCargar.expiresAt)))}</p>
    </>
  );
}

export function ConfigurarElAutenticador() {
  const { sesion } = useAdministracion();
  const { cerrar, cerrando, problema } = useCerrarLaSesion();
  const pasos = usePasos(true, () => {});
  const paso = pasos.porCargar ? pasos.segundo : pasos.primero;
  const plazo = sesion?.segundoFactor.state === 'ENROLLMENT_REQUIRED' ? sesion.segundoFactor.deadline : null;
  return (
    <section className="be-admin-entrada">
      <h1>{C.titulo}</h1>
      <p className="be-nota">
        {C.queEs} {plazo ? S.plazo(horaDelDia(new Date(plazo))) : ''}
      </p>
      <form className="be-formulario" onSubmit={paso.enviar} noValidate>
        <Pasos conCodigo pasos={pasos} />
        {problema ? <Falla texto={problema} /> : null}
        <button type="submit" className="be-boton" aria-disabled={paso.enviando || undefined} aria-busy={paso.enviando}>
          {paso.enviando ? S.confirmando : pasos.porCargar ? S.confirmar : C.continuar}
        </button>
        <div className="be-admin-salidas">
          <button type="button" className="be-boton be-boton--quieto" onClick={() => void cerrar()} aria-busy={cerrando}>
            {cerrando ? COPY_ADMINISTRACION.sesion.cerrando : COPY_ADMINISTRACION.sesion.cerrar}
          </button>
        </div>
      </form>
    </section>
  );
}

export function ReemplazarElAutenticador({ alCerrar }: { alCerrar: () => void }) {
  const id = useId();
  const pasos = usePasos(false, alCerrar);
  const paso = pasos.porCargar ? pasos.segundo : pasos.primero;
  return (
    <Ventana
      titulo={C.reemplazar}
      ancho="chica"
      enviando={paso.enviando}
      queMuestra={pasos.porCargar ? 'cargar' : 'contrasena'}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={paso.enviando || undefined} aria-busy={paso.enviando}>
            {paso.enviando ? S.confirmando : pasos.porCargar ? S.confirmar : C.continuar}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={paso.enviar} noValidate>
        <Pasos conCodigo={false} pasos={pasos} />
      </form>
    </Ventana>
  );
}
