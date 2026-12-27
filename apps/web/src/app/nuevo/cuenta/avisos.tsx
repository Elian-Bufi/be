'use client';

/**
 * Avisar un problema y ver lo que se respondió. Se puede mandar en qué pantalla se estaba: va solo su dirección, sin de quién era la
 * ficha (`donde-estabas.ts`), y se ve antes de mandarlo.
 */
import { CATEGORIAS_DE_INCIDENCIA, COPY_INCIDENCIAS as C, type CategoriaDeIncidencia, type IncidenciaPropia } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { dia } from '../../../lib/formato';
import { avisarUnProblema, useTusAvisos } from '../datos/cuenta';
import { useGuardar, useLoQueNoSePudo } from '../datos/guardar';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Campo, Casilla } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { useDondeEstabas } from './donde-estabas';
import { Elegir } from './elegir';
import { comoSeLlama, conLaPantalla, LARGO_DEL_AVISO, loAvisado } from './lectura';

export function AvisarUnProblema({ token, sesionPerdida, alMandar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alMandar: (aviso: string) => void; alCerrar: (enDuda: boolean) => void }) {
  const id = useId();
  const estabas = useDondeEstabas();
  const [categoria, setCategoria] = useState<CategoriaDeIncidencia | null>(null);
  const [texto, setTexto] = useState('');
  const [conDonde, setConDonde] = useState(true);
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { falla, enDuda, anotar, ocultar } = useLoQueNoSePudo();
  const cuadro = useRef<HTMLTextAreaElement>(null);
  const { guardando, guardar } = useGuardar();

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setFalta(!categoria);
    setError(texto.trim() ? null : C.descripcionRequerida);
    if (!categoria) return;
    if (!texto.trim()) return cuadro.current?.focus();
    ocultar();
    const r = await guardar(() => avisarUnProblema(token, sesionPerdida, categoria, conLaPantalla(texto, conDonde ? estabas : null)));
    if (!r) return;
    if ('campo' in r) return setError(r.campo);
    if ('noSePudo' in r) return anotar(r);
    alMandar('Recibimos tu aviso. La respuesta va a estar en Tu cuenta.');
  };

  return (
    <Ventana
      titulo={C.titulo}
      bajada="Lo ve Administración y te responde en Tu cuenta."
      ancho="chica"
      enviando={guardando}
      sinGuardar={texto.trim() ? 'tu aviso' : null}
      enDuda={enDuda}
      alCerrar={() => alCerrar(enDuda)}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? C.enviando : C.enviar}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
        <Elegir
          titulo={C.categoria}
          opciones={CATEGORIAS_DE_INCIDENCIA.map((c) => ({ valor: c, texto: C.categorias[c] }))}
          elegida={categoria}
          alElegir={(c) => {
            setCategoria(c);
            setFalta(false);
          }}
          error={falta ? 'Elegí de qué se trata.' : null}
          quieto={guardando}
        />
        <Campo
          etiqueta={C.descripcion}
          ayuda="Qué hacías, qué esperabas y qué pasó. Sin contraseñas ni datos de salud de nadie."
          error={error}
          valor={texto}
          alCambiar={(v) => {
            setTexto(v);
            setError(null);
          }}
          maximo={LARGO_DEL_AVISO}
          renglones={4}
          referencia={cuadro}
          deshabilitado={guardando}
        />
        {estabas ? (
          <Casilla marcada={conDonde} alCambiar={setConDonde} deshabilitada={guardando} detalle="No dice de quién era ni qué estabas mirando.">
            Decir que estaba en {comoSeLlama(estabas)}
          </Casilla>
        ) : null}
        <p className="be-nota">Para saber, corregir o suprimir tus datos está «Hacer un pedido», en Tu cuenta: tiene su plazo.</p>
      </form>
    </Ventana>
  );
}

export function TusAvisos({ token, sesionPerdida, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const { lectura, releer } = useTusAvisos(token, sesionPerdida);
  return (
    <Ventana titulo={C.propias.titulo} bajada="Los problemas que avisaste, el último primero." ancho="cajon" enLaDireccion alCerrar={alCerrar}>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus avisos')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-cuenta2__lugar be-espera" /> : null}
      {lectura.tipo === 'lista' && lectura.valor.length === 0 ? <p className="be-vacio">{C.propias.vacio}</p> : null}
      {lectura.tipo === 'lista' ? (
        <ul className="be-cuenta2__historia">
          {lectura.valor.map((a) => (
            <UnAviso key={a.incidentId} aviso={a} />
          ))}
        </ul>
      ) : null}
    </Ventana>
  );
}

function UnAviso({ aviso: a }: { aviso: IncidenciaPropia }) {
  const { texto, estabas } = loAvisado(a.description);
  return (
    <li>
      <h3>{C.categorias[a.category]}</h3>
      <p className="be-nota">
        {C.propias.estado[a.state]} · {C.propias.avisado(dia(a.createdAt)).toLowerCase()}
        {estabas ? ` · estabas en ${comoSeLlama(estabas)}` : null}
      </p>
      <p className="be-cuenta2__escrito">{texto}</p>
      {a.response ? (
        <blockquote>
          <span>{C.propias.respuesta}</span>
          {a.response}
        </blockquote>
      ) : null}
    </li>
  );
}
