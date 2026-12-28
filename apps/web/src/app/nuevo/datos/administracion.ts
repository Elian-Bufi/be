'use client';

/**
 * Lo que se lee en Administración. Cada cosa queda en su estante mientras dura esa sesión, que no es la del espacio profesional.
 * - **Al llegar a una página se vuelve a leer,** con lo anterior a la vista: la cola la mueve más de una persona a la vez.
 * - **Cuando algo cambia** (`algoCambio`), se vuelve a leer todo lo que está a la vista: la cuenta de la barra, la lista y lo abierto
 *   dicen siempre lo mismo.
 * - **Lo que espera se lee entero** (hasta 200 de cada cosa): se cuenta y se ordena. Lo resuelto, de a una hoja.
 */
import type { AlimentoDeBeAdministrado, AlimentoParaRevisar, AlimentoVerificado, Alcance, CuentasPorAreaResponse, DetalleDeIncidenciaResponse, DisponibilidadEnElRecetario, EjercicioDeAdministracion, EntradaDelHistorialAdministrativo, EstadoDeIncidencia, EstadoDePropuesta, EstadoEnElCatalogoDeAlimentos, EstadoDeSesionAdministrativaResponse, FichaDeProfesionalResponse, GrupoDeAlimento, GrupoDeParecidos, IncidenciaAdministrativa, OrigenDeAlimentoDeBe, PedidoParaSerProfesionalAdministrativo, PlantillaDeBeParaAdministrar, ProfesionalDeLaLista, PropuestaParaRevisar, RecetaDelRecetarioAdministrada, ResultadoAdministrativo, SituacionDeArea, CategoriaDeIncidencia } from '@be/domain';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { apiAdministrativa as api } from '../../../lib/api-administrativa';
import type { Cuantos, PedidoDeDatos } from '../administracion/cola';
import { usePedir } from '../administracion/usar-pedir';
import type { EnElEstante, Estante } from './estante';
import { leerHojas, type EnHojas, type Hoja, type LeerUnaHoja } from './hojas';
import { estanteDeLaApi, porQueNo, useDelEstante, useSigueAca, type PorQueNo } from './usar-estante';

const DE_A = 50;
/** Las hojas de lo que espera: hasta 200, para contarlo y ordenarlo. */
const LO_QUE_ESPERA = 4;

// ─── Lo que cambió ─────────────────────────────────────────────────────────────────────────────

let cambios = 0;
const oyentes = new Set<() => void>();
/** Después de guardar algo, o al volver a la pestaña: lo que está a la vista se vuelve a leer. */
export function algoCambio(): void {
  cambios += 1;
  for (const o of [...oyentes]) o();
}
const escuchar = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};
const useCambios = (): number => useSyncExternalStore(escuchar, () => cambios, () => 0);
/** Si algo cambió mientras viajaba la lectura, puede ser de antes: se lee otra vez. */
async function deAhora<R>(leer: () => Promise<R>): Promise<R> {
  for (;;) {
    const van = cambios;
    const r = await leer();
    if (van === cambios) return r;
  }
}

// ─── Cómo se lee ───────────────────────────────────────────────────────────────────────────────

const estantes: { readonly olvidar: () => void }[] = [];
const nuevoEstante = <V>(): Estante<V, PorQueNo> => {
  const estante = estanteDeLaApi<V>(2);
  estantes.push(estante);
  return estante;
};
alSalirDeLaSesion(() => estantes.forEach((e) => e.olvidar()), ['administracion']);

/** Una sola cosa, por su clave. Con `null` no se pide. */
function useUna<V>(estante: Estante<V, PorQueNo>, clave: string | null, una: (token: string, clave: string) => Promise<ResultadoAdministrativo<{ readonly data: V }>>) {
  const pedir = usePedir();
  const vuelta = useCambios();
  // `vuelta` no se usa adentro: que cambie es lo que hace volver a leer.
  const leer = useCallback(async () => {
    const r = await deAhora(() => pedir((token) => una(token, clave ?? '')));
    return r === null ? null : r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedir, una, clave, vuelta]);
  return useDelEstante(estante, clave, leer, 'de-nuevo');
}

export interface UnaLista<T> {
  readonly lectura: EnElEstante<EnHojas<T>, PorQueNo>;
  readonly releer: () => void;
  readonly verMas: () => void;
  readonly trayendo: 'no' | 'si' | 'falla';
}

