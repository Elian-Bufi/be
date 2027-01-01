/**
 * Los análisis de laboratorio: qué es cada uno, en qué unidad se escribe y con qué código viaja.
 *
 * **Manda el rango que vino con el resultado.** Cada laboratorio fija y verifica los suyos (Resolución 594/2023), y
 * cambian con el método, la edad y el sexo. Lo de `referencia` acompaña: sirve para entender un número, no para juzgarlo.
 * Donde no se confirmó una referencia argentina, se dice, y la de afuera va en la nota.
 */
import { conComa, fueraDeLoQueEntra, primerMotivo, redondear, sinCuenta, type Cuenta } from './comun';
import type { IdFuenteClinica } from './fuentes';

export interface ReferenciaDeAfuera {
  readonly texto: string;
  readonly fuente: IdFuenteClinica;
}
export interface Analisis {
  readonly nombre: string;
  /** Como se escribe en la pantalla. */
  readonly unidad: string;
  /** Como viaja: código UCUM. */
  readonly ucum: string;
  /** Código LOINC confirmado en la tabla de la NLM (2026). */
  readonly loinc: string;
  readonly decimales: number;
  /** Lo que puede ser una persona viva: fuera de acá es un error de carga. */
  readonly posible: readonly [number, number];
  /** La argentina, cuando se confirmó. */
  readonly argentina: { readonly texto: string; readonly fuentes: readonly IdFuenteClinica[] } | null;
  readonly afuera: ReferenciaDeAfuera | null;
  /** Cuánto varía solo, en porcentaje: en una misma persona (`propia`) y entre personas (`entre`). */
  readonly variacion: { readonly propia: number; readonly entre: number } | null;
}

const CATALOGO = {
  creatinina: { nombre: 'Creatinina', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '2160-0', decimales: 2, posible: [0.1, 25], argentina: null, afuera: { texto: 'Mujeres, 0,50 a 1,10; varones, 0,70 a 1,30', fuente: 'abim' }, variacion: { propia: 4.4, entre: 16.2 } },
  filtrado: { nombre: 'Filtrado del riñón', unidad: 'ml/min/1,73 m²', ucum: 'mL/min/{1.73_m2}', loinc: '98979-8', decimales: 0, posible: [1, 200], argentina: { texto: 'La vía nacional manda a mirar si es menor de 60 o si baja más de 5 en un año', fuentes: ['viarenal', 'viarenalBaja'] }, afuera: null, variacion: null },
  hemoglobina: { nombre: 'Hemoglobina', unidad: 'g/dl', ucum: 'g/dL', loinc: '718-7', decimales: 1, posible: [2, 25], argentina: { texto: 'Se llama anemia a menos de 12 en mujeres y menos de 13 en varones, a nivel del mar', fuentes: ['icsacAnemia', 'gastroAnemia'] }, afuera: { texto: 'Mujeres, 12 a 16; varones, 14 a 18', fuente: 'abim' }, variacion: { propia: 2.7, entre: 6.2 } },
  tsh: { nombre: 'TSH', unidad: 'mUI/l', ucum: 'm[IU]/L', loinc: '3016-3', decimales: 1, posible: [0, 500], argentina: null, afuera: { texto: '0,5 a 4,0', fuente: 'abim' }, variacion: { propia: 17.9, entre: 36.1 } },
  pcr: { nombre: 'Proteína C reactiva', unidad: 'mg/l', ucum: 'mg/L', loinc: '1988-5', decimales: 0, posible: [0, 700], argentina: null, afuera: { texto: 'Hasta 8', fuente: 'abim' }, variacion: null },
  potasio: { nombre: 'Potasio', unidad: 'mmol/l', ucum: 'mmol/L', loinc: '2823-3', decimales: 1, posible: [1, 12], argentina: { texto: 'La vía renal nacional manda a mirar si se queda por debajo de 3,5 o por encima de 5,5', fuentes: ['viarenalK'] }, afuera: { texto: '3,5 a 5,0', fuente: 'abim' }, variacion: { propia: 3.9, entre: 5.3 } },
  sodio: { nombre: 'Sodio', unidad: 'mmol/l', ucum: 'mmol/L', loinc: '2951-2', decimales: 0, posible: [90, 200], argentina: null, afuera: { texto: '136 a 145', fuente: 'abim' }, variacion: { propia: 0.5, entre: 0.7 } },
  calcio: { nombre: 'Calcio', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '17861-6', decimales: 1, posible: [2, 25], argentina: null, afuera: { texto: '8,6 a 10,2', fuente: 'abim' }, variacion: null },
  glucosa: { nombre: 'Glucosa', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '2345-7', decimales: 0, posible: [10, 1500], argentina: { texto: 'En ayunas, menos de 110, o menos de 100 si hay factores de riesgo', fuentes: ['dmAyunas'] }, afuera: { texto: 'En ayunas, 70 a 99', fuente: 'abim' }, variacion: { propia: 4.6, entre: 8.1 } },
  glicosilada: { nombre: 'Hemoglobina glicosilada', unidad: '%', ucum: '%', loinc: '4548-4', decimales: 1, posible: [2, 25], argentina: null, afuera: { texto: '4,0 a 5,6', fuente: 'abim' }, variacion: null },
  colesterol: { nombre: 'Colesterol total', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '2093-3', decimales: 0, posible: [20, 1500], argentina: { texto: 'Menos de 200', fuentes: ['lipMeta'] }, afuera: null, variacion: { propia: 5.2, entre: 15.3 } },
  hdl: { nombre: 'Colesterol HDL', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '2085-9', decimales: 0, posible: [3, 200], argentina: { texto: 'Mujeres, 50 o más; varones, 40 o más', fuentes: ['lipMeta'] }, afuera: null, variacion: null },
  ldl: { nombre: 'Colesterol LDL calculado', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '13457-7', decimales: 0, posible: [1, 1000], argentina: { texto: 'La meta depende del riesgo de cada persona: menos de 116, 100, 70 o 55', fuentes: ['lipMeta'] }, afuera: null, variacion: null },
  trigliceridos: { nombre: 'Triglicéridos', unidad: 'mg/dl', ucum: 'mg/dL', loinc: '2571-8', decimales: 0, posible: [10, 20000], argentina: { texto: 'Menos de 150 con ayuno y menos de 175 sin ayuno', fuentes: ['lipMeta'] }, afuera: null, variacion: null },
  plaquetas: { nombre: 'Plaquetas', unidad: 'miles/µl', ucum: '10*3/uL', loinc: '777-3', decimales: 0, posible: [1, 5000], argentina: null, afuera: { texto: '150 a 450', fuente: 'abim' }, variacion: null },
  rin: { nombre: 'RIN', unidad: '', ucum: '{INR}', loinc: '6301-6', decimales: 1, posible: [0.5, 20], argentina: null, afuera: null, variacion: null },
  albuminaEnOrina: { nombre: 'Albúmina sobre creatinina en orina', unidad: 'mg/g', ucum: 'mg/g', loinc: '9318-7', decimales: 0, posible: [0, 30000], argentina: { texto: 'Menos de 30', fuentes: ['viarenal'] }, afuera: { texto: 'Menos de 30', fuente: 'abim' }, variacion: null },
} as const satisfies Record<string, Analisis>;

