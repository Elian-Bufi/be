/**
 * APK BE — WP-02 · WP-03 · WP-04 · WP-05.
 * - WP-02 (docs/paquetes/WP-02.md §5): Bienvenida · Crear cuenta · Iniciar sesión · Cuenta.
 * - WP-03 (docs/paquetes/WP-03.md §5): Cuenta → Vínculos (solicitudes recibidas, detalle de vínculo, pausa, reanudación
 *   y finalización) → Consentimiento; Cuenta → Privacidad (A3 y consentimientos a profesionales); Cuenta → «Tu
 *   identificador BE».
 * - WP-04 (docs/paquetes/WP-04.md §5): Cuenta → Nutrición: Hoy (registrar comidas del plan y fuera del plan) → Plan
 *   actual · Registros → Detalle de registro.
 * - WP-05 (docs/paquetes/WP-05.md §5): Cuenta → Antropometría: Mi evolución (RF-049, RF-065), de solo lectura y con
 *   los días sin medición vigente a la vista como «Sin dato».
 * - WP-NUTRICION-RECETAS (docs/paquetes/WP-NUTRICION-RECETAS.md §9): Nutrición con pestañas Hoy · Plan · Registros; en
 *   Hoy, el carrusel de opciones de cada comida → el detalle de una opción («¿Cuánto comiste?») y «Comí algo diferente».
 * Desde DL-117 (Dirección, 2026-10-04), con sesión se navega con la barra inferior (src/barra-de-zonas.tsx). Desde
 * DL-166 (PV-1, 2026-11-07) sus destinos son Inicio, Nutrición, Entrenamiento, Evolución y Perfil: Perfil reemplaza a
 * «Información» y absorbe Cuenta y el menú auxiliar, y la cabecera única queda con la marca y Novedades
 * (src/cabecera.tsx). Perfil lleva un punto mientras haya algo para responder (src/marca-de-perfil.ts). Al iniciar
 * sesión, la APK abre en Inicio. Cada detalle recuerda de dónde se abrió, y volver lleva ahí (src/navegacion.ts).
 * La sesión (Bearer) y el identificador de la identidad viven en memoria, fuera del árbol de React
 * (src/sesion-en-memoria.ts): un cambio de tamaño de letra hace que Android recree la pantalla, y no pierde la sesión.
 * La credencial se guarda además en el almacenamiento seguro del teléfono hasta que vence (DL-012, decisión de
 * Dirección del 2026-10-03; src/sesion-persistente.ts). Si el sistema cierra el proceso o la persona cierra la app, al
 * abrirla se verifica con la API antes de mostrar nada protegido. No se guarda la contraseña. Desde DL-229 (Dirección,
 * 2026-12-07) la sesión de esta APK es renovable: se renueva sola al abrir la app, al volver al frente y antes de que venza
 * cada token, y pide entrar de nuevo recién después de 7 días sin abrirla (src/renovacion-de-sesion.ts). Una falla de red
 * nunca la cierra; solo una respuesta definitiva de la API.
 * Mientras se verifica, la pantalla de la referencia 02 (src/pantallas/recuperacion.tsx): a los 5 s dice que está
 * tardando y ofrece reintentar; si no se pudo, dice la causa (WP-ENTRENAMIENTO-SERIES §7.6).
 * - WP-ENTRENAMIENTO-SERIES (docs/paquetes/WP-ENTRENAMIENTO-SERIES.md §7): Entrenamiento con pestañas Hoy · Plan ·
 *   Historial y la sesión enfocada, que se ve sin la barra inferior. El entrenamiento en curso se guarda en el teléfono por
 *   cuenta (src/entrenamiento-en-curso.ts): la raíz abre la cuenta con sesión y la cierra al salir.
 * Nunca se guarda un «rol autorizado» en el cliente: la API verifica la sesión y decide cada acceso en cada request;
 * ocultar un botón no concede ni quita nada.
 * Al entrar a una zona, la pantalla conserva su estructura y no muestra valores hasta que la API confirma el acceso en
 * esa entrada (src/ciclo-de-lectura.ts). Lo confirmado sigue a la vista mientras se reconfirma al volver del segundo
 * plano. Cada zona principal vuelve a la altura en que se la dejó.
 * - WP-NOVEDADES-Y-AVISOS (DL-133; RF-061 y RF-062): la campana de la cabecera abre Novedades y dice cuántas hay sin
 *   leer; tocar un aviso de BE también abre Novedades (con la sesión, o después de iniciarla: el aviso no muestra nada,
 *   UC-E08 E03). Con los avisos activos para la cuenta, al entrar se renueva el token del teléfono.
 * - WP-INVITACION (DL-136): el enlace de una invitación (App Link del website o be://) abre la pantalla de la invitación;
 *   sin sesión, queda pendiente hasta iniciarla, igual que un aviso tocado.
 * - WP-FORMULARIOS-RONDA-2 (FR-01): lo escrito en un formulario se guarda cifrado en el teléfono, por cuenta y por
 *   solicitud (src/formularios-en-el-telefono.ts). Cerrar la sesión desde Cuenta lo borra; una sesión vencida, no.
 * - WP-USO-FINAL (DL-169), UF-01: con cada sesión (al iniciarla, con Google o al recuperar la guardada), la raíz pregunta
 *   qué falta para seguir (API-ACC-07). Mientras falte algo, muestra «Antes de seguir» en lugar de la app, sin barra, sin
 *   campana y sin volver (src/nombre-obligatorio.ts, src/pantallas/antes-de-seguir.tsx). UF-08: los avisos de prueba
 *   salen del ambiente del build (src/ambiente.ts).
 * Identidad del build visible en Bienvenida (07 §34, TEST-APK-008).
 */