/** Una lista de a hojas, por su clave: lo que se mira de ella (`RECEIVED`, `NUTRICION|PENDING_REVIEW|ana`). */
function useLista<T>(estante: Estante<EnHojas<T>, PorQueNo>, clave: string | null, una: (token: string, clave: string, cursor: string | undefined) => Promise<ResultadoAdministrativo<Hoja<T>>>, cual: (t: T) => string, hojas = 1): UnaLista<T> {
  const pedir = usePedir();
  const vuelta = useCambios();
  const sigueAca = useSigueAca();
  const [mas, setMas] = useState<{ readonly de: string | null; readonly como: 'si' | 'falla' } | null>(null);
  const unaHoja = useCallback<LeerUnaHoja<T, PorQueNo>>(
    async (cursor) => {
      const r = await pedir((token) => una(token, clave ?? '', cursor ?? undefined));
      return r === null ? null : r.ok ? { tipo: 'hoja', hoja: r.datos } : { tipo: 'falla', motivo: porQueNo(r) };
    },
    [pedir, una, clave],
  );
  const leer = useCallback(() => {
    const hay = clave === null ? undefined : estante.ver(clave);
    return deAhora(() => leerHojas(unaHoja, Math.max(hojas, hay?.tipo === 'lista' ? hay.valor.hojas : 0), cual));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estante, clave, unaHoja, hojas, cual, vuelta]);
  const { lectura, releer } = useDelEstante(estante, clave, leer, 'de-nuevo');
  const verMas = useCallback(async () => {
    const hay = clave === null ? undefined : estante.ver(clave);
    if (clave === null || hay?.tipo !== 'lista' || !hay.valor.siguiente) return;
    setMas({ de: clave, como: 'si' });
    const r = await leerHojas(unaHoja, 1, cual, hay.valor);
    if (r?.tipo === 'lista') estante.retocar(clave, (v) => (v === hay.valor ? r.valor : v));
    if (sigueAca()) setMas(r?.tipo === 'falla' ? { de: clave, como: 'falla' } : null);
  }, [estante, clave, unaHoja, cual, sigueAca]);
  const trayendo = mas && mas.de === clave ? mas.como : 'no';
  return useMemo(() => ({ lectura, releer: () => releer(true), verMas: () => void verMas(), trayendo }), [lectura, releer, verMas, trayendo]);
}

/** Con la clave vacía el estante entiende que todavía no hay qué leer. */
const TODOS = 'todos';
const conCursor = (cursor: string | undefined) => (cursor ? { cursor } : {});

// ─── Los pedidos de datos ──────────────────────────────────────────────────────────────────────

export type EstadoDelPedido = PedidoDeDatos['state'];
const datos = nuevoEstante<EnHojas<PedidoDeDatos>>();
const unosDatos = (token: string, estado: string, cursor?: string) => api.pedidosDeDerechos(token, { ...(estado !== TODOS ? { state: estado as EstadoDelPedido } : {}), limit: DE_A, ...conCursor(cursor) });
const cualDato = (p: PedidoDeDatos) => p.requestId;
/** `null`: todos. */
export const usePedidosDeDatos = (estado: EstadoDelPedido | null) => useLista(datos, estado ?? TODOS, unosDatos, cualDato, estado === 'RECEIVED' ? LO_QUE_ESPERA : 1);

// ─── Las incidencias ───────────────────────────────────────────────────────────────────────────

const PENDIENTES: readonly EstadoDeIncidencia[] = ['OPEN', 'IN_PROGRESS'];
const incidencias = nuevoEstante<EnHojas<IncidenciaAdministrativa>>();
const unasIncidencias = (token: string, clave: string, cursor?: string) => {
  const [estados, categoria] = clave.split('|');
  return api.incidencias(token, { ...(estados ? { states: estados.split(',') as EstadoDeIncidencia[] } : {}), ...(categoria ? { category: categoria as CategoriaDeIncidencia } : {}), limit: DE_A, ...conCursor(cursor) });
};
const cualIncidencia = (i: IncidenciaAdministrativa) => i.incidentId;
/** Sin estados: todas. */
export const useIncidencias = (estados: readonly EstadoDeIncidencia[], categoria: CategoriaDeIncidencia | null) =>
  useLista(incidencias, `${estados.join(',')}|${categoria ?? ''}`, unasIncidencias, cualIncidencia, estados === PENDIENTES ? LO_QUE_ESPERA : 1);
