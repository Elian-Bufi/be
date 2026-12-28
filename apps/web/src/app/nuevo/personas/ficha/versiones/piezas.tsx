'use client';

/** Lo que el plan de comidas y el de entrenamiento muestran igual: qué cambió de una versión a otra y los pasos hasta el primer plan. */
import type { VersionDelHistorial } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaSinElAnioEnCurso } from '../../../../../lib/formato';
import { Desplegable } from '../../../piezas/desplegable';
import { Ventana } from '../../../piezas/ventana';

export interface UnaParaComparar {
  readonly planId: string;
  readonly numero: number;
}
/** Se abre con la última y la anterior; se puede elegir cualquier otra. */
export function VentanaDeDosVersiones({ historial, alCerrar, children }: { historial: readonly VersionDelHistorial[]; alCerrar: () => void; children: (vieja: UnaParaComparar, nueva: UnaParaComparar) => ReactNode }) {
  const [vieja, setVieja] = useState(historial[1]!.planId);
  const [nueva, setNueva] = useState(historial[0]!.planId);
  const opciones = (menos: string) => historial.filter((v) => v.planId !== menos).map((v) => ({ valor: v.planId, texto: `Versión\u00a0${v.numero}`, detalle: `desde el ${diaSinElAnioEnCurso(v.activadaEl)}${v.vigente ? ', la que rige' : ''}` }));
  const una = (planId: string): UnaParaComparar => ({ planId, numero: historial.find((v) => v.planId === planId)!.numero });
  return (
    <Ventana titulo="Comparar versiones" ancho="grande" alCerrar={alCerrar}>
      <div className="be-plan__cuales">
        <Desplegable etiqueta="La primera" valor={vieja} opciones={opciones(nueva)} alElegir={setVieja} />
        <Desplegable etiqueta="La segunda" valor={nueva} opciones={opciones(vieja)} alElegir={setNueva} />
      </div>
      {children(una(vieja), una(nueva))}
    </Ventana>
  );
}

/** Hasta cuántos cambios se listan sin plegar. */
const A_LA_VISTA = 6;
export function Cambios({ lista }: { lista: readonly string[] }) {
  const [todos, setTodos] = useState(false);
  const quedan = lista.length - A_LA_VISTA;
  return (
    <>
      <ul>
        {(todos ? lista : lista.slice(0, A_LA_VISTA)).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
      {quedan > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : quedan === 1 ? 'Ver el que falta' : `Ver los otros ${quedan}`}
        </button>
      ) : null}
    </>
  );
}

export function UnPaso({ numero, toca, titulo, dice, children }: { numero: number; toca: number; titulo: string; dice: string; children: ReactNode }) {
  const como = numero < toca ? 'hecho' : numero === toca ? 'toca' : 'despues';
  return (
    <li data-como={como} aria-current={como === 'toca' ? 'step' : undefined}>
      <i aria-hidden="true">{como === 'hecho' ? <Icono nombre="tilde" tamano={15} /> : numero}</i>
      <div>
        <h3>
          {titulo}
          {como === 'hecho' ? <span className="visualmente-oculto">, hecho</span> : null}
        </h3>
        <p>{dice}</p>
        {como === 'toca' ? <div className="be-plan__empezar">{children}</div> : null}
      </div>
    </li>
  );
}
