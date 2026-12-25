/**
 * Tokens de la APK: el único lugar de la app donde se escribe un color (docs/paquetes/WP-IDENTIDAD-VISUAL.md, tramos A
 * y E). Dos temas, como el website (Dirección, 2026-09-30):
 * - **Azul noche** (predeterminado): medido en las pantallas mobile de referencia de Dirección del 2026-09-30.
 * - **Claro**: los colores del compositor de láminas (`docs/direccion/BE-VIS-Compositor_v13.3.html`, tema `light`),
 *   con seis ajustes de contraste en el mismo tono (secundario, unidad, azul como texto, éxito, alerta, borde de campo).
 *
 * `scripts/contraste.test.cjs` lee los dos objetos y falla si un par de texto baja de 4,5:1 o un borde de control baja
 * de 3:1 (WCAG 1.4.3 y 1.4.11). Un color nuevo entra acá, en los dos temas y en esa prueba, o no entra. Los opacos se
 * escriben `#rrggbb` y los translúcidos `#rrggbbaa`; un token translúcido en un tema y opaco en el otro va con alfa en
 * los dos (`#rrggbbFF`), porque la prueba exige las mismas claves en cada grupo.
 *
 * **La receta de vidrio** (WP-APP-VUELTA-2 §3.1, DL-170): el fondo es un degradé (`fondoArriba`, `fondo`, `fondoAbajo`)
 * con dos destellos quietos, y las tarjetas son de vidrio en dos niveles (`vidrio` y `vidrioInterior`) con un borde y una
 * línea de luz. La dibujan `vidrio.tsx` y `receta-de-vidrio.ts`; acá están solo los colores.
 * - **`superficie` sigue opaca** (AV2-T2): en Azul noche es exactamente `vidrio` sobre el fondo liso, y en Claro casi
 *   (#FCFDFE contra #FFFFFF). Los diálogos, la fila fija de la sesión, los campos y lo que todavía no migró la usan y no
 *   desentonan. Volverla translúcida rompería los diálogos (nada se ve a través de ellos) y la prueba.
 * - **Los destellos tienen un tope:** cian al 12 % y azul al 14 % en Azul noche. La prueba mide el texto en el peor
 *   punto (los tres puntos del degradé, con cada destello solo y con los dos juntos, con la mota más clara y la más
 *   oscura del grano, y el vidrio encima). Un destello más fuerte no entra sin bajar otra cosa.
 * - **La vuelta de Dirección a la 0.25 (2026-11-12, AV2-T23 a AV2-T26):** en Azul noche, un fondo más oscuro con un
 *   grano muy fino y las dos luces, el filo de luz arriba de las tarjetas y una sombra más profunda; en Claro, barridos
 *   celestes en las esquinas, cajas de íconos con un tinte celeste y sombras levemente azuladas; en los dos, la cabecera
 *   que toma un fondo tenue con contenido detrás. Con el fondo más oscuro, el tenue de Azul noche ganó margen (4,57:1 en
 *   el peor punto); en Claro, para que los barridos se vean, el acento, el éxito, el error y el borde de los campos
 *   bajaron un tono (AV2-T25).
 *
 * Las pantallas no leen estos objetos: leen `COLOR` y las hojas de `estilosPorTema`, que siguen al tema elegido.
 */
import { StyleSheet } from 'react-native';

