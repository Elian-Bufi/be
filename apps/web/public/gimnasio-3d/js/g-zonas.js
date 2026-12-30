/*
 * Las zonas: un pedazo de piso de otro material, o una tarima más alta con sus escalones o su rampa.
 * { id, p: en qué piso, x, z: el centro, w, d, h: cuánto sube (0: al ras), m: el material, acc: 'escalon' o 'rampa', l: de qué lado se sube }.
 * Un desnivel (`dn`) es una parte del salón más alta, de pared a pared: `f` es su fondo desde la pared y `n` cuántos escalones tiene, a todo lo largo.
 * Su `x, z, w, d` salen siempre de la planta (`desnivelEn`). Con `Q` tiene la forma de ese contorno, y se sube por cada borde que no da a una pared. Sin `m`, es del mismo piso que el salón.
 * Lados: 0 hacia la entrada (+Z), 1 a la derecha (+X), 2 hacia el fondo, 3 a la izquierda.
 */
const ZONA = { min: 1, max: 20, alto: 0.6, peldano: 0.18, huella: 0.3, rampa: 12, pie: 0.5 };
const LADOS_Z = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DESNIVEL = { min: 1.5, abajo: 1.5, bajo: 0.1, alto: 0.18, max: 8, cabeza: 2.2 };
const esTarima = (z) => z.h > 0.02;
const loQueOcupan = (z) => (z.n - 1) * ZONA.huella;
/** Un desnivel, con sus medidas al día con la planta. `null` si el salón es tan chico que no entra. */
const desnivelEn = (z) => {
  if (z.Q) { const q = PLANTA.caja(z.Q); return { ...z, x: +((q.x0 + q.x1) / 2).toFixed(3), z: +((q.z0 + q.z1) / 2).toFixed(3), w: +(q.x1 - q.x0).toFixed(3), d: +(q.z1 - q.z0).toFixed(3) }; }
  const c = PLANTA.caja(GYM.P); const u = LADOS_Z[z.l]; const k = u[0] ? 0 : 1; const [a, b] = k ? [c.z0, c.z1] : [c.x0, c.x1]; const tope = b - a - DESNIVEL.abajo - loQueOcupan(z); if (tope < DESNIVEL.min) return null; const f = +Math.min(tope, Math.max(DESNIVEL.min, z.f)).toFixed(3); const medio = +(u[k] > 0 ? a + f / 2 : b - f / 2).toFixed(3); const r = { ...z, f };
  return k ? { ...r, x: +((c.x0 + c.x1) / 2).toFixed(3), z: medio, w: +(c.x1 - c.x0).toFixed(3), d: f } : { ...r, x: medio, z: +((c.z0 + c.z1) / 2).toFixed(3), w: f, d: +(c.z1 - c.z0).toFixed(3) };
};
const DE_Q = new Map(); const guardaQ = (k, f) => { if (!DE_Q.has(k)) { if (DE_Q.size > 400) DE_Q.clear(); DE_Q.set(k, f()); } return DE_Q.get(k); };
/** Un contorno cualquiera partido en triángulos, para saber qué pisa; y su punto más holgado. */
const pedazosDe = (Q) => guardaQ('t' + JSON.stringify(Q), () => THREE.ShapeUtils.triangulateShape(Q.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => t.map((i) => Q[i])));
const medioDe = (Q) => guardaQ('m' + JSON.stringify(Q), () => PLANTA.centro(Q, [], 0.25));
/**
 * Los bordes de un desnivel libre por donde se sube: los que no están apoyados en una pared. `e(d)` es ese borde corrido `d` metros hacia afuera, ya
 * cortado con los de al lado: contra una pared termina en la pared, y en una esquina se encuentra con el siguiente.
 */
