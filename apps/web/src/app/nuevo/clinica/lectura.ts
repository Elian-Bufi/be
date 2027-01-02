/**
 * Lo que dicen las pantallas de Clínica, armado con las reglas del dominio. Acá no se decide nada de salud: se elige qué regla
 * corresponde y con qué palabras se cuenta.
 */
import { ANALISIS, cambioDelFiltrado, cambioDePeso, cambioReal, conComa, DICHO_DEL_CAMBIO_REAL, diasEntre, edadEn, esViejo, filtrado, filtradoHabitual, FUENTES_CLINICAS, loQueQuedoAbierto, NOMBRE_DE_LA_FORMULA, serieDe, SIGNO_DEL_COMPARADOR, type AreaMedica, type Hecho, type Historia, type IdDeValor, type IdFuenteClinica, type Medida, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { diaCivil } from '../../../lib/formato';
import { ANOTADO, COMO_SE_CUENTA, EN_QUE_PARTE, HOJA, HOY, PERSONA, TOMA, type Remedio } from './caso';

export const NOMBRE_DEL_AREA: Readonly<Record<AreaMedica | 'persona', string>> = {
  clinica: 'Clínica médica',
  cardiologia: 'Cardiología',
  traumatologia: 'Traumatología',
  endocrinologia: 'Endocrinología',
  reumatologia: 'Reumatología',
  anestesia: 'Anestesia',
  cirugia: 'Cirugía',
  guardia: 'Guardia',
  persona: PERSONA.nombre,
};
export const NOMBRE_DE_LA_CLASE: Readonly<Record<Hecho['clase'], string>> = { consulta: 'Consulta', laboratorio: 'Laboratorio', imagen: 'Imagen', funcion: 'Estudio', cirugia: 'Operación', kinesiologia: 'Kinesiología', anotacion: 'Anotación' };
/** De dónde salió, dicho entero. Lo que contó la persona se dice que lo contó ella. */
export const NOMBRE_DEL_ORIGEN: Readonly<Record<Hecho['origen'], string>> = { papel: 'De un papel', laboratorio: 'Del informe del laboratorio', consulta: 'De la consulta', 'lo-conto': `Lo contó ${PERSONA.nombre}`, 'lo-anoto': `Lo anotó ${PERSONA.nombre}`, aparato: 'De un aparato' };

const MES_CORTO = new Intl.DateTimeFormat('es-AR', { month: 'short', year: 'numeric', timeZone: 'UTC' });
/** «24 nov 2026», «nov 2026» o «2026»: lo que se sepa de la fecha, y nada más. */
export const cuando = (fecha: string): string => (fecha.length === 4 ? fecha : fecha.length === 7 ? MES_CORTO.format(new Date(`${fecha}-15T12:00:00Z`)) : diaCivil(fecha));
/** Lo mismo, para adentro de una frase: «el 24 nov 2026» o «en nov 2026». */
export const elDia = (fecha: string): string => `${fecha.length === 10 ? 'el' : 'en'} ${cuando(fecha)}`;
export const hastaEl = (fecha: string): string => `hasta ${fecha.length === 10 ? 'el ' : ''}${cuando(fecha)}`;

export interface FuenteALaVista {
  readonly texto: string;
  readonly url: string;
}
export const fuentesDe = (...ids: readonly IdFuenteClinica[]): readonly FuenteALaVista[] => ids.map((id) => ({ texto: `${FUENTES_CLINICAS[id].titulo}. ${FUENTES_CLINICAS[id].quien}, ${FUENTES_CLINICAS[id].anio}`, url: FUENTES_CLINICAS[id].url }));
/** Con más de un año, todo dato lleva este aviso. De un año suelto no se sabe el día: se avisa. */
export const pasoMasDeUnAnio = (fecha: string, hoy: string = HOY): boolean => esViejo(fecha, hoy);

export interface ComoSeEscribe {
  readonly nombre: string;
  readonly unidad: string;
  readonly decimales: number;
  /** Qué es, en una línea. */
  readonly es: string;
}
export const VALORES = {
  creatinina: { ...ANALISIS.creatinina, es: 'Es un resto que dejan los músculos y sacan los riñones.' },
  hemoglobina: { ...ANALISIS.hemoglobina, es: 'Es lo que lleva el oxígeno en la sangre.' },
  tsh: { ...ANALISIS.tsh, es: 'Es la orden que le llega a la tiroides.' },
  potasio: { ...ANALISIS.potasio, es: 'Es una sal que usan el corazón y los músculos.' },
  pcr: { ...ANALISIS.pcr, nombre: 'PCR', es: 'La proteína C reactiva sube cuando hay inflamación en el cuerpo. No dice en qué parte ni por qué.' },
  peso: { nombre: 'Peso', unidad: 'kg', decimales: 1, es: 'Cada consultorio la pesó en su balanza.' },
} as const satisfies Partial<Record<IdDeValor, ComoSeEscribe>>;
export type ValorQueSeMira = keyof typeof VALORES;
export const LOS_VALORES = Object.keys(VALORES) as readonly ValorQueSeMira[];
/** Con su signo, si el laboratorio no dio un número exacto: «<5». */
export const escrito = (id: ValorQueSeMira, medida: Medida): string => (typeof medida === 'number' ? conComa(medida, VALORES[id].decimales) : `${medida.comparador ? SIGNO_DEL_COMPARADOR[medida.comparador] : ''}${conComa(medida.valor, VALORES[id].decimales)}`);

export interface FiltradoDeUnDia {
  /** Como manda informarlo la norma: «49» o «mayor a 90». */
  readonly texto: string;
  /** El número, o el límite si no se informa con uno. */
  readonly valor: number;
  readonly noDice: string;
  readonly fuentes: readonly FuenteALaVista[];
}
/** El filtrado de ese análisis, con la edad que tenía ese día. */
export function filtradoDe(p: PuntoDeLaSerie): FiltradoDeUnDia | null {
  const edad = edadEn(PERSONA.nacimiento, p.fecha);
  const f = edad === null ? null : filtrado({ creatinina: p, edad, sexo: PERSONA.sexo, trazable: p.trazable ?? null });
  return f?.ok ? { texto: f.texto, valor: f.informado.valor, noDice: `Con ${NOMBRE_DE_LA_FORMULA[f.formula]}. ${f.noDice}`, fuentes: fuentesDe(...f.fuentes) } : null;
}

/** Una cuenta, en palabras: lo que dio, con qué cuidado se lee y de dónde sale. */
export interface UnaCuenta {
  readonly dice: string;
  readonly cuidado?: string;
  readonly fuentes: readonly FuenteALaVista[];
}
/** La serie entera en pocas cuentas: lo que cambió y si es más de lo que ese valor se mueve solo. Sin decir por qué. */
export function comoCambio(historia: Historia, id: ValorQueSeMira): readonly UnaCuenta[] {
  const serie = serieDe(historia, id);
  const [antes, ahora] = [serie[0], serie.at(-1)];
  if (!antes || !ahora || antes === ahora) return [{ dice: 'Hay un solo valor: no se puede comparar.', fuentes: [] }];
  if (id === 'peso') {
    const c = cambioDePeso(serie.map((p) => ({ fecha: p.fecha, kg: p.valor })));
    return [c.ok ? { dice: `De ${escrito(id, antes)} a ${escrito(id, ahora)} kg: ${c.kg === 0 ? 'el mismo peso' : `${conComa(Math.abs(c.kg), 1)} kg ${c.kg < 0 ? 'menos' : 'más'}`}.`, cuidado: c.noDice, fuentes: fuentesDe(...c.fuentes) } : { dice: c.motivo, fuentes: [] }];
  }
  const van: UnaCuenta[] = [{ dice: `De ${escrito(id, antes)} a ${escrito(id, ahora)} ${VALORES[id].unidad}, entre el ${cuando(antes.fecha)} y el ${cuando(ahora.fecha)}.`, fuentes: [] }];
  const r = cambioReal({ analisis: id, antes, ahora });
  van.push(
    r.ok
      ? {
          dice: `${r.esMasDeLoQueVariaSolo ? 'Es más de lo que este análisis se mueve solo' : 'Entra en lo que este análisis se mueve solo'} en una misma persona: hasta ${conComa(r.sube, 1)} por ciento para arriba y ${conComa(Math.abs(r.baja), 1)} para abajo.`,
          cuidado: `${DICHO_DEL_CAMBIO_REAL}${r.errorSupuesto ? ` ${ERROR_SUPUESTO}` : ''}`,
          fuentes: fuentesDe(...r.fuentes),
        }
      : { dice: r.motivo, fuentes: [] },
  );
  if (id === 'creatinina') {
    const f = cambioDelFiltrado({ nacimiento: PERSONA.nacimiento, sexo: PERSONA.sexo, antes: { fecha: antes.fecha, creatinina: antes, trazable: antes.trazable ?? null }, ahora: { fecha: ahora.fecha, creatinina: ahora, trazable: ahora.trazable ?? null } });
    const edad = edadEn(PERSONA.nacimiento, ahora.fecha);
    const h = filtradoHabitual(edad ?? NaN);
    van.push(
      f.ok
        ? {
            dice: `El filtrado estimado pasó de ${f.antes} a ${f.ahora} ml/min/1,73 m².${f.pasaLaViaArgentina ? ' Es una baja que la vía renal nacional manda a mirar.' : ''}`,
            cuidado: `${f.noDice}${h.ok ? ` El promedio de ${h.edades} es ${h.promedio}. ${h.noDice}` : ''}`,
            fuentes: fuentesDe(...f.fuentes, ...(h.ok ? h.fuentes : [])),
          }
        : { dice: f.motivo, fuentes: fuentesDe('ckdarTope') },
    );
  }
  return van;
}
export const ERROR_SUPUESTO = 'El informe no trae el error del laboratorio: se supuso la mitad de lo que varía la persona.';

/** Un tramo en el que los papeles dicen que lo tomaba. `hasta`: el último día, si lo tiene. */
export interface Tramo {
  readonly desde: string;
  readonly hasta: string | null;
  readonly dosis: string;
}
/** Los tramos de un remedio. Un cambio de dosis sin un final antes no lo corta: siguió, con otra. */
export const tramosDe = (r: Remedio): readonly Tramo[] => [{ desde: r.desde, hasta: r.hasta ?? r.cambia?.fecha ?? null, dosis: r.dosis }, ...(r.cambia ? [{ desde: r.cambia.fecha, hasta: null, dosis: r.cambia.dosis }] : [])];
/** Qué dicen los papeles de ese remedio, ese día. Entre un final y lo que se supo después, no dicen nada: no es «no tomaba» ni «tomaba». */
export function comoEstaba(r: Remedio, fecha: string): { readonly estaba: 'todavia-no' | 'si' | 'no-se-sabe'; readonly dosis: string | null } {
  if (fecha < r.desde) return { estaba: 'todavia-no', dosis: null };
  const t = tramosDe(r).findLast((x) => x.desde <= fecha)!;
  return r.hasta && t.hasta && fecha > t.hasta ? { estaba: 'no-se-sabe', dosis: null } : { estaba: 'si', dosis: t.dosis };
}
export const NO_SE_SABE = 'No se sabe si lo tomaba';
/** Lo que tomaba un día, según los papeles. */
export const loQueTomaba = (fecha: string): readonly { readonly nombre: string; readonly dosis: string }[] =>
  TOMA.flatMap((r) => {
    const { dosis } = comoEstaba(r, fecha);
    return dosis === null ? [] : [{ nombre: r.nombre, dosis }];
  });
/** De los que ese día no se sabe, dicho entero. */
export const loQueNoSeSabe = (fecha: string): readonly string[] =>
  TOMA.filter((r) => comoEstaba(r, fecha).estaba === 'no-se-sabe').map((r) => `No se sabe si tomaba ${r.nombre.toLowerCase()}: entre el ${cuando(r.hasta!)} y el ${cuando(r.cambia!.fecha)} ningún papel lo dice.`);

/** Lo que se sabía de un valor ese día: el resultado de ese día o el último de antes. Entre dos análisis no hay ninguno. */
export const loQueDecia = (serie: readonly PuntoDeLaSerie[], dia: string): PuntoDeLaSerie | null => serie.findLast((p) => p.fecha <= dia) ?? null;
const renglon = (nombre: string) => HOJA.flatMap((b) => b.renglones).find((r) => r.nombre === nombre);
const fechasDe = (historia: Historia, papeles: readonly string[]): readonly string[] => historia.filter((h) => papeles.includes(h.id)).map((h) => h.fecha).sort();
/** Desde cuándo está en los papeles un valor o un renglón de la hoja. */
export const desdeCuando = (historia: Historia, id: string): string | null => (LOS_VALORES.some((v) => v === id) ? serieDe(historia, id as ValorQueSeMira)[0]?.fecha : fechasDe(historia, renglon(id)?.de ?? [])[0]) ?? null;
/** Cada remedio de la hoja y cuánto tomaba ese día según los papeles que ya había; `null`: todavía no estaba. */
export function tomabaEseDia(historia: Historia, dia: string): readonly { readonly nombre: string; readonly dosis: string | null }[] {
  return TOMA.map((r) => {
    const fechas = fechasDe(historia, r.de);
    const { estaba, dosis } = comoEstaba(r, dia);
    if (!fechas[0] || fechas[0] > dia || estaba === 'todavia-no') return { nombre: r.nombre, dosis: null };
    // Con todos sus papeles a la vista, se sabe lo mismo que hoy.
    return { nombre: r.nombre, dosis: fechas.at(-1)! <= dia ? renglon(r.nombre)!.dice : (dosis ?? NO_SE_SABE) };
  });
}

export interface LoAbierto {
  readonly id: string;
  readonly titulo: string;
  readonly dice: string;
  readonly toca: AreaMedica;
  readonly de: readonly string[];
  /** Lo encontró BE en la lista, o lo anotó una persona. */
  readonly encontrado: 'solo' | 'anotado';
}
/** Todo lo que quedó abierto: primero lo que sale solo de la historia y después lo anotado. */
export function loAbierto(historia: Historia, hoy: string = HOY): readonly LoAbierto[] {
  const solo = loQueQuedoAbierto(historia, hoy).map((a): LoAbierto => {
    const id = a.clase === 'pedido' ? a.pedido.id : a.clase === 'contradiccion' ? `${a.valor}-${a.puntos[0].fecha}` : a.valor;
    const c = COMO_SE_CUENTA[id];
    if (a.clase === 'pedido')
      return {
        id,
        titulo: c?.titulo ?? `${a.pedido.que}: falta el resultado`,
        dice: `${NOMBRE_DEL_AREA[a.hecho.autor.area]} lo dejó pedido ${elDia(a.hecho.fecha)}, ${a.pedido.antesDe ? `para antes del ${cuando(a.pedido.antesDe)}` : 'sin decir para cuándo'}. ${a.faltan.length ? `Falta: ${a.faltan.join(', ').toLowerCase()}` : 'No hay un resultado cargado'}${a.vencido ? ', y la fecha ya pasó' : ''}.`,
        toca: c?.toca ?? (a.hecho.autor.area === 'persona' ? 'clinica' : a.hecho.autor.area),
        de: c?.de ?? [a.hecho.id],
        encontrado: 'solo',
      };
    const analisis = ANALISIS[a.valor as keyof typeof ANALISIS];
    const numero = (p: PuntoDeLaSerie) => `${p.comparador ? SIGNO_DEL_COMPARADOR[p.comparador] : ''}${conComa(p.valor, analisis.decimales)}`;
    if (a.clase === 'contradiccion')
      return {
        id,
        titulo: `${analisis.nombre}: dos resultados de la misma fecha que no coinciden`,
        dice: `Son de ${cuando(a.puntos[0].fecha)}: ${a.puntos.map(numero).join(' y ')} ${analisis.unidad}. No se sabe cuál vale hasta que alguien los mire con los papeles.`,
        toca: 'clinica',
        de: a.puntos.map((p) => p.hecho.id),
        encontrado: 'solo',
      };
    const lado = a.punto.lugar === 'por-encima' ? 'por encima' : 'por debajo';
    return {
      id,
      titulo: c?.titulo ?? `${analisis.nombre}: fuera del rango, y ninguna consulta lo nombra`,
      dice: `Hay ${a.cuantos === 1 ? 'un análisis' : `${a.cuantos} análisis`} fuera del rango de su informe, y ninguna consulta ${a.cuantos === 1 ? 'lo' : 'los'} nombra. ${a.cuantos === 1 ? 'Dio' : 'El más nuevo dio'} ${numero(a.punto)} ${analisis.unidad}, ${lado}, ${elDia(a.punto.fecha)}.`,
      toca: c?.toca ?? 'clinica',
      de: c?.de ?? [a.punto.hecho.id],
      encontrado: 'solo',
    };
  });
  return [...solo, ...ANOTADO.map((a): LoAbierto => ({ ...a, encontrado: 'anotado' }))];
}

/** Dónde va cada punto y qué alto tiene la escala: de 0 a 1. */
export interface Trazado {
  readonly desde: string;
  readonly hasta: string;
  readonly x: (fecha: string) => number;
  readonly y: (valor: number) => number;
  readonly anios: readonly string[];
  /** Los números del eje, si ningún informe trae un rango que lo marque. */
  readonly marcas: readonly number[];
}
/** Sin un rango al lado, la escala abarca por lo menos esta parte del valor: así un cambio chico no parece un derrumbe. */
const LO_MENOS_QUE_ABARCA = 0.4;
/** Unos cinco números redondos entre los dos: de 1, 2, 5 o 10 en 10. */
function marcasEntre(min: number, max: number): readonly number[] {
  const pide = (max - min) / 6;
  const base = 10 ** Math.floor(Math.log10(pide));
  const paso = [1, 2, 5, 10].map((n) => n * base).find((n) => n >= pide) ?? pide;
  const van: number[] = [];
  for (let n = Math.ceil(min / paso) * paso; n <= max; n += paso) van.push(Number(n.toPrecision(12)));
  return van;
}
export function trazado(serie: readonly PuntoDeLaSerie[], hoy: string = HOY): Trazado | null {
  const primero = serie[0];
  if (!primero) return null;
  const desde = `${primero.fecha.slice(0, 7)}-01`;
  const total = Math.max(1, diasEntre(desde, hoy) ?? 1);
  const todos = serie.flatMap((p) => [p.valor, ...[p.rango?.desde, p.rango?.hasta].filter((v): v is number => typeof v === 'number')]);
  const [chico, grande] = [Math.min(...todos), Math.max(...todos)];
  const conRango = serie.some((p) => p.rango && (p.rango.desde !== null || p.rango.hasta !== null));
  const falta = conRango ? 0 : Math.max(0, ((chico + grande) / 2) * LO_MENOS_QUE_ABARCA - (grande - chico)) / 2;
  const [min, max] = [chico - falta, grande + falta];
  const aire = (max - min || Math.abs(max) || 1) * 0.14;
  const abajo = Math.max(0, min - aire);
  const arriba = max + aire;
  const anios: string[] = [];
  for (let a = Number(desde.slice(0, 4)) + 1; `${a}-01-01` <= hoy; a++) anios.push(`${a}-01-01`);
  return { desde, hasta: hoy, x: (f) => Math.min(1, Math.max(0, (diasEntre(desde, f) ?? 0) / total)), y: (v) => (v - abajo) / (arriba - abajo), anios, marcas: conRango ? [] : marcasEntre(min, max) };
}

/** Las piezas del cuerpo que se encienden. Los nombres son los de `public/clinica-3d/cuerpo.json`. */
export interface EnElCuerpo {
  /** El manguito del tensiómetro puesto en el brazo. */
  readonly manguito?: boolean;
  readonly luz: readonly string[];
  /** A qué se acerca. Sin eso, se ve el cuerpo entero. */
  readonly foco?: readonly string[];
  /** De lo que va en par y es una pieza sola, una de las dos mitades. */
  readonly lado?: 1 | -1;
  /** La altura del cuerpo que va en el centro, en metros desde el piso. Sin eso, el centro de lo que se mira. */
  readonly centro?: number;
  /** Cuánto se ve, en metros. */
  readonly alto?: number;
  readonly giro?: number;
  readonly arriba?: number;
  /** Piezas que se ven de porcelana, sin encender: lo que rodea a lo que se mira. Lo demás queda de vidrio. */
  readonly loza?: readonly string[];
  /** Encendidas suave: están en la historia, y no son lo que se mira ahora. */
  readonly suave?: readonly string[];
  /** Al llegar hasta acá, las arterias se van encendiendo desde el corazón. */
  readonly recorre?: true;
  /** Mientras se lo mira, el empuje del corazón pasa por las arterias. */
  readonly late?: true;
  /** Cómo se llama lo encendido, para decirlo. */
  readonly dicho: string;
}
export const SANGRE = ['corazon_d', 'corazon_i', 'aorta', 'art_brazos', 'art_piernas', 'art_tronco', 'art_cabeza'];
const TIROIDES: EnElCuerpo = { luz: ['tiroides'], foco: ['tiroides'], alto: 0.7, dicho: 'La tiroides' };
const MANOS: EnElCuerpo = { luz: ['h_palma', 'MANOS'], dicho: 'Las manos y las muñecas' };
export const ENTERO: EnElCuerpo = { luz: [], dicho: 'El cuerpo entero' };
/** El supraespinoso, de cerca: con la escápula y el húmero de porcelana y el resto de vidrio. */
export const TENDON: EnElCuerpo = { luz: ['m_supraes-'], foco: ['m_supraes-'], loza: ['h_humero-', 'h_escapula-', 'h_clavicula-'], alto: 0.24, giro: -2.9, arriba: 0.7, dicho: 'El supraespinoso derecho, de atrás y de arriba' };
const CORAZON = ['corazon_d', 'corazon_i'];
/** Dónde se mira cada cosa: un valor, un renglón de la hoja o algo que quedó abierto. */
export const DONDE: Readonly<Record<string, EnElCuerpo>> = {
  creatinina: { luz: ['rinones'], foco: ['rinones'], alto: 1.15, dicho: 'Los riñones' },
  hemoglobina: { luz: SANGRE, dicho: 'El corazón y las arterias' },
  tsh: TIROIDES,
  potasio: { luz: [...CORAZON, 'rinones'], foco: ['corazon_d', 'rinones'], alto: 1.15, dicho: 'El corazón y los riñones' },
  // La PCR y el ibuprofeno no señalan un lugar: encender uno sería decir de dónde viene o qué dañó.
  pcr: { luz: [], dicho: 'La PCR no dice en qué parte del cuerpo' },
  peso: { luz: ['PIEL'], dicho: 'El cuerpo entero' },
  'repetir-tsh': TIROIDES,
  'repetir-eco': TIROIDES,
  'repetir-densitometria': { luz: ['LUMBAR', 'h_femur'], foco: ['h_femur', 'LUMBAR'], alto: 1.25, dicho: 'La columna lumbar y los fémures' },
  levotiroxina: TIROIDES,
  'papel-del-94': { luz: ['higado'], foco: ['higado'], alto: 1.15, dicho: 'El hígado: la vesícula va debajo' },
  'Tendón roto en el hombro derecho': TENDON,
  hombro: { luz: ['HOMBRO'], foco: ['m_supraes-'], alto: 0.9, dicho: 'El hombro derecho' },
  'Artritis reumatoidea': MANOS,
  corazon: { luz: CORAZON, foco: ['corazon_d'], alto: 1.1, dicho: 'El corazón' },
  Hipertensión: { luz: [...CORAZON, 'aorta'], foco: ['corazon_d'], alto: 1.1, dicho: 'El corazón y la aorta' },
  Hipotiroidismo: TIROIDES,
};

/** Un valor o un problema de hoy, unido con su lugar del cuerpo. La clave es la de `DONDE`. */
export interface EnElIndice {
  readonly id: string;
  /** Corto, para que entre al lado del cuerpo. */
  readonly nombre: string;
  readonly entero: string;
  readonly lado: 'izquierda' | 'derecha';
  /** Hasta dónde llega la línea: la pieza, su lugar con el cuerpo de frente y, si va en par, cuál de las dos. */
  readonly anclas: readonly (readonly [pieza: string, en: EnMetros, mitad?: 1 | -1])[];
}
/** Desde el medio del cuerpo hacia la derecha de quien mira, y desde el piso. */
type EnMetros = readonly [x: number, alto: number];
const delValor = (id: ValorQueSeMira, ...anclas: EnElIndice['anclas']): EnElIndice => ({ id, nombre: VALORES[id].nombre, entero: VALORES[id].nombre, lado: 'derecha', anclas });
const delProblema = (id: string, nombre: string, ...anclas: EnElIndice['anclas']): EnElIndice => ({ id, nombre, entero: id, lado: 'izquierda', anclas });
const [LA_TIROIDES, EL_RINON]: readonly EnMetros[] = [
  [0, 1.45],
  [0.052, 1.112],
];
/** A la derecha los valores, a la izquierda los problemas. La PCR y el peso no están, a propósito: no señalan un lugar del cuerpo. */
export const INDICE: readonly EnElIndice[] = [
  delValor('tsh', ['tiroides', LA_TIROIDES]),
  delValor('hemoglobina', ['corazon_i', [0.024, 1.272]]),
  delValor('potasio', ['corazon_i', [0.024, 1.272]], ['rinones', EL_RINON, 1]),
  delValor('creatinina', ['rinones', EL_RINON, 1]),
  delProblema('Hipotiroidismo', 'Hipotiroidismo', ['tiroides', LA_TIROIDES]),
  delProblema('Tendón roto en el hombro derecho', 'Tendón roto', ['m_supraes-', [-0.119, 1.357]]),
  delProblema('Hipertensión', 'Hipertensión', ['corazon_d', [0.007, 1.277]]),
  delProblema('Artritis reumatoidea', 'Artritis', ['h_palma-', [-0.28, 0.78]]),
];
/** Cada cosa de la lista en su lugar, encendida suave: está en la historia, y nada más que eso. */
export const enSuLugar = (ids: readonly string[]): readonly string[] => [...new Set(ids.flatMap((id) => DONDE[id]?.luz ?? []))].filter((n) => n !== 'PIEL');
/** Lo mismo, sin las arterias: van por todo el cuerpo y, encendidas desde el arranque, taparían lo demás. Se ven al señalar lo suyo. */
export const enReposo = (ids: readonly string[]): readonly string[] => enSuLugar(ids).filter((n) => n !== 'aorta' && !n.startsWith('art_'));
/** De qué partes del cuerpo habla un papel: las de los valores que trae y las que nombra. De lo que no dice una parte, ninguna. */
export const deQueHabla = (h: Hecho): readonly string[] => [...LOS_VALORES.filter((v) => h.valores?.[v] && DONDE[v].luz.length), ...(EN_QUE_PARTE[h.id] ? [EN_QUE_PARTE[h.id]] : [])];
