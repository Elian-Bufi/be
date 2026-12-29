/**
 * El cuerpo en 3D que se arma con sus medidas: qué tomas alcanzan y qué lleva cada una, sin React ni red (`test/nuevo-antropo-a-medida.test.mjs`).
 *
 * - **Solo lo que se tomó igual:** entran los valores que se comparan entre ellos (`Medida.puntos`). Mezclar protocolos dibujaría un cambio
 *   que no hubo.
 * - **Lo que no se midió no se manda:** la figura lo estima y lo dice; acá no se completa con la toma de antes.
 * - **Una sola talla para todas,** la última que se midió: un milímetro de diferencia entre dos tomas no agranda a nadie.
 * - **Es un modelo de adultos.** Sin la edad, o con menos de 18, no se arma.
 */
import type { SexoDeLaLamina } from '@be/domain';
import { unaPorDia, type Medida, type Punto, type Toma } from './lectura';

/** Cada medida del catálogo, con el nombre que lleva en la figura. Todas van en su unidad: cm, y los pliegues en mm. */
const CINTAS = {
  'perimetro-hombros': 'hombros',
  'perimetro-pecho': 'pecho',
  'perimetro-brazo-relajado': 'brazo',
  'perimetro-antebrazo': 'antebrazo',
  'perimetro-cintura': 'cintura',
  'perimetro-abdomen': 'abdomen',
  'perimetro-cadera': 'cadera',
  'perimetro-muslo': 'muslo',
  'perimetro-pantorrilla': 'pantorrilla',
} as const;
const PLIEGUES = {
  'pliegue-triceps': 'triceps',
  'pliegue-subescapular': 'subescapular',
  'pliegue-biceps': 'biceps',
  'pliegue-cresta-iliaca': 'cresta',
  'pliegue-abdominal': 'abdominal',
  'pliegue-muslo-frontal': 'muslo',
  'pliegue-pantorrilla': 'pantorrilla',
  'pliegue-supraespinal': 'supraespinal',
  'pliegue-pectoral': 'pectoral',
  'pliegue-axilar-media': 'axilar',
  'pliegue-antebrazo': 'antebrazo',
} as const;
const DIAMETROS = {
  'diametro-biacromial': 'hombros',
  'diametro-biiliocrestal': 'pelvis',
  'diametro-torax-transverso': 'torax',
  'diametro-torax-anteroposterior': 'torax_fondo',
  'diametro-humero': 'codo',
  'diametro-femur': 'rodilla',
  'diametro-biestiloideo': 'muneca',
} as const;
type Nombres = Readonly<Record<string, string>>;
type Valores<T extends Nombres> = Readonly<Partial<Record<T[keyof T], number>>>;

/** Una toma, como la lee la figura. */
export type TomaDeLaFigura = Valores<typeof CINTAS> & {
  readonly toma: string;
  readonly dia: string;
  readonly talla: number;
  /** Los pliegues, en milímetros. */
  readonly p: Valores<typeof PLIEGUES>;
  /** Los diámetros, en centímetros. */
  readonly d: Valores<typeof DIAMETROS>;
};

/** Entre qué tallas se probó la figura, en centímetros. */
export const TALLAS = { desde: 130, hasta: 215 } as const;
export const DESDE_QUE_EDAD = 18;
/** Cuántas tomas entran: cada una es un cuerpo entero, y armar más tarda demasiado. */
export const CUANTAS = 6;

export type PorQueNo = 'figura' | 'edad' | 'menor' | 'talla' | 'talla-afuera' | 'medidas';
/** Lo que se dice en lugar de la figura. */
export const POR_QUE_NO: Readonly<Record<PorQueNo, string>> = {
  figura: 'Elegí la figura para armar el cuerpo.',
  edad: 'Falta la edad: esta figura es de adultos.',
  menor: 'Esta figura es de adultos y no representa bien a alguien menor de 18.',
  talla: 'Falta la talla. Con ella se arma el cuerpo.',
  'talla-afuera': `La talla tiene que estar entre ${TALLAS.desde} y ${TALLAS.hasta} cm para armar el cuerpo.`,
  medidas: 'Hace falta una toma con la cintura y, además, la cadera o el abdomen.',
};

export type CuerpoAMedida =
  | { readonly tipo: 'no'; readonly por: PorQueNo }
  | {
      readonly tipo: 'cuerpo';
      readonly sexo: 'm' | 'h';
      readonly tomas: readonly TomaDeLaFigura[];
      /** Cuántas alcanzaban: si son más que las que entran, se dice. */
      readonly habia: number;
    };

/** De muchas, las que mejor reparten el tiempo: la primera y la última van siempre. */
export function lasQueEntran<T extends { readonly dia: string }>(tomas: readonly T[], cuantas: number = CUANTAS): T[] {
  if (tomas.length <= cuantas) return [...tomas];
  const cuando = tomas.map((t) => Date.parse(`${t.dia}T12:00:00Z`));
  const [primera, ultima] = [cuando[0]!, cuando[cuando.length - 1]!];
  const elegidas = [0];
  for (let i = 1; i < cuantas - 1; i += 1) {
    const busca = primera + ((ultima - primera) * i) / (cuantas - 1);
    // Tiene que quedar lugar para las que faltan elegir.
    const hasta = tomas.length - (cuantas - i);
    let mejor = elegidas[elegidas.length - 1]! + 1;
    for (let j = mejor + 1; j <= hasta; j += 1) if (Math.abs(cuando[j]! - busca) < Math.abs(cuando[mejor]! - busca)) mejor = j;
    elegidas.push(mejor);
  }
  return [...elegidas, tomas.length - 1].map((i) => tomas[i]!);
}

interface LoQueHay {
  readonly tomas: readonly Toma[];
  readonly medidas: readonly Medida[];
  /** `null`: todavía no se sabe. */
  readonly figura: SexoDeLaLamina | null;
  readonly edad: number | null;
}

export function cuerpoAMedida({ tomas, medidas, figura, edad }: LoQueHay): CuerpoAMedida {
  const no = (por: PorQueNo): CuerpoAMedida => ({ tipo: 'no', por });
  if (figura === null) return no('figura');
  if (edad === null) return no('edad');
  if (edad < DESDE_QUE_EDAD) return no('menor');

  const puntos = (clave: string): readonly Punto[] => medidas.find((m) => m.clave === clave)?.puntos ?? [];
  const deTalla = puntos('talla');
  const talla = deTalla[deTalla.length - 1]?.valor;
  if (talla === undefined) return no('talla');
  if (talla < TALLAS.desde || talla > TALLAS.hasta) return no('talla-afuera');

  const deLaToma = <T extends Nombres>(nombres: T, toma: string): Valores<T> =>
    Object.fromEntries(
      Object.entries(nombres).flatMap(([clave, nombre]) => {
        const suyo = puntos(clave).find((p) => p.toma === toma);
        return suyo ? [[nombre, suyo.valor]] : [];
      }),
    ) as Valores<T>;
  const completas = tomas
    .map((t): TomaDeLaFigura => ({ toma: t.id, dia: t.dia, talla, ...deLaToma(CINTAS, t.id), p: deLaToma(PLIEGUES, t.id), d: deLaToma(DIAMETROS, t.id) }))
    .filter((t) => t.cintura !== undefined && (t.cadera !== undefined || t.abdomen !== undefined));
  const alcanzan = unaPorDia(completas, (t) => t.dia);
  if (alcanzan.length === 0) return no('medidas');
  return { tipo: 'cuerpo', sexo: figura === 'MUJER' ? 'm' : 'h', tomas: lasQueEntran(alcanzan), habia: alcanzan.length };
}
