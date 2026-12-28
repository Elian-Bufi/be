'use client';

/**
 * Lo que da el día con lo que hay: una frase, el abanico y las cuatro reglas contra el objetivo. Tocar una regla la pone en el
 * abanico; los tres macros juntos, con su botón.
 */
import { useMemo } from 'react';
import { conVariables } from '../../piezas/variables';
import { MACROS, NUTRIENTES, nutrientesDe, TONO, UNIDAD_DEL_NUTRIENTE, type Nutriente, type QueSeMira } from '../../plantillas/comidas/lectura';
import { Abanico } from './abanico';
import { laElegida, type Elegidas } from './elegidas';
import { seEmpareja } from './emparejar';
import { deCuantoACuanto, elDiaDicho, elTotal, enSuRegla, fibraDelDia, loQueDa, type DiaDeLaMesa, type EnLaRegla, type LoQueDa } from './lectura';

/** `null`: de ese no se escribió un objetivo. */
export type ObjetivoPorDia = Readonly<Record<Nutriente, number | null>>;

const NOMBRE = { energyKcal: 'Calorías', ...Object.fromEntries(MACROS.map((m) => [m.nutriente, m.nombre])) } as Readonly<Record<Nutriente, string>>;
const COMO_SE_MIRA = { energyKcal: 'kcal', ...Object.fromEntries(MACROS.map((m) => [m.nutriente, m.clave])) } as Readonly<Record<Nutriente, QueSeMira>>;

export function ElDia({ dia, i, elegidas, objetivo, mira, alMirar, alEmparejar }: { dia: DiaDeLaMesa; /** Qué día es. */ i: number; elegidas: Elegidas; objetivo: ObjetivoPorDia | null; mira: QueSeMira; alMirar: (q: QueSeMira) => void; alEmparejar: () => void }) {
  const da = useMemo(() => NUTRIENTES.map((n) => loQueDa(dia, i, elegidas, n)), [dia, i, elegidas]);
  const seMiran = da.filter((d) => nutrientesDe(mira).includes(d.nutriente));
  const dicho = elDiaDicho(dia, mira, da, dia.comidas.some((_, j) => laElegida(elegidas, { i, j }) > 0));
  const reglas = enSuRegla(da, objetivo);
  const fibra = fibraDelDia(dia);
  const algo = seMiran.some((d) => d.algo);
  return (
    <section className="be-mesacom-dia" aria-label="Lo que da el día">
      <div className="be-mesacom-dia__dicho">
        <p>
          {dicho.antes}
          {dicho.cuanto ? (
            <>
              {' '}
              <strong>{dicho.cuanto}</strong>
              {dicho.despues}
            </>
          ) : null}
          {dicho.falta ? <span className="be-mesacom-dia__falta"> {dicho.falta}</span> : null}
        </p>
        {seEmpareja(dia) ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alEmparejar}>
            Emparejar las opciones
          </button>
        ) : null}
        {algo ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alMirar(mira === 'macros' ? 'kcal' : 'macros')}>
            {mira === 'macros' ? 'Ver las calorías' : 'Ver los tres macros'}
          </button>
        ) : null}
      </div>
      {algo ? <Abanico da={seMiran} objetivo={objetivo} comidas={dia.comidas} /> : <div className="be-mesacom-dia__vacio" aria-hidden="true" />}
      <div className="be-mesacom-reglas">
        <ul>
          {da.map((d, n) => (
            <Regla key={d.nutriente} da={d} regla={reglas[n]!} objetivo={objetivo?.[d.nutriente] ?? null} elegida={mira === COMO_SE_MIRA[d.nutriente]} alElegir={() => alMirar(COMO_SE_MIRA[d.nutriente])} />
          ))}
        </ul>
        {algo ? <p>{fibra ? `Fibra, de ${fibra} g` : 'Fibra: a algún alimento le falta el dato'}</p> : null}
      </div>
    </section>
  );
}

function Regla({ da, regla, objetivo, elegida, alElegir }: { da: LoQueDa; regla: EnLaRegla; objetivo: number | null; elegida: boolean; alElegir: () => void }) {
  const unidad = UNIDAD_DEL_NUTRIENTE[da.nutriente];
  const cuanto = da.algo ? `${deCuantoACuanto(elTotal(da.menos), elTotal(da.mas))} ${unidad}` : null;
  return (
    <li>
      <button type="button" className="be-mesacom-regla" aria-pressed={elegida} data-tono={TONO[da.nutriente]} onClick={alElegir}>
        <span>{NOMBRE[da.nutriente]}</span>
        <span className="be-mesacom-regla__raya" style={conVariables({ '--desde': regla.desde, '--hasta': regla.hasta, '--objetivo': regla.objetivo ?? 0 })} aria-hidden="true">
          {da.algo ? <i /> : null}
          {regla.objetivo !== null ? <b /> : null}
        </span>
        <span className="be-mesacom-regla__cuanto">
          {cuanto ?? '—'}
          {objetivo !== null ? <span className="visualmente-oculto">{`${cuanto ? '' : ' sin cargar'}, y el objetivo es ${Math.round(objetivo).toLocaleString('es-AR')} ${unidad}`}</span> : null}
        </span>
      </button>
    </li>
  );
}
