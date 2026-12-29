/* La forma fina, la luz y la ropa que eligió Elián (26/12), puestas sobre el cuerpo de cualquier persona. Lo arma armar.cjs: no se edita a mano.
   La cinta sigue mandando: después de cada retoque, cada perímetro vuelve a lo que daba. */
'use strict';
window.ESTETICA = (() => {
const T = THREE, N = NUCLEO, PIEZAS = {}, TALLA = { value: 1.76 }; let ambiente = () => null;
const sua = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pl = (tri, sub, bi, cre, abd, mus, pan) => ({ triceps: tri, subescapular: sub, biceps: bi, cresta: cre, supraespinal: cre * .8, abdominal: abd, muslo: mus, pantorrilla: pan });
const CUERPOS = { m: { atletica: { talla: 166, hombros: 102, pecho: 88, brazo: 28, antebrazo: 24, cintura: 68, abdomen: 75, cadera: 98, muslo: 57.5, pantorrilla: 36.5, p: pl(13, 9, 6, 10, 13, 18, 11) } }, h: { atletico: { talla: 178, hombros: 125, pecho: 105, brazo: 36.5, antebrazo: 30, cintura: 81, abdomen: 84, cadera: 99, muslo: 60, pantorrilla: 39, p: pl(7, 10, 4, 10, 13, 10, 7) } } };
/** Devuelve las medidas pedidas a la cinta: lo que un retoque agrega o saca en la vuelta se compensa parejo alrededor de esa altura. */
function volverAMedir(ctx, vueltas = 10) {
  const { d, P, H, med } = ctx, n = d.n;
  for (let v = 0; v < vueltas; v++) {
    const c = N.cinta(d, P, H), Nn = N.normales(d, P);
    for (const s of N.SITIOS) {
      if (!(med[s] > 0)) continue; const falta = med[s] - c[s]; if (Math.abs(falta) < .02) continue;
      const z0 = N.alturaDe(d, s), brazo = N.BRAZO.has(s), an = brazo ? .040 : N.PIERNA.has(s) ? .055 : s === 'hombros' ? .030 : .034, em = .8 * falta / 100 / (2 * Math.PI);
      for (let i = 0; i < n; i++) { const w = Math.exp(-(((d.p[i * 3 + 2] - z0) / an) ** 2)) * (brazo ? sua(.4, .7, d.br[i]) : s === 'hombros' ? 1 : 1 - sua(.3, .6, d.br[i])); if (w < .01) continue; if (i >= d.nm) P[i * 3] += em * w * Nn[i * 3]; P[i * 3 + 1] += em * w * Nn[i * 3 + 1]; }
    }
  }
}
/** Normales de una malla de triángulos. Los puntos de la línea del medio (x de reposo = 0) quedan sin componente de costado. */
function normalesTri(P, ix, r, B) { r.fill(0); for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { r[q] += x; r[q + 1] += y; r[q + 2] += z; } } for (let i = 0; i < r.length; i += 3) { if (B && Math.abs(B[i / 3 * 4]) < 1e-6) r[i] = 0; const l = Math.hypot(r[i], r[i + 1], r[i + 2]) || 1; r[i] /= l; r[i + 1] /= l; r[i + 2] /= l; } return r; }

/* La forma fina del original de Blender Studio (Human Base Meshes, realista), puesta sobre el cuerpo de BE.
   De cada punto del original se guarda cuánto se aparta de su propia versión alisada (el «detalle»: pecho, abdomen, oblicuos, clavículas, escápulas,
   rodillas), medido en el marco de la superficie alisada. Acá se le saca al cuerpo de BE su propia banda fina y se le pone la del original.
   El tamaño de cada segmento (lo que mide la cinta) lo sigue decidiendo BE: al detalle y a la banda propia se les saca la media de cada anillo (sinGrosor).
   Sirve en el navegador (PIEZAS.original) y en node (para calcular el detalle: ver original/detalle.cjs). */
(function () {
  'use strict';
  const VUELTAS = 60;
  /** Vecinos de cada punto, por los lados de la malla. */
  function vecinos(d) { if (d._vec) return d._vec; const n = d.n, ed = d.ed, c = new Uint32Array(n + 1); for (let i = 0; i < ed.length; i++) c[ed[i] + 1]++; for (let i = 0; i < n; i++) c[i + 1] += c[i]; const v = new Uint32Array(ed.length), k = Uint32Array.from(c.subarray(0, n)); for (let i = 0; i < ed.length; i += 2) { v[k[ed[i]]++] = ed[i + 1]; v[k[ed[i + 1]]++] = ed[i]; } return (d._vec = { c, v }); }
  /** La malla alisada. La mitad izquierda es el espejo: los puntos del medio se quedan en x = 0 y sus vecinos de costado pesan doble. */
  function alisar(d, P, vueltas = VUELTAS) {
    const { c, v } = vecinos(d), n = d.n, nm = d.nm; let A = Float32Array.from(P), B = new Float32Array(n * 3);
    for (let i = 0; i < nm; i++) A[i * 3] = 0;
    for (let k = 0; k < vueltas; k++) {
      for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0, q = 0; const medio = i < nm; for (let j = c[i]; j < c[i + 1]; j++) { const b = v[j], w = medio && b >= nm ? 2 : 1; x += w * A[b * 3]; y += w * A[b * 3 + 1]; z += w * A[b * 3 + 2]; q += w; } if (!q) { B[i * 3] = A[i * 3]; B[i * 3 + 1] = A[i * 3 + 1]; B[i * 3 + 2] = A[i * 3 + 2]; continue; } B[i * 3] = medio ? 0 : .5 * A[i * 3] + .5 * x / q; B[i * 3 + 1] = .5 * A[i * 3 + 1] + .5 * y / q; B[i * 3 + 2] = .5 * A[i * 3 + 2] + .5 * z / q; }
      [A, B] = [B, A];
    }
    return A;
  }
  /** El marco de cada punto: la normal y dos direcciones sobre la superficie (la primera, hacia su primer vecino). Nueve números por punto. */
  function marcos(d, S, N) {
    const { c, v } = vecinos(d), n = d.n, Nn = N.normales(d, S), M = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) { let nx = Nn[i * 3], ny = Nn[i * 3 + 1], nz = Nn[i * 3 + 2]; if (i < d.nm) { nx = 0; const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; } const b = v[c[i]]; let ax = S[b * 3] - S[i * 3], ay = S[b * 3 + 1] - S[i * 3 + 1], az = S[b * 3 + 2] - S[i * 3 + 2]; const e = ax * nx + ay * ny + az * nz; ax -= e * nx; ay -= e * ny; az -= e * nz; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; M.set([nx, ny, nz, ax, ay, az, ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax], i * 9); }
    return M;
  }
  /** V (vectores en el espacio) → sus tres números en el marco de cada punto. */
  function alMarco(M, V, k = 1) { const n = V.length / 3, r = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) r[i * 3 + a] = k * (V[i * 3] * M[i * 9 + a * 3] + V[i * 3 + 1] * M[i * 9 + a * 3 + 1] + V[i * 3 + 2] * M[i * 9 + a * 3 + 2]); return r; }
  if (typeof module !== 'undefined') { module.exports = { VUELTAS, vecinos, alisar, marcos, alMarco }; return; }

  const sua = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, HECHO = {}, CAIDA = .25;
  /** Le saca a `V` (tres números por punto en el marco; el primero va por la normal) la media de la componente normal de cada anillo. El alisado encoge los segmentos,
      así que «original menos alisado» trae grosor además de relieve: sin esto la pieza cambiaba perímetros de a centímetros (lo midió el revisor del 26/12).
      La media se toma por altura (ventana suave de unos 2 cm), por separado en el brazo y en el resto, con el peso `w` (dónde se va a usar). */
  function sinGrosor(d, V, w) {
    const n = d.n, K = 260, acc = [new Float64Array(K), new Float64Array(K), new Float64Array(K), new Float64Array(K)], cas = (i) => Math.min(K - 1, Math.max(0, Math.floor(d.p[i * 3 + 2] * K)));
    for (let i = 0; i < n; i++) { const k = cas(i), b = sua(.3, .7, d.br[i]), q = w[i]; acc[0][k] += q * (1 - b) * V[i * 3]; acc[1][k] += q * (1 - b); acc[2][k] += q * b * V[i * 3]; acc[3][k] += q * b; }
    const med = [new Float32Array(K), new Float32Array(K)]; let mx = 0;
    for (let g = 0; g < 2; g++) for (let k = 0; k < K; k++) { let a = 0, b = 0; for (let j = Math.max(0, k - 10); j <= Math.min(K - 1, k + 10); j++) { const e = Math.exp(-.5 * ((j - k) / 3) ** 2); a += e * acc[g * 2][j]; b += e * acc[g * 2 + 1][j]; } med[g][k] = b > 1e-6 ? a / b : 0; mx = Math.max(mx, Math.abs(med[g][k])); }
    for (let i = 0; i < n; i++) { const k = cas(i), b = sua(.3, .7, d.br[i]); V[i * 3] -= (1 - b) * med[0][k] + b * med[1][k]; }
    return mx;
  }
  /** Los perímetros sin su pliegue (brazo, muslo, pantorrilla) sobre la talla, como los deja el núcleo: usa los pliegues que el núcleo completa cuando falta alguno. */
  const magro = (A) => { const c = A?.est?.[0]?.corr ?? {}, t = (A?.H ?? 0) * 100; return ['brazo', 'muslo', 'pantorrilla'].map((s) => (c[s] > 0 && t > 0 ? c[s] / t : null)); };
  /** Cuánto músculo tiene la persona frente al cuerpo de referencia. Con eso el relieve de los vientres musculares se ve más o menos (de 0,7 a 1,15):
      el original es un cuerpo entrenado y no todos lo son. Elección estética, sin calibrar. */
  function musculo(a, b) { let r = 0, q = 0; for (let i = 0; i < 3; i++) if (a[i] && b[i]) { r += a[i] / b[i]; q++; } return q ? Math.min(1.15, Math.max(.7, 1 + 1.6 * (r / q - 1))) : 1; }
  /** Lo que se calcula una vez por sexo: el detalle del original, la banda fina propia del cuerpo de BE de referencia (el atlético) y las máscaras. */
  function preparar(s, d, N) {
    const n = d.n, D = new Float32Array(Uint8Array.from(atob(window.DETALLE[s]), (c) => c.charCodeAt(0)).buffer), ref = CUERPOS[s][s === 'm' ? 'atletica' : 'atletico'];
    const A = N.ajustar(d, [{ ...structuredClone(ref), fecha: 'x', d: {} }]); A.est[0].caida *= CAIDA;   /* la misma caída con la que después se arma cada cuerpo */
    const Sr = { ap: new Float32Array(n), xl: new Float32Array(n) }, B = Float32Array.from(N.cuerpo(d, A.est[0], A.hueso, A.H, undefined, Sr).P), gr = Float32Array.from(Sr.t, (v) => v / A.H);
    const S = alisar(d, B), M = marcos(d, S, N), V = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) V[i] = S[i] - B[i];
    const art = d.F.art ?? {}, zm = art.muneca?.[2] ?? .53, zc = art.codo?.[2] ?? .665, zr = art.rodilla?.[2] ?? .31, zt = art.tobillo?.[2] ?? .05, { c: vc, v: vv } = vecinos(d);
    /* La mama de ella: es la del núcleo, siempre. Con grasa baja y cambia de lugar; mezclarla con la del original daba dos pliegues en los cuerpos intermedios. */
    let pe = new Float32Array(n), q = new Float32Array(n), gmx = 0; if (d.gm) { for (let i = 0; i < n; i++) gmx = Math.max(gmx, d.gm[i]); for (let i = 0; i < n; i++) pe[i] = gmx ? sua(.03, .25, d.gm[i] / gmx) : 0; for (let v = 0; v < 10; v++) { for (let i = 0; i < n; i++) { let a = pe[i], b = 1; for (let j = vc[i]; j < vc[i + 1]; j++) { a += pe[vv[j]]; b++; } q[i] = Math.max(pe[i], a / b); } [pe, q] = [q, pe]; } }
    /* El original trae su propio pecho en el detalle y no cae donde el de BE: en ella, todo el frente del tórax queda como lo arma el núcleo (si no, quedaban restos sueltos del pecho del original alrededor de la mama). */
    if (s === 'm') for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2]; pe[i] = Math.max(pe[i], sua(.655, .69, z) * (1 - sua(.775, .80, z)) * sua(0, .4, -d.nn[i * 3 + 1]) * (1 - sua(.3, .6, d.br[i]))); }
    if (s === 'h') for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2]; pe[i] = sua(.690, .722, z) * (1 - sua(.800, .822, z)) * sua(-.25, .15, -d.nn[i * 3 + 1]) * (1 - sua(.35, .65, d.br[i])); }
    /* w: dónde va (no en manos, pies, cara ni mama; tampoco en el pliegue de la axila ni en la ingle, donde el traspaso daba vuelta caras).
       mb: vientres musculares (0 en rodilla, tobillo, codo, muñeca, clavícula y cuello: ahí el relieve es hueso y no cambia con el músculo).
       ab: el frente del abdomen de ella, que va sin surcos. */
    const w = new Float32Array(n), mb = new Float32Array(n), ab = new Float32Array(n), cerca = (z, c, a, b) => 1 - sua(a, b, Math.abs(z - c));
    for (let i = 0; i < n; i++) {
      const z = d.p[i * 3 + 2], br = d.br[i], b = sua(.3, .7, br), axila = sua(.15, .35, br) * (1 - sua(.80, .95, br)) * (1 - sua(.765, .80, z)), ingle = (1 - sua(.004, .02, Math.abs(d.p[i * 3]))) * cerca(z, .50, .02, .045);
      w[i] = sua(.045, .075, z) * (1 - sua(.850, .875, z)) * (1 - sua(.4, .7, br) * (1 - sua(zm, zm + .03, z))) * (1 - pe[i]) * (1 - axila) * (1 - ingle);
      mb[i] = (1 - b) * (1 - cerca(z, zr, .03, .055)) * sua(zt + .03, zt + .07, z) * (1 - sua(.775, .80, z)) + b * (1 - cerca(z, zc, .02, .04)) * sua(zm + .02, zm + .05, z);
      ab[i] = s === 'm' ? sua(.48, .52, z) * (1 - sua(.645, .675, z)) * sua(0, .5, -d.nn[i * 3 + 1]) * (1 - b) : 0;
    }
    if (s === 'h') for (let i = 0; i < n; i++) { const q = 1 - ABDOMEN.saca(Math.abs(d.p[i * 3]), d.p[i * 3 + 2], d.nn[i * 3 + 1]) * (1 - sua(.3, .6, d.br[i])); for (let j = 0; j < 3; j++) D[i * 3 + j] *= q; D[i * 3] += (1 - q) * ABDOMEN.fondo(Math.abs(d.p[i * 3]), d.p[i * 3 + 2]); }
    const propia = alMarco(M, V, 1 / A.H), g1 = sinGrosor(d, propia, w), g2 = sinGrosor(d, D, w);
    void (`grosor que traía el alisado (${s}, mm a 1,75 m): hasta ${(g1 * 1750).toFixed(1)} en BE y ${(g2 * 1750).toFixed(1)} en el original; se sacó de los dos`);
    return { D, propia, w, gr, mb, ab, magro: magro(A) };
  }
  /** Con mucha grasa el núcleo deja un bulto suelto en la espalda alta, debajo de la axila. La capa de grasa de ESA zona se empareja un poco entre vecinos y se
      devuelve a la zona lo que se haya ido (la suma no cambia): es un alisado local de la capa de grasa, no de la piel, y no toca flanco ni lumbar. */
  function repartir(ctx, vueltas = 24) {
    const { d, P } = ctx, n = d.n, g0 = ctx.grasa; if (!g0) return null; const { c: vc, v: vv } = vecinos(d), g = Float32Array.from(g0), q = new Float32Array(n), mk = new Float32Array(n); let hay = 0;
    for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2]; mk[i] = sua(.63, .67, z) * (1 - sua(.77, .81, z)) * sua(.1, .5, d.nn[i * 3 + 1]) * (1 - sua(.3, .6, d.br[i])); hay += mk[i]; } if (!hay) return g;
    for (let v = 0; v < vueltas; v++) { for (let i = 0; i < n; i++) { if (!mk[i]) continue; let a = g[i], b = 1; for (let j = vc[i]; j < vc[i + 1]; j++) { a += g[vv[j]]; b++; } q[i] = a / b; } for (let i = 0; i < n; i++) if (mk[i]) g[i] += (q[i] - g[i]) * mk[i]; }
    let ido = 0; for (let i = 0; i < n; i++) ido += g0[i] - g[i]; const vuelve = ido / hay; for (let i = 0; i < n; i++) g[i] += vuelve * mk[i];
    let mx = 0; for (let i = 0; i < n; i++) { const dt = g[i] - g0[i]; if (!dt) continue; mx = Math.max(mx, Math.abs(dt)); for (let j = i < d.nm ? 1 : 0; j < 3; j++) P[i * 3 + j] += dt * d.nn[i * 3 + j]; }
    void ('espalda alta: emparejar la grasa mueve hasta ' + (mx * 1000).toFixed(1) + ' mm'); return g;
  }
  /** ctx: { s, d, P, H, med, N, A, grasa }. Cambia ctx.P. La forma del original se ve entera donde el cuerpo tiene la grasa del de referencia y se va tapando,
      punto por punto, donde hay más grasa encima: desde 2 mm de más empieza a taparse y con `hasta` mm de más ya no queda nada. `cuanto`: fuerza un valor parejo, para probar. */
  PIEZAS.original = (ctx, cuanto, hasta = 16) => {
    const { s, d, P, H, N } = ctx, n = d.n, C = (HECHO[s] ??= preparar(s, d, N)), G = cuanto == null ? repartir(ctx) : ctx.grasa, S = alisar(d, P), M = marcos(d, S, N), { c: vc, v: vv } = vecinos(d); let k = new Float32Array(n).fill(cuanto ?? 1), q = new Float32Array(n);
    if (cuanto == null && G) { let mx = 0; for (let i = 0; i < n; i++) { const e = Math.max(0, G[i] / H - C.gr[i]) * H * 1000; mx = Math.max(mx, e); k[i] = 1 - sua(2, hasta, e); } for (let v = 0; v < 6; v++) { for (let i = 0; i < n; i++) { let a = k[i], b = 1; for (let j = vc[i]; j < vc[i + 1]; j++) { a += k[vv[j]]; b++; } q[i] = a / b; } [k, q] = [q, k]; } void (`grasa de más (${s}): hasta ${mx.toFixed(1)} mm`); }
    const fmu = cuanto == null && ctx.A ? musculo(magro(ctx.A), C.magro) : 1; ctx.seVe = k; ctx.fmu = fmu; if (cuanto == null) void (`músculo (${s}): ${fmu.toFixed(2)} del relieve del original`);
    for (let i = 0; i < n; i++) { const w = C.w[i] * k[i]; if (!w) continue; const f = (1 + (fmu - 1) * C.mb[i]) * (1 - .55 * C.ab[i]), a = C.propia[i * 3] + C.D[i * 3] * f, b = C.propia[i * 3 + 1] + C.D[i * 3 + 1] * f, c = C.propia[i * 3 + 2] + C.D[i * 3 + 2] * f; for (let j = i < d.nm ? 1 : 0; j < 3; j++) P[i * 3 + j] += w * H * (a * M[i * 9 + j] + b * M[i * 9 + 3 + j] + c * M[i * 9 + 6 + j]); }
  };
})();

