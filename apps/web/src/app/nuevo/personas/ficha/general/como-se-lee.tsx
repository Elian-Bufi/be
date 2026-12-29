'use client';

/**
 * «Cómo se lee»: qué es cada marca de las bandas que se están mirando, cuánto dato hay detrás y los números, semana por semana o día
 * por día. Las marcas se dibujan con los mismos estilos que las bandas (`banda.css`): son esas, no unas parecidas.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { diaDelAnioEnCurso, diaYMesCivil } from '../../../../../lib/formato';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Ventana } from '../../../piezas/ventana';
import { AREA, AREAS, type Area } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { queMedida, pesoEnPartes, sumaDePliegues } from './antropometria';
import { ejerciciosDe, elDeSiempre, enEsasFechas } from './entrenamiento';
import { lasFechas } from './dia';
import { indicadasPorSemana, queDelTrabajo } from './leer';
import type { Muestra, Rango } from './mirada';
import { columnasDe, cuantoHay, faltaLeer, juntarLoQueFalta, porDia, porSemana, SIN_LEER, type LoQueSeLee } from './numeros';
import { medidasDe } from './nutricion';
import type { ComoLlego, LosDatos } from './usar-datos';
import { ColumnaEnPunta } from '../../../piezas/columna-en-punta';

const Marca = ({ children }: { children: ReactNode }) => (
  <svg className="be-banda__svg" viewBox="0 0 28 18" width={28} height={18} aria-hidden="true" focusable="false">
    {children}
  </svg>
);
interface UnaMarca {
  readonly clave: string;
  readonly dibujo: ReactNode;
  readonly dice: string;
}
const DE_LO_QUE_COME: readonly UnaMarca[] = [
  { clave: 'dia', dibujo: <circle className="be-banda__dia" cx={14} cy={9} r={3} />, dice: 'Un día con todas las cantidades.' },
  { clave: 'parte', dibujo: <circle className="be-banda__dia" data-estado="parte" cx={14} cy={9} r={3} />, dice: 'Un día al que le falta alguna cantidad: es un subtotal, y no entra en la media.' },
  { clave: 'media', dibujo: <line className="be-banda__media" x1={2} x2={26} y1={9} y2={9} />, dice: 'La media de esa semana, con cuatro días completos o más.' },
  { clave: 'objetivo', dibujo: <line className="be-banda__objetivo" x1={0} x2={28} y1={9} y2={9} />, dice: 'El objetivo que le pusiste, con lo sombreado hasta la media.' },
  {
    clave: 'piso',
    dibujo: (
      <>
        <line className="be-banda__piso" x1={14} x2={28} y1={9} y2={9} />
        <line className="be-banda__piso be-banda__piso--con" x1={0} x2={14} y1={9} y2={9} />
      </>
    ),
    dice: 'Al pie, los días con registro. Punteado, los que no tienen: no valen cero.',
  },
];
const DEL_EJERCICIO: Readonly<Record<'linea' | 'series' | 'columnas', readonly UnaMarca[]>> = {
  linea: [
    {
      clave: 'linea',
      dibujo: (
        <>
          <path className="be-banda__linea" d="M4 13L24 5" />
          <circle className="be-banda__punto" cx={4} cy={13} r={3} />
          <circle className="be-banda__punto" cx={24} cy={5} r={3} />
        </>
      ),
      dice: 'La carga más alta de cada sesión. El 1RM es lo que BE estima con ella: no lo midió nadie.',
    },
  ],
  series: [
    {
      clave: 'adentro',
      dibujo: (
        <>
          <rect className="be-banda__indicado" x={8} width={12} y={2} height={14} rx={3} />
          <circle className="be-banda__serie" data-donde="adentro" cx={14} cy={9} r={3} />
        </>
      ),
      dice: 'Cada serie, sobre lo que indicaba el plan. Un punto más grande son varias iguales.',
    },
    { clave: 'afuera', dibujo: <circle className="be-banda__serie" data-donde="afuera" cx={14} cy={9} r={3} />, dice: 'Una serie fuera de lo indicado, para arriba o para abajo.' },
  ],
  columnas: [
    {
      clave: 'columnas',
      dibujo: (
        <>
          <rect className="be-banda__contorno" x={8.5} width={11} y={2} height={15} rx={2} />
          <ColumnaEnPunta className="be-banda__hecho" x={8.5} ancho={11} y={7} alto={10} />
        </>
      ),
      dice: 'Las series que hizo. El contorno, las que indicaba el plan.',
    },
  ],
};
const CRUZ = 'M10.5 5.5l7 7M17.5 5.5l-7 7';
const DE_LAS_SESIONES: readonly UnaMarca[] = [
  { clave: 'hecha', dibujo: <circle className="be-banda__sesion" data-como="hecha" cx={14} cy={9} r={3.5} />, dice: 'Al pie, cada sesión hecha.' },
  { clave: 'con-cambios', dibujo: <circle className="be-banda__sesion" data-como="con-cambios" cx={14} cy={9} r={3.5} />, dice: 'Hecha con cambios.' },
  { clave: 'no-realizada', dibujo: <path className="be-banda__sesion" data-como="no-realizada" d={CRUZ} />, dice: 'Avisó que no la hizo.' },
  { clave: 'sin-registro', dibujo: <circle className="be-banda__sesion" data-como="sin-registro" cx={14} cy={9} r={3.5} />, dice: 'Estaba prevista y no hay registro: puede haberla hecho.' },
];
const DEL_PESO: readonly UnaMarca[] = [
  {
    clave: 'partes',
    dibujo: (['grasa', 'musculo', 'resto'] as const).map((p, i) => <ColumnaEnPunta key={p} className="be-banda__parte" data-parte={p} x={7} ancho={14} y={1 + i * 5.5} alto={4.75} radio={1} />),
    dice: 'De qué está hecho el peso de cada toma: grasa, músculo y el resto. Son estimaciones, y las tres salen de las mismas ecuaciones.',
  },
  { clave: 'cinta', dibujo: <rect className="be-banda__cinta" data-parte="musculo" x={0} width={28} y={4} height={10} />, dice: 'Une una toma con la siguiente. Qué pasó entre las dos no se sabe.' },
];
const DE_UNA_MEDIDA: readonly UnaMarca[] = [
  {
    clave: 'medida',
    dibujo: DEL_EJERCICIO.linea[0]!.dibujo,
    dice: 'Cada toma en su día. La línea une las que se pueden comparar: se corta si cambió el método o el protocolo.',
  },
];
const DE_SU_BALANZA: UnaMarca = { clave: 'balanza', dibujo: <circle className="be-banda__de-la-balanza" cx={14} cy={9} r={3} />, dice: 'El peso de su balanza, si lo comparte. No corrige a la toma: son dos instrumentos.' };
const DE_TODAS: readonly UnaMarca[] = [
  {
    clave: 'revision',
    dibujo: (
      <g className="be-banda__revision">
        <line x1={14} x2={14} y1={9} y2={18} />
        <circle cx={14} cy={6} r={4} />
      </g>
    ),
    dice: 'Una revisión tuya.',
  },
  { clave: 'proxima', dibujo: <circle className="be-banda__proxima" cx={14} cy={9} r={4} />, dice: 'La próxima, para el día que acordaron.' },
  { clave: 'plan', dibujo: <line className="be-banda__plan" x1={14} x2={14} y1={0} y2={18} />, dice: 'Desde ahí rige otra versión del plan.' },
];
const unaVez = (marcas: readonly UnaMarca[]): UnaMarca[] => [...new Map(marcas.map((m) => [m.clave, m])).values()];

/** Las marcas de lo que muestran esas bandas, y ninguna más. */
function marcasDe(area: Area, bandas: readonly Muestra[], d: LoQueSeLee, rango: Rango, hoy: string): UnaMarca[] {
  if (area === 'nutricion') return [...DE_LO_QUE_COME];
  if (area === 'antropometria') {
    const [partes, pliegues] = [pesoEnPartes(d.tomas), sumaDePliegues(d.tomas)];
    return unaVez(bandas.flatMap((m) => (m.area !== 'antropometria' ? [] : ((codigo) => (codigo === null ? DEL_PESO : codigo === 'peso' ? [...DE_UNA_MEDIDA, DE_SU_BALANZA] : DE_UNA_MEDIDA))(queMedida(m, d.tomas, partes, pliegues)))));
  }
  const deSiempre = elDeSiempre(d.sesiones, ejerciciosDe(enEsasFechas(d.sesiones, rango)), hoy);
  return unaVez([...bandas.flatMap((m) => {
    if (m.area !== 'entrenamiento') return [];
    const { que } = queDelTrabajo(m, deSiempre, d.sesiones, rango).q;
    return DEL_EJERCICIO[que === 'carga' || que === 'rm' ? 'linea' : que === 'reps' || que === 'rir' ? 'series' : 'columnas'];
  }), ...DE_LAS_SESIONES]);
}

