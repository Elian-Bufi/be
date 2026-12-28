/**
 * Lo que Aprender trae aparte, recién al entrar: el motor de los dibujos (`public/aprender/motor.js` y su hoja), la lista de temas y cada
 * tema. Así, el resto de la web no lo carga. Si algo no llega, el próximo intento vuelve a pedirlo.
 */
const LUGAR = '/aprender';

export type Certeza = 'firme' | 'estudio' | 'flojo';
export interface Fuente {
  readonly t: string;
  readonly url?: string;
  readonly dice?: string;
}
/** Los datos con los que se arma un dibujo. De cada pieza, lo suyo lo revisa el motor. */
export interface DatosDelDibujo {
  readonly pieza: string;
  readonly fuentes?: readonly Fuente[];
}
/** Un ejemplo de todos los días, con su cuenta: lo dibuja el motor. */
export interface Ejemplo {
  readonly n: string;
  readonly fuente?: Fuente | readonly Fuente[];
}
export interface Tema {
  readonly id: string;
  readonly n: string;
  readonly bloque: string;
  /** Lo que va entre asteriscos se destaca. */
  readonly pregunta: string;
  readonly idea: string;
  readonly certeza: Certeza;
  readonly partes: readonly { readonly n: string; readonly idea: string; readonly datos?: DatosDelDibujo }[];
  readonly ejemplos: readonly Ejemplo[];
  readonly dicen: readonly { readonly frase: string; readonly respuesta: 'si' | 'en-parte' | 'no' | 'no-se-sabe'; readonly por: string }[];
  readonly cuidado?: string;
  /** Lo que quedó sin comprobar, para quien lo revise. */
  readonly falta?: string;
  /** Quién lo tiene que leer antes de que se lo cuente a alguien. */
  readonly espera?: string;
  readonly fuentes: readonly Fuente[];
}
export type EnLaLista = Pick<Tema, 'id' | 'n' | 'pregunta' | 'certeza'>;
export interface Indice {
  readonly bloques: readonly { readonly id: string; readonly n: string; readonly temas: readonly EnLaLista[] }[];
}

export interface Leccion {
  readonly id: string;
  readonly n: string;
  readonly titulo: string;
  readonly baja: string;
  readonly corta?: string;
  /** El dibujo de una parte puede ser el de un tema: `[tema, número de parte]`. */
  readonly partes: readonly { readonly n: string; readonly abre: string; readonly dato: DatosDelDibujo | { readonly delTemario: readonly [string, number] }; readonly ej?: Ejemplo }[];
  readonly llevate: readonly (readonly [glifo: string, texto: string])[];
  readonly cuidado: string;
}

export interface Motor {
  readonly LECCION: Leccion;
  readonly USAR: readonly Leccion[];
  readonly PORTADAS: Readonly<Record<string, (lugar: HTMLElement, quieta?: boolean) => () => void>>;
  readonly monta: (lugar: HTMLElement, datos: DatosDelDibujo, como: { readonly hondo: number; readonly paso?: { readonly k: number; readonly n: string; readonly abre: string } }) => { readonly hondo: (n: number) => void; readonly fuera: () => void } | null;
  readonly ejemplo: (lugar: HTMLElement, e: Ejemplo) => unknown;
  readonly glifo: (cual: string, como: { readonly t: number }) => string;
}

const una = (etiqueta: 'script' | 'link', poner: (e: HTMLScriptElement & HTMLLinkElement) => void): Promise<void> =>
  new Promise((listo, fallo) => {
    const e = document.createElement(etiqueta) as HTMLScriptElement & HTMLLinkElement;
    e.onload = () => listo();
    e.onerror = () => {
      e.remove();
      fallo(new Error('no llegó'));
    };
    poner(e);
    document.head.append(e);
  });

const guardado = new Map<string, Promise<unknown>>();
function unaVez<T>(clave: string, traer: () => Promise<T>): Promise<T> {
  const antes = guardado.get(clave) as Promise<T> | undefined;
  if (antes) return antes;
  const p = traer();
  guardado.set(clave, p);
  p.catch(() => guardado.delete(clave));
  return p;
}

const hoja = () =>
  unaVez('hoja', () =>
    una('link', (e) => {
      e.rel = 'stylesheet';
      e.href = `${LUGAR}/motor.css`;
    }),
  );
const codigo = () =>
  unaVez('codigo', () =>
    una('script', (e) => {
      e.src = `${LUGAR}/motor.js`;
    }),
  );
export const traerElMotor = (): Promise<Motor> => unaVez('motor', () => Promise.all([hoja(), codigo()]).then(() => (window as unknown as { AP: Motor }).AP));

const json = <T>(ruta: string): Promise<T> =>
  unaVez(ruta, async () => {
    const r = await fetch(`${LUGAR}/${ruta}`);
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  });
export const traerElIndice = (): Promise<Indice> => json('indice.json');
/** El nombre sale de la lista, nunca de la dirección tal cual. */
export const traerElTema = (id: string): Promise<Tema> => json(`temas/${id}.json`);
