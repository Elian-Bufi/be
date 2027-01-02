/*
 * El edificio como dato: la planta, los entrepisos, las escaleras, las ventanas, los espejos y las columnas de este gimnasio, y qué entra en cada
 * lugar. No dibuja nada.
 *
 * `GYM.P` es el contorno y `GYM.T` de qué es cada pared ({ t: tipo, c: lleva el cartel, e: dónde está la entrada, de 0 a 1, v: lo que tiene colgado }).
 * `GYM.pisos[0]` es la planta baja; los demás son entrepisos, cada uno con su contorno adentro de la planta. Donde no llegan, hay doble altura.
 * `GYM.columnas` son las que puso la persona; las que sostienen un entrepiso no se guardan: salen de `columnasDe`.
 * El centro de la planta queda siempre en el (0, 0): `GYM.ancho` y `GYM.fondo` son las medidas de la caja que la contiene.
 */
const pisoDe = (q) => q.p ?? 0;
const altoPiso = () => GYM.alto + LOSA;
/** A qué altura está el piso `p`, y cuánto mide todo por dentro. */
const alturaDe = (p) => p * altoPiso();
const altoTotal = () => alturaDe(GYM.pisos.length - 1) + GYM.alto;
const contornoDe = (p) => GYM.pisos[p]?.P ?? GYM.P;
const nombrePiso = (p, corto = false) => (p === 0 ? 'Planta baja' : GYM.pisos.length === 2 ? 'Entrepiso' : corto ? `${p}.º piso` : p === 1 ? 'Primer piso' : 'Segundo piso');

/* ─── Las escaleras de este edificio ─── */
const ESCAL = { med: (e) => medidaEsc(e, altoPiso()), puntas: (e, m = 0) => puntasEsc(e, altoPiso(), m), sale: (e) => salidaEsc(e, altoPiso()), pie: (e) => pieEsc(e, altoPiso()), tope: (e) => topeEsc(e, altoPiso()), camino: (e) => caminoEsc(e, altoPiso()).map(([x, z, y]) => [x, z, y + alturaDe(e.p)]) };
/** Cómo queda una escalera con el piso de arriba: adentro (le abre un hueco), afuera (llega a su borde) o cruzada, que no se puede. */
const quedaEsc = (e) => { const Q = GYM.pisos[e.p + 1]?.P; if (!Q) return 'sola'; const F = ESCAL.puntas(e, -0.03); if (PLANTA.entra(F, Q)) return 'adentro'; return F.some(([x, z]) => PLANTA.dentro(Q, x, z)) || Q.some(([x, z]) => PLANTA.dentro(F, x, z)) || PLANTA.paredes(F).some((a) => PLANTA.paredes(Q).some((b) => PLANTA.cruzan(a.a, a.b, b.a, b.b))) ? 'cruza' : 'afuera'; };
/** Los huecos de un piso: por donde suben las escaleras del de abajo. */
const huecosDe = (p) => GYM.escaleras.filter((e) => e.p === p - 1 && quedaEsc(e) === 'adentro').map((e) => huecoEsc(e, altoPiso()));
const cuadro = ([x, z], m) => [[x - m, z - m], [x + m, z - m], [x + m, z + m], [x - m, z + m]];
/** Por qué una escalera no puede ir ahí. `null`: puede. */
const peroEsc = (e) => {
  const F = ESCAL.puntas(e, -0.02); const [pie, tope] = [ESCAL.pie(e), ESCAL.tope(e)]; const [A, B] = [contornoDe(e.p), GYM.pisos[e.p + 1]?.P]; if (!B) return 'Primero hace falta un piso arriba.';
  if (!PLANTA.entra(F, A)) return 'No entra: se sale de la planta.'; const q = quedaEsc(e); if (q === 'cruza') return 'Tiene que quedar toda adentro del entrepiso o llegar justo a su borde.'; const s = ESCAL.sale(e); if (!PLANTA.dentro(B, ...tope) || PLANTA.alBorde(B, ...tope) < 0.25 || (q === 'afuera' && PLANTA.alBorde(B, ...s.m) > 0.12)) return 'Arriba no llega a ningún piso: acercala al borde del entrepiso.';
  if (!PLANTA.dentro(A, ...pie) || PLANTA.alBorde(A, ...pie) < 0.25) return 'No queda lugar para empezar a subir.'; if (GYM.escaleras.some((o) => o.id !== e.id && Math.abs(o.p - e.p) < 2 && PLANTA.sePisan(F, ESCAL.puntas(o)))) return 'Choca con otra escalera.';
  if (GYM.columnas.some((c) => { const G = puntasCol(c, -0.02); return c.p === e.p ? PLANTA.sePisan(F, G) || PLANTA.sePisan(cuadro(pie, 0.42), G) : c.p === e.p + 1 && ((q === 'adentro' && PLANTA.sePisan(F, G)) || PLANTA.sePisan(cuadro(tope, 0.42), G)); })) return 'Choca con una columna.'; if (murosEn(e.p).some((m) => solidosMuro(m).some((G) => PLANTA.sePisan(F, G) || PLANTA.sePisan(cuadro(pie, 0.42), G))) || murosEn(e.p + 1).some((m) => solidosMuro(m).some((G) => (q === 'adentro' && PLANTA.sePisan(F, G)) || PLANTA.sePisan(cuadro(tope, 0.42), G)))) return 'Choca con un muro.'; return null;
};
/** Los equipos que quedarían en el medio de una escalera: no la impiden, se corren ellos. */
const pisaEsc = (e) => { const F = ESCAL.puntas(e, -0.02); const Z = [[F, e.p], [cuadro(ESCAL.pie(e), 0.42), e.p], [cuadro(ESCAL.tope(e), 0.42), e.p + 1], ...(quedaEsc(e) === 'adentro' ? [[F, e.p + 1]] : [])]; return GYM.eq.filter((o) => Z.some(([z, p]) => pisoDe(o) === p && PLANTA.sePisan(z, puntasDe(o)))); };
/** La acomoda sola cuando está cerca: contra una pared, o con la salida justo en el borde del entrepiso. */
const imanEsc = (e) => {
  const r = { ...e }; const Q = GYM.pisos[e.p + 1]?.P; if (Q && quedaEsc(r) !== 'adentro') { const s = ESCAL.sale(r); let m = null; for (const w of PLANTA.paredes(Q)) { if (s.hacia[0] * w.n[0] + s.hacia[1] * w.n[1] < 0.98) continue; const d = (s.m[0] - w.a[0]) * w.n[0] + (s.m[1] - w.a[1]) * w.n[1]; const t = (s.m[0] - w.a[0]) * w.u[0] + (s.m[1] - w.a[1]) * w.u[1]; if (Math.abs(d) < 0.75 && t > 0 && t < w.L && (!m || Math.abs(d) < Math.abs(m.d))) m = { d, w }; } if (m) { r.x -= m.w.n[0] * m.d; r.z -= m.w.n[1] * m.d; } }
  for (const w of PLANTA.paredes(contornoDe(e.p))) { const F = ESCAL.puntas(r); const d = Math.min(...F.map((p) => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])); const al = F.filter((p) => Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1] - d) < 0.01).length; const t = (r.x - w.a[0]) * w.u[0] + (r.z - w.a[1]) * w.u[1]; if (al === 2 && Math.abs(d) < 0.35 && t > 0 && t < w.L) { r.x -= w.n[0] * (d - 0.03); r.z -= w.n[1] * (d - 0.03); } }
  r.x = +r.x.toFixed(3); r.z = +r.z.toFixed(3); return r;
};
/** Dónde entra una escalera nueva: primero apoyada en el borde del entrepiso, a la vista; si no, adentro. */
const lugarEsc = (t, p = 0) => {
  const Q = GYM.pisos[p + 1]?.P; if (!Q) return null; const l = []; const base = { id: -1, t, p };
  const s0 = salidaEsc({ ...base, x: 0, z: 0, r: 0 }, altoPiso()); for (const w of PLANTA.paredes(Q)) { if (PLANTA.alBorde(GYM.P, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2) < 0.3) continue; for (const r of [0, 90, 180, 270]) { const h = giraP(s0.hacia[0], s0.hacia[1], r); if (h[0] * w.n[0] + h[1] * w.n[1] < 0.98) continue; const m = giraP(...s0.m, r); for (let k = 0.5; k < w.L; k += 0.25) { const e = { ...base, r, x: w.a[0] + w.u[0] * k - m[0], z: w.a[1] + w.u[1] * k - m[1] }; if (!peroEsc(e)) l.push([e, Math.min(...ESCAL.puntas(e).map((q) => PLANTA.alBorde(GYM.P, ...q))) + Math.abs(e.x) * 0.02 + pisaEsc(e).length * 6]); } } }
  if (!l.length) { const c = PLANTA.caja(Q); for (const r of [0, 90, 180, 270]) for (let x = c.x0; x <= c.x1; x += 0.25) for (let z = c.z0; z <= c.z1; z += 0.25) { const e = imanEsc({ ...base, r, x, z }); if (!peroEsc(e)) l.push([e, Math.min(...ESCAL.puntas(e).map((q) => PLANTA.alBorde(GYM.P, ...q))) + pisaEsc(e).length * 6]); } }
  return l.sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;
};
/** Dónde hace falta baranda en un entrepiso: en todo su borde y en los huecos, menos contra las paredes y donde llega una escalera. */
const barandasDe = (p) => {
  const Q = GYM.pisos[p]?.P; if (!Q) return []; const M = PLANTA.paredes(GYM.P); const S = GYM.escaleras.filter((e) => e.p === p - 1).map(ESCAL.sale); const r = [];
  const tramo = (w, m) => { const oc = []; const pone = (a, b, cerca) => { const [da, db] = [a, b].map((q) => Math.abs((q[0] - w.a[0]) * w.n[0] + (q[1] - w.a[1]) * w.n[1])); if (da > cerca || db > cerca) return; const [ta, tb] = [a, b].map((q) => (q[0] - w.a[0]) * w.u[0] + (q[1] - w.a[1]) * w.u[1]); oc.push([Math.min(ta, tb), Math.max(ta, tb)]); }; for (const q of M) pone(q.a, q.b, m); for (const s of S) pone(s.a, s.b, 0.2); for (const [a, b] of PLANTA.quedan(w.L, oc, 0.12)) r.push([[w.a[0] + w.u[0] * a, w.a[1] + w.u[1] * a], [w.a[0] + w.u[0] * b, w.a[1] + w.u[1] * b], w.n]); };
  for (const w of PLANTA.paredes(Q)) tramo(w, 0.08); for (const h of huecosDe(p)) for (const w of PLANTA.paredes(h)) tramo({ ...w, n: [-w.n[0], -w.n[1]] }, 0.12); return r;
};
/** Las columnas que sostienen el entrepiso `p`: en el borde que da al vacío, cada cinco metros. */
const columnasDe = (p) => {
  const Q = GYM.pisos[p]?.P; if (!Q) return []; const l = []; const H = GYM.escaleras.filter((e) => e.p === p - 1);
  const pone = (x, z) => { if (PLANTA.dentro(GYM.P, x, z) && PLANTA.alBorde(GYM.P, x, z) > 0.4 && !l.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.6) && !H.some((e) => PLANTA.dentro(ESCAL.puntas(e, 0.3), x, z) || Math.hypot(ESCAL.pie(e)[0] - x, ESCAL.pie(e)[1] - z) < 0.7)) l.push([+x.toFixed(2), +z.toFixed(2)]); };
  for (const w of PLANTA.paredes(Q)) { if (PLANTA.alBorde(GYM.P, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2) < 0.1) continue; const m = 0.3; const n = Math.max(1, Math.round(w.L / 5)); for (let i = 0; i <= n; i++) { const t = Math.max(m, Math.min(w.L - m, (w.L * i) / n)); pone(w.a[0] + w.u[0] * t + w.n[0] * m, w.a[1] + w.u[1] * t + w.n[1] * m); } }
  return l;
};

