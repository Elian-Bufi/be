'use client';

/**
 * La etapa que terminó con una revisión y la que empezó, una al lado de la otra: cada día, sesión o toma en su lugar, y el valor del medio
 * de cada una. Se dice lo que hay en las dos, sin cuál estuvo mejor: que algo haya cambiado no quiere decir que fue por el plan.
 */
import { numero, valorConUnidad, type EtapasDeLaRevision } from '@be/domain';
import { useMemo, useState } from 'react';
import { geometriaDeDosEtapas, type DosEtapasLadoALado } from '../../../../pro/advisees/graficos/cruces/dos-etapas';
import { useLoQueComio, useLoQueEntreno, useSuPeso, useSusSeries, type DeQuien } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { elTiempoDeLasDos, lasDosEtapas, laUltimaConSuVersion, SERIE_DE, type DeLasComidas } from './dos-etapas';
import type { AreaConRevision, VersionDelPlan } from './lectura';
import { losQueSeMiran, NOMBRE_DE_LA_METRICA } from './series';
import { conMayuscula, delAl, type Tramo } from './tiempo';
import type { DeLaSerie } from './ultima-serie';

const ALTO = 208;
const DE_LAS_COMIDAS: readonly { readonly valor: DeLasComidas; readonly texto: string }[] = [
  { valor: 'ENERGY', texto: NOMBRE_DE_LA_METRICA.ENERGY },
  { valor: 'PROTEIN', texto: NOMBRE_DE_LA_METRICA.PROTEIN },
  { valor: 'CARBOHYDRATE', texto: NOMBRE_DE_LA_METRICA.CARBOHYDRATE },
  { valor: 'FAT', texto: NOMBRE_DE_LA_METRICA.FAT },
  { valor: 'WEIGHT', texto: 'Peso' },
];
const DE_LA_SERIE: readonly { readonly valor: DeLaSerie; readonly texto: string }[] = [
  { valor: 'carga', texto: 'Carga' },
  { valor: 'repeticiones', texto: 'Repeticiones' },
  { valor: 'rir', texto: 'RIR' },
];

export interface QueSeCompara {
  readonly etapas: EtapasDeLaRevision;
  /** El peso sale de sus tomas. */
  readonly conPeso: boolean;
  /** El ejercicio que se venía mirando. */
  readonly ejercicio: string | null;
}
interface DeLasDos extends QueSeCompara {
  readonly quien: DeQuien;
  readonly entre: Tramo;
  readonly hoy: string;
}

export function LasDosEtapas({ area, planes, ...props }: Omit<DeLasDos, 'entre'> & { area: AreaConRevision; planes: readonly VersionDelPlan[] }) {
  const { etapas, hoy } = props;
  const entre = useMemo(() => elTiempoDeLasDos(etapas, planes, hoy), [etapas, planes, hoy]);
  if (!entre) return <NoFiguran />;
  return area === 'nutricion' ? <Comidas {...props} entre={entre} /> : <Entrenamiento {...props} entre={entre} />;
}

function Comidas({ quien, etapas, conPeso, entre, hoy }: DeLasDos) {
  const [que, elegir] = useState<DeLasComidas>('ENERGY');
  const comio = useLoQueComio(quien, entre, que === 'WEIGHT' ? 'ENERGY' : que, 'si-falta');
  const peso = useSuPeso(quien, que === 'WEIGHT' ? entre : null, 'si-falta');
  const [c, p] = [comio.lectura, peso.lectura];
  const d = useMemo(() => {
    const deQue = que === 'WEIGHT' ? p : c;
    return c.tipo === 'lista' && deQue.tipo === 'lista' ? lasDosEtapas({ area: 'nutricion', etapas, planes: c.valor.planes, que, puntos: deQue.valor.puntos, leido: entre, hoy, ahora: new Date().toISOString() }) : undefined;
  }, [c, p, que, etapas, entre, hoy]);
  const falla = [comio, peso].find((x) => x.lectura.tipo === 'falla');
  return (
    <>
      <Segmento etiqueta="Qué se compara" valor={que} opciones={conPeso ? DE_LAS_COMIDAS : DE_LAS_COMIDAS.filter((o) => o.valor !== 'WEIGHT')} alElegir={elegir} />
      {falla?.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(falla.lectura.motivo, 'lo registrado en las dos etapas')} reintentar={() => falla.releer()} /> : <Comparadas d={d} que={que} hoy={hoy} />}
    </>
  );
}

