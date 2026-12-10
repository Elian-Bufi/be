'use client';

/**
 * NUT-04 Plan (B05:355-398; 1301-1339), recompuesto en WP-ESCRITORIO-AREAS, parte 5 (maqueta 16; C-31, C-35, C-39, C-45).
 * - La versión activa se muestra en solo lectura, desde la instantánea: lo que ve el asesorado (REG-06-105). No hay
 *   botón que la edite (INV-06-109). Para corregirla: «Nueva versión del plan» (CAND-NUT-D; DL-047).
 * - Un solo borrador por plan (REG-06-12): si ya hay uno, se sigue sobre ese y no se ofrece crear otro.
 * - «Borrador creado», no «Plan creado correctamente» (B05:378-398).
 * - **Un selector de versión** cuando hay una en preparación y una activa (C-39): se mira una u otra. La que está en
 *   preparación queda montada al pasar a la activa: lo escrito sin guardar no se pierde.
 * - **El plan activo se lee de a un día tipo, con las comidas plegadas** (C-35), y con el objetivo del día a la vista
 *   (C-31): el que cita esa versión, no el que rija hoy si es otro.
 * - **Lo elegido vive en la dirección** (`version`, `dia`, `comidas`): «Actualizar» y volver atrás lo conservan.
 * - Una versión en preparación sigue en el editor de siempre, hasta su parte (la 7).
 * - **DL-193 (WP-SIN-ASISTENTE-DE-NUTRICION):** sin el asistente de 7 pasos. Se empieza acá: «Crear nuevo plan» o «Nueva
 *   versión del plan» (copia la activa), «Empezar en blanco» (con una activa: SAN-03) o desde una plantilla. Una dirección
 *   vieja con `asistente=N` abre esta misma vista, sin ese parámetro.
 */
import {
  COPY_PISTAS,
  COPY_DEL_PLAN,
  COPY_DESCARTAR_LA_VERSION,
  COPY_NUTRICION,
  COPY_PRIMER_PLAN,
  COPY_PLANTILLAS,
  diaTipoElegido,
  estructuraNutricionalComoEntrada,
  historialDeVersiones,
  numerosDeVersionDePlan,
  todasLasPaginas,
  type EvaluacionNutricional,
  type VersionDelHistorial,
  type VersionDeObjetivo,
  type VersionDePlan,
} from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AvisoFlotante } from '../../../../components/ayuda';
import { EnPartes } from '../../../../components/en-partes';
import { Cargando } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { api, type Resultado } from '../../../../lib/api';
import { diaSinElAnioEnCurso, fecha } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { numeroDelBorrador } from '../descartar-el-borrador';
import { DescargarElPlan } from '../descargar-el-plan';
import { EjemploDelPlan } from '../ejemplos-de-la-ficha';
import { COPY_RESULTADO_DE_ACTIVAR } from '../resultado-de-activar';
import { AvisarPlanNuevoPorWhatsApp } from '../recordatorio-por-whatsapp';
import { DialogoEmpezarDesdePlantilla, type PlantillaParaEmpezar } from '../empezar-desde-plantilla';
import { AvisoDeLoQueFalta, seRetiro } from '../lecturas-parciales';
import { PrimerPlan } from '../primer-plan';
import { FormulariosDeLaEvaluacion } from '../evaluacion/formularios-de-la-evaluacion';
import { CorreccionesDespuesDeLaEvaluacion } from '../evaluacion/evaluacion-inicial';
import { TiraDelObjetivo } from '../seguimiento/tira-del-objetivo';
import { HistorialDelPlan, MenuDePlantillas, SelectorDeVersion, type VersionMostrada } from '../versiones-del-plan';
import { aEntrada, EditorDeBorrador } from './editor';
import { ComparacionConLaAnterior } from '../comparar-con-la-anterior';
import { compararNutricion } from '../comparar-versiones';
import { FormularioDeEvaluacion, FormularioDeObjetivo } from './formularios';
import { ComidasDelPlan, SelectorDeDiaTipo } from './estructura-del-plan';
import { recetasDelPlanActivo, useFotosDeLasRecetasDelPlan } from './fotos-del-plan-activo';
import { ImagenGuardada } from '../../recipes/imagen-de-receta';
import { ProveedorDeNotasPropias } from '../notas-propias';
import { EstadoDeLectura, useNutricion } from './nutricion';
import { DialogoGuardarPlantillaNutricional } from './plantillas';
import { Pista } from '../../../../components/pista';
import { OtrasAreas } from '../seguimiento/otras-areas-en-pantalla';

