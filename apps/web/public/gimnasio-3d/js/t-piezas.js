/*
 * Las piezas que se repiten en los equipos: torre de placas, asientos, rodillos, empuñaduras, discos, barras y mancuernas.
 * Los equipos se modelan con la persona mirando hacia +Z; los que tienen la torre adelante se dan vuelta al ubicarlos.
 */
const { V, v3, en, entre } = TALLER;
const EQ3 = {};
const mez = (a, b, k) => a + (b - a) * k;
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const PI = Math.PI;
/** Cómo se mueve una parte: se corre, o gira alrededor de un punto. */
const corre = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
const gira = (eje, a, [x, y, z]) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationAxis(TALLER.EJE[eje] ?? v3(eje).normalize(), a)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
/** Un punto girado alrededor de otro, en el plano que mira la persona (YZ). */
const giraYZ = ([y, z], a, [cy, cz]) => { const [c, s] = [Math.cos(a), Math.sin(a)]; const [p, q] = [y - cy, z - cz]; return [cy + p * c - q * s, cz + p * s + q * c]; };

class Equipo {
  constructor(k) { this.k = k; this.partes = { fijo: new TALLER.Forma() }; this.f = this.partes.fijo; this.dato = {}; }
  parte(n) { return (this.partes[n] ??= new TALLER.Forma()); }
}

