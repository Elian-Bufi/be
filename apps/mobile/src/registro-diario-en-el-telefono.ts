/**
 * DL-209 · El registro diario en el teléfono: pasos, peso y horas de sueño (pedido de Dirección del 2026-12-02). Lo puro
 * de la tarjeta «Hoy» de Inicio y de «Tus últimos 14 días», sin React, para probarlo con Jest:
 * - qué se ve de cada dato (su valor, o «Cargar» si falta: un faltante no es un cero);
 * - la línea de quién lo ve, con lo que dice la API de la autorización de los hábitos;
 * - qué decir después de guardar: sin calificar, sin avisos insistentes. Un 409 vuelve a leer y lo dice una vez.
 *
 * **«Tu día»** (propuesta de datos diarios del 2026-12-02, sin cambiar la API): con los 14 días que ya lee la app, cada
 * dato muestra el de hoy y, debajo, una tira de los últimos 7 días (`tiraDelDato`). Un día sin el dato es un hueco,
 * nunca un cero, y la tira no cuenta nada seguido: no es una racha. El sueño se carga con − y + de a 15 minutos, desde
 * lo último que se cargó, y la hoja nombra la noche («del martes 1 al miércoles 2»).
 *
 * **La nota para tu profesional** (DL-225, pedido de Dirección del 2026-12-04): un mensaje del día, fuera de todo
 * contexto, debajo de los tres datos. Lo puro: qué se manda al guardar (nada si no cambió; nunca `""`), el contador y la
 * línea de quién la ve, con la misma regla que los otros datos.
 */
import {
  COPY_REGISTRO_DIARIO as C,
  cuerpoParaGuardarElDato,
  cuerpoParaGuardarLaNota,
  DATOS_DEL_REGISTRO_DIARIO,
  LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA,
  LIMITES_DEL_REGISTRO_DIARIO,
  normalizarNotaDelDia,
  textoDelDato,
  textoDeSueno,
  ultimosDiasCiviles,
  valorDelDato,
  type DatoDelRegistroDiario,
  type DiaDelRegistro,
  type GuardarDiaDelRegistroRequest,
  type MiRegistroDiarioResponse,
  type Resultado,
} from '@be/domain';
import { diaDeLaSemana, diaYMes } from './formato';

export const NOMBRE_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, string>> = { pasos: C.pasos, peso: C.peso, sueno: C.sueno };
export const PISTA_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, string>> = { pasos: C.pistaPasos, peso: `${C.pistaPeso} Con coma o punto, como quieras.`, sueno: C.pistaSueno };

/** Los textos de «Tu día» que no están en el dominio: solo los usa la APK. */
export const COPY_DE_TU_DIA = {
  titulo: 'Tu día',
  /** Va con la tilde de la familia de íconos delante (PA-06: ningún glifo hace de ícono). */
  guardado: 'Guardado',
  /** Para el lector de pantalla, al guardar. */
  guardadoParaLeer: (nombre: string): string => `${nombre}: guardado.`,
  sinDato: 'sin dato',
  menos: 'Quince minutos menos',
  mas: 'Quince minutos más',
  escribirlo: 'Escribirlo',
  usarMasYMenos: 'Usar − y +',
  laNoche: (noche: string): string => `La noche ${noche}. Las horas que dormiste, no las que estuviste en la cama.`,
  empiezaEnEseDia: 'Lo que cargaste para esa noche. De a 15 minutos.',
  empiezaEnLaUltima: (texto: string): string => `Empieza en tu última noche cargada (${texto}). De a 15 minutos.`,
} as const;

/** El color de cada dato: el de su métrica en el website, en los dos temas (tokens de `tema.ts`). */
export const COLOR_DEL_DATO = { pasos: 'metrica1', sueno: 'metrica2', peso: 'metrica3' } as const satisfies Readonly<Record<DatoDelRegistroDiario, string>>;

// ─── La tira de 7 días ──────────────────────────────────────────────────────────────────────────────

/** Cuántos días muestra la tira de cada dato en «Tu día». */
export const DIAS_DE_LA_TIRA = 7;

