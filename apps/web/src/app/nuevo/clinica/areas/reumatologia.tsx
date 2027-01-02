'use client';

/**
 * La mesa de Reumatología.
 * Lo que se pregunta al abrir: ¿qué articulaciones están inflamadas, y qué pasó desde el último control?
 * Lo contestan sus dos manos, con cada articulación en su lugar. El último papel dice «muñecas y dedos» y no cuáles: por eso empiezan
 * vacías, y se llenan tocándolas.
 * - Cuenta hinchadas y dolorosas por separado. **No calcula una escala de actividad:** le faltan datos, y BE no los inventa.
 * - No dice qué dosis, qué empezar ni qué dejar, tampoco antes de la operación: dice que falta escribirlo y quién lo decide.
 */
import { densitometriaConCorticoides, diasEntre, serieDe, type Historia } from '@be/domain/dist/clinica';
import { useMemo, useState, type CSSProperties } from 'react';
import { Icono } from '../../../../components/icono';
import { Segmento } from '../../piezas/segmento';
import { useMedida } from '../../piezas/usar-medida';
import { conVariables } from '../../piezas/variables';
import { Ventana } from '../../piezas/ventana';
import { HECHOS, HOJA, HOY, TOMA, VIENE } from '../caso';
import { Papel } from '../historia';
import { cuando, escrito, NOMBRE_DEL_AREA, VALORES } from '../lectura';
import { cuantasHinchadas, diaYMes, enAniosYMeses, fuentesDeAreas, sinMirar, ultimoDe } from './lectura-areas';
import { CAJA, HUESOS, LUGAR, PIEL } from './mano';
import { historiaDeHoy, loMiroHoy, marcarUnaArticulacion, mirarUnResultado, revisarArticulaciones, useLoDeHoy, type Articulaciones } from './memoria';
import { Bloque, DeDonde, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('reumatologia');
const LA_OPERACION = VIENE[1].fecha;
export type Lado = 'der' | 'izq';
const DE_LA_MANO = Object.keys(LUGAR) as readonly (keyof typeof LUGAR)[];
const GRANDES = { hombro: 'Hombro', codo: 'Codo', rodilla: 'Rodilla' } as const;
const DEDO = ['pulgar', 'índice', 'medio', 'anular', 'meñique'];
/** Las 28 que se cuentan: once en cada mano, y hombros, codos y rodillas. */
export const LAS_28: readonly string[] = (['der', 'izq'] as const).flatMap((l) => [...DE_LA_MANO, ...Object.keys(GRANDES)].map((a) => `${l}-${a}`));
/** Cómo la nombra quien la revisa: «MCF del índice derecho». */
export function nombreDe(id: string): string {
  const [lado, cual] = id.split('-') as [Lado, string];
  const [el, la] = lado === 'der' ? ['derecho', 'derecha'] : ['izquierdo', 'izquierda'];
  if (cual === 'muneca') return `Muñeca ${la}`;
  if (cual in GRANDES) return `${GRANDES[cual as keyof typeof GRANDES]} ${cual === 'rodilla' ? la : el}`;
  const n = Number(cual.at(-1));
  return `${cual.startsWith('mcf') ? 'MCF' : n === 1 ? 'IF' : 'IFP'} del ${DEDO[n - 1]} ${el}`;
}
const queDuelen = (n: number): string => (n === 0 ? 'ninguna que duela' : n === 1 ? 'una que duele' : `${n} que duelen`);

export function Reumatologia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const [papel, setPapel] = useState<{ readonly id: string; readonly titulo: string } | null>(null);
  const controles = losControles(historia);
  const ultimo = controles.at(-1)!;
  const pcr = ultimoDe(historia, 'pcr');
  const revisadas = hoy.articulaciones;
  return (
    <>
      <Mesa
        quien={YO}
        alVolver={alVolver}
        dice={revisadas ? `Hoy: ${cuantasHinchadas(revisadas)} y ${queDuelen(revisadas.duelen.length)}, de ${LAS_28.length}.` : `Muñecas y dedos inflamados otra vez, hace ${enAniosYMeses(ultimo.fecha)}. Ningún papel dice cuáles.`}
        dibujo={<LasManos revisadas={revisadas} />}
        costado={
          <>
            {revisadas ? <LoDeLaRevision {...revisadas} /> : null}
            <Bloque titulo="Desde el último control">
              <dl className="be-datos">
                <div>
                  <dt>Último control</dt>
                  <dd>
                    {cuando(ultimo.fecha)}
                    <small>Hace {enAniosYMeses(ultimo.fecha)}</small>
                  </dd>
                </div>
                <div>
                  <dt>PCR</dt>
                  <dd>
                    {escrito('pcr', pcr)} {VALORES.pcr.unidad}
                    <small>Del {cuando(pcr.fecha)}. No hay otra después</small>
                  </dd>
                </div>
                <div>
                  <dt>Prednisona</dt>
                  <dd>
                    {PREDNISONA.dosis}
                    <small>Empezó ese día</small>
                  </dd>
                </div>
              </dl>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel({ id: ultimo.id, titulo: 'Control de artritis' })}>
                Ver el papel
              </button>
            </Bloque>
            <Bloque titulo="Para hoy">
              <ul className="be-mesa__lista">
                <LoQueLeDejaronHoy para="reumatologia" />
                <li>
                  <strong>La operan el {cuando(LA_OPERACION)}.</strong> Qué hacer ese día con el metotrexato y la prednisona lo decidís vos. Ningún papel lo dice.
                </li>
              </ul>
            </Bloque>
          </>
        }
      >
        <EnElTiempo historia={historia} controles={controles} />
        <LoQuePideElMetotrexato historia={historia} />
        <LosHuesos />
        <Bloque titulo="Antes de operarla, falta" cuidado="El manual incluye a quien toma un remedio que baja las defensas. Si corresponde, y cuándo, lo decide quien la atiende." fuentes={fuentesDeAreas('artritisCuello', 'prednisonaDefensas', 'neumococoDefensas')}>
          <ul className="be-mesa__lista">
            <li>
              <strong>El cuello.</strong> La artritis puede dañar sus huesos, y ningún papel dice cómo están.
            </li>
            <li>
              <strong>La vacuna contra el {NEUMOCOCO.nombre.toLowerCase()}.</strong> {NEUMOCOCO.dice}.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Cuándo avisar" fuentes={fuentesDeAreas('metotrexatoAvisa', 'articulacion')}>
          <ul className="be-mesa__alarmas">
            <li>Fiebre, dolor de garganta, moretones o un cansancio que no se explica</li>
            <li>Una sola articulación hinchada, con fiebre y un dolor fuerte</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'reumatologia-cuello', de: 'reumatologia', para: 'anestesia', dice: `Tiene artritis desde 2016 y ningún papel dice cómo está su cuello: falta mirarlo antes de dormirla. Toma prednisona desde el ${cuando(PREDNISONA.desde)}.` }} texto="Dejárselo a Anestesia" />
          <Dejar aviso={{ id: 'reumatologia-muestra', de: 'reumatologia', para: 'laboratorio', dice: 'Sumar a la próxima muestra: hemograma completo, hígado, creatinina y PCR.' }} texto="Dejárselo a Laboratorio" />
          {revisadas ? <Dejar aviso={{ id: 'reumatologia-manos', de: 'reumatologia', para: 'clinica', dice: `Hoy se revisaron sus articulaciones: ${cuantasHinchadas(revisadas)} y ${queDuelen(revisadas.duelen.length)}, de ${LAS_28.length}.` }} texto="Dejárselo a Clínica médica" /> : null}
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.titulo} bajada="De dónde sale" queMuestra={papel.titulo} alCerrar={() => setPapel(null)}>
          <Papel historia={historia} id={papel.id} />
        </Ventana>
      ) : null}
    </>
  );
}

