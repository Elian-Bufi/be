'use client';

/**
 * Azul noche o Claro: la misma preferencia de la versión anterior, guardada en este navegador (`lib/apariencia.ts`). Está en el menú de
 * la barra y en Tu cuenta: el tema se lee de la página, así cambiarlo en una se ve en la otra.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Icono } from '../../../components/icono';
import { aplicarTema, leerTema, NOMBRE_DEL_TEMA, sePuedeGuardar, TEMA_PREDETERMINADO, temaAplicado, TEMAS, type Tema } from '../../../lib/apariencia';
import { Segmento } from '../piezas/segmento';

const suscribir = (avisar: () => void) => {
  const mira = new MutationObserver(avisar);
  mira.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
  return () => mira.disconnect();
};
const OPCIONES = TEMAS.map((t: Tema) => ({ valor: t, texto: NOMBRE_DEL_TEMA[t], icono: <Icono nombre={t} tamano={18} /> }));

export function Apariencia({ className = '' }: { className?: string }) {
  const tema = useSyncExternalStore(
    suscribir,
    () => temaAplicado() ?? TEMA_PREDETERMINADO,
    () => TEMA_PREDETERMINADO,
  );
  const [guardable, setGuardable] = useState(true);
  useEffect(() => {
    const vigente = leerTema();
    if (temaAplicado() !== vigente) document.documentElement.dataset.tema = vigente;
    setGuardable(sePuedeGuardar());
  }, []);
  return (
    <>
      <Segmento etiqueta="Apariencia" valor={tema} opciones={OPCIONES} alElegir={aplicarTema} className={className} />
      {guardable ? null : <p className="be-nota">Este navegador no guarda preferencias: vale por esta visita.</p>}
    </>
  );
}
