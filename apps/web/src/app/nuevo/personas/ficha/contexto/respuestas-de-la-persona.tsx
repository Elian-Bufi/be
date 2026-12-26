'use client';

/**
 * Lo que respondió: primero lo que busca, en sus palabras; después lo que conviene tener presente en el área que se mira, y abajo los
 * formularios enteros, qué cambió de uno a otro y sus hábitos.
 * - **Se busca en las preguntas y en las respuestas,** en todos los formularios a la vez.
 * - Es lo que contó la persona: acá no se mide, no se califica y no se corrige.
 */
import { buscarEnFormularios, cantidadDeRespuestas, COPY_CONTEXTO, FORMULARIO_PARA_PEDIR, renglonesDelFormulario, type FormularioEnElContexto } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { lineasDeValor } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { tarjetaDeSusHabitos } from '../../../../pro/advisees/forms/sus-habitos';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { useLoQueRespondio, useSuCuerpo, useSusHabitos } from '../../../datos/contexto';
import { Buscar } from '../../../piezas/buscar';
import { Segmento } from '../../../piezas/segmento';
import { AREA, AREAS, elDiaDe, type Area } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { MientrasLlega, Plegable, Renglon } from './piezas';
import { areaDeEntrada, diceLaFuente, esDeLaFuente, paraTenerPresente, queCambio, type CambiosDeUnFormulario } from './respuestas';

export function Respuestas({ mirando }: { mirando: Area | null }) {
  const ficha = useFicha();
  const { lectura, releer } = useLoQueRespondio(ficha);
  const [texto, setTexto] = useState('');
  return (
    <MientrasLlega lectura={lectura} que="sus respuestas" releer={releer}>
      {(formularios) => {
        const buscando = texto.trim() !== '';
        const encontrados = buscando ? buscarEnFormularios(formularios, texto) : formularios;
        const cuantas = cantidadDeRespuestas(encontrados);
        return (
          <>
            {formularios.length > 0 ? <Buscar etiqueta={COPY_CONTEXTO.buscar} ayuda={COPY_CONTEXTO.buscar} texto={texto} alEscribir={setTexto} /> : null}
            <p className="visualmente-oculto" role="status">
              {buscando && cuantas > 0 ? COPY_CONTEXTO.resultados(cuantas) : ''}
            </p>
            {buscando ? cuantas === 0 ? <p className="be-vacio">{COPY_CONTEXTO.sinResultados(texto.trim())}</p> : null : <ParaTenerPresente formularios={formularios} mirando={mirando} />}
            {encontrados.length > 0 ? <LosFormularios formularios={encontrados} buscando={buscando} /> : null}
            {buscando ? null : <LoQueCambio de={queCambio(formularios)} />}
            {buscando ? null : <SusHabitos />}
          </>
        );
      }}
    </MientrasLlega>
  );
}

function ParaTenerPresente({ formularios, mirando }: { formularios: readonly FormularioEnElContexto[]; mirando: Area | null }) {
  const ficha = useFicha();
  const { areas, hoy, zona, abrir } = ficha;
  const { delProfesional } = useNombres();
  const [elegida, setElegida] = useState<Area | null>(null);
  const area = elegida && areas.includes(elegida) ? elegida : areaDeEntrada(mirando, areas);
  const habitos = useSusHabitos(ficha).lectura;
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const suyos = habitos.tipo === 'lista' ? habitos.valor.habitos : null;
  if (!area) return null;
  const pedir = FORMULARIO_PARA_PEDIR[AREA[area].alcance];
  return (
    <section className="be-contexto__presente">
      {areas.length > 1 ? <Segmento etiqueta="Qué tener presente, por área" valor={area} opciones={AREAS.filter((a) => areas.includes(a)).map((a) => ({ valor: a, texto: AREA[a].nombre }))} alElegir={setElegida} /> : null}
      <ConSuCuerpo haceFalta={area === 'antropometria'}>
        {(cuerpo) => {
          const lo = paraTenerPresente(area, { formularios, habitos: suyos, cuerpo }, { fecha: dia, hora: (iso) => new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona }).format(new Date(iso)), nombre: delProfesional });
          if (!lo.enSusPalabras && lo.grupos.length === 0) {
            return (
              <div className="be-vacio">
                <p>{pedir ? `Todavía no respondió nada de ${AREA[area].nombre}. Con «${pedir}» aparece acá lo que conviene tener presente.` : COPY_CONTEXTO.sinNadaImportante}</p>
                {pedir ? (
                  <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'pedir', area })}>
                    Pedir información
                  </button>
                ) : null}
              </div>
            );
          }
          const notas = (d: (typeof lo.grupos)[number]['datos'][number]) => [d.nota, esDeLaFuente(d, lo.fuente) ? null : diceLaFuente(d.fuente, dia)];
          return (
            <>
              {lo.enSusPalabras ? <blockquote className="be-contexto__cita">{lo.enSusPalabras.respuesta}</blockquote> : null}
              {lo.fuente ? <p className="be-nota">{diceLaFuente(lo.fuente, dia)}.</p> : null}
              {lo.grupos.map((g) =>
                g.plegado ? (
                  <Plegable key={g.clave} titulo={g.titulo} nota={cuantasRespuestas(g.datos.length)}>
                    <dl className="be-contexto__datos">
                      {g.datos.map((d) => (
                        <Renglon key={d.clave} pregunta={d.pregunta} respuesta={d.respuesta} notas={notas(d)} sensible={d.sensible} citas={d.citas} />
                      ))}
                    </dl>
                  </Plegable>
                ) : (
                  <section key={g.clave} className="be-contexto__grupo">
                    <h4>{g.titulo}</h4>
                    <dl className="be-contexto__datos">
                      {g.datos.map((d) => (
                        <Renglon key={d.clave} pregunta={d.pregunta} respuesta={d.respuesta} notas={notas(d)} sensible={d.sensible} citas={d.citas} />
                      ))}
                    </dl>
                  </section>
                ),
              )}
            </>
          );
        }}
      </ConSuCuerpo>
    </section>
  );
}

