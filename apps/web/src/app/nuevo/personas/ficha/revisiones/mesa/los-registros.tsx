'use client';

/**
 * Día por día, debajo de los gráficos: un almanaque del período con los días que tienen registros y, al lado, el que se elija. Ahí se marca
 * con cuáles se hizo la revisión.
 * - **Los días sin nada también están,** sin destacarlos: se ve cuántos son y no se dice nada de ellos.
 * - **Se recorre con las flechas,** como cualquier almanaque: un solo lugar del tabulador, y no uno por día.
 * - **Marcar no hace falta** con el informe prendido, porque lo mirado son sus gráficos; sin él, BE pide al menos uno.
 */
import { useId, useMemo, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../../components/icono';
import { avisoDeMarcasQuitadas, cuentaDelDia, estadoDelGrupo, estadoDichoDelGrupo, marcar, resumenDeLoMarcado } from '../../../../../pro/advisees/evidencia';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Casilla } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import type { AreaConRevision } from '../lectura';
import { elDiaCorto, elDiaDeLaSemana, type Tramo } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { LUGAR, type LoQueFalta } from './reglas';
import { COMO_SE_LLAMAN, elDiaConLaTecla, elDiaQueSeMira, enSemanas, losDiasDe, losDiasHuecos, type DiaDelPeriodo } from './registros';
import { UnDia } from './un-dia';
import { useLasMetricas } from './usar-las-metricas';
import type { LosRegistrosLeidos } from './usar-los-registros';

const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

export function LosRegistros({
  leido,
  area,
  periodo,
  registros,
  conInforme,
  marcados,
  seQuitaron,
  dia: pedido,
  quieto,
  falta,
  alElegir,
  alMarcar,
}: {
  leido: LoLeido;
  area: AreaConRevision;
  periodo: Tramo;
  registros: LosRegistrosLeidos;
  conInforme: boolean;
  marcados: ReadonlySet<string>;
  /** Cuántas marcas quedaron afuera al cambiar el período. */
  seQuitaron: number;
  dia: string | null;
  quieto: boolean;
  falta: readonly LoQueFalta[];
  alElegir: (dia: string) => void;
  alMarcar: (marcados: ReadonlySet<string>) => void;
}) {
  const id = useId();
  const { lectura, candidatas, releer } = registros;
  const metricas = useLasMetricas(leido, area === 'nutricion');
  const contexto = lectura.tipo === 'lista' ? lectura.valor : null;
  const kcal = metricas.series.find((s) => s.metrica === 'ENERGY')?.puntos ?? null;
  const dias = useMemo(() => (contexto && candidatas ? losDiasDe(periodo, candidatas, losDiasHuecos(contexto, kcal)) : []), [contexto, candidatas, periodo, kcal]);
  const dia = elDiaQueSeMira(dias, pedido);
  const nombres = COMO_SE_LLAMAN[area];
  const deUnDia = (candidatas ?? []).filter((c) => c.dia !== null).map((c) => c.id);
  const estado = estadoDelGrupo(deUnDia, marcados);
  const queFalta = falta.find((f) => f.lugar === LUGAR.registros)?.texto ?? null;
  const elegir = (e: KeyboardEvent<HTMLButtonElement>, desde: string) => {
    const va = elDiaConLaTecla(desde, e.key, periodo);
    if (!va) return;
    e.preventDefault();
    alElegir(va);
    document.getElementById(`${id}-${va}`)?.focus();
  };
  return (
    <section className="be-revisar-abajo" data-tono={area} aria-labelledby={LUGAR.registros}>
      <div className="be-revisar__titulo">
        <h3 id={LUGAR.registros} tabIndex={-1}>
          Día por día
        </h3>
        {deUnDia.length > 1 ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => alMarcar(marcar(marcados, deUnDia, !estado.todas)))}>
            {estado.todas ? 'Sacar todas las marcas' : `Marcar las ${deUnDia.length} ${nombres[1]}`}
          </button>
        ) : null}
      </div>
      <p className="be-nota" aria-live="polite">
        {candidatas && deUnDia.length === 0 ? `No hay ${nombres[1]} registradas en el período. ` : ''}
        {marcados.size > 0 && candidatas ? `${resumenDeLoMarcado(candidatas, marcados, nombres)} Quedan en la revisión al registrarla; el borrador no las guarda.` : conInforme ? 'Si marcás los registros que miraste, quedan en la revisión: cuando alguno se corrija, lo vas a ver ahí.' : 'Marcá los que miraste: hace falta al menos uno para registrarla.'}
        {seQuitaron > 0 ? ` ${avisoDeMarcasQuitadas(seQuitaron)}` : ''}
      </p>
      {queFalta ? (
        <p className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {queFalta}
        </p>
      ) : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, `las ${nombres[1]} del período`)} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-revisar-abajo__espera" aria-hidden="true" /> : null}
      {contexto && candidatas && dia ? (
        <div className="be-revisar-registros" data-sin-dias={deUnDia.length === 0 ? '' : undefined}>
          <div className="be-revisar-registros__cuales">
            <div className="be-revisar-almanaque" role="group" aria-label="Los días del período" hidden={deUnDia.length === 0}>
              {LETRAS.map((l, i) => (
                <small key={i} aria-hidden="true">
                  {l}
                </small>
              ))}
              {enSemanas(dias)
                .flat()
                .map((d, i) => (d ? <ElDia key={d.dia} id={`${id}-${d.dia}`} dia={d} primero={d.dia === periodo.desde} elegido={d.dia === dia} marcados={marcados} nombres={nombres} hoy={leido.hoy} alElegir={alElegir} alTeclear={elegir} /> : <span key={`afuera-${i}`} />))}
            </div>
            {dias.some((d) => d.registros.length > 0 && !d.entero) ? <p className="be-nota">Hueco: {area === 'nutricion' ? 'con algo sin registrar.' : 'anotada como no realizada.'}</p> : null}
            {candidatas
              .filter((c) => c.dia === null)
              .map((c) => (
                <Casilla key={c.id} marcada={marcados.has(c.id)} deshabilitada={quieto} alCambiar={(si) => alMarcar(marcar(marcados, [c.id], si))}>
                  {c.texto}
                </Casilla>
              ))}
          </div>
          {deUnDia.length > 0 ? <UnDia leido={leido} dia={dia} contexto={contexto} metricas={metricas} marcados={marcados} quieto={quieto} alMarcar={(ids, si) => alMarcar(marcar(marcados, ids, si))} /> : null}
        </div>
      ) : null}
    </section>
  );
}

