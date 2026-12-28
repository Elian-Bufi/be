'use client';

/**
 * PG-17 de WP-PULIDO-GRANDES (DL-173, con PG-D12): «Descargar el plan en PDF», en la pantalla del plan activo de
 * Nutrición y en la de Entrenamiento (Dirección, 2026-11-14: «tiene que tener el QR para descargar y un botón de descarga
 * también»).
 *
 * - **Sin dependencias nuevas ni archivos en el servidor:** arma la hoja (`lib/hoja-del-plan.ts`), la monta aparte de la
 *   página y abre la ventana de impresión del navegador, donde «Guardar como PDF» la descarga. La pista del botón lo dice
 *   antes de tocarlo. El título de la pestaña no cambia (TEST-TAG-004: queda en el historial del navegador).
 * - **Lo que imprime es lo que la pantalla ya leyó:** la versión activa, su número y quiénes son. Lo único que pregunta es
 *   la próxima revisión acordada hoy, con la lectura del Resumen de la ficha y el mismo permiso; si no contesta a
 *   tiempo, o la versión ya no es la activa, la hoja sale sin esa línea.
 * - **En Nutrición, además** (crítica 7 de Elián, 2026-12-10): el objetivo del día (el que la pantalla ya leyó), la
 *   estimación de cada opción (API-PLN-01) y la foto chica de cada receta, pedidas a la vez y con el mismo plazo que la
 *   revisión. Lo que no llega a tiempo no sale; la hoja nunca inventa un número. Las fotos van como data URL, ya
 *   cargadas antes de abrir la ventana de impresión.
 * - **Con «Ocultar nombres» prendido, avisa antes** (TB-05): la hoja sale como la pantalla, con la referencia, y se dice
 *   cómo sacarla con el nombre.
 */
import type { Nutrientes, PlanConObjetivos, VersionDeObjetivo, VersionDePlan } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { HojaDelPlanImpresa } from '../../../components/hoja-del-plan';
import { Icono } from '../../../components/icono';
import { Pista } from '../../../components/pista';
import { api, type Resultado } from '../../../lib/api';
import { hoyEnBuenosAires } from '../../../lib/fecha-en-palabras';
import { COPY_HOJA_DEL_PLAN as C, hojaDeEntrenamiento, hojaDeNutricion, type ContextoDeLaHoja, type ExtrasDeNutricion, type HojaDelPlan } from '../../../lib/hoja-del-plan';
import { miniaturaComoDataUrl } from '../../../lib/medios';
import { useNombres } from '../../../lib/nombres-ocultos';
import { usePersonaDelArea } from './marco-del-area';
import { periodoEnInstantes, restarDias } from './seguimiento/estado';

/** Cuánto se espera la próxima revisión antes de armar la hoja sin ella. */
const ESPERA_DE_LA_REVISION_MS = 8000;
/** Para saber la próxima revisión alcanza con un período corto: no se muestra nada de él (como el marco del área). */
const DIAS_DEL_RESUMEN = 7;

/** El plan activo que se descarga, con su área. */
export type PlanParaDescargar = { readonly area: 'NUTRICION'; readonly version: VersionDePlan } | { readonly area: 'ENTRENAMIENTO'; readonly version: PlanConObjetivos };

export interface LoQueSeDescarga {
  plan: PlanParaDescargar;
  /** Nutrición: el objetivo de la versión, si la pantalla ya lo leyó. */
  objetivo?: VersionDeObjetivo | null;
  /** El número de la versión para la persona, el mismo que dice la pantalla. */
  numero: number;
  token: string;
  asesoradoId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}