export const LAS_PENDIENTES = PENDIENTES;

export type IncidenciaEntera = DetalleDeIncidenciaResponse['data'];
const enteras = nuevoEstante<IncidenciaEntera>();
const unaIncidencia = (token: string, id: string) => api.incidencia(token, id);
export const useIncidencia = (id: string | null) => useUna(enteras, id, unaIncidencia);

// ─── Los profesionales ─────────────────────────────────────────────────────────────────────────

const quierenSerlo = nuevoEstante<EnHojas<PedidoParaSerProfesionalAdministrativo>>();
const unosQueQuieren = (token: string, _clave: string, cursor?: string) => api.pedidosParaSerProfesional(token, { limit: DE_A, ...conCursor(cursor) });
const cualQuiere = (p: PedidoParaSerProfesionalAdministrativo) => p.requestId;
export const useQuienesQuierenSerlo = () => useLista(quierenSerlo, 'todos', unosQueQuieren, cualQuiere, LO_QUE_ESPERA);

const profesionales = nuevoEstante<EnHojas<ProfesionalDeLaLista>>();
const unosProfesionales = (token: string, clave: string, cursor?: string) => {
  const [area, situacion, ...texto] = clave.split('|');
  const buscado = texto.join('|');
  return api.consultarProfesionales(token, { ...(buscado ? { text: buscado } : {}), ...(area ? { scope: area as Alcance } : {}), ...(situacion ? { situation: situacion as SituacionDeArea } : {}), limit: DE_A, ...conCursor(cursor) });
};
const cualProfesional = (p: ProfesionalDeLaLista) => p.professionalId;
export const useProfesionales = (area: Alcance | null, situacion: SituacionDeArea | null, buscado: string) =>
  useLista(profesionales, [area ?? '', situacion ?? '', buscado].join('|'), unosProfesionales, cualProfesional, situacion === 'PENDING_REVIEW' && !area && !buscado ? LO_QUE_ESPERA : 1);

export type Ficha = FichaDeProfesionalResponse['data'];
const fichas = nuevoEstante<Ficha>();
const unaFicha = (token: string, id: string) => api.fichaDeProfesional(token, id);
export const useFicha = (id: string | null) => useUna(fichas, id, unaFicha);
/** La que devolvió un cambio, sin esperar a leerla. Se pide antes de mandarlo. */
export const paraDejarLaFicha = () => fichas.paraDejar();

const historiales = nuevoEstante<EnHojas<EntradaDelHistorialAdministrativo>>();
const unHistorial = (token: string, clave: string, cursor?: string) => {
  const [id, area] = clave.split('|');
  return api.historialDeProfesional(token, id ?? '', { limit: 20, ...(area ? { scope: area as Alcance } : {}), ...conCursor(cursor) });
};
const cualHecho = (e: EntradaDelHistorialAdministrativo) => e.eventId;
export const useHistorial = (id: string, area: Alcance | null) => useLista(historiales, `${id}|${area ?? ''}`, unHistorial, cualHecho);

const cuentas = nuevoEstante<CuentasPorAreaResponse['data']>();
const lasCuentas = (token: string) => api.cuentasPorArea(token);
export const useCuentasPorArea = () => useUna(cuentas, 'todas', lasCuentas);

// ─── Tu acceso ─────────────────────────────────────────────────────────────────────────────────

const accesos = nuevoEstante<EstadoDeSesionAdministrativaResponse['data']>();
const tuAcceso = (token: string) => api.estadoDeLaSesion(token);
export const useTuAcceso = () => useUna(accesos, 'el-tuyo', tuAcceso);

// ─── Lo que espera del catálogo ────────────────────────────────────────────────────────────────

/** Lo escrito en un buscador va al final de la clave: puede traer cualquier letra. */
const partir = (clave: string, cuantas: number): readonly string[] => {
  const partes = clave.split('|');
  return [...partes.slice(0, cuantas), partes.slice(cuantas).join('|')];
};
const conTexto = (q: string | undefined) => (q ? { q } : {});

