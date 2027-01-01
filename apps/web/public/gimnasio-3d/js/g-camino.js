/*
 * Por dónde se camina: cada piso tiene su red de cuadros libres, y las escaleras los unen. No dibuja nada.
 * Un lugar es [x, z, piso]; un camino, una lista de puntos [x, z, altura].
 */
const PASO_RED = 0.25;
/** Los que están en el piso y se pisan. */
const CHATOS = new Set(['piso', 'plataforma', 'trineo', 'cuerdas']);
/** Lo que no se puede pisar de un equipo. Del molinete y de la divisoria con paso, solo los costados. */
const solidosDe = (q, m) => { const a = PASO_DE[q.k]; if (!a) return [puntasDe(q, m)]; const M = EQ.get(q.k); const g = (q.r * Math.PI) / 180; const [c, s] = [Math.cos(g), Math.sin(g)]; const [i, f, d] = [a / 2, M.w / 2 + m, M.d / 2 + m]; return [-1, 1].map((l) => [[l * i, -d], [l * f, -d], [l * f, d], [l * i, d]].map(([x, z]) => [q.x + x * c + z * s, q.z - x * s + z * c])); };
/** Si ahí el piso da un salto que no se sube de un paso: el borde de una tarima, o el costado de sus escalones. */
const hayBorde = (p, x, z) => { const h = altoZona(p, x, z, true); for (let i = 0; i < 8; i++) if (Math.abs(altoZona(p, x + Math.cos((i * Math.PI) / 4) * 0.2, z + Math.sin((i * Math.PI) / 4) * 0.2, true) - h) > ZONA.peldano + 0.02) return true; return false; };
/** La red de cada piso: 0 libre, 1 ocupado (se puede pasar si no queda otra), 2 afuera, 3 el borde de una tarima (menos todavía), 4 una pared divisoria. */
const redesDe = () => GYM.pisos.map((_, p) => {
  const P = contornoDe(p); const c = PLANTA.caja(P); const [nx, nz] = [Math.ceil((c.x1 - c.x0) / PASO_RED) + 1, Math.ceil((c.z1 - c.z0) / PASO_RED) + 1]; const o = new Uint8Array(nx * nz); const H = huecosDe(p); const altas = zonasEn(p).filter((q) => !q.dn && q.h > ZONA.peldano + 0.02).map((q) => PLANTA.caja([...puntasZona(q, 0.25), ...(accesoDe(q)?.G ?? [])]));
  const E = [...GYM.eq.filter((q) => pisoDe(q) === p && !CHATOS.has(q.k)).flatMap((q) => solidosDe(q, 0.16)), ...GYM.escaleras.filter((e) => e.p === p).map((e) => ESCAL.puntas(e, 0.05)), ...columnasDe(p + 1).map((q) => cuadro(q, 0.3)), ...GYM.columnas.filter((q) => q.p === p).map((q) => puntasCol(q, 0.2))]; const B = E.map((F) => PLANTA.caja(F)); const MU = murosEn(p).flatMap((m) => solidosMuro(m, 0.14)); const DM = MU.map((F) => PLANTA.caja(F));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = [c.x0 + (i + 0.5) * PASO_RED, c.z0 + (j + 0.5) * PASO_RED]; const k = j * nx + i; if (!PLANTA.dentro(P, x, z) || H.some((h) => PLANTA.dentro(h, x, z))) { o[k] = 2; continue; } if (altas.some((b) => x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) && hayBorde(p, x, z)) { o[k] = 3; continue; } if (DM.some((b, e) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && PLANTA.dentro(MU[e], x, z))) { o[k] = 4; continue; } if (PLANTA.alBorde(P, x, z) < 0.22) o[k] = 1; else for (let e = 0; e < E.length; e++) { const b = B[e]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && PLANTA.dentro(E[e], x, z)) { o[k] = 1; break; } } }
  return { p, nx, nz, o, x0: c.x0, z0: c.z0 };
});
const celdaDe = (R, x, z) => [Math.max(0, Math.min(R.nx - 1, Math.floor((x - R.x0) / PASO_RED))), Math.max(0, Math.min(R.nz - 1, Math.floor((z - R.z0) / PASO_RED)))];
/** Si en ese punto de un piso no se puede estar parado. */
const chocaEn = (R, x, z) => { const [i, j] = celdaDe(R, x, z); return x < R.x0 || z < R.z0 || x > R.x0 + R.nx * PASO_RED || z > R.z0 + R.nz * PASO_RED || R.o[j * R.nx + i] > 0; };
/** El camino más corto adentro de un piso, esquivando lo que haya. */
const caminoEntre = (R, a, b) => {
  const { nx, nz, o, x0, z0 } = R; const [A, B] = [celdaDe(R, a[0], a[1]), celdaDe(R, b[0], b[1])]; const id = (i, j) => j * nx + i; const [ini, fin] = [id(...A), id(...B)]; const g = new Float32Array(nx * nz).fill(1e9); const de = new Int32Array(nx * nz).fill(-1); const hecho = new Uint8Array(nx * nz); g[ini] = 0; const cola = [[0, ini]]; const h = (k) => Math.hypot((k % nx) - B[0], Math.floor(k / nx) - B[1]);
  const mete = (q) => { let i = cola.length; cola.push(q); while (i) { const p = (i - 1) >> 1; if (cola[p][0] <= cola[i][0]) break; [cola[p], cola[i]] = [cola[i], cola[p]]; i = p; } }; const saca = () => { const r = cola[0]; const u = cola.pop(); if (cola.length) { cola[0] = u; let i = 0; for (;;) { const l = i * 2 + 1; let m = i; for (const c of [l, l + 1]) if (c < cola.length && cola[c][0] < cola[m][0]) m = c; if (m === i) break; [cola[m], cola[i]] = [cola[i], cola[m]]; i = m; } } return r; };
  while (cola.length) { const [, k] = saca(); if (hecho[k]) continue; hecho[k] = 1; if (k === fin) break; const [i, j] = [k % nx, Math.floor(k / nx)]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const [p, q] = [i + di, j + dj]; if (p < 0 || q < 0 || p >= nx || q >= nz) continue; const n = id(p, q); if (o[n] === 2 && n !== fin) continue; const c = Math.hypot(di, dj) * (o[n] > 2 ? 90 : o[n] ? 14 : 1); if (g[k] + c < g[n]) { g[n] = g[k] + c; de[n] = k; mete([g[n] + h(n), n]); } } }
  if (de[fin] < 0 && ini !== fin) return [[a[0], a[1]], [b[0], b[1]]]; const l = []; for (let k = fin; k >= 0; k = de[k]) l.push([x0 + ((k % nx) + 0.5) * PASO_RED, z0 + (Math.floor(k / nx) + 0.5) * PASO_RED]); l.reverse(); l[0] = [a[0], a[1]]; l[l.length - 1] = [b[0], b[1]]; if (l.length < 2) return [[a[0], a[1]], [b[0], b[1]]];
  // Se estira el hilo: solo quedan las esquinas que hacen falta.
  const ve = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); const n = Math.ceil(d / 0.12); for (let i = 1; i < n; i++) { const [x, y] = celdaDe(R, p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n); if (o[id(x, y)]) return false; } return true; }; const r = [l[0]]; let i = 0; while (i < l.length - 1) { let j = l.length - 1; while (j > i + 1 && !ve(l[i], l[j])) j--; r.push(l[j]); i = j; } return r;
};
const largoDe = (l) => l.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
/** El camino entre dos lugares, que pueden estar en pisos distintos: va a la escalera más cercana, sube y sigue. */
const caminoPisos = (RR, a, b) => {
  const P = []; let m = 0; const va = (l, y) => l.forEach((q) => { const n = [q[0], q[1], q[2] ?? y]; const u = P.at(-1); if (u) { const d = Math.hypot(n[0] - u[0], n[1] - u[1], n[2] - u[2]); if (d < 0.01) return; m += d; } P.push(n); }); let [en, p] = [a, a[2] ?? 0]; const pb = b[2] ?? 0; let guarda = 0;
  while (p !== pb && guarda++ < 6) { const sube = pb > p; const E = GYM.escaleras.filter((e) => e.p === (sube ? p : p - 1)); if (!E.length) return { P, m, corta: true }; const [e, l] = E.map((x) => [x, caminoEntre(RR[p], en, sube ? ESCAL.pie(x) : ESCAL.tope(x))]).sort((x, y) => largoDe(x[1]) - largoDe(y[1]))[0]; va(l, alturaDe(p)); const c = ESCAL.camino(e); va(sube ? c : [...c].reverse(), 0); p += sube ? 1 : -1; en = sube ? ESCAL.tope(e) : ESCAL.pie(e); va([en], alturaDe(p)); }
  va(caminoEntre(RR[p], en, b), alturaDe(p)); return { P, m };
};

