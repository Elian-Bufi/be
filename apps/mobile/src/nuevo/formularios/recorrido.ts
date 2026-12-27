/**
 * El recorrido de un formulario en la versión nueva: una pregunta por pantalla, agrupadas en las partes de la plantilla. Es
 * lógica pura (la prueba `recorrido.test.ts`); las pantallas solo dibujan.
 *
 * - **Solo cuentan las preguntas que se ven** con lo respondido: una condición suma o saca pasos, y el lugar se guarda por
 *   la pregunta y no por su número, así nadie salta de lugar.
 * - **Pasar no exige nada** (DL-165 D-1): lo que frena es enviar. Acá solo se frena lo que no se entiende (una hora mal
 *   escrita, un número fuera de los límites), en el momento y en su pregunta.
 * - **La parte que ya vino respondida** («Tus hábitos», D-18) es un solo paso: se lee entera, con «¿sigue igual?».
 */
import {
  camposCorregidos,
  camposEnOrden,
  preguntasQueSeVen,
  resumenDeValor,
  type CampoDePlantillaV2,
  type ParteDelFormulario,
  type RespuestaDeCampoV2Entrada,
  type SeccionDePlantillaV2,
  type SolicitudAValidar,
  type SubcampoDeLista,
  type ValorDeRespuestaV2,
} from '@be/domain';
import { armarRespuestas, codigosDelSubvalor, horaNormalizada, problemasAntesDeEnviar, seccionesEnPalabras, tieneAlgo, valorDe, valorDeBorradorDe, type Borrador } from '../../formulario-v2';

export type Paso =
  | { readonly tipo: 'pregunta'; readonly codigo: string; readonly parte: number; /** Su lugar en la parte, desde 1. */ readonly n: number; readonly de: number }
  | { readonly tipo: 'parte-cargada'; readonly parte: number; readonly codigos: readonly string[] };

export const claveDelPaso = (p: Paso): string => (p.tipo === 'pregunta' ? p.codigo : `parte:${p.parte}`);

/** Los pasos antes del repaso. `cargada`: la sección que vino respondida, si hay una. */
export function pasosDelFormulario(partes: readonly ParteDelFormulario[], visibles: ReadonlySet<string>, cargada: string | null): Paso[] {
  return partes.flatMap((parte): Paso[] => {
    const codigos = preguntasQueSeVen(parte, visibles);
    if (codigos.length === 0) return [];
    if (parte.sectionCode === cargada) return [{ tipo: 'parte-cargada', parte: parte.indice, codigos }];
    return codigos.map((codigo, i) => ({ tipo: 'pregunta', codigo, parte: parte.indice, n: i + 1, de: codigos.length }));
  });
}

/** El lugar de un paso por su clave; si su pregunta dejó de verse, el principio. */
export const lugarDelPaso = (pasos: readonly Paso[], clave: string): number => Math.max(0, pasos.findIndex((p) => claveDelPaso(p) === clave));

export interface Tramo {
  readonly donde: 'antes' | 'aca' | 'despues';
  /** Cuánto de este tramo se recorrió, de 0 a 1: solo el de ahora va por la mitad. */
  readonly lleno: number;
}

/**
 * En qué parte va: con varias partes, un tramo por parte, y el de ahora se llena por dentro; con una sola, uno por pregunta.
 * Es para ubicarse, no una meta: los de antes no dicen «hecho» (se puede entrar directo a cualquier parte) y lo que se dejó
 * sin responder no se marca.
 */
export function tramosDelAvance(pasos: readonly Paso[], lugar: number): Tramo[] {
  const partes = [...new Set(pasos.map((p) => p.parte))];
  const tramo = (i: number, aca: number, lleno: number): Tramo => (i < aca ? { donde: 'antes', lleno: 1 } : i > aca ? { donde: 'despues', lleno: 0 } : { donde: 'aca', lleno });
  if (partes.length <= 1) return pasos.map((_, i) => tramo(i, lugar, 1));
  const actual = pasos[lugar];
  if (!actual) return partes.map(() => ({ donde: 'despues', lleno: 0 }));
  const suyos = pasos.filter((p) => p.parte === actual.parte);
  return partes.map((_, i) => tramo(i, partes.indexOf(actual.parte), (suyos.indexOf(actual) + 1) / suyos.length));
}

