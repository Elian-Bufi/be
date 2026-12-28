'use client';

/**
 * Sumar una opción a una comida, de donde salga:
 * - **Una receta,** del Recetario de BE o tuya: entra con sus alimentos para una porción. Primero, las que son para esa comida.
 * - **Un plato de otra comida** del plan: entra una copia, y cambiar una no toca la otra.
 * - **Una comida habitual:** entran todos sus platos, cada uno como una opción.
 * - **Un plato que se arma acá,** con alimentos.
 */
import { COPY_HABITUALES, numero, type ComidaHabitual, type RecetaDeLaLista } from '@be/domain';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { useLosAlimentos } from '../../datos/comidas';
import { useLasComidasHabituales } from '../../datos/habituales';
import { textoDelPorQue, type PorQueNo, type SesionPerdida } from '../../datos/usar-estante';
import { Buscar } from '../../piezas/buscar';
import { Campo } from '../../piezas/campo';
import { loBuscado, loDice } from '../../piezas/como-se-busca';
import { Falla } from '../../piezas/falla';
import type { FotoDelPlato } from '../../piezas/foto';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { ConLetras, DibujoDelPlato } from '../../plantillas/comidas/instrumentos';
import { enOpciones, rangoCortito } from '../../plantillas/comidas/lectura';
import { alimentosDeLasComidas, leerComidaHabitual } from '../../plantillas/habituales/lectura';
import { encontrar, juntar, type UnaReceta as UnaRecetaLeida } from '../../recetas/lectura';
import { deUnaHabitual, deUnaReceta, esPara, loQueYaNoEsta, type Candidato, type LoQueEntra } from './candidatos';
import { queCuidar, queNoSeSabe } from './cuidado';
import { LARGOS, type Opcion } from './estructura';
import type { LoSuyo } from './lo-que-contesto';
import { leGustaLoQueLleva } from './lo-que-dijo';
import { Cuidar, LoQueFaltaSaber, TarjetaDelPlato, TarjetasQueVienen } from './tarjeta';

const DE_A = 12;
const COMO = [
  { valor: 'receta', texto: 'Una receta' },
  { valor: 'otra', texto: 'De otra comida' },
  { valor: 'habitual', texto: 'Una habitual' },
  { valor: 'armarla', texto: 'Con alimentos' },
] as const;

export interface LasRecetasQueHay {
  readonly deBe: readonly RecetaDeLaLista[];
  readonly tuyas: readonly RecetaDeLaLista[];
  readonly leyendo: boolean;
  /** Por qué falta alguna de las dos listas. */
  readonly falta: PorQueNo | null;
  readonly releer: () => void;
}

export interface DondeSeElige {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly recetas: LasRecetasQueHay;
  readonly fotoDe: (recipeId: string) => FotoDelPlato | null;
  /** Lo que la persona contestó: lo que no puede o no come, y si se pudo leer. */
  readonly suyo: LoSuyo;
  /** Si esa comida ya lo tiene. */
  readonly yaEsta: (o: Opcion) => boolean;
  /** Los platos de las demás comidas del plan. */
  readonly otras: readonly Candidato[];
}

export function VentanaDeSumarOpcion({
  comida,
  libres,
  alSumarReceta,
  alTraer,
  alUsarHabitual,
  alArmar,
  alCerrar,
  ...de
}: DondeSeElige & {
  comida: string;
  /** Cuántas opciones le entran todavía. */
  libres: number;
  alSumarReceta: (r: RecetaDeLaLista) => void;
  alTraer: (c: Candidato) => void;
  alUsarHabitual: (h: ComidaHabitual, que: LoQueEntra) => void;
  /** Con ese nombre, y a cargarle los alimentos. */
  alArmar: (nombre: string) => void;
  alCerrar: () => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [como, setComo] = useState<(typeof COMO)[number]['valor']>('receta');
  const [nombre, setNombre] = useState('');
  const [falta, setFalta] = useState(false);
  const armar = () => {
    if (nombre.trim() === '') return setFalta(true);
    alCerrar();
    alArmar(nombre);
  };
  /** Se elige una y se cierra. */
  const y =
    <A extends unknown[]>(hacer: (...a: A) => void) =>
    (...a: A) => {
      alCerrar();
      hacer(...a);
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
        {como === 'armarla' ? null : <LoQueFaltaSaber suyo={de.suyo} />}
        {como === 'receta' ? <UnaReceta comida={comida} campo={campo} alElegir={y(alSumarReceta)} {...de} /> : null}
        {como === 'otra' ? <DeOtraComida alElegir={y(alTraer)} {...de} /> : null}
        {como === 'habitual' ? <UnaHabitual libres={libres} alElegir={y(alUsarHabitual)} {...de} /> : null}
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
        ) : null}
      </div>
    </Ventana>
  );
}

