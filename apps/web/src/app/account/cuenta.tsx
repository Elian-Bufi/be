'use client';

/**
 * Website `/account` (DL-025 A): Estado · ¿Sos profesional? (DL-210) · Tu nombre · Tu identificador BE · Privacidad · Tus
 * datos · Ayuda y contacto · Avisar un problema (RF-068) · Cómo entrás (RF-004) · Seguridad · Cerrar mi cuenta.
 * - Tu nombre (DL-009 y DL-040, 2026-10-15): el que ven los profesionales con un vínculo vigente. Desde DL-169 (UF-D3)
 *   se cambia, pero no se quita. Una cuenta sin nombre no llega acá: lo completa antes, en «Antes de seguir».
 * - Estado: solo el estado operativo (TEST-RF-006: nunca «habilitado»).
 * - Tu identificador BE (DL-035): lo que el asesorado comparte con el profesional para recibir una solicitud. Por sí
 *   solo no da acceso a nada: el acceso exige vínculo aceptado y consentimiento (RF-021).
 * - Privacidad: resumen de A3 desde CON-05 (`currentConsent: null` = no otorgado). La gestión de A3 y de los
 *   consentimientos a profesionales vive en /account/privacy (WP-03; PROTO-10-ACC-03/04 cierran la mitad A3 de DL-024).
 * - Espacio profesional: el enlace aparece solo si la API informa la capacidad, y no autoriza nada (09v8 ACC-05).
 * - Seguridad: cerrar sesión / cerrar todas, separado de «Cerrar mi cuenta» (10-B02:436-458; 10-B10:297-339).
 * - Cierre (PROTO-10-ACC-06, 10-ADD): explicación → diálogo con consecuencias versionadas → confirmación explícita.
 * Carga con estructura real y sin datos ficticios; error con «Reintentar» (10-B10:343-378).
 */
import {
  CODIGOS_DE_SESION_NO_VALIDA,
  COPY_AYUDA,
  COPY_DEL_NOMBRE,
  COPY_VINCULO,
  ISSUE_DEL_NOMBRE,
  MENSAJE_DE_CAMPO,
  normalizarNombreVisible,
  VERSION_VIGENTE,
  type MeResponse,
  type PerfilPropio,
  type RequisitoDeConsentimientoDeSaludResponse,
} from '@be/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Cargando, ErrorConReintento } from '../../components/estados';
import { FotoDePerfil } from '../../components/foto-de-perfil';
import { Aviso } from '../../components/formulario';
import { CampoDeNombreYApellido } from '../../components/nombre-y-apellido';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { errorDelNombre, mensajeDelNombreEn } from '../../lib/nombre-y-apellido';
import { useSesion, EsperandoSesion } from '../../lib/sesion';
import { fecha } from '../../lib/formato';
import { TusDatos } from './tus-datos';
import { AvisarUnProblema } from './avisar-un-problema';
import { ComoEntras } from './como-entras';
import { SerProfesional } from './ser-profesional';
import { CanalDeContacto } from '../../components/canal-de-contacto';

const ESTADO_OPERATIVO: Record<MeResponse['data']['accountOperationalState'], string> = {
  OPERATIVA: 'Operativa',
  SUSPENDIDA: 'Suspendida',
  CERRADA: 'Cerrada',
};

type Carga<T> = { tipo: 'cargando' } | { tipo: 'listo'; datos: T } | { tipo: 'error' };

