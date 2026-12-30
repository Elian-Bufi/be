/*
 * Qué se puede hacer en un salón, cómo se adapta un plan a él y qué pasa en la hora pico. Todo son cuentas: no dibuja nada.
 */
/** Lo que da el salón: cada cosa, con los equipos que la tienen. */
const loQueHay = (eq = GYM.eq) => { const r = new Map(); for (const q of eq) for (const c of EQ.get(q.k).da) { if (!r.has(c)) r.set(c, []); r.get(c).push(q); } return r; };
/** Las formas de hacer un ejercicio en este salón. Vacío: acá no se puede. `null`: BE no dice con qué se hace. */
const formasDe = (n, hay) => { const N = NECESITA_DE.get(n); return N === null || N === undefined ? null : N.filter((l) => l.every((c) => hay.has(c))); };
const sePuede = (n, hay) => { const f = formasDe(n, hay); return f === null ? null : f.length > 0; };
/** Lo que en un gimnasio se hace en un lugar que BE no nombra: caminar, en la cinta; el remo a un brazo, apoyado en un banco. */
const MEJOR_EN = { Caminata: ['cinta'], 'Remo con mancuerna a un brazo': ['banco', 'banco-reg'] };
/** Dónde se hace: los equipos del primer pedido de cada forma. Sin equipo, `null`: en cualquier claro del piso. */
const dondeSeHace = (n, hay) => {
  const con = formasDe(n, hay) ?? []; if (con.length) for (const k of MEJOR_EN[n] ?? []) { const eq = [...new Set([...hay.values()].flat())].filter((q) => q.k === k); if (eq.length) return { con: [], eq }; }
  const l = con.filter((q) => q.length); if (!l.length) return null; const eq = []; for (const f of l) for (const q of hay.get(f[0])) if (!eq.includes(q)) eq.push(q); return { con: l[0], eq };
};
/** Qué le falta a un ejercicio, por la forma que está más cerca. */
const leFalta = (n, hay) => { const N = NECESITA_DE.get(n); if (!N) return []; return N.map((l) => l.filter((c) => !hay.has(c))).sort((a, b) => a.length - b.length)[0] ?? []; };
/** Qué equipo trae lo que falta. */
const quienTrae = (c) => EQUIPOS.filter((q) => q.da.includes(c)).sort((a, b) => a.w * a.d - b.w * b.d);

/** Todo el catálogo contra el salón: lo que se puede, lo que no, y por músculo. */
const alcance = (eq = GYM.eq) => {
  const hay = loQueHay(eq);
  const [si, no, nose] = [[], [], []];
  for (const x of EJERCICIOS) { const p = sePuede(x[0], hay); (p === null ? nose : p ? si : no).push(x); }
  const zonas = {};
  for (const [l, k] of [[si, 'si'], [no, 'no']]) for (const x of l) for (const [z, v] of Object.entries(x[5])) if (v === 1) (zonas[z] ??= { si: 0, no: 0 })[k]++;
  return { hay, si, no, nose, zonas };
};
/** Qué conviene sumar: cada equipo que no está, por cuántos ejercicios abre. `abre` son los que hoy no se pueden y con él sí. */
const convieneSumar = (A = alcance()) => EQUIPOS.filter((q) => !GYM.eq.some((x) => x.k === q.k)).map((q) => { const hay = new Map(A.hay); for (const c of q.da) if (!hay.has(c)) hay.set(c, []); const abre = A.no.filter((x) => sePuede(x[0], hay)); return { q, abre, zonas: [...new Set(abre.flatMap((x) => Object.keys(x[5]).filter((z) => x[5][z] === 1)))] }; }).filter((x) => x.abre.length).sort((a, b) => b.abre.length - a.abre.length || a.q.w * a.q.d - b.q.w * b.q.d);

