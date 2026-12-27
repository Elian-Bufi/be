'use client';

/**
 * Website `/account` (DL-025 A) · Cuenta, la configuración. Desde DL-218 (pedido de Dirección del 2026-12-03), en tres
 * bloques, cada uno visible solo si la persona tiene ese rol:
 * 1. **«Tu cuenta»** (para todos): tu nombre, cómo entrás (contraseña y método de acceso), tu sesión («Tu sesión se cierra
 *    sola hoy a las 21:57; después volvés a entrar»), tus datos (descargar y pedir) y el estado de la cuenta, con «Cerrar
 *    mi cuenta».
 * 2. **«Como persona»:** el identificador BE para vincularse, el enlace a Vínculos y el tratamiento de datos de salud en un
 *    renglón, con el enlace a Privacidad (la sección «Privacidad» repetida se fue: está en la barra).
 * 3. **«Como profesional»** (`ComoProfesional`): «¿Sos profesional?» con el botón; el pedido que espera, con su estado; o,
 *    habilitada, sus áreas con su situación e «Ir al Espacio profesional».
 * Al final, la ayuda: el canal de contacto y «Avisar un problema».
 * - Tu nombre (DL-009 y DL-040): el que ven los profesionales con un vínculo vigente. Se cambia, pero no se quita.
 * - Estado: solo el estado operativo (TEST-RF-006: nunca «habilitado»).
 * - Tu identificador BE (DL-035): por sí solo no da acceso a nada: el acceso exige vínculo aceptado y consentimiento.
 * - Seguridad: cerrar sesión / cerrar todas, separado de «Cerrar mi cuenta» (10-B02:436-458; 10-B10:297-339).
 * - Cierre (PROTO-10-ACC-06, 10-ADD): explicación → diálogo con consecuencias versionadas → confirmación explícita.
 * Los roles (la cuenta y el pedido) se leen una vez para todo el website y se releen solos (`useRoles`). Carga con
 * estructura real y sin datos ficticios; error con «Reintentar» (10-B10:343-378).
 */
import {
  cierreDeLaSesion,
  CODIGOS_DE_SESION_NO_VALIDA,
  COPY_AYUDA,
  COPY_CUENTA as C,
  COPY_DEL_NOMBRE,
  COPY_METODOS_DE_ACCESO,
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
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Cargando, ErrorConReintento } from '../../components/estados';
import { FotoDePerfil } from '../../components/foto-de-perfil';
import { Aviso } from '../../components/formulario';
import { CampoDeNombreYApellido } from '../../components/nombre-y-apellido';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { errorDelNombre, mensajeDelNombreEn } from '../../lib/nombre-y-apellido';
import { useRoles } from '../../lib/roles';
import { vaciarLoDelCierre } from '../../lib/al-salir-de-la-sesion';
import { useSesion, EsperandoSesion } from '../../lib/sesion';
import { TusDatos } from './tus-datos';
import { AvisarUnProblema } from './avisar-un-problema';
import { ComoEntras } from './como-entras';
import { ConectarUnAsistente } from './conectar-un-asistente';
import { ComoProfesional } from './ser-profesional';
import { CanalDeContacto } from '../../components/canal-de-contacto';

const ESTADO_OPERATIVO: Record<MeResponse['data']['accountOperationalState'], string> = {
  OPERATIVA: 'Operativa',
  SUSPENDIDA: 'Suspendida',
  CERRADA: 'Cerrada',
};

type Carga<T> = { tipo: 'cargando' } | { tipo: 'listo'; datos: T } | { tipo: 'error' };

/** Un bloque de la Cuenta: su título, una línea que dice qué tiene y sus partes. */
function Bloque({ id, titulo, bajada, children }: { id: string; titulo: string; bajada?: string; children: ReactNode }) {
  return (
    <section id={id} className="seccion cuenta-bloque" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>{titulo}</h2>
      {bajada ? <p className="nota cuenta-bloque__bajada">{bajada}</p> : null}
      {children}
    </section>
  );
}