/* La cabeza sin rostro, con los planos de la referencia: cejas de borde neto, un hueco amplio y parejo debajo, la nariz en cuña y el mentón. Y el cuello. */

PIEZAS.cabeza = (ctx) => {
  const { d, s, vuelta } = ctx, n = d.n, el = s === 'h', w = new Float32Array(n), g = (x, a) => Math.exp(-(x / a) * (x / a));
  /* Debajo del mentón había un escalón: se redondea, y la sombra pintada ahí se aclara (la de verdad la pone la luz). */
  for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2], y = d.p[i * 3 + 1], X = Math.abs(d.p[i * 3]); w[i] = sua(.846, .860, z) * (1 - sua(.892, .904, z)) * (1 - sua(.45, .80, -d.nn[i * 3 + 1]) * sua(.868, .878, z) * sua(-.020, -.030, y)) * (1 - sua(.000, .012, y)) * (1 - sua(.034, .044, X)); if (z > .80 && d.br[i] < .3) d.ao[i] = Math.max(d.ao[i], z > .845 && z < .90 ? .95 : .84); }
  for (let k = 0; k < 90; k++) vuelta(w, .5);
  /* El cuello subía recto y doblaba en ángulo contra el mentón. Ahí los puntos están tan juntos que promediar con los vecinos no alcanza: se promedia por distancia (radio .006 de la talla) y sin que pese más donde hay más puntos. */
  { const { P, H } = ctx, l = [], m = []; for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2], y = d.p[i * 3 + 1], X = Math.abs(d.p[i * 3]); if (z < .835 || z > .915 || y > .03 || X > .085 || d.br[i] > .2) continue; l.push(i); m.push(sua(.862, .872, z) * (1 - sua(.884, .893, z)) * (1 - sua(-.016, -.004, y)) * (1 - sua(.040, .056, X))); }
    const r = .006 * H, r2 = 2 * r * r, c = l.length, or = l.map((_, i) => i).sort((a, b) => P[l[a] * 3 + 2] - P[l[b] * 3 + 2]), L = or.map((i) => l[i]), ma = or.map((i) => m[i]), Q = new Float64Array(c * 3), junto = new Float64Array(c), lee = () => { for (let u = 0; u < c; u++) for (let j = 0; j < 3; j++) Q[u * 3 + j] = P[L[u] * 3 + j]; }; lee();
    { const k = r2 * .06, lejos = k * 30, al = Math.sqrt(lejos); for (let u = 0, v0 = 0; u < c; u++) { const x = Q[u * 3], y = Q[u * 3 + 1], z = Q[u * 3 + 2]; while (Q[v0 * 3 + 2] < z - al) v0++; let s0 = 0; for (let v = v0; v < c && Q[v * 3 + 2] <= z + al; v++) { const dx = x - Q[v * 3], dy = y - Q[v * 3 + 1], dz = z - Q[v * 3 + 2], q = dx * dx + dy * dy + dz * dz; if (q > lejos) continue; s0 += Math.exp(-q / k) * (1 + Math.exp(-4 * x * Q[v * 3] / k)); } junto[u] = 1 / s0; } }
    for (let k = 0; k < 3; k++) { if (k) lee(); const al = Math.sqrt(6 * r2) + .004 * H; for (let u = 0, v0 = 0; u < c; u++) { const x = Q[u * 3], y = Q[u * 3 + 1], z = Q[u * 3 + 2]; while (v0 < c && Q[v0 * 3 + 2] < z - al) v0++; if (ma[u] < .01) continue; let w0 = 0, ox = 0, oy = 0, oz = 0; for (let v = v0; v < c && Q[v * 3 + 2] <= z + al; v++) { const qx = Q[v * 3], qy = Q[v * 3 + 1], qz = Q[v * 3 + 2], yz = (y - qy) ** 2 + (z - qz) ** 2, b = ((x - qx) ** 2 + yz) / r2, b2 = ((x + qx) ** 2 + yz) / r2; if (b <= 6) { const h = Math.exp(-b) * junto[v]; w0 += h; ox += h * qx; oy += h * qy; oz += h * qz; } if (b2 <= 6) { const h = Math.exp(-b2) * junto[v]; w0 += h; ox -= h * qx; oy += h * qy; oz += h * qz; } } const i = L[u] * 3, g = ma[u]; if (L[u] >= d.nm) P[i] += g * (ox / w0 - x); P[i + 1] += g * (oy / w0 - y); P[i + 2] += g * (oz / w0 - z); } } }
  /* La malla trae las comisuras de los ojos y de la boca cerradas en un punto: se borran, y también su sombra pintada. */
  const ca = new Float32Array(n); for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2], y = d.p[i * 3 + 1], X = Math.abs(d.p[i * 3]); ca[i] = y < -.012 && z > .872 && z < .985 && d.br[i] < .2 ? Math.min(1, g(Math.hypot(X - .028, z - .942), .016) + g(Math.hypot(X * .6, z - .8935), .010)) : 0; if (ca[i] > .05) d.ao[i] = Math.max(d.ao[i], .92); } for (let k = 0; k < 90; k++) vuelta(ca, .5);
  /* Los pocitos de adelante del cuello: se borran; el relieve de abajo los reemplaza. */
  const cu = new Float32Array(n); for (let i = 0; i < n; i++) { const z = d.p[i * 3 + 2], y = d.p[i * 3 + 1], X = Math.abs(d.p[i * 3]); cu[i] = sua(.800, .818, z) * (1 - sua(.858, .872, z)) * (1 - sua(-.010, .006, y)) * (1 - sua(.030, .046, X)) * (d.br[i] < .2 ? 1 : 0); } for (let k = 0; k < 22; k++) vuelta(cu, .5);
  const f = el ? 1.12 : .95, zc = el ? .9505 : .9515;
  return (X, y, z, br, ny) => {
    if (z < .80 || br > .5) return [0, 0];
    let a = 0, b = 0; const fr = sua(.012, .034, -y) * sua(.10, .45, -ny);
    if (z > .868 && fr > 0) {
      const e = (x, a, b2) => g(x, x > 0 ? a : b2);                                                       // campana con un ancho para arriba y otro para abajo
      const ceja = zc - .0010 * sua(.018, .040, X), u = Math.min(1, Math.max(0, (ceja - z) / (ceja - .9205)));
      const cuenca = e(z - (ceja - .0105), .0085, .0170) * e(X - .0170, .0135, .0120);                   // el hueco del ojo: hondo cerca de la nariz, se pierde hacia el pómulo
      const nariz = (.0006 + .0030 * Math.pow(u, 1.2)) * g(X, .0048 + .0032 * u) * sua(.9055, .9235, z) * (1 - sua(ceja - .004, ceja + .010, z));
      a += f * .0026 * cuenca + f * .0006 * g(X, .008) * g(z - ceja + .004, .007);
      a -= f * nariz;
      a -= f * .0005 * g(z - ceja - .0050, .0075) * (1 - sua(.018, .040, X));                            // el arco de la ceja
      a -= .0010 * g(X - .029, .011) * g(z - .926, .013);                                                 // el pómulo
      a -= f * .0005 * g(z - .9040, .0065) * g(X, .0130);                                                 // la zona de la boca, apenas llena y sin labios
      a += f * .0003 * g(z - .8955, .0050) * g(X, .0140); a -= f * .0016 * g(z - .8860, .0070) * g(X, el ? .0150 : .0110);   // el hueco de abajo y el mentón
      a *= fr * sua(.880, .887, z);   // el relieve de la cara termina en el borde del mentón: el cuello no lo lleva
    }
    if (el) b += .0016 * g(z - .8985, .0085) * g(X - .031, .008) * sua(-.03, .01, -y) ;                 // la mandíbula de él, más marcada
    if (z < .905 && z > .812) {   // el cuello: el músculo que baja de atrás de la oreja al hueco del esternón
      const t = Math.min(1, Math.max(0, (z - .826) / .064)), cx = .0065 + .0275 * t, del = sua(-.30, .25, -ny);
      b += (el ? .0017 : .0013) * g(X - cx, .0058 + .003 * t) * del * sua(.818, .832, z) * (1 - sua(.860, .877, z));
      b -= (el ? .0024 : .0018) * g(X, .0080) * g(z - (el ? .823 : .8215), .0068) * del;
    }
    return [a, b];
  };
};
/* El pectoral de él: el del original remata en punta abajo y de costado parece que cuelga. Se le pasa parte de lo de abajo a la mitad de arriba y se abre el pliegue.
   El contorno del pecho lo vuelve a poner la cinta. Elección estética. */

PIEZAS.pecho = (ctx) => {
  if (ctx.s !== 'h') return null; const g = (x, a) => Math.exp(-(x / a) * (x / a));
  return (X, y, z, br, ny) => {
    if (z < .68 || z > .85 || br > .5) return [0, 0]; const fr = sua(.05, .55, -ny) * (1 - sua(.2, .5, br)); if (!fr) return [0, 0];
    const l = sua(.006, .024, X) * (1 - sua(.070, .092, X));
    return [0, fr * l * (-.0044 * g(z - .7500, .0140) * g(X - .053, .032) + .0030 * g(z - .7900, .0200) + .0009 * g(z - .7270, .0110))];
  };
};

/* La luz del estudio y la piel: mate, cálida, con grano fino; y el borde de luz celeste a un lado y violeta al otro. */

