/*
 * La luz del músculo: cuánto se enciende cada uno, en qué momento del gesto y de qué lado; y para dónde corren sus fibras.
 * Lo pidió Elián (23/12/2026): «más fuerte al empujar, más suave al volver. Es una guía visual, no una medición».
 * Los números de acá son una regla elegida para que el ejercicio se entienda mirándolo: no salen de medir a nadie.
 */
const LUZ = (() => {
  /** Lo que queda encendido entre una repetición y la otra: el músculo se sigue reconociendo, pero descansa. */
  const REPOSO = 0.3;
  const va = (a, b, x) => a + (b - a) * suave(x);
  /** Un gesto que va y vuelve: [ida, pausa, vuelta, pausa]. */
  const repeticion = (G, t) => {
    const [a, b, c, d] = G.ritmo ?? [1.4, 0.3, 1.4, 0.4]; t %= a + b + c + d;
    if (G.fuerza === 'vuelta') { // Baja aguantando el peso y empuja al volver: sentadilla, press de banca, zancada.
      if (t < a) return va(REPOSO, 0.56, t / a); if ((t -= a) < b) return va(0.56, 0.72, t / b);
      if ((t -= b) < c) { const x = t / c; return x < 0.3 ? va(0.72, 1.15, x / 0.3) : va(1.15, 0.9, (x - 0.3) / 0.7); }
      return va(0.9, REPOSO, (t - c) / (d * 0.8));
    }
    if (t < a) { const x = t / a; return x < 0.35 ? va(REPOSO, 1, x / 0.35) : va(1, 1.08, (x - 0.35) / 0.65); }
    if ((t -= a) < b) return va(1.08, 1.15, t / b);
    if ((t -= b) < c) { const x = t / c; return x < 0.25 ? va(1.15, 0.6, x / 0.25) : va(0.6, 0.42, (x - 0.25) / 0.75); }
    return va(0.42, REPOSO, (t - c) / d);
  };

  /* ── Los que no paran: cada pierna o cada brazo se enciende cuando le toca. Siempre [derecha, izquierda]. ── */
  const frac = (x) => x - Math.floor(x);
  /** La pisada: sube mientras el pie está apoyado y se apaga en el aire. */
  const pisada = (c, apoyo) => { const u = frac(c); return u < apoyo ? Math.sin(PI * (u / apoyo) ** 0.8) : 0; };
  const PIERNAS = new Set(['cuadriceps', 'gluteos', 'isquios', 'pantorrillas', 'aductores', 'tibial']);
  const TRONCO = new Set(['lumbares', 'abdomen', 'oblicuos']);
  const dos = (f, piso, alto) => [piso + alto * f[0], piso + alto * f[1]];
  const parejo = (v) => [v, v];
  const COMPAS = {
    'Correr en cinta': (t) => { const l = dos([pisada(t / 0.74, 0.36), pisada(t / 0.74 + 0.5, 0.36)], 0.34, 0.8); return (z) => (PIERNAS.has(z) ? l : parejo(0.6)); },
    Caminata: (t) => { const l = dos([pisada(t / 1.1, 0.6), pisada(t / 1.1 + 0.5, 0.6)], 0.32, 0.56); return (z) => (PIERNAS.has(z) ? l : parejo(0.5)); },
    // Empuja mientras el pedal baja por delante.
    'Bicicleta fija': (t) => { const w = -vueltaDe(t, 0.72); const s = Math.sin(w); const l = dos([Math.max(0, -s), Math.max(0, s)], 0.34, 0.78); return () => l; },
    // El pie empuja hacia abajo y hacia atrás: lo más fuerte es después de pasar por delante.
    'Elíptico': (t) => { const s = Math.sin(vueltaDe(t, 1.15) - 0.55); const l = dos([Math.max(0, -s), Math.max(0, s)], 0.36, 0.7); return (z) => (TRONCO.has(z) ? parejo(0.55) : l); },
    Escaladora: (t) => { const f = (s) => { const q = frac((t / 0.78 + s) / 2); return q < 0.62 ? Math.sin(PI * (q / 0.62) ** 0.7) : 0; }; const l = dos([f(0), f(1)], 0.34, 0.78); return (z) => (PIERNAS.has(z) ? l : parejo(0.5)); },
    // Piernas, tronco y brazos, en ese orden: la luz sube por el cuerpo igual que la fuerza.
    'Remo ergómetro': (t) => { const q = frac(t / 2.4); const i = q / 0.38; const pico = (a, b) => (q < 0.38 ? Math.sin(PI * lim((i - a) / (b - a))) ** 0.7 : 0); const [pi, ta, br] = [pico(-0.12, 0.78), pico(0.3, 1.05), pico(0.5, 1.25)]; const cola = q >= 0.38 ? Math.max(0, 1 - (q - 0.38) / 0.12) : 0; return (z) => parejo(0.32 + 0.8 * (PIERNAS.has(z) ? pi : TRONCO.has(z) ? ta : Math.max(br, 0.7 * cola))); },
    'Máquina de esquí': (t) => { const q = frac(t / 1.7); const f = q < 0.42 ? (q < 0.12 ? va(REPOSO, 1.12, q / 0.12) : va(1.12, 0.85, (q - 0.12) / 0.3)) : q < 0.6 ? va(0.85, 0.42, (q - 0.42) / 0.18) : va(0.42, REPOSO, (q - 0.6) / 0.4); return () => parejo(f); },
    'Empuje de trineo': (t) => { const q = frac(t / 9); if (q >= 0.55) return () => parejo(0.46); const v = q / 0.55; const c = ((suave(v) * 0.35 + v * 0.65) * 3.7) / (0.56 / 0.58); const l = dos([pisada(c, 0.58), pisada(c + 0.5, 0.58)], 0.42, 0.74); return (z) => (PIERNAS.has(z) ? l : parejo(0.72)); },
    'Cuerdas de batalla': (t) => { const c = Math.cos(t * 9.6); return (z) => (PIERNAS.has(z) || TRONCO.has(z) ? parejo(0.62) : [0.7 + 0.38 * c, 0.7 - 0.38 * c]); },
    'Plancha sobre antebrazos': (t) => { const v = 0.86 + 0.12 * Math.sin(t * 1.7); return () => parejo(v); },
    // Carga, salta, cae y se endereza; después baja caminando.
    'Saltos al cajón': (t) => { const u = t % 4.6; const k = u / 1.5; const l = [[0, 0.3], [0.22, 0.6], [0.36, 1.18], [0.45, 0.5], [0.66, 0.34], [0.78, 0.92], [1, 0.4], [1.34, 0.3], [1.9, 0.5], [2.5, 0.42], [3.07, 0.3]]; let v = l.at(-1)[1]; for (let i = 0; i < l.length - 1; i++) if (k >= l[i][0] && k < l[i + 1][0]) { v = va(l[i][1], l[i + 1][1], (k - l[i][0]) / (l[i + 1][0] - l[i][0])); break; } return () => parejo(v); },
    // Brazo y pierna contrarios, y cambia de lado en cada repetición.
    'Bird dog': (t, G) => { const f = repeticion(G, t); const otro = Math.floor(t / 3.7) % 2 === 1; const [a, b] = [f, 0.3]; return (z) => (PIERNAS.has(z) ? (otro ? [a, b] : [b, a]) : TRONCO.has(z) ? parejo(f) : otro ? [b, a] : [a, b]); },
  };
  /** Los que trabajan de un solo lado: cuánto le toca a cada uno, [derecha, izquierda]. El otro acompaña. */
  const LADO = { 'Remo con mancuerna a un brazo': [0.34, 1], 'Zancadas con mancuernas': [1, 0.6], 'Sentadilla búlgara con mancuernas': [1, 0.5], 'Curl femoral de pie': [1, 0.3], 'Patada de glúteo en máquina': [1, 0.34], 'Subidas al cajón': [1, 0.36] };

  /** Cuánto se enciende cada zona en este momento: devuelve una función zona → [derecha, izquierda]. */
  const de = (G, t) => { const c = COMPAS[G.n]; if (c) return c(t, G); if (G.seguido || G.fuerza === 'siempre') { const v = 0.82 + 0.16 * Math.sin(t * 2.2); return () => parejo(v); } const f = repeticion(G, t); const l = LADO[G.n]; const r = l ? l.map((x) => Math.max(REPOSO * 0.8, f * x)) : parejo(f); return () => r; };

  /* ── Para dónde corren las fibras ── */
  /** Cuántos hilos entran en una vuelta entera, por zona (múltiplos de 8, para que no se note dónde empieza la cuenta). */
  const HILOS = [8, 40, 120, 40, 128, 128, 32, 64, 64, 40, 120, 120, 152, 40, 128, 120, 64, 48];
  /**
   * Por cada punto del cuerpo quieto: [a lo largo del músculo 0..1, coseno, seno, lado 0 derecha · 1 izquierda].
   * El ángulo sigue igual a lo largo de una fibra, así que las rayas salen derechas en el brazo y el muslo, y en abanico en el pecho, el dorsal y la cola.
   */
  const fibras = (p, zonas, J) => {
    const n = p.length / 3; const r = new Float32Array(n * 4); const b = (h) => [J[h + '_l'].x, J[h + '_l'].y, J[h + '_l'].z]; const mez3 = (a, c, k) => a.map((v, i) => v + (c[i] - v) * k); const mas = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
    const [mu, ro, to, cl, ho, co, ma] = ['thigh', 'calf', 'foot', 'clavicle', 'upperarm', 'lowerarm', 'hand'].map(b); const [yc, yp] = [J.thigh_l.y, J.spine_03.y]; const alto = yp - yc;
    /** Alrededor de un hueso, de `a` a `c`; `d` y `h` dicen en qué parte del hueso empieza y termina el músculo. */
    const eje = (a, c, d = 0, h = 1) => { const v = c.map((x, i) => x - a[i]); const L = Math.hypot(...v); const u = v.map((x) => x / L); const e1 = [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]]; const m = Math.hypot(...e1); e1.forEach((x, i) => { e1[i] = x / m; }); const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]]; return (x, y, z) => { const q = [x - a[0], y - a[1], z - a[2]]; const s = (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) / L; const [c1, s1] = [q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2], q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2]]; const g = Math.hypot(c1, s1) || 1; return [(s - d) / (h - d), c1 / g, s1 / g]; }; };
    /** En abanico: las fibras se juntan en `i`, donde el músculo se agarra. */
    const abanico = (i, R) => (x, y) => { const [dx, dy] = [x - i[0], y - i[1]]; const g = Math.hypot(dx, dy) || 1; return [1 - g / R, dx / g, dy / g]; };
    /** Rayas derechas en una pared: `a` es para dónde se cuentan. */
    const pared = (f, y0, y1) => (x, y, z) => { const w = f(x, y, z) / 0.16; return [(y1 - y) / (y1 - y0), Math.cos(w), Math.sin(w)]; };
    const D = [null, eje(mas(ho, 0, 0.03, 0), mez3(ho, co, 0.58), -0.3, 1), abanico(mez3(ho, co, 0.14), ho[0] * 1.2), eje(ho, co, 0.1, 1), pared((x) => x, yc - 0.02, yp), pared((x, y, z) => (Math.atan2(x, z - J.spine_01.z) * 0.15 - y) * 0.72, yc + 0.03, yp), eje(co, ma), eje(mu, ro, 0.02, 1), eje(mas(mu, -0.05, 0.03, 0), ro, 0, 0.9), eje(ro, to), abanico(mas(mez3(cl, ho, 0.86), 0, 0.03, 0), ho[0] * 1.25), abanico(ho, ho[0] * 1.35), abanico(mez3(ho, co, 0.12), alto * 1.35), eje(ho, co, 0, 0.95), pared((x) => x, yc + 0.02, yp), abanico(mas(mu, 0.05, -0.1, 0), 0.25), eje(mu, ro, 0.04, 1), eje(ro, to, 0, 0.9)];
    for (let i = 0; i < n; i++) { const d = D[zonas[i * 4]]; const x = p[i * 3]; r[i * 4 + 3] = suave(0.5 + x / 0.05); if (!d) continue; const [s, c, e] = d(Math.abs(x), p[i * 3 + 1], p[i * 3 + 2]); r[i * 4] = lim(s); r[i * 4 + 1] = c; r[i * 4 + 2] = e; }
    return r;
  };
  /**
   * En ella, la luz del pectoral es plena arriba, cerca de la clavícula, y se va apagando hasta la mitad del busto: encendido entero parecía ropa pintada.
   * Queda guardado por punto en `dat.w`: 0 la luz de siempre, 255 porcelana. Hacia el medio también se
   * apaga, para que entre los dos lados no quede un borde duro. Las alturas (en partes de la talla) están elegidas a ojo.
   */
  const VELO = [0.717, 0.776];
  const velo = (k, p, dat) => { if (k !== 'mujer') return; let alto = 0; for (let i = 1; i < p.length; i += 3) alto = Math.max(alto, p[i]); for (let i = 0; i * 3 < p.length; i++) { if (dat[i * 4] !== 2) continue; const h = p[i * 3 + 1] / alto; const medio = suave((Math.abs(p[i * 3]) / alto - 0.011) / 0.03); const v = suave((h - VELO[0]) / (VELO[1] - VELO[0])) * (medio + (1 - medio) * suave((h - 0.772) / 0.022)); dat[i * 4 + 3] = Math.round(255 * (1 - v)); } };
  /**
   * Los erectores van por debajo del trapecio y del dorsal, así que no son una zona de la malla: son dos columnas a los lados de la espalda, de la cintura a
   * la altura de los omóplatos. Acá se guarda, en `dat.w` de todo lo que no es pectoral, a qué distancia queda cada punto del borde: 128 justo en el
   * borde, más alto adentro. Con la distancia, y no con un sí o no por punto, el borde sale liso. Las medidas están elegidas a ojo, en partes de la talla.
   */
  const columnas = (p, dat, J) => {
    let alto = 0; for (let i = 1; i < p.length; i += 3) alto = Math.max(alto, p[i]); const [ab, ar] = [J.pelvis.y + 0.003 * alto, mez(J.spine_03.y, J.neck_01.y, 0.36)]; const ancho = 0.041 * alto;
    for (let i = 0; i * 3 < p.length; i++) { const [x, y, z] = [Math.abs(p[i * 3]), p[i * 3 + 1], p[i * 3 + 2]]; const a = i * 4;
      /* El fondo entre las dos piernas, por atrás, va con los glúteos: suelto quedaba como un agujero gris en el medio de la luz. */
      if (dat[a] === 0 && x < 0.017 * alto && z < J.spine_02.z && y < J.pelvis.y - 0.035 * alto && y > J.thigh_l.y - 0.075 * alto) dat[a] = dat[a + 2] = 15;
      if (dat[a] === 2 || z > J.spine_02.z) continue; const k = (y - ab) / (ar - ab); const w = ancho * (0.3 + 0.7 * suave(k / 0.34)) * (1 - 0.5 * suave((k - 0.3) / 0.7)); const d = Math.min(w - x, x - 0.0045 * alto, (y - ab) * 0.6, (ar - y) * 0.4); dat[a + 3] = Math.round(255 * lim(0.5 + d * 40)); }
  };
  return { de, fibras, velo, columnas, HILOS, REPOSO, LADO, COMPAS };
})();
