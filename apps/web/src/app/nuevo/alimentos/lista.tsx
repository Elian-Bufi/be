'use client';

/**
 * Los alimentos, para encontrarlos por lo que traen. A la izquierda el mapa: cada alimento es un punto, con sus calorías a lo ancho
 * y las proteínas, los carbohidratos, las grasas o la fibra a lo alto. A la derecha, los que quedan con todo lo elegido.
 * - **Marcar una zona** deja los que están ahí. Lo que se marca de cada cosa queda puesto al cambiar lo que se mira: así se buscan
 *   los que tienen muchas proteínas y pocas grasas.
 * - **El mapa y la lista son lo mismo:** pasar por uno enciende el otro, y los que no entran en lo elegido quedan apenas marcados.
 * - **Los que no tienen el dato de lo que se mira** no están en el mapa, porque no se sabe dónde irían: se dice cuántos son. Si se
 *   marcó un rango de ese dato quedan también afuera de la lista, y se dice. Uno que pasa del tope de un eje no se dibuja en el borde.
 * - **Lo que se busca y lo que no se pudo leer** se dicen como en todas las listas (`piezas/encontrados.ts`).
 */
import { numero } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { useLosQueEncuentraBe } from '../datos/alimentos';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Buscar } from '../piezas/buscar';
import { comoSeDice, seEspera, type LoQueHay } from '../piezas/encontrados';
import { Falla } from '../piezas/falla';
import { Mapa, type EjeDelMapa, type LineaDelMapa, type PuntoDelMapa, type Zona } from '../piezas/mapa';
import { Segmento } from '../piezas/segmento';
import { SiNoHay } from '../piezas/si-no-hay';
import { useLoEscrito } from '../piezas/usar-lo-escrito';
import { useMirado } from '../piezas/usar-mirado';
import { Grupos } from './grupos';
import {
  alternarGrupo,
  APORTES,
  cadaCuantoLaLista,
  conRango,
  conSusValores,
  conSuUnidad,
  cuantosPorGrupo,
  cuantosSeVen,
  DE_QUIEN,
  deSusGrupos,
  enAlimentos,
  encontrar,
  entraEnElMapa,
  esDe,
  grupoDe,
  hayFiltros,
  hrefDeAlimentos,
  limpios,
  nombreCorto,
  NUTRIENTE,
  NUTRIENTES,
  ordenar,
  ordenarPor,
  rangoEnPalabras,
  redondo,
  sinSaberSiCumplen,
  tituloDeLaLista,
  unidadDe,
  valorDe,
  type Alimento,
  type Aporte,
  type Filtros,
  type LoQueEncontroBe,
  type Nutriente,
} from './lectura';
import { Planilla, PlanillaQueViene, type MarcarFavorito } from './planilla';
import { CamposDeLaZona } from './zona';

const DE_A = 24;
const NINGUNA: ReadonlySet<string> = new Set();
const NADA: LoQueEncontroBe = [];
/** Cómo se llama cada parte, si no se pudo leer y no se sabe cuántos tiene. */
const SIN_LEER: Readonly<Record<Filtros['de'], string>> = { todos: 'Los alimentos', favoritos: 'Tus favoritos', tuyos: 'Tus alimentos', be: 'Los de BE' };
/** Qué quiere decir estar sobre la recta punteada: todas sus calorías vienen de eso. La fibra no tiene: ya está en los carbohidratos. */
const SOLO: Readonly<Partial<Record<Aporte, string>>> = { proteinas: 'Solo proteínas', carbohidratos: 'Solo carbohidratos', grasas: 'Solo grasas' };
const ejeDe = (n: Nutriente): EjeDelMapa => ({ unidad: NUTRIENTE[n].unidad, tope: NUTRIENTE[n].tope, guias: NUTRIENTE[n].guias, redondear: (v) => redondo(v, n) });