const H = {
  taco: (f, x, z, r = 0.034, h = 0.016) => f.eje('goma', [x, 0, z], [x, h, z], r, { lados: 14, canto: 0.003 }),
  bulon: (f, p, d, r = 0.009) => { const a = v3(p); const n = v3(d).normalize(); f.eje('acero', a, a.clone().addScaledVector(n, 0.0025), r * 1.65, { lados: 12, canto: 0.0008 }); f.eje('acero', a, a.clone().addScaledVector(n, 0.0095), r, { lados: 6, canto: 0.0016 }); },
  /** Un travesaño que apoya en el piso, con tapas y tacos de goma. */
  pie: (f, z, w, { x = 0, h = 0.055, d = 0.085, mat = 'marco' } = {}) => { const y = 0.014 + h / 2; f.viga(mat, [[x - w / 2, y, z], [x + w / 2, y, z]], d, h, { r: 0.014 }); for (const s of [-1, 1]) { f.bloque('goma', 0.026, h + 0.006, d + 0.006, en(x + s * (w / 2), y, z), { r: 0.008 }); H.taco(f, x + s * (w / 2 - 0.07), z); H.bulon(f, [x + s * (w / 2 - 0.13), y + h / 2, z], [0, 1, 0]); } },
  /** Un larguero apoyado en el piso, de adelante hacia atrás. */
  larguero: (f, x, z0, z1, { h = 0.06, w = 0.075, mat = 'marco' } = {}) => { const y = 0.014 + h / 2; f.viga(mat, [[x, y, z0], [x, y, z1]], w, h, { r: 0.014 }); for (const [z, s] of [[z0, -1], [z1, 1]]) f.bloque('goma', w + 0.006, h + 0.006, 0.026, en(x, y, z), { r: 0.008 }); for (const t of [0.07, 0.93]) H.taco(f, x, mez(z0, z1, t)); },
  agarre: (f, a, b, r = 0.0165) => { const [A, B] = [v3(a), v3(b)]; const d = B.clone().sub(A).normalize(); f.eje('goma', A, B, r, { lados: 16, canto: 0.005 }); for (const [p, s] of [[A, 1], [B, -1]]) f.eje('acento', p.clone().addScaledVector(d, s * 0.004), p.clone().addScaledVector(d, s * 0.011), r * 1.1, { lados: 16, canto: 0.0015 }); },
  /** Un rodillo de espuma con sus tapas. */
  rodillo: (f, a, b, r = 0.055) => { const L = v3(a).distanceTo(v3(b)); f.torno('tapiz', [[0.014, 0], [r * 0.72, 0], [r * 0.93, 0.007], [r, 0.022], [r, L * 0.33], [r, L * 0.67], [r, L - 0.022], [r * 0.93, L - 0.007], [r * 0.72, L], [0.014, L]], entre(a, b), 22); const d = v3(b).sub(v3(a)).normalize(); for (const [p, s] of [[v3(a), -1], [v3(b), 1]]) { f.eje('panel', p, p.clone().addScaledVector(d, s * 0.007), r * 0.55, { lados: 16 }); H.bulon(f, p.clone().addScaledVector(d, s * 0.006), d.clone().multiplyScalar(s), 0.007); } },
  /** El eje de una palanca: carcasa, aro del color del gimnasio y su bulón. `p` es el centro. */
  cubo: (f, p, d, r = 0.055, L = 0.06) => { const c = v3(p); const n = v3(d).normalize(); const [a, b] = [c.clone().addScaledVector(n, -L / 2), c.clone().addScaledVector(n, L / 2)]; f.eje('panel', a, b, r, { lados: 26, canto: 0.005 }); f.eje('acento', b.clone().addScaledVector(n, -0.004), b.clone().addScaledVector(n, 0.0025), r * 0.74, { lados: 26, canto: 0.0018, hueco: r * 0.56 }); f.eje('acero', b, b.clone().addScaledVector(n, 0.004), r * 0.4, { lados: 18, canto: 0.0015 }); H.bulon(f, b.clone().addScaledVector(n, 0.003), n, 0.009); },
  polea: (f, p, d, r = 0.05, w = 0.024) => { const c = v3(p); const n = v3(d).normalize(); const X = entre(c.clone().addScaledVector(n, -w / 2), c.clone().addScaledVector(n, w / 2)); f.torno('goma', [[0.01, 0], [r * 0.62, 0], [r * 0.7, w * 0.16], [r * 0.9, w * 0.16], [r, 0.001], [r, w * 0.2], [r * 0.86, w * 0.5], [r, w * 0.8], [r, w - 0.001], [r * 0.9, w * 0.84], [r * 0.7, w * 0.84], [r * 0.62, w], [0.01, w]], X, 26); f.eje('acero', c.clone().addScaledVector(n, -w * 0.72), c.clone().addScaledVector(n, w * 0.72), r * 0.24, { lados: 14 }); },
  /** Las dos chapas que sostienen una polea. */
  horquilla: (f, p, alto, r = 0.05, dir = 1) => { const [x, y, z] = p; for (const s of [-1, 1]) f.chapa('marco', [[-r * 0.8, -r * 0.4], [r * 0.8, -r * 0.4], [r * 0.8, alto], [-r * 0.8, alto]], 0.007, en(x + s * 0.02, y, z, 0, PI / 2), { r: 0.018 }); },
  cable: (f, pts, r = 0.0032, curva = 0) => f.tubo('cable', pts, r, { lados: 7, tapas: false, paso: 9, curva, pasos: 8 }),

  /** Un disco. `X` ubica su centro, con el eje en Y. */
  disco: (f, kg, X, { goma = false, lados = 40, caras = true } = {}) => {
    const R = goma ? 0.225 : { 20: 0.225, 15: 0.2, 10: 0.17, 5: 0.135, 2.5: 0.1, 1.25: 0.08 }[kg];
    const t = (goma ? { 20: 0.056, 15: 0.046, 10: 0.034, 5: 0.026 }[kg] : { 20: 0.036, 15: 0.032, 10: 0.028, 5: 0.022, 2.5: 0.018, 1.25: 0.014 }[kg]) / 2;
    const [m, h, b] = [goma ? 'uretano' : 'hierro', R * 0.25, R * 0.17];
    const g = Math.min(0.006, t * 0.42);
    f.torno(m, [[0.027, -t, 'acero'], [h * 0.96, -t, 'acero'], [h + 0.004, -t + g], [R - b - 0.006, -t + g], [R - b + 0.004, -t], [R - 0.007, -t], [R, -t + 0.007], [R, t - 0.007], [R - 0.007, t], [R - b + 0.004, t], [R - b - 0.006, t - g], [h + 0.004, t - g], [h * 0.96, t, 'acero'], [0.027, t, 'acero']], X, Math.round(lados * 0.8));
    if (caras && LETRA_DISCO[kg]) for (const s of [-1, 1]) f.letra(LETRA_DISCO[kg], (R - b) * 2, (R - b) * 2, X.clone().multiply(en(0, s * (t - g + 0.0007), 0, s > 0 ? -PI / 2 : PI / 2)));
    return t * 2;
  },
  /** Discos en fila sobre un eje, desde `p` hacia `d`. Devuelve cuánto ocuparon. */
  carga: (f, l, p, d, o = {}) => { const n = v3(d).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(TALLER.EJE.y, n); let x = 0; for (const kg of l) { const c = v3(p); const g = { ...o }; const esp = (g.goma ? { 20: 0.056, 15: 0.046, 10: 0.034, 5: 0.026 }[kg] : { 20: 0.036, 15: 0.032, 10: 0.028, 5: 0.022, 2.5: 0.018, 1.25: 0.014 }[kg]); c.addScaledVector(n, x + esp / 2); H.disco(f, kg, new THREE.Matrix4().compose(c, q, V(1, 1, 1)), o); x += esp + 0.0015; } return x; },
  /** El brazo donde se cargan los discos. */
  porta: (f, p, d, L = 0.22) => { const a = v3(p); const n = v3(d).normalize(); f.eje('cromo', a, a.clone().addScaledVector(n, L), 0.0245, { lados: 20, canto: 0.004 }); f.eje('goma', a.clone().addScaledVector(n, -0.004), a.clone().addScaledVector(n, 0.012), 0.05, { lados: 20 }); },
  /** Una barra olímpica a lo largo de X, con sus discos y sus trabas. */
  barra: (f, { x = 0, y = 0, z = 0, L = 2.2, discos = [20], goma = false, lados = 40 } = {}) => {
    const m = L / 2 - 0.425;
    for (const [a, b, k] of [[-m, -0.62, 'cromo'], [-0.62, -0.2, 'moleta'], [-0.2, 0.2, 'cromo'], [0.2, 0.62, 'moleta'], [0.62, m, 'cromo']]) f.eje(k, [x + a, y, z], [x + b, y, z], 0.014, { lados: 14, canto: 0.0002 });
    for (const s of [-1, 1]) {
      const p = (d) => [x + s * (m + d), y, z];
      f.eje('acero', p(0), p(0.02), 0.037, { lados: 24, canto: 0.004 }); f.eje('acero', p(0.02), p(0.425), 0.025, { lados: 22, canto: 0.003 });
      const w = H.carga(f, discos, p(0.022), [s, 0, 0], { goma, lados });
      f.eje('panel', p(0.026 + w), p(0.05 + w), 0.041, { lados: 22, canto: 0.004 }); f.eje('acento', p(0.034 + w), p(0.042 + w), 0.0425, { lados: 22, canto: 0.001 });
    }
  },
  /** Una mancuerna redonda; `X` ubica el centro del mango, a lo largo de Y. */
  mancuerna: (f, kg, X, { lados = 20, letras = true } = {}) => {
    const R = 0.038 + 0.0052 * Math.sqrt(kg) * 1.55; const w = 0.022 + kg * 0.00135; const g = 0.066;
    f.torno('moleta', [[0, -g], [0.0165, -g], [0.0165, g], [0, g]], X, 12);
    for (const s of [-1, 1]) {
      const Y = s > 0 ? X.clone().multiply(en(0, g, 0)) : X.clone().multiply(en(0, -g, 0, PI));
      f.torno('uretano', [[0.017, 0, 'acero'], [R * 0.56, 0.003, 'acero'], [R * 0.9, 0.004], [R, 0.011], [R, w - 0.009], [R * 0.93, w], [R * 0.7, w, 'acento'], [R * 0.65, w - 0.0016, 'acento'], [0, w - 0.002]], Y, lados);
      if (letras) f.letra('kg-' + kg, R * 0.92, R * 0.92, Y.clone().multiply(en(0, w - 0.0012, 0, -PI / 2)));
    }
    return { R, L: 2 * (g + w) };
  },

  /**
   * La torre de placas: un arco de caño ovalado, guías cromadas, placas numeradas y su cartel. Lo que sube va en la parte `pila`.
   * `cara` es hacia dónde miran las placas (1: hacia +Z).
   */
  torre: (p, { x = 0, z = 0, h = 1.5, w = 0.5, cara = 1, placas = 15, elige = 6, ry = null, parte = 'pila', cartel = true, tapa = true } = {}) => {
    const [f, m] = [p.f, p.parte(parte)];
    const X = en(x, 0, z, 0, ry ?? (cara > 0 ? 0 : PI));
    const [a, b] = [f.cuantos, m.cuantos];
    f.viga('marco', [[-w / 2, 0.02, 0], [-w / 2, h, 0], [w / 2, h, 0], [w / 2, 0.02, 0]], 0.05, 0.12, { curva: 0.09, up: [0, 0, 1], r: 0.018, pasos: 7 });
    f.bloque('panel', w + 0.09, 0.05, 0.2, en(0, 0.039, 0), { r: 0.012 }); for (const s of [-1, 1]) for (const q of [-1, 1]) H.taco(f, s * (w / 2 - 0.01), q * 0.07, 0.026);
    f.viga('luz', [[-w / 2 + 0.1, h - 0.028, 0.03], [w / 2 - 0.1, h - 0.028, 0.03]], 0.012, 0.005, { r: 0.001 });
    if (tapa) { f.chapa('panel', [[-w / 2 + 0.03, 0.09], [w / 2 - 0.03, 0.09], [w / 2 - 0.03, h - 0.04], [-w / 2 + 0.03, h - 0.04]], 0.01, en(0, 0, -0.045), { r: 0.05 }); f.letra('gim', Math.min(0.72, h * 0.5), Math.min(0.72, h * 0.5) / 7, en(0, h * 0.52, -0.0512, 0, PI, PI / 2)); }
    for (const s of [-1, 1]) f.eje('cromo', [s * 0.09, 0.06, 0.004], [s * 0.09, h - 0.03, 0.004], 0.0095, { lados: 14, canto: 0.0005 });
    const paso = 0.0262; const y0 = 0.1;
    for (const s of [-1, 1]) f.eje('goma', [s * 0.09, 0.064, 0.004], [s * 0.09, y0 - 0.002, 0.004], 0.02, { lados: 14 });
    for (let i = 0; i < placas; i++) {
      const y = y0 + (placas - 1 - i) * paso + 0.0118; const q = i < elige ? m : f;
      q.bloque('hierro', Math.min(0.31, w - 0.12), 0.0236, 0.094, en(0, y, 0.004), { r: 0.0028, div: 0.5 });
      q.letra('pila-' + (i + 1), 0.036, 0.018, en(-0.09, y, 0.0516));
    }
    const ys = y0 + (placas - elige) * paso + 0.0118; const yt = y0 + placas * paso;
    m.eje('acento', [0, ys, 0.045], [0, ys, 0.085], 0.0055, { lados: 10 }); m.eje('acento', [0, ys, 0.083], [0, ys, 0.104], 0.013, { lados: 16, canto: 0.004 });
    m.eje('cromo', [0, yt, 0.004], [0, yt + 0.1, 0.004], 0.0125, { lados: 14 }); m.bloque('hierro', 0.24, 0.03, 0.06, en(0, yt + 0.012, 0.004), { r: 0.006 });
    H.cable(f, [[0, yt + 0.09, 0.004], [0, h - 0.1, 0.004]]);
    H.polea(f, [0, h - 0.09, 0.004], [0, 0, 1], 0.045);
    if (cartel) { f.bloque('panel', 0.17, 0.232, 0.008, en(0.0, h - 0.27, 0.058), { r: 0.004 }); f.letra('placa-' + p.k, 0.155, 0.217, en(0.0, h - 0.27, 0.0627)); }
    f.lleva(a, X); m.lleva(b, X);
    return { alto: h, tope: (h - 0.18) - (yt + 0.1) };
  },

  /** Un asiento con su chapa y su poste. `y` es la altura de la cara donde se sienta la persona. */
  asiento: (f, { x = 0, y = 0.5, z = 0, w = 0.44, d = 0.42, g = 0.075, inc = 0, poste = true, zp = z, base = 0.07 } = {}) => {
    const X = en(x, y - g / 2, z, inc); f.cojin('tapiz', w, g, d, X); f.bloque('panel', w * 0.72, 0.012, d * 0.72, X.clone().multiply(en(0, -g / 2 - 0.005, 0)), { r: 0.004 });
    if (poste) { f.viga('marco', [[x, base, zp], [x, y - g - 0.12, zp]], 0.075, 0.075); f.viga('cromo', [[x, y - g - 0.13, zp], [x, y - g - 0.008, zp]], 0.056, 0.056); f.eje('panel', [x + 0.036, y - g - 0.17, zp], [x + 0.062, y - g - 0.17, zp], 0.012); f.torno('acento', [[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.014], [0.014, 0.024], [0, 0.026]], entre([x + 0.06, y - g - 0.17, zp], [x + 0.2, y - g - 0.17, zp]), 16); }
  },
  /** Un respaldo: `y` y `z` ubican el borde de abajo de la cara que apoya; `inc` es cuánto se recuesta. */
  respaldo: (f, { x = 0, y = 0.6, z = -0.3, alto = 0.72, w = 0.34, g = 0.07, inc = 0.12, chapa = true } = {}) => {
    const [cy, cz] = [y + (alto / 2) * Math.cos(inc) - (g / 2) * Math.sin(inc), z - (alto / 2) * Math.sin(inc) - (g / 2) * Math.cos(inc)];
    const X = en(x, cy, cz, PI / 2 - inc); f.cojin('tapiz', w, g, alto, X); if (chapa) f.bloque('panel', w * 0.6, 0.014, alto * 0.74, X.clone().multiply(en(0, -g / 2 - 0.006, 0)), { r: 0.005 });
    return X;
  },
  /** Una banqueta fija, como la de apoyar los pies: chapa labrada con borde. */
  plataforma: (f, w, d, X, g = 0.02) => { f.bloque('marco', w, g, d, X, { r: 0.005 }); f.bloque('labrada', w - 0.03, 0.004, d - 0.03, X.clone().multiply(en(0, g / 2 + 0.001, 0)), { r: 0.0015 }); },
  /** Una cartela triangular que refuerza la unión de dos caños. */
  cartela: (f, a, X, g = 0.008) => f.chapa('marco', [[0, 0], [a, 0], [a, 0.012], [0.012, a], [0, a]], g, X),
};
const LETRA_DISCO = { 20: 'disco-20', 15: 'disco-15', 10: 'disco-10', 5: 'disco-5' };

