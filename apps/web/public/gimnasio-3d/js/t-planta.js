/*
 * Plantas y escaleras: la geometría sola, sin saber de equipos ni dibujar nada.
 *
 * Todo en metros. El plano es (x, z): x a la derecha, z hacia adelante. El contorno se recorre siempre para el mismo lado, así cada
 * pared sabe cuál es su lado de adentro: `u` corre de izquierda a derecha mirándola desde adentro, y `n` apunta hacia adentro.
 */
const PLANTA = (() => {
  const EPS = 1e-6; const rd = (v) => Math.round(v * 20) / 20; const fino = (v) => +v.toFixed(3);
  const conSigno = (P) => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  const area = (P) => Math.abs(conSigno(P));
  const derecho = (P) => (conSigno(P) < 0 ? [...P].reverse() : P);
  const caja = (P) => { let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return { x0, x1, z0, z1 }; };
  const dentro = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i]; const b = P[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  /** A qué distancia está un punto de un tramo, y en qué parte del tramo cae. */
  const alTramo = (x, z, a, b) => { const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const L2 = dx * dx + dz * dz || EPS; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); return [Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z), t]; };
  const alBorde = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const d = alTramo(x, z, P[i], P[(i + 1) % P.length])[0]; if (d < m) m = d; } return m; };
  const cruzan = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < -EPS && o(c, d, a) * o(c, d, b) < -EPS; };
  /** Las paredes de un contorno: sus puntas, hacia dónde corre, para dónde es adentro y cuánto mide. */
  const paredes = (P) => P.map((a, i) => { const b = P[(i + 1) % P.length]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const L = Math.hypot(dx, dz) || EPS; return { i, a, b, u: [dx / L, dz / L], n: [-dz / L, dx / L], L }; });
  /** Un contorno adentro de otro (tocar el borde vale). */
  const entra = (Q, P, m = 0.02) => { const [q, p] = [paredes(Q), paredes(P)]; return Q.every(([x, z]) => dentro(P, x, z) || alBorde(P, x, z) < m) && !q.some((a) => p.some((b) => cruzan(a.a, a.b, b.a, b.b) && Math.abs(a.u[0] * b.n[0] + a.u[1] * b.n[1]) > 0.02)) && q.every((w) => [0.1, 0.3, 0.5, 0.7, 0.9].every((t) => { const [x, z] = [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]; return dentro(P, x, z) || alBorde(P, x, z) < m; })) && !P.some(([x, z]) => dentro(Q, x, z) && alBorde(Q, x, z) > m); };
  /** Dos figuras convexas que se pisan (ejes separadores). `aire`: el paso que se quiere dejar. */
  const sePisan = (A, B, aire = 0) => { for (const [P, Q] of [[A, B], [B, A]]) for (const { n } of paredes(P)) { let [a0, a1, b0, b1] = [1e9, -1e9, 1e9, -1e9]; for (const p of A) { const v = p[0] * n[0] + p[1] * n[1]; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of B) { const v = p[0] * n[0] + p[1] * n[1]; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 + aire <= b0 + 0.004 || b1 + aire <= a0 + 0.004) return false; } return true; };
  /** Que no se cruce a sí mismo, que cada pared tenga un largo posible y que no quede un pasillo por el que no se pasa. */
  const vale = (P, minimo = 6) => {
    if (P.length < 3 || conSigno(P) < minimo) return false; const W = paredes(P); if (W.some((w) => w.L < 0.35)) return false;
    for (let i = 0; i < W.length; i++) for (let j = i + 2; j < W.length; j++) { if (i === 0 && j === W.length - 1) continue; const [a, b] = [W[i], W[j]]; if (cruzan(a.a, a.b, b.a, b.b)) return false; for (const [p, w] of [[a.a, b], [a.b, b], [b.a, a], [b.b, a]]) if (alTramo(...p, w.a, w.b)[0] < 0.9 && a.L > 0.9 && b.L > 0.9 && j - i > 1 && a.n[0] * b.n[0] + a.n[1] * b.n[1] < -0.5) return false; }
    return true;
  };
  /** Corre una pared `d` metros hacia afuera (negativo: hacia adentro). Las de al lado se estiran o se acortan. */
  const correr = (P, i, d) => { const W = paredes(P); const n = P.length; const w = W[i]; const [pr, si] = [W[(i + n - 1) % n], W[(i + 1) % n]]; const o = [w.a[0] - w.n[0] * d, w.a[1] - w.n[1] * d]; const cruce = (v, p) => { const c = w.u[0] * v.u[1] - w.u[1] * v.u[0]; if (Math.abs(c) < 0.02) return [p[0] - w.n[0] * d, p[1] - w.n[1] * d]; const t = ((v.a[0] - o[0]) * v.u[1] - (v.a[1] - o[1]) * v.u[0]) / c; return [o[0] + w.u[0] * t, o[1] + w.u[1] * t]; }; const Q = P.map((p) => [...p]); Q[i] = cruce(pr, w.a).map(fino); Q[(i + 1) % n] = cruce(si, w.b).map(fino); return Q; };
  /* Lo que cuelga de una pared (`v`: ventanas y espejos) dice a cuántos metros de su punta izquierda está (`k`). Si la pared cambia, `k` también. */
  const colgando = (l) => (l.length ? { v: l } : {});
  /** El mismo lugar del salón, medido a lo largo de otra pared. */
  const pasa = (a, k, b) => fino((a.a[0] + a.u[0] * k - b.a[0]) * b.u[0] + (a.a[1] + a.u[1] * k - b.a[1]) * b.u[1]);
  /** Cuando las paredes se corren o se inclinan, lo que cuelga de cada una se queda a la misma altura del salón. */
  const siguen = (P0, P1, T) => { if (P0.length !== P1.length) return T; const [A, B] = [paredes(P0), paredes(P1)]; return T.map((t, i) => (t.v ? { ...t, v: t.v.map((o) => ({ ...o, k: pasa(A[i], o.k, B[i]) })) } : t)); };
  /** Dos paredes que pasan a ser una: queda la más larga, con el cartel, la entrada y lo que tuviera colgado cualquiera. */
  const unir = (a, b, La, Lb) => { const { v, ...r } = La >= Lb ? a : b; if (a.c || b.c) r.c = 1; const L = La + Lb; if (a.e !== undefined) r.e = (a.e * La) / L; else if (b.e !== undefined) r.e = (La + b.e * Lb) / L; return { ...r, ...colgando([...(a.v ?? []), ...(b.v ?? []).map((o) => ({ ...o, k: fino(o.k + La) }))]) }; }; // eslint-disable-line no-unused-vars
  /** Saca las esquinas que ya no doblan. */
  const alisar = (P, T) => {
    let Q = P.map((p, i) => ({ p, t: T?.[i] ?? { t: 'liso' } }));
    for (let v = 0; v < 12 && Q.length > 3; v++) {
      const n = Q.length; const k = Q.findIndex((q, i) => { const [a, b, c] = [Q[(i + n - 1) % n].p, q.p, Q[(i + 1) % n].p]; const [u, w] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]]; const [lu, lw] = [Math.hypot(...u), Math.hypot(...w)]; return lu < 0.06 || lw < 0.06 || Math.abs(u[0] * w[1] - u[1] * w[0]) / (lu * lw) < 0.012; }); if (k < 0) break;
      const [an, si, de] = [Q[(k + n - 1) % n], Q[k], Q[(k + 1) % n]]; an.t = unir(an.t, si.t, Math.hypot(si.p[0] - an.p[0], si.p[1] - an.p[1]), Math.hypot(de.p[0] - si.p[0], de.p[1] - si.p[1])); Q = Q.filter((_, i) => i !== k);
    }
    return { P: Q.map((q) => q.p), T: Q.map((q) => q.t) };
  };
  const sinMarcas = ({ c, e, v, ...t }) => t; // eslint-disable-line no-unused-vars
  /** Lo que cuelga entre `d` y `h` metros, medido desde `m`. */
  const tramo = (t, d, h, m = Math.max(0, d)) => colgando((t.v ?? []).filter((o) => o.k >= d && o.k < h).map((o) => ({ ...o, k: fino(o.k - m) })));
  /** Hace un entrante (`d` < 0) o un saliente en el medio de una pared. */
  const quebrar = (P, T, i, d = -1.6, ancho = 0.4) => {
    const w = paredes(P)[i]; const [t0, t1] = [0.5 - ancho / 2, 0.5 + ancho / 2]; const en = (t, k) => [rd(w.a[0] + w.u[0] * w.L * t - w.n[0] * k), rd(w.a[1] + w.u[1] * w.L * t - w.n[1] * k)]; const base = sinMarcas(T[i]); const lado = { t: 'liso', ...(T[i].col ? { col: T[i].col } : {}) }; const medio = { ...base, ...tramo(T[i], w.L * t0, w.L * t1) }; const [a, b] = [{ ...base, ...tramo(T[i], -9, w.L * t0) }, { ...base, ...tramo(T[i], w.L * t1, 1e9) }]; if (T[i].c) medio.c = 1; if (T[i].e !== undefined) { const q = T[i].e; if (q < t0) a.e = q / t0; else if (q > t1) b.e = (q - t1) / (1 - t1); else medio.e = (q - t0) / ancho; }
    return { P: [...P.slice(0, i + 1), en(t0, 0), en(t0, d), en(t1, d), en(t1, 0), ...P.slice(i + 1)], T: [...T.slice(0, i), a, lado, medio, { ...lado }, b, ...T.slice(i + 1)], nueva: i + 2 };
  };
  /** Corta en diagonal la esquina donde termina la pared `i`: la ochava. */
  const ochavar = (P, T, i, d = 1.6) => { const n = P.length; const W = paredes(P); const [w, v] = [W[i], W[(i + 1) % n]]; if (w.L < d + 0.5 || v.L < d + 0.5) return null; const [a, b] = [[rd(w.b[0] - w.u[0] * d), rd(w.b[1] - w.u[1] * d)], [rd(v.a[0] + v.u[0] * d), rd(v.a[1] + v.u[1] * d)]]; const k = (i + 1) % n; const Q = []; const R = []; P.forEach((p, j) => { if (j === k) { Q.push(a, b); R.push({ t: 'ventanal', ...(T[i].col ? { col: T[i].col } : {}) }, { ...T[j], ...tramo(T[j], -9, 1e9, d) }); } else { Q.push(p); R.push(T[j]); } }); return { P: Q, T: R, nueva: Q.indexOf(a) }; };
  /** Pone una esquina en el medio de una pared, para moverla a gusto. */
  const partir = (P, T, i, t = 0.5) => { const w = paredes(P)[i]; const m = [rd(w.a[0] + w.u[0] * w.L * t), rd(w.a[1] + w.u[1] * w.L * t)]; const b = { ...sinMarcas(T[i]), ...tramo(T[i], w.L * t, 1e9) }; const { v, ...a } = T[i]; return { P: [...P.slice(0, i + 1), m, ...P.slice(i + 1)], T: [...T.slice(0, i), { ...a, ...tramo({ v }, -9, w.L * t) }, b, ...T.slice(i + 1)], nueva: i + 1 }; };
  /** Por qué tramos una pared del edificio toca el borde de un piso: `[desde, hasta]`, en metros desde su punta izquierda. */
  const tocan = (w, Q) => paredes(Q).flatMap((q) => { const [da, db] = [q.a, q.b].map((p) => Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])); if (da > 0.08 || db > 0.08) return []; const t = [q.a, q.b].map((p) => (p[0] - w.a[0]) * w.u[0] + (p[1] - w.a[1]) * w.u[1]).sort((x, y) => x - y); const [x0, x1] = [Math.max(0, t[0]), Math.min(w.L, t[1])]; return x1 - x0 > 0.2 ? [[x0, x1]] : []; });
  /** Las plantas para empezar, a la medida que se pida. */
  const FORMAS = {
    rect: { n: 'Rectangular', p: (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] },
    ele: { n: 'En L', p: (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, rd(d * 0.04)], [rd(w * 0.06), rd(d * 0.04)], [rd(w * 0.06), d / 2], [-w / 2, d / 2]] },
    u: { n: 'En U', p: (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [rd(w * 0.18), d / 2], [rd(w * 0.18), rd(d * 0.06)], [rd(-w * 0.18), rd(d * 0.06)], [rd(-w * 0.18), d / 2], [-w / 2, d / 2]] },
    te: { n: 'En T', p: (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, rd(d * 0.02)], [rd(w * 0.24), rd(d * 0.02)], [rd(w * 0.24), d / 2], [rd(-w * 0.24), d / 2], [rd(-w * 0.24), rd(d * 0.02)], [-w / 2, rd(d * 0.02)]] },
    ochava: { n: 'En esquina', p: (w, d) => { const c = rd(Math.min(w, d) * 0.28); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2, d / 2]]; } },
  };
  /** De qué se hace cada pared si nadie eligió: madera atrás, ventanal a la derecha y en las ochavas, espejo a la izquierda, lisa adelante. */
  const vestida = (P) => { const W = paredes(P); const T = W.map(({ n }) => ({ t: n[1] > 0.9 ? 'listones' : n[0] < -0.9 ? 'ventanal' : n[0] > 0.9 ? 'espejo' : n[1] < -0.9 ? 'liso' : 'ventanal' })); const larga = (f) => W.filter(f).sort((a, b) => b.L - a.L)[0]?.i; const f = larga((w) => w.n[1] > 0.9) ?? larga(() => true); T[f].c = 1; const e = larga((w) => w.n[1] < -0.9) ?? larga((w) => w.i !== f); T[e].e = 0.5; return T; };
  /** Los tramos de una recta que caen adentro del contorno: con `eje` 0, la recta x = v (tramos en z); con 1, la recta z = v (tramos en x). */
  const cortes = (P, v, eje = 0) => { const l = []; const o = 1 - eje; for (let i = 0; i < P.length; i++) { const a = P[i]; const b = P[(i + 1) % P.length]; if (a[eje] > v !== b[eje] > v) l.push(a[o] + ((v - a[eje]) / (b[eje] - a[eje])) * (b[o] - a[o])); } l.sort((p, q) => p - q); const r = []; for (let i = 0; i + 1 < l.length; i += 2) r.push([l[i], l[i + 1]]); return r; };
  /** Le saca a un tramo (de 0 a L) los pedazos ocupados. */
  const quedan = (L, ocupados, minimo = 0.04) => { let r = [[0, L]]; for (const [a, b] of ocupados) r = r.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]])).filter(([p, q]) => q - p > minimo); return r; };
  /** El centro más holgado de un lugar: el punto que queda más lejos de todos los bordes. */
  const centro = (P, menos = [], paso = 0.5) => { const c = caja(P); let m = { x: 0, z: 0, r: 0 }; for (let x = c.x0 + paso / 2; x < c.x1; x += paso) for (let z = c.z0 + paso / 2; z < c.z1; z += paso) { if (!dentro(P, x, z) || menos.some((q) => dentro(q, x, z))) continue; const r = Math.min(alBorde(P, x, z), ...menos.map((q) => alBorde(q, x, z))); if (r > m.r + 1e-6) m = { x, z, r }; } return m; };
  /** Lo que queda de un contorno de un lado de una recta: `eje` 0 corta en x, 1 en z; `menor` deja lo que está antes de `v`. */
  const recortar = (P, eje, v, menor = true) => { const s = (p) => (menor ? p[eje] <= v + EPS : p[eje] >= v - EPS); const r = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; const [sa, sb] = [s(a), s(b)]; if (sa) r.push(a); if (sa !== sb) { const t = (v - a[eje]) / (b[eje] - a[eje]); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(fino)); } }); return alisar(r).P; };
  /** Lo que dos plantas de ángulos rectos tienen en común; si quedan varios pedazos, el más grande. `null`: hay una pared en diagonal, o no queda nada. */
  const comun = (A, B) => {
    if ([A, B].some((P) => paredes(P).some((w) => Math.abs(w.u[0] * w.u[1]) > 0.001))) {
      const W = paredes(B); if (!W.every((w) => B.every((p) => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1] > -0.01))) return null; let Q = A.map((p) => [...p]);
      for (const w of W) { const h = (p) => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]; const r = []; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; const [x, y] = [h(a), h(b)]; if (x >= -1e-6) r.push(a); if (x * y < -1e-9) { const t = x / (x - y); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(fino)); } }); Q = r; if (Q.length < 3) return null; } return alisar(Q).P;
    }
    const ejes = [0, 1].map((e) => [...new Set([...A, ...B].map((p) => +p[e].toFixed(3)))].sort((a, b) => a - b)); const [X, Z] = ejes; const [nx, nz] = [X.length - 1, Z.length - 1]; const en = new Int32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = [(X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2]; en[j * nx + i] = dentro(A, x, z) && dentro(B, x, z) ? -1 : 0; }
    let mejor = [0, 0]; let n = 0; for (let k = 0; k < en.length; k++) { if (en[k] !== -1) continue; n++; let a = 0; const pila = [k]; en[k] = n; while (pila.length) { const c = pila.pop(); const [i, j] = [c % nx, Math.floor(c / nx)]; a += (X[i + 1] - X[i]) * (Z[j + 1] - Z[j]); for (const [p, r] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (p >= 0 && r >= 0 && p < nx && r < nz && en[r * nx + p] === -1) { en[r * nx + p] = n; pila.push(r * nx + p); } } if (a > mejor[1]) mejor = [n, a]; } if (!mejor[0]) return null;
    // El borde: cada lado de una celda que da afuera, siguiendo siempre en el mismo sentido.
    const es = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && en[j * nx + i] === mejor[0]; const sigue = new Map(); const pone = (a, b) => { const k = a.join(); if (!sigue.has(k)) sigue.set(k, []); sigue.get(k).push(b); }; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!es(i, j)) continue; if (!es(i, j - 1)) pone([i, j], [i + 1, j]); if (!es(i + 1, j)) pone([i + 1, j], [i + 1, j + 1]); if (!es(i, j + 1)) pone([i + 1, j + 1], [i, j + 1]); if (!es(i - 1, j)) pone([i, j + 1], [i, j]); }
    let res = null; while (sigue.size) { const k0 = sigue.keys().next().value; const l = []; let k = k0; for (let v = 0; v < 4000; v++) { const r = sigue.get(k); if (!r) break; const b = r.pop(); if (!r.length) sigue.delete(k); const [i, j] = k.split(',').map(Number); l.push([X[i], Z[j]]); k = b.join(); if (k === k0) break; } if (l.length > 3 && (!res || Math.abs(conSigno(l)) > Math.abs(conSigno(res)))) res = l; }
    return res ? alisar(derecho(res)).P : null;
  };
  return { comun, area, conSigno, derecho, caja, dentro, alBorde, alTramo, paredes, entra, sePisan, vale, correr, alisar, quebrar, ochavar, partir, vestida, FORMAS, cortes, quedan, centro, recortar, cruzan, rd, pasa, siguen, colgando, tocan };
})();
/** De qué puede ser una pared. */
const TIPOS_PARED = { listones: 'Listones', espejo: 'Espejo', ventanal: 'Ventanal', liso: 'Lisa', vidrio: 'Vidriada' };