type Resumen = Omit<VersionDePlan, 'dayTypes'>;

/**
 * SAN-03 (DL-193): con una versión activa, empezar la nueva en blanco. Antes solo lo ofrecía el paso 1 del asistente («En
 * blanco»); sin activa, «Crear nuevo plan» ya nace en blanco.
 */
export const COPY_EMPEZAR_EN_BLANCO = {
  accion: 'Empezar en blanco',
  pista: 'Una versión nueva con un día tipo vacío, sin copiar la activa. La activa no cambia hasta que actives la nueva.',
} as const;

/**
 * Número de versión para la persona: el orden de activación (1, 2, 3…). El campo `version` del 09 es el token de
 * concurrencia del recurso (09:255-257) y avanza con cada guardado: no sirve para mostrar. La regla es del dominio.
 */
export const numerosDeVersion = (versiones: readonly Resumen[]): Map<string, number> => numerosDeVersionDePlan(versiones);

interface Datos {
  readonly versiones: readonly Resumen[];
  readonly activa: VersionDePlan | null;
  /** El objetivo vigente hoy: con él nace una versión nueva. */
  readonly objetivo: VersionDeObjetivo | null;
  /**
   * Lo que no se pudo leer, para decirlo sin borrar el resto (bloque 5 del encargo de consolidación): el objetivo vigente
   * o la versión activa. Sin las versiones no hay plan que mostrar, y esa falla sigue siendo la de la vista entera.
   */
  readonly faltan: { readonly objetivo: Resultado<never> | null; readonly activa: Resultado<never> | null };
}


