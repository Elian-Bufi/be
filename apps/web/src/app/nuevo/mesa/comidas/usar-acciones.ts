'use client';

/**
 * Lo que se puede hacer en la mesa, ya dicho: cada acción cambia el plan (`estructura.ts`), queda en deshacer con su nombre, lleva el
 * foco a lo que se tocó y le avisa al lector de pantalla cómo quedó.
 * - **Quitar no pregunta:** se hace, y el aviso ofrece deshacerlo. Preguntar cada vez cansa, y a la quinta se contesta sin leer.
 * - **Lo que no entra se dice,** con el tope, y no se hace nada.
 * - **Deshacer algo de otro día lleva a ese día:** si no, parecería que no pasó nada.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { opcionesQueSiguen } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { enComidas, enOpciones } from '../../plantillas/comidas/lectura';
import * as E from './estructura';
import type { Estructura, Hecho, LugarDeLaComida, LugarDeLaOpcion } from './estructura';
import type { BorradorAbierto } from './usar-borrador';

const ORDEN = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima', 'undécima', 'duodécima'];
const enPalabras = (k: number): string => ORDEN[k] ?? `en el lugar ${k + 1}`;

export const elegibleDe = ({ i, j, k }: LugarDeLaOpcion): string => `[data-opcion="${i}-${j}-${k}"] button`;
const tituloDe = ({ i, j }: LugarDeLaComida): string => `[data-comida="${i}-${j}"] h2`;

/** El primer día que cambió entre una estructura y la otra; -1 si ninguno. */
function diaQueCambio(antes: Estructura, ahora: Estructura): number {
  const largo = Math.max(antes.length, ahora.length);
  for (let i = 0; i < largo; i += 1) if (antes[i] !== ahora[i] && JSON.stringify(antes[i]) !== JSON.stringify(ahora[i])) return Math.min(i, ahora.length - 1);
  return -1;
}

export type Acciones = ReturnType<typeof useAcciones>;

