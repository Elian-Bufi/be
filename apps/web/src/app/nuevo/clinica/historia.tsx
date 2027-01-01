'use client';

/**
 * La historia: la hoja única, un valor en el tiempo con lo que pasaba alrededor, y lo que quedó abierto. Cada cosa dice de qué papel
 * sale: tocarla lo abre al costado. El cuerpo acompaña y enciende lo que se mira.
 */
import { crucesDeRemedios, DICHO_DEL_NIVEL, FUENTES_CLINICAS, historiaDesde, loQueDiceAlLado, serieDe, versionesDe, vigentes, type Hecho, type Lugar } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { Ventana } from '../piezas/ventana';
import { EQUIPO, HECHOS, HOJA, PERSONA, TOMA, VIENE, type Renglon } from './caso';
import { Fecha } from './comunes';
import { Cuerpo } from './cuerpo';
import { cuando, DONDE, escrito, loAbierto, LOS_VALORES, NOMBRE_DE_LA_CLASE, NOMBRE_DEL_AREA, NOMBRE_DEL_ORIGEN, VALORES, type EnElCuerpo, type LoAbierto, type ValorQueSeMira } from './lectura';
import { EnElTiempo } from './tiempo';

const PARTES = ['hoja', 'tiempo', 'abierto'] as const;
type ParteDeLaHistoria = (typeof PARTES)[number];
type LoDeAtras = { readonly titulo: string; readonly de: readonly string[] };
type LaHistoria = readonly Hecho[];

export function Historia() {
  const leida = useMemo(() => historiaDesde(HECHOS, PERSONA.nacimiento), []);
  if (!leida.ok) return <Falla texto={`No pudimos armar la historia. ${leida.motivo}`} />;
  return <LaDeUnaPersona historia={leida.historia} />;
}

function LaDeUnaPersona({ historia }: { historia: LaHistoria }) {
  const [parte, setParte] = useState<ParteDeLaHistoria>('hoja');
  const [valor, setValor] = useState<ValorQueSeMira>('creatinina');
  // `null`: cerró el que estaba abierto y no hay ninguno. Al entrar se abre el primero.
  const [abierto, setAbierto] = useState<string | null | undefined>(undefined);
  const [senalado, setSenalado] = useState<string | null>(null);
  const [deAtras, setDeAtras] = useState<LoDeAtras | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const abiertos = useMemo(() => loAbierto(historia), [historia]);
  const elegido = abierto === null ? null : (abiertos.find((a) => a.id === abierto) ?? abiertos[0] ?? null);
  const mira: EnElCuerpo | null = (parte === 'tiempo' ? DONDE[valor] : parte === 'abierto' ? DONDE[elegido?.id ?? ''] : DONDE[senalado ?? '']) ?? null;
  const verElValor = (v: ValorQueSeMira) => {
    setValor(v);
    setParte('tiempo');
  };
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__elige">
        <Segmento
          etiqueta="La historia"
          valor={parte}
          opciones={[
            { valor: 'hoja', texto: 'La hoja' },
            { valor: 'tiempo', texto: 'En el tiempo' },
            { valor: 'abierto', texto: 'Quedó abierto', cuantas: abiertos.length },
          ]}
          alElegir={setParte}
        />
      </div>
      <div className="be-clinica__queda">
        <Cuerpo mira={mira} avance={parte === 'tiempo' ? avance : parte === 'abierto' && elegido ? abiertos.indexOf(elegido) / abiertos.length : null}>
          <p className="be-clinica__donde" data-vacio={mira ? undefined : ''}>
            {mira?.dicho}
          </p>
        </Cuerpo>
      </div>
      <div className="be-clinica__lee">
        {parte === 'hoja' ? <LaHoja historia={historia} alVerElValor={verElValor} alAbrir={setDeAtras} senalar={setSenalado} alVerLoAbierto={(id) => (setAbierto(id), setParte('abierto'))} /> : null}
        {parte === 'tiempo' ? <EnElTiempo historia={historia} valor={valor} alElegir={setValor} alAbrir={setDeAtras} alAvanzar={setAvance} /> : null}
        {parte === 'abierto' ? <LoQueQuedo abiertos={abiertos} elegido={elegido} alElegir={setAbierto} alAbrir={setDeAtras} historia={historia} /> : null}
      </div>
      {deAtras ? (
        <Ventana ancho="cajon" titulo={deAtras.titulo} bajada="De dónde sale" queMuestra={deAtras.titulo} alCerrar={() => setDeAtras(null)}>
          {deAtras.de.map((id) => (
            <Papel key={id} historia={historia} id={id} />
          ))}
        </Ventana>
      ) : null}
    </div>
  );
}

const LUGAR_CORTO: Readonly<Record<Lugar, string>> = { 'por-encima': 'Por encima del rango', 'por-debajo': 'Por debajo del rango', dentro: 'Dentro del rango', 'sin-rango': 'Sin rango', 'no-se-sabe': 'Sin un número exacto' };

