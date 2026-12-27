'use client';

/**
 * Las revisiones hechas, de la más nueva a la más vieja: qué se vio (el título: es lo que distingue a una de otra), qué se decidió y qué
 * dejó y, al lado, lo que pasaba en ese tiempo con el período que miró recuadrado.
 * - **La escala es la misma en todas las de un área:** una semana alta lo es también frente a la de otro renglón.
 * - **Primero las últimas:** las demás, con un botón. Todo el renglón la abre.
 */
import { numero, revisionDeEjemplo, sumarDias } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { Dibujo } from './dibujo';
import { dejoEnCorto, enCorto, ICONO_DEL_RESULTADO, loQueDejo, nombreDelResultado, proximaSinAplicar, type AreaConRevision, type RevisionHecha } from './lectura';
import { barrasDe, escalaDeBarras, escalaDeLinea, lasSemanas, tramosDeLaLinea, type Escala } from './series';
import { delAl, ejeDe, elDiaCorto } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

const DE_ENTRADA = 6;
/** Lo que se ve antes y después del período, en días. */
const ALREDEDOR = 21;

export function ListaDeRevisiones({ leido, lista, mirada, abierta, alMirar, alAbrir }: { leido: LoLeido; lista: readonly RevisionHecha[]; mirada: string | null; abierta: string | null; alMirar: (id: string | null) => void; alAbrir: (id: string) => void }) {
  const [cuantas, setCuantas] = useState(DE_ENTRADA);
  const { kcal, tramo, hoy, carga } = leido;
  const semanas = kcal ? lasSemanas(kcal.puntos, 'ENERGY', tramo, hoy) : null;
  const deLasSemanas = escalaDeBarras([...(semanas ?? []).map((s) => s.valor), ...(kcal?.objetivo ?? []).map((o) => o.valor)]);
  const deLaCarga = escalaDeLinea((carga ?? []).map((p) => p.valor));
  const sobran = lista.length - cuantas;
  return (
    <>
      <ol className="be-rev-lista">
        {lista.slice(0, cuantas).map((r) => (
          <li key={r.id} className="be-rev-una" data-mirada={mirada === r.id || abierta === r.id ? '' : undefined} onPointerEnter={() => alMirar(r.id)} onPointerLeave={() => alMirar(null)}>
            <Mini revision={r} leido={leido} semanas={semanas} escala={r.area === 'nutricion' ? deLasSemanas : deLaCarga} />
            <div className="be-rev-una__dice">
              <h3>{enCorto(r)}</h3>
              <LoQueDecidio revision={r} leido={leido} />
            </div>
            <div className="be-rev-una__que">
              <p className="be-nota">
                <IconoDelArea area={r.area} tamano={15} />
                {AREA[r.area].nombre} · {elDiaCorto(r.dia, hoy)}
              </p>
              <p className="be-nota">Miró {delAl(r.periodo.desde, r.periodo.hasta, hoy)}</p>
            </div>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-rev-una__abrir" aria-haspopup="dialog" onClick={() => alAbrir(r.id)} onFocus={() => alMirar(r.id)} onBlur={() => alMirar(null)}>
              Abrir
              <span className="visualmente-oculto">
                {' '}
                la de {AREA[r.area].nombre} del {elDiaCorto(r.dia, hoy)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {sobran > 0 ? (
        <button type="button" className="be-boton be-boton--quieto be-rev-lista__mas" onClick={() => setCuantas(lista.length)}>
          Ver {sobran === 1 ? 'la que falta' : `las ${numero(sobran)} que faltan`}
        </button>
      ) : null}
    </>
  );
}

function LoQueDecidio({ revision: r, leido }: { revision: RevisionHecha; leido: LoLeido }) {
  const dejo = loQueDejo(r, leido.rigio[r.area]);
  // Solo la última puede aplicarse: de una más vieja la fecha que propuso ya no dice nada.
  const espera = leido.estados.find((e) => e.revisionId === r.id);
  const proxima = espera ? proximaSinAplicar(r, espera.rige, leido.hoy) : '';
  return (
    <>
      <p className="be-rev-una__decidio">
        <Icono nombre={ICONO_DEL_RESULTADO[r.resultado]} tamano={15} />
        <strong>{nombreDelResultado(r)}</strong>
        {r.aplicada ? null : <span className="be-sello be-rev-sello">Sin aplicar</span>}
        {dejo ? <span>Dejó {dejoEnCorto(dejo)}</span> : null}
      </p>
      {proxima ? <p className="be-nota">{proxima}</p> : null}
    </>
  );
}

/** Lo que pasaba alrededor de una revisión. Mientras se lee, espera; lo que no se pudo leer se dice arriba, una sola vez. */
function Mini({ revision: { area, periodo }, leido, semanas, escala }: { revision: RevisionHecha; leido: LoLeido; semanas: ReturnType<typeof lasSemanas> | null; escala: Escala }) {
  const eje = ejeDe({ desde: sumarDias(periodo.desde, -ALREDEDOR), hasta: sumarDias(periodo.hasta, ALREDEDOR) });
  if (area === 'nutricion') {
    if (!semanas || !leido.kcal) return <Espera falta={leido.kcalSinLeer !== null} />;
    return <Dibujo tono={area} className="be-rev-mini" eje={eje} escala={escala} periodo={periodo} barras={barrasDe(semanas, eje, escala)} objetivo={leido.kcal.objetivo} />;
  }
  if (!leido.carga) return <Espera falta={leido.cargaSinLeer !== null || (leido.ejerciciosLeidos && !leido.ejercicio)} />;
  return <Dibujo tono={area} className="be-rev-mini" eje={eje} escala={escala} periodo={periodo} linea={tramosDeLaLinea(leido.carga, eje, escala)} />;
}
const Espera = ({ falta }: { falta: boolean }) => (falta ? <span className="be-rev-mini be-rev-mini--falta" aria-hidden="true" /> : <span className="be-rev-mini be-espera" aria-hidden="true" />);

export function RevisionesQueVienen() {
  return (
    <div aria-hidden="true">
      <span className="be-espera be-rev-anio--que-viene" />
      <ol className="be-rev-lista">
        {[1, 2, 3].map((n) => (
          <li key={n} className="be-rev-una be-rev-una--que-viene">
            <span className="be-rev-mini be-espera" />
            <span className="be-espera" />
            <span className="be-espera" />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Con el seguimiento abierto y ninguna hecha: cómo se ve una, rotulada como ejemplo. */
export function SinNinguna({ areas, hoy }: { areas: readonly AreaConRevision[]; hoy: string }) {
  const area = areas[0];
  if (!area) return null;
  const e = revisionDeEjemplo(area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO', hoy);
  return (
    <div className="be-vacio">
      <p>Todavía no hay ninguna revisión. Cada una deja qué miraste, qué decidiste y cuándo lo volvés a mirar.</p>
      <figure className="be-rev-ejemplo">
        <figcaption className="be-sello">Ejemplo</figcaption>
        <strong>{e.encabezado}</strong>
        <p>{e.fundamento}.</p>
        <p className="be-nota">Lo que sigue: {e.proximaAccion}</p>
      </figure>
    </div>
  );
}
