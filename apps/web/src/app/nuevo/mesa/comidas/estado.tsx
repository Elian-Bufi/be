'use client';

/**
 * Cómo está el guardado, dicho, y qué hacer si no se pudo. El renglón del pie está siempre; lo de arriba aparece solo si hay que
 * decidir algo, y nunca saca de la vista lo que se escribió.
 */
import { COPY_GUARDADO, estadoDeGuardado } from '@be/domain';
import { useState } from 'react';
import { Icono, type NombreDeIcono } from '../../../../components/icono';
import { compararNutricion } from '../../../pro/advisees/comparar-versiones';
import { aEntrada, avisoDeLosProblemas, decirElProblema } from './borrador';
import type { BorradorAbierto } from './usar-borrador';

const ICONO = { guardando: 'actualizar', guardado: 'tilde', pendiente: 'reloj', fallo: 'aviso' } as const satisfies Record<string, NombreDeIcono>;

export function ComoEstaGuardado({ borrador: b }: { borrador: BorradorAbierto }) {
  const estado = estadoDeGuardado({ guardando: b.guardando, sucio: b.sucio, puedeGuardar: b.problemas.length === 0, fallo: b.fallo !== null, motivoDelFallo: b.fallo?.detalle.motivo ?? null, conflicto: b.choque !== null, guardadoA: b.guardadoA });
  const trabado = b.choque !== null || b.seFue !== null;
  const quieto = estado.tipo === 'guardado' && !b.guardadoA;
  return (
    <div className="be-mesacom-guardado" data-tipo={b.seFue ? 'fallo' : estado.tipo}>
      <p role="status">
        {quieto && !b.seFue ? null : <Icono nombre={ICONO[b.seFue ? 'fallo' : estado.tipo]} tamano={18} />}
        {b.seFue ? 'Acá ya no se puede guardar' : quieto ? 'Se guarda solo. Podés cerrar y seguir después.' : estado.texto}
      </p>
      {b.fallo && !trabado ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={b.guardando || undefined} onClick={() => (b.guardando ? undefined : void b.guardar())}>
          {COPY_GUARDADO.reintentar}
        </button>
      ) : null}
    </div>
  );
}

const OTRA_PESTANA = 'otra pestaña o en otro equipo';

/** Lo que hay que resolver para poder seguir guardando. */
export function QueNoDejaGuardar({ borrador: b, irAlDia, abrirElActual, empezarOtro }: { borrador: BorradorAbierto; irAlDia: (i: number) => void; /** Ya hay otro borrador: ir a ese. */ abrirElActual: () => void; /** Un borrador nuevo con lo que se ve. */ empezarOtro: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const deAUno = (hacer: () => Promise<unknown>) => () => {
    if (ocupado) return;
    setOcupado(true);
    void hacer().finally(() => setOcupado(false));
  };
  if (b.seFue) {
    return (
      <section className="be-mesacom-choque" role="alert">
        <p>
          <strong>{b.seFue === 'ya-se-activo' ? `Este plan se activó en ${OTRA_PESTANA}.` : `Este borrador ya no está: se descartó o se reemplazó en ${OTRA_PESTANA}.`}</strong> {b.sucio ? 'Lo tuyo sigue en pantalla, y no se guardó.' : 'Lo que ves es como lo dejaste.'}
        </p>
        <div>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={abrirElActual}>
            Ver cómo está ahora
          </button>
          <button type="button" className="be-boton be-boton--compacto" aria-disabled={ocupado || undefined} onClick={deAUno(empezarOtro)}>
            {ocupado ? 'Creando…' : 'Empezar uno nuevo con esto'}
          </button>
        </div>
      </section>
    );
  }
  if (b.choque) {
    const { alla } = b.choque;
    const lista = alla ? compararNutricion(aEntrada(alla), b.estructura).lista : [];
    return (
      <section className="be-mesacom-choque" role="alert">
        <p>
          <strong>Este plan cambió en {OTRA_PESTANA} mientras lo editabas acá.</strong> {alla ? 'Elegí con cuál seguís: la otra queda a un «Deshacer».' : 'No pudimos leer cómo quedó.'}
        </p>
        {lista.length > 0 ? (
          <details>
            <summary>{lista.length === 1 ? 'La diferencia' : `Las ${lista.length} diferencias`}, de lo de allá a lo tuyo</summary>
            <ul>
              {lista.slice(0, 12).map((x) => (
                <li key={x}>{x}</li>
              ))}
              {lista.length > 12 ? <li>y {lista.length - 12} más</li> : null}
            </ul>
          </details>
        ) : null}
        <div>
          {alla ? (
            <>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={b.quedarmeConLoDeAlla}>
                Quedarme con lo de allá
              </button>
              <button type="button" className="be-boton be-boton--compacto" onClick={b.quedarmeConLoMio}>
                Quedarme con lo mío
              </button>
            </>
          ) : (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={ocupado || undefined} onClick={deAUno(b.releer)}>
              {ocupado ? 'Leyendo…' : 'Volver a leer'}
            </button>
          )}
        </div>
      </section>
    );
  }
  const rechazados = b.fallo?.detalle.motivo === 'OTRO' ? b.fallo.problemas : [];
  const todos = [...b.problemas, ...rechazados.filter((p) => !b.problemas.some((q) => q.path === p.path && q.code === p.code))];
  if (todos.length === 0) return b.fallo?.detalle.motivo === 'DEMASIADO_GRANDE' ? <Lista titulo={COPY_GUARDADO.demasiadoGrande} /> : null;
  const dichos = todos.map((p) => decirElProblema(p, b.estructura, b.citado.nombres));
  return (
    <Lista titulo={b.problemas.length > 0 ? avisoDeLosProblemas(b.problemas) : 'Así no se puede guardar. Lo tuyo sigue acá.'}>
      <ul>
        {dichos.map((d) => (
          <li key={d.clave}>
            <span>
              {d.donde}: {d.que}.
            </span>
            {d.dia !== null && b.estructura.length > 1 ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => irAlDia(d.dia!)}>
                Ver ese día
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </Lista>
  );
}

function Lista({ titulo, children = null }: { titulo: string; children?: React.ReactNode }) {
  return (
    <section className="be-mesacom-choque" role="alert">
      <p>
        <strong>{titulo}</strong>
      </p>
      {children}
    </section>
  );
}
