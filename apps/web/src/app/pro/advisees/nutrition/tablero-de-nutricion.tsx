'use client';

/**
 * «Qué cambió esta semana» en el Resumen de Nutrición, con el molde del tablero por ejercicio de Entrenamiento (las mismas
 * clases y el mismo orden: cabecera con las dos semanas y «Cómo se lee», tabla compacta, pie). Las cuentas son de
 * `que-cambio-esta-semana.ts`; acá se lee lo que falta y se dibuja.
 *
 * Las lecturas, contadas:
 * - **El contexto de revisión** (API-NUT-17) que el Resumen ya leía, ahora de 14 días en lugar de 7: las comidas del plan
 *   de cada día, los registros y lo que escribió la persona. No es una lectura más.
 * - **El peso** sale de «Última toma» (API-CTX-02), que el Resumen ya leía: no se pide de nuevo.
 * - **Una lectura más:** lo registrado y lo indicado por día (API-PRJ-01 `NUTRITION_PRESCRIBED_VS_RECORDED`, la misma
 *   operación de «Registros, últimos 7 días» y del gráfico de la semana), de 14 días. La API la contesta por métrica: son
 *   cuatro pedidos (energía, proteínas, carbohidratos y grasas), que van juntos y fallan juntos.
 * - **Los rangos indicados del plan** (API-PLN-02), solo de las versiones con días sin una cifra indicada (el plan deja
 *   elegir entre opciones): casi siempre una. Si no se pueden leer, la tabla sigue sin ellos y no dice que no haya.
 */
import { textoDeLosDudosos, type ContextoDeRevisionResponse, type CuerpoDelContextoResponse, type RangosDelPlan, type ResultadoDeProyeccionNutricional } from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { api } from '../../../../lib/api';
import { diaYMesCivil } from '../../../../lib/formato';
import { leerMetricaNutricional } from '../graficos/nutricion/lecturas-de-nutricion';
import type { Lectura } from '../lecturas-parciales';
import { useNutricion } from './nutricion';
import {
  cambioElIndicado,
  comidasDelTablero,
  COPY_QUE_CAMBIO_EN_NUTRICION as C,
  filasDeNutrientes,
  hayIndicadoEnLaTabla,
  hayRegistros,
  loQueConto,
  METRICAS_DEL_TABLERO,
  pesosDeLasTomas,
  porQueNoHayIndicado,
  proteinaPorKilo,
  textoDeLaComida,
  textoDeLaProteinaPorKilo,
  textoDeLaSemana,
  textoDelIndicado,
  versionesSinIndicado,
  type MetricaDelTablero,
  type RangosDeLasVersiones,
  type SemanasDelTablero,
} from './que-cambio-esta-semana';

/** La zona de los días civiles: la de BE (la de la ficha y la de «Última toma»). */
const ZONA = 'America/Argentina/Buenos_Aires';

type Metricas = ReadonlyMap<MetricaDelTablero, ResultadoDeProyeccionNutricional | null>;
type Estado =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'falla' }
  | { readonly tipo: 'sin-acceso' }
  /** `rangosLeidos`: se leyeron los rangos indicados de todas las versiones (sin ellos, no se dice que no haya). */
  | { readonly tipo: 'lista'; readonly metricas: Metricas; readonly rangos: RangosDeLasVersiones; readonly rangosLeidos: boolean };

