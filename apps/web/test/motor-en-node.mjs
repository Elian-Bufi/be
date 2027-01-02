/**
 * El motor del gimnasio (`public/gimnasio-3d`) andando en Node, para probar lo que hace y no cómo está escrito. Corre su código de verdad:
 * los datos, las reglas del edificio, `g-be.js`, `g-planta.js` y `g-app.js`. Lo que dibuja (three, la escena, la cámara) es de mentira:
 * contesta a todo y no hace nada. La página también: guarda lo que se le escribe y avisa a quien la escucha.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const js = (nombre) => readFileSync(new URL(`../public/gimnasio-3d/js/${nombre}.js`, import.meta.url), 'utf8');

/** Algo que contesta a todo: se llama, se lee y se recorre, y siempre da otro igual. Como número vale 0; como lista, está vacía. */
function deMentira(fijo = {}) {
  const f = function () {};
  return new Proxy(f, {
    get: (_, k) => {
      if (Object.hasOwn(fijo, k)) return fijo[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return [][Symbol.iterator];
      return k === 'then' ? undefined : deMentira();
    },
    set: (_, k, v) => {
      fijo[k] = v;
      return true;
    },
    apply: () => deMentira(),
    construct: () => deMentira(),
  });
}

/** Un elemento de la página. `partes` son los que se le piden con un selector: el mismo selector da siempre el mismo. */
function elemento(datos = {}) {
  const oyen = new Map();
  const clases = new Set();
  const atributos = new Map();
  const partes = new Map();
  let escrito = '';
  const yo = {
    /** Al reescribirlo, lo que tenía adentro ya no está. */
    get innerHTML() {
      return escrito;
    },
    set innerHTML(h) {
      escrito = h;
      partes.clear();
    },
    tagName: 'BUTTON', textContent: '', value: '', hidden: false, inert: false, isConnected: true, className: '', scrollTop: 0, offsetWidth: 300, offsetHeight: 40, disabled: false,
    dataset: { ...datos },
    style: { setProperty() {}, removeProperty() {} },
    classList: { add: (...c) => c.forEach((x) => clases.add(x)), remove: (...c) => c.forEach((x) => clases.delete(x)), contains: (c) => clases.has(c), toggle: (c, v = !clases.has(c)) => (v ? clases.add(c) : clases.delete(c)) },
    addEventListener: (que, f) => oyen.set(que, [...(oyen.get(que) ?? []), f]),
    setAttribute: (k, v) => atributos.set(k, String(v)),
    removeAttribute: (k) => atributos.delete(k),
    hasAttribute: (k) => atributos.has(k),
    getAttribute: (k) => atributos.get(k) ?? null,
    getAttributeNames: () => [...atributos.keys()],
    toggleAttribute: (k, v = !atributos.has(k)) => (v ? atributos.set(k, '') : atributos.delete(k)),
    querySelector: (s) => {
      if (yo.noTiene?.(s)) return null;
      if (!partes.has(s)) partes.set(s, elemento());
      return partes.get(s);
    },
    querySelectorAll: () => [],
    insertAdjacentHTML: (_, h) => void (escrito += h),
    /** Solo importa de qué `data-…` se trata: es lo que mira el motor. */
    closest: (s) => (Object.keys(yo.dataset).some((k) => new RegExp(`\\[data-${k.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}[\\]=]`).test(s)) ? yo : null),
    matches: (s) => yo.closest(s) !== null,
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 100, height: 40, left: 0, top: 0, right: 100, bottom: 40 }),
    focus() {}, blur() {}, after() {}, append() {}, remove() {}, click: () => yo.suena('click', { target: yo }), setPointerCapture() {}, contains: () => false, scrollTo() {}, animate: () => deMentira(),
    suena: (que, ev) => (oyen.get(que) ?? []).forEach((f) => f({ preventDefault() {}, stopPropagation() {}, target: yo, ...ev })),
  };
  return yo;
}

/**
 * Abre el salón como lo abre BE. `como`: «salon» o «maquina». Devuelve con qué tocarlo y lo que le dijo a la página.
 * - `manda(que, datos)`: lo que manda la página de BE.
 * - `toca({ hace: 'deshacer' })`: un toque en un botón con ese `data-hace`.
 * - `ve(codigo)`: lo que vale algo del motor.
 * `pide`: lo demás que se le pide al abrir (`equipo`, `ejercicio`).
 */