export const AZUL_NOCHE = {
  // Superficies y texto. El fondo de la app es un degradé de `fondoArriba` a `fondoAbajo`, con `fondo` al 55 % del alto;
  // con el «Texto de alto contraste» de Android, `fondo` liso (DL-170). Más oscuro desde la vuelta a la 0.25 (AV2-T23):
  // el vidrio y las luces resaltan más. Era #04223D, #011325 y #000D1A.
  fondoArriba: '#021427',
  fondo: '#010A16',
  fondoAbajo: '#00050D',
  superficie: '#07223A',
  // Un escalón más claro que la superficie: el botón secundario, las fichas y lo elegido (tanda del 2026-10-03).
  superficieElevada: '#0A2B47',
  texto: '#FFFFFF',
  // El tenue gris azulado del website (F-143, aprobado por Dirección el 2026-10-15): la APK lo esperaba desde entonces
  // («conserva el celeste hasta su próxima versión») y lo toma con la receta de vidrio (AV2-T5).
  tenue: '#A3B1C2',
  // Marca e interacción: el cian es el acento; el azul, solo decoración
  acento: '#27D5F9',
  azul: '#1D98DE',
  // El botón principal (DL-170): un degradé de `botonFondo` arriba a `botonFondoFin` abajo, con un resplandor quieto
  // mientras está habilitado. Antes era casi blanco (#E8F5FE).
  botonFondo: '#27D5F9',
  botonFondoFin: '#16B4E8',
  botonTexto: '#011325',
  peligroFondo: '#FF9B8F',
  peligroTexto: '#011325',
  // Bordes: el decorativo separa; el de control delimita un campo y necesita 3:1. El decorativo era un azul brillante
  // (#0A72A1) en todas las tarjetas y competía con el cian; desde el 2026-10-03 es un azul apagado, y el cian queda
  // para lo que orienta: lo elegido, lo activo y los datos.
  borde: '#173F61',
  // Sobre el vidrio con los destellos, el borde de antes (#4F7FA3) bajaba a 2,49:1 (AV2-T6).
  bordeControl: '#6497BD',
  // Estados: siempre con texto además del color (B10-10 §1, §12)
  error: '#FF9B8F',
  errorFondo: '#3B1A25',
  exito: '#6EE7B7',
  exitoFondo: '#0B3A3A',
  // El velo detrás de un diálogo: no es texto ni borde de control
  velo: 'rgba(0, 0, 0, 0.6)',
  // La barra inferior (DL-117): una cápsula de vidrio ahumado, sin desenfoque, con el borde y la línea de luz de la
  // receta. Desde DL-170 deja ver un 12 % de lo que pasa detrás (antes, un 6 %). `scripts/contraste.test.cjs` mide las
  // etiquetas sobre la mezcla del vidrio con cualquier color del tema que pueda pasar detrás.
  barraVidrio: '#0A2B47E0',
  barraTexto: '#A3B1C2',
  barraElegido: '#27D5F9',
  // La sombra de lo que todavía no migró (la lámina de la toma y sus tarjetas): no es texto ni borde.
  sombra: '#000000',
  // ─── La receta de vidrio (DL-170, §3.1) ────────────────────────────────────────────────────
  // Los dos destellos del fondo: luz quieta, que no marca nada que se toque (GUIA I.6). Su tope está en el encabezado.
  destello: '#27D5F91F',
  destelloAzul: '#1D98DE24',
  // El grano (AV2-T23): la mota más clara y la más oscura de `assets/grano.png`, que se genera desde estos dos tokens
  // (`scripts/generar-grano.cjs`). La prueba de contraste los usa como el tope de cada mota.
  granoLuz: '#FFFFFF0A',
  granoSombra: '#00000026',
  // La tarjeta de nivel 1 y lo que va adentro (nivel 2). Sobre el fondo liso, `vidrio` da exactamente `superficie`.
  vidrio: '#0A2E4DA8',
  vidrioInterior: '#FFFFFF0F',
  // El borde de luz, de 1 dp: el filo del vidrio del compositor (LAMINA-DEL-COMPOSITOR §3.9).
  vidrioFilo: '#A6D8F847',
  // El filo de luz del borde de arriba (AV2-T24): el mismo borde, más claro arriba, como una luz que viene de arriba.
  vidrioFiloArriba: '#D2EEFF8C',
  // La línea de luz bajo el borde de arriba, por dentro.
  vidrioLuz: '#FFFFFF40',
  // El brillo de arriba de una tarjeta de nivel 1. Se apaga dentro del relleno: ningún texto queda encima (AV2-T14).
  vidrioBrillo: '#FFFFFF10',
  // La sombra de una tarjeta de nivel 1 y el resplandor del botón principal habilitado: no son texto ni borde.
  sombraVidrio: '#00000085',
  resplandorPrimario: '#27D5F94D',
  // La etiqueta de estado neutra (rellena, sin borde, con el texto en `tenue`) y el tinte de «la que sigue», con el borde
  // en `acento`. El tinte es del 8 %: con el 12 %, el tenue quedaba en 4,45:1 (AV2-T7).
  etiquetaFondo: '#FFFFFF14',
  destacadaFondo: '#27D5F914',
  // El fondo tenue de la cabecera con contenido detrás, y el desvanecido de abajo, que se apaga desde él (AV2-T26).
  cabeceraFondo: '#04192EEB',
  // La caja del ícono de una tarjeta o una sección: un tinte apenas azul; el ícono va en `azul` (AV2-T25).
  iconoFondo: '#1D98DE1F',
  // La lámina de la toma (DL-111): los colores del tema «Azul» del compositor (`.slide.blue`), con las transparencias
  // ya resueltas sobre su fondo para que la prueba de contraste las pueda medir.
  laminaFondo: '#0C2E63',
  laminaTarjeta: '#1F3F70',
  laminaBorde: '#334F7C',
  laminaNombre: '#E0E4EB',
  laminaValor: '#FFFFFF',
  laminaDetalle: '#CED5DF',
  // El contorno de la silueta. En Azul noche el cuerpo ya contrasta, unos 11:1 con el fondo, y el contorno va del tono
  // del cuerpo: casi no se ve. En Claro es lo que separa el cuerpo del fondo.
  laminaContorno: '#E9EEF5',
  // El filo de las tarjetas de la lámina (pulido del 2026-10-04): apenas más claro, en lugar de un borde. Su brillo no se
  // dibuja desde el 2026-10-06, y se retiró con su medición (DL-170).
  laminaFilo: '#FFFFFF24',
  // Los tres datos del día (DL-209, propuesta de datos diarios del 2026-12-02): pasos, sueño y peso, cada uno con el color
  // de su métrica en el website (`--metrica-1` a `--metrica-3` de tokens.css, en cada tema). El mismo dato, el mismo color
  // en la app y en la web; el acento queda para lo que se toca. Son marcas, siempre con su nombre y su valor escritos.
  metrica1: '#7CB8FF',
  metrica2: '#C9A7FF',
  metrica3: '#2BB3A3',
  // El fondo de la ilustración de un ejercicio, ajustada entera (precierre del 2026-10-06, §5): el blanco con el que el
  // servidor aplana la transparencia al guardar la imagen. Igual en los dos temas, para que la imagen no deje franjas.
  // No lleva texto encima.
  fondoDeIlustracion: '#FFFFFF',
  // La «G» del botón «Continuar con Google» (DL-138): los cuatro colores de la marca de Google, iguales en los dos temas,
  // porque las pautas de Google no dejan cambiarlos. Es un logotipo: no es texto ni borde de control.
  googleAzul: '#4285F4',
  googleVerde: '#34A853',
  googleAmarillo: '#FBBC05',
  googleRojo: '#EA4335',
};

