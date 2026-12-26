/**
 * Dónde va cada medida en la figura de BE y cómo se acomodan sus rótulos, sin React (`test/nuevo-antropo-medidas.test.mjs`).
 *
 * El maniquí y sus sitios son los de la lámina (`figura-de-lamina.ts`, en el dominio): los calibró Dirección a mano y acá no se corrige
 * ninguno. La figura **ubica** cada medida: hay una de hombre y una de mujer, se elige cuál ver y ninguna cambia de forma con los números de la persona.
 * - Los rótulos van a los costados, a la altura de su sitio, y se corren lo justo para no pisarse. La línea sale del borde del anillo
 *   (o del punto) y llega a su rótulo.
 * - El brazo, el muslo y la pantorrilla se midieron de un solo lado: están a la izquierda de quien mira, y sus rótulos también. Los
 *   del tronco van a la derecha.
 * - Los diámetros no tienen sitio en la figura: van en la lista de su zona.
 */
import { apilarTarjetas, FIGURAS_DE_LA_LAMINA, sitioDibujado, ubicarFiguraEnLaLamina, type RectanguloEnLaLamina, type SexoDeLaLamina, type SitioDibujado } from '@be/domain';

export type FamiliaEnLaFigura = 'perimetros' | 'pliegues';

// ─── Las zonas ────────────────────────────────────────────────────────────────────────────────

/** Una parte del cuerpo, con todo lo que se le puede medir: al tocar cualquiera de sus sitios se ven juntas. */
export interface ZonaDelCuerpo {
  readonly clave: string;
  readonly nombre: string;
  readonly medidas: readonly string[];
}
export const ZONAS: readonly ZonaDelCuerpo[] = [
  { clave: 'cuello', nombre: 'Cabeza y cuello', medidas: ['perimetro-cabeza', 'perimetro-cuello'] },
  { clave: 'hombros', nombre: 'Hombros', medidas: ['perimetro-hombros', 'diametro-biacromial'] },
  { clave: 'pecho', nombre: 'Pecho y espalda', medidas: ['perimetro-pecho', 'pliegue-pectoral', 'pliegue-axilar-media', 'pliegue-subescapular', 'diametro-torax-transverso', 'diametro-torax-anteroposterior'] },
  { clave: 'brazo', nombre: 'Brazo', medidas: ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'pliegue-triceps', 'pliegue-biceps', 'diametro-humero'] },
  { clave: 'antebrazo', nombre: 'Antebrazo y muñeca', medidas: ['perimetro-antebrazo', 'perimetro-muneca', 'pliegue-antebrazo', 'diametro-biestiloideo'] },
  { clave: 'cintura', nombre: 'Cintura y abdomen', medidas: ['perimetro-cintura', 'perimetro-abdomen', 'pliegue-abdominal', 'pliegue-supraespinal', 'pliegue-cresta-iliaca', 'diametro-biiliocrestal'] },
  { clave: 'cadera', nombre: 'Cadera', medidas: ['perimetro-cadera'] },
  { clave: 'muslo', nombre: 'Muslo y rodilla', medidas: ['perimetro-muslo', 'perimetro-muslo-gluteo', 'pliegue-muslo-frontal', 'diametro-femur'] },
  { clave: 'pierna', nombre: 'Pantorrilla y tobillo', medidas: ['perimetro-pantorrilla', 'perimetro-tobillo', 'pliegue-pantorrilla'] },
];
/** `null`: la medida no es de un lugar del cuerpo (el peso, la talla, algo calculado). */
export const zonaDe = (medida: string | null): ZonaDelCuerpo | null => ZONAS.find((z) => medida !== null && z.medidas.includes(medida)) ?? null;

// ─── La figura y sus rótulos ──────────────────────────────────────────────────────────────────

export interface Rotulado {
  readonly clave: string;
  readonly sitio: SitioDibujado;
  readonly lado: 'izquierda' | 'derecha';
  /** Dónde empieza su rótulo, desde arriba, en píxeles. */
  readonly arriba: number;
  /** El camino de la línea, para un `path`. */
  readonly linea: string;
}
export interface FiguraConRotulos {
  readonly archivo: string;
  readonly imagen: RectanguloEnLaLamina;
  readonly rotulos: readonly Rotulado[];
}

