/**
 * La escena de la sesión, sin dibujo: el aro con un arco por serie, el reloj del descanso y en qué momento está la persona.
 * Es lógica pura (`escena.test.ts`); el dibujo está en `escenario.tsx` y `panel.tsx`.
 *
 * El aro no es un porcentaje: cada arco es una serie de este ejercicio. La que toca empieza arriba, en la marca, y sale hacia
 * la derecha; las hechas van quedando a la izquierda; las que faltan, punteadas.
 */
import type { FilaDeLaTabla, ResumenDelEjercicio } from '../../series-de-la-sesion';
import { radioDeLaMarca, VUELTA, type Arco } from '../aro/geometria';
import { esCompu } from '../compu';

export type EstadoDelArco = 'hecha' | 'actual' | 'falta';

export interface ArcoDeSerie extends Arco {
  readonly setIndex: number;
  readonly estado: EstadoDelArco;
  readonly calentamiento: boolean;
}

const estaHecha = (f: FilaDeLaTabla): boolean => f.estado !== 'sin-registrar';

/** Los arcos, en el lugar que ocupan con el aro sin girar: el primero sale de arriba. `aire` es lo que se separan, en puntos. */
export function arcosDeLasSeries(filas: readonly FilaDeLaTabla[], activa: number | null, R: number, aire = 9): ArcoDeSerie[] {
  const n = filas.length;
  if (n === 0 || R <= 0) return [];
  const medio = Math.min(aire / (VUELTA * R), 0.3 / n) / 2;
  return filas.map((f, i) => ({
    setIndex: f.setIndex,
    estado: estaHecha(f) ? 'hecha' : f.setIndex === activa ? 'actual' : 'falta',
    calentamiento: f.tipo === 'WARM_UP',
    desde: i / n + medio,
    hasta: (i + 1) / n - medio,
  }));
}

/** Cuánto gira el aro, en vueltas, para que la serie que toca empiece arriba; con todo hecho, da la vuelta entera. */
export function giroDeLasSeries(filas: readonly FilaDeLaTabla[], activa: number | null): number {
  const n = filas.length;
  if (n === 0) return 0;
  if (filas.every(estaHecha)) return -1;
  const i = filas.findIndex((f) => f.setIndex === activa);
  return i <= 0 ? 0 : -i / n;
}

// ─── El descanso ────────────────────────────────────────────────────────────────────────────────

/** Las marcas del reloj del descanso: una por cada parte del recomendado. Se apagan a medida que pasa. */
export const MARCAS_DEL_DESCANSO = 60;

export interface RelojDelDescanso {
  /** «1:24» lo que falta, «+0:12» lo que se pasó, o lo que lleva si el plan no dice cuánto. */
  readonly texto: string;
  readonly como: 'falta' | 'se-paso' | 'lleva';
  /** Cuántas marcas siguen prendidas. */
  readonly prendidas: number;
  /** Lo que dice el lector de pantalla. */
  readonly paraLeer: string;
}

const relojCorto = (segundos: number): string => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

const enPalabras = (segundos: number): string => {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  const partes = [m > 0 ? `${m} ${m === 1 ? 'minuto' : 'minutos'}` : null, s > 0 || m === 0 ? `${s} ${s === 1 ? 'segundo' : 'segundos'}` : null].filter((x): x is string => x !== null);
  return partes.join(' y ');
};

export function relojDelDescanso(ms: number | null, recomendado: number | null): RelojDelDescanso {
  const lleva = Math.max(0, Math.floor((ms ?? 0) / 1000));
  if (recomendado === null) return { texto: relojCorto(lleva), como: 'lleva', prendidas: 0, paraLeer: `Llevás ${enPalabras(lleva)} de descanso.` };
  const falta = recomendado - lleva;
  if (falta <= 0) return { texto: `+${relojCorto(-falta)}`, como: 'se-paso', prendidas: 0, paraLeer: `Llegaste al descanso recomendado hace ${enPalabras(-falta)}.` };
  return { texto: relojCorto(falta), como: 'falta', prendidas: Math.ceil((falta / recomendado) * MARCAS_DEL_DESCANSO), paraLeer: `Faltan ${enPalabras(falta)} de descanso.` };
}

/**
 * El reloj de una serie por tiempo (DL-263): lo que pide el plan antes de empezar, lo que falta mientras se sostiene y, al llegar,
 * cuánto más se aguantó. Las marcas del aro se prenden con lo que se lleva sostenido: al llegar, está entero. Lo que se registra es lo que duró de verdad, no lo que decía la cuenta. Sin un tiempo en el plan, `null`:
 * ahí se cuenta para arriba, como siempre.
 */
