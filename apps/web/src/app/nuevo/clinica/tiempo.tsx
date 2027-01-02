'use client';

/**
 * Un valor en el tiempo, con lo que pasaba alrededor: cada punto contra el rango de su propio informe, lo que tomaba en esas fechas
 * debajo, y los hechos cercanos. Lo que coincide se muestra; que una cosa venga de la otra no se dice nunca.
 */
import { alrededorDe, ANALISIS, COINCIDE_NO_ES_CAUSA, diasEntre, DICHO_DEL_LUGAR, serieDe, SIN_REFERENCIA_ARGENTINA, sumarDias, vigentes, type Hecho, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Segmento } from '../piezas/segmento';
import { HOY, TOMA } from './caso';
import { Fecha, Fuentes } from './comunes';
import { comoCambio, cuando, escrito, filtradoDe, fuentesDe, LOS_VALORES, loQueNoSeSabe, loQueTomaba, NOMBRE_DEL_AREA, tramosDe, trazado, VALORES, type Trazado, type ValorQueSeMira } from './lectura';

/** Cuántos días antes y después se mira. */
const ALREDEDOR = 60;
const deCien = (n: number): string => (n * 100).toFixed(2);

export function EnElTiempo({ historia, valor, alElegir, alAbrir, alAvanzar }: { historia: readonly Hecho[]; valor: ValorQueSeMira; alElegir: (v: ValorQueSeMira) => void; alAbrir: (d: { readonly titulo: string; readonly de: readonly string[] }) => void; alAvanzar: (n: number | null) => void }) {
  const serie = useMemo(() => serieDe(historia, valor), [historia, valor]);
  const t = useMemo(() => trazado(serie), [serie]);
  const [cual, setCual] = useState<string | null>(null);
  const punto = serie.find((p) => p.hecho.id === cual) ?? serie.at(-1);
  const avance = t && punto ? t.x(punto.fecha) : null;
  useEffect(() => {
    alAvanzar(avance);
    return () => alAvanzar(null);
  }, [avance, alAvanzar]);
  return (
    <section aria-labelledby="clinica-tiempo">
      <Segmento etiqueta="Qué valor" valor={valor} opciones={LOS_VALORES.map((v) => ({ valor: v, texto: VALORES[v].nombre }))} alElegir={alElegir} />
      <div>
        <h2 id="clinica-tiempo">
          {VALORES[valor].nombre}: {serie.length} {serie.length === 1 ? 'vez' : 'veces'}
        </h2>
        <p className="be-nota">{VALORES[valor].es}</p>
      </div>
      {t && punto ? (
        <>
          <Trazo t={t} serie={serie} valor={valor} punto={punto} alElegir={setCual} />
          <ElPunto historia={historia} punto={punto} valor={valor} alAbrir={alAbrir} serie={serie} alElegir={setCual} />
        </>
      ) : (
        <p className="be-vacio">No hay ningún valor cargado.</p>
      )}
      <div className="be-clinica__cambio">
        <h3>De la primera a la última</h3>
        {comoCambio(historia, valor).map((c) => (
          <div key={c.dice} className="be-clinica__cuenta">
            <p>{c.dice}</p>
            {c.cuidado ? <p className="be-nota">{c.cuidado}</p> : null}
            {c.fuentes.length ? <Fuentes fuentes={c.fuentes} /> : null}
          </div>
        ))}
      </div>
      <Referencia valor={valor} />
    </section>
  );
}