/* ─── La entrada ─── */
/** Dónde está la puerta: su pared, su centro, cuánto mide y para dónde es adentro. */
const puertaDe = () => { const W = PLANTA.paredes(GYM.P); let i = GYM.T.findIndex((t) => t.e !== undefined); if (i < 0) i = 0; const w = W[i]; const an = Math.min(3.2, w.L * 0.6); const k = Math.max(an / 2 + 0.2, Math.min(w.L - an / 2 - 0.2, w.L * (GYM.T[i].e ?? 0.5))); return { i, k, an, x: w.a[0] + w.u[0] * k, z: w.a[1] + w.u[1] * k, n: w.n, u: w.u }; };
/** El lugar parado adentro, a `d` metros de la puerta (negativo: en la vereda). */
const entrada = (d = 0.9) => { const p = puertaDe(); return [p.x + p.n[0] * d, p.z + p.n[1] * d]; };
/** El piso que hay que dejar libre para entrar. */
const delantePuerta = (d = 1.5) => { const p = puertaDe(); const m = p.an / 2 + 0.1; const f = (k, h) => [p.x + p.u[0] * k + p.n[0] * h, p.z + p.u[1] * k + p.n[1] * h]; return [f(-m, 0), f(m, 0), f(m, d), f(-m, d)]; };
const esVidrio = (t) => t === 'ventanal' || t === 'vidrio';
/** Dónde va el cartel en una pared: su centro a lo largo (`x`) y en altura (`y`), y cuánto mide. `null`: esa pared no lo lleva, o no entra. */
const cartelEn = (w) => {
  if (!GYM.T[w.i].c || esVidrio(GYM.T[w.i].t) || w.L <= 2.6) return null; const { L } = w; const { alto } = GYM; const A = altoTotal(); const doble = A > alto + 1; const pu = puertaDe(); const an = Math.min(L * (doble ? 0.5 : 0.42), doble ? 9.4 : 7.2); const al = Math.min(1.5, A * 0.42) * (doble ? 1.35 : 1);
  const x = lim(pu.i === w.i ? (pu.k > L / 2 ? (pu.k - pu.an / 2) / 2 : (pu.k + pu.an / 2 + L) / 2) : L / 2, an / 2 + 0.15, L - an / 2 - 0.15); const abajo = GYM.pisos.map((q, p) => p).filter((p) => p && PLANTA.tocan(w, contornoDe(p)).some(([a, b]) => a < x + an / 2 && b > x - an / 2));
  return { x, an, al, y: doble ? (abajo.length ? alturaDe(abajo.at(-1)) + Math.min(2.35, alto - 1) : A * 0.6) : Math.min(2.72, A - 0.86) };
};

