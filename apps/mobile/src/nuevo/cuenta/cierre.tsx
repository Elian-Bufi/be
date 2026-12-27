/**
 * «Cerrar mi cuenta»: qué se termina, qué se borra y qué queda, el texto que se acepta, y una palabra escrita para
 * confirmar. Todo en la misma pantalla, sin una ventana encima.
 *
 * - **Lo que se dice es lo que pasa hoy** (`loQuePasaAlCerrar`): cerrar no borra la historia. Quien quiera que se borre tiene
 *   el camino al lado, y conviene antes, porque después no se puede entrar a leer la respuesta.
 * - **El texto de las consecuencias se ve entero**, con su versión: es la que se manda, y la API la exige (06 §5.7.4).
 * - **Escribir CERRAR** es la confirmación: no se cierra una cuenta con un toque de más.
 * - **Si la respuesta no llega**, se vuelve a pedir con la misma clave: la API devuelve lo que ya pasó, aunque la sesión ya no
 *   sirva. Si pide volver a entrar, al entrar se vuelve acá.
 */
import { COPY, VERSION_VIGENTE } from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from '../../api';
import { dia } from '../../formato';
import type { Ir, Salida } from '../../navegacion';
import { retirarAvisos } from '../../pantallas/cuenta';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Icono } from '../icono';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { quienVe } from '../perfil/quien-ve';
import { useQuienVe } from '../perfil/usar-quien-ve';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { escribioCerrar, loQuePasaAlCerrar, PALABRA_PARA_CERRAR } from './cuenta';

type Paso = 'quieto' | 'enviando' | 'incierto' | 'volver-a-entrar' | { readonly error: string };

export function Cierre({ token, identidadId, salir, ir, sesionPerdida }: { readonly token: string; readonly identidadId: string; readonly salir: (m: Salida) => void; /** Sin él (antes de entrar), no ofrece ir a Tus datos: todavía no se puede. */ readonly ir?: Ir; readonly sesionPerdida: AlPerderLaSesion }) {
  const [paso, setPaso] = useState<Paso>('quieto');
  const [palabra, setPalabra] = useState('');
  const clave = useRef<string | null>(null);
  // Con el cierre en curso o en duda, una lectura de fondo rechazada no saca de acá: perdería la clave con que se reintenta.
  const enDuda = useRef(false);
  enDuda.current = paso === 'enviando' || paso === 'incierto';
  const alLeer = useCallback<AlPerderLaSesion>((r) => (enDuda.current ? false : sesionPerdida(r)), [sesionPerdida]);
  const foto = useQuienVe(token, alLeer);
  const profesionales = foto.r?.ok ? quienVe(foto.r.datos, dia).filter((p) => !p.terminado).map((p) => p.nombre) : null;
  const consecuencias = VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE;
  const parrafos = consecuencias.texto.split('\n\n').slice(1);
  const enviando = paso === 'enviando';
  const incierto = paso === 'incierto';
  const listo = incierto || escribioCerrar(palabra);

  async function cerrar() {
    if (enviando || !listo) return;
    // Con la respuesta en duda, la misma clave: la API contesta lo que ya pasó, y no lo hace dos veces.
    if (!incierto || !clave.current) clave.current = nuevaClaveDeIdempotencia();
    setPaso('enviando');
    await retirarAvisos(token, identidadId);
    const r = await api.solicitarCierre(token, clave.current);
    if (r.ok) return salir('cierre-registrado');
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setPaso('incierto');
    if (r.codigo === 'STEP_UP_REQUIRED') return setPaso('volver-a-entrar');
    if (sesionPerdida(r)) return;
    const textoViejo = r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'CONSEQUENCES_NOT_PRESENTED');
    setPaso({ error: textoViejo ? COPY.versionDesactualizadaApk : COPY.noDisponible });
  }

  return (
    <View style={estilos.pantalla}>
      <Texto clase="pantalla">No se puede deshacer.</Texto>
      <View style={estilos.lista}>
        {loQuePasaAlCerrar(profesionales).map((x) => (
          <View key={x.titulo} style={estilos.renglon}>
            <Icono nombre={x.icono} tamano={22} color="tenue" />
            <View style={estilos.textos}>
              <Texto clase="nombre">{x.titulo}</Texto>
              <Texto clase="nota" color="tenue">
                {x.texto}
              </Texto>
            </View>
          </View>
        ))}
      </View>
      {ir ? (
      <View style={estilos.dos}>
        <Boton texto="Descargar mis datos" icono="descargar" alto="chico" alTocar={() => ir({ nombre: 'tus-datos' })} style={estilos.parejo} />
        <Boton texto="Pedir que se borren" icono="solicitar" alto="chico" alTocar={() => ir({ nombre: 'tus-datos' })} style={estilos.parejo} />
      </View>
      ) : null}

      <Seccion titulo="El texto que aceptás al cerrarla">
        <View style={estilos.legal}>
          {parrafos.map((p) => (
            <Texto key={p} clase="nota">
              {p}
            </Texto>
          ))}
          <Texto clase="nota" color="tenue" selectable>
            {`Versión ${consecuencias.id}`}
          </Texto>
        </View>
      </Seccion>

      {incierto ? <Aviso titulo={COPY.cierreSinConfirmar} icono="aviso" /> : null}
      {paso === 'volver-a-entrar' ? (
        <Aviso titulo={COPY.stepUp} icono="candado">
          <Boton texto="Iniciar sesión de nuevo" tipo="principal" alTocar={() => salir('reautenticar')} />
        </Aviso>
      ) : null}
      {typeof paso === 'object' ? <Aviso titulo={paso.error} icono="aviso" /> : null}
      {paso === 'volver-a-entrar' ? null : (
        <View style={estilos.confirmar}>
          {incierto ? null : (
            <Campo etiqueta={`Para confirmar, escribí ${PALABRA_PARA_CERRAR}`} value={palabra} onChangeText={setPalabra} editable={!enviando} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} />
          )}
          <Boton texto={enviando ? 'Cerrando tu cuenta…' : incierto ? COPY.reintentar : COPY.cerrarMiCuenta} tipo="peligro" alto="grande" ocupado={enviando} deshabilitado={!listo} alTocar={() => void cerrar()} />
        </View>
      )}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  lista: { gap: ESPACIO.normal },
  renglon: { flexDirection: 'row', gap: ESPACIO.medio },
  textos: { flex: 1, gap: 2 },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  legal: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  confirmar: { gap: ESPACIO.medio },
}));
