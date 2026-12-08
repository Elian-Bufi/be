'use client';

/**
 * Plan de entrenamiento (B10-06 §9-§10, §24), recompuesto en WP-ESCRITORIO-AREAS, parte 6 (maqueta 24; C-69, C-80, C-81).
 * - La versión activa se muestra en solo lectura, desde la instantánea: lo que ve el asesorado (REG-06-112). Para
 *   cambiarla: «Nueva versión del plan» (DL-047).
 * - Un solo borrador por plan: si ya hay uno, se sigue sobre ese y no se ofrece crear otro.
 * - Activar no se hace desde «Guardar» (B10-06:609): es un acto aparte, con su consecuencia a la vista.
 * - La versión activa se lee con API-SER-01: cada serie muestra el objetivo que recibe el teléfono, heredado o propio
 *   (DL-122), y «Guardar como plantilla» conserva los objetivos por serie.
 * - **Un selector de versión** cuando hay una en preparación y una activa (C-39): se mira una u otra. La que está en
 *   preparación queda montada al pasar a la activa: lo escrito sin guardar no se pierde.
 * - **Se mira una sesión por vez, con un ejercicio abierto** (C-69): el bloque, el microciclo si el bloque los usa, y la
 *   sesión se eligen (C-81); los demás ejercicios dicen en un renglón lo que piden.
 * - **Lo elegido vive en la dirección** (`version`, `bloque`, `micro`, `sesion`, `ejercicios`): «Actualizar» y volver
 *   atrás lo conservan.
 * - Una versión en preparación se edita con la misma composición (parte 8; `editor.tsx`): una sesión por vez, con los
 *   ejercicios plegados. Lo que se mira usa los mismos nombres en la dirección, por posición: al pasar de una versión a
 *   la otra se sigue en el mismo lugar.
 * - **Las zonas musculares de la sesión** (WP-CATALOGO-VISUAL, etapa 2; `zonas-de-la-sesion.tsx`): al costado de los
 *   ejercicios, arriba del historial; en la ficha, debajo de los ejercicios.
 */
import {
  COPY_PLANTILLAS_DE_BE,
  COPY_PISTAS,
  COPY_AGENDA_DE_ENTRENAMIENTO,
  COPY_PRIMER_PLAN,
  COPY_DEL_PLAN_DE_ENTRENAMIENTO as C,
  COPY_DESCARTAR_LA_VERSION,
  COPY_ENTRENAMIENTO,
  COPY_PLANTILLAS,
  COPY_PREPARACION_DE_PLANTILLA,
  conNombresDeFase,
  ejercicioPlegadoDelEditor,
  estructuraConObjetivosComoEntrada,
  historialDeVersiones,
  notacionDe,
  lineasDePrescripcion,
  loQueSeMiraDelPlan,
  notacionDeLasVersiones,
  numerosDeVersionDePlan,
  sesionesDelBloque,
  todasLasPaginas,
  type LoQueSeMiraDelPlan,
  type PlanConObjetivos,
  type Prescripcion,
  type ResumenDeVersionDePlanDeEntrenamiento,
  type EvaluacionDeEntrenamiento,
  type VersionDelHistorial,
  semanasDeMas,
  semanasQueSumanLasFases,
} from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AvisoFlotante } from '../../../../components/ayuda';
import { EnPartes, conNumerosPegados } from '../../../../components/en-partes';
import { Aviso } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { api, type Resultado } from '../../../../lib/api';
import { tomarAvisoPara } from '../../../../lib/aviso-al-llegar';
import { diaSinElAnioEnCurso, fecha } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { numeroDelBorrador } from '../descartar-el-borrador';
import { DescargarElPlan } from '../descargar-el-plan';
import { EjemploDelPlan } from '../ejemplos-de-la-ficha';
import { COPY_RESULTADO_DE_ACTIVAR } from '../resultado-de-activar';
import { AvisarPlanNuevoPorWhatsApp } from '../recordatorio-por-whatsapp';
import { DialogoEmpezarDesdePlantilla, type PlantillaParaEmpezar } from '../empezar-desde-plantilla';
import { COPY_PLANTILLAS_EN_LA_GALERIA } from '../galeria-de-presets';
import { AvisoDeLoQueFalta, seRetiro } from '../lecturas-parciales';
import { PrimerPlan } from '../primer-plan';
import { FormulariosDeLaEvaluacion } from '../evaluacion/formularios-de-la-evaluacion';
import { HistorialDelPlan, MenuDePlantillas, SelectorDeVersion, type VersionMostrada } from '../versiones-del-plan';
import { resumenDeLaAgenda, sesionesParaLaAgenda } from './agenda-del-plan';
import { EditorDePlan } from './editor';
import { ComparacionConLaAnterior } from '../comparar-con-la-anterior';
import { compararEntrenamiento } from '../comparar-versiones';
import { pasoPedido } from '../asistente/paso-que-sigue';
import { PuntoDePartida } from '../asistente/punto-de-partida';
import { ProveedorDeNotasPropias } from '../notas-propias';
import { EstadoDeLectura, useEntrenamiento } from './entrenamiento';
import { EjerciciosDeLaSesion, SelectorDeNivel, UnoRMDeLaActivacionDelPlan, type AccesoALasImagenes } from './estructura-del-plan';
import { FormularioDeEvaluacion, FormularioDeObjetivo } from './resumen';
import { DialogoGuardarPlantilla } from './plantillas';
import { ZonasDeLaSesion } from './zonas-de-la-sesion';
import { Pista } from '../../../../components/pista';
import { OtrasAreas } from '../seguimiento/otras-areas-en-pantalla';
import { ProveedorDeLaNotacion, useNotacionDelEsfuerzo } from '../notacion-del-esfuerzo';

/**
 * Número de versión para la persona: el orden de activación. El `version` del 09 es un token de concurrencia. Lo usa
 * también Registros, para decir frente a qué versión se registró una sesión. La regla es del dominio.
 */
