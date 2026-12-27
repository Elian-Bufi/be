'use client';

/**
 * Una decisión de la bitácora, entera: qué dejó, por qué, qué seguía y cómo siguió.
 * - **«Cómo siguió» son hechos de después,** contados hasta la que siguió en su área. No se dice si salió bien ni que fue por eso.
 * - **Lo que no se escribió ese día se dice que falta:** no se completa con lo de al lado.
 */
import type { ReactNode, RefObject } from 'react';
import { Icono } from '../../../../../components/icono';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { AREA } from '../../lectura';
import { comoSiguio, cuantoDuro, porQueDe, type Decision, type LoDeEseTiempo } from './decisiones';
import { enParrafos } from './lectura';
import { ElPlanQueDejo, ElReparto } from './lo-que-dejo';
import { elDiaLargo } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

export function UnaDecision({
  decision: d,
  numero,
  de,
  leido,
  deEseTiempo,
  cabeza,
  previa,
  siguiente,
  alPasar,
  alAbrir,
}: {
  decision: Decision;
  numero: number | null;
  /** Cuántas cambiaron algo. */
  de: number;
  leido: LoLeido;
  deEseTiempo: LoDeEseTiempo;
  cabeza: RefObject<HTMLHeadingElement | null>;
  previa: string | null;
  siguiente: string | null;
  alPasar: (id: string) => void;
  alAbrir: (id: string) => void;
}) {
  const { hoy } = leido;
  const porQue = porQueDe(d);
  const siguio = comoSiguio(d, deEseTiempo, hoy);
  return (
    <section className="be-rev-decision" data-tono={d.area} aria-labelledby="be-rev-decision">
      <header>
        <div aria-live="polite">
          <p className="be-rev-decision__cuando">
            {numero === null ? '' : `${numero} de ${de} · `}
            {AREA[d.area].nombre} · {elDiaLargo(d.dia, hoy)}
          </p>
          <h2 id="be-rev-decision" ref={cabeza} tabIndex={-1}>
            {d.titulo}
          </h2>
        </div>
        {d.que === 'sin-aplicar' ? <span className="be-sello be-rev-sello">Sin aplicar</span> : null}
        <div className="be-rev-decision__pasos">
          {d.revision ? (
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => alAbrir(d.id)}>
              Ver esa revisión
            </button>
          ) : null}
          {previa || siguiente ? (
            <>
              <button type="button" className="be-redondo" aria-label="La decisión anterior" {...siNoEspera(previa === null, () => (previa ? alPasar(previa) : undefined))}>
                <Icono nombre="izquierda" />
              </button>
              <button type="button" className="be-redondo" aria-label="La decisión que sigue" {...siNoEspera(siguiente === null, () => (siguiente ? alPasar(siguiente) : undefined))}>
                <Icono nombre="derecha" />
              </button>
            </>
          ) : null}
        </div>
      </header>
      <div className="be-rev-decision__partes">
        <LaParte titulo={d.que === 'comienzo' ? 'Con qué empezó' : 'Qué dejó'}>
          <QueDejo decision={d} leido={leido} />
        </LaParte>
        <LaParte titulo="Por qué">
          {porQue.length > 0 ? porQue.flatMap(enParrafos).map((p, i) => <p key={i}>{p}</p>) : <p className="be-rev-texto--tenue">No quedó escrito.</p>}
          {d.que === 'cambio' && !d.revision ? <p className="be-rev-texto--tenue">Se cambió sin una revisión.</p> : null}
        </LaParte>
        {d.revision ? (
          <LaParte titulo="Lo que seguía">
            {enParrafos(d.revision.sigue).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </LaParte>
        ) : null}
        <LaParte titulo="Cómo siguió" bajada={cuantoDuro(d, hoy)}>
          {siguio.length > 0 ? siguio.map((p, i) => <p key={i}>{p}</p>) : <p className="be-rev-texto--tenue">Sin nada leído de ese tiempo.</p>}
        </LaParte>
      </div>
    </section>
  );
}

function LaParte({ titulo, bajada = null, children }: { titulo: string; bajada?: string | null; children: ReactNode }) {
  return (
    <div>
      <h3>
        {titulo}
        {bajada ? <small>{bajada}</small> : null}
      </h3>
      {children}
    </div>
  );
}

function QueDejo({ decision: d, leido }: { decision: Decision; leido: LoLeido }) {
  if (d.que === 'sin-aplicar') return <p>Nada todavía: el plan y el objetivo siguen como estaban.</p>;
  if (d.que === 'igual') return <p>El plan y el objetivo siguieron como estaban.</p>;
  const { objetivo, plan } = d;
  return (
    <>
      {objetivo ? objetivo.version.kcal === null ? <p>{objetivo.version.dice}</p> : <ElReparto version={objetivo.version} antes={objetivo.antes} /> : null}
      {plan ? <ElPlanQueDejo key={plan.planId} quien={leido.quien} area={d.area} plan={plan} planes={leido.rigio[d.area]?.planes ?? []} hoy={leido.hoy} /> : null}
      {d.que === 'cierre' ? <p>El seguimiento quedó cerrado. La historia se conserva.</p> : null}
      {!objetivo && !plan && d.que === 'cambio' ? <p>Una versión nueva que ahora no se puede ver.</p> : null}
    </>
  );
}
