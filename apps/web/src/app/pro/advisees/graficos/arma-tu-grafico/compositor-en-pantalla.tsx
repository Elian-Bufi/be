'use client';

/**
 * «Armá tu gráfico» (GR-26; WP-GRAFICOS fase 2, DL-174): el cuadro donde el profesional elige hasta cuatro series del
 * catálogo, con el ejercicio, la serie y la unidad cuando hacen falta, el modo y una vista previa, y lo suma a un enfoque
 * («Agregar al enfoque»). Lo abre «Patrones» desde «Agregar un gráfico» (rama E, que guarda el resultado). La revisión
 * que se prepara lo usa como un paso de su propio cuadro, con «Agregar a la revisión» (`useCompositor`, DL-233).
 *
 * - Solo ofrece lo que el PDP deja leer con esta persona (`seriesParaElegir`): un área sin acceso no aparece. El
 *   registro diario de la persona (DL-209) es un grupo más: si no le comparte sus hábitos, el grupo lo dice en una línea.
 * - «Alineadas» por defecto; «Superpuestas» se apaga y dice por qué si las series no comparten el eje de fechas o
 *   necesitan más de dos ejes.
 * - El nombre del gráfico es del profesional y lleva la pista de no poner datos de salud: el enfoque se usa con varias
 *   personas. Se guardan referencias, nunca valores.
 */
import { MAXIMO_DE_SERIES_EN_UN_GRAFICO, SIN_HABITOS_COMPARTIDOS, type AccesoDeLaPersona, type AreaDeMetrica, type EjercicioDelPeriodo, type ReferenciaDeMetrica, type SerieDisponible } from '@be/domain';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { CuadroEnfocado } from '../../../../../components/cuadro-enfocado';
import { Icono } from '../../../../../components/icono';
import type { PeriodoDelGrafico } from '../eje-de-fechas';
import type { ParametrosDeLectura } from '../lecturas';
import {
  AREAS_DEL_SELECTOR,
  COPY_DE_LA_PAREJA,
  grupoDelRegistroDiario,
  modoDelCompositor,
  motivoDeSuperpuestas,
  NOMBRE_DEL_AREA,
  NOMBRE_DEL_MODO,
  parejaDeLaSerie,
  pideUnidad,
  QUE_HACE_EL_MODO,
  referenciaDeEntrenamiento,
  serieElegidaDe,
  seriesDelEjercicio,
  seriesParaElegir,
  superposicionDeLasElegidas,
  type ModoArmado,
} from './compositor';
import { GraficoArmadoEnPantalla, type GraficoArmado } from './grafico-armado';

export const COPY_DEL_COMPOSITOR = {
  titulo: 'Armá tu gráfico',
  nombre: 'Nombre del gráfico',
  pistaDelNombre: 'No pongas datos de salud: el enfoque se usa con varias personas.',
  series: 'Series',
  ninguna: 'Todavía no elegiste ninguna serie.',
  agregarUnaSerie: 'Agregar una serie',
  agregar: 'Agregar',
  tope: `Hasta ${MAXIMO_DE_SERIES_EN_UN_GRAFICO} series: quitá una para sumar otra.`,
  repetida: 'Esa serie ya está en el gráfico.',
  modo: 'Cómo se ven',
  vistaPrevia: 'Vista previa',
  agregarAlEnfoque: 'Agregar al enfoque',
  faltaNombre: 'Poné un nombre al gráfico.',
  faltaSerie: 'Elegí al menos una serie.',
  sinAreas: 'No hay series para elegir con tu acceso actual.',
} as const;

const C = COPY_DEL_COMPOSITOR;

interface Elegida {
  readonly ref: ReferenciaDeMetrica;
  readonly nombre: string;
  readonly unidad: string;
}

const claveDe = (r: ReferenciaDeMetrica): string => [r.metricId, r.exerciseKey ?? '', r.setIndex ?? '', r.unit ?? ''].join('|');
const granoDe = (metricId: string): 'DAY' | 'ORIGINAL' => (metricId.startsWith('nutricion.') || metricId.startsWith('registro-diario.') ? 'DAY' : 'ORIGINAL');

