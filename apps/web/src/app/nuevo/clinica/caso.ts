/**
 * Nora Villalba: la persona con la que se muestra BE Clínica. **No existe**: la escribió BE, con sus análisis, su equipo y sus
 * papeles. Todo lo suyo está en este archivo y en ningún otro: el día que haya servidor, este archivo se borra y las pantallas
 * reciben lo mismo de ahí.
 *
 * La historia es la lista de hechos del dominio. Lo que BE puede encontrar solo (un resultado que nadie miró, un pedido sin
 * respuesta) no está escrito acá: sale de la lista.
 */
import type { AreaMedica, DatoDelEquipo, GrupoContado, Hecho, IdAnalisis, IdDeValor, PermisoDeCuidador, RangoDelInforme, Sexo, ValorMedido } from '@be/domain/dist/clinica';

export const HOY = '2026-12-31';
export const PERSONA = { nombre: 'Nora', apellido: 'Villalba', nacimiento: '1963-05-14', sexo: 'mujer' as Sexo, mano: 'Usa la mano derecha', hace: 'Cose en su casa' } as const;

/** Quién contesta por cada área. */
export const EQUIPO: Readonly<Partial<Record<AreaMedica, string>>> = { clinica: 'Irene Sosa', traumatologia: 'Pablo Rey', endocrinologia: 'Mora Luna', reumatologia: 'Tobías Paz', cardiologia: 'Alma Ríos', cirugia: 'Julián Cano' };
/** Desde este día Nora está en BE. Lo de antes se cargó ese día, con la fecha que tenía el papel. */
const DESDE_QUE_ESTA = '2026-03-02';

const RANGO: Partial<Record<IdAnalisis, RangoDelInforme>> = {
  creatinina: { desde: 0.5, hasta: 1.1 },
  hemoglobina: { desde: 12, hasta: 16 },
  tsh: { desde: 0.4, hasta: 4.2 },
  pcr: { desde: 0, hasta: 5 },
  potasio: { desde: 3.5, hasta: 5.1 },
};
/** Un texto es como lo escribe el laboratorio cuando el aparato no llega: «<5». */
type Numeros = Partial<Record<IdDeValor, number | `<${number}`>>;
const medidos = (v: Numeros): Partial<Record<IdDeValor, ValorMedido>> =>
  Object.fromEntries(Object.entries(v).map(([id, valor]) => [id, { ...(typeof valor === 'number' ? { valor } : { valor: Number(valor.slice(1)), comparador: '<' as const }), rango: id === 'peso' ? null : (RANGO[id as IdAnalisis] ?? null), ...(id === 'creatinina' ? { trazable: true } : {}) }]));

type Resto = Omit<Hecho, 'id' | 'fecha' | 'cargado' | 'autor' | 'clase' | 'titulo' | 'origen' | 'valores'> & { readonly origen?: Hecho['origen']; readonly cargado?: string; readonly v?: Numeros };
const hecho = (id: string, fecha: string, area: AreaMedica | 'persona', clase: Hecho['clase'], titulo: string, { v, origen = clase === 'laboratorio' ? 'laboratorio' : clase === 'consulta' ? 'consulta' : 'papel', cargado = fecha > DESDE_QUE_ESTA ? fecha : DESDE_QUE_ESTA, ...resto }: Resto = {}): Hecho => ({
  id,
  fecha,
  cargado,
  autor: { nombre: area === 'persona' ? PERSONA.nombre : (EQUIPO[area] ?? 'La guardia'), area },
  origen,
  clase,
  titulo,
  ...resto,
  ...(v ? { valores: medidos(v) } : {}),
});

const CONTROL_DE_NOVIEMBRE = 'Muñecas y dedos inflamados otra vez. Empieza prednisona 5 mg por día. Sigue con metotrexato 15 mg y ácido fólico 5 mg por semana. Se pide repetir la densitometría.';

