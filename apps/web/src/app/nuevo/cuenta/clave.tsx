'use client';

/**
 * Cambiar la contraseña sin irse de la página: se pide un código, se escribe con la contraseña nueva y se sigue adentro.
 * - **Mientras BE no mande correos,** el código lo da Administración: se dice antes de empezar, con la dirección a la que escribir, y
 *   quien ya lo tiene pasa directo a escribirlo.
 * - Cambiarla cierra las sesiones de todos lados y apaga las claves de conexión: se dice antes y, si había alguna, después. En esta se vuelve a entrar sola; si eso falla, se dice y se entra a mano.
 */
import { COPY_AYUDA, COPY_RECUPERACION as R, normalizarCodigoDeRecuperacion, type IniciarSesionResponse } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { cambiarLaClave, pedirElCodigo, useCanalDeContacto, type CodigoPedido } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { CampoDeClave } from './campo-de-clave';
import { cuantoFalta } from './lectura';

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
  alCambiarla: (sesion: IniciarSesionResponse | null, habiaClaves: boolean) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const [pedido, setPedido] = useState<CodigoPedido | null>(null);
  const [codigo, setCodigo] = useState('');
  const [nueva, setNueva] = useState('');
  const [error, setError] = useState<{ readonly de: 'codigo' | 'nueva'; readonly dice: string } | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const [novedad, setNovedad] = useState<string | null>(null);
  const campoDelCodigo = useRef<HTMLInputElement>(null);
  const campoDeLaNueva = useRef<HTMLInputElement>(null);
  const { guardando, guardar } = useGuardar();
  const largo = cuantoFalta(nueva);

  const pedir = async (otro: boolean) => {
    setFalla(null);
    setError(null);
    const r = await guardar(() => pedirElCodigo(correo));
    if ('noSePudo' in r) return setFalla({ texto: r.noSePudo, enDuda: false });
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
    const limpio = normalizarCodigoDeRecuperacion(codigo);
    if (!limpio) return marcar('codigo', codigo.trim() ? R.codigoMalEscrito : R.codigoFalta);
    if (!largo.alcanza) return marcar('nueva', largo.dice);
    const r = await guardar(() => cambiarLaClave(correo, pedido, limpio, nueva, falla?.enDuda ?? false));
    if ('cambio' in r) return alCambiarla(r.sesion, r.claves);
    if ('campo' in r) return marcar(r.de, r.campo);
    setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
  };

  return (
    <Ventana
      titulo="Cambiar tu contraseña"
      bajada={pedido ? null : 'Se confirma que sos vos con un código, se cierran las sesiones de los demás equipos y dejan de servir las claves de los asistentes que hayas conectado.'}
      ancho="chica"
      enviando={guardando}
      sinGuardar={codigo.trim() || nueva ? 'tu contraseña nueva' : null}
      enDuda={falla?.enDuda ?? false}
      queMuestra={pedido ? 'codigo' : 'pedir'}
      alCerrar={alCerrar}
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
        {falla ? <Falla texto={falla.texto} alCerrar={() => setFalla(null)} /> : null}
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
            Tu cuenta es <strong>{correo}</strong>. En el próximo paso escribís el código y la contraseña nueva.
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
    <p>
      BE todavía no manda códigos por correo: te lo da Administración, y vale 24 horas. Pedilo {direccion ? 'escribiendo ' : 'por el canal de ayuda, escribiendo '}
      desde {correo}
      {direccion ? (
        <>
          {' '}
          a <a href={`mailto:${direccion}?subject=${encodeURIComponent(COPY_AYUDA.soporte.asunto)}`}>{direccion}</a>
        </>
      ) : null}
      . Si ya lo tenés, escribilo acá.
    </p>
  );
}