/**
 * La pregunta de la que sale esta, con lo que se respondió: «¿Dónde?» no se entiende sin «¿Tenés dolor o alguna lesión hoy?
 * Sí». De a una por pantalla, la anterior no está a la vista: por eso se repite arriba. `null` si no depende de otra.
 */
export function deDondeSale(secciones: readonly SeccionDePlantillaV2[], respuestas: readonly RespuestaDeCampoV2Entrada[], campo: CampoDePlantillaV2): string | null {
  const otra = campo.showIf && camposEnOrden(secciones).find((c) => c.fieldCode === campo.showIf?.fieldCode);
  const dijo = otra && respuestas.find((r) => r.fieldCode === otra.fieldCode);
  return otra && dijo ? `${otra.label} ${resumenDeValor(otra, dijo.answer)}` : null;
}

/** Desde dónde se sigue un formulario empezado: la primera pregunta sin responder, o `null` si están todas (el repaso). */
export function dondeSeguir(pasos: readonly Paso[], respondidas: ReadonlySet<string>): string | null {
  const p = pasos.find((x) => x.tipo === 'pregunta' && !respondidas.has(x.codigo));
  return p ? claveDelPaso(p) : null;
}

const deLaPregunta = (errores: Readonly<Record<string, string>>, codigo: string): Record<string, string> =>
  Object.fromEntries(Object.entries(errores).filter(([k]) => k === codigo || k.startsWith(`${codigo}/`)));

/**
 * Lo que no se entiende o no se puede aceptar en una sola pregunta, para decirlo antes de pasar a la siguiente. Que esté sin
 * responder no es un error acá, aunque sea obligatoria.
 */
export function erroresDeLaPregunta(secciones: readonly SeccionDePlantillaV2[], solicitud: SolicitudAValidar, borrador: Borrador, codigo: string): Record<string, string> {
  const campo = camposEnOrden(secciones).find((c) => c.fieldCode === codigo);
  if (!campo || !tieneAlgo(valorDe(borrador, campo))) return {};
  const armadas = armarRespuestas(secciones, solicitud, borrador);
  const ilegible = deLaPregunta(armadas.errores, codigo);
  if (Object.keys(ilegible).length > 0) return ilegible;
  const p = problemasAntesDeEnviar(secciones, { ...solicitud, requiredFieldCodes: [] }, { ...armadas, errores: {} });
  return p ? deLaPregunta(p.errores, codigo) : {};
}

// ─── Lo respondido, para leerlo y tocarlo ────────────────────────────────────────────────

export interface RenglonParaLeer {
  readonly titulo: string;
  /** Lo demás de ese renglón, en segundo plano. */
  readonly detalle: string | null;
}
export interface LineaParaTocar {
  readonly fieldCode: string;
  readonly etiqueta: string;
  /** `null`: sin responder. */
  readonly valor: string | null;
  /** Lo mismo en renglones, si junta varias cosas: una lista, una tabla, las horas. `null`: entra en una frase. */
  readonly renglones: readonly RenglonParaLeer[] | null;
  readonly obligatoria: boolean;
  /** Si no dice lo mismo que lo que había (lo cargado por el profesional, o lo ya enviado). */
  readonly cambio: boolean;
  /** Lo que decía antes, si cambió; `null` si estaba sin responder. */
  readonly antes: string | null;
}
/**
 * Una respuesta que junta varias cosas, de a una por renglón. Las tablas se dicen al revés de como se responden, que es más
 * corto: «Tarde: Lunes, Miércoles» en vez de un renglón por día.
 */