export const HECHOS: readonly Hecho[] = [
  hecho('vesicula', '1994', 'persona', 'cirugia', 'Operación de vesícula', { texto: 'Lo contó Nora en la guardia. No hay papel de esa operación.', origen: 'lo-conto' }),
  hecho('hipo', '2011-06-07', 'endocrinologia', 'consulta', 'Hipotiroidismo: empieza el tratamiento', { texto: 'Empieza levotiroxina, 50 µg por día.' }),
  hecho('ar', '2016-09-05', 'reumatologia', 'consulta', 'Artritis reumatoidea: empieza el tratamiento', { texto: 'Manos y muñecas inflamadas de los dos lados. Factor reumatoideo y anti-CCP positivos. Empieza metotrexato 15 mg y ácido fólico 5 mg, una vez por semana.' }),
  hecho('dipirona', '2018-05-11', 'reumatologia', 'consulta', 'Control de artritis', { texto: 'En la evolución dice: «erupción en la piel después de tomar dipirona».' }),
  hecho('hta', '2019-04-02', 'cardiologia', 'consulta', 'Hipertensión: empieza el tratamiento', { texto: 'Empieza losartán 50 mg por día.' }),
  hecho('dmo', '2021-08-19', 'reumatologia', 'imagen', 'Densitometría ósea', { texto: 'Valor T: −1,8 en columna lumbar y −1,5 en cuello del fémur.' }),
  hecho('eco-tiroides', '2022-10-06', 'endocrinologia', 'imagen', 'Ecografía de tiroides', { texto: 'Nódulo de 8 mm en el lóbulo derecho. El informe sugiere control en 12 meses.', pide: [{ id: 'repetir-eco', que: 'Repetir la ecografía de tiroides', antesDe: '2023-10-06' }] }),
  hecho('l1', '2023-08-14', 'clinica', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 0.78, hemoglobina: 13.1, tsh: 2.6 } }),
  hecho('control-23', '2023-08-28', 'clinica', 'consulta', 'Control anual', { texto: 'Se siente bien. Sigue con los mismos remedios.', v: { peso: 68.4 }, reviso: [{ hecho: 'l1', valor: 'creatinina' }, { hecho: 'l1', valor: 'hemoglobina' }, { hecho: 'l1', valor: 'tsh' }] }),
  hecho('l2', '2024-03-11', 'reumatologia', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 0.82, hemoglobina: 12.8, pcr: 9 } }),
  hecho('l3', '2024-10-21', 'reumatologia', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 0.88, hemoglobina: 12.7, pcr: '<5' } }),
  hecho('control-24', '2024-10-28', 'reumatologia', 'consulta', 'Control de artritis', { texto: 'Menos dolor en las manos. Sigue igual el tratamiento.', v: { peso: 67.6 }, reviso: [{ hecho: 'l3', valor: 'pcr' }] }),
  hecho('l4', '2025-05-12', 'cardiologia', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 0.94, hemoglobina: 12.5, tsh: 3.7, potasio: 4.4 } }),
  hecho('ecocardio', '2025-05-20', 'cardiologia', 'imagen', 'Ecocardiograma', { texto: 'Tamaño y movimiento normales.' }),
  hecho('l5', '2025-11-17', 'reumatologia', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 1.02, hemoglobina: 12.3, pcr: 14 } }),
  hecho('control-25-mal', '2025-11-24', 'reumatologia', 'consulta', 'Control de artritis', { texto: CONTROL_DE_NOVIEMBRE, v: { peso: 60 }, reviso: [{ hecho: 'l5', valor: 'pcr' }] }),
  hecho('guardia', '2026-03-02', 'guardia', 'consulta', 'Guardia por una caída', { texto: 'Tropezó en la vereda y cayó sobre el hombro derecho. Ibuprofeno 600 mg cada 8 horas por 7 días. La hoja dice «niega alergias».' }),
  hecho('rx', '2026-03-02', 'guardia', 'imagen', 'Radiografía de hombro', { texto: 'Dos frentes y un perfil. Sin fractura. La cabeza del húmero está en su lugar.' }),
  hecho('control-25', '2025-11-24', 'reumatologia', 'consulta', 'Control de artritis', {
    cargado: '2026-03-09',
    texto: CONTROL_DE_NOVIEMBRE,
    v: { peso: 66 },
    reviso: [{ hecho: 'l5', valor: 'pcr' }],
    pide: [{ id: 'repetir-densitometria', que: 'Repetir la densitometría', antesDe: null }],
    corrige: { hecho: 'control-25-mal', porque: 'El peso se había pasado mal del papel: dice 66, no 60. Faltaba el pedido de la densitometría.' },
  }),
  hecho('hombro-1', '2026-04-20', 'traumatologia', 'consulta', 'Primera consulta de hombro', { texto: 'Siete semanas de dolor. No puede levantar el brazo por encima del hombro. Se pide una ecografía.', pide: [{ id: 'eco-de-hombro', que: 'Ecografía de hombro', antesDe: null }] }),
  hecho('eco-hombro', '2026-04-28', 'traumatologia', 'imagen', 'Ecografía de hombro', { texto: 'Rotura completa del tendón del supraespinoso, de 14 mm. Líquido en la bolsa que lo cubre.', contesta: [{ pedido: 'eco-de-hombro' }] }),
  hecho('resonancia', '2026-06-09', 'traumatologia', 'imagen', 'Resonancia de hombro', { texto: 'Rotura completa del supraespinoso, de 16 mm, con el tendón retraído 12 mm. Infraespinoso, subescapular y redondo menor, enteros. Bíceps en su canal.' }),
  hecho('l6', '2026-06-15', 'endocrinologia', 'laboratorio', 'Análisis de sangre', { v: { creatinina: 1.13, hemoglobina: 12.1, tsh: 6.8, potasio: 4.8 } }),
  hecho('hombro-2', '2026-06-22', 'traumatologia', 'consulta', 'Se decide empezar por kinesiología', { texto: 'Tres meses de kinesiología y volver a mirar.' }),
  hecho('tiroides-26', '2026-06-29', 'endocrinologia', 'consulta', 'Control de tiroides', { texto: 'La TSH está por encima del rango. Levotiroxina: pasa de 50 a 75 µg por día. Repetir el análisis en 8 semanas.', v: { peso: 64.2 }, reviso: [{ hecho: 'l6', valor: 'tsh' }], pide: [{ id: 'repetir-tsh', que: 'Repetir la TSH', antesDe: '2026-08-24', mide: ['tsh'] }] }),
  hecho('kine-1', '2026-07-06', 'traumatologia', 'kinesiologia', 'Primera sesión de kinesiología', { texto: 'Se mide el movimiento y la fuerza al empezar.' }),
  hecho('kine-2', '2026-09-28', 'traumatologia', 'kinesiologia', 'Cierre de 20 sesiones', { texto: 'Mejoró el movimiento y duerme mejor. Sigue sin fuerza para sostener el brazo arriba. «Los días de dolor toma ibuprofeno».' }),
  hecho('hombro-3', '2026-10-05', 'traumatologia', 'consulta', 'Se propone operar', { texto: 'Reparación del tendón por artroscopía, el 11 de febrero. Se piden los estudios de antes de operar.', pide: [{ id: 'antes-de-operar', que: 'Los estudios de antes de operar', antesDe: '2027-02-11', partes: ['Análisis de sangre', 'Electrocardiograma'] }] }),
  hecho('l7', '2026-11-24', 'traumatologia', 'laboratorio', 'Análisis de antes de operar', { texto: 'Coagulación y glucosa dentro del rango.', v: { creatinina: 1.24, hemoglobina: 11.7, potasio: 5 }, contesta: [{ pedido: 'antes-de-operar', partes: ['Análisis de sangre'] }] }),
  hecho('electro', '2026-11-26', 'cardiologia', 'funcion', 'Electrocardiograma', { texto: 'Ritmo sinusal, 72 latidos por minuto. PR 160, QRS 90 y QT 390 milisegundos. Sin alteraciones.', contesta: [{ pedido: 'antes-de-operar', partes: ['Electrocardiograma'] }] }),
  hecho('antes-de-operar', '2026-12-03', 'cardiologia', 'consulta', 'Consulta antes de operar', { texto: 'Puede operarse, según el electrocardiograma y el ecocardiograma. Anota losartán 50 mg y levotiroxina 50 µg. No nombra los análisis de noviembre.', v: { peso: 62.1 }, presion: { alta: 136, baja: 84 } }),
];

