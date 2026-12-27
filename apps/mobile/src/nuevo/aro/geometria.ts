/**
 * La geometría del aro de BE, sin dibujo: arriba está el momento que se mira y el aro es el tiempo. En Inicio es un día de
 * 24 horas, con cada comida en su hora. Nunca es un porcentaje: dice cuándo, y lo que falta queda punteado.
 *
 * Los ángulos van en **vueltas**: 0 es arriba y 0,25 es la derecha. `giro` corre todo menos la marca de arriba: con
 * `giro = -hora / 24`, esa hora queda arriba.
 *
 * Es lógica pura, para probarla sin teléfono (`geometria.test.ts`); el dibujo está en `aro.tsx`.
 */

export const VUELTA = Math.PI * 2;

/** La parte de una vuelta, de 0 a 1, también con vueltas negativas. */
export const fraccion = (a: number): number => ((a % 1) + 1) % 1;

/** Qué tan lejos de arriba está un ángulo, en vueltas: de 0 (arriba) a 0,5 (abajo). */
export const lejosDeArriba = (a: number): number => {
  const u = fraccion(a);
  return Math.min(u, 1 - u);
};

export interface Punto {
  readonly x: number;
  readonly y: number;
}

/** El punto que está a `r` del centro en el ángulo `a`. */
export const punto = (cx: number, cy: number, r: number, a: number): Punto => ({ x: cx + r * Math.sin(a * VUELTA), y: cy - r * Math.cos(a * VUELTA) });

// ─── Lo que llega arriba se apaga, porque pasa al centro ────────────────────────────────────────

/** Hasta dónde algo está apagado del todo y desde dónde se ve entero, en radianes desde arriba. No depende del radio. */
const APAGADO_HASTA = 0.17;
const ENTERO_DESDE = 0.37;

/** Lo mismo, en vueltas: los cortes para animar el tamaño y la opacidad de lo que gira con el aro. */
export const CORTES_DE_ASOMA = { apagado: APAGADO_HASTA / VUELTA, entero: ENTERO_DESDE / VUELTA } as const;

/** Cuánto se ve algo que está en el aro, de 0 a 1: cerca de arriba se apaga. */
export const asoma = (a: number): number => Math.min(1, Math.max(0, (lejosDeArriba(a) * VUELTA - APAGADO_HASTA) / (ENTERO_DESDE - APAGADO_HASTA)));

/** Con cuánto tamaño se dibuja según cuánto asoma: achicándose hacia arriba, nunca de golpe. */
export const escalaSegunAsoma = (v: number): number => 0.6 + 0.4 * v;

/**
 * Los puntos para animar, con el giro como entrada, cuánto asoma algo que está en la vuelta `a`. El giro va de `desde` a
 * `hasta` vueltas (enteras): con más de una vuelta de arrastre, el plato sigue apagándose cada vez que pasa por arriba.
 */
export function tramosDeAsoma(a: number, desde: number, hasta: number, cortes: { readonly apagado: number; readonly entero: number } = CORTES_DE_ASOMA): { readonly giros: number[]; readonly valores: number[] } {
  const { apagado, entero } = cortes;
  const giros: number[] = [];
  const valores: number[] = [];
  // Algo en la vuelta `a` está arriba cuando giro + a es un entero k: giro = k - a.
  const primero = Math.ceil(desde + a - entero);
  const ultimo = Math.floor(hasta + a + entero);
  for (let k = primero; k <= ultimo; k++) {
    const arriba = k - a;
    for (const [d, v] of [[-entero, 1], [-apagado, 0], [apagado, 0], [entero, 1]] as const) {
      giros.push(arriba + d);
      valores.push(v);
    }
  }
  if (giros.length === 0) return { giros: [desde, hasta], valores: [1, 1] };
  return { giros, valores };
}

// ─── Dónde va el aro ────────────────────────────────────────────────────────────────────────────

export interface Cuadro {
  readonly cx: number;
  readonly cy: number;
  readonly R: number;
}

/** El alto mínimo de la escena de Inicio: con menos, el aro no se lee. */
export const ALTO_MINIMO_DE_LA_ESCENA = 252;

/**
 * El aro de Inicio dentro de su lugar: en el teléfono ocupa el ancho (el radio es el 36 %) y deja arriba el lugar de la
 * hora; en una pantalla ancha lo limita el alto.
 */
