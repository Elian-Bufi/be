'use client';

/**
 * La versión en preparación del plan de comidas (B05:404-624; CAND-NUT-B): la jerarquía Día tipo → Comida → Opción →
 * Ítem, nunca una tabla plana.
 * - El día tipo no es una fecha (B05:435-443). Las comidas son rótulos libres: se agregan, se renombran, se ordenan y se
 *   quitan, sin fijar cuatro (B05:447-467).
 * - Cada ítem lleva cantidad, unidad y estado de preparación; con cantidad, el estado es obligatorio (REG-06-122).
 * - «Guardar ahora» no activa (B05:607-624; ED-03). Validar informa cada problema en su lugar; activar pide confirmación
 *   con el texto literal de B05:685-695 y la API revalida todo en la misma transacción.
 * - La modalidad B no se ofrece, ni como «Próximamente» (B05:503-518).
 * - DL-119: «Agregar receta como opción» suma una opción `{label, recipeVersionId}`. Sus ítems los arma la API con los
 *   ingredientes de una porción de esa versión de la receta. DL-228: después se editan como los de cualquier opción, solo
 *   para esta persona («Adaptada para esta persona», «Volver a la receta»); la receta no cambia. Las opciones no se
 *   presentan como equivalentes.
 *
 * **La composición (WP-ESCRITORIO-AREAS, parte 7; maquetas 17 y 18).** Se mira un día tipo por vez, con sus comidas
 * plegadas; adentro de una comida, sus opciones en pestañas y los ítems en una tabla. Lo que se usa de vez en cuando
 * (cambiar un nombre, quitar, guardar como plantilla o como habitual) va en un menú. Hace lo mismo que antes:
 * - **Lo que se mira vive en la dirección,** por su posición: el día tipo (`dia`) y las comidas abiertas (`comidas`).
 *   «Actualizar» y volver atrás lo conservan. Al entrar no hay ninguna comida abierta: el día se lee de un vistazo.
 * - **«Revisar y activar…» (ED-07, DJ-6) abre «Antes de activar» siempre:** lo que impide activar, lo que queda sin
 *   completar, lo que cambia frente a la vigente y lo que va a ver la persona, y ahí se fija la próxima revisión, que es
 *   parte de ese acto. Con cambios sin guardar, primero se guardan.
 * - **Cada cosa por corregir lleva a su lugar:** elige el día tipo, abre la comida y la opción.
 *
 * **ED-31, ED-33 y ED-34 (WP-EDITORES-PROFESIONAL, etapa 3 del website).**
 * - Al costado, un panel con dos pestañas: «Rangos y totales» (el rango del día tipo que se mira, «El día va de 1.850 a
 *   2.420 kcal según lo que elija», DJ-4, y una fila por comida, sin «%» y sin semáforo: `rangos.ts`) y «Antes de
 *   activar», en vivo, como ED-25 en Entrenamiento. Los totales son una estimación del editor hasta API-PLN-01 (§8.2):
 *   la composición de cada alimento sale del catálogo (la que trae el buscador al elegirlo, la de los habituales o, para
 *   lo que ya estaba en el plan, una lectura del buscador por su nombre que se queda solo con el mismo alimento).
 * - «+ Comida» nace con su opción 1 lista; las opciones de alimentos y de receta se agregan por separado.
 * - ED-32: «Opción de receta» ofrece «Receta nueva»: la receta se crea en un cuadro, sin salir del plan, con dos salidas
 *   («Guardar la receta y agregarla a Merienda» y «Guardar solo en Mis recetas»); si el agregado no se puede, el cuadro
 *   lo dice y lo reintenta con la misma versión (`receta-en-el-plan.ts`).
 * - Quitar un día tipo, una comida o una opción con contenido pregunta, con lo que se va (`quitar-con-contenido.ts`);
 *   «Cancelar» no toca nada. Sin contenido, se quita en el acto, como antes.
 */
import { FiltrosDeRecetas } from '../../recipes/filtros-de-recetas';
import { claveDeLaConsulta, cuantosFiltros, filtrosDeLaComida, FILTROS_VACIOS, parametrosDeLosFiltros, type FiltrosElegidos } from '../../recipes/filtros-de-recetas-reglas';
import {
  COPY_DE_ACTIVAR_EL_PLAN,
  COPY_DESCARTAR_LA_VERSION,
  COPY_DE_VERSIONES,
  COPY_GUARDADO,
  COPY_DEL_PLAN,
  COPY_HABITUALES,
  COPY_PLANTILLAS,
  COPY_RECETARIO,
  COPY_RECETAS,
  PROBLEMA_DEL_EDITOR,
  avisoDeLoQueNoDejaGuardar,
  comidasAbiertasEnElEditor,
  detalleDelFallo,
  estructuraNutricionalComoEntrada,
  falloDeGuardado,
  loQueNoDejaGuardar,
  lugarDelProblema,
  motivoSinGuardarAhora,
  nutrienteParaMostrar,
  pedidoDeComidasDelEditor,
  pedidoDeLaPosicion,
  posicionPedida,
  problemasDeLaComida,
  ubicacionDelProblema,
  type DetalleDelFallo,
  type Receta,
  type Rango as RangoIndicado,
  type ValidationIssue,
  type VersionDeObjetivo,
  type VersionDePlan,
  type EstimacionDeLasOpcionesResponse,
  RECORRIDO_DEL_EDITOR_DE_NUTRICION,
} from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAntesDeSalir } from '../../../../components/salida-segura';
import { AvisoFlotante } from '../../../../components/ayuda';
import { Cajon } from '../../../../components/cajon';
import { CampoDeNombre } from '../../../../components/campo-de-nombre';
import { Cargando, ErrorConReintento } from '../../../../components/estados';
import { Aviso, Campo } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { MenuDeAcciones } from '../../../../components/menu-de-acciones';
import { api } from '../../../../lib/api';
import { EstadoDeGuardado } from '../../../../components/estado-de-guardado';
import { useAutoguardado } from '../../../../lib/autoguardado';
import { dia as fechaDelDia, diaEnUnaFrase, horaDelDia } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { eleccionAlActivar, fechaQueResulta, loQueFalta, NADA_ELEGIDO, type EleccionDeLaProxima } from '../../../../lib/cuando-la-revisas';
import { CuandoLaRevisas } from '../cuando-la-revisas';
import { COPY_ANTES_DE_ACTIVAR } from '../antes-de-activar';
import { compararNutricion } from '../comparar-versiones';
import { AntesDeActivar } from '../cuadro-antes-de-activar';
import { CuadroDelDescarte } from '../cuadro-del-descarte';
import { CuadroEnfocado } from '../../../../components/cuadro-enfocado';
import { COPY_ESTACION as CE } from '../estacion/estacion';
import { COPY_RANGOS, itemsParaElTotal, nombreDeLaComida, nombreDelDiaTipo, rangoDelDiaEnPalabras, rangosDelDia, type ComposicionConocida } from './rangos';
import { alQuitarElDia, alQuitarLaComida, alQuitarLaOpcion, COPY_QUITAR } from './quitar-con-contenido';
import { adaptadaEnPantalla, agregarLaReceta, conLaPorcionArmada, COPY_RECETA_EN_EL_PLAN, COPY_RECETA_NUEVA, OPCION_INICIAL, opcionDeVueltaALaReceta, opcionesConLaReceta, opcionesQueSiguen, type LugarDeLaReceta } from './receta-en-el-plan';
import { EditorDeReceta } from '../../recipes/editor-de-receta';
import { pasoDeLaFotoTrasCrear, type ImagenAlCrear, type ImagenPendiente } from '../../recipes/cargar-la-imagen';
import { AvisoDeLaImagenSinCargar, ImagenDeReceta } from '../../recipes/imagen-de-receta';
import { ImagenEnElCajon, RecetarioEnElCajon } from '../../recipes/receta-en-el-cajon';
import { ImagenGuardada } from '../../recipes/imagen-de-receta';
import { imagenDeLaCabecera, recetasDelPlan, useImagenesDeLasRecetas } from './imagenes-de-las-recetas';
import { GuardarComoReceta, type PedidoDeGuardarComoReceta } from './guardar-como-receta';
import { dondeEstaLaOpcion, opcionComoReceta } from './opcion-como-receta';
import {
  cambiosEnUnaPorcion,
  COPY_FOTO_DE_LA_RECETA,
  COPY_VERSION_NUEVA,
  estimacionDeLaOpcion,
  hayVersionNueva,
  nutrientesDeLaPorcion,
  opcionConLaVersionNueva,
  porcionDe,
  type RecetaVigente,
} from './version-nueva-de-la-receta';
import { ofreceDescartar, resultadoDelDescarte, textoDelDescarteQueNoSeHizo } from '../descartar-el-borrador';
import { conLosIdentificadoresNuevos, cualMande, huellaDelGuardado, type CuerpoDelGuardado } from '../es-lo-que-mande';
import { COPY_RESULTADO_DE_ACTIVAR, hayQueReleer, loQuePasoAlActivar, type VersionReleida } from '../resultado-de-activar';
import { useCambiosSinGuardar, usePersonaDelArea } from '../marco-del-area';
import { PatronesDelPlan } from '../graficos/patrones/patrones-del-plan-en-pantalla';
import { AVISO_DE_LOS_TOPES, esUnTope, TEXTO_DE_LOS_TOPES, topesPasadosDeNutricion } from '../topes-del-plan';
import { loQueQuedaSinCompletarEnNutricion, TEXTO_DE_LO_INCOMPLETO } from '../revisar-el-plan';
import { COPY_DE_LOS_EDITORES as E, copiaDeLaComida, copiaDeLaOpcion, copiaDelDiaTipo, duplicarEn, elegidasTrasMover, mover, posicionesTrasInsertar, posicionesTrasMover, posicionesTrasQuitar } from '../editar-la-estructura';
import { hoyEn } from '../seguimiento/estado';
import { TiraDelObjetivo } from '../seguimiento/tira-del-objetivo';
import { CuadroDeLaOpcion } from './cuadro-de-la-opcion';
import { gramosDelObjetivo, macrosEnProporcion, origenBreve } from './planificacion';
import { ContextoDeLosAlimentos, datosDelAlimento, type DatosDelAlimento } from './alimentos-del-catalogo';
import { COPY_RANGOS_INDICADOS } from './rangos-indicados';
import { CuadroDelRangoIndicado, rangoIndicadoDe, RangosIndicados, sePuedeIndicar, useRangosIndicados, type DiaParaLosRangos } from './rangos-indicados-del-plan';
import { KcalDelObjetivo } from './suma-de-los-rangos';
import { RepartoPorComida } from './propuesta-de-rangos-del-plan';
import { BotonVerElRecorrido, RecorridoGuiado, useRecorridoGuiado } from '../../../../components/recorrido-guiado';
import { RangosYTotales } from './rangos-y-totales';
import { FranjasDeLaComida } from './franjas-de-la-comida';
import { COPY_FRANJAS, primeroLasQueEntran, recetaFrenteAlRango } from './franjas-por-comida';
import { useNumeroDelObjetivo } from './numero-del-objetivo';
import { COPY_VERSION_DEL_OBJETIVO } from './version-del-objetivo';
import { opcionAlGuardar, subtituloDelCuadro, tituloDelCuadro } from './opcion-en-un-cuadro';
import { CuadroCopiarDesdeOtraComida, CuadroUsarComidaHabitual } from './copiar-desde-otra-comida';
import { COPY_DE_OTRA_COMIDA, copiaDesdeOtraComida, MAXIMO_DE_OPCIONES, opcionesDeLaHabitual, origenesDeLaCopia } from './opcion-de-otra-comida';
import { ComidaDelEditor, type ComidaEnEdicion, type Estructura, type RecetaDelEditor } from './comida-del-editor';
import { DialogoGuardarComidaHabitual, InsertarComidaHabitual, useAlimentosHabituales, useComidasHabituales } from './habituales';
import { NoDisponible, useNutricion } from './nutricion';
import { claveEnLasBarras, enLasBarrasDeLaComida, sePuedeMostrarEnLasBarras, useOpcionesEnLasBarras } from './opciones-en-las-barras';
import { COPY_ELEGIR_RECETA, PAGINAS_DE_RECETAS, RECETAS_POR_PAGINA } from './recetas-para-elegir';
import { DialogoGuardarPlantillaNutricional, NotaDeOrigenNutricional } from './plantillas';

/** El contrato admite hasta siete días tipo en un plan. */
const MAXIMO_DE_DIAS_TIPO = 7;

/**
 * La jerarquía de la respuesta, como entrada del PATCH: el helper compartido con las plantillas (PF-09). Una opción que
 * nació de una receta vuelve con su `recipeVersionId` y, desde DL-228, con sus ítems: se editan para la persona y viajan
 * tal cual (antes volvía sin ítems y la API los rearmaba). RR-20 la usa para comparar dos versiones del Historial con el
 * mismo criterio que «Antes de activar».
 */
export function aEntrada(v: VersionDePlan): Estructura {
  return estructuraNutricionalComoEntrada(v).dayTypes.map((d, i) => ({
    ...d,
    meals: d.meals.map((m, j) => ({
      ...m,
      options: m.options.map((o, k) => {
        const receta = v.dayTypes[i]?.meals[j]?.options[k]?.recipe;
        return receta ? { ...o, recipeVersionId: receta.recipeVersionId } : o;
      }),
    })),
  }));
}

/** ED-61: lo que quedó guardado en una versión, en la forma en que se compara con lo que mandó esta pantalla. */
const cuerpoGuardado = (v: VersionDePlan): CuerpoDelGuardado => ({ estructura: aEntrada(v), proximaRevision: v.nextReviewAt, objetivo: v.objectiveVersionId });

/**
 * Las recetas de las opciones guardadas, por versión: para nombrarlas en el editor y, desde DL-228, decir de dónde son
 * (`origin`). Si la opción está adaptada es de cada opción, no de la versión: no va acá (`opcionGuardada`).
 */
function recetasDe(v: VersionDePlan): Record<string, RecetaDelEditor> {
  const r: Record<string, RecetaDelEditor> = {};
  for (const d of v.dayTypes)
    for (const m of d.meals)
      for (const o of m.options)
        if (o.recipe) {
          const { adapted: _adaptada, ...receta } = o.recipe;
          r[o.recipe.recipeVersionId] = receta;
        }
  return r;
}

/** La opción guardada con esa identidad, o `null`. */
function opcionGuardada(v: VersionDePlan | null, optionId: string | undefined): VersionDePlan['dayTypes'][number]['meals'][number]['options'][number] | null {
  if (!v || !optionId) return null;
  for (const d of v.dayTypes) for (const m of d.meals) for (const o of m.options) if (o.optionId === optionId) return o;
  return null;
}

/**
 * Los ítems que la API armó para una opción ya guardada (una porción de la receta). Con `recipeVersionId`, solo si lo
 * guardado cita esa misma versión y no está adaptado (DL-228): después de «Usar la versión N» o de «Volver a la receta»,
 * lo guardado no es la porción que viene, y hasta el guardado la opción dice «se calcula cuando se guarda el plan»
 * (`RECETA_SIN_GUARDAR`), como una receta nueva.
 */
function itemsGuardados(v: VersionDePlan, optionId: string | undefined, recipeVersionId?: string) {
  const o = opcionGuardada(v, optionId);
  if (!o) return null;
  return recipeVersionId === undefined || (o.recipe?.recipeVersionId === recipeVersionId && !o.recipe.adapted) ? o.items : null;
}

const tieneRecetas = (comidas: readonly ComidaEnEdicion[]) => comidas.some((m) => m.options.some((o) => o.recipeVersionId));

function nombresDe(v: VersionDePlan): Record<string, string> {
  const n: Record<string, string> = {};
  for (const d of v.dayTypes) for (const m of d.meals) for (const o of m.options) for (const i of o.items) n[i.catalogItemId] = i.name;
  return n;
}

const PROBLEMA: Readonly<Record<string, string>> = {
  DAY_TYPE_REQUIRED: 'falta al menos un día tipo',
  MEAL_REQUIRED: 'falta al menos una comida',
  MEAL_OPTION_REQUIRED: 'falta al menos una opción',
  OPTION_ITEM_REQUIRED: 'falta al menos un ítem',
  PREPARATION_STATE_REQUIRED: 'falta estado de preparación',
  CATALOG_REFERENCE_INVALID: 'el alimento ya no está disponible en el catálogo',
  EXCHANGE_MODE_NOT_AVAILABLE: 'la modalidad por intercambios no está habilitada',
  DUPLICATE_NODE_ID: 'hay un elemento repetido',
  OBJECTIVE_NOT_EFFECTIVE: 'el borrador usa un objetivo que ya no es el vigente',
  SNAPSHOT_NOT_PRESERVABLE: 'no se pudo preservar la versión para la persona',
  // Lo que el editor ve solo, antes de guardar.
  [PROBLEMA_DEL_EDITOR.faltaElNombre]: 'falta el nombre',
  [PROBLEMA_DEL_EDITOR.cantidadIlegible]: 'la cantidad no se entiende',
  // TB-48: los topes del contrato, avisados antes de guardar.
  ...TEXTO_DE_LOS_TOPES,
};