export const VIENE = [
  { fecha: '2027-01-14', que: 'Consulta con anestesia' },
  { fecha: '2027-02-11', que: 'Operación de hombro' },
] as const;

/** Un renglón de la hoja: de qué hechos sale (`de`) y, si quedó algo sin cerrar, qué (`abierto`). */
export interface Renglon {
  readonly nombre: string;
  readonly dice: string;
  readonly de: readonly string[];
  readonly abierto?: string;
  readonly falta?: boolean;
}
/** Un remedio, con sus fechas y los papeles que lo nombran. */
export interface Remedio {
  readonly nombre: string;
  readonly desde: string;
  readonly dosis: string;
  /** El último día de esa indicación, si tenía uno. De ahí hasta `cambia`, los papeles no dicen si lo tomaba. */
  readonly hasta?: string;
  readonly cambia?: { readonly fecha: string; readonly dosis: string };
  readonly de: readonly string[];
  readonly abierto?: string;
  /** Lo que hay que saber al leerlo en la hoja. */
  readonly ojo?: string;
}
/** Lo que toma. **Es la única lista**: de acá salen la hoja, las barras debajo de cada valor, los cruces y lo que tomaba cada día. */
export const TOMA: readonly Remedio[] = [
  { nombre: 'Metotrexato', desde: '2016-09-05', dosis: '15 mg, una vez por semana', de: ['ar', 'control-25'] },
  { nombre: 'Ácido fólico', desde: '2016-09-05', dosis: '5 mg, una vez por semana', de: ['ar', 'control-25'] },
  { nombre: 'Prednisona', desde: '2025-11-24', dosis: '5 mg por día', de: ['control-25'] },
  { nombre: 'Losartán', desde: '2019-04-02', dosis: '50 mg por día', de: ['hta', 'antes-de-operar'] },
  { nombre: 'Levotiroxina', desde: '2011-06-07', dosis: '50 µg por día', cambia: { fecha: '2026-06-29', dosis: '75 µg por día' }, de: ['hipo', 'tiroides-26', 'antes-de-operar'], abierto: 'levotiroxina', ojo: 'Otro papel dice 50.' },
  { nombre: 'Ibuprofeno', desde: '2026-03-02', dosis: '600 mg cada 8 horas, por 7 días', hasta: '2026-03-08', cambia: { fecha: '2026-09-28', dosis: 'los días de dolor, sin dosis anotada' }, de: ['guardia', 'kine-2'], abierto: 'ibuprofeno', ojo: 'Se había indicado por 7 días.' },
];
const enLaHoja = (r: Remedio): Renglon => {
  const dosis = r.cambia?.dosis ?? r.dosis;
  return { nombre: r.nombre, dice: r.ojo ? `${dosis[0].toUpperCase()}${dosis.slice(1)}. ${r.ojo}` : dosis, de: r.de, abierto: r.abierto };
};
export const HOJA: readonly { readonly titulo: string; readonly renglones: readonly Renglon[] }[] = [
  { titulo: 'Alergias', renglones: [{ nombre: 'Dipirona', dice: 'Erupción en la piel. Otro papel dice que no tiene alergias.', de: ['dipirona', 'guardia'], abierto: 'alergia' }] },
  {
    titulo: 'Problemas de hoy',
    renglones: [
      { nombre: 'Tendón roto en el hombro derecho', dice: 'Supraespinoso. Se vio en la ecografía de abril de 2026.', de: ['eco-hombro', 'resonancia'] },
      { nombre: 'Artritis reumatoidea', dice: 'Desde 2016', de: ['ar'] },
      { nombre: 'Hipertensión', dice: 'Desde 2019', de: ['hta'] },
      { nombre: 'Hipotiroidismo', dice: 'Desde 2011', de: ['hipo'] },
    ],
  },
  {
    titulo: 'Lo que toma',
    renglones: TOMA.map(enLaHoja),
  },
  {
    titulo: 'Operaciones',
    renglones: [
      { nombre: 'Vesícula', dice: '1994, contada por Nora', de: ['vesicula'], abierto: 'papel-del-94' },
      { nombre: 'Hombro derecho', dice: 'Prevista para el 11 de febrero', de: ['hombro-3'] },
    ],
  },
  {
    titulo: 'Vacunas',
    renglones: [
      { nombre: 'Antigripal', dice: '2026, contada por Nora', de: [] },
      { nombre: 'Neumococo', dice: 'No hay ningún dato cargado', de: [], falta: true },
    ],
  },
];