export function ListaDeAlimentos({
  token,
  sesionPerdida,
  todos,
  leyendo,
  leido,
  tuyosLeidos,
  filtros,
  alFiltrar,
  favoritos,
  encendido,
  alAbrir,
  siNoHay,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  todos: readonly Alimento[];
  leyendo: boolean;
  /** Cuánto del catálogo se pudo leer. Con `nada`, lo que se ve son los tuyos. */
  leido: 'todo' | 'parte' | 'nada';
  /** Si se pudo leer tu lista: el catálogo trae los tuyos que se pueden usar, y no los retirados. */
  tuyosLeidos: boolean;
  filtros: Filtros;
  /** Qué cambia de lo elegido. */
  alFiltrar: (cambio: (f: Filtros) => Filtros) => void;
  favoritos: MarcarFavorito;
  /** El que está abierto en el cajón, o con el que se lo compara: se ve en el mapa, que queda detrás. */
  encendido: string | null;
  alAbrir: (catalogItemId: string) => void;
  /** Qué se dice en una parte que está vacía de por sí: sin favoritos, sin propios. */
  siNoHay: (de: Filtros['de']) => ReactNode;
}) {
  const marcados = favoritos.cuales ?? NINGUNA;
  const { ver, rangos } = filtros;

  const { texto, setTexto, buscado, paraPreguntar, loQueContesto } = useLoEscrito(leyendo);
  const deBe = useLosQueEncuentraBe(token, paraPreguntar, sesionPerdida);
  const { preguntando, sinRespuesta, contesto } = loQueContesto(deBe.lectura, NADA);
  const { encontrados, sonParecidos } = useMemo(() => encontrar(todos, buscado, contesto), [todos, buscado, contesto]);

  // De lo más ancho a lo más angosto: qué dice y de quién es, cuánto trae, de qué grupo.
  const dichos = useMemo(() => encontrados.filter((a) => esDe(a, filtros.de, marcados)), [encontrados, filtros.de, marcados]);
  const conEsosValores = useMemo(() => conSusValores(dichos, rangos), [dichos, rangos]);
  const lista = useMemo(() => ordenar(deSusGrupos(conEsosValores, filtros.grupos), filtros, sonParecidos ? '' : buscado), [conEsosValores, filtros, sonParecidos, buscado]);
  const { mirado: senalado, mirar } = useMirado(useMemo(() => new Set(lista.map((a) => a.catalogItemId)), [lista]));
  const mirado = senalado ?? encendido;
  const porGrupo = useMemo(() => cuantosPorGrupo(conEsosValores), [conEsosValores]);
  const sinGrupo = useMemo(() => todos.some((a) => a.available && grupoDe(a) === 'SIN_GRUPO'), [todos]);

  const queSeVe = `${hrefDeAlimentos(filtros)}|${buscado}`;
  const [visto, setVisto] = useState({ que: queSeVe, cuantos: DE_A });
  const hasta = visto.que === queSeVe ? visto.cuantos : DE_A;
  const seVen = useMemo(() => lista.slice(0, cuantosSeVen(hasta, lista.length)), [lista, hasta]);
  const siguen = cuantosSeVen(hasta + DE_A, lista.length) - seVen.length;

  // En el mapa van todos: los que no cumplen con lo elegido quedan apenas marcados. Las calorías y lo que se mira los mira el mapa.
  const puntos = useMemo(() => {
    const { kcal: _, [ver]: _otro, ...lasDemas } = rangos;
    const cumplen = new Set(conSusValores(deSusGrupos(dichos, filtros.grupos), lasDemas).map((a) => a.catalogItemId));
    return todos.flatMap((a): PuntoDelMapa[] => {
      const [x, y, cumple] = [valorDe(a, 'kcal'), valorDe(a, ver), cumplen.has(a.catalogItemId)];
      if (x === null || y === null || !entraEnElMapa(a, ver) || (!a.available && !cumple)) return [];
      const dice = `${conSuUnidad(x, 'kcal')} · ${conSuUnidad(y, ver)} de ${NUTRIENTE[ver].nombre.toLowerCase()}${unidadDe(a.composition) === 'ml' ? ', cada 100 ml' : ''}`;
      return [{ clave: a.catalogItemId, nombre: a.name, corto: nombreCorto(a.name), dice, x, y, destacado: marcados.has(a.catalogItemId), cumple }];
    });
  }, [todos, dichos, filtros.grupos, rangos, ver, marcados]);
  const sinElDato = useMemo(() => lista.filter((a) => valorDe(a, ver) === null).length, [lista, ver]);
  const noEntran = useMemo(() => lista.filter((a) => valorDe(a, ver) !== null && !entraEnElMapa(a, ver)).length, [lista, ver]);
  /** Lo único que puede faltar es la fibra. */
  const sinSaber = useMemo(() => sinSaberSiCumplen(deSusGrupos(dichos, filtros.grupos), rangos).length, [dichos, filtros.grupos, rangos]);

  const zona: Zona = { x: rangos.kcal ?? null, y: rangos[ver] ?? null };
  const marcar = (z: Zona) => alFiltrar((f) => conRango(conRango(f, 'kcal', z.x), ver, z.y));
  const ejeX = useMemo(() => ejeDe('kcal'), []);
  const ejeY = useMemo(() => ejeDe(ver), [ver]);

  /** Una parte que no se pudo leer: ni cuántos hay, ni que no hay ninguno. */
  const sinLeer = (de: Filtros['de']): boolean => (de === 'tuyos' ? !tuyosLeidos : (de === 'favoritos' && !favoritos.cuales) || leido === 'nada');
  /** De lo que se leyó por la mitad se sabe cuántos hay al menos. De los favoritos, ni eso: pueden ser de los que faltan. */
  const cuantasHay = (de: Filtros['de']): number | null => (leyendo || sinLeer(de) || (leido === 'parte' && de === 'favoritos') ? null : todos.filter((a) => esDe(a, de, marcados)).length);
  const hay: LoQueHay = {
    buscado,
    leyendo,
    preguntando,
    sinRespuesta: sinRespuesta !== null,
    sonParecidos,
    leido: sinLeer(filtros.de) ? 'nada' : filtros.de === 'tuyos' ? 'todo' : leido,
    quedan: lista.length,
    sinFiltros: dichos.length,
    enTodos: filtros.de === 'todos' ? null : encontrados.filter((a) => esDe(a, 'todos', marcados)).length,
  };
  const { titulo, hayParecidos, seOye } = comoSeDice(hay, { cuenta: tituloDeLaLista(lista.length, filtros, buscado), laParte: SIN_LEER[filtros.de], enCuantos: enAlimentos });
  const { nombre } = NUTRIENTE[ver];
  const linea = useMemo<LineaDelMapa | null>(() => {
    const [porCada, dice] = [NUTRIENTE[ver].kcalPorGramo, SOLO[ver]];
    return porCada && dice ? { porCada, dice } : null;
  }, [ver]);

  return (
    <>
      <Grupos cuantos={porGrupo} sinGrupo={sinGrupo} elegidos={filtros.grupos} leyendo={leyendo} alTocar={(g) => alFiltrar((f) => alternarGrupo(f, g))} />
      <div className="be-mapa-y-lista">
        <div className="be-mapa-y-lista__adentro">
          <aside className="be-mapa-y-lista__mapa" aria-label="Por lo que traen">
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
                etiqueta={`Mapa de ${enAlimentos(lista.length - sinElDato - noEntran).toLowerCase()}: sus calorías a lo ancho y ${nombre.toLowerCase()} a lo alto. La lista dice lo mismo.`}
                puntos={puntos}
                ejeX={ejeX}
                ejeY={ejeY}
                tono={ver}
                linea={linea}
                nota={linea ? `Cuanto más cerca de la línea, más de sus calorías son de ${nombre.toLowerCase()}.` : null}
                zona={zona}
                alMarcar={marcar}
                mirado={mirado}
                alMirar={mirar}
                alAbrir={alAbrir}
              />
            )}
            <CamposDeLaZona nutrientes={['kcal', ver]} rangos={rangos} alCambiar={(n, r) => alFiltrar((f) => conRango(f, n, r))} />
            {!leyendo && sinElDato > 0 ? <p className="be-nota">{sinElDato === 1 ? 'Hay uno que no tiene' : `Hay ${numero(sinElDato)} que no tienen`} el dato de {nombre.toLowerCase()}: no se sabe dónde {sinElDato === 1 ? 'iría' : 'irían'} en el mapa.</p> : null}
            {!leyendo && noEntran > 0 ? <p className="be-nota">{noEntran === 1 ? 'Hay uno que no entra en el mapa: pasa' : `Hay ${numero(noEntran)} que no entran en el mapa: pasan`} de {conSuUnidad(NUTRIENTE.kcal.tope, 'kcal')} o de {conSuUnidad(NUTRIENTE[ver].tope, ver)} de {nombre.toLowerCase()}. En la lista {noEntran === 1 ? 'está' : 'están'}.</p> : null}
          </aside>

          <section className="be-mapa-y-lista__lista" aria-labelledby="titulo-de-la-lista">
            <Segmento etiqueta="De quién" valor={filtros.de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: cuantasHay(o.valor), alMenos: leido === 'parte' && o.valor !== 'tuyos' }))} alElegir={(de) => alFiltrar((f) => ({ ...f, de }))} />
            <div className="be-encontrados__cabeza be-encontrados__cabeza--con-buscador">
              <h2 id="titulo-de-la-lista" tabIndex={-1}>
                {leyendo ? 'Leyendo los alimentos…' : titulo}
                {leyendo || sonParecidos || lista.length === 0 ? null : <small> {cadaCuantoLaLista(lista)}</small>}
              </h2>
              {hayFiltros(filtros) ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar(limpios)}>
                  Limpiar filtros
                </button>
              ) : null}
              <Buscar etiqueta="Buscar un alimento" ayuda="Palta, avena, yogur…" texto={texto} alEscribir={setTexto} />
            </div>
            <p className="visualmente-oculto" role="status">
              {seOye}
            </p>
            {Object.keys(rangos).length > 0 ? (
              <ul className="be-marcados" aria-label="Lo que se marcó">
                {NUTRIENTES.flatMap((n) => {
                  const r = rangos[n];
                  return r
                    ? [
                        <li key={n}>
                          <button type="button" className="be-marcado" onClick={() => alFiltrar((f) => conRango(f, n, null))}>
                            <span className="visualmente-oculto">Soltar: </span>
                            {rangoEnPalabras(n, r)}
                            <Icono nombre="cerrar" tamano={15} />
                          </button>
                        </li>,
                      ]
                    : [];
                })}
              </ul>
            ) : null}
            {!leyendo && sinSaber > 0 ? <p className="be-nota">{sinSaber === 1 ? 'Quedó afuera uno que no tiene el dato de fibra: no se sabe si entra.' : `Quedaron afuera ${numero(sinSaber)} que no tienen el dato de fibra: no se sabe si entran.`}</p> : null}
            {hayParecidos ? <p className="be-nota">Esto es lo que más se le parece:</p> : null}
            {sinRespuesta ? <Falla texto={textoDelPorQue(sinRespuesta, 'los que tienen otro nombre')} reintentar={deBe.releer} /> : null}
            {leyendo || seEspera(hay) ? <PlanillaQueViene /> : null}
            {seVen.length > 0 ? <Planilla lista={seVen} filtros={filtros} favoritos={favoritos} mirado={mirado} alOrdenar={(c) => alFiltrar((f) => ordenarPor(f, c))} alAbrir={alAbrir} alMirar={mirar} /> : null}
            {siguen > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta + DE_A })}>
                Ver {numero(siguen)} más
              </button>
            ) : null}
            <SiNoHay hay={hay} enCuantos={enAlimentos} siEstaVacia={siNoHay(filtros.de)} siNoSeLeyo={null} alVerTodos={() => alFiltrar((f) => ({ ...limpios(f), de: 'todos' }))} />
          </section>
        </div>
      </div>
    </>
  );
}
