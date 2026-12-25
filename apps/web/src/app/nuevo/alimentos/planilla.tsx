'use client';

/**
 * Los alimentos en una planilla: cada número debajo de su columna, con las comas alineadas, para compararlos de un vistazo.
 * - **Tocar el nombre de una columna** ordena por ella; otra vez, al revés. Si es de las que se cruzan con las calorías, el mapa la
 *   sigue. La que manda va destacada.
 * - **Toda la fila abre el alimento.** Pasar por ella enciende su punto en el mapa.
 * - **Lo que no se sabe lleva una raya:** no es cero, y va al final se ordene como se ordene.
 *
 * En un teléfono cada alimento ocupa dos renglones: el nombre arriba y sus números abajo, cada uno en su columna. Los papeles
 * (`role`) van escritos porque al acomodarla así algunos navegadores dejan de decir que es una tabla.
 */
import { memo } from 'react';
import { Icono } from '../../../components/icono';
import { Estrella } from '../piezas/dibujos';
import { siNoEspera } from '../piezas/si-no-espera';
import { enNumeros, grupoDe, iconoDelGrupo, NUTRIENTE, NUTRIENTES, ordenDeLaColumna, unidadDe, valorDe, type Alimento, type Filtros, type Nutriente } from './lectura';

export interface MarcarFavorito {
  /** `null`: no se pudieron leer, o se están leyendo. */
  readonly cuales: ReadonlySet<string> | null;
  readonly enCurso: ReadonlySet<string>;
  readonly alternar: (a: Alimento) => void;
}

const FLECHA = { ascending: 'arriba', descending: 'abajo' } as const;

export function Planilla({
  lista,
  filtros,
  favoritos,
  mirado,
  alOrdenar,
  alAbrir,
  alMirar,
}: {
  lista: readonly Alimento[];
  filtros: Filtros;
  favoritos: MarcarFavorito;
  mirado: string | null;
  alOrdenar: (columna: Nutriente | 'nombre') => void;
  alAbrir: (catalogItemId: string) => void;
  alMirar: (catalogItemId: string | null) => void;
}) {
  const titulo = (columna: Nutriente | 'nombre', nombre: string, corto: string) => {
    const orden = ordenDeLaColumna(filtros, columna);
    return (
      <th key={columna} role="columnheader" scope="col" aria-sort={orden} data-columna={columna} data-tono={columna === filtros.ver ? columna : undefined}>
        <button type="button" onClick={() => alOrdenar(columna)}>
          <span aria-hidden={corto === nombre ? undefined : true}>{corto}</span>
          {corto === nombre ? null : <span className="visualmente-oculto">{nombre}</span>}
          {orden ? <Icono nombre={FLECHA[orden]} tamano={15} /> : null}
        </button>
      </th>
    );
  };
  return (
    <table className="be-lo-que-traen" role="table">
      <thead role="rowgroup">
        <tr role="row">
          {titulo('nombre', 'Alimento', 'Alimento')}
          {NUTRIENTES.map((n) => titulo(n, n === 'kcal' ? 'Calorías, en kcal' : `${NUTRIENTE[n].nombre}, en gramos`, NUTRIENTE[n].corto))}
          <th role="columnheader" scope="col" data-columna="favorito">
            <span className="visualmente-oculto">Favorito</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {lista.map((a) => (
          <Fila key={a.catalogItemId} alimento={a} ver={filtros.ver} favorito={favoritos.cuales ? favoritos.cuales.has(a.catalogItemId) : null} marcando={favoritos.enCurso.has(a.catalogItemId)} mirada={mirado === a.catalogItemId} alMarcar={favoritos.alternar} alAbrir={alAbrir} alMirar={alMirar} />
        ))}
      </tbody>
    </table>
  );
}

const DE_QUIEN_ES = { BE: null, TUYO: 'Tuyo', OTRO: 'De un colega', TRAIDO: 'De Open Food Facts' } as const;

const Fila = memo(function Fila({
  alimento: a,
  ver,
  favorito,
  marcando,
  mirada,
  alMarcar,
  alAbrir,
  alMirar,
}: {
  alimento: Alimento;
  ver: Nutriente;
  favorito: boolean | null;
  marcando: boolean;
  mirada: boolean;
  alMarcar: (a: Alimento) => void;
  alAbrir: (catalogItemId: string) => void;
  alMirar: (catalogItemId: string | null) => void;
}) {
  const marcas = [a.available ? DE_QUIEN_ES[a.de] : 'Retirado', unidadDe(a.composition) === 'ml' ? 'cada 100 ml' : null].filter(Boolean);
  return (
    <tr
      role="row"
      data-mirada={mirada ? '' : undefined}
      onPointerEnter={() => alMirar(a.catalogItemId)}
      onPointerLeave={() => alMirar(null)}
      onFocus={(e) => (e.target.matches(':focus-visible') ? alMirar(a.catalogItemId) : undefined)}
      onBlur={() => alMirar(null)}
    >
      <th role="rowheader" scope="row">
        <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(a.catalogItemId)}>
          <Icono nombre={iconoDelGrupo(grupoDe(a))} tamano={18} />
          <span>
            {a.name}
            {marcas.length > 0 ? <small> {marcas.join(' · ')}</small> : null}
          </span>
        </button>
      </th>
      {NUTRIENTES.map((n) => {
        const dice = enNumeros(valorDe(a, n), n);
        return (
          <td key={n} role="cell" data-columna={n} data-se-mira={n === ver ? '' : undefined}>
            {/* Sin decimal, su lugar queda guardado: las comas van una debajo de la otra. */}
            <span data-entero={n !== 'kcal' && !dice.includes(',') ? '' : undefined}>{dice}</span>
          </td>
        );
      })}
      <td role="cell" data-columna="favorito">
        {favorito === null || !a.available ? null : (
          <button type="button" className="be-favorito be-favorito--en-linea" aria-pressed={favorito} aria-label={`Favorito: ${a.name}`} {...siNoEspera(marcando, () => alMarcar(a))}>
            <Estrella tamano={17} />
          </button>
        )}
      </td>
    </tr>
  );
});

/** Mientras se leen: el lugar de las filas, para que nada salte al llegar. */
export function PlanillaQueViene({ cuantas = 9 }: { cuantas?: number }) {
  return (
    <div className="be-lo-que-traen-espera" aria-hidden="true">
      {Array.from({ length: cuantas }, (_, i) => (
        <span key={i} className="be-espera" />
      ))}
    </div>
  );
}
