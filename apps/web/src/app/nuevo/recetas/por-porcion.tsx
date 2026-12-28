/** Lo que comparten una receta abierta y una que se está escribiendo: lo que aporta una porción, lo que no se pudo contar y las porciones. */
import { COPY_RECETAS, numero, type CalculoDeReceta } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { conSuUnidad, enNumeros, MACROS, NUTRIENTE, type Valores } from '../alimentos/lectura';
import { siNoEspera } from '../piezas/si-no-espera';
import { conVariables } from '../piezas/variables';
import { faltantesDe, PORCIONES_COMO_MUCHO, repartoDeKcal } from './lectura';

/** Las calorías y, en la barra, de dónde vienen. */
export function PorPorcion({ porcion }: { porcion: Valores }) {
  const reparto = repartoDeKcal(porcion);
  return (
    <div className="be-trae">
      <p className="be-trae__kcal">
        <strong>{enNumeros(porcion.kcal, 'kcal')}</strong> kcal por porción
      </p>
      {reparto.length > 0 ? (
        <span className="be-trae__barra" aria-hidden="true">
          {reparto.map((p) => (
            <i key={p.clave} data-tono={p.clave} style={conVariables({ '--parte': p.parte })} />
          ))}
        </span>
      ) : null}
      <dl className="be-trae__partes">
        {MACROS.map((n) => (
          <div key={n}>
            <dt className="be-con-marca" data-tono={n}>
              {NUTRIENTE[n].nombre}
            </dt>
            <dd>{conSuUnidad(porcion[n], n)}</dd>
          </div>
        ))}
        <div>
          <dt>{NUTRIENTE.fibra.nombre}</dt>
          <dd>{conSuUnidad(porcion.fibra, 'fibra')}</dd>
        </div>
      </dl>
    </div>
  );
}

/** De qué ingrediente falta un dato y a qué valores les falta por eso. Nada, si la cuenta está completa. */
export function LoQueFaltaContar({ calculo, ingredientes }: { calculo: CalculoDeReceta; ingredientes: readonly { readonly order: number; readonly name: string }[] }) {
  const faltantes = faltantesDe(calculo, ingredientes);
  if (faltantes.length === 0) return null;
  return (
    <div className="be-aparte" role="status">
      <p>
        <strong>{COPY_RECETAS.faltanDatos}</strong>
      </p>
      <ul>
        {faltantes.map((f) => (
          <li key={f.que}>
            {f.que} ({f.afecta.map((n) => NUTRIENTE[n].nombre.toLowerCase()).join(', ')})
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `seEscribe`: además de los dos botones, se puede poner el número. */
export function Porciones({ etiqueta, antes, valor, alPoner, seEscribe = false, children = null }: { etiqueta: string; seEscribe?: boolean; /** «Para», «Rinde». */ antes: string; valor: number; alPoner: (n: number) => void; children?: ReactNode }) {
  /** Mientras se escribe puede no ser un número que sirva: al salir vuelve al que vale. */
  const [escribe, setEscribe] = useState<string | null>(null);
  const enPalabra = valor === 1 ? 'porción' : 'porciones';
  return (
    <div className="be-porciones" role="group" aria-label={etiqueta}>
      <span>{antes}</span>
      <button type="button" className="be-redondo" aria-label="Una porción menos" {...siNoEspera(valor <= 1, () => alPoner(valor - 1))}>
        <span aria-hidden="true">−</span>
      </button>
      {seEscribe ? (
        <label>
          <input
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            value={escribe ?? String(valor)}
            aria-label={etiqueta}
            onChange={(e) => {
              const dice = e.target.value.replace(/\D/g, '');
              setEscribe(dice);
              if (Number(dice) >= 1 && Number(dice) <= PORCIONES_COMO_MUCHO) alPoner(Number(dice));
            }}
            // Al entrar queda elegido: lo que se escribe lo reemplaza.
            onFocus={(e) => e.target.select()}
            onBlur={() => setEscribe(null)}
          />
          <span aria-hidden="true">{enPalabra}</span>
        </label>
      ) : (
        <output aria-live="polite">
          <b>{numero(valor)}</b> {enPalabra}
        </output>
      )}
      <button type="button" className="be-redondo" aria-label="Una porción más" {...siNoEspera(valor >= PORCIONES_COMO_MUCHO, () => alPoner(valor + 1))}>
        <span aria-hidden="true">+</span>
      </button>
      {children}
    </div>
  );
}