const SIN_CARGA = new Set(['banco', 'bancoi', 'cajon', 'colchoneta', 'dominadas', 'paralelas', 'banda', 'rueda', 'pelota', 'soga', 'anillas', 'hiper', 'cinta', 'bici', 'eliptico', 'escaladora', 'remoerg', 'esqui', 'calle', 'pileta', 'cuerdas']);
const llevaCarga = (n) => !!NECESITA_DE.get(n)?.some((l) => l.some((c) => !SIN_CARGA.has(c)));
/** De qué tipo es: no se cambia fuerza por un estiramiento, ni un ejercicio con control por un salto. */
const TIPOS_EJ = [['estira', /^estiramiento|movilidad|rotación torácica|libro abierto|^postura|ángeles en la pared|retracción|círculos/i], ['salto', /salto|saltar|burpee|arranque|envión|cargada|swing|push press|thruster|wall ball|lanzamiento/i], ['mentón', /al mentón/i], ['quieto', /plancha (sobre|lateral|alta|copenhague)|isométrica|hollow|l-sit/i]];
const tipoEj = (n) => TIPOS_EJ.find(([, r]) => r.test(n))?.[0] ?? 'fuerza';
/** Los que piden mucha técnica o mucha fuerza relativa: quedan al final, salvo que el del plan también lo sea. */
const EXIGE = /pistol|muscle-up|nórdico|parada de manos|copenhague|l-sit|cosaca|turca|overhead|dominadas con agarre|^dominadas$|pica|renegado/i;
/** Los que un entrenador cambia uno por otro sin pensarlo, aunque se llamen distinto. */
const FAMILIAS_EJ = [/hip thrust|puente de glúteos/i, /jalón|dominadas/i, /press de (banca|pecho)|flexiones de brazos/i, /zancada|estocada|búlgara|subidas al cajón/i, /curl femoral|curl nórdico/i];
const raices = (n) => new Set(n.toLowerCase().split(/[^a-záéíóúñü]+/).filter((q) => q.length > 3 && !/^(con|para|sobre|desde|entre|brazos?|m[aá]quina|polea|barra|mancuernas?|banco|agarre|peso|smith)$/.test(q)).map((q) => q.slice(0, 5)));
/** Los que más se parecen a un ejercicio, entre los que acá se pueden: los mismos músculos con el mismo peso y, mejor, el mismo gesto. */
const parecidosAca = (n, hay, cuantos = 4, menos = new Set()) => {
  const x = EJ.get(n);
  if (!x) return [];
  const de = tipoEj(n);
  // El cardio no va por músculos: se cambia por otro cardio.
  if (x[1] === 'Cardio') return EJERCICIOS.filter((y) => y[0] !== n && y[1] === 'Cardio' && y[6] && !menos.has(y[0]) && sePuede(y[0], hay) && (tipoEj(y[0]) === 'salto') === (de === 'salto')).slice(0, cuantos);
  const rz = raices(n);
  const fam = FAMILIAS_EJ.find((r) => r.test(n));
  return EJERCICIOS.filter((y) => y[0] !== n && y[6] && !menos.has(y[0]) && sePuede(y[0], hay) && (tipoEj(y[0]) === 'estira') === (de === 'estira') && Object.keys(x[5]).some((k) => x[5][k] === 1 && y[5][k] === 1)).map((y) => {
    const z = [...new Set([...Object.keys(x[5]), ...Object.keys(y[5])])];
    const [mn, mx] = [Math.min, Math.max].map((f) => z.reduce((a, k) => a + f(x[5][k] ?? 0, y[5][k] ?? 0), 0));
    // Si el del plan lleva carga, el que lo reemplaza también: una sentadilla con barra no se cambia por un salto.
    const conCarga = llevaCarga(n) === llevaCarga(y[0]) ? 1.8 : 0;
    const cerca = Math.min(0.75, [...raices(y[0])].filter((q) => rz.has(q)).length * 0.25) + (fam?.test(y[0]) ? 0.6 : 0);
    const baja = (tipoEj(y[0]) === de ? 0 : 3) + (EXIGE.test(y[0]) && !EXIGE.test(n) ? 1.6 : 0) + (y[1] ? 0 : 0.4);
    return [y, (mn / mx) * 3 + (y[3] === x[3] ? 1.5 : 0) + conCarga + cerca - baja];
  }).filter((q) => q[1] > 0.8).sort((a, b) => b[1] - a[1]).slice(0, cuantos).map((q) => q[0]);
};
/** Un plan en este salón: qué va igual, qué hay que cambiar y por cuál. `cambios` son los que ya eligió el profesional. */
const planAca = (plan, hay, cambios = {}) => plan.sesiones.map((s) => { const usados = new Set(s.ejercicios.flatMap((x) => [x.n, cambios[x.n] ?? x.n])); return { ...s, ejercicios: s.ejercicios.map((x) => { const n = cambios[x.n] ?? x.n; const p = sePuede(n, hay); const y = { ...x, n, era: cambios[x.n] ? x.n : null, puede: p }; if (p === false) { y.falta = leFalta(n, hay); y.otros = parecidosAca(n, hay, 3, usados); } return y; }) }; });

