'use client';

/**
 * Los alimentos, para encontrarlos por lo que traen. A la izquierda el mapa: cada alimento es un punto, con sus calorías a lo ancho
 * y las proteínas, los carbohidratos, las grasas o la fibra a lo alto. A la derecha, los que quedan con todo lo elegido.
 * - **Marcar una zona** deja los que están ahí. Lo que se marca de cada cosa queda puesto al cambiar lo que se mira: así se buscan
 *   los que tienen muchas proteínas y pocas grasas.
 * - **El mapa y la lista son lo mismo:** pasar por uno enciende el otro, y los que no entran en lo elegido quedan apenas marcados.
 * - **Los que no tienen el dato de lo que se mira** no están en el mapa, porque no se sabe dónde irían: se dice cuántos son.
 */
import { nombreConAlternativo, numero } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { useAlimentosConOtroNombre } from '../datos/alimentos';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Buscar } from '../piezas/buscar';
import { Falla } from '../piezas/falla';
import { Mapa, type EjeDelMapa, type LineaDelMapa, type PuntoDelMapa, type Zona } from '../piezas/mapa';
import { Segmento } from '../piezas/segmento';
import { useMirado } from '../piezas/usar-mirado';
import { usePausa } from '../piezas/usar-pausa';
import { Grupos } from './grupos';
import {
  alternarGrupo,
  APORTES,
  conRango,
  conSusValores,
  conSuUnidad,
  cuantosPorGrupo,
  cuantosSeVen,
  DE_QUIEN,
  deSusGrupos,
  enAlimentos,
  esDe,
  grupoDe,
  hayFiltros,
  hrefDeAlimentos,
  limpios,
  losQueDicen,
  nombreCorto,
  NUTRIENTE,
  NUTRIENTES,
  ordenar,
  ordenarPor,
  rangoEnPalabras,
  redondo,
  unidadDe,
  valorDe,
  type Alimento,
  type Aporte,
  type Filtros,
  type Nutriente,
} from './lectura';
import { Planilla, PlanillaQueViene, type MarcarFavorito } from './planilla';
import { CamposDeLaZona } from './zona';

const DE_A = 24;
const NINGUNA: ReadonlySet<string> = new Set();
/** Lo que se dice en lugar de cuántos hay, si esa parte no se pudo leer: no se sabe, y no es cero. */
const SIN_LEER: Readonly<Partial<Record<Filtros['de'], string>>> = { favoritos: 'Tus favoritos', tuyos: 'Tus alimentos' };
/** Qué quiere decir estar sobre la recta punteada: todas sus calorías vienen de eso. La fibra no tiene: ya está en los carbohidratos. */
const SOLO: Readonly<Partial<Record<Aporte, string>>> = { proteinas: 'Solo proteínas', carbohidratos: 'Solo carbohidratos', grasas: 'Solo grasas' };
const ejeDe = (n: Nutriente): EjeDelMapa => ({ unidad: NUTRIENTE[n].unidad, tope: NUTRIENTE[n].tope, guias: NUTRIENTE[n].guias, redondear: (v) => redondo(v, n) });

