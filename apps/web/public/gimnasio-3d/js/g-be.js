/*
 * El salón, adentro de BE. La página que lo contiene dice en `<html data-be="…">` para qué lo abre:
 * - `salon`: quien administra el gimnasio lo arma. BE lo trae, lo guarda y sabe qué máquina es cada equipo.
 * - `maquina`: quien escaneó una máquina mira dónde está. No se arma ni se guarda nada.
 * Sin eso (la página para instituciones), `ANFITRION` es `null` y el salón sigue viviendo en el navegador de quien lo arma.
 *
 * Con BE no se usa el guardado del navegador: cada cambio sale por un mensaje, y solo se escucha a la página que lo contiene. Lo que entra y
 * lo que sale pasa por `soloSalon`: quedan las claves del contrato (`packages/domain/src/contratos-salon.ts`), con números que son números,
 * colores que son colores y tipos de una palabra. El motor arma HTML con esto.
 */
window.ANFITRION = (() => {
  const como = document.documentElement.dataset.be; if (como !== 'salon' && como !== 'maquina') return null;
  /** Los mismos de `TOPES_DEL_SALON`; los compara `apps/web/test/salon.test.mjs`. */
  const TOPES = { equipos: 300, escaleras: 12, columnas: 60, zonas: 40, muros: 80, paredes: 48, largo: 64000 };
  const num = (v) => { const n = Math.round(Number(v) * 1e4) / 1e4; return Number.isFinite(n) ? n || 0 : 0; };
  const pal = (v) => (/^[a-z][a-z-]*$/.test(String(v)) ? String(v) : ''); const col = (v) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : null);
  const giro = (v) => ((num(v) % 360) + 360) % 360; const punto = (p) => [num(p?.[0]), num(p?.[1])]; const contorno = (P) => P.map(punto);
  /** Lo que puede no estar: si no está, no va. */
  const si = (k, v, f) => (v === undefined || v === null ? {} : { [k]: f(v) }); const uno = (k, v) => (v ? { [k]: 1 } : {}); const color = (v) => (col(v) ? { col: col(v) } : {}); const lista = (k, v, f) => (v?.length ? { [k]: v.map(f) } : {});
  /** El cartel lleva letras o números: un gimnasio que se llama «★» abre igual. */
  const cartel = (v) => { const n = nombreSano(String(v ?? '').replace(/[\p{C}]/gu, ' ')).slice(0, 28).replace(/[\ud800-\udbff]$/, '').trim(); return /[\p{L}\p{N}]/u.test(n) ? n : 'Salón'; };
  const lugar = (q) => ({ id: num(q.id), x: num(q.x), z: num(q.z), p: num(q.p ?? 0) });
  const soloSalon = (o) => ({
    modelo: MODELOS.some((m) => m.k === o.modelo && !m.guardado) ? o.modelo : null, nombre: cartel(o.nombre), ancho: num(o.ancho), fondo: num(o.fondo), alto: num(o.alto), acento: col(o.acento) ?? '#27d5f9', marco: pal(o.marco), color: col(o.color), P: contorno(o.P),
    T: o.T.map((t) => ({ t: pal(t.t), ...uno('c', t.c), ...si('e', t.e, (v) => Math.min(1, Math.max(0, num(v)))), ...color(t.col), ...lista('v', t.v, (v) => ({ id: num(v.id), q: pal(v.q), k: num(v.k), w: num(v.w), h: num(v.h), y: num(v.y), p: num(v.p ?? 0) })) })),
    pisos: o.pisos.map((q, i) => ({ ...(i ? { P: contorno(q.P) } : {}), ...si('mat', q.mat, pal) })), escaleras: (o.escaleras ?? []).map((q) => ({ ...lugar(q), t: pal(q.t), r: giro(q.r) })), columnas: (o.columnas ?? []).map((q) => ({ ...lugar(q), f: pal(q.f), g: num(q.g) })),
    zonas: (o.zonas ?? []).map((q) => ({ ...lugar(q), w: num(q.w), d: num(q.d), h: num(q.h), ...si('m', q.m, pal), acc: pal(q.acc), l: num(q.l), ...uno('dn', q.dn), ...si('f', q.f, num), ...si('n', q.n, num), ...si('k', q.k, pal), ...si('Q', q.Q, contorno) })),
    muros: (o.muros ?? []).map((q) => ({ id: num(q.id), p: num(q.p ?? 0), a: punto(q.a), b: punto(q.b), g: num(q.g), ...si('h', q.h, num), m: pal(q.m), ...color(q.col), ...uno('pa', q.pa), ...uno('pb', q.pb), ...lista('v', q.v, (v) => ({ id: num(v.id), q: pal(v.q), k: num(v.k), w: num(v.w), h: num(v.h), y: num(v.y) })) })),
    eq: o.eq.filter((q) => EQ.has(q.k)).map((q) => ({ ...lugar(q), k: q.k, r: giro(q.r), ...(/^[0-9a-f-]{36}$/i.test(q.maq ?? '') ? { maq: q.maq } : {}) })),
  });
  /** Por qué no se puede guardar así, antes de que el servidor lo diga; `null` si se puede. */
  const sePasa = (o) => { const de = [['eq', 'equipos', 'equipos'], ['escaleras', 'escaleras', 'escaleras'], ['columnas', 'columnas', 'columnas'], ['zonas', 'zonas', 'zonas'], ['muros', 'muros', 'muros'], ['P', 'paredes', 'paredes']].find(([k, t]) => o[k].length > TOPES[t]); return de ? `Hasta ${TOPES[de[1]]} ${de[2]} por salón.` : JSON.stringify(soloSalon(o)).length > TOPES.largo ? 'El salón llegó al máximo de detalle que se puede guardar.' : null; };

  const dice = (que, datos = {}) => { if (parent !== window) parent.postMessage({ be: 'salon', que, ...datos }, self.origin); };
  let escucha = null; const cola = []; let llego = null; const abierto = new Promise((r) => { llego = r; });
  addEventListener('message', (ev) => { if (ev.source !== parent || ev.origin !== self.origin || ev.data?.be !== 'pagina') return; if (ev.data.que === 'abrir') return llego(ev.data); if (escucha) escucha(ev.data); else cola.push(ev.data); });
  let ultimo = ''; const MAQ = new Map(); const pone = (l) => { MAQ.clear(); for (const m of l ?? []) MAQ.set(m.id, m); };
  const nombreDe = (q) => (q?.maq && MAQ.get(q.maq)?.nombre) || null;
  const suya = (q) => (como === 'salon' && q?.maq && MAQ.get(q.maq)) || null;
  /**
   * El QR lo arma la página, que sabe qué dirección lleva: se le pide el de la máquina que se mira, una vez, y llegan el lado en cuadraditos
   * y su dibujo. Hasta que está, su lugar queda guardado. Una fuera de uso no lo muestra: no abre nada.
   */
  const QR = new Map(); const qr = (m) => { if (!m.enUso) return ''; const q = QR.get(m.id); if (!q && !QR.has(m.id)) { QR.set(m.id, null); dice('qr', { maquina: m.id }); } return `<button type="button" class="maq__qr" data-be-abre="${e(m.id)}" aria-label="Ver el código QR de «${e(m.nombre)}»">${q ? `<svg viewBox="-2 -2 ${q.lado + 4} ${q.lado + 4}" shape-rendering="crispEdges" aria-hidden="true"><path d="${q.camino}"/></svg>` : ''}</button>`; };
  const ponQr = ({ maquina, lado, camino }) => { if (!QR.has(maquina) || !Number.isInteger(lado) || lado < 21 || lado > 177 || typeof camino !== 'string' || !/^(?:M\d{1,3} \d{1,3}h1v1h-1z)+$/.test(camino)) return false; QR.set(maquina, { lado, camino }); return true; };
  /** Qué es el equipo en BE: lo que muestra su máquina y cuánto se abrió, o que todavía no tiene. `ubica`: la que se está ubicando. */
  const ficha = (q, ubica) => {
    if (como !== 'salon' || api.primera || esMueble(q.k)) return ''; const m = MAQ.get(q.maq);
    if (m) return `<section class="maq"><p class="mono">Al escanearla</p>${m.enUso ? `<p class="maq__v"><b>${nn(m.veces)}</b> ${m.veces === 1 ? 'vez' : 'veces'} en 30 días</p>` : '<p class="nota">Está fuera de uso: su código no abre.</p>'}<p class="nota">Muestra ${e(enLista(m.ejercicios))}.</p><div class="acc acc--2"><button type="button" class="bo bo--no" data-be-abre="${e(m.id)}" data-entera>Ver la máquina</button><button type="button" class="bo bo--no" data-be-suelta>Separarla</button></div></section>`;
    if (ubica) return `<section class="maq"><p class="mono">La máquina de BE</p><h3>¿Es «${e(ubica.nombre)}»?</h3><button type="button" class="bo bo--si bo--ancho" data-be-es>${I('tilde', 17)}Sí, es esta</button><button type="button" class="bo bo--no bo--ancho" data-be-deja>Dejarla para después</button></section>`;
    return `<section class="maq"><p class="mono">La máquina de BE</p><p class="nota">Este equipo todavía no tiene una: nadie puede escanearlo.</p><button type="button" class="bo bo--si bo--ancho" data-be-une>Elegir su máquina</button></section>`;
  };
  const api = {
    /** Todavía no eligió desde cuál empezar: nada de lo que se ve es suyo, y no sale. */
    primera: false,
    como, soloSalon, sePasa, dice, abierto, pone, nombreDe, suya, qr, ponQr, ficha, equipo: null, nombre: '', ejercicio: '',
    /** Cuál de los salones que mandó BE está puesto. Vuelve con cada cambio: así la página sabe si se hizo sobre uno que ya no es el último. */
    vuelta: 0,
    oye: (f) => { escucha = f; for (const m of cola.splice(0)) f(m); },
    /** Lo que hay ya está guardado: no se vuelve a mandar hasta que cambie. */
    yaEsta: (o) => { ultimo = JSON.stringify(soloSalon(o)); },
    cambio(o) { if (como !== 'salon' || this.primera) return; const s = soloSalon(o); const t = JSON.stringify(s); if (t === ultimo) return; ultimo = t; dice('cambio', { salon: s, vuelta: this.vuelta }); },
  };
  return api;
})();
window.ANFITRION?.dice('pide');