export function enRenglones(campo: CampoDePlantillaV2, valor: ValorDeRespuestaV2): RenglonParaLeer[] | null {
  const solo = (titulo: string): RenglonParaLeer => ({ titulo, detalle: null });
  if (campo.dataType === 'LIST' && valor.type === 'LIST') {
    const b = valorDeBorradorDe(valor);
    return b.tipo === 'LIST' ? b.renglones.map((r) => resumenDelRenglon(campo.itemFields, r.valores)).map((r) => ({ titulo: r.titulo ?? '', detalle: r.detalle })) : null;
  }
  if (campo.dataType === 'TIMES' && valor.type === 'TIMES') return valor.times.length > 1 ? valor.times.map((h) => solo(resumenDeValor(campo, { type: 'TIMES', times: [h] }))) : null;
  if (campo.dataType !== 'MATRIX' || valor.type !== 'MATRIX' || valor.cells.length < 2) return null;
  return campo.columns
    .map((c) => ({ c, filas: campo.rows.filter((f) => valor.cells.some((x) => x.row === f.code && x.column === c.code)) }))
    .filter((x) => x.filas.length > 0)
    .map((x) => solo(`${x.c.label}: ${x.filas.map((f) => f.label).join(', ')}`));
}
export interface ParteParaTocar {
  readonly sectionCode: string;
  readonly titulo: string;
  readonly lineas: readonly LineaParaTocar[];
}

/** Las respuestas por parte, en palabras, comparadas con lo que había. `antes` en `null`: no hay nada con qué comparar. */
export function respuestasParaTocar(
  secciones: readonly SeccionDePlantillaV2[],
  solicitud: SolicitudAValidar,
  ahora: readonly RespuestaDeCampoV2Entrada[],
  antes: readonly RespuestaDeCampoV2Entrada[] | null,
): ParteParaTocar[] {
  const campos = new Map(camposEnOrden(secciones).map((c) => [c.fieldCode, c] as const));
  const deAhora = new Map(ahora.map((r) => [r.fieldCode, r.answer] as const));
  const deAntes = new Map((antes ?? []).map((r) => [r.fieldCode, r.answer] as const));
  const cambiadas = new Set(antes ? camposCorregidos(secciones, antes, ahora) : []);
  return seccionesEnPalabras(secciones, solicitud, ahora).map((s) => ({
    sectionCode: s.sectionCode,
    titulo: s.titulo,
    lineas: s.lineas.map((l) => {
      const campo = campos.get(l.fieldCode);
      const anterior = deAntes.get(l.fieldCode);
      const cambio = cambiadas.has(l.fieldCode);
      const actual = deAhora.get(l.fieldCode);
      return { ...l, renglones: campo && actual ? enRenglones(campo, actual) : null, obligatoria: solicitud.requiredFieldCodes.includes(l.fieldCode), cambio, antes: cambio && campo && anterior ? resumenDeValor(campo, anterior) : null };
    }),
  }));
}

export interface Cambio {
  readonly fieldCode: string;
  readonly etiqueta: string;
  readonly antes: string | null;
  readonly ahora: string | null;
}

/** Lo que cambió entre dos versiones de las respuestas, en el orden del formulario: para la historia y para el motivo. */
export function cambiosEntre(secciones: readonly SeccionDePlantillaV2[], antes: readonly RespuestaDeCampoV2Entrada[], ahora: readonly RespuestaDeCampoV2Entrada[]): Cambio[] {
  const cambiadas = new Set(camposCorregidos(secciones, antes, ahora));
  const enPalabras = (campo: CampoDePlantillaV2, lista: readonly RespuestaDeCampoV2Entrada[]) => {
    const r = lista.find((x) => x.fieldCode === campo.fieldCode);
    return r ? resumenDeValor(campo, r.answer) : null;
  };
  const campos = camposEnOrden(secciones);
  // Una pregunta que sale de otra se nombra con ella: «¿Cuál?», sola, no dice de qué habla.
  const nombre = (c: CampoDePlantillaV2) => [campos.find((x) => x.fieldCode === c.showIf?.fieldCode)?.label, c.label].filter(Boolean).join(' ');
  return campos
    .filter((c) => cambiadas.has(c.fieldCode))
    .map((c) => ({ fieldCode: c.fieldCode, etiqueta: nombre(c), antes: enPalabras(c, antes), ahora: enPalabras(c, ahora) }));
}

