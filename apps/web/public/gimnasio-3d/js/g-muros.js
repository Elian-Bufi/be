/*
 * Los muros de adentro: de durlock o de vidrio, del grosor y el alto que se quiera, con pasos y ventanas. No dibuja nada.
 *
 * { id, p: en qué piso, a, b: sus puntas [x, z], g: su grosor, h: su alto (sin él, llega hasta arriba), m: 'durlock' o 'vidrio', col: su color,
 *   pa, pb: esa punta está apoyada en una pared, y la sigue si la pared se corre, v: sus aberturas }.
 * Una abertura es { id, q: 'paso' o 'ventana', k: su centro, en metros desde `a`, w: su ancho, h: su alto, y: desde qué altura }.
 * Un durlock común mide 9,5 o 10 cm (estructura de 70 y una placa por cara); con doble placa, 12 o 13 (hojas técnicas de Durlock).
 */
const MURO = { min: 0.4, fino: 0.05, grueso: 0.4, medio: 1.1, bajo: 0.4 }; const GROSORES = [0.1, 0.12, 0.15, 0.2]; const TIPOS_MURO = { durlock: 'Durlock', vidrio: 'Vidrio' };
const ABERTURAS = { paso: { n: 'Paso', w: 0.9, h: 2.05, y: 0 }, ventana: { n: 'Ventana', w: 1.2, h: 1, y: 1 } };
const murosEn = (p) => GYM.muros.filter((m) => m.p === p); const idMuro = () => Math.max(0, ...GYM.muros.map((m) => m.id)) + 1;
const ejeMuro = (m) => { const [dx, dz] = [m.b[0] - m.a[0], m.b[1] - m.a[1]]; const L = Math.hypot(dx, dz) || 1e-6; return { L, u: [dx / L, dz / L], n: [-dz / L, dx / L] }; };
const enMuro = (m, k, d = 0) => { const { u, n } = ejeMuro(m); return [m.a[0] + u[0] * k + n[0] * d, m.a[1] + u[1] * k + n[1] * d]; };
/** Un pedazo del muro visto de arriba, entre dos puntos de su largo. */
const pedazoMuro = (m, k0, k1, aire = 0) => { const d = m.g / 2 + aire; return [enMuro(m, k0, -d), enMuro(m, k1, -d), enMuro(m, k1, d), enMuro(m, k0, d)]; };
/** Lo que no se puede atravesar: el muro sin sus pasos. */
const solidosMuro = (m, aire = 0) => { const { L } = ejeMuro(m); return PLANTA.quedan(L, (m.v ?? []).filter((o) => o.q === 'paso').map((o) => [o.k - o.w / 2, o.k + o.w / 2])).map(([a, b]) => pedazoMuro(m, a - (a < 0.01 ? aire : 0), b + (b > L - 0.01 ? aire : 0), aire)); };
/** Lo que hay que dejar libre de los dos lados de cada paso. */
const pasosMuro = (m) => (m.v ?? []).filter((o) => o.q === 'paso').map((o) => pedazoMuro(m, o.k - o.w / 2, o.k + o.w / 2, 0.6));
const ocupaMuros = (p) => murosEn(p).flatMap((m) => [...solidosMuro(m), ...pasosMuro(m)]);
/** El techo que tiene arriba un punto de un piso. */
const techoEn = (p, x, z) => { const n = GYM.pisos.findIndex((q, i) => i > p && PLANTA.dentro(q.P, x, z)); return n < 0 ? altoTotal() : alturaDe(n) - LOSA; };
/** El muro por tramos, según lo que tenga arriba: [desde, hasta, a qué altura termina]. */
const tramosMuro = (m) => {
  const { L } = ejeMuro(m); const K = [0, L]; const [c0, c1] = [m.a, m.b];
  for (const q of GYM.pisos.slice(m.p + 1)) for (const w of PLANTA.paredes(q.P)) { const f = (p) => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]; const [x, y] = [f(c0), f(c1)]; if (x * y < -1e-9) K.push((L * x) / (x - y)); }
  K.sort((a, b) => a - b); const base = alturaDe(m.p) + (m.h ? altoZona(m.p, ...enMuro(m, L / 2)) + m.h : 1e9); const r = []; for (let i = 0; i + 1 < K.length; i++) { if (K[i + 1] - K[i] < 1e-4) continue; const y = Math.min(base, techoEn(m.p, ...enMuro(m, (K[i] + K[i + 1]) / 2))); if (r.length && Math.abs(r.at(-1)[2] - y) < 1e-6) r.at(-1)[1] = K[i + 1]; else r.push([K[i], K[i + 1], y]); } return r;
};
/** Si un tramo queda adentro de un contorno. */
const cabeTramo = (P, a, b) => { for (let i = 0; i <= 24; i++) { const [x, z] = [a[0] + ((b[0] - a[0]) * i) / 24, a[1] + ((b[1] - a[1]) * i) / 24]; if (!PLANTA.dentro(P, x, z) && PLANTA.alBorde(P, x, z) > 0.03) return false; } return !PLANTA.paredes(P).some((w) => PLANTA.cruzan(a, b, w.a, w.b) && ![a, b].some((q) => PLANTA.alTramo(...q, w.a, w.b)[0] < 0.03)); };
/** Por qué un muro no puede ir ahí. `null`: puede. */
const peroMuro = (m) => {
  const { L } = ejeMuro(m); if (L < MURO.min) return 'Es muy corto.'; if (!cabeTramo(contornoDe(m.p), m.a, m.b)) return m.p ? 'Se sale del entrepiso.' : 'Se sale de la planta.'; const S = solidosMuro(m); const pisa = (Z) => S.some((F) => PLANTA.sePisan(F, Z));
  if (huecosDe(m.p).some((h) => pedazosDe(h).some(pisa))) return 'Ahí está el hueco de la escalera.'; if (GYM.escaleras.some((e) => e.p === m.p && pisa(ESCAL.puntas(e, -0.02)))) return 'Ahí está la escalera.';
  if (GYM.escaleras.some((e) => (e.p === m.p && pisa(cuadro(ESCAL.pie(e), 0.42))) || (e.p === m.p - 1 && pisa(cuadro(ESCAL.tope(e), 0.42))))) return 'Taparía el paso de la escalera.'; if (!m.p && pisa(delantePuerta(1))) return 'Taparía la entrada.';
  return zonasEn(m.p).some((z) => !z.dn && subidasDe(z).some(pisa)) ? 'Taparía la subida de la tarima.' : null;
};
/** Los equipos que quedarían abajo del muro o en el medio de un paso. */
const pisaMuro = (m) => { const F = [...solidosMuro(m), ...pasosMuro(m)]; return GYM.eq.filter((q) => pisoDe(q) === m.p && F.some((f) => PLANTA.sePisan(f, puntasDe(q)))); };
/** Una punta cerca de otro muro o de una pared se pega; si no, se alinea con la otra punta. */
const imanPunta = (m, q, otra, cerca = 0.35) => {
  let [x, z] = q; if (otra) { if (Math.abs(x - otra[0]) < cerca) [x] = otra; if (Math.abs(z - otra[1]) < cerca) [, z] = otra; } let me = null; const prueba = (a, b, extra) => { const [d, t] = PLANTA.alTramo(x, z, a, b); if (d < cerca && (!me || d + extra < me.d)) me = { d: d + extra, q: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }; };
  for (const o of murosEn(m.p)) if (o.id !== m.id) { prueba(o.a, o.a, -0.1); prueba(o.b, o.b, -0.1); prueba(o.a, o.b, 0); } for (const w of PLANTA.paredes(contornoDe(m.p))) prueba(w.a, w.b, 0); return (me?.q ?? [x, z]).map((v) => +v.toFixed(3));
};
/** Anota qué puntas quedaron apoyadas en una pared, y acomoda sus aberturas al largo que tiene. */
const conPuntas = ({ pa: _, pb: __, ...m }) => { const P = contornoDe(m.p); const n = { ...m }; if (PLANTA.alBorde(P, ...m.a) < 0.02) n.pa = 1; if (PLANTA.alBorde(P, ...m.b) < 0.02) n.pb = 1; if (m.v) { n.v = []; for (const o of m.v) { const k = cabeAbertura({ ...n, v: n.v }, o); if (k !== null) n.v.push({ ...o, k }); } if (!n.v.length) delete n.v; } return n; }; // eslint-disable-line no-unused-vars
/** El lugar del muro más cercano a `o.k` donde entra esa abertura. `null`: no entra. */
const cabeAbertura = (m, o) => { const { L } = ejeMuro(m); const [a, b] = [o.w / 2 + 0.1, L - o.w / 2 - 0.1]; if (a > b + 1e-6) return null; const no = (m.v ?? []).filter((x) => x.id !== o.id).map((x) => [x.k - x.w / 2 - o.w / 2 - 0.1, x.k + x.w / 2 + o.w / 2 + 0.1]); const k = [o.k, a, b, ...no.flat()].filter((v) => v > a - 1e-6 && v < b + 1e-6 && !no.some((q) => v > q[0] + 1e-6 && v < q[1] - 1e-6)).sort((p, q) => Math.abs(p - o.k) - Math.abs(q - o.k))[0]; return k === undefined ? null : +k.toFixed(3); };
/** Después de cambiar la planta: la punta apoyada en una pared la sigue, y lo que quedó afuera se corta. `null`: ya no tiene lugar. */
const asentarMuro = (m) => {
  if (m.p >= GYM.pisos.length) return null; const P = contornoDe(m.p); const n = { ...m, a: [...m.a], b: [...m.b] }; const { L, u } = ejeMuro(m); let c = null; for (const t of [0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95]) { const q = enMuro(m, L * t); if (PLANTA.dentro(P, ...q)) { c = q; break; } } if (!c) return null;
  const choca = (s) => { let r = 1e9; for (const w of PLANTA.paredes(P)) { const den = s * (u[0] * w.n[0] + u[1] * w.n[1]); if (den > -0.02) continue; const t = ((w.a[0] - c[0]) * w.n[0] + (w.a[1] - c[1]) * w.n[1]) / den; const k = (c[0] + s * u[0] * t - w.a[0]) * w.u[0] + (c[1] + s * u[1] * t - w.a[1]) * w.u[1]; if (t > 0 && t < r && k > -0.01 && k < w.L + 0.01) r = t; } return r; };
  for (const [k, s, pega] of [['a', -1, m.pa], ['b', 1, m.pb]]) { const t = choca(s); const d = Math.hypot(m[k][0] - c[0], m[k][1] - c[1]); if (t < 1e8 && (pega || t < d - 0.002)) n[k] = [c[0] + s * u[0] * t, c[1] + s * u[1] * t].map((v) => +v.toFixed(3)); }
  if (n.v) { const corre = (m.a[0] - n.a[0]) * u[0] + (m.a[1] - n.a[1]) * u[1]; n.v = n.v.map((o) => ({ ...o, k: +(o.k + corre).toFixed(3) })); } const r = conPuntas(n); return peroMuro(r) ? null : r;
};
/** Dónde aparece uno nuevo: saliendo de una pared para adentro, donde haya que correr menos equipos. */
const nuevoMuro = (p) => {
  let me = null; const base = { id: idMuro(), p, g: 0.1, m: 'durlock' }; const P = contornoDe(p); const c = PLANTA.centro(P); for (const w of PLANTA.paredes(P)) for (const L of [4, 3, 2, 1.2]) for (let k = 1; k < w.L - 0.9; k += 0.5) { const a = [w.a[0] + w.u[0] * k, w.a[1] + w.u[1] * k]; const m = { ...base, a, b: [a[0] + w.n[0] * L, a[1] + w.n[1] * L] }; const v = -L * 0.7 + Math.hypot((a[0] + m.b[0]) / 2 - c.x, (a[1] + m.b[1]) / 2 - c.z) * 0.05; if (me && v > me.v) continue; if (peroMuro(m)) continue; const x = v + pisaMuro(m).length * 1.5; if (!me || x < me.v) me = { v: x, m }; }
  return me ? conPuntas({ ...me.m, a: me.m.a.map((v) => +v.toFixed(3)), b: me.m.b.map((v) => +v.toFixed(3)) }) : null;
};
/** Cuánto se alarga cada punta para que dos muros que se encuentran cierren la esquina. */
const cierraMuro = (m) => { const { u } = ejeMuro(m); return [m.a, m.b].map((q) => { const o = murosEn(m.p).find((x) => x.id > m.id && Math.min(Math.hypot(x.a[0] - q[0], x.a[1] - q[1]), Math.hypot(x.b[0] - q[0], x.b[1] - q[1])) < 0.03 && Math.abs(ejeMuro(x).n[0] * u[0] + ejeMuro(x).n[1] * u[1]) > 0.3); return o ? o.g / 2 - 0.002 : 0; }); };
/** A qué altura le queda el piso de cada lado, por tramos: [desde, hasta, cuánto más alto]. */
const piesMuro = (m, L) => [1, -1].map((s) => { const r = []; for (let k = 0; k < L; k += 0.1) { const h = altoZona(m.p, ...enMuro(m, Math.min(L, k + 0.05), s * (m.g / 2 + 0.06)), true); if (r.length && Math.abs(r.at(-1)[2] - h) < 1e-6) r.at(-1)[1] = Math.min(L, k + 0.1); else r.push([k, Math.min(L, k + 0.1), h]); } return r; });
/** Lo que hace falta para dibujarlo. */
const muroParaVer = (m) => { const e = ejeMuro(m); const y = alturaDe(m.p); const T = tramosMuro(m); return { ...m, ...e, y, tramos: T, cierra: cierraMuro(m), pies: piesMuro(m, e.L), techo: Math.max(...T.map((t) => t[2])), corte: y + altoZona(m.p, ...enMuro(m, e.L / 2)) + MURO.medio, huecos: (m.v ?? []).map((o) => { const b = y + altoZona(m.p, ...enMuro(m, o.k), true); const techo = Math.min(...T.filter((t) => t[1] > o.k - o.w / 2 && t[0] < o.k + o.w / 2).map((t) => t[2])); return { q: o.q, r: [o.k - o.w / 2, o.k + o.w / 2, o.q === 'paso' ? y : b + o.y, Math.min(b + o.y + o.h, o.q === 'paso' && m.h ? 1e9 : techo - 0.1)], techo }; }).filter((o) => o.r[3] - o.r[2] > 0.15) }; };
