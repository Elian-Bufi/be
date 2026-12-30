/*
 * El edificio: pisos, paredes, entrepisos, escaleras, barandas, luces y techo, con la forma que tenga la planta.
 *
 * Recibe una descripción (`edificio()` en g-edificio.js) y la dibuja; no decide nada. Todo queda en coordenadas del salón, sin giros
 * por grupo: lo único que se mueve es la altura de cada piso, cuando la maqueta se abre. La luz de cada superficie se calcula una vez,
 * con las luces donde están y los entrepisos que las tapan; se rehace cuando cambia la forma o la hora.
 */
const armarSala = (esc, ren) => {
  const T = window.THREE;
  const g = new T.Group(); esc.add(g);
  const lienzo = (w, h, f, { rep = null, srgb = true } = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
  const azar = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const S = { W: 0, D: 0, A: 3.7, noche: 1, luces: [], paredes: {}, pisos: [], piso: null, mp: null, espejos: [], listaEspejos: [], espejo: null, niveles: [], bandas: [], columnas: [], sonda: [0, 1.6, 0], sep: 0, corte: false, nivel: null, dentro: new T.Group(), arriba: new T.Group() };

  /* ── La luz horneada ── */
  let focos = new Float64Array(0); let tapas = [];
  /** Reparte cada luz en línea en puntos: [x, y, z, r, v, a, dirección (0 si alumbra a todos lados)]. */
  const repartir = () => { const l = []; for (const q of S.luces) { const N = q.n ?? 7; const f = q.i / N; const d = q.dir ?? [0, 0, 0]; for (let i = 0; i < N; i++) { const k = (i + 0.5) / N; l.push(q.a[0] + (q.b[0] - q.a[0]) * k, q.a[1] + (q.b[1] - q.a[1]) * k, q.a[2] + (q.b[2] - q.a[2]) * k, f * q.c.r, f * q.c.g, f * q.c.b, d[0], d[1], d[2]); } } focos = new Float64Array(l); };
  /** Si un entrepiso corta el camino entre un punto y una luz. */
  const tapado = (x, y, z, dx, dy, dz) => { for (const t of tapas) { if (t.y > y === t.y > y + dy) continue; const k = (t.y - y) / dy; const px = x + dx * k; const pz = z + dz * k; const c = t.caja; if (px < c.x0 || px > c.x1 || pz < c.z0 || pz > c.z1) continue; if (PLANTA.dentro(t.P, px, pz) && !t.huecos.some((h) => PLANTA.dentro(h, px, pz))) return true; } return false; };
  const L3 = [0, 0, 0];
  const luzEn = (x, y, z, nx, ny, nz) => {
    let r = 0; let v = 0; let a = 0; const F = focos; const hay = tapas.length > 0;
    for (let i = 0; i < F.length; i += 9) { const dx = F[i] - x; const dy = F[i + 1] - y; const dz = F[i + 2] - z; const h = dx * nx + dy * ny + dz * nz; if (h <= 0) continue; const d2 = dx * dx + dy * dy + dz * dz + 0.02; let f = h; if (F[i + 6] || F[i + 7] || F[i + 8]) { const e = -(dx * F[i + 6] + dy * F[i + 7] + dz * F[i + 8]); if (e <= 0) continue; f *= e / (d2 * d2); } else f /= d2 * Math.sqrt(d2); if (hay && tapado(x, y, z, dx, dy, dz)) continue; r += f * F[i + 3]; v += f * F[i + 4]; a += f * F[i + 5]; }
    L3[0] = r; L3[1] = v; L3[2] = a; return L3;
  };
  /** Una textura chica con la luz de un plano. `en3` lleva (u, v) al punto; `n` es para dónde mira (o una función, si cambia); `borde` oscurece los encuentros. En rápido, se estira la que había. */
  const guardada = new Map(); let rapido = false;
  const mapaLuz = (clave, w, h, en3, n, base, borde) => {
    const ya = guardada.get(clave); if (rapido && ya) return ya;
    const d = new Uint16Array(w * h * 4); const H = T.DataUtils.toHalfFloat;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [u, v] = [(i + 0.5) / w, (j + 0.5) / h]; const p = en3(u, v); const k = (j * w + i) * 4; const o = borde ? borde(u, v, p) : 1; const m = typeof n === 'function' ? n(u, v) : n; if (rapido) { for (let c = 0; c < 3; c++) d[k + c] = H(base[c] * 3); } else { const l = luzEn(p[0], p[1], p[2], m[0], m[1], m[2]); for (let c = 0; c < 3; c++) d[k + c] = H(Math.min(60, (l[c] + base[c]) * o)); } d[k + 3] = H(1); }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; if (!rapido) { ya?.dispose(); guardada.set(clave, t); } return t;
  };

  /* ── Materiales ── */
  /**
   * Una superficie del salón: el color por la luz horneada, más la sombra de lo que tiene encima. El piso, además, refleja; la pared
   * puede ser de listones. Es un material propio y liviano, porque ocupa casi toda la pantalla.
   */
  const superficie = ({ map = null, color = '#ffffff' }, { luz, refl = null, sombra = 0, liston = null, brillo = 1 } = {}) => new T.ShaderMaterial({
    lights: true, defines: { ...(map ? { CON_MAPA: '' } : {}), ...(refl ? { CON_REFLEJO: '' } : {}), ...(liston ? { CON_LISTON: '' } : {}), CON_SOMBRA: '' },
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), uVuelta: PINTURA.uVuelta, uViva: PINTURA.uViva, uNivelS: PINTURA.uNivelS, uLuz: { value: luz }, uMapa: { value: map }, uRep: { value: map ? map.repeat.clone() : new T.Vector2(1, 1) }, uColor: { value: new T.Color(color) }, uRefl: { value: refl?.textura ?? null }, uMatRefl: { value: refl?.matriz ?? new T.Matrix4() }, uHay: { value: 0 }, uBrillo: { value: brillo }, uSombra: { value: sombra }, uApaga: { value: 0 }, ...(liston ? { uMed: { value: new T.Vector4(...liston.med) }, uU: { value: V(...liston.u) }, uN: { value: V(...liston.n) }, uAtras: { value: new T.Color(liston.atras) } } : {}) },
    vertexShader: `varying vec2 vP; varying vec4 vR; varying vec3 vV, vN; varying float vY; uniform mat4 uMatRefl; attribute vec2 plano;
#include <common>
#include <shadowmap_pars_vertex>
void main() { vP = plano; vec4 worldPosition = modelMatrix * vec4(position, 1.); vR = uMatRefl * worldPosition; vV = cameraPosition - worldPosition.xyz; vY = worldPosition.y; vec3 transformedNormal = normalMatrix * normal; vN = (modelMatrix * vec4(normal, 0.)).xyz;
#include <shadowmap_vertex>
gl_Position = projectionMatrix * viewMatrix * worldPosition; }`,
    fragmentShader: `varying vec2 vP; varying vec4 vR; varying vec3 vV, vN; varying float vY; uniform sampler2D uLuz, uMapa, uRefl; uniform vec2 uRep, uNivelS; uniform vec3 uColor; uniform float uHay, uBrillo, uSombra, uApaga;
#ifdef CON_LISTON
uniform vec4 uMed; uniform vec3 uU, uN, uAtras; const float PASO = .092, FRENTE = .046, HUECO = .046, HONDO = .047;
float hasta(float x, float a, float b) { return floor(x / PASO) * (b - a) + clamp(mod(x, PASO) - a, 0., b - a); }
float parte(float x, float w, float a, float b) { return (hasta(x + w * .5, a, b) - hasta(x - w * .5, a, b)) / w; }
#endif
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() { vec3 c = uColor; float gr = 0.;
#ifdef CON_MAPA
c *= texture2D(uMapa, vP * uRep).rgb; gr = clamp(c.g * 9. - .5, -.5, .5);
#endif
vec3 l = texture2D(uLuz, vP).rgb;
#ifdef CON_LISTON
{ float lx = vP.x * uMed.x + 40. * PASO; float aw = max(fwidth(lx), 1e-4) * 1.15; float co = clamp(HONDO * dot(-vV, uU) / max(dot(vV, uN), .001), -HUECO, HUECO);
float fre = parte(lx, aw, 0., FRENTE), cos_ = co > 0. ? parte(lx, aw, PASO - co, PASO) : parte(lx, aw, FRENTE, FRENTE - co);
float y = vP.y * uMed.y; float gra = .82 + 1.5 * exp(-(uMed.y - y) * 2.6) + .5 * exp(-y * 3.4); float li = floor(lx / PASO); float tono = mix(.78 + .4 * fract(sin(li * 12.9898) * 43758.5453), .98, smoothstep(.3, .9, aw / PASO));
c = uColor * mix(1., gra, uMed.z) * tono * (fre + cos_ * .34) + uAtras * (1. - fre - cos_); }
#endif
#ifdef CON_SOMBRA
if (vY > uNivelS.x && vY < uNivelS.y) l *= mix(1. - uSombra, 1., getShadowMask());
#endif
vec3 o = c * l * .3183;
#ifdef CON_REFLEJO
if (uHay > .5 && uBrillo > 0.) { vec2 q = vR.xy / vR.w + gr * .004; float co = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); float an = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uVuelta); vec2 e = vec2(cos(an), sin(an)) * vec2(.006, .011); vec2 f = vec2(-e.y * .55, e.x * 1.8); vec3 r = min(textureLod(uRefl, q + e * .4, 1.).rgb, vec3(9.)) + min(textureLod(uRefl, q - e, 1.6).rgb, vec3(9.)) + min(textureLod(uRefl, q + f, 2.).rgb, vec3(9.)) + min(textureLod(uRefl, q - f * 1.6, 2.4).rgb, vec3(9.)); o += uBrillo * r * .25 * (.028 + .5 * pow(1. - co, 4.)) * (.8 + .4 * gr); }
#endif
gl_FragColor = vec4(o * (1. - uApaga * .72), 1.); }`,
  });
  const estandar = (o) => PINTURA.viste(new T.MeshStandardMaterial(o));
  const M = {
    losa: estandar({ color: '#0c1a27', roughness: 0.6 }), base: estandar({ color: '#0c1a27', roughness: 0.6, polygonOffset: true, polygonOffsetUnits: 3 }), panelDia: estandar({ color: '#143a57', roughness: 0.5 }), negro: estandar({ color: '#0b1118', roughness: 0.55 }), marco: estandar({ color: '#131b24', roughness: 0.4, metalness: 0.4 }), canto: estandar({ color: '#1f435c', roughness: 0.75 }), ducto: estandar({ color: '#39434d', roughness: 0.42, metalness: 0.75 }),
    madera: estandar({ color: '#a8754a', roughness: 0.5 }), rampa: estandar({ color: '#27323d', roughness: 0.85 }), acero: estandar({ color: '#c3ccd5', roughness: 0.26, metalness: 1 }), vidrio: estandar({ color: '#0a1620', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.4, depthWrite: false }), cristal: estandar({ color: '#8fd8ee', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.13, envMapIntensity: 1.7, depthWrite: false, side: T.DoubleSide }),
    espejoLejos: PINTURA.conCaja(new T.MeshStandardMaterial({ color: '#b9cad3', roughness: 0.1, metalness: 1, envMapIntensity: 0.9 })),
    led: PINTURA.linea('#ffffff'), cian: PINTURA.linea('#27d5f9'), borde: new T.MeshBasicMaterial({ color: '#27d5f9' }),
    apoyo: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: lienzo(128, 128, (x, w) => { const q = x.createRadialGradient(w / 2, w / 2, w * 0.17, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(0,0,0,.8)'); q.addColorStop(0.35, 'rgba(0,0,0,.34)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, w, w); }) }),
  };
  const texPiso = () => lienzo(1024, 1024, (x, w, h) => {
    const r = azar(7); x.fillStyle = '#2a3541'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = r(); x.fillStyle = v < 0.55 ? `rgba(18,25,32,${0.3 + r() * 0.45})` : v < 0.9 ? `rgba(88,106,122,${0.16 + r() * 0.32})` : v < 0.965 ? `rgba(160,182,200,${0.3 + r() * 0.35})` : `rgba(39,170,205,${0.4 + r() * 0.4})`; const s = 0.8 + r() * 2.4; x.fillRect(r() * w, r() * h, s, s * (0.6 + r() * 0.8)); }
    x.fillStyle = 'rgba(0,0,0,.55)'; for (const q of [0, 512]) { x.fillRect(q, 0, 2, h); x.fillRect(0, q, w, 2); } x.fillStyle = 'rgba(150,180,205,.07)'; for (const q of [2, 514]) { x.fillRect(q, 0, 2, h); x.fillRect(0, q, w, 2); }
  }, { rep: [1, 1] });
  const texPisoClaro = () => lienzo(1024, 1024, (x, w, h) => { const r = azar(9); x.fillStyle = '#5a656f'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = r(); x.fillStyle = v < 0.5 ? `rgba(52,62,72,${0.25 + r() * 0.4})` : v < 0.93 ? `rgba(150,162,172,${0.2 + r() * 0.35})` : `rgba(30,120,190,${0.35 + r() * 0.3})`; const s = 0.8 + r() * 2.4; x.fillRect(r() * w, r() * h, s, s); } x.fillStyle = 'rgba(20,30,40,.35)'; for (const q of [0, 512]) { x.fillRect(q, 0, 2, h); x.fillRect(0, q, w, 2); } }, { rep: [1, 1] });

  /** La ciudad, alrededor de todo el edificio: se ve por cualquier ventanal, mire para donde mire. */
  const ciudad = (noche) => lienzo(3072, 576, (x, w, h) => {
    const r = azar(noche ? 21 : 33); const q = x.createLinearGradient(0, 0, 0, h); if (noche) { q.addColorStop(0, '#04101e'); q.addColorStop(0.42, '#0a2b47'); q.addColorStop(0.72, '#285a78'); q.addColorStop(0.86, '#a0654f'); } else { q.addColorStop(0, '#8fc4ee'); q.addColorStop(0.6, '#d6ecfb'); q.addColorStop(1, '#f7fbff'); } x.fillStyle = q; x.fillRect(0, 0, w, h); const e = h / 640;
    for (let capa = 0; capa < 3; capa++) { let px = -40; while (px < w) { const an = (50 + r() * 110) * e; const al = (0.18 + r() * 0.34 + capa * 0.02) * h * (1 - capa * 0.12); const y = h * 0.97 - al - (2 - capa) * 30 * e; x.fillStyle = noche ? ['#123048', '#0c2437', '#071725'][capa] : ['#c3d8e8', '#a5c1d6', '#86a6be'][capa]; x.fillRect(px, y, an, h); if (r() < 0.3) x.fillRect(px + an * 0.4, y - 26 * r() - 8, 2.4, 30);
      const c = (9 + capa * 2) * e; for (let i = 5; i < an - 6; i += c) for (let j = y + 9; j < h * 0.98; j += c * 1.35) { const v = r(); if (noche) { if (v < 0.27) { x.fillStyle = v < 0.05 ? 'rgba(190,232,255,.9)' : `rgba(255,${200 + Math.floor(r() * 40)},${130 + Math.floor(r() * 60)},${0.35 + r() * 0.55})`; x.fillRect(px + i, j, c * 0.5, c * 0.62); } } else if (v < 0.75) { x.fillStyle = 'rgba(70,110,145,.28)'; x.fillRect(px + i, j, c * 0.5, c * 0.7); } } px += an + (r() < 0.25 ? 14 + r() * 40 : -4); } }
    x.filter = 'blur(2.2px)'; x.drawImage(x.canvas, 0, 0); x.filter = 'none'; if (noche) for (let i = 0; i < 150; i++) { const R = 2.6 + r() * 6; const k = x.createRadialGradient(0, 0, 0, 0, 0, R); const c = r() < 0.7 ? '255,196,120' : '150,225,255'; k.addColorStop(0, `rgba(${c},.5)`); k.addColorStop(0.8, `rgba(${c},.34)`); k.addColorStop(1, `rgba(${c},0)`); x.setTransform(1, 0, 0, 1, r() * w, h * (0.62 + r() * 0.34)); x.fillStyle = k; x.fillRect(-R, -R, R * 2, R * 2); } x.setTransform(1, 0, 0, 1, 0, 0);
  });

  /** La ciudad se dibuja siempre al fondo de todo: en el espejo, el recorte del plano la cortaba. */
  const matCiudad = new T.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, side: T.BackSide, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99995; }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(t, u).rgb * k, 1.); }' });

  /* ── Espejos ── */
  /** Un reflejo plano: dibuja la escena desde el otro lado y la deja en una textura. El plano se puede cambiar. */
  const reflejo = (k) => {
    const rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, generateMipmaps: k.mip ?? false, minFilter: k.mip ? T.LinearMipmapLinearFilter : T.LinearFilter }); const cam = new T.PerspectiveCamera(); const matriz = new T.Matrix4(); const N = V(0, 1, 0); const P = V(); const pl = new T.Plane(); const cp = new T.Vector4(); const q = new T.Vector4();
    const o = { textura: rt.texture, matriz, P, N, rt, cam, corre: [0, 0], tam: (w, h) => { const [a, b] = [Math.max(16, Math.round(w * k.escala)), Math.max(16, Math.round(h * k.escala))]; if (rt.width !== a || rt.height !== b) rt.setSize(a, b); }, ve: (c) => c.position.clone().sub(P).dot(N) > 0.02 };
    o.dibujar = (c, antes = null) => {
      const d = c.position.clone().sub(P).dot(N); const ref = (v) => v.clone().addScaledVector(N, -2 * v.clone().sub(P).dot(N)); const mira = c.getWorldDirection(V()).add(c.position); cam.position.copy(ref(c.position)); const up = V(0, 1, 0).applyQuaternion(c.quaternion); up.addScaledVector(N, -2 * up.dot(N)); cam.up.copy(up); cam.lookAt(ref(mira)); cam.projectionMatrix.copy(c.projectionMatrix); /* del otro lado del espejo, izquierda y derecha se cruzan: el corrimiento que le hace lugar a la ficha, también */ cam.projectionMatrix.elements[8] *= -1; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = cam.projectionMatrix.elements; q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; e[8] += o.corre[0]; e[9] += o.corre[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      PINTURA.uAlto.value = rt.height; antes?.(cam, rt); ren.setRenderTarget(rt); ren.render(esc, cam); ren.setRenderTarget(null); return d;
    };
    return o;
  };
  const rPiso = reflejo({ escala: 0.5, mip: true }); const rEsp = reflejo({ escala: 0.8 });
  const matEspejo = new T.ShaderMaterial({ uniforms: { t: { value: rEsp.textura }, m: { value: rEsp.matriz }, hay: { value: 1 } }, vertexShader: 'uniform mat4 m; varying vec4 v; varying vec2 u; void main() { u = uv; v = m * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D t; uniform float hay; varying vec4 v; varying vec2 u; void main() { vec3 c = texture2DProj(t, v).rgb * vec3(.80, .88, .92); gl_FragColor = vec4(mix(vec3(.02, .045, .065), c, hay), 1.); }' });

  /* ── El cartel ── */
  const cartelC = document.createElement('canvas'); cartelC.width = 2048; cartelC.height = 512; const texCartel = new T.CanvasTexture(cartelC); texCartel.colorSpace = T.SRGBColorSpace; texCartel.anisotropy = 8;
  let pintado = ''; const pintarCartel = ({ gim, acento }) => { const clave = `${gim}|${acento}|${document.fonts.check('600 20px Poppins')}`; if (clave === pintado) return; pintado = clave; const x = cartelC.getContext('2d'); x.clearRect(0, 0, 2048, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 250px Poppins, sans-serif'; const s = lim(Math.floor((250 * 1900) / Math.max(1, x.measureText(gim).width)), 60, 250); x.font = `600 ${s}px Poppins, sans-serif`; x.shadowColor = acento; x.shadowBlur = 46; x.fillStyle = acento; x.globalAlpha = 0.55; x.fillText(gim, 1024, 262); x.globalAlpha = 1; x.shadowBlur = 16; x.fillStyle = '#ffffff'; x.fillText(gim, 1024, 256); x.shadowBlur = 0; texCartel.needsUpdate = true; };
  const matCartel = new T.MeshBasicMaterial({ map: texCartel, transparent: true, depthWrite: false }); const matHalo = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: lienzo(256, 128, (x, w, h) => { const q = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(0.35, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.setTransform(1, 0, 0, 0.5, 0, h / 4); x.fillStyle = q; x.fillRect(0, -h, w, h * 4); }) });

  /* ── Las piezas chicas: se juntan en una malla por grupo y por material ── */
  const Y3 = V(0, 1, 0); const m3 = new T.Matrix3();
  const ejeDe = (q, w, h, d) => { const p = q.attributes.position.array; const e = w >= h && w >= d ? 0 : h >= d ? 1 : 2; const c = new Float32Array(p); const r = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { c[i + e] = 0; r[i + e] = 1; } q.setAttribute('corre', new T.BufferAttribute(c, 3)); q.setAttribute('dir', new T.BufferAttribute(r, 3)); };
  const pend = new Map();
  /** Suma una figura a un grupo, puesta con `mt`. */
  const mete = (gr, q, m, mt = null) => { if (mt) { q.applyMatrix4(mt); if (m.esLinea) { m3.setFromMatrix4(mt); for (const a of ['corre', 'dir']) q.attributes[a].applyMatrix3(m3); } } if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); if (!pend.has(gr)) pend.set(gr, new Map()); const l = pend.get(gr); if (!l.has(m)) l.set(m, []); l.get(m).push(q); };
  const caja = (gr, w, h, d, m, x, y, z, mt = null) => { const q = new T.BoxGeometry(w, h, d); if (m.esLinea) ejeDe(q, w, h, d); q.translate(x, y, z); mete(gr, q, m, mt); };
  /** Una barra de sección `w` × `h` entre dos puntos. */
  const barra = (gr, a, b, w, h, m, mt = null) => { const [A, B] = [V(...a), V(...b)]; const X = B.clone().sub(A); const L = X.length(); if (L < 0.005) return; X.divideScalar(L); const Z = Math.abs(X.y) > 0.98 ? V(0, 0, 1) : X.clone().cross(Y3).normalize(); const q = new T.BoxGeometry(L, h, w); if (m.esLinea) ejeDe(q, L, h, w); const mm = new T.Matrix4().makeBasis(X, Z.clone().cross(X).normalize(), Z).setPosition(A.add(B).multiplyScalar(0.5)); mete(gr, q, m, mt ? mm.premultiply(mt) : mm); };
  const tubo = (gr, a, b, r, m, mt = null, lados = 10) => { const [A, B] = [V(...a), V(...b)]; const d = B.clone().sub(A); const L = d.length(); const mm = new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(Y3, d.divideScalar(L)), V(1, 1, 1)); mete(gr, new T.CylinderGeometry(r, r, L, lados, 1), m, mt ? mm.premultiply(mt) : mm); };
  /** Una placa plana de cuatro puntas, de los dos lados. */
  const placa = (gr, l, m, mt = null) => { const q = new T.BufferGeometry(); const [a, b, c] = l.slice(0, 3).map((p) => V(...p)); const n = b.sub(a).cross(c.sub(a)).normalize(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(l.flat()), 3)); q.setAttribute('normal', new T.BufferAttribute(new Float32Array(l.flatMap(() => n.toArray())), 3)); q.setIndex(l.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); mete(gr, q, m, mt); };
  const juntar = () => { for (const [p, q] of pend) for (const [m, l] of q) { const n = l.reduce((a, x) => a + x.attributes.position.count, 0); const I = []; const G = new T.BufferGeometry(); let o = 0; for (const x of l) { for (const i of x.index.array) I.push(i + o); o += x.attributes.position.count; } for (const a of ['position', 'normal', ...(m.esLinea ? ['corre', 'dir'] : [])]) { const A = new Float32Array(n * 3); o = 0; for (const x of l) { A.set(x.attributes[a].array, o); o += x.attributes[a].array.length; } G.setAttribute(a, new T.BufferAttribute(A, 3)); } for (const x of l) x.dispose(); G.setIndex(I); p.add(new T.Mesh(G, m)); } pend.clear(); };
  const limpia = (o) => { o.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.material?.uniforms?.uLuz) q.material.dispose(); }); o.clear(); };

  /* ── Las superficies grandes: cada una sabe qué lugar ocupa en su mapa de luz (`plano`) ── */
  const geo = (pos, nor, pla, idx) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); q.setAttribute('plano', new T.BufferAttribute(new Float32Array(pla), 2)); q.setAttribute('uv', q.attributes.plano); q.setIndex(idx); return q; };
  /** Un piso o un techo con la forma de la planta. `arriba`: mira para arriba. */
  const losaG = (P, huecos, y, arriba) => { const V2 = (l) => l.map(([x, z]) => new T.Vector2(x, z)); const [c, h] = [V2(P), huecos.map(V2)]; const pts = [...c, ...h.flat()]; const idx = []; for (const [a, b, d] of T.ShapeUtils.triangulateShape(c, h)) { const [p, q, r] = [pts[a], pts[b], pts[d]]; const s = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); if (Math.abs(s) < 1e-7) continue; if (s > 0 === arriba) idx.push(a, d, b); else idx.push(a, b, d); } return geo(pts.flatMap((p) => [p.x, y, p.y]), pts.flatMap(() => [0, arriba ? 1 : -1, 0]), pts.flatMap((p) => [p.x / S.W + 0.5, 0.5 - p.y / S.D]), idx); };
  /** Pedazos de una pared: `[desde, hasta, de abajo, a arriba]`, en metros desde su punta izquierda. */
  const murosG = (w, l, z = 0) => { const [pos, nor, pla, idx] = [[], [], [], []]; for (const [x0, x1, y0, y1] of l) { if (x1 - x0 < 0.004 || y1 - y0 < 0.004) continue; const o = pos.length / 3; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { pos.push(w.a[0] + w.u[0] * x + w.n[0] * z, y, w.a[1] + w.u[1] * x + w.n[1] * z); nor.push(w.n[0], 0, w.n[1]); pla.push(x / w.L, y / S.A); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } return geo(pos, nor, pla, idx); };
  /** Lo que queda de un rectángulo de pared al sacarle otros. */
  const menos = (r, l) => { let q = [r]; for (const [a0, a1, b0, b1] of l) q = q.flatMap(([x0, x1, y0, y1]) => { if (a0 >= x1 || a1 <= x0 || b0 >= y1 || b1 <= y0) return [[x0, x1, y0, y1]]; const [cx0, cx1] = [Math.max(x0, a0), Math.min(x1, a1)]; return [[x0, cx0, y0, y1], [cx1, x1, y0, y1], [cx0, cx1, y0, Math.max(y0, b0)], [cx0, cx1, Math.min(y1, b1), y1]].filter((k) => k[1] - k[0] > 0.004 && k[3] - k[2] > 0.004); }); return q; };

  /** Parte una figura con un plano horizontal: [lo de abajo, lo de arriba]; `null` si de ese lado no queda nada. */
  const partida = (G, y) => {
    G.computeBoundingBox(); if (G.boundingBox.max.y <= y + 1e-3) return [G, null]; if (G.boundingBox.min.y >= y - 1e-3) return [null, G];
    const at = Object.entries(G.attributes); const kp = at.findIndex(([k]) => k === 'position'); const ix = G.index.array; const sal = [0, 1].map(() => at.map(() => [])); const punto = (i) => at.map(([, a]) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)));
    for (let t = 0; t < ix.length; t += 3) {
      const tri = [punto(ix[t]), punto(ix[t + 1]), punto(ix[t + 2])]; const h = tri.map((v) => v[kp][1] - y);
      for (const k of [0, 1]) { const den = (v) => (k ? v > 0 : v <= 0); const pol = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (den(h[i])) pol.push(tri[i]); if (h[i] * h[j] < 0) { const r = h[i] / (h[i] - h[j]); pol.push(tri[i].map((c, a) => c.map((v, e) => v + (tri[j][a][e] - v) * r))); } } for (let i = 1; i + 1 < pol.length; i++) for (const v of [pol[0], pol[i], pol[i + 1]]) v.forEach((c, a) => sal[k][a].push(...c)); }
    }
    G.dispose(); return sal.map((l) => { if (!l[kp].length) return null; const n = new T.BufferGeometry(); at.forEach(([k, a], i) => n.setAttribute(k, new T.BufferAttribute(new Float32Array(l[i]), a.itemSize))); n.setIndex([...Array(l[kp].length / 3).keys()]); return n; });
  };

  /**
   * Una ventana en su hueco: el espesor de la pared, del color de la pared; el marco, fino y metido para adentro; los parantes, el vidrio y, si no
   * llega al piso, su alféizar. `mt` lleva a la pared.
   */
  const ventana = (gr, [x0, x1, y0, y1], mt, alta, canto = M.canto) => {
    const [G, H, Z] = [0.05, 0.15, -0.12]; const [w, h] = [x1 - x0, y1 - y0]; const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]; const [iw, ih] = [w - 2 * G, h - 2 * G]; const e = 0.012;
    for (const y of alta ? [y1 - e / 2] : [y0 + e / 2, y1 - e / 2]) caja(gr, w, e, H, canto, cx, y, -H / 2, mt); for (const x of [x0 + e / 2, x1 - e / 2]) caja(gr, e, h, H, canto, x, cy, -H / 2, mt); if (alta) caja(gr, w + 0.1, 0.034, H + 0.075, canto, cx, y0 - 0.005, (0.075 - H) / 2, mt);
    for (const y of [y0 + G / 2, y1 - G / 2]) caja(gr, w, G, 0.06, M.marco, cx, y, Z, mt); for (const x of [x0 + G / 2, x1 - G / 2]) caja(gr, G, ih, 0.06, M.marco, x, cy, Z, mt);
    const n = Math.max(1, Math.round(iw / 1.35)); for (let k = 1; k < n; k++) caja(gr, 0.036, ih, 0.05, M.marco, x0 + G + (iw * k) / n, cy, Z, mt); if (ih > 1.95) caja(gr, iw, 0.036, 0.05, M.marco, cx, y1 - Math.min(0.62, ih * 0.28), Z, mt);
    placa(gr, [[x0 + G, y0 + G, Z], [x1 - G, y0 + G, Z], [x1 - G, y1 - G, Z], [x0 + G, y1 - G, Z]], M.vidrio, mt);
  };
  /**
   * Las columnas de un piso, en una sola malla y con un solo mapa de luz: a cada una le tocan 18 puntos a lo ancho (16 a su alrededor, y uno de más de
   * cada lado para que no se note la costura) y 12 a lo alto.
   */
  const columnas = (p, l, base, filo) => {
    const gr = new T.Group(); const altas = []; gr.userData = { p, filo: new T.Group(), col: true, corta: (y, donde) => { for (const [c, f] of altas) if (y < c.hasta - 0.1) f(y, donde); } }; gr.name = 'columnas-' + p; g.add(gr); S.columnas.push(gr); const [NU, NV] = [18, 12]; const an = l.length * NU;
    const cuadrada = (c, f, q) => { const r = c.g / 2; const [nx, nz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][f]; const k = q * 2 - 1; return [c.x + nx * r + nz * r * k, c.z + nz * r - nx * r * k, nx, nz]; };
    /** El punto de la columna `c` que le toca al texel `t`: [x, z, para dónde mira]. */
    const alrededor = (c, t) => { if (c.f === 'cuadrada') { const i = lim(t - 1, 0, 15); return cuadrada(c, Math.floor(i / 4), (i % 4) / 3); } const a = ((t - 0.5) / 16) * PI * 2; const [s, co] = [Math.sin(a), Math.cos(a)]; return [c.x + (s * c.g) / 2, c.z + (co * c.g) / 2, s, co]; };
    const cual = (u) => { const t = Math.min(an - 1, Math.floor(u * an)); return [l[Math.floor(t / NU)], t % NU]; }; const luz = mapaLuz('columnas-' + p, an, NV, (u, v) => { const [c, t] = cual(u); const [x, z, nx, nz] = alrededor(c, t); return [x + nx * 0.02, c.y + v * (c.hasta - c.y), z + nz * 0.02]; }, (u) => { const [c, t] = cual(u); const [, , nx, nz] = alrededor(c, t); return [nx, 0, nz]; }, base, (u, v) => { const [c] = cual(u); const h = c.hasta - c.y; return filo(v * h) * filo((1 - v) * h); });
    const [pos, nor, pla, idx] = [[], [], [], []]; const cara = (a, b, ua, ub, c, i) => { const o = pos.length / 3; for (const [q, u, v] of [[a, ua, 0], [b, ub, 0], [b, ub, 1], [a, ua, 1]]) { pos.push(q[0], v ? c.hasta : c.y, q[1]); nor.push(q[2], 0, q[3]); pla.push((i * NU + 1 + u) / an, v); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    l.forEach((c, i) => {
      const r = c.g / 2; const borde = []; if (c.f === 'cuadrada') for (let f = 0; f < 4; f++) { const [a, b] = [cuadrada(c, f, 0), cuadrada(c, f, 1)]; cara(a, b, f * 4 + 0.5, f * 4 + 3.5, c, i); borde.push([a[0], a[1]]); } else { const N = 28; const en = (k) => { const a = (k / N) * PI * 2; return [c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, Math.sin(a), Math.cos(a)]; }; for (let k = 0; k < N; k++) { cara(en(k), en(k + 1), (k / N) * 16, ((k + 1) / N) * 16, c, i); borde.push(en(k)); } }
      /* El zócalo, el aro de luz de arriba y la tapa, que se ve en la maqueta y en el plano. */
      const aro = (y, m, w, h, donde = gr) => { const f = 1 + (w / 2 + 0.002) / r; const q = borde.map(([x, z]) => [c.x + (x - c.x) * f, y, c.z + (z - c.z) * f]); q.forEach((a, k) => { const b = q[(k + 1) % q.length]; const s = c.f === 'cuadrada' ? w / 2 / Math.hypot(b[0] - a[0], b[2] - a[2]) : 0.03; barra(donde, a.map((v, e) => v - (b[e] - v) * s), b.map((v, e) => v + (v - a[e]) * s), w, h, m); }); };
      const tapa = (y, donde) => { const q = new T.BufferGeometry(); const n = borde.length; q.setAttribute('position', new T.BufferAttribute(new Float32Array([c.x, y, c.z, ...borde.flatMap(([x, z]) => [x, y, z])]), 3)); q.setAttribute('normal', new T.BufferAttribute(new Float32Array(Array.from({ length: n + 1 }, () => [0, 1, 0]).flat()), 3)); q.setIndex(Array.from({ length: n }, (_, k) => [0, 1 + k, 1 + ((k + 1) % n)]).flat()); mete(donde, q, M.losa); };
      aro(c.y + 0.055, M.marco, 0.024, 0.11); aro(c.hasta - 0.09, M.cian, 0.02, 0.02); tapa(c.hasta - 0.004, gr); altas.push([c, (y, donde) => { tapa(y - 0.001, donde); aro(y - 0.012, M.cian, 0.02, 0.02, donde); }]);
    });
    /* La sombra del pie de cada una, todas en una malla. */
    { const [ps, uv, ix] = [[], [], []]; for (const c of l) { const R = c.g * 1.05 + 0.12; const o = ps.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ps.push(c.x + a * R, c.y + 0.004, c.z + b * R); uv.push((a + 1) / 2, (b + 1) / 2); } ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(ps), 3)); q.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); q.setIndex(ix); const o = new T.Mesh(q, M.apoyo); o.renderOrder = 4; gr.add(o); }
    const o = new T.Mesh(geo(pos, nor, pla, idx), superficie({ color: S.ed.color ? tinta(S.ed.color) : S.noche ? '#2b526c' : '#e8eef4' }, { luz, sombra: 0.4 })); o.receiveShadow = true; gr.add(o); gr.add(gr.userData.filo); S.bandas.push(gr); return gr;
  };

  /**
   * Los muros de adentro de un piso. Cada uno tiene sus dos caras, con su mapa de luz; lo demás (cantos, marcos, vidrios, líneas) se junta. Están partidos a
   * media altura: mirando desde arriba queda la parte de abajo, con su tapa, y se ve lo que hay adentro.
   */
  const muros = (p, l, base, filo) => {
    const grupoM = (n, extra) => { const q = new T.Group(); q.name = n + p; q.userData = { p, filo: new T.Group(), ...extra }; g.add(q); q.add(q.userData.filo); S.bandas.push(q); return q; }; const techo = Math.max(...l.map((m) => m.techo)); const medio = new T.Group();
    const gb = grupoM('muros-', { medio, hasta: techo }); gb.add(medio); const tapas2 = []; const ga = grupoM('muros-altos-', { alto: techo, col: true, corta: (y, donde) => { for (const f of tapas2) f(y, donde); } }); S.columnas.push(ga);
    for (const m of l) {
      const { L, u, n, g: G, y, corte: C, tramos: TR, huecos } = m; const mt = new T.Matrix4().makeBasis(V(u[0], 0, u[1]), Y3, V(n[0], 0, n[1])).setPosition(m.a[0], 0, m.a[1]); const hex = m.col ?? S.ed.color ?? null; const canto = cantoDe(hex); const TT = TR.map(([a, b, t], i) => [i ? a : a - m.cierra[0], i === TR.length - 1 ? b + m.cierra[1] : b, t]); const R = huecos.map((o) => o.r); const [k0, k1] = [TT[0][0], TT.at(-1)[1]];
      const parte = ([a, b, y0, y1]) => [[gb, [a, b, y0, Math.min(y1, C)]], [ga, [a, b, Math.max(y0, C), y1]]].filter(([, r]) => r[3] - r[2] > 0.004 && r[1] - r[0] > 0.004); const bloque = (r, d, mat, z = 0) => { for (const [gr, [a, b, y0, y1]] of parte(r)) caja(gr, b - a, y1 - y0, d, mat, (a + b) / 2, (y0 + y1) / 2, z, mt); };
      const lleno = TT.flatMap(([a, b, t]) => menos([a, b, y, t], R)); const altoEn = (k) => TR.find((t) => k <= t[1] + 1e-6)?.[2] ?? TR.at(-1)[2]; const pasos = huecos.filter((o) => o.q === 'paso').map((o) => o.r);
      const cristal = ([a, b, y0, y1]) => { for (const [gr, [x0, x1, h0, h1]] of parte([a, b, y0, y1])) placa(gr, [[x0, h0, 0], [x1, h0, 0], [x1, h1, 0], [x0, h1, 0]], M.cristal, mt); };
      if (m.m === 'vidrio') {
        const d = Math.min(G, 0.09); const pie = m.pies[0]; for (const [a, b, h] of pie) for (const [x0, x1] of PLANTA.quedan(b - a, pasos.map((r) => [r[0] - a, r[1] - a]))) bloque([a + x0, a + x1, y + h, y + h + 0.06], d, M.marco); for (const [a, b, t] of TT) bloque([a, b, t - 0.06, t], d, M.marco);
        const xs = [k0 + 0.02, k1 - 0.02, ...R.flatMap((r) => [r[0], r[1]])].sort((a, b) => a - b); const post = [...xs]; for (let i = 0; i + 1 < xs.length; i++) { const w = xs[i + 1] - xs[i]; if (R.some((r) => (xs[i] + xs[i + 1]) / 2 > r[0] && (xs[i] + xs[i + 1]) / 2 < r[1])) continue; const nn = Math.max(1, Math.round(w / 1.25)); for (let j = 1; j < nn; j++) post.push(xs[i] + (w * j) / nn); } for (const x of post) bloque([x - 0.02, x + 0.02, y, altoEn(x)], d, M.marco);
        for (const r of lleno) cristal(r); for (const o of huecos) { if (o.r[3] < altoEn(o.r[0]) - 0.02) bloque([o.r[0], o.r[1], o.r[3] - 0.04, o.r[3]], d, M.marco); if (o.q === 'ventana') { bloque([o.r[0], o.r[1], o.r[2], o.r[2] + 0.04], d, M.marco); cristal(o.r); } }
      } else {
        for (const s of [0, 1]) {
          const w = s ? { a: m.b, u: [-u[0], -u[1]], n: [-n[0], -n[1]], L } : { a: m.a, u, n, L }; const A = S.A; const pega = s ? [m.pb, m.pa] : [m.pa, m.pb]; const luz = mapaLuz(`muro-${m.id}-${s}`, lim(Math.round(L * 3.6), 6, 56), 30, (a, b) => [w.a[0] + w.u[0] * a * L + w.n[0] * (G / 2 + 0.03), b * A, w.a[1] + w.u[1] * a * L + w.n[1] * (G / 2 + 0.03)], [w.n[0], 0, w.n[1]], base, (a, b) => (pega[0] ? filo(a * L) : 1) * (pega[1] ? filo((1 - a) * L) : 1) * filo(Math.max(0, b * A - y)) * filo(Math.max(0, m.techo - b * A)));
          const mat = superficie({ color: tinta(hex) }, { luz, sombra: 0.4 }); for (const gr of [gb, ga]) { const r = lleno.flatMap((q) => parte(q).filter(([x]) => x === gr).map(([, x]) => (s ? [L - x[1], L - x[0], x[2], x[3]] : x))); if (!r.length) continue; const o = new T.Mesh(murosG(w, r, G / 2), mat); o.receiveShadow = true; o.name = 'muro'; gr.add(o); }
        }
        const e = 0.012; const d = G - 0.004; bloque([k0, k0 + e, y, TT[0][2]], d, canto); bloque([k1 - e, k1, y, TT.at(-1)[2]], d, canto); for (let i = 0; i + 1 < TT.length; i++) { const [a, b] = [TT[i][2], TT[i + 1][2]]; bloque(a > b ? [TT[i][1] - e, TT[i][1], b, a] : [TT[i][1], TT[i][1] + e, a, b], d, canto); } for (const [a, b, t] of TT) if (m.h) bloque([a - 0.01, b + 0.01, t, t + 0.022], G + 0.026, M.marco); else bloque([a, b, t - e, t - 0.002], d, canto);
        for (const o of huecos) { const [a, b, y0, y9] = o.r; const top = altoEn((a + b) / 2); const y1 = Math.min(y9, top); const f = 0.035; const D2 = G + 0.026; bloque([a, a + f, y0, y1], D2, M.marco); bloque([b - f, b, y0, y1], D2, M.marco); if (y9 < top - 0.02) bloque([a + f, b - f, y1 - f, y1], D2, M.marco); if (o.q === 'ventana') { bloque([a + f, b - f, y0, y0 + f], D2 + 0.02, M.marco); cristal([a + f, b - f, y0 + f, y1 - f]); const k = Math.max(1, Math.round((b - a) / 1.4)); for (let i = 1; i < k; i++) bloque([a + ((b - a) * i) / k - 0.014, a + ((b - a) * i) / k + 0.014, y0, y1], 0.04, M.marco); } }
        for (const s of [0, 1]) { const z = (s ? -1 : 1) * (G / 2 + 0.008); for (const [a, b, h] of m.pies[s]) for (const [x0, x1] of PLANTA.quedan(b - a, pasos.map((r) => [r[0] - a, r[1] - a]))) bloque([a + x0, a + x1, y + h + 0.04, y + h + 0.06], 0.016, M.cian, z); if (!m.h) for (const [a, b, t] of TT) for (const [x0, x1] of PLANTA.quedan(b - a, R.filter((r) => r[3] > t - 0.1).map((r) => [r[0] - a, r[1] - a]))) bloque([a + x0, a + x1, t - 0.1, t - 0.08], 0.016, M.cian, z); }
      }
      /* La tapa donde se lo ve cortado: a media altura y, si pasa de largo, a la altura de cada entrepiso. */
      const tapa = (h, donde) => { const d = m.m === 'vidrio' ? Math.min(G, 0.09) : G; for (const [a, b, t] of TT) { if (t < h + 0.03) continue; for (const [x0, x1] of PLANTA.quedan(b - a, R.filter((r) => r[2] < h && r[3] > h).map((r) => [r[0] - a, r[1] - a]))) { caja(donde, x1 - x0, 0.01, d, M.losa, a + (x0 + x1) / 2, h - 0.003, 0, mt); for (const s of [-1, 1]) caja(donde, x1 - x0, 0.014, 0.014, M.cian, a + (x0 + x1) / 2, h, s * (d / 2 - 0.004), mt); } } }; tapa(C, medio); tapas2.push(tapa);
    }
  };

  /** Un color de pared, como se ve a esta hora: de noche hay mucha menos luz que pintura blanca. Sin color, el del salón. */
  const tinta = (hex) => (!hex ? (S.noche ? '#1f435c' : '#e8eef4') : S.noche ? '#' + new T.Color(hex).multiplyScalar(0.3).getHexString() : hex);
  /** El material del espesor de la pared, de su mismo color. */
  const cantos = new Map(); const cantoDe = (hex) => { if (!hex) return M.canto; const c = tinta(hex); if (!cantos.has(c)) cantos.set(c, estandar({ color: c, roughness: 0.75 })); return cantos.get(c); };
  /** La textura de un tipo de piso. De noche, la misma, más oscura y más fría. */
  const TEX = {}; const texDe = (m) => { const t = (TEX[(S.noche ? 'n-' : 'd-') + m] ??= m === 'caucho' ? (S.noche ? texPiso() : texPisoClaro()) : lienzo(1024, 1024, (x, w, h) => { MATERIALES[m].pinta(x, azar(11)); if (S.noche) { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#7f8c9b'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; } }, { rep: [1, 1] })); t.repeat.set(S.W / 2, S.D / 2); return t; };
  /**
   * Una zona. Al ras es otro piso apoyado sobre el de abajo: comparte su luz y su reflejo, y se esconde con él. Una tarima tiene su frente, su borde con la
   * línea de luz y, si hace falta, los escalones o la rampa.
   */
  const zona = (z, y, luz, piso, donde, i) => {
    if (z.forma) { const de = MATERIALES[z.m]; const mat = superficie({ map: texDe(z.m) }, { luz, refl: null, sombra: S.noche ? 0.52 : 0.42, brillo: de.b }); const paso = z.h / z.n;
      for (const q of [{ h: z.h, P: z.forma.alta, frente: z.forma.frente }, ...z.forma.pasos]) {
        for (const P of q.L ?? [q.P]) { const o = new T.Mesh(losaG(P, [], y + q.h, true), mat); o.receiveShadow = true; o.name = 'desnivel'; donde.add(o); }
        for (const [a, b, n = z.forma.n] of q.frente) { const f = (k, h, d) => [k[0] - n[0] * d, y + h, k[1] - n[1] * d]; barra(donde, f(a, q.h - paso / 2 - 0.004, 0.02), f(b, q.h - paso / 2 - 0.004, 0.02), 0.04, paso - 0.008, M.losa); barra(donde, f(a, q.h - 0.012, 0.03), f(b, q.h - 0.012, 0.03), 0.06, 0.028, M.marco); barra(donde, f(a, q.h - 0.045, 0), f(b, q.h - 0.045, 0), 0.012, 0.012, M.cian); }
      } return; }
    const F = [[z.x - z.w / 2, z.z - z.d / 2], [z.x + z.w / 2, z.z - z.d / 2], [z.x + z.w / 2, z.z + z.d / 2], [z.x - z.w / 2, z.z + z.d / 2]]; const alta = z.h > 0.02; const de = MATERIALES[z.m]; const mat = superficie({ map: texDe(z.m) }, { luz, refl: alta ? null : rPiso, sombra: S.noche ? 0.52 : 0.42, brillo: de.b });
    const o = new T.Mesh(losaG(F, [], y + (alta ? z.h : 0.0045 + i * 0.0006), true), mat); o.receiveShadow = true; o.name = 'zona'; if (!alta) { mat.uniforms.uHay = piso.mat.uniforms.uHay; mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -4 - i; piso.malla.add(o); return; } donde.add(o);
    caja(donde, z.w - 0.02, z.h - 0.006, z.d - 0.02, M.losa, z.x, y + (z.h - 0.006) / 2, z.z); const canto = [[F[0], F[1]], [F[1], F[2]], [F[2], F[3]], [F[3], F[0]]]; const [cx, cz] = [z.x, z.z]; const a = z.acceso;
    for (const [p, q] of canto) { const m = [(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cz]; const l = Math.hypot(...m); const n = [m[0] / l, m[1] / l]; const f = (k, h, d) => [k[0] + n[0] * d, y + h, k[1] + n[1] * d]; barra(donde, f(p, z.h - 0.017, -0.02), f(q, z.h - 0.017, -0.02), 0.045, 0.04, M.marco); if (z.h > 0.09) barra(donde, f(p, z.h - 0.055, 0), f(q, z.h - 0.055, 0), 0.016, 0.016, M.cian); }
    if (!a) return; const mt = new T.Matrix4().makeRotationY((z.l * PI) / 2).setPosition(cx + a.u[0] * a.borde, y, cz + a.u[1] * a.borde);
    if (a.rampa) { const s = new T.Shape([new T.Vector2(0, 0), new T.Vector2(a.largo, 0), new T.Vector2(0, z.h)]); const q = new T.ExtrudeGeometry(s, { depth: a.an, bevelEnabled: false }); q.rotateY(-PI / 2); q.translate(a.an / 2, 0, 0); mete(donde, q, M.rampa, mt); for (const l of [-1, 1]) barra(donde, [l * (a.an / 2 - 0.02), z.h + 0.004, 0], [l * (a.an / 2 - 0.02), 0.008, a.largo], 0.03, 0.012, M.cian, mt); return; }
    for (let k = 1; k <= a.n; k++) { const h = (z.h * k) / (a.n + 1); const c = (a.n - k + 0.5) * ZONA.huella; caja(donde, a.an, h - 0.004, ZONA.huella, M.losa, 0, (h - 0.004) / 2, c, mt); caja(donde, a.an, 0.03, ZONA.huella, M.rampa, 0, h - 0.013, c, mt); caja(donde, a.an - 0.06, 0.012, 0.012, M.cian, 0, h - 0.045, c + ZONA.huella / 2, mt); }
  };

  /** Rehace todo el edificio. `ed` es su descripción; en rápido no se recalcula la luz: es para mientras se arrastra una pared. */
  const rehacer = ({ ed, noche = 1, gim = 'Tu gimnasio', acento = '#27d5f9' }, { rapido: r0 = false } = {}) => {
    rapido = r0; limpia(g); const { P, T: Tp, A, alto, puerta, niveles } = ed; const bx = PLANTA.caja(P); const [W, D] = [bx.x1 - bx.x0, bx.z1 - bx.z0]; Object.assign(S, { W, D, A, alto, noche, P, ed, espejos: [], listaEspejos: [], espejo: null, pisos: [], niveles: [], bandas: [], columnas: [] }); const cols = ed.columnas ?? []; if (!rapido) { for (const k of [...guardada.keys()]) if ((/^pared/.test(k) && +k.split('-')[1] >= P.length) || (/^columnas/.test(k) && !cols.some((c) => c.p === +k.split('-')[1])) || (/^muro/.test(k) && !(ed.muros ?? []).some((m) => m.id === +k.split('-')[1]))) { guardada.get(k).dispose(); guardada.delete(k); } }
    const ac = new T.Color(acento); const blanco = new T.Color(noche ? '#e9f3ff' : '#fff6ea'); const pared = PLANTA.paredes(P); const c0 = PLANTA.centro(P, cols.filter((c) => !c.p).map((c) => puntasCol(c, 0.1))); S.sonda = [c0.x, 1.6, c0.z]; const doble = A > alto + 1;
    PINTURA.CAJA.uCajaMin.value.set(-W / 2, 0, -D / 2); PINTURA.CAJA.uCajaMax.value.set(W / 2, A, D / 2); PINTURA.CAJA.uCajaC.value.set(...S.sonda);
    M.led.color.copy(blanco).multiplyScalar(noche ? 4.6 : 2.6); M.cian.color.copy(ac).multiplyScalar(noche ? 2.6 : 1.1); M.borde.color.copy(M.cian.color); M.losa.color.set(noche ? '#0c1a27' : '#c9d3dc'); M.base.color.copy(M.losa.color); M.marco.color.set(noche ? '#131b24' : '#3b4754'); M.canto.color.set(noche ? '#1f435c' : '#eef3f8'); M.ducto.color.set(noche ? '#2b343d' : '#b9c2ca'); M.cristal.opacity = noche ? 0.13 : 0.2;
    tapas = niveles.map((n) => ({ y: n.y - LOSA / 2, P: n.P, huecos: n.huecos, caja: PLANTA.caja(n.P) }));

    /* Las luces: líneas a lo largo del salón, cortadas con la forma de la planta; debajo de cada entrepiso, las suyas; el color, en los bordes. */
    S.luces = []; const filas = Math.max(2, Math.round(W / 2.9)); const lineas = []; const altoLuz = A - 0.5; const fz = ((A - 0.5) / 3.2) ** 0.9;
    for (let i = 0; i < filas; i++) { const x = -W / 2 + (W * (i + 0.5)) / filas; for (const [z0, z1] of PLANTA.cortes(P, x)) { const [a, b] = [z0 + 0.8, z1 - 0.8]; if (b - a > 1.1) { lineas.push({ x, a, b, y: altoLuz, p: null }); S.luces.push({ a: [x, altoLuz, a], b: [x, altoLuz, b], i: (noche ? 5.2 : 3.4) * (b - a) * 0.5 * fz, c: blanco, n: Math.ceil((b - a) / 1.1), dir: [0, -1, 0] }); } } }
    for (const n of niveles) { const c = PLANTA.caja(n.P); const f = Math.max(1, Math.round((c.x1 - c.x0) / 2.6)); for (let i = 0; i < f; i++) { const x = c.x0 + ((c.x1 - c.x0) * (i + 0.5)) / f; for (const [z0, z1] of PLANTA.cortes(n.P, x)) { const oc = n.huecos.flatMap((h) => PLANTA.cortes(h, x)).map(([a, b]) => [a - z0 - 0.15, b - z0 + 0.15]); for (const [a0, b0] of PLANTA.quedan(z1 - z0, oc)) { const [a, b] = [z0 + a0 + 0.55, z0 + b0 - 0.55]; if (b - a < 0.8) continue; const y = n.y - LOSA - 0.025; lineas.push({ x, a, b, y, p: n.p }); S.luces.push({ a: [x, y - 0.02, a], b: [x, y - 0.02, b], i: (noche ? 4.6 : 3.2) * (b - a) * 0.5, c: blanco, n: Math.ceil((b - a) / 1.1), dir: [0, -1, 0] }); } } } }
    if (noche) for (const w of pared) { const e = (d, y) => [[w.a[0] + w.n[0] * d, y, w.a[1] + w.n[1] * d], [w.b[0] + w.n[0] * d, y, w.b[1] + w.n[1] * d]]; const [a, b] = Tp[w.i].t === 'espejo' ? e(0.05, 2.66) : e(0.05, A - 0.1); S.luces.push({ a, b, i: 0.4 * w.L, c: ac, n: Math.max(3, Math.round(w.L * 0.8)) }); }
    for (const w of pared) if (/ventanal|vidrio/.test(Tp[w.i].t)) for (const y of doble ? [1.7, A * 0.62] : [1.7]) { const f = (k) => [w.a[0] + w.u[0] * k + w.n[0] * 0.1, y, w.a[1] + w.u[1] * k + w.n[1] * 0.1]; S.luces.push({ a: f(0.5), b: f(w.L - 0.5), i: (noche ? 0.55 : 7.5) * w.L * 0.16, c: new T.Color(noche ? '#5a8fb5' : '#eaf5ff'), n: Math.max(3, Math.round(w.L * 0.7)), dir: [w.n[0], 0, w.n[1]] }); }
    const base0 = (p) => (p ? niveles[p - 1]?.y ?? 0 : 0); for (const w of pared) for (const o of Tp[w.i].v ?? []) { const y = base0(o.p) + o.y; const f = (k, d, h) => [w.a[0] + w.u[0] * k + w.n[0] * d, h, w.a[1] + w.u[1] * k + w.n[1] * d]; const m = o.w * 0.36; if (o.q === 'ventana') S.luces.push({ a: f(o.k - m, 0.1, y + o.h * 0.55), b: f(o.k + m, 0.1, y + o.h * 0.55), i: (noche ? 0.55 : 7.5) * 0.058 * o.w * o.h, c: new T.Color(noche ? '#5a8fb5' : '#eaf5ff'), n: Math.max(2, Math.round(o.w * 0.9)), dir: [w.n[0], 0, w.n[1]] }); else if (noche) S.luces.push({ a: f(o.k - m, 0.08, y + o.h + 0.07), b: f(o.k + m, 0.08, y + o.h + 0.07), i: 0.3 * o.w, c: ac, n: Math.max(2, Math.round(o.w * 0.8)) }); }
    /* En la doble altura cuelgan dos aros de luz, concéntricos: el dial de BE. */
    let aros = null; if (niveles.length) { const v = PLANTA.centro(P, niveles.map((n) => n.P)); if (v.r > 1.5) { const R = Math.min(2.7, v.r * 0.7); aros = [{ x: v.x, z: v.z, R, y: A - 1.35, m: M.led }, { x: v.x, z: v.z, R: R * 0.62, y: A - 1.85, m: M.cian }]; for (const o of aros) for (let i = 0; i < 12; i++) { const t = (i / 12) * PI * 2; const p = [o.x + Math.cos(t) * o.R, o.y, o.z + Math.sin(t) * o.R]; S.luces.push({ a: p, b: p, i: o.m === M.led ? (noche ? 0.95 : 0.5) * o.R * 0.5 : 0.28 * o.R, c: o.m === M.led ? blanco : ac, n: 1 }); } } }
    repartir(); const base = noche ? [0.32, 0.46, 0.62] : [1.9, 2.0, 2.1]; const filo = (d) => 1 - 0.42 * Math.exp(-d / 0.32); const nw = lim(Math.round(W * 3.6), 36, 104); const nd = lim(Math.round(D * 3.6), 30, 84);

    /* Los pisos. */
    const PA = {}; const grupo = (k, ve) => { const q = new T.Group(); q.userData.ve = ve; g.add(q); PA[k] = q; return q; };
    const enPlanta = (y) => (u, v) => [(u - 0.5) * W, y, (0.5 - v) * D]; const g0 = new T.Group(); g.add(g0);
    const suelo = (p, Q, huecos, y, donde) => { const mias = cols.filter((c) => c.p === p); const zs = (ed.zonas ?? []).filter((z) => z.p === p); const altas = zs.filter((z) => z.h > 0.02); const mur = (ed.muros ?? []).filter((m) => m.p === p); const alMuro = (x, z) => mur.reduce((a, m) => { const [t, k] = PLANTA.alTramo(x, z, m.a, m.b); return m.huecos.some((o) => o.q === 'paso' && k * m.L > o.r[0] && k * m.L < o.r[1]) ? a : a * (1 - 0.36 * Math.exp(-Math.max(0, t - m.g / 2) / 0.28)); }, 1); const alPie = (x, z) => altas.reduce((a, q) => { const d = q.Q ? (PLANTA.dentro(q.Q, x, z) ? 0 : PLANTA.alBorde(q.Q, x, z)) : Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2)); return d ? a * (1 - 0.34 * Math.exp(-d / 0.22)) : a; }, 1); const luz = mapaLuz('piso-' + p, nw, nd, enPlanta(y + 0.01), [0, 1, 0], base, (u, v, q) => (PLANTA.dentro(Q, q[0], q[2]) ? filo(p ? Math.min(...pared.map((w) => PLANTA.alTramo(q[0], q[2], w.a, w.b)[0])) : PLANTA.alBorde(Q, q[0], q[2])) * mias.reduce((a, c) => a * (1 - 0.4 * Math.exp(-Math.max(0, Math.hypot(q[0] - c.x, q[2] - c.z) - c.g / 2) / 0.3)), 1) * alPie(q[0], q[2]) * alMuro(q[0], q[2]) : 0.75)); const mp = ed.mats?.[p] ?? 'caucho'; const mat = superficie({ map: texDe(mp) }, { luz, refl: rPiso, sombra: noche ? 0.52 : 0.42, brillo: MATERIALES[mp].b }); const o = new T.Mesh(losaG(Q, huecos, y, true), mat); o.receiveShadow = true; o.name = 'piso'; donde.add(o); S.pisos[p] = { malla: o, mat, y, p, P: Q, huecos }; zs.forEach((z, i) => zona(z, y, luz, S.pisos[p], donde, i)); /* otro piso que cae en la parte alta de un desnivel se ve ahí arriba */ for (const q of zs.filter((z) => z.forma)) zs.filter((z) => z.h <= 0.02).forEach((z, i) => { const [x0, x1, z0, z1] = [Math.max(z.x - z.w / 2, q.x - q.w / 2), Math.min(z.x + z.w / 2, q.x + q.w / 2), Math.max(z.z - z.d / 2, q.z - q.d / 2), Math.min(z.z + z.d / 2, q.z + q.d / 2)]; if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return; const caja4 = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; const cae = q.Q ? PLANTA.comun(q.Q, caja4) : caja4; if (!cae) return; const o = new T.Mesh(losaG(cae, [], y + q.h + 0.0045 + i * 0.0006, true), superficie({ map: texDe(z.m) }, { luz, refl: null, sombra: noche ? 0.52 : 0.42, brillo: MATERIALES[z.m].b })); o.receiveShadow = true; o.name = 'zona'; donde.add(o); }); };
    suelo(0, P, [], 0, g0); S.piso = S.pisos[0].malla; S.mp = S.pisos[0].mat;
    /* La losa: se ve de afuera, como una maqueta. Queda 2,5 cm abajo del piso; desde muy lejos la placa no distingue tan poco, y sin ese empujón (`M.base`) a veces ganaba ella y el plano salía blanco. */
    { const o = PLANTA.derecho(P); const q = new T.ExtrudeGeometry(new T.Shape(o.map(([x, z]) => new T.Vector2(x, -z)).reverse()), { depth: 0.22, bevelEnabled: false }); q.rotateX(-PI / 2); q.translate(0, -0.245, 0); const l = new T.Mesh(q, M.base); g0.add(l); for (const w of pared) barra(g0, [w.a[0], -0.1, w.a[1]], [w.b[0], -0.1, w.b[1]], 0.03, 0.02, M.borde); }

    /* Las paredes: cada una es un grupo que se esconde cuando la cámara queda del otro lado. */
    const hexDe = (i) => Tp[i].col ?? ed.color ?? null; const hayCiudad = pared.some((w) => /ventanal|vidrio/.test(Tp[w.i].t)); const toca = PLANTA.tocan;
    /*
     * El reflejo barato de un espejo suelto sale de una foto del salón vacío, y ahí los espejos quedan en negro: justo lo que tiene enfrente si hay una
     * pared de espejo. Esta pared clara los tapa solo en esa foto, que prende todas las paredes; en la vista está siempre apagada.
     */
    const enLaFoto = Tp.some((t) => !/ventanal|vidrio/.test(t.t) && t.v?.some((o) => o.q === 'espejo')) ? grupo('en-la-foto', () => false) : null; const tapaEspejo = (w, l, z, luz) => { if (enLaFoto) enLaFoto.add(new T.Mesh(murosG(w, l, z), superficie({ color: tinta(hexDe(w.i)) }, { luz }))); };
    for (const w of pared) {
      const { L, i } = w; const colPared = tinta(hexDe(i)); const tipo = Tp[i].t; const gr = grupo('pared-' + i, (c) => (c.x - w.a[0]) * w.n[0] + (c.z - w.a[1]) * w.n[1] > 0.02); const mt = new T.Matrix4().makeBasis(V(w.u[0], 0, w.u[1]), Y3, V(w.n[0], 0, w.n[1])).setPosition(w.a[0], 0, w.a[1]);
      const luz = mapaLuz('pared-' + i, lim(Math.round(L * 4.4), 14, 80), lim(Math.round(A * 7.4), 20, 48), (u, v) => [w.a[0] + w.u[0] * u * L + w.n[0] * 0.03, v * A, w.a[1] + w.u[1] * u * L + w.n[1] * 0.03], [w.n[0], 0, w.n[1]], base, (u, v) => filo(u * L) * filo((1 - u) * L) * filo(v * A) * filo((1 - v) * A));
      const pinta = (l, z = 0) => { if (!l.length) return; const o = new T.Mesh(murosG(w, l, z), superficie({ color: colPared }, { luz, sombra: 0.4 })); o.receiveShadow = true; gr.add(o); }; const pu = puerta.i === i ? [puerta.k - puerta.an / 2, puerta.k + puerta.an / 2, 0, 2.5] : null;
      const cuelga = tipo === 'ventanal' || tipo === 'vidrio' ? [] : (Tp[i].v ?? []).map((o) => { const y = base0(o.p) + o.y; return { q: o.q, alta: o.y > 0.25, r: [o.k - o.w / 2, o.k + o.w / 2, y, y + o.h] }; }).filter(({ r }) => r[0] > -0.01 && r[1] < L + 0.01 && r[3] < A); const ventanas = cuelga.filter((o) => o.q === 'ventana'); const sueltos = cuelga.filter((o) => o.q === 'espejo'); const hueco = [...(pu ? [pu] : []), ...ventanas.map((o) => o.r)];
      const linea = (y, z = 0.02) => { for (const [a, b] of PLANTA.quedan(L, hueco.filter((h) => h[2] < y + 0.02 && h[3] > y))) caja(gr, b - a, 0.02, 0.02, M.cian, (a + b) / 2, y, z, mt); };
      if (tipo === 'ventanal' || tipo === 'vidrio') {
        const fino = tipo === 'vidrio'; const [vb, vt, ma] = [fino ? 0.06 : 0.32, A - (fino ? 0.32 : 0.62), fino ? 0.07 : 0.25]; pinta(menos([0, L, 0, A], [[ma, L - ma, vb, vt], ...hueco])); const util = L - 2 * ma; const nV = Math.max(1, Math.round(util / (fino ? 1.55 : 2.1))); const an = util / nV; const g1 = fino ? 0.035 : 0.055;
        for (let k = 0; k <= nV; k++) { const x = ma + an * k; const y0 = pu && x > pu[0] - 0.02 && x < pu[1] + 0.02 ? 2.5 : vb; caja(gr, g1, vt - y0, 0.07, M.marco, x, (vt + y0) / 2, 0, mt); }
        const alturas = [vb, vt, ...(fino ? [] : [vt - 0.7]), ...niveles.filter((n) => toca(w, n.P).length).flatMap((n) => [n.y, n.y - LOSA])]; for (const y of alturas) for (const [a, b] of y < 2.5 && pu ? PLANTA.quedan(L, [[pu[0], pu[1]]]) : [[0, L]]) caja(gr, b - a, fino ? 0.04 : 0.05, 0.08, M.marco, (a + b) / 2, y, 0, mt);
        for (const [x0, x1, y0, y1] of menos([ma, L - ma, vb, vt], hueco)) placa(gr, [[x0, y0, 0.01], [x1, y0, 0.01], [x1, y1, 0.01], [x0, y1, 0.01]], M.vidrio, mt); linea(A - 0.09); linea(0.05);
      } else {
        const cartel = ed.carteles[i]; const { x: cx, y: yc, an: cen, al: pc } = cartel ?? {};
        pinta(menos([0, L, 0, A], hueco)); linea(A - 0.09); linea(0.05);
        if (tipo === 'listones') { const zona = menos([0.09, L - 0.09, 0.18, A - 0.18], [...(pu ? [[pu[0] - 0.09, pu[1] + 0.09, pu[2], pu[3] + 0.12]] : []), ...ventanas.map((o) => o.r), ...sueltos.map(({ r }) => [r[0] - 0.05, r[1] + 0.05, r[2] - 0.05, r[3] + 0.12]), ...(cartel ? [[cx - cen / 2 - 0.05, cx + cen / 2 + 0.05, yc - pc / 2 - 0.05, yc + pc / 2 + 0.05]] : [])]); const o = new T.Mesh(murosG(w, zona, 0.047), superficie({ color: noche ? '#a06a41' : '#d3aa7c' }, { luz, sombra: 0.36, liston: { med: [L, A, noche ? 0.75 : 0.12, 0], u: [w.u[0], 0, w.u[1]], n: [w.n[0], 0, w.n[1]], atras: new T.Color(colPared).multiplyScalar(noche ? 0.3 : 0.45) } })); o.receiveShadow = true; gr.add(o); }
        if (tipo === 'espejo') {
          const hE = Math.min(2.3, alto - 0.6); const lugares = [[0, 0, L], ...niveles.flatMap((n) => toca(w, n.P).map(([a, b]) => [n.y, a, b]))]; const item = { i, n: V(w.n[0], 0, w.n[1]), p0: V(w.a[0] + w.n[0] * 0.03, 0, w.a[1] + w.n[1] * 0.03), mallas: [], esq: [] }; let [mx0, mx1, my1] = [L, 0, 0];
          for (const [y, x0, x1] of lugares) for (const [a0, b0] of PLANTA.quedan(x1 - x0, y === 0 && pu ? [[pu[0] - 0.1 - x0, pu[1] + 0.1 - x0]] : [])) { const [a, b] = [x0 + a0 + 0.4, x0 + b0 - 0.4]; if (b - a < 0.7) continue; const nE = Math.max(1, Math.round((b - a) / 1.5)); const wE = (b - a) / nE; const yb = y + 0.25; const l = []; const corta = ventanas.map((o) => o.r); for (let k = 0; k < nE; k++) l.push(...menos([a + wE * k + 0.006, a + wE * (k + 1) - 0.006, yb, yb + hE], corta.map(([q, r, s, t]) => [q - 0.03, r + 0.03, s - 0.03, t + 0.03]))); const e = new T.Mesh(murosG(w, l, 0.03), M.espejoLejos); gr.add(e); item.mallas.push(e); S.espejos.push(e); for (const [q, r, s, t] of menos([a - 0.02, b + 0.02, yb - 0.03, yb + hE + 0.03], corta)) caja(gr, r - q, t - s, 0.02, M.marco, (q + r) / 2, (s + t) / 2, 0.012, mt); for (const [q, r] of PLANTA.quedan(b - a + 0.04, corta.filter((v) => v[2] < yb + hE + 0.09 && v[3] > yb + hE + 0.05).map((v) => [v[0] - a + 0.02, v[1] - a + 0.02]))) caja(gr, r - q, 0.022, 0.045, M.cian, a - 0.02 + (q + r) / 2, yb + hE + 0.07, 0.03, mt); mx0 = Math.min(mx0, a); mx1 = Math.max(mx1, b); my1 = Math.max(my1, yb + hE); tapaEspejo(w, l, 0.05, luz); }
          if (item.mallas.length) { item.esq = [[mx0, 0.25], [mx1, 0.25], [mx1, my1], [mx0, my1]].map(([x, y]) => V(x, y, 0.03).applyMatrix4(mt)); item.area = (mx1 - mx0) * (my1 - 0.25); S.listaEspejos.push(item); }
        }
        /* Los espejos sueltos de una pared están en el mismo plano: reflejan todos en una sola pasada. */
        if (sueltos.length) {
          const z = 0.062; const item = { i, n: V(w.n[0], 0, w.n[1]), p0: V(w.a[0] + w.n[0] * z, 0, w.a[1] + w.n[1] * z), mallas: [], esq: [], partes: [], area: 0 }; const esq = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => V(x, y, z).applyMatrix4(mt)); const l = [];
          for (const { r: [x0, x1, y0, y1] } of sueltos) { const n = Math.max(1, Math.round((x1 - x0) / 1.7)); const an = (x1 - x0) / n; for (let k = 0; k < n; k++) l.push([x0 + an * k + (k ? 0.005 : 0), x0 + an * (k + 1) - (k < n - 1 ? 0.005 : 0), y0, y1]); item.partes.push(esq(x0, x1, y0, y1)); item.area += (x1 - x0) * (y1 - y0); caja(gr, x1 - x0 + 0.05, y1 - y0 + 0.05, 0.056, M.marco, (x0 + x1) / 2, (y0 + y1) / 2, 0.032, mt); caja(gr, x1 - x0 + 0.05, 0.022, 0.045, M.cian, (x0 + x1) / 2, y1 + 0.07, 0.03, mt); }
          const e = new T.Mesh(murosG(w, l, z), M.espejoLejos); gr.add(e); item.mallas.push(e); S.espejos.push(e); tapaEspejo(w, l, z + 0.03, luz); const R = sueltos.map((o) => o.r); item.esq = esq(Math.min(...R.map((r) => r[0])), Math.max(...R.map((r) => r[1])), Math.min(...R.map((r) => r[2])), Math.max(...R.map((r) => r[3]))); S.listaEspejos.push(item);
        }
        for (const o of ventanas) ventana(gr, o.r, mt, o.alta, cantoDe(hexDe(i)));
        if (cartel) {
          caja(gr, cen, pc, 0.03, noche ? M.negro : M.panelDia, cx, yc, 0.03, mt); const cw = Math.min(cen - 0.5, doble ? 7.6 : 5.4); const cu = (w0, h0, y, z, m) => { const o = new T.Mesh(murosG(w, [[cx - w0 / 2, cx + w0 / 2, y - h0 / 2, y + h0 / 2]], z), m); const u = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]); o.geometry.setAttribute('uv', new T.BufferAttribute(u, 2)); gr.add(o); return o; }; const es = pc / 1.5;
          cu(cw, cw / 4, yc + 0.1 * es, 0.05, matCartel); matCartel.color.setScalar(noche ? 2.4 : 1.5); cu(cw * 1.5, cw * 0.62, yc + 0.1 * es, 0.047, matHalo); matHalo.color.copy(ac).multiplyScalar(noche ? 0.5 : 0.1);
          const fs = new TALLER.Forma(); for (const l of SIGNO) fs.chapa('blanco', l.map((q) => [q[0] * 0.17 * es, q[1] * 0.17 * es]), 0.03, en(cx, yc - 0.52 * es, 0.075), { canto: 0.004 }); const sg = new T.Mesh(fs.geo().applyMatrix4(mt), new T.MeshBasicMaterial({ color: ac.clone().lerp(new T.Color('#fff'), 0.45).multiplyScalar(noche ? 2.2 : 1.2) })); gr.add(sg);
        }
      }
      if (pu) { const [a, b] = pu; for (const x of [a, (a + b) / 2, b]) caja(gr, 0.06, 2.5, 0.09, M.marco, x, 1.25, 0.01, mt); caja(gr, b - a + 0.06, 0.09, 0.1, M.marco, (a + b) / 2, 2.5, 0.01, mt); placa(gr, [[a, 0, 0.01], [b, 0, 0.01], [b, 2.5, 0.01], [a, 2.5, 0.01]], M.vidrio, mt); for (const s of [-1, 1]) caja(gr, 0.024, 0.62, 0.05, M.acero, (a + b) / 2 + s * 0.11, 1.12, 0.06, mt); caja(gr, b - a - 0.1, 0.026, 0.026, M.led, (a + b) / 2, 2.62, 0.05, mt); }
    }
    if (hayCiudad || puerta) { const R = Math.hypot(W, D) / 2 + 13; const c = new T.Mesh(new T.CylinderGeometry(R, R, 23, 64, 1, true), matCiudad); matCiudad.uniforms.t.value = (S.tCiudad ??= {})[noche ? 1 : 0] ??= ciudad(noche); matCiudad.uniforms.k.value = noche ? 0.72 : 2.1; c.position.y = 7.4; c.name = 'ciudad'; grupo('ciudad', (q) => q.y < A && (PLANTA.dentro(P, q.x, q.z) || PLANTA.alBorde(P, q.x, q.z) < 0.6)).add(c); }

    /* El techo: losa oscura, conductos y las luces en línea. */
    const te = grupo('techo', (c) => c.y < A - 0.02); { const luz = mapaLuz('techo', Math.round(nw / 2), Math.round(nd / 2), enPlanta(A - 0.01), [0, -1, 0], noche ? [0.5, 0.68, 0.86] : [2.2, 2.3, 2.4], null); te.add(new T.Mesh(losaG(P, [], A, false), superficie({ color: noche ? '#16232e' : '#dfe5ea' }, { luz }))); }
    for (const z of D > 7 ? [-D * 0.24, D * 0.24] : [0]) for (const [x0, x1] of PLANTA.cortes(P, z, 1)) { const l = x1 - x0; if (l < 1.5) continue; const q = [[0.19, 0]]; for (let x = 0.8; x < l; x += 1.6) q.push([0.19, x - 0.02], [0.205, x - 0.01], [0.205, x + 0.01], [0.19, x + 0.02]); q.push([0.19, l]); const c = new T.Mesh(new T.LatheGeometry(q.map((k) => new T.Vector2(...k)), 20), M.ducto); c.rotation.z = -PI / 2; c.position.set(x0, A - 0.24, z); te.add(c); }
    for (const { x, a, b, y, p } of lineas.filter((l) => l.p === null)) { const l = b - a; caja(te, 0.13, 0.05, l, M.negro, x, y + 0.03, (a + b) / 2); caja(te, 0.105, 0.034, l - 0.03, M.led, x, y - 0.008, (a + b) / 2); for (const k of l > 3 ? [0.14, 0.5, 0.86] : [0.2, 0.8]) caja(te, 0.004, A - y - 0.05, 0.004, M.negro, x, (A + y) / 2 + 0.03, a + l * k); }
    if (aros) for (const o of aros) { const N = 56; for (let k = 0; k < N; k++) { const f = (t) => [o.x + Math.cos(t) * o.R, o.y, o.z + Math.sin(t) * o.R]; const [t0, t1] = [(k / N) * PI * 2, ((k + 1.04) / N) * PI * 2]; barra(te, f(t0), f(t1), 0.05, 0.045, o.m); const h = (t) => { const q = f(t); return [q[0], q[1] + 0.045, q[2]]; }; barra(te, h(t0), h(t1), 0.075, 0.045, M.negro); } for (let k = 0; k < 3; k++) { const t = (k / 3) * PI * 2 + 0.4; tubo(te, [o.x + Math.cos(t) * o.R, o.y + 0.05, o.z + Math.sin(t) * o.R], [o.x + Math.cos(t) * o.R * 0.3, A, o.z + Math.sin(t) * o.R * 0.3], 0.004, M.negro, null, 5); } }

    /* Los entrepisos: losa, borde con su línea de color, columnas y baranda de vidrio. */
    for (const n of niveles) {
      const gn = new T.Group(); g.add(gn); const sub = new T.Group(); gn.add(sub); const { P: Q, huecos, y, p } = n; suelo(p, Q, huecos, y, gn); const luz = mapaLuz('cielo-' + p, Math.round(nw / 2), Math.round(nd / 2), enPlanta(y - LOSA - 0.01), [0, -1, 0], noche ? [0.5, 0.68, 0.86] : [2.2, 2.3, 2.4], null); sub.add(new T.Mesh(losaG(Q, huecos, y - LOSA, false), superficie({ color: noche ? '#2a3d4d' : '#e4e9ed' }, { luz })));
      const canto = (a, b, nn, li) => { const s = 0.012; const f = ([x, z], h) => [x - nn[0] * s, h, z - nn[1] * s]; placa(gn, [f(b, y - LOSA), f(a, y - LOSA), f(a, y + 0.004), f(b, y + 0.004)], M.marco); if (li) barra(gn, [a[0] - nn[0] * 0.03, y - LOSA + 0.03, a[1] - nn[1] * 0.03], [b[0] - nn[0] * 0.03, y - LOSA + 0.03, b[1] - nn[1] * 0.03], 0.022, 0.022, M.cian); };
      for (const w of PLANTA.paredes(Q)) if (PLANTA.alBorde(P, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2) > 0.1) canto(w.a, w.b, w.n, true); for (const h of huecos) for (const w of PLANTA.paredes(h)) canto(w.b, w.a, [-w.n[0], -w.n[1]], false);
      for (const l of lineas.filter((q) => q.p === p)) { caja(sub, 0.1, 0.02, l.b - l.a, M.negro, l.x, l.y + 0.012, (l.a + l.b) / 2); caja(sub, 0.07, 0.022, l.b - l.a - 0.03, M.led, l.x, l.y - 0.004, (l.a + l.b) / 2); }
      for (const [x, z] of n.columnas) { const abajo = niveles.filter((q) => q.p < p && PLANTA.dentro(q.P, x, z)).at(-1)?.y ?? 0; tubo(sub, [x, abajo, z], [x, y - LOSA, z], 0.1, M.marco, null, 20); tubo(sub, [x, abajo, z], [x, abajo + 0.03, z], 0.17, M.marco, null, 20); tubo(sub, [x, y - LOSA - 0.05, z], [x, y - LOSA, z], 0.17, M.marco, null, 20); }
      for (const [a, b, nn] of n.barandas) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const f = (k, h) => [a[0] + u[0] * k + nn[0] * 0.05, y + h, a[1] + u[1] * k + nn[1] * 0.05]; barra(gn, f(0, 0.05), f(L, 0.05), 0.05, 0.1, M.marco); const m = Math.max(1, Math.round(L / 1.35)); for (let k = 0; k < m; k++) { const [k0, k1] = [(L * k) / m + 0.012, (L * (k + 1)) / m - 0.012]; if (k1 - k0 > 0.02) placa(gn, [f(k0, 0.07), f(k1, 0.07), f(k1, 1.02), f(k0, 1.02)], M.cristal); } tubo(gn, f(0, 1.05), f(L, 1.05), 0.022, M.acero); }
      S.niveles[p] = { g: gn, sub, y, p, P: Q };
    }

    /* Las escaleras. */
    S.escaleras = ed.escaleras.map((e) => { const ge = new T.Group(); g.add(ge); escalera(ge, e); return { g: ge, ...e }; });

    for (const p of new Set(cols.map((c) => c.p))) columnas(p, cols.filter((c) => c.p === p), base, filo); for (const p of new Set((ed.muros ?? []).map((m) => m.p))) muros(p, ed.muros.filter((m) => m.p === p), base, filo);

    juntar();
    // Primero lo que tapa; el salón, al final: lo que queda atrás de un equipo no se pinta dos veces.
    g.traverse((o) => { if (o.isMesh) o.renderOrder = o.material.transparent ? Math.max(o.renderOrder, 4) : 2; });
    /* Cada pared queda partida a la altura de cada entrepiso: con la maqueta abierta, lo de arriba sube con su piso. */
    for (const gc of S.columnas) {
      const tramos = [gc]; for (const n of [...niveles].reverse()) { if (n.p <= gc.userData.p) continue; const b = new T.Group(); b.userData = { p: n.p, filo: new T.Group(), col: true, ...(gc.userData.alto ? { alto: gc.userData.alto } : {}) }; for (const o of [...gc.children]) { if (!o.isMesh) continue; const [ab, ar] = partida(o.geometry, n.y - LOSA); if (!ar) continue; if (!ab) { b.add(o); continue; } o.geometry = ab; const c = new T.Mesh(ar, o.material); c.renderOrder = o.renderOrder; c.receiveShadow = o.receiveShadow; b.add(c); } if (b.children.length) { b.add(b.userData.filo); g.add(b); S.bandas.push(b); tramos.push(b); } }
      /* Donde queda cortada se le ve la tapa, con su línea de color: no es un caño hueco. */
      for (const n of niveles) if (n.p > gc.userData.p) gc.userData.corta(n.y - LOSA, tramos.filter((t) => t.userData.p < n.p).sort((a, b) => b.userData.p - a.userData.p)[0].userData.filo);
    }
    for (const w of pared) {
      const gr = PA['pared-' + w.i]; for (const n of [...niveles].reverse()) {
        const y = n.y - LOSA; const b = new T.Group(); b.userData.p = n.p; for (const o of [...gr.children]) { if (!o.isMesh) continue; const [ab, ar] = partida(o.geometry, y); if (!ar) continue; if (!ab) { b.add(o); continue; } o.geometry = ab; const c = new T.Mesh(ar, o.material); c.renderOrder = o.renderOrder; c.receiveShadow = o.receiveShadow; b.add(c); if (S.espejos.includes(o)) { S.espejos.push(c); S.listaEspejos.find((q) => q.mallas.includes(o))?.mallas.push(c); } }
        const filo = new T.Group(); b.add(filo); barra(filo, [w.a[0] + w.n[0] * 0.02, y, w.a[1] + w.n[1] * 0.02], [w.b[0] + w.n[0] * 0.02, y, w.b[1] + w.n[1] * 0.02], 0.03, 0.03, M.cian); b.userData.filo = filo; gr.add(b); S.bandas.push(b);
      }
    } juntar();
    S.paredes = PA; pintarCartel({ gim, acento }); rapido = false; ponerSep(S.sep); return S;
  };

  /** Una escalera: peldaños de madera con su línea de luz, alma de acero y baranda de vidrio. */
  const escalera = (gr, e) => {
    const { t, w, d, H } = e; const mt = new T.Matrix4().makeRotationY((e.r * PI) / 180).setPosition(e.x, e.y, e.z); const alz = (n, h) => h / n;
    const tramo = (cx, an, z0, dir, y0, h, n, lados = [1, 1]) => {
      const a = alz(n, h); for (let k = 1; k <= n; k++) { const z = z0 + dir * (k - 0.5) * HUELLA; const y = y0 + k * a; caja(gr, an - 0.1, 0.05, HUELLA + 0.03, M.madera, cx, y - 0.026, z, mt); caja(gr, an - 0.22, 0.012, 0.012, M.cian, cx, y - 0.06, z - dir * (HUELLA / 2 - 0.02), mt); }
      const largo = n * HUELLA; const p = (k, s, y, m = 0) => [cx + s * (an / 2 - 0.035 + m), y0 + h * k + y, z0 + dir * largo * k]; for (const s of [-1, 1]) { barra(gr, p(0, s, -0.02), p(1, s, -0.06), 0.028, 0.24, M.marco, mt); if (!lados[s > 0 ? 1 : 0]) continue; const q = Math.max(2, Math.round(largo / 1.1)); for (let k = 0; k < q; k++) { const [k0, k1] = [k / q + 0.004, (k + 1) / q - 0.004]; placa(gr, [p(k0, s, 0.1), p(k1, s, 0.1), p(k1, s, 1), p(k0, s, 1)], M.cristal, mt); } tubo(gr, p(0, s, 1.03), p(1, s, 1.03), 0.022, M.acero, mt); }
    };
    if (t === 'recta') tramo(0, w, d / 2, -1, 0, H, Math.round(d / HUELLA));
    else if (t === 'vuelta') {
      const n = Math.round((d - 1.2) / HUELLA); const zd = -d / 2 + 0.6; tramo(0.64, 1.2, d / 2, -1, 0, H / 2, n, [1, 1]); tramo(-0.64, 1.2, -d / 2 + 1.2, 1, H / 2, H / 2, n, [1, 1]); caja(gr, w - 0.06, 0.09, 1.2, M.madera, 0, H / 2 - 0.045, zd, mt); caja(gr, w - 0.06, 0.12, 0.03, M.marco, 0, H / 2 - 0.12, -d / 2 + 0.03, mt); caja(gr, w - 0.3, 0.012, 0.012, M.cian, 0, H / 2 - 0.1, zd + 0.58, mt); for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) tubo(gr, [x, 0, -d / 2 + 0.2], [x, H / 2 - 0.09, -d / 2 + 0.2], 0.055, M.marco, mt, 14);
      const bo = (a, b) => { placa(gr, [[a[0], H / 2 + 0.06, a[1]], [b[0], H / 2 + 0.06, b[1]], [b[0], H / 2 + 0.99, b[1]], [a[0], H / 2 + 0.99, a[1]]], M.cristal, mt); tubo(gr, [a[0], H / 2 + 1.03, a[1]], [b[0], H / 2 + 1.03, b[1]], 0.022, M.acero, mt); }; const x = w / 2 - 0.045; bo([-x, -d / 2 + 0.05], [x, -d / 2 + 0.05]); bo([-x, -d / 2 + 0.05], [-x, -d / 2 + 1.18]); bo([x, -d / 2 + 0.05], [x, -d / 2 + 1.18]);
    } else {
      const N = 24; const R = w / 2 - 0.04; tubo(gr, [0, 0, 0], [0, H + 1.05, 0], 0.075, M.marco, mt, 18); const bar = []; for (let k = 1; k <= N; k++) { const y = (k * H) / N; const [a0, a1] = [((k - 1) / N) * PI * 2, ((k + 0.14) / N) * PI * 2]; const q = []; const I = []; const pts = [[0.06, a0], [R, a0], [R, (a0 + a1) / 2], [R, a1], [0.06, a1]].map(([r, a]) => [Math.sin(a) * r, Math.cos(a) * r]); const s = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z))); const g2 = new T.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false }); g2.rotateX(-PI / 2); g2.translate(0, y - 0.046, 0); mete(gr, g2, M.madera, mt); barra(gr, [Math.sin(a0) * 0.14, y - 0.06, Math.cos(a0) * 0.14], [Math.sin(a0) * (R - 0.05), y - 0.06, Math.cos(a0) * (R - 0.05)], 0.014, 0.014, M.cian, mt); const am = (a0 + a1) / 2; const b = [Math.sin(am) * (R - 0.02), y, Math.cos(am) * (R - 0.02)]; tubo(gr, b, [b[0], y + 0.96, b[2]], 0.009, M.acero, mt, 6); bar.push(V(b[0], y + 0.98, b[2])); void q; void I; }
      const c = new T.TubeGeometry(new T.CatmullRomCurve3(bar), 90, 0.021, 8); mete(gr, c, M.acero, mt);
    }
  };

  /** Abre la maqueta: cada piso sube `m` metros por nivel, con su pedazo de pared. */
  const ponerSep = (m) => { S.sep = m; for (const n of S.niveles) if (n) { n.g.position.y = m * n.p; n.g.updateMatrix(); } S.corte = m > 0.02; for (const b of S.bandas ?? []) { b.position.y = m * b.userData.p; b.updateMatrix(); } };
  /** A qué altura está un piso ahora, contando si la maqueta está abierta. */
  const yDe = (p = 0) => (p ? (S.pisos[p]?.y ?? 0) + S.sep * p : 0);
  /**
   * Cuánto se ve de un espejo, sin lo que queda atrás de la cámara: lo que ocupa a lo ancho de la pantalla (pesa más lo que está al medio de la mirada)
   * y qué parte de la pantalla cubre. Un espejo suelto que cubre menos que `CHICO` no vale otra pasada entera: devuelve la luz del salón y listo.
   */
  const CHICO = 0.012; const mPant = new T.Matrix4(); const vistoEn = (parte) => {
    const P = parte.map((v) => new T.Vector4(v.x, v.y, v.z, 1).applyMatrix4(mPant)); let [x0, x1, y0, y1] = [1, -1, 1, -1]; const suma = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }; const e = 0.05;
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a.w > e) suma(a.x / a.w, a.y / a.w); if (a.w > e !== b.w > e) { const k = (e - a.w) / (b.w - a.w); suma((a.x + (b.x - a.x) * k) / e, (a.y + (b.y - a.y) * k) / e); } }); const f = (x) => { const v = lim(x, -1, 1); return v - Math.sign(v) * v * v * 0.35; }; return [f(x1) - f(x0), (Math.max(0, lim(x1, -1, 1) - lim(x0, -1, 1)) * Math.max(0, lim(y1, -1, 1) - lim(y0, -1, 1))) / 4];
  };
  /** Qué se ve desde donde está la cámara, y qué piso y qué espejo reflejan. */
  const rayoC = V(); const mirar = (c) => {
    const p = c.position; for (const q of Object.values(S.paredes)) q.visible = q.userData.ve(p); for (const b of S.bandas) { const d = b.userData; b.visible = (S.nivel === null || d.p <= S.nivel) && (d.alto === undefined || p.y < d.alto + b.position.y); if (d.medio) d.medio.visible = p.y >= d.hasta + b.position.y; b.userData.filo.visible = S.corte || (!!b.userData.col && S.nivel === b.userData.p); }
    for (const n of S.niveles) if (n) { n.g.visible = S.nivel === null || n.p <= S.nivel; const y = yDe(n.p); S.pisos[n.p].malla.visible = p.y > y; n.sub.visible = p.y < y - LOSA * 0.5 || S.corte; } for (const e of S.escaleras ?? []) e.g.visible = S.nivel === null || e.p <= S.nivel;
    // El piso que refleja: el primero que toca la mirada; si no toca ninguno, donde se está parado.
    c.getWorldDirection(rayoC); let act = null; const orden = [...S.pisos].reverse().filter((q) => q && (q.p === 0 || S.niveles[q.p]?.g.visible)); for (const q of orden) { const y = yDe(q.p); if (p.y < y + 0.05) continue; if (rayoC.y < -0.02) { const k = (y - p.y) / rayoC.y; const [x, z] = [p.x + rayoC.x * k, p.z + rayoC.z * k]; if (PLANTA.dentro(q.P, x, z) && !q.huecos.some((h) => PLANTA.dentro(h, x, z))) { act = q; break; } } } act ??= orden.find((q) => p.y > yDe(q.p) + 0.3 && PLANTA.dentro(q.P, p.x, p.z)) ?? S.pisos[0]; if (act && S.piso !== act.malla) { if (S.mp) S.mp.uniforms.uHay.value = 0; S.piso = act.malla; S.mp = act.mat; S.cambio = true; } S.pisoActivo = act?.p ?? 0; rPiso.P.set(0, yDe(S.pisoActivo), 0);
    // El espejo que más se ve es el que refleja de verdad; los otros devuelven la luz del salón. Con espejos sueltos hace falta medirlo mejor: `vistoEn`.
    const finos = S.listaEspejos.some((q) => q.partes); if (finos) mPant.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    let me = null; for (const q of S.listaEspejos) { const gr = S.paredes['pared-' + q.i]; if (!gr?.visible) continue; let suma = 0; let cubre = 0; let ve = false; for (const parte of q.partes ?? [q.esq]) { if (finos) { const [t, k] = vistoEn(parte); if (t > 0 && k > 0) { suma += t; cubre += k; ve = cubre > CHICO * (S.espejo === q ? 0.7 : 1); } continue; } const cs = parte.map((v) => v.clone().project(c)); const de = cs.filter((v) => v.z < 1); if (!de.length) continue; const [x0, x1] = [Math.min(...de.map((v) => v.x)), Math.max(...de.map((v) => v.x))]; if (de.length === 4 && (x1 < -1 || x0 > 1)) continue; ve = true; suma += de.length === 4 ? Math.max(0, Math.min(1, x1) - Math.max(-1, x0)) : 1.2; } if (!ve) continue; const v = suma * (S.espejo === q ? 1.3 : 1) * Math.max(0.15, -rayoC.dot(q.n) + 0.35); if (!me || v > me.v) me = { q, v }; } const e = me?.q ?? null; if (finos) S.espejos = e?.mallas ?? []; /* los que se esconden al dibujar un reflejo: solo el que refleja; los otros se ven adentro */ if (e !== S.espejo) { for (const q of S.listaEspejos) for (const m of q.mallas) m.material = q === e ? matEspejo : M.espejoLejos; S.espejo = e; S.cambio = true; if (e) { rEsp.N.copy(e.n); rEsp.P.copy(e.p0); } }
  };
  /** Un ejemplo de cada material del salón, para ir preparando sus programas mientras se arma lo demás. */
  const muestras = () => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); const t = new T.Texture(); return [superficie({ map: t }, { refl: rPiso, sombra: 1 }), superficie({}, {}), superficie({}, { liston: { med: [1, 1, 0, 0], u: [1, 0, 0], n: [0, 0, 1], atras: '#000' } }), M.losa, M.vidrio, M.cristal, M.espejoLejos, M.led, M.borde, matEspejo, matCartel, matCiudad, new T.MeshBasicMaterial({ map: t })].map((m) => new T.Mesh(q, m)); };
  return { g, S, rehacer, mirar, ponerSep, yDe, rPiso, rEsp, matEspejo, pintarCartel, lienzo, M, muestras };
};
