/**
 * El logo de BE en cristal, en tres dimensiones: la esfera con su malla y las letras talladas adentro. Es la escena que pasó
 * Elián («Reveal 3D Cristal Original»), llevada a la entrada: fondo transparente, bordes suavizados y sin controles.
 *
 * - Se dibuja con WebGL2, sin librerías. Si el navegador no lo tiene, `encenderElCristal` devuelve `null` y queda la imagen.
 * - No gasta cuando no se ve: para con la pestaña oculta, fuera de la pantalla y mientras se escribe (`pausar`).
 * - Si la compu no llega, lo dibuja más chico: lo de alrededor tiene que moverse suave.
 * - Con «reducir movimiento» dibuja la escena terminada y quieta.
 */

/** Las letras, en seis piezas que se entrelazan: x e y entre −1 y 1. */
const PIEZAS: readonly (readonly (readonly [number, number])[])[] = [
  [[-0.92, 0.94], [-0.05, 0.35], [-0.05, 0.15], [-0.74, -0.32], [-0.74, -0.12], [-0.23, 0.23], [-0.75, 0.58], [-0.75, 0.34], [-0.92, 0.46]],
  [[-0.92, 0.37], [-0.43, 0.04], [-0.56, -0.05], [-0.92, 0.19]],
  [[-0.92, 0.1], [-0.75, -0.02], [-0.75, -0.58], [-0.23, -0.23], [-0.4, -0.11], [-0.27, -0.02], [-0.05, -0.17], [-0.05, -0.37], [-0.92, -0.96]],
  [[0.92, 0.94], [0.05, 0.35], [0.05, 0.15], [0.27, 0], [0.4, 0.09], [0.23, 0.21], [0.92, 0.68]],
  [[0.92, 0.43], [0.05, -0.16], [0.05, -0.36], [0.92, -0.95], [0.92, -0.73], [0.23, -0.26], [0.92, 0.21]],
  [[0.64, -0.13], [0.51, -0.22], [0.92, -0.5], [0.92, -0.3]],
];
const TAMANO = 0.68;
const FONDO = 0.1;
const BISEL = 0.022;

/** Qué parte de la mitad del lienzo ocupa el radio de la esfera: el resto es para el resplandor. */
export const RADIO_DE_LA_ESFERA = 2 / 3;
const TAN = Math.tan((20 * Math.PI) / 180);
const DISTANCIA = Math.sqrt(1 + 1 / (RADIO_DE_LA_ESFERA * TAN) ** 2);
/** Desde este segundo la escena ya está armada. */
const ARMADA = 3.6;

