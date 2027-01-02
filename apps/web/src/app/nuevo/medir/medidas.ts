/**
 * Medir bien: dónde se toma cada medida y cómo, paso por paso, con cada una de las formas que se usan.
 * - Cada forma dice de qué manual sale. Lo que no se pudo leer en una fuente abierta no está.
 * - Los puntos salen de los huesos de la figura (`puntos.json`), no de un dibujo hecho a ojo.
 * - Las claves son las del catálogo de BE (`nombres-de-metricas.ts` del dominio).
 */
import type { AdondeVa } from '../clinica/cuerpo';
import type { FuenteALaVista } from '../clinica/lectura';
import puntos from './puntos.json';

export type P3 = readonly [number, number, number];
interface EnLaPiel {
  readonly p: P3;
  readonly n: P3;
  readonly d: P3;
}
const DATOS = puntos as unknown as {
  readonly alto: number;
  readonly hueso: Readonly<Record<string, P3>>;
  readonly piel: Readonly<Record<string, P3>>;
  readonly cintas: Readonly<Record<string, { readonly cm: number; readonly y: number; readonly pts: readonly P3[] }>>;
  readonly pliegues: Readonly<Record<string, EnLaPiel>>;
  readonly diametros: Readonly<Record<string, { readonly a: P3; readonly b: P3 }>>;
};
const H = (k: string): P3 => DATOS.hueso[k]!;
const PIEL = (k: string): P3 => DATOS.piel[k]!;
const CINTA = (k: string) => DATOS.cintas[k]!;

