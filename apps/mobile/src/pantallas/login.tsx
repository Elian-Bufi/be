/**
 * APK · Iniciar sesión (PROTO-10-ACC-05): un único mensaje neutral para todo fallo (10-B02:198-225). Desde UF-03 de
 * WP-USO-FINAL (DL-169), «¿Olvidaste tu contraseña?» lleva a Recuperar el acceso.
 * DL-138: «Continuar con Google» arriba del correo y la contraseña, si el build tiene el client ID. La sesión que abre
 * Google sigue el mismo camino que la del login.
 */
import { COPY, COPY_RECUPERACION } from '@be/domain';
import { useState } from 'react';
import { api } from '../api';
import { usePiezasDelAcceso } from '../piezas-del-acceso';
import { AccesoConGoogle, type AlIniciar } from './acceso-con-google';

export function PantallaDeLogin({
  aviso,
  correoInicial = '',
  alIniciar,
  irARegistro,
  irARecuperar,
  subir,
}: {
  aviso?: string;
  /** El de la cuenta recién creada: queda puesto, y solo falta la contraseña. */
  correoInicial?: string;
  /** El identificador de la identidad solo sirve para mostrar lo propio (por ejemplo, los vínculos donde es asesorado). */
  /** `fechaDelServidor`: la cabecera `Date` de la respuesta, para medir la vigencia contra el reloj del servidor. */
  alIniciar: AlIniciar;
  irARegistro: () => void;
  /** UF-03 (DL-169): «¿Olvidaste tu contraseña?». */
  irARecuperar: () => void;
  /** Lleva la pantalla al principio, donde aparecen los pasos y los avisos de Google. */
  subir: () => void;
}) {
  const { Aviso, Boton, Campo, Titulo } = usePiezasDelAcceso();
  const [correo, setCorreo] = useState(correoInicial);
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    if (enviando) return;
    if (!correo.trim() || !contrasena) return setError('Completá el correo electrónico y la contraseña.');
    setEnviando(true);
    setError(null);
    const r = await api.iniciarSesion(correo, contrasena);
    setEnviando(false);
    if (r.ok) {
      setContrasena('');
      return alIniciar(r.datos.data.session.accessToken, r.datos.data.session.expiresAt, r.datos.data.actor.identityId, r.fechaDelServidor ?? null, r.datos.data.session.renewal ?? null);
    }
    if (r.tipo === 'RED') return setError(COPY.resultadoIncierto);
    if (r.codigo === 'RATE_LIMITED') return setError(COPY.demasiadosIntentos);
    if (r.codigo === 'INVALID_CREDENTIALS' || r.codigo === 'INVALID_REQUEST') return setError(COPY.loginFallido);
    return setError(COPY.noDisponible);
  }

  return (
    <>
      <Titulo>Iniciar sesión</Titulo>
      <AccesoConGoogle alIniciar={alIniciar} subir={subir}>
        {aviso && !error ? <Aviso tipo="info" titulo={aviso} /> : null}
        {error ? <Aviso tipo="error" titulo={error} /> : null}
        <Campo
          etiqueta="Correo electrónico"
          value={correo}
          onChangeText={setCorreo}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="go"
          onSubmitEditing={() => (contrasena ? void enviar() : undefined)}
        />
        <Campo
          etiqueta="Contraseña"
          value={contrasena}
          onChangeText={setContrasena}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void enviar()}
        />
        <Boton texto={enviando ? 'Iniciando sesión…' : COPY.iniciarSesion} onPress={enviar} ocupado={enviando} />
        <Boton texto={COPY_RECUPERACION.enlace} tipo="enlace" onPress={irARecuperar} />
        <Boton texto="¿No tenés cuenta? Crear cuenta" tipo="enlace" onPress={irARegistro} />
      </AccesoConGoogle>
    </>
  );
}
