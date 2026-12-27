'use client';

/**
 * Sumar una opción a una comida: una receta (del Recetario de BE o tuya), que entra con sus alimentos para una porción, o un plato que
 * se arma acá. Primero se ofrecen las recetas que son para esa comida.
 */
import { numero, type RecetaDeLaLista } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { useLosAlimentos } from '../../datos/comidas';
import { textoDelPorQue, type PorQueNo, type SesionPerdida } from '../../datos/usar-estante';
import { Buscar } from '../../piezas/buscar';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { FotoDeLaReceta, type FotoDelPlato } from '../../piezas/foto';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { ConLetras } from '../../plantillas/comidas/instrumentos';
import { comidasDe, encontrar, juntar, nombreDeLaComida as nombreDelTipo } from '../../recetas/lectura';
import { queCuidar, type LoQueSeCuida } from './cuidado';
import { LARGOS } from './estructura';

const DE_A = 12;
const COMO = [
  { valor: 'receta', texto: 'Una receta' },
  { valor: 'armarla', texto: 'Armarla con alimentos' },
] as const;

export interface LasRecetasQueHay {
  readonly deBe: readonly RecetaDeLaLista[];
  readonly tuyas: readonly RecetaDeLaLista[];
  readonly leyendo: boolean;
  /** Por qué falta alguna de las dos listas. */
  readonly falta: PorQueNo | null;
  readonly releer: () => void;
}

export function VentanaDeSumarOpcion({
  token,
  sesionPerdida,
  comida,
  yaEstan,
  recetas,
  fotoDe,
  cuidar,
  alSumarReceta,
  alArmar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  comida: string;
  /** Las versiones de receta que esa comida ya ofrece. */
  yaEstan: ReadonlySet<string>;
  recetas: LasRecetasQueHay;
  fotoDe: (recipeId: string) => FotoDelPlato | null;
  /** Lo que la persona no puede o no come. */
  cuidar: LoQueSeCuida;
  alSumarReceta: (r: RecetaDeLaLista) => void;
  /** Con ese nombre, y a cargarle los alimentos. */
  alArmar: (nombre: string) => void;
  alCerrar: () => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [como, setComo] = useState<(typeof COMO)[number]['valor']>('receta');
  const [texto, setTexto] = useState('');
  const [hasta, setHasta] = useState(DE_A);
  const [nombre, setNombre] = useState('');
  const [falta, setFalta] = useState(false);
  const todas = useMemo(() => juntar(recetas.deBe, recetas.tuyas), [recetas.deBe, recetas.tuyas]);
  const lista = useMemo(() => {
    const { encontrados } = encontrar(todas, texto);
    const esDeEsta = (r: (typeof todas)[number]): boolean => comidasDe(r).some((c) => nombreDelTipo(c).toLowerCase().split(' ').includes(comida.trim().toLowerCase()));
    return texto.trim() === '' ? [...encontrados.filter(esDeEsta), ...encontrados.filter((r) => !esDeEsta(r))] : encontrados;
  }, [todas, texto, comida]);
  const siguen = lista.length - hasta;
  // De qué grupo es cada ingrediente de las que se ven: sin eso, su estilo no marca una receta que lleva carne.
  const ingredientes = useMemo(() => (cuidar.afuera.length > 0 ? [...new Set(lista.slice(0, hasta).flatMap((r) => r.receta.ingredients.map((x) => x.catalogItemId)))].sort() : []), [cuidar.afuera, lista, hasta]);
  const { delCatalogo } = useLosAlimentos(token, ingredientes, sesionPerdida);
  const armar = () => {
    if (nombre.trim() === '') return setFalta(true);
    alCerrar();
    alArmar(nombre);
  };

  return (
    <Ventana
      titulo={`Otra opción para ${comida.toLowerCase()}`}
      bajada="Con más de una, elige cuál comer cada día."
      ancho="grande"
      enfocar={campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {como === 'armarla' ? (
            <button type="button" className="be-boton" onClick={armar}>
              Seguir con los alimentos
            </button>
          ) : null}
        </>
      }
    >
      <div className="be-mesacom-sumar">
        <Segmento etiqueta="De dónde sale" valor={como} opciones={COMO} alElegir={setComo} />
        {como === 'armarla' ? (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              armar();
            }}
          >
            <Campo etiqueta="Cómo se llama" ayuda="Por ejemplo, «Pollo con ensalada»." valor={nombre} maximo={LARGOS.opcion} error={falta && nombre.trim() === '' ? 'Falta el nombre.' : null} alCambiar={setNombre} />
          </form>
        ) : (
          <>
            <Buscar
              etiqueta="Buscar una receta"
              ayuda="Buscar por nombre o por lo que lleva"
              texto={texto}
              referencia={campo}
              alEscribir={(t) => {
                setTexto(t);
                setHasta(DE_A);
              }}
            />
            {recetas.falta ? <Falla texto={textoDelPorQue(recetas.falta, 'todas las recetas')} reintentar={recetas.releer} /> : null}
            {lista.length > 0 ? (
              <ul className="be-mesacom-recetas">
                {lista.slice(0, hasta).map((r) => {
                  const foto = fotoDe(r.recipeId);
                  const ya = yaEstan.has(r.receta.recipeVersionId);
                  const plato = (
                    <span className="be-foto" aria-hidden="true" data-falta="">
                      <Icono nombre="receta" tamano={24} />
                    </span>
                  );
                  const { energyKcal } = r.receta.calculation.perServing;
                  const ojo = queCuidar(r.receta.ingredients.map((x) => ({ name: x.name, group: delCatalogo(x.catalogItemId)?.foodGroup ?? null })), cuidar);
                  return (
                    <li key={r.recipeId}>
                      <button
                        type="button"
                        disabled={ya}
                        onClick={() => {
                          alCerrar();
                          alSumarReceta(r.receta);
                        }}
                      >
                        {foto ? <FotoDeLaReceta foto={foto} siFalta={plato} /> : plato}
                        <span>
                          <strong>{r.name}</strong>
                          <span className="be-mesacom-recetas__trae">
                            <b>{energyKcal.value === null ? 'calorías sin dato' : `${numero(Math.round(Number(energyKcal.value)), 0)} kcal`}</b>
                            <ConLetras de={(n) => r.receta.calculation.perServing[n].value} />
                          </span>
                          {ya ? <small>Ya está en esta comida</small> : r.de === 'TUYA' ? <small>Tuya</small> : null}
                          {ojo ? (
                            <span className="be-mesacom-cuidado" data-serio={ojo.serio ? '' : undefined}>
                              <Icono nombre={ojo.serio ? 'aviso' : 'info'} tamano={15} />
                              {ojo.texto}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : recetas.leyendo ? (
              <ul className="be-mesacom-recetas" aria-hidden="true">
                {[0, 1, 2, 3].map((n) => (
                  <li key={n} className="be-espera" />
                ))}
              </ul>
            ) : texto.trim() !== '' ? (
              <p className="be-nota">No hay ninguna con «{texto.trim()}». La podés armar con alimentos.</p>
            ) : null}
            {siguen > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setHasta(hasta + DE_A)}>
                Ver {numero(siguen)} más
              </button>
            ) : null}
          </>
        )}
      </div>
    </Ventana>
  );
}