export const numerosDeVersion = (versiones: readonly ResumenDeVersionDePlanDeEntrenamiento[]): Map<string, number> => numerosDeVersionDePlan(versiones);

interface Datos {
  readonly versiones: readonly ResumenDeVersionDePlanDeEntrenamiento[];
  readonly activa: PlanConObjetivos | null;
  /** El objetivo vigente hoy: con él nace una versión nueva. */
  readonly objetivo: string | null;
  /** Desde cuándo rige y qué dice: «Empezar el plan» lo muestra como el paso que ya está (DL-145). */
  readonly objetivoDesde: string | null;
  readonly objetivoTexto: string | null;
  /**
   * Lo que no se pudo leer, para decirlo sin borrar el resto (bloque 5 del encargo de consolidación): el objetivo vigente
   * o la versión activa. Sin las versiones no hay plan que mostrar, y esa falla sigue siendo la de la vista entera.
   */
  readonly faltan: { readonly objetivo: Resultado<never> | null; readonly activa: Resultado<never> | null };
}

/** Lo que pide la dirección de la sección, y lo que se quita al elegir cada cosa: lo de más adentro vuelve a lo primero. */
const LO_DE_ADENTRO = { bloque: { micro: null, sesion: null, ejercicios: null }, micro: { sesion: null, ejercicios: null }, sesion: { ejercicios: null } } as const;
const TODO_LO_ELEGIDO = { version: null, bloque: null, micro: null, sesion: null, ejercicios: null, asistente: null, preset: null, crear: null } as const;