const RUIDO = `
  float azar(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ruido(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y), mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
/** El borde de luz: finito, del lado que corresponde. `k`: cuánto. */
const BORDE = (k) => `{ vec3 ve = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, ve), 0., 1.), 2.6), iz = smoothstep(.05, .75, -normal.x), de = smoothstep(.05, .75, normal.x), ar = smoothstep(-.62, .25, normal.y);
  outgoingLight += ${k.toFixed(3)} * fr * ar * (iz * vec3(.20, .78, .95) * 1.25 + de * vec3(.52, .46, .95) * .95); }`;
PIEZAS.luz = (E) => {
  const pon = (col, fu, x, y, z, som) => { const K = som ? 14 : 1; for (let q = 0; q < K; q++) { const l = new T.DirectionalLight(col, fu / K), an = q * 2.4, ra = K > 1 ? .85 * Math.sqrt((q + .3) / K) : 0; l.position.set(x + ra * Math.cos(an), y + .9 + ra * Math.sin(an), z); l.target.position.set(0, .9, 0); E.add(l.target); if (som) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -1.05, right: 1.05, top: 1.15, bottom: -1.15, near: .5, far: 9 }); l.shadow.radius = 9; l.shadow.bias = -.0006; l.shadow.normalBias = .008; } E.add(l); } };
  pon('#fff6ef', 2.75, -1.75, 2.9, 2.7, true); pon('#d8def2', .34, 2.6, .5, 3.0); pon('#5fd6f5', 1.5, -3.2, .9, -1.9); pon('#a79bff', 1.2, 3.2, .9, -1.9);
  E.add(new T.HemisphereLight('#c9dcf2', '#6f6a72', .42));
  return { tono: T.ACESFilmicToneMapping, exp: .84, fondo: ['#0a2a40', '#020916'] };
};
PIEZAS.piel = (ctx) => {
  const por = (ctx.op?.tono ?? 'porcelana') === 'porcelana';
  const mat = new T.MeshPhysicalMaterial(por ? { color: '#c9cdd5', roughness: .54, metalness: 0, clearcoat: .16, clearcoatRoughness: .46, envMap: ambiente(['#1a2430', '#5a6675', '#c6ccd4']), envMapIntensity: .62, sheen: .15, sheenRoughness: .5, sheenColor: new T.Color('#dfe9ff'), specularIntensity: .5 } : { color: '#d9c9c0', roughness: .60, metalness: 0, envMap: ambiente(['#1a2430', '#54606e', '#b9bfc6']), envMapIntensity: .60, sheen: .30, sheenRoughness: .55, sheenColor: new T.Color('#ffd9c9'), specularIntensity: .42 });
  mat.onBeforeCompile = (h) => {
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float som; attribute vec4 base; varying float vS; varying vec4 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = som; vB = base;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS; varying vec4 vB; ${RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(${por ? 'vec3(.50, .54, .62)' : 'vec3(.60, .43, .38)'}, vec3(1.), pow(clamp(vS, 0., 1.), 1.05));
        float manchas = ruido(vB.xyz * 38.) * .6 + ruido(vB.xyz * 95.) * .4; diffuseColor.rgb *= 1. + (manchas - .5) * ${por ? 'vec3(.012)' : 'vec3(.030, .050, .055)'};`)
      .replace('#include <roughnessmap_fragment>', 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(.10, .42, .38);\n#include <roughnessmap_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q = vB.xyz * 760.; float ap = 1. - smoothstep(.25, 1.1, length(fwidth(q))); if (ap > 0.) { float e = .35, c = ruido(q); vec3 gr = vec3(ruido(q + vec3(e,0,0)), ruido(q + vec3(0,e,0)), ruido(q + vec3(0,0,e))) - c; normal = normalize(normal - ap * ${por ? '.03' : '.13'} * (viewMatrix * vec4(gr.x, gr.z, -gr.y, 0.)).xyz); } }`)
      .replace('#include <opaque_fragment>', `float lum = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight += ${por ? 'vec3(.006, .012, .026)' : 'vec3(.040, .010, .003)'} * smoothstep(.02, .12, lum) * (1. - smoothstep(.12, .45, lum)); { vec3 antes = outgoingLight; ${BORDE(.85)} outgoingLight = mix(antes, outgoingLight, smoothstep(.42, .80, vS)); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'piel-' + (por ? 'porcelana' : 'mate'); return mat;
};
/* La ropa como prenda: una superficie propia sobre la piel, que hace puente en los pliegues, con espesor, dobladillo, costuras y vivos. */

/* Las formas salen de la imagen que eligió Elián (26/12). d: distancia a la orilla, positiva adentro: [la más cercana, la de abajo, la de arriba], en fracción de la talla. */
const PRENDAS = {
  m: [
    { nombre: 'top', esp: .0030, puente: 26, banda: .0180, d: (X, y, z, br) => { const fr = 1 - sua(-.020, .014, y), at = 1 - fr, abajo = z - .6930 - .003 * fr;
      const esc = fr * (.7830 + 8 * X * X + 7600 * X ** 4) + at * (.7960 + 7 * X * X + 8200 * X ** 4) - z;
      const sisa = fr * (.0890 - .0265 * sua(.738, .795, z)) + at * (.0910 - .0580 * sua(.716, .764, z) + .0295 * sua(.772, .822, z)) - X;      /* atrás, la espalda cruzada: se angosta entre las escápulas y vuelve a abrir hacia el hombro */
      return [Math.min(abajo, esc, sisa, (.30 - br) * .25), abajo, Math.min(esc, sisa, (.30 - br) * .25)]; } },
    { nombre: 'short', esp: .0032, puente: 14, banda: .0185, arriba: .6030, alto: .125, d: (X, y, z, br) => { const fr = 1 - sua(-.03, .03, y), arriba = .6030 - .0165 * fr * (1 - sua(.0, .100, X)) - z, ruedo = z - (.4700 + .0120 * sua(.02, .11, X)); return [Math.min(arriba, ruedo, (.5 - br) * .5), ruedo, arriba]; } },
  ],
  h: [{ nombre: 'short', esp: .0034, puente: 18, banda: .0190, suelto: .0085, arriba: .5960, alto: .175, d: (X, y, z, br) => { const fr = 1 - sua(-.03, .03, y), arriba = .5960 - .0120 * fr * (1 - sua(.0, .095, X)) - z, ruedo = z - (.4040 + .003 * sua(.02, .11, X)); return [Math.min(arriba, ruedo, (.5 - br) * .5), ruedo, arriba]; } }],
};
const armarPrenda = (ctx, pr) => {
  const { d, P, H, ap } = ctx, n = d.n, w = new Float32Array(n), Q = Float32Array.from(P), S = new Float32Array(n * 3), q = new Float32Array(n), ed = d.ed, esTop = pr.nombre === 'top', RE = reposo(d), corta = (X, y, z, br) => pr.d(X, y, z, br, RE);
  for (let i = 0; i < n; i++) w[i] = sua(-.004, .012, corta(Math.abs(d.p[i * 3]), d.p[i * 3 + 1], d.p[i * 3 + 2], d.br[i])[0]);
  /* La tela hace puente: se alisa, y donde quedó por adentro de la piel vuelve afuera. Así no copia cada músculo. */
  for (let v = 0; v < pr.puente; v++) {
    S.fill(0); q.fill(0); for (let i = 0; i < ed.length; i += 2) { const a = ed[i], b = ed[i + 1]; for (let j = 0; j < 3; j++) { S[a * 3 + j] += Q[b * 3 + j]; S[b * 3 + j] += Q[a * 3 + j]; } q[a]++; q[b]++; }
    for (let i = 0; i < n; i++) if (w[i] && q[i]) for (let j = i < d.nm ? 1 : 0; j < 3; j++) Q[i * 3 + j] += .5 * w[i] * (S[i * 3 + j] / q[i] - Q[i * 3 + j]);
    if (v % 4 === 3 || v === pr.puente - 1) { const Nn = N.normales(d, P); for (let i = 0; i < n; i++) { if (!w[i]) continue; let h = 0; for (let j = 0; j < 3; j++) h += (Q[i * 3 + j] - P[i * 3 + j]) * Nn[i * 3 + j]; if (h < 0) for (let j = i < d.nm ? 1 : 0; j < 3; j++) Q[i * 3 + j] -= h * Nn[i * 3 + j]; } }
  }
  if (pr.forma) pr.forma(ctx, Q);
  const f = N.afinar(d, Q, N.normales(d, Q)), { ix } = N.finura(d), B = ctx.fina.base, som = ctx.fina.som, nf = f.P.length / 3, D3 = new Float32Array(nf * 3), pos = [], bas = [], dis = [], so = [], idx = [], ya = new Map(), piel = ctx.fina.P;
  for (let i = 0; i < nf; i++) { const r = corta(Math.abs(B[i * 4]), B[i * 4 + 1], B[i * 4 + 2], B[i * 4 + 3]); D3[i * 3] = r[0]; D3[i * 3 + 1] = r[1]; D3[i * 3 + 2] = r[2]; }
  const punto = (i) => { const z = B[i * 4 + 2], X = Math.abs(B[i * 4]); let t = pr.esp + (pr.suelto ? pr.suelto * sua(.470, .400, z) * sua(-.2, .6, Math.abs(X - .062) / .06) : 0);
    /* Arrugas suaves de tela tirante, que salen de la ingle. */
    if (pr.suma) { const y = B[i * 4 + 1]; t += H * pr.suma(X, y, z, B[i * 4 + 3], RE, RE.tronco(X, y, z)); } else if (!esTop) { const an = Math.atan2(z - .478, X + .012), ra = Math.hypot(X, z - .478); t += .0016 * Math.sin(an * 11 + 2.0 * Math.sin(ra * 46)) * sua(.008, .026, ra) * (1 - sua(.045, .100, ra)) * (B[i * 4 + 1] < 0 ? 1 : .6); }
    let h = 0; for (let j = 0; j < 3; j++) h += (f.P[i * 3 + j] - piel[i * 3 + j]) * f.N[i * 3 + j]; t += Math.max(0, .0008 - h); const o = [0, 1, 2].map((j) => f.P[i * 3 + j] + t * f.N[i * 3 + j]); if (Math.abs(B[i * 4]) > 1e-6) o[0] = Math.min(o[0], -.0004); return o; };
  const nuevo = (o, b, dd, s) => { pos.push(...o); bas.push(...b); dis.push(...dd); so.push(s); return pos.length / 3 - 1; };
  const de = (i) => { if (!ya.has(i)) ya.set(i, nuevo(punto(i), [0, 1, 2, 3].map((k) => B[i * 4 + k]), [0, 1, 2].map((k) => D3[i * 3 + k]), som[i])); return ya.get(i); };
  const cortes = new Map(), corte = (a, b) => { const c = a < b ? `${a}_${b}` : `${b}_${a}`; if (!cortes.has(c)) { const en = (q) => { const m = (k) => B[a * 4 + k] + (B[b * 4 + k] - B[a * 4 + k]) * q; return corta(Math.abs(m(0)), m(1), m(2), m(3)); }, sa = D3[a * 3] > 0; let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const q = (lo + hi) / 2; if (en(q)[0] > 0 === sa) lo = q; else hi = q; } const t = (lo + hi) / 2, dt = en(t), pa = punto(a), pb = punto(b), mz = (u, v) => u + (v - u) * t; cortes.set(c, nuevo([0, 1, 2].map((j) => mz(pa[j], pb[j])), [0, 1, 2, 3].map((k) => mz(B[a * 4 + k], B[b * 4 + k])), dt, mz(som[a], som[b]))); } return cortes.get(c); };
  const orilla = [];
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]], den = v.map((i) => D3[i * 3] > 0), c = den.filter(Boolean).length; if (!c) continue; if (c === 3) { idx.push(...v.map(de)); continue; }
    const l = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (den[k]) l.push(de(a)); if (den[k] !== den[(k + 1) % 3]) { const e = corte(a, b); l.push(e); if (den[k]) l.sale = e; else l.entra = e; } }
    for (let k = 1; k + 1 < l.length; k++) idx.push(l[0], l[k], l[k + 1]); orilla.push([l.sale, l.entra]);
  }
  /* La orilla: la tela da la vuelta hacia la piel. */
  const Nn = new Float32Array(pos.length); normalesTri(pos, idx, Nn, bas); const nor = Array.from(Nn), dup = new Map(), hacia = new Map();
  for (const [a, b] of orilla) for (const i of [a, b]) if (!hacia.has(i)) hacia.set(i, [0, 0, 0]);
  for (const [a, b] of orilla) { const e = [0, 1, 2].map((j) => pos[b * 3 + j] - pos[a * 3 + j]), nn = [0, 1, 2].map((j) => Nn[a * 3 + j]), o = [e[1] * nn[2] - e[2] * nn[1], e[2] * nn[0] - e[0] * nn[2], e[0] * nn[1] - e[1] * nn[0]]; for (const i of [a, b]) { const h = hacia.get(i); for (let j = 0; j < 3; j++) h[j] += o[j]; } }
  const vuelta2 = (i) => { if (!dup.has(i)) { const h = hacia.get(i), l = Math.hypot(...h) || 1, ruedo = pr.vuelve && Math.abs(dis[i * 3 + 1]) < .001, o = ruedo ? (() => { const a = bas[i * 4 + 3] > .5 ? RE.e : [0, 0, -1], n0 = [0, 1, 2].map((j) => Nn[i * 3 + j]), q = a[0] * n0[0] + a[1] * n0[1] + a[2] * n0[2], b = a.map((x, j) => x - q * n0[j]), m = Math.hypot(...b) || 1; return b.map((x) => x / m); })() : h.map((x) => x / l), nn = [0, 1, 2].map((j) => Nn[i * 3 + j]), p = [0, 1, 2].map((j) => pos[i * 3 + j]), b = bas.slice(i * 4, i * 4 + 4), dd = [-.0001, -.0001, -.0001], r = [], e = pr.gorda ?? pr.esp + (pr.suelto && Math.abs(dis[i * 3 + 1]) < .001 ? pr.suelto * .8 : .0004);
    for (const [af, ad, kn, ko] of ruedo ? [[.0008, .0007, .75, .66], [.0008, .0019, -.4, .9], [-.0050, .0048, -1, .05]] : [[.0006, .0005, .75, .66], [.0009, .0016, .0, 1], [.0004, e, -.3, .95]]) { r.push(nuevo(p.map((x, j) => x + af * o[j] - ad * nn[j]), b, dd, so[i])); const v = nn.map((x, j) => kn * x + ko * o[j]), lv = Math.hypot(...v); nor.push(...v.map((x) => x / lv)); } dup.set(i, [i, ...r]); } return dup.get(i); };
  for (const [a, b] of orilla) { const p = vuelta2(a), r = vuelta2(b); for (let k = 0; k < 3; k++) idx.push(p[k], p[k + 1], r[k], r[k], p[k + 1], r[k + 1]); }
  const lugar = () => { const r = [], pi = pr.tela !== 'remera' && pr.tela !== 'cuello', en = pr.tela === 'pantalon'; for (let i = 0; i < pos.length / 3; i++) { const X = Math.abs(bas[i * 4]), y = bas[i * 4 + 1], z = bas[i * 4 + 2]; r.push(RE.tronco(X, y, z), pi ? RE.dos(X, y, z)[0] : RE.brazo(X, y, z), en ? RE.dos(X, y, z)[1] : RE.largo(X, y, z)); } return r; };
  const g = new T.BufferGeometry(); for (const [k, v, t] of [['position', pos, 3], ['normal', nor, 3], ['base', bas, 4], ['dis', dis, 3], ['som', so, 1], ...(pr.tela ? [['loc', lugar(), 3]] : [])]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), t)); g.setIndex(idx); void ap; void H;
  return { nombre: pr.nombre, geometry: g, material: () => (pr.tela ? telaBE(ctx.s, pr, H, RE) : tela(ctx.s, pr, ctx)) };
};
let LOGO_LISTO; const LOGO = (() => { let t; LOGO_LISTO = new Promise((si, no) => { t = new T.TextureLoader().load('logo-tela.png', si, undefined, no); }); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; return t; })();
/** La tela: azul noche, con un panel lateral azul grisáceo perforado, un vivo celeste que se afina, las costuras y el logo. La mitad izquierda es el espejo de la derecha,
    así que el dibujo de los costados sale solo; los logos no: «lado» dice qué mitad es y con eso se sabe la x de verdad. */
function tela(s, pr, ctx) {
  const top = pr.nombre === 'top', ella = s === 'm', n4 = (x) => x.toFixed(4);
  const mat = new T.MeshPhysicalMaterial({ color: '#1f2b45', roughness: .80, metalness: 0, envMap: ambiente(['#141a26', '#3e4a5c', '#9aa5b5']), envMapIntensity: .62, sheen: .30, sheenRoughness: .55, sheenColor: new T.Color('#2c4168'), specularIntensity: .26, side: T.DoubleSide });
  if (top) conLogo(mat, .0385, .7655); else conLogo(mat, ella ? .0700 : .0720, ella ? .5020 : .4300);
  mat.onBeforeCompile = (h) => {
    h.uniforms.logo = { value: LOGO }; h.uniforms.talla = TALLA; h.uniforms.uLogo = mat.userData.logo.u;
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float som; attribute vec4 base; attribute vec3 dis; uniform float talla; varying float vS; varying vec4 vB; varying vec3 vD; varying float lado; varying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = som; vB = base; vD = dis; vX = position.x / talla; lado = sign(determinant(mat3(modelMatrix)));');
    const alto = top ? `
      { float x = abs(vB.x), z = vB.z, fi = atan(x, -vB.y + .012), cinta = ${n4(pr.banda)};
        r += surco(vD.y - cinta); r += .40 * surco(vD.y - .0024) + .40 * surco(vD.y - cinta + .0024); r += .55 * surco(vD.z - .0042);
        if (vD.y > cinta) {
          float zl = .7110 + (fi - .56) * .070 + .010 * smoothstep(.56, 1.2, fi), dl = (z - zl) * .80, atras = smoothstep(1.95, 2.0, fi);       /* el vivo: de la cinta, adelante, a la axila */
          if (fi > .54 && fi < 2.0 && dl < 0.) panel = 1.;
          float gr = .0013 * smoothstep(.52, .72, fi) * (1. - .45 * smoothstep(.9, 1.45, fi)); if (fi > .56 && fi < 1.55) vivo = max(vivo, raya(dl, gr));
          r += .8 * surco((fi - 2.0) * .07) * step(dl, 0.);
          float sf = .36 + .20 * smoothstep(.735, .79, z) , ls = (fi - sf) * .066; if (vB.y < .03 && z < .765) r += .8 * surco(ls);                  /* la costura que baja del bretel */
          float zona = smoothstep(.0030, .0090, dl) * smoothstep(.0, .008, ls - .001) * smoothstep(.0045, .0080, vD.z); r2 += .55 * agujeros(vec2(fi * .070, z), .0034, .00075, zona) * step(vB.y, .03);
        }
        if (vB.y < 0.) { l = max(l, marca(vec2(wr, z - (.6960 + .5 * cinta)), .0135)); l = max(l, step(abs(xr - .0385), .02) * marca(vec2(xr - .0385, z - .7655) * uLogo, .0165)); } }` : `
      { float x = abs(vB.x), z = vB.z, cinta = ${n4(pr.banda)}, fi = atan(x, -vB.y + .012), ba = (${n4(pr.arriba)} - cinta - z) / ${n4(pr.alto)};
        r += surco(vD.z - cinta); r += .40 * surco(vD.z - cinta + .0026); r += .5 * surco(vD.y - ${ella ? '.0066' : '.0080'});
        if (vD.z > cinta) {
          float sf = ${ella ? '.62 + .50 * pow(clamp(ba, 0., 1.), .9)' : '.54 + .56 * pow(clamp(ba, 0., 1.), .85)'}, ls = (fi - sf) * .080;      /* la costura del panel: arriba más adelante, abajo más al costado */
          float at = x - .076, fuera = step(.050, x), lat = vB.y < .0 ? ls : min(ls, at); if (lat > 0. && fuera > 0.) panel = 1.; r += .9 * surco(lat) * fuera;
          float fa = ${ella ? '.74' : '.66'}, u = (fi - fa) / .92, bl = ${ella ? '.24 + .50 * pow(clamp(u, 0., 1.4), .86)' : '.25 + .26 * pow(clamp(u, 0., 1.4), .86)'}, dl = (bl - ba) * ${n4(pr.alto)} * ${ella ? '.80' : '.86'};
          float gr = .00155 * smoothstep(-.03, .10, u) * (1. - .55 * smoothstep(.35, 1.1, u)) * step(0., ls); if (u < .98 && x > .050) vivo = max(vivo, raya(dl, gr) * step(0., gr - .0002));
          float zona = smoothstep(.0012, .0040, ls) * smoothstep(.0, .010, dl - .002) * smoothstep(.0015, .0040, vD.z - cinta) * (1. - smoothstep(.55, 1.0, u)); r2 += agujeros(vec2(fi * .080, z), ${ella ? '.0050' : '.0056'}, ${ella ? '.00145' : '.00150'}, zona) * step(vB.y, .05);
          if (vB.y < 0. && z > ${ella ? '.492' : '.480'}) r += .7 * surco(x);
        }
        if (vB.y < 0.) { l = max(l, marca(vec2(wr, z - (${n4(pr.arriba - (ella ? .0165 : .0120))} - .5 * cinta)), .0170)); l = max(l, step(.045, xr) * marca(vec2(xr - ${ella ? '.0700' : '.0720'}, z - ${ella ? '.5020' : '.4300'}) * uLogo, .0165)); } }`;
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS; varying vec4 vB; varying vec3 vD; varying float lado; varying float vX; uniform sampler2D logo; uniform vec2 uLogo; ${RUIDO}
      float raya(float d, float a){ float w = max(fwidth(d), 1e-5); return 1. - smoothstep(a - .5 * w, a + .9 * w, abs(d)); }
      float surco(float d){ float w = max(fwidth(d), 1e-5), a = max(.00055, .55 * w); return exp(-d * d / (a * a)) * min(1., .0009 / w + .35); }
      /* Agujeritos al tresbolillo: más grandes donde la zona es 1 y cada vez más chicos hacia el borde. */
      float agujeros(vec2 p, float paso, float radio, float zona){ if (zona < .04) return 0.; vec2 q = vec2(p.x / paso, p.y / (paso * .866)); float f = floor(q.y); q.x += .5 * mod(f, 2.); vec2 c = vec2(fract(q.x) - .5, fract(q.y) - .5) * vec2(paso, paso * .866); float ra = radio * (.35 + .65 * zona), w = max(length(fwidth(p)) * .7, 1e-5); return (1. - smoothstep(ra - w, ra + w, length(c))) * min(1., zona * 2.5) * min(1., radio * 1.6 / w); }
      float marca(vec2 p, float ancho){ vec2 u = p / vec2(ancho, ancho * .92) + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.; return texture2D(logo, u).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float r = 0., r2 = 0., vivo = 0., panel = 0., l = 0., xr = vB.x * lado, wr = vX * lado; if (vD.x > 0.) ${alto}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.070, .102, .158), panel);
        float trama = ruido(vec3(vB.xy * 900., vB.z * 1500.)); diffuseColor.rgb *= mix(vec3(.66, .68, .74), vec3(1.), clamp(vS, 0., 1.)) * (.93 + .14 * trama);
        diffuseColor.rgb *= (1. - .55 * clamp(r, 0., 1.)) * (1. - .86 * clamp(r2, 0., 1.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .50, .62), clamp(vivo, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .74, .76), clamp(l, 0., 1.));`)
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(.02, .13, .17) * clamp(vivo, 0., 1.) + vec3(.07) * clamp(l, 0., 1.); ${BORDE(.20)}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `tela-elegida-${s}-${pr.nombre}`; return mat;
}

/* ── Los conjuntos (29/12): top y short, remera y short suelto, chomba con pantalón y zapatillas ──
   Las formas y los cortes salen de las tres imágenes que mandó Elián. Cada prenda se corta una vez sobre el cuerpo de reposo y después cae sobre el de cada persona:
   cuelga de lo que sobresale (pecho, panza, cadera, gemelo) y nunca queda por adentro de la piel. */