const bordesDe = (z) => guardaQ('b' + JSON.stringify([z.Q, GYM.P]), () => {
  const W = PLANTA.paredes(z.Q); const M = PLANTA.paredes(GYM.P); const libres = W.map((w) => PLANTA.quedan(w.L, M.flatMap((m) => { if (Math.abs(w.u[0] * m.n[0] + w.u[1] * m.n[1]) > 0.02 || Math.abs((w.a[0] - m.a[0]) * m.n[0] + (w.a[1] - m.a[1]) * m.n[1]) > 0.06) return []; const t = [m.a, m.b].map((q) => (q[0] - w.a[0]) * w.u[0] + (q[1] - w.a[1]) * w.u[1]).sort((a, b) => a - b); return t[1] > 0.02 && t[0] < w.L - 0.02 ? [[t[0] - 0.02, t[1] + 0.02]] : []; }), 0.12));
  const cruce = (p, u, q, v) => { const k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 0.03) return null; const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / k; return [p[0] + u[0] * t, p[1] + u[1] * t]; }; const n = W.length;
  return W.flatMap((w, i) => libres[i].map(([t0, t1]) => { const en = (t, d) => [w.a[0] + w.u[0] * t - w.n[0] * d, w.a[1] + w.u[1] * t - w.n[1] * d]; const punta = (fin, d) => { const t = fin ? t1 : t0; if (fin ? t < w.L - 0.01 : t > 0.01) return en(t, d); const o = W[(i + (fin ? 1 : n - 1)) % n]; const l = libres[o.i]; const sube = fin ? l[0]?.[0] < 0.01 : l.at(-1)?.[1] > o.L - 0.01; const k = sube ? d : 0; return cruce(en(0, d), w.u, [o.a[0] - o.n[0] * k, o.a[1] - o.n[1] * k], o.u) ?? en(t, d); }; return { u: w.u, n: [-w.n[0], -w.n[1]], e: (d) => [punta(false, d), punta(true, d)] }; }));
});
/** El pedazo de escalera entre dos distancias al borde, uno por cada borde. */
const franjas = (z, d0, d1) => bordesDe(z).map((b) => { const [[p, q], [r, s]] = [b.e(d0), b.e(d1)]; return [p, q, s, r]; });
/** Lo que una zona ocupa, en figuras convexas; y lo que hay que dejar libre para subir. */
const cuerpoDe = (z, m = 0) => (z.Q ? pedazosDe(z.Q) : [puntasZona(z, m)]); const seTocan = (A, B) => A.some((a) => B.some((b) => PLANTA.sePisan(a, b)));
const subidasDe = (z) => { const a = accesoDe(z); return !a ? [] : z.Q ? franjas(z, 0, a.largo) : [a.G]; };
/** Su forma de verdad, recortada con la planta: la parte alta y cada escalón, del más alto al más bajo, con los tramos de su frente. */
const formaDesnivel = (z) => {
  if (z.Q) { const f = (d) => bordesDe(z).map((b) => [...b.e(d), b.n]); return { alta: z.Q, frente: f(0), pasos: Array.from({ length: z.n - 1 }, (_, i) => ({ h: (z.h * (z.n - 1 - i)) / z.n, L: franjas(z, i * ZONA.huella, (i + 1) * ZONA.huella), frente: f((i + 1) * ZONA.huella) })) }; }
  const u = LADOS_Z[z.l]; const eje = u[0] ? 0 : 1; const s = u[eje]; const e = z[eje ? 'z' : 'x'] + (s * z.f) / 2; const frente = (v) => PLANTA.cortes(GYM.P, v - s * 0.004, eje).map(([a, b]) => (eje ? [[a, v], [b, v]] : [[v, a], [v, b]]));
  return { alta: PLANTA.recortar(GYM.P, eje, e, s > 0), frente: frente(e), n: [u[0], u[1]], pasos: Array.from({ length: z.n - 1 }, (_, i) => { const [v0, v1] = [e + s * i * ZONA.huella, e + s * (i + 1) * ZONA.huella]; return { h: (z.h * (z.n - 1 - i)) / z.n, P: PLANTA.recortar(PLANTA.recortar(GYM.P, eje, v1, s > 0), eje, v0, s < 0), frente: frente(v1) }; }) };
};
/** El lugar para un desnivel: del mismo lado si se puede, con el fondo pedido o el más parecido, y donde haya que correr menos equipos. */
const lugarDesnivel = (z) => {
  if (z.Q) { if (!peroZona(z)) return z; const R = PLANTA.comun(z.Q, GYM.P); const n = R && desnivelEn({ ...z, Q: R }); return n && !peroZona(n) ? n : null; }
  let me = null; [z.l, 0, 1, 3, 2].filter((l, i, L) => L.indexOf(l) === i).forEach((l, i) => { for (let k = 0; k < 9; k++) { const n = desnivelEn({ ...z, l, f: z.f - k * 0.25 }); if (!n || peroZona(n)) continue; const c = pisaZona(n).length * 3 + (z.f - n.f) * 0.8 + i * 5; if (!me || c < me.c) me = { n, c }; } }); return me?.n ?? null;
};
const nuevoDesnivel = () => { const c = PLANTA.caja(GYM.P); return lugarDesnivel({ id: idZona(), p: 0, dn: 1, l: 0, n: 2, h: 0.32, f: Math.max(2.5, Math.round((c.z1 - c.z0) * 0.38 * 4) / 4), acc: 'escalon', x: 0, z: 0, w: 1, d: 1 }); };
/** Las formas para empezar, a la medida del salón y en la esquina donde haya que correr menos equipos. */
const FORMAS_DN = { recta: 'Recta', esquina: 'Esquina', curva: 'Curva', ele: 'En L' };
const conForma = (z, k) => {
  if (k === 'recta') { const { Q: _, ...r } = z; return lugarDesnivel({ ...r, f: Math.max(DESNIVEL.min, r.f ?? 2.5) }); } // eslint-disable-line no-unused-vars
  const c = PLANTA.caja(GYM.P); const [W, D] = [c.x1 - c.x0, c.z1 - c.z0]; const v4 = (v) => Math.round(v * 4) / 4; let me = null;
  for (const f of [0.48, 0.4, 0.32, 0.25]) for (const [sx, sz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const en = (x, y) => [+(sx ? c.x1 - x : c.x0 + x).toFixed(3), +(sz ? c.z1 - y : c.z0 + y).toFixed(3)]; const [a, b] = [Math.max(2, v4(W * f)), Math.max(1.75, v4(D * f))]; const R = Math.max(2.25, v4(Math.min(W, D) * f * 1.25));
    let Q = k === 'esquina' ? [en(0, 0), en(a, 0), en(a, b), en(0, b)] : k === 'curva' ? [en(0, 0), ...Array.from({ length: 8 }, (_, i) => en(Math.cos((i / 7) * (PI / 2)) * R, Math.sin((i / 7) * (PI / 2)) * R))] : [en(0, 0), en(W, 0), en(W, b * 0.72), en(a * 0.72, b * 0.72), en(a * 0.72, D), en(0, D)]; Q = PLANTA.derecho(Q); if (!PLANTA.entra(Q, GYM.P, 0.03)) { Q = PLANTA.comun(Q, GYM.P); if (!Q) continue; } const n = desnivelEn({ ...z, Q }); if (peroZona(n)) continue; const x = pisaZona(n).length - f * 6; if (!me || x < me.x) me = { x, n };
  } return me?.n ?? null;
};
const idZona = () => Math.max(0, ...GYM.zonas.map((z) => z.id)) + 1;
const zonasEn = (p) => GYM.zonas.filter((z) => z.p === p);
const puntasZona = (z, m = 0) => { const [a, b] = [z.w / 2 + m, z.d / 2 + m]; return [[z.x - a, z.z - b], [z.x + a, z.z - b], [z.x + a, z.z + b], [z.x - a, z.z + b]]; };
const enZona = (z, x, zz, m = 0) => (z.Q ? PLANTA.dentro(z.Q, x, zz) || (m > 0 && PLANTA.alBorde(z.Q, x, zz) < m) : Math.abs(x - z.x) <= z.w / 2 + m && Math.abs(zz - z.z) <= z.d / 2 + m);
/** Los escalones o la rampa: cuántos, cuánto ocupan y sus puntas. `null`: es tan baja que se sube de un paso. */
const accesoDe = (z) => {
  if (!esTarima(z)) return null; const rampa = z.acc === 'rampa'; const n = z.dn ? z.n - 1 : rampa ? 0 : Math.ceil(z.h / ZONA.peldano - 0.01) - 1; if (!rampa && !n) return null; const largo = +(rampa ? z.h * ZONA.rampa : n * ZONA.huella).toFixed(2); if (z.Q) return { n, largo };
  const u = LADOS_Z[z.l ?? 0]; const lado = u[0] ? z.d : z.w; const an = z.dn ? lado : Math.min(lado, rampa ? 1.3 : 1.8); const borde = u[0] ? z.w / 2 : z.d / 2; const t = [u[1], u[0]]; const f = (s, k) => [z.x + u[0] * (borde + k) + t[0] * s, z.z + u[1] * (borde + k) + t[1] * s]; const Q = PLANTA.caja([f(-an / 2, 0), f(an / 2, largo)]);
  const R = PLANTA.caja([f(-an / 2, 0), f(an / 2, largo + (z.dn ? 0 : ZONA.pie))]); const caja4 = (q) => [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]];
  return { rampa, n, largo, an, u, borde, P: caja4(Q), G: caja4(R) }; // `G` es lo que se deja libre: la subida y dónde pisar antes de subir
};
/** Cuánto más alto que su piso es un punto. Con `pasos`, cuenta también los escalones y la rampa. */
const altoZona = (p, x, z, pasos = false) => {
  let h = 0; for (const q of GYM.zonas ?? []) {
    if (q.p !== p || !esTarima(q)) continue; if (enZona(q, x, z)) { h = Math.max(h, q.h); continue; } if (!pasos) continue; const a = accesoDe(q); if (!a) continue; if (q.Q) { for (let i = 0; i < a.n; i++) if (franjas(q, i * ZONA.huella, (i + 1) * ZONA.huella).some((F) => PLANTA.dentro(F, x, z))) { h = Math.max(h, (q.h * (a.n - i)) / (a.n + 1)); break; } continue; }
    const k = (x - q.x) * a.u[0] + (z - q.z) * a.u[1] - a.borde; const s = Math.abs((x - q.x) * a.u[1] + (z - q.z) * a.u[0]); if (k < 0 || k > a.largo || s > a.an / 2) continue; h = Math.max(h, a.rampa ? q.h * (1 - k / a.largo) : (q.h * (a.n - Math.floor(k / ZONA.huella))) / (a.n + 1));
  } return h;
};
/** A qué altura está parado un equipo: la de su piso más la de su tarima. */
const altoEq = (q) => altoZona(pisoDe(q), q.x, q.z);
/** Un equipo va entero arriba de una tarima o entero afuera. */
const aMedias = (q) => { const F = puntasDe(q); return zonasEn(pisoDe(q)).some((z) => esTarima(z) && !F.every(([x, y]) => enZona(z, x, y, 0.012)) && seTocan([F], cuerpoDe(z))); };
/** Arriba de la parte alta tiene que quedar lugar para la cabeza. */
const peroCabeza = (z) => { if (!z.dn || GYM.alto - z.h >= DESNIVEL.cabeza - 0.001) return null; const a = GYM.pisos[1]; return a && !seTocan(cuerpoDe(z, -0.01), pedazosDe(a.P)) ? null : `Arriba quedarían menos de 2,20 m hasta el ${a ? 'piso de arriba' : 'techo'}.`; };
/** Por qué un desnivel de forma libre no puede ir ahí. */
const peroLibre = (z) => {
  if (!PLANTA.vale(z.Q, 1.5)) return 'Así los bordes se cruzan o queda una punta muy angosta.'; if (!PLANTA.entra(z.Q, GYM.P, 0.03)) return 'Se sale de la planta.'; const C = pedazosDe(z.Q); const largo = loQueOcupan(z);
  const E = GYM.escaleras.filter((e) => !e.p).flatMap((e) => [ESCAL.puntas(e), cuadro(ESCAL.pie(e), 0.42)]); if (seTocan(C, E)) return 'Taparía el paso de la escalera.'; if (seTocan(C, [delantePuerta()])) return 'Taparía la entrada.'; const O = zonasEn(0).filter((o) => o.id !== z.id && esTarima(o)); for (const o of O) { if (seTocan(C, cuerpoDe(o, -0.01))) return o.dn ? 'Ahí el piso ya está más alto.' : 'Ahí ya hay una tarima.'; if (seTocan(C, subidasDe(o))) return o.dn ? 'Ahí están los escalones del otro desnivel.' : 'Taparía la subida de la tarima.'; }
  if (!bordesDe(z).length) return 'Tiene que quedar una parte del piso más baja.'; if (!largo) return null; for (const b of bordesDe(z)) { const [p, q] = b.e(largo); const [r, s] = b.e(0); if ((q[0] - p[0]) * b.u[0] + (q[1] - p[1]) * b.u[1] < 0.1 || Math.max(Math.hypot(p[0] - r[0], p[1] - r[1]), Math.hypot(q[0] - s[0], q[1] - s[1])) > largo * 3) return 'En esa punta no entran los escalones.'; if (!cabeTramo(GYM.P, p, q)) return 'Ahí no entran los escalones.'; }
  return seTocan(franjas(z, 0, largo), [...E, delantePuerta(), ...O.flatMap((o) => cuerpoDe(o)), ...O.flatMap(subidasDe)]) ? 'Ahí no entran los escalones.' : null;
};
/** Por qué una zona no puede ir ahí. `null`: puede. */
const peroZona = (z) => {
  const cab = peroCabeza(z); if (cab) return cab; if (z.Q && !z.p) return peroLibre(z);
  if (z.dn && z.p) return 'El desnivel va en la planta baja.'; const F = puntasZona(z, -0.01); if (!z.dn && !PLANTA.entra(F, contornoDe(z.p))) return z.p ? 'Se sale del entrepiso.' : 'Se sale de la planta.'; if (huecosDe(z.p).some((h) => PLANTA.sePisan(F, h))) return 'Ahí está el hueco de la escalera.'; if (!esTarima(z)) return null;
  const E = [...GYM.escaleras.filter((e) => e.p === z.p).flatMap((e) => [ESCAL.puntas(e), cuadro(ESCAL.pie(e), 0.42)]), ...GYM.escaleras.filter((e) => e.p === z.p - 1).map((e) => cuadro(ESCAL.tope(e), 0.42))]; const pisa = (Z) => PLANTA.sePisan(F, Z);
  if (E.some(pisa)) return 'Taparía el paso de la escalera.'; if (!z.p && pisa(delantePuerta())) return 'Taparía la entrada.'; const O = zonasEn(z.p).filter((o) => o.id !== z.id && esTarima(o)); const o1 = O.find((o) => cuerpoDe(o, -0.01).some(pisa)); if (o1) return o1.dn ? 'Ahí el piso ya está más alto.' : 'Ahí ya hay una tarima.'; const o2 = O.find((o) => subidasDe(o).some(pisa)); if (o2) return o2.dn ? 'Ahí están los escalones del desnivel.' : 'Taparía la subida de la otra tarima.';
  const a = accesoDe(z); if (!a) return null; const que = a.rampa ? 'La rampa no entra' : 'Los escalones no entran'; const A = PLANTA.caja(a.G); const G = [[A.x0 + 0.01, A.z0 + 0.01], [A.x1 - 0.01, A.z0 + 0.01], [A.x1 - 0.01, A.z1 - 0.01], [A.x0 + 0.01, A.z1 - 0.01]];
  if (z.dn) return [...E, ...O.flatMap((o) => [...cuerpoDe(o), ...(o.Q ? subidasDe(o) : [accesoDe(o)?.P])]).filter(Boolean), ...(z.dn ? [] : murosEn(z.p).flatMap((m) => solidosMuro(m))), delantePuerta()].some((Q) => PLANTA.sePisan(G, Q)) ? 'Ahí no entran los escalones.' : null;
  return !PLANTA.entra(G, contornoDe(z.p)) || [...huecosDe(z.p), ...E, ...O.flatMap((o) => [...cuerpoDe(o), ...(o.Q ? subidasDe(o) : [accesoDe(o)?.P])]).filter(Boolean), ...(z.dn ? [] : murosEn(z.p).flatMap((m) => solidosMuro(m))), ...(z.p ? [] : [delantePuerta()]), ...columnasDe(z.p + 1).map((c) => cuadro(c, 0.17)), ...GYM.columnas.filter((c) => c.p === z.p).map((c) => puntasCol(c))].some((Z) => PLANTA.sePisan(G, Z)) ? `${que} de ese lado.` : null;
};
/** La misma zona, con la subida del primer lado que sirva; si no sirve ninguno, como estaba. */
const conLado = (z) => { if (z.dn || !peroZona(z)) return z; for (let k = 1; k < 4; k++) { const n = { ...z, l: ((z.l ?? 0) + k) % 4 }; if (!peroZona(n)) return n; } return z; };
/** Los equipos que quedarían a medias arriba de la tarima, o tapando la subida. */
const pisaZona = (z) => { if (!esTarima(z)) return []; const [F, G] = [cuerpoDe(z), subidasDe(z)]; return GYM.eq.filter((q) => { if (pisoDe(q) !== z.p) return false; const Q = puntasDe(q); return (seTocan([Q], F) && !Q.every(([x, y]) => enZona(z, x, y, 0.012))) || seTocan([Q], G); }); };
/** Se pega sola a una pared derecha cuando queda cerca. */
const imanZona = (z, cerca = 0.3) => { if (z.dn) return z; const n = { ...z }; const falta = { x: 1e9, z: 1e9 }; for (const w of PLANTA.paredes(contornoDe(z.p))) for (const [k, e, m] of [['x', 0, z.w / 2], ['z', 1, z.d / 2]]) { if (Math.abs(w.n[e]) < 0.999) continue; const d = w.a[e] + w.n[e] * m - z[k]; if (Math.abs(d) < cerca && Math.abs(d) < Math.abs(falta[k])) falta[k] = d; } for (const k of ['x', 'z']) if (falta[k] < 1e8) n[k] += falta[k]; n.x = +n.x.toFixed(3); n.z = +n.z.toFixed(3); return n; };
/** El lugar más cercano donde entra: primero donde no molesta a ningún equipo; si no hay, donde haya que correr menos. */
const lugarZona = (z) => {
  if (z.dn) return lugarDesnivel(z);
  const b = PLANTA.caja(contornoDe(z.p)); const l = []; for (let i = Math.ceil(b.x0 * 2); i <= b.x1 * 2; i++) for (let j = Math.ceil(b.z0 * 2); j <= b.z1 * 2; j++) l.push([Math.hypot(i / 2 - z.x, j / 2 - z.z), i / 2, j / 2]); l.sort((p, q) => p[0] - q[0]); let me = null;
  for (const [d, x, y] of l) { const n = conLado(imanZona({ ...z, x, z: y }, 0.26)); if (peroZona(n)) continue; if (!esTarima(n)) return n; const c = pisaZona(n).length * 3 + d * 0.4; if (!me || c < me.c) me = { n, c }; if (d * 0.4 > me.c) break; } return me?.n ?? null;
};
const nuevaZona = (p, tarima) => { const P = contornoDe(p); const c = PLANTA.centro(P); const b = PLANTA.caja(P); const chica = Math.min(b.x1 - b.x0, b.z1 - b.z0); const w = Math.min(tarima ? 4 : 5, Math.max(ZONA.min, Math.floor(chica * 0.7 * 2) / 2)); return lugarZona({ id: idZona(), p, x: c.x, z: c.z, w, d: Math.min(tarima ? 3 : 2.5, w), h: tarima ? 0.3 : 0, m: tarima ? 'roble' : 'pasto', acc: 'escalon', l: 0 }); };