export const CLARO: Paleta = {
  // El «gris azulado» de la maqueta sale de la sombra de las tarjetas, no de oscurecer el fondo: un fondo más oscuro que
  // `fondoAbajo` deja el tenue, el acento, el éxito y el error por debajo de 4,5:1 (WP-APP-VUELTA-2 §1.2). Desde la
  // vuelta a la 0.25 la base es casi blanca y los barridos celestes de las esquinas la tiñen (AV2-T25).
  fondoArriba: '#F9FBFE',
  fondo: '#F6F8FD',
  fondoAbajo: '#F4F7FC',
  superficie: '#FFFFFF',
  superficieElevada: '#F4F7FC',
  texto: '#0A1F44',
  // Sobre el degradé, el de antes (#62728A) bajaba a 4,43:1 (AV2-T5).
  tenue: '#5B6B82',
  // Un tono más oscuro que el del website (#1465F1) desde la vuelta a la 0.25: con los barridos celestes del fondo, el de
  // antes bajaba a 4,17:1 (AV2-T25). Lo mismo el borde de los campos (era #7B8EA8), el error (#BB4D1C) y el éxito
  // (#107F45).
  acento: '#125EE0',
  azul: '#1E6BF2',
  botonFondo: '#1E6BF2',
  botonFondoFin: '#1453C9',
  botonTexto: '#FFFFFF',
  peligroFondo: '#BB4D1C',
  peligroTexto: '#FFFFFF',
  borde: '#E3ECFF',
  bordeControl: '#70839D',
  error: '#B0471A',
  errorFondo: '#FFF4F0',
  exito: '#0E7840',
  exitoFondo: '#EEF8F2',
  velo: 'rgba(10, 31, 68, 0.45)',
  // La barra inferior: el blanco que deja ver un 12 % de lo que pasa detrás (antes, un 5 %). Las etiquetas van más
  // oscuras que `tenue` y que `acento`: sobre el vidrio, con un texto oscuro pasando detrás, esos dos no llegan a 4,5:1.
  barraVidrio: '#FFFFFFE0',
  barraTexto: '#4A5A70',
  barraElegido: '#1453C9',
  sombra: '#0A1F44',
  // La receta de vidrio en Claro: los destellos son dos barridos celestes en las esquinas (AV2-T25); el vidrio es blanco
  // translúcido y el nivel 2, blanco opaco; el borde de luz es blanco; sin línea ni brillo arriba, que sobre blanco no se
  // verían; sin grano; la sombra, levemente azulada y más profunda (AV2-T24).
  destello: '#D6E9FF8C',
  destelloAzul: '#DCEDFF80',
  granoLuz: '#FFFFFF00',
  granoSombra: '#00000000',
  vidrio: '#FFFFFFC7',
  vidrioInterior: '#FFFFFFFF',
  vidrioFilo: '#FFFFFFE6',
  vidrioFiloArriba: '#FFFFFFFF',
  vidrioLuz: '#FFFFFF00',
  vidrioBrillo: '#FFFFFF00',
  sombraVidrio: '#1A4C9F2E',
  resplandorPrimario: '#1E6BF240',
  etiquetaFondo: '#0A1F440F',
  // «La que sigue»: un celeste opaco. Con #E8F1FF, el acento quedaba en 4,44:1 (AV2-T7).
  destacadaFondo: '#EEF5FFFF',
  cabeceraFondo: '#F7F9FEEB',
  iconoFondo: '#E3F0FFFF',
  // La lámina de la toma (DL-111): los colores del tema «Claro» del compositor (`.slide.light`). El detalle va más
  // oscuro que su `.rowUnit`, que no llega a 4,5:1.
  laminaFondo: '#E4ECF8',
  laminaTarjeta: '#FFFFFF',
  laminaBorde: '#D6E2F3',
  laminaNombre: '#334155',
  laminaValor: '#1E6BF2',
  laminaDetalle: '#475569',
  // El contorno de la silueta (prueba de la 0.13.1): el cuerpo blanco contra este fondo medía de 1,01:1 a 1,19:1.
  // Con el contorno, la silueta se distingue con más de 3:1 (WCAG 1.4.11).
  laminaContorno: '#64748B',
  // Las tarjetas de la lámina en Claro: la tarjeta blanca se separa del fondo por la sombra y un filo apenas oscuro.
  laminaFilo: '#0A1F4414',
  metrica1: '#0B62A4',
  metrica2: '#7B3FB5',
  metrica3: '#00708A',
  fondoDeIlustracion: '#FFFFFF',
  googleAzul: '#4285F4',
  googleVerde: '#34A853',
  googleAmarillo: '#FBBC05',
  googleRojo: '#EA4335',
};