export function Cuenta() {
  const router = useRouter();
  const { sesion, olvidar, cerrada, restaurando, vencida, sinConexion } = useSesion();
  const saliendo = useRef(false);
  const { lectura: roles, releer } = useRoles();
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
    void cargarA3();
  }, [token, restaurando, cargarA3, router, vencida, sinConexion]);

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

  const cuenta = roles.tipo === 'listo' ? roles.roles.cuenta : null;
  const otorgado = a3.tipo === 'listo' && a3.datos.currentConsent?.state === 'ACTIVE';
  return (
    <div className="secciones cuenta">
      {/* DL-219: «Tu foto», autocontenida, arriba de «Tu cuenta». */}
      <FotoDePerfil />

      <Bloque id="tu-cuenta" titulo={C.tuCuenta} bajada={C.tuCuentaQueEs}>
        <TuNombre token={token} alPerderSesion={sesionPerdida} />

        {/* RF-004 (DL-172): con qué se entra; vincular y desvincular Google. La contraseña se cambia con un código. */}
        <ComoEntras token={token} alReautenticar={() => salir('/login?volver=/account&aviso=reautenticar')} />
        <p className="cuenta-bloque__renglon">
          <Link href="/recover">{COPY_METODOS_DE_ACCESO.cambiarContrasena}</Link>
        </p>

        <section className="seccion" aria-labelledby="titulo-sesion">
          <h3 id="titulo-sesion">{C.tuSesion}</h3>
          {roles.tipo === 'cargando' ? <Cargando forma="renglones" filas={1} que="tu sesión" /> : null}
          {roles.tipo === 'error' ? <ErrorConReintento onReintentar={() => void releer()} /> : null}
          {cuenta ? <p className="cuenta__sesion">{cierreDeLaSesion(cuenta.session.expiresAt)}</p> : null}
          <p className="nota">{C.cerrarSesionNoCierraLaCuenta}</p>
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

        {/* UF-06 (DL-169): descargar lo propio y pedir el acceso, la rectificación o la supresión. */}
        <TusDatos token={token} />

        <section className="seccion" aria-labelledby="titulo-estado">
          <h3 id="titulo-estado">{C.estadoDeLaCuenta}</h3>
          {cuenta ? (
            <dl className="datos">
              <div>
                <dt>{C.estadoOperativo}</dt>
                <dd>{ESTADO_OPERATIVO[cuenta.accountOperationalState]}</dd>
              </div>
            </dl>
          ) : null}
          <p className="nota">{C.estadoQueEs}</p>
          <CierreDeCuenta
            nivel={4}
            token={token}
            alTerminar={() => {
              // La cuenta se cerró: lo escrito sin guardar en esta pestaña no queda.
              vaciarLoDelCierre();
              salir('/?aviso=cierre-registrado');
            }}
            alPerderSesion={sesionPerdida}
            alReautenticar={() => salir('/login?volver=/account&aviso=reautenticar')}
          />
        </section>
      </Bloque>

      <Bloque id="como-persona" titulo={C.comoPersona} bajada={C.comoPersonaQueEs}>
        {cuenta ? <TuIdentificador identityId={cuenta.identityId} /> : null}
        <p className="cuenta-bloque__renglon cuenta__privacidad">
          {C.tratamiento}:{' '}
          {a3.tipo === 'cargando' ? <span className="nota">…</span> : null}
          {a3.tipo === 'error' ? (
            <button type="button" className="boton boton--enlace" onClick={() => void cargarA3()}>
              {COPY.reintentar}
            </button>
          ) : null}
          {a3.tipo === 'listo' ? <span className={`insignia ${otorgado ? 'insignia--si' : 'insignia--no'}`}>{otorgado ? 'Otorgado' : 'No otorgado'}</span> : null}{' '}
          · <Link href="/account/privacy">{C.verPrivacidad}</Link>
        </p>
      </Bloque>

      <Bloque id="como-profesional" titulo={C.comoProfesional}>
        <ComoProfesional token={token} lectura={roles} alReintentar={() => void releer()} />
        {/* DL-262: solo para quien ya es profesional; la API lo decide igual. */}
        {roles.tipo === 'listo' && roles.roles.esProfesional ? <ConectarUnAsistente token={token} alReautenticar={() => salir('/login?volver=/account&aviso=reautenticar')} /> : null}
      </Bloque>

      <section className="seccion cuenta-bloque" aria-labelledby="titulo-ayuda">
        <h2 id="titulo-ayuda">{C.ayuda}</h2>
        {/* UF-07 (DL-169): el canal de ayuda y contacto, leído de la API. */}
        <section className="seccion" aria-labelledby="titulo-contacto">
          <h3 id="titulo-contacto">{COPY_AYUDA.titulo}</h3>
          <p>{COPY_AYUDA.queEs}</p>
          <CanalDeContacto />
        </section>
        {/* RF-068 (DL-172): avisar un problema y ver lo avisado, con la respuesta de Administración. */}
        <AvisarUnProblema token={token} />
      </section>
    </div>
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
      <h3 id="titulo-nombre">Tu nombre</h3>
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
      <h3 id="titulo-identificador">{COPY_VINCULO.tuIdentificador}</h3>
      <p>
        <code className="identificador">{identityId}</code>
      </p>
      <p className="nota">{COPY_VINCULO.ayudaTuIdentificador}</p>
      <div className="acciones">
        <button type="button" className="boton boton--secundario" onClick={copiar}>
          Copiar identificador
        </button>
        <Link className="boton boton--secundario" href="/account/relationships">
          {C.vinculos}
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
 * `nivel`: el de su título (DL-218: en Cuenta va dentro de «Estado de la cuenta»; en «Antes de seguir», suelto).
 */
export function CierreDeCuenta({
  token,
  alTerminar,
  alPerderSesion,
  alReautenticar,
  nivel = 2,
}: {
  token: string;
  alTerminar: () => void;
  alPerderSesion: (r: Resultado<unknown>) => boolean;
  alReautenticar: () => void;
  nivel?: 2 | 4;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const clave = useRef<string | null>(null);
  const [estado, setEstado] = useState<
    { tipo: 'inactivo' } | { tipo: 'abierto' } | { tipo: 'enviando' } | { tipo: 'incierto' } | { tipo: 'step-up' } | { tipo: 'error'; mensaje: string }
  >({ tipo: 'inactivo' });
  const consecuencias = VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE;
  const parrafos = consecuencias.texto.split('\n\n').slice(1); // el primero es el título
  const incierto = estado.tipo === 'incierto';
  const Titulo = nivel === 2 ? 'h2' : 'h4';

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
      <Titulo id="titulo-cierre">{COPY.cerrarMiCuenta}</Titulo>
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