export function cuadroDeInicio(ancho: number, alto: number): Cuadro {
  if (ancho > 560) {
    const R = Math.min(alto * 0.375, (ancho - 164) / 2.34, 330);
    return { cx: ancho / 2, cy: alto * 0.515, R };
  }
  const R = Math.max(0, Math.min(ancho * 0.36, (alto - 80) / 2));
  return { cx: ancho / 2, cy: 36 + R + Math.max(0, (alto - 80 - R * 2) / 2), R };
}

// ─── Las rayas y la marca ───────────────────────────────────────────────────────────────────────

export interface Raya {
  readonly vuelta: number;
  readonly mayor: boolean;
}

/** Las rayas de un aro de `n` marcas, con una mayor cada `cada`. En el día: 24 horas y una mayor cada 6. */
export const rayas = (n = 24, cada = 6): Raya[] => Array.from({ length: n }, (_, i) => ({ vuelta: i / n, mayor: i % cada === 0 }));

/** Cuánto sobresale una raya de la línea, a cada lado. */
export const largoDeLaRaya = (R: number, mayor: boolean): number => R * 0.02 * (mayor ? 1.7 : 1);

/** El radio de la marca de arriba. */
export const radioDeLaMarca = (R: number): number => Math.max(8, R * 0.052);

/** La hora que queda arriba con ese giro, de 0 a 24, al minuto. */
export const horaDeArriba = (giro: number): number => {
  const h = Math.round(fraccion(-giro) * 24 * 60) / 60;
  return h >= 24 ? 0 : h;
};

/** El giro que deja arriba una hora. */
export const giroDeLaHora = (hora: number): number => -hora / 24;

// ─── Lo que va montado en el aro ────────────────────────────────────────────────────────────────

/** El diámetro de un plato montado en el aro. Nunca menos de 40: con su margen, se toca bien. */
export const diametroDelPlato = (R: number): number => Math.max(40, R * 0.342);

/** Lo mínimo que se separan dos cosas montadas, en vueltas: que no se pisen. */
export const separacionMinima = (R: number): number => (R <= 0 ? 0.066 : Math.max(0.066, (diametroDelPlato(R) + 9) / (VUELTA * R)));

export interface Montado<K extends string = string> {
  readonly clave: K;
  readonly vuelta: number;
}

/**
 * Si varias cosas pasaron casi a la misma hora, se corren lo justo para que se vean todas. La que está en el centro no se
 * mueve; las demás se acomodan hacia afuera de ella. La hora escrita sigue siendo la de verdad.
 */
export function separar<K extends string>(montados: readonly Montado<K>[], centro: K | null, lejos: number): Montado<K>[] {
  const orden = montados.map((m, i) => ({ m, i })).sort((x, y) => x.m.vuelta - y.m.vuelta || x.i - y.i);
  const vueltas = orden.map((o) => o.m.vuelta);
  const quieto = Math.max(0, orden.findIndex((o) => o.m.clave === centro));
  for (let i = quieto + 1; i < vueltas.length; i++) vueltas[i] = Math.max(vueltas[i], vueltas[i - 1] + lejos);
  for (let i = quieto - 1; i >= 0; i--) vueltas[i] = Math.min(vueltas[i], vueltas[i + 1] - lejos);
  const corridas = new Map(orden.map((o, i) => [o.i, vueltas[i]]));
  return montados.map((m, i) => ({ ...m, vuelta: corridas.get(i) ?? m.vuelta }));
}

/** Cuánto ocupa de la línea, a cada lado y en vueltas, un hueco redondo de ese radio centrado en ella. */
export const medioHueco = (radio: number, R: number): number => (R <= 0 || radio <= 0 ? 0 : (2 * Math.asin(Math.min(1, radio / (2 * R)))) / VUELTA);

export interface Hueco {
  readonly vuelta: number;
  /** El radio del hueco, en puntos: el del plato más su margen. */
  readonly radio: number;
}

export interface Arco {
  readonly desde: number;
  readonly hasta: number;
}

/**
 * La línea del aro, partida en los arcos que quedan entre los huecos de lo que va montado. Sin huecos, es la vuelta entera.
 * Los huecos que se tocan se unen. Un arco que quedaría más corto que `LARGO_MINIMO_DEL_ARCO` no se devuelve: entre dos
 * platos casi pegados se vería como una mancha y no como la línea.
 */
export const LARGO_MINIMO_DEL_ARCO = 16;