import Constants from 'expo-constants';
import { getRandomBytes } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { AVISOS_DE_PRUEBA, type RenovacionDeLaSesion } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Image, KeyboardAvoidingView, Linking, Platform, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AVISOS_DE_PRUEBA_VISIBLES } from './src/ambiente';
import { AnfitrionDePreguntas } from './src/anfitrion-de-preguntas';
import { escucharAtrasDelNavegador } from './src/atras-del-navegador';
import { api, apiConfigurada, conectarLaRenovacion, consultarCuentaConSenal, extra, loQueFaltaParaSeguirConTope, renovarSesionConSenal } from './src/api';
import { crearRenovador, secretoDesdeBytes, type DependenciasDeLaRenovacion, type MotivoDePerdida } from './src/renovacion-de-sesion';
import { relojDelServidor } from './src/reloj-del-servidor';
import { ProveedorDeApariencia, useApariencia, useAparienciaGuardada } from './src/apariencia';
import { MARCO_NUEVO, useVersionALaVista } from './src/nuevo/marco';
import type { Version } from './src/version';
import { ProveedorDeVersion, useVersionGuardada } from './src/version-de-la-app';
import { BackHandler } from './src/boton-atras';
import { BarraDeZonas, FundidoSobreLaBarra } from './src/barra-de-zonas';
import { disposicionDeLaBarra, lugarDelContenido } from './src/disposicion-de-la-barra';
import { destinoDeLaZona, ZONAS } from './src/navegacion';
import { ContextoDeLaRutaVigente } from './src/ruta-vigente';
import { almacenSeguro } from './src/almacen-seguro';
import { esAvisoDeBe, renovar } from './src/avisos';
import { crearPedidoPendiente, enlaceInicialSinAtender } from './src/enlaces-al-abrir';
import { PantallaDeInvitacion } from './src/pantallas/invitacion';
import { rutaQueSePuedeMostrar } from './src/revisiones-en-la-app';
import { avisoQueAbrioLaApp, dependenciasDeAvisos, escucharAvisosRecibidos, escucharAvisosTocados } from './src/avisos-del-telefono';
import { Cabecera, DesvanecidoDeLaCabecera } from './src/cabecera';
import { ProveedorDeCambios, preguntarAntesDeSalir } from './src/cambios-sin-guardar';
import { crearRegistroDeCambios, salirConCuidado } from './src/registro-de-cambios';
import { useCuentaDelEntrenamiento, useEntrenamientoEnCursoDelTelefono, useHayEntrenamientoEnCurso } from './src/entrenamiento-en-curso';
import { borraLosBorradores } from './src/borrador-de-formulario';
import { comprasEnElTelefono } from './src/compras-en-el-telefono';
import { elegirLaFigura } from './src/figura-elegida-en-el-telefono';
import { otroLadoEnElTelefono } from './src/otro-lado-en-el-telefono';
import { borradoresDeFormularios } from './src/formularios-en-el-telefono';
import { LoQueSePierdeAlRecargar } from './src/lo-que-se-pierde-al-recargar';
import { actualizarLoQueSeVe, exigirVerificacion, horaDeLoQueVesAhora, memoria, useHayActualizaciones } from './src/lecturas';
import { admiteTirarParaActualizar, anuncioAlActualizar } from './src/hora-de-lo-que-ves';
import { horaDeUnInstante } from './src/hora-en-pantalla';
import { cancelarAvisoDelDescanso } from './src/avisos-del-telefono';
import { FilaFijaDeLaSesion, useFilaFija } from './src/fila-fija';
import { marcaEnPerfil, useMarcaEnPerfil } from './src/marca-de-perfil';
import {
  TOPE_DE_LO_QUE_FALTA_MS,
  compuertaAlEmpezar,
  compuertaConLaRespuesta,
  compuertaEnMemoria,
  dejaSeguir,
  vuelveAPreguntar,
  type Compuerta,
  type MomentoDeLaPregunta,
} from './src/nombre-obligatorio';
import { momentoDeLaApp, type MomentoDeLaApp } from './src/momento-de-la-app';
import { paraResponder } from './src/perfil';
import { alIniciarSesion, anterior, esRaiz, mismaPantalla, navegar, pestanaActiva, requiereSesion, sinBarraInferior, traePedido, type Ir, type ModoDeNavegacion, type Ruta, type Salida } from './src/navegacion';
import type { AlIniciar } from './src/pantallas/acceso-con-google';
import { PantallaAntesDeSeguir } from './src/pantallas/antes-de-seguir';
import { PantallaDeMiEvolucion } from './src/pantallas/antropometria';
import { PantallaDeFotosDeChequeo } from './src/pantallas/fotos-de-chequeo';
import { PantallaDeComidaDiferente } from './src/pantallas/comida-diferente';
import { PantallaDeConsentimiento } from './src/pantallas/consentimiento';
import { PantallaDeCuenta } from './src/pantallas/cuenta';
import { PantallaDeCorreccion } from './src/pantallas/correccion-de-entrenamiento';
import { PantallaDeEjecucionDeEntrenamiento, PantallaDeEntrenamiento, PantallaDeSesion } from './src/pantallas/entrenamiento';
import { PantallaDeFormularios, PantallaDeMiSolicitud } from './src/pantallas/formularios';
import { PantallaDeHistorial, PantallaDePlanDeEntrenamiento } from './src/pantallas/historial';
import { PantallaDeInicio } from './src/pantallas/inicio';
import { PantallaDeLogin } from './src/pantallas/login';
import { PantallaDeRecuperarElAcceso } from './src/pantallas/recuperar-el-acceso';
import { PantallaDeMisHabitos } from './src/pantallas/mis-habitos';
import { PantallaDeMiRegistroDiario } from './src/pantallas/mi-registro-diario';
import { PantallaDeNovedades } from './src/pantallas/novedades';
import { PantallaDeHoy, PantallaDePlanActual, PantallaDeRegistroNutricional, PantallaDeRegistros } from './src/pantallas/nutricion';
import { PantallaDeOpcionDeComida } from './src/pantallas/opcion-de-comida';
import { PantallaDePerfil } from './src/pantallas/perfil';
import { PantallaDeQuienVeQue } from './src/pantallas/quien-ve-que';
import { PantallaDeTusDatos } from './src/pantallas/tus-datos';
import { PantallaDeAyudaYContacto } from './src/pantallas/ayuda-y-contacto';
import { PantallaDePresentacion } from './src/pantallas/presentacion';
import { PantallaDePrivacidad } from './src/pantallas/privacidad';
import { TEXTOS_DE_LA_PRESENTACION } from './src/presentacion';
import { usePresentacion } from './src/presentacion-en-el-telefono';
import { PantallaDeRecuperacion, type FaseDeLaRecuperacion } from './src/pantallas/recuperacion';
import { PantallaDeRegistro } from './src/pantallas/registro';
import { PantallaDeRegistroRapido } from './src/pantallas/registro-rapido';
import { PantallaDeRevision, PantallaDeRevisiones } from './src/pantallas/revisiones';
import { PantallaDeNotasDeCoordinacion } from './src/pantallas/notas-de-coordinacion';
import { PantallaDeVinculo } from './src/pantallas/vinculo';
import { PantallaDeVinculos } from './src/pantallas/vinculos';
import { crearRestauracionDeAltura } from './src/altura-de-las-zonas';
import { avisoDeVencimiento, crearSesion, olvidarSesion, quizasVencida, recordarSesion, restanteMs, sesionAlMontar, type Sesion } from './src/sesion-en-memoria';
import { useAltoContraste } from './src/alto-contraste';
import { FondoDeLaApp } from './src/fondo-de-la-app';
import { useMovimientoReducido } from './src/movimiento-reducido';
import { cabeceraCubierta, FUNDIDO_DE_LA_CABECERA } from './src/receta-de-vidrio';
import { ProveedorDeVidrio } from './src/vidrio';
import { crearRegistroDelTitulo, duracionDelTitulo, tituloEnLaCabecera } from './src/titulo-de-la-cabecera';
import { ContextoDelTitulo } from './src/titulo-en-la-cabecera';
import { AVISO_DE_SESION_NO_VALIDA, causaDeLaFalla, crearGuardaDeSesion, crearVigiaDeDemora, recuperarSesion, type CausaDeLaFalla, type CredencialGuardada, type Recuperacion, type TemporizadorDeDemora } from './src/sesion-persistente';
import { BARRA_DEL_SISTEMA, COLOR } from './src/tema';
import { Icono, type NombreDeIcono } from './src/icono';
import { Aviso, Boton, Parrafo, estilosPorTema } from './src/ui';
import { anotarLaPantalla, BarreraDeErrores, instalarLaRedDeErrores } from './src/red-de-errores';
import { reintentarLasFichas } from './src/fichas-de-ejercicios';

// DL-226: antes de dibujar nada, el manejador global de errores (src/red-de-errores.tsx).
instalarLaRedDeErrores();

const AVISOS: Record<Salida, string> = {
  'sesion-cerrada': 'Cerraste la sesión.',
  'sesiones-cerradas': 'Cerraste todas tus sesiones.',
  'sesion-no-valida': AVISO_DE_SESION_NO_VALIDA,
  // El de una sesión vencida se arma con la vigencia de esa sesión (avisoDeVencimiento, en sesion-en-memoria.ts).
  'sesion-vencida': avisoDeVencimiento(null),
  reautenticar: 'Por seguridad, volvé a iniciar sesión para confirmar esta acción.',
  'cierre-registrado': 'Solicitud de cierre registrada.',
};

/**
 * La credencial de la sesión en el almacenamiento seguro (DL-012). Vive fuera del árbol de React, como la sesión en
 * memoria: si Android recrea la pantalla, la fila de operaciones sigue siendo la misma.
 */
const guarda = crearGuardaDeSesion(almacenSeguro);

/** Mientras no se sabe si la credencial guardada sirve, no se muestra nada de la cuenta. */
type EstadoDeRecuperacion = { readonly tipo: 'verificando' } | { readonly tipo: 'sin-verificar'; /** `null` en la app web: la sesión la guarda una cookie que la app no ve. */ readonly credencial: CredencialGuardada | null; readonly causa: CausaDeLaFalla };

/** El temporizador del umbral de demora de la recuperación (5 s): el de la plataforma. */
const TEMPORIZADOR_DE_DEMORA: TemporizadorDeDemora = {
  esperar(ms, alCumplirse) {
    const espera = setTimeout(alCumplirse, ms);
    return () => clearTimeout(espera);
  },
};

/**
 * DL-229: la renovación de la sesión, fuera del árbol de React como la sesión en memoria: si Android recrea la pantalla,
 * sigue la misma. El siguiente secreto lo genera el teléfono con su generador criptográfico (expo-crypto), y la credencial
 * va al mismo almacenamiento seguro.
 */
const dependenciasDeLaRenovacion: DependenciasDeLaRenovacion = {
  pedir: (secreto, siguiente, senal) => renovarSesionConSenal(secreto, siguiente, senal),
  guardar: (credencial) => guarda.guardar(credencial),
  nuevoSecreto: () => secretoDesdeBytes(getRandomBytes(32)),
  leer: async () => {
    const leida = await guarda.leer();
    return leida.tipo === 'credencial' ? leida.credencial : null;
  },
};
/** Qué hace la raíz cuando la API dice que la sesión renovable ya no sirve: lo fija `Contenido` en cada dibujo. */
let alPerderLaSesionRenovable: (motivo: MotivoDePerdida) => void = () => undefined;
const renovador = crearRenovador({
  ...dependenciasDeLaRenovacion,
  temporizador: TEMPORIZADOR_DE_DEMORA,
  ahora: () => Date.now(),
  ahoraMs: () => performance.now(),
  // Revisión del PR 378: lo que le queda a un token, con la hora del servidor y no con la del teléfono.
  horaDelServidor: () => (relojDelServidor.conocido() ? relojDelServidor.ahora() : null),
  borrar: async () => {
    await guarda.borrar();
  },
  alPerder: (motivo) => alPerderLaSesionRenovable(motivo),
});
conectarLaRenovacion(renovador);

/** La renovación que manda la API al entrar, como se guarda en el teléfono (DL-229). */
const renovacionGuardada = (r: RenovacionDeLaSesion) => ({ secreto: r.secret, renovableHasta: r.renewableUntil, siguiente: null });

const version = Constants.expoConfig?.version ?? 'no declarada';
const commit = extra.commit ? extra.commit.slice(0, 7) : 'no declarado';

/** El ancho del contenido. La de siempre usa el de la ventana; la nueva lo acomoda en una computadora (`src/nuevo/ancho.tsx`). */
function AnchoDeLaPantalla({ children }: { readonly ruta: Ruta['nombre']; readonly momento: MomentoDeLaApp; readonly children: ReactNode }) {
  return <>{children}</>;
}

/** La bienvenida de siempre. `identidad` la dibuja la nueva; esta escribe la suya, igual. */
function PantallaDeBienvenida({ aviso, crearCuenta, iniciarSesion }: { readonly aviso?: string; readonly crearCuenta: () => void; readonly iniciarSesion: () => void; readonly identidad: string }) {
  return (
    <View>
      <Image source={ISOTIPO} style={estilos.isotipoGrande} accessible={false} />
      <Text style={estilos.lema}>BE · Better Everyday</Text>
      {/* PG-13: lo que BE es para la persona, en sus palabras (antes, «Plataforma integrada de inteligencia en salud»). */}
      <Text style={estilos.tituloBienvenida} accessibilityRole="header">
        {TEXTOS_DE_LA_PRESENTACION.bienvenida}
      </Text>
      {/* Las tres áreas, con los íconos de la barra: lo que hay adentro, antes de entrar. */}
      <View style={estilos.areasDeBienvenida} accessible accessibilityLabel={AREAS_DE_LA_BIENVENIDA.map((a) => a.texto).join(', ')}>
        {AREAS_DE_LA_BIENVENIDA.map((a) => (
          <View key={a.icono} style={estilos.areaDeBienvenida}>
            <Icono nombre={a.icono} tamano={24} tono="acento" />
            <Text style={estilos.textoDeArea}>{a.texto}</Text>
          </View>
        ))}
      </View>
      {aviso ? <Aviso tipo="info" titulo={aviso} /> : null}
      <Boton texto="Crear cuenta" onPress={crearCuenta} />
      <Boton texto="Iniciar sesión" tipo="secundario" onPress={iniciarSesion} />
      {/* UF-08: el aviso de prueba, solo en las builds que lo muestran; la identidad del build sigue siempre. */}
      {AVISOS_DE_PRUEBA_VISIBLES ? (
        <Parrafo tenue icono="info">
          {AVISOS_DE_PRUEBA.general}
        </Parrafo>
      ) : null}
      <Text style={estilos.identidad}>
        app {version} · {extra.appEnv ?? 'ambiente no declarado'} · commit {commit}
      </Text>
    </View>
  );
}

