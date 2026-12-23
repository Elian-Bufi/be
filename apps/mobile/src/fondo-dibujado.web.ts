/**
 * La versión web de `fondo-dibujado.ts`: los degradés de React Native, como CSS. Es el mismo dibujo que en Android, con los
 * mismos tokens y el mismo orden (la primera capa queda arriba de las demás).
 */
import type { ViewStyle } from 'react-native';

type Imagen = NonNullable<ViewStyle['experimental_backgroundImage']>;
type Capa = Exclude<Imagen, string>[number];
interface ConDegrade {
  readonly experimental_backgroundImage?: Imagen;
  readonly experimental_backgroundSize?: string;
  readonly experimental_backgroundRepeat?: string;
}

/** Las paradas de la receta: el color y su lugar, «#07243c 55%». */
const paradas = (capa: Capa): string => capa.colorStops.map((p) => [p.color, ...(p.positions ?? [])].join(' ')).join(', ');

const medida = (v: unknown): string => (typeof v === 'number' ? `${v}px` : String(v));

/** Una capa de la receta. Solo las dos formas que usa: el degradé lineal y la luz con su tamaño y su centro. */
function capaEnCss(capa: Capa): string {
  if (capa.type === 'linear-gradient') return `linear-gradient(${capa.direction ?? 'to bottom'}, ${paradas(capa)})`;
  const tamano = typeof capa.size === 'object' ? `${medida(capa.size.x)} ${medida(capa.size.y)}` : capa.size;
  const { top, left } = capa.position as { readonly top: unknown; readonly left: unknown };
  return `radial-gradient(${capa.shape} ${tamano} at ${medida(left)} ${medida(top)}, ${paradas(capa)})`;
}

export function fondoDibujado<T extends object>(estilo: T): T {
  const { experimental_backgroundImage: imagen, experimental_backgroundSize: tamano, experimental_backgroundRepeat: repeticion, ...resto } = estilo as T & ConDegrade;
  if (imagen === undefined) return estilo;
  return {
    ...resto,
    backgroundImage: typeof imagen === 'string' ? imagen : imagen.map(capaEnCss).join(', '),
    ...(tamano === undefined ? {} : { backgroundSize: tamano }),
    ...(repeticion === undefined ? {} : { backgroundRepeat: repeticion }),
  } as unknown as T;
}

interface Pagina {
  readonly documentElement: { readonly style: { backgroundColor: string } };
  readonly body: { readonly style: { backgroundColor: string } };
  querySelector(selector: string): { setAttribute(nombre: string, valor: string): void } | null;
}

/**
 * La página acompaña al tema elegido: lo que se ve detrás de la app (al estirar la pantalla en un iPhone) y la barra del
 * navegador, que toma `theme-color`. `public/index.html` arranca con el de Azul noche.
 */
export function pintarLaPagina(color: string): void {
  const pagina = (globalThis as { document?: Pagina }).document;
  if (!pagina) return;
  pagina.documentElement.style.backgroundColor = color;
  pagina.body.style.backgroundColor = color;
  pagina.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