/* ─── Lo que cuelga de las paredes: ventanas y espejos ─── */
/*
 * Cada uno está en `GYM.T[i].v`: { id, q: 'ventana' o 'espejo', k: su centro, en metros desde la punta izquierda de la pared, w y h: cuánto mide,
 * y: a qué altura de su piso empieza, p: de qué piso es }. Nunca se enciman: ni entre ellos, ni con la entrada, el cartel o el borde de un piso.
 */
const VANOS = { ventana: { n: 'Ventana', w: 2.5, h: 1.3, y: 1 }, espejo: { n: 'Espejo', w: 2, h: 1.9, y: 0.25 } }; const VANO_MIN = { w: 0.5, h: 0.4 };
const [ORILLA, ENTRE, BAJO_TECHO] = [0.2, 0.12, 0.22]; // Lo que se deja contra las esquinas, entre dos cosas y abajo del techo.
const vanoDe = (id) => { for (const [i, t] of GYM.T.entries()) for (const o of t.v ?? []) if (o.id === id) return { ...o, i }; return null; };
const vanosEn = (p) => GYM.T.flatMap((t, i) => (t.v ?? []).filter((o) => o.p === p).map((o) => ({ ...o, i })));
const idVano = () => Math.max(0, ...GYM.T.flatMap((t) => (t.v ?? []).map((o) => o.id))) + 1;
/** Las paredes, con ese colgado en la pared `i` y en ninguna otra. Con `i` en −1, sin él. */
const conVano = (T, i, { i: _, ...o }) => T.map(({ v = [], ...t }, j) => ({ ...t, ...PLANTA.colgando(j !== i ? v.filter((x) => x.id !== o.id) : v.some((x) => x.id === o.id) ? v.map((x) => (x.id === o.id ? o : x)) : [...v, o]) }));
/** Lo que ocupa uno en su pared, en metros: [desde, hasta, de abajo, a arriba]. */
const cajaVano = (o) => { const y = alturaDe(o.p) + o.y; return [o.k - o.w / 2, o.k + o.w / 2, y, y + o.h]; };
/** Lo que ya está ocupado en una pared, con el aire que hay que dejar. `menos`: el que se está acomodando. */
const ocupan = (w, menos = null) => {
  const r = []; const pu = puertaDe(); if (pu.i === w.i) r.push([pu.k - pu.an / 2 - ENTRE, pu.k + pu.an / 2 + ENTRE, 0, 2.74]); const c = cartelEn(w); if (c) r.push([c.x - c.an / 2 - ENTRE, c.x + c.an / 2 + ENTRE, c.y - c.al / 2 - ENTRE, c.y + c.al / 2 + ENTRE]);
  GYM.pisos.forEach((q, p) => { if (p) for (const [a, b] of PLANTA.tocan(w, q.P)) r.push([a, b, alturaDe(p) - LOSA - 0.08, alturaDe(p)]); }); for (const o of GYM.T[w.i].v ?? []) if (o.id !== menos) { const [a, b, c0, d] = cajaVano(o); r.push([a - ENTRE, b + ENTRE, c0 - ENTRE, d + ENTRE]); } return r;
};
/** Por qué esa pared no lleva eso. `null`: lo lleva. */
const peroPared = (i, q) => { const { t } = GYM.T[i]; return esVidrio(t) ? (q === 'ventana' ? 'Esa pared ya es toda de vidrio.' : 'En una pared de vidrio no va un espejo.') : q === 'espejo' && t === 'espejo' ? 'Esa pared ya es toda de espejo.' : null; };
/** A lo largo de esa pared, el lugar más cercano a `o.k` donde entra sin encimarse (con `hacia` 1 o −1, solo para ese lado). `null`: no entra. */
const cabeEn = (w, o, hacia = 0) => {
  const [, , y0, y1] = cajaVano(o); const [a, b] = [ORILLA + o.w / 2, w.L - ORILLA - o.w / 2]; const e = 0.002; if (a > b + e || o.y < -e || y1 > altoTotal() - BAJO_TECHO + e) return null;
  const no = ocupan(w, o.id).filter((q) => q[2] < y1 - e && q[3] > y0 + e).map((q) => [q[0] - o.w / 2, q[1] + o.w / 2]); const bien = (k) => k > a - e && k < b + e && !no.some((q) => k > q[0] + e && k < q[1] - e);
  const k = [o.k, a, b, ...no.flat()].filter((v) => bien(v) && (v - o.k) * hacia > -e).sort((p, q) => Math.abs(p - o.k) - Math.abs(q - o.k))[0]; return k === undefined ? null : +k.toFixed(3);
};
/** Cuánto aire tiene alrededor: entre qué metros podría crecer a lo ancho, y desde y hasta qué altura de su piso. */
const holgura = (w, o) => {
  const [x0, x1, y0, y1] = cajaVano(o); const O = ocupan(w, o.id); const e = 0.004; const lado = O.filter((q) => q[2] < y1 - e && q[3] > y0 + e); const cruza = O.filter((q) => q[0] < x1 - e && q[1] > x0 + e); const base = alturaDe(o.p);
  return { a: Math.max(ORILLA, ...lado.filter((q) => q[1] <= x0 + e).map((q) => q[1])), b: Math.min(w.L - ORILLA, ...lado.filter((q) => q[0] >= x1 - e).map((q) => q[0])), y0: Math.max(0, ...cruza.filter((q) => q[3] <= y0 + e).map((q) => q[3] - base)), y1: Math.min(altoTotal() - BAJO_TECHO, ...cruza.filter((q) => q[2] >= y1 - e).map((q) => q[2])) - base };
};
/** Lo vuelve a poner cerca de donde estaba: entero si se puede; si no, más chico. `null`: ya no tiene lugar en esa pared. */
const acomodaVano = (w, o) => {
  if (o.p >= GYM.pisos.length || peroPared(w.i, o.q)) return null; const tope = GYM.alto - BAJO_TECHO; const y = Math.min(o.y, tope - VANO_MIN.h); const bajo = { ...o, y: Math.max(0, +Math.min(y, tope - o.h).toFixed(2)) }; bajo.h = +Math.min(o.h, tope - bajo.y).toFixed(2); let m = null;
  for (const n of [o, bajo, { ...bajo, h: Math.min(bajo.h, tope - y), y }, ...[0.75, 0.5, 0.3].flatMap((f) => [{ ...bajo, w: o.w * f }, { ...bajo, h: bajo.h * f }, { ...bajo, w: o.w * f, h: bajo.h * f }])]) { const x = { ...n, w: +Math.max(VANO_MIN.w, n.w).toFixed(2), h: +Math.max(VANO_MIN.h, n.h).toFixed(2) }; const k = cabeEn(w, x); if (k === null) continue; const v = Math.abs(k - o.k) + 6 * (1 - (x.w * x.h) / (o.w * o.h)) + Math.abs(x.y - o.y) * 0.5; if (!m || v < m.v - 1e-6) m = { v, x: { ...x, k } }; } return m?.x ?? null;
};
/**
 * Dónde aparece uno nuevo: en la pared elegida o, si no hay, en la que mejor le queda. Busca el tramo más despejado, igual a los que ya hay y lejos
 * de lo que lo taparía. Devuelve `{ i, o }`, o `{ pero }` con el motivo.
 */
