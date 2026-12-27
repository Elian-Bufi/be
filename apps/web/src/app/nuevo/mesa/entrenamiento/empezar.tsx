'use client';

/** No hay un borrador: desde dónde empezar. El plan que ve hoy no cambia hasta que se active el nuevo. */
import { useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import type { SesionPerdida } from '../../datos/usar-estante';
import { hrefDeFicha } from '../../personas/ficha/rutas';
import { Falla } from '../../piezas/falla';
import type { DeQuien } from './contexto';
import { useCrear, type Punto } from './crear';
import { PuntosDePartida } from './puntos-de-partida';

export function Empezar({
  token,
  sesionPerdida,
  persona,
  aviso,
  alEmpezar,
  alCambiar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  persona: DeQuien;
  /** Por qué se llegó acá, si no fue por el camino de siempre. */
  aviso: string | null;
  alEmpezar: (planId: string, aviso: string | null, punto: Punto) => void;
  /** Algo cambió del otro lado: hay que volver a leer qué tiene. */
  alCambiar: () => void;
}) {
  const { creando, crear } = useCrear(token, persona.id, sesionPerdida);
  const [error, setError] = useState<string | null>(null);
  const { objetivo, vigente } = persona;
  if (!objetivo) {
    return (
      <div className="be-vacio">
        {aviso ? <p role="status">{aviso}</p> : null}
        <p>
          <strong>Todavía no tiene un objetivo de entrenamiento.</strong> Un plan nace para uno: escribilo en su ficha y volvé.
        </p>
        <Enlace href={hrefDeFicha(persona.id, 'entrenamiento')} className="be-boton">
          Ir a su ficha
        </Enlace>
      </div>
    );
  }
  const elegir = async (p: Punto) => {
    setError(null);
    const r = await crear(p, objetivo.versionId, vigente?.planId ?? null);
    if (r?.tipo === 'nacio') return alEmpezar(r.planId, r.aviso, p);
    if (r?.tipo !== 'no') return;
    setError(r.texto);
    if (r.cambio) alCambiar();
  };
  return (
    <section className="be-mesaent__empezar" aria-labelledby="be-mesaent-empezar">
      <h2 id="be-mesaent-empezar">Desde dónde empezar</h2>
      <p className="be-nota">
        {vigente ? `Hoy ve la versión ${vigente.numero}, y la sigue viendo hasta que actives la nueva. ` : 'Todavía no tiene un plan. '}
        Su objetivo: {objetivo.enunciado}
      </p>
      {aviso ? (
        <p className="be-aparte" role="status">
          {aviso}
        </p>
      ) : null}
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <p className="be-nota" role="status">
        {creando ? 'Armando el borrador…' : ''}
      </p>
      <PuntosDePartida {...{ token, sesionPerdida }} planDeHoy={vigente} conPlantillas deshabilitados={creando} notaDeLasEstructuras="Las sesiones con su nombre y sus días. Los ejercicios los elegís vos." alElegir={(p) => void elegir(p)} />
    </section>
  );
}