export function VistaDePlan() {
  const { token, asesoradoId, sesionPerdida, accesoRetirado, parametros, ir, irA } = useNutricion();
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
  // «Guardar como plantilla» sobre la versión activa (PF-09; DL-108).
  const [guardarPlantilla, setGuardarPlantilla] = useState(false);
  const [desdePlantilla, setDesdePlantilla] = useState(false);
  const [falloDesdePlantilla, setFalloDesdePlantilla] = useState<string | null>(null);
  // Una clave por acto: crear desde la activa y crear desde una plantilla son pedidos distintos.
  const intentoDeCrear = useClaveDeIntento();
  const intentoEnBlanco = useClaveDeIntento();

  // DL-193 (SAN-02): el asistente de Nutrición se retiró. Una dirección vieja (un enlace guardado, un aviso, la ficha de
  // antes) con `asistente=N` abre esta misma vista; el parámetro se quita para que no quede colgado.
  useEffect(() => {
    if (parametros.get('asistente') !== null) ir({ asistente: null });
  }, [parametros, ir]);
  const intentoDeAplicar = useClaveDeIntento();

  /** Las versiones, el objetivo vigente y la versión activa. Con `vaciar` en falso, el plan queda a la vista mientras se vuelve a leer. */
  const cargar = useCallback(
    async (vaciar: boolean = true) => {
      if (vaciar) {
        setR(null);
        setQueFallo(null);
      }
      // Todas las versiones, no las primeras: el número de cada una es su lugar entre todas las activadas.
      const [lista, ob] = await Promise.all([todasLasPaginas((f) => api.listarPlanes(token, asesoradoId, f)), api.objetivoEfectivo(token, asesoradoId)]);
      if (sesionPerdida(lista) || sesionPerdida(ob)) return;
      // Sin las versiones no hay plan que mostrar: esa falla es la de la vista entera. Un 404 es que el área dejó de poder leerse.
      if (!lista.ok) {
        setQueFallo('las versiones del plan');
        return setR(lista as Resultado<never>);
      }
      if (seRetiro(ob)) return setR(ob as Resultado<never>);
      const efectiva = lista.datos.data.find((v) => v.isEffective);
      let activa: VersionDePlan | null = null;
      let faltaLaActiva: Resultado<never> | null = null;
      if (efectiva) {
        const v = await api.consultarPlan(token, efectiva.planId);
        if (sesionPerdida(v)) return;
        if (seRetiro(v)) return setR(v as Resultado<never>);
        if (v.ok) activa = v.datos.data;
        else faltaLaActiva = v as Resultado<never>;
      }
      setQueFallo(null);
      setR({
        ok: true,
        datos: {
          versiones: lista.datos.data,
          activa,
          objetivo: ob.ok ? ob.datos.data.objective : null,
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

  async function crear(basadaEn: string | null) {
    if (!objetivo) return;
    // Copiar la activa y empezar en blanco son pedidos distintos: cada uno con su clave (SAN-03).
    const intento = basadaEn === null ? intentoEnBlanco : intentoDeCrear;
    setCreando(true);
    setAviso(null);
    const res = await api.crearBorradorDePlan(
      token,
      asesoradoId,
      basadaEn ? { objectiveVersionId: objetivo.versionId, basedOnPlanId: basadaEn } : { objectiveVersionId: objetivo.versionId, initialStructure: { dayTypes: [{ label: 'Día habitual', meals: [] }] } },
      intento.actual(),
    );
    intento.registrar(res);
    setCreando(false);
    // Una escritura denegada retira el contenido de la pestaña entera (B10-06:1145-1148).
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) return setAviso({ tipo: 'error', texto: mensajeDeFallo(res) });
    setAviso({ tipo: 'exito', texto: COPY_NUTRICION.borradorCreado });
    ir({ version: null, dia: null, comidas: null });
    await cargar();
  }

  /** Crear el borrador desde una plantilla propia (API-NUT-07 con `fromTemplateVersionId`): nace de la persona, con su objetivo. */
  async function aplicar(templateVersionId: string) {
    if (!objetivo) return;
    setCreando(true);
    setFalloDesdePlantilla(null);
    const res = await api.crearBorradorDePlan(token, asesoradoId, { objectiveVersionId: objetivo.versionId, fromTemplateVersionId: templateVersionId }, intentoDeAplicar.actual());
    intentoDeAplicar.registrar(res);
    setCreando(false);
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) return setFalloDesdePlantilla(res.tipo === 'API' && res.codigo === 'TEMPLATE_ARCHIVED' ? COPY_PLANTILLAS.archivadaNoSeAplica : mensajeDeFallo(res));
    setDesdePlantilla(false);
    setAviso({ tipo: 'exito', texto: COPY_PLANTILLAS.aplicada });
    ir({ version: null, dia: null, comidas: null });
    await cargar();
  }

  const leerPlantillas = useCallback(async (): Promise<Resultado<readonly PlantillaParaEmpezar[]>> => {
    const res = await todasLasPaginas((f) => api.listarPlantillasNutricionales(token, { state: 'ACTIVE', ...f }));
    // Con la sesión vencida la pantalla ya redirige: el resultado se devuelve igual, para no dejar el diálogo cargando.
    if (sesionPerdida(res) || !res.ok) return res as Resultado<never>;
    return {
      ok: true,
      datos: res.datos.data.map((p) => ({
        versionId: p.versionId,
        nombre: p.name,
        detalle: `${COPY_PLANTILLAS.comidas(p.mealCount)} · ${p.copiedQuantities ? COPY_PLANTILLAS.conCantidades : COPY_PLANTILLAS.sinCantidades}`,
      })),
    };
  }, [token, sesionPerdida]);

  const abrirDesdePlantilla = () => {
    setFalloDesdePlantilla(null);
    setDesdePlantilla(true);
  };

  return (
    <>
      {/* TB-54 (DL-163 D-13, ampliada): «Otras áreas», al planificar. Lee API-RES-04 al abrir; sin otra área, nada. */}
      <OtrasAreas token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area="NUTRICION" />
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
            // SAN-03 (DL-193): con una activa, la versión nueva también puede nacer en blanco (lo que ofrecía el paso 1 del
            // asistente). Sin activa, «Crear nuevo plan» ya nace en blanco.
            const empezarEnBlanco = activa ? (
              <Pista texto={COPY_EMPEZAR_EN_BLANCO.pista}>
                <button type="button" className="boton boton--quieto" onClick={() => void crear(null)} disabled={creando} data-empezar-en-blanco>
                  <Icono nombre="plan" tamano={18} />
                  {COPY_EMPEZAR_EN_BLANCO.accion}
                </button>
              </Pista>
            ) : null;
            const desdeUnaPlantilla = (
              <button type="button" className="boton boton--quieto" onClick={abrirDesdePlantilla} disabled={creando} data-empezar-desde-plantilla>
                <Icono nombre="plantillas" tamano={18} />
                {COPY_PLANTILLAS.empezarDesdePlantilla}
              </button>
            );
            const botonDeLaVersion = (
              <button type="button" className="boton boton--primario" onClick={() => void crear(activa ? activa.planId : null)} disabled={creando} data-crear-version ref={enfocarSiSeDescarto}>
                <Icono nombre={activa ? 'duplicar' : 'plan'} tamano={18} />
                {activa ? COPY_NUTRICION.crearNuevaVersion : COPY_NUTRICION.crearNuevoPlan}
              </button>
            );
            // DL-146: la pista dice por qué es una versión nueva y no una edición (DL-047; UC-P10 V07).
            const crearLaVersion = activa ? <Pista texto={COPY_PISTAS.plan.nuevaVersion}>{botonDeLaVersion}</Pista> : botonDeLaVersion;
            // En el encabezado la principal va última, contra el borde, y las plantillas en su menú; donde todavía no hay
            // un plan, la principal va primera y las plantillas con su botón.
            const empezarElPlan = sePuedeCrear ? (
              <>
                {crearLaVersion}
                {desdeUnaPlantilla}
              </>
            ) : null;
            // «Primero definí el objetivo» solo si se leyó y no hay: si no se pudo leer, lo dice el aviso de arriba.
            const sinObjetivo = !objetivo && !borrador && !faltan.objetivo ? (
              <Aviso tipo="info">
                <p>
                  {COPY_DEL_PLAN.primeroElObjetivo}{' '}
                  <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => irA('resumen')}>
                    {COPY_DEL_PLAN.irAResumen}
                  </button>
                </p>
              </Aviso>
            ) : null;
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
                        <AvisarPlanNuevoPorWhatsApp area="NUTRICION" />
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
                    {/* RP-02 (DL-189): sin «Todavía no hay un plan activo.»: la versión en preparación ya lo dice. */}
                    {/* PG-16 (DL-173): las notas propias del profesional, al lado de cada comida y en su menú. */}
                    <ProveedorDeNotasPropias token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida}>
                      <EditorDeBorrador
                        key={borrador.planId}
                        planId={borrador.planId}
                        numero={numeroDelBorrador(historial)}
                        objetivo={objetivo ?? null}
                        vigente={activa && activa.activatedAt ? { numero: numeroDeLaActiva ?? 1, desde: activa.activatedAt, plan: activa } : null}
                        // ED-07: el mismo texto en las dos áreas, con el número y el nombre, y «Ver lo que recibe».
                        onActivado={(texto) => {
                          setAviso({ tipo: 'exito', texto, verLoQueRecibe: true });
                          ir({ version: null, dia: null, comidas: null });
                          void cargar();
                        }}
                        // ED-01: sin borrador, vuelven «Crear una nueva versión» y «Empezar desde una plantilla»; la vigente no cambió.
                        onDescartado={(porOtraPestana) => {
                          // Descartada, el foco espera a «Crear…»; si no se hizo, se queda en el aviso del error, que lo toma.
                          focoTrasDescartar.current = !porOtraPestana;
                          setAviso(porOtraPestana ? { tipo: 'error', texto: porOtraPestana } : { tipo: 'exito', texto: COPY_DESCARTAR_LA_VERSION.descartada(activa ? (numeroDeLaActiva ?? 1) : null) });
                          ir({ version: null, dia: null, comidas: null });
                          void cargar();
                        }}
                      />
                    </ProveedorDeNotasPropias>
                    {!activa && historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}
                  </div>
                ) : null}

                {mostrada === 'activa' && activa ? (
                  <PlanActivo
                    version={activa}
                    numero={numeroDeLaActiva ?? 1}
                    historial={historial}
                    objetivoVigente={objetivo}
                    acciones={
                      <>
                        {!sePuedeCrear && borrador ? <p className="nota plan__ya-hay">{COPY_DEL_PLAN.yaHayUnaEnPreparacion}</p> : null}
                        <MenuDePlantillas alGuardar={() => setGuardarPlantilla(true)} alEmpezar={sePuedeCrear ? abrirDesdePlantilla : null} />
                        {sePuedeCrear ? empezarEnBlanco : null}
                        {sePuedeCrear ? crearLaVersion : null}
                      </>
                    }
                    aviso={sinObjetivo}
                  />
                ) : null}

                {/* Si no se pudo leer la versión activa o el objetivo, los pasos de «Empezar el plan» dirían que no hay: va la historia. */}
                {mostrada === 'activa' && !activa && (faltan.activa || faltan.objetivo) && historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}

                {mostrada === 'activa' && !activa && !faltan.activa && !faltan.objetivo ? (
                  <>
                    {/* Sin plan: los tres pasos en orden, en esta misma pantalla (DL-145). La acción principal va primera. */}
                    <PrimerPlanDeNutricion
                      objetivoDesde={objetivo?.effectiveFrom ?? null}
                      accionesDelPlan={empezarElPlan}
                      onObjetivo={() => {
                        setAviso({ tipo: 'exito', texto: COPY_PRIMER_PLAN.objetivoDefinido });
                        void cargar();
                      }}
                    />
                    {historial.length > 0 ? <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={null} /> : null}
                    {/* DL-211: las versiones se leyeron y no hay ninguna (ni un borrador): recién ahí, un plan de ejemplo. */}
                    {versiones.length === 0 && !borrador ? <EjemploDelPlan area="NUTRICION" /> : null}
                  </>
                ) : null}

                {activa ? (
                  <DialogoGuardarPlantillaNutricional
                    token={token}
                    abierto={guardarPlantilla}
                    estructura={estructuraNutricionalComoEntrada(activa)}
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
                  leer={leerPlantillas}
                  creando={creando}
                  error={falloDesdePlantilla}
                  onCerrar={() => setDesdePlantilla(false)}
                  onAplicar={(id) => void aplicar(id)}
                />
              </div>
            );
          })()
        : null}
    </EstadoDeLectura>
    </>
  );
}

