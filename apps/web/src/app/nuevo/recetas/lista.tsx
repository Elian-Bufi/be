'use client';

/**
 * Las recetas, para encontrarlas por lo que aporta una porción. A la izquierda el mapa: cada receta es un punto, con sus calorías a lo
 * ancho y las proteínas, los carbohidratos, las grasas o la fibra a lo alto. A la derecha, las que quedan con todo lo elegido.
 * - **Marcar una zona** deja las que están ahí, y lo marcado de cada cosa queda puesto al cambiar lo que se mira. Los atajos marcan
 *   una zona de un toque.
 * - **El mapa y las tarjetas son lo mismo:** pasar por una enciende la otra, y las que no entran en lo elegido quedan apenas marcadas.
 * - **Por ingrediente:** las que llevan todo lo que se pide y nada de lo que se saca.
 * - **Las que no tienen el dato de lo que se mira** no están en el mapa, porque no se sabe dónde irían: se dice cuántas son.
 * - **Se busca acá, en lo que se leyó.** Si ninguna se llama así, quedan las que lo llevan, y se dice.
 */
import { numero, SIN_TIPO_DE_COMIDA } from '@be/domain';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { APORTES, conSuUnidad, cuantosSeVen, enNumeros, MACROS, nombreCorto, NUTRIENTE, NUTRIENTES, rangoEnPalabras, redondo, type Aporte, type Nutriente } from '../alimentos/lectura';
import { CamposDeLaZona } from '../alimentos/zona';
import type { SesionPerdida } from '../datos/usar-estante';
import { Buscar } from '../piezas/buscar';
import { Desplegable, type OpcionDelDesplegable } from '../piezas/desplegable';
import { Estrella } from '../piezas/dibujos';
import { comoSeDice, type LoQueHay } from '../piezas/encontrados';
import { Mapa, type EjeDelMapa, type PuntoDelMapa, type Zona } from '../piezas/mapa';
import { Pastillas } from '../piezas/pastillas';
import { Segmento } from '../piezas/segmento';
import { SiNoHay } from '../piezas/si-no-hay';
import { useMirado } from '../piezas/usar-mirado';
import { PorIngrediente } from './ingredientes';
import {
  alternarAtajo,
  alternarComida,
  ATAJOS,
  claveDeFavorita,
  COMIDAS,
  conEsosIngredientes,
  conIngrediente,
  conRango,
  conSusValores,
  cuantasPorComida,
  DE_QUIEN,
  deSusComidas,
  ejeDe,
  encontrar,
  enRecetas,
  esDe,
  estaPuesto,
  hayFiltros,
  hrefDeRecetas,
  ingredientesDe,
  limpios,
  nombreDeLaComida,
  ordenar,
  tituloDeLaLista,
  type Filtros,
  type FiltroDeQuien,
  type Orden,
  type UnaReceta,
} from './lectura';
import { FotoOPlato } from './plato';

const DE_A = 24;
/** El lugar de un número de dos cifras, hasta que se sepa. */
const POR_VENIR = '  ';
/** Cuánto se pudo leer de una parte. */
export type Leido = 'todo' | 'parte' | 'nada';
/** Cómo se llama cada parte, si no se pudo leer y no se sabe cuántas tiene. */
const SIN_LEER: Readonly<Record<FiltroDeQuien, string>> = { todas: 'Las recetas', favoritas: 'Tus favoritas', tuyas: 'Tus recetas', be: 'Las del Recetario de BE' };

const ordenes = (ver: Aporte): readonly OpcionDelDesplegable<Orden>[] => {
  const que = NUTRIENTE[ver].nombre.toLowerCase();
  return [
    { valor: 'nombre', texto: 'Por nombre', detalle: 'Primero tus favoritas' },
    { valor: 'mas', texto: `Más ${que}` },
    { valor: 'menos', texto: `Menos ${que}` },
    { valor: 'mas-kcal', texto: 'Más calorías' },
    { valor: 'menos-kcal', texto: 'Menos calorías' },
    { valor: 'uso', texto: 'Las que más usás', detalle: 'En más planes tuyos' },
    { valor: 'recientes', texto: 'Las que cambiaron último' },
  ];
};
const enMinuscula = (nombre: string): string => nombre.charAt(0).toLowerCase() + nombre.slice(1);

