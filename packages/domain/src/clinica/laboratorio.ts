/**
 * Los análisis de laboratorio: qué es cada uno, en qué unidad se escribe y con qué código viaja.
 *
 * **Manda el rango que vino con el resultado.** Cada laboratorio fija y verifica los suyos (Resolución 594/2023), y
 * cambian con el método, la edad y el sexo. Lo de `referencia` acompaña: sirve para entender un número, no para juzgarlo.
 * Donde no se confirmó una referencia argentina, se dice, y la de afuera va en la nota.
 */
import { conComa, fueraDeLoQueEntra, numeroExacto, primerMotivo, redondear, sinCuenta, type Comparador, type Cuenta, type Medida } from './comun';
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
/** `no-se-sabe`: vino con «<» o «>» y ese límite no alcanza para decirlo. «<5» contra un rango de 0,4 a 4,2 puede ser cualquier cosa. */
export type Lugar = 'dentro' | 'por-debajo' | 'por-encima' | 'sin-rango' | 'no-se-sabe';

/** Dónde cae un valor dentro del rango que trajo su informe. Los bordes están adentro. */
export function lugarEnElRango(medida: Medida, rango: RangoDelInforme | null): Lugar {
  const { valor, comparador } = typeof medida === 'number' ? { valor: medida, comparador: undefined } : medida;
  const { desde, hasta } = rango ?? { desde: null, hasta: null };
  const usable = (n: number | null) => n === null || Number.isFinite(n);
  if (!Number.isFinite(valor) || !usable(desde) || !usable(hasta) || (desde === null && hasta === null)) return 'sin-rango';
  if (desde !== null && hasta !== null && desde > hasta) return 'sin-rango';
  if (comparador === '<' || comparador === '<=') {
    if (desde !== null && (comparador === '<' ? valor <= desde : valor < desde)) return 'por-debajo';
    // Ninguno de estos análisis da menos de cero: un rango que empieza ahí no tiene «por debajo».
    return hasta !== null && valor <= hasta && (desde === null || desde <= 0) ? 'dentro' : 'no-se-sabe';
  }
  if (comparador === '>' || comparador === '>=') {
    if (hasta !== null && (comparador === '>' ? valor >= hasta : valor > hasta)) return 'por-encima';
    return hasta === null && desde !== null && valor >= desde ? 'dentro' : 'no-se-sabe';
  }
  if (desde !== null && valor < desde) return 'por-debajo';
  if (hasta !== null && valor > hasta) return 'por-encima';
  return 'dentro';
}
export const DICHO_DEL_LUGAR: Readonly<Record<Lugar, string>> = {
  dentro: 'Dentro del rango del informe',
  'por-debajo': 'Por debajo del rango del informe',
  'por-encima': 'Por encima del rango del informe',
  'sin-rango': 'El informe no trae un rango que se pueda usar',
  'no-se-sabe': 'El laboratorio no dio un número exacto: no se puede saber si está dentro del rango',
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
/**
 * Con qué seguridad se dice que cambió: 95 %, **a dos lados**, porque se pregunta si cambió y no si subió. Por eso va 1,96,
 * que es lo que usa la fuente en su propia cuenta. La misma fuente transcribe 1,64 en la fórmula de la EFLM: es el 95 % a un
 * solo lado, para quien solo pregunta si subió o solo si bajó, y avisa con cambios más chicos.
 */
const Z_A_DOS_LADOS = 1.96;
export const DICHO_DEL_CAMBIO_REAL = 'Se mira para los dos lados, si subió o si bajó, y con una seguridad del 95 por ciento: en 5 de cada 100 comparaciones puede marcar un cambio que no hubo.';
/** ¿Cambió de verdad, o es lo que ese análisis se mueve solo? Valor de cambio de referencia, asimétrico. */
export function cambioReal(e: { readonly analisis: IdAnalisis; readonly antes: Medida; readonly ahora: Medida; readonly errorDelLaboratorio?: number | null }): Cuenta<CambioReal> {
  const a = ANALISIS[e.analisis];
  if (!a.variacion) return sinCuenta(`No tenemos con fuente cuánto varía solo: ${a.nombre}.`);
  const minimo = Math.max(a.posible[0], 0.001);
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
  const z = Z_A_DOS_LADOS * Math.SQRT2 * s;
  const [antes, ahora] = [numeroExacto(e.antes), numeroExacto(e.ahora)];
  const [sube, baja, cambio] = [(Math.exp(z) - 1) * 100, (Math.exp(-z) - 1) * 100, ((ahora - antes) / antes) * 100];
  return {
    ok: true,
    cambio: redondear(cambio, 1),
    sube: redondear(sube, 1),
    baja: redondear(baja, 1),
    esMasDeLoQueVariaSolo: cambio > sube || cambio < baja,
    errorSupuesto,
    fuentes: ['rcvLog', 'variacionTabla'],
    noDice: 'No dice por qué cambió. Se mira para los dos lados, con una seguridad del 95 %. Vale si las dos muestras se sacaron en condiciones parecidas y con el mismo método.',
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
  /** El número no puede ser, o no alcanza para saber si llega al corte: se llama al laboratorio ya. No es «está bien». */
  readonly confirmarYa: string | null;
  /** Para avisar por teléfono, en minutos desde que se verificó. */
  readonly minutos: 20 | 60;
}
/** Un valor que obliga a llamar. El corte es el del laboratorio; si no lo cargó, uno de arranque, de afuera. */
export function valorCritico(e: { readonly analisis: IdAnalisis; readonly valor: Medida; readonly internado: boolean; readonly cortesDelLaboratorio?: { readonly bajo: number | null; readonly alto: number | null } | null }): Cuenta<ValorCritico> {
  const a = ANALISIS[e.analisis];
  const propio = e.cortesDelLaboratorio ?? null;
  const [bajo, alto] = propio ? [propio.bajo, propio.alto] : (CRITICOS[e.analisis] ?? [null, null]);
  const { valor, comparador } = typeof e.valor === 'number' ? { valor: e.valor, comparador: undefined } : e.valor;
  if (!Number.isFinite(valor)) return sinCuenta(`${a.nombre}: falta el número.`);
  // «<1» en plaquetas es un dato, no un imposible: el número es el límite del aparato.
  const imposible = valor < (comparador ? 0 : a.posible[0]) || valor > a.posible[1];
  if (bajo === null && alto === null && !imposible) return sinCuenta(`No hay un corte cargado para ${a.nombre}: lo fija el laboratorio.`);
  if ([bajo, alto].some((c) => c !== null && !Number.isFinite(c)) || (bajo !== null && alto !== null && bajo >= alto)) return sinCuenta(`El corte de ${a.nombre} está mal cargado.`);
  const [haciaAbajo, haciaArriba] = [comparador === '<' || comparador === '<=', comparador === '>' || comparador === '>='];
  const lado = bajo !== null && valor <= bajo && !haciaArriba ? 'bajo' : alto !== null && valor >= alto && !haciaAbajo ? 'alto' : null;
  const sinSaber = lado === null && ((haciaAbajo && bajo !== null) || (haciaArriba && alto !== null));
  return {
    ok: true,
    lado,
    corte: lado === 'bajo' ? bajo : lado === 'alto' ? alto : null,
    confirmarYa: imposible ? `${a.nombre} ${conComa(valor)} no puede ser. Hay que llamar al laboratorio ya: puede ser un error, o el aviso de algo grave mal escrito.` : sinSaber ? `${a.nombre}: el laboratorio no dio un número exacto y no se sabe si llega al corte. Hay que llamarlo ya.` : null,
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

/** Otros códigos LOINC del mismo análisis (tabla de la NLM, 2026): en ayunas, en moles o con otra fórmula. */
export const OTROS_CODIGOS: Readonly<Record<string, IdAnalisis>> = {
  '1558-6': 'glucosa',
  '14749-6': 'glucosa',
  '14771-0': 'glucosa',
  '14682-9': 'creatinina',
  '14959-1': 'albuminaEnOrina',
  '77147-7': 'filtrado',
  '33914-3': 'filtrado',
};
/**
 * Otras unidades en las que llega cada uno, y por cuánto se multiplican para pasar a la de BE. Son la misma cantidad escrita
 * de otra manera, comprobado en el servicio UCUM de la NLM: sodio y potasio tienen una sola carga, y por eso un mEq es un
 * mmol. Las de moles salen de `CAMBIOS`.
 */
const OTRAS_UNIDADES: Partial<Record<IdAnalisis, Readonly<Record<string, number>>>> = {
  potasio: { 'meq/L': 1 },
  sodio: { 'meq/L': 1 },
  tsh: { 'u[IU]/mL': 1 },
  hemoglobina: { 'g/L': 0.1 },
  pcr: { 'mg/dL': 10 },
  plaquetas: { '10*9/L': 1, '/uL': 0.001, '/mm3': 0.001 },
  albuminaEnOrina: { 'mg/g{creat}': 1, 'ug/mg': 1, 'ug/mg{creat}': 1 },
};
/** Por cuánto se multiplica para pasar a la unidad de BE. `null`: esa unidad no se acepta. */
export function factorDeEntrada(analisis: IdAnalisis, ucum: string | null): number | null {
  if (ucum === ANALISIS[analisis].ucum) return 1;
  const otra = ucum !== null && Object.hasOwn(OTRAS_UNIDADES[analisis] ?? {}, ucum) ? OTRAS_UNIDADES[analisis]![ucum] : null;
  const c = Object.hasOwn(CAMBIOS, analisis) ? CAMBIOS_DE_UNIDAD[analisis as AnalisisConCambio] : null;
  return otra ?? (c && ucum === c.a ? 1 / c.por : null);
}

/** Lo que dice un laboratorio de un resultado. `estado` es el de HL7 v2.5.1, tabla 0085. */
export interface ResultadoQueLlega {
  readonly estado: string;
  readonly loinc: string | null;
  readonly ucum: string | null;
  readonly valor: number | null;
  readonly comparador?: Comparador;
  /** El del informe, en la misma unidad que el valor. */
  readonly rango: RangoDelInforme | null;
  readonly deQuien: 'confirmada' | 'dudosa';
  /** Lo que ya había **de la misma muestra**, en la unidad de BE. */
  readonly anterior: { readonly provisorio: boolean; readonly valor: number; readonly comparador?: Comparador } | null;
}
export type DestinoDelResultado = 'guardar' | 'guardar-provisorio' | 'pasar-a-final' | 'corregir' | 'repetido' | 'retirar' | 'sin-valor' | 'frenar';
export interface ResultadoRecibido {
  readonly destino: DestinoDelResultado;
  readonly motivo: string;
  readonly analisis: IdAnalisis | null;
  /** En la unidad de BE, con su rango pasado igual. `original` es lo que mandó el laboratorio, sin tocar. */
  readonly medido: { readonly valor: number; readonly comparador?: Comparador; readonly rango: RangoDelInforme | null; readonly original: { readonly valor: number; readonly ucum: string; readonly loinc: string } } | null;
}
/** La puerta de entrada: un resultado que no se sabe de quién es, qué es o en qué unidad está, no entra solo. */
export function recibirResultado(r: ResultadoQueLlega): ResultadoRecibido {
  const id = r.loinc === null ? null : ((Object.keys(ANALISIS) as IdAnalisis[]).find((k) => ANALISIS[k].loinc === r.loinc) ?? (Object.hasOwn(OTROS_CODIGOS, r.loinc) ? OTROS_CODIGOS[r.loinc] : null));
  const va = (destino: DestinoDelResultado, motivo: string, medido: ResultadoRecibido['medido'] = null): ResultadoRecibido => ({ destino, motivo, analisis: id, medido });
  if (r.deQuien !== 'confirmada') return va('frenar', 'No se sabe de quién es.');
  if (!r.loinc || !/^\d{1,7}-\d$/.test(r.loinc)) return va('frenar', 'Viene sin código LOINC.');
  if (!id) return va('frenar', 'Ese análisis todavía no está en la lista de BE.');
  if (r.estado === 'W' || r.estado === 'D') return r.anterior ? va('retirar', 'El laboratorio lo retiró. El hecho queda, con su rastro.') : va('frenar', 'Retira un resultado que no tenemos.');
  if (['I', 'N', 'O', 'X'].includes(r.estado)) return va('sin-valor', 'Todavía no hay un número.');
  // «U» avisa que el provisorio quedó como final, y no lo manda de nuevo.
  if (r.estado === 'U') return r.anterior?.provisorio ? va('pasar-a-final', 'El que estaba provisorio quedó como final, sin cambios.') : va('frenar', 'Dice que un provisorio quedó como final, y no lo tenemos.');
  if (!['C', 'F', 'P', 'R', 'S'].includes(r.estado)) return va('frenar', 'El estado no se conoce.');
  const por = factorDeEntrada(id, r.ucum);
  if (por === null || r.ucum === null) return va('frenar', 'La unidad no es una de las que se aceptan.');
  if (r.valor === null || !Number.isFinite(r.valor)) return va('frenar', 'Viene sin un número.');
  const pasado = (n: number | null): number | null => (n === null ? null : n * por);
  const valor = r.valor * por;
  const [menor, mayor] = ANALISIS[id].posible;
  if (valor < (r.comparador ? 0 : menor) || valor > mayor) return va('frenar', 'Ese número no puede ser. Hay que confirmarlo con el laboratorio ya.');
  const medido = { valor, ...(r.comparador ? { comparador: r.comparador } : {}), rango: r.rango && { desde: pasado(r.rango.desde), hasta: pasado(r.rango.hasta) }, original: { valor: r.valor, ucum: r.ucum, loinc: r.loinc } };
  const igual = r.anterior !== null && Math.abs(r.anterior.valor - valor) < 1e-9 && r.anterior.comparador === r.comparador;
  const es = (destino: DestinoDelResultado, motivo: string) => va(destino, motivo, medido);
  if (r.estado === 'C') return r.anterior ? es('corregir', 'Corrige a uno anterior. Se avisa a quien lo había visto.') : es('guardar', 'Viene corregido y no había otro.');
  if (r.estado === 'F') {
    if (!r.anterior) return es('guardar', 'Es el resultado final.');
    if (r.anterior.provisorio) return igual ? es('pasar-a-final', 'El que estaba provisorio quedó como final, sin cambios.') : es('corregir', 'El final no dice lo mismo que el provisorio. Se avisa a quien lo había visto.');
    return igual ? es('repetido', 'Ya estaba cargado: no entra dos veces.') : va('frenar', 'Ya había uno final y este dice otra cosa, sin decir que lo corrige.');
  }
  if (r.anterior && !r.anterior.provisorio) return va('frenar', 'Llega un provisorio y ya había uno final.');
  return igual ? es('repetido', 'Ya estaba cargado: no entra dos veces.') : es('guardar-provisorio', 'Puede cambiar.');
}