function Entrenamiento({ quien, etapas, ejercicio, entre, hoy }: DeLasDos) {
  const [que, elegir] = useState<DeLaSerie>('carga');
  const [clave, elegirClave] = useState(ejercicio);
  const entreno = useLoQueEntreno(quien, entre);
  const series = useSusSeries(quien, entre, 'si-falta');
  const [e, s] = [entreno.lectura, series.lectura];
  const ejercicios = useMemo(() => (e.tipo === 'lista' ? losQueSeMiran(e.valor.ejercicios, null) : []), [e]);
  const elegido = ejercicios.find((x) => x.clave === clave) ?? ejercicios[0] ?? null;
  const d = useMemo(() => {
    if (e.tipo !== 'lista' || s.tipo !== 'lista' || !elegido) return undefined;
    return lasDosEtapas({ area: 'entrenamiento', etapas, planes: e.valor.planes, que, ...(que === 'carga' ? { unidad: elegido.unidad } : {}), puntos: laUltimaConSuVersion(s.valor, elegido, que, entre), leido: entre, hoy, ahora: new Date().toISOString() });
  }, [e, s, elegido, que, etapas, entre, hoy]);
  const falla = [entreno, series].find((x) => x.lectura.tipo === 'falla');
  if (falla?.lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(falla.lectura.motivo, 'lo registrado en las dos etapas')} reintentar={() => falla.releer()} />;
  if (e.tipo === 'lista' && !elegido) return <p className="be-nota">Ningún ejercicio tiene carga anotada en esas dos etapas.</p>;
  return (
    <>
      {elegido ? <Desplegable etiqueta="Con qué ejercicio se comparan" valor={elegido.clave} opciones={ejercicios.map((x) => ({ valor: x.clave, texto: x.nombre, detalle: `${x.sesiones} ${x.sesiones === 1 ? 'sesión' : 'sesiones'}` }))} alElegir={elegirClave} /> : null}
      <Segmento etiqueta="Qué se compara" valor={que} opciones={DE_LA_SERIE} alElegir={elegir} />
      <Comparadas d={d} que={que} hoy={hoy} />
    </>
  );
}

const NoFiguran = () => <p className="be-nota">Una de las dos etapas ahora no se puede ver.</p>;

/** `undefined`: todavía se está leyendo. */
function Comparadas({ d, que, hoy }: { d: DosEtapasLadoALado | null | undefined; que: DeLasComidas | DeLaSerie; hoy: string }) {
  if (d === undefined) return <span className="be-espera be-rev-grafico--que-viene" aria-hidden="true" />;
  if (d === null) return <NoFiguran />;
  const { nombre, tono } = SERIE_DE[que];
  const decimales = que === 'ENERGY' || que === 'repeticiones' ? 0 : 1;
  const conHuecos = d.dibujable && d.lados.some((l) => l.afuera.length > 0);
  return (
    <figure className="be-rev-etapas" data-tono={tono}>
      <figcaption>
        <strong>{nombre}</strong>
      </figcaption>
      <dl>
        {d.lados.map((l) => (
          <div key={l.etapa.letra}>
            <dt>
              {conMayuscula(l.etapa.rotulo)}
              <small>{l.etapa.ultimoDia ? delAl(l.etapa.desde, l.etapa.ultimoDia, hoy) : 'Menos de un día'}</small>
            </dt>
            <dd>
              {l.mediana === null ? 'Sin registros enteros' : que === 'rir' ? `RIR ${numero(l.mediana, 1)}` : valorConUnidad(l.mediana, d.unidad, decimales)}
              <small>{[l.mediana === null ? '' : `En el medio de ${l.cantidad}`, l.afuera.length > 0 ? `Aparte, ${l.afuera.join(' y ')}` : ''].filter(Boolean).join('. ')}</small>
            </dd>
          </div>
        ))}
      </dl>
      {d.dibujable ? <Dibujo d={d} nombre={nombre} /> : null}
      <p className="be-nota">
        {d.falta ? `Para dibujarlas hacen falta ${d.falta.hacen} ${d.falta.unidad} de cada lado. ` : conHuecos ? 'La raya es el valor del medio; los puntos huecos no entran en él. ' : 'La raya es el valor del medio. '}
        Que haya cambiado no quiere decir que fue por el plan.
      </p>
    </figure>
  );
}

function Dibujo({ d, nombre }: { d: DosEtapasLadoALado; nombre: string }) {
  const [caja, { ancho }] = useMedida<HTMLDivElement>();
  const g = useMemo(() => (ancho > 0 ? geometriaDeDosEtapas(d, ancho, ALTO) : null), [d, ancho]);
  return (
    <div ref={caja} className="be-rev-etapas__dibujo">
      {g ? (
        <svg viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label={`${nombre}. ${d.descripcion}`}>
          {g.marcasY.map((m) => (
            <g key={m.valor}>
              {g.columnas.map((c) => (
                <line key={c.letra} x1={c.x1} x2={c.x2} y1={m.y} y2={m.y} className="be-rev-etapas__grilla" />
              ))}
              <text x={(g.columnas[0]?.x1 ?? 0) - 10} y={m.y} textAnchor="end" dominantBaseline="central" className="be-rev-etapas__eje">
                {m.valor.toLocaleString('es-AR')}
              </text>
            </g>
          ))}
          {g.columnas.map((c, i) => (
            <g key={c.letra}>
              {c.marcas.map((m, k) => (
                <circle key={m.clave} cx={m.x} cy={m.y} r={3.5} className="be-rev-etapas__punto" data-afuera={d.lados[i]?.puntos[k]?.enLaMediana === false ? '' : undefined} />
              ))}
              {c.mediana ? <line x1={c.x1} x2={c.x2} y1={c.mediana.y} y2={c.mediana.y} className="be-rev-etapas__medio" /> : null}
            </g>
          ))}
        </svg>
      ) : null}
    </div>
  );
}
