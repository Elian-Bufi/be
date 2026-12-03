'use client';

/**
 * Pestaña Entrenamiento del workspace (B10-06 §1). Cuatro secciones: Resumen / Plan / Ejecuciones / Revisiones. Nunca
 * «Evaluaciones / Objetivos / Bloques / Microciclos / Sesiones / Series / RMs» como módulos globales desconectados
 * (B10-06:77-89): la evaluación y el objetivo viven en Resumen, la jerarquía del plan en Plan.
 * - Cada vista pregunta a la API: el PDP decide en cada lectura, sin caché (08 §27.3).
 * - 404 = no hay nada que mostrar, con el mismo texto neutral para inexistente, ajeno, de otro alcance o revocado.
 * - Una **escritura** denegada retira el contenido de toda la pestaña, no solo la acción: si el asesorado revocó el
 *   acceso, «siguiente operación deny → UI limpia contenido» (B10-06:1145-1148; S10-TRN-09).
 * - La vista activa vive en la URL (`vista=`).
 *
 * WP-ESCRITORIO-AREAS (parte 0): el encabezado es el marco del área, común a las cuatro (`MarcoDelArea`). La tercera
 * sección se lee «Registros», como en Nutrición (C-65); su clave en la URL sigue siendo `ejecuciones` (F-03).
 * Desde la parte 2, lo que Registros elige (el período, la vista, los filtros y la sesión abierta) vive en la dirección,
 * como en Nutrición: «Actualizar» vuelve a leer sin perderlo. Al cambiar de sección no se lleva.
 */
import { COPY_PISTAS, COPY_ENTRENAMIENTO, RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO } from '@be/domain';
import { BotonVerElRecorrido, RecorridoGuiado, useRecorridoGuiado } from '../../../../components/recorrido-guiado';
import { usePathname, useSearchParams } from 'next/navigation';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Resultado } from '../../../../lib/api';
import { useEspacioProfesional } from '../../espacio-profesional';
import { EstadoDeLecturaDelArea, MarcoDelArea, NoDisponibleEnElArea } from '../marco-del-area';
import { ConLaNotacionDeLaPersona } from '../notacion-del-esfuerzo';
import { conVolver, useRetornoALaFicha } from '../retorno-y-preparacion';
import { SelectorDelPeriodoDelResumen, usePeriodoDelResumen } from '../resumen-del-area/marco-del-resumen';
import { hrefConCambios } from '../seguimiento/estado';
import { AyudaDeRevisiones } from '../ayuda-de-revisiones';
import { AyudaDeRegistrosDeEntrenamiento } from './ayuda-de-registros';
import { AyudaDelPlanDeEntrenamiento } from './ayuda-del-plan';
import { VistaDeEjecuciones } from './ejecuciones';
import { VistaDePlan } from './plan';
import { VistaDeResumen } from './resumen';
import { VistaDeRevisiones } from './revisiones';

export const VISTAS = [
  { clave: 'resumen', texto: COPY_ENTRENAMIENTO.resumen, icono: 'resumen', pista: COPY_PISTAS.secciones.resumen },
  { clave: 'plan', texto: COPY_ENTRENAMIENTO.plan, icono: 'plan', pista: COPY_PISTAS.secciones.plan },
  { clave: 'ejecuciones', texto: COPY_ENTRENAMIENTO.ejecuciones, icono: 'lista', pista: COPY_PISTAS.secciones.registrosDeSesiones },
  { clave: 'revisiones', texto: COPY_ENTRENAMIENTO.revisiones, icono: 'revision', pista: COPY_PISTAS.secciones.revisiones },
] as const;
export type Vista = (typeof VISTAS)[number]['clave'];

export interface ContextoDeEntrenamiento {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** `true` si una escritura recibió el 404 no revelador: la pestaña pasa a «no disponible» entera. */
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly irA: (vista: Vista) => void;
  /** Lo que la sección tiene elegido, en la dirección: el período, la vista con nombre, lo que está abierto. */
  readonly parametros: { get(clave: string): string | null };
  /** Cambia parámetros de la dirección sin salir de la sección: `null` quita el parámetro; lo demás se conserva. */
  readonly ir: (cambios: Readonly<Record<string, string | null>>, opciones?: { readonly agregarAlHistorial?: boolean }) => void;
  /** La dirección de una sección (con el camino de vuelta a la ficha): las piezas del Resumen llevan a su sección. */
  readonly href: (vista: string, extra?: Readonly<Record<string, string>>) => string;
}