export type Paleta = { readonly [K in keyof typeof AZUL_NOCHE]: string };

export const TEMAS = ['azul-noche', 'claro'] as const;
export type Tema = (typeof TEMAS)[number];
export const TEMA_PREDETERMINADO: Tema = 'azul-noche';
export const PALETAS: Readonly<Record<Tema, Paleta>> = { 'azul-noche': AZUL_NOCHE, claro: CLARO };
/** Los íconos de la barra del sistema: claros sobre Azul noche, oscuros sobre Claro. */
export const BARRA_DEL_SISTEMA: Readonly<Record<Tema, 'light' | 'dark'>> = { 'azul-noche': 'light', claro: 'dark' };

export const esTema = (valor: unknown): valor is Tema => TEMAS.includes(valor as Tema);

// ─── El tema vigente ─────────────────────────────────────────────────────────────────────────────
// Uno para toda la app. Lo fija la raíz (App.tsx) al arrancar y cuando la persona lo cambia; la raíz se vuelve a
// dibujar entera, y cada componente toma los colores del tema nuevo al dibujarse.
let vigente: Tema = TEMA_PREDETERMINADO;
export const temaVigente = (): Tema => vigente;
export function fijarTema(tema: Tema): void {
  vigente = tema;
}

/** Los colores del tema vigente, leídos al momento de usarlos (dentro de un componente, al dibujarse). */
export const COLOR: Paleta = new Proxy({} as Paleta, {
  get: (_objeto, clave) => PALETAS[vigente][clave as keyof Paleta],
});

/**
 * Una hoja de estilos que sigue al tema: se arma con la paleta de cada tema la primera vez que se usa y queda
 * guardada. Se escribe igual que `StyleSheet.create`, con la paleta como parámetro.
 */
export function estilosPorTema<T extends StyleSheet.NamedStyles<T>>(fabrica: (color: Paleta) => T): T {
  const hojas = new Map<Tema, T>();
  const hoja = (): T => {
    let h = hojas.get(vigente);
    if (!h) {
      h = StyleSheet.create(fabrica(PALETAS[vigente]));
      hojas.set(vigente, h);
    }
    return h;
  };
  return new Proxy({} as T, { get: (_objeto, clave) => hoja()[clave as keyof T] });
}