export interface DiaDeLaTira {
  readonly fecha: string;
  /** El dato de ese día, o `null`: un hueco, nunca un cero. */
  readonly valor: number | null;
  /**
   * Dónde va su marca, de 0 a 1: el alto de la barra (pasos y sueño, desde cero) o la altura del punto (el peso, entre el
   * menor y el mayor de la semana). `null` sin dato.
   */
  readonly altura: number | null;
  /** «Pasos, martes 1: sin dato». */
  readonly paraLeer: string;
}

export interface TiraDelDato {
  readonly dato: DatoDelRegistroDiario;
  /** Barras para lo que se suma en el día (pasos, sueño); puntos huecos para el peso de la balanza. */
  readonly forma: 'barra' | 'punto';
  /** Del más viejo a hoy. */
  readonly dias: readonly DiaDeLaTira[];
  /** Lo que lee TalkBack de la tira entera: cada día, con su texto. */
  readonly paraLeer: string;
}

/** «martes 1»: el día de la semana y el número, para leer. */
const diaParaLeer = (fecha: string): string => `${diaDeLaSemana(fecha)} ${Number(fecha.slice(8, 10))}`;

/** La tira de un dato: los últimos 7 días hasta `hoy`, con lo que la app ya leyó (API-DIA-01 trae 14). */
export function tiraDelDato(hoy: string, dias: readonly DiaDelRegistro[], dato: DatoDelRegistroDiario): TiraDelDato {
  const porFecha = new Map(dias.map((d) => [d.date, d] as const));
  const fechas = ultimosDiasCiviles(hoy, DIAS_DE_LA_TIRA).reverse();
  const valores = fechas.map((f) => valorDelDato(porFecha.get(f) ?? null, dato));
  const conDato = valores.filter((v): v is number => v !== null);
  const forma = dato === 'peso' ? 'punto' : 'barra';
  const mayor = conDato.length > 0 ? Math.max(...conDato) : 0;
  const menor = conDato.length > 0 ? Math.min(...conDato) : 0;
  const altura = (v: number): number => (forma === 'barra' ? (mayor > 0 ? v / mayor : 0) : mayor > menor ? (v - menor) / (mayor - menor) : 0.5);
  const nombre = NOMBRE_DEL_DATO[dato];
  const diasDeLaTira = fechas.map((fecha, i): DiaDeLaTira => {
    const valor = valores[i]!;
    return { fecha, valor, altura: valor === null ? null : altura(valor), paraLeer: `${nombre}, ${diaParaLeer(fecha)}: ${valor === null ? COPY_DE_TU_DIA.sinDato : textoDelDato(dato, valor)}` };
  });
  return { dato, forma, dias: diasDeLaTira, paraLeer: diasDeLaTira.map((d) => d.paraLeer).join('. ') };
}

// ─── El sueño, de a 15 minutos ──────────────────────────────────────────────────────────────────────

/** Cuánto suma o resta cada toque de − y +: un cuarto de hora, el paso del dato (`LIMITES_DEL_REGISTRO_DIARIO`). */
export const PASO_DEL_SUENO = LIMITES_DEL_REGISTRO_DIARIO.horasDeSueno.paso;

/** Un toque de − (`-1`) o de + (`1`): de a 15 minutos, entre 0 y 24 horas, siempre en cuartos de hora. */
export function sumarAlSueno(horas: number, sentido: 1 | -1): number {
  const { minimo, maximo } = LIMITES_DEL_REGISTRO_DIARIO.horasDeSueno;
  const enCuartos = Math.round(horas / PASO_DEL_SUENO) + sentido;
  return Math.min(maximo, Math.max(minimo, enCuartos * PASO_DEL_SUENO));
}

/**
 * Las horas de sueño de un día son las de la noche anterior (DL-209): la que va del día de antes a ese día. «del martes 1
 * al miércoles 2», o con los meses si cambian: «del lunes 30 de noviembre al martes 1 de diciembre».
 */
