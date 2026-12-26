'use client';

/**
 * Lo que pasaba en el período de una revisión, dibujado y con el de la anterior al lado.
 * - **Nutrición:** las calorías, los tres macros juntos o uno solo: la media de cada semana, cada día y su objetivo.
 *   **Entrenamiento:** la carga del ejercicio que se elija, con su foto, sesión por sesión.
 * - **Se lee con lo registrado hoy:** si algo se corrigió después, acá ya está corregido. Se dice, porque lo que se decidió se decidió con
 *   lo de ese día.
 * - **Lo que ya se leyó para la lista se usa;** los macros se piden recién al elegirlos y solo de esas semanas.
 */
import { cantidad, numero, sumarDias } from '@be/domain';
import { useMemo, useState } from 'react';
import { nombreDelTramo as nombreDeLaSemana } from '../../../../pro/advisees/graficos/nutricion/por-semana';
import { useLosEjercicios } from '../../../datos/plantillas';
import { useLoQueComio, useSuCarga, useSuPeso, useSusSesiones } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { Grafico, type LoQueSeLee } from './grafico';
import type { RevisionHecha } from './lectura';
import {
  barrasDe,
  comidasFrenteAFrente,
  enSuUnidad,
  escalaDeBarras,
  escalaDeLinea,
  laLinea,
  lasSemanas,
  lineaEnPalabras,
  losDias,
  losDiasEnPalabras,
  losEscalones,
  MACROS_DE_LA_SERIE,
  NOMBRE_DE_LA_METRICA,
  puntosDe,
  semanasEnPalabras,
  sesionesFrenteAFrente,
  SIN_MEDIA,
  TONO_DE_LA_METRICA,
  tramosDeLaLinea,
  type EjercicioQueSeMira,
  type FrenteAFrente,
  type Metrica,
} from './series';
import { adentro, delAl, ejeDe, elDiaCorto, type Tramo } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

/** Lo que se ve alrededor del período, en días. */
const ALREDEDOR = 21;
type Vista = 'ENERGY' | 'MACROS' | (typeof MACROS_DE_LA_SERIE)[number];
const VISTAS: readonly { readonly valor: Vista; readonly texto: string }[] = [
  { valor: 'ENERGY', texto: 'Calorías' },
  { valor: 'MACROS', texto: 'Los tres macros' },
  ...MACROS_DE_LA_SERIE.map((m) => ({ valor: m, texto: NOMBRE_DE_LA_METRICA[m] })),
];

/** Lo que se elige mirar queda al pasar de una revisión a otra. */
export function useQueSeMira() {
  const [vista, elegirVista] = useState<Vista>('ENERGY');
  const [ejercicio, elegirEjercicio] = useState<string | null>(null);
  return { vista, elegirVista, ejercicio, elegirEjercicio };
}

interface DeUnaRevision {
  readonly leido: LoLeido;
  readonly revision: RevisionHecha;
  /** La que se hizo antes en su área. */
  readonly previa: RevisionHecha | null;
  readonly mira: ReturnType<typeof useQueSeMira>;
}

export function LoQuePasaba(props: DeUnaRevision) {
  const { leido, revision: r, previa } = props;
  const { ventana, entre } = useMemo(() => {
    const desde = sumarDias(r.periodo.desde, -ALREDEDOR);
    const hasta = sumarDias(r.periodo.hasta, ALREDEDOR);
    const v: Tramo = { desde: previa && previa.periodo.desde < desde ? previa.periodo.desde : desde, hasta: hasta > leido.hoy ? leido.hoy : hasta };
    // Lo que ya se leyó para la lista alcanza, si la contiene. Lo de antes de empezar a acompañarla no se pide aparte.
    return { ventana: v, entre: adentro(leido.tramo, r.periodo.desde) && adentro(leido.tramo, r.periodo.hasta) ? leido.tramo : v };
  }, [r.periodo, previa, leido.hoy, leido.tramo]);
  return r.area === 'nutricion' ? <LasComidas {...props} ventana={ventana} entre={entre} /> : <ElEntrenamiento {...props} ventana={ventana} entre={entre} />;
}

type ConSuTiempo = DeUnaRevision & { readonly ventana: Tramo; readonly entre: Tramo };

