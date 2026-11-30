'use client';

/**
 * «Desde el inicio y desde la anterior» en cada toma (WP-GRAFICOS GR-16, DL-174, fase 1): una tabla compacta con cada
 * medida de la toma, su diferencia con la primera toma y con la anterior del mismo protocolo, método y unidad, y los días
 * de calendario entre las fechas. Debajo, siempre, la línea que dice que BE no tiene cargado el error de medición de quien
 * mide. Las reglas están en el dominio (`desde-el-inicio.ts`); acá solo se lee y se dibuja.
 *
 * - **La lectura** es API-ANT-06, la de «Evolución», en tramos de hasta 92 días que cubren las fechas de las tomas hasta
 *   esta (`tramosDeLasTomas`): no se lee lo que no tiene tomas. Se lee al abrir la toma, de a pocas a la vez
 *   (`limitarLectura`), sin caché de datos de salud en el navegador.
 * - **La primera toma** no lee nada: dice que todavía no hay con qué compararla.
 * - **Sin flechas ni colores:** la diferencia es una resta con su signo y su unidad. Una medida tomada antes con otro
 *   protocolo, método o unidad lo dice en la fila, y no se compara.
 *
 * La pasada visual (WP-GRAFICOS, 15/11; DISENO-VISUAL §2, GR-16):
 * - **Una medida que ya es un porcentaje** (la grasa corporal) se resta en puntos: «−6,1 puntos», nunca «−6,1 %», que se
 *   leería como un porcentaje del valor (`diferenciaEnPuntos`).
 * - **Sin la fila «Edad»:** la edad al momento de la toma no es una medida que cambie con el trabajo; está en la toma.
 * - **«Desde el inicio» arranca en la primera toma de la persona:** se lee toda la historia, en los tramos que tienen
 *   tomas (`TODA_LA_HISTORIA`), y no los últimos dos años.
 * - **La tabla, más angosta y con las cifras alineadas a la derecha,** con cifras de ancho fijo y sin partir un valor.
 */
import {
  COPY_DESDE_EL_INICIO as C,
  desdeElInicioYLaAnterior,
  diasConVariasTomas,
  diasEntreLasTomas,
  enLosDias,
  fechaCivil,
  metodoDeLaFila,
  tramosDeLasTomas,
  valorDeLaFila,
  type DesdeElInicio,
  type DiferenciaDesdeOtraToma,
  type FilaDesdeElInicio,
} from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { EnPartes } from '../../../../components/en-partes';
import { BloqueDeEstado } from '../../../../components/estados';
import { api } from '../../../../lib/api';
import { ICONO_DE_FALLA, motivoDeFalla, type MotivoDeFalla } from '../../../../lib/fallas';
import { diaCivil } from '../../../../lib/formato';
import { limitarLectura } from '../seguimiento/contexto';
import { hoyEn } from '../seguimiento/estado';
import { useAntropometria } from './antropometria';
import { diferenciaEnPuntos, FUERA_DE_LA_TABLA } from './diferencia-en-puntos';

/** La zona en la que se leen las fechas de las tomas para armar los tramos (la de la API); cada tramo deja un día de margen. */
const ZONA = 'America/Argentina/Buenos_Aires';

/**
 * Sin tope de tramos: «Desde el inicio» es la primera toma de la persona (pasada visual del 15/11). Solo se leen los
 * tramos que tienen tomas, de a pocos a la vez (`limitarLectura`).
 */
const TODA_LA_HISTORIA = Number.POSITIVE_INFINITY;

type Lectura =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'no-disponible' }
  | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla }
  | { readonly tipo: 'lista'; readonly tabla: DesdeElInicio | null };

/** Una toma de la lista, con lo único que hace falta para saber qué leer: cuándo se tomó. */
export interface TomaParaComparar {
  readonly id: string;
  readonly ocurrio: string;
}

/**
 * La celda de una diferencia: la resta con su signo. Los días entre las tomas van una vez, en el encabezado de la columna
 * (recorrido del tutor, 29/11: «419 días» se repetía en cada fila); la celda los dice solo cuando esa medida se compara
 * con otra toma, con su fecha.
 */
function CeldaDeDiferencia({ d, comun }: { d: DiferenciaDesdeOtraToma; comun: string | null }) {
  return (
    <td className="desde-el-inicio__celda">
      <span className="desde-el-inicio__diferencia">
        <EnPartes texto={diferenciaEnPuntos(d)} />
      </span>
      {d.desde !== comun ? <span className="nota desde-el-inicio__dias">{`${diaCivil(d.desde)} · ${diasEntreLasTomas(d.dias)}`}</span> : null}
    </td>
  );
}