export interface PropsDelCompositor {
  readonly abierto: boolean;
  readonly acceso: AccesoDeLaPersona;
  /** Los ejercicios del período, del más registrado al menos; `null` sin Entrenamiento. */
  readonly ejercicios: readonly EjercicioDelPeriodo[] | null;
  /** Las medidas con tomas en el período; `null` sin Antropometría. */
  readonly medidas: readonly { readonly metricCode: string; readonly name: string; readonly units: readonly string[] }[] | null;
  readonly lectura: Omit<ParametrosDeLectura, 'periodo'>;
  readonly periodo: PeriodoDelGrafico;
  readonly sobretitulo?: string | null;
  readonly onAgregar: (grafico: GraficoArmado) => void;
  readonly onCerrar: () => void;
}

export function CompositorDeGraficos({ abierto, acceso, ejercicios, medidas, lectura, periodo, sobretitulo = null, onAgregar, onCerrar }: PropsDelCompositor) {
  const a = useCompositor({ abierto, acceso, ejercicios, medidas, lectura, periodo });
  return (
    <CuadroEnfocado
      abierto={abierto}
      forma="panel"
      titulo={C.titulo}
      sobretitulo={sobretitulo}
      conCambios={a.conCambios}
      ancho
      principal={{ texto: C.agregarAlEnfoque, apagado: a.apagado, alTocar: () => onAgregar(a.armado) }}
      onCerrar={onCerrar}
    >
      {a.cuerpo}
    </CuadroEnfocado>
  );
}

/** Lo que el compositor necesita para armar: lo que se puede leer con esta persona y el período de la vista previa. */
export type PropsDelArmado = Pick<PropsDelCompositor, 'abierto' | 'acceso' | 'ejercicios' | 'medidas' | 'lectura' | 'periodo'> & {
  /** La pista del nombre, si lo armado no va a un enfoque (en una revisión, el nombre se ve con la revisión). */
  readonly pistaDelNombre?: string;
};

/** El compositor sin su cuadro: lo que dibuja, lo armado, por qué no se puede agregar todavía y si hay algo escrito. */
export interface Armado {
  readonly cuerpo: ReactNode;
  readonly armado: GraficoArmado;
  readonly apagado: string | null;
  readonly conCambios: boolean;
  /** Vuelve a empezar: sin nombre, sin series y en «Alineadas». */
  readonly vaciar: () => void;
}

/**
 * «Armá tu gráfico» sin su cuadro (pedido de Elián del 2026-12-07; DL-233): el mismo compositor, para dibujarlo como un
 * paso de otro cuadro enfocado («Agregar un gráfico» de la revisión) sin abrir un cuadro encima de otro. Quien lo usa pone
 * el cuadro y su botón principal; `CompositorDeGraficos` es eso con «Agregar al enfoque».
 */