const PUESTO = { con: 'top' }, FORMAS = new WeakMap();
/** Lo que hace falta saber del cuerpo de reposo para ubicar los cortes: hasta dónde llega el tronco y cada pierna a cada altura, y el eje del brazo. */
function reposo(d) {
  if (FORMAS.has(d)) return FORMAS.get(d); const K = 120, t = { x: new Float32Array(K), lo: new Float32Array(K).fill(9), hi: new Float32Array(K).fill(-9), y0: new Float32Array(K).fill(9), y1: new Float32Array(K).fill(-9) }, de = (z) => N.lim(Math.round(z * K), 0, K - 1);
  for (let i = 0; i < d.n; i++) { if (d.br[i] > .4) continue; const z = d.p[i * 3 + 2], X = -d.p[i * 3], y = d.p[i * 3 + 1]; for (let j = -1; j <= 1; j++) { const k = N.lim(de(z) + j, 0, K - 1); t.lo[k] = Math.min(t.lo[k], X); t.hi[k] = Math.max(t.hi[k], X); t.y0[k] = Math.min(t.y0[k], y); t.y1[k] = Math.max(t.y1[k], y); } }
  const liso = (a) => { let r = a; for (let v = 0; v < 3; v++) r = r.map((x, i) => (r[Math.max(0, i - 1)] + 2 * x + r[Math.min(K - 1, i + 1)]) / 4); return r; }; for (const k of ['lo', 'hi', 'y0', 'y1']) t[k] = liso(t[k]);
  const lee = (a, z) => { const u = N.lim(z * K, 0, K - 1.001), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i); }, h = d.F.art.hombro, c = d.F.art.codo, L = Math.hypot(...c.map((v, j) => v - h[j])), e = c.map((v, j) => (v - h[j]) / L);
  const r = { lee: (k, z) => lee(t[k], z), h, e, L, u: (X, y, z) => (-X - h[0]) * e[0] + (y - h[1]) * e[1] + (z - h[2]) * e[2],
    /** Dónde está un punto dando la vuelta: en el tronco, 0 adelante, 1 al costado, 2 atrás; en la pierna, 0 al medio, 1 afuera, -1 adentro, y de ahí para atrás. */
    tronco: (X, y, z) => { const y0 = lee(t.y0, z), y1 = lee(t.y1, z), a = Math.atan2(Math.max(0, X) / Math.max(.02, lee(t.hi, z)), -(y - (y0 + y1) / 2) / Math.max(.01, (y1 - y0) / 2)); return a < Math.PI / 2 ? Math.sin(a) : 2 - Math.sin(a); },
    /** El mismo recorrido del tronco, medido sobre la tela (en fracción de la talla): los dibujos repetidos no se estiran al costado. */
    largo: (X, y, z) => { const y0 = lee(t.y0, z), y1 = lee(t.y1, z), a = Math.max(.02, lee(t.hi, z)), b = Math.max(.01, (y1 - y0) / 2); return Math.atan2(Math.max(0, X) / a, -(y - (y0 + y1) / 2) / b) * (a + b) / 2; },
    pierna: (X, y, z) => { const [q, e] = r.dos(X, y, z), a = Math.atan2(q, -e), g = Math.sign(a) || 1; return Math.abs(a) < Math.PI / 2 ? Math.sin(a) : 2 * g - Math.sin(a); },
    /** Lo mismo, en dos partes que no saltan: de adentro a afuera, y de adelante a atrás. */
    dos: (X, y, z) => { const a = Math.max(0, lee(t.lo, z)), b = lee(t.hi, z), y0 = lee(t.y0, z), y1 = lee(t.y1, z); return [N.lim((X - (a + b) / 2) / Math.max(.01, (b - a) / 2), -1, 1), (y - (y0 + y1) / 2) / Math.max(.01, (y1 - y0) / 2)]; },
    /** A qué profundidad pasa la piel, dado un lugar de la vuelta y una altura. */
    hondo: (k, z) => { let m = 9, r = 0; for (let i = 0; i < d.n; i++) { if (d.br[i] > .4 || Math.abs(d.p[i * 3 + 2] - z) > .012) continue; const y = d.p[i * 3 + 1], q = Math.abs(r_.tronco(-d.p[i * 3], y, d.p[i * 3 + 2]) - k) + Math.abs(d.p[i * 3 + 2] - z) * 6; if (q < m) { m = q; r = y; } } return r; },
    /** Alrededor del brazo: 0 afuera, positivo hacia adelante. */ brazo: (X, y, z) => { const u = (-X - h[0]) * e[0] + (y - h[1]) * e[1] + (z - h[2]) * e[2]; return Math.atan2(-(y - h[1] - u * e[1]), -(-X - h[0] - u * e[0])); } };
  const r_ = r; FORMAS.set(d, r); return r;
}
const azarJ = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Ondas de tela: suaves, sin repetirse, estiradas para el lado que se pida. De -1 a 1. */
const onda = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = s(x - i), v = s(y - j); return 2 * ((azarJ(i, j) * (1 - u) + azarJ(i + 1, j) * u) * (1 - v) + (azarJ(i, j + 1) * (1 - u) + azarJ(i + 1, j + 1) * u) * v) - 1; };
/** Cómo cuelga la tela alrededor de un eje. Mira cuánto sobresale el cuerpo a cada altura y en cada dirección, tiende la tela entre lo que sobresale
    y la deja caer: hacia abajo se puede meter solo de a poco (`mete`, por cada unidad de alto). Devuelve el radio, en fracción de la talla. */
function cuelga(ctx, Q, { quien, z0, z1, doble, mete, tensa = .8, centro }) {
  const { d, H } = ctx, n = d.n, NT = 56, NZ = Math.round((z1 - z0) / .0055), R = new Float32Array(NT * NZ), W = new Float32Array(NT * NZ), xc = new Float32Array(NZ), yc = new Float32Array(NZ), l = []; const lo = new Float32Array(NZ).fill(9), hi = new Float32Array(NZ).fill(-9), y0 = new Float32Array(NZ).fill(9), y1 = new Float32Array(NZ).fill(-9), kz = (z) => (z - z0) / (z1 - z0) * (NZ - 1);
  for (let i = 0; i < n; i++) { if (!quien(i)) continue; const x = Q[i * 3] / H, y = Q[i * 3 + 1] / H, z = Q[i * 3 + 2] / H, k = Math.round(kz(z)); if (k < -2 || k > NZ + 1) continue; l.push([x, y, z]); if (doble && x < -1e-5) l.push([-x, y, z]); for (let j = -2; j <= 2; j++) { const q = k + j; if (q < 0 || q >= NZ) continue; lo[q] = Math.min(lo[q], x); hi[q] = Math.max(hi[q], x); y0[q] = Math.min(y0[q], y); y1[q] = Math.max(y1[q], y); } }
  for (let k = 0; k < NZ; k++) { const v = lo[k] < 9; xc[k] = doble ? 0 : v ? (lo[k] + Math.min(hi[k], 0)) / 2 : NaN; yc[k] = v ? (y0[k] + y1[k]) / 2 : NaN; } const llena = (a) => { for (let k = 0; k < NZ; k++) if (Number.isNaN(a[k])) { let j = 1; while (j < NZ && Number.isNaN(a[k - j] ?? NaN) && Number.isNaN(a[k + j] ?? NaN)) j++; a[k] = Number.isNaN(a[k - j] ?? NaN) ? a[k + j] ?? 0 : a[k - j]; } for (let v = 0; v < 14; v++) { const b = a.slice(); for (let k = 0; k < NZ; k++) a[k] = (b[Math.max(0, k - 1)] + 2 * b[k] + b[Math.min(NZ - 1, k + 1)]) / 4; } }; llena(xc); llena(yc); void centro;
  for (const [x, y, z] of l) { const f = kz(z), k0 = Math.round(f), kk = N.lim(k0, 0, NZ - 1), dx = x - xc[kk], dy = y - yc[kk], r = Math.hypot(dx, dy), t = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) * NT, t0 = Math.round(t); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = k0 + b; if (k < 0 || k >= NZ) continue; const w = Math.exp(-((t0 + a - t) ** 2 + (k - f) ** 2) / .9), q = ((t0 + a) % NT + NT) % NT + k * NT; R[q] += w * r; W[q] += w; } }
  for (let q = 0; q < R.length; q++) R[q] = W[q] > .02 ? R[q] / W[q] : -1;
  for (let v = 0; v < 60; v++) { let falta = 0; const B = R.slice(); for (let k = 0; k < NZ; k++) for (let t = 0; t < NT; t++) { const q = t + k * NT; if (B[q] >= 0) continue; let s = 0, c = 0; for (const p of [((t + 1) % NT) + k * NT, ((t + NT - 1) % NT) + k * NT, k ? q - NT : -1, k < NZ - 1 ? q + NT : -1]) if (p >= 0 && B[p] >= 0) { s += B[p]; c++; } if (c) R[q] = s / c; else falta++; } if (!falta) break; }
  const cos = Array.from({ length: NT }, (_, i) => Math.cos(i / NT * 2 * Math.PI)), tender = (k) => { const h = new Float32Array(NT), o = k * NT; for (let a = 0; a < NT; a++) { let m = 0; for (let t = 0; t < NT; t++) { const c = cos[(a - t + NT) % NT]; if (c > 0) m = Math.max(m, R[o + t] * c); } h[a] = m; } for (let t = 0; t < NT; t++) { let m = 9; for (let a = 0; a < NT; a++) { const c = cos[(a - t + NT) % NT]; if (c > .2) m = Math.min(m, h[a] / c); } R[o + t] += tensa * (m - R[o + t]); } };
  for (let k = 0; k < NZ; k++) tender(k); const dz = (z1 - z0) / (NZ - 1); for (let k = NZ - 2; k >= 0; k--) for (let t = 0; t < NT; t++) R[k * NT + t] = Math.max(R[k * NT + t], R[(k + 1) * NT + t] - (typeof mete === 'function' ? mete(z0 + k * dz) : mete) * dz);
  for (let v = 0; v < 5; v++) { const B = R.slice(); for (let k = 0; k < NZ; k++) for (let t = 0; t < NT; t++) R[t + k * NT] = (4 * B[t + k * NT] + B[(t + 1) % NT + k * NT] + B[(t + NT - 1) % NT + k * NT] + B[t + Math.max(0, k - 1) * NT] + B[t + Math.min(NZ - 1, k + 1) * NT]) / 8; }
  const eje = (a, z) => { const u = N.lim(kz(z), 0, NZ - 1.001), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i); };
  return { xc: (z) => eje(xc, z), yc: (z) => eje(yc, z), r: (z, an) => { const u = N.lim(kz(z), 0, NZ - 1.001), k = Math.floor(u), f = u - k, v = (an / (2 * Math.PI) + 1) * NT, t = Math.floor(v), g = v - t, a = t % NT, b = (t + 1) % NT; return (R[a + k * NT] * (1 - g) + R[b + k * NT] * g) * (1 - f) + (R[a + (k + 1) * NT] * (1 - g) + R[b + (k + 1) * NT] * g) * f; } };
}
/** Lleva los puntos a donde cuelga la tela. `aire(z, ángulo)`: cuánto más afuera; `cuanto(i, z)`: dónde manda. */
function dejarCaer(ctx, Q, C, cuanto, aire, luz = 0) { const { d, H, P } = ctx; for (let i = 0; i < d.n; i++) { const z = Q[i * 3 + 2] / H, w = cuanto(i, z); if (w <= 0) continue; const cx = C.xc(z), cy = C.yc(z), dx = Q[i * 3] / H - cx, dy = Q[i * 3 + 1] / H - cy, r = Math.hypot(dx, dy) || 1e-6, an = Math.atan2(dx, -dy), q = Math.max(r, C.r(z, an) + aire(z, an, i)), f = 1 + w * (q / r - 1); if (i >= d.nm) Q[i * 3] = Math.min(-.0003 * H, luz ? Math.max(-luz * Math.max(0, .464 - z) * H, P[i * 3] + .0022 * H) : 0, (cx + dx * f) * H); Q[i * 3 + 1] = (cy + dy * f) * H; } }

/* Dónde empieza y dónde termina cada prenda, en fracción de la talla. */
const CORTE = {
  h: { ruedo: .5470, manga: .070, cue: [.8290, .8560], cint: .5960, corto: .3760, polo: .5360, mangaP: .074, bota: .0880 },
  m: { ruedo: .6780, manga: .046, cue: [.8230, .8500], cint: .6030, corto: .4480, polo: .5620, mangaP: .058, bota: .0900 },
};
/** Cuánto baja un punto desde donde el cuello se junta con la cabeza: por el cuello, hacia abajo; por el hombro, hacia afuera. */
const CUELLO = { h: { rn: .0375, yn: .001, zf: .8480 }, m: { rn: .0305, yn: -.002, zf: .8420 } }, delCuello = (s, X, y, z) => { const c = CUELLO[s]; return c.zf + .0165 * sua(-.030, .020, y) - z + .72 * Math.max(0, Math.hypot(X, y - c.yn) - c.rn) + (y < 0 ? .0042 * Math.exp(-((X / .012) ** 2)) : 0); };
/** Una remera: tronco, mangas cortas y cuello. `polo`: con la abertura de adelante. */
const remera = (s, polo) => { const C = CORTE[s], el = s === 'h', ru = polo ? C.polo : C.ruedo, largo = polo ? C.mangaP : C.manga; return {
  nombre: polo ? 'chomba' : 'remera', esp: .0026, puente: 34, vuelve: .020, banda: polo ? .0125 : .0105, tela: 'remera', polo, ru,
  d: (X, y, z, br, F) => { const b = sua(.30, .70, br), aba = (z - ru - .003 * sua(.03, .09, X)) * (1 - b) + (F.L * .5 + largo * .35 - F.u(X, y, z)) * b, cu = delCuello(s, X, y, z) - (polo ? .0120 : .0100 + (el ? .0100 : .0165) * sua(.010, -.030, y) * Math.max(0, 1 - (X / .046) ** 2)), ve = polo && y < 0 ? Math.max(X - .0010 - .36 * (z - .8110), (.8110 - z)) : 9; return [Math.min(aba, cu, ve), aba, Math.min(cu, ve)]; },
  forma: (ctx, Q) => { const { d } = ctx, alto = el ? .742 : .748, K = cuelga(ctx, Q, { quien: (i) => d.br[i] < .42, z0: ru - (el || !polo ? .02 : .006), z1: .80, doble: true, mete: el ? .13 : polo ? .24 : .26, tensa: el || !polo ? .85 : .55 });
    dejarCaer(ctx, Q, K, (i, z) => (1 - sua(alto - .022, alto + .034, z)) * (1 - sua(.18, .46, d.br[i])) * sua(ru - .03, ru - .01, z), (z) => (el || !polo ? .0026 : .0014) + (el ? .0060 : polo ? .0046 * sua(.665, .600, z) : .0036) * (polo && !el ? 1 : sua(.70, ru, z)) + (el || !polo ? .0040 : .0010) * sua(ru + .035, ru, z)); },
  suma: (X, y, z, br, F, k) => { const b = sua(.35, .65, br), u = F.u(X, y, z), sol = .0066 * b * sua(.02, .13, u) * (el ? 1 : .8); if (b > .5) return sol + .0010 * onda(F.brazo(X, y, z) * 1.6, u * 46) * sua(.02, .05, u);
    const aba = sua(ru + .11, ru + .02, z), cost = sua(.35, .95, k) * (2 - k > .3 ? 1 : 0); return sol + (1 - b) * ((polo ? .0014 : .0021) * aba * onda(k * 2.1 + z * 13, z * 58 - k * 3.2) + .0012 * (el || polo ? 1 : .6) * cost * onda(k * 4.2 - z * 9 + 7, z * 34 + 3)) * (1 - sua(.70, .74, z)); },
}; };
/** El cuello de la chomba: una hoja doblada que apoya sobre los hombros, con dos puntas adelante. */
const cuello = (s) => { const el = s === 'h', { yn } = CUELLO[s]; return {
  nombre: 'cuello', esp: .0074, puente: 34, tela: 'cuello', gira: true, gorda: .0046,
  d: (X, y, z) => { const m = delCuello(s, X, y, z), at = sua(-.030, .020, y), an = Math.atan2(X, -(y - yn)), ancho = (el ? .0300 : .0275) + .0210 * Math.max(0, 1 - Math.max(0, an - .45) / .95) ** 1.25 + .002 * at; const ar = m - .0005, ab = (ancho - m) * .94, ad = (X - .0085 - .40 * m) * .93; return [Math.min(ar, ab, y < .01 ? ad : 9), ab, Math.min(ar, y < .01 ? ad : 9)]; },
  suma: (X, y, z) => { const m = delCuello(s, X, y, z); return -.0022 * sua(.006, .034, m); },
}; };
/** El short suelto: cintura con elástico, y la pierna cae recta desde la cadera. */
const shortSuelto = (s, tapado) => { const C = CORTE[s], el = s === 'h'; return {
  nombre: 'short', esp: .0030, puente: 20, vuelve: .030, banda: .0200, arriba: C.cint, tela: 'short', suelto_: true, tapado,
  d: (X, y, z, br) => { const fr = 1 - sua(-.03, .03, y), ar = C.cint - (el ? .012 : .0165) * fr * (1 - sua(.0, .10, X)) - z, ru = z - (C.corto + .004 * sua(.03, .11, X)); return [Math.min(ar, ru, (.5 - br) * .5), ru, ar]; },
  forma: (ctx, Q) => { const { d } = ctx, K = cuelga(ctx, Q, { quien: (i) => d.br[i] < .5, z0: C.corto - .02, z1: .520, mete: .05, tensa: .8 }); dejarCaer(ctx, Q, K, (i, z) => (1 - sua(.440, .530, z)) * (d.br[i] < .5 ? 1 : 0), (z, an) => .0030 + (el ? .0085 : .0080) * sua(.530, C.corto + .02, z) * (1 - .75 * sua(.2, .9, Math.sin(an))), .11); },
  suma: (X, y, z, br, F, k) => { const p = F.pierna(X, y, z), at = 1 - sua(1.4, 1.95, Math.abs(p)), g = at * sua(C.cint - .022, C.cint - .045, z), cae = sua(.545, .43, z); return g * (.0036 * sua(.55, .50, z) + .0026 * cae * onda(p * 2.3 + 4, z * 7) + .0017 * onda(p * 5.2 + z * 24, z * 15 + 9) * sua(.56, .49, z) + .0016 * sua(.05, .0, Math.abs(z - .50)) * onda(X * 60, z * 74 + X * 90) * (y < 0 ? 1 : .6)); },
}; };
/** El pantalón: justo en la cadera, recto en el muslo, y se afina hasta el tobillo. */
const pantalon = (s) => { const C = CORTE[s], el = s === 'h'; return {
  nombre: 'pantalon', esp: .0030, puente: 26, vuelve: .016, banda: .0180, arriba: C.cint, tela: 'pantalon',
  d: (X, y, z, br) => { const fr = 1 - sua(-.03, .03, y), ar = C.cint - .012 * fr * (1 - sua(.0, .10, X)) - z, ru = z - C.bota; return [Math.min(ar, ru, (.5 - br) * .5), ru, ar]; },
  forma: (ctx, Q) => { const { d } = ctx, K = cuelga(ctx, Q, { quien: (i) => d.br[i] < .5, z0: C.bota - .02, z1: .540, mete: (z) => (el ? .090 : .105) + .16 * sua(.33, .22, z), tensa: .7 }); dejarCaer(ctx, Q, K, (i, z) => (1 - sua(.440, .530, z)) * (d.br[i] < .5 ? 1 : 0), (z) => .0016 + .0022 * sua(.50, .40, z) + .0020 * sua(.30, .16, z), .10); },
  suma: (X, y, z, br, F) => { const p = F.pierna(X, y, z), at = 1 - sua(1.4, 1.95, Math.abs(p)), rod = at * Math.exp(-(((z - .285) / .045) ** 2)), bajo = at * Math.exp(-(((z - .135) / .050) ** 2)), ing = Math.exp(-(((z - .485) / .035) ** 2)); return .0014 * rod * onda(p * 1.7 + 3, z * 62 + p * 2) + .0021 * bajo * onda(p * 1.5, z * 50 + p * 3.4) + .0017 * ing * onda(X * 34 + 2, z * 66 + X * 70) + .0008 * at * onda(p * 3.1, z * 18); },
}; };