export function relojDeLaSerie(ms: number | null, pedidos: number | null): (RelojDelDescanso & { readonly debajo: string }) | null {
  if (pedidos === null) return null;
  const cuanto = descansoCorto(pedidos);
  if (ms === null) return { texto: relojCorto(pedidos), como: 'falta', prendidas: 0, paraLeer: `El plan pide ${enPalabras(pedidos)}.`, debajo: 'lo que pide el plan' };
  const lleva = Math.max(0, Math.floor(ms / 1000));
  const falta = pedidos - lleva;
  if (falta > 0) return { texto: relojCorto(falta), como: 'falta', prendidas: Math.floor((lleva / pedidos) * MARCAS_DEL_DESCANSO), paraLeer: `Faltan ${enPalabras(falta)}.`, debajo: `de ${cuanto}` };
  return { texto: relojCorto(lleva), como: 'se-paso', prendidas: MARCAS_DEL_DESCANSO, paraLeer: `Llegaste: ya van ${enPalabras(lleva)}.`, debajo: lleva === pedidos ? `llegaste a ${cuanto}` : `${relojCorto(-falta)} más que el plan` };
}

/** Una serie que dura más que esto, o un descanso que se pasó por más, ya no se cree: se pregunta qué pasó. */
export const LO_QUE_SE_CREE = 10 * 60_000;

/**
 * Al reabrir la app con algo midiéndose, si todavía se cree que sigue. Mientras sea así, el reloj está en pantalla y se
 * termina desde ahí («Listo, sigo», o parar el reloj de la serie): no hace falta preguntar además qué hacer con él.
 */
export function sigueCorriendo(medicion: { readonly que: 'REST' | 'SET'; readonly ms: number | null }, enPantalla: { readonly descanso: { readonly recomendado: number | null } | null; readonly serie: boolean }): boolean {
  if (medicion.ms === null) return false;
  if (medicion.que === 'SET') return enPantalla.serie && medicion.ms <= LO_QUE_SE_CREE;
  return enPantalla.descanso !== null && medicion.ms <= (enPantalla.descanso.recomendado ?? 0) * 1000 + LO_QUE_SE_CREE;
}

/** «1:30», «45 s»: un descanso recomendado, para un botón. */
export const descansoCorto = (segundos: number): string => (segundos < 60 ? `${segundos} s` : relojCorto(segundos));

/** «00:07» se lee «0:07»: el mismo largo que el reloj del descanso. */
export function relojALaVista(texto: string): string {
  return texto.replace(/^0(?=\d:)/, '');
}

/** El tiempo de la sesión en la cabecera: «3 min», «1 h 04». Sin segundos: no se mira para apurarse. */
export function tiempoDeLaSesion(ms: number | null): string | null {
  if (ms === null) return null;
  const minutos = Math.floor(Math.max(0, ms) / 60000);
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')}`;
}

// ─── El momento ─────────────────────────────────────────────────────────────────────────────────

/** Qué se ve en el panel. Hay uno solo a la vez, y manda el primero que se cumple. */
export type Momento = 'sin-iniciar' | 'pausada' | 'corrige' | 'cardio' | 'descanso' | 'completo' | 'tiempo' | 'serie';

export function momentoDeLaSesion(d: {
  readonly sinIniciar: boolean;
  readonly pausada: boolean;
  /** La persona tocó «Corregir» en una serie registrada. */
  readonly corrige: boolean;
  readonly esCardio: boolean;
  readonly descansa: boolean;
  readonly filas: readonly FilaDeLaTabla[];
  readonly porTiempo: boolean;
}): Momento {
  if (d.sinIniciar) return 'sin-iniciar';
  if (d.pausada) return 'pausada';
  if (d.corrige) return 'corrige';
  if (d.esCardio) return 'cardio';
  if (d.descansa) return 'descanso';
  if (d.filas.length > 0 && d.filas.every(estaHecha)) return 'completo';
  return d.porTiempo ? 'tiempo' : 'serie';
}

/** La fila que se mira: la enfocada si falta registrarla; si no, la primera que falta; con todo hecho, la enfocada. */
export function filaQueSeMira(filas: readonly FilaDeLaTabla[], enfocada: number | null): FilaDeLaTabla | null {
  const activa = filas.find((f) => f.setIndex === enfocada) ?? null;
  if (activa && !estaHecha(activa)) return activa;
  return filas.find((f) => !estaHecha(f) && f.setIndex > (activa?.setIndex ?? 0)) ?? filas.find((f) => !estaHecha(f)) ?? activa ?? filas[0] ?? null;
}

// ─── La fila de ejercicios y el avance de toda la sesión ────────────────────────────────────────

export type EstadoDelEjercicio = 'hecho' | 'actual' | 'empezado' | 'falta';

/** Cómo está un ejercicio en la fila de arriba. El que se mira es siempre `actual`, esté como esté. */
export function estadoDelEjercicio(r: Pick<ResumenDelEjercicio, 'prescriptionId' | 'registradas' | 'sinRegistrar'>, actual: string): EstadoDelEjercicio {
  if (r.prescriptionId === actual) return 'actual';
  if (r.sinRegistrar.length === 0 && r.registradas > 0) return 'hecho';
  return r.registradas > 0 ? 'empezado' : 'falta';
}

/** Un tramo por serie de toda la sesión, en orden: lo hecho, la que toca y lo que falta. */
export function tramosDeLaSesion(ejercicios: readonly { readonly prescriptionId: string; readonly filas: readonly FilaDeLaTabla[] }[], actual: string, activa: number | null): readonly EstadoDelArco[] {
  return ejercicios.flatMap((e) => e.filas.map((f): EstadoDelArco => (estaHecha(f) ? 'hecha' : e.prescriptionId === actual && f.setIndex === activa ? 'actual' : 'falta')));
}