export function VistaDePlan() {
  const { token, asesoradoId, sesionPerdida, accesoRetirado, parametros, ir, irA } = useEntrenamiento();
  // Sin asistente (Dirección, 1/12, como DL-193 en Nutrición): una dirección vieja con `asistente=N` abre esta misma vista;
  // el parámetro se quita para que no quede colgado ni lo lea el editor.
  useEffect(() => {
    if (parametros.get('asistente') !== null) ir({ asistente: null });
  }, [parametros, ir]);
  const notacionDeArriba = useNotacionDelEsfuerzo();
  const [r, setR] = useState<Resultado<Datos> | null>(null);
  // Qué lectura falló, para decirlo: «No pudimos cargar esta vista» no decía cuál (bloque 5).
  const [queFallo, setQueFallo] = useState<string | null>(null);
  // ED-07: activada, el aviso trae «Ver lo que recibe».
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string; verLoQueRecibe?: boolean } | null>(null);
  // ED-01: después de descartar, el «⋯» que abrió el cuadro ya no existe (volver a leer desmonta el editor). El foco va a
  // «Crear una nueva versión» apenas el botón aparece, para no perderse al principio de la página. Aparece cuando termina
  // de leerse lo que haga falta: sin una versión activa, va dentro de «Empezar el plan», que antes lee las evaluaciones
  // (por eso no alcanza con mirar cuando vuelve la lectura del plan: el botón todavía no está).
  const focoTrasDescartar = useRef(false);
  const enfocarSiSeDescarto = useCallback((boton: HTMLButtonElement | null) => {
    if (!boton || !focoTrasDescartar.current) return;
    focoTrasDescartar.current = false;
    boton.focus();
  }, []);
  // ED-07: «Ver lo que recibe» lleva a la versión activa, la instantánea que recibe la persona, y cierra el aviso.
  const verLoQueRecibe = () => {
    document.getElementById('titulo-activo')?.focus();
    setAviso(null);
  };
  const [creando, setCreando] = useState(false);
  // «Guardar como plantilla» sobre la versión activa (PF-09; DL-108): abre el diálogo con la estructura de esa versión.
  const [guardarPlantilla, setGuardarPlantilla] = useState(false);
  const [desdePlantilla, setDesdePlantilla] = useState(false);
  const [falloDesdePlantilla, setFalloDesdePlantilla] = useState<string | null>(null);
  // Una clave por acto: crear desde la activa y crear desde una plantilla son pedidos distintos.
  const intentoDeCrear = useClaveDeIntento();
  const intentoDeAplicar = useClaveDeIntento();

  // Lo que la página de formularios dejó dicho al volver de un pedido hecho desde «Empezar el plan» (DL-145).
  useEffect(() => {
    const alLlegar = tomarAvisoPara('/pro/advisees/training');
    if (alLlegar) setAviso({ tipo: 'exito', texto: alLlegar });
  }, []);

  /** Las versiones, el objetivo vigente y la versión activa. Con `vaciar` en falso, el plan queda a la vista mientras se vuelve a leer. */
  const cargar = useCallback(
    async (vaciar: boolean = true) => {
      if (vaciar) {
        setR(null);
        setQueFallo(null);
      }
      // Todas las versiones, no las primeras: el número de cada una es su lugar entre todas las activadas.
      const [lista, ob] = await Promise.all([todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, asesoradoId, f)), api.objetivoDeEntrenamientoEfectivo(token, asesoradoId)]);
      if (sesionPerdida(lista) || sesionPerdida(ob)) return;
      // Sin las versiones no hay plan que mostrar: esa falla es la de la vista entera. Un 404 es que el área dejó de poder leerse.
      if (!lista.ok) {
        setQueFallo('las versiones del plan');
        return setR(lista as Resultado<never>);
      }
      if (seRetiro(ob)) return setR(ob as Resultado<never>);
      const efectiva = lista.datos.data.find((v) => v.isEffective);
      let activa: PlanConObjetivos | null = null;
      let faltaLaActiva: Resultado<never> | null = null;
      if (efectiva) {
        const v = await api.planConObjetivos(token, efectiva.planId);
        if (sesionPerdida(v)) return;
        if (seRetiro(v)) return setR(v as Resultado<never>);
        if (v.ok) activa = v.datos.data;
        else faltaLaActiva = v as Resultado<never>;
      }
      const vigente = ob.ok ? ob.datos.data.objective : null;
      setQueFallo(null);
      setR({
        ok: true,
        datos: {
          versiones: lista.datos.data,
          activa,
          objetivo: vigente?.versionId ?? null,
          objetivoDesde: vigente?.effectiveFrom ?? null,
          objetivoTexto: vigente?.objective.statement ?? null,
          faltan: { objetivo: ob.ok ? null : (ob as Resultado<never>), activa: faltaLaActiva },
        },
      });
    },
    [token, asesoradoId, sesionPerdida],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const objetivo = r?.ok ? r.datos.objetivo : null;
  // EDT-54: sin el objetivo vigente no nace una versión nueva; la galería lo dice y no descarta el borrador.
  const motivoSinObjetivo = r?.ok && !objetivo ? (r.datos.faltan.objetivo ? COPY_PLANTILLAS_EN_LA_GALERIA.sinObjetivoLeido : COPY_PLANTILLAS_EN_LA_GALERIA.sinObjetivo) : null;

  // ED-16: «Ajustar el plan» (la tarjeta de la ficha) llega con `crear=vigente`: crea la versión nueva desde la vigente y
  // abre la estación, en un clic. Una sola vez por llegada; con un borrador, lo abre (no crea otro). DL-232 D-2: también
  // con una copia sin tocar de la vigente, que la ficha ya no cuenta como borrador pendiente: se reusa, no se duplica.
  const ajusteHecho = useRef(false);
  useEffect(() => {
    if (ajusteHecho.current || !r?.ok || parametros.get('crear') !== 'vigente') return;
    ajusteHecho.current = true;
    const { versiones, activa, faltan } = r.datos;
    if (versiones.some((v) => v.state === 'DRAFT') || !activa || !objetivo || faltan.activa) return ir({ crear: null });
    void crear(activa.planId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `crear` cambia en cada dibujo; se llama una vez por llegada.
  }, [r]);

  /** `despues`: adónde sigue (ED-14: el asistente pasa al paso 2; ED-20: «Desde un preset» abre la galería). */
  async function crear(basadaEn: string | null, despues: Readonly<Record<string, string | null>> = {}) {
    if (!objetivo) return;
    setCreando(true);
    setAviso(null);
    const res = await api.crearPlanDeEntrenamiento(
      token,
      asesoradoId,
      basadaEn ? { objectiveVersionId: objetivo, basedOnPlanId: basadaEn } : { objectiveVersionId: objetivo, initialStructure: { blocks: [{ label: 'Fase 1', sessions: [] }] } },
      intentoDeCrear.actual(),
    );
    intentoDeCrear.registrar(res);
    setCreando(false);
    // Una escritura denegada retira el contenido de la pestaña entera.
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) return setAviso({ tipo: 'error', texto: mensajeDeFallo(res) });
    setAviso({ tipo: 'exito', texto: 'Borrador creado. La persona no lo ve hasta que lo actives.' });
    ir({ ...TODO_LO_ELEGIDO, ...despues });
    await cargar();
  }

  /**
   * Crear el borrador desde una plantilla propia (API-TRN-07 con `fromTemplateVersionId`): nace de la persona, con su
   * objetivo. `trasDescartar`: viene de la galería, que ya descartó el borrador (ED-11). Si el nuevo no nace, el plan se
   * vuelve a leer: el editor del borrador descartado se desmonta y no queda nada escribiendo contra una versión que ya no
   * existe (EDT-54). El diálogo de plantillas queda abierto con el motivo.
   */
  async function aplicar(templateVersionId: string, trasDescartar = false) {
    if (!objetivo) {
      setFalloDesdePlantilla(motivoSinObjetivo);
      if (trasDescartar) void cargar(false);
      return;
    }
    setCreando(true);
    setFalloDesdePlantilla(null);
    const res = await api.crearPlanDeEntrenamiento(token, asesoradoId, { objectiveVersionId: objetivo, fromTemplateVersionId: templateVersionId }, intentoDeAplicar.actual());
    intentoDeAplicar.registrar(res);
    setCreando(false);
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) {
      setFalloDesdePlantilla(res.tipo === 'API' && res.codigo === 'TEMPLATE_ARCHIVED' ? COPY_PLANTILLAS.archivadaNoSeAplica : mensajeDeFallo(res));
      if (trasDescartar) void cargar(false);
      return;
    }
    setDesdePlantilla(false);
    setAviso({ tipo: 'exito', texto: COPY_PLANTILLAS.aplicada });
    // ED-14: desde el asistente, sigue en el paso 2 con lo que trajo la plantilla.
    ir({ ...TODO_LO_ELEGIDO, asistente: parametros.get('asistente') ? '2' : null });
    await cargar();
  }

  /**
   * DL-199 (ET3-02 y ET3-03): el borrador desde una Plantilla de BE (API-TPB-02). BE resuelve las cargas en % RM con el 1RM
   * de la persona; el aviso dice cuántas salieron de ahí, cuáles quedan para completar y qué no entró.
   */
  async function aplicarDeBe(clave: string, version: number) {
    if (!objetivo) {
      setFalloDesdePlantilla(motivoSinObjetivo);
      return;
    }
    setCreando(true);
    setFalloDesdePlantilla(null);
    const res = await api.crearPlanDesdePlantillaDeBe(token, asesoradoId, { objectiveVersionId: objetivo, templateKey: clave, templateVersion: version }, intentoDeAplicar.actual(`be:${clave}`));
    intentoDeAplicar.registrar(res);
    setCreando(false);
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) {
      setFalloDesdePlantilla(mensajeDeFallo(res));
      return;
    }
    const { loads, unavailableExercises } = res.datos.beTemplate;
    const sinUnoRM = [...new Set(loads.filter((l) => l.status === 'WITHOUT_ONE_REP_MAX').map((l) => l.exerciseName))];
    const partes = [
      COPY_PLANTILLAS_DE_BE.aplicada,
      sinUnoRM.length > 0 ? COPY_PLANTILLAS_DE_BE.paraCompletarCuenta(sinUnoRM.length) : null,
      unavailableExercises.length > 0 ? COPY_PLANTILLAS_DE_BE.noEntraron(unavailableExercises) : null,
    ].filter((x): x is string => x !== null);
    setDesdePlantilla(false);
    setAviso({ tipo: 'exito', texto: partes.join(' ') });
    ir({ ...TODO_LO_ELEGIDO, asistente: parametros.get('asistente') ? '2' : null });
    await cargar();
  }

  const leerPlantillasDeBe = useCallback(async () => {
    const res = await api.plantillasDeBe(token);
    if (sesionPerdida(res) || !res.ok) return res as Resultado<never>;
    return { ok: true as const, datos: res.datos.data };
  }, [token, sesionPerdida]);

  const leerPlantillas = useCallback(async (): Promise<Resultado<readonly PlantillaParaEmpezar[]>> => {
    const res = await todasLasPaginas((f) => api.listarPlantillasDeEntrenamiento(token, { state: 'ACTIVE', ...f }));
    // Con la sesión vencida la pantalla ya redirige: el resultado se devuelve igual, para no dejar el diálogo cargando.
    if (sesionPerdida(res) || !res.ok) return res as Resultado<never>;
    return {
      ok: true,
      datos: res.datos.data.map((p) => ({
        versionId: p.versionId,
        nombre: p.name,
        // PLT (DL-182): la versión que se va a aplicar, la vigente: es la que después dice la nota de origen del plan.
        detalle: `${COPY_PREPARACION_DE_PLANTILLA.version(p.versionNumber)} · ${COPY_PLANTILLAS.sesiones(p.sessionCount)} · ${p.copiedLoads ? COPY_PLANTILLAS.conCargas : COPY_PLANTILLAS.sinCargas}`,
      })),
    };
  }, [token, sesionPerdida]);

  const abrirDesdePlantilla = () => {
    setFalloDesdePlantilla(null);
    setDesdePlantilla(true);
  };

  // DL-192: la notación de la persona sale de las mismas versiones que lee esta vista, no de la lectura de arriba (que se
  // hizo al entrar): activar una versión en otra notación se lee así apenas se vuelve a leer el plan.
  const notacionDeLaPersona = r?.ok ? notacionDeLasVersiones(r.datos.versiones) : notacionDeArriba;
  return (
    <ProveedorDeLaNotacion value={notacionDeLaPersona}>
      {/* TB-54 (DL-163 D-13, ampliada): «Otras áreas», al planificar. Lee API-RES-04 al abrir; sin otra área, nada. */}
      <OtrasAreas token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area="ENTRENAMIENTO" />
    <EstadoDeLectura r={r} onReintentar={cargar} que={queFallo}>
      {r?.ok
        ? (() => {
            const { versiones, activa, faltan } = r.datos;
            const borrador = versiones.find((v) => v.state === 'DRAFT') ?? null;
            const historial = historialDeVersiones(versiones);
            const numeroDeLaActiva = activa ? (historial.find((v) => v.planId === activa.planId)?.numero ?? 1) : null;
            // Con una versión en preparación, es la que se muestra, salvo que la dirección pida la activa y la haya.
            const mostrada: VersionMostrada = borrador && !(activa && parametros.get('version') === 'activa') ? 'preparacion' : 'activa';
            // Las acciones que crean una versión: solo sin borrador, con un objetivo vigente del que nacer y, si hay una versión
            // activa, habiéndola leído (la nueva nace de ella).
            const sePuedeCrear = !borrador && !!objetivo && !faltan.activa;
            // Sin asistente (Dirección, 1/12): el parámetro de una dirección vieja se quita arriba y no abre el paso 1.
            const conElAsistente: boolean = false;
            const desdeUnaPlantilla = (
              <button type="button" className="boton boton--quieto" onClick={abrirDesdePlantilla} disabled={creando} data-empezar-desde-plantilla>
                <Icono nombre="plantillas" tamano={18} />
                {COPY_PLANTILLAS.empezarDesdePlantilla}
              </button>
            );
            const botonDeLaVersion = (
              <button type="button" className="boton boton--primario" onClick={() => void crear(activa ? activa.planId : null)} disabled={creando} data-crear-version ref={enfocarSiSeDescarto}>
                <Icono nombre={activa ? 'duplicar' : 'plan'} tamano={18} />
                {activa ? COPY_ENTRENAMIENTO.crearNuevaVersion : COPY_ENTRENAMIENTO.crearPlan}
              </button>
            );
            // DL-146: la pista dice por qué es una versión nueva y no una edición (DL-047; UC-P10 V07).
            const crearLaVersion = activa ? <Pista texto={COPY_PISTAS.plan.nuevaVersion}>{botonDeLaVersion}</Pista> : botonDeLaVersion;
            const irAlResumen = (
              <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => irA('resumen')}>
                {C.irAResumen}
              </button>
            );
            return (
              <div className="plan" data-version={mostrada}>
                {aviso && aviso.tipo === 'exito' ? (
                  // Con «Ver lo que recibe», el aviso se queda hasta que se cierra: no se va con la acción adentro.
                  <AvisoFlotante onCerrar={() => setAviso(null)} seQueda={!!aviso.verLoQueRecibe}>
                    <p>{aviso.texto}</p>
                    {aviso.verLoQueRecibe ? (
                      <p>
                        <button type="button" className="boton boton--discreto" onClick={verLoQueRecibe}>
                          {COPY_RESULTADO_DE_ACTIVAR.verLoQueRecibe}
                        </button>{' '}
                        <AvisarPlanNuevoPorWhatsApp area="ENTRENAMIENTO" />
                      </p>
                    ) : null}
                  </AvisoFlotante>
                ) : null}
                {aviso && aviso.tipo === 'error' ? (
                  <Aviso tipo="error" enfocar>
                    <p>{aviso.texto}</p>
                  </Aviso>
                ) : null}
                {/* Lo que no se pudo leer, dicho una vez arriba y sin borrar el resto (bloque 5): crear una versión espera a leerlo. */}
                <AvisoDeLoQueFalta
                  faltan={[...(faltan.objetivo ? [{ nombre: 'el objetivo vigente', lectura: faltan.objetivo }] : []), ...(faltan.activa ? [{ nombre: 'la versión activa del plan', lectura: faltan.activa }] : [])]}
                  mientrasTanto={borrador ? null : 'Mientras tanto, no se puede crear una versión nueva'}
                  onReintentar={() => void cargar(false)}
                />

                {borrador && activa ? <SelectorDeVersion mostrada={mostrada} numeroDeLaActiva={numeroDeLaActiva ?? 1} numeroDelBorrador={numeroDelBorrador(historial)} onElegir={(cual) => ir({ version: cual === 'activa' ? 'activa' : null })} /> : null}

                {borrador ? (
                  // Queda montada aunque se mire la activa: lo escrito sin guardar sigue ahí al volver.
                  <div className="plan__preparacion" hidden={mostrada !== 'preparacion'}>
                    {/* PG-16 (DL-173): las notas propias del profesional, al lado de cada ejercicio y en su menú. */}
                    <ProveedorDeNotasPropias token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida}>
                      <EditorDePlan
                        key={borrador.planId}
                        planId={borrador.planId}
                        numero={numeroDelBorrador(historial)}
                        // RP-02 (DL-189; EI-D13): sin «Todavía no hay un plan activo» en la cabecera: «Versión 1 en preparación» ya lo dice.
                        objetivoVigente={objetivo}
                        vigente={activa && activa.activatedAt ? { numero: numeroDeLaActiva ?? 1, desde: activa.activatedAt, plan: activa } : null}
                        // ED-07: el mismo texto en las dos áreas, con el número y el nombre, y «Ver lo que recibe».
                        onActivado={(texto) => {
                          setAviso({ tipo: 'exito', texto, verLoQueRecibe: true });
                          ir(TODO_LO_ELEGIDO);
                          void cargar();
                        }}
                        // ED-11: la pestaña de plantillas de la galería; descartado el borrador, nace otro desde la plantilla. Si
                        // crearlo falla, el diálogo de plantillas queda abierto con el motivo, para reintentar.
                        leerPlantillas={leerPlantillas}
                        plantillasNoSePueden={motivoSinObjetivo}
                        onReemplazarConPlantilla={(id) => {
                          setFalloDesdePlantilla(null);
                          setDesdePlantilla(true);
                          void aplicar(id, true);
                        }}
                        // ED-01: sin borrador, vuelven «Crear una nueva versión» y «Empezar desde una plantilla»; la vigente no cambió.
                        onDescartado={(porOtraPestana) => {
                          // Descartada, el foco espera a «Crear…»; si no se hizo, se queda en el aviso del error, que lo toma.
                          focoTrasDescartar.current = !porOtraPestana;
                          setAviso(porOtraPestana ? { tipo: 'error', texto: porOtraPestana } : { tipo: 'exito', texto: COPY_DESCARTAR_LA_VERSION.descartada(activa ? (numeroDeLaActiva ?? 1) : null) });
                          // ED-14: descartado desde el asistente, se vuelve a elegir el punto de partida.
                          ir({ ...TODO_LO_ELEGIDO, asistente: parametros.get('asistente') ? '1' : null });
                          void cargar();
                        }}
                      />
                    </ProveedorDeNotasPropias>
                    {!activa && historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}
                  </div>
                ) : null}

                {/* ED-14 y ED-20: el paso 1 del asistente, sin borrador y con un objetivo del que nacer (sin objetivo, sigue
                    «Empezar el plan», el paso 0). */}
                {conElAsistente ? (
                  <PuntoDePartida
                    hayVigente={!!activa}
                    creando={creando}
                    onSalir={() => ir({ asistente: null, preset: null })}
                    onElegir={(p) => {
                      if (p === 'plantilla') return abrirDesdePlantilla();
                      void crear(p === 'vigente' && activa ? activa.planId : null, { asistente: '2', preset: p === 'preset' ? 'estructura' : null });
                    }}
                  />
                ) : null}

                {mostrada === 'activa' && activa && !conElAsistente ? (
                  <PlanActivo
                    version={activa}
                    numero={numeroDeLaActiva ?? 1}
                    historial={historial}
                    acciones={
                      <>
                        {borrador ? <p className="nota plan__ya-hay">{C.yaHayUnaEnPreparacion}</p> : null}
                        {/* Las plantillas, en su menú: la principal va sola, contra el borde (crítica de diseño, 2026-10-15). */}
                        <MenuDePlantillas alGuardar={() => setGuardarPlantilla(true)} alEmpezar={sePuedeCrear ? abrirDesdePlantilla : null} />
                        {sePuedeCrear ? crearLaVersion : null}
                      </>
                    }
                    aviso={
                      !objetivo && !borrador && !faltan.objetivo ? (
                        <Aviso tipo="info">
                          <p>
                            {C.primeroElObjetivo} {irAlResumen}
                          </p>
                        </Aviso>
                      ) : null
                    }
                  />
                ) : null}

                {/* Si no se pudo leer la versión activa o el objetivo, los pasos de «Empezar el plan» dirían que no hay: va la historia. */}
                {mostrada === 'activa' && !activa && (faltan.activa || faltan.objetivo) && historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}

                {mostrada === 'activa' && !activa && !faltan.activa && !faltan.objetivo && !conElAsistente ? (
                  <>
                    {/* Sin plan: los tres pasos en orden, en esta misma pantalla (DL-145). La acción principal va primera. */}
                    <PrimerPlanDeEntrenamiento
                      objetivoDesde={r.datos.objetivoDesde}
                      objetivoTexto={r.datos.objetivoTexto}
                      accionesDelPlan={
                        sePuedeCrear ? (
                          <>
                            {crearLaVersion}
                            {desdeUnaPlantilla}
                          </>
                        ) : null
                      }
                      onObjetivo={() => {
                        setAviso({ tipo: 'exito', texto: COPY_PRIMER_PLAN.objetivoDefinido });
                        void cargar();
                      }}
                    />
                    {historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}
                    {/* DL-211: las versiones se leyeron y no hay ninguna (ni un borrador): recién ahí, un plan de ejemplo. */}
                    {versiones.length === 0 && !borrador ? <EjemploDelPlan area="ENTRENAMIENTO" /> : null}
                  </>
                ) : null}

                {activa ? (
                  <DialogoGuardarPlantilla
                    token={token}
                    abierto={guardarPlantilla}
                    estructura={{ blocks: estructuraConObjetivosComoEntrada(activa) }}
                    origen={activa.planId}
                    onCerrar={() => setGuardarPlantilla(false)}
                    onGuardada={() => {
                      setGuardarPlantilla(false);
                      setAviso({ tipo: 'exito', texto: COPY_PLANTILLAS.guardada });
                    }}
                  />
                ) : null}
                <DialogoEmpezarDesdePlantilla
                  abierto={desdePlantilla}
                  dondeSeArman={COPY_PREPARACION_DE_PLANTILLA.dondeSeArmanEntrenamiento}
                  leer={leerPlantillas}
                  creando={creando}
                  error={falloDesdePlantilla}
                  onCerrar={() => setDesdePlantilla(false)}
                  onAplicar={(id) => void aplicar(id)}
                  deBe={{ leer: leerPlantillasDeBe, onAplicar: (clave, version) => void aplicarDeBe(clave, version) }}
                />
              </div>
            );
          })()
        : null}
    </EstadoDeLectura>
    </ProveedorDeLaNotacion>
  );
}

