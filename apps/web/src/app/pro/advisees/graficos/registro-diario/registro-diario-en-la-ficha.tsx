'use client';

/**
 * El registro diario en el Resumen de la ficha (propuesta de datos diarios del 2026-12-02, aprobada en su dirección): una
 * banda fina debajo de las áreas, con el período de la ficha, las etapas del plan arriba, las tomas marcadas y tres tiras
 * sobre el mismo eje de fechas: pasos y sueño en barras por día, y el peso, con la balanza frente a la toma en dos
 * carriles de la misma escala (`PesoDeDosFuentesEnPantalla`).
 *
 * Lee API-DIA-03 (`leerElRegistroDiario`, en tramos de 366 días) y el peso de las tomas del catálogo de los gráficos
 * (`antropometria.peso`). Los dos estados vacíos no son un error ni le piden nada a la persona:
 * - **no comparte sus hábitos** con este profesional: una línea que lo dice, y nada más;
 * - **los comparte, pero no cargó ningún día** en el período: cuándo va a aparecer.
 * Un día sin dato queda en blanco (no es cero); un cero cargado es una raya en la base. Cada promedio cuenta solo los días
 * con dato. Coincidir no es causar: la banda ubica en el tiempo, no relaciona.
 *
 * DL-225: debajo de las tiras, «Notas del día»: lo que la persona escribió para sus profesionales en el período, con su
 * fecha, tal cual. Un período con notas y sin pasos, sueño ni peso muestra solo las notas.
 */
import { COPY_REGISTRO_DIARIO, numero } from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { BloqueDeEstado } from '../../../../../components/estados';
import { diaConSuSemana, diaDelAnioEnCurso } from '../../../../../lib/formato';
import { razonDeFalla, useSeguimiento, type MotivoDeFalla } from '../../seguimiento/contexto';
import { hoyEn } from '../../seguimiento/estado';
import { LETRA_MINIMA } from '../../seguimiento/geometria';
import type { Disponibles } from '../../seguimiento/series';
import { ICONO_DE_FALLA } from '../../seguimiento/iconos-de-metrica';
import { bandasDeVersion } from '../adaptadores';
import { escalaDeFechas, type EscalaDeFechas, type PeriodoDelGrafico } from '../eje-de-fechas';
import { leerElRegistroDiario, leerSerieDelCatalogo, type DiaDelRegistroConNota } from '../lecturas';
import { MARGEN_DERECHO, MARGEN_IZQUIERDO, useAnchoDelGrafico } from '../medidas-del-grafico';
import { versionesEnElEje } from '../versiones-en-el-eje';
import { pesoDeDosFuentes, type PesoDelDia } from './peso-de-dos-fuentes';
import { PesoDeDosFuentesEnPantalla } from './peso-de-dos-fuentes-en-pantalla';
import { lecturaDeLaTira, notasDelPeriodo, textoDeLosDiasConDato, tiraDelRegistro, valorDeLaTira, type NotaDelDiaEnLaFicha, type TiraDelRegistro } from './tiras-del-registro';

type Estado =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'lista'; readonly dias: readonly DiaDelRegistroConNota[]; readonly visibleDesde: string | null; readonly tomas: readonly PesoDelDia[] }
  | { readonly tipo: 'falla'; readonly motivo: MotivoDeFalla };

const ALTO_DE_LA_TIRA = 30;
const ALTO_DE_LA_ETAPA = 20;