export function useCompositor({ abierto, acceso, ejercicios, medidas, lectura, periodo, pistaDelNombre = C.pistaDelNombre }: PropsDelArmado): Armado {
  const id = useId();
  const porArea = useMemo(() => seriesParaElegir(acceso), [acceso]);
  // DL-209: el registro diario va como un grupo más si API-DIA-03 respondió; sin los hábitos compartidos, dice por qué.
  const delRegistroDiario = grupoDelRegistroDiario(acceso);
  const areas = AREAS_DEL_SELECTOR.filter((a) =>
    a === 'ANTROPOMETRIA'
      ? acceso.alcances.includes('ANTROPOMETRIA') && (medidas?.length ?? 0) > 0
      : a === 'ENTRENAMIENTO'
        ? porArea.ENTRENAMIENTO.length > 0 && (ejercicios?.length ?? 0) > 0
        : a === 'REGISTRO_DIARIO'
          ? delRegistroDiario !== null
          : porArea[a].length > 0,
  );
  const [titulo, setTitulo] = useState('');
  const [elegidas, setElegidas] = useState<readonly Elegida[]>([]);
  const [modo, setModo] = useState<ModoArmado>('PANELS');
  const [area, setArea] = useState<AreaDeMetrica | ''>('');
  const [serieId, setSerieId] = useState('');
  const [ejercicio, setEjercicio] = useState('');
  const [numero, setNumero] = useState(1);
  const [unidad, setUnidad] = useState<'kg' | 'lb'>('kg');
  const [medida, setMedida] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const areaElegida: AreaDeMetrica | null = area !== '' && areas.includes(area) ? area : (areas[0] ?? null);
  const ej = ejercicios?.find((x) => x.exerciseKey === ejercicio) ?? ejercicios?.[0] ?? null;
  const opciones: readonly SerieDisponible[] = areaElegida === 'ENTRENAMIENTO' ? seriesDelEjercicio(porArea.ENTRENAMIENTO, ej?.exerciseKey ?? null) : areaElegida ? porArea[areaElegida] : [];
  const serie = opciones.find((s) => s.id === serieId) ?? opciones[0] ?? null;
  const med = medidas?.find((m) => m.metricCode === medida) ?? medidas?.[0] ?? null;
  const unidades: readonly ('kg' | 'lb')[] = ej && ej.loadUnits.length > 0 ? ej.loadUnits : ['kg'];
  const unidadElegida = unidades.includes(unidad) ? unidad : (unidades[0] ?? 'kg');
  const numeros: readonly number[] = ej && ej.setNumbers.length > 0 ? ej.setNumbers : [1];
  const numeroElegido = numeros.includes(numero) ? numero : (numeros[0] ?? 1);

  const deEntrenamiento = (s: SerieDisponible): Elegida | null => {
    if (!ej) return null;
    const ref = referenciaDeEntrenamiento(s, ej.exerciseKey, numeroElegido, unidadElegida);
    const detalle = `${ej.name}${ref.setIndex !== null ? ` · serie ${ref.setIndex}` : ''}${ref.unit ? ` (${ref.unit})` : ''}`;
    return { ref, nombre: `${s.definicion.nombreCorto} · ${detalle}`, unidad: ref.unit ?? s.definicion.unidad };
  };
  // El par de un clic (pulido de WP-GRAFICOS-POR-FASE): lo indicado y lo hecho de la serie elegida, si las dos se ofrecen.
  const pareja = areaElegida === 'ENTRENAMIENTO' && serie ? parejaDeLaSerie(serie.id) : null;
  const delPar = pareja ? pareja.map((x) => opciones.find((o) => o.id === x) ?? null) : null;
  const parOfrecido = delPar !== null && delPar.every((x) => x !== null) ? (delPar as SerieDisponible[]) : null;
  const agregarElPar = () => {
    if (!parOfrecido) return;
    const nuevas = parOfrecido.flatMap((s) => {
      const c = deEntrenamiento(s);
      return c && !elegidas.some((e) => claveDe(e.ref) === claveDe(c.ref)) ? [c] : [];
    });
    if (nuevas.length === 0) return setAviso(C.repetida);
    if (elegidas.length + nuevas.length > MAXIMO_DE_SERIES_EN_UN_GRAFICO) return setAviso(COPY_DE_LA_PAREJA.sinLugar);
    setAviso(null);
    setElegidas([...elegidas, ...nuevas]);
  };
  const candidata = (): Elegida | null => {
    if (areaElegida === 'ANTROPOMETRIA') return med ? { ref: { metricId: `antropometria.${med.metricCode}`, exerciseKey: null, setIndex: null, unit: null }, nombre: med.name, unidad: med.units[0] ?? '' } : null;
    if (!serie) return null;
    if (areaElegida === 'ENTRENAMIENTO') return deEntrenamiento(serie);
    return { ref: { metricId: serie.id, exerciseKey: null, setIndex: null, unit: null }, nombre: serie.definicion.nombreCorto, unidad: serie.definicion.unidad };
  };
  const agregar = () => {
    const c = candidata();
    if (!c) return;
    if (elegidas.some((e) => claveDe(e.ref) === claveDe(c.ref))) return setAviso(C.repetida);
    if (elegidas.length >= MAXIMO_DE_SERIES_EN_UN_GRAFICO) return setAviso(C.tope);
    setAviso(null);
    setElegidas([...elegidas, c]);
  };

  const seriesElegidas = elegidas.flatMap((e) => {
    const s = serieElegidaDe(e.ref.metricId, e.unidad, granoDe(e.ref.metricId));
    return s ? [s] : [];
  });
  const superposicion = seriesElegidas.length > 0 ? superposicionDeLasElegidas(seriesElegidas) : null;
  const motivo = superposicion && superposicion.motivo ? motivoDeSuperpuestas(superposicion.motivo, superposicion.grupos, elegidas.map((e) => e.nombre)) : null;
  // Si «Superpuestas» no se puede, se ve y se guarda «Alineadas» (lo que muestra el modo elegido): el botón no se apaga
  // por eso, porque tocar «Alineadas», ya marcada, no cambiaría nada.
  const delCompositor = modoDelCompositor({ modo, series: elegidas.length, titulo, motivo });
  const modoEfectivo: ModoArmado = delCompositor.modo;
  const apagado = delCompositor.apagado === 'FALTA_SERIE' ? C.faltaSerie : delCompositor.apagado === 'FALTA_NOMBRE' ? C.faltaNombre : null;
  const nombresDeEjercicios = useMemo(() => new Map((ejercicios ?? []).map((x): [string, string] => [x.exerciseKey, x.name])), [ejercicios]);
  const grafico: GraficoArmado = { title: titulo.trim() || C.vistaPrevia, series: elegidas.map((e) => e.ref), mode: modoEfectivo };

  const cuerpo = (
      <div className="compositor">
        <div className="campo">
          <label htmlFor={`${id}-nombre`}>{C.nombre}</label>
          <input id={`${id}-nombre`} type="text" maxLength={60} value={titulo} aria-describedby={`${id}-pista`} onChange={(e) => setTitulo(e.target.value)} />
          <p id={`${id}-pista`} className="campo__pista">
            {pistaDelNombre}
          </p>
        </div>

        <fieldset className="compositor__series">
          <legend>
            {C.series} ({elegidas.length} de {MAXIMO_DE_SERIES_EN_UN_GRAFICO})
          </legend>
          {elegidas.length === 0 ? <p className="nota">{C.ninguna}</p> : null}
          <ul className="compositor__elegidas">
            {elegidas.map((e, i) => (
              <li key={claveDe(e.ref)}>
                <span>
                  {e.nombre} · {e.unidad}
                </span>
                <button type="button" className="boton boton--discreto" onClick={() => setElegidas(elegidas.filter((_, j) => j !== i))}>
                  <Icono nombre="cerrar" tamano={18} />
                  <span className="visualmente-oculto">Quitar {e.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
          {areas.length === 0 ? (
            <p className="nota">{C.sinAreas}</p>
          ) : (
            <div className="compositor__agregar" role="group" aria-label={C.agregarUnaSerie}>
              <div className="campo">
                <label htmlFor={`${id}-area`}>Área</label>
                <select id={`${id}-area`} value={areaElegida ?? ''} onChange={(e) => setArea(e.target.value as AreaDeMetrica)}>
                  {areas.map((a) => (
                    <option key={a} value={a}>
                      {NOMBRE_DEL_AREA[a]}
                    </option>
                  ))}
                </select>
              </div>
              {areaElegida === 'ENTRENAMIENTO' && ejercicios ? (
                <div className="campo">
                  <label htmlFor={`${id}-ejercicio`}>Ejercicio</label>
                  <select id={`${id}-ejercicio`} value={ej?.exerciseKey ?? ''} onChange={(e) => setEjercicio(e.target.value)}>
                    {ejercicios.map((x) => (
                      <option key={x.exerciseKey} value={x.exerciseKey}>
                        {x.name} · {x.sessions} {x.sessions === 1 ? 'sesión' : 'sesiones'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {areaElegida === 'ANTROPOMETRIA' && medidas ? (
                <div className="campo">
                  <label htmlFor={`${id}-medida`}>Medida</label>
                  <select id={`${id}-medida`} value={med?.metricCode ?? ''} onChange={(e) => setMedida(e.target.value)}>
                    {medidas.map((m) => (
                      <option key={m.metricCode} value={m.metricCode}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : opciones.length > 0 ? (
                <div className="campo">
                  <label htmlFor={`${id}-serie`}>Serie</label>
                  <select id={`${id}-serie`} value={serie?.id ?? ''} onChange={(e) => setSerieId(e.target.value)}>
                    {opciones.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.definicion.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {areaElegida === 'ENTRENAMIENTO' && serie?.requiere.serie ? (
                <div className="campo">
                  <label htmlFor={`${id}-numero`}>Número de serie</label>
                  <select id={`${id}-numero`} value={numeroElegido} onChange={(e) => setNumero(Number(e.target.value))}>
                    {numeros.map((n) => (
                      <option key={n} value={n}>
                        Serie {n}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {areaElegida === 'ENTRENAMIENTO' && serie && pideUnidad(serie) && unidades.length > 1 ? (
                <div className="campo">
                  <label htmlFor={`${id}-unidad`}>Unidad (no se mezclan)</label>
                  <select id={`${id}-unidad`} value={unidadElegida} onChange={(e) => setUnidad(e.target.value as 'kg' | 'lb')}>
                    {unidades.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {serie && areaElegida !== 'ANTROPOMETRIA' ? <p className="nota">{serie.definicion.explicacion}</p> : null}
              {/* Sin los hábitos compartidos, una línea neutra: de qué depende, sin series ni botón. */}
              {areaElegida === 'REGISTRO_DIARIO' && delRegistroDiario === 'SIN_HABITOS' ? <p className="nota">{SIN_HABITOS_COMPARTIDOS}</p> : null}
              {areaElegida !== 'REGISTRO_DIARIO' || delRegistroDiario === 'CON_SERIES' ? (
                <button type="button" className="boton boton--secundario" onClick={agregar} disabled={elegidas.length >= MAXIMO_DE_SERIES_EN_UN_GRAFICO}>
                  {C.agregar}
                </button>
              ) : null}
              {parOfrecido ? (
                <>
                  <button type="button" className="boton boton--secundario" data-par-indicado-y-hecho onClick={agregarElPar} disabled={elegidas.length >= MAXIMO_DE_SERIES_EN_UN_GRAFICO} aria-describedby={`${id}-par`}>
                    {COPY_DE_LA_PAREJA.boton}
                  </button>
                  <p id={`${id}-par`} className="nota">
                    {COPY_DE_LA_PAREJA.pista}
                  </p>
                </>
              ) : null}
              {elegidas.length >= MAXIMO_DE_SERIES_EN_UN_GRAFICO ? <p className="nota">{C.tope}</p> : null}
              {aviso ? (
                <p className="campo__error" role="alert">
                  {aviso}
                </p>
              ) : null}
            </div>
          )}
        </fieldset>

        <fieldset className="segmentos">
          <legend>{C.modo}</legend>
          <div className="segmentos__fila">
            {(['PANELS', 'OVERLAY'] as const).map((m) => (
              <label key={m} className="segmento">
                <input type="radio" name={`${id}-modo`} checked={modoEfectivo === m} disabled={m === 'OVERLAY' && motivo !== null} aria-describedby={`${id}-modo-${m}`} onChange={() => setModo(m)} />
                {NOMBRE_DEL_MODO[m]}
              </label>
            ))}
          </div>
          <p id={`${id}-modo-PANELS`} className="nota">
            {NOMBRE_DEL_MODO.PANELS}: {QUE_HACE_EL_MODO.PANELS}
          </p>
          <p id={`${id}-modo-OVERLAY`} className="nota">
            {motivo ?? `${NOMBRE_DEL_MODO.OVERLAY}: ${QUE_HACE_EL_MODO.OVERLAY}`}
          </p>
        </fieldset>

        <section className="compositor__vista-previa" aria-label={C.vistaPrevia}>
          <h3>{C.vistaPrevia}</h3>
          {elegidas.length > 0 && abierto ? <GraficoArmadoEnPantalla grafico={grafico} lectura={lectura} periodo={periodo} densidad="COMPACTA" ejercicios={nombresDeEjercicios} acceso={acceso} /> : <p className="nota">{C.faltaSerie}</p>}
        </section>
      </div>
  );
  const vaciar = () => {
    setTitulo('');
    setElegidas([]);
    setModo('PANELS');
    setAviso(null);
  };
  return {
    cuerpo,
    armado: { title: titulo.trim(), series: elegidas.map((e) => e.ref), mode: modoEfectivo },
    apagado,
    conCambios: elegidas.length > 0 || titulo.trim() !== '',
    vaciar,
  };
}