export function Trazo({ t, serie, valor, punto, alElegir }: { t: Trazado; serie: readonly PuntoDeLaSerie[]; valor: ValorQueSeMira; punto: PuntoDeLaSerie; alElegir: (hecho: string) => void }) {
  const [X, Y] = [(f: string) => t.x(f) * 1000, (v: number) => 1000 - t.y(v) * 1000];
  const limites = [...new Set(serie.flatMap((p) => [p.rango?.desde, p.rango?.hasta]).filter((n): n is number => typeof n === 'number' && n > 0))];
  const conLimite = serie.some((p) => p.comparador);
  return (
    <div className="be-clinica__tiempo">
      <div className="be-clinica__grafico">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          {/* La franja de cada informe llega hasta la mitad del camino al que sigue: si el laboratorio cambió el rango, se ve. */}
          {serie.map((p, i) => {
            if (!p.rango || p.rango.desde === null || p.rango.hasta === null) return null;
            const de = i ? (X(serie[i - 1].fecha) + X(p.fecha)) / 2 : 0;
            const a = i < serie.length - 1 ? (X(p.fecha) + X(serie[i + 1].fecha)) / 2 : 1000;
            return <rect key={p.hecho.id} className="be-clinica__franja" x={de} width={a - de} y={Y(p.rango.hasta)} height={Y(p.rango.desde) - Y(p.rango.hasta)} />;
          })}
          {t.anios.map((a) => (
            <line key={a} className="be-clinica__anio" x1={X(a)} x2={X(a)} y1="0" y2="1000" />
          ))}
          <line className="be-clinica__hoy" x1={X(punto.fecha)} x2={X(punto.fecha)} y1="0" y2="1000" />
          {t.marcas.map((m) => (
            <line key={m} className="be-clinica__anio" x1="0" x2="1000" y1={Y(m)} y2={Y(m)} />
          ))}
          {/* La línea une números exactos. Antes y después de un «<5» se corta: por dónde pasó no se sabe. */}
          {serie.slice(1).map((p, i) => (p.comparador || serie[i].comparador ? null : <line key={p.hecho.id} className="be-clinica__linea" x1={X(serie[i].fecha)} y1={Y(serie[i].valor)} x2={X(p.fecha)} y2={Y(p.valor)} />))}
        </svg>
        {[...limites, ...t.marcas].map((l) => (
          <span key={l} className="be-clinica__limite" style={{ bottom: `${deCien(t.y(l))}%` }} aria-hidden="true">
            {t.marcas.includes(l) ? l : escrito(valor, l)}
          </span>
        ))}
        {serie.map((p) => (
          <button
            key={p.hecho.id}
            type="button"
            className="be-clinica__vez"
            data-limite={p.comparador ? '' : undefined}
            data-fuera={p.lugar === 'por-encima' || p.lugar === 'por-debajo' ? '' : undefined}
            aria-pressed={p === punto}
            aria-label={`${cuando(p.fecha)}: ${escrito(valor, p)} ${VALORES[valor].unidad}. ${DICHO_DEL_LUGAR[p.lugar]}.`}
            style={{ left: `${deCien(t.x(p.fecha))}%`, bottom: `${deCien(t.y(p.valor))}%` }}
            onClick={() => alElegir(p.hecho.id)}
          />
        ))}
      </div>
      <div className="be-clinica__eje" aria-hidden="true">
        {t.anios.map((a) => (
          <span key={a} style={{ left: `${deCien(t.x(a))}%` }}>
            {a.slice(0, 4)}
          </span>
        ))}
      </div>
      <h3>Lo que tomaba</h3>
      <ul className="be-clinica__tomaba">
        {TOMA.map((r) => (
          <li key={r.nombre}>
            <span>{r.nombre}</span>
            <span className="be-clinica__barra" aria-hidden="true">
              {tramosDe(r).map((x) => (
                <i key={x.desde} style={{ left: `${deCien(t.x(x.desde))}%`, right: x.hasta ? `${deCien(1 - t.x(x.hasta))}%` : undefined }} />
              ))}
              {r.cambia && !r.hasta ? <b style={{ left: `${deCien(t.x(r.cambia.fecha))}%` }} /> : null}
              <em style={{ left: `${deCien(t.x(punto.fecha))}%` }} />
            </span>
            <span className="visualmente-oculto">
              Desde el {cuando(r.desde)}, {r.dosis}
              {r.hasta ? `. Esa indicación terminaba el ${cuando(r.hasta)}, y de ahí no se sabe si lo tomaba` : ''}
              {r.cambia ? `. Desde el ${cuando(r.cambia.fecha)}, ${r.cambia.dosis}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <p className="be-nota">
        {limites.length ? 'La franja es el rango que trajo cada informe. Un punto vacío quedó afuera. ' : `El eje va en ${VALORES[valor].unidad} y no arranca en cero. `}
        {conLimite ? 'Un rombo es un resultado sin número exacto: el aparato solo dijo que es menos, o más, que ese límite. ' : ''}
        {TOMA.some((r) => r.cambia && !r.hasta) ? 'La marca en una barra es un cambio de dosis. ' : ''}
        {TOMA.some((r) => r.hasta) ? 'Donde la barra se corta, no se sabe si lo tomaba.' : ''}
      </p>
    </div>
  );
}

function ElPunto({ historia, punto, valor, alAbrir, serie, alElegir }: { historia: readonly Hecho[]; punto: PuntoDeLaSerie; valor: ValorQueSeMira; serie: readonly PuntoDeLaSerie[]; alElegir: (hecho: string) => void; alAbrir: (d: { readonly titulo: string; readonly de: readonly string[] }) => void }) {
  const miro = vigentes(historia).find((h) => h.reviso?.some((r) => r.hecho === punto.hecho.id && r.valor === valor));
  const f = valor === 'creatinina' ? filtradoDe(punto) : null;
  const cerca = alrededorDe(historia, punto.hecho, ALREDEDOR);
  const toma = loQueTomaba(punto.fecha);
  const [anterior, siguiente] = [serie[serie.indexOf(punto) - 1], serie[serie.indexOf(punto) + 1]];
  const dias = (h: Hecho) => {
    const d = diasEntre(punto.fecha, h.fecha) ?? 0;
    return d === 0 ? 'El mismo día' : `${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'} ${d < 0 ? 'antes' : 'después'}`;
  };
  return (
    <div className="be-clinica__elegido" aria-live="polite">
      <p className="be-clinica__numero">
        <strong>{escrito(valor, punto)}</strong> {VALORES[valor].unidad}
        <Fecha fecha={punto.fecha} />
        <span className="be-clinica__pasar">
          <button type="button" className="be-redondo" aria-label="La vez anterior" disabled={!anterior} onClick={() => anterior && alElegir(anterior.hecho.id)}>
            <Icono nombre="izquierda" />
          </button>
          <button type="button" className="be-redondo" aria-label="La vez siguiente" disabled={!siguiente} onClick={() => siguiente && alElegir(siguiente.hecho.id)}>
            <Icono nombre="derecha" />
          </button>
        </span>
      </p>
      <p>
        {valor === 'peso' ? `La pesó ${NOMBRE_DEL_AREA[punto.hecho.autor.area]}.` : `${DICHO_DEL_LUGAR[punto.lugar]}. Lo pidió ${NOMBRE_DEL_AREA[punto.hecho.autor.area]}. ${miro ? `Lo miró ${miro.autor.nombre}, de ${NOMBRE_DEL_AREA[miro.autor.area]}, el ${cuando(miro.fecha)}.` : 'Ninguna consulta lo nombra.'}`}
      </p>
      {f ? (
        <div className="be-clinica__cuenta">
          <p>Filtrado estimado: {f.texto} ml/min/1,73 m².</p>
          <p className="be-nota">{f.noDice}</p>
          <Fuentes fuentes={f.fuentes} />
        </div>
      ) : null}
      <h3>Lo que pasaba alrededor</h3>
      <p className="be-nota">
        {COINCIDE_NO_ES_CAUSA} Se miran {ALREDEDOR} días antes y {ALREDEDOR} después{(sumarDias(punto.fecha, ALREDEDOR) ?? '') > HOY ? `, hasta el ${cuando(HOY)}` : ''}.
      </p>
      {toma.length ? <p>Tomaba {toma.map((r) => `${r.nombre.toLowerCase()} (${r.dosis})`).join('; ')}.</p> : null}
      {loQueNoSeSabe(punto.fecha).map((x) => (
        <p key={x}>{x}</p>
      ))}
      <ul className="be-clinica__cerca">
        {cerca.map((h) => (
          <li key={h.id}>
            <button type="button" className="be-clinica__renglon" aria-haspopup="dialog" onClick={() => alAbrir({ titulo: h.titulo, de: [h.id] })}>
              <strong>{h.titulo}</strong>
              <span>
                {NOMBRE_DEL_AREA[h.autor.area]} · {dias(h)}
              </span>
              <Icono nombre="derecha" tamano={18} />
            </button>
          </li>
        ))}
      </ul>
      {cerca.length === 0 ? <p className="be-nota">No hay nada más cargado en esos días.</p> : null}
    </div>
  );
}

function Referencia({ valor }: { valor: ValorQueSeMira }) {
  if (valor === 'peso') return null;
  const a = ANALISIS[valor];
  return (
    <div className="be-clinica__cambio">
      <h3>Con qué se compara</h3>
      <p>Manda el rango que trajo el informe. {a.argentina ? `En la Argentina: ${a.argentina.texto}.` : SIN_REFERENCIA_ARGENTINA}</p>
      {a.afuera ? <p className="be-nota">De afuera: {a.afuera.texto} {a.unidad}.</p> : null}
      <Fuentes fuentes={fuentesDe(...(a.argentina?.fuentes ?? []), ...(a.afuera ? [a.afuera.fuente] : []))} />
    </div>
  );
}