const lugarVano = (q, p = 0, pared = null) => {
  const W = PLANTA.paredes(GYM.P); if (pared !== null && peroPared(pared, q)) return { pero: peroPared(pared, q) }; const altos = GYM.eq.filter((e) => pisoDe(e) === p && EQ.get(e.k).h > 1.2).map((e) => puntasDe(e)); const D = VANOS[q]; let m = null;
  for (const w of pared !== null ? [W[pared]] : W.filter((x) => !peroPared(x.i, q))) {
    const ya = (GYM.T[w.i].v ?? []).filter((o) => o.p === p); const igual = ya.filter((o) => o.q === q).at(-1); const piso = p ? PLANTA.tocan(w, contornoDe(p)) : null; const tipo = pared !== null ? 0 : { liso: 1.4, listones: 0.7, espejo: -1.5 }[GYM.T[w.i].t] ?? 0;
    const tapa = altos.map((F) => { const f = F.map(([x, z]) => [(x - w.a[0]) * w.u[0] + (z - w.a[1]) * w.u[1], (x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1]]); return Math.min(...f.map((x) => x[1])) < 0.7 ? [Math.min(...f.map((x) => x[0])), Math.max(...f.map((x) => x[0]))] : null; }).filter(Boolean);
    const medidas = [...(igual ? [[igual.w, igual.h, igual.y, 0]] : []), [D.w, D.h, D.y, 0.2], [D.w * 0.6, D.h, D.y, 1.2], [D.w, D.h * 0.6, D.y, 1.4], [D.w * 0.6, D.h * 0.6, D.y, 2], [VANO_MIN.w * 1.6, VANO_MIN.h * 1.5, D.y, 3]];
    for (const [an, h, y, menos] of medidas) { const o = { id: -1, q, k: 0, w: +an.toFixed(2), h: +h.toFixed(2), y, p }; for (const k of new Set([w.L / 2, ...ya.map((x) => w.L - x.k), ...Array.from({ length: Math.ceil(w.L * 4) }, (_, i) => i / 4)].map((v) => +v.toFixed(3)))) { o.k = k; const c = cabeEn(w, o); if (c === null) break; if (Math.abs(c - k) > 0.003) continue; const [x0, x1] = [k - an / 2, k + an / 2]; const g = holgura(w, o); const v = tipo - menos + Math.min(2.5, x0 - g.a, g.b - x1) * 0.5 - Math.abs(k - w.L / 2) * 0.03 - tapa.reduce((a, [a0, a1]) => a + Math.max(0, Math.min(a1, x1) - Math.max(a0, x0)), 0) / an - (piso && !piso.some(([a, b]) => x0 > a && x1 < b) ? 1.5 : 0) + (ya.some((x) => Math.abs(x.k + k - w.L) < 0.01) ? 0.4 : 0); if (!m || v > m.v + 1e-6) m = { v, i: w.i, o: { ...o } }; } if (m && menos < 1 && m.i === w.i && m.v > tipo) break; }
  }
  return m ? { i: m.i, o: m.o } : { pero: pared !== null ? 'En esa pared no queda lugar.' : 'No queda ninguna pared con lugar.' };
};

/* ─── Las columnas que pone la persona ─── */
/* { id, f: 'redonda' o 'cuadrada', g: su grosor, x, z, p: en qué piso está parada }. Llegan hasta lo que tengan arriba: un piso o el techo. */
const COLUMNAS = { redonda: 'Redonda', cuadrada: 'Cuadrada' };
const idCol = () => Math.max(0, ...GYM.columnas.map((c) => c.id)) + 1;
const puntasCol = (c, m = 0) => { const r = c.g / 2 + m; if (c.f === 'cuadrada') return cuadro([c.x, c.z], r); const k = r / Math.cos(Math.PI / 12); return Array.from({ length: 12 }, (_, i) => [c.x + Math.cos((i / 6) * Math.PI) * k, c.z + Math.sin((i / 6) * Math.PI) * k]); };
/** Hasta qué altura llega: el primer piso que tiene arriba, o el techo. */
const techoCol = (c) => { const n = GYM.pisos.findIndex((q, p) => p > c.p && PLANTA.dentro(q.P, c.x, c.z)); return n < 0 ? altoTotal() : alturaDe(n) - LOSA; };
/** Por qué una columna no puede ir ahí. `null`: puede. */
const peroCol = (c) => {
  const F = puntasCol(c, -0.02); const pisa = (Z, m = 0) => PLANTA.sePisan(F, Z, m); if (!PLANTA.entra(F, contornoDe(c.p))) return c.p ? 'Se sale del entrepiso.' : 'Se sale de la planta.';
  for (const e of GYM.escaleras) { const sube = e.p === c.p; if (!sube && e.p !== c.p - 1) continue; if (sube ? pisa(ESCAL.puntas(e)) : quedaEsc(e) === 'adentro' && pisa(ESCAL.puntas(e, 0.06))) return 'Ahí está la escalera.'; if (pisa(cuadro(sube ? ESCAL.pie(e) : ESCAL.tope(e), 0.42))) return 'Taparía el paso de la escalera.'; }
  if (!c.p && pisa(delantePuerta())) return 'Taparía la entrada.'; for (const q of GYM.pisos.slice(c.p + 1)) { const n = F.filter(([x, z]) => PLANTA.dentro(q.P, x, z)).length; if ((n && n < F.length) || q.P.some(([x, z]) => PLANTA.dentro(F, x, z))) return 'Queda a medias abajo del piso de arriba.'; if (n) break; }
  return GYM.columnas.some((o) => o.id !== c.id && o.p === c.p && pisa(puntasCol(o), 0.1)) || columnasDe(c.p + 1).some((q) => pisa(cuadro(q, 0.17))) ? 'Ahí ya hay una columna.' : zonasEn(c.p).some((z) => { const a = z.dn ? null : accesoDe(z); return a && pisa(a.G); }) ? 'Taparía la subida de la tarima.' : null;
};
/** Los equipos que quedarían abajo de una columna: no la impiden, se corren ellos. */
const pisaCol = (c) => { const F = puntasCol(c); return GYM.eq.filter((o) => pisoDe(o) === c.p && PLANTA.sePisan(F, puntasDe(o))); };
/** La acomoda sola cuando está cerca: en línea con otra o con el centro, apoyada en una pared, o de un lado o del otro del borde de arriba. */
const imanCol = (c, solo = false) => {
  const n = { ...c }; const medio = (w) => (c.g / 2) * (c.f === 'cuadrada' ? Math.abs(w.n[0]) + Math.abs(w.n[1]) : 1); const otras = [...GYM.columnas.filter((o) => o.id !== c.id && o.p === c.p).map((o) => [o.x, o.z]), ...columnasDe(c.p + 1)];
  if (!solo) ['x', 'z'].forEach((k, i) => { const v = [0, ...otras.map((q) => q[i])].filter((x) => Math.abs(x - n[k]) < 0.2).sort((a, b) => Math.abs(a - n[k]) - Math.abs(b - n[k]))[0]; if (v !== undefined) n[k] = v; });
  const pega = (w, d0, cerca, menor) => { const d = (n.x - w.a[0]) * w.n[0] + (n.z - w.a[1]) * w.n[1] - d0; const t = (n.x - w.a[0]) * w.u[0] + (n.z - w.a[1]) * w.u[1]; if (Math.abs(d) < cerca && t > -menor && t < w.L + menor) { n.x -= w.n[0] * d; n.z -= w.n[1] * d; } };
  for (const q of GYM.pisos.slice(c.p + 1)) for (const w of PLANTA.paredes(q.P)) { if (PLANTA.alBorde(GYM.P, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2) < 0.1) continue; const d = (n.x - w.a[0]) * w.n[0] + (n.z - w.a[1]) * w.n[1]; const m = medio(w) + 0.03; pega(w, d > 0 ? m : -m, m, 0); }
  for (const w of PLANTA.paredes(contornoDe(c.p))) pega(w, medio(w), 0.3, 0); n.x = +n.x.toFixed(3); n.z = +n.z.toFixed(3); return n;
};
/**
 * El lugar libre más cercano para una columna, sin equipos cerca ni otra columna a menos de `lejos`; si no queda ninguno así, donde entre, y después
 * se corren ellos. `null`: no entra.
 */
