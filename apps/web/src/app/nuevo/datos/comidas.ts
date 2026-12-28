'use client';

/**
 * Lo que las plantillas de comidas leen y cambian, con lo que esta pestaña recuerda mientras dura la sesión (`estante.ts`).
 * Todo sale de operaciones que ya existían.
 * - **Las tuyas** (API-TPL-02) vienen como lista; lo que tiene cada una, de a una (API-TPL-03), con la tapa por verse.
 * - **La composición de los alimentos** (API-CAT) se pide aparte, de a 200: la plantilla guarda qué va, y no qué trae.
 * - **El plan de una persona** (API-NUT-08 y 09) viene con la composición que quedó guardada al activarlo (API-PLN-01).
 * - **Su objetivo** (API-NUT-06) y su último peso (API-OBC-01) se leen al ponerla al lado de alguien o al usarla. Lo de una
 *   persona se lee cada vez, y lo anterior no se muestra (`personas.ts`).
 * Al cerrar la sesión, o si entra otra cuenta en la misma pestaña, se olvida todo.
 */
import {
  COPY_GUARDADO,
  COPY_PLANTILLAS,
  falloDeGuardado,
  KCAL_POR_GRAMO,
  todasLasPaginas,
  type AlimentoConsultado,
  type CrearPlantillaNutricionalRequest,
  type EditarPlantillaRequest,
  type EstimacionDeLasOpcionesResponse,
  type VersionDeObjetivo,
  type PlantillaNutricional,
  type ResumenDePlantillaNutricional,
  type VersionDePlan,
} from '@be/domain';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { dejarAvisoPara } from '../../../lib/aviso-al-llegar';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { useListaCompleta } from '../../../lib/lista-completa';
import { proporcionDeclarada } from '../../pro/advisees/nutrition/macros-del-objetivo';
import type { ObjetivoDelDia } from '../plantillas/comidas/comparacion';
import { hrefDeUnaDeComidas, RUTA_DE_COMIDAS } from '../plantillas/rutas';
import { crearEstantePorLotes } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, useSigueAca, type PorQueNo, type SesionPerdida } from './usar-estante';

/** El plan de comidas de alguien: el vigente, con lo que aporta cada opción, y si además hay uno en preparación. */
export interface PlanDeComidasDeHoy {
  /** `null`: todavía no tiene un plan activo. */
  readonly vigente: PlanConLoQueAporta | null;
  readonly enPreparacion: string | null;
  /** Todas sus versiones, sin lo que tiene cada una. */
  readonly versiones: readonly ResumenDeVersionDelPlan[];
}
/** Una versión, con lo que aporta cada opción. */
export interface PlanConLoQueAporta {
  readonly plan: VersionDePlan;
  readonly estimacion: EstimacionDeLasOpcionesResponse['data'];
}
export type ResumenDeVersionDelPlan = Omit<VersionDePlan, 'dayTypes'>;
/** Lo que tiene indicado por día y, si se midió, cuánto pesa. */
export interface ObjetivoDeComidas {
  readonly versionId: string;
  readonly version: VersionDeObjetivo;
  readonly porDia: ObjetivoDelDia;
  readonly peso: number | null;
}

const detalles = estanteDeLaApi<PlantillaNutricional>(4);
const abiertas = estanteDeLaApi<PlantillaNutricional>(2);
const alimentos = crearEstantePorLotes<AlimentoConsultado, PorQueNo>(200);
const planes = estanteDeLaApi<PlanDeComidasDeHoy>(2);
const objetivos = estanteDeLaApi<ObjetivoDeComidas | null>(1);
const versionesDelPlan = estanteDeLaApi<PlanConLoQueAporta>(4);
const todosLosObjetivos = estanteDeLaApi<readonly VersionDeObjetivo[]>(1);
alSalirDeLaSesion(() => {
  detalles.olvidar();
  abiertas.olvidar();
  alimentos.olvidar();
  planes.olvidar();
  objetivos.olvidar();
  versionesDelPlan.olvidar();
  todosLosObjetivos.olvidar();
});

// ─── Las plantillas ───────────────────────────────────────────────────────────────────────────

/** De a cuántas las da la API, y cuántas tandas se leen de una vez: cien plantillas antes de tener que pedir más. */
const LEER = { limite: 20, paginas: 5 } as const;

