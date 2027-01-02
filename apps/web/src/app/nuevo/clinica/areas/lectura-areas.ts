/**
 * Lo que dice la entrada: qué hay de ella en cada sistema, según quién mira. **Quién ve qué lo contesta `queVe`**; acá solo se
 * ordena por sistema lo que ya contestó.
 * - Cada número sale de la historia, no está escrito acá.
 * - Lo que no señala un lugar (el peso, un remedio, una alergia) va en «Todo el cuerpo»: ponerlo en un órgano sería decir de más.
 * - Las indicaciones que reciben el gimnasio y la mesa tampoco van en un sistema: el lugar ya diría de qué es.
 */
import { conComa, diasEntre, FRASES, loQueQuedoAbierto, queVe, serieDe, SOLO_INDICACIONES, type DatoDelEquipo, type Historia, type LoQueVe, type Presion, type QuienMira } from '@be/domain/dist/clinica';
import { DATOS, HOY } from '../caso';
import { cuando, escrito, fuentesDe, NOMBRE_DEL_AREA, VALORES, type FuenteALaVista, type ValorQueSeMira } from '../lectura';
import { FUENTES_DE_LAS_AREAS, type IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { BRAZO_MEDIDO, COMO_CERRO, DIAS, losDias, SESIONES } from './caso-areas';
import { lasMuyAltas, loMiroHoy, loQueFirmoCardiologia, type Articulaciones, type LoDeHoy } from './memoria';
import { ELLA, IDS_DE_SISTEMA, profesional, type IdDeSistema } from './sistemas';

/** Un dato con su lugar. `corto` es lo que entra en una tarjeta, y se usa solo si quien mira lo ve entero. */
export interface Cosa {
  readonly dato: DatoDelEquipo;
  readonly en: IdDeSistema | 'todo';
  readonly corto: string;
}
/** Las fuentes de las mesas, escritas igual que las demás. */
export const fuentesDeAreas = (...ids: readonly IdFuenteDeLasAreas[]): readonly FuenteALaVista[] => ids.map((id) => ({ texto: `${FUENTES_DE_LAS_AREAS[id].titulo}. ${FUENTES_DE_LAS_AREAS[id].quien}, ${FUENTES_DE_LAS_AREAS[id].anio}`, url: FUENTES_DE_LAS_AREAS[id].url }));
export { fuentesDe };

/** Con decimales solo si los tiene. */
export const numero = (n: number): string => conComa(n, Number.isInteger(n) ? 0 : 1);
export const laPresion = (p: Presion): string => `${numero(p.alta)}/${numero(p.baja)}`;
export const enLista = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
/** La presión de hoy, si la hay. Si una toma dio muy alta se nombra esa, y no el promedio. */
export function laPresionDeHoy(hoy: LoDeHoy): Cosa | null {
  const altas = lasMuyAltas(hoy);
  const dice = altas.length ? `${laPresion(altas.reduce((a, b) => (b.alta > a.alta || (b.alta === a.alta && b.baja > a.baja) ? b : a)))}, muy alta` : hoy.control ? laPresion(hoy.control.presion) : null;
  if (dice === null) return null;
  return { en: 'corazon', corto: `Presión ${dice}, de hoy`, dato: { id: 'presion', clase: 'medida', titulo: `Presión ${dice}`, detalle: altas.length ? `Hoy en Enfermería le dio ${enLista(altas.map(laPresion))}.${hoy.antes.length && hoy.control ? ` Después, ${laPresion(hoy.control.presion)}.` : ''}` : 'La tomó Enfermería hoy.' } };
}
export const ultimoDe = (h: Historia, v: ValorQueSeMira) => serieDe(h, v).at(-1)!;
export const sinMirar = (h: Historia, v: ValorQueSeMira): boolean => loQueQuedoAbierto(h, HOY).some((a) => a.clase === 'sin-revisar' && a.valor === v);
export const diasDesde = (fecha: string): number => diasEntre(fecha, HOY)!;
const yaCargado = (id: string): DatoDelEquipo => DATOS.find((d) => d.id === id)!;
/** La indicación del hombro para quien trabaja el movimiento: ve la operación entera, y además necesita las frases. */
export const LO_QUE_PUEDE_MOVER: DatoDelEquipo = { id: 'que-puede-mover', clase: 'medida', titulo: 'Qué puede mover', detalle: 'Hasta la operación.', indicacion: yaCargado('hombro').indicacion };

/** «3 articulaciones hinchadas»: se cuentan, sin puntaje. */
export const cuantasHinchadas = ({ hinchadas: { length: n } }: Articulaciones): string => (n ? `${n === 1 ? 'una articulación hinchada' : `${n} articulaciones hinchadas`}` : 'ninguna articulación hinchada');

export function lasCosas(h: Historia, hoy: LoDeHoy): readonly Cosa[] {
  const analisis = (v: 'creatinina' | 'potasio' | 'hemoglobina' | 'pcr' | 'tsh', en: Cosa['en'], mas: string | null): Cosa => {
    const u = ultimoDe(h, v);
    const numero = `${VALORES[v].nombre} ${escrito(v, u)}`;
    const titulo = `${numero} ${VALORES[v].unidad}`;
    const area = loMiroHoy(hoy, v);
    const quien = area ? `la miró ${NOMBRE_DEL_AREA[area]} hoy` : mas;
    return { en, corto: quien ? `${numero}, ${quien}` : numero, dato: v === 'creatinina' ? { ...yaCargado('creatinina'), titulo, detalle: `Del ${cuando(u.fecha)}. ${area ? `La miró ${NOMBRE_DEL_AREA[area]} hoy` : 'Ninguna consulta la nombra'}.` } : { id: v, clase: 'analisis', titulo, detalle: `Del ${cuando(u.fecha)}${quien ? `: ${quien}` : ''}.` } };
  };
  const medido = BRAZO_MEDIDO.at(-1)!;
  const presion = laPresionDeHoy(hoy);
  const peso = hoy.control?.peso ?? null;
  const pesa = peso === null ? escrito('peso', ultimoDe(h, 'peso')) : numero(peso);
  const [grados, dia] = hoy.grados === null ? [medido.grados, medido.fecha] : [hoy.grados, HOY];
  return [
    analisis('creatinina', 'rinon', sinMirar(h, 'creatinina') ? 'ninguna consulta la nombra' : null),
    analisis('potasio', 'rinon', null),
    ...(presion ? [presion] : []),
    { en: 'corazon', corto: 'Electro sin alteraciones', dato: { id: 'electro', clase: 'imagen', titulo: 'Electrocardiograma', detalle: 'Del 26 nov 2026. Ritmo sinusal, 72 latidos por minuto, sin alteraciones.' } },
    { en: 'corazon', corto: 'Hipertensión desde 2019', dato: { id: 'hta', clase: 'consulta', titulo: 'Hipertensión', detalle: 'Desde 2019. Toma losartán.' } },
    { en: 'corazon', corto: 'Ecocardiograma de mayo de 2025', dato: { id: 'ecocardio', clase: 'imagen', titulo: 'Ecocardiograma', detalle: 'Del 20 may 2025. Tamaño y movimiento normales.' } },
    analisis('hemoglobina', 'sangre', sinMirar(h, 'hemoglobina') ? 'ninguna consulta la nombra' : null),
    analisis('pcr', 'sangre', null),
    analisis('tsh', 'hormonas', 'falta el control'),
    { en: 'hormonas', corto: 'Nódulo de 8 mm, falta el control', dato: { id: 'eco-tiroides', clase: 'imagen', titulo: 'Nódulo de tiroides', detalle: '8 mm en la ecografía de 2022. Falta la de control.' } },
    { en: 'hormonas', corto: 'Levotiroxina, con dos dosis anotadas', dato: { id: 'levotiroxina', clase: 'remedio', titulo: 'Levotiroxina', detalle: 'En junio se indicaron 75 µg por día. Un papel de diciembre dice 50.' } },
    { en: 'movimiento', corto: 'Hombro: la operan el 11\u00a0feb', dato: yaCargado('hombro') },
    { en: 'movimiento', corto: `Levanta el brazo hasta ${grados}°`, dato: { id: 'brazo', clase: 'movimiento', titulo: `Levanta el brazo derecho hasta ${grados}°`, detalle: `Medido ${hoy.grados === null ? `el ${cuando(dia)}, al cierre de ${SESIONES.hechas} sesiones. ${COMO_CERRO}` : 'hoy en Kinesiología.'}` } },
    { en: 'movimiento', corto: 'Resonancia de hombro de junio', dato: { id: 'resonancia', clase: 'imagen', titulo: 'Resonancia de hombro', detalle: 'Del 9 jun 2026. También hay una ecografía y una radiografía.' } },
    { en: 'movimiento', corto: hoy.articulaciones ? `Artritis: hoy, ${cuantasHinchadas(hoy.articulaciones)}` : 'Artritis reumatoidea desde 2016', dato: { id: 'ar', clase: 'consulta', titulo: 'Artritis reumatoidea', detalle: `Desde 2016, en manos y muñecas.${hoy.articulaciones ? ` Hoy Reumatología encontró ${cuantasHinchadas(hoy.articulaciones)}.` : ''}` } },
    { en: 'movimiento', corto: 'Densitometría pedida, sin resultado', dato: { id: 'dmo', clase: 'imagen', titulo: 'Densitometría', detalle: 'La última es de 2021. Está pedida y falta el resultado.' } },
    { en: 'digestivo', corto: 'Vesícula operada en 1994', dato: { id: 'vesicula', clase: 'operacion', titulo: 'Operación de vesícula', detalle: 'En 1994. Lo contó ella: falta el papel.' } },
    // Lo que eligió contarle a una sola área: si no contó nada, no está.
    ...DATOS.filter((d) => d.soloPara).map((d): Cosa => ({ en: 'nervios', corto: d.titulo, dato: d })),
    { en: 'todo', corto: `Peso ${pesa}`, dato: { id: 'peso', clase: 'medida', titulo: `Peso ${pesa} kg`, detalle: `${peso === null ? `Del ${cuando(ultimoDe(h, 'peso').fecha)}` : 'De hoy, en Enfermería'}. En 2023 pesaba ${escrito('peso', serieDe(h, 'peso')[0])}.` } },
    { en: 'todo', corto: 'Ibuprofeno los días de dolor', dato: yaCargado('ibuprofeno') },
    { en: 'todo', corto: 'Alergia a la dipirona, sin confirmar', dato: yaCargado('alergia') },
  ];
}

export interface HechoDeHoy {
  readonly que: string;
  readonly quien: string;
}
/** Lo que se hizo hoy en las mesas, para la historia: qué y quién. Lo que se avisó no va: un aviso no es un dato de ella. */
export function loQueSeHizoHoy(hoy: LoDeHoy): readonly HechoDeHoy[] {
  const { control, antes, contesto, articulaciones, grados, listo, mirados, frases } = hoy;
  const dias = contesto.ibuprofeno;
  const presion = [antes.length && control ? `Antes, ${enLista(antes.map(laPresion))}` : '', control ? `Presión ${laPresion(control.presion)}, promedio de ${enLista(control.tomas.map(laPresion))}, en el brazo ${control.brazo}` : antes.length ? `Presión ${enLista(antes.map(laPresion))}` : ''].filter(Boolean).reverse().join('. ');
  const van: readonly (readonly [string | false | null, string])[] = [
    [presion, 'enfermeria'],
    [control?.peso != null && `Peso ${numero(control.peso)} kg`, 'enfermeria'],
    ...mirados.map((m) => [`Miró ${VALORES[m.valor].nombre.toLowerCase()}`, m.area] as const),
    [articulaciones && `Revisó las manos y las demás: ${cuantasHinchadas(articulaciones)}`, 'reumatologia'],
    [grados !== null && `Levanta el brazo derecho hasta ${grados}°`, 'kinesiologia'],
    [contesto.caja !== null && `La caja de levotiroxina que usa dice ${contesto.caja} µg`, 'farmacia'],
    [contesto.metotrexato !== null && `Toma el metotrexato ${losDias(contesto.metotrexato)}`, 'farmacia'],
    [contesto.folico !== null && `Toma el ácido fólico ${losDias(contesto.folico)}`, 'farmacia'],
    [dias !== null && (dias.length ? `En la última semana tomó ibuprofeno el ${enLista(dias.map((d) => DIAS[d]))}` : 'En la última semana no tomó ibuprofeno'), 'farmacia'],
    [listo.includes('consentimiento') && 'El consentimiento, firmado', 'enfermeria'],
    [listo.includes('ayuno') && 'Le explicó el ayuno', 'enfermeria'],
    [listo.includes('banio') && 'Le explicó el baño previo', 'enfermeria'],
    [frases.length > 0 && `Firmó: ${frases.map((f) => `«${FRASES[f].dice}»`).join(' ')}`, 'cardiologia'],
  ];
  return van.flatMap(([que, id]) => (que ? [{ que, quien: `${profesional(id).persona}, ${profesional(id).nombre}` }] : []));
}

export interface LoQueSeLee {
  readonly id: string;
  readonly corto: string;
  readonly titulo: string;
  readonly detalle: string;
}
export type PorSistema = Readonly<Record<IdDeSistema | 'todo', readonly LoQueSeLee[]>>;
/** Lo que ese ve de cada sistema. Lo que no puede ver no viaja: ni siquiera se cuenta. */
export function loQueVePorSistema(quien: QuienMira, cosas: readonly Cosa[]): PorSistema {
  const van = Object.fromEntries([...IDS_DE_SISTEMA, 'todo'].map((s) => [s, [] as LoQueSeLee[]])) as Record<IdDeSistema | 'todo', LoQueSeLee[]>;
  for (const c of cosas) {
    const ve = queVe(quien, c.dato, HOY);
    if (ve.nivel === 'todo') van[c.en].push({ id: c.dato.id, corto: c.corto, titulo: ve.titulo, detalle: ve.detalle });
    if (ve.nivel === 'su-parte') van[c.en].push({ id: c.dato.id, corto: ve.titulo, titulo: ve.titulo, detalle: ve.detalle });
  }
  return van;
}

/**
 * Lo que muestra la entrada. Sin nadie elegido es lo de todos: **lo que es para una sola área ahí no está**, ni se cuenta ni se enciende,
 * porque esa pantalla la abre cualquiera del centro. Aparece recién al elegir a quien sí lo ve.
 */
export const loQueSeMuestra = (quien: QuienMira | null, cosas: readonly Cosa[]): PorSistema => (quien ? loQueVePorSistema(quien, cosas) : loQueVePorSistema(ELLA, cosas.filter((c) => !c.dato.soloPara)));
/** Una sola frase para lo que no hay y para lo que no le toca ver: decir cuál de las dos es ya sería contarle algo. */
export const NADA_PARA_MOSTRAR = 'Nada para mostrar';

export interface UnaFrase {
  readonly dice: string;
  readonly firma: string;
  readonly hasta: string;
  /** La firmó Cardiología hoy, desde su mesa. */
  readonly nueva: boolean;
}
export interface LasFrases {
  readonly puede: readonly UnaFrase[];
  readonly todaviaNo: readonly UnaFrase[];
  readonly avisar: readonly UnaFrase[];
}
/** Todas las indicaciones que le llegan a ese, sin repetir y cada una con quién la firmó. */
export function lasFrasesDe(quien: QuienMira, hoy: LoDeHoy): LasFrases {
  const firmadas: readonly (readonly [LoQueVe, boolean])[] = [...[...DATOS, LO_QUE_PUEDE_MOVER].map((d) => [queVe(quien, d, HOY), false] as const), [queVe(quien, loQueFirmoCardiologia(hoy.frases), HOY), true]];
  const de = (cuales: 'puede' | 'todaviaNo' | 'avisar'): readonly UnaFrase[] => {
    const van = new Map<string, UnaFrase>();
    for (const [v, nueva] of firmadas) if (v.nivel === 'indicaciones') for (const dice of v[cuales]) if (!van.has(dice)) van.set(dice, { dice, firma: v.firma, hasta: v.hasta, nueva });
    return [...van.values()];
  };
  return { puede: de('puede'), todaviaNo: de('todaviaNo'), avisar: de('avisar') };
}
export const soloIndicaciones = (q: QuienMira): boolean => SOLO_INDICACIONES.includes(q.rol);
export const cuantas = (f: LasFrases): number => f.puede.length + f.todaviaNo.length + f.avisar.length;

export const conSigno = (n: number, decimales = 0): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${conComa(Math.abs(n), decimales)}`;
/** «5 años y 4 meses»: meses enteros, sin redondear para arriba. */
export const enAniosYMeses = (desde: string, hasta: string = HOY): string => {
  const [a, b] = [desde, hasta].map((f) => f.split('-').map(Number));
  const meses = (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
  const [an, m] = [Math.floor(meses / 12), meses % 12];
  return [an ? `${an} ${an === 1 ? 'año' : 'años'}` : '', m || !an ? `${m} ${m === 1 ? 'mes' : 'meses'}` : ''].filter(Boolean).join(' y ');
};
export const enHoras = (minutos: number): string => `${Math.floor(minutos / 60)} h${minutos % 60 ? ` ${minutos % 60} min` : ''}`;
/** «21 dic»: sin el año, para una lista de días seguidos. */
const DIA_Y_MES = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const diaYMes = (fecha: string): string => DIA_Y_MES.format(new Date(`${fecha}T12:00:00Z`));