function LasComidas({ leido, revision: r, previa, mira, ventana, entre }: ConSuTiempo) {
  const { quien, hoy } = leido;
  const { vista } = mira;
  const kcal = useLoQueComio(quien, entre, 'ENERGY', 'si-falta');
  const pide = (m: Metrica): Tramo | null => (vista === 'MACROS' || vista === m ? ventana : null);
  const proteinas = useLoQueComio(quien, pide('PROTEIN'), 'PROTEIN', 'si-falta');
  const carbohidratos = useLoQueComio(quien, pide('CARBOHYDRATE'), 'CARBOHYDRATE', 'si-falta');
  const grasas = useLoQueComio(quien, pide('FAT'), 'FAT', 'si-falta');
  const conPeso = leido.verAntropometria;
  const peso = useSuPeso(quien, conPeso ? entre : null, 'si-falta');
  const todas = [
    { metrica: 'ENERGY' as const, ...kcal },
    { metrica: 'PROTEIN' as const, ...proteinas },
    { metrica: 'CARBOHYDRATE' as const, ...carbohidratos },
    { metrica: 'FAT' as const, ...grasas },
  ];
  const seVen = todas.filter((x) => (vista === 'MACROS' ? x.metrica !== 'ENERGY' : x.metrica === vista));
  const falla = [...seVen, kcal, peso].find((x) => x.lectura.tipo === 'falla' && x.lectura.motivo !== 'SIN_AREA');
  const eje = ejeDe(ventana);
  const frente = useMemo(() => {
    if (kcal.lectura.tipo !== 'lista') return null;
    const macros = [proteinas, carbohidratos, grasas].flatMap((x, i) => (x.lectura.tipo === 'lista' && pideAlguno(vista, i) ? [{ metrica: MACROS_DE_LA_SERIE[i] as Metrica, puntos: x.lectura.valor.puntos }] : []));
    return comidasFrenteAFrente({ kcal: kcal.lectura.valor.puntos, macros, peso: peso.lectura.tipo === 'lista' ? laLinea(peso.lectura.valor.puntos) : null }, r.periodo, previa?.periodo ?? null, hoy);
  }, [kcal.lectura, proteinas, carbohidratos, grasas, peso.lectura, vista, r.periodo, previa, hoy]);

  return (
    <>
      <Segmento etiqueta="Qué se mira de las comidas" valor={vista} opciones={VISTAS} alElegir={mira.elegirVista} className="be-rev-que-se-mira" />
      {falla?.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(falla.lectura.motivo, 'lo registrado en ese tiempo')} reintentar={() => falla.releer()} /> : null}
      {seVen.map(({ metrica, lectura }, i) => {
        if (lectura.tipo !== 'lista') return lectura.tipo === 'cargando' ? <span key={metrica} className="be-espera be-rev-grafico--que-viene" data-chico={vista === 'MACROS' ? '' : undefined} aria-hidden="true" /> : null;
        const semanas = lasSemanas(lectura.valor.puntos, metrica, ventana, hoy);
        const dias = losDias(lectura.valor.puntos, ventana, hoy);
        const objetivo = losEscalones(lectura.valor.objetivo);
        const escala = escalaDeBarras([...semanas.map((s) => s.valor), ...dias.map((x) => x.valor), ...objetivo.filter((o) => o.desde <= ventana.hasta && (o.hasta ?? hoy) >= ventana.desde).map((o) => o.valor)]);
        const barras = barrasDe(semanas, eje, escala);
        const deEseDia = objetivo.filter((o) => o.desde <= r.periodo.hasta && (o.hasta === null || o.hasta >= r.periodo.hasta)).at(-1);
        return (
          <div key={metrica} className="be-rev-medida" data-tono={TONO_DE_LA_METRICA[metrica]}>
            <p className="be-rev-medida__nombre">
              <strong>{NOMBRE_DE_LA_METRICA[metrica]} por semana</strong>
              {deEseDia ? <span className="be-nota">Objetivo: {enSuUnidad(deEseDia.valor, metrica)} por día</span> : null}
            </p>
            <Grafico
              nombre={`${NOMBRE_DE_LA_METRICA[metrica]} por semana, de media por día`}
              dice={semanasEnPalabras(semanas.filter((s) => s.desde <= r.periodo.hasta && s.hasta >= r.periodo.desde), metrica)}
              referencia={i === 0 && dias.length > 0 ? 'Cada punto es un día; hueco, con algo sin registrar.' : ''}
              lugares={barras.map((b): LoQueSeLee => ({ dia: b.desde, en: (b.de + b.a) / 2, dice: `${nombreDeLaSemana(b)}: ${b.texto}.`, detalle: losDiasEnPalabras(dias, b, metrica) }))}
              tono={TONO_DE_LA_METRICA[metrica]}
              hoy={hoy}
              eje={eje}
              escala={escala}
              barras={barras}
              dias={puntosDe(dias, eje, escala)}
              objetivo={objetivo}
              periodo={r.periodo}
              anterior={previa?.periodo ?? null}
              fechas={i === 0}
              className={vista === 'MACROS' ? 'be-rev-grafico--chico' : ''}
            />
          </div>
        );
      })}
      <FrenteAlAnterior filas={frente} revision={r} previa={previa} hoy={hoy} />
    </>
  );
}
const pideAlguno = (vista: Vista, i: number): boolean => vista === 'MACROS' || vista === MACROS_DE_LA_SERIE[i];

