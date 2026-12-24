/**
 * Dos secciones de Cuenta en la APK.
 * - **Avisos en este teléfono** (WP-NOVEDADES-Y-AVISOS, DL-133; RF-062): activarlos pide el permiso de Android en ese
 *   momento; un aviso dice solo que hay algo para ver, sin datos de salud ni nombres. Con los avisos activos, los
 *   recordatorios diarios de registro: comidas (15:00 y 22:00) y entrenamiento (22:00), si ese día no hay ninguno. Al
 *   activar los avisos por primera vez los dos recordatorios se encienden, porque se activan para eso; se apagan con su
 *   casilla. Sin Firebase en esta versión, se dice que no están disponibles: las novedades siguen en su pantalla.
 * - **Tu nombre** (DL-009 y DL-040, decididas por Dirección el 2026-10-15): el que ven tus profesionales mientras tengas un
 *   vínculo vigente con ellos. Desde el 12/12 es una fila de «Tus datos» que se edita al tocarla. Cada cambio es una versión. Desde DL-169 (WP-USO-FINAL, UF-D3) es obligatorio: se cambia
 *   pero no se quita, y vacío lo dice el campo, como el 422 de la API.
 */
import {
  COPY_DEL_NOMBRE,
  COPY_NOVEDADES,
  LARGO_MAXIMO_DEL_NOMBRE_VISIBLE,
  normalizarNombreVisible,
  type PreferenciasDeAvisos,
  type Resultado,
} from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { activar, desactivar, estadoGuardado, type EstadoDeAvisos } from '../avisos';
import { dependenciasDeAvisos } from '../avisos-del-telefono';
import { useSePierdeAlRecargar } from '../cambios-sin-guardar';
import { Cargando, ErrorConReintento } from '../estados';
import { mensajeDelNombreEnLaRespuesta, revisarElNombre } from '../nombre-obligatorio';
import type { PerfilCompartido } from '../perfil-propio-compartido';
import { View } from 'react-native';
import { Aviso, Boton, Campo, Casilla, Parrafo, Seccion } from '../ui';
import { FilaDeMisDatos, TEXTOS_DE_MIS_DATOS, estilos as estilosDeLaFila, usePerfilCompartido } from './cuenta-datos-del-perfil';
import { AVISOS_SEGUN_DONDE } from '../avisos-segun-donde';

type Carga<T> = { tipo: 'cargando' } | { tipo: 'listo'; datos: T } | { tipo: 'error'; sinConexion: boolean };

interface PropsDeLosAvisos {
  token: string;
  identidadId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}

/** Donde los avisos no llegan (la app web) no se ofrece activarlos: dice dónde se ve lo nuevo. */
export function SeccionDeAvisos(props: PropsDeLosAvisos) {
  const sin = AVISOS_SEGUN_DONDE.sinAvisos;
  if (!sin) return <AvisosQueLlegan {...props} />;
  return (
    <Aviso tipo="info" titulo={sin.titulo}>
      <Parrafo>{sin.texto}</Parrafo>
    </Aviso>
  );
}