const Contexto = createContext<ContextoDeEntrenamiento | null>(null);

export function useEntrenamiento(): ContextoDeEntrenamiento {
  const c = useContext(Contexto);
  if (!c) throw new Error('useEntrenamiento fuera de la pestaña Entrenamiento');
  return c;
}

/**
 * PLT (DL-182): lo que lee el editor de Entrenamiento y sus piezas (el ejercicio, el catálogo), con o sin una persona. El
 * plan de una persona lo provee esta pestaña, con su `asesoradoId`; la preparación de una plantilla, su página, sin
 * persona (`asesoradoId: null`): lo que depende de la persona (la fuerza estimada, «La vez pasada», lo que hizo en el
 * buscador) no se pide.
 */
export interface ContextoDelEditorDeEntrenamiento {
  readonly token: string;
  /** La persona del plan; `null` en el editor de una plantilla. */
  readonly asesoradoId: string | null;
  readonly sesionPerdida: ContextoDeEntrenamiento['sesionPerdida'];
  readonly accesoRetirado: ContextoDeEntrenamiento['accesoRetirado'];
  readonly parametros: ContextoDeEntrenamiento['parametros'];
  readonly ir: ContextoDeEntrenamiento['ir'];
}

const ContextoSinPersona = createContext<ContextoDelEditorDeEntrenamiento | null>(null);

/** PLT: el editor sin persona (la preparación de una plantilla). */
export const ProveedorDelEditorSinPersona = ContextoSinPersona.Provider;

/** El contexto del editor: el de la plantilla, si lo hay; si no, el de la pestaña Entrenamiento de la persona. */
export function useEditorDeEntrenamiento(): ContextoDelEditorDeEntrenamiento {
  const sinPersona = useContext(ContextoSinPersona);
  const conPersona = useContext(Contexto);
  const c = sinPersona ?? conPersona;
  if (!c) throw new Error('useEditorDeEntrenamiento fuera de la pestaña Entrenamiento y de una plantilla');
  return c;
}

/** Texto neutral del 404 del profesional (10-B10:407). Es el del marco del área, que vuelve a preguntar el acceso. */
export const NoDisponible = NoDisponibleEnElArea;

/** Resultado de una lectura de la vista: 404 → neutral; otra falla → su motivo y «Reintentar». */
export const EstadoDeLectura = EstadoDeLecturaDelArea;

