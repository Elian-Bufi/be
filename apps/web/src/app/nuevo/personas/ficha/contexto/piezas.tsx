'use client';

/** Lo que comparten las partes del contexto: algo plegado, un renglón de pregunta y respuesta, citar, y qué se ve mientras se lee. */
import { COPY_CONTEXTO, type CitaPosible } from '@be/domain';
import { useId, useState, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { useReceptorActual } from '../../../../pro/advisees/contexto/citas';
import { avisoDeCitar, citasAdmitidas, claveDeCitaVista } from '../../../../pro/advisees/contexto/panel-de-contexto';
import type { EnElEstante } from '../../../datos/estante';
import { textoDelPorQue, type PorQueNo } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';

/** Un título que se toca para ver lo de adentro. Con `abierto` de afuera (una búsqueda), manda ese. */
export function Plegable({ titulo, nota = null, deEntrada = false, abierto: pedido, id: suyo, children }: { titulo: ReactNode; nota?: ReactNode; deEntrada?: boolean; abierto?: boolean; id?: string; children: ReactNode }) {
  const id = useId();
  const [propio, setPropio] = useState(deEntrada);
  const abierto = pedido ?? propio;
  return (
    <section className="be-contexto__plegable" data-abierto={abierto ? '' : undefined}>
      <h4>
        <button type="button" id={suyo} aria-expanded={abierto} aria-controls={`${id}-adentro`} onClick={() => setPropio(!abierto)}>
          <span>
            {titulo}
            {nota ? <small>{nota}</small> : null}
          </span>
          <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
        </button>
      </h4>
      <div id={`${id}-adentro`} hidden={!abierto}>
        {abierto ? children : null}
      </div>
    </section>
  );
}

/** Una pregunta y su respuesta. Lo sensible queda tapado hasta pedirlo: la pantalla puede estar a la vista de otro. */
export function Renglon({ pregunta, respuesta, notas = [], sensible = false, falta = false, citas = [] }: { pregunta: string; respuesta: string; notas?: readonly (string | null)[]; sensible?: boolean; /** No la respondió. */ falta?: boolean; citas?: readonly CitaPosible[] }) {
  const [aLaVista, setALaVista] = useState(!sensible);
  return (
    <div>
      <dt>{pregunta}</dt>
      <dd data-falta={falta ? '' : undefined}>
        {aLaVista ? (
          respuesta
        ) : (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setALaVista(true)}>
            Mostrar
            <span className="visualmente-oculto">: {pregunta}</span>
          </button>
        )}
        {aLaVista ? notas.filter(Boolean).map((n) => <small key={n}>{n}</small>) : null}
        {aLaVista && !sensible ? <Citar citas={citas} /> : null}
      </dd>
    </div>
  );
}

/** «Citar» está solo mientras se escribe algo que recibe citas (`pro/advisees/contexto/citas.tsx`), y solo donde esa respuesta entra. */
export function Citar({ citas }: { citas: readonly CitaPosible[] }) {
  const receptor = useReceptorActual();
  const [dice, setDice] = useState<string | null>(null);
  const admitidas = receptor ? citasAdmitidas(receptor, citas) : [];
  if (!receptor || admitidas.length === 0) return null;
  // «Citada», solo si es la respuesta que se ve: si la corrigió, se puede citar de nuevo.
  const yaEsta = admitidas.every((c) => receptor.citadas.has(claveDeCitaVista(c)));
  return (
    <span className="be-contexto__citar">
      <button
        type="button"
        className="be-boton be-boton--secundario be-boton--compacto"
        aria-disabled={yaEsta || undefined}
        aria-label={`${receptor.destino === 'evaluacion' ? COPY_CONTEXTO.citarEnLaEvaluacion : COPY_CONTEXTO.citarEnElObjetivo}: ${admitidas[0]!.pregunta}`}
        onClick={() => (yaEsta ? undefined : setDice(avisoDeCitar(receptor.citar(admitidas), receptor.destino, receptor.maximo ?? 0)))}
      >
        <Icono nombre={yaEsta ? 'tilde' : 'referencia'} tamano={15} />
        {yaEsta ? COPY_CONTEXTO.citada : COPY_CONTEXTO.citar}
      </button>
      <small role="status">{dice}</small>
    </span>
  );
}

/** Lo que se ve mientras llega y si no llegó. `que`: «sus respuestas». */
export function MientrasLlega<V>({ lectura, que, releer, children }: { lectura: EnElEstante<V, PorQueNo>; que: string; releer: () => void; children: (valor: V) => ReactNode }) {
  if (lectura.tipo === 'falla') return <Falla texto={lectura.motivo === 'NO_ESTA' ? 'Ahora no se puede ver: puede haber cambiado su permiso.' : textoDelPorQue(lectura.motivo, que)} reintentar={() => releer()} />;
  if (lectura.tipo !== 'lista') return <span className="be-espera be-contexto__espera" role="status" aria-label={`Leyendo ${que}`} />;
  return (
    <>
      {lectura.sinActualizar ? <Falla texto="No se pudo actualizar: esto es de la última vez que se leyó." reintentar={() => releer()} /> : null}
      {children(lectura.valor)}
    </>
  );
}