function ElEntrenamiento({ leido, revision: r, previa, mira, ventana, entre }: ConSuTiempo) {
  const { quien, hoy, ejercicios } = leido;
  const elegido: EjercicioQueSeMira | null = ejercicios.find((e) => e.clave === mira.ejercicio) ?? leido.ejercicio;
  const carga = useSuCarga(quien, elegido ? entre : null, elegido?.clave ?? null, elegido?.unidad ?? 'kg', 'si-falta');
  const sesiones = useSusSesiones(quien, entre, 'si-falta');
  const fotos = useLosEjercicios(quien.token, useMemo(() => (elegido?.exerciseId ? [elegido.exerciseId] : []), [elegido?.exerciseId]), quien.sesionPerdida);
  const puntos = useMemo(() => (carga.lectura.tipo === 'lista' ? laLinea(carga.lectura.valor.puntos) : null), [carga.lectura]);
  const frente = useMemo(() => (sesiones.lectura.tipo === 'lista' ? sesionesFrenteAFrente({ sesiones: sesiones.lectura.valor, carga: puntos, ejercicio: elegido }, r.periodo, previa?.periodo ?? null) : null), [sesiones.lectura, puntos, elegido, r.periodo, previa]);
  const falla = [carga, sesiones].find((x) => x.lectura.tipo === 'falla');
  const eje = ejeDe(ventana);
  const deEseTiempo = (puntos ?? []).filter((p) => adentro(ventana, p.dia));
  const escala = escalaDeLinea(deEseTiempo.map((p) => p.valor));
  const linea = puntos ? tramosDeLaLinea(puntos, eje, escala) : [];
  return (
    <>
      {elegido ? (
        <div className="be-rev-ejercicio">
          <FotoDelEjercicio token={quien.token} sesionPerdida={quien.sesionPerdida} ficha={elegido.exerciseId ? fotos.ficha(elegido.exerciseId) : null} />
          <Desplegable etiqueta="Con qué ejercicio se mira" valor={elegido.clave} opciones={ejercicios.map((e) => ({ valor: e.clave, texto: e.nombre, detalle: `${numero(e.sesiones)} ${e.sesiones === 1 ? 'sesión' : 'sesiones'}` }))} alElegir={mira.elegirEjercicio} />
        </div>
      ) : leido.ejerciciosLeidos ? (
        <p className="be-nota">Ningún ejercicio tiene carga anotada en este tiempo.</p>
      ) : null}
      {leido.cargaSinLeer ? (
        <Falla texto={textoDelPorQue(leido.cargaSinLeer.motivo, 'lo registrado en ese tiempo')} reintentar={leido.cargaSinLeer.reintentar} />
      ) : falla?.lectura.tipo === 'falla' ? (
        <Falla texto={textoDelPorQue(falla.lectura.motivo, 'lo registrado en ese tiempo')} reintentar={() => falla.releer()} />
      ) : null}
      {elegido && puntos ? (
        <div className="be-rev-medida" data-tono="entrenamiento">
          <p className="be-rev-medida__nombre">
            <strong>Carga de la primera serie</strong>
            <span className="be-nota">Sesión por sesión</span>
          </p>
          <Grafico
            nombre={`Carga de la primera serie de ${elegido.nombre}`}
            dice={lineaEnPalabras(
              puntos.filter((p) => adentro(r.periodo, p.dia)),
              elegido.unidad,
              hoy,
              ['sesión', 'sesiones'],
            )}
            lugares={linea.flatMap((t) => t.puntos.filter((p) => !p.afuera).map((p): LoQueSeLee => ({ dia: p.dia, en: p.en, dice: `${elDiaCorto(p.dia, hoy)}: ${cantidad(p.valor, elegido.unidad)}` })))}
            tono="entrenamiento"
            hoy={hoy}
            eje={eje}
            escala={escala}
            linea={linea}
            conPuntos
            periodo={r.periodo}
            anterior={previa?.periodo ?? null}
          />
        </div>
      ) : elegido && !falla ? (
        <span className="be-espera be-rev-grafico--que-viene" aria-hidden="true" />
      ) : null}
      <FrenteAlAnterior filas={frente} revision={r} previa={previa} hoy={hoy} />
    </>
  );
}

/** Los dos períodos, dato por dato. Ninguno se presenta como mejor: se dicen los dos. */
function FrenteAlAnterior({ filas, revision: r, previa, hoy }: { filas: readonly FrenteAFrente[] | null; revision: RevisionHecha; previa: RevisionHecha | null; hoy: string }) {
  if (!filas) return null;
  const sinMedia = filas.some((f) => f.falta === SIN_MEDIA && (f.ahora === null || (previa !== null && f.antes === null)));
  return (
    <>
      <table className="be-rev-frente">
        <caption className="visualmente-oculto">{previa ? 'El período de esta revisión y el de la anterior' : 'El período de esta revisión'}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">
              <i className="be-rev-frente__marca" aria-hidden="true" />
              {conMayuscula(delAl(r.periodo.desde, r.periodo.hasta, hoy))}
            </th>
            {previa ? (
              <th scope="col">
                <i className="be-rev-frente__marca be-rev-frente__marca--anterior" aria-hidden="true" />
                La anterior, {delAl(previa.periodo.desde, previa.periodo.hasta, hoy)}
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.nombre}>
              <th scope="row">{f.nombre}</th>
              <td data-falta={f.ahora === null ? '' : undefined}>{f.ahora ?? f.falta}</td>
              {previa ? <td data-falta={f.antes === null ? '' : undefined}>{f.antes ?? f.falta}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {sinMedia ? <p className="be-nota be-rev-frente__nota">Una media sale de cuatro días con todo registrado o más.</p> : null}
    </>
  );
}
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