export type IdAnalisis = keyof typeof CATALOGO;
export const ANALISIS: Readonly<Record<IdAnalisis, Analisis>> = CATALOGO;
export const SIN_REFERENCIA_ARGENTINA = 'No confirmamos una referencia argentina: vale el rango que trae el informe.';

export interface RangoDelInforme {
  readonly desde: number | null;
  readonly hasta: number | null;
}
export type Lugar = 'dentro' | 'por-debajo' | 'por-encima' | 'sin-rango';

/** Dónde cae un valor dentro del rango que trajo su informe. Los bordes están adentro. */
export function lugarEnElRango(valor: number, rango: RangoDelInforme | null): Lugar {
  if (!Number.isFinite(valor) || !rango || (rango.desde === null && rango.hasta === null)) return 'sin-rango';
  if (rango.desde !== null && rango.hasta !== null && rango.desde > rango.hasta) return 'sin-rango';
  if (rango.desde !== null && valor < rango.desde) return 'por-debajo';
  if (rango.hasta !== null && valor > rango.hasta) return 'por-encima';
  return 'dentro';
}
export const DICHO_DEL_LUGAR: Readonly<Record<Lugar, string>> = {
  dentro: 'Dentro del rango del informe',
  'por-debajo': 'Por debajo del rango del informe',
  'por-encima': 'Por encima del rango del informe',
  'sin-rango': 'El informe no trae rango',
};

