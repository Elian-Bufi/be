'use client';

/**
 * La historia: la hoja única, un valor en el tiempo con lo que pasaba alrededor, y lo que quedó abierto. Cada cosa dice de qué papel
 * sale: tocarla lo abre al costado. En la hoja el cuerpo es el índice: cada cosa está encendida en su lugar y unida con su nombre, y
 * alrededor van los años, con una marca por papel: al recorrerlos, la hoja muestra lo que se sabía ese día. En las otras dos partes,
 * acompaña y enciende lo que se mira.
 */
import { crucesDeRemedios, DICHO_DEL_NIVEL, FUENTES_CLINICAS, loQueDiceAlLado, serieDe, SI_ES_MUY_ALTA, versionesDe, vigentes, type Hecho, type Lugar } from '@be/domain/dist/clinica';
import { useCallback, useMemo, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { useMedida } from '../piezas/usar-medida';
import { Ventana } from '../piezas/ventana';
import { laPresionDeHoy, loQueSeHizoHoy } from './areas/lectura-areas';
import { historiaDeHoy, lasMuyAltas, POR_QUE_NO_HAY_HISTORIA, useLoDeHoy } from './areas/memoria';
import { EQUIPO, HOJA, TOMA, VIENE, type Renglon } from './caso';
import { Fecha } from './comunes';
import { Cuerpo, type AdondeVa } from './cuerpo';
import { AroDelTiempo, elAroDelIndice, LosNombres, METROS_EN_EL_ARO, useLasLineas } from './indice';
import { cuando, deQueHabla, DONDE, ENTERO, enReposo, enSuLugar, desdeCuando, escrito, hastaEl, INDICE, loAbierto, loQueDecia, LOS_VALORES, NOMBRE_DE_LA_CLASE, NOMBRE_DEL_AREA, NOMBRE_DEL_ORIGEN, tomabaEseDia, VALORES, type EnElCuerpo, type LoAbierto, type ValorQueSeMira } from './lectura';
import { EnElTiempo } from './tiempo';

const PARTES = ['hoja', 'tiempo', 'abierto'] as const;
type ParteDeLaHistoria = (typeof PARTES)[number];
type LoDeAtras = { readonly titulo: string; readonly de: readonly string[] };
type LaHistoria = readonly Hecho[];

/** La misma historia que leen las mesas: lo que se miró hoy en una ya está acá, y lo que eso cerró también. */
export function Historia() {
  const { mirados } = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(mirados), [mirados]);
  if (POR_QUE_NO_HAY_HISTORIA) return <Falla texto={`No pudimos armar la historia. ${POR_QUE_NO_HAY_HISTORIA}`} />;
  return <LaDeUnaPersona historia={historia} />;
}

