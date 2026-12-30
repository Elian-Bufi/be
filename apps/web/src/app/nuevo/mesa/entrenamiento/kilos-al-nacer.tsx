'use client';

/** Al abrir un borrador que nació de una plantilla tuya: lo que va en % toma los kilos del 1RM de la persona (`al-nacer.ts`). */
import type { UnoRMVigente, VersionDePlanDeEntrenamiento } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { useSigueAca } from '../../datos/usar-estante';
import { esperaSusKilos, losKilosAlNacer, yaTieneSusKilos } from './al-nacer';
import { useMesa } from './contexto';
import { losQueVanEnPorcentaje } from './kilos';
import { leerLosUnoRM } from './los-uno-rm';

export function KilosAlNacer({ personaId, plan }: { personaId: string; plan: VersionDePlanDeEntrenamiento }) {
  const { planId } = plan;
  // Se decide al abrirlo: después de guardar, su versión ya es otra.
  const [espera] = useState(() => esperaSusKilos(plan));
  const mesa = useMesa();
  const sigueAca = useSigueAca();
  // La lectura vuelve más tarde: se calcula sobre lo que haya en ese momento.
  const ahora = useRef(mesa);
  ahora.current = mesa;
  const pedido = useRef(false);
  useEffect(() => {
    if (pedido.current || !espera) return;
    pedido.current = true;
    void (async () => {
      const verlos = { texto: 'Ver los kilos', alTocar: () => ahora.current.abrir({ que: 'kilos' }) };
      const pedidos = new Set<string>();
      const de = new Map<string, UnoRMVigente>();
      // Si mientras tanto se sumó otro ejercicio en %, también se lee el suyo.
      for (;;) {
        const { token, sesionPerdida, borrador, nombreDe, avisar } = ahora.current;
        const faltan = losQueVanEnPorcentaje(borrador.estado, borrador.citados, nombreDe).flatMap((x) => (pedidos.has(x.exerciseId) ? [] : [x.exerciseId]));
        if (faltan.length === 0) break;
        const leidos = await leerLosUnoRM(token, personaId, faltan, (r) => !sigueAca() || sesionPerdida(r));
        if (leidos === 'NADA') return;
        if (!leidos) return avisar({ texto: 'No se pudieron leer sus 1RM, y los kilos quedaron sin calcular.', accion: verlos });
        for (const id of faltan) pedidos.add(id);
        for (const [id, v] of leidos) de.set(id, v);
      }
      const m = ahora.current;
      yaTieneSusKilos(planId);
      const { que, quedaron } = losKilosAlNacer(m.borrador.estado, m.borrador.citados, m.nombreDe, de);
      if (que) m.cambiar((e) => losKilosAlNacer(e, m.borrador.citados, m.nombreDe, de).estado, { que });
      else if (quedaron) m.avisar({ texto: quedaron, accion: verlos });
    })();
  }, [personaId, planId, espera, sigueAca]);
  return null;
}