const lugarCol = (c, aire = 0.45, lejos = 0) => {
  const b = PLANTA.caja(contornoDe(c.p)); const O = GYM.eq.filter((q) => pisoDe(q) === c.p).map((q) => puntasDe(q)); const l = []; for (let i = Math.ceil(b.x0 * 4); i <= b.x1 * 4; i++) for (let j = Math.ceil(b.z0 * 4); j <= b.z1 * 4; j++) l.push([Math.hypot(i / 4 - c.x, j / 4 - c.z), i / 4, j / 4]); l.sort((x, y) => x[0] - y[0]);
  const juntas = (n) => GYM.columnas.some((o) => o.id !== n.id && o.p === n.p && Math.hypot(o.x - n.x, o.z - n.z) < lejos);
  for (const [a, sola] of [[aire, lejos], [0.15, lejos], [0.15, 0], [0, 0], [null, 0]]) for (const [, x, z] of l) { const n = { ...c, x, z }; if (sola && juntas(n)) continue; if (a !== null) { const F = puntasCol(n); if (O.some((Q) => PLANTA.sePisan(F, Q, a))) continue; } if (!peroCol(n)) return n; } return null;
};
/** Dónde va otra columna igual: en línea con esa, a unos tres metros. */
const otraCol = (c) => { const n = { ...c, id: idCol() }; for (const d of [3, 3.5, 4, 2.5, 4.5, 5, 2]) for (const [x, z] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const o = { ...n, x: +(c.x + x).toFixed(3), z: +(c.z + z).toFixed(3) }; if (!peroCol(o) && !pisaCol(o).length) return o; } return lugarCol(n, 0.45, 2); };
/** Dónde aparece una nueva: en línea con la última de ese piso o, si es la primera, lo más al centro que se pueda. */
const nuevaCol = (p = 0) => { const c = GYM.columnas.filter((o) => o.p === p).at(-1); if (c) return otraCol(c); const P = contornoDe(p); const b = PLANTA.caja(P); let m = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }; if (!PLANTA.dentro(P, m.x, m.z)) m = PLANTA.centro(P); return lugarCol({ id: idCol(), f: 'redonda', g: 0.45, x: m.x, z: m.z, p }); };

/**
 * Después de cambiar el edificio, cada ventana, espejo y columna vuelve a un lugar que sirve, lo más cerca posible del que tenía; lo que ya no tiene
 * dónde ir se saca. Devuelve qué se corrió y qué se fue, para poder contarlo. Sin nada puesto, no toca nada.
 */