/**
 * De qué tamaño va lo del panel según la ventana. En el teléfono los músculos se dicen solo en la figura, para que lo que pide
 * el entrenador y lo que se anota entren juntos. En la computadora el panel está al lado de la escena, no debajo: ese
 * lugar no se disputa, y todo crece. En una ventana baja se achica para que entre hasta el esfuerzo.
 */
export function tamanosDelPanel({ ancho, alto }: { readonly ancho: number; readonly alto: number }): {
  readonly nombre: 'seccion' | 'pantalla' | 'frase';
  readonly numero: number;
  readonly reloj: number;
  readonly sinLosMusculos: boolean;
} {
  if (esCompu(ancho)) {
    const alta = alto >= 800;
    return alta ? { nombre: 'frase', numero: 64, reloj: 88, sinLosMusculos: false } : { nombre: 'seccion', numero: 40, reloj: 64, sinLosMusculos: true };
  }
  return { nombre: 'seccion', numero: 38, reloj: 64, sinLosMusculos: true };
}

/** Cuánto se juntan los números grandes, respecto del tamaño de la letra. */
export const JUNTOS = 0.045;

/**
 * Lo que ocupa cada signo de la letra fina de los números, respecto de su tamaño (medido en el archivo de la letra: «1» es
 * la mitad de «0», y la «a» de «4 a 6» es la más ancha). Con un promedio, los rangos quedaban cortados a la derecha.
 */
const ANCHO_DEL_SIGNO: Readonly<Record<string, number>> = { '0': 0.62, '1': 0.3, '2': 0.58, '3': 0.59, '4': 0.62, '5': 0.62, '6': 0.63, '7': 0.54, '8': 0.63, '9': 0.63, ' ': 0.28, a: 0.68, ',': 0.18, '.': 0.19, ':': 0.19, i: 0.23, m: 1.03 };
/** Un signo que no está en la tabla cuenta como los más anchos de los comunes. */
const cuerposDe = (texto: string): number => [...texto].reduce((suma, c) => suma + (ANCHO_DEL_SIGNO[c] ?? 0.68) - JUNTOS, 0);

/** Cuánto ocupa a lo ancho un número con esa letra. */
export const anchoDelNumero = (texto: string, letra: number): number => cuerposDe(texto) * letra;

/** El tamaño de un número grande según lo que ocupa: «6 a 8» y «127,5» entran en su mitad de pantalla sin cortarse. */
export function letraDelNumero(texto: string, ancho: number, maximo = 68, minimo = 26): number {
  const cuerpos = cuerposDe(texto);
  if (cuerpos === 0 || ancho <= 0) return maximo;
  return Math.max(minimo, Math.min(maximo, Math.floor(ancho / cuerpos)));
}

/** «3», «2 y 3», «1, 2 y 4». */
const enumerar = (n: readonly (number | string)[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`);

/**
 * Lo que se registró de un ejercicio, para el cierre: «2 de 4 series registradas. Sin registrar: series 3 y 4». Con nada
 * registrado alcanza con «Sin registrar»: contar un cero y nombrar todas las series no suma nada. La ausencia no se llama
 * «no realizada» (DL-106).
 */
export function cuentaDelCierre(r: { readonly registradas: number; readonly planificadas: number; readonly calentamientos?: number | undefined; readonly sinRegistrar: readonly number[]; readonly escritas: readonly number[]; readonly numeros?: ReadonlyMap<number, number | null> | undefined }): string {
  const escritas = r.escritas.length === 0 ? '' : ` · ${r.escritas.length} ${r.escritas.length === 1 ? 'escrita' : 'escritas'} sin marcar`;
  // Solo con el calentamiento hecho, «Sin registrar» a secas negaría lo que la persona marcó.
  if (r.registradas === 0 && r.calentamientos) return `Registraste solo ${r.calentamientos === 1 ? 'una serie' : `${r.calentamientos} series`} de calentamiento${escritas}`;
  if (r.registradas === 0) return `Sin registrar${escritas}`;
  const cuenta = `${r.registradas} de ${r.planificadas} ${r.planificadas === 1 ? 'serie registrada' : 'series registradas'}`;
  if (r.sinRegistrar.length === 0) return `${cuenta}${escritas}`;
  return `${cuenta}. Sin registrar: ${r.sinRegistrar.length === 1 ? 'serie' : 'series'} ${enumerar(r.sinRegistrar.map((n) => r.numeros?.get(n) ?? n))}${escritas}`;
}

/**
 * El radio del aro de la sesión para el lugar que hay. Arriba tiene que entrar la marca, que crece con el aro: con un aire fijo,
 * en una ventana grande salía cortada.
 */
export function radioDelEscenario(ancho: number, alto: number): number {
  const con = (aire: number): number => Math.max(40, Math.min(ancho * 0.47, (alto - 2 * aire - 4) / 2));
  return con(Math.max(10, Math.ceil(radioDeLaMarca(con(10)))));
}