/** Los días de la columna: los de las filas que se comparan con la toma que dice el encabezado (todas, salvo excepciones). */
function diasDeLaColumna(filas: readonly FilaDesdeElInicio[], de: (f: FilaDesdeElInicio) => DiferenciaDesdeOtraToma | null | undefined, comun: string | null): number | null {
  if (comun === null) return null;
  for (const f of filas) {
    const d = de(f);
    if (d && d.desde === comun) return d.dias;
  }
  return null;
}

function FilaDeLaTabla({ f, tabla, derivada }: { f: FilaDesdeElInicio; tabla: DesdeElInicio; derivada: boolean }) {
  // Un resultado calculado va con su método: un número sin método no se puede firmar (las reglas de honestidad, 6).
  const metodo = metodoDeLaFila(f, derivada);
  return (
    <tr data-medida={f.metrica}>
      <th scope="row">
        {f.nombre}
        {metodo ? <span className="nota desde-el-inicio__metodo">{metodo}</span> : null}
      </th>
      <td className="desde-el-inicio__valor">
        <EnPartes texto={valorDeLaFila(f)} />
      </td>
      {f.desdeElInicio && f.desdeLaAnterior ? (
        <>
          <CeldaDeDiferencia d={f.desdeElInicio} comun={tabla.fechaDelInicio} />
          <CeldaDeDiferencia d={f.desdeLaAnterior} comun={tabla.fechaDeLaAnterior} />
        </>
      ) : (
        // Sin con qué comparar, una sola celda que dice por qué: no dos veces lo mismo, y nunca un cero.
        <td colSpan={2} className="desde-el-inicio__sin-comparar" data-sin-comparar={f.motivo ?? undefined}>
          <span className="nota">{f.motivo === 'OTRO_GRUPO' ? C.otroGrupo : C.sinPrevia}</span>
        </td>
      )}
    </tr>
  );
}

