/**
 * Leer el código de barras de un envase con la cámara: lo que se decide, sin nada de la pantalla.
 * - Lee el propio navegador (`BarcodeDetector`): la imagen no sale del equipo y no se baja ninguna librería. Hoy lo traen Chrome y
 *   los que salen de él, en Android; donde no está, se escribe el número y no se ofrece otra cosa.
 * - Un código mal leído trae **otro alimento** sin que se note. Por eso vale recién cuando su última cifra, que se calcula con las
 *   otras, da bien, y cuando se leyó igual dos veces seguidas.
 */

/** Los de los productos envasados. El corto de los envases muy chicos (UPC-E) no: hay que pasarlo a otro para poder buscarlo. */
const FORMATOS = ['ean_13', 'ean_8', 'upc_a'] as const;

interface LoQueSeVe {
  readonly rawValue: string;
}
export interface Lector {
  readonly detect: (de: HTMLVideoElement) => Promise<readonly LoQueSeVe[]>;
}
interface ClaseDeLector {
  new (opciones: { formats: string[] }): Lector;
  getSupportedFormats: () => Promise<readonly string[]>;
}
/** Todavía no está en los tipos del navegador. */
const elLector = (): ClaseDeLector | null => (globalThis as { BarcodeDetector?: ClaseDeLector }).BarcodeDetector ?? null;

const losQueLee = async (): Promise<string[]> => {
  const puede = (await elLector()?.getSupportedFormats()) ?? [];
  return FORMATOS.filter((f) => puede.includes(f));
};

/** Si el sitio no deja usar la cámara (`Permissions-Policy`), el navegador ni pregunta: se sabe antes de ofrecerlo. */
const elSitioDeja = (): boolean => (document as { featurePolicy?: { allowsFeature: (que: string) => boolean } }).featurePolicy?.allowsFeature('camera') ?? true;

/** Si en este equipo y en este sitio se puede leer un código con la cámara. Ante cualquier duda, no. */
export async function sePuedeEscanear(): Promise<boolean> {
  try {
    if (!elLector() || typeof navigator.mediaDevices?.getUserMedia !== 'function' || !elSitioDeja()) return false;
    return (await losQueLee()).includes('ean_13');
  } catch {
    return false;
  }
}

export async function abrirElLector(): Promise<Lector> {
  const Clase = elLector();
  if (!Clase) throw new Error('este navegador no lee códigos');
  return new Clase({ formats: await losQueLee() });
}

/** La última cifra de un código sale de las otras: de derecha a izquierda, por 3 y por 1. Con un número mal leído, no da. */
export function cierra(codigo: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(codigo)) return false;
  const suma = [...codigo].reverse().reduce((s, cifra, i) => s + Number(cifra) * (i % 2 === 0 ? 1 : 3), 0);
  return suma % 10 === 0;
}

export type Leido = { readonly codigo: string } | 'dos' | null;
/**
 * Mira lo que se ve en cada cuadro y contesta cuando está seguro. Un cuadro en el que no se vio nada no borra lo anterior: la mano se
 * mueve. Con dos productos a la vista no elige: lo dice.
 */
export function esperarDosIguales(): (loQueSeVe: readonly LoQueSeVe[]) => Leido {
  let antes: string | null = null;
  return (loQueSeVe) => {
    const buenos = [...new Set(loQueSeVe.map((c) => c.rawValue).filter(cierra))];
    if (buenos.length > 1) {
      antes = null;
      return 'dos';
    }
    const [este] = buenos;
    if (!este) return null;
    if (este === antes) return { codigo: este };
    antes = este;
    return null;
  };
}

const ESCRIBILO = 'escribí el número que está debajo de las barras';
/** Por qué no se abrió la cámara, con lo que se puede hacer. */
export function porQueNoSeAbrio(error: unknown): string {
  switch ((error as { name?: string } | null)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return `BE no tiene permiso para usar la cámara. Podés dárselo desde el botón que está al lado de la dirección, o ${ESCRIBILO}.`;
    case 'NotFoundError':
    case 'OverconstrainedError':
      return `No encontramos una cámara en este equipo. Por ahora, ${ESCRIBILO}.`;
    case 'NotReadableError':
    case 'AbortError':
      return `La cámara no se pudo abrir: puede que la esté usando otra aplicación. Cerrala y probá otra vez, o ${ESCRIBILO}.`;
    default:
      return `La cámara no se pudo abrir. Por ahora, ${ESCRIBILO}.`;
  }
}
export const SE_CORTO = `La cámara se cortó. Probá otra vez, o ${ESCRIBILO}.`;
export const NO_LEE = `Este equipo no está pudiendo leer códigos. Por ahora, ${ESCRIBILO}.`;
