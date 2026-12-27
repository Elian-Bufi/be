'use client';

/**
 * El cuerpo, unido a las bandas: el maniquí de BE de frente y de espalda. Los músculos se encienden con las series de la semana en que
 * está el cursor (sin cursor, una semana promedio de esas fechas) y, al costado, cada medida de la toma que valía ese día, con una
 * línea hasta su lugar.
 * - **Tocar un músculo o una medida** lleva la banda de su área a eso, y debajo se abre su lugar (`el-lugar.tsx`).
 * - **Recorrer** pasa las fechas de punta a punta; las bandas y el cuerpo van juntos.
 * - Para el teclado y el lector de pantalla, los músculos están debajo, en «Qué trabaja por semana»: hacen lo mismo.
 */
import { cantidad, nivelDeCalor, nombreDeZona } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaCompleta, fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { acomodar } from '../../../plantillas/rotulos';
import { VistaDelCuerpo, type Nivel, type NivelesPorZona } from '../../../piezas/cuerpo';
import { CuerpoQueSeToca } from '../../../piezas/cuerpo-que-se-toca';
import { EscalaDeSeries } from '../../../piezas/matriz';
import { conVariables } from '../../../piezas/variables';
import { useFicha } from '../usar-ficha';
import { cambioEnPalabras, medidasDelCuerpo, type MedidaDelCuerpo } from './antropometria';
import { SIN_TRAMO, useRecorrerLosDias, type Cursor } from './banda';
import { ElLugar } from './el-lugar';
import { cuantasSeries, enEsasFechas, enSeries, enSesiones, semanaPromedio, semanasDe, seriesPorMusculo } from './entrenamiento';
import { diaEn, ejeDe, enX, moverElDia } from './escala';
import { elLugarQueSigue, lugarDe, type Lugar } from './lugar';
import type { Llevar, Muestra, Rango } from './mirada';
import type { LosDatos } from './usar-datos';

/** Todo en rem: el dibujo se mide en décimas, y sus trazos quedan iguales con cualquier tamaño de letra. */
const ALTO = 21;
const DE_UNA_FIGURA = (ALTO * 320) / 944;
const ENTRE_FIGURAS = 0.5;
const DE_LOS_NOMBRES = 6.25;
const PARA_LA_LINEA = 1;
const DE_UNA_MEDIDA = 2.75;
const NINGUNA: ReadonlySet<string> = new Set();
const SIN_NIVELES: NivelesPorZona = new Map();

/** Los músculos encendidos y con qué: la semana del cursor o la promedio. La escala es una para todas las fechas. */
export function useLoTrabajado({ sesiones, zonas }: Pick<LosDatos, 'sesiones' | 'zonas'>, rango: Rango, dia: string | null) {
  const semanas = useMemo(() => semanasDe(enEsasFechas(sesiones, rango), rango), [sesiones, rango]);
  const promedio = useMemo(() => semanaPromedio(semanas, zonas), [semanas, zonas]);
  const maximo = useMemo(() => Math.max(0, ...semanas.flatMap((s) => [...seriesPorMusculo(s.sesiones, zonas).values()])), [semanas, zonas]);
  const esa = dia === null ? null : (semanas.find((s) => s.desde <= dia && dia <= s.hasta) ?? null);
  const series = useMemo(() => (esa ? seriesPorMusculo(esa.sesiones, zonas) : promedio.series), [esa, zonas, promedio]);
  const niveles = useMemo((): NivelesPorZona => new Map([...series].map(([zona, n]) => [zona, nivelDeCalor(n, maximo) as Nivel])), [series, maximo]);
  return { series, niveles, esa, semanas: promedio.semanas };
}