/** Los pliegues que se rotulan a la derecha: los del tronco y el de la pantorrilla, que se toma del lado de adentro. */
const PLIEGUES_A_LA_DERECHA: ReadonlySet<string> = new Set(['pliegue-subescapular', 'pliegue-abdominal', 'pliegue-supraespinal', 'pliegue-cresta-iliaca', 'pliegue-pantorrilla']);
const ladoDe = (s: SitioDibujado): Rotulado['lado'] => (s.anillo ? (s.lateral < -3 ? 'izquierda' : 'derecha') : PLIEGUES_A_LA_DERECHA.has(s.clave) ? 'derecha' : 'izquierda');

/** Cuánto aire queda arriba de la cabeza y abajo de los pies, sobre el alto. */
const AIRE = 0.015;
/** Lo que queda libre, en píxeles, entre el cuerpo y la columna de rótulos de cada lado. */
const LUZ_CON_LOS_ROTULOS = 4;

/**
 * La figura entera en una caja de `ancho` × `alto` píxeles, con el rótulo de cada una de `claves` que tenga sitio. `deCostado` es lo
 * que ocupa la columna de los rótulos de cada lado; `deAlto`, lo que ocupa cada uno.
 */
export function conRotulos(sexo: SexoDeLaLamina, claves: readonly string[], caja: { readonly ancho: number; readonly alto: number; readonly deCostado: number; readonly deAlto: number }): FiguraConRotulos {
  const figura = FIGURAS_DE_LA_LAMINA[sexo].ENTERO;
  const aire = caja.alto * AIRE;
  // En una caja angosta el cuerpo a todo el alto llegaría a las columnas de los rótulos, y un número blanco sobre la mano blanca pierde
  // su primera cifra. Ahí la figura se achica hasta entrar entre las dos columnas, y queda centrada en el alto.
  const anchoPorAlto = (figura.anchoPx * figura.cuerpo.ancho) / (figura.altoPx * figura.cuerpo.alto);
  const entre = Math.max(0, caja.ancho - 2 * caja.deCostado - 2 * LUZ_CON_LOS_ROTULOS);
  const altoDelCuerpo = Math.min(caja.alto - 2 * aire, entre / anchoPorAlto);
  const imagen = ubicarFiguraEnLaLamina(figura, { arriba: (caja.alto - altoDelCuerpo) / 2, altoDelCuerpo, centroX: caja.ancho / 2, conPiso: false });
  const sitios = claves.flatMap((clave) => {
    const s = sitioDibujado(figura, imagen, clave as Parameters<typeof sitioDibujado>[2]);
    return s ? [s] : [];
  });
  const rotulos = (['izquierda', 'derecha'] as const).flatMap((lado) => {
    const suyos = sitios.filter((s) => ladoDe(s) === lado).sort((a, b) => a.cy - b.cy);
    const arriba = apilarTarjetas(suyos.map((s) => ({ alto: caja.deAlto, centroDeseado: s.cy })), { tope: 0, piso: caja.alto, separacion: 0 }, 'CENTRO');
    return suyos.map((sitio, i): Rotulado => ({ clave: sitio.clave, sitio, lado, arriba: arriba[i]!, linea: laLinea(sitio, lado, arriba[i]! + caja.deAlto / 2, caja) }));
  });
  return { archivo: figura.archivo, imagen, rotulos };
}

const px = (n: number): string => String(Math.round(n * 10) / 10);
/** Del borde del sitio, derecho hacia su costado, y de ahí a la altura del rótulo: la parte inclinada va afuera del cuerpo. */
function laLinea(s: SitioDibujado, lado: Rotulado['lado'], y: number, caja: { readonly ancho: number; readonly deCostado: number }): string {
  const hacia = lado === 'derecha' ? 1 : -1;
  const sale = s.cx + hacia * (s.anillo?.rx ?? 0);
  const llega = lado === 'derecha' ? caja.ancho - caja.deCostado : caja.deCostado;
  const inclina = Math.min(18, Math.abs(llega - sale) / 2);
  return `M${px(sale)} ${px(s.cy)}H${px(llega - hacia * inclina)}L${px(llega)} ${px(y)}`;
}

/** Un anillo en dos mitades: la de adelante y la que pasa por atrás del cuerpo, que va punteada. */
export function mitades({ cx, cy, rx, ry }: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }): { readonly adelante: string; readonly atras: string } {
  const [de, a] = [`${px(cx - rx)} ${px(cy)}`, `${px(cx + rx)} ${px(cy)}`];
  const arco = `A${px(rx)} ${px(ry)} 0 0`;
  return { adelante: `M${de}${arco} 0 ${a}`, atras: `M${de}${arco} 1 ${a}` };
}
