'use client';

/**
 * Todo lo que dibuja General, leído una vez para la frase, las bandas, el cuerpo y lo de abajo. Cada parte pide lo suyo recién cuando
 * se ve: los macros, si alguna banda los muestra o si se llegó a su reparto; el año entero de tomas, si la persona las comparte.
 */
import { useCallback, useMemo, useState } from 'react';
import { restarDias } from '../../../../pro/advisees/seguimiento/estado';
import { useElCatalogo } from '../../../datos/catalogo';
import { useSusHabitos } from '../../../datos/contexto';
import { tramosDe, useLaAgenda, useLaLinea, useLoQueCarga, useLoQueComio, useSusSesiones, useSusTomas, type PorTramos, type Tramo } from '../../../datos/seguimiento';
import type { PorQueNo } from '../../../datos/usar-estante';
import type { Area } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { tomasDe, type Toma } from './antropometria';
import { sesionesDe, zonasDelCatalogo, type Sesion, type ZonasDeCadaUno } from './entrenamiento';
import { revisionesDe, TIPOS_DE_REVISION, type Revision } from './hechos';
import type { Muestra, Rango } from './mirada';
import { juntarLoComido, medidasDe, planesDe, type LoComido, type Medida } from './nutricion';
import { juntarLoCargado, type LoCargado } from './registro';

/** Lo que se sabe de cómo llegó una parte. */
export interface ComoLlego {
  readonly leyendo: boolean;
  /** Nada llegó todavía. */
  readonly vacio: boolean;
  readonly falla: PorTramos<unknown>['falla'];
  /** De qué fechas no se sabe todavía qué hay (`sinLeerEn`). */
  readonly sinLeer: readonly Rango[];
  readonly sinActualizar: boolean;
  readonly reintentar: () => void;
}
export const comoLlego = (...partes: readonly PorTramos<unknown>[]): ComoLlego => ({
  leyendo: partes.some((p) => p.leyendo),
  vacio: partes.some((p) => p.tramos.length === 0),
  falla: partes.find((p) => p.falla)?.falla ?? null,
  sinLeer: partes.flatMap((p) => p.faltan),
  sinActualizar: partes.some((p) => p.sinActualizar),
  reintentar: () => partes.forEach((p) => p.reintentar()),
});

export type Agenda = ReturnType<typeof useLaAgenda>['tramos'][number]['valor'];
export interface LosDatos {
  readonly comido: Readonly<Record<Medida, LoComido>>;
  readonly comoComio: Readonly<Record<Medida, ComoLlego>>;
  readonly sesiones: readonly Sesion[];
  readonly comoEntreno: ComoLlego;
  /** La del plan que rige al final de lo leído, con los días que preveía. */
  readonly agendas: readonly NonNullable<Agenda>[];
  readonly tomas: readonly Toma[];
  readonly comoMidio: ComoLlego;
  /** Hay tomas de otro profesional, que no se ven. */
  readonly tomasDeOtros: boolean;
  readonly revisiones: readonly Revision[];
  /** Ya se sabe cuándo fueron, o no se pudo saber. */
  readonly revisionesListas: boolean;
  readonly sinRevisiones: PorQueNo | null;
  readonly releerRevisiones: () => void;
  readonly planes: Readonly<Partial<Record<Area, LoComido['planes']>>>;
  readonly zonas: ZonasDeCadaUno;
  /** Por qué no se sabe qué músculos trabaja cada ejercicio, si no se pudo leer. */
  readonly sinCatalogo: PorQueNo | null;
  /** Hace falta el reparto de los macros: se pide y queda pedido. */
  readonly pedirMacros: () => void;
}

const UN_ANIO = 364;
const juntas = (a: readonly Tramo[], b: readonly Tramo[]): Tramo[] => [...new Map([...a, ...b].map((t) => [t.desde, t])).values()].sort((x, y) => x.desde.localeCompare(y.desde));