export function nocheDelDia(fecha: string): string {
  const anterior = ultimosDiasCiviles(fecha, 2)[1]!;
  if (anterior.slice(0, 7) === fecha.slice(0, 7)) return `del ${diaParaLeer(anterior)} al ${diaParaLeer(fecha)}`;
  return `del ${diaDeLaSemana(anterior)} ${diaYMes(anterior)} al ${diaDeLaSemana(fecha)} ${diaYMes(fecha)}`;
}

export type InicioDelSueno =
  | { readonly origen: 'ESE_DIA' | 'ULTIMA'; readonly horas: number }
  /** Nunca cargó el sueño: se escribe con el teclado; ningún número se propone. */
  | { readonly origen: 'NINGUNO'; readonly horas: null };

/**
 * Desde dónde arrancan − y +: lo cargado para esa noche; si no, la última noche cargada en lo que la app ya leyó. Sin
 * ninguna, no se propone un número: cualquiera sonaría a lo que «habría que» dormir.
 */
export function suenoParaEmpezar(fecha: string, dias: readonly DiaDelRegistro[]): InicioDelSueno {
  const propio = valorDelDato(dias.find((d) => d.date === fecha) ?? null, 'sueno');
  if (propio !== null) return { origen: 'ESE_DIA', horas: propio };
  const ultima = [...dias].filter((d) => d.sleepHours !== null).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
  return ultima ? { origen: 'ULTIMA', horas: ultima.sleepHours! } : { origen: 'NINGUNO', horas: null };
}

/** La línea debajo de las horas: desde dónde arrancó. */
export function pistaDelInicioDelSueno(inicio: InicioDelSueno): string | null {
  if (inicio.origen === 'ESE_DIA') return COPY_DE_TU_DIA.empiezaEnEseDia;
  if (inicio.origen === 'ULTIMA') return COPY_DE_TU_DIA.empiezaEnLaUltima(textoDeSueno(inicio.horas));
  return null;
}

/** Las horas para el lector de pantalla: «7 horas 15 minutos», «1 hora», «45 minutos». */
export function suenoParaLeer(horas: number): string {
  const minutosTotales = Math.round(horas * 60);
  const h = Math.floor(minutosTotales / 60);
  const m = minutosTotales % 60;
  const textoDeHoras = `${h} ${h === 1 ? 'hora' : 'horas'}`;
  const textoDeMinutos = `${m} ${m === 1 ? 'minuto' : 'minutos'}`;
  if (h === 0) return textoDeMinutos;
  return m === 0 ? textoDeHoras : `${textoDeHoras} ${textoDeMinutos}`;
}
/** El teclado de cada dato: los pasos sin coma; el peso y el sueño con ella. */
export const TECLADO_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, 'number-pad' | 'decimal-pad'>> = { pasos: 'number-pad', peso: 'decimal-pad', sueno: 'decimal-pad' };

/** Lo vigente de una fecha en la lectura, o `null` si ese día no tiene ninguna versión. */
export function diaDe(datos: MiRegistroDiarioResponse['data'], fecha: string): DiaDelRegistro | null {
  return datos.days.find((d) => d.date === fecha) ?? null;
}

export interface CeldaDelDato {
  readonly dato: DatoDelRegistroDiario;
  readonly nombre: string;
  /** El valor con su unidad («8.432», «72,4 kg», «7 h 30 min»), o `null` si falta. */
  readonly texto: string | null;
  /** Lo que dice el lector de pantalla al tocarla. */
  readonly paraLeer: string;
}

/** Las tres celdas de un día, en el orden de siempre: pasos, peso y sueño. */
export function celdasDelDia(dia: DiaDelRegistro | null): CeldaDelDato[] {
  return DATOS_DEL_REGISTRO_DIARIO.map((dato) => {
    const valor = valorDelDato(dia, dato);
    const texto = valor === null ? null : textoDelDato(dato, valor);
    return { dato, nombre: NOMBRE_DEL_DATO[dato], texto, paraLeer: C.paraLeer(NOMBRE_DEL_DATO[dato], texto) };
  });
}

