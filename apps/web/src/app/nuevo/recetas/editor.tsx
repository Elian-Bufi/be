'use client';

/**
 * Escribir una receta: una nueva, una que arranca de otra tuya, o corregir una tuya. De un lado lo que lleva y cómo se hace; del otro,
 * siempre a la vista, lo que aporta una porción mientras se escribe.
 * - **Se escribe de corrido:** Enter en el buscador suma el primero y deja el cursor en su cantidad; Enter en la cantidad vuelve al
 *   buscador.
 * - **La cuenta la hace BE** (API-REC-07), con lo que ya se puede contar. Lo que falta se dice; nunca va como cero.
 * - **Corregir hace una versión nueva.** Los planes activados siguen con la que tenían. Nada se guarda solo.
 * - **Al salir con algo escrito, pregunta.** Si se corta la conexión, lo escrito sigue acá y reintentar no crea otra.
 */
import { COPY_RECETAS, equivalenciaEnPalabras, ETIQUETA_DE_PREPARACION, iconoDelAlimento, NOMBRE_DE_LA_MEDIDA, NOMBRE_DE_SIN_TIPO, numero, origenEnElCatalogo, type CalculoDeReceta, type ElementoEncontrado, type EstadoDePreparacion, type RecetaDeLaLista } from '@be/domain';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { enterAlQueFalta } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { dia } from '../../../lib/formato';
import { mensajeDeFallo } from '../../../lib/intento';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { totalEnUnaLinea } from '../../pro/advisees/nutrition/rangos';
import type { ImagenPendiente } from '../../pro/recipes/cargar-la-imagen';
import { conSuUnidad as enSuUnidad, enNumeros, MACROS, unidadDe } from '../alimentos/lectura';
import { useLosAlimentos } from '../datos/comidas';
import { esDeLaApi } from '../datos/guardar';
import { useEscribirReceta, useSuFoto } from '../datos/recetas';
import type { SesionPerdida } from '../datos/usar-estante';
import { composicionesDe } from '../mesa/comidas/lectura';
import { conPreparacion, conSuUnidad, enQueVa, itemDe, loQueAporta as loQueAportaUno, medidasDe } from '../mesa/comidas/plato';
import { Buscar } from '../piezas/buscar';
import { Campo } from '../piezas/campo';
import { conElOtroNombre } from '../piezas/como-se-busca';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { Segmento } from '../piezas/segmento';
import { usePausa } from '../piezas/usar-pausa';
import { Cancelar, Ventana } from '../piezas/ventana';
import { LoQueTrae } from '../plantillas/habituales/alimentos';
import { nombreDeLaCopia } from '../plantillas/nombre';
import { alternarTipo, borradorDe, cambiarUno, enQueSeMide, entreLasDeBe, FALTA_COMO_SE_PESA, laPregunta, loQueFalta, LOS_TIPOS, pasosDe, pesoDeUnaPorcion, queTieneLaCantidad, queTienenLosPasos, RECETA_EN_BLANCO, recetaEscrita, sumarUno, TOPES_DE_LA_RECETA as TOPES, type Borrador, type Lleva } from './borrador';
import './editor.css';
import { ElegirFoto, SIN_FOTO, type FotoEnCurso } from './foto';
import { loQueAporta, type UnaReceta } from './lectura';
import { Plato } from './plato';
import { LoQueFaltaContar, Porciones, PorPorcion } from './por-porcion';

/** Los que se ven sin pedir más. */
const SE_MUESTRAN = 6;
/** Mientras se escribe, cuánto se espera para volver a preguntar la cuenta. */
const PAUSA_DE_LA_CUENTA = 350;
const ESTADOS = (['RAW', 'COOKED', 'AS_PURCHASED'] as const).map((valor) => ({ valor, texto: valor === 'AS_PURCHASED' ? 'Como viene' : ETIQUETA_DE_PREPARACION[valor] }));
const EN_QUE = { g: 'Gramos', ml: 'Mililitros' } as const;
/** Cada número con su letra y su unidad, aunque la línea no entre. */
const sinCortar = (t: string): string => t.split(' · ').map((x) => x.replace(/ /g, '\u00a0')).join(' · ');
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Qué se escribe: una nueva (en blanco o desde otra) o una tuya que ya está. */
export type QueSeEscribe = { readonly que: 'nueva'; readonly desde: RecetaDeLaLista | null } | { readonly que: 'corregir'; readonly receta: RecetaDeLaLista };