/* Lo que se lleva en las manos: se modela con el centro del agarre en el origen y el mango a lo largo de X. */
const UTIL = {
  kettlebell: (f, kg, X, { desdeElPiso = true } = {}) => {
    const R = 0.062 + 0.0092 * Math.sqrt(kg); const b = f.cuantos; const y = R * 0.9;
    f.torno('uretano', Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + 0.42 + ((PI - 0.42) * i) / 12; return [Math.max(0, R * Math.cos(a)), y + R * Math.sin(a)]; }).map((q, i, l) => (i ? q : [l[0][0], 0])).reduce((l, q, i) => (i ? [...l, q] : [[0, 0], [q[0], 0]]), []), null, 26);
    const h = y + R * 0.72; f.tubo('hierro', [[-R * 0.72, h - R * 0.28, 0], [-R * 0.86, h + R * 0.42, 0], [-R * 0.42, h + R * 0.86, 0], [R * 0.42, h + R * 0.86, 0], [R * 0.86, h + R * 0.42, 0], [R * 0.72, h - R * 0.28, 0]], 0.0165, { curva: R * 0.4, lados: 12 });
    for (const s of [-1, 1]) f.eje('acento', [s * R * 0.7, h - R * 0.2, 0], [s * R * 0.76, h + R * 0.02, 0], 0.0195, { lados: 14, canto: 0.002 });
    if (LETRA_KB.includes(kg)) f.letra('kb-' + kg, R * 0.85, R * 0.85, en(0, y + R * 0.05, R * 0.995 + 0.0015));
    if (!desdeElPiso) f.lleva(b, en(0, -(h + R * 0.86), 0));
    return f.lleva(b, X);
  },
  de: (n) => {
    const f = new TALLER.Forma(); const [t, a] = n.split('-'); const kg = +a || 0; const X = en(0, 0, 0, 0, 0, -PI / 2);
    if (t === 'mancuerna') H.mancuerna(f, kg, X, { lados: 26 });
    if (t === 'kettlebell') UTIL.kettlebell(f, kg, en(), { desdeElPiso: false });
    if (t === 'barra') {
      if (a === 'corta') f.tubo('moleta', [[-0.6, 0, 0], [-0.33, 0, 0], [-0.23, 0, 0.03], [-0.12, 0, -0.012], [0.12, 0, -0.012], [0.23, 0, 0.03], [0.33, 0, 0], [0.6, 0, 0]], 0.0135, { curva: 0.02 }); else f.eje('moleta', [-0.85, 0, 0], [0.85, 0, 0], 0.014, { lados: 14 });
      const x = a === 'corta' ? 0.42 : 0.68; for (const s of [-1, 1]) { f.eje('acero', [s * x, 0, 0], [s * (x + 0.015), 0, 0], 0.034, { lados: 20, canto: 0.003 }); f.eje('acero', [s * x, 0, 0], [s * (x + 0.23), 0, 0], 0.0245, { lados: 18 }); const w = H.carga(f, a === 'corta' ? [10] : [10, 5], [s * (x + 0.017), 0, 0], [s, 0, 0], { lados: 34 }); f.eje('acento', [s * (x + 0.02 + w), 0, 0], [s * (x + 0.036 + w), 0, 0], 0.038, { lados: 18 }); }
    }
    if (t === 'balon') { const R = 0.17; f.torno('uretano', Array.from({ length: 19 }, (_, i) => { const q = -PI / 2 + (PI * i) / 18; return [Math.max(0, R * Math.cos(q)), R * Math.sin(q), i % 6 === 3 ? 'acento' : 'uretano']; }), en(0, 0, 0, 0, 0, PI / 2), 30); f.letra('be', 0.12, 0.12, en(0, 0, R + 0.002)); }
    if (t === 'manija') { H.agarre(f, [-0.062, 0, 0], [0.062, 0, 0], 0.017); f.tubo('cable', [[-0.07, 0, 0], [-0.045, 0, -0.12], [0, 0, -0.17], [0.045, 0, -0.12], [0.07, 0, 0]], 0.006, { curva: 0.03, lados: 8 }); f.eje('acero', [0, 0, -0.165], [0, 0, -0.2], 0.012, { lados: 12 }); }
    if (t === 'soga') for (const s of [-1, 1]) { f.eje('cable', [s * 0.01, 0, 0], [s * 0.03, -0.26, 0], 0.014, { lados: 12 }); f.torno('goma', [[0, 0], [0.024, 0], [0.026, 0.006], [0.02, 0.03], [0.014, 0.034]], entre([s * 0.03, -0.265, 0], [s * 0.01, 0, 0]), 14); }
    return f;
  },
};
const LETRA_KB = [8, 12, 16, 20, 24];
/** Una medida del cuerpo que falta en `med`: se saca del esqueleto. */
const medir = (J, med) => { const d = (a, b) => J[a].distanceTo(J[b]); const nudo = d('hand_l', 'middle_01_l'); const m = { ...med, muslo: d('thigh_l', 'calf_l'), canilla: d('calf_l', 'foot_l'), humero: d('upperarm_l', 'lowerarm_l'), antebrazo: d('lowerarm_l', 'hand_l') + nudo + 0.004, hx: J.upperarm_l.x, cx: J.thigh_l.x, planta: Math.hypot(J.ball_l.y - J.foot_l.y, J.ball_l.z - J.foot_l.z) }; m.pierna = m.muslo + m.canilla; m.brazo = m.humero + m.antebrazo; m.pie = (m.pierna + m.tob) * 0.992; return m; };