/** El objetivo que cita la versión: el vigente, si es ese; si no, se busca entre las versiones del objetivo. */
type ObjetivoDeLaVersion = { readonly estado: 'cargando' } | { readonly estado: 'listo'; readonly objetivo: VersionDeObjetivo; readonly esElVigente: boolean } | { readonly estado: 'falla' } | { readonly estado: 'no-esta' };

function useObjetivoDeLaVersion(version: VersionDePlan, vigente: VersionDeObjetivo | null): { readonly lectura: ObjetivoDeLaVersion; readonly reintentar: () => void } {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const esElVigente = vigente?.versionId === version.objectiveVersionId;
  const [leido, setLeido] = useState<ObjetivoDeLaVersion>({ estado: 'cargando' });
  const [intento, setIntento] = useState(0);
  const generacion = useRef(0);
  useEffect(() => {
    if (esElVigente) return;
    const esta = ++generacion.current;
    setLeido({ estado: 'cargando' });
    void api.listarObjetivos(token, asesoradoId).then((res) => {
      if (esta !== generacion.current || sesionPerdida(res)) return;
      if (!res.ok) return setLeido({ estado: 'falla' });
      const objetivo = res.datos.data.find((o) => o.versionId === version.objectiveVersionId);
      setLeido(objetivo ? { estado: 'listo', objetivo, esElVigente: false } : { estado: 'no-esta' });
    });
    return () => {
      generacion.current++;
    };
  }, [esElVigente, token, asesoradoId, sesionPerdida, version.objectiveVersionId, intento]);
  return { lectura: esElVigente && vigente ? { estado: 'listo', objetivo: vigente, esElVigente: true } : leido, reintentar: () => setIntento((n) => n + 1) };
}