/* ─── Hasta una máquina, por donde de verdad se pasa ───
 * Es la cuenta que ve quien escanea: la del plano (`caminos.js`, que `armar-web.cjs` saca de acá) y la de «Llevame», en 3D. Más exigente que
 * la de arriba: no atraviesa nada, prefiere el medio del pasillo, y si no se llega no inventa una línea. */
/** Lo que se puede ocupar al salir y al llegar, que es pegado a algo: la puerta, la escalera o la máquina. */
const ARRIMO = 0.8;
/** Los cuadros libres que están al lado de algo: se pasa, pero si hay lugar se va por el medio. */
const justosDe = (R) => (R.justo ??= (() => { const { nx, nz, o } = R; const r = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (o[j * nx + i]) continue; for (let b = -1; b <= 1 && !r[j * nx + i]; b++) for (let a = -1; a <= 1; a++) { const [x, y] = [i + a, j + b]; if (x < 0 || y < 0 || x >= nx || y >= nz || o[y * nx + x]) { r[j * nx + i] = 1; break; } } } return r; })());
/** Los puntos de un camino adentro de un piso que no pisa nada, o `null` si no se llega. */
const pasoLibre = (R, a, b) => {
  const { nx, nz, o, x0, z0, p } = R; const just = justosDe(R); const medio = (k) => [x0 + ((k % nx) + 0.5) * PASO_RED, z0 + (Math.floor(k / nx) + 0.5) * PASO_RED]; const de = (q) => { const [i, j] = celdaDe(R, q[0], q[1]); return j * nx + i; }; const [ini, fin] = [de(a), de(b)];
  const duros = GYM.eq.filter((q) => pisoDe(q) === p && !CHATOS.has(q.k) && [a, b].some((c) => Math.hypot(q.x - c[0], q.z - c[1]) < ARRIMO + 3)).flatMap((q) => solidosDe(q, 0.02)); const ya = new Map();
  /** Pegado a algo solo se está al salir o al llegar, y sin meterse adentro. */
  const pasa = (k) => { if (!o[k] || o[k] === 3) return true; if (o[k] !== 1) return false; let v = ya.get(k); if (v === undefined) { const [x, z] = medio(k); v = [a, b].some((c) => Math.hypot(x - c[0], z - c[1]) < ARRIMO) && !duros.some((F) => PLANTA.dentro(F, x, z)); ya.set(k, v); } return v; };
  const cuesta = (k) => (o[k] === 3 ? 90 : o[k] ? 6 : just[k] ? 2 : 1); const g = new Float32Array(nx * nz).fill(1e9); const vino = new Int32Array(nx * nz).fill(-1); const hecho = new Uint8Array(nx * nz); g[ini] = 0; const monton = MONTON(); monton.mete(0, ini); const [fi, fj] = [fin % nx, Math.floor(fin / nx)];
  for (let k; (k = monton.saca()) !== undefined; ) { if (hecho[k]) continue; hecho[k] = 1; if (k === fin) break; const [i, j] = [k % nx, Math.floor(k / nx)]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const [x, y] = [i + di, j + dj]; if ((!di && !dj) || x < 0 || y < 0 || x >= nx || y >= nz) continue; const n = y * nx + x; if (hecho[n] || (n !== fin && !pasa(n)) || (di && dj && !(pasa(j * nx + x) && pasa(y * nx + i)))) continue; const c = g[k] + Math.hypot(di, dj) * cuesta(n); if (c < g[n]) { g[n] = c; vino[n] = k; monton.mete(c + Math.hypot(x - fi, y - fj), n); } } }
  if (ini !== fin && vino[fin] < 0) return null; const K = []; for (let k = fin; k >= 0; k = vino[k]) K.push(k); K.reverse(); const l = K.map(medio); l[0] = [a[0], a[1]]; if (l.length < 2) l.push(l[0]); l[l.length - 1] = [b[0], b[1]];
  // Se estira el hilo, sin arrimarse a las cosas más de lo que ya iba.
  const junto = [0]; for (const k of K) junto.push(junto.at(-1) + (just[k] || o[k] ? 1 : 0)); const ve = (i, j) => { const [u, v] = [l[i], l[j]]; const d = Math.hypot(v[0] - u[0], v[1] - u[1]); const n = Math.ceil(d / 0.08); let era = -1; let c = 0; for (let t = 0; t <= n; t++) { const k = de([u[0] + ((v[0] - u[0]) * t) / n, u[1] + ((v[1] - u[1]) * t) / n]); if (k === era) continue; era = k; if (k !== fin && k !== ini && (!pasa(k) || o[k] === 3)) return false; if (just[k] || o[k]) c++; } return c <= junto[j + 1] - junto[i]; };
  const r = [l[0]]; for (let i = 0; i < l.length - 1; ) { let j = l.length - 1; while (j > i + 1 && !ve(i, j)) j--; r.push(l[j]); i = j; } return redondear(r, (x, z) => pasa(de([x, z])));
};
/** Una cola que siempre da primero lo que menos cuesta. */
const MONTON = () => { const c = []; return { mete(v, k) { let i = c.length; c.push([v, k]); while (i) { const p = (i - 1) >> 1; if (c[p][0] <= c[i][0]) break; [c[p], c[i]] = [c[i], c[p]]; i = p; } }, saca() { const r = c[0]; if (!r) return undefined; const u = c.pop(); if (c.length) { c[0] = u; for (let i = 0; ; ) { const l = i * 2 + 1; let m = i; for (const q of [l, l + 1]) if (q < c.length && c[q][0] < c[m][0]) m = q; if (m === i) break; [c[m], c[i]] = [c[i], c[m]]; i = m; } } return r[1]; } }; };
/** Las esquinas, en curva: cuanto más lugar hay, más abierta. Si la curva pisara algo, se cierra. */
const redondear = (P, libre = () => true) => {
  const r = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const [a, q, b] = [P[i - 1], P[i], P[i + 1]]; const [u, v] = [Math.hypot(a[0] - q[0], a[1] - q[1]), Math.hypot(b[0] - q[0], b[1] - q[1])]; if (u < 0.02 || v < 0.02) continue; let t = Math.min(1.1, u / 2, v / 2); let C = [];
    for (; t > 0.08; t *= 0.6) { const [s, e] = [[q[0] + ((a[0] - q[0]) * t) / u, q[1] + ((a[1] - q[1]) * t) / u], [q[0] + ((b[0] - q[0]) * t) / v, q[1] + ((b[1] - q[1]) * t) / v]]; C = Array.from({ length: 9 }, (_, k) => { const f = k / 8; const g = 1 - f; return [g * g * s[0] + 2 * g * f * q[0] + f * f * e[0], g * g * s[1] + 2 * g * f * q[1] + f * f * e[1]]; }); if (C.every(([x, z]) => libre(x, z))) break; C = []; }
    r.push(...(C.length ? C : [q])); } r.push(P.at(-1)); return r.filter((q, i) => !i || i === r.length - 1 || Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) > 0.01).map(([x, z]) => [+x.toFixed(3), +z.toFixed(3)]);
};
/**
 * Desde la puerta hasta el frente de un equipo. `T`: cada tramo, en orden; los de un piso son `{ p, P: [[x, z], …] }` y los de una escalera,
 * `{ e: su número, p: de qué piso sale, sube, P: [[x, z, altura], …] }`. `m`: los metros que se caminan. `null`: caminando no se llega.
 */
