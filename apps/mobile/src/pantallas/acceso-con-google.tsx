/**
 * APK · «Continuar con Google» en Iniciar sesión y en Crear cuenta (WP-ACCESO-GOOGLE; DEUDA_LEGAJO DL-138, RF-003,
 * UC-E05). Sin el client ID en el build no se muestra nada y la pantalla queda como siempre. Los mismos pasos que el
 * website, con la misma regla del dominio (`pasoDeAccesoConGoogle`):
 * - **Entrar** (API-GOO-01): la persona elige su cuenta de Google y la API abre la sesión, que se guarda como la del login.
 * - **Vincular** (API-GOO-02): si ya hay una cuenta BE con ese correo y contraseña, Google se le suma solo después de que la
 *   persona confirma esa contraseña. Nunca se vincula sola (UC-E05 E02).
 * - **Crear** (API-GOO-03): si no hay cuenta, el alta con las mismas tres casillas que el alta con correo. Registra un
 *   asesorado, como el alta con correo (DL-024). Desde DL-169 (UF-01, UF-D2) lleva «Nombre y apellido», obligatorio, con
 *   el nombre de la cuenta de Google que propone la API ya escrito: la persona lo confirma o lo corrige.
 * Mientras dura un paso, el correo y la contraseña quedan detrás de «Volver»: el acceso local sigue siempre (UC-E05 E01).
 * El aviso de prueba de Google va solo en las builds que lo muestran (UF-08, `ambiente.ts`).
 */
import { COPY, COPY_ACCESO_GOOGLE as C, COPY_DEL_NOMBRE, LARGO_MAXIMO_DEL_NOMBRE_VISIBLE, pasoDeAccesoConGoogle, type PasoDeAccesoConGoogle, type RenovacionDeLaSesion } from '@be/domain';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { ActosDelAlta, erroresDeLosActos, NINGUN_ACTO_MARCADO, type ActosMarcados, type ErroresDeLosActos } from '../actos-del-alta';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../ambiente';
import { api } from '../api';
import { CLIENT_ID_WEB_DE_GOOGLE, elegirCuentaDeGoogle } from '../google';
import { revisarElNombre } from '../nombre-obligatorio';
import { usePiezasDelAcceso } from '../piezas-del-acceso';

/**
 * La misma firma que el login: la sesión de BE y la hora del servidor de la respuesta (DL-012). DL-229: con el primer
 * secreto de renovación, si la API lo mandó (`session.renewal`); sin él, la sesión de siempre, de 12 h.
 */
export type AlIniciar = (token: string, expiresAt: string, identidadId: string, fechaDelServidor: string | null, renovacion?: RenovacionDeLaSesion | null) => void;

type Estado =
  | { readonly tipo: 'inicio'; readonly aviso: string | null }
  | { readonly tipo: 'eligiendo' }
  | { readonly tipo: 'verificando' }
  | { readonly tipo: 'vincular'; readonly idToken: string; readonly correo: string }
  | { readonly tipo: 'crear'; readonly idToken: string; readonly correo: string; readonly nombre: string | null };

type Seguir = (paso: PasoDeAccesoConGoogle, idToken: string) => void;

/**
 * `subir` lleva la pantalla al principio, donde están el paso nuevo y los avisos: el botón que se toca puede quedar al
 * final de un formulario largo.
 */
export function AccesoConGoogle({ alIniciar, subir, children }: { alIniciar: AlIniciar; subir: () => void; children: ReactNode }) {
  if (!CLIENT_ID_WEB_DE_GOOGLE) return <>{children}</>;
  return (
    <ConGoogle alIniciar={alIniciar} subir={subir}>
      {children}
    </ConGoogle>
  );
}

