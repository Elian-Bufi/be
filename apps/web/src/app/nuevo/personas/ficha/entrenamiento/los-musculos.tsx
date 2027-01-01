'use client';

/**
 * Lo planificado y lo hecho en cada músculo, sobre el cuerpo y semana por semana; de dónde sale la diferencia del que se elige; y cómo se
 * equilibran entre ellos. El músculo se elige en el cuerpo o en su renglón.
 */
import { numero } from '@be/domain';
import { useMemo, useState } from 'react';
import { diaYMesCivil } from '../../../../../lib/formato';
import type { LosEjercicios } from '../../../datos/plantillas';
import { CuerpoQueSeToca } from '../../../piezas/cuerpo-que-se-toca';
import { EscalaDeSeries } from '../../../piezas/matriz';
import { Segmento, type OpcionDelSegmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { loQueNoSeSabe, nivelDeLaSemana } from '../../../plantillas/lectura';
import { enCorto, enLetras } from './lectura';
import { comoSeEquilibra, contar, deDondeSale, losDelMusculo, loQueFalta, porMusculo, unaCifra, type Cuenta, type ElTrabajo, type FilaDelMusculo, type OrdenDeLosMusculos } from './trabajo';
import { Foto, type QueSemanas } from './trabajo-comun';

const ORDENES = [
  { valor: 'series', texto: 'Por series' },
  { valor: 'falta', texto: 'Por lo que falta' },
] as const;
const QUE_PINTA = [
  { valor: 'hizo', texto: 'Hecho' },
  { valor: 'pide', texto: 'Plan' },
  { valor: 'falta', texto: 'Falta' },
] as const;
type QuePinta = (typeof QUE_PINTA)[number]['valor'];
const cuantoPinta = (c: Cuenta, que: QuePinta): number => (que === 'falta' ? Math.max(0, loQueFalta(c)) : c[que]);
/** «5,2», o una raya si no hay nada: un cero parecería medido. */
const oRaya = (n: number): string => (n > 0 ? unaCifra(n) : '—');

export function LosMusculos({ trabajo, cuales, miradas, alMirar, fichas, esperando, alAbrir }: { trabajo: ElTrabajo; cuales: QueSemanas; miradas: ReadonlySet<number>; alMirar: (que: QueSemanas) => void; fichas: LosEjercicios; /** Todavía no llegó lo planificado, o los músculos de cada ejercicio. */ esperando: boolean; alAbrir: (clave: string) => void }) {
  const { semanas, casillas } = trabajo;
  const { zonas } = fichas;
  const [orden, setOrden] = useState<OrdenDeLosMusculos>('series');
  const [pinta, setPinta] = useState<QuePinta>('hizo');
  const [elegido, setElegido] = useState<string | null>(null);
  const [senalado, setSenalado] = useState<string | null>(null);
  const filas = useMemo(() => porMusculo(trabajo, zonas, miradas, orden), [trabajo, zonas, miradas, orden]);
  const deEsas = useMemo(() => casillas.filter((c) => miradas.has(c.semana)), [casillas, miradas]);
  const niveles = useMemo(() => new Map(filas.map((f) => [f.zona, nivelDeLaSemana(cuantoPinta(f.cuenta, pinta) / miradas.size)] as const)), [filas, pinta, miradas.size]);
  const sinCargar = useMemo(() => {
    const sin = (id: string | null) => !id || (zonas.get(id)?.length ?? 0) === 0;
    return [...new Set(deEsas.flatMap((c) => c.ejercicios).flatMap((e) => [...(e.indicadas > 0 && sin(e.exerciseId) ? [enCorto(e.nombre)] : []), ...(e.hizo && e.hizo.series > 0 && sin(e.hizo.exerciseId) ? [enCorto(e.hizo.nombre)] : [])]))];
  }, [deEsas, zonas]);
  const pares = useMemo(() => comoSeEquilibra(filas, miradas.size), [filas, miradas.size]);
  const suya = filas.find((f) => f.zona === elegido) ?? filas[0] ?? null;
  const opciones: OpcionDelSegmento<string>[] = [
    { valor: 'todas', texto: semanas.length === 1 ? 'Esta semana' : `${numero(semanas.length)} semanas` },
    ...(semanas.length > 4 ? [{ valor: 'ultimas', texto: 'Últimas 4' }] : []),
    ...(typeof cuales === 'number' ? [{ valor: 'una', texto: `Semana del ${diaYMesCivil(semanas[cuales]!.desde)}` }] : []),
  ];

  if (esperando) return <span className="be-espera be-trabajo__espera" role="status" aria-label="Leyendo lo que tenía planificado y los músculos de cada ejercicio" />;
  if (!suya) return sinCargar.length > 0 ? <p className="be-nota">{loQueNoSeSabe(sinCargar)}</p> : null;
  /** Cada cuántas semanas se dice la fecha: entran tres. */
  const cada = Math.ceil(semanas.length / 3);
  const maximo = Math.max(...filas.map((f) => Math.max(f.cuenta.pide, f.cuenta.hizo)), 0.1);
  const cuando = typeof cuales === 'number' ? `En la semana del ${diaYMesCivil(semanas[cuales]!.desde)}` : miradas.size === 1 ? 'Esta semana' : `En ${cuales === 'ultimas' ? 'las últimas ' : ''}${enLetras(miradas.size)} semanas`;
  return (
    <>
      <section aria-labelledby="trabajo-musculos">
        <header className="be-trabajo__cabeza">
          <h2 id="trabajo-musculos">Lo planificado y lo hecho, por músculo</h2>
          <Segmento etiqueta="Qué semanas" valor={typeof cuales === 'number' ? 'una' : cuales} opciones={opciones} alElegir={(v) => (v === 'una' ? undefined : alMirar(v as QueSemanas))} />
          <Segmento etiqueta="En qué orden" valor={orden} opciones={ORDENES} alElegir={setOrden} />
        </header>
        <EnUnaFrase cuando={cuando} cuenta={contar(deEsas)} aMedias={[...miradas].some((i) => trabajo.aMedias.has(i))} />
        {trabajo.sinDias ? (
          <p className="be-nota">
            {trabajo.sinDias === 'el-de-hoy' ? 'Su plan tiene sesiones sin días puestos: cada una cuenta una vez por semana y, si la repite, lo de la segunda vez va de más.' : 'Una versión anterior de su plan tenía sesiones sin días puestos: mientras rigió, cada una cuenta una vez por semana y, si la repitió, lo de la segunda vez va de más.'}
          </p>
        ) : null}
        <div className="be-trabajo__tres">
          <div className="be-trabajo__cuerpo">
            <Segmento etiqueta="Qué pinta el cuerpo" valor={pinta} opciones={QUE_PINTA} alElegir={setPinta} />
            <CuerpoQueSeToca
              niveles={niveles}
              elegidas={new Set([suya.zona])}
              senalada={senalado}
              alSenalar={setSenalado}
              alTocar={(z) => (filas.some((f) => f.zona === z) ? setElegido(z) : undefined)}
              seToca={(z) => filas.some((f) => f.zona === z)}
              dice={(z) => enLaEtiqueta(filas.find((f) => f.zona === z) ?? null, z, miradas.size)}
            />
            <EscalaDeSeries />
          </div>
          <div className="be-trabajo__filas" style={conVariables({ '--semanas': semanas.length })}>
            <div className="be-trabajo__fechas" aria-hidden="true">
              <span>
                {semanas.map((s, i) => (i % cada === 0 ? <time key={s.desde} style={{ gridColumn: `${i + 1} / span ${Math.min(cada, semanas.length - i)}` }}>{diaYMesCivil(s.desde)}</time> : null))}
              </span>
            </div>
            <ul>
              {filas.map((f) => (
                <li key={f.zona}>
                  <button type="button" aria-pressed={f.zona === suya.zona} data-senalado={f.zona === senalado ? '' : undefined} onClick={() => setElegido(f.zona)} onPointerEnter={() => setSenalado(f.zona)} onPointerLeave={() => setSenalado(null)}>
                    <strong>{f.nombre}</strong>
                    <span className="be-trabajo__vasos" aria-hidden="true">
                      {f.porSemana.map((c, i) => (
                        <i key={semanas[i]!.desde} data-otra={miradas.has(i) ? undefined : ''} data-nada={c.pide === 0 && c.hizo === 0 ? '' : undefined} data-sin-registro={c.sinRegistro > 0 ? '' : undefined} style={conVariables({ '--lleno': c.pide > 0 ? Math.min(1, c.hizo / c.pide) : c.hizo > 0 ? 1 : 0, '--frase': c.pide > 0 ? Math.min(1, (c.hizo + c.sinDetalle + c.sinSaber) / c.pide) : 0 })} />
                      ))}
                    </span>
                    <span className="be-trabajo__barras" aria-hidden="true">
                      <i style={conVariables({ '--parte': f.cuenta.pide / maximo })} />
                      <i style={conVariables({ '--parte': f.cuenta.hizo / maximo })} />
                    </span>
                    <span className="be-trabajo__numeros">
                      <b>{oRaya(f.cuenta.hizo / miradas.size)}</b> de {oRaya(f.cuenta.pide / miradas.size)}
                      <span className="visualmente-oculto"> series por semana</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="be-trabajo__clave">
              <span data-que="pide">planificadas</span>
              <span data-que="hizo">hechas</span>
              <span data-que="frase">sin detalle por serie</span>
              <span data-que="sin">faltan registros</span>
            </p>
          </div>
          <ElElegido fila={suya} trabajo={trabajo} miradas={miradas} fichas={fichas} alAbrir={alAbrir} />
        </div>
        <p className="be-nota">
          Una serie cuenta entera en los músculos principales del ejercicio y media en los que acompañan. {loQueNoSeSabe(sinCargar)}
        </p>
      </section>
      {pares.length > 0 ? <ComoSeEquilibra pares={pares} /> : null}
    </>
  );
}

function enLaEtiqueta(fila: FilaDelMusculo | null, zona: string, semanas: number): string {
  if (!fila) return `${zona.charAt(0).toUpperCase()}${zona.slice(1).replace('-', ' ')}: sin series`;
  return `${fila.nombre}: ${oRaya(fila.cuenta.hizo / semanas)} de ${oRaya(fila.cuenta.pide / semanas)}${semanas > 1 ? ' por semana' : ''}`;
}

/** «En doce semanas registró 210 series; el plan pedía 384. La diferencia: 120 en 8 sesiones sin registro…» */
function EnUnaFrase({ cuando, cuenta: c, aMedias }: { cuando: string; cuenta: Cuenta; /** De alguna de esas semanas no se sabe todo lo que pedía. */ aMedias: boolean }) {
  const porQue = deDondeSale(c);
  const hizo = c.hizo > 0 ? <strong>{unaCifra(c.hizo)} {c.hizo === 1 ? 'serie' : 'series'}</strong> : null;
  if (c.pide === 0) return <p className="be-trabajo__frase">{hizo ? <>{cuando} registró {hizo}. No hay un plan con el que compararlas.</> : `${cuando} no registró series.`}</p>;
  const partes = [...porQue.map((x) => ({ clave: x.clave as string, cuantas: x.cuantas, texto: x.texto })), ...(c.deMas > 0 ? [{ clave: 'de-mas', cuantas: c.deMas, texto: 'de más, por encima de lo previsto' }] : [])];
  return (
    <p className="be-trabajo__frase" aria-live="polite">
      {cuando} {hizo ? <>registró {hizo}</> : 'no registró series'}; el plan{aMedias ? ', en lo que se pudo saber,' : ''} pedía <strong>{unaCifra(c.pide)}</strong>.{partes.length > 0 ? ' La diferencia: ' : null}
      {partes.map((x, i) => (
        <span key={x.clave}>
          {i > 0 ? '; ' : ''}
          <strong>{unaCifra(x.cuantas)}</strong> {x.texto}
        </span>
      ))}
      {partes.length > 0 ? '.' : null}
    </p>
  );
}

function ElElegido({ fila: { zona, nombre, cuenta: c }, trabajo, miradas, fichas, alAbrir }: { fila: FilaDelMusculo; trabajo: ElTrabajo; miradas: ReadonlySet<number>; fichas: LosEjercicios; alAbrir: (clave: string) => void }) {
  const ejercicios = useMemo(() => losDelMusculo(trabajo.casillas.filter((x) => miradas.has(x.semana)), zona, fichas.zonas), [trabajo, miradas, zona, fichas.zonas]);
  const porQue = deDondeSale(c);
  const n = miradas.size;
  return (
    <aside className="be-trabajo__elegido" aria-live="polite" aria-label={nombre}>
      <h3>{nombre}</h3>
      <p className="be-trabajo__cifra">
        {oRaya(c.hizo / n)}
        <small>
          de {oRaya(c.pide / n)} series{n > 1 ? ' por semana' : ''}
        </small>
      </p>
      {c.pide > 0 ? (
        <>
          <span className="be-trabajo__desglose" aria-hidden="true">
            <i data-que="hizo" style={{ flexGrow: Math.max(0, c.hizo - c.deMas) }} />
            {porQue.map((x) => (
              <i key={x.clave} data-que={x.clave} style={{ flexGrow: x.cuantas }} />
            ))}
          </span>
          <ul className="be-trabajo__porque">
            {porQue.map((x) => (
              <li key={x.clave} data-que={x.clave}>
                <b>{unaCifra(x.cuantas)}</b> {x.texto}
              </li>
            ))}
            {c.deMas > 0 ? (
              <li data-que="hizo">
                <b>{unaCifra(c.deMas)}</b> por encima de lo planificado
              </li>
            ) : null}
          </ul>
        </>
      ) : null}
      <ul className="be-trabajo__ejercicios">
        {ejercicios.map((e) => (
          <li key={e.clave}>
            <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(e.clave)}>
              <Foto exerciseId={e.exerciseId} fichas={fichas} />
              <span>
                {e.nombre}
                <small>{e.principal ? 'principal' : 'acompaña'}</small>
              </span>
              <b>
                {oRaya(e.hizo / n)} <small>de {oRaya(e.pide / n)}</small>
              </b>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function ComoSeEquilibra({ pares }: { pares: ReturnType<typeof comoSeEquilibra> }) {
  const maximo = Math.max(0.1, ...pares.flatMap((p) => p.lados.flatMap((l) => [l.hizo + l.sinDetalle, l.pide])));
  const hayFrases = pares.some((p) => p.lados.some((l) => l.sinDetalle > 0));
  return (
    <section className="be-trabajo__equilibrio" aria-labelledby="trabajo-equilibrio">
      <h2 id="trabajo-equilibrio">Cómo se equilibra</h2>
      <p className="be-nota">
        Las series hechas por semana de cada lado. La raya es lo planificado{hayFrases ? '; las diagonales, lo que anotó sin detalle por serie' : ''}.
      </p>
      <ul>
        {pares.map((p) => (
          <li key={p.clave}>
            {p.lados.map((l, i) => (
              <p key={l.nombre} data-lado={i === 0 ? 'a' : 'b'}>
                <span>{l.nombre}</span>
                <b>{oRaya(l.hizo)}</b>
                <span className="visualmente-oculto"> de {oRaya(l.pide)} planificadas</span>
                {l.sinDetalle > 0 ? <span className="visualmente-oculto">, y {unaCifra(l.sinDetalle)} sin detalle por serie</span> : null}
                <i style={conVariables({ '--hizo': l.hizo / maximo, '--frase': (l.hizo + l.sinDetalle) / maximo, '--pide': l.pide / maximo })} aria-hidden="true" />
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
