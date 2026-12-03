'use client';

/**
 * DL-212 · el kit común de las secciones del «Catálogo de BE» en Administración (Ejercicios, Recetario de BE y Plantillas de
 * BE; Alimentos lo puede tomar después): la misma barra, los mismos estados de la lista y la misma historia, para que las
 * cuatro se lean igual.
 * - **La barra:** el buscador (con su ayuda), el selector «Mostrar» (disponibles, dados de baja o todos) y, a la derecha, el
 *   botón de alta. Buscar no corre la lista hasta que se confirma (Enter o «Buscar»): el texto va en el cuerpo del pedido.
 * - **Los estados de la lista:** cargando (`aria-busy`), la falla con «Reintentar» y los dos vacíos («no hay» y «no hay con
 *   esa búsqueda»), dichos como tales y nunca como un cero.
 * - **El renglón de lo hecho:** ocupa su lugar aunque esté vacío, así que aparecer no corre la lista (RP-19).
 */
import { COPY } from '@be/domain';
import type { ReactNode } from 'react';
import { Cargando, ErrorConReintento, EstadoVacio } from '../../../components/estados';
import { Icono } from '../../../components/icono';
import './catalogo.css';

/** Los textos comunes del catálogo. */
export const COPY_DEL_CATALOGO = {
  mostrar: 'Mostrar',
  buscar: 'Buscar',
  reintentar: COPY.reintentar,
  noSeLeyo: 'No se pudo leer la lista. Revisá la conexión y probá de nuevo.',
  verMas: 'Ver más',
  cargandoMas: 'Cargando…',
  historia: 'Historia',
  sinHistoria: 'Sin cambios registrados.',
  /** «12/11/2026 · Ana (Administración)», o «BE» cuando no lo hizo una persona de Administración. */
  porQuien: (cuando: string, quien: string | null): string => `${cuando} · ${quien ?? 'BE'}`,
} as const;

export interface OpcionDelFiltro<E extends string> {
  readonly valor: E;
  readonly texto: string;
}

export function BarraDelCatalogo<E extends string>({
  id,
  rotulo,
  ayuda,
  texto,
  alCambiarTexto,
  alBuscar,
  estado,
  opciones,
  alCambiarEstado,
  extras,
  nuevo,
  dato,
}: {
  id: string;
  rotulo: string;
  ayuda?: string;
  texto: string;
  alCambiarTexto: (texto: string) => void;
  alBuscar: (texto: string) => void;
  estado: E;
  opciones: readonly OpcionDelFiltro<E>[];
  alCambiarEstado: (estado: E) => void;
  /** Otros filtros, entre «Mostrar» y el botón de alta. */
  extras?: ReactNode;
  /** El botón de alta (o nada). */
  nuevo?: ReactNode;
  /** El nombre de la sección para las marcas de prueba (`data-barra-del-catalogo`). */
  dato: string;
}) {
  return (
    <div className="filtros-de-administracion barra-del-catalogo" data-barra-del-catalogo={dato}>
      <form
        role="search"
        className="buscador-administrativo"
        onSubmit={(e) => {
          e.preventDefault();
          alBuscar(texto.trim());
        }}
      >
        <label htmlFor={`${id}-texto`}>{rotulo}</label>
        {ayuda ? (
          <p id={`${id}-texto-ayuda`} className="campo__ayuda">
            {ayuda}
          </p>
        ) : null}
        <div className="buscador-administrativo__fila">
          <input
            id={`${id}-texto`}
            type="search"
            value={texto}
            maxLength={80}
            autoComplete="off"
            aria-describedby={ayuda ? `${id}-texto-ayuda` : undefined}
            onChange={(ev) => alCambiarTexto(ev.target.value)}
            data-buscar-en-el-catalogo
          />
          <button type="submit" className="boton boton--secundario">
            <Icono nombre="buscar" />
            {COPY_DEL_CATALOGO.buscar}
          </button>
        </div>
      </form>
      <div className="campo">
        <label htmlFor={`${id}-estado`}>{COPY_DEL_CATALOGO.mostrar}</label>
        <select id={`${id}-estado`} value={estado} onChange={(ev) => alCambiarEstado(ev.target.value as E)} data-mostrar-del-catalogo>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </div>
      {extras}
      {nuevo ? <div className="acciones barra-del-catalogo__nuevo">{nuevo}</div> : null}
    </div>
  );
}

/**
 * El estado de la lista que no es la lista: cargando, la falla con «Reintentar» o vacía (con la búsqueda o sin ella). Con
 * filas, no dibuja nada.
 */
export function EstadoDeLaLista({
  lista,
  vacio,
  vacioConBusqueda,
  buscando,
  alReintentar,
}: {
  /** `null`: cargando; `'falla'`: no se pudo leer; un número: cuántas filas hay. */
  lista: number | 'falla' | null;
  vacio: string;
  vacioConBusqueda: string;
  /** Si la lista vacía es la de una búsqueda o de un filtro que no es el de siempre. */
  buscando: boolean;
  alReintentar: () => void;
}) {
  if (lista === null) {
    return (
      <div aria-busy="true" data-estado-de-la-lista="cargando">
        <Cargando />
      </div>
    );
  }
  if (lista === 'falla') {
    return (
      <div data-estado-de-la-lista="falla">
        <ErrorConReintento mensaje={COPY_DEL_CATALOGO.noSeLeyo} onReintentar={alReintentar} />
      </div>
    );
  }
  if (lista === 0) {
    return (
      <div data-estado-de-la-lista="vacia">
        <EstadoVacio titulo={buscando ? vacioConBusqueda : vacio} icono="buscar" />
      </div>
    );
  }
  return null;
}

/** El renglón de lo hecho: reservado aunque esté vacío, así que aparecer no corre la lista (RP-19). */
export function RenglonDeHecho({ texto, dato = 'catalogo' }: { texto: string; dato?: string }) {
  return (
    <p className="nota recetario__lugar-del-aviso" role="status" data-hecho-del-catalogo={dato}>
      {texto}
    </p>
  );
}

/** Un cambio de la historia, ya en palabras. */
export interface CambioEnPalabras {
  readonly que: string;
  readonly detalle?: string | null;
  readonly quien: string | null;
  readonly cuando: string;
  readonly motivo?: string | null;
}

/** La historia de un elemento del catálogo: qué cambió, quién y cuándo (del cambio más nuevo al más viejo). */
export function HistoriaDelCatalogo({ cambios, titulo = COPY_DEL_CATALOGO.historia, sinHistoria = COPY_DEL_CATALOGO.sinHistoria }: { cambios: readonly CambioEnPalabras[]; titulo?: string; sinHistoria?: string }) {
  return (
    <div className="plantilla-de-be-admin__historia historia-del-catalogo" data-historia>
      <p className="lista__titulo">{titulo}</p>
      {cambios.length === 0 ? (
        <p className="nota">{sinHistoria}</p>
      ) : (
        <ul className="lista-compacta">
          {cambios.map((c, n) => (
            <li key={n}>
              {c.que}
              {c.detalle ? ` «${c.detalle}»` : ''} · {COPY_DEL_CATALOGO.porQuien(c.cuando, c.quien)}
              {c.motivo ? ` · ${c.motivo}` : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