/** Lo registrado y lo indicado por día de los 14 días: una lectura (API-PRJ-01), cuatro pedidos, uno por métrica. */
function useMetricasDelTablero(desde: string, hasta: string, semanas: SemanasDelTablero): { readonly estado: Estado; readonly reintentar: () => void } {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const leidas = await Promise.all(METRICAS_DEL_TABLERO.map((m) => leerMetricaNutricional(lectura, m, desde, hasta)));
    if (este !== turno.current || leidas.some((l) => l.tipo === 'SESION')) return;
    if (leidas.some((l) => l.tipo === 'SIN_ACCESO')) return setEstado({ tipo: 'sin-acceso' });
    // Si falta una, faltan todas: una tabla a medias se leería como «sin registros» donde no se pudo leer.
    if (leidas.some((l) => l.tipo !== 'LISTO')) return setEstado({ tipo: 'falla' });
    const metricas: Metricas = new Map(METRICAS_DEL_TABLERO.map((m, k) => [m, leidas[k]!.tipo === 'LISTO' ? leidas[k]!.datos.resultado : null] as const));
    // Los rangos indicados de las versiones sin una cifra del día (API-PLN-02). Uno que no se lee no frena la tabla.
    const versiones = versionesSinIndicado(metricas, semanas);
    const rangos = await Promise.all(versiones.map((v) => api.rangosDelPlan(lectura.token, v)));
    if (este !== turno.current) return;
    const leidos = new Map<string, RangosDelPlan>();
    rangos.forEach((r, k) => {
      if (r.ok) leidos.set(versiones[k]!, r.datos.data);
    });
    setEstado({ tipo: 'lista', metricas, rangos: leidos, rangosLeidos: leidos.size === versiones.length });
  }, [lectura, desde, hasta, semanas]);
  useEffect(() => {
    void leer();
  }, [leer]);
  return { estado, reintentar: useCallback(() => void leer(), [leer]) };
}

/** Una celda: la cifra y, debajo, uno o más renglones chicos de dónde sale. */
function Celda({ dato, detalle }: { dato: string; detalle: string | readonly (string | null)[] | null }) {
  const renglones = (Array.isArray(detalle) ? detalle : [detalle]).filter((d): d is string => !!d);
  return (
    <>
      <span className="tablero-por-ejercicio__dato">{dato}</span>
      {renglones.map((d) => (
        <span key={d} className="nota tablero-por-ejercicio__detalle">
          {d}
        </span>
      ))}
    </>
  );
}

function Reintentar({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return (
    <p className="nota">
      {texto}{' '}
      <button type="button" className="boton boton--discreto boton--compacto" onClick={onReintentar}>
        {C.reintentar}
      </button>
    </p>
  );
}

/**
 * Lo registrado y lo indicado, por nutriente, con los g/kg de proteína si hay un peso medido. Si ninguna fila tiene algo
 * indicado (ni una cifra del día ni un rango), la columna no va: una línea debajo de la tabla dice por qué.
 */
function TablaDeNutrientes({
  metricas,
  rangos,
  rangosLeidos,
  semanas,
  cuerpo,
}: {
  metricas: Metricas;
  rangos: RangosDeLasVersiones;
  rangosLeidos: boolean;
  semanas: SemanasDelTablero;
  cuerpo: CuerpoDelContextoResponse['data'] | null;
}) {
  const filas = useMemo(() => filasDeNutrientes(metricas, semanas, rangos), [metricas, semanas, rangos]);
  const porKilo = useMemo(() => proteinaPorKilo(filas.find((f) => f.metrica === 'PROTEIN'), pesosDeLasTomas(cuerpo, ZONA), semanas), [filas, cuerpo, semanas]);
  const dudosos = textoDeLosDudosos(filas.reduce((n, f) => n + f.esta.media.dudosos + f.anterior.media.dudosos, 0));
  const conIndicado = hayIndicadoEnLaTabla(filas);
  return (
    <>
      <div className="desplazable-x">
        <table className="tabla tabla--compacta tablero-por-ejercicio__tabla" data-nutrientes={filas.length} data-con-indicado={conIndicado}>
          <caption className="visualmente-oculto">{conIndicado ? C.tablaDeNutrientes : C.tablaDeNutrientesSinIndicado}</caption>
          <thead>
            <tr>
              <th scope="col">{C.nutriente}</th>
              {conIndicado ? <th scope="col">{C.indicado}</th> : null}
              <th scope="col">{C.estaSemana}</th>
              <th scope="col">{C.anterior}</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const indicado = textoDelIndicado(f.esta.indicado, f.metrica);
              const esta = textoDeLaSemana(f.esta, f.metrica);
              const anterior = textoDeLaSemana(f.anterior, f.metrica);
              // Con otra versión del plan la semana anterior, su indicado va en su celda: lo de cada semana, al lado.
              const indicadoAntes = conIndicado && cambioElIndicado(f) ? textoDelIndicado(f.anterior.indicado, f.metrica).dato : null;
              return (
                <tr key={f.metrica} data-nutriente={f.metrica}>
                  <th scope="row" className="tablero-por-ejercicio__ejercicio">
                    <span className="tablero-por-ejercicio__nombre">{f.nombre}</span>
                  </th>
                  {conIndicado ? (
                    <td>
                      <Celda dato={indicado.dato} detalle={indicado.detalle} />
                    </td>
                  ) : null}
                  <td>
                    <Celda dato={esta.dato} detalle={[esta.conCuantos, esta.deCuantos]} />
                  </td>
                  <td>
                    <Celda dato={anterior.dato} detalle={[anterior.conCuantos, anterior.deCuantos, indicadoAntes ? C.indicadoEntonces(indicadoAntes) : null]} />
                  </td>
                </tr>
              );
            })}
            {porKilo ? (
              <tr data-nutriente="PROTEIN_PER_KG">
                <th scope="row" className="tablero-por-ejercicio__ejercicio">
                  <span className="tablero-por-ejercicio__nombre">{C.proteinaPorKilo}</span>
                </th>
                {conIndicado ? (
                  <td>
                    <span className="nota">—</span>
                  </td>
                ) : null}
                <td>
                  <Celda {...textoDeLaProteinaPorKilo(porKilo.esta, diaYMesCivil)} />
                </td>
                <td>
                  <Celda {...textoDeLaProteinaPorKilo(porKilo.anterior, diaYMesCivil)} />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="tablero-de-nutricion__notas">
        <p className="nota tablero-por-ejercicio__pie" data-metodo-de-la-media>
          {C.metodo}
        </p>
        {conIndicado ? null : (
          <p className="nota tablero-por-ejercicio__pie" data-sin-indicado>
            {porQueNoHayIndicado(filas, rangosLeidos)}
          </p>
        )}
        {dudosos ? <p className="nota tablero-por-ejercicio__pie">{dudosos}.</p> : null}
      </div>
    </>
  );
}