/** Cómo se cuenta lo que BE encuentra solo. La clave es el valor sin mirar o el pedido sin respuesta. */
export const COMO_SE_CUENTA: Readonly<Record<string, { readonly titulo: string; readonly toca: AreaMedica; readonly de: readonly string[] }>> = {
  creatinina: { titulo: 'La creatinina pasó el rango y ninguna consulta la nombra', toca: 'clinica', de: ['l6', 'l7', 'antes-de-operar'] },
  hemoglobina: { titulo: 'La hemoglobina viene bajando', toca: 'clinica', de: ['l1', 'l5', 'l7'] },
  'repetir-tsh': { titulo: 'Se cambió la dosis y no hay otra TSH cargada', toca: 'endocrinologia', de: ['l6', 'tiroides-26'] },
  'repetir-eco': { titulo: 'Se sugirió repetir la ecografía de tiroides y no hay otra', toca: 'endocrinologia', de: ['eco-tiroides'] },
  'repetir-densitometria': { titulo: 'Se pidió una densitometría y falta el resultado', toca: 'reumatologia', de: ['dmo', 'control-25'] },
};
/** Lo que una máquina no puede saber sola: lo anotó Irene Sosa al armar la hoja. */
export const ANOTADO: readonly { readonly id: string; readonly titulo: string; readonly dice: string; readonly toca: AreaMedica; readonly de: readonly string[] }[] = [
  { id: 'ibuprofeno', titulo: 'El ibuprofeno de marzo sigue', dice: 'La guardia lo indicó por 7 días. En septiembre Nora contó que lo toma los días de dolor. Ninguna consulta médica lo nombra entre los remedios.', toca: 'traumatologia', de: ['guardia', 'kine-2'] },
  { id: 'peso', titulo: 'Bajó 6 kilos y ninguna consulta lo nombra', dice: 'De 68,4 a 62,1 en tres años. El peso está en cinco consultas de cuatro áreas, y cada una anotó solo el suyo.', toca: 'clinica', de: ['control-23', 'control-24', 'control-25', 'tiroides-26', 'antes-de-operar'] },
  { id: 'alergia', titulo: 'Dos papeles no coinciden sobre la alergia', dice: 'Reumatología anotó una erupción por dipirona. La hoja de la guardia dice «niega alergias».', toca: 'clinica', de: ['dipirona', 'guardia'] },
  { id: 'levotiroxina', titulo: 'Dos dosis de levotiroxina', dice: 'Endocrinología la pasó a 75 µg en junio. Cardiología anotó 50 en diciembre.', toca: 'endocrinologia', de: ['tiroides-26', 'antes-de-operar'] },
  { id: 'papel-del-94', titulo: 'Falta el papel de la operación de 1994', dice: 'Solo está lo que contó Nora. Se le puede pedir a la institución donde se operó, si todavía lo guarda.', toca: 'cirugia', de: ['vesicula'] },
];