export function arcosEntre(huecos: readonly Hueco[], R: number): Arco[] {
  const tramos = huecos
    .map((h) => ({ a: fraccion(h.vuelta) - medioHueco(h.radio, R), b: fraccion(h.vuelta) + medioHueco(h.radio, R) }))
    .filter((t) => t.b > t.a)
    .sort((x, y) => x.a - y.a);
  if (tramos.length === 0) return [{ desde: 0, hasta: 1 }];
  const unidos: { a: number; b: number }[] = [];
  for (const t of tramos) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && t.a <= ultimo.b) ultimo.b = Math.max(ultimo.b, t.b);
    else unidos.push({ ...t });
  }
  // El último hueco puede dar la vuelta y tocar al primero.
  if (unidos.length > 1 && unidos[unidos.length - 1].b - 1 >= unidos[0].a) {
    const ultimo = unidos.pop() as { a: number; b: number };
    unidos[0].a = ultimo.a - 1;
    unidos[0].b = Math.max(unidos[0].b, ultimo.b - 1);
  }
  if (unidos.length === 1 && unidos[0].b - unidos[0].a >= 1) return [];
  return unidos
    .map((t, i) => {
      const sigue = unidos[(i + 1) % unidos.length];
      return { desde: t.b, hasta: i + 1 < unidos.length ? sigue.a : sigue.a + 1 };
    })
    .filter((arco) => (arco.hasta - arco.desde) * VUELTA * R >= LARGO_MINIMO_DEL_ARCO);
}

/** Si en esa vuelta hay línea: las rayas y el punto de ahora solo van sobre ella. */
export const enLaLinea = (vuelta: number, arcos: readonly Arco[]): boolean => arcos.some((a) => fraccion(vuelta - a.desde) <= a.hasta - a.desde);

/** El trazo de un arco de la línea, para un `Path`: en el sentido del reloj, de `desde` a `hasta`. */
export function trazoDelArco(cx: number, cy: number, R: number, arco: Arco): string {
  const largo = arco.hasta - arco.desde;
  const f = (n: number) => String(Math.round(n * 100) / 100);
  const a = punto(cx, cy, R, arco.desde);
  if (largo >= 1) {
    // Una vuelta entera no se puede dibujar con un solo arco: va en dos mitades.
    const m = punto(cx, cy, R, arco.desde + 0.5);
    return `M${f(a.x)} ${f(a.y)}A${f(R)} ${f(R)} 0 1 1 ${f(m.x)} ${f(m.y)}A${f(R)} ${f(R)} 0 1 1 ${f(a.x)} ${f(a.y)}`;
  }
  const b = punto(cx, cy, R, arco.hasta);
  return `M${f(a.x)} ${f(a.y)}A${f(R)} ${f(R)} 0 ${largo > 0.5 ? 1 : 0} 1 ${f(b.x)} ${f(b.y)}`;
}

// ─── Girar ──────────────────────────────────────────────────────────────────────────────────────

/** Adónde girar para llegar a `hasta` desde `desde` por el camino más corto: nunca más de media vuelta. */
export function giroMasCorto(desde: number, hasta: number): number {
  let d = hasta - desde;
  d -= Math.round(d);
  return desde + d;
}

/** La parada que queda más cerca de arriba con ese giro. Con dos igual de cerca, la primera. */
export function paradaMasCercana(paradas: readonly number[], giro: number): number {
  let mejor = 0;
  let distancia = Infinity;
  paradas.forEach((p, i) => {
    const d = lejosDeArriba(p + giro);
    if (d < distancia - 1e-9) {
      distancia = d;
      mejor = i;
    }
  });
  return mejor;
}

/** El ángulo, en vueltas, de un punto de la pantalla respecto del centro del aro. */
export const vueltaDelPunto = (x: number, y: number, cx: number, cy: number): number => Math.atan2(x - cx, -(y - cy)) / VUELTA;

/** Si un toque cae en la banda del aro: ni en el centro (donde está el plato grande) ni afuera. */
export function enLaBanda(x: number, y: number, c: Cuadro): boolean {
  const d = Math.hypot(x - c.cx, y - c.cy);
  return d >= c.R * 0.6 && d <= c.R * 1.3;
}

/** Cómo frena el giro: rápido al salir y suave al llegar. De 0 a 1. */
export const frenado = (x: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3.2);

// ─── La hora al lado de cada plato ──────────────────────────────────────────────────────────────

/** Con menos lugar que este al costado del aro, la hora va debajo del plato. */
const LUGAR_AL_COSTADO = 58;

export interface LugarDeLaHora {
  readonly dx: number;
  readonly dy: number;
  /** Si va debajo del plato (y entonces pisa la línea del aro en los costados). */
  readonly debajo: boolean;
}