export function Cuenta() {
  const router = useRouter();
  const { sesion, olvidar, cerrada, restaurando, vencida, sinConexion } = useSesion();
  const saliendo = useRef(false);
  const [cuenta, setCuenta] = useState<Carga<MeResponse['data']>>({ tipo: 'cargando' });
  const [a3, setA3] = useState<Carga<RequisitoDeConsentimientoDeSaludResponse['data']>>({ tipo: 'cargando' });
  const [accion, setAccion] = useState<{ tipo: 'libre' } | { tipo: 'ocupado'; que: 'una' | 'todas' } | { tipo: 'error'; mensaje: string }>({
    tipo: 'libre',
  });

  const salir = useCallback(
    (destino: string) => {
      saliendo.current = true;
      olvidar();
      router.replace(destino);
    },
    [olvidar, router],
  );

  /** Si la API dice que la sesión ya no sirve, se olvida y se vuelve al login (retorno seguro a /account). */
  const sesionPerdida = useCallback(
    (r: Resultado<unknown>) => {
      if (!r.ok && r.tipo === 'API' && CODIGOS_DE_SESION_NO_VALIDA.has(r.codigo)) {
        salir('/login?volver=/account&aviso=sesion-no-valida');
        return true;
      }
      return false;
    },
    [salir],
  );

  const token = sesion?.token ?? null;

  const cargarCuenta = useCallback(async () => {
    if (!token) return;
    setCuenta({ tipo: 'cargando' });
    const r = await api.consultarCuenta(token);
    if (sesionPerdida(r)) return;
    setCuenta(r.ok ? { tipo: 'listo', datos: r.datos.data } : { tipo: 'error' });
  }, [token, sesionPerdida]);

  const cargarA3 = useCallback(async () => {
    if (!token) return;
    setA3({ tipo: 'cargando' });
    const r = await api.consultarRequisitoA3(token);
    if (sesionPerdida(r)) return;
    setA3(r.ok ? { tipo: 'listo', datos: r.datos.data } : { tipo: 'error' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    if (!token) {
      // Mientras se recupera la sesión (al recargar), no se manda a entrar: antes rebotaba por «Iniciar sesión» y volvía,
      // y sin conexión perdía el motivo. Lo encontró la verificación remota en test (DL-147).
      if (restaurando) return;
      // Como en las demás páginas (`useSesionRequerida`): la entrada dice si la sesión venció o si no hubo conexión (DL-147).
      if (!saliendo.current) router.replace(`/login?volver=/account${vencida ? '&aviso=sesion-vencida' : sinConexion ? '&aviso=sin-conexion' : ''}`);
      return;
    }
    void cargarCuenta();
    void cargarA3();
  }, [token, restaurando, cargarCuenta, cargarA3, router, vencida, sinConexion]);

  async function cerrarSesion(que: 'una' | 'todas') {
    if (!token || accion.tipo === 'ocupado') return;
    setAccion({ tipo: 'ocupado', que });
    const r = que === 'una' ? await api.finalizarSesion(token) : await api.cerrarTodasLasSesiones(token);
    if (r.ok) {
      // DL-147: la API borró la cookie de reanudación; las otras pestañas se enteran y olvidan la sesión.
      cerrada();
      return salir(`/login?aviso=${que === 'una' ? 'sesion-cerrada' : 'sesiones-cerradas'}`);
    }
    if (sesionPerdida(r)) return;
    setAccion({ tipo: 'error', mensaje: r.tipo === 'RED' ? COPY.resultadoIncierto : COPY.noDisponible });
  }

  if (!token) return <EsperandoSesion />;

  return (
    <div className="secciones">
      {/* DL-219: «Tu foto», autocontenida. */}
      <FotoDePerfil />
      <section className="seccion" aria-labelledby="titulo-estado">
        <h2 id="titulo-estado">Estado de la cuenta</h2>
        {cuenta.tipo === 'cargando' ? <Cargando forma="renglones" filas={2} /> : null}
        {cuenta.tipo === 'error' ? <ErrorConReintento onReintentar={cargarCuenta} /> : null}
        {cuenta.tipo === 'listo' ? (
          <dl className="datos">
            <div>
              <dt>Estado operativo</dt>
              <dd>{ESTADO_OPERATIVO[cuenta.datos.accountOperationalState]}</dd>
            </div>
            <div>
              <dt>Esta sesión vence</dt>
              <dd>{fecha(cuenta.datos.session.expiresAt)}</dd>
            </div>
          </dl>
        ) : null}
        <p className="nota">El estado operativo indica si podés usar tu cuenta. No es una habilitación profesional ni una autorización sobre datos.</p>
        {cuenta.tipo === 'listo' && cuenta.datos.actorCapabilities.includes('PROFESSIONAL_WORKSPACE') ? (
          <p>
            <Link className="boton boton--secundario" href="/pro">
              Ir al espacio profesional
            </Link>
          </p>
        ) : null}
      </section>

      {/* DL-210: «¿Sos profesional?», el pedido para que Administración la incorpore como profesional, y su estado. */}
      <SerProfesional token={token} alPerderSesion={sesionPerdida} alHabilitarse={cargarCuenta} />

      <TuNombre token={token} alPerderSesion={sesionPerdida} />

      {cuenta.tipo === 'listo' ? <TuIdentificador identityId={cuenta.datos.identityId} /> : null}

      <section className="seccion" aria-labelledby="titulo-privacidad">
        <h2 id="titulo-privacidad">Privacidad</h2>
        <h3>Tratamiento de datos de salud</h3>
        {a3.tipo === 'cargando' ? <Cargando forma="renglones" filas={2} /> : null}
        {a3.tipo === 'error' ? <ErrorConReintento mensaje={COPY.errorA3} onReintentar={cargarA3} /> : null}
        {a3.tipo === 'listo' ? <EstadoA3 datos={a3.datos} /> : null}
        <p>
          <Link href="/account/privacy">Gestionar privacidad y consentimientos</Link>
        </p>
      </section>

      {/* UF-06 (DL-169): descargar lo propio y pedir el acceso, la rectificación o la supresión. */}
      {token ? <TusDatos token={token} /> : null}

      {/* UF-07 (DL-169): el canal de ayuda y contacto, leído de la API. */}
      <section className="seccion" aria-labelledby="titulo-ayuda">
        <h2 id="titulo-ayuda">{COPY_AYUDA.titulo}</h2>
        <p>{COPY_AYUDA.queEs}</p>
        <CanalDeContacto />
      </section>

      {/* RF-068 (DL-172): avisar un problema y ver lo avisado, con la respuesta de Administración. */}
      <AvisarUnProblema token={token} />

      {/* RF-004 (DL-172): con qué se entra; vincular y desvincular Google. */}
      <ComoEntras token={token} alReautenticar={() => salir('/login?volver=/account&aviso=reautenticar')} />

      <section className="seccion" aria-labelledby="titulo-seguridad">
        <h2 id="titulo-seguridad">Seguridad</h2>
        <p>Cerrar sesión no cierra tu cuenta.</p>
        {accion.tipo === 'error' ? (
          <Aviso tipo="error" enfocar>
            <p>{accion.mensaje}</p>
          </Aviso>
        ) : null}
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={() => cerrarSesion('una')} disabled={accion.tipo === 'ocupado'}>
            {accion.tipo === 'ocupado' && accion.que === 'una' ? 'Cerrando sesión…' : COPY.cerrarSesion}
          </button>
          <button type="button" className="boton boton--secundario" onClick={() => cerrarSesion('todas')} disabled={accion.tipo === 'ocupado'}>
            {accion.tipo === 'ocupado' && accion.que === 'todas' ? 'Cerrando sesiones…' : COPY.cerrarTodas}
          </button>
        </div>
      </section>

      <CierreDeCuenta token={token} alTerminar={() => salir('/?aviso=cierre-registrado')} alPerderSesion={sesionPerdida} alReautenticar={() => salir('/login?volver=/account&aviso=reautenticar')} />
    </div>
  );
}

function EstadoA3({ datos }: { datos: RequisitoDeConsentimientoDeSaludResponse['data'] }) {
  const otorgado = datos.currentConsent?.state === 'ACTIVE';
  return (
    <>
      <p className="estado-a3">
        <span className={`insignia ${otorgado ? 'insignia--si' : 'insignia--no'}`}>{otorgado ? 'Otorgado' : 'No otorgado'}</span>
      </p>
      {!otorgado ? <p>{COPY.cuentaSinA3}</p> : null}
      <details>
        <summary>Ver el texto del tratamiento de datos de salud (versión {datos.consentVersion.id})</summary>
        <div className="texto-legal">
          {datos.consentVersion.text.split('\n\n').map((parrafo, i) => (
            <p key={i}>{parrafo}</p>
          ))}
        </div>
      </details>
    </>
  );
}

/**
 * «Tu nombre» (DL-009, opción B, y DL-040, decididas por Dirección el 2026-10-15): el nombre con que te ven los
 * profesionales con los que tenés un vínculo vigente. Es tuyo: lo cambiás cuando quieras, y cada cambio queda en tu
 * historia. Desde DL-169 (UF-D3) no se quita: vacío, el campo dice que falta y no se envía. Tu correo no lo ven nunca.
 * - Guardar manda la versión que se leyó: si cambió en otro lugar, se vuelve a leer y se dice, sin pisar nada.
 * - Lo que se escribe se valida con la misma regla que la API (de 1 a 60 caracteres, sin símbolos invisibles), y un 422
 *   del nombre vuelve al campo.
 */
function TuNombre({ token, alPerderSesion }: { token: string; alPerderSesion: (r: Resultado<unknown>) => boolean }) {
  const [perfil, setPerfil] = useState<Carga<PerfilPropio>>({ tipo: 'cargando' });
  const [escrito, setEscrito] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<{ tipo: 'libre' } | { tipo: 'guardando' } | { tipo: 'guardado' } | { tipo: 'error'; mensaje: string }>({ tipo: 'libre' });

  const cargar = useCallback(async () => {
    setPerfil({ tipo: 'cargando' });
    const r = await api.consultarPerfilPropio(token);
    if (alPerderSesion(r)) return;
    if (!r.ok) return setPerfil({ tipo: 'error' });
    setPerfil({ tipo: 'listo', datos: r.datos.data });
    setEscrito(r.datos.data.displayName ?? '');
  }, [token, alPerderSesion]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function guardar() {
    if (perfil.tipo !== 'listo' || estado.tipo === 'guardando') return;
    const problema = errorDelNombre(escrito);
    setError(problema);
    if (problema) return setEstado({ tipo: 'libre' });
    setEstado({ tipo: 'guardando' });
    const r = await api.editarPerfilPropio(token, { expectedVersion: perfil.datos.version, changes: { displayName: escrito } });
    if (alPerderSesion(r)) return;
    if (r.ok) {
      setPerfil({ tipo: 'listo', datos: r.datos.data });
      setEscrito(r.datos.data.displayName ?? '');
      return setEstado({ tipo: 'guardado' });
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      await cargar();
      return setEstado({ tipo: 'error', mensaje: COPY_DEL_NOMBRE.cambioEnOtroLugar });
    }
    if (r.tipo === 'API' && r.codigo === 'INVALID_PROFILE_DATA') {
      setError(mensajeDelNombreEn(r.issues) ?? MENSAJE_DE_CAMPO[ISSUE_DEL_NOMBRE.INVALIDO] ?? COPY.noDisponible);
      return setEstado({ tipo: 'libre' });
    }
    setEstado({ tipo: 'error', mensaje: r.tipo === 'RED' ? COPY.resultadoIncierto : COPY.noDisponible });
  }

  const actual = perfil.tipo === 'listo' ? perfil.datos.displayName : null;
  const sinCambios = normalizarNombreVisible(escrito) === (actual ?? '');
  return (
    <section className="seccion" aria-labelledby="titulo-nombre">
      <h2 id="titulo-nombre">Tu nombre</h2>
      <p className="nota">Es el nombre con que te ven los profesionales con los que tenés un vínculo vigente. Tu correo no lo ven.</p>
      {perfil.tipo === 'cargando' ? <Cargando forma="renglones" filas={2} /> : null}
      {perfil.tipo === 'error' ? <ErrorConReintento onReintentar={cargar} /> : null}
      {perfil.tipo === 'listo' ? (
        <form
          className="tu-nombre"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <CampoDeNombreYApellido
            id="nombre-visible"
            valor={escrito}
            alCambiar={(valor) => {
              setEscrito(valor);
              if (estado.tipo !== 'guardando') setEstado({ tipo: 'libre' });
            }}
            error={error}
            ayuda={COPY_DEL_NOMBRE.noSeQuita}
          />
          <div className="acciones">
            <button type="submit" className="boton boton--primario" disabled={estado.tipo === 'guardando' || sinCambios}>
              {estado.tipo === 'guardando' ? COPY_DEL_NOMBRE.guardando : 'Guardar nombre'}
            </button>
          </div>
          <p role="status" className={estado.tipo === 'error' ? 'campo__error' : 'nota'}>
            {estado.tipo === 'guardado' ? 'Nombre guardado.' : estado.tipo === 'error' ? estado.mensaje : ''}
          </p>
        </form>
      ) : null}
    </section>
  );
}

/**
 * «Tu identificador BE» (DL-035): se comparte con el profesional para que pueda enviar la solicitud. Copiar es una
 * comodidad; si el portapapeles no está disponible, el texto queda seleccionable.
 */
function TuIdentificador({ identityId }: { identityId: string }) {
  const [copiado, setCopiado] = useState<'no' | 'si' | 'error'>('no');
  async function copiar() {
    try {
      await navigator.clipboard.writeText(identityId);
      setCopiado('si');
    } catch {
      setCopiado('error');
    }
  }
  return (
    <section className="seccion" aria-labelledby="titulo-identificador">
      <h2 id="titulo-identificador">{COPY_VINCULO.tuIdentificador}</h2>
      <p>
        <code className="identificador">{identityId}</code>
      </p>
      <p className="nota">{COPY_VINCULO.ayudaTuIdentificador}</p>
      <div className="acciones">
        <button type="button" className="boton boton--secundario" onClick={copiar}>
          Copiar identificador
        </button>
        <Link className="boton boton--secundario" href="/account/relationships">
          Ver vínculos
        </Link>
      </div>
      <p role="status" className="nota">
        {copiado === 'si' ? 'Identificador copiado.' : copiado === 'error' ? 'No pudimos copiarlo: seleccionalo y copialo a mano.' : ''}
      </p>
    </section>
  );
}


/**
 * Cierre síncrono (DL-016). El diálogo muestra el texto de consecuencias de la versión que se envía; «Confirmar cierre»
 * es la confirmación explícita. Cancelar ANTES de confirmar no crea solicitud ni cambia el estado (10-ADD:55-73).
 * Resultado incierto (sin respuesta o respuesta no reconocible): la Idempotency-Key se conserva, «Cancelar» deja de
 * ofrecerse y el aviso queda visible aunque se cierre el diálogo; «Reintentar» usa la MISMA key (10-B10:430-438), así
 * el servidor devuelve el resultado original aunque la sesión ya se haya revocado por el cierre.
 */
export function CierreDeCuenta({
  token,
  alTerminar,
  alPerderSesion,
  alReautenticar,
}: {
  token: string;
  alTerminar: () => void;
  alPerderSesion: (r: Resultado<unknown>) => boolean;
  alReautenticar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const clave = useRef<string | null>(null);
  const [estado, setEstado] = useState<
    { tipo: 'inactivo' } | { tipo: 'abierto' } | { tipo: 'enviando' } | { tipo: 'incierto' } | { tipo: 'step-up' } | { tipo: 'error'; mensaje: string }
  >({ tipo: 'inactivo' });
  const consecuencias = VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE;
  const parrafos = consecuencias.texto.split('\n\n').slice(1); // el primero es el título
  const incierto = estado.tipo === 'incierto';

  function abrir() {
    // Una key nueva solo si no hay un intento anterior sin confirmar.
    if (!incierto || !clave.current) clave.current = nuevaClaveDeIdempotencia();
    if (!incierto) setEstado({ tipo: 'abierto' });
    dialogo.current?.showModal(); // modal nativo: retiene el foco y lo devuelve al disparador al cerrar
  }

  /** Cierra el diálogo. Si el resultado es incierto, el estado (y la key) se conservan y el aviso queda en la sección. */
  function salirDelDialogo() {
    if (estado.tipo === 'enviando') return;
    dialogo.current?.close();
    if (!incierto) setEstado({ tipo: 'inactivo' });
  }

  async function confirmar() {
    if (estado.tipo === 'enviando' || !clave.current) return;
    setEstado({ tipo: 'enviando' });
    const r = await api.solicitarCierre(token, clave.current);
    if (r.ok) {
      dialogo.current?.close();
      alTerminar();
      return;
    }
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setEstado({ tipo: 'incierto' });
    // Respuesta definitiva: el próximo intento es otro intento lógico (key nueva al reabrir).
    if (r.codigo === 'STEP_UP_REQUIRED') return setEstado({ tipo: 'step-up' });
    if (alPerderSesion(r)) return;
    const consecuenciasViejas = r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'CONSEQUENCES_NOT_PRESENTED');
    setEstado({ tipo: 'error', mensaje: consecuenciasViejas ? COPY.consecuenciasDesactualizadasWeb : COPY.noDisponible });
  }

  return (
    <section className="seccion seccion--cierre" aria-labelledby="titulo-cierre">
      <h2 id="titulo-cierre">{COPY.cerrarMiCuenta}</h2>
      <p>Si cerrás tu cuenta, no vas a poder volver a iniciar sesión con ella. Antes de confirmar vas a ver las consecuencias.</p>
      {incierto ? (
        <Aviso tipo="error">
          <p>{COPY.cierreSinConfirmar}</p>
        </Aviso>
      ) : null}
      <button type="button" className="boton boton--peligro-secundario" onClick={abrir}>
        {incierto ? COPY.reintentar : COPY.cerrarMiCuenta}
      </button>

      <dialog
        ref={dialogo}
        className="dialogo"
        aria-labelledby="dialogo-titulo"
        aria-describedby="dialogo-texto"
        onCancel={(e) => {
          e.preventDefault();
          salirDelDialogo();
        }}
      >
        <h2 id="dialogo-titulo">{COPY.cerrarMiCuenta}</h2>
        <div id="dialogo-texto">
          {parrafos.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <p className="acto__version">
          Texto de consecuencias · versión <code>{consecuencias.id}</code>
        </p>
        {incierto ? (
          <Aviso tipo="error" enfocar>
            <p>{COPY.verificando}</p>
            <p>{COPY.resultadoIncierto}</p>
          </Aviso>
        ) : null}
        {estado.tipo === 'step-up' ? (
          <Aviso tipo="error" enfocar>
            <p>{COPY.stepUp}</p>
            <p>
              <button type="button" className="boton boton--primario" onClick={alReautenticar}>
                Iniciar sesión de nuevo
              </button>
            </p>
          </Aviso>
        ) : null}
        {estado.tipo === 'error' ? (
          <Aviso tipo="error" enfocar>
            <p>{estado.mensaje}</p>
          </Aviso>
        ) : null}
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={salirDelDialogo} disabled={estado.tipo === 'enviando'} autoFocus>
            {incierto ? 'Volver a la cuenta' : COPY.cancelar}
          </button>
          {estado.tipo !== 'step-up' ? (
            <button
              type="button"
              className="boton boton--peligro"
              onClick={confirmar}
              disabled={estado.tipo === 'enviando'}
              aria-busy={estado.tipo === 'enviando'}
            >
              {estado.tipo === 'enviando' ? 'Cerrando cuenta…' : incierto ? COPY.reintentar : COPY.confirmarCierre}
            </button>
          ) : null}
        </div>
      </dialog>
    </section>
  );
}
