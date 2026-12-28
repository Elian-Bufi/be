'use client';

/**
 * Cambiar la contraseña sin irse de la página: se pide un código, se escribe con la contraseña nueva y se sigue adentro.
 * - **Mientras BE no mande correos,** el código lo da Administración, y al darlo se cierran todas las sesiones, esta también. Se dice
 *   antes, con la dirección a la que escribir y por dónde se sigue: al volver a la pestaña, la compuerta de la sesión pide entrar.
 * - El código que se pidió sirve aunque la ventana se cierre: al volver a abrirla se escribe, sin pedir otro.
 * - **Si no se sabe si cambió,** la duda queda aunque se cierre el cartel o se toque un campo: antes de mandar otro se prueba entrar.
 * - Cambiarla cierra las sesiones de todos lados y apaga las claves de conexión: se dice antes y, si había alguna, después. En esta se vuelve a entrar sola; si eso falla, se dice y se entra a mano.
 */
import { COPY_AYUDA, COPY_RECUPERACION as R, normalizarCodigoDeRecuperacionDeAcceso, type IniciarSesionResponse } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { cambiarLaClave, elCodigoYaPedido, pedirElCodigo, useCanalDeContacto, type CodigoPedido } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { CampoDeClave } from './campo-de-clave';
import { cuantoFalta } from './lectura';

const SIN_SABER_SI_CAMBIO = {
  preguntaAlCerrar: '¿Cerrar sin saber si cambió?',
  explicacionAlCerrar: 'Tu contraseña puede ser ya la nueva. Si BE te pide entrar, probá primero con esa.',
  seguirEditando: 'Volver',
  cerrarSinGuardar: 'Cerrar igual',
} as const;

