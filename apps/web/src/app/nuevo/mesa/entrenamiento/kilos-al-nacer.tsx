'use client';

/** Al abrir un borrador que nació de una plantilla tuya: lo que va en % toma los kilos del 1RM de la persona (`al-nacer.ts`). */
import { useEffect, useRef } from 'react';
import { useSigueAca } from '../../datos/usar-estante';
import { esperaSusKilos, losKilosAlNacer, yaTieneSusKilos } from './al-nacer';
import { useMesa } from './contexto';
import { losQueVanEnPorcentaje } from './kilos';
import { leerLosUnoRM } from './los-uno-rm';

export function KilosAlNacer({ personaId, planId }: { personaId: string; planId: string }) {
  const mesa = useMesa();
  const sigueAca = useSigueAca();
  // La lectura vuelve más tarde: se calcula sobre lo que haya en ese momento.
  const ahora = useRef(mesa);
  ahora.current = mesa;
  const pedido = useRef(false);
  useEffect(() => {
    if (pedido.current || !esperaSusKilos(planId)) return;
    pedido.current = true;
    void (async () => {
      const { token, sesionPerdida, borrador, nombreDe } = ahora.current;
      const enPorcentaje = losQueVanEnPorcentaje(borrador.estado, borrador.citados, nombreDe);
      if (enPorcentaje.length === 0) return yaTieneSusKilos(planId);
      const de = await leerLosUnoRM(token, personaId, enPorcentaje.map((x) => x.exerciseId), (r) => !sigueAca() || sesionPerdida(r));
      if (de === 'NADA') return;
      const m = ahora.current;
      const verlos = { texto: 'Ver los kilos', alTocar: () => m.abrir({ que: 'kilos' }) };
      if (!de) return m.avisar({ texto: 'No se pudieron leer sus 1RM, y los kilos quedaron sin calcular.', accion: verlos });
      yaTieneSusKilos(planId);
      const { que, quedaron } = losKilosAlNacer(m.borrador.estado, m.borrador.citados, m.nombreDe, de);
      if (que) m.cambiar((e) => losKilosAlNacer(e, m.borrador.citados, m.nombreDe, de).estado, { que });
      else if (quedaron) m.avisar({ texto: quedaron, accion: verlos });
    })();
  }, [personaId, planId, sigueAca]);
  return null;
}