/* ─── Las escaleras ─── */
const LOSA = 0.3; // Lo que mide un entrepiso, de abajo a arriba.
const ALZADA = 0.172; const HUELLA = 0.28;
/**
 * Cada una con su huella (ancho `w` y fondo `d`) y el camino que se sube, de abajo a arriba: [x, z, cuánto de la altura]. Arranca del
 * lado de +Z. `abre` es el borde por donde se sale arriba y `llega`, para qué lado.
 */
const ESCALERAS = {
  recta: { n: 'Recta', d: 'de un tirón: larga y angosta', w: 1.35, h: (H) => Math.ceil(H / ALZADA) * HUELLA, sube: (d) => [[0, d / 2, 0], [0, -d / 2, 1]], abre: (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2]], llega: [0, -1] },
  vuelta: { n: 'Ida y vuelta', d: 'con descanso: entra en poco lugar', w: 2.5, h: (H) => Math.ceil(H / ALZADA / 2) * HUELLA + 1.2, sube: (d) => [[0.64, d / 2, 0], [0.64, -d / 2 + 1.2, 0.5], [0.64, -d / 2 + 0.6, 0.5], [-0.64, -d / 2 + 0.6, 0.5], [-0.64, -d / 2 + 1.2, 0.5], [-0.64, d / 2, 1]], abre: (w, d) => [[-w / 2, d / 2], [-0.03, d / 2]], llega: [0, 1] },
  caracol: { n: 'Caracol', d: 'la más chica, para poco paso', w: 2.1, h: () => 2.1, sube: () => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.sin(a) * 0.68, Math.cos(a) * 0.68, i / 24]; }), abre: (w, d) => [[-0.95, d / 2], [0.3, d / 2]], llega: [0, 1] },
};
const medidaEsc = (e, H) => { const t = ESCALERAS[e.t]; return { w: t.w, d: +t.h(H).toFixed(2) }; };
/** Lleva un punto del equipo o la escalera al salón: girado `r` grados, como lo gira three alrededor de Y. */
const giraP = (x, z, r) => { const a = (r * Math.PI) / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; return [x * c + z * s, -x * s + z * c]; };
const enEsc = (e, x, z) => { const [a, b] = giraP(x, z, e.r); return [e.x + a, e.z + b]; };
/** Las puntas de su huella, con `m` de más. */
const puntasEsc = (e, H, m = 0) => { const { w, d } = medidaEsc(e, H); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => enEsc(e, a * (w / 2 + m), b * (d / 2 + m))); };
/** El hueco que abre en el piso de arriba. */
const huecoEsc = (e, H) => (e.t === 'caracol' ? Array.from({ length: 28 }, (_, i) => enEsc(e, Math.sin((-i / 28) * Math.PI * 2) * 1.03, Math.cos((-i / 28) * Math.PI * 2) * 1.03)) : puntasEsc(e, H, -0.02));
/** Por dónde se sale arriba: el tramo abierto y hacia dónde. */
const salidaEsc = (e, H) => { const { w, d } = medidaEsc(e, H); const [a, b] = ESCALERAS[e.t].abre(w, d).map(([x, z]) => enEsc(e, x, z)); return { a, b, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], hacia: giraP(...ESCALERAS[e.t].llega, e.r) }; };
/** El camino de una escalera: [x, z, cuánto subió]. */
const caminoEsc = (e, H) => ESCALERAS[e.t].sube(medidaEsc(e, H).d).map(([x, z, k]) => [...enEsc(e, x, z), k * H]);
/** Dónde se pone el pie antes de subir y dónde se queda al llegar. */
const pieEsc = (e, H) => { const c = ESCALERAS[e.t].sube(medidaEsc(e, H).d)[0]; return enEsc(e, c[0], medidaEsc(e, H).d / 2 + 0.5); };
const topeEsc = (e, H) => { const s = salidaEsc(e, H); const l = ESCALERAS[e.t].sube(medidaEsc(e, H).d).at(-1); const p = enEsc(e, l[0], l[1]); const k = (s.m[0] - p[0]) * s.hacia[0] + (s.m[1] - p[1]) * s.hacia[1] + 0.55; return [p[0] + s.hacia[0] * k, p[1] + s.hacia[1] * k]; };
