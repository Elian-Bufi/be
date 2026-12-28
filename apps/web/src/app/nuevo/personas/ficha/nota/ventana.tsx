'use client';

/**
 * Una nota de coordinación: contexto para quien acompaña a la persona en otra área. La persona también la lee, y eso se dice antes de
 * escribir. No se edita ni se borra: se corrige con otra, que cita a la primera.
 * - Se puede citar hasta tres cosas propias del área desde la que se escribe. Citar algo no le da acceso a quien la recibe.
 */
import { COPY_NOTAS_DE_COORDINACION as T, ETIQUETA_DE_ALCANCE, ETIQUETA_DE_FINALIDAD_DE_NOTA, FINALIDADES_DE_NOTA, LIMITES_DE_LA_NOTA, MAXIMO_DE_CARACTERES_DE_LA_NOTA, MAXIMO_DE_REFERENCIAS_DE_LA_NOTA, TIPOS_DE_REFERENCIA_DE_NOTA, type Alcance, type FinalidadDeNota } from '@be/domain';
import { useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { useLoQueNoSePudo } from '../../../datos/guardar';
import { useDestinatarios, useLoQueSePuedeCitar, useMandarNota } from '../../../datos/notas';
import { Campo, Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { AREA, type Area } from '../../lectura';
import { nombreDePila } from '../cabeza/mensajes';
import type { NotaQueSeCorrige } from '../cabeza/que-abrir';
import { MientrasLlega, Plegable } from '../contexto/piezas';
import { useFicha } from '../usar-ficha';

const TODOS = 'todos';

export function VentanaDeNota({ area = null, para = null, corrige = null, alCerrar }: { area?: Area | null; para?: string | null; corrige?: NotaQueSeCorrige | null; alCerrar: () => void }) {
  const ficha = useFicha();
  const { nombre, hoy, avisar, releer, abrir } = ficha;
  const { delProfesional } = useNombres();
  const { lectura, releer: volverALeer } = useDestinatarios(ficha);
  const { guardando, mandar } = useMandarNota(ficha);
  const [elegida, setElegida] = useState<Alcance | null>(area ? AREA[area].alcance : null);
  const [quien, setQuien] = useState(para ?? TODOS);
  const [finalidad, setFinalidad] = useState<FinalidadDeNota | null>(null);
  const [texto, setTexto] = useState(corrige?.texto ?? '');
  const [citadas, setCitadas] = useState<readonly string[]>([]);
  const [falta, setFalta] = useState(false);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  /** Quedó la de antes de un corte: lo que cambió después sigue escrito. */
  const [salio, setSalio] = useState<string | null>(null);

  const equipo = lectura.tipo === 'lista' ? lectura.valor : null;
  const origenes = equipo?.origins.map((o) => o.code) ?? [];
  const desde = elegida && origenes.includes(elegida) ? elegida : (origenes[0] ?? null);
  const nadie = equipo !== null && equipo.recipients.length === 0;
  const aQuien = quien !== TODOS && equipo?.recipients.some((d) => d.identityId === quien) ? quien : TODOS;
  const propias = useLoQueSePuedeCitar(ficha, nadie ? null : desde, hoy, TIPOS_DE_REFERENCIA_DE_NOTA);
  const citables = propias.lectura.tipo === 'lista' ? propias.lectura.valor : [];
  const escrito = texto.trim() !== (corrige?.texto ?? '').trim() || citadas.length > 0;

  const enviar = async () => {
    if (guardando || !desde) return;
    setFalta(!finalidad || !texto.trim());
    if (!finalidad || !texto.trim()) return;
    ocultar();
    setSalio(null);
    const references = citables.filter((c) => citadas.includes(c.id)).map(({ type, id }) => ({ type, id }));
    const r = await mandar({
      originScope: desde,
      purpose: finalidad,
      recipients: aQuien === TODOS ? { mode: 'ALL' } : { mode: 'ONE', identityId: aQuien },
      text: texto.trim(),
      ...(references.length > 0 ? { references } : {}),
      ...(corrige ? { correctsNoteId: corrige.notaId } : {}),
    });
    if (!r) return;
    if ('noSePudo' in r) {
      if (r.cambioElEquipo) volverALeer(true);
      return anotar(r);
    }
    aclarar();
    releer();
    if (r.conLoDeAntes) return setSalio('Salió la nota como la habías mandado antes del corte. Lo que cambiaste sigue acá: si la enviás, es otra nota.');
    avisar({ texto: 'Nota enviada.', accion: { texto: 'Ver las notas', alTocar: () => abrir({ que: 'contexto', ver: 'equipo' }) } });
    alCerrar();
  };

  return (
    <Ventana
      titulo={corrige ? 'Corregir la nota' : T.tituloDelDialogo}
      bajada={corrige ? `Corrige la del ${corrige.dia}: queda la primera y, al lado, esta.` : `${nombreDePila(nombre) ?? 'La persona'} también la lee, en su app.`}
      enviando={guardando}
      sinGuardar={escrito || enDuda ? 'la nota' : null}
      enDuda={enDuda}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {equipo && !nadie ? (
            <button type="submit" form="la-nota-de-coordinacion" className="be-boton" aria-disabled={guardando || undefined}>
              {guardando ? 'Enviando…' : falla || enDuda ? 'Reintentar' : 'Enviar la nota'}
            </button>
          ) : null}
        </>
      }
    >
      <MientrasLlega lectura={lectura} que="a quién le podés escribir" releer={volverALeer}>
        {({ origins, recipients }) =>
          recipients.length === 0 ? (
            <p className="be-vacio">Hoy no la acompaña nadie más en BE, o no lo autorizó: la nota no tendría a quién llegarle.</p>
          ) : (
            <form
              id="la-nota-de-coordinacion"
              className="be-ficha__formulario"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void enviar();
              }}
            >
              {falla ? <Falla texto={falla} /> : null}
              <Novedad dice={salio} />
              <div className="be-ficha__dos">
                <div>
                  <h3>Para</h3>
                  <Desplegable
                    etiqueta="Para quién es"
                    valor={aQuien}
                    opciones={[
                      ...(recipients.length > 1 || aQuien === TODOS ? [{ valor: TODOS, texto: recipients.length > 1 ? 'Todos los que la acompañan' : delProfesional(recipients[0]!), detalle: recipients.length > 1 ? recipients.map(delProfesional).join(', ') : recipients[0]!.scopes.map((s) => s.label).join(' y ') }] : []),
                      ...(recipients.length > 1 || aQuien !== TODOS ? recipients.map((d) => ({ valor: d.identityId, texto: delProfesional(d), detalle: d.scopes.map((s) => s.label).join(' y ') })) : []),
                    ]}
                    alElegir={setQuien}
                  />
                </div>
                {origins.length > 1 && desde ? (
                  <div>
                    <h3>Desde</h3>
                    <Segmento
                      etiqueta="Desde qué área escribís"
                      valor={desde}
                      opciones={origins.map((o) => ({ valor: o.code, texto: ETIQUETA_DE_ALCANCE[o.code] }))}
                      alElegir={(a) => {
                        setElegida(a);
                        setCitadas([]);
                      }}
                    />
                  </div>
                ) : null}
              </div>
              <div>
                <h3>Para qué</h3>
                <Desplegable etiqueta="Para qué es la nota" valor={finalidad} opciones={FINALIDADES_DE_NOTA.map((f) => ({ valor: f, texto: ETIQUETA_DE_FINALIDAD_DE_NOTA[f] }))} alElegir={setFinalidad} sinElegir="Elegí para qué" />
                {falta && !finalidad ? (
                  <p className="be-campo__error" role="alert">
                    Elegí para qué es la nota.
                  </p>
                ) : null}
              </div>
              <Campo etiqueta="La nota" ayuda={T.soloLoNecesario} valor={texto} alCambiar={setTexto} maximo={MAXIMO_DE_CARACTERES_DE_LA_NOTA} renglones={4} error={falta && !texto.trim() ? 'Escribí la nota.' : null} deshabilitado={guardando} />
              <Plegable titulo="Citar algo de tu área" nota={citadas.length > 0 ? `${citadas.length} de ${MAXIMO_DE_REFERENCIAS_DE_LA_NOTA}` : 'opcional'}>
                <MientrasLlega lectura={propias.lectura} que="lo que se puede citar" releer={propias.releer}>
                  {(lista) =>
                    lista.length === 0 ? (
                      <p className="be-nota">{T.sinReferencias}</p>
                    ) : (
                      <div className="be-ficha__casillas">
                        <p className="be-nota">{T.referenciasAyuda}</p>
                        {lista.map((c) => {
                          const marcada = citadas.includes(c.id);
                          return (
                            <Casilla key={c.id} marcada={marcada} deshabilitada={!marcada && citadas.length >= MAXIMO_DE_REFERENCIAS_DE_LA_NOTA} alCambiar={() => setCitadas(marcada ? citadas.filter((x) => x !== c.id) : [...citadas, c.id])}>
                              {c.titulo} · {diaDelAnioEnCurso(c.dia, hoy)}
                            </Casilla>
                          );
                        })}
                      </div>
                    )
                  }
                </MientrasLlega>
              </Plegable>
              <Plegable titulo={T.limitesTitulo}>
                <ul className="be-ficha__limites">
                  {LIMITES_DE_LA_NOTA.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </Plegable>
            </form>
          )
        }
      </MientrasLlega>
    </Ventana>
  );
}