export function ListaDeAlimentos({
  token,
  sesionPerdida,
  todos,
  leyendo,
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
  const [texto, setTexto] = useState('');
  const marcados = favoritos.cuales ?? NINGUNA;
  const { ver, rangos } = filtros;

  // Si nada se llama así, puede ser que en BE se llame de otra manera: eso lo sabe la API.
  const buscado = texto.trim();
  const quieto = usePausa(buscado, PAUSA_DEL_BUSCADOR);
  const nadaSeLlamaAsi = useMemo(() => buscado !== '' && losQueDicen(todos, buscado).length === 0, [todos, buscado]);
  const otroNombre = useAlimentosConOtroNombre(token, nadaSeLlamaAsi && !leyendo && quieto === buscado && hayQueBuscar(buscado) ? buscado : null, sesionPerdida);
  const seBuscaOtroNombre = nadaSeLlamaAsi && hayQueBuscar(buscado) && (quieto !== buscado || otroNombre.lectura.tipo === 'cargando');

  // De lo más ancho a lo más angosto: de quién, qué dice, cuánto trae, de qué grupo. Lo que se encontró por otro nombre, igual.
  const deEsaParte = useMemo(() => todos.filter((a) => esDe(a, filtros.de, marcados)), [todos, filtros.de, marcados]);
  const dichos = useMemo(() => {
    if (!nadaSeLlamaAsi) return losQueDicen(deEsaParte, buscado);
    if (otroNombre.lectura.tipo !== 'lista') return [];
    const hay = new Map(deEsaParte.map((a) => [a.catalogItemId, a]));
    return otroNombre.lectura.valor.flatMap((x) => {
      const a = hay.get(x.catalogItemId);
      return a ? [{ ...a, name: nombreConAlternativo(a.name, x.matchedAlternativeName) }] : [];
    });
  }, [nadaSeLlamaAsi, otroNombre.lectura, deEsaParte, buscado]);
  const conEsosValores = useMemo(() => conSusValores(dichos, rangos), [dichos, rangos]);
  const lista = useMemo(() => ordenar(deSusGrupos(conEsosValores, filtros.grupos), filtros, buscado), [conEsosValores, filtros, buscado]);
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
      if (x === null || y === null || (!a.available && !cumple)) return [];
      const dice = `${conSuUnidad(x, 'kcal')} · ${conSuUnidad(y, ver)} de ${NUTRIENTE[ver].nombre.toLowerCase()}${unidadDe(a.composition) === 'ml' ? ', cada 100 ml' : ''}`;
      return [{ clave: a.catalogItemId, nombre: a.name, corto: nombreCorto(a.name), dice, x, y, destacado: marcados.has(a.catalogItemId), cumple }];
    });
  }, [todos, dichos, filtros.grupos, rangos, ver, marcados]);
  const sinElDato = useMemo(() => lista.filter((a) => valorDe(a, ver) === null).length, [lista, ver]);

  const zona: Zona = { x: rangos.kcal ?? null, y: rangos[ver] ?? null };
  const marcar = (z: Zona) => alFiltrar((f) => conRango(conRango(f, 'kcal', z.x), ver, z.y));
  const ejeX = useMemo(() => ejeDe('kcal'), []);
  const ejeY = useMemo(() => ejeDe(ver), [ver]);

  /** Una parte que no se pudo leer: ni cuántos hay, ni que no hay ninguno. El porqué lo dice el aviso de arriba. */
  const sinLeer = (de: Filtros['de']): boolean => (de === 'favoritos' && !favoritos.cuales) || (de === 'tuyos' && !tuyosLeidos);
  const titulo = nadaSeLlamaAsi ? `Nada se llama «${buscado}»` : ((sinLeer(filtros.de) ? SIN_LEER[filtros.de] : null) ?? enAlimentos(lista.length));
  const vacia = !leyendo && !seBuscaOtroNombre && !sinLeer(filtros.de) && lista.length === 0;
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
                etiqueta={`Mapa de ${enAlimentos(lista.length - sinElDato).toLowerCase()}: sus calorías a lo ancho y ${nombre.toLowerCase()} a lo alto. La lista dice lo mismo.`}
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
            {!leyendo && sinElDato > 0 ? <p className="be-nota">{sinElDato === 1 ? 'Hay uno que no tiene' : `Hay ${numero(sinElDato)} que no tienen`} el dato de {nombre.toLowerCase()}: no se sabe dónde irían en el mapa.</p> : null}
          </aside>

          <section className="be-mapa-y-lista__lista" aria-labelledby="titulo-de-la-lista">
            <Segmento etiqueta="De quién" valor={filtros.de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: leyendo || sinLeer(o.valor) ? null : todos.filter((a) => esDe(a, o.valor, marcados)).length }))} alElegir={(de) => alFiltrar((f) => ({ ...f, de }))} />
            <div className="be-encontrados__cabeza be-encontrados__cabeza--con-buscador">
              <h2 id="titulo-de-la-lista" tabIndex={-1}>
                {leyendo ? 'Leyendo los alimentos…' : titulo}
                {leyendo || nadaSeLlamaAsi || lista.length === 0 ? null : <small> cada 100{' '}g</small>}
              </h2>
              {hayFiltros(filtros) ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar(limpios)}>
                  Limpiar filtros
                </button>
              ) : null}
              <Buscar etiqueta="Buscar un alimento" ayuda="Palta, avena, yogur…" texto={texto} alEscribir={setTexto} />
            </div>
            <p className="visualmente-oculto" role="status">
              {leyendo ? '' : titulo}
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
            {nadaSeLlamaAsi && lista.length > 0 ? <p className="be-nota">Puede tener otro nombre en BE. Esto es lo que más se parece:</p> : null}
            {nadaSeLlamaAsi && otroNombre.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(otroNombre.lectura.motivo, 'los que tienen otro nombre')} reintentar={otroNombre.releer} /> : null}
            {leyendo || (seBuscaOtroNombre && lista.length === 0) ? <PlanillaQueViene /> : null}
            {seVen.length > 0 ? <Planilla lista={seVen} filtros={filtros} favoritos={favoritos} mirado={mirado} alOrdenar={(c) => alFiltrar((f) => ordenarPor(f, c))} alAbrir={alAbrir} alMirar={mirar} /> : null}
            {siguen > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta + DE_A })}>
                Ver {numero(siguen)} más
              </button>
            ) : null}
            {vacia ? (deEsaParte.length === 0 && !buscado ? siNoHay(filtros.de) : <p className="be-vacio">{hayFiltros(filtros) ? 'Ninguno cumple con todo. Soltá un grupo o agrandá la zona.' : 'Probá con otra palabra, o marcando una zona en el mapa.'}</p>) : null}
          </section>
        </div>
      </div>
    </>
  );
}