export interface CambioReal {
  readonly cambio: number;
  /** Hasta cuánto puede subir o bajar sin que haya cambiado nada, en porcentaje. */
  readonly sube: number;
  readonly baja: number;
  readonly esMasDeLoQueVariaSolo: boolean;
  /** El laboratorio no informó su error: se usó la mitad de lo que varía la persona. */
  readonly errorSupuesto: boolean;
}
/** ¿Cambió de verdad, o es lo que ese análisis se mueve solo? Valor de cambio de referencia, asimétrico, al 95 %. */
export function cambioReal(e: { readonly analisis: IdAnalisis; readonly antes: number; readonly ahora: number; readonly errorDelLaboratorio?: number | null }): Cuenta<CambioReal> {
  const a = ANALISIS[e.analisis];
  if (!a.variacion) return sinCuenta(`No tenemos con fuente cuánto varía solo: ${a.nombre}.`);
  const minimo = Math.max(a.posible[0], Number.MIN_VALUE);
  const mal = primerMotivo(
    fueraDeLoQueEntra('El valor de antes', e.antes, minimo, a.posible[1]),
    fueraDeLoQueEntra('El valor de ahora', e.ahora, minimo, a.posible[1]),
    e.errorDelLaboratorio === null || e.errorDelLaboratorio === undefined ? null : fueraDeLoQueEntra('El error del laboratorio', e.errorDelLaboratorio, 0, 50),
  );
  if (mal) return sinCuenta(mal);
  const errorSupuesto = e.errorDelLaboratorio === null || e.errorDelLaboratorio === undefined;
  const propia = a.variacion.propia / 100;
  const laboratorio = (errorSupuesto ? a.variacion.propia / 2 : (e.errorDelLaboratorio as number)) / 100;
  const s = Math.sqrt(Math.log(1 + laboratorio ** 2) + Math.log(1 + propia ** 2));
  const z = 1.96 * Math.SQRT2 * s;
  const [sube, baja, cambio] = [(Math.exp(z) - 1) * 100, (Math.exp(-z) - 1) * 100, ((e.ahora - e.antes) / e.antes) * 100];
  return {
    ok: true,
    cambio: redondear(cambio, 1),
    sube: redondear(sube, 1),
    baja: redondear(baja, 1),
    esMasDeLoQueVariaSolo: cambio > sube || cambio < baja,
    errorSupuesto,
    fuentes: ['rcvLog', 'variacionTabla'],
    noDice: 'No dice por qué cambió. Vale si las dos muestras se sacaron en condiciones parecidas y con el mismo método.',
  };
}

/** Si el rango general sirve para esta persona. Por debajo de 0,60, su propio historial dice más. */
export function sirveElRango(analisis: IdAnalisis): Cuenta<{ readonly indice: number; readonly miraSuHistorial: boolean }> {
  const v = ANALISIS[analisis].variacion;
  if (!v) return sinCuenta(`No tenemos con fuente cuánto varía solo: ${ANALISIS[analisis].nombre}.`);
  const exacto = v.propia / v.entre;
  return { ok: true, indice: redondear(exacto, 2), miraSuHistorial: exacto < 0.6, fuentes: ['variacionTabla', 'res594Rangos'], noDice: 'Habla del análisis, no de la persona.' };
}

const CRITICOS: Partial<Record<IdAnalisis, readonly [number | null, number]>> = {
  glucosa: [50, 500],
  potasio: [2.8, 6],
  sodio: [120, 160],
  calcio: [6, 13],
  hemoglobina: [6, 20],
  plaquetas: [20, 1000],
  rin: [null, 5],
};
export interface ValorCritico {
  readonly lado: 'bajo' | 'alto' | null;
  readonly corte: number | null;
  /** Para avisar por teléfono, en minutos desde que se verificó. */
  readonly minutos: 20 | 60;
}
/** Un valor que obliga a llamar. El corte es el del laboratorio; si no lo cargó, uno de arranque, de afuera. */
export function valorCritico(e: { readonly analisis: IdAnalisis; readonly valor: number; readonly internado: boolean; readonly cortesDelLaboratorio?: { readonly bajo: number | null; readonly alto: number | null } | null }): Cuenta<ValorCritico> {
  const a = ANALISIS[e.analisis];
  const propio = e.cortesDelLaboratorio ?? null;
  const [bajo, alto] = propio ? [propio.bajo, propio.alto] : (CRITICOS[e.analisis] ?? [null, null]);
  if (bajo === null && alto === null) return sinCuenta(`No hay un corte cargado para ${a.nombre}: lo fija el laboratorio.`);
  const mal = fueraDeLoQueEntra(a.nombre, e.valor, a.posible[0], a.posible[1]);
  if (mal) return sinCuenta(mal);
  const lado = bajo !== null && e.valor <= bajo ? 'bajo' : alto !== null && e.valor >= alto ? 'alto' : null;
  return {
    ok: true,
    lado,
    corte: lado === 'bajo' ? bajo : lado === 'alto' ? alto : null,
    minutos: e.internado ? 20 : 60,
    fuentes: propio ? ['fbaCriticos', 'res594Criticos'] : ['fbaCriticos', 'res594Criticos', 'criticosEeuu'],
    noDice: propio ? 'No dice qué le pasa a la persona.' : 'El corte es de hospitales de Estados Unidos y sirve para arrancar: cada laboratorio fija el suyo. No dice qué le pasa a la persona.',
  };
}

