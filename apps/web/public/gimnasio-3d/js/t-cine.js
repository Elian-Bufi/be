/*
 * La cámara de cine: elige desde dónde se ve mejor cada ejercicio, se acomoda para que el cuerpo entre entero, gira despacio alrededor y vuelve
 * transparente lo que igual quede adelante.
 *
 * De qué lados se ve bien cada gesto contra su propia máquina ya está calculado (d-lados.js, lo hace elegir-lados.mjs). Acá se mira qué hay
 * alrededor en este salón. Apenas se abre una máquina sale una primera respuesta con lo que se sabe sin dibujar; en los cuadros que siguen se
 * dibujan miniaturas desde cada lado con todo lo sólido de la escena, y se cuenta cuánto tapa de verdad. No hay ninguna lista de cosas que tapan:
 * una columna nueva, un ventanal o un espejo que se sumen al edificio entran solos.
 */
const CINE = (() => {
  const T = window.THREE; const GR = Math.PI / 180;
  /** Los lados que se prueban: 24 giros alrededor de la máquina, a cinco alturas (en grados). La nota de cada uno es una letra. */
  const AZ = 24; const ALZAS = [2, 13, 26, 40, 54]; const NL = AZ * ALZAS.length; const PASO_AZ = (2 * Math.PI) / AZ; const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';

  /* ── El cuerpo, sin medidas fijas: todo sale de su propia piel ── */
  const guarda = new Map();
  /** De cada hueso, los puntos de la piel que más sobresalen: alcanza con ellos para saber qué lugar ocupa el cuerpo en cualquier pose. */
  const piel = (k) => {
    if (guarda.has(k)) return guarda.get(k);
    const { mallas, J, orden } = CUERPO3D.cuerpo(k); const g = mallas[0]; const p = g.attributes.position.array; const hu = g.attributes.skinIndex.array; const pe = g.attributes.skinWeight.array;
    const D = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) D.push([x, y, z]); const lejos = orden.map(() => D.map(() => -9)); const cual = orden.map(() => D.map(() => -1));
    for (let i = 0; i < p.length / 3; i += 2) { let h = 0; for (let j = 1; j < 4; j++) if (pe[i * 4 + j] > pe[i * 4 + h]) h = j; const b = hu[i * 4 + h]; const o = J[orden[b]]; const [x, y, z] = [p[i * 3] - o.x, p[i * 3 + 1] - o.y, p[i * 3 + 2] - o.z]; for (let d = 0; d < D.length; d++) { const v = x * D[d][0] + y * D[d][1] + z * D[d][2]; if (v > lejos[b][d]) { lejos[b][d] = v; cual[b][d] = i; } } }
    const r = { orden, puntos: orden.map((n, b) => [...new Set(cual[b])].filter((i) => i >= 0).map((i) => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(J[n]))) }; r.de = Object.fromEntries(orden.map((n, i) => [n, i])); guarda.set(k, r); return r;
  };
  /** Dónde se apoya y de qué se agarra: manos, pies y cadera, con el radio que no se toca. `M` lleva del cuerpo a donde haga falta. */
  const APOYO = [['hand_r', 'middle_01_r', 0.17], ['hand_l', 'middle_01_l', 0.17], ['foot_r', 'ball_r', 0.19], ['foot_l', 'ball_l', 0.19], ['pelvis', 'pelvis', 0.27]];
  const apoyos = (P, M) => { const { de } = piel(P.quien); const B = P.malla.skeleton.bones; const p = V(); return APOYO.map(([a, b, r]) => { const [x, y] = [B[de[a]], B[de[b]]]; if (!x || !y) return new T.Vector4(0, -99, 0, 0.01); p.copy(x.position).add(y.position).multiplyScalar(0.5).applyMatrix4(M); return new T.Vector4(p.x, p.y, p.z, r); }); };
  /** Del cuerpo a la máquina que usa. */
  const enMaquina = (G, corrido = null) => { const L = G.lugar ?? [0, 0]; return new T.Matrix4().makeRotationY(G.mira ?? 0).setPosition(L[0] + (corrido?.[0] ?? 0), L[2] ?? 0, L[1] + (corrido?.[1] ?? 0)); };
  /** Los momentos en que se prueba un gesto: [cuánto va del recorrido, a qué segundo]. */
  const TIEMPOS = [0.05, 0.33, 0.79, 1.31, 1.94]; const momento = (G, i) => { if (G.seguido) return [0.5, TIEMPOS[i]]; const [a, b] = G.ritmo ?? [1.4, 0.3]; const f = i / 4; const s = G.recta ? (x) => x : suave; let lo = 0; let hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (s(m) < f) lo = m; else hi = m; } return [f, f >= 1 ? a + b / 2 : lo * a]; };

  /** Un cuerpo que nadie ve, para probar poses sin tocar a quien está entrenando. */
  const moldes = {}; const molde = (k, i = 0) => ((moldes[k] ??= [])[i] ??= CUERPO3D.persona(k));
  /** Direcciones parejas en todas partes: con el punto más lejano en cada una alcanza para envolver un cuerpo. */
  const DIR = (() => { const n = 110; const l = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n; const r = Math.sqrt(1 - y * y); const a = i * 2.399963; l[i * 3] = Math.cos(a) * r; l[i * 3 + 1] = y; l[i * 3 + 2] = Math.sin(a) * r; } return l; })(); const ND = DIR.length / 3;
  const bultos = new Map(); const UNO = V(1, 1, 1);
  /** El lugar que ocupa un cuerpo a lo largo de todo un gesto, en las medidas de la máquina. Si el gesto viaja (el trineo), sin el viaje: la cámara lo acompaña. */
  const bulto = (k, G, quien, corrido) => {
    const clave = `${k}|${G.n}|${quien}|${corrido ?? ''}`; const ya = bultos.get(clave); if (ya) return ya;
    const P = molde(quien); const { puntos } = piel(quien); const M = enMaquina(G, corrido); const sop = new Float32Array(ND).fill(-1e9); const H = new Float32Array(ND * 3); const B = P.malla.skeleton.bones; const p = V(); const m = new T.Matrix4(); let ref = null; let eje = null;
    for (let i = 0; i < 5; i++) {
      const q = G.pose(...momento(G, i), P.med); P.poner(q); let [sx, sz] = [0, 0]; if (G.sigue) { ref ??= [q.pel[0], q.pel[2]]; sx = ref[0] - q.pel[0]; sz = ref[1] - q.pel[2]; }
      if (i === 2) { /* Para dónde apunta la cabeza y qué tan acostado está: 0 si está parado o sentado, 1 si el torso va al ras. */ const { de } = piel(quien); const a = B[de.pelvis].position.clone().applyMatrix4(M); const b = B[de.Head].position.clone().applyMatrix4(M).sub(a); const h = Math.hypot(b.x, b.z); eje = [b.x / (h || 1), b.z / (h || 1), lim((h / (b.length() || 1) - 0.8) / 0.15)]; }
      for (let j = 0; j < B.length; j++) { m.compose(B[j].position, B[j].quaternion, UNO); for (const o of puntos[j]) { p.copy(o).applyMatrix4(m); p.x += sx; p.z += sz; p.applyMatrix4(M); for (let d = 0, e = 0; d < ND; d++, e += 3) { const v = p.x * DIR[e] + p.y * DIR[e + 1] + p.z * DIR[e + 2]; if (v > sop[d]) { sop[d] = v; H[e] = p.x; H[e + 1] = p.y; H[e + 2] = p.z; } } } }
    }
    const caja = new T.Box3().setFromArray(H); const c = caja.getCenter(V()); let R = 0; for (let e = 0; e < H.length; e += 3) R = Math.max(R, Math.hypot(H[e] - c.x, H[e + 1] - c.y, H[e + 2] - c.z)); const r = { H, c, R, M, ref, eje, gente: true }; bultos.set(clave, r); return r;
  };

  const DE_COSTADO = /^(sentadilla|peso muerto|buenos d|zancada|thruster)/i;
  /* ── Las notas ── */
  const leidas = new Map(); const datoDe = (k, G) => window.LADOS?.[k]?.find((x) => x?.n === G?.n) ?? null;
  /** La nota de los 120 lados, de 0 a 1. Un gesto nuevo, que todavía no pasó por elegir-lados.mjs, se mira desde donde pide; y los músculos de atrás, desde atrás. */
  const notas = (k, G, zona = null) => {
    const clave = `${k}|${G?.n}|${zona ?? ''}`; let r = leidas.get(clave); if (r) return r; r = new Float32Array(NL); const q = datoDe(k, G); const t = q && ((zona && q.z?.[zona]) || q.g);
    if (t) for (let i = 0; i < NL; i++) r[i] = LETRAS.indexOf(t[i]) / 63; else { const ve = G?.ve ?? [2.5, 1.3, 2.2]; const a = zona ? (G?.mira ?? 0) + (MUSCULOS[zona] >= 10 ? Math.PI : 0) : Math.atan2(ve[0], ve[2]); for (let i = 0; i < NL; i++) r[i] = 0.72 + 0.22 * Math.cos((i % AZ) * PASO_AZ - a) - Math.abs(ALZAS[Math.floor(i / AZ)] - 13) * 0.004; }
    leidas.set(clave, r); return r;
  };
  /** Qué partes de la máquina toca el cuerpo: esas no se transparentan. */
  const tocadas = (k, G) => new Set(datoDe(k, G)?.t ?? []);

  /* ── La cuenta de una toma ── */
  /** Los ejes de una cámara que gira alrededor de un punto: derecha, arriba y adelante. */
  const ejes = (th, ph) => { const [s, c, sp, cp] = [Math.sin(th), Math.cos(th), Math.sin(ph), Math.cos(ph)]; return [c, 0, -s, -cp * s, sp, -cp * c, -sp * s, -cp, -sp * c]; };
  /** Qué rectángulo ocupan unos puntos vistos desde ahí: [izquierda, derecha, abajo, arriba]. */
  const ocupa = (P, c, b, r, R = [1e9, -1e9, 1e9, -1e9]) => { for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i] - c.x, P[i + 1] - c.y, P[i + 2] - c.z]; const d = Math.max(0.2, r + x * b[6] + y * b[7] + z * b[8]); const u = (x * b[0] + y * b[1] + z * b[2]) / d; const v = (x * b[3] + y * b[4] + z * b[5]) / d; if (u < R[0]) R[0] = u; if (u > R[1]) R[1] = u; if (v < R[2]) R[2] = v; if (v > R[3]) R[3] = v; } return R; };
  const lleva = (H, m) => { const e = m.elements; const r = new Float32Array(H.length); for (let i = 0; i < H.length; i += 3) { const [x, y, z] = [H[i], H[i + 1], H[i + 2]]; r[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; r[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; r[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return r; };

  /** Se arma una vez, con la escena. `E` es lo que la escena presta: la placa, la cámara, los equipos, la gente y el edificio. */
  const montar = (E) => {
    const { ren, esc, cam, C, Mt, el, sala, equipos, gente, seVe, sella, rt, pinta, pase, pedir, aplicar, corto } = E; const gl = ren.getContext(); const { CORTE, uSala } = PINTURA; const poco = matchMedia('(prefers-reduced-motion: reduce)');
    const L = { i: 0, d: 0, a: 0, b: 0 }; const libre = () => { const W = el.clientWidth || 1; const H = el.clientHeight || 1; return { W, H, w: Math.max(80, W - L.i - L.d), h: Math.max(80, H - L.a - L.b) }; };
    /** `F`: lo que se está mirando. `mano`: la cámara la lleva la persona. */
    let F = null; let mano = false; let ultimaMano = -1e9; let version = 0; const previas = new Map();

    /* ── Qué se mira ── */
    const quienUsa = (id, G) => { let r = null; for (const p of gente.values()) if (p.eq === id && (p.G === G || !G) && (!r || !p.corrido)) r = p; return r; };
    const arma = (id, G, { zona = null, musculos = [], lejos = 1, quien: pide = null } = {}) => {
      const o = equipos.get(id); if (!o) return null; const p = quienUsa(id, G); const pedido = p?.k ?? pide ?? G?.quien ?? 'hombre'; const quien = window.CUERPOS ? CUERPO3D.hay(pedido) : pedido; const corrido = p?.corrido ?? null; const m = EQ.get(o.k); const K = []; for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5]) K.push(x * m.w, y * m.h, z * m.d); const caja = lleva(new Float32Array(K), o.mm);
      const B = G && window.CUERPOS ? bulto(o.k, G, quien, corrido) : { H: new Float32Array(K), c: V(0, m.h / 2, 0), R: Math.hypot(m.w, m.h, m.d) / 2, M: new T.Matrix4(), ref: null };
      const f = { id, o, G, p, quien, corrido, zona, musculos: zona ? [zona] : musculos, lejos, B, W: lleva(B.H, o.mm), caja, c: B.c.clone().applyMatrix4(o.mm), piso: o.p ?? 0, giro: Math.atan2(o.mm.elements[8], o.mm.elements[10]), pedido: { zona, musculos, lejos, quien: pide }, mm: o.mm.clone(), abre: [0.14, 0.14], b: null, va: 0, off: 0, dx: 0, dz: 0, marca: new Set(), sabe: null, vio: '', listo: null, clave: `${version}|${id}|${G?.n}|${zona ?? ''}|${quien}|${corrido ?? ''}` };
      f.r = lim(1.75 + 1.3 * B.R, 2.9, 4.8) * Math.sqrt(lejos); return f;
    };

    /* ── El encuadre ── */
    /** El cuerpo entero, en todo el gesto y en las dos puntas del giro, adentro de lo libre; y de la máquina, todo lo que entre sin achicarlo. */
    const encuadra = (f, th, ph, r = f.r) => {
      const W = libre(); const c = f.c.clone(); const b = ejes(th, ph); const bs = [b, ejes(th - f.abre[0], ph), ejes(th + f.abre[1], ph)]; const mas = Math.min(W.w, W.h) < 330 ? 0.1 : 0.2; let R; let [hx, hy] = [0, 0];
      for (let k = 0; k < 4; k++) { R = undefined; for (const q of bs) R = ocupa(f.W, c, q, r, R); let [x0, x1, y0, y1] = R; const Q = ocupa(f.caja, c, b, r); const m = mas * Math.max(x1 - x0, y1 - y0); x0 = Math.min(x0, Math.max(Q[0], x0 - m)); x1 = Math.max(x1, Math.min(Q[1], x1 + m)); y0 = Math.min(y0, Math.max(Q[2], y0 - m)); y1 = Math.max(y1, Math.min(Q[3], y1 + m)); const [u, v] = [((x0 + x1) / 2) * r, ((y0 + y1) / 2) * r]; hx = (x1 - x0) / 2; hy = (y1 - y0) / 2; if (k < 3) { c.x += u * b[0] + v * b[3]; c.y += u * b[1] + v * b[4]; c.z += u * b[2] + v * b[5]; } }
      const [cx, cy] = [Math.max(-R[0], R[1]), Math.max(-R[2], R[3])]; const t = Math.max((hy * W.H) / (W.h * 0.96), (hx * W.H) / (W.w * 0.96), (cy * W.H) / (W.h * 0.89), (cx * W.H) / (W.w * 0.89)) * f.lejos; if (t > 1.3 && r < 9) return encuadra(f, th, ph, r * Math.min(1.5, t / 1.25)); const k = Math.max(0.17, t);
      return { a: c, th, ph, r, fov: (2 * Math.atan(k)) / GR, cx, cy, k };
    };

    /* ── Los lados posibles, con lo que se sabe sin dibujar ── */
    const techoEn = (x, z, p) => { const S = sala.S; let y = S.P && PLANTA.dentro(S.P, x, z) ? S.A : 1e9; for (const n of S.niveles) if (n && n.p > p && PLANTA.dentro(n.P, x, z)) y = Math.min(y, sala.yDe(n.p) - LOSA); return y; };
    /** Hasta dónde se puede alejar la cámara sin meterse en el techo. */
    const hastaTecho = (c, d, r, p) => { if (d[1] < 0.05) return r; for (let s = 0.9; s < r + 0.12; s += 0.12) if (c.y + d[1] * s > techoEn(c.x + d[0] * s, c.z + d[2] * s, p) - 0.32) return s - 0.12; return r; };
    /** Entre qué equipos está metida la cámara: ahí cualquier parante queda pegado al lente, aunque a un paso de distancia no tape nada. */
    const metida = (f, p) => { const r = []; const v = V(); for (const o of equipos.values()) { const m = EQ.get(o.k); if (o.id === f.id || m.h < 0.8 || !seVe(o) || p.distanceTo(o.c) > o.R + 0.4) continue; if (o.invDe !== o.mm) { o.invDe = o.mm; o.inv = o.mm.clone().invert(); } v.copy(p).applyMatrix4(o.inv); if (Math.abs(v.x) < m.w / 2 + 0.12 && Math.abs(v.z) < m.d / 2 + 0.12 && v.y > -0.1 && v.y < m.h + 0.1) r.push(o); } return r; };
    const lados = (f) => {
      const n = notas(f.o.k, f.G, f.zona); const l = []; let tope = 0; for (const v of n) tope = Math.max(tope, v); const P = sala.S.P;
      /* A quien está acostado no se lo mira desde la cabeza ni desde los pies: el músculo se vería, pero el gesto no se reconoce y el cuerpo queda dado vuelta. */
      const [ex, ez, ac] = f.B.eje ?? [0, 0, 0]; const aLoLargo = (g) => (ac ? ac * 0.55 * Math.max(0, (Math.abs(Math.sin(g * PASO_AZ) * ex + Math.cos(g * PASO_AZ) * ez) - 0.6) / 0.4) : 0);
      /* Cuánto baja la cadera y cómo va la espalda se ven de costado: de frente o de espaldas, no. Si se pidió un músculo, manda el músculo. */
      const cadera = !f.zona && DE_COSTADO.test(f.G?.n ?? '') && !/sumo/i.test(f.G.n); const deFrente = (g) => (cadera ? 0.55 * Math.max(0, (Math.abs(Math.cos(g * PASO_AZ - (f.G.mira ?? 0))) - 0.55) / 0.45) : 0);
      for (let d = 0; d < NL; d++) {
        if (n[d] < tope - (cadera ? 0.65 : 0.45)) continue; const g = d % AZ; const h = Math.floor(d / AZ); const [al, th] = [ALZAS[h] * GR, f.giro + g * PASO_AZ]; const dir = [Math.cos(al) * Math.sin(th), Math.sin(al), Math.cos(al) * Math.cos(th)]; const r = hastaTecho(f.c, dir, f.r, f.piso); if (r < 2) continue;
        const p = V(f.c.x + dir[0] * r, f.c.y + dir[1] * r, f.c.z + dir[2] * r); let v = n[d] - (f.r - r) * 0.07 - aLoLargo(g) - deFrente(g); if (P && !PLANTA.dentro(P, p.x, p.z)) v -= 0.1; if (metida(f, p).length) v -= 0.15; l.push({ d, g, h, th, ph: Math.PI / 2 - al, r, p, v });
      }
      return l;
    };
    /** Cuánto estorban los equipos de al lado, a ojo: con cajas. Solo para salir para algún lado mientras se dibujan las miniaturas. */
    const aOjo = (f, l) => {
      const K = []; for (const o of equipos.values()) { const m = EQ.get(o.k); if (o.id === f.id || m.h < 0.8 || !seVe(o) || o.c.distanceTo(f.c) > f.r + o.R + 0.4) continue; K.push([o.mm.clone().invert(), m.w / 2 + 0.05, m.d / 2 + 0.05, m.h]); } const p = V();
      for (const q of l) { let x = 0; for (const [inv, w, d, h] of K) for (let i = 10; i >= 3; i--) { p.copy(f.c).lerp(q.p, i / 10).applyMatrix4(inv); if (Math.abs(p.x) < w && Math.abs(p.z) < d && p.y < h && p.y > -0.1) { x += i === 10 ? 0.5 : 0.16; break; } } q.s = q.v - x; } return l;
    };

    /* ── Las miniaturas: qué tapa de verdad ── */
    /* Cada una es la toma desde un lado, chiquita: el cuerpo en las dos puntas del gesto (en el alfa: medio, cuerpo; entero, el músculo) y encima, si queda adelante, el número de lo que tapa. */
    const LADO = 64; const COLS = 8; const FILAS = 4; const NADIE = 0; const EDIFICIO = 255; const rtE = new T.WebGLRenderTarget(LADO * COLS, LADO * FILAS, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); const camE = new T.PerspectiveCamera(); camE.matrixAutoUpdate = true;
    const uCerca = { value: 1 }; const uZonas = { value: new Float32Array(18) }; const SALE = 'varying float id, le; uniform float uCerca; void main() { gl_FragColor = vec4(id / 255., step(le, uCerca), 0., 0.); }'; const FIN = 'le = -mvPosition.z; gl_Position = projectionMatrix * mvPosition; }';
    const PIEL = `#include <common>
#include <skinning_pars_vertex>`; const PIEL2 = `#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
`;
    const tapando = (vs) => new T.ShaderMaterial({ side: T.DoubleSide, depthWrite: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { uCerca }, vertexShader: vs, fragmentShader: SALE });
    const M = {
      cuerpo: new T.ShaderMaterial({ uniforms: { uZonas }, vertexShader: `${PIEL}
attribute vec4 aDat; uniform float uZonas[18]; varying float z; void main() { int a = int(aDat.x + .5), b = int(aDat.z + .5); z = max(uZonas[a], (b == 11 || b == 14) ? uZonas[b] : 0.);
${PIEL2}
#include <project_vertex>
}`, fragmentShader: 'varying float z; void main() { gl_FragColor = vec4(0., 0., 0., z > .5 ? 1. : .5); }' }),
      equipo: tapando(`attribute float iId; varying float id, le; void main() { id = iId; vec4 mvPosition = viewMatrix * instanceMatrix * vec4(position, 1.); ${FIN}`),
      gente: tapando(`${PIEL}
varying float id, le; void main() { id = modelMatrix[3][0];
${PIEL2}
vec4 mvPosition = viewMatrix * vec4(transformed, 1.); ${FIN}`),
      edificio: tapando(`varying float id, le; void main() { id = ${EDIFICIO}.; vec4 q = vec4(position, 1.);
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
vec4 mvPosition = viewMatrix * modelMatrix * q; ${FIN}`),
      cristal: new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: `void main() { vec4 q = vec4(position, 1.);
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
gl_Position = projectionMatrix * viewMatrix * modelMatrix * q; }`, fragmentShader: 'void main() { gl_FragColor = vec4(0., 0., 1., 0.); }' }),
      silueta: new T.ShaderMaterial({ vertexShader: `${PIEL}
varying float le; void main() {
${PIEL2}
#include <project_vertex>
le = -mvPosition.z; }`, fragmentShader: 'varying float le; void main() { gl_FragColor = vec4(1., le, 0., 1.); }' }),
      borra: pase('uniform sampler2D t; uniform vec2 p; varying vec2 u; void main() { vec2 c = vec2(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float k = exp(float(i * i) * -.09); c += texture2D(t, u + float(i) * p).rg * k; w += k; } gl_FragColor = vec4(c / w, 0., 1.); }', { t: { value: null }, p: { value: new T.Vector2() } }),
      junta: Object.assign(pase('uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = texture2D(t, u); }', { t: { value: null } }), { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }),
    };
    /* La esfera va puesta de antemano: si no, three la calcula punto por punto la primera vez que dibuja cada malla, y se nota. */ const NADA = new T.Sphere(); const quieta = (m) => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.boundingSphere = NADA; return m; }; const escena = () => { const s = new T.Scene(); s.matrixWorldAutoUpdate = false; return s; }; const [eC, eO, eM] = [escena(), escena(), escena()]; const inst = new Map(); const gG = new T.Group(); eO.add(gG);
    const cuerpos = [null, null]; const IDEM = new T.Matrix4();
    const unCuerpo = (i, P, mat, s, nivel) => { let m = cuerpos[i]; if (!m || m.userData.P !== P) { if (m) m.parent.remove(m); m = cuerpos[i] = quieta(new T.SkinnedMesh(P.mallas[nivel], mat)); m.bind(P.malla.skeleton, IDEM); m.userData.P = P; s.add(m); } return m; };
    /** Deja lista la prueba de un foco: el cuerpo en las dos puntas y, alrededor, todo lo que podría tapar. */
    const prepara = (f, viva) => {
      const X = new T.Matrix4().multiplyMatrices(f.o.mm, f.B.M); [0, 4].forEach((k, i) => { const P = molde(f.quien, i); const q = f.G.pose(...momento(f.G, k), P.med); if (f.B.ref) q.pel = [f.B.ref[0], q.pel[1], f.B.ref[1]]; P.poner(q); X.decompose(P.g.position, P.g.quaternion, P.g.scale); P.g.updateMatrixWorld(true); P.huesos(); unCuerpo(i, P, M.cuerpo, eC, 3).visible = true; });
      uZonas.value.fill(0); for (const z of f.musculos) uZonas.value[MUSCULOS[z]] = 1; const ids = [null]; const lejos = viva ? 1e9 : f.r + 0.6; for (const q of inst.values()) q.m.count = 0; gG.clear();
      for (const o of equipos.values()) { if (o.id === f.id || !seVe(o) || ids.length > 200 || o.c.distanceTo(f.c) > lejos + o.R) continue; let q = inst.get(o.k); if (!q || q.F !== o.t.F || q.cap < o.t.cap) { if (q) { eO.remove(q.m); q.m.geometry.dispose(); q.m.dispose(); } const g = o.t.F.todo; const l = g.userData.lejos; const de = l?.[3] ?? l?.[2] ?? l?.[1] ?? g; const G = new T.BufferGeometry(); G.setAttribute('position', de.attributes.position); G.setIndex(de.index); G.setAttribute('iId', new T.InstancedBufferAttribute(new Float32Array(o.t.cap), 1)); q = { m: quieta(new T.InstancedMesh(G, M.equipo, o.t.cap)), F: o.t.F, cap: o.t.cap }; q.m.count = 0; eO.add(q.m); inst.set(o.k, q); } q.m.setMatrixAt(q.m.count, o.mm); q.m.geometry.attributes.iId.setX(q.m.count++, ids.length); ids.push({ o }); }
      for (const q of inst.values()) { q.m.visible = q.m.count > 0; if (q.m.visible) q.m.instanceMatrix.needsUpdate = q.m.geometry.attributes.iId.needsUpdate = true; }
      for (const p of gente.values()) { if (p === f.p || (p.eq === f.id && !p.corrido && !f.corrido) || !p.q || ids.length > 250) continue; const c = p.P.g.position; if (Math.hypot(c.x - f.c.x, c.z - f.c.z) > lejos + 1 || (p.piso ?? 0) !== f.piso) continue; const m = (p.P.mini ??= (() => { const x = quieta(new T.SkinnedMesh(p.P.mallas[3], M.gente)); x.bind(p.P.malla.skeleton, IDEM); return x; })()); m.matrixWorld.elements[12] = ids.length; gG.add(m); ids.push({ p }); }
      return ids;
    };
    const negro = new T.Color(0, 0, 0); const claro = new T.Color(); const limpio = (f) => { ren.getClearColor(claro); const a = ren.getClearAlpha(); const era = ren.autoClear; ren.autoClear = false; ren.setClearColor(negro, 0); f(); ren.setClearColor(claro, a); ren.autoClear = era; };
    /** El edificio, tal como se vería desde ahí: cada pared se esconde si se la mira de afuera. que: lo sólido, o los vidrios. */
    const conSala = (c, que, f) => { const S = sala.S; const era = { ...S }; const bg = esc.background; S.listaEspejos = []; S.espejo = null; try { sala.mirar(c); esc.background = null; for (const [mat, capa] of que) { esc.overrideMaterial = mat; c.layers.set(capa); f(); } } finally { c.layers.set(0); esc.overrideMaterial = null; esc.background = bg; Object.assign(S, era); } };
    /** Dibuja una miniatura en el lugar `i`: desde la dirección (th, ph), a `r` del centro, con el cuerpo ocupando casi todo el cuadro. */
    const mini = (f, i, q) => {
      const s = Math.sin(q.ph); const c = q.a ?? f.c; camE.position.set(c.x + q.r * s * Math.sin(q.th), c.y + q.r * Math.cos(q.ph), c.z + q.r * s * Math.cos(q.th)); camE.lookAt(c); let { tx, ty } = q; if (!tx) { const R = ocupa(f.W, c, ejes(q.th, q.ph), q.r); tx = Math.max(-R[0], R[1]) * 1.3 + 0.03; ty = Math.max(-R[2], R[3]) * 1.2 + 0.03; } const n = 0.06; camE.projectionMatrix.makePerspective(-tx * n, tx * n, ty * n, -ty * n, n, q.r + f.B.R + 0.6); camE.projectionMatrixInverse.copy(camE.projectionMatrix).invert(); camE.updateMatrixWorld();
      uCerca.value = Math.max(0.9, q.r * 0.6); rtE.viewport.set((i % COLS) * LADO, Math.floor(i / COLS) * LADO, LADO, LADO); ren.setRenderTarget(rtE); ren.render(eC, camE); ren.render(eO, camE); conSala(camE, [[M.edificio, 2], [M.cristal, 4]], () => ren.render(esc, camE));
    };
    /** Lee lo dibujado sin frenar a la placa: se pide ahora y se busca cuando esté. */
    const leer = (n) => { const h = Math.ceil(n / COLS) * LADO; const w = LADO * COLS; const b = gl.createBuffer(); ren.setRenderTarget(rtE); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); ren.setRenderTarget(null); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return { b, s, w, h, t: 0 }; };
    const llego = (q) => { if (++q.t < 40 && gl.clientWaitSync(q.s, 0, 0) === gl.TIMEOUT_EXPIRED) return null; const d = new Uint8Array(q.w * q.h * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, q.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(q.b); gl.deleteSync(q.s); return d; };
    /** De cada miniatura: qué parte del cuerpo y del músculo queda tapada, cuánto hay en primer plano, quiénes son, y qué parte se ve a través de un vidrio. */
    const cuenta = (d, i) => { const W = LADO * COLS; const x0 = (i % COLS) * LADO; const y0 = Math.floor(i / COLS) * LADO; let [cu, mu, ct, mt, ce, vi] = [0, 0, 0, 0, 0, 0]; const por = new Map(); for (let y = 0; y < LADO; y++) for (let x = 0, o = ((y0 + y) * W + x0) * 4; x < LADO; x++, o += 4) { const [id, a] = [d[o], d[o + 3]]; const es = a > 60; if (es) { cu++; if (a > 190) mu++; } if (id === NADIE) { if (es && d[o + 2] > 127) vi++; continue; } const cer = d[o + 1] > 127; if (cer) ce++; if (!es && !cer) continue; let q = por.get(id); if (!q) por.set(id, (q = [0, 0])); if (es) { q[0]++; ct++; if (a > 190) mt++; } if (cer) q[1]++; } return { cu: ct / Math.max(1, cu), mu: mt / Math.max(1, mu || cu), ce: ce / (LADO * LADO), vi: vi / Math.max(1, cu), por: new Map([...por].map(([k, [p, q]]) => [k, [p / Math.max(1, cu), q / (LADO * LADO)]])) }; };

    /* Los trabajos, de a pedacitos entre cuadro y cuadro. */
    const cola = []; let va = null;
    const trabaja = (rapido) => {
      if (!va) { va = cola.shift(); if (!va) return false; if (!va.vale()) { va = null; return cola.length > 0; } if ((va.t = (va.t ?? 0) + 1) < 4 && [...gente.values()].some((p) => !p.q)) { cola.unshift(va); va = null; return true; /* Alguien recién llega: el cuadro que viene ya tiene su pose. */ } va.i = 0; va.ids = prepara(va.f, va.viva); limpio(() => { ren.setRenderTarget(rtE); rtE.viewport.set(0, 0, rtE.width, rtE.height); ren.setRenderTarget(rtE); ren.clear(); }); }
      if (va.lee) { const d = llego(va.lee); if (!d) return true; const { l, ids, hecho } = va; va = null; hecho(l.map((_, i) => cuenta(d, i)), ids); return cola.length > 0; }
      limpio(() => { for (let k = rapido ? 5 : 3; k > 0 && va.i < va.l.length; k--, va.i++) mini(va.f, va.i, va.l[va.i]); }); if (va.i >= va.l.length) va.lee = leer(va.l.length); else ren.setRenderTarget(null); return true;
    };

    /* ── La elección ── */
    /** A quiénes hay que transparentar para mirar desde un lado y sus vecinos: los que tapan algo del cuerpo o se meten en primer plano. */
    const marcas = (l, ids, antes = null) => { const r = new Set(); const suma = (x) => { if (x.o) { r.add(x.o); for (const p of gente.values()) if (p.eq === x.o.id) r.add(p); } else { r.add(x.p); const o = equipos.get(x.p.eq); if (o) r.add(o); } }; for (const [q, peso] of l) { if (q.vi * peso > 0.05) r.add('edificio'); for (const [id, [cu, ce]] of q.por) { const x = id === EDIFICIO ? 'edificio' : ids[id]; if (!x) continue; const ya = antes?.has(x === 'edificio' ? x : (x.o ?? x.p)) ? 0.4 : 1; if (cu * peso < 0.012 * ya && ce * peso < 0.03 * ya) continue; if (x === 'edificio') r.add(x); else suma(x); } } return r; };
    /** Quiénes están cerca, con el lugar de cada uno de sus huesos. */
    const vecinos = (f) => { const l = []; const v = V(); for (const p of gente.values()) { if (p === f.p || !p.q || (p.eq === f.id && !p.corrido && !f.corrido) || (p.piso ?? 0) !== f.piso || Math.hypot(p.P.g.position.x - f.c.x, p.P.g.position.z - f.c.z) > f.r + 1.2) continue; const B = p.P.malla.skeleton.bones; const H = new Float32Array(B.length * 3); B.forEach((b, i) => v.copy(b.position).applyMatrix4(p.P.g.matrixWorld).toArray(H, i * 3)); l.push([p, H]); } return l; };
    /** Quiénes quedarían en primer plano con el encuadre definitivo: la miniatura mira solo alrededor del cuerpo, y el cuadro es más ancho. */
    const adelante = (f, q, l) => { const s = new Set(); if (!l.length) return s; const W = libre(); const { a, th, ph, r, k } = encuadra(f, q.th, q.ph, q.r); const [tx, ty] = [(k * W.w) / W.H, (k * W.h) / W.H]; const b = ejes(th, ph); const cerca = Math.max(0.9, r * 0.6); for (const [p, H] of l) { let n = 0; for (let i = 0; i < H.length; i += 3) { const [x, y, z] = [H[i] - a.x, H[i + 1] - a.y, H[i + 2] - a.z]; const d = r + x * b[6] + y * b[7] + z * b[8]; if (d > 0.15 && d < cerca && Math.abs(x * b[0] + y * b[1] + z * b[2]) < tx * d && Math.abs(x * b[3] + y * b[4] + z * b[5]) < ty * d) n++; } if (n > 2) s.add(p); } return s; };
    /** A cuántas personas habría que volver transparentes. Un aparato se nota poco; una persona fantasma en primer plano se lleva la mirada: entre dos lados parejos, gana el que no la tiene. */
    const fantasmas = (f, q, r, ids, l) => { const s = adelante(f, q, l); for (const x of marcas([[r, 1]], ids)) if (x.P) s.add(x); return s.size; };
    const decide = (f, l, R, ids) => {
      f.probados = l; const cerca = vecinos(f); l.forEach((q, i) => { const r = R[i]; q.t = r; q.s = q.v - (0.5 * r.mu + 0.32 * r.cu + 0.7 * Math.max(0, r.ce - 0.01) + 0.2 * r.vi + 0.08 * fantasmas(f, q, r, ids, cerca)); }); const de = (g, h) => { const v = l.filter((q) => q.g === (g + AZ) % AZ); return v.find((q) => q.h === h) ?? v.sort((a, b) => b.s - a.s)[0] ?? null; };
      // Un lado vale también por lo que tiene al costado: la cámara va a girar unos grados para cada parte.
      let m = null; for (const q of l) { const [a, b] = [de(q.g - 1, q.h), de(q.g + 1, q.h)]; q.iz = a; q.de = b; /* Si al costado hay algo, gira menos: no por eso se descarta un lado bueno. */ const pierde = (x) => lim(q.s - (x?.s ?? q.s - 0.3), 0, 0.35); q.z = q.s - 0.19 * (pierde(a) + pierde(b)); if (!m || q.z > m.z) m = q; }
      const [sa, sb] = [m.iz?.s ?? m.s - 0.3, m.de?.s ?? m.s - 0.3]; const corre = lim((sb - sa) / (2 * Math.max(0.03, 2 * m.s - sa - sb)), -0.4, 0.4); const abre = (x) => lim(10 - Math.max(0, m.s - x - 0.05) * 32, 3.5, 10) * GR;
      return { th: m.th + corre * PASO_AZ - f.giro, ph: m.ph, r: m.r, abre: [abre(sa), abre(sb)], marca: marcas([[m.t, 1], ...(m.iz ? [[m.iz.t, 0.5]] : []), ...(m.de ? [[m.de.t, 0.5]] : [])], ids), s: m.s };
    };
    const acomoda = (f, q) => { f.abre = poco.matches ? [0, 0] : q.abre; f.marca = q.marca; f.b = encuadra(f, f.giro + q.th, q.ph, q.r); };
    /** Prueba los lados de un foco. Cuando termina, avisa. */
    const prueba = (f, vale, hecho) => {
      if (!f.G || !window.CUERPOS) return hecho(null); const porG = new Map(); for (const q of lados(f)) { const e = porG.get(q.g); if (!e) porG.set(q.g, [q]); else e.push(q); } const l = []; const otros = []; for (const e of porG.values()) { e.sort((a, b) => b.v - a.v); l.push(e[0]); otros.push(...e.slice(1)); } otros.sort((a, b) => b.v - a.v); l.push(...otros.slice(0, COLS * FILAS - l.length)); if (!l.length) return hecho(null);
      cola.push({ f, l, vale, hecho: (R, ids) => hecho(decide(f, l, R, ids)) }); pedir();
    };
    /** Arma la toma de una máquina. Lo que devuelve se le da a `ir`. */
    const toma = (id, G, o = {}) => {
      const f = arma(id, G, o); if (!f) return {}; const ya = previas.get(f.clave); if (ya) { f.sabe = ya; acomoda(f, ya); }
      else { const l = aOjo(f, lados(f)); l.sort((a, b) => b.s - a.s); const m = l[0] ?? { th: f.giro + 0.8, ph: 1.32, r: f.r }; f.abre = [0.14, 0.14]; f.b = encuadra(f, m.th, m.ph, m.r); }
      const { a, th, ph, r, fov } = f.b; return { a: a.toArray(), th, ph, r, fov, cine: f };
    };
    /** Elige el lado de una máquina antes de ir, sin mover la cámara: cuando vaya, ya sabe desde dónde. */
    const deAntemano = (id, G, o = {}) => new Promise((ok) => { const f = arma(id, G, o); if (!f || previas.has(f.clave)) return ok(); const v = version; prueba(f, () => v === version, (q) => { if (q && v === version) previas.set(f.clave, q); ok(); }); pedir(); });
    /** Estos equipos, y quienes los usan, quedan transparentes: la cámara está por pasarles por al lado. */
    const deja = (ids) => { if (!F) return; for (const id of ids) { const o = equipos.get(id); if (o) F.marca.add(o); for (const q of gente.values()) if (q.eq === id) F.marca.add(q); } };
    const pone = (f) => { const { a, th, ph, r, fov } = f.b; Mt.t.copy(a); Mt.th = corto(C.th, th); Mt.ph = ph; Mt.r = r; Mt.fov = fov; if (f.B.ref) sigue(f, true); f.off = 0; f.va = Math.min(f.va, 0.4); };
    /** Quiénes están ahora, y dónde: si cambia, hay que volver a mirar qué tapa. */
    const quienes = () => { let s = String(version); for (const p of gente.values()) s += `|${p.id}·${p.eq}`; return s; };
    /** A lo que tapa se le suma aquello entre lo que se metió la cámara, con quien lo esté usando. */
    const pegados = (f, l, r) => { const v = V(); for (const { a, th, ph, r: d } of l) for (const o of metida(f, v.setFromSphericalCoords(d, ph, th).add(a))) if (!r.has(o)) { r.add(o); for (const p of gente.values()) if (p.eq === o.id) r.add(p); } return r; };
    /** Con el lado ya elegido, mira de nuevo a lo largo de todo el giro con el encuadre definitivo, y anota quién queda adelante. */
    const revisa = (f, hecho) => {
      if (!f.G || !f.b || !window.CUERPOS) return hecho(); const W = libre(); const { a, th, ph, r, k } = f.b; const [tx, ty] = [(k * W.w) / W.H, (k * W.h) / W.H]; const l = (f.abre[0] + f.abre[1] > 0.02 ? [0, -f.abre[0], -f.abre[0] / 2, f.abre[1] / 2, f.abre[1]] : [0]).map((d) => ({ a, th: th + d, ph, r, tx, ty }));
      cola.push({ f, l, vale: () => F === f, hecho: (R, ids) => { if (F === f && !mano) { f.vio = quienes(); f.marca = pegados(f, l, marcas(R.map((q) => [q, 1]), ids, f.marca)); } hecho(); pedir(); } }); pedir();
    };
    /** La escena avisa que la cámara va para una máquina. */
    const empieza = (f) => {
      if (F?.id === f.id) f.marca = F.marca; F = f; mano = false; f.p = quienUsa(f.id, f.G) ?? f.p; f.dx = f.dz = null; let avisa; f.listo = new Promise((r) => { avisa = r; }); const fin = () => { f.espera = false; avisa(); }; f.espera = poco.matches && !f.sabe;
      const va_ = (q) => { if (F !== f) return fin(); if (q) { previas.set(f.clave, q); f.sabe = q; acomoda(f, q); if (!mano) pone(f); } if (poco.matches && !mano) E.salta(); f.espera = false; revisa(f, fin); pedir(); };
      if (f.sabe) va_(f.sabe); else prueba(f, () => F === f, va_);
    };
    /** Algo cambió en lo que se mira (quién entrena, dónde está la máquina): se arma de nuevo, desde donde está la cámara. */
    const rehace = () => { const { id, G, pedido } = F; const t = toma(id, G, pedido); if (!t.cine) return termina(); const { th, ph, r, fov } = t; Mt.t.set(...t.a); Object.assign(Mt, { th: corto(C.th, th), ph, r, fov }); empieza(t.cine); };
    /** Va pensando la próxima parada mientras se mira esta: al llegar, la cámara ya sabe. */
    let luego = null; const adelanta = (id, G, o = {}) => { luego = { id, G, o }; };
    const piensa = () => { const { id, G, o } = luego; luego = null; const f = arma(id, G, o); if (!f || previas.has(f.clave)) return; const v = version; prueba(f, () => v === version, (q) => { if (q && v === version) previas.set(f.clave, q); }); };
    const termina = () => { F = luego = null; mano = false; };
    /** La persona tocó: desde acá la cámara es suya. */
    const toca = () => { ultimaMano = performance.now(); if (F) mano = true; };
    const cambio = () => { version++; previas.clear(); };
    /** Cambió la parte libre de la pantalla: se acomoda el encuadre, sin cortar el giro. */
    const reencuadra = () => { if (!F?.b || mano) return; const { off, va: t } = F; F.b = encuadra(F, F.b.th, F.b.ph, F.b.r); pone(F); Mt.th += off; Object.assign(F, { off, va: t }); };
    const nuevoLibre = (i, d, a, b) => { if (L.i === i && L.d === d && L.a === a && L.b === b) return; Object.assign(L, { i, d, a, b }); reencuadra(); };

    /* ── Cuadro a cuadro ── */
    /** Un gesto que viaja lleva la cámara consigo: se corren juntas, sin que se note que la sigue. */
    const sigue = (f, deUna = false) => { const { p } = f; const pel = p?.q?.pel; if (!pel || !f.B.ref) return; const { va } = p.q; const ahi = va ? [va.x + pel[0] * Math.cos(va.g) + pel[2] * Math.sin(va.g), va.z - pel[0] * Math.sin(va.g) + pel[2] * Math.cos(va.g)] : [pel[0], pel[2]]; const [x, z] = [ahi[0] - f.B.ref[0], ahi[1] - f.B.ref[1]]; const a = f.giro + (f.G.mira ?? 0); const [dx, dz] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]; if (deUna || f.dx === null) { Mt.t.x += dx; Mt.t.z += dz; } else { Mt.t.x += dx - f.dx; Mt.t.z += dz - f.dz; C.t.x += dx - f.dx; C.t.z += dz - f.dz; } f.dx = dx; f.dz = dz; };
    const VUELTA = 19; /** Cuánto se corrió del centro del giro a los `t` segundos: un vaivén que arranca de a poco. */
    const vaiven = (f, t) => { const [a, b] = f.abre; const [m, k] = [(b - a) / 2, (a + b) / 2]; if (k < 0.01) return 0; return (m + k * Math.sin((2 * Math.PI * t) / VUELTA + Math.asin(lim(-m / k, -1, 1)))) * suave(t / 5); };
    let vs = 0; let hay = false; const hacia = (v, a, k) => { v += (a - v) * k; return Math.abs(a - v) < 0.012 ? a : v; };
    /** Lleva de a poco cada cosa a su transparencia. Devuelve si algo cambió. */
    const funde = (dt) => {
      const k = 1 - Math.exp(-dt * 7.5); let v = false; hay = false; const cerca = F && C.r < 9.5;
      for (const o of equipos.values()) { const [a, b] = [cerca && F.marca.has(o) ? 1 : 0, cerca && F.id === o.id && F.p ? 1 : 0]; const [x, y] = [o.vid ?? 0, o.sil ?? 0]; if (b && o.tocaG !== F.G) { o.tocaG = F.G; o.toca = tocadas(o.k, F.G); sella(o); } if (x !== a || y !== b) { o.vid = hacia(x, a, k); o.sil = hacia(y, b, k); sella(o); v = true; } if (o.vid || o.sil) hay = true; }
      for (const p of gente.values()) { const a = cerca && p !== F.p && F.marca.has(p) ? 1 : 0; const x = p.vid ?? 0; if (x !== a) { p.vid = hacia(x, a, k); v = true; } p.P.vv.value.x = p.vid ?? 0; if (p.vid) { hay = true; p.P.malla.layers.enable(3); } else p.P.malla.layers.disable(3); }
      const a = cerca && F.marca.has('edificio') ? 1 : 0; if (vs !== a) { vs = hacia(vs, a, k); v = true; } uSala.value.set(0, vs); if (vs) hay = true; return v;
    };
    /** La primera vez que hay gente se prueba una máquina cualquiera, sin guardar nada: así la placa ya tiene todo listo cuando se abre una de verdad, y no se nota una pausa. */
    let tibio = 0; const entibia = () => { if (![...gente.values()].some((p) => p.q)) return; const o = [...equipos.values()].find((x) => x.t.F.D.gestos?.length); if (!o) return; tibio = 1; const f = arma(o.id, o.t.F.D.gestos[0]); prueba(f, () => true, () => { tibio = 2; pedir(); }); };
    let reloj = 0; const paso = (dt, anda, enVuelo) => {
      if (!tibio && !F && window.CUERPOS) entibia(); let v = trabaja(dt < 0.024); if (F) {
        const o = equipos.get(F.id); const p = gente.get(F.p?.id) === F.p && F.p ? F.p : quienUsa(F.id, F.G); if (!o) termina(); else { F.p = p; if (!mano && (o !== F.o || !o.mm.equals(F.mm) || (p && (p.k !== F.quien || (F.G && !F.B.gente))))) rehace(); else F.o = o; }
      }
      if (F) {
        if (!mano) { sigue(F); if (anda && !poco.matches && F.b) { F.va += dt; const q = vaiven(F, F.va); Mt.th += q - F.off; C.th += q - F.off; F.off = q; v = true; } }
        if (F.G && !va && !cola.length && (reloj += dt) > 0.3) { reloj = 0; const f = F;
          if (!mano) { if (f.sabe && f.vio !== quienes()) revisa(f, () => {}); else if (luego && !enVuelo) piensa(); }
          else { // Cuando la cámara la lleva la persona, cada tanto se mira qué quedó en el medio.
            const { t, th, ph, r, fov } = C; const firma = `${th.toFixed(2)}|${ph.toFixed(2)}|${r.toFixed(1)}|${t.x.toFixed(1)}|${t.y.toFixed(1)}|${t.z.toFixed(1)}|${quienes()}`; if (firma !== f.firma && r < 9.5) { f.firma = firma; const W = libre(); const k = Math.tan((fov * GR) / 2); const l = [{ a: t.clone(), th, ph, r, tx: (k * W.w) / W.H, ty: (k * W.h) / W.H }]; cola.push({ f, viva: true, l, vale: () => F === f, hecho: ([c], ids) => { if (F === f && mano) { f.marca = pegados(f, l, marcas([[c, 1]], ids, f.marca)); pedir(); } } }); }
          }
        }
      }
      return funde(dt) || v;
    };
    /* ── El dibujo ── */
    const RG = { type: T.HalfFloatType, format: T.RGFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; const masc = new T.WebGLRenderTarget(16, 16, RG); const m2 = [0, 1].map(() => new T.WebGLRenderTarget(16, 16, { ...RG, depthBuffer: false })); const rtV = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); let cuM = null; let ult = null;
    /** La silueta del cuerpo que se mira, borrosa y con su distancia. */
    const silueta = (vp) => {
      if (F?.p?.q) ult = F.p.P; else if (tibio === 2) ult ??= [...gente.values()].find((p) => p.q)?.P; if (!(hay || tibio === 2) || !ult) return false; if (tibio === 2) tibio = 3; const P = ult; const [w, h] = [Math.max(32, rt.width >> 2), Math.max(32, rt.height >> 2)]; if (masc.width !== w || masc.height !== h) for (const x of [masc, ...m2]) x.setSize(w, h); if (!cuM || cuM.userData.P !== P) { if (cuM) eM.remove(cuM); cuM = quieta(new T.SkinnedMesh(P.mallas[2], M.silueta)); cuM.bind(P.malla.skeleton, IDEM); cuM.userData.P = P; eM.add(cuM); }
      limpio(() => { ren.setRenderTarget(masc); ren.clear(); ren.render(eM, cam); }); const alto = ((F?.b?.cy ?? 0.28) * h) / Math.tan((C.fov * GR) / 2); const paso_ = lim((alto * 0.021) / 2.36, 0.6, 1.6); const u = M.borra.uniforms; u.t.value = masc.texture; u.p.value.set(paso_ / w, 0); pinta(M.borra, m2[0]); u.t.value = m2[0].texture; u.p.value.set(0, paso_ / h); pinta(M.borra, m2[1]);
      apoyos(P, P.g.matrixWorld).forEach((q, i) => CORTE.kApoyo.value[i].copy(q));
      CORTE.kMasc.value = m2[1].texture; CORTE.kPaso.value.set(1 / rt.width, 1 / rt.height); CORTE.kLente.value.set(cam.near, cam.far); CORTE.kMundo.value.copy(vp).invert(); return true;
    };
    /** Lo que se le sacó a la toma, dibujado aparte como vidrio y sumado arriba: una sola capa, la más cercana. */
    const vidrio = () => {
      if (rtV.width !== rt.width || rtV.height !== rt.height) rtV.setSize(rt.width, rt.height); const bg = esc.background; esc.background = null; const ve = sala.g.visible; sala.g.visible = vs > 0.004; CORTE.kHondo.value = rt.depthTexture; CORTE.kFase.value = 2; cam.layers.set(3); limpio(() => { ren.setRenderTarget(rtV); ren.clear(); ren.render(esc, cam); cam.layers.set(0); M.junta.uniforms.t.value = rtV.texture; pinta(M.junta, rt); }); cam.layers.set(0); sala.g.visible = ve; esc.background = bg; CORTE.kFase.value = 1; CORTE.kHondo.value = null;
    };
    /** Prepara una pieza del edificio: con el recorte en su material, y anotada en los dos dibujos aparte (2, lo sólido que puede tapar; 3, lo que se puede volver vidrio; 4, los vidrios de verdad). El piso y la ciudad nunca quedan adelante. */
    const viste = (q) => { const l = [q.material].flat(); const lejos = l.some((m) => m.side === T.BackSide); const fondo = lejos || l.some((m) => m.defines?.CON_REFLEJO !== undefined); const solido = !l.some((m) => m.transparent); if (fondo) return q; for (const m of l) PINTURA.corta(m); if (solido) { q.layers.enable(2); q.layers.enable(3); } else if (l.some((m) => m.isMeshStandardMaterial && !m.map)) q.layers.enable(4); return q; };
    /** Un ejemplo de cada material, para ir preparando sus programas mientras carga la página. */
    const muestras = (q, deHuesos, varios) => { q.setAttribute('aDat', new T.BufferAttribute(new Float32Array(12), 4)); return { escena: [new T.Mesh(q, M.edificio), new T.Mesh(q, M.cristal)], sueltas: [deHuesos(M.cuerpo), varios(M.equipo), deHuesos(M.gente), deHuesos(M.silueta)], pases: [M.borra, M.junta], nada: eC }; };
    return {
      toma, prepara: deAntemano, deja, empieza, termina, toca, cambio, adelanta, nuevoLibre, reencuadra, paso, silueta, vidrio, viste, muestras,
      /** La persona está moviendo la cámara, o recién la soltó. */
      get enMano() { return mano && performance.now() - ultimaMano < 8000; }, get foco() { return F; }, get mano() { return mano; },
      /** La cámara la lleva el cine (y no la persona). `espera`: todavía no se movió, para no saltar dos veces. */
      get lleva() { return !!F && !mano; }, get quieta() { return poco.matches; }, get margen() { return { ...L }; }, get espera() { return !!F?.espera && !mano; },
      /* Para las pruebas: esperar a que termine de elegir, las puntas del giro, y dejar todo como quedaría sin esperar los fundidos. */
      lista: () => F?.listo ?? Promise.resolve(), puntas: () => { if (!F?.b) return []; const { a, th, ph, r, fov } = F.b; return [0, -F.abre[0], F.abre[1]].map((d) => ({ a: a.toArray(), th: th + d, ph, r, fov, cine: true })); }, fija: () => { if (!F) return; F.dx = F.dz = 0; if (F.B.ref && F.b) { Mt.t.copy(F.b.a); sigue(F, true); C.t.copy(Mt.t); } for (let i = 0; i < 9; i++) funde(0.5); aplicar(); },
    };
  };
  return { AZ, ALZAS, piel, apoyos, enMaquina, momento, bulto, notas, tocadas, montar };
})();
