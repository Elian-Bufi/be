/** Los códigos de cada máquina, a la vista. Se prende cuando el código abra el ejercicio de verdad (bases de NFC y QR). */
const CODIGOS = false;
/* Los números, las marcas, los carteles y las pantallas que llevan los equipos. Se dibujan una vez, con el nombre y el color del gimnasio. */
const KG_MANCUERNA = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40];
(() => {
  const L = TALLER.LETRAS;
  const centro = (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const P = (s, w = 600) => `${w} ${s}px Poppins, sans-serif`;
  const MO = (s, w = 500) => `${w} ${s}px "IBM Plex Mono", monospace`;
  const signo = (g, d, x, y, s, c) => { if (!d.signo) return; const o = document.createElement('canvas'); o.width = o.height = Math.ceil(s); const q = o.getContext('2d'); q.drawImage(d.signo, 0, 0, s, s); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, s, s); g.drawImage(o, x, y); };
  // Las caras de los discos: el peso, dos veces, con el aro del color del gimnasio.
  for (const [kg, aro] of [[20, 1], [15, 0], [10, 0], [5, 0]]) L.reserva('disco-' + kg, 8, 8, (g, w, h, d) => {
    centro(g); const c = w / 2; g.translate(c, c);
    g.strokeStyle = aro ? d.acento : 'rgba(255,255,255,.62)'; g.lineWidth = aro ? 7 : 3; g.beginPath(); g.arc(0, 0, c * 0.9, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.font = P(58, 700); for (const s of [0, Math.PI]) { g.save(); g.rotate(s); g.fillText(kg, 0, -c * 0.6); g.font = P(20, 600); g.fillText('KG', 0, -c * 0.34); g.font = P(58, 700); g.restore(); }
    for (const s of [Math.PI / 2, -Math.PI / 2]) { g.save(); g.rotate(s); signo(g, d, -30, -c * 0.62 - 30, 60, '#fff'); g.restore(); }
  });
  for (let i = 1; i <= 20; i++) L.reserva('pila-' + i, 2, 1, (g, w, h) => { centro(g); g.fillStyle = '#fff'; g.font = P(24, 600); g.fillText(i * 5, w / 2, h / 2 + 2); });
  for (const n of KG_MANCUERNA) L.reserva('kg-' + n, 2, 2, (g, w, h) => { centro(g); g.fillStyle = '#fff'; g.font = P(n > 9 ? 34 : 40, 700); g.fillText(n, w / 2, h / 2 + 2); });
  for (const n of [8, 12, 16, 20, 24]) L.reserva('kb-' + n, 2, 2, (g, w, h) => { centro(g); g.fillStyle = '#fff'; g.font = P(34, 700); g.fillText(n, w / 2, h / 2 + 2); });
  L.reserva('be', 4, 4, (g, w, h, d) => signo(g, d, 6, 6, w - 12, '#fff'));
  L.reserva('be-color', 4, 4, (g, w, h, d) => signo(g, d, 6, 6, w - 12, d.acento));
  const nombre = (g, w, h, d, c, peso = 600) => { centro(g); let s = h * 0.62; do { g.font = P(s, peso); s -= 1; } while (g.measureText(d.gim).width > w - 12 && s > 8); g.fillStyle = c; g.fillText(d.gim, w / 2, h / 2 + 1); };
  L.reserva('gim', 14, 2, (g, w, h, d) => nombre(g, w, h, d, '#fff'));
  L.reserva('gim-color', 14, 2, (g, w, h, d) => nombre(g, w, h, d, d.acento));
  L.reserva('gim-oscuro', 14, 2, (g, w, h, d) => nombre(g, w, h, d, '#12202c'));
  L.reserva('cajon', 6, 3, (g, w, h) => { centro(g); g.fillStyle = '#10202c'; g.font = P(66, 700); g.fillText('60', w / 2, h / 2 + 4); });
  for (const n of [5, 10, 15]) L.reserva('m-' + n, 3, 2, (g, w, h) => { centro(g); g.fillStyle = '#fff'; g.font = P(46, 600); g.fillText(n + ' m', w / 2, h / 2 + 2); });

  // Las pantallas de cardio.
  const fondo = (g, w, h, d) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#06283f'); q.addColorStop(1, '#02101c'); g.fillStyle = q; g.fillRect(0, 0, w, h); };
  L.reserva('p-cinta', 14, 8, (g, w, h, d) => {
    fondo(g, w, h, d); g.strokeStyle = d.acento; g.lineWidth = 5; g.beginPath();
    for (let i = 0; i <= 60; i++) { const x = 24 + (i / 60) * (w - 48); const y = 112 - Math.sin(i * 0.13) * 26 - Math.max(0, Math.sin(i * 0.31 + 1)) * 22 - i * 0.4; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.lineTo(w - 24, 140); g.lineTo(24, 140); g.fillStyle = d.acento + '33'; g.fill();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; for (const [i, [v, n]] of [['12:40', 'min'], ['1,36', 'km'], ['6,4', 'km/h']].entries()) { const x = 26 + i * ((w - 40) / 3); g.fillStyle = '#fff'; g.font = P(42, 300); g.fillText(v, x, 198); g.fillStyle = '#9fb6c8'; g.font = MO(17); g.fillText(n, x, 226); }
    signo(g, d, w - 54, 14, 36, d.acento); g.fillStyle = '#cfe3f0'; g.font = P(18, 500); g.fillText('Caminata · entrada en calor', 24, 38);
  });
  const chica = (k, w, h, filas) => L.reserva(k, w, h, (g, W, H, d) => { fondo(g, W, H, d); g.textAlign = 'left'; filas.forEach(([v, n], i) => { const y = ((i + 0.62) * H) / filas.length; g.fillStyle = i ? '#e8f2f9' : d.acento; g.font = P(i ? 30 : 42, 300); g.fillText(v, 16, y); const x = 22 + g.measureText(v).width; g.fillStyle = '#9fb6c8'; g.font = MO(15); g.fillText(n, x, y); }); });
  chica('p-bici', 6, 5, [['86', 'rpm'], ['18:20', 'min'], ['142', 'W']]);
  chica('p-eliptico', 8, 5, [['14:05', 'min'], ['62', 'pasos/min']]);
  chica('p-escalera', 8, 5, [['31', 'pisos'], ['9:48', 'min']]);
  chica('p-remo', 5, 5, [['2:04', '/500 m'], ['1.240', 'm'], ['26', 'paladas']]);

  // El cartel de cada equipo: nombre, qué trabaja y un código para abrirlo en la app.
  for (const q of (globalThis.EQUIPOS ?? EQUIPOS).filter((x) => !['Muebles', 'Baños'].includes(x.g))) L.reserva('placa-' + q.k, 5, 7, (g, w, h, d) => {
    g.fillStyle = '#f3f7fa'; g.fillRect(0, 0, w, h); g.fillStyle = '#0c2233'; g.fillRect(0, 0, w, 44); signo(g, d, 8, 8, 28, d.acento); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = P(13, 600); g.fillText('BE', 42, 23);
    g.fillStyle = '#0c2233'; let s = 17; do { g.font = P(s, 600); s -= 0.5; } while (g.measureText(q.n).width > w - 16 && s > 8); g.fillText(q.n, 8, 62);
    const m = (CODIGOS && typeof QRS !== 'undefined' && QRS[q.k]) || null; if (!m) { signo(g, d, w / 2 - 42, h / 2 - 22, 84, d.acento); return; } const n = 25; const t = Math.floor((w - 34) / n); const [x0, y0] = [(w - t * n) / 2, 84];
    if (m) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y * n + x] === '1') g.fillRect(x0 + x * t, y0 + y * t, t, t);
    g.font = P(10, 500); g.textAlign = 'center'; g.fillText('Miralo en la app', w / 2, h - 13);
  });
})();