export function CambiarLaClave({
  token,
  sesionPerdida,
  correo,
  alCambiarla,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  correo: string;
  /** `null`: quedó cambiada, pero hay que entrar a mano. */
  alCambiarla: (sesion: IniciarSesionResponse | null, habiaClaves: boolean, esLaDeAntes: boolean) => void;
  alCerrar: (enDuda: boolean) => void;
}) {
  const id = useId();
  const [pedido, setPedido] = useState<CodigoPedido | null>(() => elCodigoYaPedido(correo));
  const [codigo, setCodigo] = useState('');
  const [nueva, setNueva] = useState('');
  const [error, setError] = useState<{ readonly de: 'codigo' | 'nueva'; readonly dice: string } | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  /** La contraseña que se mandó y no se sabe si quedó. */
  const [enDuda, setEnDuda] = useState<string | null>(null);
  const [novedad, setNovedad] = useState<string | null>(null);
  const campoDelCodigo = useRef<HTMLInputElement>(null);
  const campoDeLaNueva = useRef<HTMLInputElement>(null);
  const { guardando, guardar } = useGuardar();
  const largo = cuantoFalta(nueva);

  const pedir = async (otro: boolean) => {
    setFalla(null);
    setError(null);
    const r = await guardar(() => pedirElCodigo(correo));
    if ('noSePudo' in r) return setFalla(r.noSePudo);
    setPedido(r);
    if (otro) setCodigo('');
    setNovedad(otro ? R.otroPedido[r.entrega] : null);
  };
  const marcar = (de: 'codigo' | 'nueva', dice: string) => {
    setError({ de, dice });
    (de === 'codigo' ? campoDelCodigo : campoDeLaNueva).current?.focus();
  };
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!pedido) return pedir(false);
    setFalla(null);
    setError(null);
    const limpio = normalizarCodigoDeRecuperacionDeAcceso(codigo);
    if (!limpio) return marcar('codigo', codigo.trim() ? R.codigoMalEscrito : R.codigoFalta);
    if (!largo.alcanza) return marcar('nueva', largo.dice);
    const r = await guardar(() => cambiarLaClave(correo, pedido, limpio, nueva, enDuda));
    if ('cambio' in r) return alCambiarla(r.sesion, r.claves, r.esLaDeAntes);
    setEnDuda('campo' in r ? null : r.mandada);
    if ('campo' in r) return marcar(r.de, r.campo);
    setFalla(r.noSePudo);
  };

  return (
    <Ventana
      titulo="Cambiar tu contraseña"
      bajada={pedido ? null : 'Se confirma que sos vos con un código, se cierran las sesiones de los demás equipos y dejan de servir las claves de los asistentes que hayas conectado.'}
      ancho="chica"
      enviando={guardando}
      sinGuardar={codigo.trim() || nueva || enDuda !== null ? 'tu contraseña nueva' : null}
      alPerderlo={enDuda === null ? undefined : SIN_SABER_SI_CAMBIO}
      queMuestra={pedido ? 'codigo' : 'pedir'}
      alCerrar={() => alCerrar(enDuda !== null)}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {pedido ? (guardando ? 'Cambiando…' : 'Cambiar la contraseña') : guardando ? R.pidiendo : 'Seguir'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
        <Novedad dice={novedad} />
        {pedido ? (
          <>
            {pedido.entrega === 'EMAIL' ? <p>Te mandamos un código a {correo}. Puede tardar unos minutos: mirá también el correo no deseado.</p> : <LoDaAdministracion token={token} sesionPerdida={sesionPerdida} correo={correo} />}
            {/* Para el administrador de contraseñas: de quién es la que se guarda. */}
            <input type="email" name="username" autoComplete="username" value={correo} readOnly hidden />
            <Campo
              etiqueta={R.codigo}
              ayuda={R.codigoAyuda}
              error={error?.de === 'codigo' ? error.dice : null}
              valor={codigo}
              alCambiar={(v) => {
                setCodigo(v);
                setError(null);
              }}
              maximo={40}
              referencia={campoDelCodigo}
              deshabilitado={guardando}
            />
            <CampoDeClave
              etiqueta={R.contrasenaNueva}
              ayuda={error?.de === 'nueva' ? null : largo.dice}
              error={error?.de === 'nueva' ? error.dice : null}
              valor={nueva}
              alCambiar={(v) => {
                setNueva(v);
                setError(null);
              }}
              nueva
              referencia={campoDeLaNueva}
              deshabilitado={guardando}
            />
            <button type="button" className="be-boton be-boton--quieto be-boton--compacto be-cuenta2__solo" {...siNoEspera(guardando, () => void pedir(true))}>
              {R.pedirOtro}
            </button>
          </>
        ) : (
          <p>
            Tu cuenta es <strong>{correo}</strong>. En el próximo paso escribís el código y la contraseña nueva; si ya tenés el código, también es por ahí.
          </p>
        )}
      </form>
    </Ventana>
  );
}

function LoDaAdministracion({ token, sesionPerdida, correo }: { token: string; sesionPerdida: SesionPerdida; correo: string }) {
  const { lectura } = useCanalDeContacto(token, sesionPerdida);
  const direccion = lectura.tipo === 'lista' ? lectura.valor.supportEmail : null;
  return (
    <>
      <p>
        BE todavía no manda códigos por correo: te lo da Administración, y vale 24 horas.{' '}
        {direccion ? (
          <>
            Pedilo escribiendo desde {correo} a <a href={`mailto:${direccion}?subject=${encodeURIComponent(COPY_AYUDA.soporte.asunto)}`}>{direccion}</a>. Si ya lo tenés, escribilo acá.
          </>
        ) : (
          'Pedilo con «Avisar un problema», en Tu cuenta. Si ya lo tenés, escribilo acá.'
        )}
      </p>
      <p className="be-nota">Al dártelo se cierran todas tus sesiones, así que BE te va a pedir entrar: tocá «¿Olvidaste tu contraseña?» y escribí ahí el código.</p>
    </>
  );
}
