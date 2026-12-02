'use client';

/**
 * «Abrir registro» (encargo §5 y §8; PRO-05): el registro de origen de una entrada de la línea de tiempo o de un punto de
 * Analizar, leído por su propia operación —API-ING-03 para una comida, API-TRN-19 para una sesión, la evaluación para una
 * toma—, que vuelve a decidir con el PDP. Se abre en un `<dialog>` modal: retiene el foco, Esc lo cierra y el foco vuelve
 * al disparador. Al cerrarlo, la vista sigue como estaba (período, filtros, métricas y posición), porque nada navegó.
 * La pestaña del dominio sigue a un clic, para ver el registro en su contexto completo.
 * Si el PDP ya no deja leer el registro (un permiso revocado después de cargar la pantalla), el panel lo dice y avisa a
 * quien lo abrió (`onNoDisponible`): lo que hay en pantalla puede ser viejo y se vuelve a pedir.
 */
import {
  cantidad,
  ETIQUETA_DE_CLASE_DE_DATO,
  nombreDeMetrica,
  numero,
  type EjecucionDeEntrenamiento,
  type EvaluacionAntropometricaApi,
  type OrigenDeDato,
  type PlanConObjetivos,
  type VersionDePlan,
  type RegistroDeEjecucion,
} from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import { useEffect, useRef, type ReactNode } from 'react';
import { Cargando, ErrorConReintento } from '../../../../components/estados';
import { Panel } from '../../../../components/panel';
import { api } from '../../../../lib/api';
import { fecha } from '../../../../lib/formato';
import { DetalleDeRegistroDeComida } from '../nutrition/detalle-de-registro';
import { VersionSoloLectura } from '../nutrition/plan';
import { Registro } from '../training/ejecuciones';
import { PlanSoloLectura } from '../training/plan';
import { textoDeFalla, useLectura, useSeguimiento } from './contexto';
import { conRetorno, valorDeRetorno } from './estado';
import { useNombres } from '../../../../lib/nombres-ocultos';

/** `conElOrigen`: el parámetro que abre ese registro en su pestaña (la solicitud, en Información). */
const DESTINO: Readonly<Partial<Record<OrigenDeDato['type'], { readonly ruta: string; readonly vista: string; readonly texto: string; readonly conElOrigen?: string }>>> = {
  MEAL_RECORD: { ruta: '/pro/advisees/nutrition', vista: 'registros', texto: 'Ver en Nutrición · Registros' },
  NUTRITION_PLAN_VERSION: { ruta: '/pro/advisees/nutrition', vista: 'plan', texto: 'Ver en Nutrición · Plan' },
  NUTRITION_OBJECTIVE_VERSION: { ruta: '/pro/advisees/nutrition', vista: 'resumen', texto: 'Ver en Nutrición' },
  // RR-11: el origen de una revisión es su id; `revision=` la abre y la enfoca en su lista (TB-09).
  NUTRITION_REVIEW: { ruta: '/pro/advisees/nutrition', vista: 'revisiones', texto: 'Ver en Nutrición · Revisiones', conElOrigen: 'revision' },
  TRAINING_EXECUTION: { ruta: '/pro/advisees/training', vista: 'ejecuciones', texto: 'Ver en Entrenamiento · Registros' },
  TRAINING_PLAN_VERSION: { ruta: '/pro/advisees/training', vista: 'plan', texto: 'Ver en Entrenamiento · Plan' },
  TRAINING_OBJECTIVE_VERSION: { ruta: '/pro/advisees/training', vista: 'resumen', texto: 'Ver en Entrenamiento' },
  TRAINING_REVIEW: { ruta: '/pro/advisees/training', vista: 'revisiones', texto: 'Ver en Entrenamiento · Revisiones', conElOrigen: 'revision' },
  ANTHROPOMETRIC_EVALUATION: { ruta: '/pro/advisees/anthropometry', vista: 'evaluaciones', texto: 'Ver en Antropometría · Tomas' },
  ANTHROPOMETRIC_MEASUREMENT: { ruta: '/pro/advisees/anthropometry', vista: 'evaluaciones', texto: 'Ver en Antropometría · Tomas' },
  FOLLOW_UP_PROCESS: { ruta: '/pro/advisees', vista: '', texto: 'Ver el resumen' },
  // DL-165 D-8: el formulario se lee en su solicitud, abierta en Información.
  FORM_REQUEST: { ruta: '/pro/advisees/forms', vista: 'solicitudes', texto: 'Ver en Información · Solicitudes', conElOrigen: 'solicitud' },
};

