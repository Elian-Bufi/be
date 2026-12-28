'use client';

/**
 * Pausar un área por un tiempo, reanudarla o terminar el acompañamiento ahí. Se decide por área, como la persona lo compartió.
 * - Antes de confirmar se lee qué pasa y qué se le avisa a la persona: el motivo queda en su historial.
 * - Reanuda quien pausó. Si la pausó la persona, se dice, y acá solo se puede terminar.
 * - Terminar no se deshace: para volver hace falta otra invitación.
 */
import { ETIQUETA_DE_MOTIVO, MOTIVOS_DE_FINALIZACION_DE_PARTICIPANTE, MotivoDePausa, type MotivoDeFinalizacion, type Vinculo } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { Elegir } from '../../../cuenta/elegir';
import { useLoQueNoSePudo } from '../../../datos/guardar';
import type { SesionPerdida } from '../../../datos/usar-estante';
import { useCambiarElVinculo, type CambioDelVinculo } from '../../../datos/vinculo';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { AREA, type Area } from '../../lectura';
import { loQuePasa, quePuedeHacer, type QueConElVinculo } from './permisos';

type Motivo = CambioDelVinculo extends infer C ? (C extends { motivo: infer M } ? M : never) : never;
const enOpciones = (l: readonly string[]) => l.map((valor) => ({ valor: valor as Motivo, texto: ETIQUETA_DE_MOTIVO[valor as Motivo] }));
const MOTIVOS = { pausar: enOpciones(Object.values(MotivoDePausa)), terminar: enOpciones(MOTIVOS_DE_FINALIZACION_DE_PARTICIPANTE) };
const DICE: Readonly<Record<QueConElVinculo, { readonly opcion: string; readonly boton: string; readonly mandando: string }>> = {
  pausar: { opcion: 'Pausarla por un tiempo', boton: 'Pausar', mandando: 'Pausando…' },
  reanudar: { opcion: 'Reanudarla', boton: 'Reanudar', mandando: 'Reanudando…' },
  terminar: { opcion: 'Terminar el acompañamiento en esta área', boton: 'Terminar', mandando: 'Terminando…' },
};

export function VentanaDelVinculo({
  vinculo,
  area,
  quien,
  token,
  sesionPerdida,
  alResponder,
  alCerrar,
}: {
  vinculo: Vinculo;
  area: Area;
  /** Su nombre de pila, o su referencia si los nombres están ocultos. */
  quien: string;
  token: string;
  sesionPerdida: SesionPerdida;
  /** Quedó, no quedó, o se cortó y no se sabe: el marco de la ficha vuelve a leer y dice cómo está. */
  alResponder: (que: QueConElVinculo, como: 'quedo' | 'no' | 'en-duda') => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const puede = quePuedeHacer(vinculo);
  const [elegido, setElegido] = useState<QueConElVinculo | null>(null);
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [falta, setFalta] = useState<'que' | 'motivo' | null>(null);
  const { falla, anotar, ocultar } = useLoQueNoSePudo();
  const { guardando, cambiar } = useCambiarElVinculo(token, sesionPerdida);
  // Si cambió mientras se decidía, lo elegido puede haber dejado de valer.
  const que = puede.length === 1 ? puede[0]! : elegido && puede.includes(elegido) ? elegido : null;
  const { nombre } = AREA[area];

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!que) return setFalta('que');
    if (que !== 'reanudar' && !motivo) return setFalta('motivo');
    ocultar();
    const r = await cambiar(
      vinculo,
      que === 'reanudar' ? { que } : que === 'pausar' ? { que, motivo: motivo as MotivoDePausa } : { que, motivo: motivo as Exclude<MotivoDeFinalizacion, 'CIERRE_DE_CUENTA'> },
    );
    if (!r) return;
    if ('quedo' in r) return alResponder(que, 'quedo');
    anotar(r);
    alResponder(que, r.enDuda ? 'en-duda' : 'no');
  };

  return (
    <Ventana
      titulo={`${nombre} con ${quien}`}
      bajada={vinculo.relationshipState === 'PAUSADO' ? (vinculo.pausedBy === 'ADVISEE' ? `La pausó ${quien}: se reanuda desde su app.` : 'La pausaste vos.') : null}
      ancho="chica"
      enviando={guardando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {puede.length > 0 ? (
            <button type="submit" form={id} className={`be-boton${que === 'terminar' ? ' be-cuenta2__peligro' : ''}`} aria-disabled={guardando || undefined}>
              {que ? (guardando ? DICE[que].mandando : DICE[que].boton) : 'Confirmar'}
            </button>
          ) : null}
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
        {puede.length === 0 ? <p>El acompañamiento en {nombre} ya terminó.</p> : null}
        {puede.length > 1 ? (
          <Elegir
            titulo="¿Qué querés hacer?"
            opciones={puede.map((valor) => ({ valor, texto: DICE[valor].opcion }))}
            elegida={que}
            alElegir={(v) => {
              setElegido(v);
              setMotivo(null);
              setFalta(null);
            }}
            error={falta === 'que' ? 'Elegí una para seguir.' : null}
            quieto={guardando}
          />
        ) : null}
        {que && que !== 'reanudar' ? (
          <Elegir
            titulo="¿Por qué?"
            opciones={MOTIVOS[que]}
            elegida={motivo}
            alElegir={(v) => {
              setMotivo(v);
              setFalta(null);
            }}
            error={falta === 'motivo' ? 'Elegí un motivo para seguir.' : null}
            quieto={guardando}
          />
        ) : null}
        {que ? (
          <div className="be-cuenta2__texto">
            {loQuePasa(que, nombre, quien).map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        ) : null}
      </form>
    </Ventana>
  );
}