const VerMas = ({ cuantas, alVer }: { cuantas: number; alVer: () => void }) =>
  cuantas > 0 ? (
    <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={alVer}>
      Ver {numero(cuantas)} más
    </button>
  ) : null;

// ─── Una receta ──────────────────────────────────────────────────────────────────────────────

function UnaReceta({ token, sesionPerdida, recetas, fotoDe, suyo: { cuidar, dijo }, yaEsta, comida, campo, alElegir }: DondeSeElige & { comida: string; campo: RefObject<HTMLInputElement | null>; alElegir: (r: RecetaDeLaLista) => void }) {
  const [texto, setTexto] = useState('');
  const [hasta, setHasta] = useState(DE_A);
  const todas = useMemo(() => juntar(recetas.deBe, recetas.tuyas), [recetas.deBe, recetas.tuyas]);
  const lista = useMemo(() => {
    const { encontrados } = encontrar(todas, texto);
    if (texto.trim() !== '') return encontrados;
    // Primero, las de esa comida; entre ellas, las que llevan lo que dijo que le gusta y nada de lo que no come.
    const lugar = (r: UnaRecetaLeida): number => {
      const { lleva } = deUnaReceta(r, () => null);
      return (esPara(r, comida) ? 0 : 2) + (leGustaLoQueLleva(lleva, dijo) !== null && queCuidar(lleva, cuidar) === null ? 0 : 1);
    };
    return encontrados.map((r) => ({ r, n: lugar(r) })).sort((a, b) => a.n - b.n).map(({ r }) => r);
  }, [todas, texto, comida, dijo, cuidar]);
  // De qué grupo es cada ingrediente de las que se ven: sin eso, su estilo no marca una receta que lleva carne.
  const ingredientes = useMemo(() => (cuidar.afuera.length > 0 ? [...new Set(lista.slice(0, hasta).flatMap((r) => r.receta.ingredients.map((x) => x.catalogItemId)))].sort() : []), [cuidar.afuera, lista, hasta]);
  const alimentos = useLosAlimentos(token, ingredientes, sesionPerdida);
  const { delCatalogo } = alimentos;
  return (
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
      {alimentos.estado === 'falla' && alimentos.motivo ? <Falla texto={textoDelPorQue(alimentos.motivo, 'qué lleva cada receta')} reintentar={alimentos.releer} /> : null}
      {lista.length > 0 ? (
        <ul className="be-mesacom-recetas">
          {lista.slice(0, hasta).map((r) => {
            const c = deUnaReceta(r, (id) => delCatalogo(id)?.foodGroup ?? null);
            return <TarjetaDelPlato key={r.recipeId} plato={c} foto={fotoDe(r.recipeId)} ojo={queCuidar(c.lleva, cuidar)} duda={alimentos.estado === 'cargando' ? 'Mirando qué lleva…' : queNoSeSabe(c.lleva, cuidar)} gusta={leGustaLoQueLleva(c.lleva, dijo)} yaEsta={yaEsta(c.opcion)} alElegir={() => alElegir(r.receta)} />;
          })}
        </ul>
      ) : recetas.leyendo ? (
        <TarjetasQueVienen />
      ) : texto.trim() !== '' ? (
        <p className="be-nota">No hay ninguna con «{texto.trim()}». La podés armar con alimentos.</p>
      ) : null}
      <VerMas cuantas={lista.length - hasta} alVer={() => setHasta(hasta + DE_A)} />
    </>
  );
}

// ─── Uno de otra comida ──────────────────────────────────────────────────────────────────────

