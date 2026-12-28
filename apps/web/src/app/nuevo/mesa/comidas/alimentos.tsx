'use client';

/**
 * Lo de adentro de un plato: sus alimentos, cuánto de cada uno y cómo se pesa, con lo que suma a la vista mientras se escribe. Se
 * trabaja sobre una copia: recién al guardarla cambia el plan, y es un solo paso para deshacer. Si es de una receta, el cambio es solo
 * para esta persona: la receta queda como está.
 */
import { equivalenciaEnPalabras, ETIQUETA_DE_PREPARACION, iconoDelAlimento, NOMBRE_DE_LA_MEDIDA, numero, type ElementoEncontrado, type EstadoDePreparacion } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { mensajeDeFallo } from '../../../../lib/intento';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { totalEnUnaLinea } from '../../../pro/advisees/nutrition/rangos';
import { TOPES_DE_NUTRICION as TOPES } from '../../../pro/advisees/topes-del-plan';
import { unidadDe } from '../../alimentos/lectura';
import type { SesionPerdida } from '../../datos/usar-estante';
import { Buscar } from '../../piezas/buscar';
import { Campo } from '../../piezas/campo';
import { conElOtroNombre } from '../../piezas/como-se-busca';
import { Falla } from '../../piezas/falla';
import { Segmento } from '../../piezas/segmento';
import { usePausa } from '../../piezas/usar-pausa';
import { Cancelar, Ventana } from '../../piezas/ventana';
import type { AlimentosDelCatalogo } from '../../plantillas/comidas/lectura';
import { LoQueTrae } from '../../plantillas/habituales/alimentos';
import { queCuidar, type LoQueSeCuida } from './cuidado';
import { LARGOS, type Opcion } from './estructura';
import { composicionesDe } from './lectura';
import { conNota, conPreparacion, conSuUnidad, enOtraMedida, enQueVa, filasDe, itemDe, LARGO_DE_LA_NOTA, loQueAporta, loQueSuman, medidasDe, queTiene, sumarFila, type Fila } from './plato';

const SE_MUESTRAN = 6;
const ESTADOS = (['RAW', 'COOKED', 'AS_PURCHASED'] as const).map((valor) => ({ valor, texto: valor === 'AS_PURCHASED' ? 'Como viene' : ETIQUETA_DE_PREPARACION[valor] }));
const EN_QUE = { g: 'Gramos', ml: 'Mililitros', unit: 'Unidades' } as const;
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
/** «Gramos», «Tazas»: lo que se está escribiendo. */
const loQueSeEscribe = (f: Fila): string => (f.medida ? conMayuscula(NOMBRE_DE_LA_MEDIDA[f.medida.kind].varias) : EN_QUE[f.unidad]);

type Hallados = { readonly texto: string; readonly alimentos: readonly ElementoEncontrado[] } | { readonly texto: string; readonly falla: string } | null;

