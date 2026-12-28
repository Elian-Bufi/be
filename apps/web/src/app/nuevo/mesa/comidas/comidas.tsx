'use client';

/**
 * Las comidas del día, una columna cada una, con sus opciones. En cada una: de cuánto a cuánto da, un punto por opción en la misma
 * escala para todas las comidas (se ve cuál pesa más en el día) y sus tarjetas. Arrastrando se ordenan y se llevan a otra comida.
 */
import { Icono } from '../../../../components/icono';
import { opcionesQueSiguen } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import type { FotoDelPlato } from '../../piezas/foto';
import { conVariables } from '../../piezas/variables';
import { nutrientesDe, rangoCortito, TONO, UNIDAD_DEL_NUTRIENTE, type QueSeMira } from '../../plantillas/comidas/lectura';
import { useArrastrar, type Arrastre } from './arrastrar';
import { laElegida, type Elegidas } from './elegidas';
import { noEntraOtraComida, noEntraOtraOpcion, yaEsElPrimero, yaEsElUltimo, type Estructura, type LugarDeLaComida, type LugarDeLaOpcion } from './estructura';
import type { ComidaDeLaMesa, DiaDeLaMesa, OpcionDeLaMesa } from './lectura';
import { MenuDeLaMesa } from './menu';
import type { Cuidado } from './cuidado';
import { Opcion, type QueAbre } from './opcion';
import type { Acciones } from './usar-acciones';

export interface LoDeLasComidas {
  readonly estructura: Estructura;
  readonly elegidas: Elegidas;
  readonly mira: QueSeMira;
  readonly acciones: Acciones;
  readonly alElegir: (l: LugarDeLaOpcion) => void;
  readonly fotoDe: (o: OpcionDeLaMesa) => FotoDelPlato | null;
  readonly loQueLleva: (o: OpcionDeLaMesa) => Cuidado | null;
  /** Lo que la persona contestó de una comida, por su nombre. */
  readonly dijoDe: (comida: string) => string | null;
  readonly abrir: QueAbre & {
    readonly nombrarComida: (l: LugarDeLaComida) => void;
    readonly sumarComida: () => void;
    readonly sumarOpcion: (l: LugarDeLaComida) => void;
    /** Lo de adentro de una opción. */
    readonly susAlimentos: (l: LugarDeLaOpcion) => void;
    /** Guardarla entre tus comidas habituales. */
    readonly aHabitual: (l: LugarDeLaComida) => void;
  };
}

export function LasComidas({ dia, i, ...lo }: { dia: DiaDeLaMesa; i: number } & LoDeLasComidas) {
  const { arrastre, sigue, alApretar } = useArrastrar({ alSoltar: ({ desde, hacia, copia }) => lo.acciones.llevarLaOpcion(desde, hacia, copia) });
  const [n] = nutrientesDe(lo.mira === 'macros' ? 'kcal' : lo.mira);
  const mayor = Math.max(1, ...dia.comidas.flatMap((c) => c.opciones.map((o) => Number(o.total[n!].exacto ?? 0))));
  const quien = arrastre ? dia.comidas[arrastre.desde.j]?.opciones[arrastre.desde.k] : null;
  const noEntra = noEntraOtraComida(lo.estructura[i]);
  return (
    <div className="be-mesacom-comidas">
      {dia.comidas.map((c, j) => (
        <Comida key={lo.estructura[i]!.meals[j]!.mealId ?? j} comida={c} lugar={{ i, j }} mayor={mayor} arrastre={arrastre} alApretar={alApretar} {...lo} />
      ))}
      <button type="button" className="be-mesacom-comidas__sumar" disabled={noEntra !== null} onClick={lo.abrir.sumarComida}>
        <Icono nombre="mas" />
        Sumar una comida
        {noEntra ? <small>{noEntra}</small> : null}
      </button>
      {arrastre && quien ? (
        <div ref={sigue} className="be-mesacom-arrastre" aria-hidden="true">
          <Icono nombre={arrastre.copia ? 'duplicar' : 'opciones'} tamano={18} />
          <strong>{quien.nombre}</strong>
          <small>{arrastre.copia ? 'Dejar una copia' : 'Con Ctrl, una copia'}</small>
        </div>
      ) : null}
    </div>
  );
}

/** Si soltarla ahí cambia algo: en su propio lugar, no. */
const cambiaAlgo = ({ desde, hacia, copia }: Arrastre): boolean => copia || !hacia || hacia.i !== desde.i || hacia.j !== desde.j || (hacia.k !== desde.k && hacia.k !== desde.k + 1);

