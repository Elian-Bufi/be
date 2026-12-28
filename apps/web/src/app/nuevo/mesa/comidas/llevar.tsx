'use client';

/** Llevar una opción a otra comida, de este día o de otro: moverla o dejar una copia. Es lo mismo que arrastrarla, sin arrastrar. */
import { useState } from 'react';
import { opcionesQueSiguen } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { enOpciones } from '../../plantillas/comidas/lectura';
import { nombreDeLaComida, nombreDelDia, noEntraOtraOpcion, type Estructura, type LugarDeLaComida, type LugarDeLaOpcion } from './estructura';

const COMO = [
  { valor: 'mover', texto: 'Moverla' },
  { valor: 'copiar', texto: 'Dejar una copia' },
] as const;
export type ComoSeLleva = (typeof COMO)[number]['valor'];

export function VentanaDeLlevar({ estructura, desde, nombre, alLlevar, alCerrar }: { estructura: Estructura; desde: LugarDeLaOpcion; nombre: string; alLlevar: (hacia: LugarDeLaComida, como: ComoSeLleva) => void; alCerrar: () => void }) {
  const [como, setComo] = useState<ComoSeLleva>('mover');
  return (
    <Ventana titulo={`Llevar «${nombre}»`} ancho="media" alCerrar={alCerrar} pie={<Cancelar />}>
      <div className="be-mesacom-llevar">
        <Segmento etiqueta="Cómo" valor={como} opciones={COMO} alElegir={setComo} />
        {estructura.map((d, i) => (
          <section key={d.dayTypeId ?? i} aria-label={nombreDelDia(d, i)}>
            {estructura.length > 1 ? <h3>{nombreDelDia(d, i)}</h3> : null}
            <ul>
              {d.meals.map((m, j) => {
                const cuantas = opcionesQueSiguen(m.options);
                const porQue = i === desde.i && j === desde.j ? 'Está acá' : noEntraOtraOpcion(m);
                return (
                  <li key={m.mealId ?? j}>
                    <button
                      type="button"
                      disabled={porQue !== null}
                      onClick={() => {
                        alCerrar();
                        alLlevar({ i, j }, como);
                      }}
                    >
                      {nombreDeLaComida(m, j)}
                      <small>{porQue ?? (cuantas === 0 ? 'Sin opciones' : enOpciones(cuantas))}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Ventana>
  );
}
