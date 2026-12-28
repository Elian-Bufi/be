'use client';

/** Lo que se ve de una receta del lado de Administración, sea una propuesta o una del Recetario: su foto, lo que aporta, lo que lleva y cómo se hace. */
import { COPY_RECETAS, ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN, type PropuestaParaRevisar } from '@be/domain';
import type { ReactNode } from 'react';
import { algoCambio } from '../../datos/administracion';
import { Parte } from '../../piezas/parte';
import { comoSePesa, enCantidad, enPorciones, loQueAporta } from '../../recetas/lectura';
import { FotoOPlato } from '../../recetas/plato';
import { LoQueFaltaContar, PorPorcion } from '../../recetas/por-porcion';

export type LoQueSeMira = Pick<PropuestaParaRevisar['recipe'], 'name' | 'description' | 'servings' | 'ingredients' | 'steps' | 'calculation' | 'image'>;

/** La foto viene con sus rutas firmadas: no hay una sesión de profesional con que pedirla. */
const nadaQuePerder = (): boolean => false;

export function SuFoto({ receta: r, enSuFicha = false }: { receta: Pick<LoQueSeMira, 'name' | 'calculation' | 'image'>; enSuFicha?: boolean }) {
  return <FotoOPlato receta={{ porcion: loQueAporta(r.calculation.perServing), receta: r }} token="" sesionPerdida={nadaQuePerder} releer={algoCambio} variante={enSuFicha ? 'large' : 'thumbnail'} dice={enSuFicha ? `Foto de ${r.name}` : null} />;
}

/** «4 porciones · 380 kcal cada una», para una lista. */
export function enUnRenglon(r: Pick<LoQueSeMira, 'servings' | 'calculation'>): string {
  const { kcal } = loQueAporta(r.calculation.perServing);
  return `${enPorciones(r.servings)} · ${kcal === null ? 'sin calorías calculadas' : `${Math.round(kcal)} kcal por porción`}`;
}

export function UnaReceta({ receta: r, acciones = null, lado }: { receta: LoQueSeMira; /** Lo que se le puede hacer a la foto. */ acciones?: ReactNode; /** Debajo de la foto: de dónde salió, su historia. */ lado: ReactNode }) {
  return (
    <div className="be-una-receta">
      <div className="be-una-receta__lado">
        <figure className="be-una-receta__foto">
          <SuFoto receta={r} enSuFicha />
          <figcaption className="be-nota">{r.image ? `${ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[r.image.provenance]}${r.image.authorship ? ` · ${r.image.authorship}` : ''}.` : 'No tiene foto. El aro reparte las calorías de una porción entre proteínas, carbohidratos y grasas.'}</figcaption>
        </figure>
        {acciones ? <div className="be-una-receta__acciones">{acciones}</div> : null}
        {r.description ? <p className="be-una-receta__que-es">{r.description}</p> : null}
        {lado}
      </div>
      <div className="be-una-receta__resto">
        <PorPorcion porcion={loQueAporta(r.calculation.perServing)} />
        <LoQueFaltaContar calculo={r.calculation} ingredientes={r.ingredients} />
        <Parte titulo={COPY_RECETAS.ingredientes} bajada={`Para toda la receta, que rinde ${enPorciones(r.servings)}.`}>
          <ul className="be-ingredientes">
            {r.ingredients.map((i) => (
              <li key={i.order}>
                <span>
                  {i.name}
                  {comoSePesa(i) ? <small> {comoSePesa(i)}</small> : null}
                </span>
                <b>{enCantidad(i.quantity.value, i.quantity.unit)}</b>
              </li>
            ))}
          </ul>
        </Parte>
        <Parte titulo="Cómo se prepara">
          {r.steps.length > 0 ? (
            <ol className="be-pasos">
              {r.steps.map((paso, i) => (
                <li key={i}>{paso}</li>
              ))}
            </ol>
          ) : (
            <p className="be-nota">No dice cómo se prepara.</p>
          )}
        </Parte>
      </div>
    </div>
  );
}
