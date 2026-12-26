'use client';

/**
 * Una revisión abierta, en un cajón al costado: qué se decidió (el título), qué pasaba en ese tiempo, qué se vio, por qué, qué dejó y qué
 * sigue.
 * - **Una sin aplicar lo dice primero,** con lo que pasa al aplicarla: hasta ahí el plan no cambió ni quedó acordada la próxima.
 * - **Se pasa a la anterior y a la que sigue** de su área, en orden de tiempo: a la izquierda, la más vieja.
 */
import { NOMBRE_DEL_GRAFICO_DE_LA_REVISION } from '@be/domain';
import { useMemo } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaEnZona } from '../../../../../lib/formato';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { Parte } from '../../../piezas/parte';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Ventana } from '../../../piezas/ventana';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { AplicarLa, type Recien } from './aplicar';
import { hrefDelInforme, paraVerSusGraficos, SALIDAS_DEL_INFORME } from './caminos';
import { Ir } from './comunes';
import { LosRegistros } from './evidencia';
import { enParrafos, loQueDejo, loQueRigeHoy, loQueVio, nombreDelResultado, type AreaConRevision, type RevisionHecha } from './lectura';
import { ElObjetivoQueDejo, ElPlanQueDejo } from './lo-que-dejo';
import { LoQuePasaba, useQueSeMira } from './lo-que-pasaba';
import { delAl, elDiaCorto, elDiaLargo } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

export function RevisionAbierta({
  leido,
  revision: r,
  identidadId,
  recien,
  alPasar,
  alPreparar,
  alAplicar,
  alCerrar,
}: {
  leido: LoLeido;
  revision: RevisionHecha;
  identidadId: string;
  /** Si es la que se acaba de registrar o de aplicar, qué pasó. */
  recien: Recien | null;
  alPasar: (id: string) => void;
  alPreparar: (area: AreaConRevision) => void;
  alAplicar: (id: string, texto: string) => void;
  alCerrar: () => void;
}) {
  const { hoy, quien } = leido;
  const mira = useQueSeMira();
  const { delProfesional } = useNombres();
  const delArea = useMemo(() => leido.todas.filter((x) => x.area === r.area), [leido.todas, r.area]);
  const en = delArea.findIndex((x) => x.id === r.id);
  const [previa, siguiente] = [delArea[en + 1] ?? null, delArea[en - 1] ?? null];
  const abierto = leido.seguimientos.find((s) => s.area === r.area)?.estado === 'abierto';
  const vio = loQueVio(r);
  /** Si es la que falta aplicar, la fecha que rige mientras tanto. */
  const espera = leido.estados.find((e) => e.revisionId === r.id);

  return (
    <Ventana
      titulo={nombreDelResultado(r)}
      retrato={<IconoDelArea area={r.area} tamano={20} />}
      bajada={`${AREA[r.area].nombre}, ${elDiaLargo(r.dia, hoy)}. Miró ${delAl(r.periodo.desde, r.periodo.hasta, hoy)}.`}
      ancho="cajon"
      queMuestra={r.id}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <div className="be-vistazo__pasar" role="group" aria-label={`Pasar a otra revisión de ${AREA[r.area].nombre}`}>
          <button type="button" className="be-redondo" aria-label="La anterior" {...siNoEspera(previa === null, () => (previa ? alPasar(previa.id) : undefined))}>
            <Icono nombre="izquierda" />
          </button>
          <button type="button" className="be-redondo" aria-label="La que sigue" {...siNoEspera(siguiente === null, () => (siguiente ? alPasar(siguiente.id) : undefined))}>
            <Icono nombre="derecha" />
          </button>
          <span className="be-nota" aria-live="polite">
            <span className="visualmente-oculto">{nombreDelResultado(r)}, </span>
            {delArea.length - en} de {delArea.length}
          </span>
        </div>
      }
    >
      <div className="be-rev-abierta">
        {recien?.dice ? (
          <p className="be-rev-hecho" role="status">
            <Icono nombre="tilde" />
            {recien.dice}
          </p>
        ) : null}
        {r.aplicada ? null : <SinAplicar key={r.id} leido={leido} revision={r} abierto={abierto} siguiente={siguiente} recien={recien} alPreparar={alPreparar} alAplicar={alAplicar} />}
        <LoQuePasaba leido={leido} revision={r} previa={previa} mira={mira} />

        <Parte titulo="Lo que viste">
          {'hallazgos' in vio ? (
            <ol className="be-rev-hallazgos">
              {vio.hallazgos.map((h) => (
                <li key={h.numero}>
                  <strong>{h.titulo}</strong>
                  {h.explicacion ? <p>{h.explicacion}</p> : null}
                </li>
              ))}
            </ol>
          ) : (
            <Parrafos de={vio.parrafos} />
          )}
        </Parte>
        <Parte titulo="Por qué">
          <Parrafos de={enParrafos(r.porQue)} />
        </Parte>
        {r.aplicada ? <Dejo leido={leido} revision={r} /> : null}
        <Parte titulo="Lo que sigue">
          <Parrafos de={enParrafos(r.sigue)} />
          {r.proxima ? <p className="be-rev-texto">{r.aplicada ? `La próxima quedó para el ${elDiaLargo(r.proxima, hoy)}.` : `Propone volver a mirar el ${elDiaLargo(r.proxima, hoy)}. Queda acordado al aplicarla. ${espera ? loQueRigeHoy(espera.rige, r.proxima, hoy) : ''}`.trim()}</p> : <p className="be-rev-texto be-rev-texto--tenue">Sin una fecha para la próxima.</p>}
        </Parte>
        <LosRegistros key={r.id} quien={quien} revision={r} hoy={hoy} />
        {r.graficos.length > 0 ? (
          <Parte titulo="Los gráficos que adjuntaste">
            <ul className="be-por-hacer">
              {r.graficos.map((g, i) => (
                <li key={i}>
                  <p>
                    <strong>{nombreDelAdjunto(g)}</strong>
                    <small>{delAl(g.period.start, g.period.end, hoy)}</small>
                    <small>{g.note}</small>
                  </p>
                </li>
              ))}
            </ul>
            <div className="be-rev-salidas">
              <Ir a={paraVerSusGraficos(quien.id, r)} texto={r.graficos.length === 1 ? 'Verlo dibujado' : 'Verlos dibujados'} className="be-boton be-boton--secundario be-boton--compacto" />
            </div>
          </Parte>
        ) : null}
        {r.informe ? (
          <Parte titulo="Su informe" bajada={r.informe.version > 1 ? `Versión ${r.informe.version}. Cada uno se abre en otra pestaña.` : 'Cada uno se abre en otra pestaña.'}>
            <div className="be-rev-salidas">
              {SALIDAS_DEL_INFORME.map((s) => (
                <a key={s.cual} className="be-boton be-boton--secundario be-boton--compacto" href={hrefDelInforme(quien.id, r, s.cual)} target="_blank" rel="noopener">
                  <Icono nombre={s.icono} tamano={15} />
                  {s.texto}
                  <span className="visualmente-oculto">: {s.deQue}</span>
                </a>
              ))}
            </div>
          </Parte>
        ) : null}
        <p className="be-nota be-rev-quien">
          {r.quien.identityId === identidadId ? 'La registraste' : `La registró ${delProfesional(r.quien)}`} el {fechaEnZona(r.instante, quien.zona)}. Los gráficos son con lo que está registrado hoy{leido.parcial ? ', sin lo que tiene con otro profesional' : ''}.
        </p>
      </div>
    </Ventana>
  );
}

