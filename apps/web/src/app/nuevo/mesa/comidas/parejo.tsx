'use client';

/**
 * Emparejar las opciones del día: qué parte de cada plato quedaría, y cómo queda el día al lado de cómo estaba. Nada cambia hasta
 * aplicarlo. El plato que se destilda queda como está.
 */
import { numero } from '@be/domain';
import { useMemo, useState } from 'react';
import type { FotoDelPlato } from '../../piezas/foto';
import { Casilla } from '../../piezas/campo';
import { Segmento } from '../../piezas/segmento';
import { conVariables } from '../../piezas/variables';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { DibujoDelPlato } from '../../plantillas/comidas/instrumentos';
import { enEnteros, MACROS, NUTRIENTES, TONO, UNIDAD_DEL_NUTRIENTE } from '../../plantillas/comidas/lectura';
import type { ObjetivoPorDia } from './el-dia';
import { cuantoCambio, elDiaParejo, enLaMismaRegla, lasPartes, seReparteElObjetivo, type HaciaDonde, type UnPlatoParejo } from './emparejar';
import type { Dia, Opcion } from './estructura';
import { deCuantoACuanto, elTotal, loQueDa, type DiaDeLaMesa, type OpcionDeLaMesa } from './lectura';

const HACIA = [
  { valor: 'objetivo', texto: 'El objetivo del día' },
  { valor: 'promedio', texto: 'El promedio de cada comida' },
] as const;
const kcalDe = (o: OpcionDeLaMesa): string => `${enEnteros(o.total.energyKcal.exacto) ?? '—'}\u00a0kcal`;