/** Con `solo`, se lee nada más que lo de esas áreas: es lo que hace una pestaña. */
export function useLosDatos(rango: Rango, bandas: readonly Muestra[], solo: readonly Area[] | null = null): LosDatos {
  const ficha = useFicha();
  const { areas, hoy, token, sesionPerdida, vuelta } = ficha;
  const { desde, hasta } = rango;
  const [macrosPedidos, setMacrosPedidos] = useState(false);
  // La frase habla de estos días: el último trimestre va siempre, aunque se miren otras fechas.
  const tramos = useMemo(() => juntas(tramosDe({ desde, hasta }, hoy), tramosDe({ desde: hoy, hasta: hoy }, hoy)), [desde, hasta, hoy]);
  const delAnio = useMemo(() => juntas(tramos, tramosDe({ desde: restarDias(hoy, UN_ANIO), hasta: hoy }, hoy)), [tramos, hoy]);
  const seLee = (a: Area): boolean => areas.includes(a) && (solo === null || solo.includes(a));
  const come = seLee('nutricion');
  const entrena = seLee('entrenamiento');
  const mide = seLee('antropometria');
  const pedidas = new Set(bandas.flatMap((b) => (b.area === 'nutricion' ? medidasDe(b.que) : [])));
  const deMacro = (m: Medida) => (come && (macrosPedidos || pedidas.has(m)) ? tramos : null);

  const kcal = useLoQueComio(ficha, 'ENERGY', come ? tramos : null, vuelta);
  const proteinas = useLoQueComio(ficha, 'PROTEIN', deMacro('proteinas'), vuelta);
  const carbohidratos = useLoQueComio(ficha, 'CARBOHYDRATE', deMacro('carbohidratos'), vuelta);
  const grasas = useLoQueComio(ficha, 'FAT', deMacro('grasas'), vuelta);
  const sesiones = useSusSesiones(ficha, entrena ? tramos : null, vuelta);
  const agenda = useLaAgenda(ficha, entrena ? tramos : null, vuelta);
  const tomas = useSusTomas(ficha, mide ? delAnio : null, vuelta);
  const catalogo = useElCatalogo(token, sesionPerdida, entrena).lectura;
  const enElAnio = useMemo(() => ({ desde: desde < restarDias(hoy, UN_ANIO) ? desde : restarDias(hoy, UN_ANIO), hasta: hoy }), [desde, hoy]);
  const { lectura: linea, releer: releerRevisiones } = useLaLinea(ficha, enElAnio, TIPOS_DE_REVISION, vuelta);

  const comido = {
    kcal: useMemo(() => juntarLoComido(kcal.tramos.map((t) => t.valor)), [kcal.tramos]),
    proteinas: useMemo(() => juntarLoComido(proteinas.tramos.map((t) => t.valor)), [proteinas.tramos]),
    carbohidratos: useMemo(() => juntarLoComido(carbohidratos.tramos.map((t) => t.valor)), [carbohidratos.tramos]),
    grasas: useMemo(() => juntarLoComido(grasas.tramos.map((t) => t.valor)), [grasas.tramos]),
  };
  const ejercicios = catalogo.tipo === 'lista' ? catalogo.valor.ejercicios : null;
  const lasSesiones = useMemo(
    () =>
      sesionesDe(
        sesiones.tramos.flatMap((t) => t.valor.registeredExecutions),
        ejercicios ?? [],
      ),
    [sesiones.tramos, ejercicios],
  );
  const zonas = useMemo(() => zonasDelCatalogo(ejercicios ?? []), [ejercicios]);
  const lasTomas = useMemo(() => tomasDe(tomas.tramos.map((t) => t.valor)), [tomas.tramos]);
  const agendas = useMemo(() => agenda.tramos.flatMap((t) => t.valor ?? []), [agenda.tramos]);
  const planesDeEntrenamiento = useMemo(() => planesDe(agendas.map((a) => a.planVersions)), [agendas]);
  const revisiones = useMemo(() => (linea.tipo === 'lista' ? revisionesDe(linea.valor.entradas) : []), [linea]);
  const planes = useMemo(() => ({ ...(come ? { nutricion: comido.kcal.planes } : {}), ...(entrena ? { entrenamiento: planesDeEntrenamiento } : {}) }), [come, entrena, comido.kcal.planes, planesDeEntrenamiento]);
  return {
    comido,
    comoComio: { kcal: comoLlego(kcal), proteinas: comoLlego(proteinas), carbohidratos: comoLlego(carbohidratos), grasas: comoLlego(grasas) },
    sesiones: lasSesiones,
    // Sin la agenda faltan los días previstos: las sesiones están igual.
    comoEntreno: { ...comoLlego(sesiones, agenda), sinLeer: sesiones.faltan },
    agendas,
    tomas: lasTomas,
    comoMidio: comoLlego(tomas),
    tomasDeOtros: tomas.tramos.some((t) => t.valor.partialView),
    revisiones,
    revisionesListas: linea.tipo !== 'cargando',
    sinRevisiones: linea.tipo === 'falla' ? linea.motivo : null,
    releerRevisiones: useCallback(() => releerRevisiones(), [releerRevisiones]),
    planes,
    zonas,
    sinCatalogo: catalogo.tipo === 'falla' ? catalogo.motivo : null,
    pedirMacros: useCallback(() => setMacrosPedidos(true), []),
  };
}

/**
 * Lo que carga cada día en su app. Aparte de lo demás porque depende de otro permiso (que comparta sus hábitos) y se pide recién cuando
 * algo lo muestra: con `rango: null`, nada.
 */
export function useLoCargado(rango: Rango | null): LoCargado & { /** `null`, todavía no se sabe. */ readonly comparte: boolean | null; readonly como: ComoLlego } {
  const ficha = useFicha();
  const { hoy, vuelta } = ficha;
  const { lectura, releer } = useSusHabitos(ficha, rango !== null);
  const comparte = lectura.tipo === 'lista' ? lectura.valor.sabe.receives : null;
  const tramos = useMemo(() => (rango && comparte ? tramosDe(rango, hoy) : null), [rango, comparte, hoy]);
  const lo = useLoQueCarga(ficha, tramos, vuelta);
  const cargado = useMemo(() => juntarLoCargado(lo.tramos.map((t) => t.valor)), [lo.tramos]);
  const como = comoLlego(lo);
  return {
    ...cargado,
    comparte: comparte && lo.tramos.some((t) => t.valor === null) ? false : comparte,
    // Sin saber si los comparte tampoco se sabe si hay algo: se dice, en vez de callarlo.
    como: lectura.tipo === 'falla' ? { ...como, falla: { motivo: lectura.motivo, tramos: [] }, reintentar: () => releer() } : como,
  };
}
