'use client';

/**
 * Lo que las revisiones y la bitácora miran de una persona, leído una sola vez para las dos: el seguimiento de cada área, las versiones
 * del plan y del objetivo, y lo que comió y entrenó en el tiempo que se mira (`datos/revisiones.ts`).
 * - **Las revisiones mandan:** con ellas ya se dibuja. Lo demás llega después, y si no se pudo leer se dice sin taparlas.
 * - **El tiempo que se mira sale de ellas** y de desde cuándo la acompañás: hasta tenerlas no se pide ninguna serie, así no se piden dos
 *   veces.
 */
import { fechaCivil } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { useElSeguimiento, useLoQueComio, useLoQueEntreno, useLoQueRigio, type DeQuien, type LoQueRigio } from '../../../datos/revisiones';
import { useAlVolver } from '../../../piezas/usar-al-volver';
import type { FichaAbierta } from '../usar-ficha';
import { areasDelTablero } from '../../lectura';
import { AREAS_CON_REVISION, comoEsta, juntas, laQueRige, type AreaConRevision, type ComoEsta, type Mirando, type RevisionHecha, type Seguimiento } from './lectura';
import { losEscalones, losQueSeMiran, type EjercicioQueSeMira } from './series';
import { elTramo, tramosDe, type Tramo } from './tiempo';
import { useLaUltimaSerie } from './usar-la-ultima-serie';

export type LoLeido = ReturnType<typeof useLoLeido>;

