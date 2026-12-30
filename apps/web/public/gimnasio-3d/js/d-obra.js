/*
 * De qué es el salón: los tipos de piso y los colores de pared que se pueden elegir. Cada piso se pinta en un lienzo de 1024 puntos que repite cada
 * 2 metros; `b` es cuánto refleja (1 es la goma de siempre). El caucho con motas lo pinta t-sala.js, que ya lo tenía.
 */
const MATERIALES = (() => {
  const L = 1024; const TAU = Math.PI * 2;
  const llena = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, L, L); };
  /** Dibuja algo también del otro lado cuando cae sobre el borde, para que al repetirse no se note la costura. */
  const vuelta = (px, py, r, f) => { for (const a of [-L, 0, L]) for (const b of [-L, 0, L]) if (px + a + r > 0 && px + a - r < L && py + b + r > 0 && py + b - r < L) f(px + a, py + b); };
  const grano = (x, r, n, colores, t = 2.2) => { for (let i = 0; i < n; i++) { const [c, a, b] = colores[Math.floor(r() * colores.length)]; x.fillStyle = `rgba(${c},${(a + r() * b).toFixed(3)})`; const s = 0.7 + r() * t; x.fillRect(r() * L, r() * L, s, s * (0.6 + r() * 0.8)); } };
  const nubes = (x, r, n, c, a, r0 = 90, r1 = 260) => { for (let i = 0; i < n; i++) { const R = r0 + r() * (r1 - r0); const f = a * (0.4 + r() * 0.6); vuelta(r() * L, r() * L, R, (px, py) => { const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(${c},${f.toFixed(3)})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - R, py - R, R * 2, R * 2); }); } };
  const juntas = (x, cada, c, w = 2) => { x.fillStyle = c; for (let q = 0; q < L; q += cada) { x.fillRect(q, 0, w, L); x.fillRect(0, q, L, w); } };
  /** Tablas a lo largo del salón, trabadas, cada una con su tono y su veta. */
  const tablas = (tonos, veta) => (x, r) => {
    const N = 12; const w = L / N; llena(x, tonos[0]);
    for (let i = 0; i < N; i++) {
      const corte = Math.floor(r() * L); const largo = L / 2; for (let k = 0; k < 2; k++) {
        const y = (corte + k * largo) % L; const tono = tonos[Math.floor(r() * tonos.length)]; for (const d of [0, -L]) { x.fillStyle = tono; x.fillRect(i * w, y + d, w, largo); }
        x.save(); x.beginPath(); x.rect(i * w, y, w, largo); x.rect(i * w, y - L, w, largo); x.clip(); for (let v = 0; v < 9; v++) { const px = i * w + r() * w; const am = 2 + r() * 5; const fa = r() * TAU; const on = 1 + Math.floor(r() * 2); x.strokeStyle = `rgba(${veta},${(0.05 + r() * 0.12).toFixed(3)})`; x.lineWidth = 0.7 + r() * 2.2; x.beginPath(); for (let q = -8; q <= L + 8; q += 16) x.lineTo(px + Math.sin((q / L) * TAU * on + fa) * am, q); x.stroke(); } x.restore();
        x.fillStyle = `rgba(${veta},.5)`; x.fillRect(i * w, y, w, 1.6);
      }
      x.fillStyle = `rgba(${veta},.55)`; x.fillRect(i * w, 0, 1.7, L);
    }
  };
  const pasto = (base, claros, oscuro) => (x, r) => { llena(x, base); nubes(x, r, 16, oscuro, 0.16); for (let i = 0; i < 52000; i++) { const c = r() < 0.42 ? oscuro : claros[Math.floor(r() * claros.length)]; x.strokeStyle = `rgba(${c},${(0.22 + r() * 0.4).toFixed(3)})`; x.lineWidth = 0.9 + r() * 0.9; const [px, py] = [r() * L, r() * L]; const a = r() * TAU; const l = 3 + r() * 6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } };
  return {
    caucho: { n: 'Caucho con motas', b: 1, c: 'radial-gradient(circle at 26% 30%, #27aacd 0 1.3px, transparent 1.8px), radial-gradient(circle at 68% 24%, #a0b6c8 0 1.2px, transparent 1.7px), radial-gradient(circle at 44% 66%, #7f95a8 0 1.4px, transparent 1.9px), radial-gradient(circle at 80% 72%, #27aacd 0 1.1px, transparent 1.6px), #2a3541' },
    negro: { n: 'Caucho negro', b: 0.75, c: '#1a1c1f', pinta: (x, r) => { llena(x, '#26292d'); grano(x, r, 24000, [['8,9,11', 0.2, 0.4], ['70,75,82', 0.1, 0.22]]); juntas(x, L / 2, 'rgba(0,0,0,.6)'); } },
    gris: { n: 'Caucho gris', b: 0.75, c: '#7d848b', pinta: (x, r) => { llena(x, '#868d94'); grano(x, r, 26000, [['52,57,63', 0.2, 0.38], ['196,202,208', 0.14, 0.3]]); juntas(x, L / 2, 'rgba(20,24,28,.5)'); } },
    roble: { n: 'Madera clara', b: 1.25, c: 'repeating-linear-gradient(90deg, #c69a68 0 7px, #b98a57 7px 8px, #cfa677 8px 16px, #a87b4b 16px 17px)', pinta: tablas(['#c79c6b', '#bd9060', '#cfa779', '#c29564', '#b68857'], '92,58,28') },
    nogal: { n: 'Madera oscura', b: 1.35, c: 'repeating-linear-gradient(90deg, #6e4a30 0 7px, #3f2817 7px 8px, #7b5437 8px 16px, #3f2817 16px 17px)', pinta: tablas(['#70492e', '#644028', '#7c5336', '#6b452b', '#5b3922'], '30,16,8') },
    cemento: { n: 'Cemento alisado', b: 1.7, c: 'radial-gradient(circle at 30% 30%, #b2b5b6, transparent 60%), radial-gradient(circle at 76% 70%, #8b9092, transparent 60%), #9ea2a4', pinta: (x, r) => { llena(x, '#a2a5a6'); nubes(x, r, 60, '200,202,202', 0.2, 60, 240); nubes(x, r, 60, '98,103,106', 0.17, 50, 220); grano(x, r, 7000, [['70,74,78', 0.05, 0.14], ['226,228,228', 0.05, 0.14]], 1.6); x.fillStyle = 'rgba(50,54,58,.5)'; x.fillRect(0, 0, 3, L); x.fillRect(0, 0, L, 3); } },
    porcelanato: { n: 'Porcelanato claro', b: 2.3, c: 'linear-gradient(90deg, transparent 48%, #a9aba9 48% 52%, transparent 52%), linear-gradient(transparent 48%, #a9aba9 48% 52%, transparent 52%), #dcdad4', pinta: (x, r) => { llena(x, '#dedcd6'); for (const a of [0, 1]) for (const b of [0, 1]) { x.save(); x.beginPath(); x.rect((a * L) / 2, (b * L) / 2, L / 2, L / 2); x.clip(); x.fillStyle = `rgba(150,146,138,${(r() * 0.1).toFixed(3)})`; x.fillRect(0, 0, L, L); for (let v = 0; v < 5; v++) { x.strokeStyle = `rgba(140,136,130,${(0.08 + r() * 0.14).toFixed(3)})`; x.lineWidth = 0.8 + r() * 3; let [px, py] = [(a + r()) * (L / 2), (b * L) / 2 - 10]; x.beginPath(); x.moveTo(px, py); while (py < ((b + 1) * L) / 2 + 10) { px += (r() - 0.42) * 46; py += 14 + r() * 34; x.lineTo(px, py); } x.stroke(); } x.restore(); } juntas(x, L / 2, 'rgba(112,112,110,.85)', 3); } },
    pasto: { n: 'Césped sintético', b: 0, c: 'repeating-linear-gradient(98deg, #3c8a3f 0 1.5px, #2a6a30 1.5px 3px, #4a9c47 3px 4px)', pinta: pasto('#58a552', ['128,204,108', '96,178,92', '164,222,130'], '48,112,52') },
    pastoazul: { n: 'Césped azul', b: 0, c: 'repeating-linear-gradient(98deg, #2d6fb3 0 1.5px, #1c4f8a 1.5px 3px, #3f86cc 3px 4px)', pinta: pasto('#3f86d0', ['112,178,240', '78,146,218', '150,204,248'], '34,84,150') },
    pista: { n: 'Pista de atletismo', b: 0.25, c: 'radial-gradient(circle at 30% 34%, #d9805f 0 1.2px, transparent 1.7px), radial-gradient(circle at 70% 64%, #7c2c1b 0 1.2px, transparent 1.7px), #b04a30', pinta: (x, r) => { llena(x, '#c65a3e'); grano(x, r, 30000, [['140,54,34', 0.2, 0.42], ['236,150,118', 0.14, 0.32], ['178,76,52', 0.2, 0.4]], 2.6); } },
  };
})();
/** El tipo de piso de una planta o de una zona; lo que no se conoce, el de siempre. */
const materialDe = (k) => (MATERIALES[k] ? k : 'caucho');
/** Los colores de pared. El primero es el del salón: azul noche de noche, casi blanco de día. */
const PINTURAS = [[null, 'El del salón'], ['#f3f3f0', 'Blanco'], ['#e6dccb', 'Hueso'], ['#c8b08e', 'Arena'], ['#b9bfc4', 'Gris claro'], ['#7f878e', 'Gris'], ['#434b53', 'Grafito'], ['#1d2023', 'Negro'], ['#1f4f92', 'Azul'], ['#7ab2d4', 'Celeste'], ['#5fa79b', 'Verde agua'], ['#2f6b4a', 'Verde'], ['#d3a032', 'Mostaza'], ['#d9682b', 'Naranja'], ['#b3302d', 'Rojo'], ['#6b2230', 'Bordó'], ['#5b4593', 'Violeta']];
