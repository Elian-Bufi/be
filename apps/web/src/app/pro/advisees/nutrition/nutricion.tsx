'use client';

/**
 * Pestaña Nutrición del workspace (B10-05). Navegación local Resumen / Plan / Registros / Revisiones (B05:124-131); nunca
 * «Evaluaciones / Objetivos / Planes / Comidas / Adherencia» como navegación global (B05:135-145).
 * - Cada vista pregunta a la API: el PDP decide en cada lectura, sin caché (08 §27.3).
 * - 404 = no hay nada que mostrar, con el texto neutral de siempre (UC-I02 E05; 10-B10:407): el mismo para un asesorado
 *   inexistente, ajeno, de otro alcance o que revocó.
 * - Una **escritura** denegada retira el contenido de toda la pestaña, no solo la acción: si el asesorado revocó el
 *   acceso, «siguiente operación deny → UI limpia contenido» (B10-06:1145-1148; DL-091 punto 1).
 * - La vista activa vive en la URL (`vista=`), así «Actualizar» y volver atrás la conservan.
 *
 * WP-ESCRITORIO-AREAS (parte 0): el encabezado es el marco del área, común a las cuatro (`MarcoDelArea`): el camino de
 * vuelta a la ficha, de quién es, el acceso actual de Nutrición, «Actualizar» con la hora y las secciones con su ícono.
 * Desde la parte 1, lo que una sección elige (el período, la vista, lo que está abierto) vive en la dirección, como en la
 * ficha: «Actualizar» vuelve a leer sin perderlo, y volver atrás lo recupera. Al cambiar de sección no se lleva.
 */
import { COPY_PISTAS, COPY_NUTRICION, RECORRIDO_DEL_RESUMEN_DE_NUTRICION } from '@be/domain';
import { BotonVerElRecorrido, RecorridoGuiado, useRecorridoGuiado } from '../../../../components/recorrido-guiado';
import { usePathname, useSearchParams } from 'next/navigation';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Resultado } from '../../../../lib/api';
import { useEspacioProfesional } from '../../espacio-profesional';
import { EstadoDeLecturaDelArea, MarcoDelArea, NoDisponibleEnElArea } from '../marco-del-area';
import { conVolver, useRetornoALaFicha } from '../retorno-y-preparacion';
import { hrefConCambios } from '../seguimiento/estado';
import { AyudaDeRevisiones } from '../ayuda-de-revisiones';
import { AyudaDeRegistros } from './ayuda-de-registros';
import { AyudaDelPlan } from './ayuda-del-plan';
import { VistaDePlan } from './plan';
import { VistaDeRegistros } from './registros';
import { VistaDeResumen } from './resumen';
import { VistaDeRevisiones } from './revisiones';
import { SelectorDelPeriodoDelResumen, usePeriodoDelResumen } from '../resumen-del-area/marco-del-resumen';

export const VISTAS = [
  { clave: 'resumen', texto: COPY_NUTRICION.resumen, icono: 'resumen', pista: COPY_PISTAS.secciones.resumen },
  { clave: 'plan', texto: 'Plan', icono: 'plan', pista: COPY_PISTAS.secciones.plan },
  { clave: 'registros', texto: COPY_NUTRICION.registros, icono: 'lista', pista: COPY_PISTAS.secciones.registrosDeComidas },
  { clave: 'revisiones', texto: COPY_NUTRICION.revisiones, icono: 'revision', pista: COPY_PISTAS.secciones.revisiones },
] as const;
export type Vista = (typeof VISTAS)[number]['clave'];

export interface ContextoDeNutricion {
  readonly token: string;
  readonly asesoradoId: string;
  /** Verdadero si la respuesta cerró la sesión (la UI ya redirige). */
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** `true` si una escritura recibió el 404 no revelador: la pestaña pasa a «no disponible» entera. */
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly irA: (vista: Vista) => void;
  /** Los parámetros de la dirección: ahí vive lo que la sección elige. Solo identificadores, enumerados y fechas. */
  readonly parametros: { get(clave: string): string | null };
  /**
   * Cambia parámetros de la dirección sin salir de la sección; `null` quita uno. Por defecto reemplaza la entrada del
   * historial; con `agregarAlHistorial`, volver atrás recupera el estado anterior.
   */
  readonly ir: (cambios: Readonly<Record<string, string | null>>, opciones?: { readonly agregarAlHistorial?: boolean }) => void;
  /** La dirección de una sección (con el camino de vuelta a la ficha): las piezas del Resumen llevan a su sección. */
  readonly href: (vista: string, extra?: Readonly<Record<string, string>>) => string;
}

const Contexto = createContext<ContextoDeNutricion | null>(null);