const asentar = () => {
  const r = { corridos: [], fuera: [] }; if (GYM.T.some((t) => t.v)) { const T0 = GYM.T; const W = PLANTA.paredes(GYM.P); GYM.T = T0.map(({ v, ...t }) => t); // eslint-disable-line no-unused-vars
    T0.forEach((t, i) => { const l = (t.v ?? []).map((o) => ({ o, si: o.p < GYM.pisos.length && !peroPared(i, o.q) && Math.abs((cabeEn(W[i], o) ?? 1e9) - o.k) < 0.004 })).sort((a, b) => b.si - a.si); for (const { o } of l) { const n = acomodaVano(W[i], o); if (!n) { r.fuera.push(o.q); continue; } const igual = Math.abs(n.k - o.k) < 0.004 && n.w === o.w && n.h === o.h && n.y === o.y; if (!igual) r.corridos.push(o.q); GYM.T[i] = { ...GYM.T[i], v: [...(GYM.T[i].v ?? []), igual ? o : n] }; } }); }
  const Z = GYM.zonas.map((z) => (z.dn ? desnivelEn(z) ?? z : z)); const cual = (z) => (z.dn ? 'desnivel' : 'zona'); GYM.zonas = [];
  if (GYM.columnas.length) { const C = GYM.columnas; GYM.columnas = []; for (const c of C.map((o) => [o, o.p < GYM.pisos.length && !peroCol(o)]).sort((a, b) => b[1] - a[1]).map((q) => q[0])) { if (c.p >= GYM.pisos.length) { r.fuera.push('columna'); continue; } if (!peroCol(c)) { GYM.columnas.push(c); continue; } const n = lugarCol(c, 0.1); if (n) { GYM.columnas.push(n); r.corridos.push('columna'); } else r.fuera.push('columna'); } }
  if (GYM.muros.length) { const M = GYM.muros; GYM.muros = []; for (const m of M) { const n = asentarMuro(m); if (!n) { r.fuera.push('muro'); continue; } if (JSON.stringify([n.a, n.b, (n.v ?? []).length]) !== JSON.stringify([m.a, m.b, (m.v ?? []).length]) && !(m.pa || m.pb)) r.corridos.push('muro'); GYM.muros.push(n); } }
  if (Z.length) { for (const z of Z.map((o) => [o, o.p < GYM.pisos.length && !peroZona(o)]).sort((a, b) => b[1] - a[1]).map((q) => q[0])) { if (z.p >= GYM.pisos.length || (z.dn && !desnivelEn(z))) { r.fuera.push(cual(z)); continue; } const a = conLado(z); if (!peroZona(a)) { GYM.zonas.push(a); continue; } const n = lugarZona(z) ?? lugarZona({ ...z, w: Math.max(ZONA.min, +(z.w * 0.6).toFixed(2)), d: Math.max(ZONA.min, +(z.d * 0.6).toFixed(2)) }); if (n) { GYM.zonas.push(n); r.corridos.push(cual(z)); } else r.fuera.push(cual(z)); } }
  return r;
};
/** Si lo que se había elegido en el editor sigue estando en ese piso. */
const sigueElegido = (s, p) => (s.t === 'escalera' ? GYM.escaleras.some((x) => x.id === s.i) : s.t === 'columna' ? GYM.columnas.some((x) => x.id === s.i && x.p === p) : s.t === 'muro' ? GYM.muros.some((x) => x.id === s.i && x.p === p) : s.t === 'vano' ? vanoDe(s.i)?.p === p : s.t === 'zona' ? GYM.zonas.some((x) => x.id === s.i && x.p === p) : s.i < contornoDe(p).length);
/** Lleva lo colgado de una planta a otra de distinta forma: a la pared que mira para el mismo lado y queda más cerca. */
const trasladar = (P0, T0, P1, T1) => { const [A, B] = [PLANTA.paredes(P0), PLANTA.paredes(P1)]; let T = T1; T0.forEach((t, i) => { for (const o of t.v ?? []) { const a = A[i]; const [x, z] = [a.a[0] + a.u[0] * o.k, a.a[1] + a.u[1] * o.k]; const b = B.filter((w) => w.n[0] * a.n[0] + w.n[1] * a.n[1] > 0.95).map((w) => [w, PLANTA.alTramo(x, z, w.a, w.b)[0]]).sort((p, q) => p[1] - q[1])[0]?.[0]; if (b) T = conVano(T, b.i, { ...o, k: PLANTA.pasa(a, o.k, b) }); } });
  if (!T0.some((t) => t.col)) return T; return T.map((t, i) => { const w = B[i]; const [x, z] = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]; const a = A.map((q) => [q.i, (1 - q.n[0] * w.n[0] - q.n[1] * w.n[1]) * 50 + PLANTA.alTramo(x, z, q.a, q.b)[0]]).sort((p, q) => p[1] - q[1])[0][0]; return T0[a].col ? { ...t, col: T0[a].col } : t; }); };

/* ─── Qué entra y dónde ─── */
const puntasDe = (q, aire = 0) => { const m = EQ.get(q.k); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, z] = giraP(a * (m.w / 2 + aire), b * (m.d / 2 + aire), q.r); return [q.x + x, q.z + z]; }); };
/** Lo que ocupa un equipo en el piso, según cómo está girado (la caja que lo contiene). */
const huella = (q) => { const c = PLANTA.caja(puntasDe(q)); return { w: c.x1 - c.x0, d: c.z1 - c.z0 }; };
const adentro = (q) => PLANTA.entra(puntasDe(q, -0.004), contornoDe(pisoDe(q)), 0.012);
/** Si dos equipos se pisan, contando cómo está girado cada uno. `aire` es el paso que se quiere dejar. */
const pisa = (a, b, aire = 0) => { if (pisoDe(a) !== pisoDe(b)) return false; const [p, q] = [EQ.get(a.k), EQ.get(b.k)]; if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) / 2 + aire) return false; return PLANTA.sePisan(puntasDe(a), puntasDe(b), aire); };
/** Lo del edificio que estorba en un piso: escaleras, huecos, por donde se sube y se llega, columnas (las puestas a mano, primero). */
let ESTORBA = [null, null]; const estorbos = (p) => { const k = JSON.stringify([GYM.P, GYM.pisos, GYM.escaleras, GYM.columnas, GYM.alto, GYM.zonas, GYM.muros]); if (ESTORBA[0] !== k) ESTORBA = [k, []]; return (ESTORBA[1][p] ??= [...GYM.columnas.filter((c) => c.p === p).map((c) => puntasCol(c)), ...GYM.escaleras.filter((e) => e.p === p).flatMap((e) => [ESCAL.puntas(e), cuadro(ESCAL.pie(e), 0.42)]), ...GYM.escaleras.filter((e) => e.p === p - 1).flatMap((e) => [...(quedaEsc(e) === 'adentro' ? [ESCAL.puntas(e, 0.06)] : []), cuadro(ESCAL.tope(e), 0.42)]), ...columnasDe(p + 1).map((c) => cuadro(c, 0.17)), ...zonasEn(p).flatMap(subidasDe), ...ocupaMuros(p)]); };
const libre = (q, menos = q.id) => adentro(q) && !GYM.eq.some((o) => o.id !== menos && pisa(q, o)) && !estorbos(pisoDe(q)).some((F) => PLANTA.sePisan(puntasDe(q), F)) && !aMedias(q);
/** Dónde entra uno nuevo: el lugar libre más cerca de donde se pidió, dejando paso. */
const buscarLugar = (k, x0 = 0, z0 = 0, r0 = 0, p = 0) => {
  const P = contornoDe(p); const c = PLANTA.caja(P); const E = estorbos(p); const O = GYM.eq.filter((o) => pisoDe(o) === p); const [i0, i1, j0, j1] = [c.x0, c.x1, c.z0, c.z1].map((v) => Math.round(v * 4)); const l = [];
  for (const r of [r0, (r0 + 90) % 360]) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) l.push([Math.hypot(i / 4 - x0, j / 4 - z0) + (r === r0 ? 0 : 0.6), i / 4, j / 4, r]); l.sort((a, b) => a[0] - b[0]);
  for (const aire of [0.55, 0.25, 0]) for (const [d, x, z, r] of l) { const q = { id: -1, k, x, z, r, p }; if (!PLANTA.dentro(P, x, z) || !adentro(q) || O.some((o) => pisa(q, o, aire))) continue; const F = puntasDe(q); if (E.some((f) => PLANTA.sePisan(F, f, aire * 0.5)) || aMedias(q)) continue; return { ...q, d }; }
  return null;
};
/** Uno que ya está, al girarlo o soltarlo: el lugar libre más cerca, hasta `tope` metros. No se estorba a sí mismo, y no se busca lejos. */
const lugarCerca = (q, tope) => { const n = Math.round(tope * 10), l = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.hypot(i, j) / 10; if (d <= tope) l.push([d, i / 10, j / 10]); } l.sort((a, b) => a[0] - b[0]); for (const [, x, z] of l) { const v = { ...q, x: Math.round((q.x + x) * 100) / 100, z: Math.round((q.z + z) * 100) / 100 }; if (libre(v)) return v; } return null; };
/** Dónde va uno nuevo: en el lugar pedido o cerca; si no se pidió ninguno, al lado de los que ya hay de su tipo. Si en ese piso no entra, prueba en los otros. */
const dondeVa = (k, x = null, z = null, r = null, p = null) => { const ya = GYM.eq.filter((q) => q.k === k).at(-1); const n = p ?? (ya ? pisoDe(ya) : 0); const c = PLANTA.centro(contornoDe(n)); const q = { id: -1, k, x: x ?? ya?.x ?? c.x, z: z ?? ya?.z ?? c.z, r: r ?? ya?.r ?? 0, p: n }; if (libre(q)) return q; for (const i of [n, ...GYM.pisos.map((_, j) => j).filter((j) => j !== n)]) { const l = buscarLugar(k, q.x, q.z, q.r, i); if (l) return l; } return null; };
/** Los que quedaron mal parados después de cambiar el edificio. */
const malParados = () => GYM.eq.filter((q) => !libre(q));
/** Para dónde queda la persona que lo usa. */
const frenteDe = (q) => { const m = EQ.get(q.k); const P = contornoDe(pisoDe(q)); for (const d of [Math.min(m.d / 2 + 0.28, 1.5), m.d / 2 - 0.1, 0.3]) { const [x, z] = giraP(0, d, q.r); if (PLANTA.dentro(P, q.x + x, q.z + z) && PLANTA.alBorde(P, q.x + x, q.z + z) > 0.2) return [q.x + x, q.z + z]; } return [q.x, q.z]; };
/** La superficie que se usa: todos los pisos, sin los huecos. */
const superficie = (p = null) => (p === null ? GYM.pisos.reduce((a, _, i) => a + superficie(i), 0) : PLANTA.area(contornoDe(p)) - huecosDe(p).reduce((a, h) => a + PLANTA.area(h), 0));
const rectangular = (P) => P.length === 4 && PLANTA.paredes(P).every((w) => Math.abs(w.u[0] * w.u[1]) < 0.001);

