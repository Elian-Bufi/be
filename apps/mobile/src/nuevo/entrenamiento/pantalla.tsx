/**
 * Entrenamiento: «Hoy · Plan · Historial». La raíz lee el plan de hoy, que comparten Hoy y Plan, y resuelve lo que no es una
 * sesión: sin plan, plan no disponible o una lectura que falló. El Historial no depende de eso (DL-096).
 *
 * La pestaña se recuerda con la clave de siempre, y tocar «Entrenamiento» otra vez en la barra vuelve a Hoy.
 */
import { COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE, COPY_REVISIONES_PROPIAS, CUANDO_EN_LA_APP, sesionDeEjemplo } from '@be/domain';
import { useCallback } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { useAccesoRetirado, useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { textoDePrescripcion } from '../../pantallas/entrenamiento';
import { ejerciciosYSeries } from '../../series-de-la-sesion';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { useAlPedirHoy, VISTA_RECORDADA } from '../../volver-a-hoy';
import { Boton } from '../boton';
import { Ejemplo } from '../ejemplo';
import { AvisoDelTope, faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { Pestanas } from '../pestanas';
import { ENTRENAR_PIDE_LA_SALUD, PlanNoDisponible } from '../plan-no-disponible';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { EnCursoDeOtroDia } from './acciones';
import { deCuando } from './dia';
import { HistorialDeEntrenamiento } from './historial';
import { HoyDeEntrenamiento, useEnCurso } from './hoy';
import { OtraCosaHoy } from './hice-otra-actividad';
import type { AlPerderLaSesion } from './lecturas';
import { PlanDeEntrenamiento } from './plan';

type Vista = 'HOY' | 'PLAN' | 'HISTORIAL';
const VISTAS: readonly { readonly valor: Vista; readonly texto: string }[] = [
  { valor: 'HOY', texto: COPY_ENTRENAMIENTO_POR_SERIE.hoy },
  { valor: 'PLAN', texto: COPY_ENTRENAMIENTO_POR_SERIE.plan },
  { valor: 'HISTORIAL', texto: COPY_ENTRENAMIENTO_POR_SERIE.historial },
];

const AYUDAS = {
  HOY: {
    titulo: 'Cómo registrar tu sesión',
    pasos: [
      { titulo: 'Mirá qué lleva', texto: 'El aro es la sesión en minutos: cada parte es un ejercicio. Tocá una, o su foto, para verlo; con su nombre se abre la técnica.' },
      { titulo: 'Empezala', texto: 'Vas serie por serie, con la espera entre una y otra. Podés pausar y seguir más tarde.' },
      { titulo: 'O contala después', texto: 'Con «Ya la hice» la registrás sin cronómetro, en un rato.' },
      { titulo: 'Si hoy no podés', texto: 'Avisalo con «Hoy no puedo». Contar por qué es opcional.' },
      { titulo: 'Si fue otro día', texto: 'Abajo está «Registrar otro día», para los últimos treinta.' },
      { titulo: 'Si hiciste otra cosa', texto: 'Con «Hice otra actividad» anotás una caminata, un partido o lo que haya sido. Va aparte de tus sesiones.' },
    ],
  },
  PLAN: {
    titulo: 'Cómo leer tu plan',
    pasos: [
      { titulo: 'Las sesiones', texto: 'Elegí una arriba para ver cuánto lleva, qué músculos trabaja y sus ejercicios.' },
      { titulo: 'Las series por músculo', texto: 'La barra llena cuenta las series del ejercicio que lo trabaja; la clara, las de los que acompañan.' },
      { titulo: 'La línea de cada ejercicio', texto: 'Es la carga más alta que registraste cada semana. Donde se corta, no hay registro.' },
    ],
  },
  HISTORIAL: {
    titulo: 'Cómo leer tu historial',
    pasos: [
      { titulo: 'Las semanas', texto: 'Cada bloque es una sesión; los que están vacíos por dentro son otras actividades. Tocá una semana para ver las suyas.' },
      { titulo: 'Las sesiones', texto: 'Tocá una para ver lo que registraste o corregirlo.' },
    ],
  },
} as const;

export function PantallaDeEntrenamientoNueva({ token, identidadId, salir, ir, subir }: { token: string; identidadId: string; salir: (m: Salida) => void; ir: Ir; subir?: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { retirado, accesoRetirado } = useAccesoRetirado();
  const hoy = useDiaDeLaApi();
  const [vista, setVista] = useSeleccionRecordada<Vista>(token, VISTA_RECORDADA.entrenamiento, 'HOY');
  useAlPedirHoy('entrenamiento', useCallback(() => setVista('HOY'), [setVista]));
  const elegirVista = (v: Vista) => {
    setVista(v);
    subir?.();
  };
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, `entrenamiento-hoy:${hoy}`, useCallback(() => api.hoyDeEntrenamiento(token), [token]), sesionPerdida);
  useTituloFijo(COPY_ENTRENAMIENTO.pestana, true);
  useAyudaDeLaPantalla(AYUDAS[vista]);

  const elPlanNoSeVe = <PlanNoDisponible token={token} sesionPerdida={sesionPerdida} texto={COPY_ENTRENAMIENTO.planNoDisponible} sinSalud={ENTRENAR_PIDE_LA_SALUD} ir={ir} />;
  const contenido = (() => {
    if (vista === 'HISTORIAL') return <HistorialDeEntrenamiento hoy={hoy} identidadId={identidadId} token={token} sesionPerdida={sesionPerdida} ir={ir} dondeSeVe={{ en: 'pestana', elegir: elegirVista }} />;
    // Una escritura respondió que eso ya no es de la persona: se retira lo que se mostraba.
    if (retirado) return elPlanNoSeVe;
    if (!r) return <Verificando />;
    if (faltaElA3(r)) return <SinA3 texto={ENTRENAR_PIDE_LA_SALUD} ir={ir} />;
    if (!r.ok) return <NoSePudo falla={r} reintentar={() => void cargar()} />;
    const datos = r.datos.data;
    if (datos.planState === 'NOT_AVAILABLE') return elPlanNoSeVe;
    if (datos.planState === 'NO_ACTIVE_PLAN') return <SinPlan hoy={datos.date} token={token} sesionPerdida={sesionPerdida} ir={ir} recargar={() => void cargar()} />;
    return (
      <>
        <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
        {vista === 'HOY' ? (
          <HoyDeEntrenamiento hoy={hoy} datos={datos} identidadId={identidadId} recargar={() => void cargar()} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} />
        ) : (
          <PlanDeEntrenamiento hoy={hoy} datos={datos} identidadId={identidadId} token={token} sesionPerdida={sesionPerdida} ir={ir} />
        )}
      </>
    );
  })();

  return (
    <View style={estilos.pantalla}>
      <Pestanas etiqueta="Qué ver de tu entrenamiento" opciones={VISTAS} valor={vista} alElegir={elegirVista} />
      {/* DL-230: si una sesión se cerró sola a las 12 horas, se dice acá la próxima vez que se la ve. */}
      <AvisoDelTope token={token} />
      {contenido}
      {vista !== 'HOY' ? <Boton texto={COPY_REVISIONES_PROPIAS.entrada} icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'revisiones', area: 'ENTRENAMIENTO' })} style={estilos.suelto} /> : null}
    </View>
  );
}