const Parrafos = ({ de }: { de: readonly string[] }) =>
  de.map((p, i) => (
    <p key={i} className="be-rev-texto">
      {p}
    </p>
  ));
/** Uno armado a mano lleva el título que se le puso. */
const nombreDelAdjunto = (g: RevisionHecha['graficos'][number]): string => (g.chart !== 'ANALYSIS' ? NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart].titulo : g.graph?.kind === 'CUSTOM' ? g.graph.title : 'Un gráfico de Analizar');

function SinAplicar({ leido: { quien, hoy, releerEnSilencio }, revision: r, abierto, siguiente, recien, alPreparar, alAplicar }: { leido: LoLeido; revision: RevisionHecha; abierto: boolean; siguiente: RevisionHecha | null; recien: Recien | null; alPreparar: (area: AreaConRevision) => void; alAplicar: (id: string, texto: string) => void }) {
  return (
    <section className="be-rev-falta" aria-label="Falta aplicarla">
      {recien && recien.dice === null ? (
        <p role="status">
          <strong>Quedó registrada.</strong> Aplicándola…
        </p>
      ) : abierto ? (
        <AplicarLa quien={quien} area={r.area} revisionId={r.id} resultado={r.resultado} noSePudo={recien?.porQueNo ?? null} alAplicar={alAplicar} alActualizar={releerEnSilencio}>
          <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => alPreparar(r.area)}>
            Hacer otra
          </button>
        </AplicarLa>
      ) : (
        <p>
          <strong>Falta aplicarla.</strong> El seguimiento está cerrado: ya no se puede.
        </p>
      )}
      {siguiente && abierto ? <p className="be-nota">Después hiciste otra, el {elDiaCorto(siguiente.dia, hoy)}.</p> : null}
    </section>
  );
}
function Dejo({ leido, revision: r }: { leido: LoLeido; revision: RevisionHecha }) {
  const rigio = leido.rigio[r.area];
  const dejo = loQueDejo(r, rigio);
  const plan = rigio?.planes.find((p) => p.planId === dejo?.plan?.id) ?? null;
  const elDia = r.aplicada ? elDiaCorto(r.aplicada.dia, leido.hoy) : '';
  return (
    <Parte titulo="Lo que dejó" bajada={`Se aplicó el ${elDia}.`}>
      {!dejo ? <p className="be-rev-texto">El plan y el objetivo siguieron como estaban.</p> : null}
      {dejo?.objetivo ? dejo.objetivo.version ? <ElObjetivoQueDejo version={dejo.objetivo.version} antes={dejo.objetivo.antes} hoy={leido.hoy} /> : <p className="be-rev-texto">Un objetivo nuevo.{rigio ? ' Ya no figura entre sus versiones.' : ''}</p> : null}
      {dejo?.plan ? plan && rigio ? <ElPlanQueDejo key={plan.planId} quien={leido.quien} area={r.area} plan={plan} planes={rigio.planes} hoy={leido.hoy} etapas={dejo.plan.etapas} /> : <p className="be-rev-texto">Una versión nueva del plan.{rigio ? ' Ya no figura entre sus versiones.' : ''}</p> : null}
      {dejo?.cerro ? <p className="be-rev-texto">El seguimiento quedó cerrado. La historia se conserva.</p> : null}
    </Parte>
  );
}