export function EscribirReceta({
  token,
  sesionPerdida,
  lo,
  todas,
  recetarioEntero,
  alGuardar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  lo: QueSeEscribe;
  todas: readonly UnaReceta[];
  /** Si el Recetario de BE se leyó a medias, no se lo compara: diría algo de las que no se vieron. */
  recetarioEntero: boolean;
  /** `foto`: la que se eligió y no se pudo cargar. La receta ya está guardada. */
  alGuardar: (receta: RecetaDeLaLista, foto: ImagenPendiente | null) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const nombre = useRef<HTMLInputElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  /** La que se corrige, como está en BE: cambia si en el medio se la guardó en otro lado. */
  const [corrige, setCorrige] = useState(lo.que === 'corregir' ? lo.receta : null);
  const [alAbrir] = useState<Borrador>(() => (lo.que === 'corregir' ? borradorDe(lo.receta) : lo.desde ? { ...borradorDe(lo.desde), nombre: nombreDeLaCopia(lo.desde.name) } : RECETA_EN_BLANCO));
  const [b, setB] = useState(alAbrir);
  /** Contra qué se compara: si en el medio se guardó otra versión, contra esa. */
  const tenia = useMemo(() => (corrige ? borradorDe(corrige) : alAbrir), [corrige, alAbrir]);
  const [foto, setFoto] = useState<FotoEnCurso>(SIN_FOTO);
  const [revisado, setRevisado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const { crear, corregir, alIrse } = useEscribirReceta(token, sesionPerdida);
  const { poner: ponerLaFoto } = useSuFoto(token, sesionPerdida);
  const poner = (c: Partial<Borrador>) => setB((antes) => ({ ...antes, ...c }));

  const pregunta = useMemo(() => laPregunta(b), [b]);
  const cuenta = useLaCuenta(token, sesionPerdida, pregunta.pedido, corrige ? corrige.calculation : null);
  const porcion = cuenta.calculo && pregunta.pedido ? loQueAporta(cuenta.calculo.perServing) : null;
  const deBe = useMemo(() => (recetarioEntero ? todas.filter((r) => r.de === 'BE').map((r) => r.porcion.kcal) : []), [todas, recetarioEntero]);

  const faltan = loQueFalta(b);
  const faltaDeDonde = foto.elegida !== null && !foto.procedencia;
  const idDe = (f: (typeof faltan)[number]): string => (f.en === 'nombre' ? `${id}-nombre` : f.en === 'pasos' ? `${id}-pasos` : f.en === 'ingredientes' ? `${id}-buscador` : f.en === 'cantidad' ? `cuanto-${f.clave}` : `pesa-${f.clave}`);
  const irA = (elId: string) => {
    const lugar = document.getElementById(elId);
    (lugar?.matches('input, textarea, button') ? lugar : lugar?.querySelector<HTMLElement>('input, button'))?.focus();
  };
  const cambio = JSON.stringify(b) !== JSON.stringify(tenia);
  const seLlamaIgual = todas.some((r) => r.de === 'TUYA' && r.recipeId !== corrige?.recipeId && r.name.trim().toLowerCase() === b.nombre.trim().toLowerCase());

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (faltan.length > 0 || faltaDeDonde) {
      setRevisado(true);
      return irA(faltan[0] ? idDe(faltan[0]) : `${id}-foto-de-donde`);
    }
    if (corrige && !cambio && !enDuda) return alCerrar();
    setError(null);
    setEnviando(true);
    try {
      const [escrita, ingredientes] = [recetaEscrita(b), b.lleva.map((i) => i.name)];
      const r = corrige ? await corregir(corrige, escrita, ingredientes) : await crear(escrita, ingredientes);
      if (!r) return;
      if ('noSePudo' in r) {
        if (r.ahora) setCorrige(r.ahora);
        setEnDuda(r.enDuda ?? false);
        return setError(r.noSePudo);
      }
      if (!foto.elegida || !foto.procedencia) return alGuardar(r.receta, null);
      const conSuFoto = await ponerLaFoto(r.receta, { elegida: foto.elegida, procedencia: foto.procedencia, autoria: foto.autoria }, true);
      if (conSuFoto) alGuardar('receta' in conSuFoto ? conSuFoto.receta : r.receta, 'pendiente' in conSuFoto ? conSuFoto.pendiente : null);
    } finally {
      setEnviando(false);
    }
  };

  const pasos = pasosDe(b.pasos, b.pasosDeAntes).length;
  const peso = pesoDeUnaPorcion(b);
  const entreEllas = pregunta.afuera === 0 && porcion ? entreLasDeBe(porcion.kcal, deBe) : null;
  return (
    <Ventana
      titulo={corrige ? `Editar «${corrige.name}»` : lo.que === 'nueva' && lo.desde ? 'Hacer una copia' : 'Nueva receta'}
      bajada={
        corrige
          ? `Se guarda como la versión ${corrige.versionNumber + 1}. Los planes ya activados siguen con la que tenían.`
          : lo.que === 'nueva' && lo.desde
            ? `Arranca de «${lo.desde.name}», que queda como está.${lo.desde.image ? ' La foto no se copia.' : ''}`
            : 'Queda entre las tuyas, para ofrecerla en tus planes.'
      }
      ancho="grande"
      className="be-armar-ventana"
      enviando={enviando}
      sinGuardar={cambio || foto.elegida || enDuda ? (corrige ? 'los cambios de la receta' : 'la receta') : null}
      enDuda={enDuda}
      enfocar={corrige ? undefined : nombre}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      pie={
        <>
          {/* En un teléfono la cuenta queda lejos de lo que se escribe: se la sigue acá. Al lector ya se la dice su lugar. */}
          {porcion ? (
            <span className="be-armar-al-pie" aria-hidden="true">
              {pregunta.afuera > 0 ? 'Al menos ' : ''}
              <b>{enNumeros(porcion.kcal, 'kcal')} kcal</b> por porción
              <small>{MACROS.map((n) => `${n.charAt(0).toUpperCase()} ${enSuUnidad(porcion[n], n)}`).join(' · ')}</small>
            </span>
          ) : null}
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={enviando || undefined}>
            {enviando ? COPY_RECETAS.guardando : corrige ? 'Guardar los cambios' : 'Guardar la receta'}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <form id={id} className="be-armar" noValidate onSubmit={(e) => void mandar(e)} onKeyDown={(e) => enterAlQueFalta(e, faltan.map(idDe))}>
        <div className="be-formulario">
          <Campo
            id={`${id}-nombre`}
            referencia={nombre}
            etiqueta="Cómo se llama"
            valor={b.nombre}
            maximo={TOPES.nombre}
            error={revisado && b.nombre.trim() === '' ? COPY_RECETAS.faltaElNombre : null}
            ayuda={seLlamaIgual ? 'Ya tenés otra que se llama así.' : null}
            alCambiar={(v) => poner({ nombre: v })}
            deshabilitado={enviando}
          />
          <LosIngredientes id={id} token={token} sesionPerdida={sesionPerdida} lleva={b.lleva} revisado={revisado} quieto={enviando} buscador={buscador} alCambiar={(como) => setB((antes) => ({ ...antes, lleva: como(antes.lleva) }))} />
          <Campo
            id={`${id}-pasos`}
            etiqueta="Cómo se hace"
            opcional
            renglones={5}
            valor={b.pasos}
            maximo={TOPES.pasos * (TOPES.paso + 1)}
            error={queTienenLosPasos(b.pasos, b.pasosDeAntes)}
            ayuda={pasos === 0 ? 'Un paso por renglón. Podés pegarla entera: los números los pone BE.' : pasos === 1 ? 'Un paso por renglón. Va 1.' : `Un paso por renglón. Van ${pasos}.`}
            alCambiar={(v) => poner({ pasos: v })}
            deshabilitado={enviando}
          />
          <Campo etiqueta="De qué se trata" opcional renglones={2} valor={b.descripcion} maximo={TOPES.descripcion} alCambiar={(v) => poner({ descripcion: v })} deshabilitado={enviando} />
        </div>

        <aside className="be-armar__cuenta" aria-label="Una porción">
          <div className="be-armar__numeros" aria-busy={cuenta.contando || undefined}>
            <Porciones etiqueta="Cuántas porciones rinde" antes="Rinde" seEscribe valor={b.porciones} alPoner={(n) => (enviando ? undefined : poner({ porciones: n }))} />
            {porcion && cuenta.calculo ? (
              <>
                <div className="be-armar__plato">
                  <Plato porcion={porcion} />
                  <PorPorcion porcion={porcion} />
                </div>
                {pregunta.afuera > 0 ? <p className="be-nota">Es lo que suma hasta ahora: falta contar {pregunta.afuera === 1 ? 'un ingrediente' : `${pregunta.afuera} ingredientes`}.</p> : null}
                {cuenta.contando ? null : <LoQueFaltaContar calculo={cuenta.calculo} ingredientes={pregunta.cuentan} />}
                {peso !== null || entreEllas ? <p className="be-nota">{[peso === null ? null : `Una porción lleva ${numero(peso)} g de ingredientes, antes de cocinarla.`, entreEllas].filter(Boolean).join(' ')}</p> : null}
              </>
            ) : (
              <p className="be-nota">{cuenta.falla ? null : pregunta.pedido ? COPY_RECETAS.calculando : 'Con el primer ingrediente ves lo que aporta una porción.'}</p>
            )}
            {cuenta.falla ? <Falla texto={cuenta.falla} reintentar={cuenta.reintentar} /> : null}
          </div>
          <Pastillas
            etiqueta="Para qué comida"
            aLaVista
            ayuda={b.tipos.length === 0 ? `Sin elegir, queda «${NOMBRE_DE_SIN_TIPO}».` : 'Puede ser más de una.'}
            opciones={LOS_TIPOS.map((t) => ({ ...t, apagada: enviando }))}
            elegidas={b.tipos}
            alTocar={(t) => poner({ tipos: alternarTipo(b.tipos, t) })}
          />
          {corrige ? null : (
            <section className="be-armar__foto">
              <h3>
                Foto<small> (opcional)</small>
              </h3>
              <ElegirFoto id={`${id}-foto`} foto={foto} alCambiar={setFoto} faltaDeDonde={revisado && faltaDeDonde} guardando={enviando} />
            </section>
          )}
        </aside>
      </form>
    </Ventana>
  );
}

/** La cuenta de BE para lo que se lleva escrito: mientras llega la nueva, queda la de antes. `inicial`: la de la receta como se abrió. */
function useLaCuenta(token: string, sesionPerdida: SesionPerdida, pedido: ReturnType<typeof laPregunta>['pedido'], inicial: CalculoDeReceta | null) {
  const clave = pedido ? JSON.stringify(pedido) : null;
  const [de, setDe] = useState<{ readonly clave: string | null; readonly calculo: CalculoDeReceta | null; readonly falla: string | null }>({ clave: inicial ? clave : null, calculo: inicial, falla: null });
  const sabida = de.clave;
  useEffect(() => {
    if (clave === null || clave === sabida) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      const r = await api.calcularReceta(token, JSON.parse(clave));
      if (!vigente || sesionPerdida(r)) return;
      if (r.ok) setDe({ clave, calculo: r.datos.data, falla: null });
      else setDe({ clave, calculo: null, falla: esDeLaApi(r, 'CATALOG_REFERENCE_INVALID') ? COPY_RECETAS.ingredienteNoDisponible : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_RECETAS.soloNutricion : mensajeDeFallo(r) });
    }, PAUSA_DE_LA_CUENTA);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [clave, sabida, token, sesionPerdida]);
  return {
    calculo: de.calculo,
    contando: clave !== null && clave !== sabida,
    falla: clave !== null && clave === sabida ? de.falla : null,
    reintentar: () => setDe({ clave: null, calculo: null, falla: null }),
  };
}

type Hallados = { readonly texto: string; readonly alimentos: readonly ElementoEncontrado[] } | { readonly texto: string; readonly falla: string } | null;

function LosIngredientes({
  id,
  token,
  sesionPerdida,
  lleva,
  revisado,
  quieto,
  buscador,
  alCambiar,
}: {
  id: string;
  token: string;
  sesionPerdida: SesionPerdida;
  lleva: readonly Lleva[];
  revisado: boolean;
  quieto: boolean;
  buscador: RefObject<HTMLInputElement | null>;
  alCambiar: (como: (lleva: readonly Lleva[]) => readonly Lleva[]) => void;
}) {
  const ids = useMemo(() => [...new Set(lleva.map((i) => i.item.catalogItemId))].sort(), [lleva]);
  const { delCatalogo } = useLosAlimentos(token, ids, sesionPerdida);
  const composiciones = composicionesDe(ids, delCatalogo);
  const [texto, setTexto] = useState('');
  const [vez, setVez] = useState(0);
  const [hallados, setHallados] = useState<Hallados>(null);
  const [todosLosHallados, setTodosLosHallados] = useState(false);
  const buscado = usePausa(texto.trim(), PAUSA_DEL_BUSCADOR);
  useEffect(() => {
    setTodosLosHallados(false);
    if (!hayQueBuscar(buscado)) return setHallados(null);
    let vigente = true;
    void api.buscarEnCatalogo(token, buscado).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setHallados(r.ok ? { texto: buscado, alimentos: r.datos.data.filter((a) => a.available) } : { texto: buscado, falla: mensajeDeFallo(r) });
    });
    return () => {
      vigente = false;
    };
  }, [buscado, vez, token, sesionPerdida]);

  const sumar = (a: ElementoEncontrado) => {
    if (quieto) return;
    const clave = sumarUno(lleva, a, unidadDe(a.composition)).at(-1)!.clave;
    alCambiar((antes) => sumarUno(antes, a, unidadDe(a.composition)));
    setTexto('');
    setHallados(null);
    requestAnimationFrame(() => document.getElementById(`cuanto-${clave}`)?.focus());
  };
  /** Al quitar uno se va el botón que se tocó: se sigue en el buscador. */
  const quitar = (clave: number) => {
    if (quieto) return;
    alCambiar((antes) => antes.filter((x) => x.clave !== clave));
    requestAnimationFrame(() => buscador.current?.focus());
  };
  const enElBuscador = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.target !== buscador.current) return;
    // Nunca guarda la receta: suma el primero, si es de lo que está escrito.
    e.preventDefault();
    e.stopPropagation();
    if (hallados && 'alimentos' in hallados && hallados.texto === texto.trim() && hallados.alimentos[0]) sumar(hallados.alimentos[0]);
  };
  const enLaCantidad = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.target as HTMLElement).id.startsWith('cuanto-')) return;
    e.preventDefault();
    e.stopPropagation();
    buscador.current?.focus();
  };

  return (
    <section className="be-armar__lleva" aria-labelledby={`${id}-lleva`}>
      <h3 id={`${id}-lleva`}>
        Ingredientes<small> para toda la receta</small>
      </h3>
      {lleva.length > 0 ? (
        <ul className="be-armar__filas" onKeyDown={enLaCantidad}>
          {lleva.map((i) => {
            const { catalogItemId } = i.item;
            const suyo = delCatalogo(catalogItemId);
            // Con los valores de hoy solo si son los que cita la receta: si cambiaron, la cuenta de BE usa los de antes.
            const aporta = suyo && suyo.versionId === i.versionId ? loQueAportaUno(i, composiciones) : null;
            const { quantity } = itemDe(i);
            const base = suyo ? unidadDe(suyo.composition) : i.unidad === 'ml' ? 'ml' : 'g';
            const medidas = medidasDe(i.item, suyo?.householdMeasures ?? []);
            const cambiar = (como: Parameters<typeof cambiarUno>[2]) => (quieto ? undefined : alCambiar((antes) => cambiarUno(antes, i.clave, como)));
            const seDice = [i.medida && quantity ? `${numero(quantity.value)} ${quantity.unit}` : null, aporta ? sinCortar(totalEnUnaLinea(aporta)) : null].filter(Boolean).join(': ');
            return (
              <li key={i.clave}>
                <span className="be-plato__dibujo" aria-hidden="true">
                  <Icono nombre={iconoDelAlimento(suyo?.foodGroup ?? null)} tamano={18} />
                </span>
                <span className="be-armar__que">
                  <strong>{i.name}</strong>
                  {suyo?.retired || suyo === null ? <small data-falta="">Ya no está en el catálogo. Si BE no lo acepta, elegí otro.</small> : seDice ? <small>{seDice}</small> : null}
                </span>
                <Campo
                  id={`cuanto-${i.clave}`}
                  etiqueta={
                    <>
                      {i.medida ? conMayuscula(NOMBRE_DE_LA_MEDIDA[i.medida.kind].varias) : EN_QUE[i.unidad === 'ml' ? 'ml' : 'g']}
                      <span className="visualmente-oculto"> de {i.name}</span>
                    </>
                  }
                  unidad={i.medida ? undefined : i.unidad === 'ml' ? 'ml' : 'g'}
                  valor={i.cuanto}
                  maximo={8}
                  error={revisado || i.cuanto.trim() !== '' ? queTieneLaCantidad(i) : null}
                  alCambiar={(cuanto) => cambiar((x) => ({ ...x, cuanto }))}
                  deshabilitado={quieto}
                />
                <button type="button" className="be-redondo" aria-label={`Quitar ${i.name}`} onClick={() => quitar(i.clave)}>
                  <Icono nombre="cerrar" tamano={18} />
                </button>
                <div className="be-armar__como">
                  <div id={`pesa-${i.clave}`}>
                    <Segmento etiqueta={`Cómo se pesa: ${i.name}`} valor={(i.item.preparationState ?? '') as EstadoDePreparacion} opciones={ESTADOS} alElegir={(v) => cambiar((x) => conPreparacion(x, v))} />
                    {revisado && i.item.preparationState === null ? (
                      <p className="be-campo__error" role="alert">
                        <Icono nombre="aviso" tamano={15} />
                        {FALTA_COMO_SE_PESA}
                        <span className="visualmente-oculto"> {i.name}</span>
                      </p>
                    ) : null}
                  </div>
                  {medidas.length > 0 || i.unidad !== base ? (
                    <Segmento
                      etiqueta={`En qué se mide: ${i.name}`}
                      valor={enQueVa(i)}
                      opciones={[
                        { valor: base as string, texto: EN_QUE[base] },
                        // Vino en la otra: se ve, y se la puede dejar. BE no convierte entre las dos.
                        ...(i.unidad === base ? [] : [{ valor: i.unidad as string, texto: EN_QUE[i.unidad === 'ml' ? 'ml' : 'g'] }]),
                        ...medidas.map((m) => ({ valor: m.kind as string, texto: conMayuscula(NOMBRE_DE_LA_MEDIDA[m.kind].varias), detalle: equivalenciaEnPalabras(m, base === 'ml' ? '100ml' : '100g') })),
                      ]}
                      alElegir={(v) => cambiar((x) => enQueSeMide(conSuUnidad(x, base), v, medidas, base))}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {lleva.length >= TOPES.ingredientes ? (
        <p className="be-nota">Una receta lleva hasta {TOPES.ingredientes} ingredientes.</p>
      ) : (
        <div id={`${id}-buscador`} className="be-armar__buscar" onKeyDown={enElBuscador}>
          <Buscar etiqueta="Buscar un ingrediente" ayuda={lleva.length > 0 ? 'Sumar otro ingrediente' : 'Buscá el primer ingrediente'} texto={texto} alEscribir={setTexto} referencia={buscador} />
          {revisado && lleva.length === 0 ? (
            <p className="be-campo__error" role="alert">
              <Icono nombre="aviso" tamano={15} />
              {COPY_RECETAS.sinIngredientes}
            </p>
          ) : null}
          <p className="visualmente-oculto" role="status">
            {hallados && 'alimentos' in hallados && hallados.alimentos.length > 0 ? `${numero(hallados.alimentos.length)} para «${hallados.texto}». Enter suma ${hallados.alimentos[0]!.name}.` : ''}
          </p>
          {hallados && 'falla' in hallados ? <Falla texto={hallados.falla} reintentar={() => setVez((v) => v + 1)} /> : null}
          {hallados && 'alimentos' in hallados ? (
            hallados.alimentos.length > 0 ? (
              <>
              <ul className="be-alimentos be-alimentos--para-elegir">
                {hallados.alimentos.slice(0, todosLosHallados ? undefined : SE_MUESTRAN).map((a) => (
                  <li key={a.catalogItemId}>
                    <button type="button" onClick={() => sumar(a)}>
                      <LoQueTrae nombre={conElOtroNombre(a.name, a.matchedAlternativeName)} composicion={a.composition} icono={iconoDelAlimento(a.foodGroup)} origen={origenEnElCatalogo(a, dia).breve} />
                    </button>
                  </li>
                ))}
              </ul>
              {hallados.alimentos.length > SE_MUESTRAN && !todosLosHallados ? (
                <button type="button" className="be-boton be-boton--quieto be-boton--compacto be-armar__mas" onClick={() => setTodosLosHallados(true)}>
                  Ver los {numero(hallados.alimentos.length)}
                </button>
              ) : null}
              </>
            ) : (
              <p className="be-nota" role="status">No hay ninguno con «{hallados.texto}». Podés cargarlo en Alimentos y volver a buscarlo acá.</p>
            )
          ) : null}
        </div>
      )}
      {lleva.length > 0 ? <p className="be-nota">{COPY_RECETAS.avisoDeCantidades}</p> : null}
    </section>
  );
}