function DeOtraComida({ otras, fotoDe, suyo: { cuidar }, yaEsta, alElegir }: DondeSeElige & { alElegir: (c: Candidato) => void }) {
  const [texto, setTexto] = useState('');
  const [hasta, setHasta] = useState(DE_A);
  const buscado = loBuscado(texto);
  const lista = buscado.length === 0 ? otras : otras.filter((c) => loDice([c.nombre, c.de ?? '', ...c.lleva.map((x) => x.name)].join(' '), buscado));
  if (otras.length === 0) return <p className="be-vacio">Las demás comidas del plan todavía no tienen platos.</p>;
  return (
    <>
      {otras.length > DE_A ? (
        <Buscar
          etiqueta="Buscar un plato del plan"
          ayuda="Buscar por nombre, por lo que lleva o por comida"
          texto={texto}
          alEscribir={(t) => {
            setTexto(t);
            setHasta(DE_A);
          }}
        />
      ) : null}
      <p className="be-nota">Entra una copia: cambiar una no toca la otra.</p>
      {lista.length > 0 ? (
        <ul className="be-mesacom-recetas">
          {lista.slice(0, hasta).map((c) => (
            <TarjetaDelPlato key={c.clave} plato={c} foto={c.recipeId ? fotoDe(c.recipeId) : null} ojo={queCuidar(c.lleva, cuidar)} duda={queNoSeSabe(c.lleva, cuidar)} yaEsta={yaEsta(c.opcion)} alElegir={() => alElegir(c)} />
          ))}
        </ul>
      ) : (
        <p className="be-nota">No hay ninguno con «{texto.trim()}».</p>
      )}
      <VerMas cuantas={lista.length - hasta} alVer={() => setHasta(hasta + DE_A)} />
    </>
  );
}

// ─── Una comida habitual ─────────────────────────────────────────────────────────────────────

function UnaHabitual({ token, sesionPerdida, suyo: { cuidar }, libres, alElegir }: DondeSeElige & { libres: number; alElegir: (h: ComidaHabitual, que: LoQueEntra) => void }) {
  const { lectura, releer } = useLasComidasHabituales(token, sesionPerdida);
  const habituales = lectura.tipo === 'lista' ? lectura.valor : null;
  const ids = useMemo(() => alimentosDeLasComidas(habituales ?? []).sort(), [habituales]);
  const { delCatalogo, estado } = useLosAlimentos(token, ids, sesionPerdida);
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'tus comidas habituales')} reintentar={releer} />;
  if (!habituales) return <TarjetasQueVienen />;
  if (habituales.length === 0) return <p className="be-vacio">Todavía no guardaste ninguna. Se guardan desde los tres puntos de una comida, con «Guardarla como habitual».</p>;
  return (
    <ul className="be-mesacom-recetas">
      {habituales.map((h) => {
        const { rango, promedio, opciones } = leerComidaHabitual(h, delCatalogo).comidas[0]!;
        const que = deUnaHabitual(h, libres);
        const da = rangoCortito(rango.energyKcal);
        const lleva = que.platos.flatMap((o) => o.items.map((it) => ({ name: que.nombres[it.catalogItemId] ?? '', group: delCatalogo(it.catalogItemId)?.foodGroup ?? null })));
        const ojo = queCuidar(lleva, cuidar);
        const duda = estado === 'cargando' ? 'Mirando qué lleva…' : queNoSeSabe(lleva, cuidar);
        const noVa = h.structure.prescriptionMode === 'EXCHANGE_PORTIONS' ? 'Está en porciones de intercambio: todavía no se puede usar' : que.platos.length === 0 ? 'Sus alimentos ya no están en el catálogo' : null;
        return (
          <li key={h.presetId}>
            <button type="button" disabled={noVa !== null} onClick={() => alElegir(h, que)}>
              <DibujoDelPlato opcion={{ grupos: opciones[0]?.grupos ?? [] }} grande />
              <span>
                <strong>{h.name}</strong>
                {da ? (
                  <span className="be-mesacom-recetas__trae">
                    <b>{da} kcal</b>
                    <ConLetras de={(n) => promedio[n]} />
                  </span>
                ) : null}
                <small>
                  {noVa ??
                    [
                      opciones.length > 1 ? enOpciones(opciones.length) : COPY_HABITUALES.alimentos(h.itemCount),
                      h.copiedQuantities ? null : 'sin cantidades',
                      loQueYaNoEsta(que),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                </small>
                {ojo ? <Cuidar ojo={ojo} /> : null}
                {duda && noVa === null ? <small>{duda}</small> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
