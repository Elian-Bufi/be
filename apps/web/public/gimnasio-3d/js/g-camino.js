/*
 * Por dónde se camina: cada piso tiene su red de cuadros libres, y las escaleras los unen. No dibuja nada.
 * Un lugar es [x, z, piso]; un camino, una lista de puntos [x, z, altura].
 */
const PASO_RED = 0.25;
/** Lo que no se puede pisar de un equipo. Del molinete y de la divisoria con paso, solo los costados. */
const solidosDe = (q, m) => { const a = PASO_DE[q.k]; if (!a) return [puntasDe(q, m)]; const M = EQ.get(q.k); const g = (q.r * Math.PI) / 180; const [c, s] = [Math.cos(g), Math.sin(g)]; const [i, f, d] = [a / 2, M.w / 2 + m, M.d / 2 + m]; return [-1, 1].map((l) => [[l * i, -d], [l * f, -d], [l * f, d], [l * i, d]].map(([x, z]) => [q.x + x * c + z * s, q.z - x * s + z * c])); };
/** Si ahí el piso da un salto que no se sube de un paso: el borde de una tarima, o el costado de sus escalones. */
const hayBorde = (p, x, z) => { const h = altoZona(p, x, z, true); for (let i = 0; i < 8; i++) if (Math.abs(altoZona(p, x + Math.cos((i * Math.PI) / 4) * 0.2, z + Math.sin((i * Math.PI) / 4) * 0.2, true) - h) > ZONA.peldano + 0.02) return true; return false; };
/** La red de cada piso: 0 libre, 1 ocupado (se puede pasar si no queda otra), 2 afuera, 3 el borde de una tarima (menos todavía). */
const redesDe = () => GYM.pisos.map((_, p) => {
  const P = contornoDe(p); const c = PLANTA.caja(P); const [nx, nz] = [Math.ceil((c.x1 - c.x0) / PASO_RED) + 1, Math.ceil((c.z1 - c.z0) / PASO_RED) + 1]; const o = new Uint8Array(nx * nz); const chato = new Set(['piso', 'plataforma', 'trineo', 'cuerdas']); const H = huecosDe(p); const altas = zonasEn(p).filter((q) => !q.dn && q.h > ZONA.peldano + 0.02).map((q) => PLANTA.caja([...puntasZona(q, 0.25), ...(accesoDe(q)?.G ?? [])]));
  const E = [...GYM.eq.filter((q) => pisoDe(q) === p && !chato.has(q.k)).flatMap((q) => solidosDe(q, 0.16)), ...GYM.escaleras.filter((e) => e.p === p).map((e) => ESCAL.puntas(e, 0.05)), ...columnasDe(p + 1).map((q) => cuadro(q, 0.3)), ...GYM.columnas.filter((q) => q.p === p).map((q) => puntasCol(q, 0.2))]; const B = E.map((F) => PLANTA.caja(F)); const MU = murosEn(p).flatMap((m) => solidosMuro(m, 0.14)); const DM = MU.map((F) => PLANTA.caja(F));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = [c.x0 + (i + 0.5) * PASO_RED, c.z0 + (j + 0.5) * PASO_RED]; const k = j * nx + i; if (!PLANTA.dentro(P, x, z) || H.some((h) => PLANTA.dentro(h, x, z))) { o[k] = 2; continue; } if (altas.some((b) => x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) && hayBorde(p, x, z)) { o[k] = 3; continue; } if (DM.some((b, e) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && PLANTA.dentro(MU[e], x, z))) { o[k] = 3; continue; } if (PLANTA.alBorde(P, x, z) < 0.22) o[k] = 1; else for (let e = 0; e < E.length; e++) { const b = B[e]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && PLANTA.dentro(E[e], x, z)) { o[k] = 1; break; } } }
  return { p, nx, nz, o, x0: c.x0, z0: c.z0 };
});
const celdaDe = (R, x, z) => [Math.max(0, Math.min(R.nx - 1, Math.floor((x - R.x0) / PASO_RED))), Math.max(0, Math.min(R.nz - 1, Math.floor((z - R.z0) / PASO_RED)))];
/** Si en ese punto de un piso no se puede estar parado. */
const chocaEn = (R, x, z) => { const [i, j] = celdaDe(R, x, z); return x < R.x0 || z < R.z0 || x > R.x0 + R.nx * PASO_RED || z > R.z0 + R.nz * PASO_RED || R.o[j * R.nx + i] > 0; };
/** El camino más corto adentro de un piso, esquivando lo que haya. */
const caminoEntre = (R, a, b) => {
  const { nx, nz, o, x0, z0 } = R; const [A, B] = [celdaDe(R, a[0], a[1]), celdaDe(R, b[0], b[1])]; const id = (i, j) => j * nx + i; const [ini, fin] = [id(...A), id(...B)]; const g = new Float32Array(nx * nz).fill(1e9); const de = new Int32Array(nx * nz).fill(-1); const hecho = new Uint8Array(nx * nz); g[ini] = 0; const cola = [[0, ini]]; const h = (k) => Math.hypot((k % nx) - B[0], Math.floor(k / nx) - B[1]);
  const mete = (q) => { let i = cola.length; cola.push(q); while (i) { const p = (i - 1) >> 1; if (cola[p][0] <= cola[i][0]) break; [cola[p], cola[i]] = [cola[i], cola[p]]; i = p; } }; const saca = () => { const r = cola[0]; const u = cola.pop(); if (cola.length) { cola[0] = u; let i = 0; for (;;) { const l = i * 2 + 1; let m = i; for (const c of [l, l + 1]) if (c < cola.length && cola[c][0] < cola[m][0]) m = c; if (m === i) break; [cola[m], cola[i]] = [cola[i], cola[m]]; i = m; } } return r; };
  while (cola.length) { const [, k] = saca(); if (hecho[k]) continue; hecho[k] = 1; if (k === fin) break; const [i, j] = [k % nx, Math.floor(k / nx)]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const [p, q] = [i + di, j + dj]; if (p < 0 || q < 0 || p >= nx || q >= nz) continue; const n = id(p, q); if (o[n] === 2 && n !== fin) continue; const c = Math.hypot(di, dj) * (o[n] === 3 ? 90 : o[n] ? 14 : 1); if (g[k] + c < g[n]) { g[n] = g[k] + c; de[n] = k; mete([g[n] + h(n), n]); } } }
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
/** Suaviza un camino con esquinas, para dibujarlo o para que alguien lo camine. */
const curvar = (P, paso = 0.12) => { if (P.length < 2) return P; const c = new THREE.CatmullRomCurve3(P.map(([x, z, y = 0]) => V(x, y, z)), false, 'centripetal'); const n = Math.max(2, Math.ceil(c.getLength() / paso)); return c.getSpacedPoints(n).map((p) => [p.x, p.z, p.y]); };
/** El mismo camino, subido a las tarimas que pisa: lo que se dibuja o por donde va alguien. */
const conTarimas = (P) => { if (!GYM.zonas.some(esTarima)) return P; return P.map(([x, z, y = 0]) => { const p = GYM.pisos.findIndex((_, i) => Math.abs(alturaDe(i) - y) < 0.03); return [x, z, p < 0 ? y : y + altoZona(p, x, z, true)]; }); };
/** Cuán lejos queda un equipo de alguien, contando la escalera: para elegir el más cercano sin hacer todo el camino. */
const lejosDe = (en, q) => Math.hypot(q.x - en[0], q.z - en[1]) + Math.abs(pisoDe(q) - (en[2] ?? 0)) * 14;
/** Dónde está parado alguien sobre una escalera: el punto más cercano de su camino y cuánto subió. `null` si no la pisa. */
const sobreEsc = (e, x, z, m = 0.1) => { if (!PLANTA.dentro(ESCAL.puntas(e, m), x, z)) return null; const C = ESCAL.camino(e); let r = null; for (let i = 1; i < C.length; i++) { const [d, t] = PLANTA.alTramo(x, z, C[i - 1], C[i]); if (!r || d < r.d) r = { d, y: C[i - 1][2] + (C[i][2] - C[i - 1][2]) * t }; } return r; };