export function VentanaDeLosAlimentos({
  token,
  sesionPerdida,
  comida,
  opcion,
  deReceta,
  nombres,
  delCatalogo,
  cuidar,
  alGuardar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  /** «Almuerzo». */
  comida: string;
  opcion: Opcion;
  deReceta: boolean;
  nombres: Readonly<Record<string, string>>;
  delCatalogo: AlimentosDelCatalogo;
  /** Lo que la persona no puede o no come. */
  cuidar: LoQueSeCuida;
  /** `cambio`: la opción es otra que la que se abrió. */
  alGuardar: (cambio: { readonly label: string; readonly items: Opcion['items'] }, nombresNuevos: Readonly<Record<string, string>>) => 'listo' | 'ya-no-esta' | 'cambio';
  alCerrar: () => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(opcion.label);
  const [nuevos, setNuevos] = useState<ReadonlyMap<string, ElementoEncontrado>>(new Map());
  const conocido: AlimentosDelCatalogo = (id) => {
    const n = nuevos.get(id);
    return n ? { ...n, retired: false } : delCatalogo(id);
  };
  const [escritas, setFilas] = useState<readonly Fila[]>(() => filasDe(opcion.items, () => 'g'));
  const [abiertas] = useState(escritas);
  const suUnidad = (id: string) => {
    const c = conocido(id)?.composition;
    return c ? unidadDe(c) : null;
  };
  const filas = escritas.map((f) => conSuUnidad(f, suUnidad(f.item.catalogItemId)));
  const [revisado, setRevisado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  /** A los que se les está por escribir una nota. */
  const [conSuNota, setConSuNota] = useState<ReadonlySet<number>>(new Set());
  const [vez, setVez] = useState(0);
  const [hallados, setHallados] = useState<Hallados>(null);
  const buscado = usePausa(texto.trim(), PAUSA_DEL_BUSCADOR);
  useEffect(() => {
    if (!hayQueBuscar(buscado)) return setHallados(null);
    let vigente = true;
    void api.buscarEnCatalogo(token, buscado).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setHallados(r.ok ? { texto: buscado, alimentos: r.datos.data } : { texto: buscado, falla: mensajeDeFallo(r) });
    });
    return () => {
      vigente = false;
    };
  }, [buscado, vez, token, sesionPerdida]);

  const composiciones = composicionesDe(
    filas.map((f) => f.item.catalogItemId),
    conocido,
  );
  const { total, afuera } = loQueSuman(filas, composiciones);
  const comoSeLlama = (id: string): string => nuevos.get(id)?.name ?? nombres[id] ?? 'Un alimento';
  const cambio = nombre !== opcion.label || escritas !== abiertas;
  const cambiar = (clave: number, como: (f: Fila) => Fila) => setFilas((x) => x.map((f) => (f.clave === clave ? como(f) : f)));

  const sumar = (a: ElementoEncontrado) => {
    const siguen = sumarFila(filas, a.catalogItemId, unidadDe(a.composition));
    setNuevos((x) => new Map(x).set(a.catalogItemId, a));
    setFilas(siguen);
    setTexto('');
    setHallados(null);
    setError(null);
    const { clave } = siguen.at(-1)!;
    requestAnimationFrame(() => document.getElementById(`alimento-${clave}`)?.focus());
  };
  const guardar = () => {
    setRevisado(true);
    if (nombre.trim() === '') return document.getElementById('nombre-del-plato')?.focus();
    const mal = filas.find((f) => queTiene(f) !== null);
    if (mal) return document.getElementById(`alimento-${mal.clave}`)?.focus();
    // Sin leer el catálogo no se sabe si va en gramos o en mililitros.
    const sinUnidad = filas.find((f) => !f.item.quantity && f.cuanto.trim() !== '' && suUnidad(f.item.catalogItemId) === null);
    if (sinUnidad) return setError(`Todavía no se leyó cómo se mide ${comoSeLlama(sinUnidad.item.catalogItemId)}. Probá de nuevo en un momento.`);
    // Vacía, BE volvería a armarla con la porción de la receta: no es lo que se pidió.
    if (deReceta && filas.length === 0) return setError('Dejale al menos un alimento. Si no va más, quitá la opción.');
    const como = alGuardar({ label: nombre.trim(), items: filas.map((f) => ({ ...itemDe(f), note: f.item.note?.trim() || null })) }, Object.fromEntries([...nuevos.values()].map((a) => [a.catalogItemId, a.name])));
    if (como === 'ya-no-esta') return setError('Esa opción ya no está en el plan: cambió en otra pestaña.');
    if (como === 'cambio') return setError('Este plato cambió en otra pestaña y acá ves el de antes. Cerrá esta ventana y volvé a abrirlo para seguir desde lo último.');
    alCerrar();
  };

  return (
    <Ventana
      titulo={`Los alimentos de «${opcion.label}»`}
      bajada={deReceta ? `${comida}. Lo que cambies acá es solo para esta persona: la receta queda como está.` : comida}
      ancho="grande"
      enfocar={filas.length === 0 ? campo : undefined}
      sinGuardar={cambio ? 'los cambios de este plato' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" onClick={guardar}>
            Guardar el plato
          </button>
        </>
      }
    >
      <div className="be-mesacom-plato">
        <Campo id="nombre-del-plato" etiqueta="Nombre" valor={nombre} maximo={LARGOS.opcion} error={revisado && nombre.trim() === '' ? 'Falta el nombre.' : null} alCambiar={setNombre} />
        {error ? <Falla texto={error} /> : null}
        {filas.length > 0 ? (
          <ul className="be-mesacom-plato__filas" aria-label="Los alimentos">
            {filas.map((f) => {
              const id = f.item.catalogItemId;
              const que = comoSeLlama(id);
              const suyo = loQueAporta(f, composiciones);
              const cuanto = itemDe(f).quantity;
              const seEscribe = !!f.item.note || conSuNota.has(f.clave);
              const [base, medidas] = [suUnidad(id) ?? (f.unidad === 'ml' ? 'ml' : 'g'), medidasDe(f.item, conocido(id)?.householdMeasures ?? [])];
              const ojo = queCuidar([{ name: que, group: conocido(id)?.foodGroup ?? null }], cuidar);
              return (
                <li key={f.clave}>
                  <span className="be-plato__dibujo" aria-hidden="true">
                    <Icono nombre={iconoDelAlimento(conocido(id)?.foodGroup ?? null)} tamano={18} />
                  </span>
                  <span className="be-mesacom-plato__que">
                    <strong>{que}</strong>
                    <small>{f.medida && cuanto ? `${numero(cuanto.value)} ${cuanto.unit}: ` : ''}{suyo ? totalEnUnaLinea(suyo) : cuanto === null ? 'Sin cantidad' : conocido(id) === undefined ? 'Leyendo qué aporta…' : 'Sin dato de lo que aporta'}</small>
                    {ojo ? (
                      <span className="be-mesacom-cuidado" data-serio={ojo.serio ? '' : undefined}>
                        <Icono nombre={ojo.serio ? 'aviso' : 'info'} tamano={15} />
                        {ojo.texto}
                      </span>
                    ) : null}
                  </span>
                  <Campo
                    id={`alimento-${f.clave}`}
                    etiqueta={
                      <>
                        {loQueSeEscribe(f)}
                        <span className="visualmente-oculto"> de {que}</span>
                      </>
                    }
                    unidad={f.unidad === 'unit' || f.medida ? undefined : f.unidad}
                    valor={f.cuanto}
                    maximo={8}
                    error={queTiene(f)}
                    alCambiar={(cuanto) => cambiar(f.clave, (x) => ({ ...x, cuanto }))}
                  />
                  <Segmento etiqueta={`Cómo se pesa: ${que}`} valor={(f.item.preparationState ?? '') as EstadoDePreparacion} opciones={ESTADOS} alElegir={(v) => cambiar(f.clave, (x) => conPreparacion(x, v))} />
                  <span className="be-mesacom-plato__acciones">
                    {seEscribe ? null : (
                      <button
                        type="button"
                        className="be-redondo"
                        aria-label={`Escribir una nota en ${que}`}
                        onClick={() => {
                          setConSuNota(new Set([...conSuNota, f.clave]));
                          requestAnimationFrame(() => document.getElementById(`nota-${f.clave}`)?.focus());
                        }}
                      >
                        <Icono nombre="texto" tamano={18} />
                      </button>
                    )}
                    <button type="button" className="be-redondo" aria-label={`Quitar ${que}`} onClick={() => setFilas(filas.filter((x) => x.clave !== f.clave))}>
                      <Icono nombre="cerrar" tamano={18} />
                    </button>
                  </span>
                  {medidas.length > 0 ? (
                    <Segmento
                      className="be-mesacom-plato__en"
                      etiqueta={`En qué se mide: ${que}`}
                      valor={enQueVa(f)}
                      opciones={[
                        { valor: base, texto: EN_QUE[base] },
                        ...(f.item.quantity?.unit === 'unit' ? [{ valor: 'unit', texto: EN_QUE.unit }] : []),
                        ...medidas.map((m) => ({ valor: m.kind as string, texto: conMayuscula(NOMBRE_DE_LA_MEDIDA[m.kind].varias), detalle: equivalenciaEnPalabras(m, base === 'ml' ? '100ml' : '100g') })),
                      ]}
                      alElegir={(v) => {
                        const medida = medidas.find((m) => m.kind === v) ?? null;
                        cambiar(f.clave, (x) => enOtraMedida(conSuUnidad(x, base), medida, v === 'unit' ? 'unit' : base));
                      }}
                    />
                  ) : null}
                  {seEscribe ? (
                    <div className="be-mesacom-plato__nota">
                      <Campo
                        id={`nota-${f.clave}`}
                        etiqueta={
                          <>
                            Nota para la persona<span className="visualmente-oculto"> en {que}</span>
                          </>
                        }
                        valor={f.item.note ?? ''}
                        maximo={LARGO_DE_LA_NOTA}
                        alCambiar={(t) => cambiar(f.clave, (x) => conNota(x, t))}
                        alSalir={() => setConSuNota(new Set([...conSuNota].filter((x) => x !== f.clave)))}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        <p className="be-mesacom-plato__suma" role="status">
          {total ? (
            <>
              <b>
                {afuera > 0 ? 'Al menos ' : ''}
                {totalEnUnaLinea(total)}
              </b>
              {afuera > 0 ? <small>{afuera === 1 ? 'Falta contar uno' : `Falta contar ${afuera}`}, sin cantidad o sin dato.</small> : null}
            </>
          ) : filas.length > 0 ? (
            <small>Con la primera cantidad ves cuánto suma.</small>
          ) : null}
        </p>
        {filas.length >= TOPES.items ? (
          <p className="be-nota">Un plato lleva hasta {TOPES.items} alimentos.</p>
        ) : (
          <>
            <Buscar etiqueta="Buscar un alimento" ayuda={filas.length > 0 ? 'Sumar otro alimento' : 'Qué lleva el plato'} texto={texto} alEscribir={setTexto} referencia={campo} />
            {hallados && 'falla' in hallados ? <Falla texto={hallados.falla} reintentar={() => setVez((v) => v + 1)} /> : null}
            {hallados && 'alimentos' in hallados ? (
              hallados.alimentos.length > 0 ? (
                <ul className="be-alimentos be-alimentos--para-elegir">
                  {hallados.alimentos.slice(0, SE_MUESTRAN).map((a) => {
                    const ojo = queCuidar([{ name: a.name, group: a.foodGroup ?? null }], cuidar);
                    return (
                    <li key={a.catalogItemId}>
                      <button type="button" onClick={() => sumar(a)}>
                        <LoQueTrae nombre={conElOtroNombre(a.name, a.matchedAlternativeName)} composicion={a.composition} icono={iconoDelAlimento(a.foodGroup)} />
                        {ojo ? (
                          <span className="be-mesacom-cuidado" data-serio={ojo.serio ? '' : undefined}>
                            <Icono nombre={ojo.serio ? 'aviso' : 'info'} tamano={15} />
                            {ojo.texto}
                          </span>
                        ) : null}
                      </button>
                    </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="be-nota">No hay ninguno con «{hallados.texto}».</p>
              )
            ) : null}
          </>
        )}
      </div>
    </Ventana>
  );
}
