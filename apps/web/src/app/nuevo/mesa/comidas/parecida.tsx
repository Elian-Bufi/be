'use client';

/**
 * Cambiar una opción por otra que se le parece en calorías y macronutrientes. BE las busca entre las recetas y los platos de las demás
 * comidas, y dice en qué cambia cada una; la elige el profesional. Lo que lleva algo que la persona no puede o no come no se propone.
 */
import { numero } from '@be/domain';
import { useMemo } from 'react';
import { useLosAlimentos } from '../../datos/comidas';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { ConLetras } from '../../plantillas/comidas/instrumentos';
import { juntar } from '../../recetas/lectura';
import { deUnaReceta, enQueCambia, esDeOtroMomento, losCercanos, losParecidos, type Candidato, type Trae } from './candidatos';
import { leGustaLoQueLleva } from './lo-que-dijo';
import type { DondeSeElige } from './sumar';
import { LoQueFaltaSaber, TarjetaDelPlato, TarjetasQueVienen } from './tarjeta';

export function VentanaDeUnaParecida({
  token,
  sesionPerdida,
  recetas,
  otras,
  fotoDe,
  suyo,
  yaEsta,
  comida,
  nombre,
  trae,
  alElegir,
  alCerrar,
}: DondeSeElige & {
  comida: string;
  /** La que se cambia. */
  nombre: string;
  trae: Trae;
  alElegir: (c: Candidato) => void;
  alCerrar: () => void;
}) {
  const { cuidar } = suyo;
  const lasQueHay = useMemo(() => juntar(recetas.deBe, recetas.tuyas).filter((r) => !esDeOtroMomento(r.receta.mealTypes, comida)), [recetas.deBe, recetas.tuyas, comida]);
  // Solo de las que se acercan hace falta saber de qué grupo es cada ingrediente.
  const cerca = useMemo(() => {
    const cuales = new Set(losCercanos(trae, lasQueHay.map((r) => deUnaReceta(r, () => null))).map((c) => c.clave));
    return lasQueHay.filter((r) => cuales.has(`receta-${r.receta.recipeVersionId}`));
  }, [lasQueHay, trae]);
  const ids = useMemo(() => (cuidar.afuera.length > 0 ? [...new Set(cerca.flatMap((r) => r.receta.ingredients.map((x) => x.catalogItemId)))].sort() : []), [cuidar.afuera, cerca]);
  const alimentos = useLosAlimentos(token, ids, sesionPerdida);
  const { parecidos, noVan, sinSaber } = useMemo(
    () =>
      losParecidos(
        trae,
        [...otras, ...cerca.map((r) => deUnaReceta(r, (id) => alimentos.delCatalogo(id)?.foodGroup ?? null))].filter((c) => !yaEsta(c.opcion)),
        cuidar,
      ),
    [trae, otras, cerca, alimentos, yaEsta, cuidar],
  );
  // Sin saber qué no come, o qué lleva cada una, no se propone ninguna.
  const sinRevisar = suyo.lectura.tipo !== 'lista' || alimentos.estado !== 'lista';
  return (
    <Ventana titulo={`En lugar de «${nombre}»`} bajada={`${comida}. Los platos que más se le parecen, del más cercano al más lejano.`} ancho="grande" alCerrar={alCerrar} pie={<Cancelar />}>
      <div className="be-mesacom-sumar">
        <p className="be-mesacom-ahora">
          <span>Ahora</span>
          <b>{numero(Math.round(trae.energyKcal ?? 0), 0)} kcal</b>
          <ConLetras de={(n) => (trae[n] === null ? null : String(trae[n]))} />
        </p>
        <LoQueFaltaSaber suyo={suyo} />
        {recetas.falta ? <Falla texto={textoDelPorQue(recetas.falta, 'todas las recetas')} reintentar={recetas.releer} /> : null}
        {suyo.lectura.tipo === 'falla' ? null : alimentos.estado === 'falla' && alimentos.motivo ? (
          <Falla texto={textoDelPorQue(alimentos.motivo, 'qué lleva cada receta')} reintentar={alimentos.releer} />
        ) : recetas.leyendo || sinRevisar ? (
          <TarjetasQueVienen />
        ) : parecidos.length > 0 ? (
          <ul className="be-mesacom-recetas">
            {parecidos.map(({ candidato: c, cambia }) => (
              <TarjetaDelPlato
                key={c.clave}
                plato={c}
                foto={c.recipeId ? fotoDe(c.recipeId) : null}
                ojo={null}
                gusta={leGustaLoQueLleva(c.lleva, suyo.dijo)}
                cambia={enQueCambia(cambia)}
                alElegir={() => {
                  alCerrar();
                  alElegir(c);
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="be-vacio">No hay ninguno que se le parezca entre las recetas y los platos de este plan.</p>
        )}
        {!recetas.leyendo && !sinRevisar && noVan > 0 ? <p className="be-nota">{noVan === 1 ? 'Uno que se parecía no está acá: lleva' : `${numero(noVan)} que se parecían no están acá: llevan`} algo que no puede o no come.</p> : null}
        {!recetas.leyendo && !sinRevisar && sinSaber > 0 ? <p className="be-nota">{sinSaber === 1 ? 'De otro que se parecía' : `De otros ${numero(sinSaber)} que se parecían`} no se sabe todo lo que lleva{sinSaber === 1 ? '' : 'n'}: buscalo{sinSaber === 1 ? '' : 's'} con «Sumar una opción».</p> : null}
      </div>
    </Ventana>
  );
}