// ─── Las dos manos ───

const ESTADO = (r: Articulaciones | null, id: string): string => (r ? [r.hinchadas.includes(id) ? 'hinchada' : '', r.duelen.includes(id) ? 'duele' : ''].filter(Boolean).join(' y ') || 'sin nada' : 'sin revisar');
function LasManos({ revisadas }: { revisadas: Articulaciones | null }) {
  const [que, setQue] = useState<keyof Articulaciones>('hinchadas');
  const [lado, setLado] = useState<Lado>('der');
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  // En el teléfono, de a una: con las dos, el dedo toca dos articulaciones a la vez.
  const unaSola = ancho > 0 && ancho < rem * 34;
  const una = (id: string, style?: CSSProperties) => (
    <button key={id} type="button" className="be-manos__una" data-revisada={revisadas ? '' : undefined} data-hinchada={revisadas?.hinchadas.includes(id) ? '' : undefined} data-duele={revisadas?.duelen.includes(id) ? '' : undefined} aria-pressed={revisadas?.[que].includes(id) ?? false} aria-label={`${nombreDe(id)}: ${ESTADO(revisadas, id)}`} style={style} onClick={() => marcarUnaArticulacion(que, id)} />
  );
  const mano = (l: Lado) => (
    <div key={l} className="be-manos__mano" role="group" aria-label={`Mano ${l === 'der' ? 'derecha' : 'izquierda'}`}>
      <svg viewBox={CAJA.join(' ')} aria-hidden="true" data-lado={l}>
        <path d={PIEL} />
        {HUESOS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      {DE_LA_MANO.map((a) => {
        const x = (LUGAR[a][0] - CAJA[0]) / CAJA[2];
        return una(`${l}-${a}`, conVariables({ '--x': Number((l === 'der' ? x : 1 - x).toFixed(4)), '--y': Number(((LUGAR[a][1] - CAJA[1]) / CAJA[3]).toFixed(4)) }));
      })}
    </div>
  );
  const ninguna = revisadas ? null : (
    <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-manos__ninguna" onClick={() => revisarArticulaciones({ hinchadas: [], duelen: [] })}>
      La revisé: ninguna
    </button>
  );
  return (
    <>
      <div className="be-manos__elige">
        <Segmento etiqueta="Qué se marca al tocar" valor={que} opciones={[{ valor: 'hinchadas' as const, texto: 'Hinchada' }, { valor: 'duelen' as const, texto: 'Duele' }]} alElegir={setQue} />
        {unaSola ? <Segmento etiqueta="Qué mano" valor={lado} opciones={[{ valor: 'der' as const, texto: 'Der.', dicho: 'Mano derecha' }, { valor: 'izq' as const, texto: 'Izq.', dicho: 'Mano izquierda' }]} alElegir={setLado} /> : null}
        {unaSola ? null : ninguna}
      </div>
      <div ref={caja} className="be-manos" data-una={unaSola ? '' : undefined}>
        {unaSola ? mano(lado) : mano('der')}
        <div className="be-manos__grandes">
          {(Object.keys(GRANDES) as readonly (keyof typeof GRANDES)[]).map((g) => (
            <div key={g}>
              {unaSola && lado === 'izq' ? null : una(`der-${g}`)}
              <span aria-hidden="true">{GRANDES[g]}</span>
              {unaSola && lado === 'der' ? null : una(`izq-${g}`)}
            </div>
          ))}
          {unaSola ? null : (
            <p aria-hidden="true">
              <span>Derecha</span>
              <span>Izquierda</span>
            </p>
          )}
        </div>
        {unaSola ? null : mano('izq')}
      </div>
      <p className="be-mesa__leyenda">
        {revisadas ? null : <span data-como="sin-revisar">Sin revisar hoy</span>}
        <span data-como="hinchada">Hinchada</span>
        <span data-como="duele">Duele</span>
      </p>
      {unaSola ? ninguna : null}
    </>
  );
}

/** Lo que se marcó hoy, escrito. */
function LoDeLaRevision({ hinchadas, duelen }: Articulaciones) {
  return (
    <section className="be-mesa__elegido" aria-live="polite">
      <h3>La revisión de hoy</h3>
      {([['Hinchadas', hinchadas], ['Duelen', duelen]] as const).map(([titulo, van]) => (
        <p key={titulo}>
          <strong>{titulo}:</strong> {van.length ? [...van].sort((a, b) => LAS_28.indexOf(a) - LAS_28.indexOf(b)).map(nombreDe).join(', ') : 'ninguna'}.
        </p>
      ))}
      <details>
        <summary>Qué se cuenta</summary>
        <p>Las 28 articulaciones del recuento más usado. MCF es el nudillo; IFP, la del medio del dedo. Los pies no entran: se miran aparte.</p>
        <p>No es una escala de actividad: para eso faltan datos.</p>
        <DeDonde ids={['recuentoDe28', 'recuentoSinPies']} />
      </details>
      <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => revisarArticulaciones(null)}>
        Borrar la revisión
      </button>
    </section>
  );
}