function LaDeUnaPersona({ historia }: { historia: LaHistoria }) {
  const [parte, setParte] = useState<ParteDeLaHistoria>('hoja');
  const [valor, setValor] = useState<ValorQueSeMira>('creatinina');
  // `null`: cerró el que estaba abierto y no hay ninguno. Al entrar se abre el primero.
  const [abierto, setAbierto] = useState<string | null | undefined>(undefined);
  /** Lo que se señala, en la hoja o en el cuerpo: se enciende de los dos lados. */
  const [senalados, setSenalados] = useState<readonly string[]>([]);
  /** Lo que se tocó: ahí va la cámara. */
  const [mirado, setMirado] = useState<string | null>(null);
  /** Hasta qué día se mira. Sin uno, hasta hoy. */
  const [dia, setDia] = useState<string | null>(null);
  /** Se está arrastrando el punto: al soltarlo, vuelve a hoy. */
  const [recorre, setRecorre] = useState(false);
  const [deAtras, setDeAtras] = useState<LoDeAtras | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const abiertos = useMemo(() => loAbierto(historia), [historia]);
  const elegido = abierto === null ? null : (abiertos.find((a) => a.id === abierto) ?? abiertos[0] ?? null);
  const papeles = useMemo(() => vigentes(historia), [historia]);
  const indice = useMemo(() => INDICE.filter((i) => HOJA.some((b) => b.renglones.some((r) => r.nombre === i.id)) || LOS_VALORES.some((v) => v === i.id && serieDe(historia, v).length > 0)), [historia]);
  const lineas = useLasLineas(indice);
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const aro = useMemo(() => (w && h ? elAroDelIndice(w, h, rem) : null), [w, h, rem]);
  /** Todo lo que puede encenderse al recorrer los años. */
  const piezas = useMemo(() => [...new Set(enSuLugar([...new Set(papeles.flatMap(deQueHabla))]))], [papeles]);
  const delDia = useMemo(() => (dia ? [...new Set(papeles.filter((p) => p.fecha === dia).flatMap(deQueHabla))] : null), [dia, papeles]);
  /** Lo del cuerpo que ese día todavía no estaba en ningún papel. */
  const faltan = useMemo(() => (dia ? indice.map((i) => i.id).filter((id) => (desdeCuando(historia, id) ?? '9') > dia) : []), [dia, historia, indice]);
  const enLaHoja = useMemo((): AdondeVa => {
    const enElAro = (c: EnElCuerpo): AdondeVa => (aro ? { ...c, alto: ((c.alto ?? METROS_EN_EL_ARO) * h) / (aro.r * 2), medio: aro.y } : c);
    // Lo señalado, o lo de ese día, se enciende del todo; lo que ya se sabía queda suave, y lo que todavía no, apagado. De cerca, solo eso.
    const fuerte = senalados.length ? senalados : mirado ? [mirado] : [];
    const luz = enSuLugar(fuerte.length ? fuerte : (delDia ?? []));
    const suave = (mirado ? [] : enReposo(indice.map((i) => i.id).filter((id) => !faltan.includes(id)))).filter((n) => !luz.includes(n));
    const dicho = fuerte.length ? fuerte.map((id) => DONDE[id]?.dicho).filter(Boolean).join('. ') : delDia ? (delDia.map((id) => DONDE[id].dicho).join('. ') || 'Ese día no nombra una parte del cuerpo') : 'Lo que dice la historia, cada cosa en su lugar';
    return { ...enElAro(mirado ? DONDE[mirado] : ENTERO), luz, suave, dicho };
  }, [aro, delDia, faltan, h, indice, mirado, senalados]);
  const mira: AdondeVa | null = (parte === 'tiempo' ? DONDE[valor] : parte === 'abierto' ? DONDE[elegido?.id ?? ''] : enLaHoja) ?? null;
  const senalar = useCallback((ids: readonly string[]) => setSenalados((antes) => (String(antes) === String(ids) ? antes : ids)), []);
  const verElValor = (v: ValorQueSeMira) => {
    setValor(v);
    setParte('tiempo');
    setSenalados([]);
  };
  const esHoja = parte === 'hoja';
  // Con el dedo, cada nombre mide 44 puntos.
  const cada = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 44 : Math.max(30, rem * 1.9);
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
        <Cuerpo
          mira={mira}
          avance={parte === 'tiempo' ? avance : parte === 'abierto' && elegido ? abiertos.indexOf(elegido) / abiertos.length : null}
          {...(esHoja
            ? {
                aro: aro ? <AroDelTiempo papeles={papeles} lugar={aro} dia={dia} recorre={recorre} alElegir={(f) => (setDia(f), setMirado(null))} alRecorrer={(f, sigue) => (setRecorre(sigue), setDia(f), setMirado(null), setSenalados([]))} /> : <></>,
                alDibujar: lineas.seguir,
                prepara: piezas,
                alPuntero: (p) => {
                  if (!p) return senalar([]);
                  // De cerca los otros lugares no están a la vista: tocar el cuerpo vuelve a verlo entero.
                  if (mirado) return void (p.toca && setMirado(null));
                  const ids = lineas.cerca(p.x, p.y);
                  if (!p.toca) return senalar(ids);
                  senalar([]);
                  setMirado(ids[0] ?? null);
                },
              }
            : {})}
        >
          <div ref={caja} className="be-clinica__encima">
            {esHoja && aro ? <LosNombres indice={indice} lineas={lineas} lugar={aro} cada={cada} rem={rem} senalados={senalados} mirado={mirado} deEseDia={delDia} faltan={faltan} alSenalar={senalar} alMirar={setMirado} /> : null}
            {/* Mientras se arrastra, lo de ese día se lee al lado del dedo. */}
            {esHoja && recorre ? (
              <p className="be-indice__ahi">
                <strong>{dia ? cuando(dia) : 'Hoy'}</strong>
                {dia ? papeles.filter((p) => p.fecha === dia).map(enUnaLinea).join('. ') : 'Toda la historia'}
              </p>
            ) : null}
          </div>
          {/* En la hoja lo dicen los nombres. */}
          {esHoja ? null : (
            <p className="be-clinica__donde" data-vacio={mira ? undefined : ''}>
              {mira?.dicho}
            </p>
          )}
        </Cuerpo>
      </div>
      <div className="be-clinica__lee">
        {esHoja && dia && !recorre ? <ElDia dia={dia} papeles={papeles} alAbrir={setDeAtras} alIr={setDia} /> : null}
        {esHoja ? <LaHoja historia={historia} dia={dia} senalados={senalados.length ? senalados : mirado ? [mirado] : []} alVerElValor={verElValor} alAbrir={setDeAtras} senalar={(id) => senalar(id ? [id] : [])} alMirar={setMirado} alVerLoAbierto={(id) => (setAbierto(id), setParte('abierto'))} /> : null}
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

const losValores = (h: Hecho): string => LOS_VALORES.filter((v) => h.valores?.[v]).map((v) => `${VALORES[v].nombre} ${escrito(v, h.valores![v]!)}`).join(', ');
/** Un papel, dicho corto: de un análisis, sus números. */
const enUnaLinea = (h: Hecho): string => (h.clase === 'laboratorio' && losValores(h)) || h.titulo;
/** Lo que hay de un día: sus papeles, y cómo pasar al de antes o al de después. */
export function ElDia({ dia, papeles, alAbrir, alIr }: { dia: string; papeles: LaHistoria; alAbrir: (d: LoDeAtras) => void; alIr: (fecha: string | null) => void }) {
  const dias = [...new Set(papeles.map((p) => p.fecha))].sort();
  const va = dias.indexOf(dia);
  return (
    <section className="be-clinica__elegido" aria-live="polite" aria-label={`Lo que hay de ${cuando(dia)}`}>
      <div className="be-clinica__dia">
        <h2>
          <Fecha fecha={dia} />
        </h2>
        <span className="be-clinica__pasar">
          <button type="button" className="be-redondo" aria-label="El día anterior" disabled={va <= 0} onClick={() => alIr(dias[va - 1])}>
            <Icono nombre="izquierda" />
          </button>
          <button type="button" className="be-redondo" aria-label="El día siguiente" disabled={va >= dias.length - 1} onClick={() => alIr(dias[va + 1])}>
            <Icono nombre="derecha" />
          </button>
          <button type="button" className="be-redondo" aria-label="Volver a toda la historia" onClick={() => alIr(null)}>
            <Icono nombre="cerrar" />
          </button>
        </span>
      </div>
      <ul>
        {papeles.filter((p) => p.fecha === dia).map((h) => (
          <li key={h.id}>
            <button type="button" className="be-clinica__renglon" aria-haspopup="dialog" onClick={() => alAbrir({ titulo: h.titulo, de: [h.id] })}>
              <strong>{h.titulo}</strong>
              <span>
                {NOMBRE_DEL_AREA[h.autor.area]} · {h.texto ?? losValores(h)}
              </span>
              <Icono nombre="derecha" tamano={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** La hoja de hoy. Con un día elegido, los mismos valores y lo que tomaba, según los papeles que había hasta ahí. */
export function LaHoja({ historia, dia = null, senalados = [], alVerElValor, alAbrir, senalar, alMirar, alVerLoAbierto }: { historia: LaHistoria; dia?: string | null; senalados?: readonly string[]; alVerElValor: (v: ValorQueSeMira) => void; alAbrir: (d: LoDeAtras) => void; senalar: (de: string | null) => void; alMirar?: (id: string) => void; alVerLoAbierto: (id: string) => void }) {
  const toma = useMemo(() => crucesDeRemedios(TOMA.map((t) => t.nombre)), []);
  const abiertas = useMemo(() => new Set(loAbierto(historia).map((a) => a.id)), [historia]);
  return (
    <>
      {dia ? null : <LoDeHoyEnLasMesas />}
      <section aria-labelledby="clinica-ultimos">
        <h2 id="clinica-ultimos">Lo último de cada valor{dia ? `, ${hastaEl(dia)}` : ''}</h2>
        <ul className="be-clinica__ultimos" data-dia={dia ? '' : undefined}>
          {LOS_VALORES.map((v) => {
            const serie = serieDe(historia, v);
            if (!serie.length) return null;
            const u = dia ? loQueDecia(serie, dia) : serie.at(-1)!;
            if (!u)
              return (
                <li key={v}>
                  <button type="button" className="be-clinica__ultimo" data-falta="" onClick={() => alVerElValor(v)}>
                    <span>{VALORES[v].nombre}</span>
                    <strong>Sin dato</strong>
                    <span>Hasta ese día, en ningún papel</span>
                  </button>
                </li>
              );
            const fuera = u.lugar === 'por-encima' || u.lugar === 'por-debajo';
            return (
              <li key={v}>
                <button type="button" className="be-clinica__ultimo" data-senalado={senalados.includes(v) || u.fecha === dia ? '' : undefined} onClick={() => alVerElValor(v)} onPointerEnter={() => senalar(v)} onPointerLeave={() => senalar(null)} onFocus={() => senalar(v)} onBlur={() => senalar(null)}>
                  <span>{VALORES[v].nombre}</span>
                  <strong>
                    {escrito(v, u)} <small>{VALORES[v].unidad}</small>
                  </strong>
                  <span className="be-clinica__lugar" data-fuera={fuera ? '' : undefined} data-sin={fuera || u.lugar === 'dentro' ? undefined : ''}>
                    {LUGAR_CORTO[u.lugar]}
                  </span>
                  <Fecha fecha={u.fecha} al={dia ?? undefined} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {dia ? (
        <section aria-labelledby="clinica-tomaba">
          <h2 id="clinica-tomaba">Lo que tomaba</h2>
          <ul className="be-clinica__tomaba-ahi">
            {tomabaEseDia(historia, dia).map((t) => (
              <li key={t.nombre} data-falta={t.dosis ? undefined : ''}>
                <strong>{t.nombre}</strong>
                <span>{t.dosis ?? 'Todavía no'}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {/* Lo demás de la hoja es de hoy. */}
      <div className="be-clinica__hoja" hidden={!!dia}>
        {HOJA.map((b) => (
          <section key={b.titulo} aria-label={b.titulo} data-grande={b.renglones.length > 4 ? '' : undefined}>
            <h2>{b.titulo}</h2>
            <ul>
              {b.renglones.map((r) => (
                <li key={r.nombre}>
                  <UnRenglon renglon={r.abierto && !abiertas.has(r.abierto) ? { ...r, abierto: undefined } : r} senalado={senalados.includes(r.nombre)} alAbrir={(d) => (DONDE[r.nombre] && alMirar?.(r.nombre), alAbrir(d))} senalar={senalar} alVerLoAbierto={alVerLoAbierto} />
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

/** Lo que hicieron hoy las mesas. Si no hicieron nada todavía, no ocupa lugar. */
function LoDeHoyEnLasMesas() {
  const hoy = useLoDeHoy();
  const van = loQueSeHizoHoy(hoy);
  if (!van.length) return null;
  return (
    <section className="be-clinica__elegido" aria-labelledby="clinica-hoy">
      <h2 id="clinica-hoy">Hoy, en las mesas</h2>
      {lasMuyAltas(hoy).length ? (
        <div className="be-mesa__urgente">
          <p>
            <Icono nombre="aviso" tamano={18} /> <strong>{laPresionDeHoy(hoy)!.dato.titulo}.</strong>
          </p>
          <p>{SI_ES_MUY_ALTA}</p>
        </div>
      ) : null}
      <ul>
        {van.map((x) => (
          <li key={x.que}>
            <span className="be-clinica__renglon">
              <strong>{x.que}</strong>
              <span>{x.quien}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UnRenglon({ renglon: r, senalado, alAbrir, senalar, alVerLoAbierto }: { renglon: Renglon; senalado: boolean; alAbrir: (d: LoDeAtras) => void; senalar: (de: string | null) => void; alVerLoAbierto: (id: string) => void }) {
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
        <button type="button" className="be-clinica__renglon" data-senalado={senalado ? '' : undefined} aria-haspopup="dialog" {...enciende} onClick={() => alAbrir({ titulo: r.nombre, de: r.de })}>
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
      <p className="be-nota">Cada cosa tiene un área que la sigue. BE encuentra los resultados fuera de rango que ninguna consulta nombra y los pedidos sin respuesta; lo demás lo anotó {EQUIPO.clinica} al armar la hoja.</p>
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
  return van.length || hecho.presion ? (
    <dl className="be-datos">
      {hecho.presion ? (
        <div>
          <dt>Presión en el consultorio</dt>
          <dd>
            {hecho.presion.alta}/{hecho.presion.baja}
          </dd>
        </div>
      ) : null}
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
