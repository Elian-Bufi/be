'use client';

/**
 * Lo que acompaña a los renglones de una toma nueva: cuánto va, cuándo se toma, dónde se mide la que sigue y las cuentas que van saliendo.
 * - **La figura ubica.** Es el maniquí de siempre, igual para todas las personas: el sitio que se está midiendo va encendido, los que ya
 *   tienen su valor quedan llenos, y tocar cualquiera lleva a su campo.
 * - **Las cuentas son las que se siguen** en la historia de la persona. Lo que todavía no sale dice cuánto tiene de lo que pide.
 */
import { COPY_ANTROPOMETRIA, numero, type EdadPropuesta, type SexoDeLaLamina } from '@be/domain';
import { useMemo } from 'react';
import { Icono } from '../../../../../components/icono';
import { TIENE_COMO_SE_TOMA } from '../../../medir/cuales';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { conSuUnidad } from './controles';
import type { Ecuaciones } from './cuentas';
import { conRotulos, mitades } from './figura';
import { unidadALaVista } from './lectura';
import { dondeVa, lasCuentas, laUnidad, loQueVale, VECES, type Antes, type LoDeLaMesa, type Renglon } from './mesa';
import type { LoLeido } from './usar-lo-leido';

export function AlLado({
  leido,
  mesa,
  renglones,
  valores,
  cual,
  propuesta,
  siguen,
  ecuaciones,
  sexoSabido,
  cuandoFue,
  paraTodos,
  otroProtocolo,
  alMedir,
  alTocar,
  alCambiarLaUnidad,
  alMedirOtraVez,
  alAbrir,
}: {
  leido: LoLeido;
  mesa: LoDeLaMesa;
  renglones: readonly Renglon[];
  valores: Readonly<Record<string, number>>;
  /** La que se está midiendo. */
  cual: { readonly renglon: Renglon; readonly antes: Antes | null; readonly veces: number } | null;
  propuesta: EdadPropuesta | null;
  siguen: readonly string[];
  ecuaciones: Pick<Ecuaciones, 'sexo' | 'conversion'>;
  sexoSabido: boolean;
  cuandoFue: string;
  paraTodos: 1 | 2;
  /** No es el de la toma anterior. */
  otroProtocolo: boolean;
  alMedir: (veces: 1 | 2) => void;
  alTocar: (clave: string) => void;
  alCambiarLaUnidad: (clave: string, unidad: string) => void;
  alMedirOtraVez: (clave: string) => void;
  alAbrir: (cual: 'que-se-mide' | 'datos' | 'todo' | 'como') => void;
}) {
  const { hoy } = useFicha();
  const hechas = useMemo(() => new Set(renglones.filter((r) => loQueVale(mesa.escritos[r.clave], r.grupo).valor !== null).map((r) => r.clave)), [renglones, mesa.escritos]);
  const cuentas = useMemo(() => lasCuentas(siguen, valores, renglones.map((r) => r.metrica), ecuaciones), [siguen, valores, renglones, ecuaciones.sexo, ecuaciones.conversion]);
  const faltaElegir = !sexoSabido && cuentas.some((c) => c.valor !== null && c.porSexo);
  const r = cual?.renglon ?? null;
  const donde = r && enPalabras(leido.figura, r);
  return (
    <aside className="be-tomanueva__lado" aria-label="Cómo va la toma">
      <div className="be-tomanueva__arriba">
        <p className="be-tomanueva__van">
          <strong>{hechas.size}</strong> de {renglones.length}
          <span className="visualmente-oculto"> medidas</span>
        </p>
        <Segmento
          etiqueta="Cuántas veces se mide cada una"
          valor={paraTodos === 1 ? 'una' : 'dos'}
          opciones={[
            { valor: 'una', texto: 'Una vez' },
            { valor: 'dos', texto: 'Dos veces' },
          ]}
          alElegir={(v) => alMedir(v === 'una' ? 1 : 2)}
        />
        <span className="be-tomanueva__barra" aria-hidden="true">
          <i style={conVariables({ '--va': `${renglones.length === 0 ? 0 : (hechas.size / renglones.length) * 100}%` })} />
        </span>
        <div className="be-tomanueva__botones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('que-se-mide')}>
            Qué se mide
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('datos')}>
            <Icono nombre="calendario" tamano={18} />
            <span className="visualmente-oculto">Cuándo y cómo se tomó: </span>
            {cuandoFue}
          </button>
        </div>
        {paraTodos === 2 ? <p className="be-nota">Primero la vuelta entera y después la segunda, como pide ISAK. Se guarda el promedio.</p> : null}
        {otroProtocolo ? <p className="be-nota">Se carga con otro protocolo que la toma anterior: lo que se mida se va a ver, y no se va a restar con lo de antes.</p> : null}
      </div>
      <div className="be-tomanueva__donde">
        <Figura sexo={leido.figura} renglones={renglones} hechas={hechas} activa={r?.clave ?? null} alTocar={alTocar} />
        <div>
          {r ? (
            <div className="be-tomanueva__esta">
              <h3>{r.completo.replace(/ \(.+\)$/, '')}</h3>
              {donde ? <p>{donde}</p> : null}
              {r.clave === 'edad' && propuesta ? <p>{COPY_ANTROPOMETRIA.edadPropuesta(propuesta.edad, propuesta.anterior.edad, elDiaCivil(propuesta.anterior.fecha, hoy), propuesta.anios)}</p> : cual?.antes ? <p>{laPasada(cual.antes, laUnidad(mesa, r), hoy)}</p> : null}
              {TIENE_COMO_SE_TOMA.has(r.metrica) ? <ComoSeTomaEsta renglon={r} alAbrir={() => alAbrir('como')} /> : null}
              {r.unidades.length > 1 ? <Segmento etiqueta={`En qué se mide: ${r.completo}`} valor={laUnidad(mesa, r)} opciones={r.unidades.map((u) => ({ valor: u, texto: unidadALaVista(u) || 'sin unidad' }))} alElegir={(u) => alCambiarLaUnidad(r.clave, u)} /> : null}
              {r.clave !== 'edad' && cual!.veces < VECES && hechas.has(r.clave) ? (
                <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => alMedirOtraVez(r.clave)}>
                  Medir otra vez
                  <span className="visualmente-oculto">: {r.completo}</span>
                </button>
              ) : null}
            </div>
          ) : (
            <p className="be-nota">No hay nada elegido para medir.</p>
          )}
          {cuentas.length > 0 ? (
            <div className="be-tomanueva__cuentas">
              <h3>Va saliendo</h3>
              <ul>
                {cuentas.map((c) => (
                  <li key={c.clave}>
                    <span>
                      {c.nombre}
                      {c.detalle ? <span className="visualmente-oculto">, {c.detalle}</span> : null}
                    </span>
                    {c.valor === null ? (
                      <small>
                        {c.tiene} de {c.pide}
                        <span className="visualmente-oculto"> medidas que pide</span>
                      </small>
                    ) : c.porSexo && !sexoSabido ? (
                      <small>falta elegir</small>
                    ) : (
                      <strong>{c.valor}</strong>
                    )}
                  </li>
                ))}
              </ul>
              {/* Se elige en la misma ventana: el botón dice qué falta. */}
              {faltaElegir ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('todo')}>
                  Elegir mujer u hombre
                </button>
              ) : null}
              <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('todo')}>
                Todo lo que sale
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