/** Las etapas de cada área con plan en el período, arriba de las tiras: ubican en el tiempo, no califican. */
function EtapasDelPlan({ disponibles, escala }: { disponibles: Disponibles; escala: EscalaDeFechas }) {
  const filas = (
    [
      ['Nutrición', bandasDeVersion(disponibles.vigencias.nutricion, 'NUTRICION')],
      ['Entrenamiento', bandasDeVersion(disponibles.vigencias.entrenamiento, 'ENTRENAMIENTO')],
    ] as const
  )
    .map(([area, bandas]) => ({ area, versiones: versionesEnElEje(bandas, escala) }))
    .filter((f) => f.versiones.length > 0);
  if (filas.length === 0) return null;
  const alto = filas.length * ALTO_DE_LA_ETAPA;
  return (
    <svg width="100%" height={alto} viewBox={`0 0 ${escala.derecha + MARGEN_DERECHO} ${alto}`} aria-hidden="true" className="registro-en-la-ficha__etapas">
      {filas.map((f, i) => (
        <g key={f.area} transform={`translate(0 ${i * ALTO_DE_LA_ETAPA})`}>
          <text x={MARGEN_IZQUIERDO - 8} y={ALTO_DE_LA_ETAPA / 2} textAnchor="end" dominantBaseline="middle" fontSize={LETRA_MINIMA} fill="var(--tenue)">
            {f.area === 'Nutrición' ? 'Nutr.' : 'Entr.'}
          </text>
          {f.versiones.map((v) => (
            <g key={v.clave}>
              <rect x={v.x1 + 1} y={2} width={Math.max(1, v.x2 - v.x1 - 2)} height={ALTO_DE_LA_ETAPA - 4} rx={3} fill="var(--banda)" fillOpacity={v.tenue ? 0.55 : 0.3} stroke="var(--borde)" strokeWidth={1} />
              {v.texto ? (
                <text x={v.x1 + 6} y={ALTO_DE_LA_ETAPA / 2} dominantBaseline="middle" fontSize={LETRA_MINIMA} fill="var(--texto)">
                  {v.texto}
                </text>
              ) : null}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

/**
 * Una tira: una barra por día con dato, de cero a su valor (lo único que arranca en cero); un cero cargado, una raya;
 * un día sin dato, nada. Las tomas, una línea punteada fina.
 */
function DibujoDeLaTira({ tira, escala, tomas, color }: { tira: TiraDelRegistro; escala: EscalaDeFechas; tomas: readonly string[]; color: string }) {
  const ancho = Math.max(1, escala.porDia - (escala.porDia >= 4 ? 1.5 : 0));
  const base = ALTO_DE_LA_TIRA - 1;
  const util = ALTO_DE_LA_TIRA - 4;
  return (
    <svg width="100%" height={ALTO_DE_LA_TIRA} viewBox={`0 0 ${escala.derecha + MARGEN_DERECHO} ${ALTO_DE_LA_TIRA}`} aria-hidden="true" shapeRendering={escala.porDia < 4 ? 'crispEdges' : undefined}>
      <line x1={MARGEN_IZQUIERDO} x2={escala.derecha} y1={base + 0.5} y2={base + 0.5} stroke="var(--borde)" strokeWidth={1} />
      {tomas.map((f) => (
        <line key={`t${f}`} x1={escala.x(f)} x2={escala.x(f)} y1={0} y2={ALTO_DE_LA_TIRA} stroke="var(--tenue)" strokeWidth={1} strokeDasharray="2 3" />
      ))}
      {tira.dias.map((d) => {
        if (d.valor === null || d.fecha < escala.desde || d.fecha > escala.hasta) return null;
        const x = escala.x(d.fecha) - ancho / 2;
        if (d.valor === 0) return <rect key={d.fecha} x={x} y={base - 1.5} width={ancho} height={1.5} fill={color} data-cero="" />;
        const h = Math.max(2, (d.valor / (tira.maximo || 1)) * util);
        return <rect key={d.fecha} x={x} y={base - h} width={ancho} height={h} rx={ancho >= 4 ? 1 : 0} fill={color} />;
      })}
    </svg>
  );
}

function FilaDeLaTira({ tira, escala, tomas, color }: { tira: TiraDelRegistro; escala: EscalaDeFechas; tomas: readonly string[]; color: string }) {
  return (
    <div className="registro-en-la-ficha__fila" role="img" aria-label={lecturaDeLaTira(tira)}>
      <p className="registro-en-la-ficha__rotulo" aria-hidden="true">
        <strong>{tira.nombre}</strong>
        <span className="nota">{textoDeLosDiasConDato(tira)}</span>
        {tira.promedio !== null ? <span className="registro-en-la-ficha__promedio">promedio {valorDeLaTira(tira.dato, tira.promedio)}</span> : null}
      </p>
      <DibujoDeLaTira tira={tira} escala={escala} tomas={tomas} color={color} />
    </div>
  );
}

export function RegistroDiarioEnLaFicha({ disponibles }: { disponibles: Disponibles }) {
  const { token, asesoradoId, periodo, sesionPerdida, nombreDelAsesorado, versionDeAcceso } = useSeguimiento();
  const id = useId();
  const hoy = hoyEn();
  const deQuien = nombreDelAsesorado ?? 'la persona';
  const registro = disponibles.registroDiario;
  const compartido = registro?.estado === 'COMPARTIDO';
  const periodoDelGrafico = useMemo((): PeriodoDelGrafico => ({ desde: periodo.desde, hasta: periodo.hasta, hoy, desdeElVinculo: null }), [periodo.desde, periodo.hasta, hoy]);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  const reintentar = useCallback(() => setVuelta((v) => v + 1), []);

  useEffect(() => {
    if (!compartido) return;
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    const p = { token, asesoradoId, periodo: periodoDelGrafico, sesionPerdida };
    void Promise.all([leerElRegistroDiario(p), leerSerieDelCatalogo(p, { metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: 'kg' }, 'DAY')]).then(([r, peso]) => {
      if (!vigente || r === null) return;
      if (r.tipo === 'error') return setEstado({ tipo: 'falla', motivo: r.motivo });
      if (r.tipo === 'sin-acceso') return setEstado({ tipo: 'lista', dias: [], visibleDesde: null, tomas: [] });
      // El peso de las tomas: si Antropometría no está con este profesional, o falla, la balanza se ve sola.
      const tomas = peso.tipo === 'lista' ? peso.serie.points.flatMap((x) => (x.value === null ? [] : [{ fecha: x.date, valor: x.value }])) : [];
      setEstado({ tipo: 'lista', dias: r.dias, visibleDesde: r.visibleDesde, tomas });
    });
    return () => {
      vigente = false;
    };
  }, [compartido, token, asesoradoId, periodoDelGrafico, sesionPerdida, vuelta, versionDeAcceso]);

  const titulo = `Registro diario · declarado por ${deQuien} en la app`;
  const cabecera = (
    <h2 id={`${id}-titulo`} className="registro-en-la-ficha__titulo">
      {titulo}
    </h2>
  );
  if (registro === null) return null;
  if (registro.estado === 'NO_COMPARTIDO') {
    return (
      <section className="registro-en-la-ficha registro-en-la-ficha--vacia" aria-labelledby={`${id}-titulo`} data-registro-diario="no-compartido">
        {cabecera}
        <p>{deQuien} no comparte sus hábitos con vos. Lo que carga cada día queda en su app.</p>
        <p className="nota">Si decide compartirlos, aparecen acá. No hace falta pedírselo desde BE.</p>
      </section>
    );
  }
  if (registro.estado === 'FALLA' || estado.tipo === 'falla') {
    const motivo = registro.estado === 'FALLA' ? registro.motivo : estado.tipo === 'falla' ? estado.motivo : 'OTRO';
    return (
      <section className="registro-en-la-ficha" aria-labelledby={`${id}-titulo`} data-registro-diario="falla">
        {cabecera}
        <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[motivo]} onReintentar={registro.estado === 'FALLA' ? disponibles.recargar : reintentar} deQue="el registro diario">
          No pudimos leer el registro diario. {razonDeFalla(motivo)}
        </BloqueDeEstado>
      </section>
    );
  }
  if (estado.tipo === 'cargando') {
    return (
      <section className="registro-en-la-ficha" aria-labelledby={`${id}-titulo`} aria-busy="true" data-registro-diario="cargando">
        {cabecera}
        <p className="cargando" role="status">
          Leyendo el registro diario…
        </p>
      </section>
    );
  }
  return <BandaDelRegistro titulo={titulo} id={id} deQuien={deQuien} dias={estado.dias} visibleDesde={estado.visibleDesde} tomas={estado.tomas} periodo={periodoDelGrafico} disponibles={disponibles} />;
}

function BandaDelRegistro({
  titulo,
  id,
  deQuien,
  dias,
  visibleDesde,
  tomas,
  periodo,
  disponibles,
}: {
  titulo: string;
  id: string;
  deQuien: string;
  dias: readonly DiaDelRegistroConNota[];
  visibleDesde: string | null;
  tomas: readonly PesoDelDia[];
  periodo: PeriodoDelGrafico;
  disponibles: Disponibles;
}) {
  const [ref, ancho] = useAnchoDelGrafico();
  const escala = useMemo(() => escalaDeFechas(periodo, { izquierda: MARGEN_IZQUIERDO, derecha: ancho - MARGEN_DERECHO }), [periodo, ancho]);
  const rango = { desde: escala.desde, hasta: escala.hasta, hoy: periodo.hoy };
  const pasos = useMemo(() => tiraDelRegistro('pasos', dias, rango), [dias, rango.desde, rango.hasta, rango.hoy]); // eslint-disable-line react-hooks/exhaustive-deps
  const sueno = useMemo(() => tiraDelRegistro('sueno', dias, rango), [dias, rango.desde, rango.hasta, rango.hoy]); // eslint-disable-line react-hooks/exhaustive-deps
  const peso = useMemo(() => pesoDeDosFuentes(dias, tomas, rango), [dias, tomas, rango.desde, rango.hasta]); // eslint-disable-line react-hooks/exhaustive-deps
  const fechasDeLasTomas = useMemo(() => [...new Set(tomas.map((t) => t.fecha))].filter((f) => f >= escala.desde && f <= escala.hasta), [tomas, escala.desde, escala.hasta]);
  const conPeso = dias.some((d) => d.weightKg !== null && d.date >= escala.desde && d.date <= escala.hasta);
  const ninguno = pasos.conDato === 0 && sueno.conDato === 0 && !conPeso;
  // DL-225: las notas del día que la persona escribió para sus profesionales, en el mismo período.
  const notas = useMemo(() => notasDelPeriodo(dias, { desde: escala.desde, hasta: escala.hasta }), [dias, escala.desde, escala.hasta]);
  // Auditoría del 4/12: un día con solo la nota no es un día «con algún dato» de las tiras (pasos, sueño o peso).
  const conDatos = dias.filter((d) => d.steps !== null || d.sleepHours !== null || d.weightKg !== null).length;
  const desde = visibleDesde && visibleDesde > escala.desde ? diaDelAnioEnCurso(visibleDesde, periodo.hoy) : null;
  if (ninguno) {
    return (
      <section className="registro-en-la-ficha registro-en-la-ficha--vacia" aria-labelledby={`${id}-titulo`} data-registro-diario={notas.length > 0 ? 'solo-notas' : 'sin-dias'}>
        <h2 id={`${id}-titulo`} className="registro-en-la-ficha__titulo">
          {titulo}
        </h2>
        {notas.length > 0 ? (
          <p>
            {deQuien} comparte sus hábitos con vos{desde ? ` desde el ${desde}` : ''}. En este período no cargó pasos, sueño ni peso.
          </p>
        ) : (
          <>
            <p>
              {deQuien} comparte sus hábitos con vos{desde ? ` desde el ${desde}` : ''}, pero no cargó ningún día en este período.
            </p>
            <p className="nota">Cuando cargue, aparece acá, sobre el mismo tiempo que el plan y las tomas.</p>
          </>
        )}
        <NotasDelDia notas={notas} id={id} />
      </section>
    );
  }
  return (
    <section className="registro-en-la-ficha" aria-labelledby={`${id}-titulo`} data-registro-diario="con-dias">
      <div className="registro-en-la-ficha__cabecera">
        <h2 id={`${id}-titulo`} className="registro-en-la-ficha__titulo">
          {titulo}
        </h2>
        <p className="nota">
          En el período de la ficha, sobre el mismo tiempo que el plan y las tomas{fechasDeLasTomas.length > 0 ? ' (la línea punteada)' : ''}. Los días sin dato quedan en blanco: no son cero. Cada promedio cuenta solo los días con dato.
        </p>
      </div>
      <div ref={ref} className="registro-en-la-ficha__area">
        <EtapasDelPlan disponibles={disponibles} escala={escala} />
        <FilaDeLaTira tira={pasos} escala={escala} tomas={fechasDeLasTomas} color="var(--metrica-1)" />
        <FilaDeLaTira tira={sueno} escala={escala} tomas={fechasDeLasTomas} color="var(--metrica-2)" />
        {peso ? (
          <PesoDeDosFuentesEnPantalla peso={peso} periodo={periodo} deQuien={deQuien} compacto />
        ) : (
          <svg width="100%" height={20} viewBox={`0 0 ${escala.derecha + MARGEN_DERECHO} 20`} aria-hidden="true">
            {escala.marcas.map((m) => (
              <text key={m.fecha} x={m.x} y={14} textAnchor="middle" fontSize={LETRA_MINIMA} fill="var(--tenue)">
                {m.texto}
              </text>
            ))}
          </svg>
        )}
      </div>
      {pasos.sinHoyEnElPromedio ? <p className="nota">Los pasos de hoy pueden estar a medio cargar: no entran en el promedio.</p> : null}
      <p className="nota">
        Es lo que declaró {deQuien}: BE no lo mide ni lo compara con una cifra de referencia. {numero(conDatos)} {conDatos === 1 ? 'día leído' : 'días leídos'} con algún dato.
      </p>
      <NotasDelDia notas={notas} id={id} />
    </section>
  );
}

/**
 * DL-225 · «Notas del día»: lo que la persona escribió para sus profesionales, una por día, del más nuevo al más viejo, con
 * su fecha. El texto va tal cual (los saltos de línea se respetan; nada se interpreta como formato) y BE no lo califica,
 * no lo resume ni lo relaciona con los datos de arriba. Sin notas en el período, nada.
 */
function NotasDelDia({ notas, id }: { notas: readonly NotaDelDiaEnLaFicha[]; id: string }) {
  if (notas.length === 0) return null;
  return (
    <div className="registro-en-la-ficha__notas" role="region" aria-labelledby={`${id}-notas`} data-notas-del-dia="">
      <h3 id={`${id}-notas`} className="registro-en-la-ficha__subtitulo">
        {COPY_REGISTRO_DIARIO.notasDelDia}
      </h3>
      <p className="nota">{COPY_REGISTRO_DIARIO.notasDelDiaPista}</p>
      <ul className="registro-en-la-ficha__lista-de-notas">
        {notas.map((n) => (
          <li key={n.fecha} className="registro-en-la-ficha__nota-del-dia">
            <time dateTime={n.fecha} className="registro-en-la-ficha__fecha-de-la-nota">
              {diaConSuSemana(n.fecha)}
            </time>
            <p className="registro-en-la-ficha__texto-de-la-nota">{n.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
