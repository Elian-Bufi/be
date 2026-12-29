'use client';

/**
 * La barra de la portada: de vidrio, fija, con los colores de la parte que tiene debajo. Dice en qué parte se está, y suma los
 * botones cuando los de arriba ya no se ven.
 */
import { useEffect, useState } from 'react';
import isotipo from '../../marca/isotipo-96.png';
import { Enlace } from '../enlace';

const PARTES = [
  { id: 'revisiones', texto: 'Las revisiones' },
  { id: 'entrenamiento', texto: 'Las áreas', hasta: ['nutricion', 'antropometria'] },
  { id: 'app', texto: 'La app' },
  { id: 'precios', texto: 'Precios' },
  { id: 'preguntas', texto: 'Preguntas' },
] as const;
const ALTO = 60;

export function Barra() {
  const [estado, setEstado] = useState<{ tema: string; parte: string | null; botones: boolean }>({ tema: 'azul-noche', parte: null, botones: false });
  useEffect(() => {
    let pedido = 0;
    const mirar = () => {
      pedido = 0;
      const en = (selector: string, y: number) => [...document.querySelectorAll<HTMLElement>(selector)].findLast((n) => { const c = n.getBoundingClientRect(); return c.top <= y && c.bottom > y; });
      const tema = en('.po-banda', ALTO / 2)?.dataset.tema ?? 'azul-noche';
      const id = en('.po section[id]', window.innerHeight * 0.4)?.id;
      const parte = PARTES.find((p) => p.id === id || ('hasta' in p && (p.hasta as readonly string[]).includes(id ?? '')))?.id ?? null;
      const botones = window.scrollY > window.innerHeight * 0.6;
      setEstado((e) => (e.tema === tema && e.parte === parte && e.botones === botones ? e : { tema, parte, botones }));
    };
    const pedir = () => {
      pedido ||= requestAnimationFrame(mirar);
    };
    mirar();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    return () => {
      cancelAnimationFrame(pedido);
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
    };
  }, []);
  return (
    <header className="po-barra" data-tema={estado.tema} data-botones={estado.botones ? '' : undefined}>
      <Enlace className="be-marca" href="/" aria-label="BE, inicio">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={isotipo.src} width={30} height={30} alt="" />
        BE
      </Enlace>
      <nav className="be-segmento po-barra__para" aria-label="Para quién">
        <a className="be-segmento__opcion" href="#tiempo" aria-current="page">
          Profesionales
        </a>
        <Enlace className="be-segmento__opcion" href="/nuevo/instituciones">
          Instituciones
        </Enlace>
      </nav>
      <nav className="po-barra__partes" aria-label="Secciones">
        {PARTES.map((p) => (
          <a key={p.id} href={`#${p.id}`} aria-current={estado.parte === p.id ? 'true' : undefined}>
            {p.texto}
          </a>
        ))}
      </nav>
      <div className="po-barra__cuenta">
        <Enlace className="be-boton po-barra__sumate" href="/nuevo/entrar/cuenta" tabIndex={estado.botones ? undefined : -1} aria-hidden={estado.botones ? undefined : true}>
          Sumate al piloto
        </Enlace>
        <Enlace className="be-boton be-boton--secundario" href="/nuevo/entrar">
          <span className="po-barra__largo">Ya tengo cuenta</span>
          <span className="po-barra__corto">Entrar</span>
        </Enlace>
      </div>
    </header>
  );
}