function AvisosQueLlegan({ token, identidadId, sesionPerdida }: PropsDeLosAvisos) {
  const [estado, setEstado] = useState<EstadoDeAvisos | null>(null);
  const [preferencias, setPreferencias] = useState<Carga<PreferenciasDeAvisos & { updatedAt: string | null }>>({ tipo: 'cargando' });
  const [ocupado, setOcupado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargarPreferencias = useCallback(async () => {
    setPreferencias({ tipo: 'cargando' });
    const r = await api.consultarPreferenciasDeAvisos(token);
    if (sesionPerdida(r)) return;
    setPreferencias(r.ok ? { tipo: 'listo', datos: r.datos.data } : { tipo: 'error', sinConexion: r.tipo === 'RED' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    void estadoGuardado(dependenciasDeAvisos, identidadId).then(setEstado);
    void cargarPreferencias();
  }, [identidadId, cargarPreferencias]);

  async function guardarPreferencias(nuevas: PreferenciasDeAvisos) {
    setGuardando(true);
    setAviso(null);
    const r = await api.reemplazarPreferenciasDeAvisos(token, nuevas);
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) setPreferencias({ tipo: 'listo', datos: r.datos.data });
    else setAviso(r.tipo === 'RED' ? 'No pudimos guardar el cambio: no hay conexión. Probá de nuevo.' : 'No pudimos guardar el cambio. Probá de nuevo.');
  }

  async function alternar() {
    if (ocupado) return;
    setOcupado(true);
    setAviso(null);
    const sesion = { token, identidadId };
    const nuevo = estado?.tipo === 'activos' ? await desactivar(dependenciasDeAvisos, sesion) : await activar(dependenciasDeAvisos, sesion);
    setOcupado(false);
    if (nuevo.tipo === 'error') {
      if (sesionPerdida(nuevo.resultado)) return;
      setAviso(nuevo.sinConexion ? 'No hay conexión: no sabemos si el cambio quedó. Probá de nuevo.' : 'No pudimos registrar el cambio. Probá de nuevo.');
      return;
    }
    setEstado(nuevo);
    // La primera vez que se activan, los recordatorios se encienden: los avisos se activan para eso.
    if (nuevo.tipo === 'activos' && preferencias.tipo === 'listo' && preferencias.datos.updatedAt === null) {
      void guardarPreferencias({ mealLogReminder: true, trainingLogReminder: true });
    }
  }

  const activos = estado?.tipo === 'activos';
  return (
    <Seccion titulo={COPY_NOVEDADES.avisosTitulo}>
      <Parrafo tenue>{COPY_NOVEDADES.avisosExplicacion}</Parrafo>
      {estado === null ? <Cargando forma="renglones" /> : null}
      {estado?.tipo === 'activos' ? <Parrafo>{COPY_NOVEDADES.avisosActivos}</Parrafo> : null}
      {estado?.tipo === 'apagados' ? <Parrafo>{COPY_NOVEDADES.avisosInactivos}</Parrafo> : null}
      {estado?.tipo === 'sin-permiso' ? <Aviso tipo="info" titulo={COPY_NOVEDADES.avisosSinPermiso} /> : null}
      {estado?.tipo === 'no-disponibles' ? <Aviso tipo="info" titulo={COPY_NOVEDADES.avisosNoDisponibles} /> : null}
      {aviso ? <Aviso tipo="error" titulo={aviso} /> : null}
      {estado !== null ? (
        <Boton
          texto={ocupado ? 'Un momento…' : activos ? COPY_NOVEDADES.avisosDesactivar : COPY_NOVEDADES.avisosActivar}
          tipo={activos ? 'secundario' : 'primario'}
          onPress={() => void alternar()}
          ocupado={ocupado}
        />
      ) : null}
      {activos ? (
        <>
          {preferencias.tipo === 'cargando' ? <Cargando forma="renglones" /> : null}
          {preferencias.tipo === 'error' ? <ErrorConReintento sinConexion={preferencias.sinConexion} onReintentar={cargarPreferencias} /> : null}
          {preferencias.tipo === 'listo' ? (
            <>
              <Casilla
                marcada={preferencias.datos.mealLogReminder}
                titulo="Comidas"
                texto={COPY_NOVEDADES.recordatorioComidas}
                onCambio={(v) => !guardando && void guardarPreferencias({ mealLogReminder: v, trainingLogReminder: preferencias.datos.trainingLogReminder })}
              />
              <Casilla
                marcada={preferencias.datos.trainingLogReminder}
                titulo="Entrenamiento"
                texto={COPY_NOVEDADES.recordatorioEntrenamiento}
                onCambio={(v) => !guardando && void guardarPreferencias({ mealLogReminder: preferencias.datos.mealLogReminder, trainingLogReminder: v })}
              />
              <Parrafo tenue>{COPY_NOVEDADES.recordatoriosExplicacion}</Parrafo>
            </>
          ) : null}
        </>
      ) : null}
    </Seccion>
  );
}

/**
 * `perfilCompartido`: el perfil que lee la pantalla, el mismo que usa «Datos para tus profesionales». Guardar el nombre
 * deja la versión nueva para esa sección, y al revés: ninguna escribe sobre una versión vieja.
 */
export function SeccionDeTuNombre({
  token,
  sesionPerdida,
  perfilCompartido,
}: {
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  perfilCompartido: PerfilCompartido;
}) {
  const perfil = usePerfilCompartido(perfilCompartido);
  const [texto, setTexto] = useState('');
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  useSePierdeAlRecargar(perfil.tipo === 'listo' && editando && normalizarNombreVisible(texto) !== (perfil.datos.displayName ?? ''));

  const cargar = useCallback(async () => {
    const datos = await perfilCompartido.cargar();
    if (datos) setTexto(datos.displayName ?? '');
  }, [perfilCompartido]);

  async function guardar() {
    if (perfil.tipo !== 'listo' || guardando) return;
    // DL-169 (UF-D3): el nombre se cambia, no se quita. Vacío, largo o con invisibles, lo dice el campo.
    const revisado = revisarElNombre(texto);
    if (!revisado.ok) {
      setError(revisado.mensaje);
      return;
    }
    setGuardando(true);
    setError(null);
    setGuardado(false);
    const r = await api.editarPerfilPropio(token, { expectedVersion: perfil.datos.version, changes: { displayName: revisado.nombre } });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfilCompartido.adoptar(r.datos.data);
      setTexto(r.datos.data.displayName ?? '');
      setEditando(false);
      setGuardado(true);
      return;
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setError(COPY_DEL_NOMBRE.cambioEnOtroLugar);
      void cargar();
      return;
    }
    const delCampo = r.tipo === 'API' ? mensajeDelNombreEnLaRespuesta(r.issues) : null;
    if (delCampo) {
      setError(delCampo);
      return;
    }
    setError(r.tipo === 'RED' ? 'No hay conexión: no sabemos si el cambio quedó. Probá de nuevo.' : 'No pudimos guardar tu nombre. Probá de nuevo.');
  }

  if (perfil.tipo !== 'listo') {
    return (
      <View style={estilosDeLaFila.bloque}>
        {perfil.tipo === 'cargando' ? <Cargando forma="renglones" /> : null}
        {perfil.tipo === 'error' ? <ErrorConReintento sinConexion={perfil.sinConexion} onReintentar={cargar} /> : null}
      </View>
    );
  }
  const nombre = perfil.datos.displayName;
  // 12/12 (Elián): una fila de «Tus datos»; el campo aparece solo al tocar «Cambiar».
  return (
    <FilaDeMisDatos
      etiqueta="Nombre"
      valor={nombre || TEXTOS_DE_MIS_DATOS.sinCargar}
      vacio={!nombre}
      accion={
        editando
          ? undefined
          : {
              texto: nombre ? TEXTOS_DE_MIS_DATOS.cambiar : TEXTOS_DE_MIS_DATOS.agregar,
              onPress: () => {
                // Parte del nombre que se ve ahora: el de la última lectura o el último guardado.
                setTexto(nombre ?? '');
                setGuardado(false);
                setEditando(true);
              },
            }
      }
    >
      {guardado ? <Aviso tipo="exito" titulo={COPY_NOVEDADES.guardado} /> : null}
      {editando ? (
            <>
              <Campo
                etiqueta={COPY_DEL_NOMBRE.etiqueta}
                ayuda={TEXTOS_DE_MIS_DATOS.quienLosVe}
                autoFocus
                value={texto}
                onChangeText={setTexto}
                onBlur={() => setTexto(normalizarNombreVisible(texto))}
                maxLength={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE + 20}
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="name"
                textContentType="name"
                error={error}
              />
              <Boton texto={guardando ? 'Guardando…' : 'Guardar'} onPress={() => void guardar()} ocupado={guardando} />
              <Boton
                texto="Cancelar"
                tipo="secundario"
                onPress={() => {
                  setEditando(false);
                  setError(null);
                  setTexto(perfil.datos.displayName ?? '');
                }}
                deshabilitado={guardando}
              />
            </>
          ) : null}
      {!editando && error ? <Aviso tipo="error" titulo={error} /> : null}
    </FilaDeMisDatos>
  );
}
