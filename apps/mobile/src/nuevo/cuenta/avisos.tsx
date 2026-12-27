/**
 * «Avisos»: si este teléfono avisa, y de qué.
 *
 * Los avisos y sus recordatorios son los de siempre (`../../avisos.ts`): prenderlos pide el permiso del teléfono en ese
 * momento, nunca antes, y la primera vez prende también los dos recordatorios, porque para eso se activan. Un aviso dice solo
 * que hay algo para ver, sin datos de salud ni nombres. Donde no llegan (la app web), se dice dónde se ve lo nuevo.
 */
import { COPY_NOVEDADES as N, type PreferenciasDeAvisos } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { api } from '../../api';
import { activar, desactivar, estadoGuardado, type EstadoDeAvisos } from '../../avisos';
import { dependenciasDeAvisos } from '../../avisos-del-telefono';
import { AVISOS_SEGUN_DONDE } from '../../avisos-segun-donde';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { Boton } from '../boton';
import { Interruptor } from '../campo';
import { NoSePudo, Verificando } from '../inicio/bloques';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';

interface Props {
  readonly token: string;
  readonly identidadId: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
}

export function Avisos(props: Props) {
  const sin = AVISOS_SEGUN_DONDE.sinAvisos;
  if (!sin) return <AvisosQueLlegan {...props} />;
  return (
    <Aviso titulo={sin.titulo} texto={sin.texto} icono="novedades">
      <Boton texto="Ver tus novedades" alTocar={() => props.ir({ nombre: 'novedades' })} />
    </Aviso>
  );
}

function AvisosQueLlegan({ token, identidadId, sesionPerdida }: Props) {
  const [estado, setEstado] = useState<EstadoDeAvisos | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  // Lo recién guardado, hasta que se vuelva a leer.
  const [guardadas, setGuardadas] = useState<(PreferenciasDeAvisos & { readonly updatedAt: string | null }) | null>(null);
  const lectura = useLecturaRecordada(token, 'preferencias-de-avisos', useCallback(() => api.consultarPreferenciasDeAvisos(token), [token]), sesionPerdida);
  const preferencias = guardadas ?? (lectura.r?.ok ? lectura.r.datos.data : null);

  useEffect(() => {
    void estadoGuardado(dependenciasDeAvisos, identidadId).then(setEstado);
  }, [identidadId]);

  async function guardar(nuevas: PreferenciasDeAvisos) {
    if (guardando) return;
    setGuardando(true);
    setProblema(null);
    const r = await api.reemplazarPreferenciasDeAvisos(token, nuevas);
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) setGuardadas(r.datos.data);
    else setProblema(r.tipo === 'RED' ? 'No pudimos guardar el cambio: no hay conexión. Probá de nuevo.' : 'No pudimos guardar el cambio. Probá de nuevo.');
  }

  async function alternar() {
    if (ocupado) return;
    setOcupado(true);
    setProblema(null);
    const sesion = { token, identidadId };
    const nuevo = estado?.tipo === 'activos' ? await desactivar(dependenciasDeAvisos, sesion) : await activar(dependenciasDeAvisos, sesion);
    setOcupado(false);
    if (nuevo.tipo === 'error') {
      if (sesionPerdida(nuevo.resultado)) return;
      setProblema(nuevo.sinConexion ? 'No hay conexión: no sabemos si el cambio quedó. Probá de nuevo.' : 'No pudimos registrar el cambio. Probá de nuevo.');
      return;
    }
    setEstado(nuevo);
    if (nuevo.tipo === 'activos' && preferencias && preferencias.updatedAt === null) void guardar({ mealLogReminder: true, trainingLogReminder: true });
  }

  if (estado === null) return <Verificando />;
  const activos = estado.tipo === 'activos';
  return (
    <View style={estilos.pantalla}>
      <View style={estilos.llaves}>
        <Interruptor texto={N.avisosTitulo} detalle={ocupado ? 'Un momento…' : activos ? 'Prendidos' : 'Apagados'} prendido={activos} deshabilitado={ocupado} alCambiar={() => void alternar()} />
        <Texto clase="nota" color="tenue">
          {N.avisosExplicacion}
        </Texto>
      </View>
      {estado.tipo === 'sin-permiso' ? (
        <Aviso titulo="El teléfono no deja que BE te avise" texto="Se cambia en los ajustes del teléfono, en los permisos de BE." icono="candado">
          <Boton texto="Abrir los ajustes" alTocar={() => void Linking.openSettings().catch(() => undefined)} />
        </Aviso>
      ) : null}
      {estado.tipo === 'no-disponibles' ? <Aviso titulo="Esta versión de la app no puede avisar" texto="Lo nuevo lo ves igual en Novedades, con la campana de arriba." icono="info" /> : null}
      {problema ? <Aviso titulo={problema} icono="aviso" /> : null}
      {activos ? (
        <Seccion titulo="Recordarte" style={estilos.deFilas}>
          {!preferencias && lectura.r === null ? <Verificando /> : null}
          {!preferencias && lectura.r && !lectura.r.ok ? <NoSePudo falla={lectura.r} reintentar={() => void lectura.cargar()} /> : null}
          {preferencias ? (
            <View>
              <Interruptor
                texto="Registrar tus comidas"
                detalle="A las 15:00 y a las 22:00, si ese día no registraste ninguna."
                prendido={preferencias.mealLogReminder}
                deshabilitado={guardando}
                alCambiar={(v) => void guardar({ mealLogReminder: v, trainingLogReminder: preferencias.trainingLogReminder })}
              />
              <Interruptor
                texto="Tus sesiones de entrenamiento"
                detalle="A las 10:00, el día que toca o si quedó una pendiente. A las 22:00, si no la registraste."
                prendido={preferencias.trainingLogReminder}
                deshabilitado={guardando}
                alCambiar={(v) => void guardar({ mealLogReminder: preferencias.mealLogReminder, trainingLogReminder: v })}
              />
            </View>
          ) : null}
        </Seccion>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  llaves: { gap: ESPACIO.minimo },
  deFilas: { gap: ESPACIO.minimo },
}));
