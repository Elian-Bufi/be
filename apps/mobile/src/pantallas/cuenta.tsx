/**
 * APK · Cuenta: Vínculos · Notas entre tus profesionales (DL-140) · Estado · Tu identificador BE · Privacidad · Apariencia
 * · Seguridad · Cerrar mi cuenta
 * (docs/paquetes/WP-02.md §5; docs/paquetes/WP-03.md §5). Desde DL-166 (PV-1, Dirección, 2026-11-07) Cuenta ya no se
 * abre desde el avatar: sus partes se abren desde los ajustes de Perfil, cada una en su pantalla (`seccion`):
 * - **Mis datos** (`datos`): el estado de la cuenta, tu nombre y tu identificador BE;
 * - **Avisos** (`avisos`): los avisos en este teléfono;
 * - **Sesión y este teléfono** (`sesion`): cerrar la sesión o todas;
 * - **Cerrar mi cuenta** (`cierre`), al final de los ajustes. Si el cierre pide volver a entrar, al entrar se vuelve acá.
 * Vínculos, las notas entre tus profesionales, «Tengo un código», la privacidad y la apariencia pasaron a Perfil.
 * - Estado: solo el estado operativo, nunca «habilitado» (TEST-RF-006).
 * - Tu identificador BE: el que el profesional necesita para solicitar un vínculo (DL-035). Por sí solo no da acceso a
 *   nada; se muestra seleccionable y se comparte con el menú del sistema.
 * - Privacidad: resumen de A3 desde CON-05 (`currentConsent: null` = no otorgado) y el acceso a «Privacidad y
 *   consentimientos», donde A3 ya tiene su CTA de otorgamiento y de revocación (PROTO-10-ACC-03/04 cierran la mitad A3
 *   de DL-024).
 * - Tu nombre (DL-009 y DL-040): el que ven tus profesionales con un vínculo vigente.
 * - Avisos en este teléfono (DL-133; RF-062): los avisos push y los recordatorios diarios de registro.
 * - Seguridad: cerrar sesión / cerrar todas, separado del cierre de cuenta (10-B02:436-458). Antes de cerrar la sesión o la
 *   cuenta, este teléfono deja de recibir los avisos de la cuenta, mientras la sesión todavía vale (DL-133).
 * - Cierre (PROTO-10-ACC-06): explicación → modal con consecuencias versionadas → «Confirmar cierre».
 */
import { COPY, COPY_VINCULO, VERSION_VIGENTE, type MeResponse, type Resultado } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, ScrollView, Share, Text, View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from '../api';
import { crearPerfilCompartido } from '../perfil-propio-compartido';
import { Cargando, ErrorConReintento } from '../estados';
import { fecha } from '../formato';
import { useSesionPerdida, type Ruta, type Salida, type SeccionDeCuenta } from '../navegacion';
import { TEXTOS_DE_LA_VUELTA } from '../textos-de-la-vuelta';
import { Aviso, Ayuda, Boton, Dato, Parrafo, Seccion, Titulo, estilos as ui, estilosPorTema } from '../ui';
import { retirarAlSalir } from '../avisos';
import { dependenciasDeAvisos } from '../avisos-del-telefono';
import { SeccionDeAvisos, SeccionDeTuNombre } from './cuenta-avisos-y-nombre';
import { FilaDeMisDatos, FilaDelSexo, FilaDelTelefono, TEXTOS_DE_MIS_DATOS, estilos as estilosDeLaFila } from './cuenta-datos-del-perfil';

/**
 * Antes de cerrar la sesión: este teléfono deja de recibir los avisos de la cuenta (DL-133). Lo mejor posible y con
 * tope: si la API no responde en 4 s, la sesión se cierra igual. También lo usa «Cerrar sesión» en «Antes de seguir».
 */
export function retirarAvisos(token: string, identidadId: string): Promise<void> {
  return Promise.race([retirarAlSalir(dependenciasDeAvisos, { token, identidadId }).catch(() => undefined), new Promise<void>((r) => setTimeout(r, 4_000))]);
}