function ElDia({
  id,
  dia: { dia, registros, entero },
  primero,
  elegido,
  marcados,
  nombres,
  hoy,
  alElegir,
  alTeclear,
}: {
  id: string;
  dia: DiaDelPeriodo;
  primero: boolean;
  elegido: boolean;
  marcados: ReadonlySet<string>;
  nombres: readonly [string, string];
  hoy: string;
  alElegir: (dia: string) => void;
  alTeclear: (e: KeyboardEvent<HTMLButtonElement>, dia: string) => void;
}) {
  const { marcadas, todas } = estadoDelGrupo(registros, marcados);
  const cuantos = registros.length;
  const dice = `${elDiaDeLaSemana(dia)} ${elDiaCorto(dia, hoy)}, ${cuantos === 0 ? `sin ${nombres[1]}` : `${cuentaDelDia(cuantos, 0, nombres)}${entero ? '' : ', hueco'}${marcadas > 0 ? `, ${estadoDichoDelGrupo(marcadas, cuantos)}` : ''}`}`;
  return (
    <button type="button" id={id} className="be-revisar-dia" aria-label={dice} aria-pressed={elegido} tabIndex={elegido ? 0 : -1} data-vacio={cuantos === 0 ? '' : undefined} data-marcado={todas ? 'todo' : marcadas > 0 ? 'parte' : undefined} onClick={() => alElegir(dia)} onKeyDown={(e) => alTeclear(e, dia)}>
      {/* El mes se dice donde empieza. */}
      {Number(dia.slice(8))}
      {primero || dia.endsWith('-01') ? `/${Number(dia.slice(5, 7))}` : ''}
      {cuantos === 0 ? null : todas ? <Icono nombre="tilde" tamano={15} /> : <i data-hueco={entero ? undefined : ''} />}
    </button>
  );
}
