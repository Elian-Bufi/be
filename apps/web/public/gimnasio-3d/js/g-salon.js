/*
 * El salón como dato: qué hay, dónde y para dónde mira. No dibuja nada. La forma del edificio y qué entra en cada lugar está en g-edificio.js.
 * Las medidas, en metros; el centro es el (0, 0), el fondo está en −Z. Cada equipo sabe en qué piso está (`p`; sin nada, la planta baja).
 */
const GYM = { modelo: 'club', nombre: 'Gimnasio Avellaneda', ancho: 18, fondo: 13, alto: 3.7, noche: 1, acento: '#27d5f9', marco: 'grafito', P: null, T: null, pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], color: null, eq: [] };
let PROX_ID = 1;
/** El número del próximo equipo. Sale siempre de lo que hay puesto y nunca baja mientras la página está abierta: con dos equipos del mismo número, el salón no se puede guardar. */
const numerar = () => { PROX_ID = Math.max(PROX_ID, ...GYM.eq.map((q) => q.id + 1)); };
/** Cambia lo que hay puesto por otro salón. Todo lo que lo reemplaza pasa por acá: abrirlo, deshacer, lo que llega de BE, empezar desde uno armado. */
const ponerSalon = (s) => { Object.assign(GYM, s); numerar(); };
const rad = (g) => (g * Math.PI) / 180;
/**
 * Acomoda los equipos de un piso. Si es un rectángulo libre, en filas por grupo: la primera contra el fondo y después de a dos, espalda con
 * espalda, con pasillos. Si tiene otra forma, primero contra las paredes, mirando hacia adentro, y lo que sobra en el medio.
 */
const acomodar = (todo) => { const quietos = todo.filter((q) => esMueble(q.k)); const lista = todo.filter((q) => !esMueble(q.k)); if (!quietos.length) return acomodarEq(lista); const era = GYM.eq; GYM.eq = quietos; try { return [...quietos, ...GYM.pisos.flatMap((_, p) => { const l = lista.filter((q) => pisoDe(q) === p); return l.length ? contraParedes(l, contornoDe(p), p) : []; })]; } finally { GYM.eq = era; } };
const acomodarEq = (lista) => GYM.pisos.flatMap((_, p) => { const l = lista.filter((q) => pisoDe(q) === p); if (!l.length) return []; const P = contornoDe(p); const c = PLANTA.caja(P); const suyas = GYM.columnas.filter((q) => q.p === p).length; return rectangular(P) && estorbos(p).length === suyas && !zonasEn(p).some(esTarima) ? (suyas ? sinPisarlas(enFilas(l, c, p), p) : enFilas(l, c, p)) : contraParedes(l, P, p); });
/** En filas, los que cayeron sobre una columna se corren al lugar libre más cercano. */
const sinPisarlas = (l, p) => { const antes = GYM.eq; try { GYM.eq = [...antes.filter((q) => pisoDe(q) !== p), ...l]; for (const q of l) { if (libre(q)) continue; GYM.eq = GYM.eq.filter((o) => o !== q); const b = buscarLugar(q.k, q.x, q.z, q.r, p); GYM.eq.push(b ? { ...q, x: b.x, z: b.z, r: b.r } : q); } return GYM.eq.filter((q) => pisoDe(q) === p); } finally { GYM.eq = antes; } };
const ORDEN_EQ = ['Peso libre', 'Poleas', 'Torso', 'Piernas', 'Funcional', 'Cardio'];
const enFilas = (lista, c, p) => {
  const [AN, FO] = [c.x1 - c.x0, c.z1 - c.z0]; const [cx, cz] = [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2];
  const l = [...lista].sort((a, b) => ORDEN_EQ.indexOf(EQ.get(a.k).g) - ORDEN_EQ.indexOf(EQ.get(b.k).g)); const filas = [];
  for (const q of l) { const m = EQ.get(q.k); const largo = m.d > 3.5; const w = largo ? m.d : m.w; const d = largo ? m.w : m.d; let f = filas.find((x) => x.usado + w + 0.55 <= AN - 0.6 && Math.abs(x.d - d) < 1.1); if (!f) filas.push((f = { usado: 0, d: 0, l: [] })); f.l.push({ q, w, d, largo }); f.usado += w + 0.55; f.d = Math.max(f.d, d); }
  let z = cz - FO / 2 + 0.25;
  filas.forEach((f, i) => { const mira = i % 2 ? 180 : 0; const aire = f.l.length > 1 ? Math.min(0.9, (AN - 0.6 - f.usado + 0.55) / (f.l.length - 1)) : 0; let x = cx - (f.usado - 0.55 + aire * (f.l.length - 1)) / 2; for (const t of f.l) { Object.assign(t, { x: Math.round((x + t.w / 2) * 20) / 20, z: Math.round((mira ? z + f.d - t.d / 2 : z + t.d / 2) * 20) / 20, r: t.largo ? 90 : mira }); x += t.w + 0.55 + aire; } z += f.d + (i % 2 ? 0.2 : 1.35); });
  return filas.flatMap((f) => f.l.map((t) => ({ ...t.q, x: t.x, z: t.z, r: t.r, p })));
};
const contraParedes = (lista, P, p) => {
  const antes = GYM.eq; const l = [...lista].sort((a, b) => ORDEN_EQ.indexOf(EQ.get(a.k).g) - ORDEN_EQ.indexOf(EQ.get(b.k).g) || EQ.get(b.k).w - EQ.get(a.k).w); GYM.eq = antes.filter((q) => pisoDe(q) !== p || esMueble(q.k)); const W = PLANTA.paredes(P).sort((a, b) => b.L - a.L); const lugar = W.map(() => 0.35);
  try {
    for (const q of l) {
      const m = EQ.get(q.k); let va = null; W.some((w, i) => { const r = (Math.round((Math.atan2(w.n[0], w.n[1]) * 180) / Math.PI) + 360) % 360; for (let k = lugar[i] + m.w / 2; k < w.L - m.w / 2 - 0.3; k += 0.2) { const d = m.d / 2 + 0.12; const t = { ...q, x: +(w.a[0] + w.u[0] * k + w.n[0] * d).toFixed(2), z: +(w.a[1] + w.u[1] * k + w.n[1] * d).toFixed(2), r, p }; if (libre(t)) { va = t; lugar[i] = k + m.w / 2 + 0.45; return true; } } return false; });
      if (!va) { const c = PLANTA.centro(P); const b = buscarLugar(q.k, c.x, c.z, 0, p); va = b ? { ...q, x: b.x, z: b.z, r: b.r, p } : q; } GYM.eq.push(va);
    }
    return GYM.eq.filter((q) => pisoDe(q) === p && !esMueble(q.k));
  } finally { GYM.eq = antes; }
};