export function useNutricion(): ContextoDeNutricion {
  const c = useContext(Contexto);
  if (!c) throw new Error('useNutricion fuera de la pestaña Nutrición');
  return c;
}

/** Texto neutral del 404 del profesional (10-B10:407). Es el del marco del área, que vuelve a preguntar el acceso. */
export const NoDisponible = NoDisponibleEnElArea;

/** Resultado de una lectura de la vista: 404 → neutral; otra falla → su motivo y «Reintentar». */
export const EstadoDeLectura = EstadoDeLecturaDelArea;

export function Nutricion() {
  const parametros = useSearchParams();
  const id = parametros.get('id') ?? '';
  const vistaPedida = parametros.get('vista');
  const vista: Vista = VISTAS.some((v) => v.clave === vistaPedida) ? (vistaPedida as Vista) : 'resumen';
  const ruta = usePathname();
  const sesion = useEspacioProfesional(`/pro/advisees/nutrition?id=${id}`);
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
    (v: string, extra?: Readonly<Record<string, string>>) => {
      const masParametros = Object.entries(extra ?? {})
        .map(([k, x]) => `&${encodeURIComponent(k)}=${encodeURIComponent(x)}`)
        .join('');
      // El peso del Resumen lleva a la Evolución de Antropometría, con el mismo camino de vuelta a la ficha.
      if (v === 'evolucion-antropometria') return conVolver(`/pro/advisees/anthropometry?id=${encodeURIComponent(id)}&vista=evolucion`, retorno.valor);
      return conVolver(`${ruta}?id=${encodeURIComponent(id)}&vista=${v}${masParametros}`, retorno.valor);
    },
    [ruta, id, retorno.valor],
  );
  const contexto = useMemo(
    () => (token ? { token, asesoradoId: id, sesionPerdida, accesoRetirado, irA, parametros, ir, href } : null),
    [token, id, sesionPerdida, accesoRetirado, irA, parametros, ir, href],
  );
  // El período del Resumen (DL-221, decisión 1): el de la ficha, a la derecha de las secciones.
  const periodoDelResumen = usePeriodoDelResumen(parametros);
  // La presentación de la primera vez (Dirección, 1/12): el recorrido del Resumen aparece solo la primera vez que se abre
  // el Resumen de Nutrición, cuando terminó de leer (`alQuedarListo`). «Ver el recorrido» va en el lugar de la ayuda.
  const [resumenListo, setResumenListo] = useState(false);
  const alQuedarListo = useCallback(() => setResumenListo(true), []);
  const recorrido = useRecorridoGuiado('nutrition-summary', vista === 'resumen' && resumenListo && !retirado);

  return (
    <MarcoDelArea
      alcance="NUTRICION"
      titulo={COPY_NUTRICION.pestana}
      etiqueta="Secciones de Nutrición"
      id={id}
      sesion={sesion}
      retorno={retorno}
      vistas={VISTAS}
      vista={vista}
      href={(clave) => conVolver(`${ruta}?id=${encodeURIComponent(id)}&vista=${clave}`, retorno.valor)}
      retirado={retirado}
      onActualizar={volverALeer}
      // Plan, Registros y Revisiones ya están recompuestas: usan todo el ancho y tienen su ayuda. Resumen conserva el suyo.
      ancho={vista === 'registros' || vista === 'plan' || vista === 'revisiones' || vista === 'resumen'}
      ayuda={
        vista === 'registros' ? (
          <AyudaDeRegistros />
        ) : vista === 'plan' ? (
          <AyudaDelPlan />
        ) : vista === 'revisiones' ? (
          <AyudaDeRevisiones area="NUTRICION" />
        ) : (
          <>
            <SelectorDelPeriodoDelResumen periodo={periodoDelResumen} onElegir={(n) => ir({ p: `s${n}` })} />
            <BotonVerElRecorrido alTocar={recorrido.abrir} />
          </>
        )
      }
    >
      {contexto ? (
        <Contexto.Provider value={contexto}>
          {vista === 'resumen' ? <VistaDeResumen alQuedarListo={alQuedarListo} /> : null}
          {vista === 'plan' ? <VistaDePlan /> : null}
          {vista === 'registros' ? <VistaDeRegistros /> : null}
          {vista === 'revisiones' ? <VistaDeRevisiones /> : null}
        </Contexto.Provider>
      ) : null}
      {/* El recorrido guiado del Resumen, sobre todo lo demás (va en un portal). */}
      <RecorridoGuiado definicion={RECORRIDO_DEL_RESUMEN_DE_NUTRICION} abierto={recorrido.abierto} alCerrar={recorrido.cerrar} />
    </MarcoDelArea>
  );
}
