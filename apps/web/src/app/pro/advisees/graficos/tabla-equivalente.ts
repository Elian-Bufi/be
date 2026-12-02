/**
 * La tabla equivalente de un gráfico (WP-GRAFICOS fase 2, DL-174): una fila por fecha con alguna observación, una columna
 * por carril, y cada celda con su valor, su unidad y su marca. Las mismas filas alimentan la lectura de la fecha elegida
 * y el resumen en texto: el dibujo, la lectura y la tabla no pueden decir cosas distintas. Los tramos sin registros se
 * dicen como texto («del 3 al 7/11, sin registros»), no como filas vacías.
 *
 * Es puro: lo prueba `apps/web/test/graficos-base.test.mjs`.
 */
import type { MarcaSemantica } from '@be/domain';
import type { Carril, CarrilDePuntos, PuntoDelCarril } from './carriles';
import { textoDeLaMarca } from './eje-de-fechas';

export interface CeldaDeLaTabla {
  /** Lo que dice la celda: la lectura del punto («96 kg · 5 rep · RIR 1»), con lo indicado y lo cargado después. */
  readonly texto: string;
  readonly marca: MarcaSemantica | null;
  readonly tarde: boolean;
  /** La celda tiene algo registrado (no solo lo indicado): cuenta para «Lo último» de su carril. */
  readonly registrada: boolean;
}

export interface FilaDeLaTabla {
  readonly fecha: string;
  /** Una celda por columna, en el orden de `columnas`; `null` si ese carril no tiene nada esa fecha. */
  readonly celdas: readonly (CeldaDeLaTabla | null)[];
}

export interface ColumnaDeLaTabla {
  readonly id: string;
  readonly nombre: string;
  readonly unidad: string;
  /**
   * Pasada final M11: el encabezado de arriba que agrupa columnas seguidas («Calorías (kcal)» sobre «Registrado ·
   * Indicado · Diferencia»). Con grupo, la unidad va en el grupo y la columna dice solo su nombre.
   */
  readonly grupo?: string;
}

export interface FilasDeLaTabla {
  readonly columnas: readonly ColumnaDeLaTabla[];
  readonly filas: readonly FilaDeLaTabla[];
  /** «del 3 al 7/11, sin registros», en orden. */
  readonly sinRegistros: readonly string[];
  /** Pasada final M11: lo que aclaran las marcas cortas de las celdas («(subtotal)», «—»), una vez, debajo de la tabla. */
  readonly pie?: readonly string[];
}

/** Los grupos de columnas seguidas, en orden: una columna sin grupo es un grupo de una, sin nombre. */
export function gruposDeColumnas(columnas: readonly ColumnaDeLaTabla[]): readonly { readonly grupo: string | null; readonly columnas: readonly ColumnaDeLaTabla[] }[] {
  const grupos: { grupo: string | null; columnas: ColumnaDeLaTabla[] }[] = [];
  for (const c of columnas) {
    const ultimo = grupos[grupos.length - 1];
    if (c.grupo !== undefined && ultimo && ultimo.grupo === c.grupo) ultimo.columnas.push(c);
    else grupos.push({ grupo: c.grupo ?? null, columnas: [c] });
  }
  return grupos;
}

export const TEXTO_SIN_DATO = 'sin dato';

/**
 * Lo que la forma de la marca dice y la tabla también tiene que decir con palabras (la forma no llega al lector de
 * pantalla): lo precargado del plan, lo observado por el profesional, lo reportado y lo calculado. Si la lectura del punto
 * ya lo dice, no se repite. Lo hueco (el subtotal, lo orientativo) lo dice la lectura de cada gráfico, que sabe por qué.
 */
const LO_QUE_DICE_LA_MARCA: Readonly<Partial<Record<MarcaSemantica, { readonly texto: string; readonly yaDicho: RegExp }>>> = {
  HUECA_GRIS: { texto: 'tildado sin escribir: los números del plan', yaDicho: /tildad/i },
  ROMBO: { texto: 'observado por el profesional', yaDicho: /observad/i },
  CONTORNO_CORTADO: { texto: 'reportado', yaDicho: /reportad/i },
  PUNTO_ADENTRO: { texto: 'calculado', yaDicho: /calculad/i },
};

function lecturaConSuMarca(p: PuntoDelCarril): string {
  const marca = LO_QUE_DICE_LA_MARCA[p.marca];
  const conMarca = marca && !marca.yaDicho.test(p.lectura) ? `${p.lectura} (${marca.texto})` : p.lectura;
  return p.tarde ? `${conMarca} (cargado después)` : conMarca;
}