/** Con `haceFalta` en falso (todavía no se van a ver), no pide nada. */
export function useLasTuyasDeComidas(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const [sinArea, setSinArea] = useState(false);
  const pedir = useMemo(
    () => (filtro: { cursor?: string }) =>
      api.listarPlantillasNutricionales(token, filtro.cursor ? { cursor: filtro.cursor } : {}).then((r) => {
        // Un profesional sin Nutrición: esta parte no es para él. No es una falla.
        if (!r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') setSinArea(true);
        return r;
      }),
    [token],
  );
  const lista = useListaCompleta(haceFalta ? pedir : null, sesionPerdida, LEER);
  return { ...lista, sinArea };
}

const claveDelDetalle = (p: Pick<ResumenDePlantillaNutricional, 'templateId' | 'version'>): string => `${p.templateId}|${p.version}`;

/** Lo que tiene una tuya. Con `plantilla` en `null` (todavía no está por verse), no pide nada. */
export function useDetalleDeComidas(token: string, plantilla: Pick<ResumenDePlantillaNutricional, 'templateId' | 'version'> | null, sesionPerdida: SesionPerdida) {
  const templateId = plantilla?.templateId ?? null;
  const leer = useCallback(async () => {
    const dejar = abiertas.paraDejar();
    const r = await api.consultarPlantillaNutricional(token, templateId ?? '');
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    dejar(r.datos.data.templateId, r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [templateId, token, sesionPerdida]);
  return useDelEstante<PlantillaNutricional, PorQueNo>(detalles, plantilla ? claveDelDetalle(plantilla) : null, leer);
}

/** Para dejar el detalle que devuelva un cambio (el nombre, retirarla), sin volver a pedirlo. Se toma antes de mandarlo. */
function paraDejarElDetalle(): (p: PlantillaNutricional) => void {
  const [enSuTapa, abierta] = [detalles.paraDejar(), abiertas.paraDejar()];
  return (p) => {
    enSuTapa(claveDelDetalle(p), p);
    abierta(p.templateId, p);
  };
}

/** La que se abrió. Si ya se había leído, se ve enseguida; al abrirla se vuelve a pedir igual: pudo cambiar en otra pestaña. */
export function useComidasAbiertas(token: string, templateId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const dejar = detalles.paraDejar();
    const r = await api.consultarPlantillaNutricional(token, templateId);
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    dejar(claveDelDetalle(r.datos.data), r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [templateId, token, sesionPerdida]);
  return useDelEstante<PlantillaNutricional, PorQueNo>(abiertas, templateId, leer, 'de-nuevo');
}

export interface LosAlimentos {
  /** Si ya llegó la respuesta de todos, estén o no en el catálogo. */
  readonly estado: 'cargando' | 'lista' | 'falla';
  readonly motivo: PorQueNo | null;
  /** `undefined`: todavía no llegó. `null`: la API respondió y ese no vino. */
  readonly delCatalogo: (catalogItemId: string) => AlimentoConsultado | null | undefined;
  readonly releer: () => void;
}

/** Lo que trae cada alimento, según el catálogo. */
export function useLosAlimentos(token: string, ids: readonly string[], sesionPerdida: SesionPerdida): LosAlimentos {
  const clave = ids.join(',');
  const vuelta = useSyncExternalStore(alimentos.suscribir, alimentos.vuelta, () => 0);
  const releer = useCallback(() => {
    if (!clave) return;
    alimentos.pedir(clave.split(','), async (lote) => {
      const r = await api.consultarAlimentos(token, lote);
      if (sesionPerdida(r)) return null;
      return r.ok ? { tipo: 'lista', valor: new Map(r.datos.data.map((a) => [a.catalogItemId, a])) } : { tipo: 'falla', motivo: porQueNo(r) };
    });
  }, [clave, token, sesionPerdida]);
  useEffect(releer, [releer]);
  return useMemo(() => {
    // `vuelta` cambia con cada respuesta del estante: por eso está entre lo que obliga a volver a mirar.
    void vuelta;
    const leidos = (clave ? clave.split(',') : []).map((id) => alimentos.ver(id));
    const falla = leidos.find((l) => l?.tipo === 'falla');
    return {
      estado: falla ? 'falla' : leidos.every((l) => l?.tipo === 'lista') ? 'lista' : 'cargando',
      motivo: falla?.tipo === 'falla' ? falla.motivo : null,
      delCatalogo: (id) => {
        const l = alimentos.ver(id);
        return l?.tipo === 'lista' ? l.valor : undefined;
      },
      releer,
    };
  }, [clave, vuelta, releer]);
}

// ─── Una persona ──────────────────────────────────────────────────────────────────────────────

export function usePlanDeComidasDeHoy(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const lista = await todasLasPaginas((f) => api.listarPlanes(token, personaId ?? '', f));
    if (sesionPerdida(lista)) return null;
    if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) } as const;
    const vigente = lista.datos.data.find((p) => p.isEffective) ?? null;
    const enPreparacion = lista.datos.data.find((p) => p.state === 'DRAFT')?.planId ?? null;
    if (!vigente) return { tipo: 'lista', valor: { vigente: null, enPreparacion, versiones: lista.datos.data } } as const;
    const [plan, estimacion] = await Promise.all([api.consultarPlan(token, vigente.planId), api.estimarLasOpcionesDelPlan(token, vigente.planId)]);
    if (sesionPerdida(plan) || sesionPerdida(estimacion)) return null;
    if (!plan.ok) return { tipo: 'falla', motivo: porQueNo(plan) } as const;
    if (!estimacion.ok) return { tipo: 'falla', motivo: porQueNo(estimacion) } as const;
    return { tipo: 'lista', valor: { vigente: { plan: plan.datos.data, estimacion: estimacion.datos.data }, enPreparacion, versiones: lista.datos.data } } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<PlanDeComidasDeHoy, PorQueNo>(planes, personaId, leer, 'de-cero');
}

/** Una versión activada, con lo que aporta cada opción. No cambia más: se lee una vez. */
export function useVersionDelPlan(token: string, planId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const [plan, estimacion] = await Promise.all([api.consultarPlan(token, planId ?? ''), api.estimarLasOpcionesDelPlan(token, planId ?? '')]);
    if (sesionPerdida(plan) || sesionPerdida(estimacion)) return null;
    if (!plan.ok) return { tipo: 'falla', motivo: porQueNo(plan) } as const;
    if (!estimacion.ok) return { tipo: 'falla', motivo: porQueNo(estimacion) } as const;
    return { tipo: 'lista', valor: { plan: plan.datos.data, estimacion: estimacion.datos.data } } as const;
  }, [token, planId, sesionPerdida]);
  return useDelEstante<PlanConLoQueAporta, PorQueNo>(versionesDelPlan, planId, leer);
}