/** Qué parte del cuerpo nombra cada papel que no trae valores, con la clave de `DONDE`. El que no nombra ninguna no está. */
export const EN_QUE_PARTE: Readonly<Record<string, string>> = {
  vesicula: 'papel-del-94',
  hipo: 'Hipotiroidismo',
  ar: 'Artritis reumatoidea',
  hta: 'Hipertensión',
  dmo: 'repetir-densitometria',
  'eco-tiroides': 'Hipotiroidismo',
  'control-24': 'Artritis reumatoidea',
  ecocardio: 'corazon',
  'control-25': 'Artritis reumatoidea',
  guardia: 'hombro',
  rx: 'hombro',
  'hombro-1': 'hombro',
  'eco-hombro': 'Tendón roto en el hombro derecho',
  resonancia: 'Tendón roto en el hombro derecho',
  'hombro-2': 'hombro',
  'tiroides-26': 'Hipotiroidismo',
  'kine-1': 'hombro',
  'kine-2': 'hombro',
  'hombro-3': 'Tendón roto en el hombro derecho',
  electro: 'corazon',
};

/** Lo que midieron los estudios del hombro. `corrida`: cuánto se fue la punta hacia adentro, si el estudio lo dice. */
export const DEL_HOMBRO = [
  { hecho: 'eco-hombro', fecha: '2026-04-28', mm: 14, corrida: null, losOtros: 'Este estudio no dice cómo están los otros tendones del hombro.' },
  { hecho: 'resonancia', fecha: '2026-06-09', mm: 16, corrida: 12, losOtros: 'Los otros tres tendones del hombro están enteros.' },
] as const;
export const DESPUES_DE_LA_TSH = 'Después se cambió la dosis y falta volver a medir.';