/* ─── Cambiar el edificio ─── */
/** Deja la planta con el centro en el (0, 0) y anota sus medidas. Lo de adentro acompaña. */
const recentrar = () => { const c = PLANTA.caja(GYM.P); const [dx, dz] = [-(c.x0 + c.x1) / 2, -(c.z0 + c.z1) / 2]; const va = (P) => P.map(([x, z]) => [+(x + dx).toFixed(3), +(z + dz).toFixed(3)]); if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4) { GYM.P = va(GYM.P); for (const p of GYM.pisos) if (p.P) p.P = va(p.P); for (const q of [...GYM.eq, ...GYM.escaleras, ...GYM.columnas, ...GYM.zonas]) { q.x = +(q.x + dx).toFixed(3); q.z = +(q.z + dz).toFixed(3); if (q.Q) q.Q = va(q.Q); } for (const m of GYM.muros) [m.a, m.b] = va([m.a, m.b]); } GYM.ancho = +(c.x1 - c.x0).toFixed(2); GYM.fondo = +(c.z1 - c.z0).toFixed(2); return [dx, dz]; };
/**
 * Prueba un contorno nuevo para la planta, sin cambiar nada. Los entrepisos se recortan si hace falta. Devuelve `{ P, T, pisos }` o `{ pero }`,
 * con el motivo por el que no se puede.
 */
const probarPlanta = (P0, T0) => {
  const { P, T } = PLANTA.alisar(P0, T0); if (!PLANTA.vale(P)) return { pero: 'Así las paredes se cruzan o no queda lugar para pasar.' }; const pisos = [{ ...GYM.pisos[0] }]; const c = PLANTA.caja(P); if (c.x1 - c.x0 > 48 || c.z1 - c.z0 > 36) return { pero: 'Hasta 48 por 36 metros.' };
  for (const q of GYM.pisos.slice(1)) { let Q = q.P; if (!PLANTA.entra(Q, P)) { const R = PLANTA.comun(Q, P); if (R && PLANTA.vale(R, 6) && PLANTA.entra(R, P, 0.03)) Q = R; else for (const w of PLANTA.paredes(P)) { if (Math.abs(w.u[0] * w.u[1]) > 0.001) continue; const eje = Math.abs(w.n[0]) > 0.5 ? 0 : 1; const tocaba = Q.some((p) => (p[eje] - w.a[eje]) * w.n[eje] < -0.01); const adentroDe = P.every((p) => (p[eje] - w.a[eje]) * w.n[eje] > -0.01); if (tocaba && adentroDe) Q = PLANTA.recortar(Q, eje, w.a[eje], w.n[eje] < 0); } if (Q.length < 3 || !PLANTA.vale(Q, 3) || !PLANTA.entra(Q, P, 0.03)) return { pero: 'El entrepiso no entraría: achicalo primero.' }; } pisos.push({ ...q, P: Q }); }
  if (!T.some((t) => t.e !== undefined)) T[T.length - 1] = { ...T[T.length - 1], e: 0.5 }; if (!T.some((t) => t.c)) T[0] = { ...T[0], c: 1 }; return { P, T, pisos };
};
/** Cuando una pared que tenía pegado el entrepiso se corre, el entrepiso la sigue. */
const pegados = (P0, i, d) => { const w = PLANTA.paredes(P0)[i]; return GYM.pisos.map((q) => { if (!q.P) return q; let Q = q.P; for (const e of PLANTA.paredes(q.P)) if ([e.a, e.b].every((p) => Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]) < 0.06) && e.n[0] * w.n[0] + e.n[1] * w.n[1] > 0.99) { const R = PLANTA.correr(Q, e.i, d); if (PLANTA.vale(R, 3)) Q = R; } return { ...q, P: Q }; }); };
/** Cambia la planta de verdad. Devuelve `{ pero }` o cuánto se corrió todo al volver a centrarse. */
const ponerPlanta = (P0, T0, pisos0 = null) => { const antes = GYM.pisos; if (pisos0) GYM.pisos = pisos0; const r = probarPlanta(P0, T0); if (r.pero) { GYM.pisos = antes; return r; } Object.assign(GYM, r); return { corrido: recentrar() }; };
const probarPiso = (Q0) => { const { P: Q } = PLANTA.alisar(Q0); if (!PLANTA.vale(Q, 3)) return { pero: 'Así los bordes se cruzan o no queda lugar para pasar.' }; if (!PLANTA.entra(Q, GYM.P)) return { pero: 'El entrepiso tiene que quedar adentro de la planta.' }; return { P: Q }; };
/** Agranda o achica todo en un eje, con lo de adentro en proporción. */
const escalar = (eje, medida) => { const c = PLANTA.caja(GYM.P); const f = medida / (eje ? c.z1 - c.z0 : c.x1 - c.x0); const va = (P) => P.map((p) => p.map((v, k) => (k === eje ? +(v * f).toFixed(3) : v))); const k = eje ? 'z' : 'x'; const L0 = PLANTA.paredes(GYM.P).map((w) => w.L); Object.assign(GYM, { P: va(GYM.P), pisos: GYM.pisos.map((q) => (q.P ? { ...q, P: va(q.P) } : q)) }); const W = PLANTA.paredes(GYM.P); GYM.T = GYM.T.map((t, i) => (t.v ? { ...t, v: t.v.map((o) => ({ ...o, k: +((o.k * W[i].L) / L0[i]).toFixed(3) })) } : t)); for (const e of GYM.escaleras) { e[k] = +(e[k] * f).toFixed(3); Object.assign(e, imanEsc(e)); } for (const c of GYM.columnas) { c[k] = +(c[k] * f).toFixed(3); Object.assign(c, imanCol(c, true)); } for (const m of GYM.muros) { const l0 = ejeMuro(m).L; [m.a, m.b] = va([m.a, m.b]); if (m.v) m.v = m.v.map((o) => ({ ...o, k: +((o.k * ejeMuro(m).L) / l0).toFixed(3) })); } for (const z of GYM.zonas) { if (z.Q) { Object.assign(z, desnivelEn({ ...z, Q: va(z.Q) })); continue; } if (z.dn) { if ((LADOS_Z[z.l][1] ? 1 : 0) === eje) z.f = +(z.f * f).toFixed(2); continue; } const m = eje ? 'd' : 'w'; if (z[m] < medida / f - 0.05) continue; z[k] = +(z[k] * f).toFixed(3); z[m] = Math.min(ZONA.max, Math.max(ZONA.min, +(z[m] * f).toFixed(2))); } recentrar(); };
/** El largo de una pared, escrito: se corre la que sigue, o la anterior si esa es la que está libre. */
const largar = (P, i, L) => { const W = PLANTA.paredes(P); const n = P.length; const w = W[i]; const v = W[(i + 1) % n]; const recta = Math.abs(w.u[0] * v.u[0] + w.u[1] * v.u[1]) < 0.02; if (recta) return PLANTA.correr(P, (i + 1) % n, L - w.L); const Q = P.map((p) => [...p]); Q[(i + 1) % n] = [+(w.a[0] + w.u[0] * L).toFixed(3), +(w.a[1] + w.u[1] * L).toFixed(3)]; return Q; };
/** Cómo se llama una pared, por el lado para el que da. */
const nombrePared = (w) => (w.n[1] > 0.9 ? 'Pared del fondo' : w.n[1] < -0.9 ? 'Pared del frente' : w.n[0] > 0.9 ? 'Pared izquierda' : w.n[0] < -0.9 ? 'Pared derecha' : 'Pared en diagonal');
/** Suma un piso arriba del último, con ese contorno. */
const sumarPiso = (P) => { GYM.pisos.push({ P }); return GYM.pisos.length - 1; };
/** Saca un piso con lo que tiene: sus equipos, sus ventanas, espejos y columnas, y las escaleras que iban o salían de él. */
const sacarPiso = (p) => { GYM.pisos.splice(p, 1); const baja = (l) => l.filter((q) => pisoDe(q) !== p).map((q) => (pisoDe(q) > p ? { ...q, p: q.p - 1 } : q)); GYM.eq = baja(GYM.eq); GYM.columnas = baja(GYM.columnas); GYM.zonas = baja(GYM.zonas); GYM.muros = baja(GYM.muros); GYM.T = GYM.T.map(({ v = [], ...t }) => ({ ...t, ...PLANTA.colgando(baja(v)) })); GYM.escaleras = GYM.escaleras.filter((e) => e.p !== p && e.p !== p - 1).map((e) => (e.p > p ? { ...e, p: e.p - 1 } : e)); };
/** A los pisos que no se llega por ninguna escalera. */
const sinLlegar = () => GYM.pisos.map((_, p) => p).filter((p) => p && !GYM.escaleras.some((e) => e.p === p - 1));