export function Entrenamiento() {
  const parametros = useSearchParams();
  const id = parametros.get('id') ?? '';
  const vistaPedida = parametros.get('vista');
  const vista: Vista = VISTAS.some((v) => v.clave === vistaPedida) ? (vistaPedida as Vista) : 'resumen';
  const ruta = usePathname();
  const sesion = useEspacioProfesional(`/pro/advisees/training?id=${id}`);
  const { token, sesionPerdida } = sesion;

  const retorno = useRetornoALaFicha(id);
  const irA = useCallback((v: Vista) => cambiarLaDireccion(conVolver(`${ruta}?id=${encodeURIComponent(id)}&vista=${v}`, retorno.valor)), [ruta, id, retorno.valor]);
  const [retirado, setRetirado] = useState(false);
  const accesoRetirado = useCallback((r: Resultado<unknown>) => {
    if (r.ok || r.tipo !== 'API' || r.codigo !== 'RESOURCE_NOT_FOUND') return false;
    setRetirado(true);
    return true;
  }, []);
  const volverALeer = useCallback(() => setRetirado(false), []);
  const enLaDireccion = parametros.toString();
  const ir = useCallback(
    (cambios: Readonly<Record<string, string | null>>, opciones?: { readonly agregarAlHistorial?: boolean }) => {
      const destino = hrefConCambios(ruta, new URLSearchParams(enLaDireccion), cambios);
      // Sin pedido al servidor: sin conexión, el enrutador navegaba a la página de error del navegador (bloque 3).
      cambiarLaDireccion(destino, { agregarAlHistorial: opciones?.agregarAlHistorial });
    },
    [ruta, enLaDireccion],
  );
  const href = useCallback(
    (v: string, extra?: Readonly<Record<string, string>>) =>
      conVolver(
        `${ruta}?id=${encodeURIComponent(id)}&vista=${v}${Object.entries(extra ?? {})
          .map(([k, x]) => `&${encodeURIComponent(k)}=${encodeURIComponent(x)}`)
          .join('')}`,
        retorno.valor,
      ),
    [ruta, id, retorno.valor],
  );
  const contexto = useMemo(
    () => (token ? { token, asesoradoId: id, sesionPerdida, accesoRetirado, irA, parametros, ir, href } : null),
    [token, id, sesionPerdida, accesoRetirado, irA, parametros, ir, href],
  );
  // El período del Resumen (DL-221, decisión 1): el de la ficha, a la derecha de las secciones.
  const periodoDelResumen = usePeriodoDelResumen(parametros);
  // La presentación de la primera vez (Dirección, 1/12): el recorrido del Resumen aparece solo la primera vez que se abre
  // el Resumen de Entrenamiento, cuando terminó de leer (`alQuedarListo`). «Ver el recorrido» va en el lugar de la ayuda.
  // En el plan no se pide: ahí está el del editor (`training-plan-editor`).
  const [resumenListo, setResumenListo] = useState(false);
  const alQuedarListo = useCallback(() => setResumenListo(true), []);
  const recorrido = useRecorridoGuiado('training-summary', vista === 'resumen' && resumenListo && !retirado);

  return (
    <MarcoDelArea
      alcance="ENTRENAMIENTO"
      titulo={COPY_ENTRENAMIENTO.pestana}
      etiqueta="Secciones de Entrenamiento"
      id={id}
      sesion={sesion}
      retorno={retorno}
      vistas={VISTAS}
      vista={vista}
      href={(clave) => conVolver(`${ruta}?id=${encodeURIComponent(id)}&vista=${clave}`, retorno.valor)}
      retirado={retirado}
      onActualizar={volverALeer}
      // Registros (parte 2), Plan (parte 8) y Revisiones (parte 10) ya están recompuestas: usan todo el ancho y tienen su ayuda.
      ancho={vista === 'ejecuciones' || vista === 'plan' || vista === 'revisiones' || vista === 'resumen'}
      ayuda={
        vista === 'ejecuciones' ? (
          <AyudaDeRegistrosDeEntrenamiento />
        ) : vista === 'plan' ? (
          <AyudaDelPlanDeEntrenamiento />
        ) : vista === 'revisiones' ? (
          <AyudaDeRevisiones area="ENTRENAMIENTO" />
        ) : (
          <>
            <SelectorDelPeriodoDelResumen periodo={periodoDelResumen} onElegir={(n) => ir({ p: `s${n}` })} />
            <BotonVerElRecorrido alTocar={recorrido.abrir} />
          </>
        )
      }
    >
      {/* El recorrido guiado del Resumen, sobre todo lo demás (va en un portal). */}
      <RecorridoGuiado definicion={RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO} abierto={recorrido.abierto} alCerrar={recorrido.cerrar} />
      {contexto ? (
        <Contexto.Provider value={contexto}>
          {/* DL-192: lo de la persona se lee en la notación de su plan (RIR o RPE); el editor la cambia por la del borrador. */}
          <ConLaNotacionDeLaPersona token={contexto.token} asesoradoId={contexto.asesoradoId} clave={vista}>
            {vista === 'resumen' ? <VistaDeResumen alQuedarListo={alQuedarListo} /> : null}
            {vista === 'plan' ? <VistaDePlan /> : null}
            {vista === 'ejecuciones' ? <VistaDeEjecuciones /> : null}
            {vista === 'revisiones' ? <VistaDeRevisiones /> : null}
          </ConLaNotacionDeLaPersona>
        </Contexto.Provider>
      ) : null}
    </MarcoDelArea>
  );
}
