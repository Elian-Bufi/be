'use client';

/**
 * El foco no se pierde cuando lo que lo tenía ya no está: una plantilla que se abre y se lleva la lista, un botón que hizo lo
 * suyo, un aviso que se cerró. El navegador lo manda al comienzo de la página sin decir nada, y quien usa el teclado o un lector
 * de pantalla queda afuera de lo que estaba haciendo. Acá sigue donde corresponde:
 * - **De un «Ver más» que ya no hace falta,** en lo primero que apareció. Con el teclado, también si el botón queda: está después de
 *   todo lo nuevo, y habría que volver para atrás a buscarlo.
 * - **De algo de paso** (el aviso de abajo), en lo que lo tenía antes.
 * - **De un elemento que se fue de una lista,** en el que ocupa su lugar.
 * - **De lo demás,** en el título de la parte donde estaba o, si se fue entera, en el de la página. De vuelta en una lista, en la
 *   tapa por la que se había entrado. Con una ventana abierta, en el de la ventana: lo de atrás no se puede enfocar.
 *
 * Con el mouse pasa lo mismo sin mover la página: solo con el teclado se la corre hasta donde quedó el foco. Lo que una pieza ya
 * resuelve —una ventana que vuelve al botón que la abrió, un menú— no llega a perderse, y lo que la persona soltó sola no se toca.
 */
import { useEffect, type RefObject } from 'react';

/** Está un momento y se va: no es donde se estaba. */
const DE_PASO = '.aviso-flotante';
const VER_MAS = '.be-ver-mas';
const CONTROL = 'a[href], button:not(:disabled), input:not(:disabled)';
/** A dónde va el foco en una parte de la página: al filtro puesto, a su título o a lo que dice que no se pudo leer. */
const TITULO = '.be-filtros input:checked, :is(h1, h2, h3):not(.visualmente-oculto), .be-falla';
/** Lo que se le da a la página para terminar de cambiar, en milisegundos. */
const ESPERA = 50;

const esLista = (n: Element): boolean => n.tagName === 'UL' || n.tagName === 'OL' || n.tagName === 'TBODY';
/** Los elementos de una lista o, de una tabla, sus filas. */
const listaDe = (n: Element): Element | null => (n instanceof HTMLTableElement ? (n.tBodies[0] ?? null) : esLista(n) ? n : null);
const controlDe = (n: Element | undefined): HTMLElement | null => n?.querySelector<HTMLElement>(CONTROL) ?? null;
/** El título de una parte de la página; si es un enlace, el enlace. */
function tituloDe(n: Element): HTMLElement | null {
  const titulo = n.querySelector<HTMLElement>(TITULO);
  return titulo?.querySelector<HTMLElement>('a[href]') ?? titulo;
}

/** La hoja o, si hay ventanas abiertas, la de más arriba. */
const loQueSePuedeEnfocar = (hoja: HTMLElement): HTMLElement => [...hoja.querySelectorAll<HTMLElement>('dialog[open]')].at(-1) ?? hoja;