/**
 * Lo planificado de una prescripción, una línea por dato, con la presentación que comparte con la APK (DL-105): todas
 * las series con sus notas, la intensidad con su referencia, la carga sugerida, los parámetros y la nota. Sin criterio
 * de intensidad, el website lo dice: el profesional tiene que verlo.
 */
export function LineasDePrescripcion({ prescripcion }: { prescripcion: Prescripcion }) {
  // DL-192: el RIR de la intensidad, en la notación del plan de la persona.
  const notacion = useNotacionDelEsfuerzo();
  return (
    <ul className="lista-compacta">
      {lineasDePrescripcion(prescripcion, { sinCriterioExplicito: true, notacion }).map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  );
}

/** Lo que pide quien mira: de la dirección, en la sección «Plan»; de la visita, en la ficha. */
interface Pedido {
  readonly bloque: string | null;
  readonly micro: string | null;
  readonly sesion: string | null;
  readonly ejercicios: string | null;
}

/**
 * El bloque, el microciclo y la sesión que se miran, y los ejercicios de esa sesión. Al elegir algo, lo de más adentro
 * vuelve a lo primero: los ejercicios abiertos son de una sesión, y las sesiones, de un bloque o de un microciclo.
 */
function SesionQueSeMira({
  version,
  pedido,
  alPedir,
  acceso,
  nivel,
  alCostado = null,
}: {
  version: PlanConObjetivos;
  pedido: Pedido;
  alPedir: (cambios: Partial<Pedido>) => void;
  acceso: AccesoALasImagenes;
  nivel: 3 | 4;
  /** Lo que va al lado de los ejercicios: el historial, en la sección «Plan». */
  alCostado?: ReactNode;
}) {
  // ENP-D01: «Bloque N» de un plan viejo se lee «Fase N»; el nombre guardado no cambia.
  const bloques = conNombresDeFase(version.blocks);
  const mira: LoQueSeMiraDelPlan = loQueSeMiraDelPlan(bloques, { bloque: pedido.bloque, microciclo: pedido.micro, sesion: pedido.sesion });
  // Lo primero no se escribe: es lo que se ve sin pedir nada.
  const orden = <T extends { readonly order: number }>(lista: readonly T[], elegido: number): string | null => (Math.min(...lista.map((x) => x.order)) === elegido ? null : String(elegido));
  if (!mira.bloque) return <p className="nota">{C.sinBloques}</p>;
  // DL-137: con agenda, qué días va cada sesión y desde cuándo.
  const agenda = version.agenda && version.agenda.sessions.length > 0 ? version.agenda : null;
  const diasDeLaSesion = agenda?.sessions.find((x) => x.sessionId === mira.sesion?.sessionId)?.weekdays ?? [];
  const unoRMDeLaActivacion = new Map(version.state === 'ACTIVATED' ? (version.planning?.oneRepMaxAtActivation ?? []).map((u) => [u.prescriptionId, u] as const) : []);
  return (
    <>
      {agenda ? (
        <p className="nota plan__agenda" data-agenda-del-plan>
          <strong>{COPY_AGENDA_DE_ENTRENAMIENTO.titulo}:</strong> {resumenDeLaAgenda(agenda, sesionesParaLaAgenda(bloques))}
        </p>
      ) : null}
      <div className="plan__niveles">
        <SelectorDeNivel nivel="bloque" rotulo={C.bloque} opciones={bloques} elegido={mira.bloque} onElegir={(o) => alPedir({ bloque: orden(bloques, o), ...LO_DE_ADENTRO.bloque })}>
          <span className="nota nivel-del-plan__detalle">
            <EnPartes texto={[sesionesDelBloque(mira.bloque), ...(mira.bloque.purpose ? [`${C.proposito}: ${mira.bloque.purpose}`] : [])].join(' · ')} />
          </span>
        </SelectorDeNivel>
        {mira.microciclo ? (
          <SelectorDeNivel nivel="microciclo" rotulo={C.microciclo} opciones={mira.bloque.microcycles} elegido={mira.microciclo} onElegir={(o) => alPedir({ micro: orden(mira.bloque!.microcycles, o), ...LO_DE_ADENTRO.micro })}>
            {mira.microciclo.purpose ? (
              <span className="nota nivel-del-plan__detalle">
                {C.proposito}: {mira.microciclo.purpose}
              </span>
            ) : null}
          </SelectorDeNivel>
        ) : null}
        {mira.sesion ? (
          <SelectorDeNivel nivel="sesion" rotulo={C.sesion} opciones={mira.sesiones} elegido={mira.sesion} onElegir={(o) => alPedir({ sesion: orden(mira.sesiones, o), ...LO_DE_ADENTRO.sesion })}>
            {/* Con agenda, los días de esta sesión (DL-137); sin agenda, con más de una sesión, la persona elige cuál hace. */}
            {agenda ? (
              <span className="nota nivel-del-plan__detalle" data-dias-de-la-sesion>
                {diasDeLaSesion.length > 0 ? COPY_AGENDA_DE_ENTRENAMIENTO.diasDeLaSesion(diasDeLaSesion) : COPY_AGENDA_DE_ENTRENAMIENTO.sinDias}
              </span>
            ) : mira.sesiones.length > 1 ? (
              <span className="nota nivel-del-plan__detalle">{C.sinDiaAsignado}</span>
            ) : null}
          </SelectorDeNivel>
        ) : (
          <p className="nota">{C.sinSesiones}</p>
        )}
        {mira.sesion?.instructions ? (
          <p className="indicaciones-de-la-sesion">
            <span className="nivel-del-plan__rotulo">{COPY_ENTRENAMIENTO.indicacionesDeLaSesion}</span> {conNumerosPegados(mira.sesion.instructions)}
          </p>
        ) : null}
      </div>
      <div className="plan__cuerpo">
        {/* ET2-D18: en una versión activada, cada ejercicio en % RM dice el 1RM con el que se activó. */}
        <UnoRMDeLaActivacionDelPlan.Provider value={unoRMDeLaActivacion}>
          {mira.sesion ? <EjerciciosDeLaSesion sesion={mira.sesion} pedido={pedido.ejercicios} onPedir={(ejercicios) => alPedir({ ejercicios })} acceso={acceso} nivel={nivel} /> : <div />}
        </UnoRMDeLaActivacionDelPlan.Provider>
        {/* WP-CATALOGO-VISUAL (etapa 2): las zonas de la sesión, y en la sección «Plan» el historial debajo. */}
        <div className="plan__al-costado">
          {mira.sesion ? <ZonasDeLaSesion sesion={mira.sesion} acceso={acceso} nivel={nivel} /> : null}
          {alCostado}
        </div>
      </div>
    </>
  );
}

/** DL-198 (pedido de la revisión de #324): lo que se dice de un plan activo con fases que pasan del fin del plan. */
export const COPY_FASES_DE_MAS_EN_EL_ACTIVO = {
  aviso: (suman: number, plan: number, fuera: number) =>
    `Las fases de este plan suman ${suman} semanas y el plan, ${plan}: ${fuera === 1 ? 'la semana que queda' : `las ${fuera} semanas que quedan`} después del fin del plan no le ${fuera === 1 ? 'llega' : 'llegan'} a la persona.`,
  queHacer: 'Para que le lleguen, armá una versión nueva con el plan más largo o con la última fase más corta.',
} as const;

/**
 * DL-198: desde la tanda 1 (ET1-D03), nada de lo que pasa del fin del plan se ubica en la agenda de la persona. Un plan que
 * ya se activó así no se puede cambiar (está congelado): se avisa en el plan activo, sin juicio, con lo que se puede hacer.
 */
export function FasesDeMasEnElPlanActivo({ version }: { version: PlanConObjetivos }) {
  const fuera = semanasDeMas(version.planning ?? null, version.blocks);
  if (fuera === 0 || !version.planning?.weeks) return null;
  return (
    <p className="nota plan__fases-de-mas" role="note" data-fases-de-mas-en-el-activo={fuera}>
      <Icono nombre="aviso" tamano={18} />
      <span>
        {COPY_FASES_DE_MAS_EN_EL_ACTIVO.aviso(semanasQueSumanLasFases(version.planning, version.blocks), version.planning.weeks, fuera)} {COPY_FASES_DE_MAS_EN_EL_ACTIVO.queHacer}
      </span>
    </p>
  );
}

function PlanActivo({ version, numero, historial, acciones, aviso }: { version: PlanConObjetivos; numero: number; historial: readonly VersionDelHistorial[]; acciones: ReactNode; aviso: ReactNode }) {
  const { token, asesoradoId, sesionPerdida, parametros, ir } = useEntrenamiento();
  const activadaEl = diaSinElAnioEnCurso(version.activatedAt as string);
  return (
    <section className="plan__activo" aria-labelledby="titulo-activo">
      <div className="plan__encabezado">
        <h2 id="titulo-activo" tabIndex={-1}>Plan activo</h2>
        <span className="etiqueta-de-dato">
          <Icono nombre="candado" tamano={15} />
          Solo lectura
        </span>
        <p className="plan__version">
          <EnPartes texto={[C.versionActivada(numero, activadaEl), ...(version.isEffective ? [C.esLoQueVe] : [])].join(' · ')} />
        </p>
        <div className="plan__acciones">
          {/* PG-17 (WP-PULIDO-GRANDES): la hoja para la consulta, con las sesiones y sus series y el QR para bajar la app. */}
          <DescargarElPlan plan={{ area: 'ENTRENAMIENTO', version }} numero={numero} token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} />
          {acciones}
        </div>
      </div>
      {aviso}
      <FasesDeMasEnElPlanActivo version={version} />
      <SesionQueSeMira
        version={version}
        pedido={{ bloque: parametros.get('bloque'), micro: parametros.get('micro'), sesion: parametros.get('sesion'), ejercicios: parametros.get('ejercicios') }}
        alPedir={(cambios) => ir(cambios as Record<string, string | null>)}
        acceso={{ token, sesionPerdida }}
        nivel={3}
        alCostado={<HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={version.snapshotDigest} />}
      />
    </section>
  );
}