/** Los entrepisos para empezar, a la medida de esta planta. Solo los que entran. */
const ENTREPISOS = [
  ['fondo', 'Al fondo', (c) => PLANTA.recortar(GYM.P, 1, PLANTA.rd(c.z0 + (c.z1 - c.z0) * 0.42))],
  ['lado', 'A un costado', (c) => PLANTA.recortar(GYM.P, 0, PLANTA.rd(c.x0 + (c.x1 - c.x0) * 0.38))],
  ['ele', 'En L', (c) => { const [x, z] = [PLANTA.rd(c.x0 + (c.x1 - c.x0) * 0.32), PLANTA.rd(c.z0 + (c.z1 - c.z0) * 0.38)]; return [[c.x0, c.z0], [c.x1, c.z0], [c.x1, z], [x, z], [x, c.z1], [c.x0, c.z1]]; }],
  ['balcon', 'En U', (c) => { const [w, d] = [c.x1 - c.x0, c.z1 - c.z0]; const [x0, x1, z] = [PLANTA.rd(c.x0 + w * 0.24), PLANTA.rd(c.x1 - w * 0.24), PLANTA.rd(c.z0 + d * 0.32)]; return [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [x1, c.z1], [x1, z], [x0, z], [x0, c.z1], [c.x0, c.z1]]; }],
  ['entero', 'Todo el piso', () => GYM.P.map((p) => [...p])],
].map(([k, n, f]) => ({ k, n, de: () => { const Q = f(PLANTA.caja(GYM.P)); return PLANTA.vale(Q, 3) && PLANTA.entra(Q, GYM.P, 0.03) ? Q : null; } }));

/** Todo lo que hace falta para dibujarlo. */
const edificio = () => { const H = altoPiso(); const p = puertaDe(); return { P: GYM.P, T: GYM.T, color: GYM.color, mats: GYM.pisos.map((q) => materialDe(q.mat)), zonas: GYM.zonas.map((z) => ({ ...z, m: materialDe(z.dn ? z.m ?? GYM.pisos[0].mat : z.m), acceso: accesoDe(z), ...(z.dn ? { forma: formaDesnivel(z) } : {}) })), alto: GYM.alto, A: altoTotal(), puerta: { i: p.i, k: p.k, an: p.an }, carteles: PLANTA.paredes(GYM.P).map(cartelEn), muros: GYM.muros.map(muroParaVer), columnas: GYM.columnas.map((c) => ({ ...c, y: alturaDe(c.p), hasta: techoCol(c) })), niveles: GYM.pisos.slice(1).map((q, i) => ({ p: i + 1, y: alturaDe(i + 1), P: q.P, huecos: huecosDe(i + 1), barandas: barandasDe(i + 1), columnas: columnasDe(i + 1) })), escaleras: GYM.escaleras.map((e) => ({ ...e, y: alturaDe(e.p), H, ...ESCAL.med(e), queda: quedaEsc(e) })) }; };
/** Lo guardado con una versión anterior: sin columnas sueltas o, más atrás, cuando el salón era un rectángulo con una puerta adelante. */
const alDia = (o) => { if (o.P) return { columnas: [], zonas: [], muros: [], color: null, ...o }; const [w, d] = [o.ancho ?? 13, o.fondo ?? 9.5]; const P = PLANTA.FORMAS.rect.p(w, d); const T = [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'liso', e: Math.max(0.05, Math.min(0.95, (w / 2 - (o.puerta ?? 0)) / w)) }, { t: 'espejo' }]; const { puerta, ...r } = o; return { ...r, P, T, pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], color: null, ancho: w, fondo: d }; }; // eslint-disable-line no-unused-vars