/**
 * Las piezas del marco de la versión de siempre: lo que rodea a cada pantalla. La versión nueva (Dirección, 2026-12-24)
 * trae las suyas con los mismos nombres (`src/nuevo/marco.ts`). `Contenido` elige un juego o el otro, y el armado es uno
 * solo para las dos: la cabecera arriba, un área que se desplaza y la barra abajo.
 */
/** «Aprender» es de la versión nueva: la de siempre no la ofrece ni la dibuja. */
const PantallaDeAprender = (_: { readonly tema?: string; readonly leccion?: string; readonly ir: Ir }): ReactNode => null;

const MARCO_DE_SIEMPRE = { AnfitrionDePreguntas, Cabecera, DesvanecidoDeLaCabecera, FondoDeLaApp, BarraDeZonas, FundidoSobreLaBarra, FilaFijaDeLaSesion, lugarDelContenido, AnchoDeLaPantalla, PantallaDeInicio, PantallaDeSesion, PantallaDeEjecucionDeEntrenamiento, PantallaDeHoy, PantallaDePlanActual, PantallaDeRevisiones, PantallaDeRevision, PantallaDeRegistros, PantallaDeRegistroNutricional, PantallaDeOpcionDeComida, PantallaDeComidaDiferente, PantallaDeMiEvolucion, PantallaDeFotosDeChequeo, PantallaDePerfil, PantallaDeQuienVeQue, PantallaDeVinculo, PantallaDeVinculos, PantallaDeInvitacion, PantallaDeConsentimiento, PantallaDeFormularios, PantallaDeMiSolicitud, PantallaDeMisHabitos, PantallaDeCuenta, PantallaDePrivacidad, PantallaDeTusDatos, PantallaDeAyudaYContacto, PantallaDeAprender, PantallaDeNovedades, PantallaDeNotasDeCoordinacion, PantallaDeEntrenamiento, PantallaDeHistorial, PantallaDePlanDeEntrenamiento, PantallaDeCorreccion, PantallaDeRegistroRapido, PantallaDeMiRegistroDiario, PantallaDeBienvenida, PantallaDeRecuperacion, PantallaDePresentacion };

/**
 * La raíz guarda la apariencia: al cambiarla se vuelve a dibujar y con ella toda la app, con los colores del tema nuevo
 * y sin perder la pantalla ni la sesión. Hasta leer la preferencia guardada muestra solo el fondo, para que la app no
 * aparezca en un tema y cambie al otro.
 * DL-226: si una pantalla falla al dibujarse, la barrera muestra «Algo salió mal» en lugar de cerrar la app.
 *
 * También guarda la versión de la app (`src/version.ts`): la de siempre o la nueva. Se elige en Perfil, queda en el
 * teléfono y cambiarla no toca la sesión, la pantalla ni lo que se esté registrando.
 */
export default function App() {
  const apariencia = useAparienciaGuardada();
  const eleccion = useVersionGuardada();
  const aLaVista = useVersionALaVista(eleccion.version, eleccion.lista);
  if (!apariencia.lista || !aLaVista.lista) return <View style={[estilos.raiz, estilos.raizLisa]} />;
  return (
    <ProveedorDeApariencia value={apariencia}>
      <ProveedorDeVersion value={eleccion}>
        <SafeAreaProvider>
          <BarreraDeErrores>
            <Contenido versionALaVista={aLaVista.version} />
          </BarreraDeErrores>
        </SafeAreaProvider>
      </ProveedorDeVersion>
    </ProveedorDeApariencia>
  );
}