/* Los salones para empezar. Cada renglón: equipo, x, z y para dónde mira (0 hacia la entrada, 90 a la derecha, 180 al fondo, 270 a la izquierda). */
const MODELOS = [
  { k: 'club', n: 'Gimnasio Avellaneda', t: 'Club de dos pisos', d: 'doble altura, entrepiso de cardio y una escalera a la vista', ancho: 22, fondo: 16, P: PLANTA.FORMAS.rect.p(22, 16), T: [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'vidrio', e: 0.5 }, { t: 'espejo' }], pisos: [[[-11, -8], [11, -8], [11, -2.6], [-5.2, -2.6], [-5.2, 8], [-11, 8]]], escaleras: [{ id: 1, t: 'recta', x: -3.6, z: 0.76, r: 0, p: 0 }],
    // Las tomas de cada piso: en computadora y en teléfono.
    tomas: [[{ de: [9.6, 5.9, 6.7], a: [-4.4, 1.9, -3.5], fov: 54 }, { de: [6.6, 5.6, 7.2], a: [-1.6, 2.1, -3.2], fov: 72 }], [{ de: [-7.7, 5.75, 7.2], a: [1.4, 4.35, -5.8], fov: 56 }, { de: [-7.4, 5.8, 6.4], a: [-0.6, 4.4, -5.6], fov: 72 }]], eq: `
    rack -9.7 -7.0 0, rack -7.2 -7.0 0, rack -4.7 -7.0 0, rack -2.2 -7.0 0, press-banca 0.35 -6.9 0, press-banca 2.85 -6.9 0, smith 5.35 -7.1 0, hip 7.4 -6.95 0, barras 9.6 -7.4 0,
    plataforma -8.3 -4.4 0, plataforma -5.7 -4.4 0, prensa -2.2 -4.1 0, hack -0.45 -4.2 0, pendulo 1.45 -4.15 0, cuadriceps 3.5 -4.1 0, femoral-sentado 5.0 -4.15 0, aductores 6.75 -4.1 0, gemelos-pie 8.4 -4.1 0, patada 9.8 -4.1 0,
    mancuernero -10.5 -1.2 90, mancuernero -10.5 1.4 90, mancuernero -10.5 4.0 90, kettlebells -10.6 6.3 90, banco-reg -8.3 -1.9 90, banco-reg -8.3 -0.7 90, banco-reg -8.3 0.5 90, banco -8.3 1.8 90, banco -8.3 3.0 90, banco -8.3 4.2 90,
    jalon -1.3 -1.0 0, remo-bajo 0.15 -0.7 0, pecho 1.7 -1.05 0, contractora 3.4 -1.1 0, hombros 5.1 -1.1 0, remo-maquina 6.7 -1.05 0, laterales 8.2 -1.2 0, poleas 10.3 1.3 270,
    piso -0.5 3.4 0, plataforma 2.5 3.3 0, plataforma 5.3 3.3 0, cajon 7.5 2.7 0, cajon 7.5 3.6 0, balones 10.6 4.6 270, trineo 6.4 6.7 90,
    cinta -1.9 -3.95 180 1, cinta -0.7 -3.95 180 1, cinta 0.5 -3.95 180 1, cinta 1.7 -3.95 180 1, cinta 2.9 -3.95 180 1, eliptico 4.2 -3.9 180 1, eliptico 5.2 -3.9 180 1, escaladora 6.4 -3.7 180 1, escaladora 7.6 -3.7 180 1,
    torre -10.2 -7.2 0 1, asistidas -8.6 -7.1 0 1, biceps -7.0 -7.2 0 1, triceps -5.6 -7.2 0 1, abdominales -4.2 -7.2 0 1, hiper -2.9 -7.1 0 1, femoral-acostado -1.6 -6.95 0 1, gemelos-sentado -0.4 -7.2 0 1, esqui 0.8 -7.3 0 1, remo-erg 2.0 -6.78 0 1, remo-erg 3.0 -6.78 0 1, remo-erg 4.0 -6.78 0 1,
    bici -6.3 -1.7 270 1, bici -6.3 -0.8 270 1, bici -6.3 0.1 270 1, bici -6.3 1.0 270 1, piso -9.4 -0.2 90 1, piso -9.4 2.9 90 1, piso -9.4 6.0 90 1` },
  { k: 'barrio', n: 'Gimnasio Avellaneda', t: 'Gimnasio de barrio', d: 'peso libre contra el espejo, máquinas en el centro y cardio frente a la ventana', ancho: 18, fondo: 13, puerta: 6.4, cuelga: '2 ventana 8.6 2.6 1.5 1, 2 ventana 11.9 2.6 1.5 1, 2 ventana 15.2 2.6 1.5 1, 0 ventana 2.85 3.4 0.7 2.6, 0 ventana 15.15 3.4 0.7 2.6', eq: `
    rack -6.85 -5.45 0, rack -4.3 -5.45 0, press-banca -1.75 -5.35 0, press-banca 0.8 -5.35 0, smith 3.35 -5.6 0, hip 5.4 -5.45 0,
    mancuernero -8.5 -2.95 90, mancuernero -8.5 -0.4 90, kettlebells -8.6 1.7 90, torre -8.25 3.5 90, hiper -8.1 5.4 90,
    banco-reg -6.3 -3.3 90, banco-reg -6.3 -2.05 90, banco -6.3 -0.75 90, banco -6.3 0.5 90,
    prensa -3.75 -2.3 180, hack -1.95 -2.15 180, remo-bajo -0.45 -2.25 180, remo-maquina 0.95 -1.85 180, aductores 2.6 -1.8 180, abdominales 4.15 -1.75 180,
    cuadriceps -3.95 0.1 0, femoral-sentado -2.45 0.15 0, pecho -0.9 0.1 0, contractora 0.8 0.05 0, hombros 2.45 0.05 0, jalon 4.05 0.1 0,
    cinta 7.75 -4.85 270, cinta 7.75 -3.65 270, cinta 7.75 -2.45 270, bici 8.1 -1.35 270, bici 8.1 -0.45 270, eliptico 7.8 0.55 270,
    poleas 8.3 3.1 270, plataforma -4.75 3.15 0, piso 0.9 3.2 0, cajon 3.4 3.3 0, barras 3.4 5.95 180, trineo -2.6 5.6 270` },
  { k: 'recepcion', n: 'Gimnasio Avellaneda', t: 'Con recepción y vestuario', d: 'mostrador, molinete, espera y baños', ancho: 18, fondo: 13, puerta: 6.4, color: '#e6dccb', mats: ['gris'], tomas: [[{ de: [8.0, 2.45, 6.0], a: [1.7, 1.0, -0.6], fov: 57 }, { de: [7.2, 2.4, 6.1], a: [2.9, 1.2, -0.6], fov: 72 }]], cuelga: '2 ventana 8.6 2.6 1.5 1, 0 ventana 2.85 3.4 0.7 2.6, 0 ventana 15.15 3.4 0.7 2.6', zonas: '5.5 3.6 7 5.8 0 porcelanato, -6.2 4 5.6 5 0 porcelanato', eq: `
    rack -6.85 -5.45 0, rack -4.3 -5.45 0, press-banca -1.75 -5.35 0, press-banca 0.8 -5.35 0, smith 3.35 -5.6 0, hip 5.4 -5.45 0,
    mancuernero -8.5 -2.95 90, mancuernero -8.5 -0.4 90, banco-reg -6.3 -3.3 90, banco-reg -6.3 -2.05 90, banco -6.3 -0.75 90,
    prensa -3.75 -2.3 180, hack -1.95 -2.15 180, remo-bajo -0.45 -2.25 180, remo-maquina 0.95 -1.85 180, aductores 2.6 -1.8 180,
    femoral-sentado -2.45 0.15 0, pecho -0.9 0.1 0, contractora 0.8 0.05 0, cuadriceps 2.45 -0.1 0, jalon 4.05 -0.6 0,
    cinta 7.75 -4.85 270, cinta 7.75 -3.65 270, cinta 7.75 -2.45 270, bici 8.1 -1.35 270, bici 8.1 -0.45 270, piso -0.9 4.2 0,
    recepcion 5.2 2.2 0, molinete 2.6 3.4 90, sillon 8.4 2.6 270, mesita 7.3 2.6 0, heladera 8.5 0.55 270, agua 8.7 1.35 270, planta 8.5 4.1 0, planta 3.4 5.9 0,
    tabique -4.4 1.4 0, tabique -6.4 1.4 0, tabique-corto -7.95 1.4 0, tabique -3.4 2.46 90, tabique-puerta -3.4 4.2 90, tabique-corto -3.4 5.42 90,
    lockers -8.7 2.6 90, lockers -8.7 3.85 90, banca -7.4 3.2 90, cabina -8.3 5.7 180, cabina -7.25 5.7 180, cabina-amplia -5.7 5.5 180, lavatorio -4.6 1.8 0, ducha -6.4 2.05 0` },
  { k: 'fuerza', n: 'Sala de fuerza', t: 'Sala de fuerza', d: 'racks, plataformas y discos', ancho: 15, fondo: 11.5, puerta: 5, cuelga: '2 espejo 11.9 4.4 2.1 0.25', columnas: 'cuadrada 0.4 -1 -0.7, cuadrada 0.4 4.6 -0.7', eq: `
    rack -5.95 -4.7 0, rack -3.35 -4.7 0, rack -0.75 -4.7 0, rack 1.85 -4.7 0, press-banca 4.6 -4.6 0, plataforma -5.95 -2.0 0, plataforma -3.35 -2.0 0, plataforma 1.2 -1.9 0,
    mancuernero -7.05 1.3 90, mancuernero -7.05 3.9 90, banco-reg -4.9 0.6 90, banco-reg -4.9 1.9 90, banco -4.9 3.2 90, banco -4.9 4.4 90,
    barras 6.9 -2.0 270, kettlebells 7.15 -0.2 270, prensa 6.2 1.8 270, hack 6.35 4.1 270, remo-t -1.4 1.2 0, hiper 0.5 1.3 0, jalon 2.2 1.1 0, poleas -0.2 5.1 180, piso 2.9 3.8 0, cajon 3.2 -1.4 0` },
  { k: 'box', n: 'Box funcional', t: 'Box funcional', d: 'mucho piso y pocas máquinas', ancho: 17, fondo: 12, puerta: 0, zonas: '-6.9 1.2 3 9 0 pasto', eq: `
    rack -6.9 -4.95 0, rack -4.35 -4.95 0, rack -1.8 -4.95 0, anillas 0.4 -5.3 0, anillas 2.0 -5.3 0, torre 3.7 -5.2 0, balones 5.6 -5.65 0, kettlebells 7.35 -5.65 0,
    trineo -7.6 1.2 0, cuerdas -6.05 2.1 0, mancuernero 8.05 -3.0 270, cajon 7.9 -1.1 270, cajon 7.9 -0.2 270, cajon 7.9 0.7 270, remo-erg 7.1 2.2 270, remo-erg 7.1 3.0 270, remo-erg 7.1 3.8 270, bici-aire 7.75 4.75 270, bici-aire 7.75 5.55 270, esqui -7.9 -2.7 90, plataforma -3.2 -1.2 0, plataforma -0.4 -1.2 0, plataforma 2.4 -1.2 0, piso -2.7 2.6 0, piso 1.2 2.6 0` },
  { k: 'grande', n: 'Cadena, sede centro', t: 'Sala grande', d: 'una de cada una, y varias de las que se llenan', ancho: 28, fondo: 19, puerta: 9, cuelga: '2 ventana 9.3 2.8 1.6 1, 2 ventana 13.1 2.8 1.6 1, 2 ventana 16.9 2.8 1.6 1, 2 ventana 20.7 2.8 1.6 1, 2 ventana 24.5 2.8 1.6 1', columnas: 'redonda 0.5 -5.6 6.5, redonda 0.5 0 6.5, redonda 0.5 5.6 6.5', eq: `
    rack -12.4 -8.45 0, rack -9.85 -8.45 0, rack -7.3 -8.45 0, rack -4.75 -8.45 0, press-banca -2.1 -8.35 0, press-banca 0.4 -8.35 0, press-banca 2.9 -8.35 0, smith 5.5 -8.6 0, smith 7.95 -8.6 0, barras 10.1 -8.85 0,
    mancuernero -13.5 -5.6 90, mancuernero -13.5 -3.05 90, mancuernero -13.5 -0.5 90, kettlebells -13.6 1.6 90, balones -13.6 3.2 90, torre -13.25 5.0 90, asistidas -13.15 6.8 90,
    banco-reg -11.3 -6.0 90, banco-reg -11.3 -4.75 90, banco-reg -11.3 -3.5 90, banco -11.3 -2.2 90, banco -11.3 -0.95 90, banco -11.3 0.3 90, banco-dec -11.2 1.6 90, scott -11.4 2.9 90,
    prensa -8.4 -4.9 180, prensa -6.6 -4.9 180, hack -4.9 -4.75 180, pendulo -3.3 -4.8 180, hip -1.7 -4.6 180, gemelos-pie -0.3 -4.3 180, gemelos-sentado 0.85 -4.35 180, patada 2.05 -4.45 180, aductores 3.65 -4.4 180, aductores 5.4 -4.4 180,
    cuadriceps -8.6 -2.35 0, cuadriceps -7.2 -2.35 0, femoral-sentado -5.8 -2.25 0, femoral-acostado -4.5 -2.15 0, femoral-pie -3.2 -2.4 0, abdominales -1.9 -2.35 0, biceps -0.5 -2.35 0, triceps 0.9 -2.35 0, laterales 2.4 -2.4 0,
    pecho -8.4 1.3 180, pecho -6.75 1.3 180, contractora -5.0 1.35 180, hombros -3.3 1.35 180, remo-maquina -1.7 1.3 180, remo-bajo -0.3 0.95 180, remo-t 1.0 1.1 180, hiper 2.2 1.4 180,
    jalon -8.4 3.95 0, jalon -6.8 3.95 0, remo-bajo -5.35 4.2 0, poleas -2.4 3.65 0, poleas 2.0 3.65 0,
    cinta 12.75 -6.6 270, cinta 12.75 -5.4 270, cinta 12.75 -4.2 270, cinta 12.75 -3.0 270, cinta 12.75 -1.8 270, eliptico 12.8 -0.7 270, eliptico 12.8 0.3 270, escaladora 12.95 1.4 270, escaladora 12.95 2.5 270, bici 13.1 3.6 270, bici 13.1 4.4 270, bici 13.1 5.2 270, remo-erg 9.6 -5.6 270, remo-erg 9.6 -4.6 270, esqui 10.2 -3.4 270,
    trineo -4.6 8.4 90, cuerdas 1.2 8.5 90, piso 7.2 0.4 0, piso 7.2 3.0 0, cajon 9.3 0.6 0, cajon 9.3 1.7 0` },
  { k: 'casa', n: 'Mi casa', t: 'En casa', d: 'un cuarto con lo justo', ancho: 5, fondo: 4.4, alto: 2.75, puerta: 1.4, color: '#e6dccb', mats: ['roble'], eq: 'mancuernero -0.9 -1.75 0, banco-reg -1.5 0.5 90, piso 1.05 0.95 0' },
  { k: 'vacio', n: 'Mi gimnasio', t: 'Salón vacío', d: 'para armarlo de cero', ancho: 13, fondo: 9.5, puerta: 3.6, eq: '' },
];
const listaDe = (m) => m.eq.split(',').map((s) => s.trim()).filter(Boolean).map((s) => { const [k, x, z, r, p = 0] = s.split(/\s+/); return { id: PROX_ID++, k, x: +x, z: +z, r: +r, p: +p }; });
/** Si el salón sigue tal cual vino ese modelo, sin nada movido. */
const mismoSalon = (m, g) => { if (m.guardado || g.ancho !== m.ancho || g.fondo !== m.fondo || (g.pisos?.length ?? 1) !== 1 + (m.pisos?.length ?? 0) || (g.escaleras?.length ?? 0) !== (m.escaleras?.length ?? 0)) return false; const clave = (l) => l.map((q) => [q.k, q.x, q.z, q.r, q.p ?? 0].join()).sort().join('|'); const antes = PROX_ID; const l = listaDe(m); PROX_ID = antes; return clave(l) === clave(g.eq); };
/** Lo que un modelo trae colgado de sus paredes (pared, qué es, centro, ancho, alto, desde el piso) y sus columnas (forma, grosor, x, z). */
const colgadoDe = (m) => { const r = {}; (m.cuelga ?? '').split(',').map((s) => s.trim()).filter(Boolean).forEach((s, n) => { const [i, q, ...v] = s.split(/\s+/); const [k, w, h, y, p = 0] = v.map(Number); (r[i] ??= []).push({ id: n + 1, q, k, w, h, y, p }); }); return r; };
const columnasMod = (m) => (m.columnas ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s, n) => { const [f, ...v] = s.split(/\s+/); const [g, x, z, p = 0] = v.map(Number); return { id: n + 1, f, g, x, z, p }; });
/** Las zonas de un modelo: x, z, ancho, fondo, cuánto sube, material, cómo se sube, de qué lado y en qué piso. */
const zonasMod = (m) => (m.zonas ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s, n) => { const [x, z, w, d, h, mat, acc = 'escalon', l = 0, p = 0] = s.split(/\s+/); return { id: n + 1, p: +p, x: +x, z: +z, w: +w, d: +d, h: +h, m: mat, acc, l: +l }; });
const esTalCual = (k) => { const m = MODELOS.find((q) => q.k === k); if (!m || GYM.muros.length || GYM.zonas.some((z) => z.dn) || !mismoSalon(m, GYM)) return false; const c = colgadoDe(m); const z = (l) => l.map((q) => [q.p, q.x, q.z, q.w, q.d, q.h, q.m, q.acc, q.l]); return JSON.stringify([GYM.T.map((t) => t.v ?? []), GYM.columnas, z(GYM.zonas), GYM.color ?? null, GYM.T.map((t) => t.col ?? null), GYM.pisos.map((q) => materialDe(q.mat))]) === JSON.stringify([GYM.T.map((_, i) => c[i] ?? []), columnasMod(m), z(zonasMod(m)), m.color ?? null, GYM.T.map((_, i) => m.T?.[i]?.col ?? null), GYM.pisos.map((_, i) => materialDe(m.mats?.[i]))]); };
const ponerModelo = (k) => {
  const m = MODELOS.find((q) => q.k === k); if (m.guardado) return ponerSalon({ columnas: [], zonas: [], muros: [], color: null, ...JSON.parse(JSON.stringify(m.guardado)), modelo: k }); const base = m.P ? { P: m.P, T: m.T ?? PLANTA.vestida(m.P) } : alDia({ ancho: m.ancho, fondo: m.fondo, puerta: m.puerta }); const cuelga = colgadoDe(m);
  ponerSalon({ modelo: k, nombre: m.n, ancho: m.ancho, fondo: m.fondo, alto: m.alto ?? 3.7, P: base.P.map((p) => [...p]), T: base.T.map((t, i) => ({ ...t, ...PLANTA.colgando(cuelga[i] ?? []) })), columnas: columnasMod(m), zonas: zonasMod(m), muros: [], color: m.color ?? null, pisos: [{}, ...(m.pisos ?? []).map((P) => ({ P: P.map((p) => [...p]) }))].map((q, i) => (m.mats?.[i] ? { ...q, mat: m.mats[i] } : q)), escaleras: (m.escaleras ?? []).map((e) => ({ ...e })), eq: listaDe(m) });
};
