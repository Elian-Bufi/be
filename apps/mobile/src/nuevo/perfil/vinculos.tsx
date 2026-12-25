/**
 * «Vínculos y solicitudes»: quién quiere acompañarte, quiénes te acompañan, quiénes ya no, y las solicitudes de antes.
 *
 * - **Una solicitud se responde acá**, sin diálogo aparte: arriba de los botones dice qué es y qué implica aceptar (10-B04),
 *   y aceptar lleva a los permisos. Rechazar no pide motivo.
 * - **Los vínculos van por profesional**, no por área: tocar a alguien abre todo lo suyo.
 */
import { COPY, COPY_INVITACION, COPY_VINCULO as V, ETIQUETA_DE_FINALIDAD, type Resultado, type SolicitudDeVinculo } from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { dia } from '../../formato';
import { falloDe, useClaveDeIntento, type Fallo } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { Avatar } from './avatar';
import { CLAVE_DE_LAS_SOLICITUDES, leerSolicitudesRecibidas } from './lecturas';
import { Listo } from './permisos-del-vinculo';
import { areasEnUnaFrase, quienVe, type Profesional } from './quien-ve';
import { useQuienVe } from './usar-quien-ve';

export function PantallaDeVinculosNueva({ token, identidadId, salir, ir, subir }: { token: string; identidadId: string; salir: (motivo: Salida) => void; ir: Ir; subir: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const recibidas = useLecturaRecordada(token, CLAVE_DE_LAS_SOLICITUDES, useCallback(() => leerSolicitudesRecibidas(api, token), [token]), sesionPerdida);
  const foto = useQuienVe(token, sesionPerdida);
  const [rechazada, setRechazada] = useState(false);
  const datos = foto.r?.ok ? foto.r.datos : null;
  const todos = datos ? quienVe(datos, dia) : [];
  const actualizar = () => {
    void recibidas.cargar();
    void foto.cargar();
  };
  const fila = (p: Profesional) => (
    <Renglon
      key={p.id}
      titulo={p.nombre}
      detalle={p.terminado ? `${areasEnUnaFrase(p)} · ya no ve tus datos` : `${areasEnUnaFrase(p)} · ${T.desde(dia(p.desde))}`}
      antes={<Avatar token={token} identidad={p.id} nombre={p.nombre} diametro={40} />}
      alTocar={() => ir({ nombre: 'vinculo', id: p.areas[0]!.vinculo.relationshipId })}
    />
  );
  const activos = todos.filter((p) => !p.terminado);
  const terminados = todos.filter((p) => p.terminado);
  return (
    <View style={estilos.pantalla}>
      <Texto clase="pantalla" accessibilityRole="header">
        {T.todosTusVinculos}
      </Texto>
      {rechazada ? <Listo texto={V.solicitudRechazada} /> : null}
      <SinActualizar visible={foto.sinActualizar || recibidas.sinActualizar} reintentar={actualizar} />

      {recibidas.r && !recibidas.r.ok ? <NoSePudo falla={recibidas.r} reintentar={() => void recibidas.cargar()} /> : null}
      {recibidas.r?.ok
        ? recibidas.r.datos.map((s) => (
            <Solicitud
              key={`${s.relationshipRequestId}:${s.version}`}
              s={s}
              token={token}
              sesionPerdida={sesionPerdida}
              alActualizar={actualizar}
              alAceptar={(vinculoId) => ir({ nombre: 'consentimiento', vinculoId, recienAceptado: true })}
              alRechazar={() => {
                setRechazada(true);
                subir();
                actualizar();
              }}
            />
          ))
        : null}

      <Seccion titulo="Te acompañan" style={estilos.deFilas}>
        {foto.r === null ? <Verificando /> : null}
        {foto.r && !foto.r.ok ? <NoSePudo falla={foto.r} reintentar={() => void foto.cargar()} /> : null}
        {datos && activos.length === 0 ? (
          <Texto clase="lectura" color="tenue">
            Hoy no te acompaña ningún profesional.
          </Texto>
        ) : null}
        <View>{activos.map(fila)}</View>
        <View style={estilos.boton}>
          <Boton texto={COPY_INVITACION.tengoUnCodigo} icono="mas" alto="chico" alTocar={() => ir({ nombre: 'invitacion' })} />
        </View>
      </Seccion>
      {terminados.length > 0 ? (
        <Seccion titulo="Ya no te acompañan" style={estilos.deFilas}>
          <View>{terminados.map(fila)}</View>
        </Seccion>
      ) : null}
      <SolicitudesAnteriores token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} />
    </View>
  );
}

type Que = 'aceptar' | 'rechazar';