/** La línea de quién lo ve: con la autorización activa y alguien que la recibe, «Lo ven los profesionales…». */
export function lineaDeQuienLoVe(sharing: MiRegistroDiarioResponse['data']['sharing']): string {
  return sharing.status === 'ACTIVE' && sharing.receivingProfessionals > 0 ? C.quienLoVeCompartido : C.quienLoVe;
}

/** El cuerpo de API-DIA-02 para cambiar (o quitar, con `null`) un dato del día sin tocar los otros. */
export function cuerpoDelDato(dia: DiaDelRegistro | null, dato: DatoDelRegistroDiario, valor: number | null): GuardarDiaDelRegistroRequest {
  return cuerpoParaGuardarElDato(dia, dato, valor);
}

// ─── La nota para tu profesional (DL-225) ───────────────────────────────────────────────────────────

/** El largo máximo del campo (`maxLength`): el mismo que cuenta el contrato. */
export const LARGO_DE_LA_NOTA = LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA;

/** La nota de un día, o `null`: sin nota, o una API que todavía no la manda. */
export const notaDelDia = (dia: DiaDelRegistro | null): string | null => dia?.note ?? null;

/** La línea de quién la ve: la misma regla que los otros datos del día, dicha para un mensaje. */
export function lineaDeQuienLaVe(sharing: MiRegistroDiarioResponse['data']['sharing']): string {
  return sharing.status === 'ACTIVE' && sharing.receivingProfessionals > 0 ? C.notaQuienLaVeCompartido : C.notaQuienLaVe;
}

/** «12 de 500», debajo del campo: lo que se escribió, sin calificarlo. */
export const contadorDeLaNota = (texto: string): string => C.notaContador(texto.length);

export type CambioDeLaNota =
  /** Lo escrito dice lo mismo que la nota guardada (o los dos están vacíos): no hay nada que mandar. */
  | { readonly tipo: 'igual' }
  | { readonly tipo: 'guardar'; readonly cuerpo: GuardarDiaDelRegistroRequest };

/**
 * Qué hacer con lo escrito al tocar Guardar: si limpio dice lo mismo que lo guardado, nada; si no, el cuerpo de API-DIA-02
 * con los tres datos de siempre y la nota nueva (vacía la borra). Nunca manda `""`.
 */
export function cambioDeLaNota(dia: DiaDelRegistro | null, texto: string): CambioDeLaNota {
  if (normalizarNotaDelDia(texto) === notaDelDia(dia)) return { tipo: 'igual' };
  return { tipo: 'guardar', cuerpo: cuerpoParaGuardarLaNota(dia, texto) };
}

/** El cuerpo de API-DIA-02 para borrar la nota de un día sin tocar los tres datos. */
export const cuerpoParaBorrarLaNota = (dia: DiaDelRegistro | null): GuardarDiaDelRegistroRequest => cuerpoParaGuardarLaNota(dia, '');

/** Las fechas de los días con nota, en lo que la app ya leyó: «Tus últimos 14 días» las marca. */
export function diasConNota(dias: readonly DiaDelRegistro[]): ReadonlySet<string> {
  return new Set(dias.filter((d) => notaDelDia(d) !== null).map((d) => d.date));
}

export type DespuesDeGuardar =
  | { readonly tipo: 'guardado' }
  /** Otro teléfono cambió ese día: se vuelve a leer y se dice una vez, sin pisar nada. */
  | { readonly tipo: 'releer'; readonly texto: string }
  | { readonly tipo: 'sin-a3'; readonly texto: string }
  /** Se queda en el campo, con lo escrito, para volver a intentar. */
  | { readonly tipo: 'error'; readonly texto: string };

export function despuesDeGuardar(r: Resultado<unknown>): DespuesDeGuardar {
  if (r.ok) return { tipo: 'guardado' };
  if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') return { tipo: 'releer', texto: C.cambioEnOtroLado };
  if (r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') return { tipo: 'sin-a3', texto: C.necesitaA3 };
  return { tipo: 'error', texto: C.noSeGuardo };
}