function Contenido({ versionALaVista }: { versionALaVista: Version }) {
  const { tema } = useApariencia();
  // DL-170: con el «Texto de alto contraste» de Android, el vidrio vuelve a ser opaco y el fondo, liso.
  const altoContraste = useAltoContraste();
  // Inset inferior real del sistema (barra de navegación de Android edge-to-edge / home indicator de iOS).
  const insets = useSafeAreaInsets();
  // Si Android recreó la pantalla (por ejemplo, al cambiar el tamaño de letra), la sesión y la pantalla siguen en el
  // proceso: se vuelve a la misma. Si la sesión venció mientras tanto, se dice.
  const [alMontar] = useState(() => sesionAlMontar(performance.now(), Date.now()));
  const [ruta, setRuta] = useState<Ruta>(() =>
    alMontar.estado === 'vigente' ? alMontar.ruta : alMontar.estado === 'vencida' ? { nombre: 'login', aviso: avisoDeVencimiento(alMontar.sesion) } : { nombre: 'bienvenida' },
  );
  const [sesion, setSesion] = useState<Sesion | null>(alMontar.estado === 'vigente' ? alMontar.sesion : null);
  // PG-13: si la cuenta con sesión ya vio la presentación en este teléfono (se lee una vez por cuenta).
  const presentacion = usePresentacion(sesion?.identidadId ?? null);
  // Sin sesión en el proceso, se busca la credencial guardada y se verifica con la API antes de mostrar nada (DL-012).
  const [recuperacion, setRecuperacion] = useState<EstadoDeRecuperacion | null>(() => (alMontar.estado === 'ninguna' ? { tipo: 'verificando' } : null));
  const intentoDeRecuperacion = useRef(0);
  /** Si hay una verificación de la credencial en curso: no se lanza otra encima. */
  const verificando = useRef(false);
  // A los 5 s de comprobar sin respuesta, la pantalla dice que está tardando y ofrece reintentar. El pedido sigue.
  const [tardando, setTardando] = useState(false);
  const [vigiaDeDemora] = useState(() => crearVigiaDeDemora(TEMPORIZADOR_DE_DEMORA, () => setTardando(true)));
  // Si la sesión quedó guardada en el teléfono: Cuenta lo dice, y no promete recordarla si no se pudo guardar. Con una sesión
  // renovable (DL-229), lo guardado es el token vigente, no el primero.
  const [recordada, setRecordada] = useState<boolean | null>(() =>
    alMontar.estado === 'vigente' ? guarda.recordada(renovador.tokenVigente(alMontar.sesion.token) ?? alMontar.sesion.token) : null,
  );
  // UF-01 (DL-169, UF-D4): «Antes de seguir». Una sesión nueva empieza preguntando qué falta (API-ACC-07), y mientras
  // falte algo no se muestra la app. Si Android recreó la pantalla con la compuerta ya abierta, no se vuelve a preguntar.
  const [compuerta, setCompuerta] = useState<Compuerta>(() => (alMontar.estado === 'vigente' ? compuertaAlEmpezar(alMontar.sesion.token) : { tipo: 'preguntando' }));
  const compuertaActual = useRef(compuerta);
  compuertaActual.current = compuerta;
  /** La sesión con la que hay una pregunta en curso: de a una por vez. */
  const preguntandoCon = useRef<string | null>(null);
  const desplazamiento = useRef<ScrollView>(null);
  const hayActualizaciones = useHayActualizaciones();
  // El entrenamiento en curso guardado en el teléfono es de la cuenta con sesión: se abre con ella y se cierra al salir.
  useCuentaDelEntrenamiento(sesion);

  useEffect(() => {
    if (sesion) recordarSesion(sesion, ruta);
    else olvidarSesion();
  }, [sesion, ruta]);
  // DL-226: el nombre de la pantalla (sin sus parámetros), para el último problema si algo falla.
  useEffect(() => anotarLaPantalla(ruta.nombre), [ruta.nombre]);
  // Si al montar la sesión ya había vencido, también se olvida lo leído y lo elegido, y se borra la credencial guardada.
  useEffect(() => {
    if (alMontar.estado !== 'vigente') memoria.olvidarLaSesion();
    if (alMontar.estado === 'vencida') void renovador.borrar();
  }, [alMontar]);
  const sesionActual = useRef(sesion);
  sesionActual.current = sesion;

  // Cada raíz de la barra vuelve a la altura en que se la dejó; las demás pantallas abren arriba. Tocar la raíz en la que
  // ya se está lleva al principio, como en las apps. Una raíz que trae un pedido (registrar, una medida) abre arriba.
  const rutaActual = useRef(ruta);
  rutaActual.current = ruta;
  // DL-214 (E03): cuántas veces se navegó; quien espera una respuesta mira si cambió antes de mover a la persona.
  const navegaciones = useRef(0);
  const [marcaDeLaRuta] = useState(() => () => navegaciones.current);
  const alturaActual = useRef(0);
  // La cabecera responde al desplazamiento (AV2-T26): un valor de 0 a 1 que mueve solo la opacidad de su capa y del
  // desvanecido, con el controlador nativo. Se anima al cruzar el umbral, no en cada evento: nada de React se vuelve a
  // dibujar al desplazar.
  const cubierta = useRef(new Animated.Value(0)).current;
  const cubiertaAhora = useRef(false);
  const movimientoReducido = useMovimientoReducido();
  // PG-04 (WP-PULIDO-GRANDES): el título grande de la pantalla sube a la cabecera al desplazar más que su alto. El mismo
  // valor, de 0 a 1, apaga uno y prende el otro; se anima al cruzar el umbral, con el controlador nativo.
  const [registroDelTitulo] = useState(crearRegistroDelTitulo);
  const valorDelTitulo = useRef(new Animated.Value(0)).current;
  const tituloArriba = useRef(false);
  const tituloCompartido = useMemo(() => ({ registro: registroDelTitulo, valor: valorDelTitulo }), [registroDelTitulo, valorDelTitulo]);
  // Otra pantalla u otro alto del título: se ubica de nuevo, sin fundido.
  useEffect(
    () =>
      registroDelTitulo.suscribir(() => {
        tituloArriba.current = tituloEnLaCabecera(alturaActual.current, registroDelTitulo.actual()?.fin ?? null);
        valorDelTitulo.setValue(tituloArriba.current ? 1 : 0);
      }),
    [registroDelTitulo, valorDelTitulo],
  );
  const alDesplazar = (y: number) => {
    alturaActual.current = y;
    const arriba = tituloEnLaCabecera(y, registroDelTitulo.actual()?.fin ?? null);
    if (arriba !== tituloArriba.current) {
      tituloArriba.current = arriba;
      Animated.timing(valorDelTitulo, { toValue: arriba ? 1 : 0, duration: duracionDelTitulo(movimientoReducido), useNativeDriver: true }).start();
    }
    const ahora = cabeceraCubierta(y);
    if (ahora === cubiertaAhora.current) return;
    cubiertaAhora.current = ahora;
    Animated.timing(cubierta, { toValue: ahora ? 1 : 0, duration: movimientoReducido ? 0 : FUNDIDO_DE_LA_CABECERA, useNativeDriver: true }).start();
  };
  const alturas = useRef(new Map<string, number>());
  const [restauracion] = useState(() => crearRestauracionDeAltura());
  // El alto real de la barra inferior, medido: el contenido deja ese espacio libre al final. 0 mientras no se ve.
  // `null` mientras la barra no se midió: hasta entonces, el contenido cuenta con su alto estimado.
  const [altoDeLaBarra, setAltoDeLaBarra] = useState<number | null>(null);
  // DL-166 (PV-11): el alto de la fila fija de la sesión, que va apilada sobre la barra. 0 mientras no se ve.
  const [altoDeLaFila, setAltoDeLaFila] = useState(0);
  // DL-133: las novedades sin leer, para la campana; `null` mientras no se sabe. Y si un aviso tocado espera la sesión.
  const [sinLeer, setSinLeer] = useState<number | null>(null);
  const avisoPendiente = useRef(esAvisoDeBe(avisoQueAbrioLaApp()));
  /**
   * DL-136 y el recordatorio del profesional: el enlace que llegó sin sesión (una invitación o `/abrir/…`), por ejemplo en
   * el arranque en frío mientras se verifica la sesión guardada; se abre al aparecer la sesión (src/enlaces-al-abrir.ts).
   */
  const [destinoPendiente] = useState(crearPedidoPendiente);

  /** Muestra una pantalla ya resuelta. La usan `ir` (que resuelve el origen con `navegar`) y volver (con `anterior`). */
  const mostrar = useCallback(
    (pedida: Ruta) => {
      // Sin las revisiones en la app, una ruta a ellas (también la de «Atrás») muestra Inicio (src/revisiones-en-la-app.ts).
      const r = rutaQueSePuedeMostrar(pedida);
      const desde = rutaActual.current;
      if (esRaiz(desde)) alturas.current.set(desde.nombre, desde.nombre === r.nombre ? 0 : alturaActual.current);
      const y = esRaiz(r) && !traePedido(r) ? (alturas.current.get(r.nombre) ?? 0) : 0;
      restauracion.pedir(y, performance.now());
      // Dos toques seguidos, antes de que la pantalla se vuelva a dibujar, parten de la pantalla nueva y no de la vieja.
      rutaActual.current = r;
      // DL-214 (E03): cada navegación cambia la marca de la pantalla vigente (src/ruta-vigente.ts).
      navegaciones.current++;
      setRuta(r);
      desplazamiento.current?.scrollTo({ y: 0, animated: false });
      // Una pantalla nueva empieza arriba, y la cabecera también. No alcanza con esperar el aviso del desplazamiento: al
      // pasar a una pantalla que no se actualiza tirando, el área se arma de nuevo y ese aviso no llega (la línea quedaba).
      alturaActual.current = 0;
      tituloArriba.current = false;
      valorDelTitulo.setValue(0);
      cubiertaAhora.current = false;
      cubierta.setValue(0);
    },
    [restauracion, valorDelTitulo, cubierta],
  );

  /** Navegar: el destino recuerda de dónde se abrió, o hereda ese origen al reemplazar (src/navegacion.ts). */
  const ir = useCallback((destino: Ruta, modo: ModoDeNavegacion = 'ir') => mostrar(navegar(rutaActual.current, destino, modo)), [mostrar]);

  /** Volver a la pantalla anterior: la de origen o la madre de siempre. `false` si no hay, y decide el sistema. */
  const volver = useCallback(() => {
    const destino = anterior(rutaActual.current);
    if (!destino) return false;
    mostrar(destino);
    return true;
  }, [mostrar]);

  // Sin pérdidas silenciosas: si la pantalla tiene algo escrito sin guardar, salir por la barra, la cabecera o el botón
  // atrás pregunta antes (src/cambios-sin-guardar.tsx).
  const [registroDeCambios] = useState(crearRegistroDeCambios);
  const conCuidado = useCallback((salir: () => void) => salirConCuidado(registroDeCambios, salir, preguntarAntesDeSalir), [registroDeCambios]);
  const irConCuidado = useCallback(
    (r: Ruta) => {
      // Ir a la pantalla en la que ya se está (tocar su destino en la barra) no la desmonta ni pierde lo escrito: solo
      // sube, sin preguntar.
      if (mismaPantalla(navegar(rutaActual.current, r), rutaActual.current)) return ir(r);
      conCuidado(() => ir(r));
    },
    [conCuidado, ir],
  );
  const volverConCuidado = useCallback(() => conCuidado(volver), [conCuidado, volver]);
  /** El botón atrás de Android: si hay adónde volver, lo consume, aunque la persona elija quedarse. */
  const atras = useCallback(() => {
    if (!anterior(rutaActual.current)) return false;
    volverConCuidado();
    return true;
  }, [volverConCuidado]);
  /**
   * «Volver a Formularios y pedidos», dentro de una solicitud: va a la bandeja aunque la solicitud se haya abierto desde
   * Inicio, y pregunta si hay respuestas escritas sin enviar.
   */
  const volverAFormularios = useCallback(() => irConCuidado({ nombre: 'mis-solicitudes' }), [irConCuidado]);

  /**
   * Devuelve la zona a su altura cuando el contenido verificado ya alcanza, aunque la API tarde. Si la persona arrastra
   * la pantalla mientras tanto, o pasaron 10 s, se queda donde está (src/altura-de-las-zonas.ts).
   */
  const alCambiarElContenido = useCallback(
    (_ancho: number, alto: number) => {
      const y = restauracion.alCambiarElAlto(alto, performance.now());
      if (y !== null) desplazamiento.current?.scrollTo({ y, animated: false });
    },
    [restauracion],
  );

  /**
   * PG-09 (WP-PULIDO-GRANDES): tirar hacia abajo en Inicio, Nutrición, Entrenamiento y Novedades vuelve a pedir todo lo
   * que se ve, con lo confirmado a la vista mientras tanto. Al terminar, el lector anuncia «Actualizado, 10:42» (o que no
   * se pudo, y de cuándo es lo que se ve). No actualiza solo.
   */
  const [tirando, setTirando] = useState(false);
  const alTirar = useCallback(async () => {
    setTirando(true);
    // DL-226: también las fichas de los ejercicios que no se pudieron leer (la imagen de cada tarjeta).
    reintentarLasFichas();
    try {
      await actualizarLoQueSeVe();
    } finally {
      setTirando(false);
    }
    const anuncio = anuncioAlActualizar(horaDeLoQueVesAhora(), horaDeUnInstante);
    if (anuncio) AccessibilityInfo.announceForAccessibility(anuncio);
  }, []);

  /** Lleva la pantalla al principio, donde cada pantalla deja el resultado de una acción. */
  const subir = useCallback(() => {
    desplazamiento.current?.scrollTo({ y: 0, animated: true });
  }, []);

  /** Lleva la pantalla a una altura del contenido: por ejemplo, a las comidas cuando se llega desde «Registrar» en Inicio. */
  const llevarA = useCallback((y: number) => {
    desplazamiento.current?.scrollTo({ y: Math.max(0, y), animated: true });
  }, []);

  /**
   * Termina la sesión en la app: se olvidan el token, lo leído y lo elegido, y se borra la credencial guardada, antes de
   * cambiar de pantalla. Una recuperación que todavía estuviera en curso ya no cuenta.
   */
  const terminar = useCallback(
    (destino: Ruta) => {
      intentoDeRecuperacion.current++;
      // DL-229 (revisión del PR 378): la renovación deja de cuidar esta sesión y borra la credencial por la misma fila que
      // sus escrituras: nada encolado antes la vuelve a dejar guardada, y no sale ninguna renovación más.
      void renovador.borrar();
      olvidarSesion();
      memoria.olvidarLaSesion();
      marcaEnPerfil.olvidar();
      // La sesión que venga vuelve a preguntar qué falta para seguir (UF-01).
      compuertaEnMemoria.olvidar();
      // Cerrar la sesión cancela el aviso de un descanso que estuviera corriendo (DL-166, AV-12).
      void cancelarAvisoDelDescanso();
      setSesion(null);
      setRecordada(null);
      setCompuerta({ tipo: 'preguntando' });
      registroDeCambios.olvidar();
      ir(destino);
    },
    [ir, registroDeCambios],
  );

  /**
   * Al abrir la app sin sesión en el proceso: la credencial guardada se verifica con la API (src/sesion-persistente.ts).
   * Hasta saberlo no se muestra nada de la cuenta. Si la persona eligió otra cosa mientras tanto, la respuesta se ignora.
   */
  const recuperar = useCallback(
    async (credencial?: CredencialGuardada) => {
      // Un solo pedido a la vez (precierre del 2026-10-06, §5): mientras una verificación sigue en curso, no se lanza otra.
      if (verificando.current) return;
      verificando.current = true;
      const intento = ++intentoDeRecuperacion.current;
      setRecuperacion({ tipo: 'verificando' });
      // Cada intento vuelve a contar los 5 s del aviso.
      setTardando(false);
      vigiaDeDemora.reiniciar();
      let resultado: Recuperacion | null;
      try {
        resultado = await recuperarSesion({
          guarda,
          verificar: (token, senal) => consultarCuentaConSenal(token, senal),
          // DL-229: una credencial renovable se renueva al abrir la app, y eso también la verifica. Por el renovador, como
          // toda renovación: nunca dos «siguientes» para el mismo secreto (revisión del PR 378).
          renovar: (c, o) => renovador.renovarAlAbrir(c, o),
          credencial,
          ahora: () => ({ monotono: performance.now(), reloj: Date.now() }),
          sigueVigente: () => intento === intentoDeRecuperacion.current,
        });
      } finally {
        verificando.current = false;
      }
      if (!resultado || intento !== intentoDeRecuperacion.current) return;
      vigiaDeDemora.parar();
      setTardando(false);
      if (resultado.tipo === 'sin-verificar') {
        setRecuperacion({ tipo: 'sin-verificar', credencial: resultado.credencial, causa: resultado.causa });
        return;
      }
      setRecuperacion(null);
      if (resultado.tipo === 'recuperada') {
        memoria.olvidarLaSesion();
        alturas.current.clear();
        // DL-229: con una sesión renovable, la renovación la cuida desde ahora; sin ella, nada que cuidar.
        // Pasado el tope, el último token todavía vale: se usa hasta que vence («agotada»).
        if (resultado.credencial.renovacion) renovador.empezar(resultado.credencial, { agotada: resultado.agotada === true });
        else renovador.terminar();
        setSesion(resultado.sesion);
        setRecordada(true);
        // La sesión recuperada también pregunta qué falta antes de mostrar la app (UF-01): la espera sigue igual.
        setCompuerta(compuertaAlEmpezar(resultado.sesion.token));
        ir(alIniciarSesion({ nombre: 'bienvenida' }));
      } else if (resultado.tipo === 'vencida') {
        ir({ nombre: 'login', aviso: avisoDeVencimiento({ vigenciaMs: resultado.vigenciaMs }) });
      } else if (resultado.tipo === 'no-valida') {
        ir({ nombre: 'login', aviso: resultado.aviso });
      }
    },
    [ir, vigiaDeDemora],
  );

  /**
   * App web (docs/borradores/PLAN-APP-WEB.md §3.1): en el navegador la credencial vive solo en la memoria de la pestaña, así
   * que al abrir o recargar no hay nada guardado. La sesión vuelve con la cookie HttpOnly de reanudación (DL-147), que el
   * JavaScript nunca ve: si la API la acepta, se entra como recién iniciada; si no, sigue el camino de siempre (Bienvenida).
   */
  const entrarRef = useRef<AlIniciar | null>(null);
  const [reintentos, setReintentos] = useState(0);
  useEffect(() => {
    if (alMontar.estado !== 'ninguna') return;
    if (Platform.OS !== 'web') {
      void recuperar();
      return;
    }
    let vigente = true;
    vigiaDeDemora.reiniciar();
    void api.reanudarSesion().then((r) => {
      if (!vigente) return;
      vigiaDeDemora.parar();
      setTardando(false);
      // Sin respuesta, o con el servicio caído, no se sabe si la sesión sigue: se dice eso y se puede reintentar. Mandar a
      // Iniciar sesión haría creer que se cerró.
      if (!r.ok) {
        const causa = causaDeLaFalla(r);
        if (causa !== 'otra') return setRecuperacion({ tipo: 'sin-verificar', credencial: null, causa });
      }
      if (!r.ok || !entrarRef.current) return void recuperar();
      setRecuperacion(null);
      entrarRef.current(r.datos.data.session.accessToken, r.datos.data.session.expiresAt, r.datos.data.actor.identityId, r.fechaDelServidor ?? null, null);
    });
    return () => {
      vigente = false;
    };
  }, [alMontar, recuperar, vigiaDeDemora, reintentos]);

  /** DL-133: cuántas novedades hay sin leer, para la campana. Una lectura liviana: una novedad y el conteo. */
  const actualizarSinLeer = useCallback(async () => {
    const actual = sesionActual.current;
    if (!actual) return;
    const r = await api.consultarNovedades(actual.token, { limit: '1' });
    if (r.ok && sesionActual.current?.token === actual.token) setSinLeer(r.datos.unreadCount);
  }, []);

  /**
   * DL-166 (PV-6): la marca de Perfil, con las mismas lecturas que «Para responder» en Inicio y en Perfil. Se pide al
   * entrar, al volver del segundo plano y al salir de una solicitud o de «Mis hábitos», donde se responde. Inicio y Perfil
   * también la fijan con sus lecturas. Una falla no cambia la marca: no se afirma nada sin saberlo.
   */
  const actualizarMarca = useCallback(async () => {
    const actual = sesionActual.current;
    if (!actual) return;
    const [f, h, p] = await Promise.all([
      api.miBandejaDeFormularios(actual.token, { status: 'PENDING', limit: '1' }),
      api.misHabitos(actual.token),
      api.pedidosDeAccesoAMisHabitos(actual.token),
    ]);
    if (!f.ok || !h.ok || !p.ok || sesionActual.current?.token !== actual.token) return;
    marcaEnPerfil.fijar(paraResponder(f.datos.data, h.datos.data, p.datos.data));
  }, []);
  const rutaAnterior = useRef(ruta.nombre);
  useEffect(() => {
    const antes = rutaAnterior.current;
    rutaAnterior.current = ruta.nombre;
    if ((antes === 'mi-solicitud' || antes === 'mis-habitos') && antes !== ruta.nombre) void actualizarMarca();
  }, [ruta.nombre, actualizarMarca]);

  // Con sesión: el número de la campana, el token del teléfono renovado si la cuenta tiene los avisos activos, y un aviso
  // tocado antes de iniciar sesión, que ahora abre Novedades. Al volver del segundo plano o al llegar un aviso, el número
  // se vuelve a pedir.
  const tokenDeLaSesion = sesion?.token ?? null;
  useEffect(() => {
    const actual = sesionActual.current;
    if (!tokenDeLaSesion || !actual) {
      setSinLeer(null);
      return;
    }
    void actualizarSinLeer();
    void actualizarMarca();
    void renovar(dependenciasDeAvisos, { token: actual.token, identidadId: actual.identidadId }).catch(() => undefined);
    if (avisoPendiente.current) {
      avisoPendiente.current = false;
      ir({ nombre: 'novedades' });
    }
    const pendiente = destinoPendiente.alIniciarSesion();
    if (pendiente) ir(pendiente);
    const alVolver = AppState.addEventListener('change', (momento) => {
      if (momento === 'active') {
        void actualizarSinLeer();
        void actualizarMarca();
      }
    });
    const alLlegar = escucharAvisosRecibidos(() => void actualizarSinLeer());
    return () => {
      alVolver.remove();
      alLlegar();
    };
  }, [tokenDeLaSesion, actualizarSinLeer, actualizarMarca, ir, destinoPendiente]);

  // DL-136 y el recordatorio del profesional (`/abrir`, `/abrir/nutricion`, `/abrir/entrenamiento`): el enlace, con la app
  // cerrada (el que la abrió) o abierta. Con sesión, abre la invitación, Inicio o la pantalla principal del área; sin
  // sesión, queda pendiente y se abre al iniciarla: no se interrumpe la verificación de una credencial guardada. El enlace
  // que abrió la app se atiende una sola vez por proceso: si Android recrea la actividad, no se vuelve a navegar.
  useEffect(() => {
    const abrir = (url: string | null) => {
      const ruta = destinoPendiente.recibir(url, Boolean(sesionActual.current));
      if (ruta) ir(ruta);
    };
    void Linking.getInitialURL()
      .then((url) => abrir(enlaceInicialSinAtender(url)))
      .catch(() => undefined);
    const suscripcion = Linking.addEventListener('url', ({ url }) => abrir(url));
    return () => suscripcion.remove();
  }, [ir, destinoPendiente]);

  // Tocar un aviso de BE abre Novedades; sin sesión, queda pendiente hasta iniciarla (el aviso no muestra nada).
  useEffect(
    () =>
      escucharAvisosTocados((datos) => {
        if (!esAvisoDeBe(datos)) return;
        if (sesionActual.current) ir({ nombre: 'novedades' });
        else avisoPendiente.current = true;
      }),
    [ir],
  );

  /** «Iniciar sesión de nuevo» cuando no se pudo verificar: la persona elige no esperar, y la credencial se borra. */
  const iniciarDeNuevo = useCallback(() => {
    intentoDeRecuperacion.current++;
    vigiaDeDemora.parar();
    void renovador.borrar();
    setRecuperacion(null);
    ir({ nombre: 'login' });
  }, [ir, vigiaDeDemora]);

  // Al vencer, el token se descarta (la API lo rechazaría igual). Con la app en segundo plano el temporizador puede no
  // correr: al volver, si ya venció, se dice en ese momento y no recién con el primer pedido.
  // DL-229: una sesión renovable no vence en el teléfono. Al volver al frente se renueva (como mucho una vez cada 15
  // minutos, o si el token está por vencer); la renovación programa la suya antes de cada vencimiento, y solo una
  // respuesta definitiva de la API la termina (`alPerderLaSesionRenovable`). Nunca se corta en medio de un entrenamiento.
  useEffect(() => {
    if (!sesion) return;
    if (sesion.renovable) {
      const alVolver = AppState.addEventListener('change', (momento) => {
        if (momento === 'active') renovador.alVolverAlFrente();
      });
      return () => alVolver.remove();
    }
    const vencer = () => terminar({ nombre: 'login', aviso: avisoDeVencimiento(sesion) });
    const t = setTimeout(vencer, Math.max(0, Math.min(restanteMs(sesion, performance.now(), Date.now()), 2_147_000_000)));
    const suscripcion = AppState.addEventListener('change', (momento) => {
      if (momento !== 'active') return;
      if (restanteMs(sesion, performance.now(), Date.now()) <= 0) vencer();
      // El teléfono durmió y el reloj de pared dice que la sesión pudo vencer: no se declara, pero ninguna pantalla
      // muestra lo confirmado sin volver a preguntar. La API decide (SESSION_EXPIRED) o, sin red, no se ve nada.
      else if (quizasVencida(sesion, Date.now())) exigirVerificacion();
    });
    return () => {
      clearTimeout(t);
      suscripcion.remove();
    };
  }, [sesion, terminar]);

  // Botón «atrás» de Android: vuelve a la pantalla de origen, o a la madre de siempre, y nunca cierra la sesión. Desde una
  // raíz de la barra lleva a Inicio; en Inicio y en Bienvenida no hay anterior y decide el sistema. Un menú, un diálogo
  // o un visor abiertos son `Modal` y se cierran antes, con su `onRequestClose`. Con algo escrito sin guardar, pregunta.
  // Se registra una sola vez: `atras` lee la pantalla actual de una referencia.
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', atras);
    // App web: el «atrás» del navegador hace lo mismo (src/atras-del-navegador.web.ts); en el teléfono no hace nada.
    const dejarDeEscuchar = escucharAtrasDelNavegador(atras);
    return () => {
      suscripcion.remove();
      dejarDeEscuchar();
    };
  }, [atras]);

  const salir = useCallback(
    (motivo: Salida) => {
      // Si Cerrar mi cuenta pidió volver a entrar para confirmar el cierre, al iniciar sesión se vuelve ahí (alIniciarSesion).
      // Un SESSION_EXPIRED de la API es un vencimiento comprobado: el aviso dice cuánto duraba esa sesión, si se sabe.
      const aviso = motivo === 'sesion-vencida' ? avisoDeVencimiento(sesionActual.current) : AVISOS[motivo];
      // FR-01 · cerrar la sesión (o pedir el cierre de la cuenta) borra del teléfono lo escrito en los formularios de esa
      // cuenta. Una sesión vencida no: la persona no eligió salir, y al volver a entrar lo recupera.
      const cuenta = sesionActual.current?.identidadId;
      if (cuenta && borraLosBorradores(motivo)) void borradoresDeFormularios.borrarDeLaCuenta(cuenta);
      // Y su lista de compras, que sale de su plan.
      if (cuenta && borraLosBorradores(motivo)) void comprasEnElTelefono.borrarDeLaCuenta(cuenta);
      // No lleva el nombre de la cuenta: se borra al salir por cualquier motivo, así no la hereda quien entre después.
      elegirLaFigura(null);
      // Y dónde entrena cuando no va a su lugar de siempre.
      if (cuenta && borraLosBorradores(motivo)) void otroLadoEnElTelefono.borrarDeLaCuenta(cuenta);
      terminar(
        motivo === 'cierre-registrado'
          ? { nombre: 'bienvenida', aviso }
          : { nombre: 'login', aviso, ...(motivo === 'reautenticar' ? { alEntrar: 'cuenta' as const } : {}) },
      );
    },
    [terminar],
  );
  // DL-229: si la API dice que la sesión renovable ya no sirve (vencida a los 7 días sin uso o al tope, revocada o no
  // válida), se sale como con cualquier sesión perdida, con su aviso. Solo con una sesión: una respuesta tardía no saca a
  // nadie de Iniciar sesión.
  alPerderLaSesionRenovable = (motivo) => {
    if (sesionActual.current) salir(motivo);
  };

  /**
   * UF-01 (DL-169, UF-D4): pregunta qué falta para seguir (API-ACC-07), de a una pregunta por vez y con tope. Lo que se
   * muestra con la respuesta lo decide `compuertaConLaRespuesta`, según el momento: al entrar, la pantalla espera; de nuevo
   * (la app ya se usa, porque no se supo) o después de guardar el nombre, la pantalla sigue como está hasta la respuesta.
   */
  const preguntar = useCallback(
    async (token: string, momento: MomentoDeLaPregunta) => {
      if (preguntandoCon.current === token) return;
      preguntandoCon.current = token;
      if (momento === 'al-entrar') setCompuerta({ tipo: 'preguntando' });
      let respuesta: Awaited<ReturnType<typeof loQueFaltaParaSeguirConTope>>;
      try {
        respuesta = await loQueFaltaParaSeguirConTope(token, TOPE_DE_LO_QUE_FALTA_MS);
      } finally {
        if (preguntandoCon.current === token) preguntandoCon.current = null;
      }
      // Si mientras tanto la sesión terminó o cambió, la respuesta ya no corresponde.
      if (sesionActual.current?.token !== token) return;
      const siguiente = compuertaConLaRespuesta(momento, respuesta);
      if (!siguiente) return;
      if (siguiente.tipo === 'sesion-perdida') return salir(siguiente.motivo);
      if (siguiente.tipo === 'abierta') compuertaEnMemoria.abrir(token);
      setCompuerta(siguiente);
    },
    [salir],
  );

  // Con cada sesión, la pregunta de «Antes de seguir»; abierta en este proceso (Android recreó la pantalla), no se repite.
  useEffect(() => {
    if (!tokenDeLaSesion || compuertaEnMemoria.abierta(tokenDeLaSesion)) return;
    void preguntar(tokenDeLaSesion, 'al-entrar');
  }, [tokenDeLaSesion, preguntar]);

  // Sin saber qué falta (no hubo respuesta al entrar), la app se usa con lo guardado y vuelve a preguntar al volver al
  // primer plano y al cambiar de pantalla: la primera respuesta de la API decide.
  useEffect(() => {
    if (!tokenDeLaSesion || !vuelveAPreguntar(compuerta)) return;
    const token = tokenDeLaSesion;
    const alVolver = AppState.addEventListener('change', (momento) => {
      if (momento === 'active') void preguntar(token, 'de-nuevo');
    });
    return () => alVolver.remove();
  }, [compuerta, tokenDeLaSesion, preguntar]);
  useEffect(() => {
    const actual = sesionActual.current;
    if (actual && vuelveAPreguntar(compuertaActual.current)) void preguntar(actual.token, 'de-nuevo');
  }, [ruta, preguntar]);

  /** «Antes de seguir» guardó el nombre: se vuelve a preguntar qué falta y, con nada, entra (UF-01). */
  const alGuardarElNombre = useCallback(async () => {
    const actual = sesionActual.current;
    if (actual) await preguntar(actual.token, 'despues-de-guardar');
  }, [preguntar]);

  // «Antes de seguir» en lugar de la app, mientras falte algo o se esté preguntando (UF-01). Es una raíz: no se saltea, y
  // no lleva volver ni la barra.
  const enAntesDeSeguir = sesion !== null && recuperacion === null && requiereSesion(ruta) && !dejaSeguir(compuerta);
  // PG-13 (WP-PULIDO-GRANDES): después de «Antes de seguir», la presentación, una sola vez por teléfono y por cuenta. Como
  // «Antes de seguir», va en lugar de la app, sin la barra ni la campana. Mientras se lee lo guardado, no se muestra nada.
  const compuertaAbierta = sesion !== null && recuperacion === null && requiereSesion(ruta) && dejaSeguir(compuerta);
  const enLaPresentacion = compuertaAbierta && presentacion !== 'vista';
  // Con sesión verificada y nada pendiente: la barra y la campana. Mientras se verifica una sesión guardada, nada de la cuenta.
  const conSesion = compuertaAbierta && presentacion === 'vista';
  const raiz = esRaiz(ruta) || enAntesDeSeguir || enLaPresentacion;
  // Desde PA-02, también la sesión de entrenamiento lleva la barra: lo escrito queda guardado en el teléfono.
  const conBarra = conSesion && !sinBarraInferior(ruta);
  const entrenamientoEnCurso = useHayEntrenamientoEnCurso();
  // DL-214 (E04): con un entrenamiento en curso en este teléfono, Entrenamiento en la barra lleva a la sesión.
  const sesionQueSuena = useEntrenamientoEnCursoDelTelefono();
  const irDesdeLaBarra = (r: Ruta) => irConCuidado(r.nombre === 'entrenamiento' ? destinoDeLaZona('entrenamiento', sesionQueSuena, rutaActual.current) : r);
  const conMarcaEnPerfil = useMarcaEnPerfil();
  // DL-166 (PV-11): durante la sesión en vivo, la fila de acciones y la barra van fijas, apiladas y opacas; nada flota.
  const filaDeLaSesion = useFilaFija();
  const enLaSesion = conBarra && filaDeLaSesion !== null;
  // La versión nueva cambia las piezas del marco, no su armado: con ella a la vista, el fondo, la cabecera, la barra y el
  // lugar del contenido son los de `src/nuevo/`, también antes de entrar.
  const marco: typeof MARCO_DE_SIEMPRE = versionALaVista === 'nueva' ? MARCO_NUEVO : MARCO_DE_SIEMPRE;
  const momento = momentoDeLaApp({
    conSesion,
    recuperando: recuperacion !== null,
    preguntando: (enAntesDeSeguir && compuerta.tipo === 'preguntando') || (enLaPresentacion && presentacion !== 'pendiente'),
  });
  const { AnfitrionDePreguntas, Cabecera, DesvanecidoDeLaCabecera, FondoDeLaApp, BarraDeZonas, FundidoSobreLaBarra, FilaFijaDeLaSesion, lugarDelContenido, AnchoDeLaPantalla, PantallaDeInicio, PantallaDeSesion, PantallaDeEjecucionDeEntrenamiento, PantallaDeHoy, PantallaDePlanActual, PantallaDeRevisiones, PantallaDeRevision, PantallaDeRegistros, PantallaDeRegistroNutricional, PantallaDeOpcionDeComida, PantallaDeComidaDiferente, PantallaDeMiEvolucion, PantallaDeFotosDeChequeo, PantallaDePerfil, PantallaDeQuienVeQue, PantallaDeVinculo, PantallaDeVinculos, PantallaDeInvitacion, PantallaDeConsentimiento, PantallaDeFormularios, PantallaDeMiSolicitud, PantallaDeMisHabitos, PantallaDeCuenta, PantallaDePrivacidad, PantallaDeTusDatos, PantallaDeAyudaYContacto, PantallaDeAprender, PantallaDeNovedades, PantallaDeNotasDeCoordinacion, PantallaDeEntrenamiento, PantallaDeHistorial, PantallaDePlanDeEntrenamiento, PantallaDeCorreccion, PantallaDeRegistroRapido, PantallaDeMiRegistroDiario, PantallaDeBienvenida, PantallaDeRecuperacion, PantallaDePresentacion } = marco;
  // Dónde termina el contenido, en un solo lugar para todas las pantallas (hallazgos 5 y 12): el área que se desplaza
  // termina arriba de la barra, con su alto real (o el estimado, antes de medirla), su separación y el área segura.
  // Nada pasa por detrás de la barra. Fijas, durante la sesión, quedan fuera la barra y la fila de acciones.
  const ventana = useWindowDimensions();
  const filasDeLaBarra = disposicionDeLaBarra({ anchoDePantalla: ventana.width, escalaDeLetra: ventana.fontScale, zonas: ZONAS.map((z) => z.zona) }).filas.length;
  const lugar = lugarDelContenido({ conBarra, fija: enLaSesion, altoDeLaBarra, altoDeLaFila, insetAbajo: insets.bottom, filas: filasDeLaBarra, escalaDeLetra: ventana.fontScale });
  const faseDeLaRecuperacion: FaseDeLaRecuperacion | null = !recuperacion ? null : recuperacion.tipo === 'sin-verificar' ? { tipo: 'sin-verificar', causa: recuperacion.causa, sinSaber: recuperacion.credencial === null } : tardando ? { tipo: 'tardando' } : { tipo: 'comprobando' };

  /**
   * La sesión nueva, de Iniciar sesión o de Google (DL-138: entrar, vincular o crear la cuenta desde Iniciar sesión o desde
   * Crear cuenta). Es la misma sesión de BE, venga de donde venga, y sigue el mismo camino.
   */
  const entrar: AlIniciar = (token, expiresAt, identidadId, fechaDelServidor, renovacion) => {
    intentoDeRecuperacion.current++;
    memoria.olvidarLaSesion();
    alturas.current.clear();
    // DL-229: con el primer secreto de renovación, la sesión es renovable (la API lo manda porque esta APK lo declara).
    const nueva = crearSesion({ token, identidadId, expiresAt, fechaDelServidor, renovable: Boolean(renovacion) }, performance.now(), Date.now());
    const credencial: CredencialGuardada = { token, identidadId, expiresAt, vigenciaMs: nueva.vigenciaMs, ...(renovacion ? { renovacion: renovacionGuardada(renovacion) } : {}) };
    // La credencial va al almacenamiento seguro por la fila del renovador, antes que cualquier renovación: así nunca pisa
    // a una que llegue después (revisión del PR 378). Si no se pudo guardar, Cuenta lo dice: no se promete recordarla.
    const guardado = renovador.guardar(credencial);
    if (credencial.renovacion) renovador.empezar(credencial, { recien: true });
    else renovador.terminar();
    setSesion(nueva);
    setRecordada(null);
    // Antes de mostrar la app, la pregunta de «Antes de seguir» (UF-01): la sesión nueva no hereda la compuerta de otra.
    setCompuerta(compuertaAlEmpezar(token));
    void guardado.then((guardada) => {
      if (sesionActual.current?.token === token) setRecordada(guardada);
    });
    ir(alIniciarSesion(ruta));
  };
  entrarRef.current = entrar;

  return (
    // DL-170 (§3.3): con el visto bueno de Dirección a la muestra (2026-11-12), el vidrio va en toda la app (AV2-26).
    <ProveedorDeVidrio activo altoContraste={altoContraste}>
    {/* «padding» también en Android: con edge-to-edge (Expo SDK 54+) el sistema ya no achica la ventana al abrir el teclado
        (adjustResize deja de tener efecto), así que sin esto el teclado tapa los campos de abajo (validación de la 0.11.2).
        La raíz no pinta el fondo: lo dibuja FondoDeLaApp, su primer hijo, salvo con alto contraste. */}
    <KeyboardAvoidingView style={[estilos.raiz, altoContraste && estilos.raizLisa]} behavior="padding">
      <FondoDeLaApp />
      <Cabecera
        volverA={recuperacion || raiz ? null : anterior(ruta)}
        conLogo={raiz}
        conSesion={conSesion}
        actualizando={hayActualizaciones && sesion !== null}
        volver={volverConCuidado}
        sinLeer={conSesion ? sinLeer : null}
        abrirNovedades={() => irConCuidado({ nombre: 'novedades' })}
        titulo={tituloCompartido}
        cubierta={cubierta}
        altoContraste={altoContraste}
      />
      <View style={[estilos.desplazable, { marginBottom: lugar.margenAbajo }]}>
      <ScrollView
        ref={desplazamiento}
        contentContainerStyle={[estilos.contenido, { paddingBottom: lugar.rellenoAbajo }]}
        keyboardShouldPersistTaps="handled"
        onScroll={(e) => alDesplazar(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={100}
        onScrollBeginDrag={restauracion.alArrastrar}
        onContentSizeChange={alCambiarElContenido}
        refreshControl={
          conSesion && admiteTirarParaActualizar(ruta.nombre) ? (
            <RefreshControl refreshing={tirando} onRefresh={() => void alTirar()} colors={[COLOR.acento]} tintColor={COLOR.acento} progressBackgroundColor={COLOR.superficieElevada} />
          ) : undefined
        }
      >
        <ProveedorDeCambios registro={registroDeCambios}>
        {/* App web: lo guardado en el teléfono no sobrevive a recargar la pestaña (src/lo-que-se-pierde-al-recargar.ts). */}
        <LoQueSePierdeAlRecargar />
        <ContextoDelTitulo.Provider value={tituloCompartido}>
        <ContextoDeLaRutaVigente.Provider value={marcaDeLaRuta}>
        <AnchoDeLaPantalla ruta={ruta.nombre} momento={momento}>
          {!apiConfigurada ? <Aviso tipo="error" titulo="Este build no tiene una API configurada." /> : null}

          {recuperacion && faseDeLaRecuperacion ? (
            <PantallaDeRecuperacion
              fase={faseDeLaRecuperacion}
              reintentar={() => {
                if (recuperacion.tipo !== 'sin-verificar' || recuperacion.credencial) return void recuperar(recuperacion.tipo === 'sin-verificar' ? (recuperacion.credencial ?? undefined) : undefined);
                setRecuperacion({ tipo: 'verificando' });
                setReintentos((n) => n + 1);
              }}
              iniciarDeNuevo={iniciarDeNuevo}
            />
          ) : null}

          {!recuperacion && ruta.nombre === 'bienvenida' ? (
            <PantallaDeBienvenida aviso={ruta.aviso} crearCuenta={() => ir({ nombre: 'registro' })} iniciarSesion={() => ir({ nombre: 'login' })} identidad={`app ${version} · ${extra.appEnv ?? 'ambiente no declarado'} · commit ${commit}`} />
          ) : null}

          {ruta.nombre === 'registro' ? <PantallaDeRegistro irALogin={(correo) => ir({ nombre: 'login', ...(correo ? { correo } : {}) })} mostrarAviso={subir} alIniciar={entrar} /> : null}

          {ruta.nombre === 'login' ? (
            <PantallaDeLogin aviso={ruta.aviso} correoInicial={ruta.correo} irARegistro={() => ir({ nombre: 'registro' })} irARecuperar={() => ir({ nombre: 'recuperar-el-acceso' })} alIniciar={entrar} subir={subir} />
          ) : null}

          {/* UF-03 (DL-169): recuperar el acceso; al cambiar la contraseña entra como el login. */}
          {ruta.nombre === 'recuperar-el-acceso' ? <PantallaDeRecuperarElAcceso irALogin={() => ir({ nombre: 'login' })} alIniciar={entrar} subir={subir} /> : null}

          {/* UF-01 (DL-169): mientras falte algo para seguir, o mientras se pregunta, «Antes de seguir» en lugar de la app. */}
          {enAntesDeSeguir && sesion ? (
            <PantallaAntesDeSeguir key={sesion.token} compuerta={compuerta} token={sesion.token} identidadId={sesion.identidadId} salir={salir} alGuardar={alGuardarElNombre} />
          ) : null}

          {/* PG-13 (WP-PULIDO-GRANDES): la primera vez, la presentación; al terminarla, lo visto se guarda y sigue la app. */}
          {enLaPresentacion && sesion && presentacion === 'pendiente' ? <PantallaDePresentacion key={sesion.identidadId} token={sesion.token} identidadId={sesion.identidadId} /> : null}

          {requiereSesion(ruta) && sesion && dejaSeguir(compuerta) && presentacion === 'vista' ? (
            <>
              {/* Volver, sin depender del botón ni de un gesto del sistema (10-B10 §9), está en la cabecera. */}
              {ruta.nombre === 'inicio' ? <PantallaDeInicio token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'perfil' ? <PantallaDePerfil token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'quien-ve-que' ? <PantallaDeQuienVeQue token={sesion.token} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'tus-datos' ? <PantallaDeTusDatos token={sesion.token} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'ayuda-y-contacto' ? <PantallaDeAyudaYContacto ir={ir} /> : null}
              {ruta.nombre === 'aprender' ? <PantallaDeAprender tema={ruta.tema} leccion={ruta.leccion} ir={ir} /> : null}
              {ruta.nombre === 'cuenta' ? (
                <PantallaDeCuenta key={ruta.seccion ?? 'datos'} token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} seccion={ruta.seccion} sesionRecordada={recordada} sesionRenovable={sesion.renovable === true} />
              ) : null}
              {ruta.nombre === 'novedades' ? <PantallaDeNovedades token={sesion.token} salir={salir} ir={ir} alCambiarSinLeer={setSinLeer} /> : null}
              {ruta.nombre === 'vinculos' ? <PantallaDeVinculos token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'notas-de-coordinacion' ? <PantallaDeNotasDeCoordinacion token={sesion.token} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'invitacion' ? (
                <PantallaDeInvitacion key={ruta.secreto ? JSON.stringify(ruta.secreto) : 'codigo'} token={sesion.token} secreto={ruta.secreto} salir={salir} ir={ir} />
              ) : null}
              {ruta.nombre === 'vinculo' ? (
                <PantallaDeVinculo key={ruta.id} token={sesion.token} identidadId={sesion.identidadId} id={ruta.id} salir={salir} ir={ir} volver={volver} subir={subir} />
              ) : null}
              {ruta.nombre === 'consentimiento' ? (
                <PantallaDeConsentimiento key={(ruta.vinculoIds ?? [ruta.vinculoId]).join(',')} token={sesion.token} vinculoId={ruta.vinculoId} vinculoIds={ruta.vinculoIds} recienAceptado={ruta.recienAceptado} salir={salir} ir={ir} volver={volver} subir={subir} />
              ) : null}
              {/* WP-COMPARTIR (DL-176): la misma pantalla, para todo lo que se puede compartir entre tus profesionales. */}
              {ruta.nombre === 'compartir-todo' ? <PantallaDeConsentimiento key="todo" token={sesion.token} vinculoId={null} salir={salir} ir={ir} volver={volver} subir={subir} /> : null}
              {ruta.nombre === 'hoy' ? <PantallaDeHoy token={sesion.token} salir={salir} ir={ir} subir={subir} accion={ruta.accion} comida={ruta.comida} llevarA={llevarA} /> : null}
              {ruta.nombre === 'plan-actual' ? <PantallaDePlanActual token={sesion.token} identidadId={sesion.identidadId} compras={ruta.compras} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'revisiones' ? <PantallaDeRevisiones key={ruta.area} token={sesion.token} area={ruta.area} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'revision' ? <PantallaDeRevision key={ruta.id} token={sesion.token} area={ruta.area} id={ruta.id} salir={salir} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'registros-nutricionales' ? <PantallaDeRegistros token={sesion.token} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'registro-nutricional' ? <PantallaDeRegistroNutricional key={ruta.id} token={sesion.token} id={ruta.id} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'opcion-de-comida' ? (
                <PantallaDeOpcionDeComida
                  key={`${ruta.id}:${ruta.registroId ?? ''}`}
                  token={sesion.token}
                  opcionId={ruta.id}
                  comidaId={ruta.comidaId}
                  registroId={ruta.registroId}
                  salir={salir}
                  ir={ir}
                  volver={volver}
                />
              ) : null}
              {ruta.nombre === 'comida-diferente' ? (
                <PantallaDeComidaDiferente
                  key={ruta.comidaId}
                  token={sesion.token}
                  planId={ruta.planId}
                  diaTipoId={ruta.diaTipoId}
                  comidaId={ruta.comidaId}
                  comida={ruta.comida}
                  fecha={ruta.fecha}
                  salir={salir}
                  ir={ir}
                  volver={volver}
                />
              ) : null}
              {ruta.nombre === 'mi-evolucion' ? <PantallaDeMiEvolucion token={sesion.token} salir={salir} ir={ir} vista={ruta.vista} metrica={ruta.metrica} subir={subir} /> : null}
              {ruta.nombre === 'fotos-de-chequeo' ? <PantallaDeFotosDeChequeo token={sesion.token} salir={salir} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'entrenamiento' ? <PantallaDeEntrenamiento token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'sesion-de-entrenamiento' ? (
                <PantallaDeSesion
                  key={ruta.draftId}
                  token={sesion.token}
                  draftId={ruta.draftId}
                  occurrenceId={ruta.occurrenceId}
                  sesion={ruta.sesion}
                  fechaDeLaSesion={ruta.fecha}
                  modo={ruta.modo}
                  etiqueta={ruta.etiqueta}
                  salir={salir}
                  ir={ir}
                  subir={subir}
                />
              ) : null}
              {ruta.nombre === 'ejecucion-de-entrenamiento' ? <PantallaDeEjecucionDeEntrenamiento key={ruta.id} token={sesion.token} id={ruta.id} avisoInicial={ruta.aviso} esfuerzo={ruta.esfuerzo} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'corregir-ejecucion' ? <PantallaDeCorreccion key={ruta.id} token={sesion.token} id={ruta.id} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'registro-rapido' ? (
                <PantallaDeRegistroRapido
                  key={ruta.occurrenceId}
                  token={sesion.token}
                  occurrenceId={ruta.occurrenceId}
                  fecha={ruta.fecha}
                  etiqueta={ruta.etiqueta}
                  sessionId={ruta.sessionId}
                  planId={ruta.planId}
                  salir={salir}
                  ir={ir}
                  volver={volver}
                  subir={subir}
                />
              ) : null}
              {ruta.nombre === 'historial-de-entrenamiento' ? <PantallaDeHistorial token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'plan-de-entrenamiento' ? <PantallaDePlanDeEntrenamiento key={ruta.id} token={sesion.token} id={ruta.id} salir={salir} /> : null}
              {ruta.nombre === 'mis-solicitudes' ? <PantallaDeFormularios token={sesion.token} identidadId={sesion.identidadId} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'mi-solicitud' ? <PantallaDeMiSolicitud key={ruta.id} token={sesion.token} identidadId={sesion.identidadId} id={ruta.id} salir={salir} volver={volverAFormularios} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'mis-habitos' ? <PantallaDeMisHabitos token={sesion.token} salir={salir} ir={ir} subir={subir} /> : null}
              {ruta.nombre === 'mi-registro-diario' ? <PantallaDeMiRegistroDiario token={sesion.token} salir={salir} ir={ir} /> : null}
              {ruta.nombre === 'privacidad' ? <PantallaDePrivacidad token={sesion.token} salir={salir} ir={ir} volver={volver} /> : null}
            </>
          ) : null}
          {requiereSesion(ruta) && !sesion ? (
            <Aviso tipo="info" titulo={AVISOS['sesion-no-valida']}>
              <Boton texto="Iniciar sesión" onPress={() => ir({ nombre: 'login' })} />
            </Aviso>
          ) : null}
        </AnchoDeLaPantalla>
        </ContextoDeLaRutaVigente.Provider>
        </ContextoDelTitulo.Provider>
        </ProveedorDeCambios>
      </ScrollView>
      {/* Debajo de la línea de la cabecera, el contenido se desvanece en lugar de cortarse de golpe (AV2-T26). */}
      <DesvanecidoDeLaCabecera cubierta={cubierta} altoContraste={altoContraste} />
      {/* Y arriba de la barra flotante, se apaga en un fundido corto: el área termina donde empieza la cápsula. */}
      {lugar.fundido && !altoContraste ? <FundidoSobreLaBarra /> : null}
      </View>
      {/* La barra flota debajo del final del área que se desplaza (lugar.margenAbajo). Resalta la raíz donde empezó el
          camino hasta esta pantalla; en Novedades, ninguna. */}
      {enLaSesion && filaDeLaSesion ? <FilaFijaDeLaSesion fila={filaDeLaSesion} abajo={altoDeLaBarra ?? 0} alMedir={setAltoDeLaFila} /> : null}
      {conSesion ? <BarraDeZonas actual={pestanaActiva(ruta)} ir={irDesdeLaBarra} alMedir={setAltoDeLaBarra} oculta={!conBarra} entrenamientoEnCurso={entrenamientoEnCurso} marcaEnPerfil={conMarcaEnPerfil} fija={enLaSesion} /> : null}
      {/* Las preguntas de la app («¿Salir sin guardar?»), iguales en la APK y en la web (src/preguntas.ts). */}
      <AnfitrionDePreguntas />
      {/* Los íconos de la barra del sistema: claros sobre Azul noche, oscuros sobre Claro. */}
      <StatusBar style={BARRA_DEL_SISTEMA[tema]} />
    </KeyboardAvoidingView>
    </ProveedorDeVidrio>
  );
}