export function PanelDeRegistro({
  origen,
  titulo,
  onCerrar,
  onNoDisponible,
  numeroDeVersion,
  soloLoDeAdentro = false,
  children,
}: {
  origen: OrigenDeDato | null;
  titulo: string;
  onCerrar: () => void;
  onNoDisponible?: () => void;
  /** El panel muestra solo lo que se le pasa: quien lo abre ya trae el registro y su enlace (el origen de un dato). */
  soloLoDeAdentro?: boolean;
  /** El número de la versión del plan, si el origen es una versión (la etapa lo sabe por su etiqueta). */
  numeroDeVersion?: number;
  children?: ReactNode;
}) {
  // El marco es el panel común (`components/panel.tsx`), que también usan las pestañas de área.
  return (
    <Panel abierto={origen !== null} titulo={titulo} onCerrar={onCerrar}>
      {children}
      {origen && !soloLoDeAdentro ? <ContenidoDelRegistro origen={origen} onNoDisponible={onNoDisponible} numeroDeVersion={numeroDeVersion} /> : null}
      {origen && !soloLoDeAdentro ? <EnlaceAlArea origen={origen} /> : null}
    </Panel>
  );
}

/**
 * El camino al registro en su pestaña de área, para verlo en su contexto completo. Lleva `volver`: desde ahí, «Volver a
 * la ficha, donde estabas» trae la misma vista, período, pregunta y métricas (eje 5). Sin esto, ir al origen completo
 * hacía perder el análisis armado.
 */
export function EnlaceAlArea({ origen }: { origen: OrigenDeDato }) {
  const { asesoradoId, parametros } = useSeguimiento();
  const destino = DESTINO[origen.type];
  if (!destino) return null;
  const volver = valorDeRetorno(parametros);
  const delOrigen = destino.conElOrigen ? `&${destino.conElOrigen}=${encodeURIComponent(origen.id)}` : '';
  return (
    <p className="enlace-al-area">
      <Enlace href={destino.ruta === '/pro/advisees' ? `${destino.ruta}?id=${encodeURIComponent(asesoradoId)}` : conRetorno(`${destino.ruta}?id=${encodeURIComponent(asesoradoId)}${destino.vista ? `&vista=${destino.vista}` : ''}${delOrigen}`, volver)}>
        {destino.texto}
      </Enlace>
    </p>
  );
}

/** El registro de origen, leído por su propia operación. Lo usan el panel y el detalle al costado de la línea de tiempo. */
export function ContenidoDelRegistro({ origen, onNoDisponible, numeroDeVersion }: { origen: OrigenDeDato; onNoDisponible?: () => void; numeroDeVersion?: number }) {
  const { token, sesionPerdida } = useSeguimiento();
  // DL-140: una nota de coordinación no tiene otro registro que abrir: está entera en su detalle (la lectura es la línea de
  // tiempo, 09 §11.6).
  if (origen.type === 'COORDINATION_NOTE') return null;
  // DL-165 D-8: de un formulario, la línea dice qué pasó y cuándo; las respuestas se leen en la solicitud (el enlace).
  if (origen.type === 'FORM_REQUEST') return null;
  if (origen.type === 'NUTRITION_PLAN_VERSION') return <VersionDeNutricion planId={origen.id} numero={numeroDeVersion} onNoDisponible={onNoDisponible} />;
  if (origen.type === 'TRAINING_PLAN_VERSION') return <VersionDeEntrenamiento planId={origen.id} numero={numeroDeVersion} onNoDisponible={onNoDisponible} />;
  if (origen.type === 'MEAL_RECORD') return <DetalleDeRegistroDeComida registroId={origen.id} token={token} sesionPerdida={sesionPerdida} onNoDisponible={onNoDisponible} />;
  if (origen.type === 'TRAINING_EXECUTION') return <SesionRegistrada executionId={origen.id} onNoDisponible={onNoDisponible} />;
  if (origen.type === 'ANTHROPOMETRIC_EVALUATION') return <TomaRegistrada evaluationId={origen.id} onNoDisponible={onNoDisponible} />;
  return <p className="nota">Este hecho no tiene un registro propio para abrir acá: el enlace lleva a su pestaña.</p>;
}

/** Avisa una vez cuando la lectura dice «no disponible» (el PDP denegó con el acceso de ahora). */
function useAvisoDeNoDisponible(tipo: string, onNoDisponible?: () => void) {
  const aviso = useRef(onNoDisponible);
  aviso.current = onNoDisponible;
  useEffect(() => {
    if (tipo === 'no-disponible') aviso.current?.();
  }, [tipo]);
}

function SesionRegistrada({ executionId, onNoDisponible }: { executionId: string; onNoDisponible?: () => void }) {
  const { deQuien } = useNombres();
  const { token } = useSeguimiento();
  const { lectura, recargar } = useLectura<{ data: EjecucionDeEntrenamiento }>(`sesion|${executionId}`, () => api.consultarEjecucionDeEntrenamiento(token, executionId));
  useAvisoDeNoDisponible(lectura.tipo, onNoDisponible);
  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'no-disponible') return <p className="nota">Este registro no está disponible con tu acceso actual.</p>;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={textoDeFalla(lectura.motivo, 'la sesión registrada')} onReintentar={recargar} />;
  const x = lectura.datos.data;
  const vigente: RegistroDeEjecucion | null =
    x.effectiveView.kind === 'ORIGINAL' ? x.original : x.effectiveView.kind === 'CORRECTED' ? (x.corrections.find((c) => c.correctionId === (x.effectiveView as { correctionId: string }).correctionId)?.correction ?? null) : null;
  return (
    <div className="detalle-de-valores">
      <p>
        <strong>{x.plannedSession.label}</strong> · ocurrió el {fecha(x.occurredAt)} · registrada el {fecha(x.recordedAt)}
      </p>
      {x.corrections.length > 0 ? (
        <p className="nota">
          {x.effectiveView.kind === 'CORRECTED' ? 'Se muestra la corrección vigente' : 'Tiene correcciones'}:{' '}
          {x.corrections.map((c) => `${deQuien(c.author, x.adviseeId)}, ${fecha(c.recordedAt)} («${c.reason}»)`).join(' · ')}
        </p>
      ) : null}
      {vigente ? <Registro registro={vigente} planificado={x.plannedSession.prescriptions} /> : <p className="nota">La cadena de correcciones no se puede resolver: no hay un registro vigente.</p>}
    </div>
  );
}