export function ListaDeRecetas({
  token,
  sesionPerdida,
  todas,
  leyendo,
  leido,
  filtros,
  alFiltrar,
  favoritas,
  alMarcar,
  encendido,
  alAbrir,
  siNoHay,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  todas: readonly UnaReceta[];
  leyendo: boolean;
  /** Cuánto se pudo leer del Recetario de BE y de las tuyas. */
  leido: { readonly be: Leido; readonly tuyas: Leido };
  filtros: Filtros;
  /** Qué cambia de lo elegido. */
  alFiltrar: (cambio: (f: Filtros) => Filtros) => void;
  /** Las claves de las que tienen la estrella (`claveDeFavorita`). */
  favoritas: ReadonlySet<string>;
  alMarcar: (r: UnaReceta) => void;
  /** La que está abierta: se ve en el mapa, que queda detrás. */
  encendido: string | null;
  alAbrir: (recipeId: string) => void;
  /** Qué se dice en una parte que está vacía de por sí: sin favoritas, sin propias. */
  siNoHay: (de: FiltroDeQuien) => ReactNode;
}) {
  const { ver, rangos } = filtros;
  const [texto, setTexto] = useState('');
  const buscado = texto.trim();
  const [eligiendo, setEligiendo] = useState(false);
  const { encontrados, sonParecidos, porLoQueLlevan } = useMemo(() => encontrar(todas, buscado), [todas, buscado]);

  // De lo más ancho a lo más angosto: qué dice y de quién es, qué lleva, cuánto aporta, para qué comida.
  const dichas = useMemo(() => encontrados.filter((r) => esDe(r, filtros.de, favoritas)), [encontrados, filtros.de, favoritas]);
  const conLoQueLlevan = useMemo(() => conEsosIngredientes(dichas, filtros), [dichas, filtros]);
  const conEsosValores = useMemo(() => conSusValores(conLoQueLlevan, rangos), [conLoQueLlevan, rangos]);
  const lista = useMemo(() => ordenar(deSusComidas(conEsosValores, filtros.comidas), filtros, favoritas, buscado), [conEsosValores, filtros, favoritas, buscado]);
  const { mirado: senalado, mirar } = useMirado(useMemo(() => new Set(lista.map((r) => r.recipeId)), [lista]));
  const mirado = senalado ?? encendido;
  const porComida = useMemo(() => cuantasPorComida(conEsosValores), [conEsosValores]);
  const sinComida = useMemo(() => todas.some((r) => r.receta.mealTypes.length === 0), [todas]);
  const ingredientes = useMemo(() => ingredientesDe(todas), [todas]);
  const nombres = useMemo(() => new Map(ingredientes.map((i) => [i.catalogItemId, i.name])), [ingredientes]);
  /** Con todo lo demás que se eligió, cuántas quedarían con cada atajo. */
  const porAtajo = useMemo(() => {
    const sinLaZona = deSusComidas(conLoQueLlevan, filtros.comidas);
    return new Map(ATAJOS.map((a) => [a.clave, conSusValores(sinLaZona, a.rangos).length]));
  }, [conLoQueLlevan, filtros.comidas]);

  const queSeVe = `${hrefDeRecetas(filtros)}|${buscado}`;
  const [visto, setVisto] = useState({ que: queSeVe, cuantos: DE_A });
  const hasta = visto.que === queSeVe ? visto.cuantos : DE_A;
  const seVen = useMemo(() => lista.slice(0, cuantosSeVen(hasta, lista.length)), [lista, hasta]);
  const siguen = cuantosSeVen(hasta + DE_A, lista.length) - seVen.length;

  // En el mapa van todas: las que no cumplen con lo elegido quedan apenas marcadas. Las calorías y lo que se mira los mira el mapa.
  const puntos = useMemo(() => {
    const { kcal: _, [ver]: _otro, ...lasDemas } = rangos;
    const cumplen = new Set(conSusValores(deSusComidas(conLoQueLlevan, filtros.comidas), lasDemas).map((r) => r.recipeId));
    return todas.flatMap((r): PuntoDelMapa[] => {
      const [x, y] = [r.porcion.kcal, r.porcion[ver]];
      if (x === null || y === null) return [];
      const dice = `${conSuUnidad(x, 'kcal')} · ${conSuUnidad(y, ver)} de ${NUTRIENTE[ver].nombre.toLowerCase()}, por porción`;
      // La copia de una del Recetario cae en el mismo punto que la original: se dice cuál es.
      return [{ clave: r.recipeId, nombre: r.de === 'TUYA' ? `${r.name} (tuya)` : r.name, corto: nombreCorto(r.name), dice, x, y, destacado: favoritas.has(claveDeFavorita(r.recipeId)), cumple: cumplen.has(r.recipeId) }];
    });
  }, [todas, conLoQueLlevan, filtros.comidas, rangos, ver, favoritas]);
  const sinElDato = useMemo(() => lista.filter((r) => r.porcion.kcal === null || r.porcion[ver] === null).length, [lista, ver]);

  const zona: Zona = { x: rangos.kcal ?? null, y: rangos[ver] ?? null };
  const marcar = (z: Zona) => alFiltrar((f) => conRango(conRango(f, 'kcal', z.x), ver, z.y));
  // Los ejes salen de todas las que se leyeron: al elegir, los puntos no cambian de lugar.
  const ejeX = useMemo((): EjeDelMapa => ({ ...ejeDe('kcal', todas.map((r) => r.porcion.kcal)), unidad: NUTRIENTE.kcal.unidad, redondear: (v) => redondo(v, 'kcal') }), [todas]);
  const ejeY = useMemo((): EjeDelMapa => ({ ...ejeDe(ver, todas.map((r) => r.porcion[ver])), unidad: NUTRIENTE[ver].unidad, redondear: (v) => redondo(v, ver) }), [todas, ver]);

  const leidoDe = (de: FiltroDeQuien): Leido => (de === 'be' ? leido.be : de === 'tuyas' ? leido.tuyas : leido.be === leido.tuyas ? leido.be : 'parte');
  /** De lo que se leyó por la mitad se sabe cuántas hay al menos. De las favoritas, ni eso: pueden ser de las que faltan. */
  const cuantasHay = (de: FiltroDeQuien): number | null => (leyendo || leidoDe(de) === 'nada' || (de === 'favoritas' && leidoDe(de) !== 'todo') ? null : todas.filter((r) => esDe(r, de, favoritas)).length);
  const hay: LoQueHay = {
    buscado,
    leyendo,
    preguntando: false,
    sinRespuesta: false,
    sonParecidos,
    leido: leidoDe(filtros.de),
    quedan: lista.length,
    sinFiltros: dichas.length,
    enTodos: filtros.de === 'todas' ? null : encontrados.length,
  };
  const { titulo, seOye } = comoSeDice(hay, { cuenta: tituloDeLaLista(lista.length, filtros, buscado), laParte: SIN_LEER[filtros.de], enCuantos: enRecetas, enFemenino: true });
  const { nombre } = NUTRIENTE[ver];
  const elegidos = filtros.con.length + filtros.sin.length;
  const nombreDe = (catalogItemId: string): string => enMinuscula(nombres.get(catalogItemId) ?? 'Un alimento que ninguna lleva');

  return (
    <>
      <div className="be-recetas__arriba">
        <Pastillas
          etiqueta="Para qué comida: con más de una, quedan las de cualquiera"
          opciones={COMIDAS.filter((c) => c !== SIN_TIPO_DE_COMIDA || sinComida || filtros.comidas.includes(c)).map((c) => {
            const n = porComida.get(c) ?? 0;
            return {
              valor: c,
              texto: nombreDeLaComida(c),
              dice: leyendo ? POR_VENIR : numero(n),
              deQue: leyendo ? undefined : n === 1 ? 'receta' : 'recetas',
              apagada: !leyendo && n === 0 && !filtros.comidas.includes(c),
              falta: c === SIN_TIPO_DE_COMIDA,
            };
          })}
          elegidas={filtros.comidas}
          alTocar={(c) => alFiltrar((f) => alternarComida(f, c))}
        />
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setEligiendo(true)}>
          <Icono nombre="filtros" tamano={18} />
          Por ingrediente
          {elegidos > 0 ? (
            <small>
              {numero(elegidos)}
              <span className="visualmente-oculto"> {elegidos === 1 ? 'elegido' : 'elegidos'}</span>
            </small>
          ) : null}
        </button>
      </div>

      <div className="be-mapa-y-lista be-mapa-y-lista--tarjetas">
        <div className="be-mapa-y-lista__adentro">
          <aside className="be-mapa-y-lista__mapa" aria-label="Por lo que aporta una porción">
            <Segmento
              etiqueta="Qué se cruza con las calorías"
              valor={ver}
              opciones={APORTES.map((n) => ({ valor: n, texto: NUTRIENTE[n].nombre, icono: <i className="be-con-marca" data-tono={n} /> }))}
              alElegir={(n) => alFiltrar((f) => ({ ...f, ver: n }))}
            />
            {leyendo ? (
              <span className="be-mapa be-espera" />
            ) : (
              <Mapa
                etiqueta={`Mapa de ${enRecetas(lista.length - sinElDato).toLowerCase()}: las calorías de una porción a lo ancho y ${nombre.toLowerCase()} a lo alto. La lista dice lo mismo.`}
                puntos={puntos}
                ejeX={ejeX}
                ejeY={ejeY}
                tono={ver}
                zona={zona}
                alMarcar={marcar}
                mirado={mirado}
                alMirar={mirar}
                alAbrir={alAbrir}
              />
            )}
            <CamposDeLaZona nutrientes={['kcal', ver]} rangos={rangos} alCambiar={(n, r) => alFiltrar((f) => conRango(f, n, r))} />
            {!leyendo && sinElDato > 0 ? (
              <p className="be-nota">
                {sinElDato === 1 ? 'Hay una que no tiene' : `Hay ${numero(sinElDato)} que no tienen`} el dato de {nombre.toLowerCase()}: no se sabe dónde {sinElDato === 1 ? 'iría' : 'irían'} en el mapa.
              </p>
            ) : null}
          </aside>

          <section className="be-mapa-y-lista__lista" aria-labelledby="titulo-de-la-lista">
            <div className="be-filtros be-filtros--juntos">
              <Segmento etiqueta="De quién" valor={filtros.de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: cuantasHay(o.valor), alMenos: leidoDe(o.valor) === 'parte' }))} alElegir={(de) => alFiltrar((f) => ({ ...f, de }))} />
              <Desplegable etiqueta="En qué orden" valor={filtros.orden} opciones={ordenes(ver)} alElegir={(orden) => alFiltrar((f) => ({ ...f, orden }))} />
            </div>
            <div className="be-encontrados__cabeza be-encontrados__cabeza--con-buscador">
              <h2 id="titulo-de-la-lista" tabIndex={-1}>
                {leyendo ? 'Leyendo las recetas…' : titulo}
                {leyendo || lista.length === 0 ? null : <small> por porción</small>}
              </h2>
              {hayFiltros(filtros) ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar(limpios)}>
                  Limpiar filtros
                </button>
              ) : null}
              <Buscar etiqueta="Buscar una receta" ayuda="Lentejas, omelette…" texto={texto} alEscribir={setTexto} />
            </div>
            <p className="visualmente-oculto" role="status">
              {seOye}
            </p>
            <Pastillas
              etiqueta="Zonas para empezar"
              className="be-recetas__atajos"
              opciones={ATAJOS.map((a) => {
                const n = porAtajo.get(a.clave) ?? 0;
                return { valor: a.clave, texto: a.texto, dice: leyendo ? POR_VENIR : numero(n), deQue: leyendo ? undefined : n === 1 ? 'receta' : 'recetas', apagada: !leyendo && n === 0 && !estaPuesto(filtros, a) };
              })}
              elegidas={ATAJOS.filter((a) => estaPuesto(filtros, a)).map((a) => a.clave)}
              alTocar={(clave) => {
                const atajo = ATAJOS.find((a) => a.clave === clave);
                if (atajo) alFiltrar((f) => alternarAtajo(f, atajo));
              }}
            />
            {Object.keys(rangos).length + elegidos > 0 ? (
              <ul className="be-marcados" aria-label="Lo que se eligió">
                {NUTRIENTES.flatMap((n) => {
                  const r = rangos[n];
                  return r ? [<Marcado key={n} dice={rangoEnPalabras(n, r)} alSoltar={() => alFiltrar((f) => conRango(f, n, null))} />] : [];
                })}
                {filtros.con.map((id) => (
                  <Marcado key={`con-${id}`} dice={`Con ${nombreDe(id)}`} alSoltar={() => alFiltrar((f) => conIngrediente(f, id, null))} />
                ))}
                {filtros.sin.map((id) => (
                  <Marcado key={`sin-${id}`} dice={`Sin ${nombreDe(id)}`} alSoltar={() => alFiltrar((f) => conIngrediente(f, id, null))} />
                ))}
              </ul>
            ) : null}
            {porLoQueLlevan && lista.length > 0 ? <p className="be-nota">Ninguna se llama así. Estas lo llevan entre sus ingredientes:</p> : null}
            {filtros.de === 'favoritas' && !leyendo ? <p className="be-nota">Las favoritas se guardan en este navegador.</p> : null}
            {leyendo ? <RecetasQueVienen cuantas={6} /> : null}
            {seVen.length > 0 ? (
              <ul className="be-recetas">
                {seVen.map((r) => (
                  <Tarjeta key={r.recipeId} token={token} sesionPerdida={sesionPerdida} receta={r} ver={ver} favorita={favoritas.has(claveDeFavorita(r.recipeId))} mirada={mirado === r.recipeId} alMarcar={alMarcar} alAbrir={alAbrir} alMirar={mirar} />
                ))}
              </ul>
            ) : null}
            {siguen > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta + DE_A })}>
                Ver {numero(siguen)} más
              </button>
            ) : null}
            <SiNoHay hay={hay} enCuantos={enRecetas} enFemenino siEstaVacia={siNoHay(filtros.de)} siNoSeLeyo={null} alVerTodos={() => alFiltrar((f) => ({ ...limpios(f), de: 'todas' }))} />
          </section>
        </div>
      </div>

      {eligiendo ? (
        <PorIngrediente
          ingredientes={ingredientes}
          elegidos={filtros}
          quedan={leyendo ? null : lista.length}
          alCambiar={(id, como) => alFiltrar((f) => conIngrediente(f, id, como))}
          alLimpiar={() => alFiltrar((f) => ({ ...f, con: [], sin: [] }))}
          alCerrar={() => setEligiendo(false)}
        />
      ) : null}
    </>
  );
}