export type EstadoDelCargado = AlimentoParaRevisar['review']['state'];
const cargados = nuevoEstante<EnHojas<AlimentoParaRevisar>>();
const unosCargados = (token: string, clave: string, cursor?: string) => {
  const [estado, q] = partir(clave, 1);
  return api.alimentosParaRevisar(token, { ...(estado ? { state: estado as EstadoDelCargado } : {}), ...conTexto(q), limit: DE_A, ...conCursor(cursor) });
};
const cualAlimento = (a: { readonly catalogItemId: string }) => a.catalogItemId;
/** Los que cargó a mano un profesional. `null`: todos. */
export const useCargados = (estado: EstadoDelCargado | null, buscado: string) => useLista(cargados, `${estado ?? ''}|${buscado}`, unosCargados, cualAlimento, estado === 'PENDING' && !buscado ? LO_QUE_ESPERA : 1);

const parecidos = nuevoEstante<EnHojas<GrupoDeParecidos>>();
/** BE manda una sola hoja y no dice si hay más: con esta cantidad, puede haber. */
export const PARECIDOS_QUE_TRAE = DE_A;
const unosParecidos = async (token: string, clave: string): Promise<ResultadoAdministrativo<Hoja<GrupoDeParecidos>>> => {
  const [, q] = partir(clave, 1);
  const r = await api.alimentosParecidos(token, { ...conTexto(q), limit: DE_A });
  return r.ok ? { ...r, datos: { data: r.datos.data, page: { nextCursor: null } } } : r;
};
const cualGrupo = (g: GrupoDeParecidos) => g.key;
export const useParecidos = (buscado: string) => useLista(parecidos, `${TODOS}|${buscado}`, unosParecidos, cualGrupo);

const verificados = nuevoEstante<EnHojas<AlimentoVerificado>>();
export const VERIFICADOS_QUE_TRAE = 8;
const unosVerificados = async (token: string, q: string): Promise<ResultadoAdministrativo<Hoja<AlimentoVerificado>>> => {
  const r = await api.buscarVerificados(token, { q, limit: VERIFICADOS_QUE_TRAE });
  return r.ok ? { ...r, datos: { data: r.datos.data, page: { nextCursor: null } } } : r;
};
/** Los de BE que se llaman parecido, para decir que uno cargado es el mismo. Sin texto no se busca. */
export const useVerificados = (buscado: string) => useLista(verificados, buscado || null, unosVerificados, cualAlimento);

const deBe = nuevoEstante<EnHojas<AlimentoDeBeAdministrado>>();
const unosDeBe = (token: string, clave: string, cursor?: string) => {
  const [estado, origen, grupo, q] = partir(clave, 3);
  return api.catalogoDeAlimentos(token, { state: estado as EstadoEnElCatalogoDeAlimentos, ...(origen ? { origin: origen as OrigenDeAlimentoDeBe } : {}), ...(grupo ? { group: grupo as GrupoDeAlimento } : {}), ...conTexto(q), limit: DE_A, ...conCursor(cursor) });
};
export const useLosDeBe = (estado: EstadoEnElCatalogoDeAlimentos, origen: OrigenDeAlimentoDeBe | null, grupo: GrupoDeAlimento | null, buscado: string) => useLista(deBe, [estado, origen ?? '', grupo ?? '', buscado].join('|'), unosDeBe, cualAlimento);

/** Los de BE que se encuentran con ese nombre, para avisar si ya es otro nombre de uno. Sin texto no se busca. */
export const useLosQueSeLlamanAsi = (nombre: string) => useLista(deBe, nombre ? ['AVAILABLE', '', '', nombre].join('|') : null, unosDeBe, cualAlimento);

const unoDeBe = nuevoEstante<AlimentoDeBeAdministrado>();
const elDeBe = (token: string, id: string) => api.alimentoDeBe(token, id);
/** Uno entero, con su historia y lo que lo usa. */
export const useUnoDeBe = (id: string | null) => useUna(unoDeBe, id, elDeBe);