function Comida({
  comida,
  lugar,
  mayor,
  arrastre,
  alApretar,
  estructura,
  elegidas,
  mira,
  acciones,
  alElegir,
  fotoDe,
  loQueLleva,
  dijoDe,
  abrir,
}: { comida: ComidaDeLaMesa; lugar: LugarDeLaComida; mayor: number; arrastre: Arrastre | null; alApretar: ReturnType<typeof useArrastrar>['alApretar'] } & LoDeLasComidas) {
  const { i, j } = lugar;
  const m = estructura[i]!.meals[j]!;
  const [n] = nutrientesDe(mira === 'macros' ? 'kcal' : mira);
  const da = rangoCortito(comida.rango[n!]);
  const elegida = Math.min(laElegida(elegidas, lugar), Math.max(0, comida.opciones.length - 1));
  const encima = arrastre?.hacia && arrastre.hacia.i === i && arrastre.hacia.j === j && cambiaAlgo(arrastre) ? arrastre.hacia.k : null;
  const llena = noEntraOtraOpcion(m);
  const cuantas = estructura[i]!.meals.length;
  const ultima = comida.opciones.length - 1;
  const dijo = dijoDe(comida.nombre);
  return (
    <section className="be-mesacom-comida" data-comida={`${i}-${j}`} data-encima={encima !== null ? '' : undefined} aria-label={comida.nombre}>
      <header>
        <h2 tabIndex={-1}>{comida.nombre}</h2>
        <p>{da ? `${da} ${UNIDAD_DEL_NUTRIENTE[n!]}` : null}</p>
        <MenuDeLaMesa
          titulo={comida.nombre}
          de={`Qué hacer con ${comida.nombre}`}
          grupos={[
            [{ texto: 'Cambiar el nombre…', icono: 'texto', alElegir: () => abrir.nombrarComida(lugar) }],
            [
              { texto: 'Duplicar la comida', icono: 'duplicar', noSePuede: noEntraOtraComida(estructura[i]), alElegir: () => acciones.duplicarLaComida(lugar) },
              { texto: 'Moverla antes', icono: 'izquierda', noSePuede: j === 0 ? yaEsElPrimero : null, alElegir: () => acciones.moverLaComida(lugar, j - 1) },
              { texto: 'Moverla después', icono: 'derecha', noSePuede: j === cuantas - 1 ? yaEsElUltimo : null, alElegir: () => acciones.moverLaComida(lugar, j + 1) },
            ],
            [{ texto: 'Guardarla como habitual…', icono: 'habitual', noSePuede: m.options.some((o) => o.items.length > 0 || o.recipeVersionId) ? null : 'Todavía no tiene platos', alElegir: () => abrir.aHabitual(lugar) }],
            [{ texto: 'Quitar la comida', icono: 'cerrar', alElegir: () => acciones.quitarLaComida(lugar) }],
          ]}
        />
      </header>
      {dijo ? <p className="be-mesacom-comida__dijo">{dijo}</p> : null}
      <div className="be-mesacom-comida__escala" data-tono={TONO[n!]} aria-hidden="true">
        {comida.opciones.map((o, k) => (o.total[n!].exacto === null ? null : <i key={o.clave} data-elegida={k === elegida ? '' : undefined} style={conVariables({ '--lugar': Number(o.total[n!].exacto) / mayor })} />))}
      </div>
      {/* La opción con la que nace una comida todavía no es una opción: es el lugar de la primera. */}
      {opcionesQueSiguen(m.options) === 0 ? (
        <p className="be-mesacom-comida__vacia">Todavía sin opciones.</p>
      ) : (
        <ul>
          {comida.opciones.map((o, k) => (
            <Opcion
              key={m.options[k]!.optionId ?? `nueva-${k}`}
              opcion={o}
              lugar={{ i, j, k }}
              estructura={estructura}
              elegida={k === elegida}
              foto={fotoDe(o)}
              lleva={loQueLleva(o)}
              seLleva={arrastre !== null && arrastre.desde.i === i && arrastre.desde.j === j && arrastre.desde.k === k}
              suelta={encima === k ? 'antes' : k === ultima && encima !== null && encima > k ? 'despues' : undefined}
              alElegir={() => alElegir({ i, j, k })}
              alApretar={(e) => alApretar({ i, j, k }, e)}
              acciones={acciones}
              abrir={abrir}
              susAlimentos={() => abrir.susAlimentos({ i, j, k })}
            />
          ))}
        </ul>
      )}
      <button type="button" className="be-mesacom-comida__sumar" disabled={llena !== null} onClick={() => abrir.sumarOpcion(lugar)}>
        <Icono nombre="mas" tamano={18} />
        Sumar una opción
        {llena ? <small>{llena}</small> : null}
      </button>
    </section>
  );
}