export const FUENTES_DE_MEDIR = {
  cdc21: { texto: 'Anthropometry Procedures Manual. Encuesta NHANES, CDC, 2021', url: 'https://wwwn.cdc.gov/nchs/data/nhanes/public/2021/manuals/2021-Anthropometry-Procedures-Manual-508.pdf' },
  cdc88: { texto: 'Body Measurements (Anthropometry). Encuesta NHANES III, 1988', url: 'https://wwwn.cdc.gov/nchs/data/nhanes3/manuals/anthro.pdf' },
  pliegues: { texto: 'Skinfolds Measurement Protocols and Standards. Cintra y otros, Advances in Nutrition, 2026', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13276579/' },
  argentina: { texto: 'Identificación antropométrica del exceso de adiposidad en adultos argentinos, con la 4.ª ENFR, 2025', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12755210/' },
  complutense: { texto: 'Prácticas de Nutrición y Dietética. Á. Carbajal, Universidad Complutense de Madrid', url: 'https://www.ucm.es/nutricioncarbajal/file/cc-practicas-web-2020' },
  encasa: { texto: 'Aim for a Healthy Weight. NHLBI, Institutos Nacionales de Salud de Estados Unidos', url: 'https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-weight' },
  pantorrilla: { texto: 'Calf Circumference Measurement Protocols for Sarcopenia Screening, 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9535367/' },
} as const satisfies Readonly<Record<string, FuenteALaVista>>;
export type IdDeFuente = keyof typeof FUENTES_DE_MEDIR;

/** Un nombre escrito al lado de un punto del cuerpo. */
export interface Nombre {
  readonly p: P3;
  readonly texto: string;
  readonly lado?: 'izquierda' | 'derecha';
}
export interface Paso {
  readonly nombre: string;
  readonly texto: string;
  readonly mira: AdondeVa;
  readonly nombres?: readonly Nombre[];
  /** Cuánto hay que esperar antes de leer: el aro los cuenta de verdad. */
  readonly segundos?: number;
}
export interface Forma {
  readonly id: string;
  readonly nombre: string;
  /** Quién la usa o en qué se distingue, en una línea. */
  readonly dice: string;
  readonly pasos: readonly Paso[];
  readonly fuentes: readonly IdDeFuente[];
}
export interface Medida {
  readonly clave: string;
  readonly nombre: string;
  readonly corto: string;
  readonly formas: readonly Forma[];
  /** Cómo se la toma una persona sola. `null`: hace falta que la tome otra. */
  readonly enCasa: Forma | null;
  /** Todas las formas a la vez, sobre el mismo cuerpo. */
  readonly juntas?: { readonly texto: string; readonly mira: AdondeVa; readonly nombres: readonly Nombre[] };
}
export type IdDeFamilia = 'talla' | 'cintas' | 'pliegues' | 'diametros';
export interface Familia {
  readonly id: IdDeFamilia;
  readonly nombre: string;
  readonly medidas: readonly Medida[];
}

// ─── Lo que se pone encima ───
type Encima = NonNullable<AdondeVa['encima']>[number];
const punto = (p: P3, tam = 0.022) => ({ que: 'punto', p, tam }) as Encima;
const marca = (k: string | EnLaPiel, tam = 0.018) => {
  const { p, n, d } = typeof k === 'string' ? DATOS.pliegues[k]! : k;
  return { que: 'marca', p, n, d, tam } as Encima;
};
const linea = (a: P3, b: P3, mitad = false, n?: P3) => ({ que: 'linea', a, b, mitad, n }) as Encima;
const cinta = (k: string, suave = false) => ({ que: 'cinta', pts: CINTA(k).pts, suave }) as Encima;
const medio = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** Al poner la cinta importa la piel; al leer, solo la piel. */
const CON_PIEL = 1.7;
const SOLO_PIEL = { loza: [], piel: 2.3 } as const;
/** La cámara de costado, a la derecha y un poco de adelante: donde se para quien mide. */
const DE_COSTADO = -1.05;
const PELVIS = ['h_coxal-', 'h_coxal+', 'h_sacro'];

// ─── Peso y talla ───
const peso: Medida = {
  clave: 'peso',
  nombre: 'Peso',
  corto: 'Peso',
  formas: [
    {
      id: 'unica',
      nombre: 'En la balanza',
      dice: 'La misma balanza, siempre apoyada en piso firme.',
      fuentes: ['cdc21'],
      pasos: [
        { nombre: 'Prepararse', texto: 'Sin zapatos, con poca ropa y los bolsillos vacíos.', mira: { luz: [], punto: [0, 0.74, 0], alto: 2.15, giro: 0.3, encima: [{ que: 'balanza' }], dicho: 'El cuerpo de pie sobre la balanza' } },
        { nombre: 'Pararse', texto: 'En el centro de la balanza, con los brazos al costado y la mirada al frente.', mira: { luz: [], punto: [0, 0.16, 0.02], alto: 0.72, giro: 0.45, arriba: 0.32, encima: [{ que: 'balanza' }], dicho: 'Los pies en el centro de la balanza' } },
        { nombre: 'Leer', texto: 'Cuando el número deja de moverse. En kilos, con un decimal.', mira: { luz: [], punto: [0, 0.1, 0.08], alto: 0.5, giro: 0.2, arriba: 0.62, encima: [{ que: 'balanza' }], dicho: 'El visor de la balanza' } },
      ],
    },
  ],
  enCasa: {
    id: 'casa',
    nombre: 'En casa',
    dice: 'Alcanza con la balanza de siempre.',
    fuentes: ['cdc21'],
    pasos: [
      { nombre: 'Prepararte', texto: 'Sacate los zapatos, quedate con poca ropa y vaciá los bolsillos.', mira: { luz: [], punto: [0, 0.74, 0], alto: 2.15, giro: 0.3, encima: [{ que: 'balanza' }], dicho: 'El cuerpo de pie sobre la balanza' } },
      { nombre: 'Pararte', texto: 'En el centro, con los brazos al costado y mirando al frente.', mira: { luz: [], punto: [0, 0.16, 0.02], alto: 0.72, giro: 0.45, arriba: 0.32, encima: [{ que: 'balanza' }], dicho: 'Los pies en el centro de la balanza' } },
      { nombre: 'Leer', texto: 'Esperá a que el número deje de moverse. Anotalo con el decimal, sin redondear.', mira: { luz: [], punto: [0, 0.1, 0.08], alto: 0.5, giro: 0.2, arriba: 0.62, encima: [{ que: 'balanza' }], dicho: 'El visor de la balanza' } },
    ],
  },
};
const OJO = PIEL('orbita');
const LINEA_DE_LA_CARA = [-0.09, OJO[1], 0.14] as const;
const APOYOS = ['talon', 'gluteos', 'espalda', 'cabeza'] as const;
const talla: Medida = {
  clave: 'talla',
  nombre: 'Talla',
  corto: 'Talla',
  formas: [
    {
      id: 'unica',
      nombre: 'En el tallímetro',
      dice: 'De pie, contra una tabla derecha.',
      fuentes: ['cdc21'],
      pasos: [
        {
          nombre: 'Apoyar',
          texto: 'Sin zapatos, con los talones juntos y las puntas apenas abiertas. Talones, cola, espalda y cabeza contra la tabla. Si alguno no llega, no se fuerza: lo que importa es que el tronco quede derecho.',
          mira: { luz: [], punto: [0, 0.74, 0], alto: 2.15, giro: -1.25, encima: [{ que: 'tallimetro', alto: DATOS.alto } as Encima, ...APOYOS.map((k) => punto(PIEL(k), 0.05))], dicho: 'Los cuatro apoyos contra la tabla' },
          nombres: [
            { p: PIEL('cabeza'), texto: 'Cabeza', lado: 'derecha' },
            { p: PIEL('espalda'), texto: 'Espalda', lado: 'derecha' },
            { p: PIEL('gluteos'), texto: 'Cola', lado: 'derecha' },
            { p: PIEL('talon'), texto: 'Talones', lado: 'derecha' },
          ],
        },
        {
          nombre: 'Mirar al frente',
          texto: 'La línea que va del agujero del oído al borde de abajo del ojo queda paralela al piso. Se llama plano de Frankfurt.',
          mira: { luz: [], punto: [0, 1.54, 0.01], alto: 0.5, giro: -1.5, encima: [{ que: 'tallimetro', alto: DATOS.alto } as Encima, linea([-0.09, OJO[1], -0.13], LINEA_DE_LA_CARA)], dicho: 'La cabeza de costado, con la línea de la mirada' },
          nombres: [{ p: LINEA_DE_LA_CARA, texto: 'Paralela al piso', lado: 'izquierda' }],
        },
        { nombre: 'Bajar el tope', texto: 'Hasta que apriete el pelo. Antes, afuera rodetes, hebillas y trenzas de arriba de la cabeza.', mira: { luz: [], punto: [0, 1.58, 0.01], alto: 0.56, giro: -1.15, arriba: 0.1, encima: [{ que: 'tallimetro', alto: DATOS.alto, tope: true } as Encima], dicho: 'El tope apoyado sobre la cabeza' } },
        { nombre: 'Leer', texto: 'Que se estire, tome aire hondo y lo sostenga: ahí se lee, con los ojos a la altura del número. En centímetros, con un decimal.', mira: { luz: [], punto: [0, 1.5, 0.01], alto: 0.8, giro: -0.6, encima: [{ que: 'tallimetro', alto: DATOS.alto, tope: true } as Encima], dicho: 'La lectura en la tabla, a la altura del tope' } },
      ],
    },
  ],
  enCasa: null,
};

// ─── Cintas ───
const AL_LEER = 'Con los ojos justo enfrente del número, y el cero por debajo. En centímetros, con un decimal.';
const CRESTA = PIEL('cresta');
const COSTILLA = PIEL('costilla');
const MITAD_CINTURA = medio(CRESTA, COSTILLA);
const EN_LA_CINTURA = { punto: [-0.02, 1.05, 0.03] as P3, alto: 0.52, giro: DE_COSTADO };
const LA_CRESTA: Nombre = { p: CRESTA, texto: 'Cresta ilíaca', lado: 'izquierda' };
const LA_COSTILLA: Nombre = { p: COSTILLA, texto: 'Última costilla', lado: 'izquierda' };
const RAYA_DE_LA_CRESTA: EnLaPiel = { p: [CRESTA[0], CRESTA[1] + 0.004, CRESTA[2]], n: [-1, 0, 0], d: [0, 1, 0] };
const RAYA_DEL_MEDIO: EnLaPiel = { p: MITAD_CINTURA, n: [-1, 0, 0], d: [0, 1, 0] };
const BRAZOS_CRUZADOS = 'Que cruce los brazos y apoye las manos en los hombros, como en un abrazo.';
const AL_LARGAR_EL_AIRE = `Al final de una exhalación tranquila, sin meter la panza. ${AL_LEER}`;
const cintaEnLaCintura = (k: string, mas: readonly Encima[] = []): AdondeVa => ({ luz: [], loza: PELVIS, piel: CON_PIEL, ...EN_LA_CINTURA, giro: -0.55, encima: [...mas, cinta(k)], dicho: 'La cinta alrededor de la cintura' });
const cintura: Medida = {
  clave: 'perimetro-cintura',
  nombre: 'Perímetro de cintura',
  corto: 'Cintura',
  formas: [
    {
      id: 'medio',
      nombre: 'En el medio',
      dice: 'La de la encuesta nacional de la Argentina (ENFR).',
      fuentes: ['argentina', 'cdc21'],
      pasos: [
        { nombre: 'Buscar la costilla', texto: 'Con los dedos, al costado, bajá por las costillas hasta la última que se toca.', mira: { luz: ['h_costillas'], loza: PELVIS, ...EN_LA_CINTURA, encima: [punto(COSTILLA, 0.026)], dicho: 'La última costilla, al costado' }, nombres: [LA_COSTILLA] },
        { nombre: 'Buscar la cadera', texto: 'Seguí bajando hasta el borde de arriba del hueso de la cadera: la cresta ilíaca.', mira: { luz: ['h_coxal-'], loza: ['h_costillas', 'h_coxal+', 'h_sacro'], ...EN_LA_CINTURA, encima: [punto(COSTILLA, 0.026), punto(CRESTA, 0.026)], dicho: 'El borde de arriba de la cadera' }, nombres: [LA_COSTILLA, LA_CRESTA] },
        { nombre: 'Marcar la mitad', texto: 'Una raya a mitad de camino entre los dos, sobre la línea que baja de la axila.', mira: { luz: [], loza: ['h_costillas', ...PELVIS], ...EN_LA_CINTURA, alto: 0.34, encima: [punto(COSTILLA, 0.018), punto(CRESTA, 0.018), linea(COSTILLA, CRESTA), marca(RAYA_DEL_MEDIO)], dicho: 'La marca, a mitad de camino' }, nombres: [LA_COSTILLA, { p: MITAD_CINTURA, texto: 'La mitad', lado: 'derecha' }, LA_CRESTA] },
        { nombre: 'Pasar la cinta', texto: `A la altura de la marca y paralela al piso, apoyada sin hundir la piel. ${BRAZOS_CRUZADOS}`, mira: cintaEnLaCintura('cintura_oms', [marca(RAYA_DEL_MEDIO)]) },
        { nombre: 'Leer', texto: AL_LARGAR_EL_AIRE, mira: { ...cintaEnLaCintura('cintura_oms', [marca(RAYA_DEL_MEDIO)]), ...SOLO_PIEL, alto: 0.3, giro: -0.8 } },
      ],
    },
    {
      id: 'cresta',
      nombre: 'Sobre la cadera',
      dice: 'La de la encuesta de salud de Estados Unidos.',
      fuentes: ['cdc21'],
      pasos: [
        { nombre: 'Buscar la cadera', texto: 'Con los dedos, el borde de más arriba del hueso de la cadera: la cresta ilíaca. Si cuesta, se busca de adelante hacia el costado.', mira: { luz: ['h_coxal-'], loza: ['h_coxal+', 'h_sacro'], ...EN_LA_CINTURA, encima: [punto(CRESTA, 0.026)], dicho: 'El borde de arriba de la cadera' }, nombres: [LA_CRESTA] },
        { nombre: 'Marcar', texto: 'Una raya horizontal justo por encima del hueso, cruzada con la línea que baja de la axila.', mira: { luz: [], loza: PELVIS, ...EN_LA_CINTURA, alto: 0.34, encima: [punto(CRESTA, 0.018), marca(RAYA_DE_LA_CRESTA)], dicho: 'La marca, justo por encima del hueso' }, nombres: [LA_CRESTA] },
        { nombre: 'Pasar la cinta', texto: `A la altura de la marca y paralela al piso, apoyada sin hundir la piel. ${BRAZOS_CRUZADOS}`, mira: cintaEnLaCintura('cintura_cresta', [marca(RAYA_DE_LA_CRESTA)]) },
        { nombre: 'Leer', texto: AL_LARGAR_EL_AIRE, mira: { ...cintaEnLaCintura('cintura_cresta', [marca(RAYA_DE_LA_CRESTA)]), ...SOLO_PIEL, alto: 0.3, giro: -0.8 } },
      ],
    },
    {
      id: 'angosta',
      nombre: 'La más angosta',
      dice: 'La que se busca mirando, sin marcar un hueso.',
      fuentes: ['complutense', 'cdc21'],
      pasos: [
        { nombre: 'Mirar de frente', texto: 'Buscá la parte más angosta entre la última costilla y la cadera. De pie, con el peso parejo en las dos piernas.', mira: { luz: [], loza: ['h_costillas', ...PELVIS], punto: [0, 1.08, 0.03], alto: 0.56, giro: 0, encima: [cinta('cintura_min', true)], dicho: 'El tronco de frente' } },
        { nombre: 'Pasar la cinta', texto: 'Ahí mismo, derecha respecto del tronco y apoyada sin hundir la piel.', mira: cintaEnLaCintura('cintura_min') },
        { nombre: 'Leer', texto: AL_LARGAR_EL_AIRE, mira: { ...cintaEnLaCintura('cintura_min'), ...SOLO_PIEL, alto: 0.3, giro: -0.8 } },
      ],
    },
  ],
  juntas: {
    texto: 'El mismo cuerpo, tres lugares. Por eso al lado del número va la forma que se usó, y la próxima vez se repite la misma.',
    mira: { luz: [], loza: ['h_costillas', ...PELVIS], punto: [0, 1.065, 0.03], alto: 0.42, giro: -0.3, encima: [cinta('cintura_min'), cinta('cintura_oms'), cinta('cintura_cresta')], dicho: 'Las tres cintas a la vez' },
    nombres: [],
  },
  enCasa: {
    id: 'casa',
    nombre: 'En casa',
    dice: 'Con una cinta de costura alcanza.',
    fuentes: ['encasa', 'cdc21'],
    pasos: [
      { nombre: 'Buscar la cadera', texto: 'De pie, tocate el costado hasta encontrar el borde de arriba del hueso de la cadera.', mira: { luz: ['h_coxal-'], loza: ['h_coxal+', 'h_sacro'], ...EN_LA_CINTURA, encima: [punto(CRESTA, 0.026)], dicho: 'El borde de arriba de la cadera' }, nombres: [{ ...LA_CRESTA, texto: 'El hueso de la cadera' }] },
      { nombre: 'Pasar la cinta', texto: 'Justo por encima del hueso, sobre la piel. Mirate en un espejo de costado: tiene que quedar paralela al piso, apoyada y sin apretar.', mira: cintaEnLaCintura('cintura_cresta') },
      { nombre: 'Leer', texto: 'Largá el aire tranquilo, sin meter la panza, y leé ahí.', mira: { ...cintaEnLaCintura('cintura_cresta'), ...SOLO_PIEL, alto: 0.3, giro: -0.8 } },
    ],
  },
};
const COLA = PIEL('gluteos');
const cadera: Medida = {
  clave: 'perimetro-cadera',
  nombre: 'Perímetro de cadera',
  corto: 'Cadera',
  formas: [
    {
      id: 'unica',
      nombre: 'Donde la cola sale más',
      dice: 'No va a la altura del hueso de la cadera: va más abajo.',
      fuentes: ['cdc21', 'complutense'],
      pasos: [
        { nombre: 'Mirar de costado', texto: 'Buscá el punto donde la cola sale más hacia atrás. La ropa, lisa y sin pliegues.', mira: { luz: [], loza: PELVIS, piel: CON_PIEL, punto: [0, 0.93, 0], alto: 0.56, giro: -1.57, encima: [punto(COLA, 0.026)], dicho: 'La cadera de costado' }, nombres: [{ p: COLA, texto: 'Lo que más sale', lado: 'derecha' }] },
        { nombre: 'Pasar la cinta', texto: 'A esa altura, paralela al piso todo alrededor. Un espejo, o alguien del otro lado, confirma que no se cayó atrás.', mira: { luz: [], loza: PELVIS, piel: CON_PIEL, punto: [0, 0.93, 0.01], alto: 0.6, giro: -0.85, encima: [cinta('cadera')], dicho: 'La cinta alrededor de la cadera' } },
        { nombre: 'Leer', texto: `Al final de una exhalación tranquila. ${AL_LEER}`, mira: { luz: [], ...SOLO_PIEL, punto: [-0.04, 0.91, 0.04], alto: 0.32, giro: -0.8, encima: [cinta('cadera')], dicho: 'La lectura, a la derecha' } },
      ],
    },
  ],
  enCasa: {
    id: 'casa',
    nombre: 'En casa',
    dice: 'Con una cinta de costura y un espejo.',
    fuentes: ['cdc21'],
    pasos: [
      { nombre: 'Mirarte de costado', texto: 'Parate de costado a un espejo y buscá dónde la cola sale más hacia atrás.', mira: { luz: [], loza: PELVIS, piel: CON_PIEL, punto: [0, 0.93, 0], alto: 0.56, giro: -1.57, encima: [punto(COLA, 0.026)], dicho: 'La cadera de costado' }, nombres: [{ p: COLA, texto: 'Lo que más sale', lado: 'derecha' }] },
      { nombre: 'Pasar la cinta', texto: 'A esa altura, apoyada y sin apretar. Fijate en el espejo que quede paralela al piso también atrás.', mira: { luz: [], loza: PELVIS, piel: CON_PIEL, punto: [0, 0.93, 0.01], alto: 0.6, giro: -0.85, encima: [cinta('cadera')], dicho: 'La cinta alrededor de la cadera' } },
      { nombre: 'Leer', texto: 'Largá el aire tranquilo y leé ahí.', mira: { luz: [], ...SOLO_PIEL, punto: [-0.04, 0.91, 0.04], alto: 0.32, giro: -0.8, encima: [cinta('cadera')], dicho: 'La lectura, a la derecha' } },
    ],
  },
};

const HOMBRO = PIEL('acromial');
const CODO = PIEL('olecranon');
const RADIO = PIEL('radial');
const TRICEPS = DATOS.pliegues.triceps!;
const DE_ATRAS = -2.35;
const EL_BRAZO = ['h_humero-', 'h_escapula-'];
const EN_EL_BRAZO = { punto: [-0.2, 1.23, -0.04] as P3, alto: 0.46, giro: DE_ATRAS };
const cintaEnElBrazo: AdondeVa = { luz: [], loza: EL_BRAZO, piel: CON_PIEL, punto: [-0.2, 1.22, -0.02], alto: 0.34, giro: -1.2, encima: [cinta('brazo')], dicho: 'La cinta alrededor del brazo' };
const LEER_EL_BRAZO: Paso = { nombre: 'Leer', texto: `Del lado de afuera del brazo. ${AL_LEER}`, mira: { ...cintaEnElBrazo, ...SOLO_PIEL, alto: 0.24, giro: -1.45 } };
const brazo: Medida = {
  clave: 'perimetro-brazo-relajado',
  nombre: 'Perímetro del brazo relajado',
  corto: 'Brazo',
  formas: [
    {
      id: 'codo',
      nombre: 'Hombro y punta del codo',
      dice: 'La de la encuesta de salud de Estados Unidos: la mitad se busca por atrás.',
      fuentes: ['cdc21'],
      pasos: [
        { nombre: 'Doblar el codo', texto: 'A 90 grados, con la palma para arriba. Marcá el borde de arriba del hueso del hombro, por atrás: el acromion.', mira: { luz: ['h_escapula-'], loza: ['h_humero-', 'h_cubito-', 'h_radio-'], ...EN_EL_BRAZO, encima: [punto(HOMBRO, 0.026)], dicho: 'El hueso del hombro, de atrás' }, nombres: [{ p: HOMBRO, texto: 'Acromion', lado: 'izquierda' }] },
        { nombre: 'Marcar la mitad', texto: 'Llevá la cinta por el medio de la parte de atrás hasta la punta del codo, el olécranon. Dividí por dos y marcá ahí.', mira: { luz: ['h_cubito-'], loza: [...EL_BRAZO, 'h_radio-'], ...EN_EL_BRAZO, encima: [punto(HOMBRO), punto(CODO), linea(HOMBRO, CODO), marca('triceps')], dicho: 'Del hombro a la punta del codo, y la mitad' }, nombres: [{ p: HOMBRO, texto: 'Acromion', lado: 'izquierda' }, { p: TRICEPS.p, texto: 'La mitad', lado: 'derecha' }, { p: CODO, texto: 'Olécranon', lado: 'izquierda' }] },
        { nombre: 'Pasar la cinta', texto: 'Ahora sí, el brazo suelto al costado y sin apretar el músculo. La cinta cruza el brazo derecha, apoyada sin hundir la piel.', mira: cintaEnElBrazo },
        LEER_EL_BRAZO,
      ],
    },
    {
      id: 'isak',
      nombre: 'Hombro y radio',
      dice: 'Con la marca que usa ISAK para el tríceps: la mitad se busca por el costado.',
      fuentes: ['pliegues', 'cdc21'],
      pasos: [
        { nombre: 'Buscar el hombro', texto: 'El borde de afuera del hueso del hombro: el acromion.', mira: { luz: ['h_escapula-'], loza: ['h_humero-', 'h_radio-'], ...EN_EL_BRAZO, giro: -1.57, encima: [punto(HOMBRO, 0.026)], dicho: 'El hueso del hombro, de costado' }, nombres: [{ p: HOMBRO, texto: 'Acromion', lado: 'derecha' }] },
        { nombre: 'Buscar el radio', texto: 'Por afuera del codo, el borde de arriba del radio. Al girar la mano se lo siente moverse.', mira: { luz: ['h_radio-'], loza: EL_BRAZO, ...EN_EL_BRAZO, giro: -1.57, encima: [punto(HOMBRO), punto(RADIO, 0.026)], dicho: 'El borde de arriba del radio' }, nombres: [{ p: HOMBRO, texto: 'Acromion', lado: 'derecha' }, { p: RADIO, texto: 'Radio', lado: 'derecha' }] },
        { nombre: 'Marcar la mitad', texto: 'La distancia se toma derecha, de punto a punto. En la mitad, una raya que da la vuelta al brazo.', mira: { luz: [], loza: [...EL_BRAZO, 'h_radio-'], ...EN_EL_BRAZO, giro: -1.57, encima: [punto(HOMBRO), punto(RADIO), linea(HOMBRO, RADIO, true, [-1, 0, 0])], dicho: 'La mitad entre el hombro y el radio' }, nombres: [{ p: HOMBRO, texto: 'Acromion', lado: 'derecha' }, { p: medio(HOMBRO, RADIO), texto: 'La mitad', lado: 'derecha' }, { p: RADIO, texto: 'Radio', lado: 'derecha' }] },
        { nombre: 'Pasar la cinta', texto: 'Con el brazo suelto al costado. La cinta cruza el brazo derecha, apoyada sin hundir la piel.', mira: cintaEnElBrazo },
        LEER_EL_BRAZO,
      ],
    },
  ],
  enCasa: null,
};
const INGLE = PIEL('ingle');
const ROTULA = PIEL('rotula');
const LA_PIERNA = ['h_femur-', 'h_rotula-', 'h_coxal-'];
const EN_EL_MUSLO = { punto: [-0.08, 0.73, 0.05] as P3, alto: 0.66, giro: -0.35 };
const PIERNA_ADELANTE = 'De pie, con la pierna derecha un paso adelante y el peso en la izquierda.';
const nombresDelMuslo: readonly Nombre[] = [
  { p: INGLE, texto: 'Pliegue de la ingle', lado: 'izquierda' },
  { p: medio(INGLE, ROTULA), texto: 'La mitad', lado: 'izquierda' },
  { p: ROTULA, texto: 'Borde de la rótula', lado: 'izquierda' },
];
const muslo: Medida = {
  clave: 'perimetro-muslo',
  nombre: 'Perímetro del muslo',
  corto: 'Muslo',
  formas: [
    {
      id: 'unica',
      nombre: 'A mitad del muslo',
      dice: 'Entre el pliegue de la ingle y la rodilla.',
      fuentes: ['cdc21', 'cdc88'],
      pasos: [
        { nombre: 'Buscar las puntas', texto: 'Con la persona sentada y la rodilla a 90 grados: arriba, el pliegue de la ingle; abajo, el borde de arriba de la rótula.', mira: { luz: ['h_rotula-'], loza: ['h_femur-', 'h_coxal-'], ...EN_EL_MUSLO, encima: [punto(INGLE, 0.03), punto(ROTULA, 0.03)], dicho: 'La ingle y el borde de la rótula' }, nombres: [nombresDelMuslo[0]!, nombresDelMuslo[2]!] },
        { nombre: 'Marcar la mitad', texto: 'La cinta baja por el medio de la parte de adelante. En la mitad, una cruz: sirve también para el pliegue.', mira: { luz: [], loza: LA_PIERNA, ...EN_EL_MUSLO, encima: [punto(INGLE, 0.028), punto(ROTULA, 0.028), linea(INGLE, ROTULA), marca('muslo', 0.026)], dicho: 'La mitad del muslo' }, nombres: nombresDelMuslo },
        { nombre: 'Pasar la cinta', texto: `${PIERNA_ADELANTE} La cinta cruza el muslo derecha, apoyada sin hundir la piel.`, mira: { luz: [], loza: LA_PIERNA, piel: CON_PIEL, ...EN_EL_MUSLO, alto: 0.46, giro: -0.6, encima: [cinta('muslo')], dicho: 'La cinta alrededor del muslo' } },
        { nombre: 'Leer', texto: AL_LEER, mira: { luz: [], ...SOLO_PIEL, punto: [-0.1, 0.727, 0.05], alto: 0.3, giro: -0.8, encima: [cinta('muslo')], dicho: 'La lectura, a la derecha' } },
      ],
    },
  ],
  enCasa: null,
};
const LA_PANTORRILLA = { punto: [-0.075, 0.33, -0.01] as P3, alto: 0.52 };
const ANTES_LA_PANTORRILLA = 'De pie, con el peso parejo, o sentada con la rodilla y el tobillo en ángulo recto y el pie apoyado. Anotá cuál de las dos.';
const pasosDeLaPantorrilla = (enCasa: boolean): readonly Paso[] => [
  { nombre: 'Elegir la postura', texto: enCasa ? 'De pie, o sentada con la rodilla en ángulo recto y el pie apoyado. Elegí una y la próxima vez, la misma.' : ANTES_LA_PANTORRILLA, mira: { luz: [], loza: ['h_tibia-', 'h_perone-'], piel: CON_PIEL, ...LA_PANTORRILLA, giro: -2.2, dicho: 'La pierna derecha, de atrás' } },
  { nombre: 'Buscar lo más ancho', texto: 'Subí y bajá la cinta por la pantorrilla hasta encontrar el número más grande.', mira: { luz: [], loza: ['h_tibia-', 'h_perone-'], piel: CON_PIEL, ...LA_PANTORRILLA, giro: -2.2, encima: [cinta('pantorrilla')], dicho: 'La cinta en la parte más ancha' } },
  { nombre: 'Leer', texto: `Con la cinta plana y paralela al piso, sin apretar. ${enCasa ? 'Anotalo con el decimal.' : AL_LEER}`, mira: { luz: [], ...SOLO_PIEL, punto: [-0.075, 0.351, -0.01], alto: 0.26, giro: -0.85, encima: [cinta('pantorrilla')], dicho: 'La lectura, a la derecha' } },
];
const pantorrilla: Medida = {
  clave: 'perimetro-pantorrilla',
  nombre: 'Perímetro de la pantorrilla',
  corto: 'Pantorrilla',
  formas: [{ id: 'unica', nombre: 'En lo más ancho', dice: 'Se busca con la cinta puesta.', fuentes: ['pantorrilla', 'cdc21'], pasos: pasosDeLaPantorrilla(false) }],
  enCasa: { id: 'casa', nombre: 'En casa', dice: 'Con una cinta de costura alcanza.', fuentes: ['pantorrilla'], pasos: pasosDeLaPantorrilla(true) },
};

// ─── Pliegues ───
/** Cómo agarra y cuándo lee cada escuela. Los centímetros van a lo largo del pliegue, desde la marca. */
const ESCUELA = {
  isak: { nombre: 'ISAK', dice: 'Agarra en la marca y lee a los 2 segundos.', dedos: 0, calibre: 0.01, segundos: 2, agarra: 'Justo en la marca.', pone: 'Un centímetro más allá de los dedos, cruzado con el pliegue, a media altura. Los dedos no sueltan.' },
  lohman: { nombre: 'Lohman', dice: 'Agarra un centímetro antes de la marca y lee a los 4 segundos.', dedos: -0.01, calibre: 0, segundos: 4, agarra: 'Un centímetro antes de la marca.', pone: 'Justo en la marca, cruzado con el pliegue, a media altura. Los dedos no sueltan.' },
} as const;
type Escuela = keyof typeof ESCUELA;
interface ElSitio {
  /** El lugar en `puntos.json`. */
  readonly en: string;
  readonly busca: string;
  readonly marca: string;
  readonly nombres?: readonly Nombre[];
  readonly encima?: readonly Encima[];
  readonly ladoDeLaMarca?: Nombre['lado'];
  /** El pliegue va horizontal: la mano entra desde el costado y se mira un poco de arriba. */
  readonly horizontal?: true;
}
/** Desde dónde se ve un pliegue: de frente a la piel, corrido para que se note lo que se levanta. */
const mirando = ({ p, n }: EnLaPiel, corre: number, arriba: number, alto: number): Pick<AdondeVa, 'punto' | 'giro' | 'arriba' | 'alto'> => ({ punto: p, giro: Math.atan2(n[0], n[2]) + corre, arriba, alto });
/** Desde dónde se mira al buscar y marcar. Con la mano puesta se mira siempre del lado del pulgar, que es donde se ve la pinza. */
interface Vista {
  readonly corre: number;
  readonly arriba: number;
}
function formaDelPliegue(escuela: Escuela, sitio: ElSitio, cuerpo: Cuerpo, donde: Vista): Forma {
  const e = ESCUELA[escuela];
  const dato = DATOS.pliegues[sitio.en]!;
  const s: EnLaPiel = sitio.horizontal ? { ...dato, d: [-dato.d[0], -dato.d[1], -dato.d[2]] } : dato;
  const de = mirando(s, sitio.horizontal ? 0.25 : 0.55, sitio.horizontal ? 0.5 : -0.22, 0.27);
  const base = { luz: [], loza: cuerpo.huesos };
  const levantado = (calibre: boolean) => ({ que: 'pliegue', ...s, dedos: e.dedos, ...(calibre ? { calibre: e.calibre } : {}) }) as Encima;
  const lejos = { ...mirando(s, donde.corre * 0.35, donde.arriba * 0.5, cuerpo.lejos ?? 0.5), ...(cuerpo.centro ? { punto: cuerpo.centro } : {}) };
  return {
    id: escuela,
    nombre: e.nombre,
    dice: e.dice,
    fuentes: cuerpo.postura ? ['pliegues', 'cdc88'] : ['pliegues'],
    pasos: [
      { nombre: 'Buscar el lugar', texto: cuerpo.postura ? `${cuerpo.postura} ${sitio.busca}` : sitio.busca, mira: { ...base, luz: cuerpo.hueso, ...lejos, encima: sitio.encima ?? [], dicho: 'El hueso que guía la marca' }, nombres: sitio.nombres ?? [] },
      { nombre: 'Marcar', texto: sitio.marca, mira: { ...base, ...lejos, encima: [...(sitio.encima ?? []), marca(sitio.en, 0.022)], dicho: 'La marca en la piel' }, nombres: [...(sitio.nombres ?? []).filter((n) => Math.hypot(n.p[0] - s.p[0], n.p[1] - s.p[1], n.p[2] - s.p[2]) > 0.03), { p: s.p, texto: 'La marca', lado: sitio.ladoDeLaMarca ?? 'derecha' }] },
      { nombre: 'Agarrar', texto: `${e.agarra} Con el pulgar y el índice, piel y grasa separadas del músculo, hasta que los lados queden casi paralelos.`, mira: { ...base, ...SOLO_PIEL, ...de, encima: [marca(sitio.en, 0.014), levantado(false)], dicho: 'El pliegue entre los dedos' } },
      { nombre: 'Poner el plicómetro', texto: e.pone, mira: { ...base, ...SOLO_PIEL, ...de, encima: [marca(sitio.en, 0.014), levantado(true)], dicho: 'El plicómetro cruzado con el pliegue' } },
      { nombre: 'Leer', texto: `Soltá la palanca del todo, contá ${e.segundos} segundos y leé, sin soltar el pliegue. En milímetros.`, segundos: e.segundos, mira: { ...base, ...SOLO_PIEL, ...de, encima: [marca(sitio.en, 0.014), levantado(true)], dicho: 'La lectura en el plicómetro' } },
    ],
  };
}
interface Cuerpo {
  readonly huesos: readonly string[];
  readonly hueso: readonly string[];
  readonly postura?: string;
  readonly lejos?: number;
  readonly centro?: P3;
}
const pliegue = (clave: string, nombre: string, corto: string, cuerpo: Cuerpo, donde: Vista, isak: ElSitio, lohman?: ElSitio): Medida => ({
  clave,
  nombre,
  corto,
  formas: [formaDelPliegue('isak', isak, cuerpo, donde), ...(lohman ? [formaDelPliegue('lohman', lohman, cuerpo, donde)] : [])],
  enCasa: null,
});
const ACROMION: Nombre = { p: HOMBRO, texto: 'Acromion', lado: 'izquierda' };
const BRAZO_SUELTO = 'De pie, con los hombros flojos y los brazos sueltos al costado.';
const ANGULO = PIEL('angulo');
const ELANGULO: Nombre = { p: ANGULO, texto: 'Punta de la escápula', lado: 'derecha' };
const OMBLIGO = PIEL('ombligo');
const ESPINA = PIEL('espina');
const AXILA = PIEL('axila');
const SUPRA = DATOS.pliegues.supraespinal!;
const BRAZO_DE_ATRAS: Cuerpo = { huesos: [...EL_BRAZO, 'h_radio-', 'h_cubito-'], hueso: ['h_escapula-'], postura: BRAZO_SUELTO, centro: [-0.21, 1.23, -0.04], lejos: 0.48 };
const MUSLO_DE_ADELANTE: Cuerpo = { huesos: LA_PIERNA, hueso: ['h_rotula-'], postura: PIERNA_ADELANTE, centro: [-0.08, 0.73, 0.05], lejos: 0.66 };
const hombroYRadio = { nombres: [ACROMION, { p: RADIO, texto: 'Radio', lado: 'izquierda' } as Nombre], encima: [punto(HOMBRO), punto(RADIO), linea(HOMBRO, RADIO, true, [-1, 0, 0])] };
const ingleYRotula = { nombres: [nombresDelMuslo[0]!, nombresDelMuslo[2]!], encima: [punto(INGLE, 0.028), punto(ROTULA, 0.028), linea(INGLE, ROTULA)] };
const LO_MAS_ANCHO = { nombres: [], encima: [cinta('pantorrilla', true)] };
const PLIEGUES: readonly Medida[] = [
  pliegue(
    'pliegue-triceps',
    'Pliegue del tríceps',
    'Tríceps',
    BRAZO_DE_ATRAS,
    { corre: 0.75, arriba: 0.2 },
    { en: 'triceps', busca: 'La altura es la mitad entre el acromion y el borde de arriba del radio.', marca: 'A esa altura, atrás del brazo, en la línea del medio. El pliegue va vertical.', ...hombroYRadio },
    { en: 'triceps_lohman', busca: 'La altura es la mitad entre el acromion y la punta del codo.', marca: 'A esa altura, atrás del brazo, en la línea del medio. El pliegue va vertical.', nombres: [ACROMION, { p: CODO, texto: 'Olécranon', lado: 'izquierda' }], encima: [punto(HOMBRO), punto(CODO), linea(HOMBRO, CODO)] },
  ),
  pliegue(
    'pliegue-biceps',
    'Pliegue del bíceps',
    'Bíceps',
    { ...BRAZO_DE_ATRAS, centro: [-0.21, 1.23, 0] },
    { corre: -0.75, arriba: 0.2 },
    { en: 'biceps', busca: 'La misma altura que la del tríceps: la mitad entre el acromion y el borde de arriba del radio.', marca: 'A esa altura, adelante del brazo, en el medio del músculo. El pliegue va vertical.', ...hombroYRadio },
    { en: 'biceps_lohman', busca: 'Partí de la marca del tríceps y llevala adelante del brazo.', marca: 'Un centímetro más arriba que la del tríceps, en la línea que va del acromion al hueco del codo. El pliegue va vertical.', nombres: [ACROMION], encima: [punto(HOMBRO)] },
  ),
  pliegue(
    'pliegue-subescapular',
    'Pliegue subescapular',
    'Subescapular',
    { huesos: ['h_escapula-', 'h_costillas', 'h_humero-'], hueso: ['h_escapula-'], postura: BRAZO_SUELTO, centro: [-0.09, 1.26, -0.05], lejos: 0.44 },
    { corre: 0.6, arriba: 0.3 },
    { en: 'subescapular', busca: 'Con los dedos, la punta de abajo de la escápula.', marca: 'Dos centímetros desde esa punta, hacia afuera y hacia abajo, a 45 grados. El pliegue sigue esa misma línea.', nombres: [ELANGULO], encima: [punto(ANGULO, 0.024)] },
    { en: 'subescapular_lohman', busca: 'Con los dedos, la punta de abajo de la escápula.', marca: 'Justo por debajo de esa punta. El pliegue baja hacia afuera, a 45 grados, como se pliega sola la piel.', nombres: [ELANGULO], encima: [punto(ANGULO, 0.024)] },
  ),
  pliegue(
    'pliegue-cresta-iliaca',
    'Pliegue de la cresta ilíaca',
    'Cresta ilíaca',
    { huesos: [...PELVIS, 'h_costillas'], hueso: ['h_coxal-'], centro: [-0.06, 1.06, 0.03], lejos: 0.44 },
    { corre: 0.3, arriba: 0.6 },
    { en: 'cresta', busca: 'Al costado, el borde de más arriba del hueso de la cadera.', marca: 'Justo por encima, en la línea que baja de la axila. El pliegue va casi horizontal.', nombres: [LA_CRESTA], encima: [punto(CRESTA, 0.024)] },
    { en: 'cresta_lohman', busca: 'Al costado, el borde de más arriba del hueso de la cadera.', marca: 'Justo por encima, en la línea que baja de la axila. El pliegue va en diagonal, hacia adelante y abajo.', nombres: [LA_CRESTA], encima: [punto(CRESTA, 0.024)] },
  ),
  pliegue(
    'pliegue-supraespinal',
    'Pliegue supraespinal',
    'Supraespinal',
    { huesos: [...PELVIS, 'h_costillas'], hueso: ['h_coxal-'], centro: [-0.07, 1.1, 0.06], lejos: 0.52 },
    { corre: 0.5, arriba: 0.35 },
    {
      en: 'supraespinal',
      busca: 'Dos líneas: una sube de la punta de adelante de la cadera al borde de la axila; la otra sale horizontal desde la cresta ilíaca.',
      marca: 'Donde se cruzan. El pliegue va en diagonal, hacia adentro y abajo.',
      nombres: [
        { p: AXILA, texto: 'Borde de la axila', lado: 'izquierda' },
        { p: CRESTA, texto: 'Cresta ilíaca', lado: 'izquierda' },
        { p: ESPINA, texto: 'Punta de la cadera', lado: 'derecha' },
      ],
      encima: [punto(ESPINA, 0.02), punto(AXILA, 0.02), punto(CRESTA, 0.02), linea(ESPINA, AXILA), linea(CRESTA, [SUPRA.p[0] + 0.02, CRESTA[1], SUPRA.p[2] + 0.03])],
    },
  ),
  pliegue(
    'pliegue-abdominal',
    'Pliegue abdominal',
    'Abdominal',
    { huesos: PELVIS, hueso: [], centro: [-0.02, 1.05, 0.08], lejos: 0.4 },
    { corre: -0.75, arriba: 0.25 },
    { en: 'abdominal', busca: 'El centro del ombligo.', marca: 'Cinco centímetros a la derecha de la persona, a la misma altura. El pliegue va vertical.', ladoDeLaMarca: 'izquierda', nombres: [{ p: OMBLIGO, texto: 'Ombligo', lado: 'derecha' }], encima: [punto(OMBLIGO, 0.02), linea(OMBLIGO, DATOS.pliegues.abdominal!.p)] },
    { en: 'abdominal_lohman', busca: 'El centro del ombligo.', marca: 'Tres centímetros al costado y uno más abajo. El pliegue va horizontal.', ladoDeLaMarca: 'izquierda', horizontal: true, nombres: [{ p: OMBLIGO, texto: 'Ombligo', lado: 'derecha' }], encima: [punto(OMBLIGO, 0.02), linea(OMBLIGO, DATOS.pliegues.abdominal_lohman!.p)] },
  ),
  pliegue(
    'pliegue-muslo-frontal',
    'Pliegue del muslo',
    'Muslo',
    MUSLO_DE_ADELANTE,
    { corre: -0.75, arriba: 0.2 },
    { en: 'muslo', busca: 'El pliegue de la ingle y la rótula.', marca: 'La mitad entre los dos, en el medio de la parte de adelante. El pliegue va vertical.', ...ingleYRotula },
    { en: 'muslo', busca: 'El medio del pliegue de la ingle y el borde de arriba de la rótula.', marca: 'La mitad entre los dos, en el medio de la parte de adelante. El pliegue va vertical.', ...ingleYRotula },
  ),
  pliegue(
    'pliegue-pantorrilla',
    'Pliegue de la pantorrilla',
    'Pantorrilla',
    { huesos: ['h_tibia-', 'h_perone-'], hueso: [], centro: [-0.05, 0.34, -0.01], lejos: 0.46 },
    { corre: -0.6, arriba: 0.2 },
    { en: 'pantorrilla', busca: 'La altura donde la pantorrilla es más ancha: la misma de la cinta.', marca: 'A esa altura, en la cara de adentro de la pierna. El pliegue va vertical.', ...LO_MAS_ANCHO },
    { en: 'pantorrilla', busca: 'La altura donde la pantorrilla es más ancha: la misma de la cinta.', marca: 'A esa altura, en la cara de adentro de la pierna. El pliegue va vertical.', ...LO_MAS_ANCHO },
  ),
];

// ─── Diámetros ───
const LEER_EL_HUESO = 'Apretá lo justo para que la piel no cuente, sin que duela. En centímetros, con un decimal.';
interface ElHueso {
  readonly id: string;
  readonly huesos: readonly string[];
  readonly loza: readonly string[];
  readonly hacia: P3;
  readonly giro: number;
  readonly arriba?: number;
  readonly lejos: number;
  readonly cerca: number;
  readonly largo: number;
  readonly busca: string;
  readonly pone: string;
  readonly nombres: readonly [string, string];
  readonly dice: string;
}
const diametro = (clave: string, nombre: string, corto: string, d: ElHueso): Medida => {
  const { a, b } = DATOS.diametros[d.id]!;
  const p = medio(a, b);
  // De qué lado queda cada uno depende de desde dónde se mira.
  const bALaDerecha = (b[0] - a[0]) * Math.cos(d.giro) - (b[2] - a[2]) * Math.sin(d.giro) > 0;
  const nombres: readonly Nombre[] = [
    { p: a, texto: d.nombres[0], lado: bALaDerecha ? 'izquierda' : 'derecha' },
    { p: b, texto: d.nombres[1], lado: bALaDerecha ? 'derecha' : 'izquierda' },
  ];
  const calibre = { que: 'calibre', a, b, hacia: d.hacia, largo: d.largo } as Encima;
  const base = { luz: d.huesos, loza: d.loza, punto: p, giro: d.giro, arriba: d.arriba };
  const puntos = [punto(a, d.cerca * 0.07), punto(b, d.cerca * 0.07)];
  return {
    clave,
    nombre,
    corto,
    enCasa: null,
    formas: [
      {
        id: 'unica',
        nombre: 'De hueso a hueso',
        dice: d.dice,
        fuentes: ['cdc88'],
        pasos: [
          { nombre: 'Buscar los bordes', texto: d.busca, mira: { ...base, alto: d.lejos, encima: puntos, dicho: `${nombre}: los dos bordes` }, nombres },
          { nombre: 'Poner el calibre', texto: d.pone, mira: { ...base, alto: d.cerca, encima: [calibre], dicho: 'El calibre apoyado en los dos bordes' } },
          { nombre: 'Leer', texto: LEER_EL_HUESO, mira: { ...base, giro: d.giro + 0.35, alto: d.cerca, encima: [calibre], dicho: 'La lectura en el calibre' } },
        ],
      },
    ],
  };
};
const DIAMETROS: readonly Medida[] = [
  diametro('diametro-humero', 'Diámetro del codo', 'Codo', {
    id: 'humero',
    huesos: ['h_humero-'],
    loza: ['h_radio-', 'h_cubito-'],
    hacia: [-0.1, -0.35, 1],
    giro: -0.25,
    arriba: 0.25,
    lejos: 0.42,
    cerca: 0.3,
    largo: 0.085,
    dice: 'El ancho del húmero en el codo. En la figura el brazo está estirado para que se vea el hueso: la persona lo dobla.',
    busca: 'Que lleve el brazo al frente y doble el codo a 90 grados, con los dedos para arriba. Con los dedos, buscá las dos puntas del húmero: los epicóndilos.',
    pone: 'El calibre va a 45 grados respecto del brazo, y un poco inclinado: la punta de adentro queda más abajo que la de afuera.',
    nombres: ['Epicóndilo de afuera', 'Epicóndilo de adentro'],
  }),
  diametro('diametro-biestiloideo', 'Diámetro de la muñeca', 'Muñeca', {
    id: 'muneca',
    huesos: ['h_radio-', 'h_cubito-'],
    loza: ['h_palma'],
    hacia: [-1, 0.1, 0.1],
    giro: -0.95,
    arriba: 0.6,
    lejos: 0.34,
    cerca: 0.24,
    largo: 0.07,
    dice: 'El ancho entre las puntas del radio y del cúbito.',
    busca: 'Con el brazo estirado, buscá las dos puntas que sobresalen a los lados de la muñeca: las apófisis estiloides del radio y del cúbito.',
    pone: 'Primero una rama sobre la punta del cúbito, del lado del meñique. Después, la otra sobre la del radio.',
    nombres: ['Radio', 'Cúbito'],
  }),
  diametro('diametro-biacromial', 'Diámetro de los hombros', 'Hombros', {
    id: 'biacromial',
    huesos: ['h_escapula-', 'h_escapula+'],
    loza: ['h_clavicula-', 'h_clavicula+', 'h_humero-', 'h_humero+'],
    hacia: [0, 0.25, -1],
    giro: Math.PI - 0.25,
    arriba: 0.85,
    lejos: 0.72,
    cerca: 0.66,
    largo: 0.13,
    dice: 'El ancho entre los dos acromion. Se toma desde atrás.',
    busca: 'Sentada, derecha y con los brazos sueltos; los hombros flojos, ni para atrás ni para adelante. Desde atrás, buscá el borde de afuera de cada acromion.',
    pone: 'Las ramas entran apoyadas al lado de cada borde. El calibre descansa entre el pulgar y el índice: los otros dedos siguen tocando el hueso.',
    nombres: ['Derecho', 'Izquierdo'],
  }),
  diametro('diametro-biiliocrestal', 'Diámetro de la cadera', 'Cadera', {
    id: 'biiliocrestal',
    huesos: ['h_coxal-', 'h_coxal+'],
    loza: ['h_sacro'],
    hacia: [0, 0.35, -1],
    giro: Math.PI - 0.25,
    arriba: 0.95,
    lejos: 0.64,
    cerca: 0.6,
    largo: 0.2,
    dice: 'El ancho entre las dos crestas ilíacas. Se toma desde atrás.',
    busca: 'De pie, con los pies juntos. Desde atrás, buscá el borde de más arriba de cada cresta ilíaca.',
    pone: 'Las ramas van sobre el borde de afuera de cada cresta.',
    nombres: ['Derecha', 'Izquierda'],
  }),
];

export const FAMILIAS: readonly Familia[] = [
  { id: 'talla', nombre: 'Peso y talla', medidas: [peso, talla] },
  { id: 'cintas', nombre: 'Cintas', medidas: [cintura, cadera, brazo, muslo, pantorrilla] },
  { id: 'pliegues', nombre: 'Pliegues', medidas: PLIEGUES },
  { id: 'diametros', nombre: 'Diámetros', medidas: DIAMETROS },
];
export const MEDIDAS: readonly Medida[] = FAMILIAS.flatMap((f) => f.medidas);
/** Cuánto da cada cinta de la cintura en esta figura, en centímetros. */
export const CINTURA_DE_LA_FIGURA: readonly { readonly id: string; readonly cm: number; readonly p: P3 }[] = [
  ['angosta', 'cintura_min'],
  ['medio', 'cintura_oms'],
  ['cresta', 'cintura_cresta'],
].map(([id, k]) => ({ id: id!, cm: CINTA(k!).cm, p: CINTA(k!).pts.reduce((m, p) => (p[0] > m[0] ? p : m)) }));
/** Todas las piezas que alguna vez se encienden: la prueba mira que el cuerpo las tenga. */
export const PIEZAS_QUE_SE_USAN: readonly string[] = [...new Set(MEDIDAS.flatMap((m) => [...m.formas, ...(m.enCasa ? [m.enCasa] : [])].flatMap((f) => f.pasos.flatMap((p) => [...p.mira.luz, ...(p.mira.loza ?? [])]))))];
