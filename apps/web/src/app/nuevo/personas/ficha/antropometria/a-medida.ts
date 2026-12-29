/**
 * El cuerpo en 3D que se arma con sus medidas: qué tomas alcanzan y qué lleva cada una, sin React ni red (`test/nuevo-antropo-a-medida.test.mjs`).
 *
 * - **Solo lo que se tomó igual:** entran los valores que se comparan entre ellos (`Medida.puntos`). Mezclar protocolos dibujaría un cambio
 *   que no hubo.
 * - **Lo que no se midió no se manda:** la figura lo estima y lo dice; acá no se completa con la toma de antes.
 * - **Una sola talla para todas,** la última que se midió: un milímetro de diferencia entre dos tomas no agranda a nadie.
 * - **Es un modelo de adultos.** Sin la edad no se arma, y las tomas de antes de los 18 no entran.
 * - **Los hábitos van al lado, sin sacar conclusiones:** un día que no se leyó, o de antes de que empezara a anotar, no es un día sin nada.
 */
import { diasEntreFechas, fechasDelRango, type SexoDeLaLamina } from '@be/domain';
import { MINIMO_DE_DIAS_PARA_LA_MEDIA } from '../../../../pro/advisees/graficos/nutricion/por-semana';
import { realizada, type Sesion } from '../general/entrenamiento';
import { estadoDelDia, type LoComido, type Medida as DeLoComido } from '../general/nutricion';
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
  /** Con la que se arma: la misma en todas. */
  readonly talla: number;
  /** La que se midió ese día, si se midió. */
  readonly tallaDeEseDia?: number;
  /** Lo que ese día se midió en otra toma, o con otro protocolo: no se compara, así que tampoco dibuja, pero no se dice que falta. */
  readonly otras: readonly (typeof CINTAS)[keyof typeof CINTAS][];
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
      /** Cuántos días se midió, y en cuántos alcanza para armarlo: si no van todos, se dice. */
      readonly dias: number;
      readonly alcanzan: number;
    };

/** «Van 6 de sus 14 tomas, repartidas en el tiempo.» Vacía si van todas. */
export function cuantasVan({ tomas, dias, alcanzan }: Pick<Extract<CuerpoAMedida, { tipo: 'cuerpo' }>, 'dias' | 'alcanzan'> & { readonly tomas: readonly unknown[] }): string {
  if (tomas.length === dias) return '';
  const [reparte, faltan] = [alcanzan > tomas.length, dias - alcanzan];
  const sin = faltan > 0 ? `${reparte ? '; ' : ': '}${faltan === 1 ? 'en una falta' : `en ${faltan} falta`} algo para armar el cuerpo` : '';
  return `${tomas.length === 1 ? 'Va una' : `Van ${tomas.length}`} de sus ${dias} tomas${reparte ? ', repartidas en el tiempo' : ''}${sin}.`;
}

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
  /** Las que se anotaron, de la más vieja a la más nueva. */
  readonly edades: readonly EdadAnotada[];
}
export interface EdadAnotada {
  readonly dia: string;
  readonly valor: number;
}

/** Cuántos años tenía ese día, por lo menos: parte de la última edad que se anotó hasta ahí o, si no hay, de la primera que vino después. */
export function edadEn(edades: readonly EdadAnotada[], dia: string): number | null {
  const antes = edades.filter((e) => e.dia <= dia).at(-1);
  if (antes) return antes.valor + Math.floor(diasEntreFechas(antes.dia, dia) / 365.25);
  const despues = edades[0];
  return despues ? despues.valor - Math.ceil(diasEntreFechas(dia, despues.dia) / 365.25) : null;
}

