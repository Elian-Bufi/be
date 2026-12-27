'use client';

/**
 * Ayuda: «Cómo hago para…», con un buscador, y qué hacer si no alcanza.
 * - Cada pregunta se abre en su lugar y termina en el botón que lleva ahí. Al buscar, si quedan pocas, ya vienen abiertas.
 * - Avisar un problema se hace acá mismo, y dice en qué pantalla se estaba si se quiere.
 */
import { useCallback, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { AvisarUnProblema } from '../cuenta/avisos';
import { RUTA_DE_LA_CUENTA } from '../cuenta/lectura';
import { useCanalDeContacto } from '../datos/cuenta';
import type { SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { Aviso, useAviso } from '../piezas/aviso';
import { Buscar } from '../piezas/buscar';
import { buscarEnLaAyuda, cuantasSon, RUTA_DE_LA_AYUDA as RUTA, type Lleva, type Pregunta } from './lista';
import './ayuda.css';

/** Con estas o menos, las que se encontraron vienen abiertas. */
const POCAS = 3;

export function Ayuda() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  if (!token) return <EsperandoSesion />;
  return <LaAyuda token={token} sesionPerdida={sesionPerdida} />;
}

function LaAyuda({ token, sesionPerdida }: { token: string; sesionPerdida: SesionPerdida }) {
  const [texto, setTexto] = useState('');
  const [avisando, setAvisando] = useState(false);
  const { aviso, avisar, cerrar } = useAviso(RUTA);
  const canal = useCanalDeContacto(token, sesionPerdida);
  const correo = canal.lectura.tipo === 'lista' ? canal.lectura.valor.supportEmail : null;
  const buscando = texto.trim() !== '';
  const grupos = buscarEnLaAyuda(texto);
  const cuantas = cuantasSon(grupos);
  const alMandar = useCallback(
    (dice: string) => {
      setAvisando(false);
      avisar({ texto: dice });
    },
    [avisar],
  );
  return (
    <div className="be-ayuda">
      <header className="be-cabeza">
        <h1 tabIndex={-1}>Ayuda</h1>
      </header>
      <Buscar etiqueta="Buscar en la ayuda" ayuda="¿Qué querés hacer?" texto={texto} alEscribir={setTexto} className="be-ayuda__buscar" />
      <p className="visualmente-oculto" role="status">
        {buscando ? (cuantas === 0 ? 'No hay ninguna respuesta con eso' : cuantas === 1 ? '1 respuesta' : `${cuantas} respuestas`) : ''}
      </p>
      {cuantas === 0 ? <p className="be-vacio">No hay nada con «{texto.trim()}». Probá con otra palabra, o contanos qué necesitás.</p> : null}
      <div className="be-ayuda__grupos">
        {grupos.map((g) => (
          <section key={g.clave} className="be-ayuda__grupo">
            <h2>
              <Icono nombre={g.icono} />
              {g.titulo}
            </h2>
            {g.preguntas.map((p) => (
              <UnaPregunta key={`${p.clave}-${buscando && cuantas <= POCAS}`} pregunta={p} abierta={buscando && cuantas <= POCAS} />
            ))}
          </section>
        ))}
      </div>
      <section className="be-ayuda__pie">
        <div>
          <h2>¿No está lo que buscás?</h2>
          <p className="be-nota">
            Contanos qué pasó o qué te falta. Te responde Administración, en Tu cuenta.
            {correo ? (
              <>
                {' '}
                También por correo: <a href={`mailto:${correo}?subject=${encodeURIComponent('Ayuda con BE')}`}>{correo}</a>
              </>
            ) : null}
          </p>
        </div>
        <div className="be-ayuda__acciones">
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setAvisando(true)}>
            Avisar un problema
          </button>
          <Enlace href={`${RUTA_DE_LA_CUENTA}?ver=avisos`} className="be-boton be-boton--secundario">
            Ver tus avisos
          </Enlace>
        </div>
      </section>
      {avisando ? <AvisarUnProblema token={token} sesionPerdida={sesionPerdida} alMandar={alMandar} alCerrar={() => setAvisando(false)} /> : null}
      <Aviso aviso={aviso} alCerrar={cerrar} />
    </div>
  );
}

function UnaPregunta({ pregunta: p, abierta }: { pregunta: Pregunta; abierta: boolean }) {
  return (
    <details className="be-ayuda__pregunta" open={abierta}>
      <summary>
        {p.pregunta}
        <Icono nombre="abajo" tamano={18} />
      </summary>
      <div>
        <p>{p.respuesta}</p>
        {p.lleva ? <BotonQueLleva lleva={p.lleva} /> : null}
      </div>
    </details>
  );
}

function BotonQueLleva({ lleva }: { lleva: Lleva }) {
  const { abrir } = useAbrir();
  const clase = 'be-boton be-boton--secundario be-boton--compacto';
  if ('href' in lleva) {
    return (
      <Enlace href={lleva.href} className={clase}>
        {lleva.texto}
      </Enlace>
    );
  }
  return (
    <button type="button" className={clase} aria-haspopup="dialog" onClick={() => abrir(lleva.abre)}>
      {lleva.texto}
    </button>
  );
}