function Marcado({ dice, alSoltar }: { dice: string; alSoltar: () => void }) {
  return (
    <li>
      <button type="button" className="be-marcado" onClick={alSoltar}>
        <span className="visualmente-oculto">Soltar: </span>
        {dice}
        <Icono nombre="cerrar" tamano={15} />
      </button>
    </li>
  );
}

const Tarjeta = memo(function Tarjeta({
  token,
  sesionPerdida,
  receta: r,
  ver,
  favorita,
  mirada,
  alMarcar,
  alAbrir,
  alMirar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  receta: UnaReceta;
  /** Lo que se mira en el mapa: se nota entre sus números. */
  ver: Aporte;
  favorita: boolean;
  /** Se pasó por su punto en el mapa. */
  mirada: boolean;
  alMarcar: (r: UnaReceta) => void;
  alAbrir: (recipeId: string) => void;
  alMirar: (recipeId: string | null) => void;
}) {
  const macro = (n: Nutriente) => (
    <span key={n} data-tono={n} data-mirado={n === ver ? '' : undefined}>
      <b>{enNumeros(r.porcion[n], n)}</b>
      <small aria-hidden="true">{NUTRIENTE[n].corto}</small>
      <span className="visualmente-oculto"> gramos de {NUTRIENTE[n].nombre.toLowerCase()}</span>
    </span>
  );
  return (
    <li className="be-receta" data-mirada={mirada ? '' : undefined} onPointerEnter={() => alMirar(r.recipeId)} onPointerLeave={() => alMirar(null)} onFocus={(e) => (e.target.matches(':focus-visible') ? alMirar(r.recipeId) : undefined)} onBlur={() => alMirar(null)}>
      <button type="button" className="be-receta__abrir" aria-haspopup="dialog" onClick={() => alAbrir(r.recipeId)}>
        <FotoOPlato receta={r} token={token} sesionPerdida={sesionPerdida} className="be-receta__foto" />
        <strong>{r.name}</strong>
        <small className="be-receta__kcal">
          <b>{enNumeros(r.porcion.kcal, 'kcal')}</b> kcal
        </small>
        <span className="be-receta__macros">
          {MACROS.map(macro)}
          {ver === 'fibra' ? macro('fibra') : null}
        </span>
        {r.de === 'TUYA' ? <span className="be-receta__de">Tuya</span> : null}
      </button>
      <button type="button" className="be-favorito" aria-pressed={favorita} aria-label={`Favorita: ${r.name}`} onClick={() => alMarcar(r)}>
        <Estrella tamano={17} />
      </button>
    </li>
  );
});

/** El lugar de las tarjetas mientras se leen. */
function RecetasQueVienen({ cuantas }: { cuantas: number }) {
  return (
    <ul className="be-recetas" aria-hidden="true">
      {Array.from({ length: cuantas }, (_, i) => (
        <li key={i} className="be-receta be-receta--que-viene">
          <span className="be-espera be-receta__foto" />
          <span className="be-espera" />
          <span className="be-espera" />
        </li>
      ))}
    </ul>
  );
}