type Carga<T> = { tipo: 'cargando' } | { tipo: 'listo'; datos: T } | { tipo: 'error'; sinConexion: boolean };

const ESTADO_OPERATIVO: Record<MeResponse['data']['accountOperationalState'], string> = {
  OPERATIVA: 'Operativa',
  SUSPENDIDA: 'Suspendida',
  CERRADA: 'Cerrada',
};

/** El título de cada parte, el mismo que tiene su fila en los ajustes de Perfil. */
const TITULO_DE_LA_SECCION: Readonly<Record<SeccionDeCuenta, string>> = {
  datos: TEXTOS_DE_LA_VUELTA.misDatos,
  avisos: TEXTOS_DE_LA_VUELTA.avisos,
  sesion: TEXTOS_DE_LA_VUELTA.sesionYEsteTelefono,
  cierre: TEXTOS_DE_LA_VUELTA.cerrarMiCuenta,
};

/**
 * `sesionRecordada`: si la sesión quedó guardada en el almacenamiento seguro del teléfono (DL-012). Con `false` se dice
 * que no se pudo guardar; con `null` (todavía no se sabe) no se dice nada. `sesionRenovable` (DL-229): la sesión se
 * renueva sola; entonces no se muestra el vencimiento de cada token, que no es el de la sesión.
 */