// ─── En el tiempo ───

const PREDNISONA = TOMA.find((t) => t.nombre === 'Prednisona')!;
const METOTREXATO = TOMA.find((t) => t.nombre === 'Metotrexato')!;
const NEUMOCOCO = HOJA.flatMap((h) => h.renglones).find((r) => r.nombre === 'Neumococo')!;
/** Las consultas de Reumatología que valen hoy, de la más vieja a la más nueva. */
export const losControles = (h: Historia) => {
  const corregidos = new Set(h.flatMap((x) => (x.corrige ? [x.corrige.hecho] : [])));
  return h.filter((x) => x.clase === 'consulta' && x.autor.area === 'reumatologia' && !corregidos.has(x.id)).sort((a, b) => a.fecha.localeCompare(b.fecha));
};
const DESDE = '2024-01-01';
const enX = (fecha: string): number => Math.max(0, diasEntre(DESDE, fecha)! / diasEntre(DESDE, HOY)!);
const TECHO = 16;
const COMO_ESTABA: Readonly<Record<string, string>> = { 'control-24': 'Menos dolor', 'control-25': 'Inflamadas otra vez' };

function EnElTiempo({ historia, controles }: { historia: Historia; controles: ReturnType<typeof losControles> }) {
  const serie = serieDe(historia, 'pcr');
  const ultima = serie.at(-1)!;
  const hasta = ultima.rango!.hasta!;
  const suyos = controles.filter((c) => c.fecha >= DESDE);
  const barra = (nombre: string, desde: string, dosis: string) => (
    <div>
      <strong>{nombre}</strong>
      <div>
        <i style={conVariables({ '--x': enX(desde) })} data-viene={desde < DESDE ? '' : undefined}>
          {dosis}
          {desde < DESDE ? `, desde ${desde.slice(0, 4)}` : ''}
        </i>
      </div>
    </div>
  );
  return (
    <section className="be-mesa__bloque be-mesa__ancho">
      <h3>La PCR y lo que toma</h3>
      <div className="be-brotes">
        <div className="be-brotes__controles">
          <strong>Controles</strong>
          <div>
            {suyos.map((c) => (
              <span key={c.id} style={conVariables({ '--x': enX(c.fecha) })}>
                {COMO_ESTABA[c.id]}
                <small>{cuando(c.fecha)}</small>
              </span>
            ))}
          </div>
        </div>
        <div className="be-brotes__pcr" style={conVariables({ '--hasta': hasta / TECHO })}>
          <strong>
            PCR <small>{VALORES.pcr.unidad}</small>
          </strong>
          <div role="img" aria-label={`PCR: ${serie.map((p) => `${escrito('pcr', p)} el ${cuando(p.fecha)}`).join(', ')}. Después, ninguna. El rango de los informes llega a ${hasta}.`}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={serie.map((p) => `${(enX(p.fecha) * 100).toFixed(2)},${(100 - (p.valor / TECHO) * 100).toFixed(2)}`).join(' ')} />
              <path d={`M${(enX(ultima.fecha) * 100).toFixed(2)} ${(100 - (ultima.valor / TECHO) * 100).toFixed(2)}H100`} />
            </svg>
            {serie.map((p) => (
              <b key={p.fecha} data-fuera={p.lugar === 'por-encima' ? '' : undefined} style={conVariables({ '--x': enX(p.fecha), '--y': p.valor / TECHO })}>
                {escrito('pcr', p)}
              </b>
            ))}
            <em style={conVariables({ '--x': enX(ultima.fecha) })}>{enAniosYMeses(ultima.fecha)} sin otra</em>
          </div>
        </div>
        {barra('Metotrexato', METOTREXATO.desde, METOTREXATO.dosis)}
        {barra('Prednisona', PREDNISONA.desde, PREDNISONA.dosis)}
        <p aria-hidden="true">
          {['2024', '2025', '2026'].map((a) => (
            <span key={a} style={conVariables({ '--x': enX(`${a}-01-01`) })}>
              {a}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

// ─── Lo que hay que seguir ───

/** Lo que pide la ficha, y si alguien lo midió. Del hígado no hay ningún análisis: se dice. */
function LoQuePideElMetotrexato({ historia }: { historia: Historia }) {
  const hoy = useLoDeHoy();
  const medido = (v: 'hemoglobina' | 'creatinina') => {
    const u = ultimoDe(historia, v);
    const quien = loMiroHoy(hoy, v);
    return { v, abierto: sinMirar(historia, v), mio: quien === 'reumatologia', dice: `${VALORES[v].nombre} ${escrito(v, u)}, del ${diaYMes(u.fecha)}. ${quien ? `La miró ${NOMBRE_DEL_AREA[quien]} hoy.` : sinMirar(historia, v) ? 'Está fuera de su rango y ninguna consulta la nombra.' : 'No quedó abierta.'}` };
  };
  const filas = [
    { que: 'Sangre', ...medido('hemoglobina') },
    { que: 'Riñón', ...medido('creatinina') },
    { que: 'Hígado', v: null, abierto: true, mio: false, dice: 'No hay ningún análisis cargado, en diez años de tratamiento.' },
  ];
  return (
    <Bloque titulo="Lo que se sigue con el metotrexato" cuidado="La ficha española pide mirarlos al menos cada tres meses cuando el tratamiento ya está en marcha." fuentes={fuentesDeAreas('metotrexatoCada', 'metotrexatoSangre', 'metotrexatoRinon', 'metotrexatoHigado')}>
      <ul className="be-sigue">
        {filas.map((f) => (
          <li key={f.que} data-falta={f.v ? undefined : ''} data-abierto={f.abierto ? '' : undefined}>
            <strong>{f.que}</strong>
            <span>{f.dice}</span>
            {f.v && (f.abierto || f.mio) ? (
              <button type="button" className={`be-boton be-boton--compacto ${f.mio ? 'be-boton--quieto' : 'be-boton--secundario'}`} onClick={() => mirarUnResultado(f.v, !f.mio, 'reumatologia')}>
                {f.mio ? 'Deshacer' : 'La miré'}
                <span className="visualmente-oculto"> ({VALORES[f.v].nombre})</span>
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </Bloque>
  );
}

const DENSITOMETRIA = HECHOS.find((h) => h.id === 'dmo')!;
function LosHuesos() {
  const d = densitometriaConCorticoides({ ultima: DENSITOMETRIA.fecha, corticoideDesde: PREDNISONA.desde, hoy: HOY });
  const pedido = HECHOS.find((h) => h.id === 'control-25')!;
  return (
    <Bloque titulo="La densitometría que pediste" cuidado={d.ok ? d.noDice : undefined} fuentes={fuentesDeAreas('densidadConCorticoides')}>
      <ol className="be-camino">
        <li data-esta="">
          <strong>{cuando(DENSITOMETRIA.fecha)}</strong>
          <span>La última. Valor T: −1,8 en la columna y −1,5 en el fémur.</span>
        </li>
        <li data-esta="">
          <strong>{cuando(pedido.fecha)}</strong>
          <span>Empieza la prednisona y pedís repetirla, sin fecha.</span>
        </li>
        <li>
          <strong>Hoy</strong>
          <span>{d.ok ? `Falta. Van ${d.mesesConCorticoide} meses: la guía argentina propone repetirla cada ${d.cadaMeses[0]} a ${d.cadaMeses[1]}.` : d.motivo}</span>
        </li>
      </ol>
    </Bloque>
  );
}