const ISOTIPO = require('./assets/isotipo.png');

/** Las áreas de BE en la bienvenida, con el ícono y el nombre de la barra. */
const AREAS_DE_LA_BIENVENIDA: readonly { readonly icono: NombreDeIcono; readonly texto: string }[] = [
  { icono: 'nutricion', texto: 'Nutrición' },
  { icono: 'entrenamiento', texto: 'Entrenamiento' },
  { icono: 'antropometria', texto: 'Evolución' },
];

const estilos = estilosPorTema((COLOR) => ({
  // Sin fondo propio: lo dibuja FondoDeLaApp (DL-170). Liso solo mientras se lee la apariencia y con alto contraste.
  raiz: { flex: 1 },
  raizLisa: { backgroundColor: COLOR.fondo },
  // El desplazamiento y el desvanecido de la cabecera, que va encima de su borde de arriba.
  desplazable: { flex: 1 },
  // El margen de abajo del área y el relleno final del contenido los decide `lugarDelContenido`, con el alto de la barra
  // y el inset real del sistema (safe-area-context): Android es edge-to-edge desde Expo SDK 54.
  contenido: { padding: 20 },
  isotipoGrande: { width: 180, height: 180, alignSelf: 'center', marginTop: 16 },
  lema: { fontSize: 14, fontWeight: '800', letterSpacing: 3, color: COLOR.acento, textAlign: 'center', marginTop: 12 },
  areasDeBienvenida: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 20, rowGap: 8, marginBottom: 12 },
  areaDeBienvenida: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoDeArea: { fontSize: 15, fontWeight: '600', color: COLOR.texto },
  tituloBienvenida: { fontSize: 26, fontWeight: '700', color: COLOR.texto, marginVertical: 12, textAlign: 'center' },
  // PG-13: la línea de la versión y el commit sigue (07 §34), más chica: es para quien prueba, no para la persona.
  identidad: { fontSize: 11, lineHeight: 15, color: COLOR.tenue, marginTop: 32, textAlign: 'center' },
}));