// ─── Cómo se responde cada tipo ──────────────────────────────────────────────────────

/** Una lista de opciones larga y de textos cortos va en fichas, que entran varias por renglón; las demás, una debajo de la otra. */
export function vanEnFichas(opciones: readonly { readonly label: string }[]): boolean {
  return opciones.length > 5 && opciones.every((o) => o.label.length <= 24);
}

/** Un número entero con pocos valores posibles se elige tocándolo («días por semana», de 1 a 7). Si no, `null`: se escribe. */
export function numerosParaTocar(limites: { readonly minimum?: number; readonly maximum?: number; readonly integer?: boolean } | null): number[] | null {
  if (!limites?.integer || limites.minimum === undefined || limites.maximum === undefined) return null;
  const cuantos = limites.maximum - limites.minimum + 1;
  return cuantos >= 2 && cuantos <= 10 ? Array.from({ length: cuantos }, (_, i) => limites.minimum! + i) : null;
}

/** Si el texto ya dice los dos límites: «En minutos: entre 10 y 240». Lo mismo dos veces, una debajo de la otra, sobra. */
export function diceLosLimites(texto: string | null, limites: { readonly minimum?: number; readonly maximum?: number } | null): boolean {
  if (!texto || limites?.minimum === undefined || limites.maximum === undefined) return false;
  const numeros: string[] = texto.match(/\d+/g) ?? [];
  return numeros.includes(String(limites.minimum)) && numeros.includes(String(limites.maximum));
}

/**
 * La ayuda, sin la frase que ubica el buscador. «Abajo podés sumar otros» describe la pantalla de siempre; acá el buscador
 * está arriba y ya dice «Buscá o escribí uno».
 */
export function ayudaDeLosAlimentos(texto: string | null): string | null {
  return texto?.replace(/\s*Abajo podés sumar otros\.$/, '') || null;
}

/** El número escrito, con coma o con punto; `null` si está vacío o no se entiende. */
export function numeroEscrito(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : null;
}

/** De a cuánto suman «más» y «menos», y desde dónde arrancan si no hay nada escrito. */
export function pasoDelNumero(limites: { readonly minimum?: number; readonly maximum?: number; readonly integer?: boolean } | null, unidad: string | null): { readonly de: number; readonly desde: number } {
  const minimo = limites?.minimum ?? 0;
  if (unidad === 'min') return { de: 5, desde: Math.max(minimo, 60) };
  if (unidad === 'h') return { de: limites?.integer ? 1 : 0.5, desde: Math.max(minimo, 8) };
  return { de: 1, desde: minimo };
}

export function moverNumero(actual: number | null, sentido: 1 | -1, paso: { readonly de: number; readonly desde: number }, limites: { readonly minimum?: number; readonly maximum?: number } | null): number {
  if (actual === null) return paso.desde;
  const nuevo = Math.round((actual + sentido * paso.de) * 100) / 100;
  return Math.min(limites?.maximum ?? Infinity, Math.max(limites?.minimum ?? 0, nuevo));
}

const DIA = 24 * 60;

/** La hora con la que arranca «más» o «menos» si no hay nada escrito: cerca de lo que se pregunta. Hasta tocarlo, no hay hora. */
export function horaDePartida(parte: string): string {
  if (/levant|despiert/i.test(parte)) return '07:00';
  if (/acuest|duerm/i.test(parte)) return '23:00';
  return '12:00';
}