type P2 = [number, number];
type P3 = [number, number, number];
const acotar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const suave = (a: number, b: number, v: number) => {
  const t = acotar((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const cruz = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** El contorno, en sentido antihorario. */
function contorno(pieza: (typeof PIEZAS)[number]): P2[] {
  const p = pieza.map(([x, y]): P2 => [x * TAMANO, y * TAMANO]);
  const area = p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * a[1], 0);
  return area < 0 ? p.reverse() : p;
}

/** El mismo contorno, corrido hacia adentro. */
function haciaAdentro(p: P2[], cuanto: number): P2[] {
  return p.map((c, i) => {
    const [a, b] = [p[(i - 1 + p.length) % p.length]!, p[(i + 1) % p.length]!];
    const l1 = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const l2 = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const [n1x, n1y] = [-(c[1] - a[1]) / l1, (c[0] - a[0]) / l1];
    const [mx, my] = [n1x - (b[1] - c[1]) / l2, n1y + (b[0] - c[0]) / l2];
    const lm = Math.hypot(mx, my) || 1;
    const k = acotar(cuanto / Math.max((mx * n1x + my * n1y) / lm, 0.45), cuanto, cuanto * 1.75) / lm;
    return [c[0] + mx * k, c[1] + my * k];
  });
}

/** La cara en triángulos, cortando orejas. */
function triangulos(p: P2[]): P2[] {
  const quedan = [...p];
  const salen: P2[] = [];
  while (quedan.length > 3) {
    const i = quedan.findIndex((b, j) => {
      const [a, c] = [quedan[(j - 1 + quedan.length) % quedan.length]!, quedan[(j + 1) % quedan.length]!];
      if (cruz(a, b, c) <= 1e-7) return false;
      return !quedan.some((q) => q !== a && q !== b && q !== c && cruz(a, b, q) >= -1e-6 && cruz(b, c, q) >= -1e-6 && cruz(c, a, q) >= -1e-6);
    });
    if (i < 0) break;
    salen.push(quedan[(i - 1 + quedan.length) % quedan.length]!, quedan[i]!, quedan[(i + 1) % quedan.length]!);
    quedan.splice(i, 1);
  }
  return [...salen, ...quedan];
}

/** Las letras con volumen (posición, normal, pieza y cara) y el trazo de luz que las recorre al armarse. */
function letras(): { readonly cuerpo: Float32Array; readonly trazo: Float32Array } {
  const cuerpo: number[] = [];
  const trazo: number[] = [];
  PIEZAS.forEach((pieza, n) => {
    const afuera = contorno(pieza);
    const adentro = haciaAdentro(afuera, 0.018);
    const cara = triangulos(adentro);
    const triangulo = (a: P3, b: P3, c: P3, tipo: number) => {
      const [u, v] = [b.map((q, i) => q - a[i]!) as P3, c.map((q, i) => q - a[i]!) as P3];
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...m) || 1;
      for (const q of [a, b, c]) cuerpo.push(...q, m[0]! / l, m[1]! / l, m[2]! / l, n, tipo);
    };
    for (let i = 0; i < cara.length; i += 3) {
      const [a, b, c] = [cara[i]!, cara[i + 1]!, cara[i + 2]!];
      triangulo([...a, FONDO], [...b, FONDO], [...c, FONDO], 0);
      triangulo([...a, -FONDO], [...c, -FONDO], [...b, -FONDO], 0);
    }
    const z = FONDO - BISEL;
    const largos = afuera.map((a, i) => Math.hypot(afuera[(i + 1) % afuera.length]![0] - a[0], afuera[(i + 1) % afuera.length]![1] - a[1]));
    const total = largos.reduce((s, l) => s + l, 0);
    let va = 0;
    afuera.forEach((a, i) => {
      const j = (i + 1) % afuera.length;
      const [b, c, d] = [afuera[j]!, adentro[i]!, adentro[j]!];
      const franja = (p: P3, q: P3, r: P3, s: P3, tipo: number) => (triangulo(p, q, r, tipo), triangulo(p, r, s, tipo));
      franja([...a, z], [...b, z], [...d, FONDO], [...c, FONDO], 1);
      franja([...a, -z], [...b, -z], [...b, z], [...a, z], 2);
      franja([...c, -FONDO], [...d, -FONDO], [...b, -z], [...a, -z], 1);
      const [p0, p1] = [va / total, (va + largos[i]!) / total];
      va += largos[i]!;
      const [nx, ny] = [(-(b[1] - a[1]) / largos[i]!) * 0.0065, ((b[0] - a[0]) / largos[i]!) * 0.0065];
      const punto = (q: P2, lado: number, avance: number) => trazo.push(q[0] + nx * lado, q[1] + ny * lado, FONDO + 0.004, avance, n);
      punto(a, -1, p0);
      punto(a, 1, p0);
      punto(b, 1, p1);
      punto(a, -1, p0);
      punto(b, 1, p1);
      punto(b, -1, p1);
    });
  });
  return { cuerpo: new Float32Array(cuerpo), trazo: new Float32Array(trazo) };
}

function esfera(): { readonly puntos: Float32Array; readonly orden: Uint16Array } {
  const [vueltas, pisos] = [96, 64];
  const puntos: number[] = [];
  const orden: number[] = [];
  for (let i = 0; i <= pisos; i += 1) {
    for (let j = 0; j <= vueltas; j += 1) {
      const [a, b] = [(i * Math.PI) / pisos, (j * 2 * Math.PI) / vueltas];
      puntos.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      const k = i * (vueltas + 1) + j;
      if (i < pisos && j < vueltas) orden.push(k, k + vueltas + 1, k + 1, k + vueltas + 1, k + vueltas + 2, k + 1);
    }
  }
  return { puntos: new Float32Array(puntos), orden: new Uint16Array(orden) };
}

const CABEZA = '#version 300 es\nprecision highp float;\n';
const TODO = `${CABEZA}out vec2 uv;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); uv = p * .5 + .5; }`;
const RADIO = (RADIO_DE_LA_ESFERA / 2).toFixed(5);

const AURA = `${CABEZA}in vec2 uv; uniform float hora, cuanto, chispa, haz; out vec4 sale;
void main(){
  vec2 q = uv - .5; float d = length(q), r = d / ${RADIO};
  float aura = exp(-max(r - .97, 0.) * 8.5) * smoothstep(1.5, .98, r) * .34 * (.95 + .05 * sin(hora * 1.4)) * cuanto;
  vec3 c = vec3(.02, .78, 1.) * aura;
  c += (vec3(.32, .9, 1.) * exp(-abs(q.y) * 26.) * .42 + vec3(.94, .99, 1.) * exp(-abs(q.y) * 95.)) * exp(-abs(q.x) * 4.) * haz;
  c += vec3(.7, .96, 1.) * (exp(-d * 10.) * .72 + exp(-d * 26.) * .58) * chispa;
  sale = vec4(c, 1.);
}`;

const ESFERA = `${CABEZA}layout(location=0) in vec3 p; uniform mat4 vista, lente; uniform float radio; out vec3 ojo, normal, propio;
void main(){ vec4 v = vista * vec4(p * radio, 1.); ojo = v.xyz; normal = mat3(vista) * p; propio = p; gl_Position = lente * v; }`;

/* Las líneas que envuelven a la esfera, y el barrido que las prende al armarse. */
const MALLA = `${CABEZA}in vec3 ojo, normal, propio; uniform float hora, barrido, luz, frente; out vec4 sale;
void main(){
  float alto = abs(propio.y); if (alto > barrido) discard;
  float cara = clamp(abs(dot(normalize(normal), normalize(-ojo))), 0., 1.);
  vec3 l = normalize(propio); float ct = cos(.20944), st = sin(.20944);
  vec3 t = vec3(l.x, l.y * ct - l.z * st, l.y * st + l.z * ct);
  float cr = cos(hora * .09), sr = sin(hora * .09);
  vec3 g = vec3(t.x * cr - t.z * sr, t.y, t.x * sr + t.z * cr);
  float a = (atan(g.z, g.x) / 6.2831853 + .5) * 12., b = acos(clamp(g.y, -1., 1.)) / 3.14159265;
  vec2 paso = vec2(min(fwidth(a), .2), fwidth(b * 8.));
  float da = abs(fract(a - .5) - .5) / max(paso.x, .0012), db = abs(fract(b * 8. - .5) - .5) / max(paso.y, .0012);
  float la = (1. - smoothstep(.45, 1.4, da)) * smoothstep(.05, .16, sin(b * 3.14159265)), lb = 1. - smoothstep(.45, 1.4, db);
  float linea = max(la, lb), nudo = la * lb, aro = luz > .001 ? exp(-abs(barrido - alto) * 32.) * luz : 0.;
  if (linea < .01 && aro < .01) discard;
  float fuerza = mix(.28, 1., pow(1. - cara, 1.5)) * (frente < .5 ? .38 : .72) * .52;
  float total = clamp((linea + nudo * .9) * fuerza + aro * .95, 0., 1.);
  sale = vec4(mix(vec3(.18, .86, 1.), vec3(.84, .99, 1.), clamp(nudo * .85 + aro, 0., 1.)), total);
}`;

/* El cristal: atrás, el azul profundo con vetas de luz; adelante, el borde encendido y los brillos. */
const CRISTAL = `${CABEZA}in vec3 ojo, normal, propio; uniform float hora, cuanto, frente; out vec4 sale;
float vetas(vec3 p, float t){
  vec3 q = p * 4.5, s = p * 7.4 + vec3(1.5, -2.1, .8);
  float w = sin(q.x * 1.3 + t * .85 + cos(q.y * 1.6 - t * .62)) + cos(q.y * 1.4 - t * .74 + sin(q.z * 1.7 + t * .58)) + sin(q.z * 1.2 + q.x * 1.1 + t * .66);
  float u = sin(s.x - t * .92 + sin(s.z * 1.3 + t * .68)) + cos(s.y + t * .78 + cos(s.x * 1.2 - t * .54));
  return clamp(pow(clamp(1. - abs(w) / 3., 0., 1.), 4.2) * .68 + pow(clamp(1. - abs(u) * .5, 0., 1.), 5.) * .42, 0., 1.);
}
void main(){
  vec3 n = normalize(normal), v = normalize(-ojo), luz = normalize(vec3(.62, .56, .55)); float cara = clamp(abs(dot(n, v)), 0., 1.);
  if (frente < .5) {
    vec3 c = mix(vec3(.012, .13, .25), vec3(.035, .38, .58), smoothstep(1., .55, cara));
    c = mix(c, vec3(.18, .78, .94), smoothstep(.55, .18, cara)); c = mix(c, vec3(.55, .96, 1.), smoothstep(.18, 0., cara));
    c *= mix(.84, 1.12, dot(n, luz) * .5 + .5);
    c += vec3(.06, .74, .94) * vetas(normalize(propio), hora) * smoothstep(.06, .36, cara) * mix(.42, 1., smoothstep(.95, .35, cara)) * .16;
    sale = vec4(c, mix(.84, .97, pow(1. - cara, 2.2)) * cuanto);
  } else {
    float borde = pow(1. - cara, 2.9) * .85, h = max(dot(n, normalize(luz + v)), 0.), arriba = max(dot(n, normalize(normalize(vec3(.05, .92, .38)) + v)), 0.);
    float brillo = min(pow(h, 24.) * .26 + pow(h, 120.) * .3 + pow(arriba, 34.) * .14, .48);
    float a = clamp((.02 + borde + brillo) * cuanto, 0., .94);
    vec3 c = mix(vec3(.32, .9, 1.), vec3(.55, .97, 1.), pow(1. - cara, 6.5)) * borde + vec3(.9, .99, 1.) * brillo;
    sale = vec4(clamp(c / max(a, .04), 0., 1.), a);
  }
}`;

const LETRAS = `${CABEZA}layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float pieza; layout(location=3) in float tipo;
uniform mat4 vista, lente; uniform float cuanto; out vec3 ojo, normal; out float alto, cara, sube;
void main(){
  sube = 1. - pow(1. - clamp((cuanto - pieza * .045) / .76, 0., 1.), 3.);
  vec4 v = vista * vec4(p.xy, p.z * mix(.08, 1., sube), 1.); ojo = v.xyz; normal = mat3(vista) * n; alto = p.y; cara = tipo; gl_Position = lente * v;
}`;
const TALLA = `${CABEZA}in vec3 ojo, normal; in float alto, cara, sube; uniform float hora; out vec4 sale;
void main(){
  if (sube <= .01) discard;
  vec3 n = normalize(normal), v = normalize(-ojo), l = normalize(vec3(.55 + sin(hora * .55) * .18, .65, .75));
  float d = max(dot(n, l), 0.), r = max(dot(n, normalize(vec3(-.62, -.45, .55))), 0.), b = pow(max(dot(n, normalize(l + v)), 0.), 42.);
  vec3 c = cara < .5 ? vec3(.86, .995, 1.) * mix(.9, 1., clamp(alto * .5 + .5, 0., 1.) * .5 + d * .5)
    : cara < 1.5 ? vec3(.45, .94, 1.) * (.62 + .42 * d + .18 * r) + vec3(.9, 1., 1.) * b * .55
    : vec3(.08, .52, .78) * (.4 + .65 * d + .25 * r) + vec3(.45, .92, 1.) * (b * .4 + pow(1. - clamp(abs(dot(n, v)), 0., 1.), 2.2) * .35);
  sale = vec4(clamp(c, 0., 1.), sube);
}`;
const TRAZO = `${CABEZA}layout(location=0) in vec3 p; layout(location=1) in float avance; layout(location=2) in float pieza; uniform mat4 vista, lente; out float a, n;
void main(){ a = avance; n = pieza; gl_Position = lente * vista * vec4(p, 1.); }`;
const LUZ_DEL_TRAZO = `${CABEZA}in float a, n; uniform float va, cuanto; out vec4 sale;
void main(){
  float punta = clamp((va - n * .04) / .8, 0., 1.); if (punta <= 0. || a > punta) discard;
  float cerca = exp(-abs(punta - a) * 30.);
  sale = vec4(mix(vec3(.18, .92, 1.), vec3(1.), .38 + cerca * .62) * (.75 + cerca * .85) * cuanto, cuanto);
}`;

/* El resplandor: lo más claro de la escena, borroneado en dos tamaños. */
const CLAROS = `${CABEZA}in vec2 uv; uniform sampler2D foto; out vec4 sale;
void main(){ vec3 c = texture(foto, uv).rgb; sale = vec4(c * smoothstep(.76, .98, max(c.r, max(c.g, c.b))), 1.); }`;
const BORRONEAR = `${CABEZA}in vec2 uv; uniform sampler2D foto; uniform vec2 paso; out vec4 sale;
void main(){
  float w[5] = float[](.227027, .1945946, .1216216, .054054, .016216); vec3 c = texture(foto, uv).rgb * w[0];
  for (int i = 1; i < 5; i++) c += (texture(foto, uv + paso * float(i)).rgb + texture(foto, uv - paso * float(i)).rgb) * w[i];
  sale = vec4(c, 1.);
}`;
/* Adentro de la esfera la imagen tapa lo que hay atrás; afuera es solo luz, y deja ver el fondo de la página. */
const FINAL = `${CABEZA}in vec2 uv; uniform sampler2D foto, cerca, lejos; uniform float cuanto; out vec4 sale;
void main(){
  vec3 c = texture(foto, uv).rgb + texture(cerca, uv).rgb * vec3(.35, .92, 1.) * .44 + texture(lejos, uv).rgb * vec3(.1, .65, .95) * .26;
  float r = length(uv - .5) / ${RADIO}, ancho = fwidth(r);
  c /= 1. + .18 * max(c.r, max(c.g, c.b));
  c *= smoothstep(1.49, 1.25, r);
  float tapa = (1. - smoothstep(1. - ancho, 1. + ancho, r)) * cuanto;
  sale = vec4(c, clamp(max(tapa, max(c.r, max(c.g, c.b))), 0., 1.));
}`;

export type Cristal = {
  /** Hacia dónde mira, entre −1 y 1. Sin nada, se mece solo. */
  readonly mirar: (hacia: readonly [x: number, y: number] | null) => void;
  readonly pausar: (si: boolean) => void;
  readonly apagar: () => void;
};

export type OpcionesDelCristal = {
  /** Se arma a la vista, o arranca armado. */
  readonly seArma: boolean;
  readonly quieto: boolean;
  /** El giro en cada cuadro, en radianes, para que lo de alrededor acompañe. */
  readonly alGirar: (deLado: number, deFrente: number) => void;
  readonly alPrimerCuadro: () => void;
  /** Se perdió la placa: hay que volver a la imagen. */
  readonly alPerderse: () => void;
};

export function encenderElCristal(lienzo: HTMLCanvasElement, opciones: OpcionesDelCristal): Cristal | null {
  const contexto = lienzo.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!contexto) return null;
  const gl = contexto;

  type Programa = { readonly p: WebGLProgram; readonly en: (nombre: string) => WebGLUniformLocation | null };
  function programa(vertices: string, puntos: string): Programa | null {
    const p = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, puntos]] as const) {
      const s = gl.createShader(tipo);
      if (!s) return null;
      gl.shaderSource(s, texto);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const lugares = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      en: (nombre) => {
        if (!lugares.has(nombre)) lugares.set(nombre, gl.getUniformLocation(p, nombre));
        return lugares.get(nombre) ?? null;
      },
    };
  }
  const [aura, malla, cristal, talla, trazo, claros, borronear, final] = [
    programa(TODO, AURA), programa(ESFERA, MALLA), programa(ESFERA, CRISTAL), programa(LETRAS, TALLA),
    programa(TRAZO, LUZ_DEL_TRAZO), programa(TODO, CLAROS), programa(TODO, BORRONEAR), programa(TODO, FINAL),
  ];
  if (!aura || !malla || !cristal || !talla || !trazo || !claros || !borronear || !final) return null;

  function forma(datos: Float32Array, partes: readonly number[]) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
    const largo = partes.reduce((s, n) => s + n, 0) * 4;
    let va = 0;
    partes.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, largo, va);
      va += n * 4;
    });
    return v;
  }
  const { cuerpo, trazo: contornos } = letras();
  const bola = esfera();
  const nada = gl.createVertexArray();
  const lasLetras = forma(cuerpo, [3, 3, 1, 1]);
  const elTrazo = forma(contornos, [3, 1, 1]);
  const laEsfera = forma(bola.puntos, [3]);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bola.orden, gl.STATIC_DRAW);

  type Hoja = { readonly marco: WebGLFramebuffer; readonly foto: WebGLTexture; readonly lado: number };
  function hoja(lado: number): Hoja {
    const [marco, foto] = [gl.createFramebuffer(), gl.createTexture()];
    gl.bindTexture(gl.TEXTURE_2D, foto);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, lado, lado);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, marco);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, foto, 0);
    return { marco, foto, lado };
  }
  let lado = 0;
  let hojas: { escena: Hoja; medias: [Hoja, Hoja]; cuartos: [Hoja, Hoja] } | null = null;
  const lisa = gl.createFramebuffer();
  const [colorLiso, hondura] = [gl.createRenderbuffer(), gl.createRenderbuffer()];
  let achica = 1;
  function medir() {
    const nuevo = Math.min(1400, Math.round(lienzo.clientWidth * Math.min(window.devicePixelRatio || 1, 2) * achica));
    if (nuevo < 8 || nuevo === lado) return;
    lado = nuevo;
    lienzo.width = nuevo;
    lienzo.height = nuevo;
    if (hojas)
      for (const h of [hojas.escena, ...hojas.medias, ...hojas.cuartos]) {
        gl.deleteFramebuffer(h.marco);
        gl.deleteTexture(h.foto);
      }
    hojas = { escena: hoja(nuevo), medias: [hoja(nuevo >> 1), hoja(nuevo >> 1)], cuartos: [hoja(nuevo >> 2), hoja(nuevo >> 2)] };
    const muestras = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lisa);
    for (const [buffer, formato, lugar] of [[colorLiso, gl.RGBA8, gl.COLOR_ATTACHMENT0], [hondura, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, muestras, formato, nuevo, nuevo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, lugar, gl.RENDERBUFFER, buffer);
    }
  }

  const [cerca, lejos] = [0.1, 20];
  const lente = new Float32Array([1 / TAN, 0, 0, 0, 0, 1 / TAN, 0, 0, 0, 0, (lejos + cerca) / (cerca - lejos), -1, 0, 0, (2 * lejos * cerca) / (cerca - lejos), 0]);
  /** La cámara da vueltas alrededor del centro y siempre lo mira. */
  function vistaDesde(deLado: number, deFrente: number) {
    const [cl, sl, cf, sf] = [Math.cos(deLado), Math.sin(deLado), Math.cos(deFrente), Math.sin(deFrente)];
    return new Float32Array([cl, -sf * sl, cf * sl, 0, 0, cf, sf, 0, -sl, -sf * cl, cf * cl, 0, 0, 0, -DISTANCIA, 1]);
  }

  function dibujar(t: number, hora: number, deLado: number, deFrente: number) {
    if (!hojas || !aura || !malla || !cristal || !talla || !trazo || !claros || !borronear || !final) return;
    const vista = vistaDesde(deLado, deFrente);
    const usar = (q: Programa, valores: Readonly<Record<string, number>>) => {
      gl.useProgram(q.p);
      gl.uniformMatrix4fv(q.en('vista'), false, vista);
      gl.uniformMatrix4fv(q.en('lente'), false, lente);
      for (const [nombre, v] of Object.entries(valores)) gl.uniform1f(q.en(nombre), v);
    };
    const cuanto = suave(0.75, 1.85, t);
    const encendido = 1 - suave(1.1, 2.05, t);

    gl.bindFramebuffer(gl.FRAMEBUFFER, lisa);
    gl.viewport(0, 0, lado, lado);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(nada);
    usar(aura, { hora, cuanto: suave(0.95, 1.85, t), haz: suave(0, 0.42, t) * encendido, chispa: suave(0.05, 0.45, t) * encendido });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    const lineas = (frente: number) => {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(frente ? gl.BACK : gl.FRONT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindVertexArray(laEsfera);
      usar(malla, { hora, frente, radio: 1.02, barrido: suave(0.35, 1.75, t), luz: suave(0.32, 0.48, t) * (1 - suave(1.65, 2.1, t)) });
      gl.drawElements(gl.TRIANGLES, bola.orden.length, gl.UNSIGNED_SHORT, 0);
    };
    const vidrio = (frente: number) => {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(frente ? gl.BACK : gl.FRONT);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(laEsfera);
      usar(cristal, { hora, frente, radio: 1, cuanto });
      gl.drawElements(gl.TRIANGLES, bola.orden.length, gl.UNSIGNED_SHORT, 0);
    };
    lineas(0);
    vidrio(0);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.cullFace(gl.BACK);
    gl.bindVertexArray(lasLetras);
    usar(talla, { hora, cuanto: acotar((t - 1.6) / 0.75, 0, 1) });
    gl.drawArrays(gl.TRIANGLES, 0, cuerpo.length / 8);

    const luz = suave(1.32, 1.48, t) * (1 - suave(2.1, 2.4, t));
    if (luz > 0.002) {
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindVertexArray(elTrazo);
      usar(trazo, { va: acotar((t - 1.35) / 0.85, 0, 1), cuanto: luz });
      gl.drawArrays(gl.TRIANGLES, 0, contornos.length / 5);
    }
    vidrio(1);
    lineas(1);

    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(nada);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, lisa);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hojas.escena.marco);
    gl.blitFramebuffer(0, 0, lado, lado, 0, 0, lado, lado, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    const pasar = (q: Programa, desde: Hoja, hacia: Hoja, paso?: readonly [number, number]) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, hacia.marco);
      gl.viewport(0, 0, hacia.lado, hacia.lado);
      gl.useProgram(q.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, desde.foto);
      gl.uniform1i(q.en('foto'), 0);
      if (paso) gl.uniform2f(q.en('paso'), ...paso);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const [m1, m2] = hojas.medias;
    const [c1, c2] = hojas.cuartos;
    pasar(claros, hojas.escena, m2);
    pasar(borronear, m2, m1, [1.35 / m1.lado, 0]);
    pasar(borronear, m1, m2, [0, 1.35 / m2.lado]);
    pasar(borronear, m2, c1, [1.85 / c1.lado, 0]);
    pasar(borronear, c1, c2, [0, 1.85 / c2.lado]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, lado, lado);
    gl.useProgram(final.p);
    [hojas.escena, m2, c2].forEach((h, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, h.foto);
    });
    gl.uniform1i(final.en('foto'), 0);
    gl.uniform1i(final.en('cerca'), 1);
    gl.uniform1i(final.en('lejos'), 2);
    gl.uniform1f(final.en('cuanto'), cuanto);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let [t, hora, antes, pedido] = [opciones.seArma && !opciones.quieto ? 0 : ARMADA, 0, 0, 0];
  let [deLado, deFrente] = [0, 0];
  let destino: readonly [number, number] | null = null;
  let [enPausa, aLaVista, primero, vivo] = [false, true, true, true];

  /** Cada tanto mira cuánto tarda un cuadro. Si achicar no lo mejora, el problema es otro: vuelve al tamaño de siempre y no insiste. */
  let [cuadros, tardaron, antesTardaba, mide] = [0, 0, 0, true];
  function cuidarElRitmo(milisegundos: number) {
    if (!mide) return;
    cuadros += 1;
    tardaron += milisegundos;
    if (cuadros < 40) return;
    const tarda = tardaron / cuadros;
    [cuadros, tardaron] = [0, 0];
    if (antesTardaba > 0 && tarda > antesTardaba * 0.9) [achica, mide] = [1, false];
    else if (tarda > 24 && achica > 0.55) [achica, antesTardaba] = [achica * 0.8, tarda];
    else mide = false;
  }

  function cuadro(ahora: number) {
    pedido = 0;
    if (!vivo) return;
    if (antes && t >= ARMADA) cuidarElRitmo(ahora - antes);
    const paso = antes ? Math.min((ahora - antes) / 1000, 0.05) : 0;
    antes = ahora;
    t = Math.min(t + paso, ARMADA);
    hora += paso;
    const mece = opciones.quieto ? 0 : suave(2.35, ARMADA, t);
    const [vaDeLado, vaDeFrente] = destino ? [-destino[0] * 0.42, destino[1] * 0.3] : [Math.sin(hora * 0.55) * 0.28 * mece, Math.cos(hora * 0.4) * 0.12 * mece];
    // El giro llega igual de rápido con cualquier cantidad de cuadros por segundo.
    const cede = opciones.quieto ? 0 : 1 - Math.exp(-paso * 5);
    deLado += (vaDeLado - deLado) * cede;
    deFrente += (vaDeFrente - deFrente) * cede;
    medir();
    dibujar(t, hora, deLado, deFrente);
    opciones.alGirar(deLado, deFrente);
    if (primero && hojas) {
      primero = false;
      opciones.alPrimerCuadro();
    }
    seguir();
  }
  function seguir() {
    const corre = vivo && aLaVista && !document.hidden && (primero || (!enPausa && !opciones.quieto));
    if (corre && !pedido) pedido = requestAnimationFrame(cuadro);
    if (!corre && pedido) {
      cancelAnimationFrame(pedido);
      pedido = 0;
    }
    if (!corre) antes = 0;
  }
  const seVe = new IntersectionObserver(([e]) => {
    aLaVista = e?.isIntersecting ?? true;
    seguir();
  });
  const cambiaDeTamano = new ResizeObserver(() => {
    if (primero || !vivo || lienzo.clientWidth < 8) return;
    medir();
    dibujar(t, hora, deLado, deFrente);
  });
  function sePierde(e: Event) {
    e.preventDefault();
    apagar();
    opciones.alPerderse();
  }
  function apagar() {
    if (!vivo) return;
    vivo = false;
    cancelAnimationFrame(pedido);
    seVe.disconnect();
    cambiaDeTamano.disconnect();
    document.removeEventListener('visibilitychange', seguir);
    lienzo.removeEventListener('webglcontextlost', sePierde);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  seVe.observe(lienzo);
  cambiaDeTamano.observe(lienzo);
  document.addEventListener('visibilitychange', seguir);
  lienzo.addEventListener('webglcontextlost', sePierde);
  seguir();

  return {
    mirar: (hacia) => {
      destino = hacia;
    },
    pausar: (si) => {
      enPausa = si;
      seguir();
    },
    apagar,
  };
}