/** Las líneas de los cortes, escritas como puntos [altura, lugar] y unidas con curvas. */
const paso = (z, l) => { let r = l[0][1].toFixed(4); for (let i = 1; i < l.length; i++) r = `mix(${r}, ${l[i][1].toFixed(4)}, smoothstep(${l[i - 1][0].toFixed(4)}, ${l[i][0].toFixed(4)}, ${z}))`; return r; };
const PIEZA = `
  float raya(float d, float a){ float w = clamp(fwidth(d), 1e-5, .004); return 1. - smoothstep(a - .5 * w, a + .9 * w, abs(d)); }
  float surco(float d){ float w = clamp(fwidth(d), 1e-5, .004), a = max(.00060, .55 * w); return exp(-d * d / (a * a)) * min(1., .0010 / w + .30); }
  float agujeros(vec2 p, float paso, float radio, float zona){ if (zona < .04) return 0.; vec2 q = vec2(p.x / paso, p.y / (paso * .866)); float f = floor(q.y); q.x += .5 * mod(f, 2.); vec2 c = vec2(fract(q.x) - .5, fract(q.y) - .5) * vec2(paso, paso * .866); float ra = radio * (.35 + .65 * zona), w = clamp(length(fwidth(p)) * .7, 1e-5, .004); return (1. - smoothstep(ra - w, ra + w, length(c))) * min(1., zona * 2.5) * min(1., radio * 1.6 / w); }
  float marca(vec2 p, float ancho){ vec2 u = p / vec2(ancho, ancho * .92) + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.; return texture2D(logo, u).r; }
  float tramo(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, r = b - a; return length(q - r * clamp(dot(q, r) / dot(r, r), 0., 1.)); }
  /* El cierre: la ranura, el fondo y el tirador. Devuelve [ranura, metal]. */
  vec2 cierre(vec2 p, vec2 a, vec2 b){ float d = tramo(p, a, b), w = clamp(fwidth(d), 1e-5, .004); vec2 e = normalize(b - a), q = vec2(dot(p - a, vec2(-e.y, e.x)), dot(p - a, e)); float ran = 1. - smoothstep(.0030 - w, .0030 + w, d), dientes = (1. - smoothstep(.0007, .0007 + w, abs(q.x))) * ran; float ti = 1. - smoothstep(-w, w, max(abs(q.x) - .0021, abs(q.y - .0075) - .0050)); ti *= 1. - (1. - smoothstep(-w, w, max(abs(q.x) - .0008, abs(q.y - .0092) - .0018))); return vec2(ran, max(ti, dientes * .22)); }`;