/** Cada comida del plan: cuántos días con una opción del plan, con una comida diferente o sin registro. */
function TablaDeComidas({ contexto, semanas }: { contexto: ContextoDeRevisionResponse['data']; semanas: SemanasDelTablero }) {
  const { comidas, sinConocer } = useMemo(() => comidasDelTablero(contexto.descriptiveContrast.days, semanas), [contexto, semanas]);
  const sinSaber = sinConocer.esta + sinConocer.anterior;
  return (
    <>
      <h3 className="lo-que-conto__subtitulo">{C.comidas}</h3>
      {comidas.length === 0 ? (
        sinSaber === 0 ? <p className="nota">{C.sinComidas}</p> : null
      ) : (
        <>
          <p className="nota">{C.comidasQueEs}</p>
          <div className="desplazable-x">
            <table className="tabla tabla--compacta tablero-por-ejercicio__tabla tablero-de-nutricion__comidas" data-comidas={comidas.length}>
              <caption className="visualmente-oculto">{C.tablaDeComidas}</caption>
              <thead>
                <tr>
                  <th scope="col">{C.comida}</th>
                  <th scope="col">{C.estaSemana}</th>
                  <th scope="col">{C.anterior}</th>
                </tr>
              </thead>
              <tbody>
                {comidas.map((c) => (
                  <tr key={c.nombre}>
                    <th scope="row" className="tablero-por-ejercicio__ejercicio">
                      <span className="tablero-por-ejercicio__nombre">{c.nombre}</span>
                    </th>
                    <td>
                      <Celda {...textoDeLaComida(c.esta, semanas.esta.hasta === semanas.hoy)} />
                    </td>
                    <td>
                      <Celda {...textoDeLaComida(c.anterior)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {sinSaber > 0 ? <p className="nota tablero-por-ejercicio__pie">{C.sinConocer(sinSaber)}</p> : null}
    </>
  );
}

/** Lo que escribió la persona al registrar, tal cual, de lo más nuevo a lo más viejo. */
function LoQueConto({ contexto, semanas }: { contexto: ContextoDeRevisionResponse['data']; semanas: SemanasDelTablero }) {
  const { notas, mas } = useMemo(() => loQueConto(contexto.registeredIntakes, contexto.descriptiveContrast.days, { desde: semanas.anterior.desde, hasta: semanas.hoy }), [contexto, semanas]);
  return (
    <>
      <h3 className="lo-que-conto__subtitulo">{C.loQueConto}</h3>
      {notas.length === 0 ? (
        <p className="nota">{C.sinNotas}</p>
      ) : (
        <>
          <p className="nota">{C.loQueContoQueEs}</p>
          <ul className="lo-que-conto__notas" data-notas={notas.length}>
            {notas.map((n) => (
              <li key={n.clave}>
                <span className="nota">{[diaYMesCivil(n.fecha), n.comida, n.tipo === 'diferente' ? C.comidaDiferente : null].filter(Boolean).join(' · ')}</span>
                <q className="lo-que-conto__texto">{n.texto}</q>
              </li>
            ))}
          </ul>
          {mas > 0 ? <p className="nota">{C.masNotas(mas)}</p> : null}
        </>
      )}
    </>
  );
}

/**
 * La sección entera. Se dibuja siempre (también mientras lee), para que el recorrido guiado encuentre su ancla; sin acceso
 * a lo registrado, no se dibuja.
 */
export function QueCambioEstaSemana({
  contexto,
  semanas,
  cuerpo,
  onVerRegistros,
}: {
  /** El contexto de revisión del Resumen, de los 14 días del tablero. */
  contexto: Lectura<ContextoDeRevisionResponse['data']>;
  semanas: SemanasDelTablero;
  /** Lo que leyó «Última toma», o `null` si todavía no (o sin acceso): de ahí sale el peso para los g/kg. */
  cuerpo: CuerpoDelContextoResponse['data'] | null;
  onVerRegistros: () => void;
}) {
  const id = useId();
  const { estado, reintentar } = useMetricasDelTablero(semanas.anterior.desde, semanas.hoy, semanas);
  if (estado.tipo === 'sin-acceso') return null;
  const conRegistros = contexto?.ok ? hayRegistros(contexto.datos.descriptiveContrast.days, contexto.datos.registeredIntakes, { desde: semanas.anterior.desde, hasta: semanas.hoy }) : null;
  return (
    <section className="seccion que-cambio-esta-semana" aria-labelledby={`${id}-titulo`} data-recorrido="que-cambio-esta-semana">
      <h2 id={`${id}-titulo`}>{C.titulo}</h2>
      <div className="tablero-por-ejercicio" data-tablero-de-nutricion={estado.tipo}>
        <div className="tablero-por-ejercicio__cabecera">
          <p className="nota">
            {`${C.estaSemana}: ${diaYMesCivil(semanas.esta.desde)} al ${diaYMesCivil(semanas.esta.hasta)} · frente a ${diaYMesCivil(semanas.anterior.desde)} al ${diaYMesCivil(semanas.anterior.hasta)}`}
          </p>
          <ExplicacionAPedido nombre={C.comoSeLee} como="div" lugar="esquina">
            <p>{C.queEs}</p>
            <p>{C.ladoALado}</p>
            <p>{C.porKilo}</p>
          </ExplicacionAPedido>
        </div>
        {contexto === null ? <p className="nota">{C.leyendo}</p> : null}
        {contexto && !contexto.ok ? <p className="nota">{C.noSeLeyoElContexto}</p> : null}
        {conRegistros === false ? <p className="nota tablero-por-ejercicio__vacio">{C.sinRegistros}</p> : null}
        {contexto?.ok && conRegistros ? (
          <>
            {estado.tipo === 'cargando' ? <p className="nota">{C.leyendo}</p> : null}
            {estado.tipo === 'falla' ? <Reintentar texto={C.noSeLeyo} onReintentar={reintentar} /> : null}
            {estado.tipo === 'lista' ? <TablaDeNutrientes metricas={estado.metricas} rangos={estado.rangos} rangosLeidos={estado.rangosLeidos} semanas={semanas} cuerpo={cuerpo} /> : null}
            <TablaDeComidas contexto={contexto.datos} semanas={semanas} />
            <LoQueConto contexto={contexto.datos} semanas={semanas} />
          </>
        ) : null}
        <div className="acciones">
          <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onVerRegistros}>
            {C.verRegistros}
          </button>
        </div>
      </div>
    </section>
  );
}
