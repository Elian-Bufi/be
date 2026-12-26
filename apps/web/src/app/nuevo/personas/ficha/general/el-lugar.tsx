'use client';

/**
 * El lugar del cuerpo que se eligió, dicho por las áreas que lo miran: lo que se mide ahí, las series de sus músculos y los ejercicios
 * que más los trabajan. Cada renglón lleva la banda de su área a eso; «Soltar» deja las bandas como al principio. Va a lo ancho, debajo de
 * las bandas y del cuerpo: al costado quedaría más largo que las bandas.
 */
import { cantidad, nombreDeMetrica, nombreDeZona, numero } from '@be/domain';
import { useId, useMemo, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useLosEjercicios } from '../../../datos/plantillas';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { useFicha } from '../usar-ficha';
import { cambioDe, cambioEnPalabras, ultimaHasta, type Toma } from './antropometria';
import { enEsasFechas, enSeries } from './entrenamiento';
import { indicadasPorSemana } from './leer';
import { losQueLoTrabajan, type Lugar } from './lugar';
import type { Muestra, Rango } from './mirada';
import type { LosDatos } from './usar-datos';

const CUANTOS_EJERCICIOS = 3;

export function ElLugar({ lugar, rango, datos, dia, series, semana, sesiones, bandas, llevar, soltar }: { lugar: Lugar; rango: Rango; datos: LosDatos; dia: string | null; /** Las de cada músculo, de la semana del cursor o de una promedio. */ series: ReadonlyMap<string, number>; /** El lunes de la semana del cursor. */ semana: string | null; /** Las de esa semana. */ sesiones: LosDatos['sesiones'] | null; bandas: readonly Muestra[]; llevar: (m: Muestra) => void; soltar: () => void }) {
  const { hoy, areas, token, sesionPerdida } = useFicha();
  const entrena = areas.includes('entrenamiento');
  const hasta = dia ?? rango.hasta;
  const toma = useMemo(() => ultimaHasta(datos.tomas, hasta), [datos.tomas, hasta]);
  const deEsasFechas = useMemo(() => datos.tomas.filter((t) => t.dia >= rango.desde && t.dia <= rango.hasta), [datos.tomas, rango]);
  const indicadas = useMemo(() => indicadasPorSemana(datos.agendas), [datos.agendas]);
  // Son los de todas esas fechas: al recorrer cambia cuántas series hizo, no cuáles van, y nada se corre.
  const ejercicios = useMemo(() => (entrena ? losQueLoTrabajan(enEsasFechas(datos.sesiones, rango), datos.zonas, lugar.musculos, CUANTOS_EJERCICIOS) : []), [entrena, datos.sesiones, rango, datos.zonas, lugar.musculos]);
  const deEsaSemana = useMemo(() => (sesiones ? new Map(losQueLoTrabajan(sesiones, datos.zonas, lugar.musculos, Infinity).map((e) => [e.id, e.series])) : null), [sesiones, datos.zonas, lugar.musculos]);
  const fichas = useLosEjercicios(token, useMemo(() => ejercicios.map((e) => e.id), [ejercicios]), sesionPerdida);
  const puesta = (m: Muestra): boolean => bandas.some((b) => b.que === m.que && ('zona' in m ? 'zona' in b && b.zona === m.zona : 'medida' in m ? 'medida' in b && b.medida === m.medida : 'ejercicio' in m && 'ejercicio' in b && b.ejercicio === m.ejercicio));
  const renglon = (m: Muestra, adentro: ReactNode) => (
    <button type="button" aria-pressed={puesta(m)} onClick={() => llevar(m)}>
      {adentro}
    </button>
  );
  const titulo = useId();
  const cuando = semana ? `en la semana del ${diaDelAnioEnCurso(semana, hoy)}` : 'en promedio';
  return (
    <section className="be-general__lugar" aria-labelledby={titulo}>
      <header>
        <h3 id={titulo}>{lugar.nombre}</h3>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={soltar}>
          Soltar
        </button>
      </header>
      <Parte titulo="Lo que se mide ahí" hay={lugar.medidas.length > 0}>
        {lugar.medidas.map((codigo) => {
          const o = toma?.medidas.get(codigo);
          const cambio = cambioDe(deEsasFechas.filter((t) => t.dia <= hasta), codigo);
          return (
            <li key={codigo} data-tono="antropometria">
              {renglon(
                { area: 'antropometria', que: 'medida', medida: codigo },
                <>
                  <span>
                    {nombreDeMetrica(codigo)}
                    <small>{toma === null ? 'sin tomas hasta ese día' : `${diaDelAnioEnCurso(toma.dia, hoy)}${cambio ? `; ${cambioEnPalabras(cambio.cambio)} desde el ${diaDelAnioEnCurso(cambio.desde.fecha, hoy)}` : ''}`}</small>
                  </span>
                  <Trazo tomas={deEsasFechas} codigo={codigo} />
                  <b>{o ? cantidad(o.valor, o.unidad, 1) : toma ? 'no se midió' : ''}</b>
                </>,
              )}
            </li>
          );
        })}
      </Parte>
      <Parte titulo="Series por semana" hay={entrena}>
        {lugar.musculos.map((zona) => {
          const plan = indicadas(hasta, zona);
          return (
            <li key={zona} data-tono="entrenamiento">
              {renglon(
                { area: 'entrenamiento', que: 'musculo', zona },
                <>
                  <span>
                    {nombreDeZona(zona)}
                    <small>
                      {cuando}
                      {plan === null ? '' : `; el plan indica ${numero(plan, 1)}`}
                    </small>
                  </span>
                  <b>{numero(series.get(zona) ?? 0, 1)}</b>
                </>,
              )}
            </li>
          );
        })}
      </Parte>
      <Parte titulo="Con qué se trabaja más" hay={ejercicios.length > 0}>
        {ejercicios.map((e) => (
          <li key={e.id}>
            {renglon(
              { area: 'entrenamiento', que: 'carga', ejercicio: e.id },
              <>
                <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(e.id)} />
                <span>
                  {e.nombre}
                  <small>{deEsaSemana ? `${enSeries(deEsaSemana.get(e.id) ?? 0)} esa semana` : `${enSeries(e.series)} en estas fechas`}</small>
                </span>
                <Icono nombre="derecha" tamano={15} />
              </>,
            )}
          </li>
        ))}
      </Parte>
    </section>
  );
}
const Parte = ({ titulo, hay, children }: { titulo: string; hay: boolean; children: ReactNode }) =>
  hay ? (
    <div>
      <h4>{titulo}</h4>
      <ul>{children}</ul>
    </div>
  ) : null;

/** Cómo fue esa medida en esas fechas: con tres tomas o más dice algo. */
function Trazo({ tomas, codigo }: { tomas: readonly Toma[]; codigo: string }) {
  const suyas = tomas.flatMap((t) => t.medidas.get(codigo) ?? []);
  const valores = suyas.filter((o) => o.comparable === suyas.at(-1)!.comparable).map((o) => o.valor);
  if (valores.length < 3) return null;
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const en = valores.map((v, i) => `${((i / (valores.length - 1)) * 44 + 2).toFixed(1)} ${(max === min ? 8 : 14 - ((v - min) / (max - min)) * 12).toFixed(1)}`);
  return (
    <svg className="be-general__trazo" viewBox="0 0 48 16" aria-hidden="true" focusable="false">
      <path d={`M${en.join('L')}`} />
      <circle cx={en.at(-1)!.split(' ')[0]} cy={en.at(-1)!.split(' ')[1]} r={2} />
    </svg>
  );
}