function TablaDesdeElInicio({ tabla, completo, desde }: { tabla: DesdeElInicio; completo: boolean; desde: string | null }) {
  const referencias = C.inicioYAnterior(tabla.fechaDelInicio ? diaCivil(tabla.fechaDelInicio) : null, tabla.fechaDeLaAnterior ? diaCivil(tabla.fechaDeLaAnterior) : null);
  const grupos = [
    { clave: 'medidas', titulo: C.mediciones, filas: tabla.medidas.filter((f) => !FUERA_DE_LA_TABLA.has(f.metrica)) },
    { clave: 'resultados', titulo: C.resultados, filas: tabla.resultados.filter((f) => !FUERA_DE_LA_TABLA.has(f.metrica)) },
  ].filter((g) => g.filas.length > 0);
  const filas = grupos.flatMap((g) => g.filas);
  const diasDelInicio = diasDeLaColumna(filas, (f) => f.desdeElInicio, tabla.fechaDelInicio);
  const diasDeLaAnterior = diasDeLaColumna(filas, (f) => f.desdeLaAnterior, tabla.fechaDeLaAnterior);
  return (
    <>
      {referencias ? <p className="nota desde-el-inicio__referencias">{referencias}.</p> : null}
      {!completo && desde ? <p className="nota">{C.desdeCuandoSeLeyo(diaCivil(desde))}</p> : null}
      {tabla.parcial ? <p className="nota">{C.parcial}</p> : null}
      <div className="desplazable-x">
        <table className="tabla desde-el-inicio__tabla">
          <caption className="visualmente-oculto">{C.titulo}</caption>
          <thead>
            <tr>
              <th scope="col">{C.medida}</th>
              <th scope="col">{C.estaToma}</th>
              <th scope="col">
                {C.desdeElInicio}
                {diasDelInicio !== null ? <span className="desde-el-inicio__dias-de-la-columna">{diasEntreLasTomas(diasDelInicio)}</span> : null}
              </th>
              <th scope="col">
                {C.desdeLaAnterior}
                {diasDeLaAnterior !== null ? <span className="desde-el-inicio__dias-de-la-columna">{diasEntreLasTomas(diasDeLaAnterior)}</span> : null}
              </th>
            </tr>
          </thead>
          {grupos.map((g) => (
            <tbody key={g.clave} data-grupo={g.clave}>
              {grupos.length > 1 ? (
                <tr>
                  <th scope="rowgroup" colSpan={4} className="desde-el-inicio__grupo">
                    {g.titulo}
                  </th>
                </tr>
              ) : null}
              {g.filas.map((f) => (
                <FilaDeLaTabla key={f.metrica} f={f} tabla={tabla} derivada={g.clave === 'resultados'} />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

/**
 * La sección de la toma abierta. `tomas` son las tomas registradas de la lista (para saber qué tramos leer); la toma
 * abierta se suma aunque no esté en ella.
 */
export function SeccionDesdeElInicio({ evaluacionId, ocurrio, tomas }: { evaluacionId: string; ocurrio: string; tomas: readonly TomaParaComparar[] }) {
  const { token, asesoradoId, sesionPerdida } = useAntropometria();
  const id = useId();
  // Las tomas hasta esta (por cuándo se tomaron), y esta: lo que hay que leer para el inicio y la anterior.
  const hastaEsta = useMemo(() => [...tomas.filter((t) => t.id !== evaluacionId && t.ocurrio <= ocurrio).map((t) => t.ocurrio), ocurrio], [tomas, evaluacionId, ocurrio]);
  const esLaPrimera = hastaEsta.length === 1;
  // Los días con más de una toma, hasta el de esta (también una del mismo día tomada después): API-ANT-06 trae una sola
  // por día y por medida, así que la tabla puede no usarlas todas, y se dice.
  const repetidos = useMemo(() => {
    const dia = fechaCivil(ocurrio, ZONA);
    const fechas = [...tomas.filter((t) => t.id !== evaluacionId).map((t) => fechaCivil(t.ocurrio, ZONA)), dia];
    return diasConVariasTomas(fechas.filter((f) => f <= dia));
  }, [tomas, evaluacionId, ocurrio]);
  const { tramos, completo } = useMemo(() => tramosDeLasTomas(hastaEsta.map((o) => fechaCivil(o, ZONA)), hoyEn(), TODA_LA_HISTORIA), [hastaEsta]);
  const claveDeLosTramos = tramos.map((t) => `${t.desde}|${t.hasta}`).join(',');
  const desde = useMemo(() => [...hastaEsta.map((o) => fechaCivil(o, ZONA))].sort().find((f) => f >= (tramos[0]?.desde ?? '')) ?? null, [hastaEsta, tramos]);
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (esLaPrimera || tramos.length === 0) return;
    let vigente = true;
    setLectura({ tipo: 'cargando' });
    void Promise.all(tramos.map((t) => limitarLectura(() => api.evolucionAntropometrica(token, asesoradoId, { periodStart: t.desde, periodEnd: t.hasta })))).then((rs) => {
      if (!vigente || rs.some((r) => sesionPerdida(r))) return;
      if (rs.some((r) => !r.ok && r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND')) return setLectura({ tipo: 'no-disponible' });
      const fallida = rs.find((r) => !r.ok);
      if (fallida) return setLectura({ tipo: 'error', motivo: motivoDeFalla(fallida) });
      setLectura({ tipo: 'lista', tabla: desdeElInicioYLaAnterior(rs.flatMap((r) => (r.ok ? [r.datos.data] : [])), evaluacionId) });
    });
    return () => {
      vigente = false;
    };
    // Los tramos se resumen en su clave: un dibujo nuevo con los mismos tramos no vuelve a leer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, asesoradoId, evaluacionId, esLaPrimera, claveDeLosTramos, sesionPerdida, vuelta]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);

  return (
    <section className="desde-el-inicio" aria-labelledby={`${id}-titulo`} data-desde-el-inicio>
      <div className="toma-abierta__titulo-de-bloque">
        <h3 id={`${id}-titulo`}>{C.titulo}</h3>
        <p className="nota">{C.bajada}</p>
      </div>
      {esLaPrimera ? (
        <p className="nota" data-primera-toma>
          {C.primeraToma}
        </p>
      ) : lectura.tipo === 'cargando' ? (
        <p className="cargando" role="status">
          {C.leyendo}
        </p>
      ) : lectura.tipo === 'error' ? (
        <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[lectura.motivo]} onReintentar={recargar} deQue="las tomas anteriores">
          {C.noSeLeyo}
        </BloqueDeEstado>
      ) : lectura.tipo === 'no-disponible' ? (
        <p className="nota">{C.noSeLeyo}</p>
      ) : (
        <>
          {repetidos.length > 0 ? (
            <p className="nota" data-varias-el-mismo-dia>
              {C.variasElMismoDia(enLosDias(repetidos.map(diaCivil)))}
            </p>
          ) : null}
          {!lectura.tabla || lectura.tabla.medidas.length + lectura.tabla.resultados.length === 0 ? (
            <p className="nota" data-sin-medidas>
              {C.sinMedidas}
            </p>
          ) : (
            <>
              <TablaDesdeElInicio tabla={lectura.tabla} completo={completo} desde={desde} />
              {/* GR-16: la línea fija, siempre debajo de la tabla, y no una columna vacía. */}
              <p className="nota desde-el-inicio__error-de-medicion" data-error-de-medicion>
                {C.sinErrorDeMedicion}
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
