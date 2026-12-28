'use client';

/**
 * Lo que hizo, sobre el cuerpo: de cada músculo cuelgan los ejercicios que lo trabajan, con su foto y su carga. Es la lámina de las
 * plantillas (`plantillas/lamina.tsx`) con lo registrado en vez de lo indicado.
 * - **En un año** se mira una fecha: el cuerpo se enciende por las series de las cuatro semanas hasta ese día, y cada ejercicio dice de
 *   cuánto partió y en cuánto estaba. Se recorre arrastrando la fecha, con las flechas o solo.
 * - **En un día,** qué músculos fueron principales y cuáles acompañaron, y qué hizo en cada ejercicio.
 * - Tocar un ejercicio lo abre entero.
 */
import { enumerarZonas } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaCivil, diaDelAnioEnCurso, diaYMesCivil } from '../../../../../lib/formato';
import type { LosEjercicios } from '../../../datos/plantillas';
import { EscalaDePapeles, EscalaDeSeries } from '../../../piezas/matriz';
import { conVariables } from '../../../piezas/variables';
import { Lamina, nivelesPorPapel, QueMusculos, type DeOtraManera } from '../../../plantillas/lamina';
import { loQueNoSeSabe, sinMusculos, type EjercicioLeido, type SemanaLeida } from '../../../plantillas/lectura';
import { musculosDeTodos, rotulosDeLaSesion } from '../../../plantillas/rotulos';
import { useFicha } from '../usar-ficha';
import { Escalones } from './dibujos';
import { colorDeCadaMusculo, comoLoIndicado, conSuUnidad, cuantasSeries, enCorto, enUnaLinea, hastaEl, hastaLaFecha, losEjercicios, SEMANAS_DEL_CUERPO, seriesPorMusculo, type ComoCambio, type EjercicioHecho, type SesionHecha } from './lectura';
import type { LoHecho } from './usar-lo-hecho';

/** Cuánto dura cada paso al recorrer el año solo: un año entero, unos diez segundos. */
const UN_PASO = 190;

const unaSemana = (ejercicios: readonly EjercicioLeido[]): SemanaLeida => ({
  clave: 'lo-hecho',
  nombre: '',
  proposito: null,
  semanas: null,
  progresion: null,
  dias: null,
  sesiones: [{ clave: 'lo-hecho', nombre: '', indicaciones: null, ejercicios, partes: [], duracion: null }],
});

/** Lo que hizo y no tiene lugar en el cuerpo: sin músculos cargados, o una caminata. */
function loQueNoSeVe(sesiones: readonly SesionHecha[], fichas: LosEjercicios): string | null {
  const [conSeries, sinSeries] = [true, false].map((lleva) => losEjercicios(sesiones.map((s) => ({ ...s, ejercicios: s.ejercicios.filter((e) => e.registrado && e.series.length > 0 === lleva) }))));
  const enElCuerpo = new Set(conSeries!.map((e) => e.clave));
  const aparte = sinSeries!.flatMap((e) => (enElCuerpo.has(e.clave) ? [] : [enCorto(e.nombre)]));
  return [loQueNoSeSabe(sinMusculos(conSeries!.map((e) => comoLoIndicado(e)), fichas.zonas)), aparte.length > 0 ? `Además hizo ${enumerarZonas(aparte)}, sin anotar series.` : null].filter(Boolean).join(' ') || null;
}

/** La fecha que se mira y cómo moverse por el año. */
export function useElRecorrido(lo: LoHecho): { readonly paso: number; readonly fecha: string; readonly andando: boolean; readonly mover: (paso: number) => void; readonly andar: () => void } {
  const { recorrido } = lo;
  const [elegido, setElegido] = useState<number | null>(null);
  const [andando, setAndando] = useState(false);
  const ultimo = recorrido.dias.length - 1;
  const paso = Math.min(elegido ?? recorrido.alAbrir, ultimo);
  const mover = useCallback((n: number) => {
    setAndando(false);
    setElegido(n);
  }, []);
  const andar = useCallback(() => {
    if (!andando && paso >= ultimo) setElegido(0);
    setAndando(!andando);
  }, [andando, paso, ultimo]);
  useEffect(() => {
    if (!andando) return undefined;
    if (paso >= ultimo) {
      setAndando(false);
      return undefined;
    }
    const espera = setTimeout(() => setElegido(paso + 1), UN_PASO);
    return () => clearTimeout(espera);
  }, [andando, paso, ultimo]);
  return { paso, fecha: recorrido.dias[paso]!, andando, mover, andar };
}

