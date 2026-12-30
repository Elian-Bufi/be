/*
 * Un color propio, elegido en un dial: se gira alrededor del aro y se dice cuánta fuerza tiene. Ocupa el lugar del selector del sistema.
 */
const TONO = (() => {
  /** Cuánta fuerza: saturación y claridad. Las tres se leen como luz encendida, de noche y de día. */
  const FUERZAS = [['suave', 'Suave', 68, 72], ['pleno', 'Pleno', 92, 59], ['hondo', 'Hondo', 78, 47]];
  const hex = (h, s, l) => { const a = (s / 100) * Math.min(l / 100, 1 - l / 100); const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
  const partes = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); const [x, n] = [Math.max(r, g, b), Math.min(r, g, b)]; const l = (x + n) / 2; const d = x - n; const h = !d ? 200 : x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [d ? h * 60 : 200, d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l * 100]; };
  let caja = null; let E = null;
  const pinta = () => { const [, , s, l] = FUERZAS.find((q) => q[0] === E.f); E.c = hex(E.h, s, l); caja.style.setProperty('--c', E.c); caja.style.setProperty('--g', `${E.h}deg`); $('.tono__c b', caja).textContent = E.c; const d = $('.tono__d', caja); d.setAttribute('aria-valuenow', Math.round(E.h)); for (const b of caja.querySelectorAll('[data-fuerza]')) { const q = FUERZAS.find((x) => x[0] === b.dataset.fuerza); b.style.setProperty('--t', hex(E.h, q[2], q[3])); b.setAttribute('aria-pressed', q[0] === E.f); } };
  const cambia = () => { pinta(); E.mientras(E.c); };
  const cerrar = () => { if (!E) return; const e = E; E = null; try { caja.hidePopover(); } catch {} caja.remove(); e.queda(e.toco ? e.c : e.era); if (e.boton.isConnected) e.boton.focus({ preventScroll: true }); else document.querySelector('[data-tono]')?.focus({ preventScroll: true }); };
  const armar = () => {
    caja = document.createElement('div'); caja.className = 'tono'; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Elegir un color propio'); caja.setAttribute('popover', 'manual');
    caja.innerHTML = `<div class="tono__d" role="slider" tabindex="0" aria-label="Tono" aria-valuemin="0" aria-valuemax="359"></div><div class="tono__m"></div><div class="tono__c"><i></i><b></b></div><div class="tono__t" role="group" aria-label="Fuerza">${FUERZAS.map(([k, n]) => `<button type="button" data-fuerza="${k}">${n}</button>`).join('')}</div>`;
    const d = $('.tono__d', caja); let va = false; const gira = (ev) => { const r = d.getBoundingClientRect(); E.h = (Math.atan2(ev.clientX - r.left - r.width / 2, r.top + r.height / 2 - ev.clientY) * 180 / Math.PI + 360) % 360; E.toco = true; cambia(); };
    d.addEventListener('pointerdown', (ev) => { va = true; d.setPointerCapture(ev.pointerId); gira(ev); }); d.addEventListener('pointermove', (ev) => { if (va) gira(ev); }); for (const t of ['pointerup', 'pointercancel']) d.addEventListener(t, () => { va = false; });
    caja.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') { E.toco = false; return cerrar(); } if (ev.key === 'Enter' && ev.target === d) return cerrar(); const p = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (!p || ev.target !== d) return; ev.preventDefault(); E.h = (E.h + p * (ev.shiftKey ? 15 : 3) + 360) % 360; E.toco = true; cambia(); });
    caja.addEventListener('click', (ev) => { const b = ev.target.closest('[data-fuerza]'); if (b) { E.f = b.dataset.fuerza; E.toco = true; cambia(); } });
    addEventListener('pointerdown', (ev) => { if (E && !caja.contains(ev.target)) { if (ev.target.closest?.('[data-tono]')) E.mismo = true; cerrar(); } }, true); addEventListener('resize', cerrar);
  };
  /** `mientras`: con cada color por el que se pasa. `queda`: una sola vez, al cerrar, con el elegido. */
  const abrir = (boton, color, { mientras, queda }) => {
    if (E) return cerrar(); if (!caja) armar(); const [h, , l] = partes(color); const f = FUERZAS.map((q) => [q[0], Math.abs(q[3] - l)]).sort((a, b) => a[1] - b[1])[0][0]; E = { h, f, c: color, era: color, toco: false, boton, mientras, queda };
    boton.closest('.gy').append(caja); pinta(); try { caja.showPopover(); } catch {} const r = boton.getBoundingClientRect(); const [w, a] = [caja.offsetWidth, caja.offsetHeight]; caja.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.right - w))}px`; caja.style.top = `${r.bottom + a + 12 < innerHeight ? r.bottom + 8 : Math.max(12, r.top - a - 8)}px`; $('.tono__d', caja).focus({ preventScroll: true });
  };
  return { abrir, cerrar };
})();