export function ElCuerpo({ rango, datos, cursor, bandas, llevar, soltar }: { rango: Rango; datos: LosDatos; cursor: Cursor; bandas: readonly Muestra[]; /** Lleva la banda de esa área a mirar eso. */ llevar: Llevar; /** Las bandas dejan de mirar los músculos y las medidas de ese lugar. */ soltar: (l: Lugar) => void }) {
  const { areas, hoy } = useFicha();
  const entrena = areas.includes('entrenamiento');
  const { series, niveles, esa, semanas } = useLoTrabajado(datos, rango, cursor.dia);
  const medidas = useMemo(() => medidasDelCuerpo(datos.tomas, cursor.dia ?? rango.hasta, rango.desde), [datos.tomas, cursor.dia, rango]);
  const [senalada, setSenalada] = useState<string | null>(null);
  const elegidas = useMemo(() => {
    const suyas = bandas.flatMap((b) => (b.que === 'musculo' ? [b.zona] : []));
    return suyas.length > 0 ? new Set(suyas) : NINGUNA;
  }, [bandas]);
  const medida = bandas.flatMap((b) => (b.que === 'medida' ? [b.medida] : []));
  const tocar = useCallback((zona: string) => (elegidas.has(zona) ? llevar({ area: 'entrenamiento', que: 'todos' }, { area: 'entrenamiento', que: 'musculo', zona }) : llevar({ area: 'entrenamiento', que: 'musculo', zona })), [llevar, elegidas]);
  const toma = medidas[0]?.valor.fecha ?? null;
  const desdeCuando = medidas.flatMap((m) => (m.cambio ? [m.cambio.desde.fecha] : [])).sort()[0] ?? null;

  const titulo = useRef<HTMLHeadingElement>(null);
  const [{ abierto, antes }, setAbierto] = useState(() => ({ abierto: elLugarQueSigue(null, [], bandas, datos.zonas), antes: bandas }));
  if (antes !== bandas) setAbierto({ abierto: elLugarQueSigue(abierto, antes, bandas, datos.zonas), antes: bandas });
  const lugar = useMemo(() => (abierto ? lugarDe(abierto, new Set(datos.tomas.flatMap((t) => [...t.medidas.keys()]))) : null), [abierto, datos.tomas]);
  const deLaSemana = (
    <p className="be-nota">
      {esa ? (
        <>
          Semana del {diaDelAnioEnCurso(esa.desde, hoy)}: {esa.sesiones.length === 0 ? 'sin sesiones hechas' : `${enSesiones(esa.sesiones.length)}, ${enSeries(cuantasSeries(esa.sesiones, null).hechas)}`}.
        </>
      ) : datos.sinCatalogo ? (
        'No se pudo leer qué músculos trabaja cada ejercicio.'
      ) : semanas > 0 ? (
        'Lo que trabaja en una semana con sesiones, en promedio.'
      ) : datos.comoEntreno.vacio ? (
        datos.comoEntreno.leyendo ? 'Leyendo sus sesiones…' : 'No se pudieron leer sus sesiones.'
      ) : (
        'Sin sesiones hechas en estas fechas.'
      )}
    </p>
  );
  return (
    <>
      <section className="be-general__cuerpo" aria-labelledby="el-cuerpo">
        <h2 id="el-cuerpo" ref={titulo} tabIndex={-1}>
          El cuerpo
        </h2>
        <div className="be-general__figura" data-con-medidas={medidas.length > 0 ? '' : undefined} style={conVariables({ '--alto': `${ALTO}rem`, '--nombres': `${DE_LOS_NOMBRES + PARA_LA_LINEA}rem`, '--una-medida': `${DE_LOS_NOMBRES + 0.25}rem`, '--entre-figuras': `${ENTRE_FIGURAS}rem` })}>
          {medidas.length > 0 ? <Medidas medidas={medidas} elegidas={medida} llevar={llevar} /> : null}
          {entrena ? (
            <CuerpoQueSeToca niveles={niveles} elegidas={elegidas} senalada={senalada} alSenalar={setSenalada} alTocar={tocar} seToca={() => true} dice={(z) => `${nombreDeZona(z)}: ${enSeries(series.get(z) ?? 0)}`} />
          ) : (
            <span className="be-cuerpo" aria-hidden="true">
              <VistaDelCuerpo vista="ANTERIOR" niveles={SIN_NIVELES} />
            </span>
          )}
        </div>
        <Recorrer rango={rango} cursor={cursor} />
        <div className="be-general__que-es">
          {entrena ? deLaSemana : null}
          {entrena && semanas > 0 ? <EscalaDeSeries /> : null}
          {toma ? (
            <p className="be-nota">
              Medidas del {diaDelAnioEnCurso(toma, hoy)}
              {desdeCuando ? `, con lo que cambiaron desde el ${diaDelAnioEnCurso(desdeCuando, hoy)}` : ''}.
            </p>
          ) : null}
          {datos.tomasDeOtros ? <p className="be-nota">Hay tomas de otro profesional, que acá no se ven.</p> : null}
        </div>
      </section>
      {lugar ? (
        <ElLugar
          lugar={lugar}
          rango={rango}
          datos={datos}
          dia={cursor.dia}
          series={series}
          semana={esa?.desde ?? null}
          sesiones={esa?.sesiones ?? null}
          bandas={bandas}
          llevar={llevar}
          soltar={() => {
            setAbierto({ abierto: null, antes: bandas });
            soltar(lugar);
            titulo.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** Las medidas a la izquierda, cada una a la altura de su lugar en el cuerpo, con su línea. */
function Medidas({ medidas, elegidas, llevar }: { medidas: readonly MedidaDelCuerpo[]; elegidas: readonly string[]; llevar: Llevar }) {
  const [mirada, setMirada] = useState<string | null>(null);
  const desde = acomodar(
    medidas.map((m) => (ALTO * m.en[1]) / 100 - DE_UNA_MEDIDA / 2),
    medidas.map(() => DE_UNA_MEDIDA),
    ALTO,
  );
  return (
    <>
      <ul className="be-general__medidas">
        {medidas.map((m, i) => {
          const elegida = elegidas.includes(m.codigo);
          return (
            <li key={m.codigo} style={conVariables({ '--desde': `${desde[i]}rem` })}>
              <button
                type="button"
                aria-pressed={elegida}
                onPointerEnter={() => setMirada(m.codigo)}
                onPointerLeave={() => setMirada(null)}
                onClick={() => (elegida ? llevar({ area: 'antropometria', que: 'kilos' }, { area: 'antropometria', que: 'medida', medida: m.codigo }) : llevar({ area: 'antropometria', que: 'medida', medida: m.codigo }))}
              >
                <span>{m.nombre}</span>
                <b>{cantidad(m.valor.valor, m.valor.unidad, 1)}</b>
                {m.cambio ? <small>{cambioEnPalabras(m.cambio.cambio)}</small> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <svg className="be-general__lineas" viewBox={`0 0 ${(DE_LOS_NOMBRES + PARA_LA_LINEA + DE_UNA_FIGURA) * 10} ${ALTO * 10}`} aria-hidden="true" focusable="false">
        {medidas.map((m, i) => {
          const y0 = (desde[i]! + 0.625) * 10;
          const [x1, y1] = [(DE_LOS_NOMBRES + PARA_LA_LINEA + (DE_UNA_FIGURA * m.en[0]) / 100) * 10, (ALTO * m.en[1]) / 10];
          return (
            <g key={m.codigo} data-mirada={mirada === m.codigo || elegidas.includes(m.codigo) ? '' : undefined}>
              <path d={`M${DE_LOS_NOMBRES * 10 - 4} ${y0.toFixed(1)}H${(DE_LOS_NOMBRES + PARA_LA_LINEA * 0.6) * 10}L${x1.toFixed(1)} ${y1.toFixed(1)}`} />
              <circle cx={x1} cy={y1} r={2} />
            </g>
          );
        })}
      </svg>
    </>
  );
}

/** Cuánto dura pasar por todas las fechas, en milisegundos. */
const DURA = 9000;
function Recorrer({ rango, cursor }: { rango: Rango; cursor: Cursor }) {
  const { hoy } = useFicha();
  const [corriendo, setCorriendo] = useState(false);
  const eje = useMemo(() => ejeDe(rango, hoy, 100, false), [rango, hoy]);
  // De lejos, un día no se distingue de otro: va de a una semana.
  const paso = eje.dias > 130 ? 7 : 1;
  const dia = useRef(cursor.dia);
  dia.current = cursor.dia;
  const { pasar, fijar } = cursor;
  useEffect(() => {
    if (!corriendo) return;
    const cada = Math.max(60, (DURA * paso) / eje.dias);
    const reloj = setInterval(() => {
      const ahora = dia.current ?? rango.desde;
      if (ahora >= rango.hasta) {
        setCorriendo(false);
        return pasar(null);
      }
      pasar(moverElDia(rango, ahora, paso));
    }, cada);
    return () => clearInterval(reloj);
  }, [corriendo, paso, eje.dias, rango, pasar]);
  const recorrer = useRecorrerLosDias({ ...cursor, ...SIN_TRAMO }, rango, (x, ancho) => diaEn({ ...eje, dia: ancho / eje.dias }, x));
  const alTocar = () => {
    if (corriendo) {
      setCorriendo(false);
      if (cursor.dia) fijar(cursor.dia);
      return pasar(null);
    }
    pasar(cursor.dia === null || cursor.dia >= rango.hasta ? rango.desde : cursor.dia);
    setCorriendo(true);
  };
  const en = cursor.dia ?? rango.hasta;
  return (
    <div className="be-general__recorrer">
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alTocar}>
        <Icono nombre={corriendo ? 'pausa' : 'empezar'} tamano={18} />
        {corriendo ? 'Parar' : 'Recorrer'}
      </button>
      <div className="be-general__barra" {...recorrer} aria-label="Recorrer las fechas" aria-valuetext={fechaCompleta(en)} style={conVariables({ '--va': `${enX(eje, en)}%` })}>
        <i />
      </div>
      <span>{fechaCorta(en, hoy)}</span>
    </div>
  );
}