/** Los nombres de los ejercicios de una versión, por versión de ejercicio: para decir qué cambió con su nombre. */
const nombresDeLosEjercicios = (v: PlanConObjetivos): Record<string, string> =>
  Object.fromEntries(v.blocks.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]).flatMap((s) => s.prescriptions.map((p) => [p.exerciseVersionId, p.exerciseName])));

/**
 * RR-41 (RR-20): «Comparar con la anterior» en el Historial. Las dos versiones se leen por su id, con sus objetivos por
 * serie, y se comparan con `compararEntrenamiento`, como «Antes de activar»: los renglones de lo indicado en la notación
 * de la más nueva, los días de entrenamiento y la notación del esfuerzo, sin el tope de cinco renglones.
 */
function ComparacionDeEntrenamiento({ actual, anterior }: { actual: VersionDelHistorial; anterior: VersionDelHistorial }) {
  const { token, sesionPerdida } = useEntrenamiento();
  return (
    <ComparacionConLaAnterior<PlanConObjetivos>
      numeros={{ actual: actual.numero, anterior: anterior.numero }}
      leer={() => Promise.all([api.planConObjetivos(token, anterior.planId), api.planConObjetivos(token, actual.planId)] as const)}
      comparar={(a, b) => {
        const nombres = { ...nombresDeLosEjercicios(a), ...nombresDeLosEjercicios(b) };
        const notacion = notacionDe(b.effortNotation);
        return compararEntrenamiento(estructuraConObjetivosComoEntrada(a), estructuraConObjetivosComoEntrada(b), {
          nombreDelEjercicio: (id) => nombres[id] ?? 'Ejercicio',
          renglon: (p) => ejercicioPlegadoDelEditor(p, 0, notacion).resumen,
          agendas: { vigente: a.agenda, borrador: b.agenda },
          notaciones: { vigente: notacionDe(a.effortNotation), borrador: notacion },
        });
      }}
      objetivoDe={(v) => v.objectiveVersionId}
      sesionPerdida={sesionPerdida}
    />
  );
}

