/**
 * DL-241 (críticas 8 a 10 de Elián, 10/12) · el método manda: el profesional elige UN método para la toma y BE le dice qué
 * mide y qué le da; al registrar, calcula todo lo que da. Un método es un paquete de los programas de resultado que ya
 * existen (`PROGRAMAS_DE_RESULTADO`, DL-200): no hay fórmulas nuevas, ni cambia ninguna.
 *
 * - Básico, sin pliegues: IMC, cintura/cadera, cintura/talla, conicidad y RFM.
 * - ISAK 6 pliegues: la suma de 6, Yuhasz-Carter (con la masa grasa y la libre de grasa) y el IMC.
 * - ISAK 8 pliegues: lo del de 6, más la suma de 8.
 * - Perfil ISAK completo: las sumas, el % de grasa, Kerr en cinco componentes, el somatotipo, el IMC y los índices.
 * - Los otros métodos de % de grasa, sueltos, cada uno con lo suyo.
 *
 * Lo que pide un método es la unión de lo que piden sus programas (`medicionesDelPrograma`); lo que falta y lo que se va a
 * obtener se dicen por programa: con lo que alcanza se calcula, y del resto se dice qué falta.
 */
import { loQueFaltaParaCalcular } from './ayudas-de-la-toma';
import { CLAVE_DEL_FRACCIONAMIENTO, loQuePideEnPalabras, medicionesDelPrograma, programaDeResultado, type SexoDeLaCadena } from './resultados-antropometricos';

export interface PaqueteDeMedicion {
  readonly clave: string;
  readonly nombre: string;
  /** Los programas de resultado que calcula, en el orden del catálogo. */
  readonly programas: readonly string[];
  /** Si suma el fraccionamiento en cuatro componentes (talla y dos diámetros). */
  readonly conFraccionamiento: boolean;
  /** Los cuatro de arriba, en tarjetas; los demás, en la línea de «Otros métodos de % de grasa». */
  readonly principal: boolean;
}

export const PAQUETES_DE_MEDICION: readonly PaqueteDeMedicion[] = [
  { clave: 'basico', nombre: 'Básico, sin pliegues', programas: ['rfm', 'imc', 'cintura-cadera', 'cintura-talla', 'conicidad'], conFraccionamiento: false, principal: true },
  { clave: 'isak-6-pliegues', nombre: 'ISAK 6 pliegues', programas: ['isak-6', 'yuhasz-carter', 'imc'], conFraccionamiento: false, principal: true },
  { clave: 'isak-8-pliegues', nombre: 'ISAK 8 pliegues', programas: ['isak-6', 'isak-8', 'yuhasz-carter', 'imc'], conFraccionamiento: false, principal: true },
  {
    clave: 'perfil-isak',
    nombre: 'Perfil ISAK completo',
    programas: ['isak-6', 'isak-8', 'yuhasz-carter', 'kerr-5c', 'somatotipo', 'imc', 'cintura-cadera', 'cintura-talla', 'conicidad'],
    conFraccionamiento: false,
    principal: true,
  },
  ...['durnin-womersley', 'jackson-pollock-3', 'jackson-pollock-7', 'faulkner', 'bai', 'deurenberg'].map((p) => ({
    clave: p,
    nombre: programaDeResultado(p)?.nombre ?? p,
    programas: [p],
    conFraccionamiento: false,
    principal: false,
  })),
];

export function paqueteDeMedicion(clave: string): PaqueteDeMedicion | null {
  return PAQUETES_DE_MEDICION.find((p) => p.clave === clave) ?? null;
}

/** Todo lo que mide un método, sin repetir y en el orden de sus programas. */
export function medicionesDelPaquete(paquete: PaqueteDeMedicion, sexo: SexoDeLaCadena): string[] {
  return [...new Set(paquete.programas.flatMap((p) => medicionesDelPrograma(p, sexo, paquete.conFraccionamiento)))];
}

/** Lo que da un método, en una línea: los nombres de sus programas. */
export function loQueDaElPaquete(paquete: PaqueteDeMedicion): string {
  return paquete.programas.map((p) => programaDeResultado(p)?.nombre ?? p).join(' · ');
}

/** El método de la elección en la dirección (`metodos=`), si coincide entera con uno; si no, `null` (se ajustó a mano). */
export function paqueteDeLaEleccion(programas: readonly string[], conFraccionamiento: boolean): PaqueteDeMedicion | null {
  const elegidos = new Set(programas);
  return PAQUETES_DE_MEDICION.find((p) => p.conFraccionamiento === conFraccionamiento && p.programas.length === elegidos.size && p.programas.every((x) => elegidos.has(x))) ?? null;
}

/** La elección en la dirección para un método: sus programas y, si va, el fraccionamiento. */
export const eleccionDelPaquete = (paquete: PaqueteDeMedicion): string => [...paquete.programas, ...(paquete.conFraccionamiento ? [CLAVE_DEL_FRACCIONAMIENTO] : [])].join(',');

/** «18 de 21 · faltan 3: talla, diámetro de muñeca y de rodilla»: lo que pide el método y lo que todavía no tiene dato. */
export function cuentaDelPaquete(pide: readonly string[], conDato: ReadonlySet<string>): { readonly cargadas: number; readonly total: number; readonly faltan: readonly string[] } {
  const faltan = pide.filter((c) => !conDato.has(c));
  return { cargadas: pide.length - faltan.length, total: pide.length, faltan };
}

/** Un renglón de «Lo que vas a obtener»: el programa, y si alcanza con lo cargado o qué le falta. */
export interface LoQueSeVaAObtener {
  readonly programa: string;
  readonly nombre: string;
  readonly listo: boolean;
  /** «Falta la talla», «Faltan 2 de 2 diámetros (…) y la talla»; vacío si está listo. */
  readonly falta: string;
}

/** Lo que se va a obtener al registrar: cada programa elegido, con lo que alcanza y con lo que le falta al resto. */
export function loQueSeVaAObtener(programas: readonly string[], sexo: SexoDeLaCadena, conFraccionamiento: boolean, conDato: ReadonlySet<string>): LoQueSeVaAObtener[] {
  return programas.map((p) => {
    const f = loQueFaltaParaCalcular(medicionesDelPrograma(p, sexo, conFraccionamiento), conDato);
    return { programa: p, nombre: programaDeResultado(p)?.nombre ?? p, listo: f.listo, falta: f.listo ? '' : f.texto };
  });
}

/** Los programas que reparten el peso en partes (los cinco componentes de Kerr). */
const REPARTEN_EL_PESO = ['kerr-5c'];

/**
 * Crítica 9: lo que le falta a una toma para que algún método reparta el peso. Propone el Perfil ISAK completo y dice qué
 * le falta, en palabras («la talla y 2 diámetros»). `null` si ya tiene todo lo que pide.
 */
export function loQueFaltaParaRepartirElPeso(conDato: ReadonlySet<string>, sexo: SexoDeLaCadena): { readonly paquete: PaqueteDeMedicion; readonly faltan: string } | null {
  const paquete = paqueteDeMedicion('perfil-isak')!;
  const pide = [...new Set(REPARTEN_EL_PESO.flatMap((p) => medicionesDelPrograma(p, sexo)))];
  const faltan = pide.filter((c) => !conDato.has(c));
  if (faltan.length === 0) return null;
  return { paquete, faltan: loQuePideEnPalabras(faltan) };
}