/**
 * Dónde se escribe la hora de un plato, medido desde su centro: hacia afuera del aro si hay lugar al costado; si no,
 * debajo del plato; y si debajo se saldría de la escena, al costado.
 */
export function lugarDeLaHora({ vuelta, radio, cuadro, ancho, alto }: { vuelta: number; radio: number; cuadro: Cuadro; ancho: number; alto: number }): LugarDeLaHora {
  const s = Math.sin(vuelta * VUELTA);
  const k = Math.cos(vuelta * VUELTA);
  const debajo = ancho / 2 - cuadro.R - radio < LUGAR_AL_COSTADO;
  const yDelPlato = cuadro.cy - cuadro.R * k;
  const seSale = yDelPlato + (debajo ? radio + 21 : -k * (radio + 21) + 9) > alto - 2;
  if (seSale) return { dx: (s < 0 ? -1 : 1) * (radio + 28), dy: 0, debajo: false };
  if (debajo) return { dx: 0, dy: radio + 12, debajo: true };
  return { dx: s * (radio + 33), dy: -k * (radio + 21), debajo: false };
}

/** Medio ancho y medio alto de una hora escrita («13:09»), en puntos, con la letra a su tamaño. */
const MEDIA_HORA_DE_ANCHO = 23;
const MEDIA_HORA_DE_ALTO = 9;
/** Medio ancho de lo que se escribe al lado de un plato: una hora o, si es más largo, «en curso» o «sin hora». */
export const medioAnchoDeLaHora = (texto: string): number => Math.max(MEDIA_HORA_DE_ANCHO, texto.length * 4.3 + 1.5);
/** El aire que la línea del aro le deja a una hora. */
const AIRE_DE_LA_LINEA = 4;

/**
 * El hueco que la hora de un plato le pide a la línea del aro cuando la línea le pasa por atrás: así la hora se lee sobre
 * el fondo, sin una caja que la tape. `null` si la línea no la toca. `vuelta` es la del plato en la pantalla (0 arriba),
 * y la del hueco también. `letra` es cuánto agranda la persona la letra del teléfono.
 */
export function huecoDeLaHora({ vuelta, lugar, cuadro, letra = 1, medio = MEDIA_HORA_DE_ANCHO }: { vuelta: number; lugar: LugarDeLaHora; cuadro: Cuadro; letra?: number; medio?: number }): Hueco | null {
  if (cuadro.R <= 0) return null;
  const plato = punto(0, 0, cuadro.R, vuelta);
  const x = plato.x + lugar.dx;
  const y = plato.y + lugar.dy;
  const medioAncho = medio * letra + AIRE_DE_LA_LINEA;
  const medioAlto = MEDIA_HORA_DE_ALTO * letra + AIRE_DE_LA_LINEA;
  // Se recorre la línea de a medio punto alrededor de la hora, y se anota qué tramo le cae encima.
  const donde = Math.atan2(x, -y) / VUELTA;
  const paso = 0.5 / (VUELTA * cuadro.R);
  const pasos = Math.min(Math.floor(0.5 / paso), Math.ceil((medioAncho + medioAlto) * 2));
  let primero: number | null = null;
  let ultimo = 0;
  for (let i = -pasos; i <= pasos; i += 1) {
    const q = punto(0, 0, cuadro.R, donde + i * paso);
    if (Math.abs(q.x - x) > medioAncho || Math.abs(q.y - y) > medioAlto) continue;
    primero ??= i;
    ultimo = i;
  }
  if (primero === null) return null;
  const mitad = ((ultimo - primero) / 2 + 1) * paso;
  return { vuelta: fraccion(donde + ((primero + ultimo) / 2) * paso), radio: 2 * cuadro.R * Math.sin((mitad * VUELTA) / 2) };
}