function ConGoogle({ alIniciar, subir, children }: { alIniciar: AlIniciar; subir: () => void; children: ReactNode }) {
  const { Aviso, BotonDeGoogle, Separador } = usePiezasDelAcceso();
  const [estado, setEstado] = useState<Estado>({ tipo: 'inicio', aviso: null });

  const seguir: Seguir = (paso, idToken) => {
    switch (paso.tipo) {
      case 'SESION': {
        const { session, actor } = paso.sesion.data;
        return alIniciar(session.accessToken, session.expiresAt, actor.identityId, paso.fechaDelServidor, session.renewal ?? null);
      }
      case 'VINCULAR':
        subir();
        return setEstado({ tipo: 'vincular', idToken, correo: paso.correo });
      case 'CREAR':
        subir();
        return setEstado({ tipo: 'crear', idToken, correo: paso.correo, nombre: paso.nombre });
      case 'AVISO':
      case 'CAMPO':
        // Un aviso al entrar, o uno que invalida lo que dio Google: de vuelta al principio, con el correo y la contraseña.
        subir();
        return setEstado({ tipo: 'inicio', aviso: paso.mensaje });
    }
  };

  // Un doble toque no abre dos veces la elección de cuenta: el estado recién cambia en el próximo dibujo.
  const enCurso = useRef(false);
  async function continuar() {
    if (enCurso.current) return;
    enCurso.current = true;
    try {
      setEstado({ tipo: 'eligiendo' });
      const cuenta = await elegirCuentaDeGoogle();
      if (cuenta.tipo === 'NO_DISPONIBLE') return setEstado({ tipo: 'inicio', aviso: C.noDisponible });
      if (cuenta.tipo !== 'ID_TOKEN') return setEstado({ tipo: 'inicio', aviso: null });
      setEstado({ tipo: 'verificando' });
      seguir(pasoDeAccesoConGoogle('ENTRAR', await api.iniciarSesionConGoogle(cuenta.idToken), 'APK'), cuenta.idToken);
    } finally {
      enCurso.current = false;
    }
  }

  const volver = () => setEstado({ tipo: 'inicio', aviso: null });

  if (estado.tipo === 'vincular') return <PasoDeVincular key={estado.idToken} idToken={estado.idToken} correo={estado.correo} seguir={seguir} volver={volver} subir={subir} />;
  if (estado.tipo === 'crear') return <PasoDeCrear key={estado.idToken} idToken={estado.idToken} correo={estado.correo} propuesta={estado.nombre} seguir={seguir} volver={volver} subir={subir} />;

  const ocupado = estado.tipo === 'eligiendo' || estado.tipo === 'verificando';
  return (
    <>
      {estado.tipo === 'inicio' && estado.aviso ? <Aviso tipo="error" titulo={estado.aviso} /> : null}
      <BotonDeGoogle texto={estado.tipo === 'verificando' ? C.verificando : C.continuarConGoogle} ocupado={ocupado} onPress={() => void continuar()} />
      <Separador texto={C.separador} />
      {children}
    </>
  );
}

/** Anuncia el título del paso al abrirlo: el lector de pantalla dice dónde está la persona. */
function useAnuncio(titulo: string) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(titulo);
  }, [titulo]);
}

/** GOOGLE_LINK_REQUIRED: confirmar la contraseña de la cuenta BE de ese correo (API-GOO-02). */
function PasoDeVincular({ idToken, correo, seguir, volver, subir }: { idToken: string; correo: string; seguir: Seguir; volver: () => void; subir: () => void }) {
  const { Aviso, Boton, Campo, Parrafo, Subtitulo } = usePiezasDelAcceso();
  useAnuncio(C.vincularTitulo);
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (enviando) return;
    setAviso(null);
    if (!contrasena) return setError(C.contrasenaRequerida);
    setError(null);
    setEnviando(true);
    const paso = pasoDeAccesoConGoogle('VINCULAR', await api.vincularGoogle(idToken, contrasena), 'APK');
    setEnviando(false);
    if (paso.tipo === 'CAMPO') return setError(paso.mensaje);
    if (paso.tipo === 'AVISO' && !paso.reiniciar) {
      subir();
      return setAviso(paso.mensaje);
    }
    if (paso.tipo === 'SESION') setContrasena('');
    seguir(paso, idToken);
  }

  return (
    <>
      <Subtitulo>{C.vincularTitulo}</Subtitulo>
      {aviso ? <Aviso tipo="error" titulo={aviso} /> : null}
      <Parrafo>{C.vincularTexto(correo)}</Parrafo>
      <Campo
        etiqueta={C.contrasena}
        value={contrasena}
        onChangeText={setContrasena}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        error={error}
      />
      <Boton texto={enviando ? C.vinculando : C.vincular} onPress={() => void enviar()} ocupado={enviando} />
      <Boton texto={C.volver} tipo="secundario" onPress={volver} deshabilitado={enviando} />
    </>
  );
}