const laPasada = (a: Antes, unidad: string, hoy: string): string => `La vez pasada, el ${elDiaCivil(a.dia, hoy)}: ${conSuUnidad(a.valor, unidad)}.`;
const elSitio = (sexo: SexoDeLaLamina, clave: string) => conRotulos(sexo, [clave], { ancho: 100, alto: 200, deCostado: 0, deAlto: 0 }).rotulos[0]?.sitio ?? null;
const enPalabras = (sexo: SexoDeLaLamina, r: Renglon): string | null => dondeVa(r, elSitio(sexo, r.clave));

/** El maniquí con todos los sitios de esta toma. Quien no lo ve tiene lo mismo en los renglones y en el texto de al lado. */
function Figura({ sexo, renglones, hechas, activa, alTocar }: { sexo: SexoDeLaLamina; renglones: readonly Renglon[]; hechas: ReadonlySet<string>; activa: string | null; alTocar?: (clave: string) => void }) {
  const [ref, { ancho, alto }] = useMedida<HTMLDivElement>(true);
  const claves = renglones.map((r) => r.clave).join(' ');
  const figura = useMemo(() => (ancho > 0 && alto > 0 ? conRotulos(sexo, claves ? claves.split(' ') : [], { ancho, alto, deCostado: 0, deAlto: 0 }) : null), [sexo, claves, ancho, alto]);
  // La encendida va última: ninguna otra la tapa.
  const sitios = figura ? [...figura.rotulos].sort((a, b) => Number(a.clave === activa) - Number(b.clave === activa)) : [];
  return (
    <div ref={ref} className="be-tomanueva__figura" aria-hidden="true">
      {figura ? (
        <>
          <img src={`/figura/${figura.archivo}`} alt="" draggable={false} style={{ left: figura.imagen.x, top: figura.imagen.y, width: figura.imagen.ancho, height: figura.imagen.alto }} />
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`}>
            {sitios.map(({ clave, sitio }) => {
              const m = sitio.anillo ? mitades(sitio.anillo) : null;
              return (
                <g key={clave} data-activa={clave === activa ? '' : undefined} data-hecha={hechas.has(clave) ? '' : undefined} data-clave={clave} onClick={alTocar ? () => alTocar(clave) : undefined}>
                  {m ? (
                    <>
                      <path className="be-tomanueva__atras" d={m.atras} />
                      <path className="be-tomanueva__adelante" d={m.adelante} />
                      <ellipse className="be-tomanueva__tocable" cx={sitio.cx} cy={sitio.cy} rx={sitio.anillo!.rx + 4} ry={Math.max(8, sitio.anillo!.ry + 4)} />
                    </>
                  ) : (
                    <>
                      {clave === activa ? <circle className="be-tomanueva__halo" cx={sitio.cx} cy={sitio.cy} r={9} /> : null}
                      <circle className="be-tomanueva__punto" data-atras={sitio.posterior ? '' : undefined} cx={sitio.cx} cy={sitio.cy} r={3.5} />
                      <circle className="be-tomanueva__tocable" cx={sitio.cx} cy={sitio.cy} r={9} />
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </>
      ) : null}
    </div>
  );
}

const ComoSeTomaEsta = ({ renglon: r, alAbrir }: { renglon: Renglon; alAbrir: () => void }) => (
  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alAbrir}>
    <Icono nombre="ver" tamano={18} />
    Cómo se toma
    <span className="visualmente-oculto">: {r.completo}</span>
  </button>
);

/** En una pantalla angosta la figura no entra al lado: se abre desde el renglón. */
export function DondeSeMide({ leido, renglon: r, antes, unidad, alVerComo, alCerrar }: { leido: LoLeido; renglon: Renglon; antes: Antes | null; unidad: string; alVerComo: () => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const nada = useMemo(() => new Set<string>(), []);
  return (
    <Ventana titulo={r.completo.replace(/ \(.+\)$/, '')} bajada={enPalabras(leido.figura, r)} ancho="chica" alCerrar={alCerrar}>
      <div className="be-tomanueva__donde-grande">
        <Figura sexo={leido.figura} renglones={[r]} hechas={nada} activa={r.clave} />
        {antes ? <p className="be-nota">{laPasada(antes, unidad, hoy)}</p> : null}
        <p className="be-nota">La figura no cambia con las medidas: dice dónde se mide.</p>
        {TIENE_COMO_SE_TOMA.has(r.metrica) ? <ComoSeTomaEsta renglon={r} alAbrir={alVerComo} /> : null}
      </div>
    </Ventana>
  );
}

/** «1 medida», «16 medidas». */
export const enMedidas = (n: number): string => (n === 1 ? '1 medida' : `${numero(n)} medidas`);