/**
 * Sin plan: qué va a aparecer y cuál es el paso que sigue. El ejemplo (DL-211) se dibuja solo si se confirmó que no hay
 * ninguna sesión en curso: una de verdad nunca convive con un ejemplo.
 */
function SinPlan({ hoy, token, sesionPerdida, ir, recargar }: { readonly hoy: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir; readonly recargar: () => void }) {
  const t = TEXTOS_DE_LA_VUELTA.vacios.entrenamientoSinPlan;
  const enCurso = useEnCurso(token, sesionPerdida);
  const alTerminar = () => {
    recargar();
    void enCurso.cargar();
  };
  const sesion = sesionDeEjemplo();
  return (
    <View style={estilos.pantalla}>
      {enCurso.ahora ? <EnCursoDeOtroDia enCurso={enCurso.ahora} cuando={deCuando(enCurso.ahora.fecha, hoy)} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={alTerminar} /> : null}
      <Aviso titulo={t.titulo} texto={t.queAparece} icono="entrenamiento">
        <Texto clase="nota" color="tenue">
          {t.siguientePaso}
        </Texto>
        <Boton texto={t.accion} alTocar={() => ir({ nombre: 'vinculos' })} style={estilos.suelto} />
      </Aviso>
      <OtraCosaHoy hoy={hoy} token={token} sesionPerdida={sesionPerdida} />
      {enCurso.confirmado ? (
        <Ejemplo cuando={CUANDO_EN_LA_APP.entrenamiento}>
          <Texto clase="seccion">{sesion.label}</Texto>
          <Texto clase="nota" color="tenue">
            {ejerciciosYSeries(sesion.prescriptions)}
          </Texto>
          {sesion.prescriptions.map((p) => (
            <View key={p.prescriptionId}>
              <Texto clase="nombre">{p.exerciseName}</Texto>
              <Texto clase="nota" color="tenue">
                {textoDePrescripcion(p)}
              </Texto>
            </View>
          ))}
        </Ejemplo>
      ) : null}
    </View>
  );
}

/** «Tu historial», abierto solo: es la misma pestaña, sin las otras. */
export function PantallaDeHistorialNueva({ token, identidadId, salir, ir }: { token: string; identidadId: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const hoy = useDiaDeLaApi();
  useTituloFijo(COPY_ENTRENAMIENTO.tuHistorial, true);
  useAyudaDeLaPantalla(AYUDAS.HISTORIAL);
  return <HistorialDeEntrenamiento hoy={hoy} identidadId={identidadId} token={token} sesionPerdida={sesionPerdida} ir={ir} dondeSeVe={{ en: 'pantalla', recordar: (clave, elegida) => memoria.recordarSeleccion(token, clave, elegida), ir }} />;
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.medio },
  columna: { gap: ESPACIO.medio },
  suelto: { alignSelf: 'flex-start' },
}));