/**
 * DL-237 · los colores del recap del informe (RD-05): las imágenes se comparten fuera de la app, así que no siguen el
 * tema elegido. Navy con resplandores cian, azul y un violeta suave, la señal en ámbar y el texto blanco.
 */
export const COLORES_DEL_RECAP = { navy: '#011325', cian: '#27D5F9', azul: '#1E6BF2', violeta: '#8B7CF6', ambar: '#FFC247', blanco: '#FFFFFF', vidrio: 'rgba(255,255,255,0.08)', vidrioBorde: 'rgba(255,255,255,0.18)', textoSuave: 'rgba(255,255,255,0.72)', linea: 'rgba(255,255,255,0.35)' } as const;

// ─── La versión nueva (Dirección, 2026-12-24) ───────────────────────────────────────────────────
/**
 * Los colores de la versión nueva de la app (`src/nuevo/`), en los mismos dos temas y con los mismos nombres de tema que
 * la de siempre: quien usa Claro lo sigue viendo Claro al cambiar de versión. Van aparte y no reemplazan a los de arriba.
 *
 * - **El color dice el área:** nutrición, verde agua; entrenamiento, azul; antropometría, violeta. Cada una con cuatro
 *   pasos del mismo tono, del más claro al más hondo (en Claro, al revés), y los macronutrientes con los suyos.
 * - **`accion` es de lo que se toca y de lo de hoy;** `senal` (ámbar), de lo que espera otra persona y de los avisos. Lo
 *   elegido va en `tinta` sobre `fondo` al revés, no en un color.
 * - **Sobre el velo ámbar de un aviso se escribe con `tinta`:** ahí el ámbar es del ícono y del borde. En Claro, el ámbar
 *   escrito sobre su propio velo no llega a 4,5:1; sobre la página y sobre una tarjeta, sí.
 * - **En Claro, un texto chico que se toca va en `enlace`,** no en `accion`, que sobre la página queda en 4,4:1.
 * - **Los números de los macronutrientes** se escriben con `macroTexto1` a `macroTexto3`: en Claro son un tono más hondo que
 *   la barra o el punto del mismo dato (`macro1` a `macro3`), que con letra chica no llegan a 4,5:1.
 * - **`bordeBoton` llega a 3:1** sobre el fondo y sobre una tarjeta: una acción siempre se ve como un botón.
 *
 * Los mide `scripts/contraste-nuevo.test.cjs`, con las mismas reglas que los de arriba: un color nuevo entra acá, en los dos
 * temas y en esa prueba, o no entra.
 */
export const NUEVO_AZUL_NOCHE = {
  // Superficies y texto
  fondo: '#000F1B',
  superficie: '#052238',
  superficieAlta: '#0A2C47',
  tinta: '#F4F8FC',
  tenue: '#A3B1C2',
  // Líneas: `suave` separa bloques; `linea` y `lineaFuerte`, tarjetas y lo elegido; las otras dos delimitan controles.
  suave: '#0F2F49',
  linea: '#173D5B',
  lineaFuerte: '#2F5A7E',
  bordeBoton: '#3B7099',
  bordeControl: '#5F83A1',
  /** El relleno de un botón que no es el principal: deja ver apenas la luz de atrás. */
  boton: '#0A2C47B8',
  // Lo que se toca y lo de hoy
  accion: '#27D5F9',
  accionActiva: '#8AE9FB',
  sobreAccion: '#011325',
  enlace: '#46E2F3',
  velo: '#27D5F91A',
  halo: '#27D5F942',
  // Lo que espera otra persona, y los avisos
  senal: '#FBBF24',
  senalBorde: '#FBBF249E',
  senalVelo: '#FBBF2424',
  sobreSenal: '#1A1200',
  // Estados: siempre con texto además del color
  error: '#FF9B8F',
  errorFondo: '#3B1A25',
  exito: '#6EE7B7',
  exitoFondo: '#0B3A3A',
  // Las áreas
  nutricion1: '#75F0DF',
  nutricion2: '#2BB3A3',
  nutricion3: '#008477',
  nutricion4: '#0A6157',
  movimiento1: '#D3E2FF',
  movimiento2: '#86B0FF',
  movimiento3: '#4A7DE6',
  movimiento4: '#3157AB',
  macro1: '#17A5A0',
  macro2: '#86CF4A',
  macro3: '#F0EE86',
  macroTexto1: '#17A5A0',
  macroTexto2: '#86CF4A',
  macroTexto3: '#F0EE86',
  entrenamiento1: '#B7D2FF',
  entrenamiento2: '#5593F7',
  entrenamiento3: '#356DCE',
  entrenamiento4: '#1650B0',
  antropometria1: '#E9DFFD',
  antropometria2: '#C9A7FF',
  antropometria3: '#9775C9',
  antropometria4: '#6B4999',
  // El aro del día: la línea y las rayas de las horas. Acompañan: la hora de cada cosa va escrita.
  aro: '#2F5A7E',
  aroRaya: '#42627C',
  aroRayaMayor: '#8FA9C0',
  // La luz detrás de lo que está en el centro, su sombra y el reflejo en el piso
  luz: '#27D5F933',
  luzMedia: '#356DCE1F',
  luzFin: '#356DCE00',
  sombra: '#00000080',
  reflejo: '#78C8F04D',
  reflejoMedio: '#356DCE1F',
  // El escenario de las fotos y las figuras de los ejercicios: un azul con la luz arriba, igual en toda la app
  escenarioLuz: '#5F8FB4',
  escenario: '#27587A',
  escenarioFin: '#133850',
  // La luz detrás de la foto de un ejercicio, que se mezcla con ella: el fondo blanco de la foto toma este color
  fotoLuz: '#E4F0F8',
  fotoMedia: '#A9C8DE',
  fotoFin: '#4C7FA3',
  // El velo detrás de una hoja que sube desde abajo
  cortina: '#000000A6',
};