/** Lo que no deja guardar: lo que el editor ve solo y, desde TB-48, los topes del contrato que se pasan. */
const loQueNoDejaGuardarElPlan = (e: Estructura) => [...loQueNoDejaGuardar(e), ...topesPasadosDeNutricion(e)];

const esDelEditor = (codigo: string): boolean => codigo === PROBLEMA_DEL_EDITOR.faltaElNombre || codigo === PROBLEMA_DEL_EDITOR.cantidadIlegible;

/** Qué nombre se está cambiando: el de un día tipo, el de una comida o el de una opción, por sus posiciones. */
type NombreQueSeCambia = { readonly de: 'dia'; readonly i: number } | { readonly de: 'comida'; readonly i: number; readonly j: number } | { readonly de: 'opcion'; readonly i: number; readonly j: number; readonly k: number } | null;

/** API-PLN-02 y 03: un día tipo para la lista de rangos indicados, con sus identidades (las tiene si ya se guardó). */
/** DL-186 (OBC-07): los días tipo y las comidas ya guardados (con identidad), para la propuesta de rangos. */
/** RP-06: un día tipo para su reparto por comida, con las comidas ya guardadas; `null` si el día todavía no se guardó. */
function diaParaLaPropuesta(d: Estructura[number], i: number): { dayTypeId: string; nombre: string; comidas: { mealId: string; nombre: string }[] } | null {
  return d.dayTypeId ? { dayTypeId: d.dayTypeId, nombre: nombreDelDiaTipo(d, i), comidas: d.meals.flatMap((m, j) => (m.mealId ? [{ mealId: m.mealId, nombre: nombreDeLaComida(m, j) }] : [])) } : null;
}

function paraLosRangos(d: Estructura[number], i: number): DiaParaLosRangos {
  return { dayTypeId: d.dayTypeId, nombre: nombreDelDiaTipo(d, i), comidas: d.meals.map((m, j) => ({ mealId: m.mealId, nombre: nombreDeLaComida(m, j) })) };
}

