/**
 * Un plan del historial, tal como se aceptó (API-TRN-09): los nombres son los de su instantánea, no los del catálogo de ahora
 * (REG-06-112). Es de solo lectura.
 */
import { COPY_ENTRENAMIENTO, type VersionDePlanDeEntrenamiento } from '@be/domain';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { api } from '../../api';
import { partesParaMostrar } from '../../bloques-en-la-sesion';
import { notacionDeLaLectura } from '../../esfuerzo-en-la-app';
import { dia as diaDe } from '../../formato';
import { useLecturaRecordada } from '../../lecturas';
import { useSesionPerdida, type Salida } from '../../navegacion';
import { textoDePrescripcion } from '../../pantallas/entrenamiento';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { faltaElA3, NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

type Sesion = VersionDePlanDeEntrenamiento['blocks'][number]['sessions'][number];

export function PantallaDePlanDeEntrenamientoNueva({ token, id, salir }: { token: string; id: string; salir: (m: Salida) => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, `entrenamiento-plan:${id}`, useCallback(() => api.consultarPlanDeEntrenamiento(token, id), [token, id]), sesionPerdida);
  const [elegida, setElegida] = useState<string | null>(null);
  useTituloFijo(COPY_ENTRENAMIENTO.planHistoricoTitulo, true);
  useAyudaDeLaPantalla(null);

  if (!r) return <Verificando />;
  if (faltaElA3(r))
    return (
      <Texto clase="nota" color="tenue">
        {COPY_ENTRENAMIENTO.historialNecesitaA3}
      </Texto>
    );
  if (!r.ok) return <NoSePudo falla={r} reintentar={() => void cargar()} />;
  const plan = r.datos.data;
  const sesiones: readonly Sesion[] = plan.blocks.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]);
  // DL-192: el esfuerzo, en la notación de esta versión.
  const notacion = notacionDeLaLectura(plan);
  const s = sesiones.find((x) => x.sessionId === elegida) ?? sesiones[0];
  const fila = (p: Sesion['prescriptions'][number]) => (
    <View key={p.prescriptionId} style={estilos.ejercicio}>
      <Texto clase="nombre">{p.exerciseName}</Texto>
      <Texto clase="nota" color="tenue">
        {textoDePrescripcion(p, notacion)}
      </Texto>
    </View>
  );
  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <View>
        <Texto clase="pantalla">{`El plan de ${plan.professional.displayName}`}</Texto>
        <Texto clase="nota" color="tenue">
          {[plan.activatedAt ? `Desde el ${diaDe(plan.activatedAt)}` : null, plan.isEffective ? 'Es el de ahora' : null].filter(Boolean).join(' · ')}
        </Texto>
      </View>
      {sesiones.length > 1 ? (
        <View style={estilos.sesiones} accessibilityRole="radiogroup" accessibilityLabel="Qué sesión ver">
          {sesiones.map((x) => (
            <Boton key={x.sessionId} texto={x.label} elegido={x === s} alTocar={() => setElegida(x.sessionId)} />
          ))}
        </View>
      ) : null}
      {!s ? (
        <Texto clase="nota" color="tenue">
          {COPY_ENTRENAMIENTO.planSinSesiones}
        </Texto>
      ) : (
        <View style={estilos.sesion}>
          {sesiones.length === 1 ? (
            <Texto clase="seccion" accessibilityRole="header">
              {s.label}
            </Texto>
          ) : null}
          {s.instructions ? <Texto clase="lectura">{s.instructions}</Texto> : null}
          {s.prescriptions.length === 0 ? (
            <Texto clase="nota" color="tenue">
              {COPY_ENTRENAMIENTO.sinPrescripciones}
            </Texto>
          ) : null}
          {partesParaMostrar({ prescriptions: [...s.prescriptions], exerciseGroups: s.exerciseGroups ?? [] }).map((parte) =>
            parte.tipo === 'suelto' ? (
              fila(parte.ejercicio.prescripcion)
            ) : (
              <View key={parte.encabezado.groupId} style={estilos.bloque}>
                <Texto clase="notaFuerte" accessibilityLabel={parte.encabezado.etiqueta}>
                  {[parte.encabezado.nombre, parte.encabezado.detalle].filter(Boolean).join(' · ')}
                </Texto>
                {parte.ejercicios.map((e) => fila(e.prescripcion))}
              </View>
            ),
          )}
        </View>
      )}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  sesiones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  sesion: { gap: ESPACIO.medio },
  ejercicio: { gap: 2, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  bloque: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea },
}));
