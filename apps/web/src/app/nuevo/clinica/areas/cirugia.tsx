'use client';

/**
 * La mesa de Cirugía.
 * Lo que se pregunta al abrir: para el día de la operación, ¿qué falta y quién lo tiene en la mano?
 * Lo contesta Nora acostada, vista de arriba, con las ocho áreas que la preparan alrededor: cada una con lo suyo, lleno o vacío.
 * - **El hombro lo opera Traumatología, no Cirugía.** De esta área hay una sola cosa, la vesícula de 1994, y la contó ella: se dice.
 * - Lo que falta sale de la historia, de lo que quedó abierto y de lo que hoy marcaron las demás mesas. Acá no se agrega nada.
 * - No dice con qué técnica, ni qué riesgo tiene, ni qué hacer con un remedio.
 */
import type { Historia, IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { DEL_HOMBRO, HOY, VIENE } from '../caso';
import { Papel } from '../historia';
import { cuando, loAbierto } from '../lectura';
import { enAniosYMeses, fuentesDeAreas, sinMirar } from './lectura-areas';
import { Lienzo, useLugares, type LoQueSeVe } from './lienzo';
import { historiaDeHoy, useLoDeHoy, type LoDeHoy } from './memoria';
import { Bloque, DeDonde, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('cirugia');
const [LA_CONSULTA, LA_OPERACION] = [VIENE[0].fecha, VIENE[1].fecha];

export interface EnLaMano {
  /** Como entra en su tarjeta. */
  readonly corto: string;
  readonly que: string;
  readonly dice: string;
  readonly esta: boolean;
  /** Los papeles que lo dicen. */
  readonly de?: readonly string[];
  readonly fuentes?: readonly IdFuenteDeLasAreas[];
  /** Qué cosas abiertas de la historia son, si son. */
  readonly abiertas?: readonly string[];
}
export interface AlLado {
  readonly id: 'anestesia' | 'cardiologia' | 'clinica' | 'reumatologia' | 'traumatologia' | 'cirugia' | 'enfermeria' | 'endocrinologia';
  readonly hace?: string;
  readonly tiene: readonly EnLaMano[];
}
/** Las ocho, en el lugar en que se paran: Anestesia en la cabeza y quien opera del lado del hombro. */
export function losQueLaPreparan(historia: Historia, hoy: Pick<LoDeHoy, 'listo' | 'contesto'>): readonly AlLado[] {
  const abiertas = loAbierto(historia);
  const cerrada = (id: string) => !abiertas.some((a) => a.id === id);
  const loQueDice = (id: string) => abiertas.find((a) => a.id === id)?.dice ?? 'Ya está.';
  const leido = !sinMirar(historia, 'creatinina') && !sinMirar(historia, 'hemoglobina');
  const firmado = hoy.listo.includes('consentimiento');
  const explicado = hoy.listo.includes('ayuno') && hoy.listo.includes('banio');
  return [
    { id: 'anestesia', hace: 'La duerme y la cuida.', tiene: [{ corto: 'Su consulta, 14\u00a0ene', que: 'Su consulta', dice: `Es el ${cuando(LA_CONSULTA)}. Todavía no la vio.`, esta: HOY > LA_CONSULTA }] },
    {
      id: 'cardiologia',
      tiene: [
        { corto: 'El electro', que: 'El electrocardiograma', dice: 'Del 26 nov, sin alteraciones.', esta: true, de: ['electro'] },
        { corto: 'Su consulta, 3\u00a0dic', que: 'Su consulta', dice: 'El 3 dic anotó que puede operarse. No nombra el análisis.', esta: true, de: ['antes-de-operar'] },
      ],
    },
    {
      id: 'clinica',
      tiene: [
        { corto: 'Leer el análisis', que: 'Leer el análisis del 24 nov', dice: leido ? 'Ya lo leyeron hoy.' : 'Tiene algo fuera de su rango que nadie leyó.', esta: leido, de: ['l7'], abiertas: ['creatinina', 'hemoglobina'] },
        { corto: 'La alergia a la dipirona', que: 'Confirmar la alergia a la dipirona', dice: loQueDice('alergia'), esta: cerrada('alergia'), de: ['dipirona', 'guardia'], fuentes: ['quirofanoAlergias'], abiertas: ['alergia'] },
      ],
    },
    { id: 'reumatologia', tiene: [{ corto: 'Metotrexato y prednisona', que: 'Qué hacer ese día con el metotrexato y la prednisona', dice: 'Los indicó Reumatología. Ningún papel lo dice.', esta: false, de: ['control-25'], fuentes: ['prednisonaTarjeta'] }] },
    {
      id: 'traumatologia',
      hace: 'La opera.',
      tiene: [
        { corto: 'Los estudios', que: 'Los estudios del hombro', dice: `Radiografía, ecografía y resonancia. La última, del ${cuando(DEL_HOMBRO[1].fecha)}.`, esta: true, de: ['rx', 'eco-hombro', 'resonancia'] },
        { corto: 'El consentimiento', que: 'El consentimiento firmado', dice: firmado ? 'Enfermería lo marcó listo hoy.' : 'No hay ninguno cargado.', esta: firmado, fuentes: ['quirofanoConsentimiento'] },
        { corto: 'El ibuprofeno', que: 'Revisar el ibuprofeno de la guardia', dice: loQueDice('ibuprofeno'), esta: cerrada('ibuprofeno'), de: ['guardia', 'kine-2'], abiertas: ['ibuprofeno'] },
      ],
    },
    { id: 'cirugia', tiene: [{ corto: 'El papel de 1994', que: 'El papel de la operación de 1994', dice: 'Anestesia le va a preguntar cómo le fue esa vez, y solo está lo que contó ella.', esta: cerrada('papel-del-94'), de: ['vesicula'], abiertas: ['papel-del-94'] }] },
    { id: 'enfermeria', tiene: [{ corto: 'El ayuno y el baño', que: 'Explicarle el ayuno y el baño', dice: explicado ? 'Los marcó listos hoy.' : 'Nadie anotó que se los explicó.', esta: explicado }] },
    { id: 'endocrinologia', tiene: [{ corto: 'La levotiroxina', que: 'Qué dosis de levotiroxina toma', dice: `${loQueDice('levotiroxina')}${hoy.contesto.caja ? ` La caja que usa dice ${hoy.contesto.caja}: lo vio Farmacia hoy.` : ''}`, esta: cerrada('levotiroxina'), de: ['tiroides-26', 'antes-de-operar'], abiertas: ['levotiroxina'] }] },
  ];
}
export const faltanDe = (a: AlLado): readonly EnLaMano[] => a.tiene.filter((t) => !t.esta);
const elPedido = (a: AlLado): string => `Para la operación del ${cuando(LA_OPERACION)} falta: ${faltanDe(a).map((t) => t.que.charAt(0).toLowerCase() + t.que.slice(1)).join('; ')}.`;

export function Cirugia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const van = useMemo(() => losQueLaPreparan(historia, hoy), [historia, hoy]);
  const [cual, setCual] = useState<AlLado['id']>('traumatologia');
  const [papel, setPapel] = useState<{ readonly titulo: string; readonly ids: readonly string[] } | null>(null);
  const elegido = van.find((a) => a.id === cual)!;
  const faltan = van.flatMap(faltanDe);
  const conAlgo = van.filter((a) => faltanDe(a).length).length;
  const deLaOperacion = new Set(van.flatMap((a) => a.tiene.flatMap((t) => t.abiertas ?? [])));
  const otras = loAbierto(historia).filter((a) => !deLaOperacion.has(a.id));
  return (
    <>
      <Mesa
        quien={YO}
        alVolver={alVolver}
        dice={`Para operarla el ${cuando(LA_OPERACION)} ${faltan.length === 1 ? 'falta una cosa' : `faltan ${faltan.length} cosas`}, en manos de ${conAlgo === 1 ? 'un área' : `${conAlgo} áreas`}. La opera Traumatología.`}
        dibujo={<Alrededor van={van} elegido={elegido} alElegir={setCual} />}
        costado={
          <>
            <section className="be-mesa__elegido" aria-live="polite">
              <h3>
                {profesional(elegido.id).nombre}{' '}
                <small>
                  {profesional(elegido.id).persona}
                  {elegido.hace ? `. ${elegido.hace}` : ''}
                </small>
              </h3>
              <ol className="be-camino">
                {elegido.tiene.map((t) => (
                  <li key={t.que} data-esta={t.esta ? '' : undefined}>
                    <strong>{t.que}</strong>
                    <span>{t.dice}</span>
                    {t.de ? (
                      <span className="be-mesa__acciones">
                        <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel({ titulo: t.que, ids: t.de! })}>
                          Ver<span className="visualmente-oculto">: {t.que}</span>
                        </button>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
              {elegido.tiene.some((t) => t.fuentes) ? <DeDonde ids={elegido.tiene.flatMap((t) => t.fuentes ?? [])} /> : null}
              {elegido.id !== 'cirugia' && faltanDe(elegido).length ? <Dejar aviso={{ id: `cirugia-${elegido.id}`, de: 'cirugia', para: elegido.id, dice: elPedido(elegido) }} texto={`Pedírselo a ${profesional(elegido.id).nombre}`} /> : null}
            </section>
            <LaDel94 alAbrir={() => setPapel({ titulo: 'La operación de 1994', ids: ['vesicula'] })} />
          </>
        }
      >
        {hoy.avisos.some((a) => a.para === 'cirugia') ? (
          <Bloque titulo="Para hoy">
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="cirugia" />
            </ul>
          </Bloque>
        ) : null}
        <Bloque titulo="Después, la herida" cuidado="Vale para la herida de cualquier operación. Cómo y cada cuánto curarla lo dice quien la opera." fuentes={fuentesDeAreas('heridaPrednisona', 'heridaTreintaDias')}>
          <ul className="be-mesa__lista">
            <li>
              <strong>Toma prednisona.</strong> Está entre lo que hace más probable que una herida se infecte.
            </li>
            <li>
              <strong>Los primeros 30 días.</strong> Ahí aparece la mayoría de las infecciones.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Cuándo avisar, después de operarla" fuentes={fuentesDeAreas('heridaAvisa')}>
          <ul className="be-mesa__alarmas">
            <li>Pus, secreción o mal olor en la herida</li>
            <li>Fiebre o escalofríos</li>
            <li>La herida roja, caliente o que duele al tocarla</li>
          </ul>
        </Bloque>
        {otras.length ? (
          <Bloque titulo="También quedó abierto">
            <ul className="be-mesa__lista">
              {otras.map((a) => (
                <li key={a.id}>
                  {a.titulo}. <small>{profesional(a.toca).nombre}</small>
                </li>
              ))}
            </ul>
            <p className="be-nota">Ningún papel lo pide para operarla.</p>
          </Bloque>
        ) : null}
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'cirugia-herida', de: 'cirugia', para: 'enfermeria', dice: 'Después de la operación, mirar la herida en cada curación: toma prednisona, y con ella es más probable que se infecte.' }} texto="Dejárselo a Enfermería" />
          <Dejar aviso={{ id: 'cirugia-94', de: 'cirugia', para: 'clinica', dice: `Preguntarle a ${NOMBRE_DE_ELLA} en qué lugar la operaron en 1994, para que pida la copia de su historia.` }} texto="Dejárselo a Clínica médica" />
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.titulo} bajada="De dónde sale" queMuestra={papel.titulo} alCerrar={() => setPapel(null)}>
          {papel.ids.map((id) => (
            <Papel key={id} historia={historia} id={id} />
          ))}
        </Ventana>
      ) : null}
    </>
  );
}