export const NUEVO_CLARO: PaletaNueva = {
  fondo: '#F2F6FC',
  superficie: '#FFFFFF',
  superficieAlta: '#E4ECF8',
  tinta: '#0A1F44',
  tenue: '#566881',
  suave: '#D5E0EE',
  linea: '#DCE6F4',
  lineaFuerte: '#B3C2D6',
  bordeBoton: '#788FAB',
  bordeControl: '#6D819C',
  boton: '#FFFFFFDB',
  accion: '#1E6BF2',
  accionActiva: '#1453C9',
  sobreAccion: '#FFFFFF',
  enlace: '#135DDF',
  velo: '#1E6BF214',
  halo: '#1E6BF242',
  senal: '#B45309',
  senalBorde: '#B45309CC',
  senalVelo: '#B4530918',
  sobreSenal: '#FFFFFF',
  error: '#AD471A',
  errorFondo: '#FFF4F0',
  exito: '#0F7640',
  exitoFondo: '#EEF8F2',
  nutricion1: '#004E44',
  nutricion2: '#00796B',
  nutricion3: '#49A898',
  nutricion4: '#6FCBBB',
  movimiento1: '#0B2A5E',
  movimiento2: '#2C62B8',
  movimiento3: '#6D9AE6',
  movimiento4: '#AAC7F5',
  macro1: '#0E9296',
  macro2: '#35690F',
  macro3: '#9A8600',
  macroTexto1: '#0A777B',
  macroTexto2: '#35690F',
  macroTexto3: '#7A6A00',
  entrenamiento1: '#013168',
  entrenamiento2: '#184C8D',
  entrenamiento3: '#4D81C7',
  entrenamiento4: '#7DB3FD',
  antropometria1: '#5A1D8F',
  antropometria2: '#833EC4',
  antropometria3: '#B06EF7',
  antropometria4: '#C79CFB',
  aro: '#9DB2CC',
  aroRaya: '#9DB2CC',
  aroRayaMayor: '#4D6788',
  luz: '#FFFFFFFF',
  luzMedia: '#CBDBEEBF',
  luzFin: '#CBDBEE00',
  sombra: '#14325A42',
  reflejo: '#FFFFFF00',
  reflejoMedio: '#FFFFFF00',
  escenarioLuz: '#F3F7FB',
  escenario: '#CFDCE8',
  escenarioFin: '#B9CAD9',
  fotoLuz: '#FFFFFF',
  fotoMedia: '#EAF1F7',
  fotoFin: '#C6D6E4',
  cortina: '#0A1F4473',
};

export type PaletaNueva = { readonly [K in keyof typeof NUEVO_AZUL_NOCHE]: string };
export const PALETAS_NUEVAS: Readonly<Record<Tema, PaletaNueva>> = { 'azul-noche': NUEVO_AZUL_NOCHE, claro: NUEVO_CLARO };