export function VentanaDeEmparejar({
  d,
  dia,
  objetivo,
  leer,
  itemsDe,
  fotoDe,
  alAplicar,
  alCerrar,
}: {
  /** El día como se abrió, y leído. */
  d: Dia;
  dia: DiaDeLaMesa;
  objetivo: ObjetivoPorDia | null;
  leer: (d: Dia) => DiaDeLaMesa;
  itemsDe: (o: Opcion) => Opcion['items'] | null;
  fotoDe: (o: OpcionDeLaMesa) => FotoDelPlato | null;
  alAplicar: (partes: readonly UnPlatoParejo[]) => void;
  alCerrar: () => void;
}) {
  const kcal = objetivo?.energyKcal ?? null;
  const conObjetivo = seReparteElObjetivo(dia, kcal);
  const [elegido, setHacia] = useState<HaciaDonde>('objetivo');
  const hacia = conObjetivo ? elegido : 'promedio';
  const [quietos, setQuietos] = useState<ReadonlySet<string>>(new Set());
  const { partes, queda, da, reglas } = useMemo(() => {
    const cuales = lasPartes(dia, hacia, kcal, quietos);
    const leido = leer(elDiaParejo(d, cuales, itemsDe));
    const [ahora, antes] = [NUTRIENTES.map((n) => loQueDa(leido, 0, {}, n)), NUTRIENTES.map((n) => loQueDa(dia, 0, {}, n))];
    return { partes: cuales, queda: leido, da: { ahora, antes }, reglas: enLaMismaRegla(ahora, antes, objetivo) };
  }, [d, dia, hacia, kcal, quietos, itemsDe, leer, objetivo]);
  const cambio = (j: number, k: number): string | null => cuantoCambio(dia.comidas[j]!.opciones[k]!.total.energyKcal.exacto, queda.comidas[j]!.opciones[k]!.total.energyKcal.exacto);
  const cambia = partes.some((p) => cambio(p.j, p.k) !== null);
  const afuera = dia.comidas.reduce((s, c) => s + c.opciones.length, 0) - partes.length;
  const deReceta = partes.some((p) => cambio(p.j, p.k) !== null && dia.comidas[p.j]!.opciones[p.k]!.receta !== null);
  const proteinas = da.ahora.find((x) => x.nutriente === 'proteinG')!;
  const lasQuePide = objetivo?.proteinG ?? null;
  const tildar = (clave: string, si: boolean) => {
    const otros = new Set(quietos);
    if (si) otros.delete(clave);
    else otros.add(clave);
    setQuietos(otros);
  };
  return (
    <Ventana
      titulo="Emparejar las opciones"
      bajada="Achica o agranda cada plato, de a cuartos, para que dé parecido elija lo que elija."
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button
            type="button"
            className="be-boton"
            disabled={!cambia}
            onClick={() => {
              alCerrar();
              alAplicar(partes);
            }}
          >
            Aplicar
          </button>
        </>
      }
    >
      <div className="be-mesacom-parejo">
        <section aria-label="Los platos">
          {conObjetivo ? <Segmento etiqueta="Hacia dónde" valor={hacia} opciones={HACIA} alElegir={setHacia} /> : <p className="be-nota">{kcal === null ? 'Hacia el promedio de cada comida: todavía no tiene un objetivo de calorías.' : 'Hacia el promedio de cada comida: a alguna le falta un dato, y el objetivo no se puede repartir.'}</p>}
          <ul>
            {partes.map(({ j, k }) => {
              const [antes, ahora] = [dia.comidas[j]!.opciones[k]!, queda.comidas[j]!.opciones[k]!];
              const [clave, cuanto] = [`${j}-${k}`, cambio(j, k)];
              return (
                <li key={clave}>
                  <DibujoDelPlato opcion={antes} foto={fotoDe(antes)} />
                  <Casilla
                    marcada={!quietos.has(clave)}
                    alCambiar={(si) => tildar(clave, si)}
                    detalle={
                      cuanto === null ? (
                        `${dia.comidas[j]!.nombre}: queda igual, ${kcalDe(antes)}`
                      ) : (
                        <>
                          {dia.comidas[j]!.nombre}: <b>{cuanto}</b>, de {kcalDe(antes)} a <b>{kcalDe(ahora)}</b>
                        </>
                      )
                    }
                  >
                    {antes.nombre}
                  </Casilla>
                </li>
              );
            })}
          </ul>
          {afuera > 0 ? <p className="be-nota">{afuera === 1 ? 'Una opción queda como está: le falta un dato para contarla.' : `${numero(afuera)} opciones quedan como están: les falta un dato para contarlas.`}</p> : null}
        </section>
        <section aria-label="Cómo queda el día">
          <h3>Cómo queda el día</h3>
          <ul className="be-mesacom-parejo__queda">
            {da.ahora.map((x, n) => {
              const [unidad, r, antes] = [UNIDAD_DEL_NUTRIENTE[x.nutriente], reglas[n]!, da.antes[n]!];
              return (
                <li key={x.nutriente} data-tono={TONO[x.nutriente]}>
                  <span>{MACROS.find((m) => m.nutriente === x.nutriente)?.nombre ?? 'Calorías'}</span>
                  <b>{x.algo ? `${deCuantoACuanto(elTotal(x.menos), elTotal(x.mas))} ${unidad}` : '—'}</b>
                  <span className="be-mesacom-parejo__raya" aria-hidden="true" style={conVariables({ '--desde': r.ahora.desde, '--hasta': r.ahora.hasta, '--desde-antes': r.antes.desde, '--hasta-antes': r.antes.hasta, '--objetivo': r.ahora.objetivo ?? 0 })}>
                    {antes.algo ? <s /> : null}
                    {x.algo ? <i /> : null}
                    {r.ahora.objetivo !== null ? <u /> : null}
                  </span>
                  <small>
                    {antes.algo ? `Antes, ${deCuantoACuanto(elTotal(antes.menos), elTotal(antes.mas))}` : null}
                    {objetivo?.[x.nutriente] != null ? `${antes.algo ? '. ' : ''}Objetivo, ${enEnteros(String(objetivo[x.nutriente]))}` : null}
                  </small>
                </li>
              );
            })}
          </ul>
          {proteinas.entero && lasQuePide !== null && elTotal(proteinas.mas) < lasQuePide ? (
            <p className="be-nota">
              Con estas porciones, las proteínas llegan como mucho a {enEnteros(String(elTotal(proteinas.mas)))} g, y el objetivo es {enEnteros(String(lasQuePide))}. Fijate si agrandar o cambiar algún plato.
            </p>
          ) : null}
          {deReceta ? <p className="be-nota">Las recetas quedan como están: cambia solo la porción de esta persona.</p> : null}
        </section>
      </div>
    </Ventana>
  );
}