/** Un resultado incierto se reintenta con la misma clave; cambiar de decisión es otro intento y usa otra. */
function Solicitud({ s, token, sesionPerdida, alAceptar, alRechazar, alActualizar }: { readonly s: SolicitudDeVinculo; readonly token: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean; readonly alAceptar: (vinculoId: string) => void; readonly alRechazar: () => void; readonly alActualizar: () => void }) {
  const intento = useClaveDeIntento();
  const enCurso = useRef(false);
  const [enviando, setEnviando] = useState<Que | null>(null);
  const [fallo, setFallo] = useState<{ readonly que: Que; readonly fallo: Fallo } | null>(null);
  const nombre = s.professional.displayName;

  async function decidir(que: Que) {
    if (enCurso.current) return;
    if (fallo && fallo.que !== que) intento.descartar();
    enCurso.current = true;
    setEnviando(que);
    setFallo(null);
    const clave = intento.actual();
    const terminar = (r: Resultado<unknown>) => {
      enCurso.current = false;
      intento.registrar(r);
      setEnviando(null);
      if (!r.ok && !sesionPerdida(r)) setFallo({ que, fallo: falloDe(r) });
    };
    if (que === 'aceptar') {
      const r = await api.aceptarSolicitud(token, s.relationshipRequestId, s.version, clave);
      terminar(r);
      if (r.ok) alAceptar(r.datos.data.relationshipId);
      return;
    }
    const r = await api.rechazarSolicitud(token, s.relationshipRequestId, s.version, clave);
    terminar(r);
    if (r.ok) alRechazar();
  }
  // Lo que se veía ya no es lo vigente: decidir de nuevo fallaría igual.
  const vieja = fallo?.fallo.tipo === 'actualizar' || fallo?.fallo.tipo === 'no-revelable';
  const texto = (que: Que, normal: string, mientras: string) => (enviando === que ? mientras : fallo?.que === que && fallo.fallo.tipo === 'incierto' ? COPY.reintentar : normal);
  return (
    <View style={estilos.solicitud}>
      <View style={[estilos.quien, estilos.arriba]}>
        <Avatar token={token} identidad={null} nombre={nombre} diametro={48} />
        <View style={estilos.textos}>
          <Texto clase="nombre" accessibilityRole="header">
            {`${nombre} quiere acompañarte en ${s.scope.label}`}
          </Texto>
          <Texto clase="nota" color="tenue">
            {[ETIQUETA_DE_FINALIDAD[s.purpose], `la mandó el ${dia(s.createdAt)}`, s.expiresAt ? `vence el ${dia(s.expiresAt)}` : null].filter(Boolean).join(' · ')}
          </Texto>
        </View>
      </View>
      <Texto clase="nota">{V.detalleDeSolicitud}</Texto>
      <Texto clase="nota">{V.confirmarAceptacion(nombre, s.scope.label)}</Texto>
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo.fallo.mensaje}
        </Texto>
      ) : null}
      <View style={estilos.dos}>
        {vieja ? (
          <Boton texto="Actualizar" tipo="principal" alTocar={alActualizar} />
        ) : (
          <>
            <Boton texto={texto('rechazar', 'Rechazar', 'Rechazando…')} etiqueta={V.rechazarSolicitud} alTocar={() => void decidir('rechazar')} ocupado={enviando === 'rechazar'} deshabilitado={enviando !== null} style={estilos.segunElTexto} />
            <Boton texto={texto('aceptar', V.aceptarVinculo, 'Aceptando…')} tipo="principal" alTocar={() => void decidir('aceptar')} ocupado={enviando === 'aceptar'} deshabilitado={enviando !== null} style={estilos.segunElTexto} />
          </>
        )}
      </View>
    </View>
  );
}

/** Las ya resueltas, plegadas: se leen recién cuando se abren. */
function SolicitudesAnteriores({ token, identidadId, sesionPerdida }: { readonly token: string; readonly identidadId: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean }) {
  const [abiertas, setAbiertas] = useState(false);
  return (
    <Seccion style={estilos.deFilas}>
      <Pressable {...accesibilidadDelDesplegable(abiertas, 'Solicitudes anteriores')} onPress={() => setAbiertas((a) => !a)} style={({ pressed }) => [estilos.pliegue, pressed && estilos.apretada]}>
        <Icono nombre="linea-de-tiempo" tamano={22} color="tenue" />
        <Texto clase="nombre" style={estilos.textos}>
          Solicitudes anteriores
        </Texto>
        <Icono nombre={abiertas ? 'arriba' : 'abajo'} tamano={20} color="tenue" />
      </Pressable>
      {abiertas ? <ListaDeAnteriores token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} /> : null}
    </Seccion>
  );
}

function ListaDeAnteriores({ token, identidadId, sesionPerdida }: { readonly token: string; readonly identidadId: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean }) {
  const { estado, recargar, verMas } = useListaPaginada(useCallback((cursor?: string) => api.consultarSolicitudes(token, { cursor }), [token]), sesionPerdida);
  if (estado.tipo === 'cargando') return <Verificando />;
  if (estado.tipo === 'error') {
    return (
      <Aviso titulo={estado.sinConexion ? 'Sin conexión: no pudimos confirmar esto.' : 'No pudimos cargar esto.'} icono={estado.sinConexion ? 'sin-conexion' : 'info'}>
        <Boton texto={COPY.reintentar} alTocar={() => void recargar()} />
      </Aviso>
    );
  }
  const resueltas = estado.items.filter((s) => s.advisee.identityId === identidadId && s.state !== 'PENDIENTE');
  return (
    <View>
      {resueltas.length === 0 && !estado.siguiente ? (
        <Texto clase="nota" color="tenue">
          {V.sinSolicitudes}
        </Texto>
      ) : null}
      {resueltas.map((s) => (
        <Renglon key={s.relationshipRequestId} titulo={s.professional.displayName} detalle={`${s.scope.label} · ${V.estadoDeSolicitud[s.state]} · ${s.initiatedBy === 'PROFESSIONAL' ? 'recibida' : 'enviada'} el ${dia(s.createdAt)}`} />
      ))}
      {estado.siguiente ? <Boton texto={estado.mas === 'cargando' ? 'Cargando…' : estado.mas === 'libre' ? 'Ver más' : COPY.reintentar} alto="chico" ocupado={estado.mas === 'cargando'} alTocar={() => void verMas()} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.minimo },
  boton: { flexDirection: 'row', marginTop: ESPACIO.chico },
  solicitud: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.senalBorde, backgroundColor: K.senalVelo },
  quien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  arriba: { alignItems: 'flex-start' },
  textos: { flex: 1, gap: 2 },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  segunElTexto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  pliegue: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  apretada: { opacity: 0.6 },
}));