export function useAcciones({ borrador, dia, irAlDia, avisar, cerrarAviso }: { borrador: BorradorAbierto; /** El que se ve. */ dia: number; irAlDia: (i: number) => void; avisar: (a: AvisoDeLaPagina) => void; cerrarAviso: () => void }) {
  const { hacer, ver, volverUnPaso } = borrador;
  /** Lo que acaba de pasar, para quien no ve la pantalla. */
  const [dicho, setDicho] = useState('');
  const seguir = useRef<string | null>(null);
  useEffect(() => {
    if (!seguir.current) return;
    const a = document.querySelector<HTMLElement>(seguir.current);
    seguir.current = null;
    a?.focus();
  });

  const paso = useCallback(
    (hacia: 'atras' | 'adelante'): void => {
      const antes = ver();
      const que = volverUnPaso(hacia);
      if (que === null) return;
      const ahora = ver();
      if (JSON.stringify(antes[dia]) === JSON.stringify(ahora[dia])) {
        const otro = diaQueCambio(antes, ahora);
        if (otro >= 0) irAlDia(otro);
      } else if (dia >= ahora.length) irAlDia(ahora.length - 1);
      avisar({ texto: `${hacia === 'atras' ? 'Deshecho' : 'Hecho de nuevo'}: ${que}.` });
    },
    [ver, volverUnPaso, dia, irAlDia, avisar],
  );

  const acciones = useMemo(() => {
    /** Hace un cambio si se puede. `alQuedar` recibe dónde quedó lo que se tocó. */
    const probar = <L>(h: Hecho<L>, que: string, alQuedar: (lugar: L) => void): void => {
      cerrarAviso();
      if (!E.sePudo(h)) return avisar({ texto: h.noSePuede });
      hacer(que, () => h.estructura);
      alQuedar(h.lugar);
    };
    const conDeshacer = (texto: string): void => avisar({ texto, accion: { texto: 'Deshacer', alTocar: () => paso('atras') } });
    const opcion = (l: LugarDeLaOpcion): string => `«${E.nombreDeLaOpcion(E.laOpcion(ver(), l) ?? { label: '' }, l.k)}»`;
    const comida = (l: LugarDeLaComida): string => `«${E.nombreDeLaComida(E.laComida(ver(), l) ?? { label: '' }, l.j)}»`;
    const delDia = (i: number): string => `«${E.nombreDelDia(ver()[i] ?? { label: '' }, i)}»`;
    const conNombre = (h: Hecho<number>, nombre: string): Hecho<number> => (E.sePudo(h) ? { ...h, estructura: E.nombrarElDia(h.estructura, h.lugar, nombre) } : h);
    const quedo = (nombre: string, l: LugarDeLaOpcion): void => {
      seguir.current = elegibleDe(l);
      setDicho(`${nombre} quedó ${enPalabras(l.k)} en ${comida(l)}.`);
    };

    return {
      // Los días
      copiarElDia: (i: number, nombre: string): void =>
        probar(conNombre(E.copiarElDia(ver(), i), nombre), `sumaste el día «${nombre}»`, (nuevo) => {
          irAlDia(nuevo);
          setDicho(`Sumaste el día «${nombre}», con las mismas comidas.`);
        }),
      sumarUnDiaVacio: (i: number, nombre: string): void =>
        probar(conNombre(E.sumarUnDiaVacio(ver(), i), nombre), `sumaste el día «${nombre}»`, (nuevo) => {
          irAlDia(nuevo);
          setDicho(`Sumaste el día «${nombre}», con sus comidas vacías.`);
        }),
      nombrarElDia: (i: number, nombre: string): void => hacer(`le cambiaste el nombre a ${delDia(i)}`, (e) => E.nombrarElDia(e, i, nombre)),
      moverElDia: (i: number, hacia: number): void => {
        const nombre = delDia(i);
        probar(E.moverElDia(ver(), i, hacia), `moviste el día ${nombre}`, (l) => {
          irAlDia(l);
          setDicho(`${nombre} es el día ${l + 1} de ${ver().length}.`);
        });
      },
      quitarElDia: (i: number): void => {
        const [nombre, cuantas] = [delDia(i), ver()[i]?.meals.length ?? 0];
        probar(E.quitarElDia(ver(), i), `quitaste el día ${nombre}`, (l) => {
          irAlDia(l);
          conDeshacer(`Quitaste el día ${nombre}${cuantas > 0 ? `, con sus ${enComidas(cuantas)}` : ''}.`);
        });
      },
      // Las comidas
      sumarUnaComida: (i: number, nombre: string): void =>
        probar(E.sumarUnaComida(ver(), i, nombre), `sumaste «${nombre}»`, (l) => {
          seguir.current = tituloDe(l);
          setDicho(`Sumaste «${nombre}», al final del día.`);
        }),
      nombrarLaComida: (l: LugarDeLaComida, nombre: string): void => hacer(`le cambiaste el nombre a ${comida(l)}`, (e) => E.nombrarLaComida(e, l, nombre)),
      duplicarLaComida: (l: LugarDeLaComida): void =>
        probar(E.duplicarLaComida(ver(), l), `duplicaste ${comida(l)}`, (n) => {
          seguir.current = tituloDe(n);
          setDicho(`${comida(n)} quedó al lado.`);
        }),
      moverLaComida: (l: LugarDeLaComida, hacia: number): void =>
        probar(E.moverLaComida(ver(), l, hacia), `moviste ${comida(l)}`, (n) => {
          seguir.current = tituloDe(n);
          setDicho(`${comida(n)} es la ${enPalabras(n.j)} comida del día.`);
        }),
      quitarLaComida: (l: LugarDeLaComida): void => {
        const [nombre, cuantas] = [comida(l), opcionesQueSiguen(E.laComida(ver(), l)?.options ?? [])];
        cerrarAviso();
        hacer(`quitaste ${nombre}`, (e) => E.quitarLaComida(e, l));
        conDeshacer(`Quitaste ${nombre}${cuantas > 0 ? `, con ${enOpciones(cuantas)}` : ''}.`);
      },
      // Las opciones
      sumarUnaOpcion: (l: LugarDeLaComida, nombre: string, alQuedar: (l: LugarDeLaOpcion) => void): void =>
        probar(E.sumarUnaOpcion(ver(), l, nombre), `sumaste «${nombre}»`, (n) => {
          quedo(`«${nombre}»`, n);
          alQuedar(n);
        }),
      sumarUnaReceta: (l: LugarDeLaComida, receta: { readonly recipeVersionId: string; readonly name: string }): void => probar(E.sumarUnaReceta(ver(), l, receta), `sumaste «${receta.name}»`, (n) => quedo(`«${receta.name}»`, n)),
      /** Platos ya armados, de otra comida o de una habitual. `nombre` es el del plato o el de la habitual; `ademas`, lo que no entró. */
      sumarPlatos: (l: LugarDeLaComida, nombre: string, platos: readonly E.Opcion[], ademas: string | null = null): void =>
        probar(E.sumarPlatos(ver(), l, platos), `sumaste «${nombre}»`, (n) => {
          quedo(`«${nombre}»`, n);
          if (ademas) conDeshacer(`Sumaste «${nombre}». ${ademas}`);
        }),
      /** Otro plato en su lugar. */
      cambiarPorOtra: (l: LugarDeLaOpcion, otra: E.Opcion): void => {
        const antes = opcion(l);
        probar(E.cambiarPorOtra(ver(), l, otra), `cambiaste ${antes} por «${otra.label}»`, (n) => {
          seguir.current = elegibleDe(n);
          conDeshacer(`Cambiaste ${antes} por «${otra.label}».`);
        });
      },
      /** El plato pasó a ser una receta tuya: la porción la arma BE al guardar, con las mismas cantidades. */
      pasarAReceta: (l: LugarDeLaOpcion, recipeVersionId: string): void => {
        hacer(`guardaste ${opcion(l)} como receta`, (e) => E.conLaOpcion(e, l, ({ optionId, label }) => ({ ...(optionId ? { optionId } : {}), label, items: [], recipeVersionId })));
        seguir.current = elegibleDe(l);
      },
      /** Lo de adentro del plato, y su nombre: un solo paso para deshacer. */
      cambiarElPlato: (l: LugarDeLaOpcion, cambio: Pick<E.Opcion, 'label' | 'items'>): void => {
        hacer(`cambiaste ${opcion(l)}`, (e) => E.conLaOpcion(e, l, (o) => ({ ...o, ...cambio })));
        quedo(`«${cambio.label}»`, l);
      },
      /** Las porciones de todo un día, de una vez. */
      emparejarElDia: (i: number, nuevo: E.Dia): void => {
        cerrarAviso();
        hacer(`emparejaste las opciones de ${delDia(i)}`, (e) => e.map((d, n) => (n === i ? nuevo : d)));
        conDeshacer('Emparejaste las opciones.');
      },
      nombrarLaOpcion: (l: LugarDeLaOpcion, nombre: string): void => {
        hacer(`le cambiaste el nombre a ${opcion(l)}`, (e) => E.nombrarLaOpcion(e, l, nombre));
      },
      duplicarLaOpcion: (l: LugarDeLaOpcion): void => probar(E.duplicarLaOpcion(ver(), l), `duplicaste ${opcion(l)}`, (n) => quedo('La copia', n)),
      /** Arrastrando, con el teclado o desde la ventana: es lo mismo. */
      llevarLaOpcion: (desde: LugarDeLaOpcion, hacia: LugarDeLaOpcion, copia: boolean): void => {
        const nombre = opcion(desde);
        const [de, a] = [comida(desde), comida(hacia)];
        const enLaMisma = desde.i === hacia.i && desde.j === hacia.j;
        const h = (copia ? E.copiarLaOpcion : E.moverLaOpcion)(ver(), desde, hacia);
        if (E.sePudo(h) && h.estructura === ver()) return;
        probar(h, copia ? `copiaste ${nombre} a ${a}` : enLaMisma ? `cambiaste el orden de ${a}` : `llevaste ${nombre} de ${de} a ${a}`, (l) => {
          // A otro día no se ve: se dice a la vista, con la forma de volver atrás.
          if (l.i !== desde.i) return conDeshacer(`${copia ? 'Copiaste' : 'Llevaste'} ${nombre} a ${a}, de ${delDia(l.i)}.`);
          quedo(copia ? `La copia de ${nombre}` : nombre, l);
        });
      },
      quitarLaOpcion: (l: LugarDeLaOpcion): void => {
        const nombre = opcion(l);
        cerrarAviso();
        hacer(`quitaste ${nombre}`, (e) => E.quitarLaOpcion(e, l));
        const quedan = E.laComida(ver(), l)?.options.length ?? 0;
        seguir.current = quedan > 0 ? elegibleDe({ ...l, k: Math.min(l.k, quedan - 1) }) : tituloDe(l);
        conDeshacer(`Quitaste ${nombre} de ${comida(l)}.`);
      },
    };
  }, [hacer, ver, avisar, cerrarAviso, irAlDia, paso]);

  return useMemo(() => ({ ...acciones, paso, dicho }), [acciones, paso, dicho]);
}