// ─── Todas alrededor ───

/** En una caja tan angosta, lo que manda es el ancho de la caja: con este alto entra de la cabeza a los pies. Va con el `aspect-ratio` de la hoja. */
const MIRA: LoQueSeVe = { luz: ['h_humero-', 'h_escapula-', 'h_clavicula-'], esqueleto: true, alto: 0.76, dicho: 'El hombro derecho' };
/** El hombro va a la primera tarjeta de abajo, la de quien la opera; el lugar de la vesícula, a la segunda, la de Cirugía. */
const PIEZAS = ['h_escapula-', 'vesicula'] as const;
const ARRIBA = 4;
function Alrededor({ van, elegido, alElegir }: { van: readonly AlLado[]; elegido: AlLado; alElegir: (id: AlLado['id']) => void }) {
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const [lugares, seguir] = useLugares(PIEZAS);
  const columnas = w >= rem * 31 ? 4 : 2;
  const una = (a: AlLado) => (
    <button key={a.id} type="button" className="be-quirofano__quien" aria-pressed={a === elegido} onClick={() => alElegir(a.id)}>
      <strong>{profesional(a.id).nombre}</strong>
      {a.tiene.map((t) => (
        <span key={t.corto} data-esta={t.esta ? '' : undefined}>
          {t.corto}
          <span className="visualmente-oculto">: {t.esta ? 'está' : 'falta'}.</span>
        </span>
      ))}
    </button>
  );
  return (
    <>
      <div className="be-quirofano" data-columnas={columnas}>
        <div>{van.slice(0, ARRIBA).map(una)}</div>
        <div ref={caja} className="be-quirofano__mesa">
          <div>
            <Lienzo mira={MIRA} fijo alDibujar={seguir} dicho={`${NOMBRE_DE_ELLA} acostada, vista de arriba. Encendido: el hombro derecho, el que se opera.`} />
          </div>
          {w > 0 ? (
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
              {PIEZAS.map((p, i) => {
                const l = lugares[p];
                if (!l) return null;
                // El cuerpo se dibuja parado y la caja lo acuesta: lo que estaba a la izquierda queda abajo.
                const [x, y] = [l.y, h - l.x];
                return (
                  <g key={p} data-esta={p === 'vesicula' ? undefined : ''}>
                    <path d={`M${x.toFixed(1)} ${y.toFixed(1)}L${(((i + 0.5) / columnas) * w).toFixed(1)} ${h}`} />
                    <circle cx={x} cy={y} r={p === 'vesicula' ? 6 : 8} />
                  </g>
                );
              })}
            </svg>
          ) : null}
        </div>
        <div>{van.slice(ARRIBA).map(una)}</div>
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="lleno">Está</span>
        <span data-como="sin-leer">Falta</span>
      </p>
    </>
  );
}