/** La que va a la consulta con Nora los jueves. Nora firmó qué parte le muestra y hasta cuándo. */
export const HIJA = { nombre: 'Celina', permiso: { firmado: true, retirado: false, vence: '2027-06-30', partes: ['operacion', 'remedio'] } satisfies PermisoDeCuidador } as const;

/** Lo que se reparte en «Un dato, visto por todo el equipo». */
export const DATOS: readonly DatoDelEquipo[] = [
  {
    id: 'hombro',
    clase: 'operacion',
    titulo: 'La operan del hombro en febrero',
    detalle: 'Reparación del tendón del supraespinoso derecho por artroscopía, el 11 de febrero. Rotura de 16 mm en la resonancia de junio.',
    parte: { farmacia: { titulo: 'Hay una operación prevista', detalle: 'Es el 11 de febrero. Antes, revisar la lista de lo que toma con quien lo indicó.' } },
    indicacion: {
      frases: ['caminar', 'piernas', 'otroBrazo', 'brazoHastaElHombro', 'brazoArriba', 'empujar', 'colgarse', 'avisarDolor', 'avisarFuerza', 'comidasRepartidas', 'consistencia', 'dietaCorta', 'avisarPeso', 'avisarComeMenos'],
      firma: { nombre: 'Pablo Rey', area: 'traumatologia' },
      desde: '2026-10-05',
      hasta: '2027-02-10',
    },
  },
  {
    id: 'creatinina',
    clase: 'analisis',
    titulo: 'Llegó una creatinina',
    detalle: '1,24 mg/dl en el análisis del 24 de noviembre. Rango del informe: de 0,5 a 1,1. Ninguna consulta la nombra todavía.',
    parte: { farmacia: { titulo: 'Un resultado para revisar lo que toma', detalle: 'Creatinina 1,24 mg/dl, del 24 de noviembre. Sirve para revisar la lista con quien la indicó.' }, enfermeria: { titulo: 'Hay un análisis para avisar', detalle: 'Es del 24 de noviembre y tiene que verlo Clínica médica.' } },
    indicacion: null,
  },
  {
    id: 'ibuprofeno',
    clase: 'remedio',
    titulo: 'Sigue tomando ibuprofeno',
    detalle: 'La guardia lo indicó por 7 días en marzo. En septiembre contó que lo toma los días de dolor.',
    indicacion: null,
  },
  {
    id: 'alergia',
    clase: 'alergia',
    titulo: 'Puede tener alergia a la dipirona',
    detalle: 'Reumatología anotó una erupción en 2018. La hoja de la guardia dice «niega alergias». Falta confirmarla.',
    parte: { kinesiologia: { titulo: 'Antes de tocar la piel', detalle: 'Preguntarle por alergias antes de ponerle algo.' } },
    indicacion: null,
  },
  {
    id: 'animo',
    clase: 'vida',
    titulo: 'Contó cómo está de ánimo',
    detalle: 'Nora lo contó en una consulta y eligió que lo vea solo Clínica médica.',
    soloPara: ['clinica'],
  },
];

/** Lo que cuenta la dirección: de un mes cerrado, cuántas personas tienen un resultado fuera de rango que ninguna consulta nombró. */
export const TABLERO: { readonly mes: string; readonly que: string; readonly grupos: readonly GrupoContado[]; readonly distintas: { readonly personas: number; readonly casos: number } } = {
  mes: '2026-11',
  que: 'Resultados fuera de rango que ninguna consulta nombró en 15 días',
  grupos: [
    { nombre: 'Clínica médica', personas: 212, casos: 19 },
    { nombre: 'Cardiología', personas: 148, casos: 11 },
    { nombre: 'Traumatología', personas: 96, casos: 14 },
    { nombre: 'Reumatología', personas: 41, casos: 3 },
    { nombre: 'Endocrinología', personas: 63, casos: 8 },
  ],
  // Una persona que va a dos áreas está en las dos filas, y acá una sola vez.
  distintas: { personas: 438, casos: 47 },
};