function PlanActivo({
  version,
  numero,
  historial,
  objetivoVigente,
  acciones,
  aviso,
}: {
  version: VersionDePlan;
  numero: number;
  historial: readonly VersionDelHistorial[];
  objetivoVigente: VersionDeObjetivo | null;
  acciones: ReactNode;
  aviso: ReactNode;
}) {
  const { token, asesoradoId, sesionPerdida, parametros, ir } = useNutricion();
  const { lectura: objetivo, reintentar } = useObjetivoDeLaVersion(version, objetivoVigente);
  const dia = diaTipoElegido(version.dayTypes, parametros.get('dia'));
  const primero = diaTipoElegido(version.dayTypes, null);
  const activadaEl = diaSinElAnioEnCurso(version.activatedAt as string);
  // Crítica del 2026-12-10: cada opción de receta, con la foto chica de su receta (la misma del editor). Sin foto, nada.
  const recetas = useMemo(() => recetasDelPlanActivo(version.dayTypes), [version.dayTypes]);
  const fotoDe = useFotosDeLasRecetasDelPlan(token, sesionPerdida, recetas);
  const fotoDeLaReceta = (recipeId: string, nombre: string) => {
    const foto = fotoDe(recipeId);
    return foto ? <ImagenGuardada token={token} medioId={foto.medioId} rutas={foto.rutas} nombre={nombre} sesionPerdida={sesionPerdida} chica /> : null;
  };
  return (
    <section className="plan__activo" aria-labelledby="titulo-activo">
      <div className="plan__encabezado">
        <h2 id="titulo-activo" tabIndex={-1}>{COPY_NUTRICION.planActivo}</h2>
        <span className="etiqueta-de-dato">
          <Icono nombre="candado" tamano={15} />
          {COPY_NUTRICION.soloLectura}
        </span>
        <p className="plan__version">
          <EnPartes texto={[COPY_DEL_PLAN.versionActivada(numero, activadaEl), ...(version.isEffective ? [COPY_DEL_PLAN.esLoQueVe] : [])].join(' · ')} />
        </p>
        <div className="plan__acciones">
          {/* PG-17 (WP-PULIDO-GRANDES): la hoja para la consulta, con el QR para bajar la app. */}
          <DescargarElPlan plan={{ area: 'NUTRICION', version }} numero={numero} token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} objetivo={objetivo.estado === 'listo' ? objetivo.objetivo : null} />
          {acciones}
        </div>
      </div>
      {aviso}

      <div className="plan__dia">
        {/* Elegir otro día tipo deja abierta su primera comida: las abiertas son de un día. */}
        <SelectorDeDiaTipo dias={version.dayTypes} elegido={dia} onElegir={(orden) => ir({ dia: orden === primero?.order ? null : String(orden), comidas: null })} />
        <div className="plan__objetivo" data-objetivo={objetivo.estado}>
          <p className="plan__objetivo-titulo">
            <Icono nombre="objetivo" tamano={18} />
            {COPY_DEL_PLAN.objetivoDelDia}
          </p>
          {/* Pedido del 2026-12-10: el objetivo es uno solo para todo el plan, no uno por día tipo. */}
          <p className="nota plan__objetivo-uno-solo" data-objetivo-de-todo-el-plan>
            {COPY_DEL_PLAN.objetivoDeTodoElPlan(version.dayTypes.length)}
          </p>
          {objetivo.estado === 'cargando' ? <Cargando /> : null}
          {objetivo.estado === 'listo' ? (
            <TiraDelObjetivo calorias={objetivo.objetivo.estimatedEnergyRequirement.value} macros={{ estado: 'listos', valor: objetivo.objetivo.macronutrientDistribution }} onReintentar={reintentar} />
          ) : null}
          {objetivo.estado === 'falla' || objetivo.estado === 'no-esta' ? (
            <p className="nota plan__objetivo-falla">
              {COPY_DEL_PLAN.objetivoNoSeLeyo}{' '}
              {objetivo.estado === 'falla' ? (
                <button type="button" className="boton boton--discreto" onClick={reintentar}>
                  Reintentar<span className="visualmente-oculto"> la lectura del objetivo</span>
                </button>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
      {objetivo.estado === 'listo' && !objetivo.esElVigente ? <p className="nota plan__objetivo-nota">{objetivoVigente ? COPY_DEL_PLAN.objetivoAnterior : COPY_DEL_PLAN.objetivoYaNoRige}</p> : null}

      <div className="plan__cuerpo">
        {dia ? <ComidasDelPlan dia={dia} pedido={parametros.get('comidas')} onPedir={(pedido) => ir({ comidas: pedido })} fotoDeLaReceta={fotoDeLaReceta} /> : <p className="nota">{COPY_DEL_PLAN.sinDiasTipo}</p>}
        <HistorialDelPlan comparar={compararConLaAnterior} historial={historial}huella={version.snapshotDigest} />
      </div>
    </section>
  );
}

/**
 * RR-20: «Comparar con la anterior» en el Historial. Las dos versiones se leen por su id (su instantánea) y se comparan
 * con `compararNutricion`, la función de «Antes de activar», sin su tope de cinco renglones.
 */
function ComparacionDeNutricion({ actual, anterior }: { actual: VersionDelHistorial; anterior: VersionDelHistorial }) {
  const { token, sesionPerdida } = useNutricion();
  return (
    <ComparacionConLaAnterior<VersionDePlan>
      numeros={{ actual: actual.numero, anterior: anterior.numero }}
      leer={() => Promise.all([api.consultarPlan(token, anterior.planId), api.consultarPlan(token, actual.planId)] as const)}
      comparar={(a, b) => compararNutricion(aEntrada(a), aEntrada(b))}
      objetivoDe={(v) => v.objectiveVersionId}
      sesionPerdida={sesionPerdida}
    />
  );
}

const compararConLaAnterior = (actual: VersionDelHistorial, anterior: VersionDelHistorial) => <ComparacionDeNutricion actual={actual} anterior={anterior} />;

/**
 * La versión activada tal como rigió, desde su instantánea y en solo lectura (B05:732-743, 1325-1339), para el detalle de
 * una etapa en la ficha: una columna angosta, con su título. Lo elegido (el día tipo, las comidas abiertas) dura lo que
 * el detalle abierto: la dirección de la ficha es de la ficha.
 */
export function VersionSoloLectura({ version, numero }: { version: VersionDePlan; numero: number }) {
  const [pedido, setPedido] = useState<{ readonly dia: string | null; readonly comidas: string | null }>({ dia: null, comidas: null });
  const dia = diaTipoElegido(version.dayTypes, pedido.dia);
  return (
    <div className="version-del-plan">
      <p>
        <span className="etiqueta-de-dato">
          <Icono nombre="candado" tamano={15} />
          {COPY_NUTRICION.soloLectura}
        </span>{' '}
        Versión {numero} · activada el {fecha(version.activatedAt as string)}
      </p>
      {version.snapshotDigest ? (
        <p className="nota">
          {COPY_DEL_PLAN.huella}: <span className="huella">{version.snapshotDigest.slice(0, 16)}…</span>
        </p>
      ) : null}
      <SelectorDeDiaTipo dias={version.dayTypes} elegido={dia} onElegir={(orden) => setPedido({ dia: String(orden), comidas: null })} />
      {dia ? <ComidasDelPlan dia={dia} pedido={pedido.comidas} onPedir={(comidas) => setPedido((p) => ({ ...p, comidas }))} nivel={4} /> : <p className="nota">{COPY_DEL_PLAN.sinDiasTipo}</p>}
    </div>
  );
}

/**
 * «Empezar el plan» de Nutrición (DL-145): lee las evaluaciones y pone los formularios de Resumen en el paso que toca.
 * Una lectura que falla se dice como falla, nunca como «todavía no hay evaluación» (`EstadoDeLectura`).
 */
function PrimerPlanDeNutricion({ objetivoDesde, accionesDelPlan, onObjetivo }: { objetivoDesde: string | null; accionesDelPlan: ReactNode; onObjetivo: () => void }) {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const [r, setR] = useState<Resultado<readonly EvaluacionNutricional[]> | null>(null);
  const [abierto, setAbierto] = useState<'evaluacion' | 'objetivo' | null>(null);
  const leer = useCallback(async () => {
    const res = await api.listarEvaluaciones(token, asesoradoId);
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
        abierto={abierto}
        onAbrir={setAbierto}
        // RP-12 (DL-189): la evaluación, abierta en su paso: es el pantallazo del caso, sin un botón antes.
        evaluacionAbierta
        formularioDeEvaluacion={
          <FormularioDeEvaluacion
            conTitulo={false}
            onRegistrada={() => {
              setAbierto('objetivo');
              void leer();
            }}
          />
        }
        detalleDeLaEvaluacion={ultima ? <FormulariosDeLaEvaluacion key={ultima.evaluationId} area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluationId={ultima.evaluationId} pie={<CorreccionesDespuesDeLaEvaluacion area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluacion={ultima} />} /> : null}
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
        pedirInformacion={`/pro/advisees/forms?id=${encodeURIComponent(asesoradoId)}&vista=pedir`}
      />
    </EstadoDeLectura>
  );
}