// ─── Lo único de Cirugía ───

/** La hoja de aquella operación. Lo que nadie anotó queda con su lugar vacío. */
export const LA_HOJA_DEL_94: readonly { readonly que: string; readonly dice: string | null }[] = [
  { que: 'Cuándo', dice: '1994' },
  { que: 'Qué', dice: 'Vesícula' },
  { que: 'Dónde', dice: null },
  { que: 'Quién la operó', dice: null },
  { que: 'Con qué anestesia', dice: null },
  { que: 'Qué encontraron', dice: null },
];
function LaDel94({ alAbrir }: { alAbrir: () => void }) {
  return (
    <Bloque titulo="Lo único de Cirugía: 1994" cuidado={`Pasaron al menos ${enAniosYMeses('1994-12-31').split(' y ')[0]}. La ley obliga a guardar una historia diez años desde lo último que se anotó: puede no existir más.`} fuentes={fuentesDeAreas('historiaCopia', 'historiaDiezAnios')}>
      <dl className="be-datos be-hoja94">
        {LA_HOJA_DEL_94.map((c) => (
          <div key={c.que} data-falta={c.dice ? undefined : ''}>
            <dt>{c.que}</dt>
            <dd>{c.dice ?? 'Falta'}</dd>
          </div>
        ))}
      </dl>
      <p>Lo contó {NOMBRE_DE_ELLA}. La copia la pide ella, y el lugar tiene 48 horas para dársela.</p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alAbrir}>
        Ver lo que contó
      </button>
    </Bloque>
  );
}