export function useLoLeido(ficha: FichaAbierta, mirando: Mirando) {
  const { token, sesionPerdida, id, zona, hoy, areas, persona, tablero } = ficha;
  const quien = useMemo<DeQuien>(() => ({ token, sesionPerdida, id, zona }), [token, sesionPerdida, id, zona]);
  const [conNutricion, conEntrenamiento] = [areas.includes('nutricion'), areas.includes('entrenamiento')];

  const nutricion = useElSeguimiento(quien, 'nutricion', conNutricion);
  const entrenamiento = useElSeguimiento(quien, 'entrenamiento', conEntrenamiento);
  const { enSilencio: deNutricion } = nutricion;
  const { enSilencio: deEntrenamiento } = entrenamiento;
  useAlVolver(
    useCallback(() => {
      deNutricion();
      deEntrenamiento();
    }, [deNutricion, deEntrenamiento]),
  );
  const rigioNutricion = useLoQueRigio(quien, 'nutricion', conNutricion);
  const rigioEntrenamiento = useLoQueRigio(quien, 'entrenamiento', conEntrenamiento);

  const [n, e] = [nutricion.lectura, entrenamiento.lectura];
  const pidiendo = (conNutricion && n.tipo === 'cargando') || (conEntrenamiento && e.tipo === 'cargando');
  const seguimientos = useMemo<readonly Seguimiento[]>(() => [...(conNutricion && n.tipo === 'lista' ? [n.valor] : []), ...(conEntrenamiento && e.tipo === 'lista' ? [e.valor] : [])], [conNutricion, conEntrenamiento, n, e]);
  const todas = useMemo<readonly RevisionHecha[]>(() => juntas(seguimientos), [seguimientos]);
  const estados = useMemo<readonly ComoEsta[]>(() => {
    const hilos = areasDelTablero(tablero, persona.pendientes, hoy, zona).map((a) => a.hilo);
    const { nutrition, training } = tablero.domains;
    return seguimientos.map((s) => {
      const revision = hilos.find((h) => h.area === s.area)?.revision ?? null;
      // Con una sin aplicar el hilo dice esa, y no la fecha que sigue rigiendo.
      const dominio = s.area === 'nutricion' ? nutrition : training;
      const acordada = revision?.como === 'sin-aplicar' ? laQueRige(s, (dominio.available && dominio.summary?.activePlan?.nextReviewAt) || null) : (revision?.dia ?? null);
      return comoEsta(s, acordada, hoy);
    });
  }, [seguimientos, tablero, persona.pendientes, hoy, zona]);

  const desde = persona.conVosDesde ? fechaCivil(persona.conVosDesde, zona) : null;
  const comienzo = useMemo(() => [desde, todas.at(-1)?.dia ?? null].filter((d) => d !== null).sort()[0] ?? null, [desde, todas]);
  const tramos = useMemo(() => tramosDe(comienzo, hoy), [comienzo, hoy]);
  const tramo: Tramo = elTramo(tramos, mirando.tramo);
  /** Sin un seguimiento empezado no hay nada que poner al lado: no se pide. */
  const seMira = (area: AreaConRevision): boolean => !pidiendo && (seguimientos.find((s) => s.area === area)?.estado ?? null) !== null;

  const kcal = useLoQueComio(quien, seMira('nutricion') ? tramo : null, 'ENERGY');
  const entreno = useLoQueEntreno(quien, seMira('entrenamiento') ? tramo : null);
  const objetivo = seguimientos.find((s) => s.area === 'entrenamiento')?.objetivo ?? null;
  const ejercicios = useMemo<readonly EjercicioQueSeMira[]>(() => (entreno.lectura.tipo === 'lista' ? losQueSeMiran(entreno.lectura.valor.ejercicios, objetivo) : []), [entreno.lectura, objetivo]);
  const ejercicio = ejercicios.find((x) => x.clave === mirando.ejercicio) ?? ejercicios[0] ?? null;
  const series = useLaUltimaSerie(quien, tramo, ejercicio, 'de-nuevo');

  const deLasComidas = useMemo(() => (kcal.lectura.tipo === 'lista' ? { puntos: kcal.lectura.valor.puntos, objetivo: losEscalones(kcal.lectura.valor.objetivo) } : null), [kcal.lectura]);
  const rigio = useMemo<Readonly<Record<AreaConRevision, LoQueRigio | null>>>(
    () => ({ nutricion: rigioNutricion.lectura.tipo === 'lista' ? rigioNutricion.lectura.valor : null, entrenamiento: rigioEntrenamiento.lectura.tipo === 'lista' ? rigioEntrenamiento.lectura.valor : null }),
    [rigioNutricion.lectura, rigioEntrenamiento.lectura],
  );

  return {
    quien,
    hoy,
    areas: AREAS_CON_REVISION.filter((a) => areas.includes(a)),
    /** El peso sale de sus tomas. */
    verAntropometria: areas.includes('antropometria'),
    /** Las dos áreas se piden juntas: hasta que contestan las dos no se sabe qué va primero. */
    pidiendo,
    seguimientos,
    estados,
    /** De la más nueva a la más vieja, de las áreas que se ven. */
    todas,
    /** El área que no se pudo leer, con cómo reintentar. */
    fallas: [
      ...(conNutricion && n.tipo === 'falla' ? [{ area: 'nutricion' as const, motivo: n.motivo, reintentar: () => nutricion.releer() }] : []),
      ...(conEntrenamiento && e.tipo === 'falla' ? [{ area: 'entrenamiento' as const, motivo: e.motivo, reintentar: () => entrenamiento.releer() }] : []),
    ],
    sinActualizar: (n.tipo === 'lista' && n.sinActualizar) || (e.tipo === 'lista' && e.sinActualizar) || false,
    releer: () => {
      nutricion.releer(true);
      entrenamiento.releer(true);
    },
    /** Después de un cambio propio: lo que ya se ve queda mientras llega lo nuevo, con el plan y el objetivo que haya dejado. */
    releerEnSilencio: () => {
      deNutricion();
      deEntrenamiento();
      rigioNutricion.releer(true);
      rigioEntrenamiento.releer(true);
    },
    /** Desde cuándo hay algo; el dibujo puede empezar antes, para que haya lugar. */
    comienzo,
    tramos,
    tramo,
    rigio,
    /** Las versiones que no se pudieron leer: de esas no se sabe en qué quedaron. */
    rigioSinLeer: [...(conNutricion && rigioNutricion.lectura.tipo === 'falla' ? [rigioNutricion] : []), ...(conEntrenamiento && rigioEntrenamiento.lectura.tipo === 'falla' ? [rigioEntrenamiento] : [])].map((r) => () => r.releer()),
    /** Las calorías de cada día. `null`: todavía no, o no se pudo (`kcalSinLeer`). */
    kcal: deLasComidas,
    kcalSinLeer: kcal.lectura.tipo === 'falla' ? { motivo: kcal.lectura.motivo, reintentar: () => kcal.releer() } : null,
    ejercicios,
    ejercicio,
    /** Falso mientras no se sabe qué ejercicios hizo. */
    ejerciciosLeidos: entreno.lectura.tipo === 'lista',
    /** La carga de su última serie, sesión por sesión. */
    carga: series.serie?.carga.puntos ?? null,
    cargaSinLeer: entreno.lectura.tipo === 'falla' ? { motivo: entreno.lectura.motivo, reintentar: () => entreno.releer() } : series.lectura.tipo === 'falla' ? { motivo: series.lectura.motivo, reintentar: () => series.releer() } : null,
    /** Hay registros de otro profesional que no se ven ni se suman. */
    parcial: (kcal.lectura.tipo === 'lista' && kcal.lectura.valor.parcial) || (entreno.lectura.tipo === 'lista' && entreno.lectura.valor.parcial) || false,
  };
}