function TomaRegistrada({ evaluationId, onNoDisponible }: { evaluationId: string; onNoDisponible?: () => void }) {
  const { delProfesional } = useNombres();
  const { token } = useSeguimiento();
  const { lectura, recargar } = useLectura<{ data: EvaluacionAntropometricaApi }>(`toma|${evaluationId}`, () => api.consultarEvaluacionAntropometrica(token, evaluationId));
  useAvisoDeNoDisponible(lectura.tipo, onNoDisponible);
  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'no-disponible') return <p className="nota">Esta toma no está disponible con tu acceso actual.</p>;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={textoDeFalla(lectura.motivo, 'la toma registrada')} onReintentar={recargar} />;
  const e = lectura.datos.data;
  return (
    <div className="detalle-de-valores">
      <p>
        Toma del {fecha(e.occurredAt)} · registrada el {fecha(e.registeredAt ?? e.recordedAt)} · {delProfesional(e.author)}
      </p>
      <div className="desplazable-x">
        <table className="tabla">
          <caption className="visualmente-oculto">Mediciones de la toma</caption>
          <thead>
            <tr>
              <th scope="col">Medición</th>
              <th scope="col">Valor vigente</th>
              <th scope="col">Clase</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {e.measurements.map((m) => (
              <tr key={m.measurementId}>
                <th scope="row">{nombreDeMetrica(m.metric)}</th>
                <td className="numero">{m.effectiveMagnitude ? cantidad(m.effectiveMagnitude.value, m.effectiveMagnitude.unit) : 'Sin valor vigente'}</td>
                <td>{ETIQUETA_DE_CLASE_DE_DATO[m.dataClass]}</td>
                <td>
                  {m.annulment ? `Anulada (${m.annulment.reason})` : m.corrections.length > 0 ? `Corregida: era ${numero(m.magnitude.value)} ${m.magnitude.unit}` : 'Vigente'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">Protocolo: {e.measurements[0]?.protocol.protocolName ?? 'sin dato'}</p>
    </div>
  );
}

/**
 * La planificación de una etapa (eje 4): la versión activada tal como rigió, desde su instantánea y en solo lectura. Es
 * la referencia histórica de la etapa: si después hubo otras versiones, esta no cambia. Un borrador no es una etapa.
 */
function VersionDeNutricion({ planId, numero, onNoDisponible }: { planId: string; numero?: number; onNoDisponible?: () => void }) {
  const { token } = useSeguimiento();
  const { lectura, recargar } = useLectura<{ data: VersionDePlan }>(`plan-nut|${planId}`, () => api.consultarPlan(token, planId), 'NUTRITION');
  useAvisoDeNoDisponible(lectura.tipo, onNoDisponible);
  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'no-disponible') return <p className="nota">Esta planificación no está disponible con tu acceso actual.</p>;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={textoDeFalla(lectura.motivo, 'la planificación')} onReintentar={recargar} />;
  const v = lectura.datos.data;
  if (!v.activatedAt) return <p className="nota">Es un borrador: todavía no rige ni forma una etapa. Se edita en la pestaña Nutrición.</p>;
  return <VersionSoloLectura version={v} numero={numero ?? 0} />;
}

function VersionDeEntrenamiento({ planId, numero, onNoDisponible }: { planId: string; numero?: number; onNoDisponible?: () => void }) {
  const { token, sesionPerdida } = useSeguimiento();
  const { lectura, recargar } = useLectura<{ data: PlanConObjetivos }>(`plan-trn|${planId}`, () => api.planConObjetivos(token, planId), 'TRAINING');
  useAvisoDeNoDisponible(lectura.tipo, onNoDisponible);
  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'no-disponible') return <p className="nota">Esta planificación no está disponible con tu acceso actual.</p>;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={textoDeFalla(lectura.motivo, 'la planificación')} onReintentar={recargar} />;
  const v = lectura.datos.data;
  if (!v.activatedAt) return <p className="nota">Es un borrador: todavía no rige ni forma una etapa. Se edita en la pestaña Entrenamiento.</p>;
  return <PlanSoloLectura version={v} numero={numero ?? 0} acceso={{ token, sesionPerdida }} />;
}
