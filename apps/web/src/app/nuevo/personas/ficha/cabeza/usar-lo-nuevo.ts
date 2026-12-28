'use client';

/**
 * «Hay datos nuevos · Ver»: la persona registró algo, u otro profesional escribió, con la ficha abierta. Lo que se mira no cambia solo:
 * se dice, y se vuelve a leer recién con «Ver» (`lo-nuevo.ts`).
 * - Si lo nuevo es de otra área que la que se mira, «Ver» lleva a ella.
 * - Si un área se dejó de ver, su pestaña ya no está: se dice por qué puede ser.
 * - Lo que cambió quien mira (pausar un área, reanudarla) no es una novedad: se anota con `loCambieYo` y no se avisa. Si
 *   se cortó y no se sabe si quedó, vale solo para la próxima lectura.
 * - Cerrar el aviso vale por enterado: no vuelve a aparecer por lo mismo.
 */
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAntesDeSalir } from '../../../../../components/salida-segura';
import { olvidarElContexto } from '../../../datos/contexto';
import type { TableroDeUnaPersona } from '../../../datos/personas';
import type { AvisoDeLaPagina } from '../../../piezas/aviso';
import type { Area } from '../../lectura';
import { hrefDeFicha, pestanaDe } from '../rutas';
import { adondeVer, dandoPorVisto, diceLoNuevo, diceLoQueNoSeVe, lasQueSiguen, loNuevo, marcasDe, type Marcas } from './lo-nuevo';

export function useLoNuevo(id: string, tablero: TableroDeUnaPersona | null, identidadId: string, avisar: (a: AvisoDeLaPagina) => void) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const mirando = pestanaDe(usePathname()).area;
  const vistas = useRef<Marcas | null>(null);
  const suyas = useRef<ReadonlyMap<Area, boolean>>(new Map());
  const [conDatos, setConDatos] = useState<readonly Area[]>([]);
  const [vuelta, setVuelta] = useState(0);
  const ahora = useMemo(() => (tablero ? marcasDe(tablero, identidadId) : null), [tablero, identidadId]);

  useEffect(() => {
    if (!ahora) return;
    const antes = vistas.current;
    if (!antes) {
      vistas.current = ahora;
      return;
    }
    // Lo del contexto puede ser de un área que ya no se ve: no queda a mano.
    if (loNuevo(antes, ahora).dejaronDeVerse.length > 0) olvidarElContexto();
    const conocidas = dandoPorVisto(antes, ahora, new Set(suyas.current.keys()));
    suyas.current = lasQueSiguen(antes, ahora, suyas.current);
    const cambio = loNuevo(conocidas, ahora);
    vistas.current = Object.fromEntries(Object.entries(conocidas).filter(([area]) => ahora[area as Area] !== undefined));
    setConDatos(cambio.conDatos);
    if (cambio.dejaronDeVerse.length > 0) avisar({ texto: diceLoQueNoSeVe(cambio.dejaronDeVerse) });
  }, [ahora, avisar]);

  const loCambieYo = useCallback((area: Area, enDuda: boolean) => {
    suyas.current = new Map(suyas.current).set(area, enDuda);
  }, []);
  const enterado = useCallback(() => {
    vistas.current = ahora;
    setConDatos([]);
  }, [ahora]);
  const ver = useCallback(() => {
    const a = adondeVer(conDatos, mirando);
    enterado();
    olvidarElContexto();
    setVuelta((n) => n + 1);
    // Con algo sin guardar en la pestaña que se deja, primero pregunta.
    if (a) antesDeSalir(() => router.push(hrefDeFicha(id, a)));
  }, [conDatos, mirando, enterado, router, antesDeSalir, id]);

  const aviso = useMemo<AvisoDeLaPagina | null>(() => (conDatos.length > 0 ? { texto: diceLoNuevo(conDatos), accion: { texto: 'Ver', alTocar: ver } } : null), [conDatos, ver]);
  return { aviso, enterado, vuelta, loCambieYo };
}
