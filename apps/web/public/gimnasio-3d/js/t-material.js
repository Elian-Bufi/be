/*
 * Los materiales. Todos los equipos comparten uno solo: cada vértice dice de qué está hecho, y una tabla de colores lo pinta.
 * Cambiar el color del gimnasio es cambiar la tabla; no se rehace ninguna figura.
 */
const PINTURA = (() => {
  const T = window.THREE;
  const lin = (c) => new T.Color(c);

  /* Reflejos con la forma del salón: el entorno se proyecta sobre la caja del cuarto, así cada luz cae donde está. */
  const CAJA = { uNivelS: { value: new T.Vector2(-1, 99) }, uCajaMin: { value: new T.Vector3(-8, 0, -6) }, uCajaMax: { value: new T.Vector3(8, 4, 6) }, uCajaC: { value: new T.Vector3(0, 1.7, 0) } };
  T.ShaderChunk.envmap_physical_pars_fragment = T.ShaderChunk.envmap_physical_pars_fragment
    .replace('#ifdef USE_ENVMAP', `#ifdef USE_ENVMAP
#ifdef CON_CAJA
uniform vec3 uCajaMin, uCajaMax, uCajaC; varying vec3 vMundo;
vec3 enCaja(vec3 r) { vec3 a = (uCajaMax - vMundo) / r, b = (uCajaMin - vMundo) / r; vec3 m = max(a, b); float d = min(min(m.x, m.y), m.z); return mix(r, vMundo + r * max(d, .05) - uCajaC, step(0., d)); }
#else
vec3 enCaja(vec3 r) { return r; }
#endif`)
    .replace('vec3 getIBLIrradiance(', `#ifdef CON_ENTORNO
uniform highp sampler3D uEntorno;
vec3 entorno(vec3 d, float r) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.y >= 0. ? d.xz : (1. - abs(d.zx)) * vec2(d.x < 0. ? -1. : 1., d.z < 0. ? -1. : 1.); return textureLod(uEntorno, vec3((p * .5 + .5) * (254. / 256.) + 1. / 256., (r * 11. + .5) / 12.), 0.).rgb; }
#else
#define entorno(d, r) textureCubeUV(envMap, d, r).rgb
#endif
vec3 getIBLIrradiance(`)
    .replace('vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );', 'vec4 envMapColor = vec4( entorno( worldNormal, 1.0 ), 1.0 );')
    .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );', 'vec4 envMapColor = vec4( entorno( normalize( enCaja( reflectVec ) ), roughness ), 1.0 );');
  if (T.ShaderChunk.envmap_physical_pars_fragment.split('entorno(').length < 5) console.warn('el entorno rápido no entró');

  /* La sombra, blanda y barata: pocas muestras, giradas distinto en cada punto y en cada cuadro. De lejos, sobre equipos y cuerpos alcanza con dos muestras por cuadro; de cerca, y en el piso y las paredes, cuatro.
   * Hay dos mapas: el de lo quieto, que se dibuja una vez, y el de lo que se mueve. */
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(/float getShadow\( sampler2D shadowMap[\s\S]*?return shadow;\s*\}/, `uniform float uVuelta; uniform sampler2D uViva;
float luce(sampler2D m, vec2 p, float z) { return texture2DCompare(m, p, z) * texture2DCompare(uViva, p, z); }
#ifdef CON_CAJA
uniform vec2 uNivelS;
#endif
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
#ifdef CON_CAJA
  if (vMundo.y < uNivelS.x || vMundo.y > uNivelS.y) return 1.;
#endif
  shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; if (shadowCoord.x < 0. || shadowCoord.x > 1. || shadowCoord.y < 0. || shadowCoord.y > 1. || shadowCoord.z > 1.) return 1.;
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uVuelta); vec2 c = vec2(cos(a), sin(a)) * shadowRadius / shadowMapSize; vec2 d = vec2(-c.y, c.x); float s = 0.;
#ifdef CON_CAJA
  if (gl_FragCoord.w < .2) return (luce(shadowMap, shadowCoord.xy + c * .45, shadowCoord.z) + luce(shadowMap, shadowCoord.xy - c * .8, shadowCoord.z)) * .5;
#endif
  s += luce(shadowMap, shadowCoord.xy + c * .35, shadowCoord.z); s += luce(shadowMap, shadowCoord.xy - c * .75, shadowCoord.z); s += luce(shadowMap, shadowCoord.xy + d * .95, shadowCoord.z); s += luce(shadowMap, shadowCoord.xy - d * .55, shadowCoord.z); return s * .25;
}`);
  if (!T.ShaderChunk.shadowmap_pars_fragment.includes('uVuelta')) console.warn('la sombra blanda no entró');
  const uVuelta = { value: 0 };
  const sinSombra = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); sinSombra.needsUpdate = true; const uViva = { value: sinSombra }; const uEntorno = { value: null };
  T.UniformsLib.lights.uVuelta = uVuelta; T.ShaderLib.physical.uniforms.uVuelta = uVuelta; T.ShaderLib.physical.uniforms.uViva = { value: null }; /* La imagen de las sombras la pone `COMUN` en cada material: three copia los uniformes compartidos, y una imagen que se está dibujando no se copia. */
  /** Lo que comparten todos los materiales con luz. */
  const COMUN = { uVuelta, uViva, uEntorno };
  /** El entorno rápido lo prende la escena del salón; sin él, los materiales usan el de siempre. */
  const usa = { entorno: false }; const DEF = () => (usa.entorno ? { CON_ENTORNO: '' } : {});

  /** [color, rugosidad, metal, luz propia, relieve] por material; los que faltan salen de la terminación elegida. */
  const TABLA = {
    marco: ['#3a4653', 0.36, 0.25, 0, 0.35], panel: ['#161e27', 0.4, 0.1, 0, 0.3], tapiz: ['#0d4f73', 0.52, 0, 0, 1], cromo: ['#f4f7fa', 0.09, 1, 0, 0], acero: ['#b4bec8', 0.33, 1, 0, 0.4], goma: ['#0b0e12', 0.82, 0, 0, 0.6], hierro: ['#1b2027', 0.5, 0.55, 0, 0.5],
    acento: ['#27d5f9', 0.34, 0.35, 0.06, 0], luz: ['#7ee9ff', 0.4, 0, 3.4, 0], pantalla: ['#ffffff', 0.16, 0, 1.25, 0], madera: ['#c08d5a', 0.5, 0, 0, 1], uretano: ['#11161c', 0.6, 0, 0, 0.5], cesped: ['#17785a', 0.95, 0, 0, 1], cable: ['#07090c', 0.42, 0, 0, 0], letra: ['#ffffff', 0.5, 0, 0, 0],
    calado: ['#232b34', 0.4, 0.15, 0, 0.35], moleta: ['#aab4be', 0.36, 1, 0, 1], labrada: ['#6d7984', 0.42, 0.9, 0, 1], blanco: ['#eaf0f5', 0.4, 0, 0, 0], ribete: ['#0a1118', 0.6, 0, 0, 0.5],
  };
  /** Terminaciones para elegir: el color del marco y del tapizado. El acento es el color del gimnasio. */
  const TERMINA = {
    grafito: { n: 'Grafito', marco: ['#3b4754', 0.36, 0.25], panel: '#18212b' },
    negro: { n: 'Negro', marco: ['#171c22', 0.32, 0.1], panel: '#0c1015' },
    blanco: { n: 'Blanco', marco: ['#dfe6ec', 0.36, 0], panel: '#c4ced8' },
    champana: { n: 'Champán', marco: ['#a59a88', 0.32, 0.75], panel: '#23211e' },
  };
  const N = Object.keys(MT).length;
  const uCol = { value: Array.from({ length: N }, () => new T.Vector4()) };
  const uAux = { value: Array.from({ length: N }, () => new T.Vector4()) };
  const uLetras = { value: null };
  const uReloj = { value: 0 };
  const uResalte = { value: lin('#27d5f9') };
  const pone = (k, c, r, m, l, q) => { const i = MT[k]; const o = lin(c); uCol.value[i].set(o.r, o.g, o.b, r); uAux.value[i].set(m, l, q, 0); };
  const tabla = {};
  /** Pinta la tabla: `acento` del gimnasio, terminación del marco y color del tapizado. */
  const pintar = ({ acento = '#27d5f9', marco = 'grafito', tapiz = null, noche = 1 } = {}) => {
    const t = TERMINA[marco];
    const a = new T.Color(acento);
    const hsl = {}; a.getHSL(hsl, T.SRGBColorSpace);
    const oscuro = new T.Color().setHSL(hsl.h, Math.min(0.9, hsl.s * 0.86), 0.29, T.SRGBColorSpace).getStyle();
    for (const k of Object.keys(MT)) {
      let [c, r, m, l, q] = TABLA[k];
      if (k === 'marco' || k === 'calado') [c, r, m] = t.marco;
      if (k === 'panel') c = t.panel;
      if (k === 'acento') c = acento;
      if (k === 'luz') { c = new T.Color(acento).lerp(new T.Color('#ffffff'), 0.25).getStyle(); l *= 0.35 + 0.65 * noche; }
      if (k === 'tapiz') c = tapiz ?? oscuro;
      tabla[k] = c;
      pone(k, c, r, m, l, q);
    }
    uResalte.value.copy(lin(acento));
  };
  pintar();

  /* El grano de los materiales sale de un cubito de números al azar: leerlo cuesta mucho menos que calcularlo, y el programa se arma en la cuarta parte del tiempo. */
  const uRuido = (() => { const n = 64; const d = new Uint8Array(n * n * n); let s = 20261223; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; } const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return { value: t }; })();
  const uGrano = { value: Array.from({ length: N }, (_, i) => { const e = { [MT.madera]: [5.4, 5.4, 0.66, 1], [MT.cesped]: [38, 38, 38, 1], [MT.tapiz]: [420, 420, 420, 0], [MT.goma]: [260, 260, 260, 0], [MT.acero]: [420, 30, 420, 0] }[i] ?? [520, 520, 520, 0]; return new T.Vector4(...e); }) };
  const RUIDO = `
uniform highp sampler3D uRuido;
float ruido3(vec3 p) { vec3 i = floor(p), f = p - i; return textureLod(uRuido, (i + f * f * (3. - 2. * f) + .5) / 64., 0.).r; }
vec3 empuja(vec3 pos, vec3 n, float h, float cara) { vec3 px = dFdx(pos), py = dFdy(pos), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1) * cara; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
`;
  /*
   * Lo que tapa, transparente. Cada material lleva al principio un recorte chiquito: si el punto que va a pintar queda adelante del cuerpo que
   * se está mirando, no lo pinta y se ve lo de atrás. Después esos mismos puntos se dibujan aparte, como vidrio, y se suman a la toma (t-cine.js).
   * Dónde está el cuerpo lo dice una silueta borrosa que trae también a qué distancia queda. Lo que agarra o pisa no se toca nunca.
   * Vale solo para la toma: la sombra, el reflejo del piso y el espejo se dibujan con la fase en cero y muestran todo entero.
   */
  const CORTE = { kFase: { value: 0 }, kMasc: { value: null }, kHondo: { value: null }, kPaso: { value: new T.Vector2(1, 1) }, kLente: { value: new T.Vector2(0.08, 90) }, kMundo: { value: new T.Matrix4() }, kApoyo: { value: Array.from({ length: 5 }, () => new T.Vector4(0, -99, 0, 0.01)) } };
  /** El edificio va todo junto: comparte un solo valor. x, la pieza entera; y, solo lo que queda adelante del cuerpo. */
  const uSala = { value: new T.Vector2(0, 0) };
  const GLSL_CORTE = `uniform float kFase; uniform highp sampler2D kMasc, kHondo; uniform vec2 kPaso, kLente; uniform mat4 kMundo; uniform vec4 kApoyo[5];
float honda_(float z) { return 2. * kLente.x * kLente.y / (kLente.y + kLente.x - (z * 2. - 1.) * (kLente.y - kLente.x)); }
float corte_(vec2 v) {
  float f = 0.;
  if (v.y > .004) { vec2 u = gl_FragCoord.xy * kPaso; vec2 m = textureLod(kMasc, u, 0.).rg; if (m.r > .02) { float d = m.g / m.r - honda_(gl_FragCoord.z); if (d > .15) {
    f = smoothstep(.02, .2, m.r) * smoothstep(.15, .34, d) * v.y; vec4 q = kMundo * vec4(u * 2. - 1., gl_FragCoord.z * 2. - 1., 1.); for (int i = 0; i < 5; i++) f *= smoothstep(kApoyo[i].w * .92, kApoyo[i].w * 1.3, distance(q.xyz / q.w, kApoyo[i].xyz)); } } }
  return max(f, v.x);
}
`;
  /**
   * Le suma el recorte a un material cualquiera, sin saber cómo está hecho. `v`: el valor propio de esa pieza; 'cada uno', si viaja por
   * equipo en `iV`. Lo que ya era transparente no se dibuja aparte: solo pierde fuerza.
   */
  const corta = (m, v = uSala) => {
    if (m.userData.corte) return m; m.userData.corte = true; const [antes, clave] = [m.onBeforeCompile, m.customProgramCacheKey]; const suya = Object.hasOwn(m, 'customProgramCacheKey'); const deCada = v === 'cada uno'; const era = antes.toString(); const tenue = m.transparent;
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r); Object.assign(s.uniforms, CORTE, deCada ? {} : { kV: v }); const [vs, fs] = [s.vertexShader, s.fragmentShader]; const MAIN = /void\s+main\s*\(\s*\)\s*\{/; const normal = fs.includes('#include <normal_pars_fragment>');
      if (deCada) s.vertexShader = vs.replace(MAIN, () => 'attribute vec2 iV; varying vec2 kVV;\nvoid pone_() {') + '\nvoid main() { pone_(); kVV = iV; if (kFase > 1.5 && iV.x + iV.y < .004) gl_Position = vec4(2., 2., 2., 1.); }'; if (deCada) s.vertexShader = 'uniform float kFase;\n' + s.vertexShader;
      s.fragmentShader = fs.replace(MAIN, () => `${deCada ? 'varying vec2 kVV;' : 'uniform vec2 kV;\n#define kVV kV'}\n${GLSL_CORTE}void escena_() {`) + (tenue ? '\nvoid main() { escena_(); if (kFase > .5) gl_FragColor.a *= 1. - corte_(kVV) * .9; }' : `
void main() {
  float f = 0.; if (kFase > .5) { f = corte_(kVV); if (kFase < 1.5 ? f >= .004 : (f < .004 || gl_FragCoord.z > texelFetch(kHondo, ivec2(gl_FragCoord.xy), 0).r)) discard; }
  escena_();
  if (kFase > 1.5) { ${normal ? 'float fr = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));' : 'float fr = .3;'} float a = mix(1., mix(.1, .62, smoothstep(.3, 1., fr) * smoothstep(.3, 1., fr)), f); gl_FragColor = vec4(gl_FragColor.rgb * a, a); }
}`);
    };
    m.customProgramCacheKey = () => `${suya ? clave.call(m) : era}·corte${deCada ? ' de cada uno' : ''}${tenue ? ' tenue' : ''}`; return m;
  };
  /** El material de los equipos. `iE` por equipo: x apagado, y resaltado, z fantasma (al mover), w no entra. `iV`: cuánto se transparenta. */
  const equipos = () => {
    const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0 });
    m.defines = { ...m.defines, CON_CAJA: '', ...DEF() };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, CAJA, COMUN, { uCol, uAux, uGrano, uLetras, uReloj, uResalte, uRuido });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aM; attribute float aA; attribute vec4 iE; varying float vM, vA; varying vec2 vU; varying vec3 vPl, vMundo; varying vec4 vE;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vM = aM; vA = aA; vU = uv; vPl = position; vE = iE;
{ vec4 q = vec4(position, 1.);
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
vMundo = (modelMatrix * q).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 uCol[${N}]; uniform vec4 uAux[${N}]; uniform vec4 uGrano[${N}]; uniform sampler2D uLetras; uniform float uReloj; uniform vec3 uResalte; varying float vM, vA; varying vec2 vU; varying vec3 vPl; varying vec4 vE;${RUIDO}
float alto = 0.;`)
        .replace('#include <color_fragment>', `int mi = int(vM + .5); vec4 pc = uCol[mi], pa = uAux[mi]; diffuseColor.rgb = pc.rgb; float ruR = pc.a, meR = pa.x; vec3 brillo = pc.rgb * pa.y; float lejos = length(vViewPosition); float fino = 1. - smoothstep(2.5, 7., lejos); vec2 ux = dFdx(vU), uy = dFdy(vU);
// Un solo grano por punto, con la escala de cada material; de lejos no se lee. La madera y el césped piden otro más.
vec4 gra = uGrano[mi]; float hayG = step(.01, fino); float g1 = ruido3(vPl * gra.xyz * max(gra.w, hayG)); float g2 = ruido3(mi == ${MT.madera} ? vPl * vec3(9., 9., 2.2) + g1 * 2.5 : mi == ${MT.cesped} ? vPl * 160. * hayG : vec3(0.));
if (mi == ${MT.letra}) { vec4 l = textureGrad(uLetras, vU, ux, uy); if (l.a < .3) discard; diffuseColor.rgb = l.rgb; }
else if (mi == ${MT.pantalla}) { vec4 l = textureGrad(uLetras, vU, ux, uy); diffuseColor.rgb = vec3(.01); brillo = l.rgb * pa.y; }
else if (mi == ${MT.calado}) { vec2 h = vec2(vU.x, mod(vU.y, .05) - .025); float d = length(h); float w = (length(ux) + length(uy)) * .6; float o = (1. - smoothstep(.0075 - w, .0075 + w, d)) * (1. - smoothstep(9., 16., lejos)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.002), o); ruR = mix(ruR, .9, o); meR *= 1. - o; float b = smoothstep(.0075, .009, d) * (1. - smoothstep(.009, .0115, d)); diffuseColor.rgb += b * .05 * fino; }
else if (mi == ${MT.madera}) { float v = g2; float t = fract(sin(dot(floor(vec2(vPl.x / .14, vPl.z / 1.2)), vec2(12.9898, 78.233))) * 43758.5453); diffuseColor.rgb *= .72 + .38 * v + (t - .5) * .22; float j = min(abs(mod(vPl.x + .07, .14) - .07), 1.); diffuseColor.rgb *= mix(1., .45 + .55 * smoothstep(.0, .0022, abs(mod(vPl.x, .14) - .07) * -1. + .07), .9); }
else if (mi == ${MT.cesped}) { float v = g1 * .4 + .3 + (g2 - .5) * .6 * fino; diffuseColor.rgb *= .45 + 1.1 * v; alto = v * .004 * fino; }
else if (mi == ${MT.tapiz}) { float g = mix(.5, g1, hayG); alto = g * .00035 * fino; diffuseColor.rgb *= .93 + .12 * g * fino; float c = 1. - smoothstep(.0008, .0026, abs(vU.y)); float p = step(.35, fract(vU.x / .011)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .28 + vec3(.06) * p, c * (1. - smoothstep(3., 7., lejos))); alto -= c * .0012 * fino; }
else if (mi == ${MT.goma}) { float g = mix(.5, g1, fino); alto = g * .0004 * fino; diffuseColor.rgb *= .8 + .4 * g; }
else if (mi == ${MT.moleta}) { vec2 q = vec2(vU.x * .014, vU.y) * 560.; float g = abs(sin(q.x + q.y)) * abs(sin(q.x - q.y)); alto = g * .0004 * fino; diffuseColor.rgb *= mix(.8, .55 + .55 * g, fino); }
else if (mi == ${MT.labrada}) { vec2 q = vU / .021; vec2 c = floor(q); vec2 f = fract(q) - .5; float s = mod(c.x + c.y, 2.) * 2. - 1.; vec2 r = vec2(f.x + f.y * s, f.y - f.x * s) * .7071; float d = 1. - smoothstep(.055, .12, length(vec2(r.x * .32, r.y))); alto = d * .0016 * (1. - smoothstep(3., 8., lejos)); diffuseColor.rgb *= .75 + .45 * d; }
else if (mi == ${MT.acero}) ruR += (g1 - .5) * .14 * fino;
else alto = g1 * .00022 * pa.z * fino;
float bri = 1.;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ruR;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = meR;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (alto != 0.) normal = empuja(-vViewPosition, normal, alto, gl_FrontFacing ? 1. : -1.);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = brillo;')
        .replace('#include <aomap_fragment>', `float ao = vA; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(ao * ao, 1., .12); reflectedLight.directDiffuse *= mix(1., ao, .45); reflectedLight.directSpecular *= mix(1., ao, .6);`)
        .replace('#include <opaque_fragment>', `
outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .55, .15))) * vec3(.22, .3, .4), vE.x * .86);
{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2); outgoingLight += uResalte * vE.y * (.05 + .85 * fr); outgoingLight = mix(outgoingLight, mix(uResalte * .5, vec3(1., .16, .1), vE.w) * (.35 + .9 * fr), vE.z * .55); }
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'equipos';
    return corta(m, 'cada uno');
  };
  /**
   * Una luz en línea. De lejos mide menos de un punto y se cortaba en rayitas: acá nunca se dibuja más fina que eso,
   * y lo que se ensancha lo pierde en brillo, así que la luz que llega es la misma. `corre`: del eje al borde; `dir`: a lo largo.
   */
  const uAlto = { value: 700 };
  const linea = (color) => { const m = new T.ShaderMaterial({ uniforms: { uColor: { value: new T.Color(color) }, uAlto }, vertexShader: `attribute vec3 corre, dir; uniform float uAlto; varying float vA;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 n = cross(dir, cameraPosition - w.xyz); n /= max(length(n), 1e-4); float t = dot(abs(corre), abs(n)); float z = max(.05, -(viewMatrix * w).z); float f = max(t, 1.3 * z / (projectionMatrix[1][1] * uAlto)); w.xyz += n * sign(dot(corre, n)) * (f - t); vA = t / f; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: 'uniform vec3 uColor; varying float vA; void main() { gl_FragColor = vec4(uColor * vA, 1.); }' }); m.color = m.uniforms.uColor.value; m.esLinea = true; return m; };
  /** La sombra de lo que está quieto y de lo que se mueve: solo la distancia al sol. */
  const hondura = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.side = T.BackSide; m.blending = T.NoBlending; return m; };
  /**
   * Cuánto se corrió cada punto de lo que se mueve desde el cuadro anterior. Con eso el suavizado sigue a la persona en vez de
   * borrarla y empezar de cero, y los bordes en movimiento quedan tan finos como los quietos.
   */
  const VA = { value: new T.Matrix4() }; const VB = { value: new T.Matrix4() };
  const corrida = (piel) => new T.ShaderMaterial({ depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6, blending: T.NoBlending, uniforms: { uAhora: VA, uAntes: VB, ...CORTE, ...(piel ? { kV: { value: new T.Vector2() } } : {}), ...(piel ? { uHuesos: { value: null }, uHuesosA: { value: null } } : {}) },
    vertexShader: `uniform mat4 uAhora, uAntes; varying vec4 a, b;${piel ? '' : ' attribute vec2 iV; varying vec2 kVV;'}
${piel ? `uniform highp sampler2D uHuesos, uHuesosA; attribute vec4 skinIndex, skinWeight;
mat4 hueso(highp sampler2D t, float i) { int s = textureSize(t, 0).x; int j = int(i) * 4; int x = j % s, y = j / s; return mat4(texelFetch(t, ivec2(x, y), 0), texelFetch(t, ivec2(x + 1, y), 0), texelFetch(t, ivec2(x + 2, y), 0), texelFetch(t, ivec2(x + 3, y), 0)); }
vec4 lleva(highp sampler2D t) { vec4 p = vec4(position, 1.); return hueso(t, skinIndex.x) * p * skinWeight.x + hueso(t, skinIndex.y) * p * skinWeight.y + hueso(t, skinIndex.z) * p * skinWeight.z + hueso(t, skinIndex.w) * p * skinWeight.w; }
void main() { vec4 w = lleva(uHuesos), v = lleva(uHuesosA);` : 'attribute mat4 iAntes;\nvoid main() { vec4 w = instanceMatrix * vec4(position, 1.), v = iAntes * vec4(position, 1.);'} ${piel ? '' : 'kVV = iV; '}w.w = v.w = 1.; a = uAhora * w; b = uAntes * v; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec4 a, b; ${piel ? 'uniform vec2 kV;\n#define kVV kV' : 'varying vec2 kVV;'}\n${GLSL_CORTE}void main() { if (kFase > .5 && corte_(kVV) >= .004) discard; gl_FragColor = vec4((a.xy / a.w - b.xy / b.w) * .5, 0., 1.); }` });
  /** Prepara un material común para el salón: que use el entorno y las sombras de todos. */
  const viste = (m) => { m.defines = { ...m.defines, ...DEF() }; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, COMUN); }; m.customProgramCacheKey = () => 'comun'; return m; };
  /**
   * El entorno, desplegado en hojas: cada una es la esfera entera abierta sobre un cuadrado, de más nítida a más borrosa. Un reflejo
   * es una sola lectura, en vez de las ocho y la cuenta larga del formato de three.
   */
  const hojas = () => { const r = new T.WebGL3DRenderTarget(256, 256, 12); r.depthBuffer = false; Object.assign(r.texture, { type: T.HalfFloatType, format: 'RGB', internalFormat: 'R11F_G11F_B10F', minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); return r; };
  const despliega = () => new T.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { ENVMAP_TYPE_CUBE_UV: '', CUBEUV_TEXEL_WIDTH: '(1. / 768.)', CUBEUV_TEXEL_HEIGHT: '(1. / 1024.)', CUBEUV_MAX_MIP: '8.' }, uniforms: { envMap: { value: null }, r: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `#include <common>
#include <cube_uv_reflection_fragment>
uniform sampler2D envMap; uniform float r; varying vec2 u;
void main() { vec2 p = u * 256. / 254.; if (abs(p.x) > 1.) p = vec2(sign(p.x) * 2. - p.x, -p.y); if (abs(p.y) > 1.) p = vec2(-p.x, sign(p.y) * 2. - p.y); vec3 d = vec3(p.x, 1. - abs(p.x) - abs(p.y), p.y); if (d.y < 0.) d.xz = (1. - abs(d.zx)) * vec2(d.x < 0. ? -1. : 1., d.z < 0. ? -1. : 1.); gl_FragColor = vec4(textureCubeUV(envMap, normalize(d), r).rgb, 1.); }` });
  /** Suma la caja del salón a un material común: el piso y las paredes también reflejan las luces en su lugar. */
  const conCaja = (m, extra = () => {}) => {
    m.defines = { ...m.defines, CON_CAJA: '', ...DEF() };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, CAJA, COMUN);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz;');
      extra(s);
    };
    return m;
  };
  return { CORTE, uSala, corta, uNivelS: CAJA.uNivelS, uVuelta, uViva, uEntorno, COMUN, DEF, usa, viste, hojas, despliega, uAlto, uRuido, linea, hondura, corrida, VA, VB, equipos, conCaja, pintar, TERMINA, TABLA, tabla, CAJA, RUIDO, uLetras, uReloj, uResalte, lin };
})();