const caminoHasta = (q, RR = redesDe()) => {
  if (!q) return null; const fin = frenteDe(q); const pb = pisoDe(q); const largo = (P) => P.reduce((s, x, i) => (i ? s + Math.hypot(x[0] - P[i - 1][0], x[1] - P[i - 1][1], (x[2] ?? 0) - (P[i - 1][2] ?? 0)) : 0), 0);
  if (GYM.eq.some((o) => o !== q && pisoDe(o) === pb && !CHATOS.has(o.k) && solidosDe(o, -0.05).some((F) => PLANTA.dentro(F, ...fin)))) return null;
  const sigue = (en, p) => { if (p === pb) { const P = pasoLibre(RR[p], en, fin); return P && { T: [{ p, P }], m: largo(P) }; } let m = null; for (const e of GYM.escaleras.filter((x) => x.p === p)) { const P = pasoLibre(RR[p], en, ESCAL.pie(e)); if (!P) continue; const l = largo(P); if (m && l >= m.m) continue; const r = sigue(ESCAL.tope(e), p + 1); if (!r) continue; const y = alturaDe(p); const E = [[...ESCAL.pie(e), y], ...ESCAL.camino(e), [...ESCAL.tope(e), alturaDe(p + 1)]].map((c) => c.map((v) => +v.toFixed(3))); const t = l + largo(E) + r.m; if (!m || t < m.m) m = { T: [{ p, P }, { e: e.id, p, sube: true, P: E }, ...r.T], m: t }; } return m; };
  const r = sigue(entrada(0.5), 0); if (!r) return null; const puerta = entrada(0).map((v) => +v.toFixed(3)); r.T[0].P.unshift(puerta); return { T: r.T, m: +(r.m + 0.5).toFixed(2) };
};
/** Suaviza un camino con esquinas, para dibujarlo o para que alguien lo camine. */
const curvar = (P, paso = 0.12) => { if (P.length < 2) return P; const c = new THREE.CatmullRomCurve3(P.map(([x, z, y = 0]) => V(x, y, z)), false, 'centripetal'); const n = Math.max(2, Math.ceil(c.getLength() / paso)); return c.getSpacedPoints(n).map((p) => [p.x, p.z, p.y]); };
/** El mismo camino, subido a las tarimas que pisa: lo que se dibuja o por donde va alguien. */
const conTarimas = (P) => { if (!GYM.zonas.some(esTarima)) return P; return P.map(([x, z, y = 0]) => { const p = GYM.pisos.findIndex((_, i) => Math.abs(alturaDe(i) - y) < 0.03); return [x, z, p < 0 ? y : y + altoZona(p, x, z, true)]; }); };
/** Cuán lejos queda un equipo de alguien, contando la escalera: para elegir el más cercano sin hacer todo el camino. */
const lejosDe = (en, q) => Math.hypot(q.x - en[0], q.z - en[1]) + Math.abs(pisoDe(q) - (en[2] ?? 0)) * 14;
/** Dónde está parado alguien sobre una escalera: el punto más cercano de su camino y cuánto subió. `null` si no la pisa. */
const sobreEsc = (e, x, z, m = 0.1) => { if (!PLANTA.dentro(ESCAL.puntas(e, m), x, z)) return null; const C = ESCAL.camino(e); let r = null; for (let i = 1; i < C.length; i++) { const [d, t] = PLANTA.alTramo(x, z, C[i - 1], C[i]); if (!r || d < r.d) r = { d, y: C[i - 1][2] + (C[i][2] - C[i - 1][2]) * t }; } return r; };