export function RecorrerElAnio({ lo, en }: { lo: LoHecho; en: ReturnType<typeof useElRecorrido> }) {
  const { recorrido } = lo;
  const { paso, fecha, andando, mover, andar } = en;
  const ultimo = recorrido.dias.length - 1;
  return (
    <div className="be-entreno-recorrido">
      <button type="button" className="be-boton be-boton--secundario" onClick={andar} disabled={ultimo < 1}>
        <Icono nombre={andando ? 'pausa' : 'empezar'} tamano={15} />
        {andando ? 'Parar' : 'Recorrer el año'}
      </button>
      <div className="be-entreno-recorrido__linea" style={conVariables({ '--va': ultimo < 1 ? 1 : paso / ultimo })}>
        <svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d={recorrido.marcas.map((x) => `M${(x * 1000).toFixed(1)} 0V10`).join('')} />
        </svg>
        <input type="range" min={0} max={ultimo} step={1} value={paso} onChange={(e) => mover(Number(e.target.value))} aria-label="Hasta qué fecha mirar" aria-valuetext={diaCivil(fecha)} />
      </div>
      <time dateTime={fecha}>{diaDelAnioEnCurso(fecha, lo.hasta)}</time>
    </div>
  );
}

export function ElCuerpoEnUnAnio({ lo, fecha, fichas, alAbrir }: { lo: LoHecho; fecha: string; fichas: LosEjercicios; alAbrir: (clave: string) => void }) {
  const { token, sesionPerdida } = useFicha();
  const { zonas } = fichas;
  const deLaFecha = useMemo(() => hastaLaFecha(lo.sesiones, fecha), [lo, fecha]);
  const porClave = useMemo(() => new Map(lo.cambios.map((c) => [c.clave, c])), [lo]);
  const leidos = useMemo(() => {
    const series = new Map<string, SesionHecha['ejercicios'][number]['series'][number][]>();
    for (const e of deLaFecha.flatMap((s) => s.ejercicios)) series.set(e.clave, [...(series.get(e.clave) ?? []), ...e.series]);
    return losEjercicios(deLaFecha)
      .filter((e) => (series.get(e.clave)?.length ?? 0) > 0)
      .map((e) => comoLoIndicado(e, series.get(e.clave)))
      .sort((a, b) => (porClave.get(b.clave)?.sesiones ?? 0) - (porClave.get(a.clave)?.sesiones ?? 0) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [deLaFecha, porClave]);
  const semana = useMemo(() => unaSemana(leidos), [leidos]);
  const deCadaMusculo = useMemo(() => seriesPorMusculo(deLaFecha, zonas), [deLaFecha, zonas]);
  const niveles = useMemo(() => colorDeCadaMusculo(deCadaMusculo, SEMANAS_DEL_CUERPO), [deCadaMusculo]);
  const rotulos = useMemo(
    () => rotulosDeLaSesion(semana.sesiones[0]!, zonas).flatMap((r) => (r.ejercicios.length > 0 ? [{ ...r, tambien: [], dice: cuantasSeries(deCadaMusculo.get(r.zona) ?? 0) }] : [])),
    [semana, zonas, deCadaMusculo],
  );
  const nada = deLaFecha.length === 0;
  const deOtraManera: DeOtraManera = {
    rotulos,
    niveles,
    dice: (e) => <DeCuantoACuanto cambio={porClave.get(e.clave) ?? null} fecha={fecha} lo={lo} />,
    alAbrir: (e) => alAbrir(e.clave),
    pie: nada
      ? `No hay sesiones registradas en las cuatro semanas hasta el ${diaYMesCivil(fecha)}.`
      : [`Las cuatro semanas hasta el ${diaYMesCivil(fecha)}. De cada ejercicio, su serie más pesada: la primera del año y la última hasta esa fecha.`, loQueNoSeVe(deLaFecha, fichas)].filter(Boolean).join(' '),
    escala: <EscalaDeSeries />,
  };
  return (
    <div className="be-entreno-del-anio">
      <Lamina semana={semana} indice={0} ejercicios={fichas} token={token} sesionPerdida={sesionPerdida} deOtraManera={deOtraManera} />
    </div>
  );
}

/** «40 → 50 kg», con el escalón de cada cambio hasta la fecha. */
function DeCuantoACuanto({ cambio, fecha, lo }: { cambio: ComoCambio | null; fecha: string; lo: LoHecho }) {
  const hasta = cambio?.medida ? hastaEl(cambio, fecha) : null;
  if (!cambio?.medida || !hasta) return <span className="be-lo-que-se-hace">sin un número para seguir</span>;
  const { primero, ultimo } = hasta;
  return (
    <span className="be-lo-que-se-hace be-entreno-cuanto">
      <span>
        {primero.valor === ultimo.valor ? null : (
          <>
            {conSuUnidad(primero.valor, cambio.medida).split('\u00a0')[0]}
            <span aria-hidden="true"> → </span>
            <span className="visualmente-oculto"> a </span>
          </>
        )}
        <b>{conSuUnidad(ultimo.valor, cambio.medida)}</b>
      </span>
      <Escalones puntos={cambio.puntos} desde={lo.recorrido.dias[0]!} hasta={lo.hasta} al={fecha} />
    </span>
  );
}

/** Lo de un día entero: si entrenó dos veces, todo junto. */
export function ElCuerpoEnUnDia({ sesiones, fichas, alAbrir }: { sesiones: readonly SesionHecha[]; fichas: LosEjercicios; alAbrir: (clave: string) => void }) {
  const { token, sesionPerdida } = useFicha();
  const { zonas } = fichas;
  // El mismo ejercicio puede estar dos veces en el día: cada uno, con su lugar en su sesión.
  const conSeries = useMemo(() => new Map<string, EjercicioHecho>(sesiones.flatMap((s) => s.ejercicios.flatMap((e) => (e.series.length > 0 ? [[`${s.id}|${e.prescriptionId}`, e] as const] : [])))), [sesiones]);
  const leidos = useMemo(() => [...conSeries].map(([clave, e]) => comoLoIndicado({ ...e, clave }, e.series)), [conSeries]);
  const semana = useMemo(() => unaSemana(leidos), [leidos]);
  const niveles = useMemo(() => nivelesPorPapel(leidos, zonas), [leidos, zonas]);
  const rotulos = useMemo(() => rotulosDeLaSesion(semana.sesiones[0]!, zonas), [semana, zonas]);
  const deTodos = useMemo(() => musculosDeTodos(leidos, zonas), [leidos, zonas]);
  const enPalabras = sesiones.flatMap((s) => s.ejercicios).filter((e) => e.enUnaFrase);
  const noSeSabe = loQueNoSeSabe(sinMusculos(leidos, zonas));
  const deOtraManera: DeOtraManera = {
    rotulos,
    niveles,
    dice: (e) => {
      const dicho = enUnaLinea(conSeries.get(e.clave) ?? { series: [] });
      return (
        <span className="be-lo-que-se-hace">
          {dicho?.cuanto ? <b>{dicho.cuanto} </b> : null}
          {dicho?.como ?? 'sin series anotadas'}
        </span>
      );
    },
    alAbrir: (e) => alAbrir(conSeries.get(e.clave)?.clave ?? e.clave),
    pie: (
      <>
        {leidos.length > 0 ? <QueMusculos {...deTodos} /> : null} {noSeSabe} {enPalabras.length > 0 ? `Además: ${enPalabras.map((e) => `${enCorto(e.nombre)} («${e.enUnaFrase}»)`).join(', ')}.` : null}
      </>
    ),
    escala: <EscalaDePapeles />,
  };
  return <Lamina semana={semana} indice={0} ejercicios={fichas} token={token} sesionPerdida={sesionPerdida} deOtraManera={deOtraManera} />;
}

/** Los días que entrenó, del más nuevo al más viejo: se elige uno. */
export function QueDia({ dias, elegido, hoy, alElegir }: { dias: readonly { readonly fecha: string; readonly sesiones: readonly SesionHecha[] }[]; elegido: string; hoy: string; alElegir: (fecha: string) => void }) {
  const [tira, setTira] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const uno = tira?.querySelector(':has(:checked)');
    if (!tira || !uno) return;
    const [de, a] = [uno.getBoundingClientRect(), tira.getBoundingClientRect()];
    if (de.left < a.left || de.right > a.right) tira.scrollLeft += de.left - a.left - (a.width - de.width) / 2;
  }, [tira, elegido]);
  return (
    <fieldset ref={setTira} className="be-entreno-dias">
      <legend className="visualmente-oculto">Qué día mirar</legend>
      {dias.map(({ fecha, sesiones }) => (
        <label key={fecha}>
          <input type="radio" name="que-dia" checked={fecha === elegido} onChange={() => alElegir(fecha)} />
          <b>{diaDelAnioEnCurso(fecha, hoy)}</b>
          <small>{sesiones.map((s) => s.nombre).join(' y ')}</small>
        </label>
      ))}
    </fieldset>
  );
}