/** Los errores del paso de crear: el nombre y las tres casillas. */
type ErroresDeCrear = ErroresDeLosActos & { readonly nombre?: string };

/**
 * GOOGLE_ACCOUNT_NOT_FOUND: crear la cuenta con Google, con «Nombre y apellido», A1, A2 y la declaración de mayoría de
 * edad (API-GOO-03). `propuesta` es el nombre de la cuenta de Google que trajo la API (DL-169, UF-D2), o `null`.
 */
function PasoDeCrear({
  idToken,
  correo,
  propuesta,
  seguir,
  volver,
  subir,
}: {
  idToken: string;
  correo: string;
  propuesta: string | null;
  seguir: Seguir;
  volver: () => void;
  subir: () => void;
}) {
  const { Aviso, Boton, Campo, Parrafo, Subtitulo } = usePiezasDelAcceso();
  useAnuncio(C.crearTitulo);
  const [nombre, setNombre] = useState(propuesta ?? '');
  const [marcados, setMarcados] = useState<ActosMarcados>(NINGUN_ACTO_MARCADO);
  const [errores, setErrores] = useState<ErroresDeCrear>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (enviando) return;
    setAviso(null);
    const revisado = revisarElNombre(nombre);
    const encontrados: ErroresDeCrear = { ...(revisado.ok ? {} : { nombre: revisado.mensaje }), ...erroresDeLosActos(marcados) };
    setErrores(encontrados);
    if (!revisado.ok || Object.keys(encontrados).length > 0) return subir();
    setEnviando(true);
    const paso = pasoDeAccesoConGoogle('CREAR', await api.registrarConGoogle(idToken, marcados.mayoria, revisado.nombre), 'APK');
    setEnviando(false);
    if (paso.tipo === 'CAMPO') {
      // El nombre (DL-169) o la casilla de mayoría de edad: lo dice su campo.
      setErrores(paso.campo === 'nombre' ? { nombre: paso.mensaje } : { mayoria: paso.mensaje });
      return subir();
    }
    if (paso.tipo === 'AVISO' && !paso.reiniciar) {
      setAviso(paso.mensaje);
      return subir();
    }
    seguir(paso, idToken);
  }

  const cantidad = Object.keys(errores).length;
  return (
    <>
      <Subtitulo>{C.crearTitulo}</Subtitulo>
      {cantidad > 0 ? <Aviso tipo="error" titulo={COPY.resumenDeErrores(cantidad)} /> : null}
      {aviso ? <Aviso tipo="error" titulo={aviso} /> : null}
      <Parrafo>{C.crearTexto(correo)}</Parrafo>
      {AVISOS_DE_PRUEBA_VISIBLES ? <Parrafo tenue>{C.avisoDePrueba}</Parrafo> : null}
      <Campo
        etiqueta={COPY_DEL_NOMBRE.etiqueta}
        ayuda={propuesta ? COPY_DEL_NOMBRE.ayudaConGoogle : COPY_DEL_NOMBRE.ayuda}
        value={nombre}
        onChangeText={setNombre}
        maxLength={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE + 20}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="name"
        textContentType="name"
        error={errores.nombre}
      />
      <ActosDelAlta marcados={marcados} errores={errores} alCambiar={(acto, valor) => setMarcados((m) => ({ ...m, [acto]: valor }))} />
      <Boton texto={enviando ? C.creando : C.crear} onPress={() => void enviar()} ocupado={enviando} />
      <Boton texto={C.volver} tipo="secundario" onPress={volver} deshabilitado={enviando} />
    </>
  );
}