export function PantallaDeCuenta({
  token,
  identidadId,
  salir,
  ir,
  seccion = 'datos',
  sesionRecordada = null,
  sesionRenovable = false,
}: {
  token: string;
  identidadId: string;
  salir: (motivo: Salida) => void;
  ir: (r: Ruta) => void;
  seccion?: SeccionDeCuenta;
  sesionRecordada?: boolean | null;
  sesionRenovable?: boolean;
}) {
  const [cuenta, setCuenta] = useState<Carga<MeResponse['data']>>({ tipo: 'cargando' });
  const [accion, setAccion] = useState<'libre' | 'una' | 'todas' | { error: string }>('libre');

  const sesionPerdida = useSesionPerdida(salir);

  const cargarCuenta = useCallback(async () => {
    setCuenta({ tipo: 'cargando' });
    const r = await api.consultarCuenta(token);
    if (sesionPerdida(r)) return;
    setCuenta(r.ok ? { tipo: 'listo', datos: r.datos.data } : { tipo: 'error', sinConexion: r.tipo === 'RED' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    if (seccion === 'datos') void cargarCuenta();
  }, [seccion, cargarCuenta]);

  // El correo con que se entra (API-MET-01): el de la contraseña o, si solo entra con Google, el de esa cuenta.
  const [correo, setCorreo] = useState<string | null>(null);
  useEffect(() => {
    if (seccion !== 'datos') return;
    let vigente = true;
    void api.metodosDeAcceso(token).then((r) => {
      if (!vigente || !r.ok) return;
      const metodos = r.datos.data.methods;
      setCorreo((metodos.find((m) => m.type === 'PASSWORD') ?? metodos[0])?.email ?? null);
    });
    return () => {
      vigente = false;
    };
  }, [seccion, token]);

  // Un solo perfil propio para «Tu nombre» y «Datos para tus profesionales»: cada guardado deja su versión para el otro
  // (src/perfil-propio-compartido.ts). Sin esto, guardar uno y después el otro daba 409.
  // `sesionPerdida` por referencia: el perfil compartido vive lo que vive la sesión, aunque la pantalla se vuelva a dibujar.
  const sesionPerdidaActual = useRef(sesionPerdida);
  sesionPerdidaActual.current = sesionPerdida;
  const perfilCompartido = useMemo(() => crearPerfilCompartido(() => api.consultarPerfilPropio(token), (r) => sesionPerdidaActual.current(r)), [token]);
  useEffect(() => {
    if (seccion === 'datos') void perfilCompartido.cargar();
  }, [seccion, perfilCompartido]);

  async function cerrarSesion(que: 'una' | 'todas') {
    if (accion === 'una' || accion === 'todas') return;
    setAccion(que);
    await retirarAvisos(token, identidadId);
    const r = que === 'una' ? await api.finalizarSesion(token) : await api.cerrarTodasLasSesiones(token);
    if (r.ok) return salir(que === 'una' ? 'sesion-cerrada' : 'sesiones-cerradas');
    if (sesionPerdida(r)) return;
    setAccion({ error: r.tipo === 'RED' ? COPY.resultadoIncierto : COPY.noDisponible });
  }

  const ocupado = accion === 'una' || accion === 'todas';

  return (
    <>
      <Titulo>{TITULO_DE_LA_SECCION[seccion]}</Titulo>
      {seccion === 'datos' ? (
        <>
      {/* 12/12 (Elián): una sola tarjeta, el teléfono primero, cada dato se cambia al tocarlo y el correo no se cambia. */}
      <Seccion titulo={TEXTOS_DE_MIS_DATOS.titulo}>
        <FilaDelTelefono token={token} sesionPerdida={sesionPerdida} perfilCompartido={perfilCompartido} />
        <FilaDelIdentificador cuenta={cuenta} onReintentar={cargarCuenta} />
        <SeccionDeTuNombre token={token} sesionPerdida={sesionPerdida} perfilCompartido={perfilCompartido} />
        <FilaDelCorreo correo={correo} />
        <FilaDelSexo token={token} sesionPerdida={sesionPerdida} perfilCompartido={perfilCompartido} ultima />
      </Seccion>

      <Seccion titulo="Estado de la cuenta">
        {cuenta.tipo === 'cargando' ? <Cargando forma="renglones" /> : null}
        {cuenta.tipo === 'error' ? <ErrorConReintento sinConexion={cuenta.sinConexion} onReintentar={cargarCuenta} /> : null}
        {cuenta.tipo === 'listo' ? (
          <>
            <Dato etiqueta="Estado operativo" valor={ESTADO_OPERATIVO[cuenta.datos.accountOperationalState]} />
            {sesionRenovable ? <Dato etiqueta="Esta sesión" valor={TEXTO_DE_LA_SESION_RENOVABLE} /> : <Dato etiqueta="Esta sesión vence" valor={fecha(cuenta.datos.session.expiresAt)} />}
          </>
        ) : null}
        <Ayuda>
          <Parrafo tenue>El estado operativo indica si podés usar tu cuenta. No es una habilitación profesional ni una autorización sobre datos.</Parrafo>
        </Ayuda>
      </Seccion>

      {/* 12/12 (Elián): «Cerrar mi cuenta» se confundía con «Cerrar sesión» en los ajustes; acá, al final y discreto. */}
      <Boton texto={TEXTOS_DE_LA_VUELTA.cerrarMiCuenta} tipo="enlace" onPress={() => ir({ nombre: 'cuenta', seccion: 'cierre' })} />
        </>
      ) : null}

      {seccion === 'avisos' ? <SeccionDeAvisos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} /> : null}

      {seccion === 'sesion' ? (
      <Seccion titulo="Seguridad">
        <Parrafo>Cerrar sesión no cierra tu cuenta.</Parrafo>
        {sesionRecordada === true && sesionRenovable ? (
          <Parrafo tenue>Tu sesión queda guardada de forma segura en este teléfono y se renueva sola mientras usás la app. Si pasan 7 días sin abrirla, te pedimos que vuelvas a entrar. Cerrar sesión la borra.</Parrafo>
        ) : null}
        {sesionRecordada === true && !sesionRenovable ? <Parrafo tenue>Tu sesión queda guardada de forma segura en este teléfono hasta que venza, para que no tengas que volver a entrar si cerrás la app. Cerrar sesión la borra.</Parrafo> : null}
        {sesionRecordada === false ? <Parrafo tenue>No se pudo guardar la sesión en este teléfono: si cerrás la app, vas a tener que volver a iniciar sesión.</Parrafo> : null}
        {typeof accion === 'object' ? <Aviso tipo="error" titulo={accion.error} /> : null}
        <Boton texto={accion === 'una' ? 'Cerrando sesión…' : COPY.cerrarSesion} tipo="secundario" onPress={() => cerrarSesion('una')} ocupado={accion === 'una'} deshabilitado={ocupado} />
        <Boton texto={accion === 'todas' ? 'Cerrando sesiones…' : COPY.cerrarTodas} tipo="secundario" onPress={() => cerrarSesion('todas')} ocupado={accion === 'todas'} deshabilitado={ocupado} />
      </Seccion>
      ) : null}

      {seccion === 'cierre' ? <CierreDeCuenta token={token} identidadId={identidadId} salir={salir} sesionPerdida={sesionPerdida} /> : null}
    </>
  );
}

/** DL-229: lo que se dice de una sesión que se renueva sola, en lugar de su vencimiento. */
const TEXTO_DE_LA_SESION_RENOVABLE = 'Se renueva sola mientras usás la app. Vence si pasan 7 días sin abrirla.';

/**
 * DL-035: el profesional solicita el vínculo con este identificador. Compartirlo es decisión de la persona. En una fila,
 * cortado al medio; tocarla abre el menú de compartir, con el identificador entero.
 */
function FilaDelIdentificador({ cuenta, onReintentar }: { cuenta: Carga<MeResponse['data']>; onReintentar: () => void }) {
  if (cuenta.tipo !== 'listo') {
    return (
      <View style={[estilosDeLaFila.bloque, estilosDeLaFila.separada]}>
        <Text style={estilosDeLaFila.etiqueta}>{COPY_VINCULO.tuIdentificador}</Text>
        {cuenta.tipo === 'cargando' ? <Cargando forma="renglones" /> : <ErrorConReintento sinConexion={cuenta.sinConexion} onReintentar={onReintentar} />}
      </View>
    );
  }
  const id = cuenta.datos.identityId;
  async function compartir() {
    try {
      await Share.share({ message: id });
    } catch {
      // Sin menú de compartir disponible: no hay nada más que hacer acá.
    }
  }
  // 12/12 (Elián): el número largo no se muestra; se dice para qué es y «Compartir» lo manda entero.
  return <FilaDeMisDatos etiqueta={COPY_VINCULO.tuIdentificador} valor={TEXTOS_DE_MIS_DATOS.paraQueElCodigo} vacio accion={{ texto: TEXTOS_DE_MIS_DATOS.compartir, onPress: () => void compartir() }} />;
}

/** El correo con que se entra: se ve, pero no se cambia desde la app. Si no se pudo leer, la fila no está. */
function FilaDelCorreo({ correo }: { correo: string | null }) {
  if (!correo) return null;
  return <FilaDeMisDatos etiqueta={TEXTOS_DE_MIS_DATOS.correo} valor={correo} nota={TEXTOS_DE_MIS_DATOS.correoNoSeCambia} />;
}

/**
 * Cierre síncrono (DL-016): la versión de consecuencias mostrada es la que se envía. Resultado incierto: la key se
 * conserva, «Cancelar» deja de ofrecerse y el aviso queda en la sección aunque se cierre el modal; «Reintentar» usa la
 * MISMA key (10-B10:430-438), así el servidor devuelve el resultado original aunque la sesión ya esté revocada.
 */
export function CierreDeCuenta({
  token,
  identidadId,
  salir,
  sesionPerdida,
}: {
  token: string;
  identidadId: string;
  salir: (m: Salida) => void;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const [estado, setEstado] = useState<'cerrado' | 'abierto' | 'enviando' | 'incierto' | 'step-up' | { error: string }>('cerrado');
  const clave = useRef<string | null>(null);
  const consecuencias = VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE;
  const parrafos = consecuencias.texto.split('\n\n').slice(1);

  const [visible, setVisible] = useState(false);
  const incierto = estado === 'incierto';

  function abrir() {
    if (!incierto || !clave.current) clave.current = nuevaClaveDeIdempotencia();
    if (!incierto) setEstado('abierto');
    setVisible(true);
  }

  async function confirmar() {
    if (estado === 'enviando' || !clave.current) return;
    setEstado('enviando');
    await retirarAvisos(token, identidadId);
    const r = await api.solicitarCierre(token, clave.current);
    if (r.ok) return salir('cierre-registrado');
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setEstado('incierto');
    if (r.codigo === 'STEP_UP_REQUIRED') return setEstado('step-up');
    if (sesionPerdida(r)) return;
    const consecuenciasViejas = r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'CONSEQUENCES_NOT_PRESENTED');
    setEstado({ error: consecuenciasViejas ? COPY.versionDesactualizadaApk : COPY.noDisponible });
  }

  /** Cierra el modal. Si el resultado es incierto, el estado y la key se conservan y el aviso queda en la sección. */
  const cerrar = () => {
    if (estado === 'enviando') return;
    setVisible(false);
    if (!incierto) setEstado('cerrado');
  };

  return (
    <Seccion titulo={COPY.cerrarMiCuenta} peligro>
      <Parrafo>Si cerrás tu cuenta, no vas a poder volver a iniciar sesión con ella. Antes de confirmar vas a ver las consecuencias.</Parrafo>
      {incierto && !visible ? <Aviso tipo="error" titulo={COPY.cierreSinConfirmar} /> : null}
      <Boton texto={incierto ? COPY.reintentar : COPY.cerrarMiCuenta} tipo="peligroSecundario" onPress={abrir} />

      <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar}>
        <View style={estilos.fondoModal}>
          <ScrollView contentContainerStyle={estilos.dialogo} accessibilityViewIsModal>
            <Text style={ui.tituloDeSeccion} accessibilityRole="header">
              {COPY.cerrarMiCuenta}
            </Text>
            {parrafos.map((p, i) => (
              <Parrafo key={i}>{p}</Parrafo>
            ))}
            <Text style={ui.tenue}>Texto de consecuencias · versión {consecuencias.id}</Text>
            {estado === 'incierto' ? (
              <Aviso tipo="error" titulo={COPY.verificando}>
                <Parrafo>{COPY.resultadoIncierto}</Parrafo>
              </Aviso>
            ) : null}
            {estado === 'step-up' ? (
              <Aviso tipo="error" titulo={COPY.stepUp}>
                <Boton texto="Iniciar sesión de nuevo" onPress={() => salir('reautenticar')} />
              </Aviso>
            ) : null}
            {typeof estado === 'object' ? <Aviso tipo="error" titulo={estado.error} /> : null}
            <Boton texto={incierto ? 'Volver a la cuenta' : COPY.cancelar} tipo="secundario" onPress={cerrar} deshabilitado={estado === 'enviando'} />
            {estado !== 'step-up' ? (
              <Boton
                texto={estado === 'enviando' ? 'Cerrando cuenta…' : estado === 'incierto' ? COPY.reintentar : COPY.confirmarCierre}
                tipo="peligro"
                onPress={confirmar}
                ocupado={estado === 'enviando'}
              />
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </Seccion>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  identificador: {
    fontFamily: Platform.select({ android: 'monospace', ios: 'Menlo', default: undefined }),
    fontSize: 15,
    fontWeight: '400',
    color: COLOR.texto,
  },
  fondoModal: { flex: 1, backgroundColor: COLOR.velo, justifyContent: 'center', padding: 16 },
  dialogo: { backgroundColor: COLOR.superficie, borderRadius: 12, padding: 20, borderWidth: 1, borderColor: COLOR.borde },
}));