export async function abrirElMotor({ como = 'salon', salon = null, maquinas = [], modo = 'armar', mas = {}, pide = {} } = {}) {
  const dichos = [];
  const delaVentana = new Map();
  const padre = { postMessage: (d) => dichos.push(d), location: { origin: 'https://be.example' } };
  const raiz = elemento();
  const creados = [];
  const crear = () => {
    const nuevo = elemento();
    creados.push(nuevo);
    return nuevo;
  };
  const documento = elemento();
  Object.assign(documento, {
    documentElement: Object.assign(elemento({ be: como }), {}), body: elemento(), activeElement: null, createElement: crear, createElementNS: crear, elementFromPoint: () => null,
    fonts: { load: async () => [], ready: Promise.resolve() }, querySelector: (s) => (s === '.gy' ? raiz : raiz.querySelector(s)),
  });
  let reloj = 0;
  const fallas = [];
  const ventana = vm.createContext({
    parent: padre, document: documento, console, performance: { now: () => (reloj += 1000), mark() {} }, innerWidth: 1480, innerHeight: 665, CSS: { escape: String },
    location: { hash: '', origin: 'https://be.example', reload() {} }, history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} },
    addEventListener: (que, f) => delaVentana.set(que, [...(delaVentana.get(que) ?? []), f]), removeEventListener() {},
    setTimeout: (f, ms = 0) => (ms > 100 ? 0 : setTimeout(() => { try { f(); } catch (x) { fallas.push(x); } }, 0)), clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: (f) => setTimeout(() => f(reloj), 0), cancelAnimationFrame() {},
    Image: class { set src(_) { setTimeout(() => this.onload?.(), 0); } },
  });
  vm.runInContext('var window = globalThis; var self = { origin: "https://be.example" }; window.SOMBRAS = 1; window.CUERPOS = 1;', ventana);
  // Lo que dibuja, de mentira.
  const puntoEnPantalla = (x, y, z) => [x * 10 + 500, z * 10 + 300, true];
  const sala = deMentira({ yDe: () => 0, S: { nivel: null } });
  const escena = deMentira({ enPantalla: puntoEnPantalla, sala, gente: new Map(), equipos: new Map(), anda: true, Q: { nivel: 2 }, lz: elemento(), caliente: async () => {}, alPaso: new Set(), E: {}, enPiso: (x, y) => ({ x: (x - 500) / 10, z: (y - 300) / 10 }), cine: deMentira({ quieta: false }), C: { t: { x: 0, z: 0 } }, Mt: { t: { x: 0, z: 0 } } });
  const mando = deMentira({ M: { edita: false, quieto: false, modo: 'orbita', arrastra: false }, camina: false, cancela: () => {} });
  Object.assign(ventana, {
    THREE: deMentira(), V: () => deMentira(), montarEscena: () => escena, montarMarcas: () => deMentira(), montarMando: () => mando, montarPisos: () => deMentira({ varios: () => false, tope: () => 0, sep: 0 }), montarGentio: () => deMentira(), TONO: deMentira(),
    EQ3: new Proxy({}, { get: () => ({ gestos: [{ n: '' }, { n: '' }] }) }), CUERPO3D: deMentira({ texturas: async () => {}, dos: () => true }), FIGURA: deMentira(), PINTURA: deMentira({ TERMINA: { grafito: { n: 'Grafito' } } }), LUZ: deMentira(), ...mas,
  });
  vm.runInContext(js('t-piezas').split('\n').filter((l) => /^const (lim|suave|PI) = /.test(l)).join('\n') + '\nconst GESTO_DE = new Map(); const CODIGOS = false; const ANGULO_MAQUETA = -0.46; const miradorDe = () => ({ fov: 50 });', ventana);
  for (const f of ['d-catalogo', 'd-laminas', 'd-planes', 'd-iconos', 'd-equipos', 'd-lados', 'd-obra', 't-planta', 'g-salon', 'g-edificio', 'g-zonas', 'g-muros', 'g-camino', 'g-cuentas', 'g-planta', 'g-llevar', 'g-be', 'g-app']) vm.runInContext(js(f), ventana, { filename: `${f}.js` });
  const llega = (data) => (delaVentana.get('message') ?? []).forEach((f) => f({ source: padre, origin: 'https://be.example', data: { be: 'pagina', ...data } }));
  llega({ que: 'abrir', salon, modelo: null, maquinas, modo, nombre: 'Mitre', ...pide });
  const manda = (que, datos = {}) => llega({ que, ...datos });
  const ve = (codigo) => JSON.parse(vm.runInContext(`JSON.stringify((${codigo}) ?? null)`, ventana));
  for (let i = 0; i < 400 && !dichos.some((d) => d.que === 'listo'); i++) await new Promise((r) => setTimeout(r, 5));
  if (!dichos.some((d) => d.que === 'listo')) throw new Error(`el motor no llegó a abrir: ${fallas[0]?.stack ?? 'sin decir por qué'}`);
  // Por vueltas y no por tiempo: con la máquina ocupada, 30 ms pasan antes de que el motor termine lo que dejó pedido.
  for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 1));
  const aviso = raiz.querySelector('.gy-aviso');
  return {
    manda, ve, raiz, fallas, escena, ventana,
    toca: (datos) => raiz.suena('click', { target: elemento(datos) }),
    corre: (codigo) => vm.runInContext(codigo, ventana),
    /** Una tecla, con el foco en `target`. */
    tecla: (key, target) => (delaVentana.get('keydown') ?? []).forEach((f) => f({ key, preventDefault() {}, target })),
    /** Uno de los elementos que el motor creó, por su clase, y uno con esos datos para tocarlo. */
    creado: (clase) => creados.find((x) => x.className === clase),
    elemento,
    /** Un cuadro del dibujo: pone cada cosa en su lugar. */
    cuadro: () => (delaVentana.get('resize') ?? []).forEach((f) => f({})),
    /** Lo último que el motor le contó a la página, de ese tipo. */
    dijo: (que) => dichos.filter((d) => d.que === que).map((d) => JSON.parse(JSON.stringify(d))),
    /** El aviso a la vista, con el botón que ofrece. */
    aviso: () => ({ dice: /<span>(.*?)<\/span>/.exec(aviso.innerHTML)?.[1] ?? '', boton: /<button[^>]*>(.*?)<\/button>/.exec(aviso.innerHTML)?.[1] ?? null }),
    /** Toca el botón del aviso. */
    tocaElAviso: () => aviso.querySelector('button').click(),
  };
}
