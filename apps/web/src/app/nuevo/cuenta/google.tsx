'use client';

/**
 * Entrar también con Google, o dejar de hacerlo.
 * - **Vincular:** la cuenta se elige en la ventana de Google y se confirma con la contraseña de BE. Si es de otro correo, se dicen los
 *   dos y se pregunta. Sin el botón de Google cargado, se dice.
 * - **Desvincular** se confirma: BE puede pedir volver a entrar.
 */
import { COPY_METODOS_DE_ACCESO as M } from '@be/domain';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { CLIENT_ID_WEB_DE_GOOGLE, dibujarBotonDeGoogle } from '../../../lib/google';
import { desvincularGoogle, vincularGoogle } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { CampoDeClave } from './campo-de-clave';
import { VolverAEntrar } from './volver-a-entrar';

export function VincularGoogle({
  token,
  sesionPerdida,
  correo,
  deAntes,
  alGuardar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  correo: string;
  /** La que se desvinculó: es la única que se puede volver a vincular. */
  deAntes: string | null;
  alGuardar: (aviso: string) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const [idToken, setIdToken] = useState<string | null>(null);
  const [clave, setClave] = useState('');
  const [otroCorreo, setOtroCorreo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const { guardando, guardar } = useGuardar();

  const elegirOtra = () => {
    setIdToken(null);
    setOtroCorreo(null);
    setFalla(null);
    setError(null);
  };
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando || !idToken) return;
    setFalla(null);
    setError(null);
    if (!clave) {
      setError(M.contrasenaRequerida);
      return campo.current?.focus();
    }
    const r = await guardar(() => vincularGoogle(token, sesionPerdida, idToken, clave, otroCorreo !== null));
    if (!r) return;
    if ('quedo' in r) return alGuardar(M.vinculada);
    if ('otroCorreo' in r) return setOtroCorreo(r.otroCorreo);
    if ('campo' in r) {
      setOtroCorreo(null);
      return setError(r.campo);
    }
    setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
  };

  return (
    <Ventana
      titulo={otroCorreo ? M.correoDistintoTitulo : 'Entrar también con Google'}
      bajada={otroCorreo ? null : M.queEs}
      ancho="chica"
      enviando={guardando}
      sinGuardar={idToken ? 'tu cuenta de Google' : null}
      enDuda={falla?.enDuda ?? false}
      queMuestra={otroCorreo ? 'otro-correo' : idToken ? 'clave' : 'elegir'}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {idToken ? (
            <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
              {guardando ? M.vinculando : otroCorreo ? 'Es mía: vincularla' : M.vincular}
            </button>
          ) : null}
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla.texto} alCerrar={() => setFalla(null)} /> : null}
        {!idToken ? (
          <>
            <p>Elegí la cuenta de Google. Después confirmás con tu contraseña de BE.</p>
            {deAntes ? <p className="be-nota">{M.volverAVincular(deAntes)}</p> : null}
            {CLIENT_ID_WEB_DE_GOOGLE ? <ElBotonDeGoogle clientId={CLIENT_ID_WEB_DE_GOOGLE} alRecibir={setIdToken} /> : <Falla texto={M.sinGoogle} />}
          </>
        ) : otroCorreo ? (
          <p>{M.correoDistintoTexto(otroCorreo, correo)}</p>
        ) : (
          <CampoDeClave
            etiqueta={M.contrasena}
            error={error}
            valor={clave}
            alCambiar={(v) => {
              setClave(v);
              setError(null);
            }}
            referencia={campo}
            deshabilitado={guardando}
          />
        )}
        {idToken ? (
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto be-cuenta2__solo" {...siNoEspera(guardando, elegirOtra)}>
            {M.elegirOtra}
          </button>
        ) : null}
      </form>
    </Ventana>
  );
}

/** El botón lo dibuja Google. Sin él (un bloqueador, sin red) no hay cómo elegir la cuenta: se dice y se puede volver a probar. */
function ElBotonDeGoogle({ clientId, alRecibir }: { clientId: string; alRecibir: (idToken: string) => void }) {
  const lugar = useRef<HTMLDivElement>(null);
  const [intento, setIntento] = useState(0);
  const [fallo, setFallo] = useState(false);
  const recibir = useRef(alRecibir);
  recibir.current = alRecibir;
  useEffect(() => {
    const el = lugar.current;
    if (!el) return;
    let vigente = true;
    let retirar: (() => void) | null = null;
    dibujarBotonDeGoogle(clientId, el, (t) => recibir.current(t)).then(
      (alRetirar) => {
        if (vigente) retirar = alRetirar;
        else alRetirar();
      },
      () => (vigente ? setFallo(true) : undefined),
    );
    return () => {
      vigente = false;
      retirar?.();
    };
  }, [clientId, intento]);
  return (
    <>
      <div ref={lugar} className="be-cuenta2__google" />
      {fallo ? (
        <Falla
          texto="No se pudo cargar el botón de Google."
          reintentar={() => {
            setFallo(false);
            setIntento((n) => n + 1);
          }}
        />
      ) : null}
    </>
  );
}

export function DesvincularGoogle({
  token,
  sesionPerdida,
  metodoId,
  alGuardar,
  alVolverAEntrar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  metodoId: string;
  alGuardar: (aviso: string) => void;
  alVolverAEntrar: () => void;
  alCerrar: () => void;
}) {
  const [falla, setFalla] = useState<string | null>(null);
  const [hayQueEntrar, setHayQueEntrar] = useState(false);
  const { guardando, guardar } = useGuardar();
  const mandar = async () => {
    setFalla(null);
    const r = await guardar(() => desvincularGoogle(token, sesionPerdida, metodoId));
    if (!r) return;
    if ('quedo' in r) return alGuardar('Google ya no entra a tu cuenta. Si no fuiste vos quien la vinculó, cambiá tu contraseña.');
    if ('volverAEntrar' in r) return setHayQueEntrar(true);
    setFalla(r.noSePudo);
  };
  return (
    <Ventana
      titulo="¿Dejar de entrar con Google?"
      ancho="chica"
      enviando={guardando}
      queMuestra={hayQueEntrar ? 'entrar' : 'desvincular'}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {hayQueEntrar ? null : (
            <button type="button" className="be-boton" {...siNoEspera(guardando, () => void mandar())}>
              {guardando ? M.desvinculando : M.desvincular}
            </button>
          )}
        </>
      }
    >
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      {hayQueEntrar ? <VolverAEntrar para="desvincular Google" alTocar={alVolverAEntrar} /> : <p>Seguís entrando con tu correo y tu contraseña, y tu cuenta no cambia.</p>}
    </Ventana>
  );
}
