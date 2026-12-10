'use client';

/**
 * DL-238 · los filtros al elegir recetas (el cajón de recetas del editor del plan de Nutrición), con el lenguaje de los
 * filtros de BE: chips para el tipo de comida, un buscador del catálogo para «Contiene» y «Sin», y campos numéricos con su
 * unidad. Los resuelve la API: esta pieza solo arma lo elegido (`filtros-de-recetas-reglas.ts`).
 */
import type { ElementoEncontrado } from '@be/domain';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { api, type Resultado } from '../../../lib/api';
import { cuantosFiltros, FILTROS_VACIOS, OPCIONES_DE_TIPO, problemaDeLosFiltros, type AlimentoElegido, type FiltrosElegidos } from './filtros-de-recetas-reglas';

interface Sesion {
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

export function FiltrosDeRecetas({
  valor: f,
  onCambiar,
  token,
  sesionPerdida,
  columna = false,
  alFinal = null,
}: Sesion & {
  valor: FiltrosElegidos;
  onCambiar: (f: FiltrosElegidos) => void;
  /**
   * Pedido del 10/12: en el panel de recetas del editor del plan, los filtros van en una columna fija a la izquierda, todos a
   * la vista (sin «Más filtros»): el tipo, «Contiene», «Sin», la proteína, las calorías y, al final, el orden por uso.
   */
  columna?: boolean;
  /** En la columna, lo que va debajo del orden por uso (el panel: «primero las que entran en el rango»). */
  alFinal?: ReactNode;
}) {
  const id = useId();
  const problema = problemaDeLosFiltros(f);
  const cuantos = cuantosFiltros(f);
  const poner = (cambios: Partial<FiltrosElegidos>) => onCambiar({ ...f, ...cambios });
  // Lo que no es el tipo va en «Más filtros», plegado: en el cajón, la lista queda a la vista. Abierto si ya tiene algo.
  const avanzados = cuantos - f.tipos.length;
  const [masAbierto, setMasAbierto] = useState(avanzados > 0);
  const porUso = (
    <label className="casilla">
      <input type="checkbox" checked={f.porUso} onChange={(e) => poner({ porUso: e.target.checked })} data-orden-por-uso />
      <span>Las que más usás, primero</span>
    </label>
  );
  const borrar =
    cuantos > 0 ? (
      <button type="button" className="boton boton--discreto boton--compacto" onClick={() => onCambiar({ ...FILTROS_VACIOS, porUso: f.porUso })} data-borrar-filtros>
        Borrar los filtros ({cuantos})
      </button>
    ) : null;
  const tipos = (
    <div className="filtros-de-recetas__fila">
      <span className="filtros-de-recetas__rotulo" id={`${id}-tipo`}>
        Tipo de comida
      </span>
      <div className="selector-de-series" role="group" aria-labelledby={`${id}-tipo`}>
        {OPCIONES_DE_TIPO.map((o) => (
          <button
            key={o.valor}
            type="button"
            className="chip"
            aria-pressed={f.tipos.includes(o.valor)}
            onClick={() => poner({ tipos: f.tipos.includes(o.valor) ? f.tipos.filter((x) => x !== o.valor) : [...f.tipos, o.valor] })}
            data-filtro-tipo={o.valor}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </div>
  );
  const alimentosYNumeros = (
    <>
      <div className="filtros-de-recetas__alimentos">
        <BuscadorDeAlimento id={`${id}-contiene`} rotulo="Contiene" elegido={f.contiene} onElegir={(a) => poner({ contiene: a })} token={token} sesionPerdida={sesionPerdida} />
        <BuscadorDeAlimento id={`${id}-sin`} rotulo="Sin" ayuda="Para alergias, intolerancias o gustos." elegido={f.sin} onElegir={(a) => poner({ sin: a })} token={token} sesionPerdida={sesionPerdida} />
      </div>
      <div className="filtros-de-recetas__numeros">
        <label className="campo filtros-de-recetas__numero">
          <span>Proteína por porción, al menos</span>
          <span className="campo-con-unidad">
            <input type="text" inputMode="decimal" value={f.proteinaMinima} onChange={(e) => poner({ proteinaMinima: e.target.value })} data-filtro-proteina />
            <span className="campo-con-unidad__unidad">g</span>
          </span>
        </label>
        <fieldset className="campo filtros-de-recetas__numero">
          <legend>Calorías por porción</legend>
          <span className="campo-con-unidad">
            <label className="visualmente-oculto" htmlFor={`${id}-kcal-min`}>
              Calorías por porción, desde
            </label>
            <input id={`${id}-kcal-min`} type="text" inputMode="decimal" placeholder="desde" value={f.kcalMinima} onChange={(e) => poner({ kcalMinima: e.target.value })} data-filtro-kcal-minima />
            <span aria-hidden="true">a</span>
            <label className="visualmente-oculto" htmlFor={`${id}-kcal-max`}>
              Calorías por porción, hasta
            </label>
            <input id={`${id}-kcal-max`} type="text" inputMode="decimal" placeholder="hasta" value={f.kcalMaxima} onChange={(e) => poner({ kcalMaxima: e.target.value })} data-filtro-kcal-maxima />
            <span className="campo-con-unidad__unidad">kcal</span>
          </span>
        </fieldset>
      </div>
    </>
  );
  const elProblema = problema ? (
    <p className="campo__error" role="alert">
      {problema}
    </p>
  ) : null;
  if (columna) {
    return (
      <div className="filtros-de-recetas filtros-de-recetas--columna" role="group" aria-labelledby={`${id}-titulo`} data-filtros-de-recetas>
        <div className="filtros-de-recetas__cabecera">
          <span id={`${id}-titulo`} className="filtros-de-recetas__titulo">
            Filtros
          </span>
          {borrar}
        </div>
        {tipos}
        {alimentosYNumeros}
        {elProblema}
        {porUso}
        {alFinal}
      </div>
    );
  }
  return (
    <div className="filtros-de-recetas" role="group" aria-labelledby={`${id}-titulo`} data-filtros-de-recetas>
      <div className="filtros-de-recetas__cabecera">
        <span id={`${id}-titulo`} className="filtros-de-recetas__titulo">
          Filtrar
        </span>
        {porUso}
        {borrar}
      </div>
      {tipos}
      <details className="filtros-de-recetas__mas" open={masAbierto || avanzados > 0} onToggle={(e) => setMasAbierto(e.currentTarget.open)} data-mas-filtros>
        <summary>Más filtros{avanzados > 0 ? ` (${avanzados})` : ''}: contiene, sin, proteína y calorías</summary>
        {alimentosYNumeros}
      </details>
      {elProblema}
    </div>
  );
}

/** Un alimento del catálogo para «Contiene» o «Sin»: se busca por nombre y queda como un chip que se puede quitar. */
function BuscadorDeAlimento({ id, rotulo, ayuda = null, elegido, onElegir, token, sesionPerdida }: Sesion & { id: string; rotulo: string; ayuda?: string | null; elegido: AlimentoElegido | null; onElegir: (a: AlimentoElegido | null) => void }) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<readonly ElementoEncontrado[]>([]);
  const pedido = useRef(0);
  useEffect(() => {
    const q = texto.trim();
    const este = ++pedido.current;
    if (q.length < 2) {
      setResultados([]);
      return;
    }
    const espera = window.setTimeout(() => {
      void api.buscarEnCatalogo(token, q).then((r) => {
        if (este !== pedido.current || sesionPerdida(r)) return;
        setResultados(r.ok ? r.datos.data.slice(0, 8) : []);
      });
    }, 300);
    return () => window.clearTimeout(espera);
  }, [texto, token, sesionPerdida]);
  if (elegido) {
    return (
      <div className="campo filtros-de-recetas__alimento" data-filtro-alimento={rotulo}>
        <span className="filtros-de-recetas__rotulo">{rotulo}</span>
        <button type="button" className="chip" aria-pressed="true" onClick={() => onElegir(null)} data-alimento-elegido>
          {elegido.nombre} <span aria-hidden="true">×</span>
          <span className="visualmente-oculto"> (quitar)</span>
        </button>
      </div>
    );
  }
  return (
    <div className="campo filtros-de-recetas__alimento" data-filtro-alimento={rotulo}>
      <label htmlFor={id} className="filtros-de-recetas__rotulo">
        {rotulo}
      </label>
      <input id={id} type="search" autoComplete="off" placeholder="Buscá un alimento" value={texto} onChange={(e) => setTexto(e.target.value)} aria-describedby={ayuda ? `${id}-ayuda` : undefined} data-buscar-alimento />
      {ayuda ? (
        <span id={`${id}-ayuda`} className="nota">
          {ayuda}
        </span>
      ) : null}
      {resultados.length > 0 ? (
        <ul className="filtros-de-recetas__resultados" aria-label={`Alimentos para «${rotulo}»`}>
          {resultados.map((a) => (
            <li key={a.catalogItemId}>
              <button
                type="button"
                className="boton boton--discreto boton--compacto"
                onClick={() => {
                  onElegir({ id: a.catalogItemId, nombre: a.name });
                  setTexto('');
                  setResultados([]);
                }}
                data-alimento-para-filtrar
              >
                {a.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