export function EditorDeBorrador({
  planId,
  numero,
  objetivo,
  vigente = null,
  onActivado,
  onDescartado,
}: {
  planId: string;
  /** El número de esta versión en preparación: el de las activadas más uno (DJ-6). */
  numero: number;
  /**
   * El objetivo vigente, que ya leyó la sección: lo que la versión usa, o va a usar al guardar si hay uno más nuevo.
   * El editor no lo vuelve a pedir: sin esa lectura, la sección no llega a mostrarlo.
   */
  objetivo: VersionDeObjetivo | null;
  /**
   * La versión que rige hoy, que al activar esta queda en el historial; `null` si es la primera. Con su plan, «Antes de
   * activar» dice lo que cambia (ED-07).
   */
  vigente?: { readonly numero: number; readonly desde: string; readonly plan?: VersionDePlan | null } | null;
  /** Se activó. `texto`: lo que se dice si ya estaba activa (ED-62: un pedido anterior la había activado). */
  /** Activada (o ya activa): el texto del resultado, con el número y el nombre (ED-07). */
  onActivado: (texto: string) => void;
  /**
   * ED-01: la versión en preparación se descartó (o ya no estaba): la sección vuelve a leer el plan. `porOtraPestana`:
   * lo que se dice si la descartó otra pestaña (ED-62).
   */
  onDescartado: (porOtraPestana?: string) => void;
}) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado, parametros, ir } = useNutricion();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  // DL-169: el nombre de la persona, o la referencia neutral, para decir quién no ve la versión y quién la va a ver.
  const persona = usePersonaDelArea();
  // API-PLN-02 y 03: los rangos indicados, con su propia revisión (no esperan al autoguardado).
  const rangosIndicados = useRangosIndicados(token, planId);
  // RP-23 (RP-D82): qué opciones se muestran en las barras de su comida y del panel. Por defecto, ninguna (el promedio solo).
  const barras = useOpcionesEnLasBarras(planId);
  // EDC-12 (SAN-04): el número de la versión del objetivo, para decirlo con su fecha.
  const numeroDelObjetivo = useNumeroDelObjetivo(objetivo);
  const propio = useId();
  const [version, setVersion] = useState<VersionDePlan | null>(null);
  const [error, setError] = useState<'no-disponible' | 'error' | null>(null);
  const [estructura, setEstructura] = useState<Estructura>([]);
  // ED-32: la receta nueva vuelve después de un `await`; con esto lee la estructura de ahora y no la del clic.
  const estructuraDeAhora = useRef(estructura);
  estructuraDeAhora.current = estructura;
  const [proximaRevision, setProximaRevision] = useState('');
  // TB-15: «¿Cuándo la revisás?» al activar, con nada elegido (o la fecha que ya tenía la versión); la fecha que resulta
  // es la que se guarda en la versión antes de activarla.
  const [cuando, setCuando] = useState<EleccionDeLaProxima>(NADA_ELEGIDO);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  // DL-119: la receta de cada opción de receta, por la versión que cita.
  const [recetas, setRecetas] = useState<Record<string, RecetaDelEditor>>({});
  const [eligiendoReceta, setEligiendoReceta] = useState<{ readonly i: number; readonly j: number } | null>(null);
  const [escritoSinGuardar, setSucio] = useState(false);
  // EDC-12 y SAN-05 (DL-193): «Usarla ahora» pide pasar al objetivo vigente; hasta que el borrador lo cite, hay algo por
  // guardar. (Antes lo pedía el paso 2 del asistente de Nutrición, al escribir una versión nueva del objetivo.)
  const [objetivoPedido, setObjetivoPedido] = useState(false);
  // EDC-12: con el objetivo nuevo pedido, el borrador que cita el anterior tiene algo por guardar aunque no se haya
  // tocado nada más.
  const objetivoPorGuardar = objetivoPedido && !!version && !!objetivo && objetivo.versionId !== version.objectiveVersionId;
  // RP-24 (RP-D96): el pedido se cumple cuando la versión guardada cita el objetivo vigente, y vuelve a `false`. Antes
  // quedaba en `true`: si después llegaba otra versión del objetivo, el borrador pasaba a usarla sin «Usarla ahora».
  const objetivoCitado = !!version && !!objetivo && objetivo.versionId === version.objectiveVersionId;
  useEffect(() => {
    if (objetivoPedido && objetivoCitado) setObjetivoPedido(false);
  }, [objetivoPedido, objetivoCitado]);
  // «Sucio»: lo escrito sin guardar, o el objetivo nuevo que el borrador todavía no cita.
  const sucio = escritoSinGuardar || objetivoPorGuardar;
  const [guardando, setGuardando] = useState(false);
  // Bloque 3 del encargo de consolidación (2026-10-19): el estado de escritura inequívoco, el conflicto con otra pestaña y
  // el autoguardado. «Guardado» solo con la respuesta del servidor; un 409 por versión no pisa nada.
  const [fallo, setFallo] = useState(false);
  // ED-03: el detalle técnico del último fallo (se ve plegado mientras dura el fallo).
  const [detalle, setDetalle] = useState<DetalleDelFallo | null>(null);
  const [conflicto, setConflicto] = useState(false);
  // Revisión del PR 377: el borrador ya no está (otra pestaña lo reemplazó o lo descartó): no se reintenta.
  const [reemplazado, setReemplazado] = useState(false);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  // Cuántas ediciones hubo: lo que se escribe mientras viaja un guardado no se pisa con la respuesta.
  const ediciones = useRef(0);
  // ED-61: lo que esta pantalla mandó y no tuvo respuesta; ante un 409, se compara con lo guardado.
  const sinRespuesta = useRef<CuerpoDelGuardado[]>([]);
  // `sinFoco`: un aviso del autoguardado (DL-168) se anuncia sin sacarle el foco a lo que se está editando.
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito' | 'info'; texto: string; deRevisar?: boolean; sinFoco?: boolean } | null>(null);
  const [problemas, setProblemas] = useState<readonly ValidationIssue[] | null>(null);
  // ED-07: la revisión de la API de lo guardado, para «Antes de activar» (`null`: todavía no se pidió).
  const [revision, setRevision] = useState<{ readonly estado: 'revisando' | 'lista' | 'fallo'; readonly problemas: readonly ValidationIssue[] } | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  // «Guardar como plantilla» sobre el borrador tal como está en pantalla (PF-09; DL-108); sin origen: no es una versión activada.
  const [guardarPlantilla, setGuardarPlantilla] = useState(false);
  // «Guardar como habitual» sobre una comida del borrador (DL-109): la posición de la comida elegida, o nada.
  const [guardarHabitual, setGuardarHabitual] = useState<{ readonly i: number; readonly j: number } | null>(null);
  // «Agregar comida ▾ → Una comida habitual» (bloque 5 del encargo de consolidación): el selector aparece a pedido, como en
  // Entrenamiento.
  const [insertandoComida, setInsertandoComida] = useState(false);
  const comidasHabituales = useComidasHabituales(token);
  // Los alimentos habituales se cargan una vez para todo el borrador.
  const alimentosHabituales = useAlimentosHabituales(token);
  // ED-31: «Agregar ítem» abre la opción en un cuadro, con el buscador adentro (maqueta 06); la opción que se edita.
  const [agregando, setAgregando] = useState<{ readonly i: number; readonly j: number; readonly k: number } | null>(null);
  const [activando, setActivando] = useState(false);
  const [falloDeActivacion, setFalloDeActivacion] = useState<string | null>(null);
  // 2026-12-10: por qué no se guardó, cuando activar tiene que guardar antes (lo dice el cuadro).
  const causaDelGuardado = useRef<string | null>(null);
  const intentoDeActivar = useClaveDeIntento();
  // ED-01: «Descartar la versión en preparación», con su cuadro y su intento (la misma clave en un reintento).
  const [descartar, setDescartar] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [falloDelDescarte, setFalloDelDescarte] = useState<string | null>(null);
  const intentoDeDescartar = useClaveDeIntento();
  // La opción que se edita en cada comida (por «día-comida»); el nombre que se está cambiando; y el campo que hay que
  // enfocar después de ir a un problema.
  const [pestanas, setPestanas] = useState<Readonly<Record<string, number>>>({});
  const [nombreQueSeCambia, setNombreQueSeCambia] = useState<NombreQueSeCambia>(null);
  const [paraEnfocar, setParaEnfocar] = useState<string | null>(null);
  // ED-31 y ED-34: la composición de cada alimento, por su identidad, para estimar los totales en el editor.
  const [composiciones, setComposiciones] = useState<ReadonlyMap<string, ComposicionConocida>>(() => new Map());
  // NUP-01: de dónde sale cada alimento («USDA», «Demostración»…), por su identidad, para la pista de su composición.
  const [origenes, setOrigenes] = useState<ReadonlyMap<string, string>>(() => new Map());
  // DL-180: el grupo (NUA-05) y si se retiró (NUA-02) de cada alimento citado, por su identidad, para sus filas.
  const [alimentos, setAlimentos] = useState<ReadonlyMap<string, DatosDelAlimento>>(() => new Map());
  // ED-33: lo que se quita con contenido espera la confirmación, con lo que se va.
  const [porQuitar, setPorQuitar] = useState<{ readonly texto: string; readonly hacer: () => void } | null>(null);
  // ED-33: el cuadro del «⋯» de la comida que está abierto («Copiar desde otra comida» o «Usar una comida habitual»).
  const [otraComida, setOtraComida] = useState<{ readonly que: 'copiar' | 'habitual'; readonly i: number; readonly j: number } | null>(null);
  // ED-34: la pestaña del panel.
  // WP-GRAFICOS rama E (GR-T12): «Patrones», la tercera pestaña del panel.
  const [pestanaDelPanel, setPestanaDelPanel] = useState<'antes' | 'rangos' | 'patrones'>('rangos');
  // ED-32: la receta nueva que se crea desde una comida (en un cuadro), si tiene algo escrito, y lo que quedó por
  // recuperar si se guardó pero no se pudo agregar.
  const [recetaNueva, setRecetaNueva] = useState<LugarDeLaReceta | null>(null);
  const [recetaSucia, setRecetaSucia] = useState(false);
  const [recuperar, setRecuperar] = useState<{ readonly receta: Receta; readonly motivo: 'YA_NO_ESTA' | 'TOPE'; readonly imagen: ImagenAlCrear } | null>(null);
  // ED-32: guardada la receta nueva, el paso de la foto en el mismo cuadro (opcional), con lo que se dirá al cerrar.
  // NUA-06: `pendiente`, la imagen elegida al crearla que no se pudo cargar, para reintentarla ahí.
  const [fotoDeLaReceta, setFotoDeLaReceta] = useState<{ readonly receta: Receta; readonly texto: string; readonly aviso: string | null; readonly pendiente: ImagenPendiente | null } | null>(null);
  // RP-25: la opción de alimentos que se guarda como receta (en un cuadro), y por dónde se llegó.
  const [comoReceta, setComoReceta] = useState<PedidoDeGuardarComoReceta | null>(null);
  // RP-25: guardada como receta, el acceso que abrió el cuadro ya no está («Agregar foto» y «Guardar como receta» solo van
  // en una opción de alimentos), y al cerrarse el cuadro el navegador dejaría el foco en el documento: va a la cabecera de
  // la opción. Corre después del efecto del cuadro que lo cierra (el de un hijo va antes que el del padre).
  const focoTrasLaReceta = useRef<string | null>(null);
  useEffect(() => {
    const destino = focoTrasLaReceta.current;
    if (comoReceta || !destino) return;
    focoTrasLaReceta.current = null;
    const activo = document.activeElement;
    if (activo && activo !== document.body) return;
    document.querySelector<HTMLElement>(destino)?.focus();
  }, [comoReceta]);
  // ED-32: cada receta de las opciones del día tipo que se mira, como está hoy, para ofrecer su versión nueva.
  // La receta entera (API-REC-03): la versión nueva usa lo de `RecetaVigente`; la foto de una del Recetario, su imagen.
  const [recetasVigentes, setRecetasVigentes] = useState<ReadonlyMap<string, Receta | 'leyendo' | 'falla'>>(() => new Map());
  // API-PLN-01 en la vista previa de la versión nueva (§8.7): la estimación del servidor de las opciones guardadas, de una
  // versión del plan. Se lee solo si alguna opción del día que se mira tiene una versión nueva para ofrecer.
  const [estimacionDelPlan, setEstimacionDelPlan] = useState<EstimacionDeLasOpcionesResponse['data'] | null>(null);
  const estimacionPedida = useRef<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    const r = await api.consultarPlan(token, planId);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setError(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? 'no-disponible' : 'error');
    setVersion(r.datos.data);
    setEstructura(aEntrada(r.datos.data));
    setNombres(nombresDe(r.datos.data));
    setRecetas(recetasDe(r.datos.data));
    setProximaRevision(r.datos.data.nextReviewAt ?? '');
    setSucio(false);
    setFallo(false);
    setConflicto(false);
    sinRespuesta.current = [];
  }, [token, planId, sesionPerdida]);

  useEffect(() => {
    ediciones.current += 1;
  }, [estructura, proximaRevision]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // ED-34: los habituales ya traen su composición.
  useEffect(() => {
    if (alimentosHabituales.habituales.length === 0) return;
    setComposiciones((m) => {
      const n = new Map(m);
      for (const h of alimentosHabituales.habituales) if (typeof n.get(h.catalogItemId) !== 'object') n.set(h.catalogItemId, h.composition);
      return n;
    });
    setOrigenes((m) => new Map([...m, ...alimentosHabituales.habituales.filter((h) => !m.has(h.catalogItemId)).map((h) => [h.catalogItemId, origenBreve(h)] as const)]));
  }, [alimentosHabituales.habituales]);

  // ED-34 y DL-180: lo que ya está en el día tipo que se mira se lee por su identidad (API-ALI-04), de a lotes y una vez
  // cada uno: su composición (si todavía no se conoce), de dónde sale, su grupo (el ícono, NUA-05) y si se retiró del
  // catálogo (la marca, NUA-02). Antes se buscaba por el nombre, y lo retirado no volvía. El cuadro de una opción (ED-31)
  // calcula con las demás opciones de su comida: se lee también el día de esa opción.
  const diaMirado = estructura[posicionPedida(estructura.length, parametros.get('dia'))];
  const diaDelCuadro = agregando ? estructura[agregando.i] : undefined;
  const pedidosPorIdentidad = useRef(new Set<string>());
  const porLeer = useMemo(
    () => {
      if (!version) return [];
      const dias = [...new Set([diaMirado, diaDelCuadro])].filter((d) => d !== undefined);
      const ids = dias.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => (itemsParaElTotal(o, nombres, (id, rv) => itemsGuardados(version, id, rv)) ?? []).map((it) => it.catalogItemId))));
      return [...new Set(ids)].filter((id) => !alimentos.has(id));
    },
    [diaMirado, diaDelCuadro, version, nombres, alimentos],
  );
  useEffect(() => {
    const ids = porLeer.filter((id) => !pedidosPorIdentidad.current.has(id));
    if (ids.length === 0) return;
    for (const id of ids) pedidosPorIdentidad.current.add(id);
    setComposiciones((m) => {
      const n = new Map(m);
      for (const id of ids) if (typeof n.get(id) !== 'object') n.set(id, 'leyendo');
      return n;
    });
    void (async () => {
      for (let k = 0; k < ids.length; k += 200) {
        const lote = ids.slice(k, k + 200);
        const r = await api.consultarAlimentos(token, lote);
        if (sesionPerdida(r)) return;
        // Lo que no vuelve (o si la lectura falla) queda «sin composición» y sin marcas: nunca se inventa.
        const porId = new Map((r.ok ? r.datos.data : []).map((e) => [e.catalogItemId, e] as const));
        setComposiciones((m) => {
          const n = new Map(m);
          for (const id of lote) if (typeof n.get(id) !== 'object') n.set(id, porId.get(id)?.composition ?? 'sin-composicion');
          return n;
        });
        setOrigenes((m) => new Map([...m, ...[...porId.values()].map((e) => [e.catalogItemId, origenBreve(e)] as const)]));
        setAlimentos((m) => new Map([...m, ...lote.map((id) => [id, datosDelAlimento(porId.get(id))] as const)]));
      }
    })();
  }, [porLeer, token, sesionPerdida]);

  // RP-24 (RP-D92): la miniatura de cada opción que es una receta, con las rutas firmadas en lote de la lista propia.
  const recetasDeEstePlan = useMemo(() => recetasDelPlan(estructura, recetas), [estructura, recetas]);
  const imagenes = useImagenesDeLasRecetas(token, sesionPerdida, recetasDeEstePlan.length > 0);
  const imagenDeLaOpcion = (recipeVersionId: string, donde: 'cabecera' | 'cuerpo') => {
    const citada = recetas[recipeVersionId];
    // Crítica del 2026-12-04 («no aparece la foto de una receta de BE»): una receta del Recetario de BE agregada tal cual
    // no está en la lista propia (API-REC-02 lee solo las del profesional) y quedaba con el plato de respaldo. Ya se lee
    // como está hoy (API-REC-03, para «Hay una versión N»), con las rutas de su foto firmadas: se usa esa lectura.
    const leidaHoy = citada ? recetasVigentes.get(citada.recipeId) : undefined;
    const deLaLista = citada ? (imagenes.de(citada.recipeId) ?? (typeof leidaHoy === 'object' && leidaHoy.origin === 'BE_RECIPE_BOOK' ? leidaHoy : null)) : null;
    if (donde === 'cabecera') {
      // Sin las rutas firmadas no se pide nada (sería un acceso por miniatura): queda el plato de respaldo. RP-25: salvo la
      // imagen que se acaba de cargar en esta pantalla, que se pide una vez por su medio.
      const enLaCabecera = citada ? imagenDeLaCabecera(deLaLista, imagenes.cambiadaAca(citada.recipeId)) : null;
      return (
        <span className="opcion-plegable__miniatura" data-miniatura-de-la-receta={enLaCabecera ? '' : 'respaldo'}>
          <ImagenGuardada token={token} medioId={enLaCabecera?.medioId ?? null} nombre={citada?.name ?? ''} sesionPerdida={sesionPerdida} chica rutas={enLaCabecera?.rutas ?? null} />
        </span>
      );
    }
    return deLaLista ? <ImagenEnElCajon token={token} sesionPerdida={sesionPerdida} receta={deLaLista} onCambio={imagenes.actualizar} /> : null;
  };

  // ED-32: las recetas de las opciones del día que se mira se leen como están hoy (una vez cada una), para decir si hay
  // una versión más nueva que la que cita la opción. Si no se puede leer, no se ofrece nada.
  const recetasPorLeer = useMemo(() => {
    const ids = new Set<string>();
    for (const m of diaMirado?.meals ?? []) for (const o of m.options) if (o.recipeVersionId && recetas[o.recipeVersionId]) ids.add(recetas[o.recipeVersionId]!.recipeId);
    return [...ids].filter((id) => !recetasVigentes.has(id));
  }, [diaMirado, recetas, recetasVigentes]);
  useEffect(() => {
    if (recetasPorLeer.length === 0) return;
    setRecetasVigentes((m) => new Map([...m, ...recetasPorLeer.map((id) => [id, 'leyendo'] as const)]));
    for (const id of recetasPorLeer) {
      void api.consultarReceta(token, id).then((r) => {
        if (sesionPerdida(r)) return;
        setRecetasVigentes((m) => new Map(m).set(id, r.ok ? r.datos.data : 'falla'));
      });
    }
  }, [recetasPorLeer, token, sesionPerdida]);
  // API-PLN-01: una lectura por versión guardada del plan, cuando hay algo que comparar. Si falla, la vista previa sigue
  // con los ingredientes y la porción nueva, sin la de ahora.
  const hayVersionesNuevas = useMemo(
    () =>
      (diaMirado?.meals ?? []).some((m) =>
        m.options.some((o) => {
          const citada = o.recipeVersionId ? recetas[o.recipeVersionId] : undefined;
          const vigente = citada ? recetasVigentes.get(citada.recipeId) : undefined;
          return !!citada && !!vigente && typeof vigente === 'object' && hayVersionNueva(citada, vigente);
        }),
      ),
    [diaMirado, recetas, recetasVigentes],
  );
  const versionGuardada = version?.version ?? null;
  // API-PLN-02: cada guardado de la estructura puede sumar o quitar comidas; los rangos se vuelven a leer con lo guardado.
  const releerRangos = rangosIndicados.recargar;
  useEffect(() => {
    if (versionGuardada) void releerRangos();
  }, [versionGuardada, releerRangos]);
  useEffect(() => {
    if (!hayVersionesNuevas || !versionGuardada || estimacionPedida.current === versionGuardada) return;
    estimacionPedida.current = versionGuardada;
    void api.estimarLasOpcionesDelPlan(token, planId).then((r) => {
      if (sesionPerdida(r)) return;
      // Solo la del pedido vigente: si un autoguardado cambió la versión con esta en vuelo, una respuesta vieja que llega
      // tarde no pisa la de la versión de ahora (que no se volvería a pedir).
      if (r.ok && r.datos.data.version === estimacionPedida.current) setEstimacionDelPlan(r.datos.data);
    });
  }, [hayVersionesNuevas, versionGuardada, token, planId, sesionPerdida]);
  /** ED-32: la versión nueva de la receta de una opción, con lo que cambia en una porción; `null` si no hay. */
  const versionNuevaDe = (o: ComidaEnEdicion['options'][number]) => {
    const citada = o.recipeVersionId ? recetas[o.recipeVersionId] : undefined;
    const vigente = citada ? recetasVigentes.get(citada.recipeId) : undefined;
    if (!citada || !vigente || typeof vigente !== 'object' || !hayVersionNueva(citada, vigente)) return null;
    const porcionDeAhora = version ? itemsGuardados(version, o.optionId, o.recipeVersionId) : null;
    const antes = porcionDeAhora ? porcionDeAhora.map((it) => ({ catalogItemId: it.catalogItemId, nombre: it.name || nombres[it.catalogItemId] || 'Elemento', cantidad: it.quantity })) : null;
    // DL-228: guardada adaptada, la estimación del servidor no es la de una porción: se dice solo la de la nueva.
    const guardada = opcionGuardada(version, o.optionId);
    const estimada = guardada?.recipe?.adapted ? null : estimacionDeLaOpcion(estimacionDelPlan, versionGuardada, o.optionId, citada.recipeVersionId);
    return {
      citada,
      vigente,
      cambios: cambiosEnUnaPorcion(antes, porcionDe(vigente)),
      conLaPorcionDeAhora: antes !== null,
      nutrientes: nutrientesDeLaPorcion(estimada, vigente.calculation?.perServing ?? null),
      conLaEstimacion: estimada !== null,
      adaptada: adaptadaEnPantalla(o, guardada),
    };
  };

  // Después de ir a un problema, el foco va a su lugar en cuanto está dibujado (el día tipo puede tardar un instante
  // en cambiar). Si la persona hace otra cosa antes, ese foco pendiente se olvida: no salta más tarde.
  useEffect(() => {
    if (!paraEnfocar) return;
    const campo = document.getElementById(paraEnfocar);
    if (!campo) return;
    campo.focus();
    setParaEnfocar(null);
  });

  const cambiar = (f: (e: Estructura) => Estructura) => {
    setEstructura((e) => f(structuredClone(e)));
    setSucio(true);
    setProblemas(null);
    setMensaje(null);
    setParaEnfocar(null);
  };

  const objetivoVigente = objetivo?.versionId ?? null;

  /**
   * Guarda (PATCH) y devuelve la versión nueva, o `null` si falló. `reenvio` (ED-61): lo escrito después de un guardado
   * cuya respuesta se perdió, que se manda otra vez sobre la versión que ese guardado dejó, con las ediciones contadas
   * desde el primer envío.
   */
  async function guardar(automatico = false, reenvio: { readonly base: VersionDePlan; readonly estructura: Estructura; readonly ediciones: number } | null = null): Promise<VersionDePlan | null> {
    const base = reenvio?.base ?? version;
    if (!base) return null;
    const estructuraEnviada = reenvio?.estructura ?? estructura;
    // Un nombre vacío o una cantidad que no se entiende pueden estar en otro día tipo, en una comida plegada o en otra
    // pestaña: se listan, y cada uno lleva a su lugar.
    const impide = loQueNoDejaGuardarElPlan(estructuraEnviada);
    if (impide.length > 0) {
      // El autoguardado espera a que se pueda guardar: no abre avisos mientras se escribe.
      if (automatico) return null;
      setProblemas(impide);
      const texto = impide.some((p) => esUnTope(p.code)) ? AVISO_DE_LOS_TOPES : avisoDeLoQueNoDejaGuardar(impide);
      causaDelGuardado.current = texto;
      setMensaje({ tipo: 'error', texto });
      return null;
    }
    const edicionesAlEnviar = reenvio?.ediciones ?? ediciones.current;
    setGuardando(true);
    if (!automatico) setMensaje(null);
    const actualizarObjetivo = objetivoVigente && objetivoVigente !== base.objectiveVersionId ? { objectiveVersionId: objetivoVigente } : {};
    // ED-61: lo que se manda, por si la respuesta se pierde y el guardado siguiente da 409.
    const cuerpo: CuerpoDelGuardado = { estructura: estructuraEnviada, proximaRevision: proximaRevision || null, objetivo: actualizarObjetivo.objectiveVersionId ?? base.objectiveVersionId };
    const r = await api.guardarBorrador(token, planId, {
      expectedVersion: base.version,
      changes: { dayTypes: estructuraEnviada },
      nextReviewAt: proximaRevision || null,
      ...actualizarObjetivo,
    });
    // Una escritura denegada retira el contenido de la pestaña entera (B10-06:1145-1148).
    if (sesionPerdida(r) || accesoRetirado(r)) {
      setGuardando(false);
      return null;
    }
    if (!r.ok) {
      // Revisión del PR 377 (DL-232 D-2): un 404 al guardar es un borrador que ya no está. Si era una copia sin tocar, otra
      // pestaña la reemplazó al pedir una versión nueva, una plantilla o aplicar una revisión. Lo escrito queda en pantalla y
      // se ofrece abrir el actual (la sección vuelve a leer el plan).
      if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') {
        setGuardando(false);
        setReemplazado(true);
        autoguardado.informar('OTRO');
        return null;
      }
      if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
        // ED-61: si un guardado de esta pantalla se quedó sin respuesta, lo guardado puede ser lo que mandó. Se relee y
        // se compara con cada cuerpo sin respuesta, sin los identificadores que puso el servidor.
        const mandados = sinRespuesta.current;
        const actual = mandados.length > 0 && !reenvio ? await api.consultarPlan(token, planId) : null;
        if (actual && (sesionPerdida(actual) || accesoRetirado(actual))) {
          setGuardando(false);
          return null;
        }
        // Si la relectura tampoco respondió (sin red o un 5xx), no se sabe qué quedó guardado: no es un conflicto. Queda
        // como un guardado sin respuesta. Lo mandado sigue en la lista, y el intento siguiente vuelve a dar 409 y a releer.
        if (actual && !actual.ok) {
          setGuardando(false);
          setFallo(true);
          setDetalle({ ...detalleDelFallo(actual, horaDelDia(new Date())), motivo: 'SIN_RESPUESTA' });
          autoguardado.informar('SIN_RESPUESTA');
          return null;
        }
        // DL-228: una opción de receta que viajó sin ítems vuelve con la porción que armó la API: se compara con ella.
        const guardadoAhora = actual?.ok ? cuerpoGuardado(actual.datos.data) : null;
        const cual = guardadoAhora ? cualMande(guardadoAhora, mandados.map((m) => ({ ...m, estructura: conLaPorcionArmada(m.estructura as Estructura, guardadoAhora.estructura as Estructura) }))) : -1;
        if (actual?.ok && cual >= 0) {
          // Lo guardado es de esta pantalla: no hay conflicto. Se adopta la versión que quedó (su token y sus
          // identificadores) y, si se escribió algo después, se manda sobre ella.
          sinRespuesta.current = [];
          const guardada = actual.datos.data;
          const mandado = mandados[cual]!;
          setVersion(guardada);
          setFallo(false);
          setNombres((n) => ({ ...n, ...nombresDe(guardada) }));
          setRecetas((x) => ({ ...x, ...recetasDe(guardada) }));
          if (huellaDelGuardado(cuerpo) !== huellaDelGuardado(mandado)) {
            return guardar(automatico, { base: guardada, estructura: conLosIdentificadoresNuevos(estructuraEnviada, mandado.estructura, aEntrada(guardada)), ediciones: edicionesAlEnviar });
          }
          setGuardando(false);
          setGuardadoA(horaDelDia(new Date()));
          autoguardado.informar('GUARDADO');
          if (ediciones.current === edicionesAlEnviar) {
            setEstructura(aEntrada(guardada));
            setSucio(false);
          }
          return guardada;
        }
        setGuardando(false);
        setConflicto(true);
        causaDelGuardado.current = COPY_RESULTADO_DE_ACTIVAR.cambioEnOtraPestana;
        autoguardado.informar('OTRO');
        return null;
      }
      setGuardando(false);
      // Lo escrito queda como está: ni la estructura ni «sucio» cambian, y el próximo guardado lo vuelve a mandar.
      setFallo(true);
      setDetalle(detalleDelFallo(r, horaDelDia(new Date())));
      const motivo = falloDeGuardado(r);
      // 2026-12-10: la causa, para el cuadro «Antes de activar» si el guardado era el de activar.
      causaDelGuardado.current = motivo === 'DEMASIADO_GRANDE' ? COPY_GUARDADO.demasiadoGrande : r.tipo === 'API' && r.issues.length > 0 ? 'Hay elementos del plan que no se pueden guardar.' : mensajeDeFallo(r);
      // ED-61: sin respuesta, el guardado pudo haber llegado. Se recuerda lo que se mandó, para reconocerlo ante un 409.
      if (motivo === 'SIN_RESPUESTA') sinRespuesta.current = [...sinRespuesta.current, cuerpo];
      // ED-60: un rechazo que no se arregla solo no se reintenta sin un cambio; sin respuesta, la espera crece.
      autoguardado.informar(motivo, ediciones.current !== edicionesAlEnviar);
      // DL-168: si el plan no entra, reintentar no lo arregla: se dice también en el autoguardado, sin mover el foco.
      if (motivo === 'DEMASIADO_GRANDE') {
        setProblemas(null);
        setMensaje({ tipo: 'error', texto: COPY_GUARDADO.demasiadoGrande, sinFoco: automatico });
        return null;
      }
      // Sin respuesta, lo dice la barra, con «Reintentar» al lado (ED-03): también en el autoguardado, y sin un segundo
      // aviso igual que se lleve el foco.
      if (automatico || motivo === 'SIN_RESPUESTA') return null;
      if (r.tipo === 'API' && r.issues.length > 0) setProblemas(r.issues);
      setMensaje({ tipo: 'error', texto: r.tipo === 'API' && r.issues.length > 0 ? 'Hay elementos del plan que no se pueden guardar.' : mensajeDeFallo(r) });
      return null;
    }
    setGuardando(false);
    // ED-61: con una respuesta, lo que se mandó antes sin respuesta ya no es candidato (el token avanzó).
    sinRespuesta.current = [];
    setVersion(r.datos.data);
    setFallo(false);
    setConflicto(false);
    setGuardadoA(horaDelDia(new Date()));
    autoguardado.informar('GUARDADO');
    // Lo escrito mientras viajaba el guardado se conserva: sigue pendiente y viaja en el próximo, con la versión nueva.
    const sinCambiosDespues = ediciones.current === edicionesAlEnviar;
    if (sinCambiosDespues) setEstructura(aEntrada(r.datos.data));
    setNombres((n) => ({ ...n, ...nombresDe(r.datos.data) }));
    setRecetas((x) => ({ ...x, ...recetasDe(r.datos.data) }));
    if (sinCambiosDespues) setSucio(false);
    return r.datos.data;
  }

  // El autoguardado: la preparación se guarda sola en la primera pausa, si se puede y si no hay un acto abierto.
  const puedeGuardar = loQueNoDejaGuardarElPlan(estructura).length === 0;
  // ED-03: por qué «Guardar ahora» está apagado, o `null`.
  const sinGuardarAhora = motivoSinGuardarAhora({ guardando, sucio, conflicto });
  // El objetivo nuevo, recién leído, también cuenta como un cambio: el autoguardado lo manda en la primera pausa.
  const cambiosParaGuardar = useMemo(() => [estructura, proximaRevision, objetivoPorGuardar], [estructura, proximaRevision, objetivoPorGuardar]);
  const autoguardado = useAutoguardado({
    habilitado: !!version && sucio && puedeGuardar && !guardando && !conflicto && !reemplazado && !confirmar && !activando && !descartar,
    cambios: cambiosParaGuardar,
    guardar: () => void guardar(true),
  });
  // ED-02: un enlace interno con cambios guarda antes de salir (si se puede: nada a medio escribir ni un conflicto) o
  // pregunta; recargar o cerrar la pestaña, también pregunta.
  useCambiosSinGuardar(sucio, 'el plan en preparación', { sePuede: puedeGuardar && !conflicto, ocupado: guardando, guardar: async () => (await guardar()) !== null });

  /**
   * ED-07: la revisión de la API de la versión guardada (API-NUT-11). Lo que dice entra en «Lo que impide activar»; la
   * validación final sigue siendo la de la API al activar. Revisar mira la forma, no la calidad.
   */
  async function revisar(v: VersionDePlan) {
    setRevision({ estado: 'revisando', problemas: [] });
    const r = await api.validarPlan(token, planId, v.version);
    if (sesionPerdida(r) || accesoRetirado(r)) return;
    setRevision(r.ok ? { estado: 'lista', problemas: r.datos.data.issues } : { estado: 'fallo', problemas: [] });
  }

  /** ED-07 (DJ-6): «Revisar y activar…» abre el cuadro siempre, también con algo por corregir o sin guardar. */
  function abrirAntesDeActivar() {
    if (!version) return;
    setFalloDeActivacion(null);
    setCuando(eleccionAlActivar(version.nextReviewAt));
    setProximaRevision(version.nextReviewAt ?? '');
    setRevision(null);
    setConfirmar(true);
  }

  /** ED-07: cerrar el cuadro sin activar. La fecha es de este acto: vuelve a la que estaba guardada. */
  function cerrarAntesDeActivar() {
    setConfirmar(false);
    setFalloDeActivacion(null);
    setProximaRevision(version?.nextReviewAt ?? '');
    setCuando(NADA_ELEGIDO);
    setRevision(null);
    // ED-62: con el resultado incierto, la clave se conserva: el intento siguiente (el mismo pedido) la reusa.
    if (!intentoDeActivar.quedoIncierto()) intentoDeActivar.descartar();
  }

  // ED-07: con el cuadro abierto y todo guardado, la API revisa lo guardado (al abrirlo, o apenas llega la respuesta de
  // un guardado). Con cambios sin guardar, el cuadro ofrece primero «Guardar ahora».
  useEffect(() => {
    if (confirmar && version && !sucio && !guardando && revision === null) void revisar(version);
    // `revisar` es de este render y lee lo mismo que estas dependencias.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar, version, sucio, guardando, revision]);

  async function activar() {
    if (!version || fechaQueResulta(cuando, hoyEn()) === undefined) return;
    setActivando(true);
    setFalloDeActivacion(null);
    // 2026-12-10: activar guarda los últimos cambios (y la próxima revisión, que se fija en este acto), y activa la versión
    // que eso deja. Si guardar falla, el cuadro dice por qué.
    let v: VersionDePlan | null = version;
    if (sucio || proximaRevision !== (version.nextReviewAt ?? '')) {
      causaDelGuardado.current = null;
      v = await guardar();
      if (!v) {
        setActivando(false);
        return setFalloDeActivacion(COPY_ANTES_DE_ACTIVAR.noSeGuardoAlActivar(causaDelGuardado.current ?? COPY_DE_ACTIVAR_EL_PLAN.noSePudoGuardarAntes));
      }
    }
    // ED-62: la clave es la de este pedido (la versión que se activa); un resultado incierto la conserva.
    const r = await api.activarPlan(token, planId, v.version, intentoDeActivar.actual(`${planId}:${v.version}`));
    intentoDeActivar.registrar(r);
    if (sesionPerdida(r) || accesoRetirado(r)) return setActivando(false);
    // ED-62: con un 409, un 422 sin lugar o sin respuesta, se relee la versión antes de decir qué pasó.
    let releida: VersionReleida | null = null;
    if (hayQueReleer(r)) {
      const actual = await api.consultarPlan(token, planId);
      if (sesionPerdida(actual)) return setActivando(false);
      releida = actual.ok ? { estado: actual.datos.data.state, version: actual.datos.data.version } : actual.tipo === 'API' && actual.codigo === 'RESOURCE_NOT_FOUND' ? { estado: 'NO_ESTA' } : null;
    }
    setActivando(false);
    const que = loQuePasoAlActivar(r, releida, v.version);
    switch (que.tipo) {
      case 'ACTIVADA':
      case 'YA_QUEDO_ACTIVA':
        setConfirmar(false);
        return onActivado(que.tipo === 'YA_QUEDO_ACTIVA' ? COPY_RESULTADO_DE_ACTIVAR.yaQuedoActiva(numero, persona) : COPY_RESULTADO_DE_ACTIVAR.activada(numero, persona));
      case 'YA_NO_ESTA':
        // Se descartó en otra pestaña: no hay nada que activar ni que guardar; la sección vuelve a leer el plan.
        setConfirmar(false);
        setSucio(false);
        return onDescartado(COPY_RESULTADO_DE_ACTIVAR.yaNoEsta);
      case 'IMPIDE':
        // Lo que impide activar, con su lugar, en el mismo cuadro.
        setRevision({ estado: 'lista', problemas: que.problemas });
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.impide);
      case 'CAMBIO_EN_OTRA_PESTANA':
        // Al volver al plan, el aviso del conflicto ofrece «Cargar la versión guardada».
        setConflicto(true);
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.cambioEnOtraPestana);
      case 'OTRO_PLAN_VIGENTE':
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.otroPlanVigente('nutrición'));
      case 'SIN_CAPACIDAD':
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.sinCapacidad);
      case 'INCIERTO':
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.incierto);
      default:
        return setFalloDeActivacion(COPY_RESULTADO_DE_ACTIVAR.otro);
    }
  }

  /**
   * ED-01: descarta la versión en preparación con la versión que muestra la pantalla. Descartada, o si ya no estaba (se
   * descartó o se activó en otra pestaña), la sección vuelve a leer el plan; si no, el cuadro dice por qué.
   */
  async function descartarLaVersion() {
    if (!version || descartando) return;
    setDescartando(true);
    setFalloDelDescarte(null);
    const r = await api.descartarBorradorDePlanNutricional(token, planId, version.version, intentoDeDescartar.actual());
    intentoDeDescartar.registrar(r);
    setDescartando(false);
    if (sesionPerdida(r)) return;
    const queNoSeHizo = textoDelDescarteQueNoSeHizo(resultadoDelDescarte(r));
    if (queNoSeHizo) return setFalloDelDescarte(queNoSeHizo);
    // Lo que no se guardó se fue con la versión: salir ya no pregunta.
    setSucio(false);
    setDescartar(false);
    onDescartado();
  }

  // DL-195 (GUI-08): el recorrido guiado aparece solo la primera vez que el profesional abre el editor del plan.
  const recorrido = useRecorridoGuiado('nutrition-plan-editor', version !== null);

  if (error === 'no-disponible') return <NoDisponible />;
  if (error === 'error') return <ErrorConReintento onReintentar={cargar} />;
  if (!version) return <Cargando />;

  // ── Lo que se mira: el día tipo y las comidas abiertas, por su posición, según la dirección ────────────────────
  const i = posicionPedida(estructura.length, parametros.get('dia'));
  const dia = i >= 0 ? estructura[i] : undefined;
  const abiertas = comidasAbiertasEnElEditor(dia?.meals.length ?? 0, parametros.get('comidas'));
  const nombreDelDia = dia ? dia.label.trim() || `Día tipo ${i + 1}` : '';
  // Lo que el editor ve solo ya lo dice cada comida con sus palabras («Falta el nombre»): acá van los de «Validar».
  const rutasConProblemas = (problemas ?? []).filter((p) => !esDelEditor(p.code)).map((p) => p.path);
  const elegirDia = (n: number) => {
    setParaEnfocar(null);
    ir({ dia: pedidoDeLaPosicion(n), comidas: null });
  };
  const dejarAbiertas = (s: ReadonlySet<number>) => {
    setParaEnfocar(null);
    ir({ comidas: pedidoDeComidasDelEditor(s) });
  };
  const cambiandoElNombreDelDia = nombreQueSeCambia?.de === 'dia' && nombreQueSeCambia.i === i;
  // NUP-D04: la opción abierta de cada comida, o ninguna (`-1`). Sin elegir, una comida de una sola opción la muestra
  // abierta; con varias, quedan plegadas, cada una con sus números.
  const pestana = (j: number) => pestanas[`${i}-${j}`] ?? ((dia?.meals[j]?.options.length ?? 0) === 1 ? 0 : -1);
  const elegirPestana = (j: number, k: number) => setPestanas((p) => ({ ...p, [`${i}-${j}`]: k }));

  const agregarDia = () => {
    const n = estructura.length;
    cambiar((x) => (x.push({ label: `Día tipo ${n + 1}`, meals: [] }), x));
    elegirDia(n);
    setNombreQueSeCambia({ de: 'dia', i: n });
  };
  const quitarDia = () => {
    cambiar((x) => (x.splice(i, 1), x));
    setPestanas({});
    elegirDia(Math.max(0, i - 1));
  };
  /** ED-33: con contenido, primero se confirma, con lo que se va; sin contenido, se hace en el acto. */
  const pedirQuitar = (texto: string | null, hacer: () => void) => (texto ? setPorQuitar({ texto, hacer }) : hacer());
  /** ED-32: cierra el cuadro de la receta nueva (y lo que quedaba por recuperar). */
  const cerrarLaRecetaNueva = () => {
    setRecetaNueva(null);
    setRecuperar(null);
    setRecetaSucia(false);
    // ED-32: lo que pasó con la receta se dice al volver al plan, con la foto si se sumó.
    if (fotoDeLaReceta) setMensaje({ tipo: 'exito', texto: fotoDeLaReceta.aviso ? `${fotoDeLaReceta.texto} ${fotoDeLaReceta.aviso}` : fotoDeLaReceta.texto });
    setFotoDeLaReceta(null);
  };
  /**
   * ED-32: la receta quedó guardada (y agregada, si se pidió): el cuadro pasa al paso de la foto, que es opcional.
   * NUA-06 (`pasoDeLaFotoTrasCrear`): la imagen ya se pudo elegir al crearla, y ese paso no la vuelve a pedir. Si quedó
   * cargada, el cuadro se cierra y el plan dice lo hecho, con la imagen: quien planifica vuelve al plan sin un paso que
   * solo confirma. Si no se pudo cargar, el paso la muestra con su falla y «Reintentar la imagen». Sin imagen elegida,
   * el paso la ofrece, como antes.
   */
  const pasarALaFoto = (r: Receta, texto: string, imagen: ImagenAlCrear) => {
    setRecuperar(null);
    setRecetaSucia(false);
    if (pasoDeLaFotoTrasCrear(imagen) === 'cerrar') {
      setRecetaNueva(null);
      setFotoDeLaReceta(null);
      return setMensaje({ tipo: 'exito', texto: `${texto} ${COPY_RECETAS.imagenCargada}` });
    }
    setFotoDeLaReceta({ receta: r, texto, aviso: null, pendiente: imagen.tipo === 'pendiente' ? imagen.pendiente : null });
  };
  /**
   * ED-32: la receta ya está en Mis recetas; se suma como opción de su comida y se la deja elegida, en el mismo día. Si no
   * se puede, el cuadro lo dice y ofrece reintentarlo con la misma versión, sin crear otra receta.
   */
  const agregarLaRecetaNueva = (r: Receta, imagen: ImagenAlCrear) => {
    if (!recetaNueva) return;
    const lugar = recetaNueva;
    const res = agregarLaReceta(estructuraDeAhora.current, lugar, r);
    if (res.tipo === 'no-se-pudo') return setRecuperar({ receta: r, motivo: res.motivo, imagen });
    // Se aplica sobre la estructura vigente: si mientras tanto llegó un guardado, sus identificadores no se pierden.
    if (res.tipo === 'agregada') {
      cambiar((e) => {
        const x = agregarLaReceta(e, lugar, r);
        return x.tipo === 'agregada' ? x.estructura : e;
      });
    }
    ir({ dia: pedidoDeLaPosicion(res.i), comidas: pedidoDeComidasDelEditor(new Set([...(res.i === i ? abiertas : []), res.j])) });
    setPestanas((p) => ({ ...p, [`${res.i}-${res.j}`]: res.k }));
    pasarALaFoto(r, COPY_RECETA_NUEVA.agregada(r.name, res.k, recetaNueva.nombre), imagen);
  };
  /**
   * RP-25: la opción de alimentos ya está en Mis recetas como receta; pasa a citarla en el borrador (y viaja con el
   * autoguardado), con su identidad y su nombre. Se aplica sobre la estructura vigente: si mientras tanto llegó un
   * guardado, sus identificadores no se pierden. Devuelve si la opción se encontró.
   */
  const alGuardarLaOpcionComoReceta = (r: Receta): boolean => {
    if (!comoReceta) return false;
    const lugar = comoReceta;
    setRecetas((x) => ({ ...x, [r.recipeVersionId]: { recipeId: r.recipeId, recipeVersionId: r.recipeVersionId, versionNumber: r.versionNumber, name: r.name, servings: r.servings } }));
    imagenes.actualizar(r);
    const res = opcionComoReceta(estructuraDeAhora.current, lugar, r);
    if (res.tipo === 'no-se-pudo') return false;
    if (res.tipo === 'convertida') {
      cambiar((e) => {
        const x = opcionComoReceta(e, lugar, r);
        return x.tipo === 'convertida' ? x.estructura : e;
      });
    }
    setPestanas((p) => ({ ...p, [`${res.i}-${res.j}`]: res.k }));
    return true;
  };
  const dondeEstaLaDelCuadro = comoReceta ? dondeEstaLaOpcion(estructura, comoReceta) : null;
  const opcionComoRecetaAhora = dondeEstaLaDelCuadro ? (estructura[dondeEstaLaDelCuadro.i]?.meals[dondeEstaLaDelCuadro.j]?.options[dondeEstaLaDelCuadro.k] ?? null) : null;
  const alGuardarLaRecetaNueva = (r: Receta, agregar: boolean, imagen: ImagenAlCrear) => {
    setRecetas((x) => ({ ...x, [r.recipeVersionId]: { recipeId: r.recipeId, recipeVersionId: r.recipeVersionId, versionNumber: r.versionNumber, name: r.name, servings: r.servings } }));
    // Crítica del 2026-12-04 («cargo la foto y no aparece»): la receta recién creada no está en la lista propia, que se leyó
    // al abrir el editor. Con su imagen (si se cargó al crearla), la opción la muestra enseguida, y sin ella ofrece cargarla.
    imagenes.actualizar(r);
    if (agregar) return agregarLaRecetaNueva(r, imagen);
    pasarALaFoto(r, COPY_RECETA_NUEVA.soloGuardada(r.name), imagen);
  };
  /** ED-33: suma opciones a la comida `j` del día que se mira, elige la primera nueva y lo dice. */
  const sumarOpciones = (di: number, j: number, opciones: ComidaEnEdicion['options'], texto: string) => {
    // NUP-12: en una comida recién creada, la «Opción 1» sin tocar deja su lugar a lo que se suma (como con una receta).
    const k = opcionesQueSiguen(estructura[di]?.meals[j]?.options ?? []);
    cambiar((x) => {
      const m = x[di]!.meals[j]!;
      m.options.splice(opcionesQueSiguen(m.options));
      return x;
    });
    cambiar((x) => (x[di]!.meals[j]!.options.push(...opciones), x));
    setPestanas((p) => ({ ...p, [`${di}-${j}`]: k }));
    setOtraComida(null);
    setMensaje({ tipo: 'exito', texto });
  };
  /** ED-33: por qué no se puede copiar desde otra comida o usar una habitual en la comida `j` del día `di` (`null`: se puede). */
  const noSePuedeCopiarEn = (di: number, j: number): string | null => {
    const m = estructura[di]?.meals[j];
    if (!m) return null;
    return m.options.length >= MAXIMO_DE_OPCIONES ? COPY_DE_OTRA_COMIDA.tope(MAXIMO_DE_OPCIONES) : origenesDeLaCopia(estructura, di, j).length === 0 ? COPY_DE_OTRA_COMIDA.sinOtras : null;
  };
  const noSePuedeUsarHabitualEn = (di: number, j: number): string | null => {
    const m = estructura[di]?.meals[j];
    if (!m) return null;
    return m.options.length >= MAXIMO_DE_OPCIONES
      ? COPY_DE_OTRA_COMIDA.tope(MAXIMO_DE_OPCIONES)
      : comidasHabituales.lista === null
        ? 'Leyendo tus comidas habituales…'
        : comidasHabituales.falla
          ? COPY_HABITUALES.comidasNoSeLeyeron
          : comidasHabituales.lista.length === 0
            ? COPY_HABITUALES.sinComidas
            : null;
  };
  /**
   * NUP-05: el rango indicado del día tipo `di` (`j` en `null`) o de su comida `j`, y cómo indicarlo desde donde se
   * arma. Lo que todavía no se guardó no tiene identidad: se dice que se indica al guardarse (el autoguardado no tarda).
   */
  const rangoParaIndicar = (di: number, j: number | null) => {
    const d = estructura[di];
    const m = j === null ? undefined : d?.meals[j];
    const mealId = j === null ? null : m?.mealId;
    const nombre = j === null ? (d ? nombreDelDiaTipo(d, di) : '') : m ? nombreDeLaComida(m, j) : '';
    const estado = rangosIndicados.estado;
    const editable = estado.estado === 'listo' && estado.datos.state !== 'ACTIVATED';
    return {
      indicado: rangoIndicadoDe(estado, d?.dayTypeId, mealId),
      alIndicar: sePuedeIndicar(estado, d?.dayTypeId, mealId) ? () => rangosIndicados.abrir({ dayTypeId: d!.dayTypeId!, mealId: mealId ?? null, nombre: j === null ? COPY_RANGOS_INDICADOS.elDia : nombre }) : null,
      porQueNo: editable && (!d?.dayTypeId || mealId === undefined) ? COPY_RANGOS_INDICADOS.guardaPrimero : null,
    };
  };
  const agregarComida = () => {
    const j = dia?.meals.length ?? 0;
    // ED-33: la comida nace con su opción 1 lista, para empezar a sumarle alimentos.
    cambiar((x) => (x[i]!.meals.push({ label: '', prescriptionMode: 'DISH_OPTIONS', options: [{ label: OPCION_INICIAL, items: [] }] }), x));
    dejarAbiertas(new Set([...abiertas, j]));
    // Una comida sin nombre no se puede guardar: nace con el campo abierto.
    setNombreQueSeCambia({ de: 'comida', i, j });
  };
  /** TB-48: mueve el día tipo que se mira, y se lo sigue mirando en su lugar nuevo, con sus comidas abiertas. */
  const moverDia = (hacia: number) => {
    cambiar((x) => mover(x, i, hacia));
    setPestanas({});
    setParaEnfocar(null);
    ir({ dia: pedidoDeLaPosicion(hacia) });
  };
  /** TB-48: la copia del día tipo va justo después, y se la mira con su nombre a la vista para cambiarlo. */
  const duplicarDia = () => {
    cambiar((x) => duplicarEn(x, i, copiaDelDiaTipo(x[i]!, i)));
    setPestanas({});
    elegirDia(i + 1);
    setNombreQueSeCambia({ de: 'dia', i: i + 1 });
  };
  /**
   * Sube o baja una comida (TB-48 suma «Bajar»): lo abierto y la opción elegida acompañan a su comida. Una comida de
   * varias opciones que estaba plegada sigue plegada (NUP-D04): no se le elige ninguna.
   */
  const moverComida = (j: number, hacia: number) => {
    cambiar((x) => (mover(x[i]!.meals, j, hacia), x));
    dejarAbiertas(posicionesTrasMover(abiertas, j, hacia));
    setPestanas((p) => elegidasTrasMover(p, i, j, hacia));
  };
  /** TB-48: la copia de la comida va justo después, abierta y con su nombre a la vista para cambiarlo. */
  const duplicarComida = (j: number) => {
    cambiar((x) => (duplicarEn(x[i]!.meals, j, copiaDeLaComida(x[i]!.meals[j]!, j)), x));
    dejarAbiertas(new Set([...posicionesTrasInsertar(abiertas, j + 1), j + 1]));
    setPestanas((p) => Object.fromEntries(Object.entries(p).map(([clave, k]) => {
      const [d, m] = clave.split('-').map(Number);
      return [d === i && m! > j ? `${d}-${m! + 1}` : clave, k];
    })));
    setNombreQueSeCambia({ de: 'comida', i, j: j + 1 });
  };
  const quitarComida = (j: number) => {
    cambiar((x) => (x[i]!.meals.splice(j, 1), x));
    dejarAbiertas(posicionesTrasQuitar(abiertas, j));
    setPestanas({});
  };
  /**
   * Lleva a donde está un problema: elige su día tipo, abre su comida y su opción, y deja el foco ahí (en el campo del
   * ítem, en el renglón de la comida o en el día tipo). Si lo que falta es un nombre, abre su campo.
   */
  const irAlProblema = (p: ValidationIssue) => {
    const l = lugarDelProblema(p.path);
    if (l.dia === null) return;
    ir({ dia: pedidoDeLaPosicion(l.dia), comidas: l.comida === null ? null : pedidoDeComidasDelEditor(new Set([l.comida])) });
    if (l.comida !== null && l.opcion !== null) setPestanas((x) => ({ ...x, [`${l.dia}-${l.comida}`]: l.opcion! }));
    if (p.code === PROBLEMA_DEL_EDITOR.faltaElNombre) {
      return setNombreQueSeCambia(l.comida === null ? { de: 'dia', i: l.dia } : l.opcion === null ? { de: 'comida', i: l.dia, j: l.comida } : { de: 'opcion', i: l.dia, j: l.comida, k: l.opcion });
    }
    if (l.comida === null) return setParaEnfocar(`dia-tipo-${l.dia}`);
    if (l.opcion === null || l.item === null) return setParaEnfocar(`abrir-comida-${l.dia}-${l.comida}`);
    setParaEnfocar(`item-${l.dia}-${l.comida}-${l.opcion}-${l.item}-${p.path.endsWith('.preparationState') ? 'preparacion' : 'cantidad'}`);
  };

  // ED-31: la opción del cuadro, su comida y su día tipo.
  const comidaDondeSeAgrega = agregando ? estructura[agregando.i]?.meals[agregando.j] : undefined;
  const opcionDondeSeAgrega = agregando ? comidaDondeSeAgrega?.options[agregando.k] : undefined;
  // Las demás opciones de la comida del cuadro, con su total, en el día tipo de esa opción (no en el que se mira).
  const diaDeLaOpcion = agregando ? estructura[agregando.i] : undefined;
  const rangosDelDiaDelCuadro = agregando && diaDeLaOpcion ? rangosDelDia(diaDeLaOpcion, agregando.i, composiciones, nombres, (id, rv) => itemsGuardados(version, id, rv), (rv) => recetas[rv]?.name ?? null) : null;
  const otrasOpcionesDelCuadro = agregando && rangosDelDiaDelCuadro ? (rangosDelDiaDelCuadro.comidas[agregando.j]?.opciones.filter((_, k) => k !== agregando.k) ?? []) : [];
  // NUP-04: las demás comidas del día de la opción, para ubicar el día con la opción como queda en el cuadro.
  const otrasComidasDelCuadro = agregando && rangosDelDiaDelCuadro ? rangosDelDiaDelCuadro.comidas.filter((_, j) => j !== agregando.j).map((c) => c.rango) : [];
  const comidaDeLaReceta = eligiendoReceta ? estructura[eligiendoReceta.i]?.meals[eligiendoReceta.j] : undefined;
  // ── ED-07: lo que dice «Antes de activar» ─────────────────────────────────────────────────────────────────────
  /** Cerrar el cuadro y llevar a una cosa por corregir: a su lugar, con el foco ahí. */
  const irDesdeElCuadro = (p: ValidationIssue) => () => {
    cerrarAntesDeActivar();
    irAlProblema(p);
  };
  const conSuLugar = (p: ValidationIssue, texto: string) => ({ texto: `${ubicacionDelProblema(p.path, estructura)}: ${texto}`, ir: lugarDelProblema(p.path).dia === null ? null : irDesdeElCuadro(p) });
  // Lo que impide activar: lo que el editor ve solo (al instante) y lo que dijo la API de lo guardado.
  const impidenActivar = [
    ...loQueNoDejaGuardarElPlan(estructura).map((p) => conSuLugar(p, PROBLEMA[p.code] ?? 'revisá este elemento')),
    ...(revision?.estado === 'lista' ? revision.problemas.map((p) => conSuLugar(p, PROBLEMA[p.code] ?? 'revisá este elemento')) : []),
  ];
  // TB-48: lo que queda sin completar no impide nada; se dice aparte, cada cosa con su lugar.
  const sinCompletarAlActivar = confirmar ? loQueQuedaSinCompletarEnNutricion(estructura).map((p) => conSuLugar(p, TEXTO_DE_LO_INCOMPLETO[p.code] ?? 'revisá este elemento')) : [];
  // Lo que va a ver la persona: cada día tipo, con sus comidas.
  const loQueVeLaPersona = confirmar ? estructura.map((d, n) => `${d.label.trim() || `Día tipo ${n + 1}`}: ${d.meals.length === 1 ? '1 comida incluida' : `${d.meals.length} comidas incluidas`}`) : [];

  // ── ED-25 en Nutrición: «Antes de activar», en vivo en el panel; «Ir a corregir» va directo ──────────────────────
  const enElPanel = (p: ValidationIssue, texto: string) => ({ texto: `${ubicacionDelProblema(p.path, estructura)}: ${texto}`, ir: lugarDelProblema(p.path).dia === null ? null : () => irAlProblema(p) });
  const impidenEnVivo = [
    ...loQueNoDejaGuardarElPlan(estructura).map((p) => enElPanel(p, PROBLEMA[p.code] ?? 'revisá este elemento')),
    ...(revision?.estado === 'lista' && !sucio ? revision.problemas.map((p) => enElPanel(p, PROBLEMA[p.code] ?? 'revisá este elemento')) : []),
  ];
  const sinCompletarEnVivo = loQueQuedaSinCompletarEnNutricion(estructura).map((p) => enElPanel(p, TEXTO_DE_LO_INCOMPLETO[p.code] ?? 'revisá este elemento'));
  // ── ED-31 y ED-34: los totales de cada opción y los rangos del día tipo que se mira ─────────────────────────
  const rangos = dia ? rangosDelDia(dia, i, composiciones, nombres, (id, rv) => itemsGuardados(version, id, rv), (rv) => recetas[rv]?.name ?? null) : null;
  const leyendoComposiciones = [...composiciones.values()].filter((c) => c === 'leyendo').length;
  // Pedido del 2026-12-10: «El día va de X a Y kcal según lo que elija», junto a la tira del objetivo; solo con dato.
  const rangoDelDiaJuntoAlObjetivo = rangos && rangos.comidas.length > 0 && rangos.dia.energyKcal.tipo === 'rango' ? rangoDelDiaEnPalabras(rangos.dia.energyKcal) : null;

  // Una plantilla no guarda recetas (DL-119): con una opción de receta, «Guardar como plantilla» dice por qué no.
  const sinPlantilla = estructura.some((d) => tieneRecetas(d.meals)) ? COPY_RECETAS.recetaEnPlantilla : null;

  return (
    // DL-180: las filas de los alimentos leen de acá su grupo (el ícono) y si se retiraron (la marca).
    <ContextoDeLosAlimentos.Provider value={alimentos}>
    <section className="seccion editor-del-plan" aria-labelledby="titulo-borrador">
      {/* DL-180, segundo tramo: la sesión venció mientras se cargaba la imagen de una receta recién creada en el plan. */}
      <AvisoDeLaImagenSinCargar alReintentar={(id) => antesDeSalir(() => router.push(`/pro/recipes?receta=${encodeURIComponent(id)}`))} />
      <div className="editor-del-plan__cabecera">
        {/* DJ-6: la versión en preparación lleva número (el de las activadas más uno) y dice que la persona no la ve. */}
        <h2 id="titulo-borrador">
          {COPY_DE_VERSIONES.versionEnPreparacion(numero)}{' '}
          <span className="etiqueta-de-dato">
            <Icono nombre="borrador" tamano={15} />
            {COPY_DE_VERSIONES.noLaVe(persona)}
          </span>
        </h2>
        <div className="editor-del-plan__acciones">
          {/* DL-195 (GUI-10): «Ver el recorrido», el primero de la barra: un lugar fijo, que no se mueve con el estado. */}
          <BotonVerElRecorrido alTocar={recorrido.abrir} />
          <EstadoDeGuardado
            className="editor-del-plan__estado"
            guardando={guardando}
            sucio={sucio}
            puedeGuardar={puedeGuardar}
            fallo={fallo}
            conflicto={conflicto}
            guardadoA={guardadoA}
            detalle={detalle}
            onReintentar={() => void guardar()}
          />
          {/* ED-03 (DJ-6): «Guardar ahora», fijo y secundario junto al estado: guarda sin esperar la pausa. Apagado (con
              `aria-disabled`, que conserva el foco), dice por qué. */}
          <button
            type="button"
            className="boton boton--secundario"
            data-guardar-ahora
            aria-disabled={sinGuardarAhora ? true : undefined}
            aria-describedby={sinGuardarAhora ? 'motivo-sin-guardar-ahora' : undefined}
            onClick={() => {
              if (!sinGuardarAhora) void guardar();
            }}
          >
            <Icono nombre="guardar" tamano={18} />
            {COPY_GUARDADO.guardarAhora}
          </button>
          {sinGuardarAhora ? (
            <span id="motivo-sin-guardar-ahora" className="visualmente-oculto">
              {sinGuardarAhora}
            </span>
          ) : null}
          {/* TB-48: «Guardar como plantilla», con su texto y a la vista (antes, sola en un menú «⋯» sin texto). Si no se
              puede, está apagado (con `aria-disabled`, que conserva el foco) y dice por qué, al lector y al tocarlo. */}
          <button
            type="button"
            className="boton boton--quieto"
            data-guardar-como-plantilla
            aria-disabled={sinPlantilla ? true : undefined}
            aria-describedby={sinPlantilla ? 'motivo-sin-plantilla' : undefined}
            onClick={() => (sinPlantilla ? setMensaje({ tipo: 'info', texto: sinPlantilla }) : setGuardarPlantilla(true))}
          >
            <Icono nombre="plantillas" tamano={18} />
            {COPY_PLANTILLAS.guardarComoPlantilla}
          </button>
          {sinPlantilla ? (
            <span id="motivo-sin-plantilla" className="visualmente-oculto">
              {sinPlantilla}
            </span>
          ) : null}
          {/* ED-07 (DJ-6): «Revisar y activar…», la única entrada a activar, fija y llena (el único botón lleno de la
              barra). Abre «Antes de activar» siempre, también con algo por corregir o sin guardar, y no cambia de nombre
              ni de lugar mientras se escribe. */}
          <button type="button" className="boton boton--primario" data-revisar-y-activar onClick={abrirAntesDeActivar}>
            <Icono nombre="activar" tamano={18} />
            {COPY_ANTES_DE_ACTIVAR.revisarYActivar}
          </button>
          {/* ED-01: el «⋯» de la versión, con «Descartar la versión en preparación». La vigente nunca lo ofrece. */}
          {/* DL-193 (SAN-02): sin «Seguir con el asistente»: el asistente de Nutrición se retiró. */}
          {ofreceDescartar(version) ? (
            <MenuDeAcciones
              id="mas-de-la-version"
              rotulo={COPY_DESCARTAR_LA_VERSION.menu}
              acciones={[
                {
                  clave: 'descartar',
                  texto: COPY_DESCARTAR_LA_VERSION.accion,
                  alElegir: () => {
                    setFalloDelDescarte(null);
                    setDescartar(true);
                  },
                },
              ]}
            />
          ) : null}
        </div>
      </div>
      <p className="nota editor-del-plan__que-es">
        La persona no ve esta versión, y guardar no la activa{version.predecessorPlanId ? ': la versión activa no cambia hasta que actives esta' : ''}.
      </p>
      {reemplazado ? (
        <Aviso tipo="error" enfocar>
          <p data-borrador-reemplazado>{COPY_GUARDADO.reemplazado}</p>
          <button
            type="button"
            className="boton boton--secundario"
            onClick={() => {
              setSucio(false);
              onDescartado();
            }}
          >
            {COPY_GUARDADO.abrirElActual}
          </button>
        </Aviso>
      ) : null}
      {conflicto ? (
        <Aviso tipo="error" enfocar>
          <p>{COPY_GUARDADO.conflicto}</p>
          <p className="nota">{COPY_GUARDADO.cargarGuardadaAclaracion}</p>
          <button type="button" className="boton boton--secundario" onClick={() => void cargar()}>
            {COPY_GUARDADO.cargarGuardada}
          </button>
        </Aviso>
      ) : null}
      {version.templateOrigin ? <NotaDeOrigenNutricional token={token} origen={version.templateOrigin} /> : null}
      {objetivoVigente && objetivoVigente !== version.objectiveVersionId ? (
        <Aviso tipo="info">
          <p>
            {COPY_VERSION_DEL_OBJETIVO.hayUnoMasNuevo}
            {/* SAN-05 (DL-193): sin esperar otro cambio; el autoguardado lo manda en la primera pausa. */}
            {objetivoPedido ? null : (
              <>
                {' '}
                <button type="button" className="boton boton--discreto" data-usar-el-objetivo-vigente onClick={() => setObjetivoPedido(true)}>
                  {COPY_VERSION_DEL_OBJETIVO.usarlaAhora}
                </button>
              </>
            )}
          </p>
        </Aviso>
      ) : null}

      {mensaje && mensaje.tipo === 'exito' ? (
        <AvisoFlotante onCerrar={() => setMensaje(null)}>
          <p>{mensaje.texto}</p>
        </AvisoFlotante>
      ) : null}
      {mensaje && mensaje.tipo !== 'exito' ? (
        <Aviso tipo={mensaje.tipo} enfocar={(mensaje.tipo !== 'info' || !!mensaje.deRevisar) && !mensaje.sinFoco}>
          <p>{mensaje.texto}</p>
          {problemas && problemas.length > 0 ? (
            <ul className="problemas-del-plan">
              {problemas.map((p, n) => (
                <li key={n}>
                  {/* Cada problema lleva a su lugar: con las comidas plegadas, no hay que ir a buscarlo. */}
                  {lugarDelProblema(p.path).dia === null ? (
                    <>
                      {ubicacionDelProblema(p.path, estructura)} → {PROBLEMA[p.code] ?? 'revisá este elemento'}
                    </>
                  ) : (
                    <button type="button" className="boton boton--discreto boton--con-flecha" data-navega data-problema onClick={() => irAlProblema(p)}>
                      {ubicacionDelProblema(p.path, estructura)} → {PROBLEMA[p.code] ?? 'revisá este elemento'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </Aviso>
      ) : null}

      <div className="editor-de-nutricion__zonas">
      <div className="editor-de-nutricion__principal">
      <div className="editor-del-plan__dia" data-recorrido="dias-tipo">
        {estructura.length > 0 ? (
          <fieldset className="segmentos segmentos--que-bajan" data-dia-tipo="varios">
            <legend>Día tipo</legend>
            <div className="segmentos__fila">
              {estructura.map((d, n) => (
                <label key={d.dayTypeId ?? `nuevo-${n}`} className="segmento">
                  <input type="radio" id={`dia-tipo-${n}`} name={`${propio}-dia`} checked={n === i} onChange={() => elegirDia(n)} />
                  {d.label.trim() || `Día tipo ${n + 1}`}
                  {/* ED-33 (ED-D4): cuántas comidas tiene, sin color y sin bloquear. */}
                  <span className="segmento__nota"> · {d.meals.length === 0 ? 'Sin comidas' : d.meals.length === 1 ? '1 comida incluida' : `${d.meals.length} comidas incluidas`}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="nota">Esta versión todavía no tiene días tipo.</p>
        )}
        <button type="button" className="boton boton--quieto boton--compacto" data-agregar-dia onClick={agregarDia} disabled={estructura.length >= MAXIMO_DE_DIAS_TIPO}>
          <Icono nombre="mas" tamano={18} />
          Agregar<span className="visualmente-oculto"> un día tipo</span>
        </button>
        {estructura.length >= MAXIMO_DE_DIAS_TIPO ? <span className="nota">Un plan lleva hasta {MAXIMO_DE_DIAS_TIPO} días tipo.</span> : null}
        {dia ? (
          <MenuDeAcciones
            rotulo={`más acciones del día tipo ${nombreDelDia}`}
            acciones={[
              { clave: 'nombre', texto: 'Cambiar el nombre', alElegir: () => setNombreQueSeCambia({ de: 'dia', i }) },
              // TB-48: duplicar y mover el día tipo que se mira.
              { clave: 'duplicar', texto: E.duplicarDiaTipo, alElegir: duplicarDia, noSePuede: estructura.length >= MAXIMO_DE_DIAS_TIPO ? E.topeDeDiasTipo(MAXIMO_DE_DIAS_TIPO) : null },
              { clave: 'antes', texto: E.moverAntes, alElegir: () => moverDia(i - 1), noSePuede: i === 0 ? E.yaEsElPrimero : null },
              { clave: 'despues', texto: E.moverDespues, alElegir: () => moverDia(i + 1), noSePuede: i === estructura.length - 1 ? E.yaEsElUltimo : null },
              { clave: 'quitar', texto: 'Quitar este día tipo', alElegir: () => pedirQuitar(alQuitarElDia(dia, i), quitarDia), noSePuede: estructura.length <= 1 ? 'Es el único día tipo de la versión.' : null },
            ]}
          />
        ) : null}
        {objetivo ? (
          <div className="plan__objetivo" data-objetivo="listo">
            <p className="plan__objetivo-titulo">
              <Icono nombre="objetivo" tamano={18} />
              {COPY_DEL_PLAN.objetivoDelDia}
            </p>
            <p className="nota plan__objetivo-uno-solo" data-objetivo-de-todo-el-plan>
              {COPY_DEL_PLAN.objetivoDeTodoElPlan(estructura.length)}
            </p>
            {/* Los macros ya llegaron con el objetivo: acá no hay una lectura que reintentar. */}
            <TiraDelObjetivo calorias={objetivo.estimatedEnergyRequirement.value} macros={{ estado: 'listos', valor: objetivo.macronutrientDistribution }} onReintentar={() => undefined} />
            {/* NUP-07: las kcal que suman sus gramos, a la vista, y si no coinciden con las indicadas. Un objetivo viejo con
                macros en proporción de las kcal lo dice: no hay gramos que sumar (SAN-04; antes, solo en el asistente). */}
            <KcalDelObjetivo kcal={objetivo.estimatedEnergyRequirement.value} gramos={gramosDelObjetivo(objetivo)} enProporcion={macrosEnProporcion(objetivo)} compacto />
            {/* EDC-12 y SAN-04 (DL-193): el objetivo con su versión y su fecha, como lo decía el paso 2 del asistente. */}
            <p className="nota" data-version-del-objetivo>
              {COPY_VERSION_DEL_OBJETIVO.versionYFecha(numeroDelObjetivo, fechaDelDia(objetivo.effectiveFrom))}
            </p>
            {/* Pedido del 2026-12-10: lo que suma el día tipo que se mira, junto al objetivo y no solo en el panel lateral. */}
            {rangoDelDiaJuntoAlObjetivo ? (
              <p className="plan__rango-del-dia" data-rango-del-dia-junto-al-objetivo>
                <Icono nombre="calendario" tamano={15} />
                <span>
                  <strong>{nombreDelDia}:</strong> {rangoDelDiaJuntoAlObjetivo}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {dia ? (
        <div className="comidas-del-plan comidas-del-editor" data-dia={i + 1}>
          {/* RP-19 (DL-188, pedido del 22/11): la suma de los rangos indicados frente al objetivo (NUP-06) ya no va acá,
              arriba de las comidas: aparecía de golpe al proponer los rangos y corría toda la pantalla. Su chequeo es una
              línea del «Reparto por comida», con el detalle detrás de un «?». */}
          {cambiandoElNombreDelDia || dia.label.trim() === '' ? (
            <CampoDeNombre
              id={`dia-${i}`}
              etiqueta="Nombre del día tipo"
              valor={dia.label}
              maximo={80}
              enfocar={cambiandoElNombreDelDia}
              despues={`dia-tipo-${i}`}
              alEmpezar={() => setNombreQueSeCambia({ de: 'dia', i })}
              alCambiar={(v) => cambiar((x) => ((x[i]!.label = v), x))}
              alTerminar={() => setNombreQueSeCambia(null)}
            />
          ) : null}
          {dia.meals.length === 0 ? <p className="nota">Este día tipo todavía no tiene comidas.</p> : null}
          {dia.meals.map((m, j) => (
            <ComidaDelEditor
              key={m.mealId ?? `nueva-${j}`}
              id={`${i}-${j}`}
              posicion={j}
              comida={m}
              abierta={abiertas.has(j)}
              problemas={problemasDeLaComida(rutasConProblemas, i, j)}
              esLaPrimera={j === 0}
              esLaUltima={j === dia.meals.length - 1}
              opcionElegida={pestana(j)}
              nombreEnEdicion={
                nombreQueSeCambia?.de === 'comida' && nombreQueSeCambia.i === i && nombreQueSeCambia.j === j
                  ? { de: 'comida' }
                  : nombreQueSeCambia?.de === 'opcion' && nombreQueSeCambia.i === i && nombreQueSeCambia.j === j
                    ? { de: 'opcion', opcion: nombreQueSeCambia.k }
                    : null
              }
              nombres={nombres}
              recetas={recetas}
              imagenDeLaOpcion={imagenDeLaOpcion}
              alGuardarComoReceta={(k, origen) => {
                const o = m.options[k];
                if (o) setComoReceta({ i, j, k, optionId: o.optionId ?? null, label: o.label, origen });
              }}
              composiciones={composiciones}
              origenes={origenes}
              rangoDeOpciones={rangos?.comidas[j]?.rango ?? null}
              rango={{ ...rangoParaIndicar(i, j), leyendo: rangosIndicados.estado.estado === 'leyendo' && !!m.mealId }}
              versionNueva={(k) => {
                const o = m.options[k];
                const v = o ? versionNuevaDe(o) : null;
                return v ? { numero: v.vigente.versionNumber, cambios: v.cambios, conLaPorcionDeAhora: v.conLaPorcionDeAhora, nutrientes: v.nutrientes, conLaEstimacion: v.conLaEstimacion, adaptada: v.adaptada } : null;
              }}
              adaptada={(k) => {
                const o = m.options[k];
                return o ? adaptadaEnPantalla(o, opcionGuardada(version, o.optionId)) : false;
              }}
              alVolverALaReceta={(k) => {
                const o = m.options[k];
                const receta = o?.recipeVersionId ? recetas[o.recipeVersionId] : undefined;
                cambiar((x) => {
                  const op = x[i]?.meals[j]?.options[k];
                  if (op?.recipeVersionId && op.recipeVersionId === o?.recipeVersionId) x[i]!.meals[j]!.options[k] = opcionDeVueltaALaReceta(op);
                  return x;
                });
                if (receta) setMensaje({ tipo: 'exito', texto: COPY_RECETA_EN_EL_PLAN.vuelta(receta.name) });
              }}
              alUsarLaVersionNueva={(k) => {
                const o = m.options[k];
                const v = o ? versionNuevaDe(o) : null;
                if (!v) return;
                setRecetas((x) => ({ ...x, [v.vigente.recipeVersionId]: { recipeId: v.vigente.recipeId, recipeVersionId: v.vigente.recipeVersionId, versionNumber: v.vigente.versionNumber, name: v.vigente.name, servings: v.vigente.servings } }));
                cambiar((x) => {
                  const op = x[i]?.meals[j]?.options[k];
                  if (op?.recipeVersionId === v.citada.recipeVersionId) x[i]!.meals[j]!.options[k] = opcionConLaVersionNueva(op, v.citada, v.vigente);
                  return x;
                });
                setMensaje({ tipo: 'exito', texto: COPY_VERSION_NUEVA.usada(v.vigente.name, v.vigente.versionNumber) });
              }}
              alAlternar={() => {
                const s = new Set(abiertas);
                if (!s.delete(j)) s.add(j);
                dejarAbiertas(s);
              }}
              alElegirOpcion={(k) => elegirPestana(j, k)}
              alEditarNombre={(que) => setNombreQueSeCambia(que === null ? null : que.de === 'comida' ? { de: 'comida', i, j } : { de: 'opcion', i, j, k: que.opcion })}
              alCambiar={(f) => cambiar((x) => (f(x[i]!.meals[j]!), x))}
              alSubir={() => moverComida(j, j - 1)}
              alBajar={() => moverComida(j, j + 1)}
              alDuplicar={() => duplicarComida(j)}
              alDuplicarOpcion={(k) => {
                cambiar((x) => (duplicarEn(x[i]!.meals[j]!.options, k, copiaDeLaOpcion(x[i]!.meals[j]!.options[k]!, k)), x));
                elegirPestana(j, k + 1);
                setNombreQueSeCambia({ de: 'opcion', i, j, k: k + 1 });
              }}
              alQuitar={() => pedirQuitar(alQuitarLaComida(m, j), () => quitarComida(j))}
              alQuitarOpcion={(k) =>
                pedirQuitar(alQuitarLaOpcion(m.options[k]!, k), () => {
                  cambiar((x) => (x[i]!.meals[j]!.options.splice(k, 1), x));
                  elegirPestana(j, Math.max(0, k - 1));
                })
              }
              totalDeLaOpcion={(k) => rangos?.comidas[j]?.opciones[k]?.total ?? null}
              enLasBarras={enLasBarrasDeLaComida(barras.elegidas, dia, m)}
              sePuedeMostrarEnLasBarras={(k) => sePuedeMostrarEnLasBarras(dia, m, m.options[k] ?? {})}
              alAlternarEnLasBarras={(k) => {
                const o = m.options[k];
                if (o?.optionId && dia.dayTypeId && m.mealId) barras.alternar(claveEnLasBarras(dia.dayTypeId, m.mealId, o.optionId));
              }}
              alGuardarComoHabitual={() => setGuardarHabitual({ i, j })}
              noSePuedeCopiar={noSePuedeCopiarEn(i, j)}
              noSePuedeUsarHabitual={noSePuedeUsarHabitualEn(i, j)}
              alCopiarDesdeOtra={() => setOtraComida({ que: 'copiar', i, j })}
              alUsarHabitual={() => setOtraComida({ que: 'habitual', i, j })}
              alAgregarItem={(k) => setAgregando({ i, j, k })}
              alAgregarReceta={() => setEligiendoReceta({ i, j })}
            />
          ))}
          <div className="editor-del-plan__al-pie">
            {/* Una sola entrada para sumar una comida, como «Agregar ▾» en Entrenamiento: vacía o una habitual. Sin
                habituales guardadas, la opción queda apagada y dice cómo se guardan. Si no se pudieron leer, apagada con
                ese motivo, y una acción más para volver a leerlas (no es «todavía no guardaste ninguna»). */}
            <MenuDeAcciones
              id="agregar-comida"
              rotulo="agregar una comida"
              texto="Agregar comida"
              icono="mas"
              conFlecha
              alineado="izquierda"
              acciones={[
                { clave: 'nueva', texto: 'Una comida vacía', alElegir: agregarComida },
                {
                  clave: 'habitual',
                  texto: 'Una comida habitual',
                  alElegir: () => setInsertandoComida(true),
                  noSePuede:
                    comidasHabituales.lista === null
                      ? 'Leyendo tus comidas habituales…'
                      : comidasHabituales.falla
                        ? COPY_HABITUALES.comidasNoSeLeyeron
                        : comidasHabituales.lista.length === 0
                          ? COPY_HABITUALES.sinComidas
                          : null,
                },
                ...(comidasHabituales.falla ? [{ clave: 'releer', texto: COPY_HABITUALES.volverALeerComidas, alElegir: () => void comidasHabituales.recargar() }] : []),
              ]}
            />
            {insertandoComida ? (
              <div
                className="comida-habitual-a-pedido"
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') return;
                  e.stopPropagation();
                  setInsertandoComida(false);
                  document.getElementById('agregar-comida')?.focus();
                }}
              >
                <InsertarComidaHabitual
                  comidas={comidasHabituales.lista}
                  onInsertar={(comida, nombresNuevos) => {
                    const j = dia?.meals.length ?? 0;
                    setNombres((n) => ({ ...n, ...nombresNuevos }));
                    cambiar((x) => (x[i]!.meals.push(comida), x));
                    dejarAbiertas(new Set([...abiertas, j]));
                    setInsertandoComida(false);
                    // DL-113: el resultado de una acción, donde se está mirando; el foco vuelve a «Agregar comida».
                    setMensaje({ tipo: 'exito', texto: COPY_HABITUALES.insertadaComida });
                    document.getElementById('agregar-comida')?.focus();
                  }}
                />
                <button
                  type="button"
                  className="boton boton--discreto"
                  onClick={() => {
                    setInsertandoComida(false);
                    document.getElementById('agregar-comida')?.focus();
                  }}
                >
                  {COPY_HABITUALES.cancelar}
                </button>
              </div>
            ) : null}
          </div>
          {/* RP-06 (DL-188): el reparto por comida del día tipo que se mira, a la vista (antes, un cuadro aparte para todos
              los días). Propone los rangos de cada comida; solo llena los vacíos, o pide confirmar antes de reemplazar.
              Revisión del PR: va después de las comidas. Arriba, cuando llegaba el cálculo del objetivo (API-OBC-03) crecía
              unos 450 px y corría las comidas y «Agregar comida» bajo el puntero (un clic caía en la tabla del reparto; en
              la CI, dos recorridos fallaron por eso), y las dejaba debajo del pliegue. */}
          <RepartoPorComida key={dia.dayTypeId ?? `nuevo-${i}`} token={token} planId={planId} objetivo={objetivo} dia={diaParaLaPropuesta(dia, i)} comidasSinGuardar={dia.meals.filter((m) => !m.mealId).length} rangos={rangosIndicados} />
        </div>
      ) : null}
      </div>
      <PanelDeNutricion
        pestana={pestanaDelPanel}
        alElegir={setPestanaDelPanel}
        patrones={<PatronesDelPlan token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area="NUTRICION" planId={version?.nutritionPlanId ?? null} />}
        impiden={impidenEnVivo}
        sinCompletar={sinCompletarEnVivo}
        persona={persona}
        rangos={
          rangos ? (
            <>
              {/* RP-21 (DL-188): el día arriba, con sus íconos y su tramo frente al rango del día; después cada comida con lo
                  que aportan sus opciones y su franja compacta; lo que no suma, una vez y en chico. Sale del borrador en
                  pantalla: se mueve con cada tecla. */}
              <RangosYTotales
                rangos={rangos}
                nombreDelDia={nombreDelDia}
                rangoDelDia={dia ? rangoIndicadoDe(rangosIndicados.estado, dia.dayTypeId, null) : null}
                comidas={(dia?.meals ?? []).map((m) => ({ rango: rangoIndicadoDe(rangosIndicados.estado, dia?.dayTypeId, m.mealId), claves: m.options.map((o, k) => o.optionId ?? `nueva-${k}`), enLasBarras: dia ? enLasBarrasDeLaComida(barras.elegidas, dia, m) : new Set<string>() }))}
                leyendo={leyendoComposiciones}
                conRecetas={tieneRecetas(dia?.meals ?? [])}
              />
              <RangosIndicados rangos={rangosIndicados} dias={[paraLosRangos(dia!, i)]} />
              {/* RP-06 (DL-188): la propuesta de rangos desde el objetivo ya no es un cuadro de este panel: es el «Reparto por
                  comida», a la vista en el día tipo. */}
            </>
          ) : (
            <p className="nota">{COPY_RANGOS.sinDiaTipo}</p>
          )
        }
      />
      </div>

      {/* DL-195: el recorrido guiado del editor, sobre todo lo demás (va en un portal). */}
      <RecorridoGuiado definicion={RECORRIDO_DEL_EDITOR_DE_NUTRICION} abierto={recorrido.abierto} alCerrar={recorrido.cerrar} />

      {/* NUP-05: el cuadro del rango indicado, uno solo: lo abren la lista del panel y cada comida. */}
      <CuadroDelRangoIndicado token={token} planId={planId} rangos={rangosIndicados} />

      {/* ED-33: lo que se quita con contenido se confirma, con lo que se va; «Cancelar» tiene el foco y no toca nada. */}
      <CuadroEnfocado
        abierto={porQuitar !== null}
        forma="dialogo"
        titulo={COPY_QUITAR.titulo}
        focoEnCancelar
        principal={{
          texto: COPY_QUITAR.quitar,
          alTocar: () => {
            porQuitar?.hacer();
            setPorQuitar(null);
          },
        }}
        onCerrar={() => setPorQuitar(null)}
      >
        <p data-lo-que-se-va>{porQuitar?.texto}</p>
        <p className="nota">{COPY_QUITAR.queSeVa}</p>
      </CuadroEnfocado>

      <DialogoGuardarPlantillaNutricional
        token={token}
        abierto={guardarPlantilla}
        estructura={{ dayTypes: estructura }}
        origen={null}
        onCerrar={() => setGuardarPlantilla(false)}
        onGuardada={() => {
          setGuardarPlantilla(false);
          setMensaje({ tipo: 'exito', texto: COPY_PLANTILLAS.guardada });
        }}
      />
      <DialogoGuardarComidaHabitual
        token={token}
        abierto={guardarHabitual !== null}
        comida={guardarHabitual ? (estructura[guardarHabitual.i]?.meals[guardarHabitual.j] ?? null) : null}
        existentes={comidasHabituales.lista ?? []}
        onCerrar={() => setGuardarHabitual(null)}
        onGuardada={() => {
          setGuardarHabitual(null);
          setMensaje({ tipo: 'exito', texto: COPY_HABITUALES.guardadaComida });
          void comidasHabituales.recargar();
        }}
      />

      {/* ED-33: los dos cuadros del «⋯» de la comida. Cambian el borrador; el autoguardado lo lleva. */}
      <CuadroCopiarDesdeOtraComida
        abierto={otraComida?.que === 'copiar'}
        comida={otraComida ? nombreDeLaComida(estructura[otraComida.i]?.meals[otraComida.j] ?? { label: '' }, otraComida.j) : ''}
        numeroDeLaNueva={opcionesQueSiguen((otraComida ? estructura[otraComida.i]?.meals[otraComida.j]?.options : undefined) ?? []) + 1}
        origenes={otraComida?.que === 'copiar' ? origenesDeLaCopia(estructura, otraComida.i, otraComida.j) : []}
        alCopiar={(o) => {
          const fuente = estructura[o.i]?.meals[o.j]?.options[o.k];
          if (!otraComida || !fuente) return;
          const comida = nombreDeLaComida(estructura[otraComida.i]?.meals[otraComida.j] ?? { label: '' }, otraComida.j);
          sumarOpciones(otraComida.i, otraComida.j, [copiaDesdeOtraComida(fuente, o.k)], COPY_DE_OTRA_COMIDA.copiada(o.opcion, comida));
        }}
        onCerrar={() => setOtraComida(null)}
      />
      <CuadroUsarComidaHabitual
        abierto={otraComida?.que === 'habitual'}
        comida={otraComida ? nombreDeLaComida(estructura[otraComida.i]?.meals[otraComida.j] ?? { label: '' }, otraComida.j) : ''}
        habituales={comidasHabituales.lista ?? []}
        alUsar={(h) => {
          const m = otraComida ? estructura[otraComida.i]?.meals[otraComida.j] : undefined;
          if (!otraComida || !m) return;
          const comida = nombreDeLaComida(m, otraComida.j);
          // Los lugares libres no cuentan la «Opción 1» sin tocar, que deja su lugar (NUP-12).
          const { opciones, quedanAfuera } = opcionesDeLaHabitual(h, MAXIMO_DE_OPCIONES - opcionesQueSiguen(m.options));
          setNombres((n) => ({ ...n, ...Object.fromEntries(Object.entries(h.items).map(([id, it]) => [id, it.name])) }));
          sumarOpciones(otraComida.i, otraComida.j, opciones, `${COPY_DE_OTRA_COMIDA.usada(h.name, comida, opciones.length)}${quedanAfuera > 0 ? ` ${COPY_DE_OTRA_COMIDA.quedanAfuera(quedanAfuera)}` : ''}`);
        }}
        onCerrar={() => setOtraComida(null)}
      />

      <CuadroDeLaOpcion
        abierto={agregando !== null && opcionDondeSeAgrega !== undefined}
        titulo={agregando && comidaDondeSeAgrega ? tituloDelCuadro(nombreDeLaComida(comidaDondeSeAgrega, agregando.j), agregando.k) : ''}
        subtitulo={agregando && comidaDondeSeAgrega ? subtituloDelCuadro(nombreDelDiaTipo(estructura[agregando.i]!, agregando.i), comidaDondeSeAgrega.options.length) : ''}
        opcion={opcionDondeSeAgrega ?? null}
        comida={agregando && comidaDondeSeAgrega ? nombreDeLaComida(comidaDondeSeAgrega, agregando.j) : ''}
        otrasOpciones={otrasOpcionesDelCuadro}
        nombres={nombres}
        composiciones={composiciones}
        origenes={origenes}
        rangoIndicadoDeLaComida={agregando && diaDeLaOpcion ? rangoIndicadoDe(rangosIndicados.estado, diaDeLaOpcion.dayTypeId, comidaDondeSeAgrega?.mealId) : null}
        rangoIndicadoDelDia={agregando && diaDeLaOpcion ? rangoIndicadoDe(rangosIndicados.estado, diaDeLaOpcion.dayTypeId, null) : null}
        otrasComidasDelDia={otrasComidasDelCuadro}
        objetivo={objetivo}
        habituales={alimentosHabituales}
        alGuardar={(copia, nuevos) => {
          if (!agregando) return;
          const { i: di, j, k } = agregando;
          setNombres((n) => ({ ...n, ...nuevos.nombres }));
          setOrigenes((m) => new Map([...m, ...nuevos.origenes]));
          setAlimentos((m) => new Map([...m, ...nuevos.alimentos]));
          // El buscador ya trajo su composición: los totales de la estación siguen al instante.
          setComposiciones((m) => new Map([...m, ...nuevos.composiciones]));
          // Sobre la estructura de ahora: si un guardado le dio identidad a la opción con el cuadro abierto, la conserva.
          cambiar((x) => {
            const m = x[di]?.meals[j];
            if (m && m.options[k]) m.options[k] = opcionAlGuardar(m.options[k], copia);
            return x;
          });
          setAgregando(null);
        }}
        onCerrar={() => setAgregando(null)}
      />

      {/* Las recetas, en el mismo cajón que los alimentos: no hay un diálogo encima de otro. */}
      <Cajon abierto={eligiendoReceta !== null} titulo={COPY_RECETAS.agregarComoOpcion} sobretitulo={comidaDeLaReceta ? comidaDeLaReceta.label.trim() || `Comida ${(eligiendoReceta?.j ?? 0) + 1}` : null} onCerrar={() => setEligiendoReceta(null)}>
        <ElegirReceta
          comida={comidaDeLaReceta && eligiendoReceta ? nombreDeLaComida(comidaDeLaReceta, eligiendoReceta.j) : ''}
          rango={eligiendoReceta && comidaDeLaReceta ? rangoIndicadoDe(rangosIndicados.estado, estructura[eligiendoReceta.i]?.dayTypeId, comidaDeLaReceta.mealId) : null}
          alCrearNueva={() => {
            if (!eligiendoReceta) return;
            const { i: di, j } = eligiendoReceta;
            const m = estructura[di]?.meals[j];
            if (!m) return;
            // El cajón se cierra y se abre el cuadro de la receta: nunca uno encima del otro (§2.3).
            setEligiendoReceta(null);
            setRecetaNueva({ i: di, j, mealId: m.mealId ?? null, label: m.label, nombre: nombreDeLaComida(m, j) });
          }}
          onElegir={(receta) => {
            if (!eligiendoReceta) return;
            const { i: di, j } = eligiendoReceta;
            const opciones = estructura[di]?.meals[j]?.options;
            if (!opciones) return;
            // ED-33: la opción inicial sin tocar de una comida nueva se reemplaza; si no, la receta va al final.
            const { k: nueva } = opcionesConLaReceta(opciones, receta);
            setRecetas((x) => ({
              ...x,
              [receta.recipeVersionId]: { recipeId: receta.recipeId, recipeVersionId: receta.recipeVersionId, versionNumber: receta.versionNumber, name: receta.name, servings: receta.servings },
            }));
            // La foto, enseguida: la receta elegida (propia o del Recetario de BE) ya trae su imagen con las rutas firmadas.
            imagenes.actualizar(receta);
            cambiar((x) => ((x[di]!.meals[j]!.options = opcionesConLaReceta(x[di]!.meals[j]!.options, receta).opciones), x));
            setPestanas((p) => ({ ...p, [`${di}-${j}`]: nueva }));
            setEligiendoReceta(null);
          }}
        />
      </Cajon>

      {/* ED-32: la receta nueva, en un cuadro grande, sin salir del plan; dos salidas y, si el agregado no se pudo, el
          reintento con la misma versión. */}
      <CuadroEnfocado
        abierto={recetaNueva !== null}
        forma="dialogo"
        ancho
        titulo={COPY_RECETA_NUEVA.titulo(recetaNueva?.nombre ?? '')}
        sobretitulo={persona}
        conCambios={recetaSucia && !recuperar && !fotoDeLaReceta}
        principal={fotoDeLaReceta ? { texto: COPY_FOTO_DE_LA_RECETA.listo, alTocar: cerrarLaRecetaNueva } : null}
        onCerrar={cerrarLaRecetaNueva}
      >
        {fotoDeLaReceta ? (
          <div data-foto-de-la-receta>
            <Aviso tipo="exito">
              <p>{fotoDeLaReceta.texto}</p>
            </Aviso>
            <h3>{COPY_FOTO_DE_LA_RECETA.titulo}</h3>
            <p className="nota">{COPY_FOTO_DE_LA_RECETA.queEs}</p>
            {fotoDeLaReceta.aviso ? (
              <Aviso tipo="exito">
                <p>{fotoDeLaReceta.aviso}</p>
              </Aviso>
            ) : null}
            <ImagenDeReceta
              token={token}
              receta={fotoDeLaReceta.receta}
              sesionPerdida={sesionPerdida}
              pendiente={fotoDeLaReceta.pendiente}
              onCambio={(r, aviso) => {
                setFotoDeLaReceta((f) => (f ? { ...f, receta: { ...f.receta, ...r }, aviso } : f));
                // La foto cargada en este paso, también en la opción del plan, sin volver a abrir el editor.
                imagenes.actualizar(r);
              }}
            />
          </div>
        ) : recuperar && recetaNueva ? (
          <div data-recuperar-la-receta>
            <Aviso tipo="error" enfocar>
              <p>{COPY_RECETA_NUEVA.quedoGuardada(recuperar.receta.name, recuperar.receta.versionNumber)}</p>
              <p>{COPY_RECETA_NUEVA.noSeAgrego(recetaNueva.nombre, recuperar.motivo)}</p>
              {recuperar.imagen.tipo === 'pendiente' ? <p>{COPY_RECETA_NUEVA.imagenSinCargar}</p> : null}
            </Aviso>
            <div className="acciones">
              <button type="button" className="boton boton--primario" onClick={() => agregarLaRecetaNueva(recuperar.receta, recuperar.imagen)}>
                {COPY_RECETA_NUEVA.agregarla(recetaNueva.nombre)}
              </button>
              <button type="button" className="boton boton--secundario" onClick={cerrarLaRecetaNueva}>
                {COPY_RECETA_NUEVA.cerrar}
              </button>
            </div>
          </div>
        ) : recetaNueva ? (
          <EditorDeReceta
            token={token}
            sesionPerdida={sesionPerdida}
            recetaId={null}
            enElPlan={{ destino: recetaNueva.nombre }}
            alCambiarLoEscrito={setRecetaSucia}
            onGuardada={(r, _aviso, agregar, imagen) => alGuardarLaRecetaNueva(r, agregar, imagen)}
            onVolver={cerrarLaRecetaNueva}
          />
        ) : null}
      </CuadroEnfocado>

      {/* RP-25: «Guardar como receta», con la foto en el mismo cuadro. */}
      <GuardarComoReceta
        token={token}
        sesionPerdida={sesionPerdida}
        pedido={comoReceta}
        opcion={opcionComoRecetaAhora}
        nombres={nombres}
        persona={persona}
        onGuardada={alGuardarLaOpcionComoReceta}
        onImagen={imagenes.actualizar}
        onCerrar={(hecho) => {
          const donde = comoReceta ? dondeEstaLaOpcion(estructuraDeAhora.current, comoReceta) : null;
          setComoReceta(null);
          if (hecho) setMensaje({ tipo: 'exito', texto: hecho });
          // El foco, a la cabecera de la opción si el acceso que abrió el cuadro ya no está (`focoTrasLaReceta`).
          focoTrasLaReceta.current = donde && donde.i === i ? `.comida-del-editor[data-comida="${donde.j + 1}"] [data-opcion-plegable="${donde.k + 1}"] .opcion-plegable__boton` : null;
        }}
      />

      <AntesDeActivar
        abierto={confirmar}
        area="Nutrición"
        persona={persona}
        numero={numero}
        vigente={vigente?.numero ?? null}
        primera={!version.predecessorPlanId}
        impiden={impidenActivar}
        sinCompletar={sinCompletarAlActivar}
        revisando={revision?.estado === 'revisando'}
        sinRevisar={revision?.estado === 'fallo'}
        onVolverARevisar={() => void revisar(version)}
        sinGuardar={sucio}
        conflicto={conflicto}
        cambios={confirmar && (vigente?.plan || !version.predecessorPlanId) ? compararNutricion(vigente?.plan ? aEntrada(vigente.plan) : [], estructura) : null}
        loQueVe={loQueVeLaPersona}
        eligioCuando={fechaQueResulta(cuando, hoyEn()) !== undefined}
        activando={activando}
        error={falloDeActivacion}
        onActivar={() => void activar()}
        onVolver={cerrarAntesDeActivar}
        cuando={
          <CuandoLaRevisas
            id="proxima-revision"
            hoy={hoyEn()}
            momento="ACTIVAR"
            conSinFecha
            primerPlan={!vigente}
            eleccion={cuando}
            alElegir={(e) => {
              setCuando(e);
              setProximaRevision(fechaQueResulta(e, hoyEn()) ?? '');
            }}
            aviso={loQueFalta(cuando, hoyEn())}
          />
        }
      />

      <CuadroDelDescarte
        abierto={descartar}
        persona={persona}
        numero={numero}
        vigente={vigente ? { numero: vigente.numero, desde: diaEnUnaFrase(vigente.desde) } : null}
        sinGuardar={sucio}
        enviando={descartando}
        error={falloDelDescarte}
        onCancelar={() => {
          // La clave no se descarta: si el último intento quedó incierto, el próximo la reusa (`registrar` la libera
          // después de una respuesta definitiva).
          setDescartar(false);
          setFalloDelDescarte(null);
        }}
        onDescartar={() => void descartarLaVersion()}
      />
    </section>
    </ContextoDeLosAlimentos.Provider>
  );
}

/**
 * ED-25 y ED-34 en Nutrición · El panel al costado, con tres pestañas: «Rangos y totales», «Antes de activar», en vivo, y
 * «Patrones» (WP-GRAFICOS rama E, GR-T12).
 * Las pestañas se recorren con las flechas, Inicio y Fin (el patrón de pestañas de ARIA).
 */
function PanelDeNutricion({
  pestana,
  alElegir,
  impiden,
  sinCompletar,
  persona,
  rangos,
  patrones,
}: {
  pestana: 'antes' | 'rangos' | 'patrones';
  alElegir: (p: 'antes' | 'rangos' | 'patrones') => void;
  impiden: readonly ParaCorregir[];
  sinCompletar: readonly ParaCorregir[];
  persona: string | null;
  rangos: ReactNode;
  /** WP-GRAFICOS rama E: los gráficos de la persona con el enfoque de este plan; se monta solo con la pestaña elegida. */
  patrones: ReactNode;
}) {
  const lista = (cosas: readonly ParaCorregir[]) => (
    <ul className="estacion__lista-del-panel">
      {cosas.map((x, n) => (
        <li key={n}>
          {x.texto}{' '}
          {x.ir ? (
            <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={x.ir}>
              {CE.irACorregir}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
  const pestanas = [
    ['rangos', COPY_RANGOS.pestana],
    ['antes', CE.pestanaAntes],
    ['patrones', CE.pestanaPatrones],
  ] as const;
  const orden = pestanas.map(([clave]) => clave);
  return (
    <aside className="panel-de-nutricion" aria-label={CE.panel} data-panel-de-nutricion data-recorrido="panel-de-nutricion">
      <div
        className="estacion__pestanas"
        role="tablist"
        aria-label={CE.panel}
        onKeyDown={(e) => {
          const n = Math.max(0, orden.indexOf(pestana));
          const destino =
            e.key === 'ArrowRight' ? orden[(n + 1) % orden.length] : e.key === 'ArrowLeft' ? orden[(n + orden.length - 1) % orden.length] : e.key === 'Home' ? orden[0] : e.key === 'End' ? orden[orden.length - 1] : null;
          if (!destino) return;
          e.preventDefault();
          alElegir(destino);
          document.getElementById(`pestana-nut-${destino}`)?.focus();
        }}
      >
        {pestanas.map(([clave, texto]) => (
          <button key={clave} type="button" role="tab" id={`pestana-nut-${clave}`} aria-selected={pestana === clave} aria-controls={`panel-nut-${clave}`} tabIndex={pestana === clave ? 0 : -1} onClick={() => alElegir(clave)}>
            {texto}
            {clave === 'antes' && impiden.length > 0 ? <span className="estacion__cuenta"> {impiden.length}</span> : null}
          </button>
        ))}
      </div>
      {pestana === 'antes' ? (
        <div role="tabpanel" id="panel-nut-antes" aria-labelledby="pestana-nut-antes" data-panel-en-vivo>
          <h3>
            <Icono nombre="aviso" tamano={15} />
            {CE.impide}
          </h3>
          {impiden.length === 0 ? <p className="nota">{CE.nadaImpide}</p> : lista(impiden)}
          <h3>
            {CE.quedaSinCompletar} <span className="nota">· {CE.noImpide}</span>
          </h3>
          {sinCompletar.length === 0 ? <p className="nota">{CE.nadaSinCompletar}</p> : lista(sinCompletar)}
          <p className="nota">{CE.enVivo(persona)}</p>
        </div>
      ) : pestana === 'patrones' ? (
        <div role="tabpanel" id="panel-nut-patrones" aria-labelledby="pestana-nut-patrones" data-panel-patrones>
          {patrones}
        </div>
      ) : (
        <div role="tabpanel" id="panel-nut-rangos" aria-labelledby="pestana-nut-rangos" data-rangos>
          {rangos}
        </div>
      )}
    </aside>
  );
}

/** Una cosa por corregir o por completar, con el camino a su lugar. */
type ParaCorregir = { readonly texto: string; readonly ir: (() => void) | null };

/**
 * La lista de recetas propias, para sumar una como opción de una comida (DL-119). Va dentro de un cajón. Desde TB-48,
 * con un buscador: lee todas las propias de a 50 al abrir el cajón y las filtra por su nombre mientras se escribe
 * (`recetas-para-elegir.ts`). API-REC-02 no busca por texto, así que no le pide nada nuevo.
 *
 * RP-20 (C): cada receta dice, por kcal, P, C y G, dónde queda una porción frente al rango indicado de la comida, y se
 * pueden ver primero las que entran. La porción ya viene calculada en la lista (`calculation.perServing`): no se pide
 * nada por receta.
 *
 * DL-191 (REC-04 y REC-05): cada receta propia muestra su miniatura y deja cargar o cambiar su imagen ahí mismo
 * (`ImagenEnElCajon`), y una segunda pestaña ofrece el Recetario de BE (`RecetarioEnElCajon`): agregarla tal cual o
 * copiarla a Mis recetas. La búsqueda y el orden frente al rango valen para las dos.
 */
function ElegirReceta({ comida, rango, onElegir, alCrearNueva }: { comida: string; rango: RangoIndicado | null; onElegir: (r: Receta) => void; alCrearNueva: () => void }) {
  const { token, sesionPerdida } = useNutricion();
  const [estado, setEstado] = useState<{ tipo: 'cargando' } | { tipo: 'error'; texto: string } | { tipo: 'lista'; recetas: readonly Receta[]; mas: string | null }>({ tipo: 'cargando' });
  const [texto, setTexto] = useState('');
  const [primeroLasQueEntranEnElRango, setPrimeroLasQueEntran] = useState(false);
  const [origen, setOrigen] = useState<'propias' | 'recetario'>('propias');
  // DL-238: los filtros (el tipo de comida, lo que contiene o no, la proteína y las calorías por porción) y el orden por uso,
  // resueltos en la API. El texto se manda con una pausa, para no pedir una lista por letra.
  // El tipo arranca con el de la comida, por su nombre (Desayuno → Desayuno o merienda, Colación → Snack…); se quita con un toque.
  const [filtros, setFiltros] = useState<FiltrosElegidos>(() => filtrosDeLaComida(comida));
  const [textoPedido, setTextoPedido] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setTextoPedido(texto), 300);
    return () => window.clearTimeout(t);
  }, [texto]);
  const parametros = useMemo(() => parametrosDeLosFiltros(filtros, textoPedido, origen === 'recetario' ? 'name' : 'recent'), [filtros, textoPedido, origen]);
  const claveDeLaLista = claveDeLaConsulta(parametros);
  /** La receta propia que cambió (su imagen) o que llegó (una copia del recetario), en la lista de «Tus recetas». */
  const actualizar = (r: Receta) =>
    setEstado((e) => (e.tipo === 'lista' ? { ...e, recetas: e.recetas.some((x) => x.recipeId === r.recipeId) ? e.recetas.map((x) => (x.recipeId === r.recipeId ? r : x)) : [r, ...e.recetas] } : e));
  const frenteDe = (r: Receta) => {
    const frente = recetaFrenteAlRango(r.calculation.perServing, rango, r.name);
    return frente ? (
      <div className="recetas-para-elegir__frente" data-receta-frente-al-rango>
        <p className="nota" aria-hidden="true">
          {COPY_FRANJAS.unaPorcionFrenteAlRangoDe(comida)}
        </p>
        <FranjasDeLaComida franjas={frente} comida={comida} variante="receta" />
      </div>
    ) : null;
  };
  const ordenar = (recetas: readonly Receta[]) => (primeroLasQueEntranEnElRango && rango ? primeroLasQueEntran(recetas, rango) : recetas);

  /** Lee desde el cursor hasta el final, o hasta `PAGINAS_DE_RECETAS` páginas: lo que queda se ofrece con «Ver más». */
  // Solo cuenta la respuesta del último pedido: una lectura vieja (otros filtros) no pisa a la nueva.
  const ultimoPedido = useRef(0);
  const cargar = useCallback(
    async (cursor?: string) => {
      const este = ++ultimoPedido.current;
      const leidas: Receta[] = [];
      let siguiente = cursor;
      for (let pagina = 0; pagina < PAGINAS_DE_RECETAS; pagina++) {
        const r = await api.listarRecetas(token, { limit: String(RECETAS_POR_PAGINA), ...(origen === 'propias' ? parametros : {}), ...(siguiente ? { cursor: siguiente } : {}) });
        if (este !== ultimoPedido.current || sesionPerdida(r)) return;
        if (!r.ok) return setEstado({ tipo: 'error', texto: r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN' ? COPY_RECETAS.soloNutricion : mensajeDeFallo(r) });
        leidas.push(...r.datos.data);
        siguiente = r.datos.page.hasMore ? (r.datos.page.nextCursor ?? undefined) : undefined;
        if (!siguiente) break;
      }
      if (este !== ultimoPedido.current) return;
      setEstado((e) => ({ tipo: 'lista', recetas: cursor && e.tipo === 'lista' ? [...e.recetas, ...leidas] : leidas, mas: siguiente ?? null }));
    },
    // La lista se vuelve a leer cuando cambia lo que se pide (`claveDeLaLista`), no con cada objeto nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, sesionPerdida, origen === 'propias' ? claveDeLaLista : ''],
  );
  useEffect(() => {
    // Con la pestaña del recetario abierta, «Tus recetas» no se lee (se lee al volver).
    if (origen === 'propias') void cargar();
  }, [cargar, origen]);

  // DL-238: la API ya filtró (el texto también): se muestran todas las que llegaron.
  const visibles = estado.tipo === 'lista' ? estado.recetas : [];
  // El orden no es un filtro: «con filtros» es algún filtro o un texto.
  const conFiltros = cuantosFiltros(filtros) > 0 || textoPedido.trim() !== '';
  // RP-20 (C): el orden, si se pide ver primero las que entran en el rango de la comida. Cuántas hay no cambia.
  const enOrden = primeroLasQueEntranEnElRango && rango ? primeroLasQueEntran(visibles, rango) : visibles;
  return (
    <div className="recetas-para-elegir">
      {/* ED-32: crear una receta sin salir del plan; entra como opción de esta comida. */}
      <p>
        <button type="button" className="boton boton--secundario" onClick={alCrearNueva} data-receta-nueva>
          <Icono nombre="mas" tamano={18} />
          {COPY_RECETA_NUEVA.recetaNueva}
        </button>{' '}
        <span className="nota">{COPY_RECETA_NUEVA.queEs}</span>
      </p>
      {/* DL-191: «Tus recetas» o el Recetario de BE. */}
      <div className="selector-de-origen" role="group" aria-label="De dónde es la receta">
        <button type="button" className={`boton boton--compacto ${origen === 'propias' ? 'boton--primario' : 'boton--secundario'}`} aria-pressed={origen === 'propias'} onClick={() => setOrigen('propias')} data-origen-propias>
          Tus recetas
        </button>
        <button type="button" className={`boton boton--compacto ${origen === 'recetario' ? 'boton--primario' : 'boton--secundario'}`} aria-pressed={origen === 'recetario'} onClick={() => setOrigen('recetario')} data-origen-recetario>
          {COPY_RECETARIO.recetarioDeBe}
        </button>
      </div>
      <FiltrosDeRecetas valor={filtros} onCambiar={setFiltros} token={token} sesionPerdida={sesionPerdida} />
      {origen === 'recetario' ? (
        <>
          <Campo id="buscar-receta-del-recetario" type="search" autoComplete="off" etiqueta={COPY_RECETARIO.buscar} ayuda={COPY_ELEGIR_RECETA.ayuda} value={texto} onChange={(e) => setTexto(e.target.value)} data-buscar-receta />
          {rango ? (
            <div className="campo recetas-para-elegir__orden">
              <label>
                <input type="checkbox" checked={primeroLasQueEntranEnElRango} onChange={(e) => setPrimeroLasQueEntran(e.target.checked)} /> {COPY_FRANJAS.primeroLasQueEntran(comida)}
              </label>
            </div>
          ) : null}
          <RecetarioEnElCajon token={token} sesionPerdida={sesionPerdida} texto={texto} parametros={parametros} orden={ordenar} extra={frenteDe} onElegir={onElegir} onCopiada={actualizar} />
        </>
      ) : null}
      {origen === 'recetario' ? null : <>
      {estado.tipo === 'cargando' ? <Cargando /> : null}
      {estado.tipo === 'error' ? (
        <Aviso tipo="error">
          <p>{estado.texto}</p>
        </Aviso>
      ) : null}
      {estado.tipo === 'lista' && estado.recetas.length === 0 && !conFiltros ? (
        <p>
          {COPY_RECETAS.sinRecetasParaElegir} <Enlace href="/pro/recipes">{COPY_RECETAS.irAMisRecetas}</Enlace>
        </p>
      ) : null}
      {estado.tipo === 'lista' && (estado.recetas.length > 0 || conFiltros) ? (
        <>
          <Campo id="buscar-receta" type="search" autoComplete="off" etiqueta={COPY_ELEGIR_RECETA.buscar} ayuda={COPY_ELEGIR_RECETA.ayuda} value={texto} onChange={(e) => setTexto(e.target.value)} data-buscar-receta />
          {/* Cuántas quedan se dice al escribir, sin mover el foco del buscador. */}
          <p className="nota" role="status" data-cuantas-recetas>
            {visibles.length === 0 ? (texto.trim() ? COPY_ELEGIR_RECETA.ninguna(texto) : COPY_ELEGIR_RECETA.ningunaConFiltros) : COPY_ELEGIR_RECETA.llegaron(visibles.length, estado.mas !== null)}
          </p>
          {visibles.length === 0 ? (
            <button type="button" className="boton boton--discreto" onClick={() => (setTexto(''), setFiltros({ ...FILTROS_VACIOS, porUso: filtros.porUso }))}>
              {COPY_ELEGIR_RECETA.borrar}
            </button>
          ) : null}
          {/* RP-20 (C): ver primero las que entran en el rango de la comida; no esconde ninguna. */}
          {rango ? (
            <div className="campo recetas-para-elegir__orden">
              <label>
                <input type="checkbox" checked={primeroLasQueEntranEnElRango} onChange={(e) => setPrimeroLasQueEntran(e.target.checked)} data-primero-las-que-entran /> {COPY_FRANJAS.primeroLasQueEntran(comida)}
              </label>
            </div>
          ) : comida ? (
            <p className="nota">{COPY_FRANJAS.sinRangoParaComparar(comida)}</p>
          ) : null}
          <ul className="lista">
            {enOrden.map((r) => {
              const frente = recetaFrenteAlRango(r.calculation.perServing, rango, r.name);
              return (
                <li key={r.recipeId} className="lista__item receta-en-el-cajon" data-receta-para-elegir>
                  <ImagenEnElCajon token={token} sesionPerdida={sesionPerdida} receta={r} onCambio={actualizar} />
                  <div>
                  <p className="lista__titulo">{r.name}</p>
                  <p className="nota">
                    {COPY_RECETAS.version(r.versionNumber)} · {COPY_RECETAS.porcionesYEnergia(r.servings, nutrienteParaMostrar(r.calculation.perServing.energyKcal, 'energyKcal'))}
                  </p>
                  {frente ? (
                    <div className="recetas-para-elegir__frente" data-receta-frente-al-rango>
                      {/* El lector oye esta frase al empezar la franja (`franjasEnPalabras`, variante «receta»): no dos veces. */}
                      <p className="nota" aria-hidden="true">
                        {COPY_FRANJAS.unaPorcionFrenteAlRangoDe(comida)}
                      </p>
                      <FranjasDeLaComida franjas={frente} comida={comida} variante="receta" />
                    </div>
                  ) : null}
                  <button type="button" className="boton boton--discreto" onClick={() => onElegir(r)}>
                    {COPY_RECETAS.agregarComoOpcion}: {r.name}
                  </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      {estado.tipo === 'lista' && estado.mas ? (
        <>
          {texto.trim() ? <p className="nota">{COPY_ELEGIR_RECETA.hayMas}</p> : null}
          <button type="button" className="boton boton--secundario" onClick={() => void cargar(estado.mas ?? undefined)}>
            Ver más
          </button>
        </>
      ) : null}
      </>}
    </div>
  );
}