export function cuerpoAMedida({ tomas, medidas, figura, edades }: LoQueHay): CuerpoAMedida {
  const no = (por: PorQueNo): CuerpoAMedida => ({ tipo: 'no', por });
  if (figura === null) return no('figura');
  if (edades.length === 0) return no('edad');
  const deAdulto = tomas.filter((t) => (edadEn(edades, t.dia) ?? 0) >= DESDE_QUE_EDAD);
  if (tomas.length > 0 && deAdulto.length === 0) return no('menor');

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
  const otras = (t: Toma, suyas: Valores<typeof CINTAS>): TomaDeLaFigura['otras'] => {
    const deEseDia = new Set(tomas.filter((o) => o.dia === t.dia).map((o) => o.id));
    return Object.entries(CINTAS).flatMap(([clave, nombre]) => {
      const m = suyas[nombre] === undefined ? medidas.find((x) => x.clave === clave) : undefined;
      return m && [...m.puntos, ...m.deOtraManera].some((p) => deEseDia.has(p.toma)) ? [nombre] : [];
    });
  };
  const completas = deAdulto
    .map((t): TomaDeLaFigura => {
      const cintas = deLaToma(CINTAS, t.id);
      const deEseDia = deTalla.find((p) => p.toma === t.id)?.valor;
      return { toma: t.id, dia: t.dia, talla, ...(deEseDia === undefined ? {} : { tallaDeEseDia: deEseDia }), ...cintas, otras: otras(t, cintas), p: deLaToma(PLIEGUES, t.id), d: deLaToma(DIAMETROS, t.id) };
    })
    .filter((t) => t.cintura !== undefined && (t.cadera !== undefined || t.abdomen !== undefined));
  const alcanzan = unaPorDia(completas, (t) => t.dia);
  if (alcanzan.length === 0) return no('medidas');
  return { tipo: 'cuerpo', sexo: figura === 'MUJER' ? 'm' : 'h', tomas: lasQueEntran(alcanzan), dias: unaPorDia(tomas, (t) => t.dia).length, alcanzan: alcanzan.length };
}

// ─── Lo que hizo en esas fechas ───────────────────────────────────────────────────────────────

/** Un día, como lo lee la figura: `c` lo que comió, con `null` en lo que no se sabe entero; `s` cuántas sesiones hizo. */
export interface DiaDeLaFigura {
  readonly c: { readonly kc: number | null; readonly p: number | null; readonly h: number | null; readonly g: number | null; /** Tiene las cantidades enteras, y ya terminó. */ readonly todo: boolean } | null;
  readonly s: number;
  /** Todavía no había empezado a anotar comidas, o sesiones: de ese día no se sabe. Con las dos, tampoco se dibuja nada. */
  readonly sinSaberC?: true;
  readonly sinSaberS?: true;
  readonly no?: true;
}
export interface HabitosDeLaFigura {
  /** Todos los días desde la primera toma hasta hoy. */
  readonly dias: readonly DiaDeLaFigura[];
  readonly comidas: boolean;
  readonly sesiones: boolean;
  /** Con cuántos días enteros se hace un promedio. */
  readonly minimo: number;
}
interface LoQueHizo {
  /** El día de la primera toma, y desde cuándo se leyó: lo de antes no se sabe. */
  readonly desde: string;
  readonly leidoDesde: string;
  readonly hoy: string;
  /** `null`, en estas dos: no lo comparte, o no se pudo leer. */
  readonly comido: Readonly<Record<DeLoComido, LoComido>> | null;
  readonly sesiones: readonly Sesion[] | null;
}

export function losHabitos({ desde, leidoDesde, hoy, comido, sesiones }: LoQueHizo): HabitosDeLaFigura | null {
  const enFecha = (dia: string): boolean => dia >= leidoDesde && dia <= hoy;
  const hechas = (sesiones ?? []).filter((s) => realizada(s) && enFecha(s.dia));
  const comidas = (comido?.kcal.puntos ?? []).filter((p) => enFecha(p.date));
  // Cada una por su lado: quien entrena desde agosto y anota desde octubre no pasó dos meses sin comer.
  const [empezoS, empezoC] = [hechas.map((s) => s.dia).sort()[0], comidas.map((p) => p.date).sort()[0]];
  if ((empezoS === undefined && empezoC === undefined) || desde > hoy) return null;
  const porDia = new Map<string, number>();
  for (const s of hechas) porDia.set(s.dia, (porDia.get(s.dia) ?? 0) + 1);
  const entero = (medida: DeLoComido, dia: string): number | null => {
    const p = comido?.[medida].porDia.get(dia);
    return p && dia < hoy && estadoDelDia(p) === 'entero' ? p.value : null;
  };
  const dias = fechasDelRango(desde, hoy).map((dia): DiaDeLaFigura => {
    const [sinS, sinC] = [empezoS === undefined || dia < empezoS, empezoC === undefined || dia < empezoC];
    if (sinS && sinC) return { c: null, s: 0, no: true };
    const suyo = comido?.kcal.porDia.get(dia);
    return {
      c: suyo ? { kc: suyo.value, p: entero('proteinas', dia), h: entero('carbohidratos', dia), g: entero('grasas', dia), todo: entero('kcal', dia) !== null } : null,
      s: porDia.get(dia) ?? 0,
      ...(sinC ? { sinSaberC: true } : {}),
      ...(sinS ? { sinSaberS: true } : {}),
    };
  });
  return { dias, comidas: comidas.length > 0, sesiones: hechas.length > 0, minimo: MINIMO_DE_DIAS_PARA_LA_MEDIA };
}