/** Lo que hace el botón, sin el botón: la versión nueva lo usa con el suyo. `persona`, como la muestra la pantalla. */
export function useDescargarElPlan({ plan, numero, token, asesoradoId, sesionPerdida, objetivo = null, persona }: LoQueSeDescarga & { persona: string | null }) {
  const { ocultos, delProfesional } = useNombres();
  const [confirmando, setConfirmando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [hoja, setHoja] = useState<HojaDelPlan | null>(null);
  const montado = useRef(true);
  useEffect(
    () => () => {
      montado.current = false;
    },
    [],
  );

  // Con la hoja montada en <body> y sus fotos listas, la ventana de impresión. Al cerrarla (imprimir, guardar o cancelar),
  // la hoja se va.
  useEffect(() => {
    if (!hoja) return;
    let vigente = true;
    const terminar = () => setHoja(null);
    window.addEventListener('afterprint', terminar);
    const espera = window.setTimeout(() => {
      const fotos = [...document.querySelectorAll<HTMLImageElement>('.hoja-del-plan img')];
      void Promise.all(fotos.map((f) => f.decode().catch(() => undefined))).then(() => {
        if (vigente) window.print();
      });
    }, 0);
    return () => {
      vigente = false;
      window.clearTimeout(espera);
      window.removeEventListener('afterprint', terminar);
    };
  }, [hoja]);

  /** Lo que la hoja de Nutrición suma: la estimación de cada opción y la foto chica de cada receta. */
  async function extrasDeNutricion(version: VersionDePlan): Promise<ExtrasDeNutricion> {
    const plazo = <T,>(p: Promise<T>): Promise<T | null> => Promise.race([p, new Promise<null>((resolver) => window.setTimeout(() => resolver(null), ESPERA_DE_LA_REVISION_MS))]);
    const recetas = [...new Set(version.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => (o.recipe ? [o.recipe.recipeId] : [])))))];
    const [estimacion, fotos] = await Promise.all([
      plazo(api.estimarLasOpcionesDelPlan(token, version.planId)),
      plazo(
        Promise.all(
          recetas.map(async (id) => {
            const r = await api.consultarReceta(token, id);
            if (sesionPerdida(r) || !r.ok || !r.datos.data.image) return null;
            const imagen = r.datos.data.image;
            const dataUrl = await miniaturaComoDataUrl(token, imagen.mediaId, imagen.paths);
            return dataUrl ? ([id, dataUrl] as const) : null;
          }),
        ),
      ),
    ]);
    const estimaciones = estimacion && !sesionPerdida(estimacion) && estimacion.ok ? new Map<string, Nutrientes>(estimacion.datos.data.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.map((o) => [o.optionId, o.planned] as const)))) : null;
    return { objetivo, estimaciones, fotos: fotos ? new Map(fotos.filter((f): f is readonly [string, string] => f !== null)) : null };
  }

  /** La próxima revisión acordada hoy: la fecha, `null` sin fecha, `undefined` si no se supo. */
  async function proximaRevision(): Promise<string | null | undefined> {
    const hoy = hoyEnBuenosAires();
    const lectura = api.consultarDashboard(token, asesoradoId, periodoEnInstantes({ preset: null, desde: restarDias(hoy, DIAS_DEL_RESUMEN - 1), hasta: hoy }));
    const r = await Promise.race([lectura, new Promise<null>((resolver) => window.setTimeout(() => resolver(null), ESPERA_DE_LA_REVISION_MS))]);
    if (!r || sesionPerdida(r) || !r.ok) return undefined;
    const dominio = plan.area === 'NUTRICION' ? r.datos.data.domains.nutrition : r.datos.data.domains.training;
    if (!dominio.available) return undefined;
    const activo = dominio.summary?.activePlan ?? null;
    // La revisión es de la versión que se descarga: si mientras tanto se activó otra, no se sabe la de esta.
    if (!activo || activo.planVersionId !== plan.version.planId) return undefined;
    return activo.nextReviewAt ? activo.nextReviewAt.slice(0, 10) : null;
  }

  async function preparar() {
    setConfirmando(false);
    setPreparando(true);
    const [proxima, extras] = await Promise.all([proximaRevision(), plan.area === 'NUTRICION' ? extrasDeNutricion(plan.version) : Promise.resolve(null)]);
    if (!montado.current) return;
    setPreparando(false);
    const contexto: ContextoDeLaHoja = { numero, persona, profesional: delProfesional(plan.version.professional), proximaRevision: proxima, hoy: hoyEnBuenosAires() };
    setHoja(plan.area === 'NUTRICION' ? hojaDeNutricion(plan.version, contexto, extras ?? {}) : hojaDeEntrenamiento(plan.version, contexto));
  }

  const pedir = () => {
    // TB-05: con «Ocultar nombres», antes de descargar se dice cómo sale la hoja.
    if (ocultos) return setConfirmando(true);
    void preparar();
  };
  return { confirmando, preparando, hoja, pedir, preparar: () => void preparar(), dejarlo: () => setConfirmando(false) };
}

export function DescargarElPlan(que: LoQueSeDescarga) {
  const { confirmando, preparando, hoja, pedir, preparar, dejarlo } = useDescargarElPlan({ ...que, persona: usePersonaDelArea() });
  return (
    <>
      <Pista texto={C.ayuda}>
        <button type="button" className="boton boton--quieto" onClick={pedir} disabled={preparando} aria-busy={preparando} data-descargar-el-plan>
          <Icono nombre="descargar" tamano={18} />
          {preparando ? C.preparando : C.descargar}
        </button>
      </Pista>
      <DialogoDeConfirmacion
        abierto={confirmando}
        titulo={C.conNombresOcultosTitulo}
        textoVolver={C.volver}
        textoConfirmar={C.descargarSinNombres}
        textoEnviando={C.preparando}
        enviando={false}
        onVolver={dejarlo}
        onConfirmar={preparar}
      >
        <p>{C.conNombresOcultos}</p>
      </DialogoDeConfirmacion>
      {hoja ? <HojaDelPlanImpresa hoja={hoja} /> : null}
    </>
  );
}