interface Factor {
  readonly de: string;
  readonly a: string;
  readonly por: number;
  readonly fuente: IdFuenteClinica;
}
const CAMBIOS = {
  glucosa: { de: 'mg/dL', a: 'mmol/L', por: 0.0555, fuente: 'factores' },
  creatinina: { de: 'mg/dL', a: 'umol/L', por: 88.4, fuente: 'factorCreatinina' },
  colesterol: { de: 'mg/dL', a: 'mmol/L', por: 0.0259, fuente: 'factores' },
  hdl: { de: 'mg/dL', a: 'mmol/L', por: 0.0259, fuente: 'factores' },
  ldl: { de: 'mg/dL', a: 'mmol/L', por: 0.0259, fuente: 'factores' },
  trigliceridos: { de: 'mg/dL', a: 'mmol/L', por: 0.0113, fuente: 'factores' },
  calcio: { de: 'mg/dL', a: 'mmol/L', por: 0.25, fuente: 'factorMas' },
} as const satisfies Partial<Record<IdAnalisis, Factor>>;
export type AnalisisConCambio = keyof typeof CAMBIOS;
export const CAMBIOS_DE_UNIDAD: Readonly<Record<AnalisisConCambio, Factor>> = CAMBIOS;

/** Pasa un valor de una unidad a la otra. El original se guarda siempre: esto es para leerlo. */
export function cambiarDeUnidad(analisis: AnalisisConCambio, valor: number, desde: string): Cuenta<{ readonly valor: number; readonly ucum: string; readonly texto: string }> {
  const c = CAMBIOS_DE_UNIDAD[analisis];
  if (!Number.isFinite(valor) || valor < 0) return sinCuenta('Falta el número.');
  if (desde !== c.de && desde !== c.a) return sinCuenta(`${ANALISIS[analisis].nombre}: la unidad ${desde} no es ${c.de} ni ${c.a}.`);
  const v = desde === c.de ? valor * c.por : valor / c.por;
  const ucum = desde === c.de ? c.a : c.de;
  const redondo = redondear(v, v >= 100 ? 1 : 2);
  return { ok: true, valor: v, ucum, texto: `${conComa(redondo, v >= 100 ? 1 : 2)} ${ucum}`, fuentes: [c.fuente], noDice: 'Es el mismo resultado escrito en otra unidad.' };
}

/** Lo que dice un laboratorio del estado de un resultado (HL7 v2.5.1, tabla 0085). */
export interface ResultadoQueLlega {
  readonly estado: string;
  readonly loinc: string | null;
  readonly ucum: string | null;
  readonly deQuien: 'confirmada' | 'dudosa';
  readonly yaHabiaUno: boolean;
}
export type DestinoDelResultado = 'guardar' | 'guardar-provisorio' | 'corregir' | 'retirar' | 'sin-valor' | 'frenar';
/** La puerta de entrada: un resultado que no se sabe de quién es, qué es o en qué unidad está, no entra solo. */
export function recibirResultado(r: ResultadoQueLlega): { readonly destino: DestinoDelResultado; readonly motivo: string } {
  if (r.deQuien !== 'confirmada') return { destino: 'frenar', motivo: 'No se sabe de quién es.' };
  const analisis = (Object.values(ANALISIS) as readonly Analisis[]).find((a) => a.loinc === r.loinc);
  if (!r.loinc || !/^\d{1,7}-\d$/.test(r.loinc)) return { destino: 'frenar', motivo: 'Viene sin código LOINC.' };
  if (!analisis) return { destino: 'frenar', motivo: 'Ese análisis todavía no está en la lista de BE.' };
  if (r.estado === 'W' || r.estado === 'D') return { destino: 'retirar', motivo: 'El laboratorio lo retiró. El hecho queda, con su rastro.' };
  if (['I', 'N', 'O', 'X'].includes(r.estado)) return { destino: 'sin-valor', motivo: 'Todavía no hay un número.' };
  if (!['C', 'F', 'P', 'R', 'S'].includes(r.estado)) return { destino: 'frenar', motivo: 'El estado no se conoce.' };
  if (r.ucum !== analisis.ucum) return { destino: 'frenar', motivo: 'La unidad no es la que se espera.' };
  if (r.estado === 'C') return r.yaHabiaUno ? { destino: 'corregir', motivo: 'Corrige a uno anterior. Se avisa a quien lo había visto.' } : { destino: 'guardar', motivo: 'Viene corregido y no había otro.' };
  if (r.estado === 'F') return { destino: 'guardar', motivo: 'Es el resultado final.' };
  return { destino: 'guardar-provisorio', motivo: 'Puede cambiar.' };
}
