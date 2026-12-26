'use client';

/**
 * Las notas propias sobre la persona: se escriben arriba y quedan abajo, con su día. Archivar una la saca de la lista sin borrarla; no
 * hay forma de traerla de vuelta, así que «Archivadas» la muestra entera. Con «Ocultar nombres» el texto espera a que se lo pida: lo que se
 * anota de alguien dice quién es (PG-T73).
 */
import { COPY_NOTAS_PROPIAS, MAXIMO_DE_CARACTERES_DE_LA_NOTA_PROPIA, notasActivas, notasArchivadas, rotuloDelAncla, type NotaPropia } from '@be/domain';
import { useState } from 'react';
import { useNombresOcultos } from '../../../../../lib/nombres-ocultos';
import { useNotasPropias } from '../../../datos/contexto';
import { useNotas } from '../../../datos/notas';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useSeguirEnLaLista } from '../../../piezas/usar-seguir';
import { elDiaDe } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { MientrasLlega, Plegable } from './piezas';

const N = COPY_NOTAS_PROPIAS;

export function TusNotas({ borrador, escribir }: { borrador: string; escribir: (texto: string) => void }) {
  const ficha = useFicha();
  const { hoy, zona } = ficha;
  const { lectura, releer } = useNotasPropias(ficha);
  const { guardando, agregar, archivar } = useNotas(ficha);
  const { seccion, seguirEn } = useSeguirEnLaLista();
  const [dice, setDice] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [falta, setFalta] = useState(false);
  const ocultos = useNombresOcultos();
  const [aLaVista, setALaVista] = useState(false);

  const guardarla = async () => {
    const texto = borrador.trim();
    if (guardando) return;
    setFalta(!texto);
    if (!texto) return;
    setDice(null);
    setFalla(null);
    const r = await agregar(texto);
    if (!r) return;
    if ('noSePudo' in r) return setFalla(r.noSePudo);
    // Lo que se siguió escribiendo después de un corte no estaba en la que quedó: no se borra.
    if (!r.conLoDeAntes) escribir('');
    setDice(r.conLoDeAntes ? 'Quedó la que habías mandado antes del corte. Lo que cambiaste después sigue acá, sin guardar.' : 'Nota guardada.');
  };
  const archivarla = async (n: NotaPropia, lugar: number) => {
    setDice(null);
    setFalla(null);
    const r = await archivar(n.noteId);
    if (!r) return;
    if ('noSePudo' in r) {
      releer(true);
      return setFalla(r.noSePudo);
    }
    setDice(N.archivadaAviso);
    seguirEn(lugar);
  };

  return (
    <section ref={seccion} className="be-contexto__notas">
      <h2 className="visualmente-oculto" tabIndex={-1}>
        {N.titulo}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void guardarla();
        }}
      >
        <Campo etiqueta={N.escribir} ayuda="Solo la ves vos. Si la persona pide sus datos, la recibe." valor={borrador} alCambiar={escribir} maximo={MAXIMO_DE_CARACTERES_DE_LA_NOTA_PROPIA} renglones={3} error={falta && !borrador.trim() ? N.faltaElTexto : null} deshabilitado={guardando} />
        <button type="submit" className="be-boton be-boton--secundario" aria-disabled={guardando || undefined}>
          {falla ? 'Reintentar' : 'Guardar la nota'}
        </button>
      </form>
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      <Novedad dice={dice} />
      <MientrasLlega lectura={lectura} que="tus notas" releer={releer}>
        {({ notas, completas }) => {
          const activas = notasActivas(notas);
          const archivadas = notasArchivadas(notas);
          return (
            <>
              {ocultos && notas.length > 0 ? (
                <div className="be-contexto__arriba">
                  <p className="be-nota">{aLaVista ? null : N.ocultas}</p>
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setALaVista(!aLaVista)}>
                    {aLaVista ? N.volverAOcultar : N.mostrar}
                  </button>
                </div>
              ) : null}
              {activas.length === 0 ? <p className="be-nota">{N.vacio}</p> : null}
              <ul className="be-contexto__lista">
                {(ocultos && !aLaVista ? [] : activas).map((n, i) => (
                  <li key={n.noteId}>
                    <p>{n.text}</p>
                    <div>
                      <small>{[elDiaDe(n.recordedAt, hoy, zona), rotuloDelAncla(n.anchor)].filter(Boolean).join(' · ')}</small>
                      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" data-seguir {...siNoEspera(guardando, () => void archivarla(n, i))}>
                        Archivar
                        <span className="visualmente-oculto">: {n.text.slice(0, 60)}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {archivadas.length > 0 && (!ocultos || aLaVista) ? (
                <Plegable titulo="Archivadas" nota={String(archivadas.length)}>
                  <ul className="be-contexto__lista">
                    {archivadas.map((n) => (
                      <li key={n.noteId}>
                        <p>{n.text}</p>
                        <small>{[elDiaDe(n.recordedAt, hoy, zona), rotuloDelAncla(n.anchor), n.archivedAt ? `archivada el ${elDiaDe(n.archivedAt, hoy, zona)}` : null].filter(Boolean).join(' · ')}</small>
                      </li>
                    ))}
                  </ul>
                </Plegable>
              ) : null}
              {completas ? null : <p className="be-nota">{N.hayMas(notas.length)}</p>}
            </>
          );
        }}
      </MientrasLlega>
    </section>
  );
}