const Marcas = ({ marcas }: { marcas: readonly UnaMarca[] }) => (
  <ul>
    {marcas.map((m) => (
      <li key={m.clave}>
        <Marca>{m.dibujo}</Marca>
        <span>{m.dice}</span>
      </li>
    ))}
  </ul>
);

export function ComoSeLee({ bandas, rango, datos, alCerrar }: { bandas: readonly Muestra[]; rango: Rango; datos: LosDatos; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const { comido, sesiones, zonas, agendas, tomas, comoComio, comoEntreno, comoMidio } = datos;
  const d = useMemo(
    (): LoQueSeLee => ({
      comido,
      sesiones,
      zonas,
      indicadas: indicadasPorSemana(agendas),
      tomas,
      sinLeer: { comido: { kcal: comoComio.kcal.sinLeer, proteinas: comoComio.proteinas.sinLeer, carbohidratos: comoComio.carbohidratos.sinLeer, grasas: comoComio.grasas.sinLeer }, sesiones: comoEntreno.sinLeer, tomas: comoMidio.sinLeer },
    }),
    [comido, sesiones, zonas, agendas, tomas, comoComio, comoEntreno, comoMidio],
  );
  const suyas = AREAS.filter((a) => bandas.some((b) => b.area === a));
  const deCadaMedida = [...new Set(['kcal' as const, ...bandas.flatMap((m) => (m.area === 'nutricion' ? medidasDe(m.que) : []))])].map((m) => comoComio[m]);
  const como: Readonly<Record<Area, readonly ComoLlego[]>> = { nutricion: deCadaMedida, entrenamiento: [comoEntreno], antropometria: [comoMidio] };
  const incompletas = suyas.filter((area) => faltaLeer(area, bandas, d, rango));
  const conFalla = incompletas.flatMap((area) => como[area]).filter((c) => c.falla);
  return (
    <div className="be-leer-cajon">
      <Ventana titulo="Cómo se lee" bajada={lasFechas(rango)} ancho="cajon" alCerrar={alCerrar}>
        <div className="be-leer">
          {suyas.map((area) => (
            <section key={area} data-tono={area}>
              <h3>{AREA[area].nombre}</h3>
              <p>{!incompletas.includes(area) ? cuantoHay(area, d, rango, hoy) : como[area].some((c) => c.falla) ? 'No se pudo leer todo lo de estas fechas.' : 'Leyendo…'}</p>
              <Marcas marcas={marcasDe(area, bandas, d, rango, hoy)} />
            </section>
          ))}
          <section>
            <h3>En todas</h3>
            <Marcas marcas={DE_TODAS} />
            <p>Que dos cosas se muevan en las mismas fechas no dice por qué. Esa relación la ponés vos, en la revisión.</p>
          </section>
          <LosNumeros bandas={bandas} rango={rango} d={d} incompletos={incompletas.length > 0} reintentar={conFalla.length > 0 ? () => conFalla.forEach((c) => c.reintentar()) : null} />
        </div>
      </Ventana>
    </div>
  );
}

function LosNumeros({ bandas, rango, d, incompletos, reintentar }: { bandas: readonly Muestra[]; rango: Rango; d: LoQueSeLee; /** Falta leer algo de estas fechas. */ incompletos: boolean; /** `null`, no falló nada. */ reintentar: (() => void) | null }) {
  const { hoy } = useFicha();
  const [cada, setCada] = useState<'semana' | 'dia'>('semana');
  const columnas = useMemo(() => columnasDe(bandas, d, rango, hoy), [bandas, d, rango, hoy]);
  const filas = useMemo(() => (cada === 'semana' ? porSemana : porDia)(columnas, d, rango, hoy), [cada, columnas, d, rango, hoy]);
  const conRegistro = filas.some((f) => f.registro !== null);
  return (
    <section className="be-leer__numeros">
      <div>
        <h3>Los números</h3>
        <Segmento
          etiqueta="Cada cuánto"
          valor={cada}
          opciones={[
            { valor: 'semana', texto: 'Por semana' },
            { valor: 'dia', texto: 'Por día' },
          ]}
          alElegir={setCada}
        />
      </div>
      {reintentar ? (
        <Falla texto={cada === 'semana' ? 'No se pudo leer una parte de estas fechas: es lo que dice «Sin leer».' : 'No se pudo leer una parte de estas fechas: puede haber días que acá no están.'} reintentar={reintentar} />
      ) : incompletos ? (
        <p role="status">Leyendo lo que falta de estas fechas…</p>
      ) : null}
      {filas.length === 0 ? (
        incompletos ? null : (
          <p>No hay nada registrado en estas fechas.</p>
        )
      ) : (
        <div className="be-leer__tabla" role="region" aria-label="Los números de estas fechas" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{cada === 'semana' ? 'Semana' : 'Día'}</th>
                {conRegistro ? (
                  <th scope="col" data-tono="nutricion">
                    Días con comidas
                  </th>
                ) : null}
                {columnas.map((c) => (
                  <th key={c.clave} scope="col" data-tono={c.area}>
                    {c.nombre}
                    {c.unidad ? <small>{c.unidad}</small> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.desde}>
                  <th scope="row">
                    {cada === 'semana' ? `${diaYMesCivil(f.desde)} al ${diaDelAnioEnCurso(f.hasta, hoy)}` : fechaCorta(f.desde, hoy)}
                    {f.enCurso ? <small>en curso</small> : null}
                  </th>
                  {conRegistro ? <td data-falta={f.registro === null || f.registro === SIN_LEER ? '' : undefined}>{f.registro ?? 'Empieza hoy'}</td> : null}
                  {juntarLoQueFalta(columnas, f.celdas).map(({ clave, celda, cuantas }) => (
                    <td key={clave} colSpan={cuantas} data-falta={!celda.falta ? undefined : cuantas > 1 ? 'juntas' : ''}>
                      {celda.dice}
                      {celda.nota ? <small>{celda.nota}</small> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>{cada === 'semana' ? 'Lo que come, en promedio por día. La carga y las medidas, las últimas de esa semana.' : 'Van los días con algo registrado.'}</p>
    </section>
  );
}
