'use client';

/**
 * La mesa de Laboratorio.
 * Lo que se pregunta al abrir: de todo lo que salió de acá, ¿qué no nombra ninguna consulta, y qué muestra falta?
 * Lo contesta la gradilla: un tubo por análisis, con cada resultado a la misma altura. Lleno, lo nombra una consulta; vacío, ninguna.
 * - Cada número va contra el rango de **su** informe. Un resultado viejo que después volvió al rango no queda abierto.
 * - No dice qué toma, qué tiene ni que la operan: Laboratorio no lo ve. Tampoco pone un corte propio para «no puede esperar».
 */
import { cambioReal, controlDespuesDeLaDosis, diasEntre, loQueQuedoAbierto, serieDe, valorCritico, vigentes, type AreaMedica, type Hecho, type Historia, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { Segmento } from '../../piezas/segmento';
import { conVariables } from '../../piezas/variables';
import { EQUIPO, HOY } from '../caso';
import { Fuentes } from '../comunes';
import { cuando, escrito, fuentesDe, NOMBRE_DEL_AREA, trazado, VALORES } from '../lectura';
import { diaYMes, diasDesde, fuentesDeAreas } from './lectura-areas';
import { avisar, historiaDeHoy, retirarElAviso, useLoDeHoy, type Aviso } from './memoria';
import { Bloque, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('laboratorio');
/** Entero, como lo dice la fuente: la cantidad, que no tenga calorías y la última hora. */
export const EL_AYUNO = 'Ocho horas sin comer. En ese tiempo puede tomar hasta 300 ml de líquido sin calorías, mejor agua, y nada en la última hora';
/** Siempre en este orden y a esta altura: así una fila se lee de un tubo al otro. */
const FILAS = ['creatinina', 'hemoglobina', 'potasio', 'tsh', 'pcr'] as const;
type Fila = (typeof FILAS)[number];
const CORTO: Readonly<Record<Fila, string>> = { creatinina: 'Crea', hemoglobina: 'Hb', potasio: 'K', tsh: 'TSH', pcr: 'PCR' };
const FLECHA: Readonly<Partial<Record<PuntoDeLaSerie['lugar'], string>>> = { 'por-encima': '↑', 'por-debajo': '↓' };

export interface QuienLoLeyo {
  readonly area: AreaMedica;
  readonly fecha: string;
  readonly dias: number;
}
/** La primera consulta que nombró ese resultado, y cuántos días después. */
export function quienLoLeyo(h: Historia, hecho: string, valor: Fila): QuienLoLeyo | null {
  const salio = h.find((x) => x.id === hecho)?.fecha;
  const de = vigentes(h).filter((x) => x.reviso?.some((r) => r.hecho === hecho && r.valor === valor)).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const dias = de && salio ? diasEntre(salio, de.fecha) : null;
  return de && dias !== null && de.autor.area !== 'persona' ? { area: de.autor.area, fecha: de.fecha, dias } : null;
}
export type ComoQuedo = 'leido' | 'sin-nombrar' | 'abierto';
export interface Resultado {
  readonly valor: Fila;
  readonly punto: PuntoDeLaSerie;
  readonly leyo: QuienLoLeyo | null;
  readonly como: ComoQuedo;
  /** Estaba fuera de su rango y uno posterior dio adentro: cuándo. */
  readonly volvio: string | null;
}
export interface Tubo {
  readonly hecho: Hecho;
  readonly resultados: readonly Resultado[];
}
/** Un tubo por análisis. `abierto`: fuera de su rango, sin que una consulta lo nombre y sin otro posterior que haya vuelto: lo mismo que decide el dominio. */
export function losTubos(h: Historia): readonly Tubo[] {
  const abiertos = new Map(loQueQuedoAbierto(h, HOY).flatMap((a) => (a.clase === 'sin-revisar' ? [[a.valor, a.punto.fecha] as const] : [])));
  const series = new Map(FILAS.map((v) => [v, serieDe(h, v)]));
  const volvioEl = (v: Fila, p: PuntoDeLaSerie): string | null => (FLECHA[p.lugar] ? (series.get(v)!.find((q) => q.lugar === 'dentro' && q.fecha > p.fecha)?.fecha ?? null) : null);
  const sigue = (v: Fila, p: PuntoDeLaSerie): boolean => abiertos.has(v) && Boolean(FLECHA[p.lugar]) && !volvioEl(v, p);
  return vigentes(h)
    .filter((x) => x.clase === 'laboratorio')
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((hecho) => ({
      hecho,
      resultados: FILAS.flatMap((valor): readonly Resultado[] => {
        const punto = series.get(valor)!.find((p) => p.hecho.id === hecho.id);
        if (!punto) return [];
        const leyo = quienLoLeyo(h, hecho.id, valor);
        return [{ valor, punto, leyo, como: leyo ? 'leido' : sigue(valor, punto) ? 'abierto' : 'sin-nombrar', volvio: volvioEl(valor, punto) }];
      }),
    }));
}
/** Lo pedido que mide el laboratorio y no llegó. Un estudio por imágenes no es de esta mesa. */
export const loQueNoLlego = (h: Historia) => loQueQuedoAbierto(h, HOY).flatMap((a) => (a.clase === 'pedido' && a.pedido.mide?.length ? [a] : []));
const NO_LLEGO = 'no-llego';
const numero = (r: Pick<Resultado, 'valor' | 'punto'>): string => `${escrito(r.valor, r.punto)} ${VALORES[r.valor].unidad}`;
const areaDe = (h: Hecho): string => (h.autor.area === 'persona' ? NOMBRE_DE_ELLA : NOMBRE_DEL_AREA[h.autor.area]);

export function Laboratorio({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const tubos = useMemo(() => losTubos(historia), [historia]);
  const [falta] = loQueNoLlego(historia);
  const ultimo = tubos.at(-1)!;
  const [cual, setCual] = useState(ultimo.hecho.id);
  const elegido = tubos.find((t) => t.hecho.id === cual) ?? null;
  const todos = tubos.flatMap((t) => t.resultados);
  const abiertos = todos.filter((r) => r.como === 'abierto');
  const leidos = tubos.flatMap((t) => t.resultados.flatMap((r) => (r.leyo ? [r.leyo.dias] : [])));
  const atraso = falta?.pedido.antesDe ? controlDespuesDeLaDosis({ cambio: falta.hecho.fecha, antesDe: falta.pedido.antesDe, medidas: [], hoy: HOY }) : null;
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={abiertos.length ? `Salieron ${todos.length} resultados. ${abiertos.length === 1 ? 'Uno sigue' : `${abiertos.length} siguen`} fuera de su rango y ninguna consulta ${abiertos.length === 1 ? 'lo' : 'los'} nombra.` : `Salieron ${todos.length} resultados. Ninguno sigue fuera de su rango sin que una consulta lo nombre.`}
      dibujo={<LaGradilla tubos={tubos} falta={falta ? { mide: falta.pedido.mide as readonly Fila[], antesDe: falta.pedido.antesDe! } : null} cual={cual} alElegir={setCual} />}
      costado={
        <>
          {elegido ? (
            <ElInforme tubo={elegido} />
          ) : falta ? (
            <Bloque titulo={`${falta.pedido.que}: no llegó`}>
              <p>
                La pidió {areaDe(falta.hecho)} el {cuando(falta.hecho.fecha)}, para antes del {cuando(falta.pedido.antesDe!)}. No hay ninguna muestra cargada.
              </p>
              {atraso?.ok && atraso.semanasDeAtraso ? <p className="be-mesa__ojo">Van {atraso.semanasDeAtraso} semanas de atraso.</p> : null}
            </Bloque>
          ) : null}
          <Bloque titulo="Para hoy">
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="laboratorio" />
              {falta ? (
                <li>
                  <strong>Falta una muestra.</strong> {falta.pedido.que}, para antes del {cuando(falta.pedido.antesDe!)}.
                </li>
              ) : null}
              <li>
                <strong>El análisis más nuevo</strong> salió hace {diasDesde(ultimo.hecho.fecha)} días. Lo pidió {areaDe(ultimo.hecho)}.
              </li>
            </ul>
          </Bloque>
        </>
      }
    >
      <section className="be-mesa__bloque be-mesa__ancho">
        <h3>Cada valor en el tiempo, con el rango de su informe</h3>
        <div className="be-series">
          {FILAS.map((v) => (
            <UnaSerie key={v} valor={v} serie={serieDe(historia, v)} abiertos={new Set(tubos.flatMap((t) => t.resultados.filter((r) => r.valor === v && r.como === 'abierto').map(() => t.hecho.id)))} />
          ))}
        </div>
        <details>
          <summary>De dónde sale</summary>
          <p>«Se mueve solo» es cuánto cambia ese análisis en una misma persona sin que pase nada. No dice por qué cambió.</p>
          <Fuentes fuentes={fuentesDe(...FILAS.flatMap((v) => (cambioDe(v, serieDe(historia, v))?.fuentes ?? [])))} />
        </details>
      </section>
      <ElLlamado tubo={ultimo} />
      <Bloque titulo="Antes de la próxima muestra" fuentes={fuentesDeAreas('muestraAyuno', 'muestraHora', 'muestraReposo', 'muestraRemedios')}>
        <ul className="be-mesa__alarmas be-hilos__preguntas">
          <li>{EL_AYUNO}</li>
          <li>Sacarla entre las 7 y las 9 de la mañana</li>
          <li>Quince minutos sentada antes</li>
          <li>Preguntarle qué tomó esa mañana, y anotarlo en la muestra</li>
        </ul>
      </Bloque>
      <Bloque titulo="Sus cuentas, ya cargadas">
        <dl className="be-datos">
          <div>
            <dt>Los nombra una consulta</dt>
            <dd>
              {leidos.length} de {todos.length}
              <small>Los demás no figuran en ninguna</small>
            </dd>
          </div>
          <div>
            <dt>Cuánto tardó en nombrarse</dt>
            <dd>
              {leidos.length ? `De ${Math.min(...leidos)} a ${Math.max(...leidos)} días` : 'Todavía nada'}
              <small>Desde que salió el informe</small>
            </dd>
          </div>
        </dl>
      </Bloque>
      <Bloque titulo="Lo que le pasa al siguiente">
        {falta ? <Dejar aviso={{ id: 'laboratorio-falta', de: 'laboratorio', para: 'endocrinologia', dice: `${falta.pedido.que}: no llegó ninguna muestra. Era para antes del ${cuando(falta.pedido.antesDe!)}.` }} texto="Dejárselo a Endocrinología" /> : null}
        <Dejar aviso={{ id: 'laboratorio-muestra', de: 'laboratorio', para: 'enfermeria', dice: `Para la próxima muestra de sangre. ${EL_AYUNO}. Entre las 7 y las 9 de la mañana, y quince minutos sentada antes. Anotar qué tomó esa mañana.` }} texto="Dejárselo a Enfermería" />
      </Bloque>
    </Mesa>
  );
}

function LaGradilla({ tubos, falta, cual, alElegir }: { tubos: readonly Tubo[]; falta: { readonly mide: readonly Fila[]; readonly antesDe: string } | null; cual: string; alElegir: (id: string) => void }) {
  const DICHO: Readonly<Record<ComoQuedo, string>> = { leido: 'lo nombra una consulta', 'sin-nombrar': 'no lo nombra ninguna consulta', abierto: 'sigue fuera de su rango y no lo nombra ninguna consulta' };
  return (
    <>
      <div className="be-tubos" role="group" aria-label="Sus análisis, del más viejo al más nuevo">
        <div className="be-tubos__nombres" aria-hidden="true">
          <span>Se nombró a los</span>
          <span>
            {FILAS.map((v) => (
              <b key={v} data-corto={CORTO[v]}>
                {VALORES[v].nombre}
              </b>
            ))}
          </span>
        </div>
        {tubos.map(({ hecho, resultados }) => {
          const dias = resultados.flatMap((r) => (r.leyo ? [r.leyo.dias] : []));
          const abierto = !dias.length && resultados.some((r) => r.como === 'abierto');
          return (
            <button
              key={hecho.id}
              type="button"
              aria-pressed={hecho.id === cual}
              data-abierto={abierto ? '' : undefined}
              aria-label={`Análisis del ${cuando(hecho.fecha)}. ${resultados.map((r) => `${VALORES[r.valor].nombre} ${numero(r)}, ${DICHO[r.como]}${r.volvio ? `, y volvió a su rango el ${cuando(r.volvio)}` : ''}`).join('. ')}.`}
              onClick={() => alElegir(hecho.id)}
            >
              <small>{dias.length ? `${Math.min(...dias)} días` : 'Sin nombrar'}</small>
              <span className="be-tubos__vidrio">
                {FILAS.map((v) => {
                  const r = resultados.find((x) => x.valor === v);
                  return (
                    <b key={v} data-como={r?.como}>
                      {r ? escrito(v, r.punto) : ''}
                      {r && FLECHA[r.punto.lugar] ? <i>{FLECHA[r.punto.lugar]}</i> : null}
                    </b>
                  );
                })}
              </span>
              <span className="be-tubos__dia">
                {diaYMes(hecho.fecha)} <small>{hecho.fecha.slice(0, 4)}</small>
              </span>
            </button>
          );
        })}
        {falta ? (
          <button type="button" aria-pressed={cual === NO_LLEGO} data-falta="" aria-label={`Falta una muestra: ${falta.mide.map((v) => VALORES[v].nombre).join(', ')}, pedida para antes del ${cuando(falta.antesDe)}.`} onClick={() => alElegir(NO_LLEGO)}>
            <small>No llegó</small>
            <span className="be-tubos__vidrio">
              {FILAS.map((v) => (
                <b key={v} data-como={falta.mide.includes(v) ? 'falta' : undefined}>
                  {falta.mide.includes(v) ? '?' : ''}
                </b>
              ))}
            </span>
            <span className="be-tubos__dia">
              Para el {diaYMes(falta.antesDe)}
            </span>
          </button>
        ) : null}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="leido">Lo nombra una consulta</span>
        <span data-como="sin-nombrar">No lo nombra ninguna</span>
        <span data-como="abierto">No lo nombra ninguna, y sigue fuera de su rango</span>
      </p>
    </>
  );
}

/** El informe del tubo elegido: cada número sobre el rango que trajo, con quién lo nombró. */
export function ElInforme({ tubo: { hecho, resultados } }: { tubo: Tubo }) {
  return (
    <section className="be-mesa__bloque">
      <h3>
        El informe del {cuando(hecho.fecha)} <small>Lo pidió {areaDe(hecho)}</small>
      </h3>
      <ul className="be-informe">
        {resultados.map((r) => {
          const rango = r.punto.rango!;
          const [desde, hasta] = [rango.desde ?? 0, rango.hasta!];
          // El rango ocupa siempre el mismo lugar; lo que se va muy lejos queda en la punta, con su número al lado.
          const en = Math.min(0.97, Math.max(0.03, 0.2 + (0.5 * (r.punto.valor - desde)) / (hasta - desde)));
          return (
            <li key={r.valor} data-como={r.como}>
              <strong>{VALORES[r.valor].nombre}</strong>
              <b>{numero(r)}</b>
              <i aria-hidden="true" style={conVariables({ '--en': en })} />
              <small>
                Rango: {escrito(r.valor, desde)} a {escrito(r.valor, hasta)}.{' '}
                {r.leyo ? `${r.leyo.fecha === HOY ? 'Lo miró hoy' : 'Lo nombró'} ${NOMBRE_DEL_AREA[r.leyo.area]}${r.leyo.fecha === HOY ? '' : `, el ${cuando(r.leyo.fecha)}`}.` : 'No lo nombra ninguna consulta.'}
                {r.volvio ? ` Volvió a su rango el ${cuando(r.volvio)}.` : ''}
              </small>
            </li>
          );
        })}
      </ul>
      {hecho.texto ? <p className="be-nota">{hecho.texto}</p> : null}
    </section>
  );
}

const cambioDe = (analisis: Fila, serie: readonly PuntoDeLaSerie[]) => {
  const r = cambioReal({ analisis, antes: serie[0], ahora: serie.at(-1)! });
  return r.ok ? r : null;
};

function UnaSerie({ valor, serie, abiertos }: { valor: Fila; serie: readonly PuntoDeLaSerie[]; abiertos: ReadonlySet<string> }) {
  const t = trazado(serie);
  if (!t) return null;
  const [primero, ultimo] = [serie[0], serie.at(-1)!];
  const c = cambioDe(valor, serie);
  return (
    <figure>
      <figcaption>
        <strong>{VALORES[valor].nombre}</strong>
        <span>
          {escrito(valor, primero)} a {escrito(valor, ultimo)} <small>{VALORES[valor].unidad}</small>
        </span>
      </figcaption>
      <div role="img" aria-label={`${VALORES[valor].nombre}: ${serie.map((p) => `${escrito(valor, p)} el ${cuando(p.fecha)}`).join(', ')}.`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={serie.map((p) => `${(t.x(p.fecha) * 100).toFixed(2)},${(100 - t.y(p.valor) * 100).toFixed(2)}`).join(' ')} />
        </svg>
        {serie.map((p) => (
          <span key={p.fecha} style={conVariables({ '--x': t.x(p.fecha), '--y': t.y(p.valor), '--desde': t.y(p.rango?.desde ?? 0), '--hasta': t.y(p.rango?.hasta ?? p.valor) })}>
            <i />
            <b data-abierto={abiertos.has(p.hecho.id) ? '' : undefined} />
          </span>
        ))}
      </div>
      {c ? <small>{c.esMasDeLoQueVariaSolo ? 'Cambió más de lo que se mueve solo.' : 'Entra en lo que se mueve solo.'}</small> : null}
    </figure>
  );
}

const AHORA = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** El aviso por teléfono de un resultado: qué, a quién, a qué hora y que lo repitió. Cuál no puede esperar lo elige quien llama. */
export const elLlamado = (r: Pick<Resultado, 'valor' | 'punto'>, para: 'clinica' | 'traumatologia', hora: string): Aviso => ({
  id: 'laboratorio-llamado',
  de: 'laboratorio',
  para,
  hora,
  dice: `${VALORES[r.valor].nombre} ${numero(r)}, del ${cuando(r.punto.fecha)}. Por teléfono a las ${hora}: atendió ${EQUIPO[para]} y repitió el dato.`,
});
function ElLlamado({ tubo }: { tubo: Tubo }) {
  const hecho = useLoDeHoy().avisos.find((a) => a.id === 'laboratorio-llamado');
  const [valor, setValor] = useState<Fila>(tubo.resultados[0].valor);
  const [para, setPara] = useState<'traumatologia' | 'clinica'>('traumatologia');
  const r = tubo.resultados.find((x) => x.valor === valor)!;
  const corte = valorCritico({ analisis: valor, valor: r.punto, internado: false });
  return (
    <Bloque titulo="Un resultado que no puede esperar" cuidado="Avisar no es leerlo: sigue abierto hasta que una consulta lo mire." fuentes={fuentesDeAreas('criticoSinLista', 'criticoRepite', 'criticoRegistro')}>
      {hecho ? (
        <>
          <p role="status">
            <Icono nombre="tilde" tamano={18} /> {hecho.dice}
          </p>
          <dl className="be-datos">
            <div>
              <dt>Cuándo</dt>
              <dd>
                {cuando(HOY)}
                <small>A las {hecho.hora}</small>
              </dd>
            </div>
            <div>
              <dt>Avisó</dt>
              <dd>{YO.persona}</dd>
            </div>
          </dl>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => retirarElAviso(hecho.id)}>
            Deshacer
          </button>
        </>
      ) : (
        <>
          <p>Cuál no puede esperar lo decide el laboratorio con su equipo médico. Se avisa por teléfono y queda anotado.</p>
          <Segmento etiqueta="Qué resultado" valor={valor} opciones={tubo.resultados.map((x) => ({ valor: x.valor, texto: `${CORTO[x.valor]} ${escrito(x.valor, x.punto)}` }))} alElegir={setValor} />
          <Segmento etiqueta="A quién" valor={para} opciones={[{ valor: 'traumatologia' as const, texto: 'Traumatología' }, { valor: 'clinica' as const, texto: 'Clínica médica' }]} alElegir={setPara} />
          {corte.ok ? null : <p className="be-nota">{corte.motivo}</p>}
          <button type="button" className="be-boton be-boton--compacto" onClick={() => avisar(elLlamado(r, para, AHORA.format(new Date())))}>
            <Icono nombre="tilde" tamano={18} />
            Atendió {EQUIPO[para]} y lo repitió
          </button>
        </>
      )}
    </Bloque>
  );
}