const compararConLaAnterior = (actual: VersionDelHistorial, anterior: VersionDelHistorial) => <ComparacionDeEntrenamiento actual={actual} anterior={anterior} />;

/**
 * La versión activada tal como rigió, desde su instantánea y en solo lectura, para el detalle de una etapa en la ficha:
 * una columna angosta, con su título. No usa el contexto de la pestaña Entrenamiento —en la ficha no existe—: quien la
 * muestra le pasa con qué leer la imagen de un ejercicio. Lo elegido (el bloque, la sesión, los ejercicios abiertos) dura
 * lo que el detalle abierto: la dirección de la ficha es de la ficha.
 */
export function PlanSoloLectura({ version, numero: numeroDeVersion, acceso }: { version: PlanConObjetivos; numero: number; acceso: AccesoALasImagenes }) {
  const [pedido, setPedido] = useState<Pedido>({ bloque: null, micro: null, sesion: null, ejercicios: null });
  return (
    <div className="version-del-plan">
      <p>
        Versión {numeroDeVersion} · activada el {fecha(version.activatedAt as string)}
      </p>
      {version.snapshotDigest ? (
        <p className="nota">
          {C.huella}: <span className="huella">{version.snapshotDigest.slice(0, 16)}…</span>
        </p>
      ) : null}
      <SesionQueSeMira version={version} pedido={pedido} alPedir={(cambios) => setPedido((p) => ({ ...p, ...cambios }))} acceso={acceso} nivel={4} />
    </div>
  );
}