const propuestas = nuevoEstante<EnHojas<PropuestaParaRevisar>>();
const unasPropuestas = (token: string, estado: string, cursor?: string) => api.propuestasAlRecetario(token, { state: estado as EstadoDePropuesta, limit: DE_A, ...conCursor(cursor) });
const cualPropuesta = (p: PropuestaParaRevisar) => p.proposalId;
export const usePropuestas = (estado: EstadoDePropuesta) => useLista(propuestas, estado, unasPropuestas, cualPropuesta, estado === 'PENDING' ? LO_QUE_ESPERA : 1);

const recetario = nuevoEstante<EnHojas<RecetaDelRecetarioAdministrada>>();
const unasDelRecetario = (token: string, clave: string, cursor?: string) => {
  const [cuales, q] = partir(clave, 1);
  return api.recetario(token, { availability: cuales as DisponibilidadEnElRecetario | 'ALL', ...conTexto(q), limit: DE_A, ...conCursor(cursor) });
};
const cualReceta = (r: RecetaDelRecetarioAdministrada) => r.recipeId;
export const useElRecetarioDeBe = (cuales: DisponibilidadEnElRecetario | 'ALL', buscado: string) => useLista(recetario, `${cuales}|${buscado}`, unasDelRecetario, cualReceta);

export type CualesEjercicios = 'AVAILABLE' | 'RETIRED' | 'ALL';
/** El catálogo entero entra en pocas hojas: hasta 1000. */
const TODO_EL_CATALOGO = 20;
const ejercicios = nuevoEstante<EnHojas<EjercicioDeAdministracion>>();
const unosEjercicios = (token: string, clave: string, cursor?: string) => {
  const [estado, , q] = partir(clave, 2);
  return api.ejerciciosDeTodos(token, { state: estado as CualesEjercicios, ...conTexto(q), limit: DE_A, ...conCursor(cursor) });
};
const cualEjercicio = (e: { readonly exerciseId: string }) => e.exerciseId;
/** `enteros`: todas las hojas de una vez, para buscar entre todos algo que la API no filtra. */
export const useEjerciciosDeBe = (cuales: CualesEjercicios, buscado: string, enteros = false) => useLista(ejercicios, `${cuales}|${enteros ? 'enteros' : ''}|${buscado}`, unosEjercicios, cualEjercicio, enteros ? TODO_EL_CATALOGO : 1);

const unEjercicio = nuevoEstante<EjercicioDeAdministracion>();
const elEjercicio = (token: string, id: string) => api.ejercicioDeTodos(token, id);
/** Uno entero, con su historia. */
export const useEjercicioDeBe = (id: string | null) => useUna(unEjercicio, id, elEjercicio);

export type CualesPlantillas = 'PUBLISHED' | 'WITHDRAWN' | 'ALL';
const plantillas = nuevoEstante<EnHojas<PlantillaDeBeParaAdministrar>>();
const unasPlantillas = async (token: string, clave: string): Promise<ResultadoAdministrativo<Hoja<PlantillaDeBeParaAdministrar>>> => {
  const [estado, q] = partir(clave, 1);
  const r = await api.plantillasDeBe(token, { state: estado as CualesPlantillas, ...conTexto(q) });
  return r.ok ? { ...r, datos: { data: r.datos.data, page: { nextCursor: null } } } : r;
};
const cualPlantilla = (p: PlantillaDeBeParaAdministrar) => p.key;
export const usePlantillasDeBe = (cuales: CualesPlantillas, buscado: string) => useLista(plantillas, `${cuales}|${buscado}`, unasPlantillas, cualPlantilla);

export const cuantasHay = ({ lectura }: Pick<UnaLista<unknown>, 'lectura'>): Cuantos | null => (lectura.tipo === 'lista' ? { n: lectura.valor.total ?? lectura.valor.filas.length, alMenos: lectura.valor.total === null && lectura.valor.siguiente !== null } : null);

/** Todo lo que espera, para la barra y para Hoy. Las dos miran lo mismo: se lee una sola vez. */
export function useLoQueEspera() {
  return {
    datos: usePedidosDeDatos('RECEIVED'),
    'quiere-serlo': useQuienesQuierenSerlo(),
    area: useProfesionales(null, 'PENDING_REVIEW', ''),
    incidencia: useIncidencias(PENDIENTES, null),
    alimentos: useCargados('PENDING', ''),
    recetas: usePropuestas('PENDING'),
  };
}
export type LoQueEsperaLeido = ReturnType<typeof useLoQueEspera>;