/** Después de guardar uno nuevo. */
export function olvidarSusObjetivos(): void {
  objetivos.olvidar();
  todosLosObjetivos.olvidar();
}

/** Todos sus objetivos, el que rige y los anteriores: una versión del plan puede haber salido de uno que ya no rige. */
export function useLosObjetivosDeComidas(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarObjetivos(token, personaId ?? '', f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<readonly VersionDeObjetivo[], PorQueNo>(todosLosObjetivos, personaId, leer, 'de-cero');
}

/** Lo que indica por día. Un macro escrito como parte de las calorías (los objetivos viejos) se pasa a gramos con 4, 4 y 9 kcal por gramo. */
export function porDiaDe(objetivo: Pick<VersionDeObjetivo, 'estimatedEnergyRequirement' | 'macronutrientDistribution'>): ObjetivoDelDia {
  const kcal = objetivo.estimatedEnergyRequirement.value;
  const gramos = (cual: 'protein' | 'carbohydrate' | 'fat', porGramo: number): number => {
    const m = objetivo.macronutrientDistribution[cual];
    return m.unit === 'g/day' ? m.value : (kcal * proporcionDeclarada(m.value)) / porGramo;
  };
  return { energyKcal: kcal, proteinG: gramos('protein', KCAL_POR_GRAMO.proteinas), carbohydrateG: gramos('carbohydrate', KCAL_POR_GRAMO.carbohidratos), fatG: gramos('fat', KCAL_POR_GRAMO.grasas) };
}

/** El objetivo vigente de alguien. `null`: todavía no tiene, y sin él no nace un plan. */
export function useObjetivoDeComidas(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const [r, tomas] = await Promise.all([api.objetivoEfectivo(token, personaId ?? ''), api.tomasDeReferencia(token, personaId ?? '')]);
    if (sesionPerdida(r) || sesionPerdida(tomas)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const { objective } = r.datos.data;
    if (!objective) return { tipo: 'lista', valor: null } as const;
    // Las tomas vienen de la más nueva a la más vieja. Si no se pudieron leer, falta un renglón y nada más.
    const peso = tomas.ok ? (tomas.datos.data.measurements.find((m) => m.weightKg !== null)?.weightKg ?? null) : null;
    return {
      tipo: 'lista',
      valor: {
        versionId: objective.versionId,
        version: objective,
        porDia: porDiaDe(objective),
        peso,
      },
    } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<ObjetivoDeComidas | null, PorQueNo>(objetivos, personaId, leer, 'de-cero');
}

/** Después de empezar un plan con alguien, lo leído de esa persona ya no vale. */
export const olvidarLosPlanesDeComidas = (): void => planes.olvidar();

// ─── Lo que se cambia ─────────────────────────────────────────────────────────────────────────

/** Lo que se dice cuando no se pudo guardar o cambiar una plantilla. */
function porQueNoSeGuardo(r: Resultado<unknown>): string {
  if (!r.ok && r.tipo === 'API') {
    if (r.codigo === 'TEMPLATE_NAME_TAKEN') return COPY_PLANTILLAS.nombreTomado;
    if (r.codigo === 'TEMPLATE_ARCHIVED') return 'La retiraste: volvé a ponerla en uso para cambiarla.';
    if (r.issues.some((i) => i.code === 'TEMPLATE_ORIGIN_NOT_OWN')) return 'Ese plan lo armó otra persona: solo se guardan como plantilla los tuyos.';
    if (falloDeGuardado(r) === 'DEMASIADO_GRANDE') return COPY_GUARDADO.demasiadoGrande;
  }
  return mensajeDeFallo(r);
}

/** Cambiar el nombre, la descripción o si está en uso (API-TPL-05): no crea una versión ni toca los planes que salieron de ella. */
export function useCambiarLasComidas(token: string, sesionPerdida: SesionPerdida) {
  const [cambiando, setCambiando] = useState(false);
  const cambiar = useCallback(
    async (p: Pick<PlantillaNutricional, 'templateId' | 'version'>, que: Omit<EditarPlantillaRequest, 'expectedVersion'>): Promise<{ readonly quedo: PlantillaNutricional } | { readonly noSePudo: string } | null> => {
      setCambiando(true);
      const dejarElDetalle = paraDejarElDetalle();
      const r = await api.editarPlantillaNutricional(token, p.templateId, { expectedVersion: p.version, ...que });
      setCambiando(false);
      if (sesionPerdida(r)) return null;
      if (!r.ok) return { noSePudo: porQueNoSeGuardo(r) };
      dejarElDetalle(r.datos.data);
      return { quedo: r.datos.data };
    },
    [token, sesionPerdida],
  );
  return { cambiando, cambiar };
}

/** Guardar una nueva (API-TPL-01) y abrirla, con el aviso de lo que se guardó. Con `alQuedar`, sigue donde está quien la guardó. */
export function useGuardarUnaDeComidas(token: string, sesionPerdida: SesionPerdida, alQuedar?: (p: PlantillaNutricional) => void) {
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardar = async (cuerpo: CrearPlantillaNutricionalRequest, aviso: string) => {
    if (guardando) return;
    setGuardando(true);
    setError(null);
    const dejarElDetalle = paraDejarElDetalle();
    // Lo mismo, mandado de nuevo después de un corte, es el mismo intento: no quedan dos.
    const r = await api.crearPlantillaNutricional(token, cuerpo, intento.actual(JSON.stringify(cuerpo)));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    setGuardando(false);
    if (!r.ok) return setError(porQueNoSeGuardo(r));
    dejarElDetalle(r.datos.data);
    if (alQuedar) return alQuedar(r.datos.data);
    dejarAvisoPara(RUTA_DE_COMIDAS, aviso);
    // Si mientras se guardaba se fue a otra página, no se la mueve: el aviso la espera cuando vuelva.
    if (!sigueAca()) return;
    cambiarLaDireccion(hrefDeUnaDeComidas(r.datos.data.templateId), { agregarAlHistorial: true });
  };
  return { guardando, error, guardar };
}