/**
 * «Empezar el plan» de Entrenamiento (DL-145): lee las evaluaciones y pone los formularios de Resumen en el paso que toca.
 * Una lectura que falla se dice como falla, nunca como «todavía no hay evaluación» (`EstadoDeLectura`).
 */
function PrimerPlanDeEntrenamiento({
  objetivoDesde,
  objetivoTexto,
  accionesDelPlan,
  onObjetivo,
}: {
  objetivoDesde: string | null;
  objetivoTexto: string | null;
  accionesDelPlan: ReactNode;
  onObjetivo: () => void;
}) {
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [r, setR] = useState<Resultado<readonly EvaluacionDeEntrenamiento[]> | null>(null);
  const [abierto, setAbierto] = useState<'evaluacion' | 'objetivo' | null>(null);
  const leer = useCallback(async () => {
    const res = await api.listarEvaluacionesDeEntrenamiento(token, asesoradoId);
    if (sesionPerdida(res)) return;
    setR(res.ok ? { ok: true, datos: res.datos.data } : (res as Resultado<never>));
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void leer();
  }, [leer]);
  const evaluaciones = r?.ok ? r.datos : [];
  const ultima = [...evaluaciones].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0] ?? null;
  return (
    <EstadoDeLectura r={r} onReintentar={() => void leer()} que="las evaluaciones">
      <PrimerPlan
        evaluacion={ultima ? diaSinElAnioEnCurso(ultima.occurredAt) : false}
        objetivoDesde={objetivoDesde ? diaSinElAnioEnCurso(objetivoDesde) : null}
        objetivoTexto={objetivoTexto}
        abierto={abierto}
        onAbrir={setAbierto}
        formularioDeEvaluacion={
          <FormularioDeEvaluacion
            conTitulo={false}
            onRegistrada={() => {
              setAbierto('objetivo');
              void leer();
            }}
            onCancelar={() => setAbierto(null)}
          />
        }
        detalleDeLaEvaluacion={ultima ? <FormulariosDeLaEvaluacion key={ultima.evaluationId} area="training" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluationId={ultima.evaluationId} /> : null}
        formularioDeObjetivo={
          <FormularioDeObjetivo
            evaluaciones={evaluaciones}
            onEmitido={() => {
              setAbierto(null);
              onObjetivo();
            }}
            onCancelar={() => setAbierto(null)}
          />
        }
        accionesDelPlan={accionesDelPlan}
        pedirInformacion={`/pro/advisees/forms?id=${encodeURIComponent(asesoradoId)}&vista=pedir&plantilla=FRM-ENTRENAMIENTO&volver=entrenamiento-plan`}
      />
    </EstadoDeLectura>
  );
}
