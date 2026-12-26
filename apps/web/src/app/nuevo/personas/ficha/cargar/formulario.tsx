'use client';

/**
 * El formulario abierto en la charla: los temas a la izquierda, las preguntas del que se mira en el medio y, a la derecha, lo que surge
 * y no entra en ninguna. Se empieza por cualquier tema y se vuelve cuando se quiera.
 */
import { camposEnOrden, COPY_FORMULARIOS_V2 as V, MAXIMO_DE_CARACTERES_DE_LA_NOTA_PROPIA, topeDesdeLaTabla, type RespuestaDeCampoV2Entrada, type SolicitudAValidar, type VersionDePlantillaV2 } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { respuestaDe } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { useLoQueRespondio } from '../../../datos/contexto';
import { useBorradorDeNota, useNotas } from '../../../datos/notas';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { elDiaDe } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { Pregunta, type AlContestar } from './campos';
import { comoSeRecuerda, cuantasFaltan, loDeLaVezPasada, unSoloDia, type LoDeAntes, type Tema } from './cargar';

/** Qué preguntas se ven: las que hacen falta para planificar o todas las que se pidieron. */
export type Cuantas = 'necesarias' | 'todas';
const NADA_DE_ANTES: ReadonlyMap<string, LoDeAntes> = new Map();

export function Formulario({
  version,
  solicitud,
  respuestas,
  temas,
  tema,
  necesarias,
  hayMas,
  cuantas,
  mensajes,
  porVer,
  alElegirTema,
  alElegirCuantas,
  responder,
  ...al
}: {
  version: VersionDePlantillaV2;
  solicitud: SolicitudAValidar;
  respuestas: readonly RespuestaDeCampoV2Entrada[];
  temas: readonly Tema[];
  tema: Tema;
  necesarias: ReadonlySet<string>;
  /** Hay otras, además de las necesarias. */
  hayMas: boolean;
  cuantas: Cuantas;
  mensajes: ReadonlyMap<string, readonly string[]>;
  porVer: { readonly pregunta: string } | null;
  alElegirTema: (codigo: string) => void;
  alElegirCuantas: (c: Cuantas) => void;
  responder: (pregunta: string, valor: Parameters<AlContestar['alResponder']>[0]) => void;
} & Omit<AlContestar, 'alResponder'>) {
  const ficha = useFicha();
  const { lectura } = useLoQueRespondio(ficha);
  const dia = (iso: string) => elDiaDe(iso, ficha.hoy, ficha.zona);
  const campos = useMemo(() => new Map(camposEnOrden(version.sections).map((c) => [c.fieldCode, c] as const)), [version]);
  // Si no se pudieron leer, se pregunta igual: es una ayuda.
  const antes = useMemo(() => (lectura.tipo === 'lista' ? loDeLaVezPasada(lectura.valor, version.sections) : NADA_DE_ANTES), [lectura, version]);
  const seTocan = tema.preguntas.filter((c) => antes.has(c) && comoSeRecuerda(campos.get(c)!) !== 'escrito');
  const elDia = unSoloDia(antes, seTocan, dia);
  const faltan = cuantasFaltan(necesarias, respuestas);
  const preguntas = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!porVer) return;
    const una = preguntas.current?.querySelector(`[data-pregunta="${porVer.pregunta}"]`);
    una?.scrollIntoView({ block: 'center' });
    una?.querySelector<HTMLElement>('input, textarea, [data-valor]')?.focus({ preventScroll: true });
  }, [porVer]);
  return (
    <div className="be-charla">
      <nav aria-label="Los temas">
        <p className="be-charla__faltan" role="status">
          <strong>{faltan}</strong>
          {faltan === 0 ? 'Está todo lo necesario' : faltan === 1 ? 'necesaria para planificar' : 'necesarias para planificar'}
        </p>
        {hayMas ? (
          <Segmento
            etiqueta="Qué preguntas ver"
            valor={cuantas}
            opciones={[
              { valor: 'necesarias', texto: 'Lo necesario' },
              { valor: 'todas', texto: 'Todo' },
            ]}
            alElegir={alElegirCuantas}
          />
        ) : null}
        <ul>
          {temas.map((t) => {
            const sinContestar = cuantasFaltan(t.preguntas, respuestas);
            return (
              <li key={t.codigo}>
                <button type="button" aria-current={t.codigo === tema.codigo ? 'step' : undefined} onClick={() => alElegirTema(t.codigo)}>
                  {t.titulo}
                  <span aria-hidden="true">
                    {t.preguntas.map((c) => (
                      <i key={c} data-lista={respuestaDe(respuestas, c) ? '' : undefined} data-necesaria={necesarias.has(c) ? '' : undefined} />
                    ))}
                  </span>
                  <span className="visualmente-oculto">{sinContestar === 0 ? ', completo' : `, ${sinContestar} sin contestar`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <section aria-labelledby="el-tema">
        <header>
          <h3 id="el-tema">{tema.titulo}</h3>
          {seTocan.length > 0 ? (
            <p className="be-nota">
              <i className="be-charla__antes" aria-hidden="true" /> {elDia ? `lo que contestó el ${elDia}` : 'lo que contestó la vez pasada'}
            </p>
          ) : null}
        </header>
        <ul ref={preguntas}>
          {tema.preguntas.map((c) => {
            const campo = campos.get(c)!;
            const tope = topeDesdeLaTabla(campo, version.sections, respuestas);
            return (
              <Pregunta
                key={c}
                {...al}
                campo={campo}
                valor={respuestaDe(respuestas, c)}
                antes={antes.get(c) ?? null}
                dia={dia}
                necesaria={necesarias.has(c) || solicitud.requiredFieldCodes.includes(c)}
                mensajes={mensajes.get(c) ?? []}
                tope={tope ? V.hastaLoMarcado(tope.tope, tope.tabla) : null}
                alResponder={(v) => responder(c, v)}
              />
            );
          })}
        </ul>
      </section>
      <LoQueSurge />
    </div>
  );
}

/** Lo que cuenta en el medio y no es de ninguna pregunta: queda en tus notas, que no las ve la persona. */
function LoQueSurge() {
  const ficha = useFicha();
  const { texto, escribir } = useBorradorDeNota(ficha.id);
  const { guardando, agregar } = useNotas(ficha);
  const [guardadas, setGuardadas] = useState<readonly { readonly id: string; readonly texto: string }[]>([]);
  const [falla, setFalla] = useState<string | null>(null);
  const guardar = async () => {
    if (guardando || !texto.trim()) return;
    setFalla(null);
    const r = await agregar(texto.trim());
    if (!r) return;
    if ('noSePudo' in r) return setFalla(r.noSePudo);
    if (!r.conLoDeAntes) escribir('');
    setGuardadas((g) => [{ id: r.nota.noteId, texto: r.nota.text }, ...g.filter((n) => n.id !== r.nota.noteId)]);
  };
  return (
    <aside aria-labelledby="lo-que-surge">
      <h3 id="lo-que-surge">Lo que surge</h3>
      <Campo etiqueta={<span className="visualmente-oculto">Una nota tuya</span>} ayuda="Queda en tus notas: no la ve." valor={texto} alCambiar={escribir} maximo={MAXIMO_DE_CARACTERES_DE_LA_NOTA_PROPIA} renglones={3} deshabilitado={guardando} />
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={guardando || !texto.trim() || undefined} onClick={() => void guardar()}>
        {falla ? 'Reintentar' : 'Guardar la nota'}
      </button>
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      <ul aria-live="polite">
        {guardadas.map((n) => (
          <li key={n.id}>{n.texto}</li>
        ))}
      </ul>
    </aside>
  );
}