export function LaHoja({ historia, alVerElValor, alAbrir, senalar, alVerLoAbierto }: { historia: LaHistoria; alVerElValor: (v: ValorQueSeMira) => void; alAbrir: (d: LoDeAtras) => void; senalar: (de: string | null) => void; alVerLoAbierto: (id: string) => void }) {
  const toma = crucesDeRemedios([...TOMA.map((t) => t.nombre), 'Ácido fólico']);
  return (
    <>
      <section aria-labelledby="clinica-ultimos">
        <h2 id="clinica-ultimos">Lo último de cada valor</h2>
        <ul className="be-clinica__ultimos">
          {LOS_VALORES.map((v) => {
            const u = serieDe(historia, v).at(-1);
            if (!u) return null;
            const fuera = u.lugar === 'por-encima' || u.lugar === 'por-debajo';
            return (
              <li key={v}>
                <button type="button" className="be-clinica__ultimo" onClick={() => alVerElValor(v)} onPointerEnter={() => senalar(v)} onPointerLeave={() => senalar(null)} onFocus={() => senalar(v)} onBlur={() => senalar(null)}>
                  <span>{VALORES[v].nombre}</span>
                  <strong>
                    {escrito(v, u)} <small>{VALORES[v].unidad}</small>
                  </strong>
                  <span className="be-clinica__lugar" data-fuera={fuera ? '' : undefined} data-sin={fuera || u.lugar === 'dentro' ? undefined : ''}>
                    {LUGAR_CORTO[u.lugar]}
                  </span>
                  <Fecha fecha={u.fecha} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="be-clinica__hoja">
        {HOJA.map((b) => (
          <section key={b.titulo} aria-label={b.titulo} data-grande={b.renglones.length > 4 ? '' : undefined}>
            <h2>{b.titulo}</h2>
            <ul>
              {b.renglones.map((r) => (
                <li key={r.nombre}>
                  <UnRenglon renglon={r} alAbrir={alAbrir} senalar={senalar} alVerLoAbierto={alVerLoAbierto} />
                </li>
              ))}
            </ul>
            {b.titulo === 'Lo que toma' && toma.ok ? (
              <div className="be-clinica__juntos">
                <h3>Cuando se toman juntos</h3>
                <ul>
                  {toma.cruces.map((c) => (
                    <li key={c.uno + c.otro}>
                      <strong>
                        {c.uno} con {c.otro.toLowerCase()}
                      </strong>
                      {DICHO_DEL_NIVEL[c.cruce.nivel]}. {c.cruce.pasa}
                      {c.cruce.porFamilia ? ` La ficha es la de ${c.cruce.porFamilia}.` : ''}{' '}
                      <a href={FUENTES_CLINICAS[c.cruce.fuente].url} target="_blank" rel="noreferrer">
                        {FUENTES_CLINICAS[c.cruce.fuente].titulo}
                        <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="be-nota">
                  {toma.dicho} {toma.noDice}
                </p>
                {toma.noLosConoce.length ? <p>La tabla todavía no conoce: {toma.noLosConoce.join(', ').toLowerCase()}. De esos no dice nada.</p> : null}
              </div>
            ) : null}
          </section>
        ))}
        <section aria-label="Lo que viene">
          <h2>Lo que viene</h2>
          <ul>
            {VIENE.map((v) => (
              <li key={v.fecha}>
                <span className="be-clinica__renglon">
                  <strong>{v.que}</strong>
                  <span>{cuando(v.fecha)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function UnRenglon({ renglon: r, alAbrir, senalar, alVerLoAbierto }: { renglon: Renglon; alAbrir: (d: LoDeAtras) => void; senalar: (de: string | null) => void; alVerLoAbierto: (id: string) => void }) {
  const dice = (
    <>
      <strong>{r.nombre}</strong>
      <span>{r.dice}</span>
    </>
  );
  const enciende = DONDE[r.nombre] ? { onPointerEnter: () => senalar(r.nombre), onPointerLeave: () => senalar(null), onFocus: () => senalar(r.nombre), onBlur: () => senalar(null) } : {};
  return (
    <>
      {r.de.length ? (
        <button type="button" className="be-clinica__renglon" aria-haspopup="dialog" {...enciende} onClick={() => alAbrir({ titulo: r.nombre, de: r.de })}>
          {dice}
          <Icono nombre="derecha" tamano={18} />
        </button>
      ) : (
        <span className="be-clinica__renglon" data-falta={r.falta ? '' : undefined}>
          {dice}
        </span>
      )}
      {r.abierto ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alVerLoAbierto(r.abierto!)}>
          Ver lo que quedó abierto<span className="visualmente-oculto"> de {r.nombre}</span>
        </button>
      ) : null}
    </>
  );
}

export function LoQueQuedo({ abiertos, elegido, alElegir, alAbrir, historia }: { abiertos: readonly LoAbierto[]; elegido: LoAbierto | null; alElegir: (id: string | null) => void; alAbrir: (d: LoDeAtras) => void; historia: LaHistoria }) {
  const van = vigentes(historia);
  return (
    <section aria-labelledby="clinica-abierto">
      <h2 id="clinica-abierto">Lo que quedó sin cerrar</h2>
      <p className="be-nota">Cada cosa tiene un área que la sigue. BE encuentra los resultados que nadie nombró y los pedidos sin respuesta; lo demás lo anotó {EQUIPO.clinica} al armar la hoja.</p>
      {abiertos.length ? null : <p className="be-vacio">No quedó nada abierto.</p>}
      <ol className="be-clinica__abiertos">
        {abiertos.map((a) => {
          const es = a === elegido;
          return (
            <li key={a.id} data-elegido={es ? '' : undefined}>
              <h3>
                <button type="button" aria-expanded={es} onClick={() => alElegir(es ? null : a.id)}>
                  <i aria-hidden="true" />
                  <span>
                    {a.titulo}
                    <small>
                      Le toca a {NOMBRE_DEL_AREA[a.toca]}, {EQUIPO[a.toca]}
                    </small>
                  </span>
                </button>
              </h3>
              {es ? (
                <div>
                  <p>{a.dice}</p>
                  <ul>
                    {a.de.flatMap((id) => {
                      const h = van.find((x) => x.id === id);
                      return h
                        ? [
                            <li key={id}>
                              <button type="button" className="be-clinica__renglon" aria-haspopup="dialog" onClick={() => alAbrir({ titulo: h.titulo, de: [id] })}>
                                <strong>{h.titulo}</strong>
                                <span>
                                  {NOMBRE_DEL_AREA[h.autor.area]} · <Fecha fecha={h.fecha} />
                                </span>
                                <Icono nombre="derecha" tamano={18} />
                              </button>
                            </li>,
                          ]
                        : [];
                    })}
                  </ul>
                  <p className="be-nota">{a.encontrado === 'solo' ? 'Lo encontró BE en los papeles.' : `Lo anotó ${EQUIPO.clinica}.`}</p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const quienEs = (a: Hecho['autor']): string => (a.area === 'persona' ? a.nombre : a.area === 'guardia' ? 'La guardia' : `${a.nombre}, ${NOMBRE_DEL_AREA[a.area]}`);
/** Un hecho entero, con lo que decía antes si se corrigió. De uno retirado va solo cuándo y quién: puede ser de otra persona. */
export function Papel({ historia, id }: { historia: LaHistoria; id: string }) {
  const leido = versionesDe(historia, id);
  if (leido?.retirado)
    return (
      <p className="be-clinica__papel">
        Este papel se retiró el {cuando(leido.retirado.cuando)}. Lo hizo {quienEs(leido.retirado.quien)}.
      </p>
    );
  const versiones = leido?.versiones ?? [];
  const h = versiones.at(-1);
  if (!h) return null;
  const quien = quienEs(h.autor);
  return (
    <article className="be-clinica__papel">
      <h3>{h.titulo}</h3>
      <p className="be-nota">
        {NOMBRE_DE_LA_CLASE[h.clase]} · <Fecha fecha={h.fecha} /> · {h.clase === 'laboratorio' ? `Lo pidió ${quien}` : quien}
      </p>
      {h.texto ? <p>{h.texto}</p> : null}
      <Numeros hecho={h} />
      <p className="be-nota">
        {NOMBRE_DEL_ORIGEN[h.origen]}. Cargado el {cuando(h.cargado)}.
      </p>
      {loQueDiceAlLado(historia, id).map((d) => (
        <div key={d.id} className="be-clinica__version">
          <h4>Lo que dice {d.autor.nombre}</h4>
          <p>{d.texto}</p>
          <p className="be-nota">Lo dejó al lado el {cuando(d.cargado)}. El papel no cambia.</p>
        </div>
      ))}
      {versiones.slice(0, -1).map((v, i) => (
        <div key={v.id} className="be-clinica__version">
          <h4>Lo que decía antes</h4>
          <Numeros hecho={v} />
          <p className="be-nota">
            Se corrigió el {cuando(versiones[i + 1].cargado)}. {versiones[i + 1].corrige?.porque}
          </p>
        </div>
      ))}
    </article>
  );
}

const Numeros = ({ hecho }: { hecho: Hecho }) => {
  const van = LOS_VALORES.flatMap((v) => (hecho.valores?.[v] ? [[v, hecho.valores[v]] as const] : []));
  return van.length ? (
    <dl className="be-datos">
      {van.map(([v, n]) => (
        <div key={v}>
          <dt>{VALORES[v].nombre}</dt>
          <dd>
            {escrito(v, n)} {VALORES[v].unidad}
            {n.original && n.original.valor !== n.valor ? (
              <small>
                El laboratorio lo mandó como {String(n.original.valor).replace('.', ',')} {n.original.ucum}
              </small>
            ) : null}
            {n.rango && n.rango.desde !== null && n.rango.hasta !== null ? (
              <small>
                Rango del informe: de {escrito(v, n.rango.desde)} a {escrito(v, n.rango.hasta)}
              </small>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  ) : null;
};