/** Una caja de la escena: una hora escrita, una flecha. */
export interface Caja {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

export const sePisan = (a: Caja, b: Caja, aire = 0): boolean =>
  a.x < b.x + b.ancho + aire && b.x < a.x + a.ancho + aire && a.y < b.y + b.alto + aire && b.y < a.y + a.alto + aire;

/** Si una caja toca un redondel. */
export const pisaElRedondel = (c: Caja, x: number, y: number, radio: number): boolean =>
  Math.hypot(Math.max(c.x - x, 0, x - (c.x + c.ancho)), Math.max(c.y - y, 0, y - (c.y + c.alto))) < radio;

/** La caja que ocupa la hora de un plato que está en `(x, y)`. */
export const cajaDeLaHora = (x: number, y: number, lugar: LugarDeLaHora, letra = 1, medio = MEDIA_HORA_DE_ANCHO): Caja => ({
  x: x + lugar.dx - medio * letra,
  y: y + lugar.dy - MEDIA_HORA_DE_ALTO * letra,
  ancho: 2 * medio * letra,
  alto: 2 * MEDIA_HORA_DE_ALTO * letra,
});

export interface PlatoEnLaEscena<K extends string = string> {
  readonly clave: K;
  /** Dónde está en la pantalla, en vueltas (0 arriba). */
  readonly vuelta: number;
  readonly radio: number;
  readonly conHora: boolean;
  /** Medio ancho de lo escrito, con la letra a su tamaño (`medioAnchoDeLaHora`). Sin decirlo, el de una hora. */
  readonly medio?: number;
}

/** Cuánto puede asomar una hora por encima de la escena: ahí arriba está la semana. */
const ASOMA_POR_ARRIBA = 6;

/**
 * Dónde va la hora de cada plato sin pisar otro plato, otra hora, la marca de arriba ni las flechas. Cada una prueba
 * primero su lugar de siempre (`lugarDeLaHora`) y después los otros lados del plato. La que no encuentra lugar no se
 * escribe: esa hora está igual en la lista de abajo y en lo que lee el lector de pantalla.
 */
export function lugaresDeLasHoras<K extends string>({
  platos,
  cuadro,
  ancho,
  alto,
  estorbos = [],
  letra = 1,
}: {
  platos: readonly PlatoEnLaEscena<K>[];
  cuadro: Cuadro;
  ancho: number;
  alto: number;
  estorbos?: readonly Caja[];
  letra?: number;
}): Map<K, LugarDeLaHora> {
  const enLaEscena = platos.map((p) => ({ ...p, ...punto(cuadro.cx, cuadro.cy, cuadro.R, p.vuelta) }));
  const ocupado: Caja[] = [...estorbos];
  const lugares = new Map<K, LugarDeLaHora>();
  // Elige primero la de más cerca de arriba, que es la que acompaña a lo que se está mirando.
  const porCercania = enLaEscena.filter((p) => p.conHora).sort((a, b) => lejosDeArriba(a.vuelta) - lejosDeArriba(b.vuelta));
  const masAlto = MEDIA_HORA_DE_ALTO * (letra - 1);
  for (const p of porCercania) {
    const s = Math.sin(p.vuelta * VUELTA);
    const k = Math.cos(p.vuelta * VUELTA);
    const afuera = s < 0 ? -1 : 1;
    const medio = p.medio ?? MEDIA_HORA_DE_ANCHO;
    const masAncho = medio * letra - MEDIA_HORA_DE_ANCHO;
    const deSiempre = lugarDeLaHora({ vuelta: p.vuelta, radio: p.radio, cuadro, ancho, alto });
    const candidatos: LugarDeLaHora[] = [
      { ...deSiempre, dx: deSiempre.dx + Math.sign(Math.round(deSiempre.dx)) * masAncho, dy: deSiempre.dy + Math.sign(Math.round(deSiempre.dy)) * masAlto },
      { dx: s * (p.radio + 33 + masAncho), dy: -k * (p.radio + 21 + masAlto), debajo: false },
      { dx: 0, dy: p.radio + 12 + masAlto, debajo: true },
      { dx: afuera * (p.radio + 28 + masAncho), dy: 0, debajo: false },
      { dx: -afuera * (p.radio + 28 + masAncho), dy: 0, debajo: false },
      { dx: 0, dy: -(p.radio + 12 + masAlto), debajo: false },
    ];
    const libre = candidatos.find((lugar) => {
      const caja = cajaDeLaHora(p.x, p.y, lugar, letra, medio);
      if (caja.x < 2 || caja.x + caja.ancho > ancho - 2 || caja.y < -ASOMA_POR_ARRIBA || caja.y + caja.alto > alto - 1) return false;
      if (ocupado.some((o) => sePisan(caja, o, 3))) return false;
      return !enLaEscena.some((o) => o.clave !== p.clave && pisaElRedondel(caja, o.x, o.y, o.radio + 2));
    });
    if (!libre) continue;
    lugares.set(p.clave, libre);
    ocupado.push(cajaDeLaHora(p.x, p.y, libre, letra, medio));
  }
  return lugares;
}