/** Cuida el foco adentro de la hoja. Devuelve cómo dejar de hacerlo. */
export function cuidarElFoco(hoja: HTMLElement): () => void {
  /** Lo último que tuvo el foco en la hoja; `null` si se fue a otro lado. */
  let tenia: HTMLElement | null = null;
  let conTeclado = false;
  /** Dónde se estaba: lo que tenía el foco y, hacia afuera, lo que lo contiene; cada uno con su lugar entre los de al lado. */
  let camino: { readonly nodo: HTMLElement; readonly lugar: number }[] = [];
  /** Al tocar un «Ver más», los que ya estaban en su lista. */
  let alVerMas: { readonly lista: Element; readonly estaban: ReadonlySet<Element>; readonly conTeclado: boolean } | null = null;
  const loPrimeroNuevo = (): HTMLElement | null => {
    if (!alVerMas) return null;
    const { lista, estaban } = alVerMas;
    return controlDe([...lista.children].find((e) => !estaban.has(e)));
  };
  /** El enlace de la tapa por la que se entró. */
  let porCual: string | null = null;
  let reloj: number | null = null;

  const alEnfocar = ({ target }: FocusEvent) => {
    tenia = target instanceof HTMLElement && hoja.contains(target) ? target : null;
    if (!tenia) return;
    conTeclado = tenia.matches(':focus-visible');
    if (tenia.closest(DE_PASO)) return;
    camino = [];
    for (let n = tenia; n !== hoja && n.parentElement; n = n.parentElement) camino.push({ nodo: n, lugar: [...n.parentElement.children].indexOf(n) });
  };
  // Si lo que lo tenía sigue ahí, la persona lo soltó: tocó un lugar vacío.
  const alSoltar = () =>
    window.setTimeout(() => {
      if (tenia?.isConnected && document.activeElement === document.body) tenia = null;
    });
  const alTocar = ({ target, detail }: MouseEvent) => {
    let antes = target instanceof Element ? (target.closest(VER_MAS)?.previousElementSibling ?? null) : null;
    while (antes && !listaDe(antes)) antes = antes.previousElementSibling;
    const lista = antes ? listaDe(antes) : null;
    // Un clic del teclado no cuenta toques: `detail` es cero.
    if (lista) alVerMas = { lista, estaban: new Set(lista.children), conTeclado: detail === 0 };
  };

  function* aDonde(perdido: HTMLElement): Generator<HTMLElement | null> {
    if (perdido.matches(VER_MAS)) yield loPrimeroNuevo();
    const antes = camino[0]?.nodo;
    if (antes && antes !== perdido && antes.isConnected) yield antes;
    let seFue: { readonly lugar: number } | null = null;
    for (const paso of camino) {
      const { nodo } = paso;
      if (nodo.isConnected) {
        if (seFue && esLista(nodo)) yield controlDe(nodo.children[Math.min(seFue.lugar, nodo.children.length - 1)]);
        yield tituloDe(nodo);
      }
      seFue = nodo.isConnected ? null : paso;
    }
    // Se fue todo: cambió la página. Si se entró por una tapa, queda anotada para la vuelta.
    const deSuTapa = perdido.closest('[data-tapa]')?.querySelector('a[href]')?.getAttribute('href') ?? null;
    if (deSuTapa) porCual = deSuTapa;
    else if (porCual) {
      yield [...hoja.querySelectorAll<HTMLElement>('[data-tapa] a[href]')].find((a) => a.getAttribute('href') === porCual) ?? null;
      // La lista todavía se está leyendo: puede estar por llegar.
      if (hoja.querySelector('.be-tapas[aria-busy]')) return;
    }
    yield tituloDe(loQueSePuedeEnfocar(hoja));
  }

  const seguir = () => {
    reloj = null;
    if (!tenia || tenia.isConnected || document.activeElement !== document.body) return;
    for (const destino of aDonde(tenia)) {
      if (!destino) continue;
      if (!destino.matches(CONTROL) && !destino.hasAttribute('tabindex')) destino.tabIndex = -1;
      destino.focus({ preventScroll: !conTeclado });
      if (document.activeElement === destino) return;
    }
    // Todavía no hay a dónde (se está leyendo): se vuelve a probar con el próximo cambio.
  };
  const mirar = new MutationObserver(() => {
    if (tenia && !tenia.isConnected) reloj ??= window.setTimeout(seguir, ESPERA);
    else if (alVerMas?.conTeclado && tenia?.matches(VER_MAS)) {
      const nuevo = loPrimeroNuevo();
      if (!nuevo) return;
      alVerMas = null;
      nuevo.focus();
    }
  });

  document.addEventListener('focusin', alEnfocar);
  hoja.addEventListener('focusout', alSoltar);
  hoja.addEventListener('click', alTocar, true);
  mirar.observe(hoja, { childList: true, subtree: true });
  return () => {
    document.removeEventListener('focusin', alEnfocar);
    hoja.removeEventListener('focusout', alSoltar);
    hoja.removeEventListener('click', alTocar, true);
    mirar.disconnect();
    if (reloj !== null) window.clearTimeout(reloj);
  };
}

export function useNoPerderElFoco(raiz: RefObject<HTMLElement | null>): void {
  useEffect(() => (raiz.current ? cuidarElFoco(raiz.current) : undefined), [raiz]);
}