/* ─── La hora pico ─── */
/** Azar con semilla: la misma simulación da siempre lo mismo, y dos salones se comparan con la misma gente. */
const azar = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Los segundos que lleva cada ejercicio, con sus descansos: la misma cuenta del editor de BE, ya hecha. */
const cuantoLleva = (s) => s.ejercicios.map((x) => [x.n, x.seg]);
const SESIONES_MUESTRA = SESIONES.filter((s) => s.ejercicios.length > 2);
/**
 * `gente` personas llegan repartidas en `llegan` minutos, cada una con su sesión. Hacen lo que está libre; si todo lo que les queda
 * está ocupado, esperan. Con `fijo`, respetan el orden del plan. Devuelve lo que hizo cada una y el uso de cada equipo.
 */
const simular = ({ gente = 30, llegan = 60, fijo = false, semilla = 7, eq = GYM.eq, armadas = new Map() } = {}) => {
  const hay = loQueHay(eq);
  const r = azar(semilla);
  const lugares = new Map(eq.map((q) => [q.id, Array(EQ.get(q.k).gente).fill(0)]));
  const uso = new Map(eq.map((q) => [q.id, { ocupado: 0, espera: 0, vez: 0, cola: 0 }]));
  const puerta = [...entrada(0.5), 0]; const caja = PLANTA.caja(GYM.P); const centro = PLANTA.centro(GYM.P);
  /** Un lugar cualquiera de la planta baja, para lo que se hace sin equipo. */
  const alAzar = () => { for (let i = 0; i < 14; i++) { const [x, z] = [caja.x0 + (caja.x1 - caja.x0) * (0.2 + r() * 0.6), caja.z0 + (caja.z1 - caja.z0) * (0.3 + r() * 0.5)]; if (PLANTA.dentro(GYM.P, x, z) && PLANTA.alBorde(GYM.P, x, z) > 0.6) return [x, z, 0]; } return [centro.x, centro.z, 0]; };
  // Cada sesión se acomoda al salón una sola vez.
  const acomoda = (s) => {
    const dur = cuantoLleva(s);
    const usados = new Set(s.ejercicios.map((x) => x.n));
    return dur.map(([n, d]) => { let k = n; if (!sePuede(n, hay)) { k = parecidosAca(n, hay, 1, usados)[0]?.[0] ?? null; if (k) usados.add(k); } return k && { n: k, d, eq: dondeSeHace(k, hay)?.eq ?? null }; }).filter(Boolean);
  };
  const L = Array.from({ length: gente }, (_, i) => {
    const s = SESIONES_MUESTRA[Math.floor(r() * SESIONES_MUESTRA.length)];
    if (!armadas.has(s)) armadas.set(s, acomoda(s));
    const l = [...armadas.get(s)];
    const llega = r() * llegan * 60;
    return { i, l, t: llega, llega, tramos: [], espera: 0, en: puerta, piso: alAzar() };
  });
  const cola = [...L];
  let guarda = 0;
  while (cola.length && guarda++ < 60000) {
    cola.sort((a, b) => a.t - b.t || a.i - b.i);
    const p = cola.shift();
    if (!p.l.length) { p.fin = p.t; continue; }
    const mira = fijo ? p.l.slice(0, 1) : p.l;
    let va = null;
    let pronto = Infinity;
    let porCual = null;
    for (const x of mira) {
      if (!x.eq) { va ??= { x, q: null }; continue; }
      let mejor = null;
      for (const q of x.eq) { const c = lugares.get(q.id); const k = c.indexOf(Math.min(...c)); if (c[k] <= p.t) { const d = lejosDe(p.en, q); if (!mejor || d < mejor.d) mejor = { q, k, d }; } else if (c[k] < pronto) { pronto = c[k]; porCual = q; } }
      if (mejor) { va = { x, ...mejor }; break; }
    }
    if (!va) {
      const falta = pronto - p.t + 1;
      p.espera += falta;
      const u = uso.get(porCual.id);
      u.espera += falta;
      if (p.espero !== porCual.id) { u.cola++; p.espero = porCual.id; }
      p.tramos.push({ a: p.t, b: pronto + 1, e: 2, en: p.en, q: porCual.id });
      p.t = pronto + 1;
      cola.push(p);
      continue;
    }
    p.espero = null;
    const en = va.q ? [...frenteDe(va.q), pisoDe(va.q)] : p.piso;
    const camina = Math.max(4, (Math.hypot(en[0] - p.en[0], en[1] - p.en[1]) + Math.abs(en[2] - p.en[2]) * 14) / 1.1 + 6);
    p.tramos.push({ a: p.t, b: p.t + camina, e: 3, de: p.en, en });
    const ini = p.t + camina;
    p.tramos.push({ a: ini, b: ini + va.x.d, e: 1, en, q: va.q?.id ?? null, n: va.x.n, lugar: va.k ?? 0 });
    if (va.q) { lugares.get(va.q.id)[va.k] = ini + va.x.d; const u = uso.get(va.q.id); u.ocupado += va.x.d; u.vez++; }
    p.en = en;
    p.t = ini + va.x.d;
    p.l.splice(p.l.indexOf(va.x), 1);
    cola.push(p);
  }
  const fin = Math.max(...L.map((p) => p.fin ?? p.t), 1);
  const E = L.reduce((a, p) => a + p.espera, 0) / Math.max(1, gente);
  // Por tipo de equipo: dos racks son «los racks».
  // El uso se mide en una ventana fija: la hora en que llegan y los 45 minutos que siguen.
  const H = (llegan + 45) * 60;
  const adentroDe = new Map(eq.map((q) => [q.id, 0]));
  for (const p of L) for (const t of p.tramos) if (t.e === 1 && t.q !== null) adentroDe.set(t.q, adentroDe.get(t.q) + Math.max(0, Math.min(t.b, H) - t.a));
  const tipos = {};
  for (const q of eq) { const u = uso.get(q.id); const t = (tipos[q.k] ??= { k: q.k, hay: 0, enH: 0, ocupado: 0, espera: 0, cola: 0, vez: 0 }); t.hay++; t.enH += adentroDe.get(q.id); for (const c of ['ocupado', 'espera', 'cola', 'vez']) t[c] += u[c]; }
  for (const t of Object.values(tipos)) t.uso = t.enH / (H * t.hay * EQ.get(t.k).gente || 1);
  return { gente: L, uso, tipos: Object.values(tipos).sort((a, b) => b.espera - a.espera || b.uso - a.uso), fin, H, esperaMedia: E, conEspera: L.filter((p) => p.espera > 60).length, dura: L.reduce((a, p) => a + (p.fin - p.llega), 0) / Math.max(1, gente), pico: Math.max(...Array.from({ length: Math.ceil(fin / 60) }, (_, m) => L.filter((p) => p.llega <= m * 60 && p.fin > m * 60).length)) };
};
/** Varias corridas con gente distinta, para no decir como cierto lo que fue un golpe de suerte. `una` es la que más se parece al promedio: es la que se muestra. */
const simularVarias = (o, veces = 7) => {
  const armadas = new Map(); const l = Array.from({ length: veces }, (_, i) => simular({ ...o, armadas, semilla: 11 + i * 17 })); const m = (f) => l.reduce((a, q) => a + f(q), 0) / veces; const E = m((q) => q.esperaMedia); const lejos = (q) => Math.abs(q.esperaMedia - E); const orden = l.map((q) => q.esperaMedia).sort((a, b) => a - b);
  const tipos = Object.values(l.flatMap((q) => q.tipos).reduce((a, t) => { const x = (a[t.k] ??= { k: t.k, hay: t.hay, espera: 0, cola: 0, uso: 0 }); for (const c of ['espera', 'cola', 'uso']) x[c] += t[c] / veces; return a; }, {})).sort((a, b) => b.espera - a.espera || b.uso - a.uso);
  return { una: l.reduce((a, q) => (lejos(q) < lejos(a) ? q : a)), espera: E, min: orden[0], max: orden.at(-1), conEspera: m((q) => q.conEspera), dura: m((q) => q.dura), pico: m((q) => q.pico), tipos };
};
/** Qué cambia si se suma uno más: la misma gente, con ese equipo puesto en el lugar donde entraría. `null` si no entra. */
const conUnoMas = (o, k) => { const l = dondeVa(k); return l && simularVarias({ ...o, eq: [...GYM.eq, { id: 1e6, k, x: l.x, z: l.z, r: l.r, p: l.p }] }); };