function celdaDe(c: CarrilDePuntos, fecha: string): CeldaDeLaTabla | null {
  const registrados = c.puntos.filter((p) => p.fecha === fecha && p.valor !== null);
  const indicados = c.indicado.filter((p) => p.fecha === fecha && (p.valor !== null || p.rango !== null));
  if (registrados.length === 0 && indicados.length === 0) return null;
  const partes = [
    ...registrados.map(lecturaConSuMarca),
    ...indicados.map((p) => `indicado: ${p.lectura}`),
  ];
  const primera = registrados[0] ?? indicados[0];
  return { texto: partes.join(' · '), marca: primera.marca, tarde: registrados.some((p) => p.tarde), registrada: registrados.length > 0 };
}

/** Los días seguidos sin registros en todos los carriles de puntos, dichos como texto. */
function tramosSinRegistros(carriles: readonly CarrilDePuntos[]): string[] {
  if (carriles.length === 0) return [];
  const estados = new Map<string, boolean>();
  for (const c of carriles) for (const d of c.cobertura) estados.set(d.fecha, (estados.get(d.fecha) ?? true) && d.estado === 'sin');
  const dias = [...estados.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const textos: string[] = [];
  let inicio: string | null = null;
  let fin: string | null = null;
  const cerrar = () => {
    if (inicio !== null && fin !== null) textos.push(inicio === fin ? `el ${textoDeLaMarca(inicio)}, sin registros` : `del ${textoDeLaMarca(inicio)} al ${textoDeLaMarca(fin)}, sin registros`);
    inicio = null;
    fin = null;
  };
  for (const [fecha, sin] of dias) {
    if (sin) {
      if (inicio === null) inicio = fecha;
      fin = fecha;
    } else cerrar();
  }
  cerrar();
  return textos;
}

/** La tabla de un gráfico. Los carriles de eventos (la cinta) no son columnas: tienen su propia lista. */
export function tablaEquivalente(carriles: readonly Carril[]): FilasDeLaTabla {
  const columnas = carriles.filter((c): c is Exclude<Carril, { tipo: 'EVENTOS' }> => c.tipo !== 'EVENTOS');
  const fechas = new Set<string>();
  for (const c of columnas) {
    if (c.tipo === 'PUNTOS') for (const p of [...c.puntos, ...c.indicado]) if (p.valor !== null || p.rango !== null) fechas.add(p.fecha);
    if (c.tipo === 'BARRAS_SEMANALES') for (const s of c.semanas) if (s.valor !== null || s.conDias === true) fechas.add(s.lunes);
  }
  const filas = [...fechas].sort().map((fecha) => ({
    fecha,
    celdas: columnas.map((c): CeldaDeLaTabla | null => {
      if (c.tipo === 'PUNTOS') return celdaDe(c, fecha);
      const s = c.semanas.find((x) => x.lunes === fecha && (x.valor !== null || x.conDias === true));
      // Una semana sin media (GR-VC12) dice por qué en su celda; no cuenta como lo último registrado.
      if (s && s.valor === null) return { texto: s.lectura, marca: 'HUECA', tarde: false, registrada: false };
      return s ? { texto: s.lectura, marca: s.entera === false ? 'HUECA' : 'LLENA', tarde: false, registrada: true } : null;
    }),
  }));
  return {
    columnas: columnas.map((c) => ({ id: c.id, nombre: c.nombre, unidad: c.unidad })),
    filas,
    sinRegistros: tramosSinRegistros(columnas.filter((c): c is CarrilDePuntos => c.tipo === 'PUNTOS')),
  };
}

/**
 * Lo último de cada carril, con su fecha (revisión del 15/11; GR-V12): la última celda con algo registrado de cada columna,
 * no la fila de la fecha más nueva de todas. Con Peso del 10 nov y Calorías del 14 nov, el peso dice el suyo, no «sin
 * dato». Un carril sin nada registrado dice «sin dato».
 */
export function loUltimoDeCadaCarril(tabla: FilasDeLaTabla): readonly { readonly nombre: string; readonly texto: string; readonly fecha: string | null }[] {
  return tabla.columnas.map((c, i) => {
    for (let k = tabla.filas.length - 1; k >= 0; k--) {
      const fila = tabla.filas[k] as FilaDeLaTabla;
      const celda = fila.celdas[i];
      if (celda && celda.registrada) return { nombre: c.nombre, texto: celda.texto, fecha: fila.fecha };
    }
    return { nombre: c.nombre, texto: TEXTO_SIN_DATO, fecha: null };
  });
}

/** La lectura de una fecha, carril por carril: «Carga: 80 kg · RIR 1», o «sin dato». La comparten la lectura y la tabla. */
export function lecturaDeLaFecha(tabla: FilasDeLaTabla, fecha: string): readonly { readonly nombre: string; readonly texto: string }[] {
  const fila = tabla.filas.find((f) => f.fecha === fecha);
  return tabla.columnas.map((c, i) => ({ nombre: c.nombre, texto: fila?.celdas[i]?.texto ?? TEXTO_SIN_DATO }));
}