type SuCuerpo = Parameters<typeof paraTenerPresente>[1]['cuerpo'];
/** En Antropometría, además, las condiciones de la última toma: se leen solo ahí. */
function ConSuCuerpo({ haceFalta, children }: { haceFalta: boolean; children: (cuerpo: SuCuerpo) => ReactNode }) {
  return haceFalta ? <LeerSuCuerpo>{children}</LeerSuCuerpo> : children(null);
}
function LeerSuCuerpo({ children }: { children: (cuerpo: SuCuerpo) => ReactNode }) {
  const { lectura, releer } = useSuCuerpo(useFicha());
  // Sin poder ver sus tomas, queda lo que respondió.
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return children(null);
  return (
    <MientrasLlega lectura={lectura} que="su última toma" releer={releer}>
      {children}
    </MientrasLlega>
  );
}

const cuantasRespuestas = (n: number): string => (n === 1 ? '1 respuesta' : `${n} respuestas`);

function LosFormularios({ formularios, buscando }: { formularios: readonly FormularioEnElContexto[]; buscando: boolean }) {
  const { hoy, zona } = useFicha();
  return (
    <section className="be-contexto__grupo">
      <h3>Los formularios</h3>
      {formularios.map((f) => (
        <Plegable
          key={f.formResponseId}
          titulo={f.templateName}
          nota={[cuantasRespuestas(cantidadDeRespuestas([f])), elDiaDe(f.answeredAt, hoy, zona), f.rectified ? 'lo corrigió después' : null, f.transcribedConfirmedAt ? 'lo cargaron juntos' : null].filter(Boolean).join(' · ')}
          {...(buscando ? { abierto: true } : {})}
        >
          {renglonesDelFormulario(f).map((s) => (
            <section key={s.titulo} className="be-contexto__grupo">
              <h5>{s.titulo}</h5>
              <dl className="be-contexto__datos">
                {s.renglones.map((r) => (
                  <Renglon key={r.clave} pregunta={r.pregunta} respuesta={r.respuesta} sensible={r.sensible} citas={r.cita ? [r.cita] : []} />
                ))}
              </dl>
            </section>
          ))}
        </Plegable>
      ))}
    </section>
  );
}

/** Está solo si respondió el mismo formulario más de una vez. */
function LoQueCambio({ de }: { de: readonly CambiosDeUnFormulario[] }) {
  const { hoy, zona } = useFicha();
  if (de.length === 0) return null;
  return (
    <section className="be-contexto__grupo">
      <h3>Qué cambió</h3>
      {de.map((f) => (
        <Plegable key={f.nombre} titulo={f.nombre} nota={`${f.cambios.length === 0 ? 'Todo igual' : f.cambios.length === 1 ? '1 respuesta distinta' : `${f.cambios.length} respuestas distintas`} · del ${elDiaDe(f.de, hoy, zona)} al ${elDiaDe(f.a, hoy, zona)}`} deEntrada={f.cambios.length > 0}>
          {f.cambios.length === 0 ? (
            <p className="be-nota">Respondió lo mismo las dos veces.</p>
          ) : (
            <dl className="be-contexto__datos">
              {f.cambios.map((c) => (
                <div key={c.clave}>
                  <dt>{c.pregunta}</dt>
                  <dd>
                    <del>
                      <span className="visualmente-oculto">Antes: </span>
                      {c.antes ?? 'Sin responder'}
                    </del>
                    <span className="visualmente-oculto">Ahora: </span>
                    {c.ahora ?? 'Sin responder'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Plegable>
      ))}
    </section>
  );
}

function SusHabitos() {
  const ficha = useFicha();
  const { hoy, zona, abrir } = ficha;
  const { lectura, releer } = useSusHabitos(ficha);
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  return (
    <section className="be-contexto__grupo">
      <h3>Sus hábitos</h3>
      <MientrasLlega lectura={lectura} que="sus hábitos" releer={releer}>
        {({ sabe, habitos }) => {
          if (!habitos) {
            const pedido = sabe.accessRequest;
            return (
              <div className="be-contexto__sin">
                <p className="be-nota">{pedido?.status === 'PENDING' ? `Se los pediste el ${dia(pedido.requestedAt)}: lo decide en su app.` : 'No los comparte con vos. Es un permiso aparte.'}</p>
                {sabe.canRequestAccess ? (
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'habitos' })}>
                    Pedírselos
                  </button>
                ) : null}
              </div>
            );
          }
          const tarjeta = tarjetaDeSusHabitos(habitos, dia);
          if (tarjeta.habitos.length === 0) return <p className="be-nota">Los comparte con vos, y todavía no contó nada.</p>;
          return (
            <Plegable titulo="Su sueño, su día y su semana" nota={tarjeta.actualizados} deEntrada>
              <dl className="be-contexto__datos">
                {tarjeta.habitos.map((h) => (
                  <Renglon key={h.codigo} pregunta={h.pregunta} respuesta={lineasDeValor(h.campo, h.valor).join(' · ')} />
                ))}
              </dl>
            </Plegable>
          );
        }}
      </MientrasLlega>
    </section>
  );
}