/** La hora un cuarto más tarde o más temprano, dando la vuelta a la medianoche. */
export function moverHora(texto: string, sentido: 1 | -1, parte: string): string {
  const hora = horaNormalizada(texto);
  if (!hora) return horaDePartida(parte);
  const [h, m] = hora.split(':').map(Number) as [number, number];
  const cuarto = 15;
  const minutos = h * 60 + m;
  const justo = sentido === 1 ? Math.floor(minutos / cuarto) * cuarto + cuarto : Math.ceil(minutos / cuarto) * cuarto - cuarto;
  const vuelta = (justo + DIA) % DIA;
  return `${String(Math.floor(vuelta / 60)).padStart(2, '0')}:${String(vuelta % 60).padStart(2, '0')}`;
}

/** «Entre semana · me levanto» en su grupo y su nombre: las partes de un mismo grupo van juntas. */
export function gruposDeHoras<T extends { readonly label: string }>(partes: readonly T[]): { readonly grupo: string | null; readonly partes: { readonly parte: T; readonly nombre: string }[] }[] {
  const grupos: { grupo: string | null; partes: { parte: T; nombre: string }[] }[] = [];
  for (const parte of partes) {
    const [antes, ...resto] = parte.label.split(' · ');
    const grupo = resto.length > 0 ? antes! : null;
    const nombre = resto.length > 0 ? resto.join(' · ') : parte.label;
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.grupo === grupo) ultimo.partes.push({ parte, nombre });
    else grupos.push({ grupo, partes: [{ parte, nombre }] });
  }
  return grupos;
}

/** Lo contado en un renglón de una lista, para leerlo cerrado: lo que se escribió manda, y al lado lo elegido, en palabras. */
export function resumenDelRenglon(subcampos: readonly SubcampoDeLista[], valores: Readonly<Record<string, string>>): { readonly titulo: string | null; readonly detalle: string | null } {
  const enPalabras = (s: SubcampoDeLista): string | null => {
    const v = (valores[s.code] ?? '').trim();
    if (v === '') return null;
    if (s.dataType === 'TEXT') return v;
    if (s.dataType === 'NUMBER') return s.unit ? `${v} ${s.unit}` : v;
    if (s.dataType === 'BOOLEAN') return `${s.label}: ${v === 'SI' ? 'sí' : 'no'}`;
    const codigos = s.dataType === 'MULTI_CHOICE' ? codigosDelSubvalor(v) : [v];
    return s.options.filter((o) => codigos.includes(o.code)).map((o) => o.label).join(', ') || null;
  };
  const textos = subcampos.map((s) => ({ s, dice: enPalabras(s) })).filter((x): x is { s: SubcampoDeLista; dice: string } => x.dice !== null);
  const principal = textos.find((x) => x.s.dataType === 'TEXT') ?? textos[0];
  if (!principal) return { titulo: null, detalle: null };
  return { titulo: principal.dice, detalle: textos.filter((x) => x !== principal).map((x) => x.dice).join(' · ') || null };
}

/** Lo que falta en un renglón de una lista para poder enviarla. */
export function faltaEnElRenglon(subcampos: readonly SubcampoDeLista[], valores: Readonly<Record<string, string>>): string[] {
  return subcampos.filter((s) => s.required && (valores[s.code] ?? '').trim() === '').map((s) => s.label);
}

/** Después de elegir en una fila de una tabla: la próxima sin elegir, o `null` si ya están todas. */
export function filaSiguiente(filas: readonly { readonly code: string }[], celdas: Readonly<Record<string, string>>, recien: string): string | null {
  const desde = filas.findIndex((f) => f.code === recien);
  const enOrden = [...filas.slice(desde + 1), ...filas.slice(0, desde)];
  return enOrden.find((f) => !celdas[f.code])?.code ?? null;
}