/** El logo no se estira con el cuerpo: se mide cuánto se abrió la tela alrededor, a lo ancho y a lo alto, y se dibuja con esa medida. */
const conLogo = (m, x, z) => { m.userData.logo = { x, z, u: { value: new T.Vector2(1, 1) } }; };
function medirLogo(g, m) {
  const q = m.userData.logo; if (!q) return; const B = g.attributes.base.array, P = g.attributes.position.array, D3 = g.attributes.dis.array;
  q.i ??= (() => { const r = []; for (let i = 0; i < B.length / 4; i++) if (D3[i * 3] > 0 && B[i * 4 + 1] < 0 && B[i * 4 + 3] < .5 && Math.abs(Math.abs(B[i * 4]) - q.x) < .022 && Math.abs(B[i * 4 + 2] - q.z) < .017) r.push(i); return r; })(); const n = q.i.length; if (n < 8) return;
  let mx = 0, mz = 0; for (const i of q.i) { mx += Math.abs(B[i * 4]) / n; mz += B[i * 4 + 2] / n; } let a = 0, b = 0, c = 0; const X = [0, 0, 0], Z = [0, 0, 0]; for (const i of q.i) { const u = Math.abs(B[i * 4]) - mx, v = B[i * 4 + 2] - mz; a += u * u; b += u * v; c += v * v; for (let j = 0; j < 3; j++) { X[j] += u * P[i * 3 + j]; Z[j] += v * P[i * 3 + j]; } }
  const de = a * c - b * b; if (de < 1e-12) return; const lar = (f) => Math.hypot(...[0, 1, 2].map(f)) / TALLA.value; q.u.value.set(N.lim(lar((j) => (c * X[j] - b * Z[j]) / de), .5, 4), N.lim(lar((j) => (a * Z[j] - b * X[j]) / de), .5, 4));
}
/** La tela de los conjuntos: el mismo azul noche, paneles pizarra, vivos celestes, costuras con relieve y el logo. */
function telaBE(s, pr, H, RE) {
  const zip = (k0, z0, k1, z1) => `if (k > .55 && k < 1.35) { vec2 ci = cierre(vec2(vB.y * 1.25, z), vec2(${(RE.hondo(k0, z0) * 1.25).toFixed(4)}, ${z0.toFixed(4)}), vec2(${(RE.hondo(k1, z1) * 1.25).toFixed(4)}, ${z1.toFixed(4)})); ranura = max(ranura, ci.x); metal = max(metal, ci.y); }`;
  const ella = s === 'm', n4 = (x) => x.toFixed(4), pant = pr.tela === 'pantalon', C = CORTE[s];
  const mat = new T.MeshPhysicalMaterial({ color: pant ? '#333b54' : '#202b4b', roughness: .82, metalness: 0, sheen: .34, sheenRoughness: .5, sheenColor: new T.Color('#33496f'), specularIntensity: .24, side: T.DoubleSide }); mat.userData.env = .66; if (pr.tela === 'remera') conLogo(mat, ella ? .0400 : .0430, ella ? .7780 : .7800); if (pr.tela === 'short') conLogo(mat, ella ? .0640 : .0700, ella ? .4730 : .4030);
  const zz = (z) => (ella ? z : z < .70 ? .556 + (z - .591) * (.657 - .556) / (.698 - .591) : .657 + (z - .698) * (.722 - .657) / (.767 - .698));   // los cortes de la chomba se dibujaron en ella: en él van a la altura que les toca
  const DIB = {
    remera: () => `
      { float x = abs(vB.x), z = vB.z, brz = smoothstep(.45, .55, vB.w), k = vL.x, media = ${ella ? '.080' : '.088'};
        float ragl = ${paso('z', ella ? [[.715, .0900], [.765, .0840], [.795, .0650], [.822, .0430], [.848, .0290]] : [[.715, .1010], [.780, .0985], [.808, .0800], [.838, .0500], [.862, .0360]])}, dr = (x - ragl) * .85; if (z > .725) r += .85 * surco(dr);
        r += surco(vD.y - ${n4(pr.banda)}) + .35 * surco(vD.y - ${n4(pr.banda)} - .0022); ${pr.polo ? '' : `r += surco(vD.z - .0125); r += .35 * surco(vD.z - .0148);`}
        if (brz < .5) {
          ${pr.polo ? `float a1 = ${paso('z', [[zz(.690), .50], [zz(.739), .63], [zz(.770), 1.05]])}, a2 = ${paso('z', [[zz(.692), .50], [zz(.718), .74], [zz(.745), 1.05]])}, b1 = ${paso('z', [[zz(.560), .84], [zz(.591), .79], [zz(.648), .615], [zz(.698), .50]])}, b2 = ${paso('z', [[zz(.610), 1.04], [zz(.660), .86], [zz(.697), .51]])};
          float d1 = (k - a1) * media * .8, d2 = (a2 - k) * media * .8, e1 = (k - b1) * media, e2 = (b2 - k) * media; bool arr = z > ${n4(zz(.6975))}; if (k < 1.25 && z < ${n4(zz(.7690))}) { if (arr) { if (d1 > 0. && d2 > 0.) panel = 1.; r += .8 * surco(d1) * step(${n4(zz(.6975))}, z) + .8 * surco(d2); } else { if (e1 > 0. && e2 > 0.) panel = 1.; r += .8 * surco(e1) + .8 * surco(e2) * step(${n4(zz(.612))}, z); } }
          if (vB.y < 0. && z > .7800) { float lx = x - .0088; r += .9 * surco(lx) * step(.7830, z) + .9 * surco(z - .7830) * step(x, .0088); r += .35 * surco(x - .0072) * step(.7846, z); float bo = length(vec2(x, z - .8000)), wb = fwidth(bo); boton = 1. - smoothstep(.0030 - wb, .0030 + wb, bo); r += .9 * surco(bo - .0021) * boton; if (length(vec2(x, z - .8000)) < .0006) r += 1.; }`
    : `float sk = ${paso('z', ella ? [[.690, .66], [.715, .68], [.742, .80], [.772, 1.04]] : [[.548, .93], [.605, .86], [.655, .82], [.690, .90], [.722, 1.06]])}, kt = ${paso('z', ella ? [[.700, 1.35], [.735, 1.30], [.768, 1.00]] : [[.640, 1.35], [.690, 1.28], [.735, 1.00]])}, dl = (k - sk) * media; if (z < ${ella ? '.768' : '.735'}) { if (dl > 0. && k < kt) panel = 1.; r += .85 * surco(dl) * step(sk, kt) + .7 * surco((k - kt) * media) * step(sk, kt); }
          float az = ${ella ? 'smoothstep(.708, .722, z) * (1. - smoothstep(.752, .768, z))' : 'smoothstep(.648, .664, z) * (1. - smoothstep(.700, .718, z))'}; vivo = max(vivo, raya(dl - .0006, .0012 * az) * step(.05, az));
          float zona = smoothstep(.006, .014, dl) * (1. - smoothstep(.024, .036, dl)) * ${ella ? 'smoothstep(.700, .712, z) * (1. - smoothstep(.735, .752, z))' : 'smoothstep(.618, .632, z) * (1. - smoothstep(.668, .690, z))'}; r2 += .8 * agujeros(vec2(vL.z, z), .0046, .00105, zona);`}
        } else { ${pr.polo ? `float cu = vD.y - ${n4(pr.banda + .0004)}, wu = max(fwidth(cu), 1e-5), pu = .014 - abs(vL.y - .15) * .030; vivo = max(vivo, smoothstep(-wu, wu, cu) * (1. - smoothstep(-wu, wu, cu - pu)) * step(0., pu)); if (vD.y < ${n4(pr.banda)}) panel = .18;` : ''} }
        ${pr.polo || ella ? '' : `{ float zo = smoothstep(.010, .020, dr) * (1. - smoothstep(.030, .046, dr)) * smoothstep(.798, .808, z) * (1. - smoothstep(.818, .826, z)); r2 += .55 * agujeros(vec2(x, vB.y), .0044, .0010, zo) * step(vB.y, .02); }`}
        if (vB.y < 0. && brz < .5) l = max(l, step(abs(xr - ${ella ? '.0400' : '.0430'}), .022) * marca(vec2(xr - ${ella ? '.0400' : '.0430'}, z - ${ella ? '.7780' : '.7800'}) * uLogo, ${pr.polo ? '.0215' : '.0170'})); }`,
    cuello: () => `{ float bo = vD.y; vivo = max(vivo, raya(bo - .0046, .0012) * smoothstep(.0040, .0052, vD.z)); r += .8 * surco(bo - .0076) + .5 * surco(bo - .0032); }`,
    short: () => `
      { float x = abs(vB.x), z = vB.z, k = vL.x, media = .092; const float cinta = ${n4(pr.banda)}; r += surco(vD.z - cinta); r += surco(vD.y - .0110) + .35 * surco(vD.y - .0132);
        float fr = smoothstep(cinta, cinta + .002, vD.z) * (1. - smoothstep(cinta + .004, cinta + .030, vD.z)); bulto += .0006 * fr * (ruido(vec3(k * 34., z * 7., 3.)) - .5) * 2.;
        if (vD.z > cinta) { float t = clamp((z - ${n4(C.corto)}) / ${n4(C.cint - pr.banda - C.corto)}, 0., 1.), sk = mix(.86, .70, t), dl = (k - sk) * media; if (dl > 0. && k < 1.30) panel = 1.; r += .85 * surco(dl) + .7 * surco((k - 1.30) * media);
          float u = (k - sk) / .44, zv = ${ella ? 'mix(.5080, .4660, pow(clamp(u, 0., 1.), .8))' : 'mix(.4800, .4400, pow(clamp(u, 0., 1.), .8))'}, dv = (z - zv) * .82, gr = .00150 * smoothstep(-.02, .22, u) * (1. - .6 * smoothstep(.5, 1.1, u)); vivo = max(vivo, raya(dv, gr) * step(0., dl) * step(k, 1.30));
          ${ella ? zip(.86, .564, .95, .518) : zip(.85, .550, .95, .501)}
          float zona = smoothstep(.014, .020, dl) * (1. - smoothstep(.036, .050, dl)) * smoothstep(.004, .012, dv) * (1. - smoothstep(.030, .048, dv)); r2 += .8 * agujeros(vec2(vL.z, z), .0050, .00120, zona * (1. - ranura)); if (vB.y < 0. && z > ${ella ? '.492' : '.480'}) r += .8 * surco(x); }
        if (vB.y < 0.) { ${pr.tapado ? '' : `l = max(l, marca(vec2(wr, z - (${n4(C.cint - (ella ? .0165 : .0120))} - .5 * cinta)), .0175));`} l = max(l, step(.045, xr) * marca(vec2(xr - ${ella ? '.0640' : '.0700'}, z - ${ella ? '.4730' : '.4030'}) * uLogo, .0165)); } }`,
    pantalon: () => `
      { float x = abs(vB.x), z = vB.z, an = atan(vL.y, -vL.z), p = abs(an) < 1.5707963 ? sin(an) : 2. * sign(an) - sin(an), m = ${paso('z', [[.10, .024], [.25, .036], [.36, .040], [.46, .050]])}; r += surco(vD.z - ${n4(pr.banda)}) + surco(vD.y - .0120); bool ad = abs(p) < 1.;
        float c1 = ${paso('z', [[.357, -.22], [.390, .02], [.425, .28], [.470, .90]])}, c2 = ${paso('z', [[.338, -.62], [.357, -.22], [.390, .56], [.424, 1.05]])}, d1 = (p - c1) * m * .8, d2 = (c2 - p) * m * .75;
        if (z > .3555 && p < 1.25 && d1 > 0. && d2 > 0.) panel = 1.; if (p < 1.25) { r += .9 * surco(d1) * step(.357, z) * step(z, .478); r += .9 * surco(d2) * step(.336, z) * step(p, 1.05); }
        float vv = smoothstep(.385, .400, z) * (1. - smoothstep(.414, .428, z)) * (1. - smoothstep(.86, 1.06, p)); vivo = max(vivo, raya(d2 + .0012, .0018 * vv) * step(.05, vv));
        float kt = mix(.339, .300, clamp((p + .62) / 1.62, 0., 1.)), kb = p < .37 ? mix(.279, .248, clamp((p + 1.) / 1.37, 0., 1.)) : mix(.248, .281, clamp((p - .37) / .63, 0., 1.)), ki = mix(-.62, -1.0, clamp((.339 - z) / .034, 0., 1.)); float dt = kt - z, db = z - kb; if (ad && dt > 0. && db > 0. && p > ki) { rodi = 1.; } if (ad) { r += .9 * surco(dt) * step(-.62, p) + .9 * surco(db) + .9 * surco((p - ki) * m) * step(.303, z) * step(z, .339); if (z < .249) r += .9 * surco((p - mix(.34, .37, clamp((z - .09) / .158, 0., 1.))) * m); }
        float k = vL.x; ${zip(.86, .520, .96, .468)} if (vB.y < 0. && z > .492) r += .8 * surco(x); }`,
  };
  mat.onBeforeCompile = (h) => {
    h.uniforms.logo = { value: LOGO }; h.uniforms.talla = TALLA; h.uniforms.uLogo = mat.userData.logo?.u ?? { value: new T.Vector2(1, 1) }; Object.assign(h.uniforms, UT);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float som; attribute vec4 base; attribute vec3 dis; attribute vec3 loc; uniform float talla; varying float vS; varying vec4 vB; varying vec3 vD; varying vec3 vL; varying float lado; varying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = som; vB = base; vD = dis; vL = loc; vX = position.x / talla; lado = sign(determinant(mat3(modelMatrix)));');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS; varying vec4 vB; varying vec3 vD; varying vec3 vL; varying float lado; varying float vX; uniform sampler2D logo; uniform vec2 uLogo; uniform vec3 uBi, uBd; uniform float uBt; ${RUIDO} ${PIEZA}
      float r = 0., r2 = 0., vivo = 0., panel = 0., l = 0., ranura = 0., metal = 0., boton = 0., rodi = 0., bulto = 0., trama = .5;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float xr = vB.x * lado, wr = vX * lado; if (vD.x > 0.) ${DIB[pr.tela]()}
        r = clamp(r, 0., 1.); r2 = clamp(r2, 0., 1.); trama = ruido(vec3(vB.xy * 900., vB.z * 1500.)); float cerca = 1. - smoothstep(.5, 1.6, fwidth(vB.z) * 900.);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${pant ? 'vec3(.0185, .0290, .0720)' : 'vec3(.0520, .0660, .1150)'}, panel); if (rodi > .5) { float nu = ruido(vec3(vL.y * 26., vB.z * 420., 5.)); diffuseColor.rgb *= .80 + .22 * nu; bulto += .00022 * nu * cerca; }
        diffuseColor.rgb *= mix(vec3(.62, .65, .72), vec3(1.), clamp(vS, 0., 1.)) * (.93 + .14 * trama); diffuseColor.rgb *= (1. - .60 * r) * (1. - .80 * r2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0040, .0045, .0060), ranura); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .35, .38), metal); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.050, .058, .080), boton * (1. - r));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.050, .52, .66), clamp(vivo, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .75, .77), clamp(l, 0., 1.)); if (!gl_FrontFacing) diffuseColor.rgb *= .45; bulto += -.00055 * r - .0005 * r2 - .0008 * ranura + .0006 * metal + .0007 * boton + .00030 * l + .00035 * vivo + .00005 * trama * cerca;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .32, metal);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2_ = cross(normal, sx); float de = dot(sx, r1); vec2 dh = vec2(dFdx(bulto), dFdy(bulto)) * talla_; normal = normalize(abs(de) * normal - sign(de) * (dh.x * r1 + dh.y * r2_)); }`).replace(/talla_/g, '1.7')
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(.01, .16, .20) * clamp(vivo, 0., 1.) + vec3(.06) * clamp(l, 0., 1.); ${FILO('uBt')} ${pant || pr.tela === 'short' ? '{ /* la otra pierna tapa el contraluz: por dentro queda en sombra */ float aden = smoothstep(.15, .80, -vL.y) * (1. - smoothstep(.462, .500, vB.z)); outgoingLight = mix(outgoingLight, diffuseColor.rgb * .34, aden * .86); }' : ''}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `tela-be-${s}-${pr.nombre}-${!!pr.tapado}`; return mat;
}

/* ── Las zapatillas ── Se arman con el pie de cada persona: su largo, su ancho, la altura del empeine y el tobillo. */
const cur = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const a = l[Math.max(0, i - 2)], b = l[i - 1], c = l[i], e = l[Math.min(l.length - 1, i + 1)], h = c[0] - b[0], t = (x - b[0]) / h, m0 = (c[1] - a[1]) / (c[0] - a[0] || 1) * h, m1 = (e[1] - b[1]) / (e[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1; } return l.at(-1)[1]; };
const ALZA = .0135;   /* cuánto levanta la suela, en fracción de la talla */
function zapatilla(ctx) {
  const { d, P, H } = ctx, pie = [], tob = []; for (let i = 0; i < d.n; i++) { if (d.br[i] > .3) continue; const z = d.p[i * 3 + 2]; if (z < .075) pie.push(i); if (z > .058 && z < .072) tob.push(i); }
  const med = (l, f) => { const q = l.filter(f), r = [0, 0]; for (const i of q) { r[0] += P[i * 3] / q.length; r[1] += P[i * 3 + 1] / q.length; } return r; }, a = med(pie, (i) => d.p[i * 3 + 1] > .015 && d.p[i * 3 + 2] < .03), b = med(pie, (i) => d.p[i * 3 + 1] < -.055 && d.p[i * 3 + 1] > -.080 && d.p[i * 3 + 2] < .03), l0 = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / l0, (b[1] - a[1]) / l0], g = [e[1], -e[0]]; if (g[0] > 0) { g[0] *= -1; g[1] *= -1; }   // e: hacia los dedos; g: hacia afuera
  const uv = (i) => { const x = P[i * 3] - a[0], y = P[i * 3 + 1] - a[1]; return [x * e[0] + y * e[1], x * g[0] + y * g[1], P[i * 3 + 2]]; }; let u0 = 9, u1 = -9, vi = 9, ve = -9; for (const i of pie) { const [u, v, z] = uv(i); if (z > .055 * H) continue; u0 = Math.min(u0, u); u1 = Math.max(u1, u); } const L0 = u1 - u0; for (const i of pie) { const [u, v, z] = uv(i); if (z < .035 * H && u > u0 + .55 * L0 && u < u0 + .80 * L0) { vi = Math.min(vi, v); ve = Math.max(ve, v); } }
  u0 -= .010; u1 += .015; const L = u1 - u0, E = L / .29, vc = (vi + ve) / 2, W = (ve - vi) / 2 + .0055, NS = 84, NJ = 20; const tu = [0, 0]; let rt = 0; for (const i of tob) { const [u, v] = uv(i); tu[0] += u / tob.length; tu[1] += v / tob.length; } for (const i of tob) rt = Math.max(rt, Math.abs(uv(i)[1] - tu[1])); const st = (tu[0] - u0) / L;
  const eje = (s) => vc * cur([[0, .1], [.2, .25], [.45, .55], [.7, 1], [.9, .85], [1, .55]], s) + tu[1] * cur([[0, .8], [.2, .75], [.45, .35], [.7, 0], [1, 0]], s);
  const hue = [new Float32Array(41), new Float32Array(41)]; for (const i of pie) { const [u, v, z] = uv(i), f = (u - u0) / L * 40; if (z > .037 * H) continue; for (const k of [Math.floor(f), Math.ceil(f)]) if (k >= 0 && k <= 40) { const q = v - eje(k / 40); hue[0][k] = Math.max(hue[0][k], q); hue[1][k] = Math.max(hue[1][k], -q); } } for (const h of hue) for (let v = 0; v < 2; v++) { const b = h.slice(); for (let k = 1; k < 40; k++) h[k] = Math.max(b[k], (b[k - 1] + b[k + 1]) / 2); }
  const an = (s, ext) => { const k = N.lim(s * 40, 0, 39.99), q = Math.floor(k), h = hue[ext ? 0 : 1], real = h[q] + (h[q + 1] - h[q]) * (k - q) + .0042; return Math.max(horma(s, ext), real * sua(0, .05, s) * sua(1, .93, s)); };
  const horma = (s, ext) => { const r = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, s / .11)) ** 2)), p = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - .80) / .20) ** 2.15)); return W * r * p * (ext ? cur([[0, .70], [.12, .72], [.30, .76], [.48, .88], [.66, 1.02], [.80, 1.02], [1, .92]], s) : cur([[0, .70], [.12, .70], [.30, .66], [.45, .70], [.64, .96], [.80, 1.05], [1, 1.02]], s)); };
  const inst = new Float32Array(41); for (const i of pie) { const [u, , z] = uv(i), k = Math.round((u - u0) / L * 40); if (k >= 0 && k <= 40 && u > tu[0] + rt * .8) inst[k] = Math.max(inst[k], z); }
  const filo = (s) => Math.max(E * cur([[0, .074], [.36, .090], [.45, .084], [.55, .071], [.66, .058], [.78, .048], [.88, .042], [.95, .034], [1, .016]], s), s > st + .2 ? inst[N.lim(Math.round(s * 40), 0, 40)] + .006 - .02 * sua(.9, 1, s) : 0), boca = (s) => E * cur([[0, .080], [.05, .080], [.14, .072], [.22, .067], [.30, .071], [.38, .082], [.42, .088]], s);
  const b0 = .012, b1 = st + .205, ab = (s) => (s > b0 && s < b1 ? (rt + .0055) * Math.sqrt(Math.max(0, 1 - (Math.abs(s - (b0 + b1) / 2) / ((b1 - b0) / 2)) ** 2.6)) : 0), zs = .004;
  const pos = [], dat = [], tip = [], idx = [], pon = (u, v, z, A, B, k) => { pos.push(a[0] + u * e[0] + v * g[0], a[1] + u * e[1] + v * g[1], z); dat.push(A, B, k); tip.push(v); return pos.length / 3 - 1; };
  const est = Array.from({ length: NS }, (_, i) => { const t = i / (NS - 1); return .5 - .5 * Math.cos(Math.PI * t); }), sec = (s, ext, j) => { const w = an(s, ext), o = Math.min(ab(s), w * .93), h = o > 0 || s < .1 ? boca(s) + (filo(s) - boca(s)) * sua(b1 - .05, b1, s) : filo(s), q = j * Math.PI / 2, c = Math.cos(q), S = Math.sin(q); return [o + (w - o) * Math.pow(Math.max(0, c), o > 0 ? .62 : .80), zs + (h - zs) * Math.pow(S, .86)]; };
  const cose = (A, B, dado) => { for (let i = 0; i + 1 < A.length; i++) { const q = [A[i], A[i + 1], B[i + 1], B[i]]; if (dado) idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); else idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  /* el capellada: de la suela al borde de arriba, por afuera y por adentro, y el acolchado que dobla hacia el tobillo */
  for (const [ext, si] of [[true, 1], [false, -1]]) { const F = []; for (const s of est) { const c = eje(s), u = u0 + s * L, f = []; for (let j = 0; j <= NJ; j++) { const [v, z] = sec(s, ext, j / NJ); f.push(pon(u, c + si * v, z, s, j / NJ, 0)); } const [v, z] = sec(s, ext, 1), o = Math.min(1, v / .012); for (const [dv, dz] of [[.0022, .0016], [.0056, .0012], [.0078, -.004], [.0084, -.018]]) f.push(pon(u + (s < .02 ? dv * (1 - o) : 0), c + si * Math.max(0, v - dv * o), z + dz * (s < .3 ? 1 : o) * E, s, 1, 1)); F.push(f); } for (let i = 0; i + 1 < F.length; i++) cose(F[i], F[i + 1], si > 0); }
  /** Una tira de sección ovalada a lo largo de una curva: para la lengüeta y los cordones. */
  const tira = (pts, rx, ry, k, NC = 10) => { const F = pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], t = q.map((v, j) => v - o[j]), l = Math.hypot(...t) || 1, T0 = t.map((v) => v / l), no = p[3] ?? [0, 0, 1], bi = [T0[1] * no[2] - T0[2] * no[1], T0[2] * no[0] - T0[0] * no[2], T0[0] * no[1] - T0[1] * no[0]], lb = Math.hypot(...bi) || 1; bi.forEach((v, j) => (bi[j] = v / lb)); const nn = [bi[1] * T0[2] - bi[2] * T0[1], bi[2] * T0[0] - bi[0] * T0[2], bi[0] * T0[1] - bi[1] * T0[0]], x = typeof rx === 'function' ? rx(i / (pts.length - 1)) : rx, y = typeof ry === 'function' ? ry(i / (pts.length - 1)) : ry, f = []; for (let c = 0; c <= NC; c++) { const w = (c % NC) / NC * 2 * Math.PI, X = Math.sign(Math.cos(w)) * Math.abs(Math.cos(w)) ** .8 * x, Y = Math.sin(w) * y - (x > .008 ? X * X * 15 : 0); f.push(pon(...[0, 1, 2].map((j) => p[j] + bi[j] * X + nn[j] * Y), i / (pts.length - 1), c / NC, k)); } return f; }); for (let i = 0; i + 1 < F.length; i++) cose(F[i], F[i + 1], false); };
  const lomo = (s) => filo(s) + .0015, normalDe = (s) => { const q = (lomo(s + .02) - lomo(s - .02)) / (.04 * L), l = Math.hypot(1, q); return [-q / l, 0, 1 / l]; };
  { const pts = [], ini = b1 - .015, top = E * .128, ut = tu[0] + rt * 1.02 + .015; for (let i = 0; i <= 48; i++) { const t = i / 48; if (t < .62) { const s = .645 - (.645 - ini) * t / .62, nn = normalDe(s); pts.push([u0 + s * L, eje(s), lomo(s) + .0015 + .003 * t, nn]); } else { const q = (t - .62) / .38, s = ini, A = [u0 + s * L, lomo(s) + .0045], Bz = top, uu = A[0] + (ut - A[0]) * (1 - (1 - q) ** 1.25), z = A[1] + (Bz - A[1]) * q ** 1.05; pts.push([uu, eje(s) + (tu[1] - eje(s)) * q, z, [sua(0, .7, q) * .93 + normalDe(s)[0] * (1 - q), 0, .36 + (1 - q) * .6]]); } } for (let v = 0; v < 6; v++) { const c = pts.map((p) => [...p]); for (let i = 1; i + 1 < pts.length; i++) for (const j of [0, 1, 2]) pts[i][j] = (c[i - 1][j] + 2 * c[i][j] + c[i + 1][j]) / 4; }
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; p[3] = [z / l, 0, -x / l]; });
    tira(pts, (t) => (.0180 + .0070 * sua(.3, .8, t)) * E * Math.sqrt(Math.max(.02, 1 - Math.max(0, (t - .86) / .14) ** 2.4)) * (.6 + .4 * sua(0, .08, t)), (t) => (.0050 + .0030 * sua(.6, .85, t)) * E * (1 - .6 * sua(.95, 1, t)), 2, 30); }
  { const filas = 6, s0 = b1 - .004, s1 = .625, alto = (s, v) => { const nn = normalDe(s); return [u0 + s * L + nn[0] * .0062, eje(s) + v, lomo(s) + .0082 * E - v * v * 13, [nn[0], v * 22, nn[2]]]; }; for (let k = 0; k < filas; k++) { const s = s0 + (s1 - s0) * k / (filas - 1), dS = (s1 - s0) / (filas - 1) * .72, w = (.0195 - .0010 * k) * E; for (const si of [0]) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, v = (t * 2 - 1) * w, q = alto(s + (si ? (si > 0 ? t : 1 - t) * dS : 0), v); q[2] += (si < 0 ? .0022 : 0) * Math.sin(Math.PI * t) - .004 * (2 * Math.abs(t - .5)) ** 6; pts.push(q); } tira(pts, .0033 * E, .0022 * E, 3, 10); } } }
  /* la suela: el contorno de la zapatilla, un poco más afuera, en anillos de abajo hacia arriba */
  { const M = 132, con = []; for (let i = 0; i < M; i++) { const t = i / M, ext = t < .5, s = .5 - .5 * Math.cos(2 * Math.PI * t); con.push([u0 + s * L, eje(s) + (ext ? 1 : -1) * an(s, ext), s]); } for (let v = 0; v < 2; v++) { const c = con.map((p) => [...p]); con.forEach((p, i) => { for (const j of [0, 1]) p[j] = (c[(i + M - 1) % M][j] + 2 * c[i][j] + c[(i + 1) % M][j]) / 4; }); }
    const nor = con.map((_, i) => { const p = con[(i + M - 1) % M], q = con[(i + 1) % M], x = q[1] - p[1], y = -(q[0] - p[0]), l = Math.hypot(x, y) || 1; return [x / l, y / l]; }), giro = nor.reduce((q, m, i) => q + m[0] * (con[i][0] - (u0 + L / 2)), 0) > 0 ? 1 : -1, sube = (s) => -ALZA * H + .012 * sua(.80, 1, s) ** 1.6 * E + .0055 * (1 - sua(0, .10, s)) * E, ar = (s) => E * cur([[0, .0175], [.10, .0150], [.30, .0090], [.45, .0070], [.62, .0090], [.80, .0105], [.92, .0150], [1, .0210]], s), F = [];
    for (const [of, zf, k] of [[-.006, 0, 5], [-.0010, .0004, 5], [.0012, .0022, 5], [.0014, .0062, 5], [-.0002, .0072, 5], [-.0002, .0076, 4], [.0024, .0092, 4], [.0046, .0135, 4], [.0050, -.0110, 4], [.0036, -.0050, 4], [.0010, -.0012, 4], [-.0030, 0, 4], [-.0100, -.0010, 4]]) { const f = []; for (let i = 0; i <= M; i++) { const q = i % M, s = con[q][2], o = (of + .0030 * (1 - sua(.02, .22, s)) * (k === 4 ? 1 : .5)) * E, z = zf < 0 || (zf === 0 && of < 0 && k === 4) ? ar(s) + zf * E : sube(s) + zf * E; f.push(pon(con[q][0] + giro * nor[q][0] * o, con[q][1] + giro * nor[q][1] * o, k === 4 && zf >= 0 && zf < .02 ? Math.min(z, ar(s) - .001) : z, s, 0, k)); dat[dat.length - 2] = (pos.at(-1) - sube(s)) / E; } F.push(f); }
    for (let i = 0; i + 1 < F.length; i++) cose(F[i], F[i + 1], giro > 0); const cen = F[0].slice(0, M), tapa = (i, j) => { for (let k = 0; k < M / 2 - 1; k++) { const p = cen[k], q = cen[k + 1], r = cen[(M - k) % M], t = cen[M - k - 1]; if (giro > 0) idx.push(p, r, q, q, r, t); else idx.push(p, q, r, q, t, r); } void i; void j; }; tapa(); }
  const Nn = new Float32Array(pos.length); { const B = new Float32Array(pos.length / 3 * 4).fill(1); normalesTri(pos, idx, Nn, B); const W2 = new Map(); for (let i = 0; i < pos.length; i += 3) { const k = [0, 1, 2].map((j) => Math.round(pos[i + j] * 2e4)).join(); (W2.get(k) ?? W2.set(k, []).get(k)).push(i); } for (const l of W2.values()) if (l.length > 1) for (const i of l) { const s = [0, 0, 0]; for (const j of l) if (dat[j + 2] === dat[i + 2] && Nn[i] * Nn[j] + Nn[i + 1] * Nn[j + 1] + Nn[i + 2] * Nn[j + 2] > -.3) for (let q = 0; q < 3; q++) s[q] += Nn[j + q]; const m = Math.hypot(...s) || 1; l['n' + i] = s.map((v) => v / m); } for (const l of W2.values()) for (const i of l) if (l['n' + i]) for (let q = 0; q < 3; q++) Nn[i + q] = l['n' + i][q]; }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('normal', new T.BufferAttribute(Nn, 3)); G.setAttribute('som', new T.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1)); G.setAttribute('dato', new T.BufferAttribute(new Float32Array(dat), 3)); G.setIndex(idx); return { nombre: 'zapatillas', geometry: G, material: telaZapa };
}
function telaZapa() {
  const mat = new T.MeshPhysicalMaterial({ color: '#202c4c', roughness: .74, metalness: 0, sheen: .25, sheenRoughness: .5, sheenColor: new T.Color('#33496f'), specularIntensity: .35, side: T.DoubleSide }); mat.userData.env = .75;
  mat.onBeforeCompile = (h) => { Object.assign(h.uniforms, UT);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 dato; attribute float som; varying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = dato + vec3(0., 0., som * 0.);');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ; uniform vec3 uBi, uBd; uniform float uBt; ${RUIDO}
      float surco(float d, float a){ float w = max(fwidth(d), 1e-5); a = max(a, .55 * w); return exp(-d * d / (a * a)) * min(1., a / w + .3); }
      float faja(float d, float a){ float w = max(fwidth(d), 1e-5); return 1. - smoothstep(a - .5 * w, a + .8 * w, abs(d)); } float bulto = 0., asp = -1., vivo = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float s = vQ.x, j = vQ.y; int k = int(vQ.z + .5); vec3 c = diffuseColor.rgb, os = vec3(.0060, .0090, .0180);
          if (k == 0) { float r = 0., cap = smoothstep(.0, .012, s - (.865 - .10 * (1. - j) * (1. - j))), ta = 1. - smoothstep(-.006, .006, s - (.235 - .13 * j)), mal = smoothstep(.0, .02, s - .52) * (1. - cap);
            vec2 q = vec2(s * 74., j * 26.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float ho = 1. - smoothstep(.16, .34, length(f)); float ce = 1. - smoothstep(.25, .8, length(fwidth(q))); c *= mix(1., .62 + .38 * (1. - ho), mal * ce) * mix(1., .80, mal); bulto -= .0005 * ho * mal * ce;
            r += surco(s - (.865 - .10 * (1. - j) * (1. - j)), .0030); r += surco(j - .20, .012) * step(.16, s) * step(s, .84); r += surco(j - .74, .014) * step(.36, s) * step(s, .66); r += surco((s - .66) + .10 * (j - .74), .003) * step(.74, j);
            for (int i = 0; i < 3; i++) { float a = .36 + .085 * float(i), d = s - (a + .16 * (j - .2)); float en = smoothstep(.20, .23, j) * (1. - smoothstep(.70, .73, j)); float fa = faja(d, .0135) * en; c = mix(c, vec3(.0150, .0225, .0470), .8 * fa); bulto += .0006 * fa; r += surco(abs(d) - .0135, .0022) * en * .7; }
            c = mix(c, vec3(.0085, .0150, .0400), ta * .7); vivo = faja(s - (.245 - .235 * pow(j, .8)), .0165 * (.55 + .45 * sin(3.14159 * clamp(j, 0., 1.)))) * smoothstep(.02, .06, j) * (1. - smoothstep(.93, .98, j)); r += surco(abs(s - (.245 - .235 * pow(j, .8))) - .0175, .002) * .5; c *= 1. - .55 * clamp(r, 0., 1.); bulto -= .0006 * clamp(r, 0., 1.); c = mix(c, vec3(.045, .50, .62), vivo); bulto += .0004 * vivo;
          } else if (k == 1) c *= .75; else if (k == 2) { float te = ruido(vec3(j * 60., s * 120., 1.)); c *= .78 + .3 * te; bulto += .0003 * te; } else if (k == 3) { float te = sin((s * 90. + j * 6.283) * 2.); c = vec3(.040, .056, .105) * (.9 + .12 * te); }
          else if (k == 4) { float z = j; c = vec3(.60, .63, .68); float on = .0165 + .0052 * sin(s * 15.5 + 1.2) * (1. - smoothstep(.70, .85, s)); float su = surco(z - on, .0009); c *= 1. - .38 * su; bulto -= .0010 * su; c *= mix(.78, 1., smoothstep(on - .001, on + .002, z)); float alp = .0085 + .0085 * smoothstep(.84, .985, s) + .0030 * smoothstep(.10, .0, s), wp = max(fwidth(z), 1e-5); float pun = 1. - smoothstep(alp - wp, alp + wp, z); c = mix(c, vec3(.020, .023, .032), pun); asp = .62; }
          else if (k == 5) { c = vec3(.016, .019, .027); float ta = abs(fract(s * 13.) - .5); float gr = 1. - smoothstep(.030, .055, ta); c *= 1. - .6 * gr; bulto -= .0014 * gr; asp = .7; }
          if (!gl_FrontFacing) c = mix(c, os, .6); diffuseColor.rgb = c * (.95 + .1 * ruido(vec3(s * 900., j * 700., 2.))); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (asp > 0.) roughnessFactor = asp;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float de = dot(sx, r1); vec2 dh = vec2(dFdx(bulto), dFdy(bulto)); normal = normalize(abs(de) * normal - sign(de) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(.01, .16, .20) * vivo; ${FILO('uBt')}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'zapatilla-be'; return mat;
}

const CONJUNTO = {
  top: (s) => PRENDAS[s], remera: (s) => [remera(s, false), shortSuelto(s, s === 'h')], chomba: (s) => [remera(s, true), cuello(s), pantalon(s)],
};
const DESCALZO = .0355;   /* hasta qué altura la zapatilla tapa el pie */
const alza = (con) => (con === 'chomba' ? ALZA : 0);
/** Viste un cuerpo ya armado con el conjunto pedido. */
function coser(d, s, v, H, con = PUESTO.con) { TALLA.value = H; const ctx = { op: {}, s, d, P: v.P, H, T, N, sua, ap: null, fina: { P: v.fina.P, N: v.fina.N, base: fijo(d).B, som: v.som } }; return [...(CONJUNTO[con] ?? CONJUNTO.top)(s).map((pr) => armarPrenda(ctx, pr)), ...(con === 'chomba' ? [zapatilla(ctx)] : [])]; }

/* ── El abdomen de él (29/12, noche) ──
   El del original dejaba un bulto arriba del ombligo que parecía otro ombligo, un solo corte y la línea del medio interrumpida (lo vio Elián).
   Acá se saca ese relieve del frente y se esculpe otro sobre la malla fina: la línea del medio, los bordes del recto, tres cortes y el ombligo.
   Se tapa con la grasa y crece con el músculo igual que el resto. Alturas y anchos, elegidos mirando la figura: es relieve, no una medida. */
const ABDOMEN = (() => {
  const g = (x, a) => Math.exp(-(x / a) * (x / a)), paso = (l, z) => { if (z <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (z <= l[i][0]) { const t = (z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t * t * (3 - 2 * t); } return l.at(-1)[1]; };
  const ANCHO = [[.520, .018], [.560, .031], [.600, .0420], [.640, .0465], [.700, .0480]], CORTES = [[.6300, .0009, .02], [.6590, .0014, .06], [.6885, .0012, .16]], OMBLIGO = .6178, FONDO = [[.525, 3], [.600, 6], [.645, 5], [.688, 8], [.706, 7], [.730, 1.5], [.740, 0]];
  return {
    /** Dónde no entra el relieve del original. */
    saca: (X, z, ny) => sua(.500, .525, z) * (1 - sua(.706, .728, z)) * (1 - sua(.052, .070, X)) * sua(.15, .45, -ny),
    /** Lo ancho de esa parte, sin surcos, en la malla gruesa (antes de la cinta, que después vuelve a dar lo medido): sin esto quedaba un escalón bajo el pecho. */
    fondo: (X, z) => paso(FONDO, z) / 1750 * (1 - sua(.040, .085, X)),
    /** Al sumar músculo y grasa, la primera columna de puntos se separaba del medio casi al triple de lo que le toca y dejaba un panel chato con dos bordes.
        Acá ese corrimiento crece parejo desde el medio: los puntos se deslizan sobre la piel, la forma no cambia. */
    centrar: (d, P, H, N, { c, v }) => {
      const n = d.n, p = d.p, en = [], w = new Float32Array(n), u = new Float32Array(n), Nn = N.normales(d, P);
      for (let i = 0; i < n; i++) { u[i] = i < d.nm ? 0 : P[i * 3] / H - p[i * 3]; const z = p[i * 3 + 2]; if (i < d.nm || Math.abs(p[i * 3]) > .066 || d.nn[i * 3 + 1] > -.2 || d.br[i] > .3) continue; w[i] = sua(.495, .530, z) * (1 - sua(.725, .765, z)); if (w[i]) en.push(i); }
      const u0 = Float32Array.from(u); for (let k = 0; k < 120; k++) for (const i of en) { let s = 0; for (let j = c[i]; j < c[i + 1]; j++) s += u[v[j]]; u[i] = s / (c[i + 1] - c[i]); }
      for (const i of en) { const dx = (u[i] - u0[i]) * w[i] * H, ny = Math.min(-.3, Nn[i * 3 + 1]); P[i * 3] += dx; P[i * 3 + 1] -= Nn[i * 3] / ny * dx; }
      // Lo que quedaba del panel es una cresta fina en el medio: se empareja de adelante hacia atrás, de ida y de vuelta para no achicar la curva.
      const l = [], q = new Float32Array(n), m = new Float32Array(n); for (let i = 0; i < n; i++) { const z = p[i * 3 + 2], X = Math.abs(p[i * 3]); if (X > .055 || d.nn[i * 3 + 1] > -.2 || d.br[i] > .3) continue; m[i] = sua(.495, .530, z) * (1 - sua(.715, .745, z)) * (1 - sua(.030, .055, X)); if (m[i]) l.push(i); }
      const espejo = (i) => { let s = 0, k = 0; for (let j = c[i]; j < c[i + 1]; j++) { const f = i < d.nm && v[j] >= d.nm ? 2 : 1; s += f * P[v[j] * 3 + 1]; k += f; } return s / k; };
      for (let k = 0; k < 24; k++) for (const f of [.5, -.52]) { for (const i of l) q[i] = espejo(i) - P[i * 3 + 1]; for (const i of l) P[i * 3 + 1] += f * m[i] * q[i]; }
    },
    /** Cuánto se ve según la grasa que hay encima, en milímetros: entero hasta 7, nada desde 15. El ombligo no se tapa. */
    seVe: (t) => 1 - sua(7, 15, t * 1000),
    ombligo: (X, z, ny) => (Math.abs(z - OMBLIGO) > .03 || X > .03 ? 0 : -.0046 * g(X, .0052) * g(z - OMBLIGO, .0062) * sua(.15, .50, -ny)),
    /** Cuánto sale (+) o entra (−) cada punto, en alturas de la persona. */
    relieve: (X, z, ny) => {
      if (z < .50 || z > .74 || X > .10) return 0; const fr = sua(.15, .50, -ny); if (!fr) return 0;
      const W = paso(ANCHO, z), alto = sua(.515, .560, z) * (1 - sua(.700, .725, z)), arriba = sua(.590, .625, z) * (1 - sua(.705, .728, z)), dentro = 1 - sua(.80, 1.12, X / W);
      let a = .0009 * dentro * alto;                                                              // el recto, apenas más afuera que los costados
      a -= .0020 * g(X, .0050) * (.18 * alto + .82 * arriba);                                      // la línea del medio: se pierde debajo del ombligo
      a -= .0014 * g(X - W * 1.03, .0095) * alto * (.75 + .25 * arriba) * (1 - .75 * sua(.655, .700, z));                            // el borde del recto
      for (const [c, k, sube] of CORTES) a -= k * g(z - c - sube * (X - .020), .0068) * sua(.000, .011, X) * (1 - sua(.62, 1.05, X / W));
      a += .0007 * g(X, .024) * g(z - .580, .022);                                                 // debajo del ombligo, lleno y parejo
      return a * fr;
    },
  };
})();

/** Lo fijo de cada cuerpo: la base de la malla fina, y a qué punto de la piel sigue cada punto de músculo. */
const FIJO = new WeakMap();
function fijo(d) {
  if (FIJO.has(d)) return FIJO.get(d); const n = d.n, { n: nf, ix } = N.finura(d), B = new Float32Array(nf * 4), dato = (v) => N.afinarDato(d, v);
  for (let k = 0; k < 4; k++) { const w = dato(Float32Array.from({ length: n }, (_, i) => (k < 3 ? d.p[i * 3 + k] : d.br[i]))); for (let i = 0; i < nf; i++) B[i * 4 + k] = w[i]; }
  const C = .02, G = new Map(), cl = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512; for (let i = 0; i < n; i++) { const k = cl(Math.floor(d.p[i * 3] / C), Math.floor(d.p[i * 3 + 1] / C), Math.floor(d.p[i * 3 + 2] / C)); (G.get(k) ?? G.set(k, []).get(k)).push(i); }
  const m = d.mp.length / 3, de = new Uint32Array(m * 4), pe = new Float32Array(m * 4);
  for (let i = 0; i < m; i++) { const p = [d.mp[i * 3], d.mp[i * 3 + 1], d.mp[i * 3 + 2]], c = p.map((v) => Math.floor(v / C)), l = [[9, 0], [9, 0], [9, 0], [9, 0]];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const j of G.get(cl(c[0] + x, c[1] + y, c[2] + z)) ?? []) { const q = Math.hypot(d.p[j * 3] - p[0], d.p[j * 3 + 1] - p[1], d.p[j * 3 + 2] - p[2]); if (q < l[3][0]) { l[3] = [q, j]; l.sort((a, b) => a[0] - b[0]); } }
    if (l[0][0] > 1) continue; let s = 0; for (const [q] of l) s += q > 1 ? 0 : 1 / (q + .001); const w = Math.exp(-((l[0][0] / .010) ** 2)); l.forEach(([q, j], k) => { de[i * 4 + k] = j; pe[i * 4 + k] = q > 1 ? 0 : w / (q + .001) / s; }); }
  const r = { nf, ix, B, de, pe, dato, nny: dato(Float32Array.from({ length: n }, (_, i) => d.nn[i * 3 + 1])), nnx: dato(Float32Array.from({ length: n }, (_, i) => -d.nn[i * 3])) }; FIJO.set(d, r); return r;
}
/** El cuerpo de una fecha. Devuelve la piel gruesa (P), cuánto se corrió cada punto (dP), la fina, la sombra y la ropa. */
function vestir(d, s, A, e, H, rapido) {
  const n = d.n, F = fijo(d), Sx = { ap: new Float32Array(n), xl: new Float32Array(n) }, rel = d.rel, e0 = N.cuerpo(d, e, A.hueso, H, undefined, Sx), antes = Float32Array.from(e0.P), med = N.cinta(d, antes, H), S = { P: antes, M: Float32Array.from(e0.M), L: Float32Array.from(e0.L), t: Float32Array.from(e0.t), xl: Float32Array.from(Sx.xl) };
  d.rel0 ??= new Float32Array(n); d.rel = d.rel0; const c = N.cuerpo(d, { ...e, caida: e.caida * .25 }, A.hueso, H, undefined, Sx); d.rel = rel;
  const P = Float32Array.from(c.P), ed = d.ed, Q = new Float32Array(n * 3), ap = Sx.ap;
  const { c: vc, v: vv } = d.vecinos_ ??= (() => { const c = new Uint32Array(n + 1); for (let i = 0; i < ed.length; i++) c[ed[i] + 1]++; for (let i = 0; i < n; i++) c[i + 1] += c[i]; const v = new Uint32Array(ed.length), k = Uint32Array.from(c.subarray(0, n)); for (let i = 0; i < ed.length; i += 2) { v[k[ed[i]]++] = ed[i + 1]; v[k[ed[i + 1]]++] = ed[i]; } return { c, v }; })();
  const vuelta = (peso, k) => { const l = peso.l_ ??= (() => { const r = []; for (let i = 0; i < n; i++) if (peso[i] && vc[i + 1] > vc[i]) r.push(i); return r; })(); for (const i of l) for (let j = 0; j < 3; j++) { let s = 0; for (let a = vc[i]; a < vc[i + 1]; a++) s += P[vv[a] * 3 + j]; Q[i * 3 + j] = s / (vc[i + 1] - vc[i]); } for (const i of l) { const w = peso[i] * k; for (let j = i < d.nm ? 1 : 0; j < 3; j++) P[i * 3 + j] += w * (Q[i * 3 + j] - P[i * 3 + j]); } };
  const ctx = { op: {}, s, d, P, H, med, T, N, sua, vuelta, normales: () => N.normales(d, P), ap, A: { est: [e], H }, grasa: Sx.t };
  PIEZAS.original(ctx);
  if (rapido && F.dCab) for (let i = 0; i < n * 3; i++) P[i] += F.dCab[i] * H; else { const p0 = Float32Array.from(P); F.cab = PIEZAS.cabeza(ctx); F.dCab = p0.map((v, i) => (P[i] - v) / H); }
  const campos = [F.cab, PECHO.si ? PIEZAS.pecho(ctx) : null].filter(Boolean), Nn = N.normales(d, P);
  if (F.con !== PECHO.si) { F.con = PECHO.si; F.y0 = new Float32Array(n); F.w0 = new Float32Array(n); for (let i = 0; i < n; i++) for (const f of campos) { const r = f(Math.abs(d.p[i * 3]), d.p[i * 3 + 1], d.p[i * 3 + 2], d.br[i], d.nn[i * 3 + 1], -d.nn[i * 3]); F.y0[i] += r[0]; F.w0[i] += r[1]; } F.yf = F.dato(F.y0).map((v) => -v); F.wf = F.dato(F.w0).map((v) => -v); for (let i = n; i < F.nf; i++) for (const g of campos) { const r = g(Math.abs(F.B[i * 4]), F.B[i * 4 + 1], F.B[i * 4 + 2], F.B[i * 4 + 3], F.nny[i], F.nnx[i]); F.yf[i] += r[0]; F.wf[i] += r[1]; } }
  const { y0, w0 } = F; for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) P[i * 3 + j] += w0[i] * H * Nn[i * 3 + j]; P[i * 3 + 1] += y0[i] * H; } for (let i = 0; i < d.nm; i++) P[i * 3] = 0;
  if (s === 'h') ABDOMEN.centrar(d, P, H, N, { c: vc, v: vv });
  volverAMedir(ctx); for (let i = d.nm; i < n; i++) { const g = P[i * 3] / H; if (g > -.006 && d.p[i * 3 + 2] < .56) P[i * 3] = (-.0004 - .0009 * Math.log1p(Math.exp((-g - .0004) / .0009))) * H; }
  const f = N.afinar(d, P, N.normales(d, P)), B = F.B, { yf, wf } = F;
  for (let i = n; i < F.nf; i++) { for (let j = 0; j < 3; j++) f.P[i * 3 + j] += wf[i] * H * f.N[i * 3 + j]; f.P[i * 3 + 1] += yf[i] * H; } if (s === 'h') { const de = (que) => Float32Array.from({ length: F.nf }, (_, i) => (B[i * 4 + 3] < .3 ? que(Math.abs(B[i * 4]), B[i * 4 + 2], F.nny[i]) : 0)); F.abd ??= de(ABDOMEN.relieve); F.omb ??= de(ABDOMEN.ombligo); const ve = F.dato(ctx.seVe), gr = F.dato(ctx.grasa); for (let i = 0; i < F.nf; i++) if (F.abd[i] || F.omb[i]) { const sale = F.abd[i] * ABDOMEN.seVe(gr[i]) * ctx.fmu + F.omb[i] * (.35 + .65 * ve[i]); for (let j = i < d.nm ? 1 : 0; j < 3; j++) f.P[i * 3 + j] += sale * H * f.N[i * 3 + j]; } }
  normalesTri(f.P, F.ix, f.N, B);
  const som = F.dato(N.sombra(d, ap)); ctx.fina = { P: f.P, N: f.N, ix: F.ix, base: B, som }; TALLA.value = H;
  const dP = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) dP[i] = P[i] - antes[i];
  return { P, dP, S, fina: f, som, ropa: rapido === 'sin' ? [] : coser(d, s, { P, fina: f, som }, H), cinta: { antes: med, ahora: N.cinta(d, P, H) } };
}
/** Los músculos siguen a la piel que tienen encima: lo que se corrió ella, menos cuanto más hondo están. */
function llevar(d, m, dP) { const { de, pe } = fijo(d); for (let i = 0; i < m.length / 3; i++) for (let k = 0; k < 4; k++) { const w = pe[i * 4 + k], j = de[i * 4 + k] * 3; if (!w) continue; for (let a = m[i * 3] === 0 ? 1 : 0; a < 3; a++) m[i * 3 + a] += w * dP[j + a]; if (m[i * 3] > 0) m[i * 3] = 0; } return m; }
/* ── La luz y la piel (29/12, segunda vuelta) ──
   Cada luz es un armado de estudio: una caja grande que da la forma, un relleno, dos contraluces y las cajas que se reflejan en la piel.
   La sombra es blanda de verdad: neta donde algo apoya, y se abre a medida que se aleja. */
{
  const q = 'shadowmap_pars_fragment', c = T.ShaderChunk[q], i = c.indexOf('float getShadow('), fin = 'return shadow;\n\t}', j = c.indexOf(fin, i); if (i < 0 || j < 0) throw new Error('sombra');
  T.ShaderChunk[q] = c.slice(0, i) + `float getShadow( sampler2D m, vec2 tam, float bias, float ancho, vec4 c ) {
    c.xyz /= c.w; c.z += bias; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
    float gi = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., nb = 0.; vec2 lado = vec2(1. / 2.1, 1. / 2.3), busca = ancho * .30 * lado;
    for (int k = 0; k < 14; k++) { float f = (float(k) + .5) / 14., a = float(k) * 2.3999632 + gi; float d = unpackRGBAToDepth(textureLod(m, c.xy + sqrt(f) * vec2(cos(a), sin(a)) * busca, 0.)); if (d < c.z - .0009 * sqrt(f)) { s += d; nb++; } }
    if (nb < .5) return 1.; float abre = clamp((c.z - s / nb) * 8.5 * ancho, .0022, .16), luz = 0.;
    for (int k = 0; k < 36; k++) { float f = sqrt((float(k) + .5) / 36.), a = float(k) * 2.3999632 + gi; luz += step(c.z - f * abre * .055, unpackRGBAToDepth(textureLod(m, c.xy + f * vec2(cos(a), sin(a)) * abre * lado, 0.))); }
    return luz / 36.;
  }` + c.slice(j + fin.length);
}
/** El ambiente: un degradado de abajo hacia arriba y, encima, las cajas de luz: [color, fuerza, hacia dónde (grados; 0 = adelante, negativo = izquierda), altura, ancho, alto]. */
const haceAmbiente = (R) => (paso, cajas = []) => {
  const e = new T.Scene(), g = new T.SphereGeometry(8, 48, 24), y = g.attributes.position, c = new Float32Array(y.count * 3), suelta = [g];
  for (let i = 0; i < y.count; i++) { const k = (y.getY(i) / 8 + 1) / 2, w = k * k * (3 - 2 * k) * (paso.length - 1), j = Math.min(paso.length - 2, Math.floor(w)); new T.Color(paso[j]).lerp(new T.Color(paso[j + 1]), w - j).toArray(c, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }); suelta.push(m); e.add(new T.Mesh(g, m));
  for (const [col, fu, az, al, an, ho] of cajas) { const p = new T.PlaneGeometry(an, ho), q = new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(fu), side: T.DoubleSide, toneMapped: false }), o = new T.Mesh(p, q), a = az * Math.PI / 180, b = al * Math.PI / 180; o.position.set(6 * Math.sin(a) * Math.cos(b), 6 * Math.sin(b), 6 * Math.cos(a) * Math.cos(b)); o.lookAt(0, 0, 0); e.add(o); suelta.push(p, q); }
  const pm = new T.PMREMGenerator(R), r = pm.fromScene(e, .025).texture; pm.dispose(); for (const o of suelta) o.dispose(); return r;
};
const PECHO = { si: false }, AMB = new Map(), amb = (paso, cajas) => { const k = JSON.stringify([paso, cajas]); if (!AMB.has(k)) AMB.set(k, ambiente(paso, cajas)); return AMB.get(k); };
/* l: principal, relleno y los dos contraluces: [color, fuerza, x, y, z, qué tan grande es la caja]. borde: el filo de luz: [cuánto, a la izquierda, a la derecha]. */
const LUCES = {
  estudio: { l: [['#fff6ef', 2.75, -1.75, 2.9, 2.7, .26], ['#d8def2', .34, 2.6, .5, 3, 0], ['#5fd6f5', 1.5, -3.2, .9, -1.9, .10], ['#a79bff', 1.2, 3.2, .9, -1.9, .10]], cielo: ['#c9dcf2', '#6f6a72', .42], env: 1, exp: .84, borde: [.85, [.25, .975, 1.19], [.494, .437, .90]] },
  relieve: { l: [['#fff4ea', 3.15, -2.9, 2.5, 1.75, .20], ['#cbd9f2', .22, 2.8, .6, 2.6, 0], ['#dfefff', 1.0, -3.0, 1.2, -2.2, .10], ['#cfe0ff', 1.7, 3.0, 1.3, -2.0, .10]], cielo: ['#bccde4', '#5b5a66', .26], env: .60, exp: .88, borde: [.40, [.75, .90, 1.05], [.70, .84, 1.05]], cajas: [['#fff4ea', 5, -62, 28, 3.2, 6], ['#cfe0ff', 2.2, 118, 12, 1.6, 7]] },
  suave: { l: [['#fff8f0', 1.55, -2.4, 1.9, 2.6, .55], ['#e6eefc', .55, 2.4, 1.3, 2.8, 0], ['#e9f4ff', .8, -3.0, 1.0, -2.2, .16], ['#fff0e2', .7, 3.0, 1.0, -2.2, .16]], cielo: ['#e8f0fb', '#8f8684', .62], env: 1.05, exp: .82, borde: [.28, [.85, .95, 1.05], [1.05, .95, .85]], cajas: [['#fffaf2', 4.2, -48, 14, 6.5, 8], ['#ffe9d6', .9, 74, 2, 4, 6]] },
  contraluz: { l: [['#f2f6ff', 1.55, -.7, 3.4, 2.3, .34], ['#c9d6f2', .26, 2.6, .5, 3, 0], ['#eef6ff', 5.2, -2.7, 1.7, -2.7, .08], ['#eef2ff', 5.2, 2.7, 1.7, -2.7, .08]], cielo: ['#a9bcd8', '#3b3d4a', .20], env: .52, exp: .92, borde: [1.0, [.86, .95, 1.08], [.88, .93, 1.08]], cajas: [['#ffffff', 7, -136, 16, 1.5, 9], ['#ffffff', 7, 136, 16, 1.5, 9], ['#e9f0ff', 2.2, 0, 66, 5, 3]] },
  be: { l: [['#f3f8ff', 2.05, -1.35, 2.9, 2.8, .30], ['#aebfff', .26, 2.6, .5, 3, 0], ['#18cfff', 5.4, -2.7, 1.0, -2.6, .08], ['#7d63ff', 5.8, 2.7, 1.0, -2.6, .08]], cielo: ['#9fc8ea', '#3c3b66', .30], env: .62, exp: .86, borde: [1.5, [.06, .80, 1.12], [.46, .34, 1.12]], cajas: [['#22d4ff', 7, -128, 6, 1.3, 9], ['#8466ff', 7, 128, 6, 1.3, 9], ['#f4f8ff', 2.4, -34, 30, 3.4, 4.4]] },
};
/* som: de qué color se va lo hundido. man: manchas apenas visibles. env: cuánto refleja. pasa: cuánto da la vuelta la luz en la piel (rojo, verde, azul). sub: de qué color queda el borde de la sombra. */
const TONOS = {
  porcelana: { color: '#c9cdd5', roughness: .54, metalness: 0, clearcoat: .16, clearcoatRoughness: .46, sheen: .15, sheenColor: '#dfe9ff', specularIntensity: .5, env: .62, cielo: ['#1a2430', '#5a6675', '#c6ccd4'], som: [.50, .54, .62], man: [.012, .012, .012], grano: .03, sube: [.006, .012, .026], borde: 1, pasa: [0, 0, 0], sub: [1, 1, 1], cris: 0 },
  natural: { color: '#d8b9a8', roughness: .52, metalness: 0, clearcoat: .10, clearcoatRoughness: .50, sheen: .22, sheenColor: '#ffd9c9', specularIntensity: .46, env: .66, cielo: ['#2a2628', '#6b6668', '#cbc6c4'], som: [.62, .42, .36], man: [.018, .034, .038], grano: .06, sube: [.022, .008, .004], borde: .72, pasa: [.30, .13, .09], sub: [.72, 1.02, 1.12], cris: 0 },
  grafito: { color: '#3a414c', roughness: .46, metalness: 0, clearcoat: .42, clearcoatRoughness: .34, sheen: .30, sheenColor: '#8ea3c4', specularIntensity: .85, env: 1.5, cielo: ['#07090d', '#2a313c', '#aebacb'], som: [.42, .44, .50], man: [.02, .02, .02], grano: .05, sube: [.002, .004, .009], borde: 1.15, pasa: [.10, .10, .13], sub: [1, 1, 1], cris: 0 },
  cristal: { color: '#06304c', roughness: .30, metalness: 0, clearcoat: 1, clearcoatRoughness: .10, sheen: 0, sheenColor: '#000000', specularIntensity: 1, env: 1.0, cielo: ['#01070f', '#05203a', '#4fa9cf'], som: [.30, .52, .66], man: [0, 0, 0], grano: 0, sube: [0, 0, 0], borde: .35, pasa: [.2, .3, .4], sub: [1, 1, 1], cris: 1 },
};
const V3 = (a = [0, 0, 0]) => ({ value: new T.Vector3(...a) }), UP = { uSom: V3(), uMan: V3(), uSube: V3(), uPasa: V3(), uSub: V3([1, 1, 1]), uBi: V3(), uBd: V3(), uBorde: { value: 0 }, uGrano: { value: 0 }, uCris: { value: 0 }, uPie: { value: 0 } }, UT = { uBi: UP.uBi, uBd: UP.uBd, uBt: { value: 0 } };
const FILO = (k) => `{ vec3 ve = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, ve), 0., 1.), 2.6), iz = smoothstep(.05, .75, -normal.x), de = smoothstep(.05, .75, normal.x), ar = smoothstep(-.62, .25, normal.y); outgoingLight += ${k} * fr * ar * (iz * uBi + de * uBd); }`;
/** La sombra de cada luz, con el color que toma al pasar por la piel; y la luz que dobla el borde. */
const LUZ_EN_PIEL = (f) => { const a = T.ShaderChunk.lights_fragment_begin, b = a.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? )(getShadow\( directionalShadowMap[^;]*\)) : 1\.0;/, '$1pow(vec3($2), uSub) : vec3(1.);'); if (a === b) throw new Error('luz en la piel');
  const c = T.ShaderChunk.lights_physical_pars_fragment, d = c.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', '{ vec3 vu = clamp((dot(geometryNormal, directLight.direction) + uPasa) / (1. + uPasa), 0., 1.); reflectedLight.directDiffuse += pow(vu, 1. + uPasa) * directLight.color * BRDF_Lambert( material.diffuseColor ); }'); if (c === d) throw new Error('vuelta de la luz');
  return f.replace('#include <lights_fragment_begin>', b).replace('#include <lights_physical_pars_fragment>', d); };
function hacePiel() {
  const mat = new T.MeshPhysicalMaterial({ clearcoat: .1, sheen: .1, sheenRoughness: .5 });
  mat.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, UP); h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float som; attribute vec4 base; varying float vS; varying vec4 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = som; vB = base;');
    h.fragmentShader = LUZ_EN_PIEL(h.fragmentShader).replace('#include <common>', `#include <common>\nvarying float vS; varying vec4 vB; uniform vec3 uSom, uMan, uSube, uPasa, uSub, uBi, uBd; uniform float uBorde, uGrano, uCris, uPie; ${RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vB.w < .5 && vB.z < uPie) discard;
        diffuseColor.rgb *= mix(uSom, vec3(1.), pow(clamp(vS, 0., 1.), 1.05)); float manchas = ruido(vB.xyz * 38.) * .6 + ruido(vB.xyz * 95.) * .4; diffuseColor.rgb *= 1. + (manchas - .5) * uMan;`)
      .replace('#include <roughnessmap_fragment>', 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(.10, .42, .38);\n#include <roughnessmap_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uGrano > 0.) { vec3 q = vB.xyz * 760.; float ap = 1. - smoothstep(.25, 1.1, length(fwidth(q))); if (ap > 0.) { float e = .35, c = ruido(q); vec3 gr = vec3(ruido(q + vec3(e,0,0)), ruido(q + vec3(0,e,0)), ruido(q + vec3(0,0,e))) - c; normal = normalize(normal - ap * uGrano * (viewMatrix * vec4(gr.x, gr.z, -gr.y, 0.)).xyz); } }`)
      .replace('#include <opaque_fragment>', `float lum = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight += uSube * smoothstep(.02, .12, lum) * (1. - smoothstep(.12, .45, lum));
        if (uCris > .5) { float fr = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), hondo = smoothstep(.15, 1., vS);
          /* las curvas de nivel, como los meridianos de la esfera de BE: cada una da la vuelta al cuerpo a la misma altura */
          float n1 = vB.w > .5 ? vB.z * 62. : vB.z * 44., w1 = fwidth(n1), li = (1. - smoothstep(.0, 1.25, abs(fract(n1 - .5) - .5) / max(w1, 1e-4))) * (1. - smoothstep(.22, .55, w1));
          outgoingLight = outgoingLight * .82 + vec3(.0, .012, .030) * hondo + vec3(.01, .15, .27) * pow(fr, 1.9) * hondo + vec3(.10, .86, 1.10) * pow(fr, 4.2) + vec3(.03, .30, .40) * li * (.20 + 1.1 * fr) * hondo; }
        { vec3 antes = outgoingLight; ${FILO('uBorde')} outgoingLight = mix(antes, outgoingLight, smoothstep(.42, .80, vS)); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'piel-be'; return mat;
}
let LU = null;
/** El piso donde apoya: recibe la sombra y nada más. */
const haceSuelo = () => { const m = new T.ShadowMaterial({ color: '#000814', opacity: .42 }); m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xy;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= 1. - smoothstep(.25, .62, length(vQ));\n#include <tonemapping_fragment>'); }; const o = new T.Mesh(new T.CircleGeometry(.64, 48), m); o.rotation.x = -Math.PI / 2; o.position.y = -.001; o.receiveShadow = true; o.renderOrder = -1; return o; };
const luces = (S, capa) => { LU = LUCES.estudio.l.map((_, i) => { const l = new T.DirectionalLight(); l.target.position.set(0, .9, 0); l.layers.set(capa); S.add(l.target, l); if (i !== 1) { l.castShadow = true; l.shadow.mapSize.setScalar(i ? 1024 : 2048); Object.assign(l.shadow.camera, { left: -1.05, right: 1.05, top: 1.15, bottom: -1.15, near: .5, far: 9 }); l.shadow.bias = -.0006; l.shadow.normalBias = .012; } return l; }); const h = new T.HemisphereLight(); h.layers.set(capa); S.add(h); LU.cielo = h; const su = haceSuelo(); su.layers.set(capa); S.add(su); LU.suelo = su; AMB.clear(); };
/** Lo que se comparte entre un cuerpo y otro no puede quedar atado al dibujo que se cierra: si no, ese cuerpo no se libera más. */
const soltar = () => { LOGO.dispose(); for (const t of AMB.values()) t.dispose(); AMB.clear(); for (const l of LU ?? []) l.dispose(); LU = null; };
/** Pone una piel y una luz. Es la misma pieza con otros valores: cambiar no vuelve a armar nada. */
function aspecto(m, tono, luz) {
  const t = TONOS[tono] ?? TONOS.porcelana, L = LUCES[luz] ?? LUCES.estudio, k = tono + luz; if (m.userData.k === k) return; m.userData.k = k;
  L.l.forEach(([c, f, x, y, z, an], i) => { LU[i].color.set(c); LU[i].intensity = f; LU[i].position.set(x, y + .9, z); LU[i].shadow.radius = an; }); LU.cielo.color.set(L.cielo[0]); LU.cielo.groundColor.set(L.cielo[1]); LU.cielo.intensity = L.cielo[2]; API.exp = L.exp;
  m.color.set(t.color); m.sheenColor.set(t.sheenColor); for (const q of ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'specularIntensity']) m[q] = t[q]; m.envMap = amb(t.cielo, t.cris ? (L === LUCES.suave ? LUCES.relieve : L).cajas?.map(([c, f, a, h, an, al]) => [c, Math.min(f, 3), a, h, an * .32, al * .8]) : L.cajas); m.envMapIntensity = t.env * L.env;
  for (const [u, v] of [['uSom', t.som], ['uMan', t.man], ['uSube', t.sube], ['uPasa', t.pasa], ['uSub', t.sub], ['uBi', L.borde[1]], ['uBd', L.borde[2]]]) UP[u].value.set(...v); UP.uBorde.value = L.borde[0] * t.borde; UP.uGrano.value = t.grano; UP.uCris.value = t.cris; UT.uBt.value = L.borde[0] * .24;
  API.suelo = (h) => { LU.suelo.position.y = -h - .001; }; API.luzDeTela = { env: L.env, mapa: amb(['#141a26', '#3e4a5c', '#9aa5b5'], L.cajas) };
}
const API = { vestir, llevar, fijo, luces, exp: .84, piel: hacePiel, coser, medirLogo, soltar, alza, DESCALZO, PUESTO, pie: UP.uPie, aspecto, haceAmbiente, PECHO, conAmbiente: (f) => { ambiente = f; }, logo: LOGO_LISTO }; return API;
})();
