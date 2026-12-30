'use client';

/**
 * A primera vista, el gimnasio en 3D: una máquina en uso, qué ejercicios se hacen con ella y, de ahí, lo que el equipo va a poder
 * planificar. Cada toma es una repetición entera grabada de nuestro gimnasio 3D: termina donde empezó y sigue sin salto.
 */
import { useEffect, useRef, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { seHacenCon } from './cuentas';
import { EJERCICIOS, fotoDe, MAQUINAS, PISO } from './muestra';

const TOMAS = [
  { valor: 'jalon', texto: 'Polea alta', ejercicio: 'Jalón al pecho', con: 'la polea alta', trabaja: 'la espalda', fotos: ['53773f98', '6d101826', '1a0e16b9', '0f273c41'] },
  { valor: 'prensa', texto: 'Prensa', ejercicio: 'Prensa de piernas', con: 'la prensa', trabaja: 'los cuádriceps', fotos: ['bb0634ac', 'd780ae93'] },
  { valor: 'rack', texto: 'Rack', ejercicio: 'Sentadilla trasera con barra', con: 'rack y barra', trabaja: 'los cuádriceps y los glúteos', fotos: ['2aba46d7', '3c49c42b', '656754be'] },
] as const;
type Toma = (typeof TOMAS)[number]['valor'];

export function Arranque() {
  const [cual, setCual] = useState<Toma>('jalon');
  const [quieta, setQuieta] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const toma = TOMAS.find((t) => t.valor === cual) ?? TOMAS[0];
  const cuantos = seHacenCon(EJERCICIOS, MAQUINAS.find((m) => m.id === cual)?.da ?? [], PISO).length;

  // A quien pidió menos movimiento, o ahorrar datos, le queda la foto y el botón para verla moverse.
  useEffect(() => {
    const ahorra = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (ahorra || matchMedia('(prefers-reduced-motion: reduce)').matches) setQuieta(true);
  }, []);

  // Se mueve mientras se la ve: al bajar por la página no sigue gastando.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (quieta) {
      v.pause();
      return;
    }
    // Si el navegador no la deja arrancar sola, queda la foto, y el botón lo dice.
    const noLaDeja = (e: unknown) => (e instanceof DOMException && e.name === 'NotAllowedError' ? setQuieta(true) : undefined);
    const mira = new IntersectionObserver((l) => (l.at(-1)?.isIntersecting ? void v.play().catch(noLaDeja) : v.pause()));
    mira.observe(v);
    return () => mira.disconnect();
  }, [cual, quieta]);

  return (
    <section className="be-inst__banda be-inst-arranque" data-tema="azul-noche" aria-labelledby="arranque-titulo">
      <div className="be-inst-arranque__toma" aria-hidden="true">
        <video key={cual} ref={video} src={`/instituciones/gimnasio/${cual}.mp4`} poster={`/instituciones/gimnasio/${cual}.webp`} width={1600} height={900} muted loop playsInline preload="metadata" tabIndex={-1} />
      </div>
      <div className="be-inst__texto">
        <p className="be-inst__ante">Para gimnasios, estudios, clubes y consultorios</p>
        <h1 id="arranque-titulo">Tu gimnasio, en 3D. <em>Cada plan, con tus máquinas.</em></h1>
        <p className="be-inst__bajada">Vas a armar tu salón con lo que tenés. Tu equipo va a planificar con esas máquinas, y quien entrena va a ver cómo se hace cada ejercicio.</p>
        <div className="be-inst-arranque__acciones">
          <a className="be-boton be-inst__grande" href="#empezar">Quiero estar entre los primeros</a>
          <a className="be-boton be-boton--secundario be-inst__grande" href="#salon">Probar con mis máquinas</a>
        </div>
      </div>
      <div className="be-inst-arranque__maquina">
        <div className="be-inst-arranque__mandos">
          <Segmento etiqueta="Qué máquina se ve" valor={cual} opciones={TOMAS} alElegir={setCual} />
          <button type="button" className="be-inst-arranque__pausa" aria-label={quieta ? 'Ver el movimiento' : 'Pausar el movimiento'} onClick={() => setQuieta(!quieta)}>
            <svg viewBox="0 0 20 20" width={20} height={20} aria-hidden="true">
              <path d={quieta ? 'M6.5 4.2v11.6L15.8 10z' : 'M5.5 4h3v12h-3zM11.5 4h3v12h-3z'} />
            </svg>
          </button>
        </div>
        <p aria-live="polite">
          <b>{toma.ejercicio}</b>
          En azul, {toma.trabaja}. Solo con {toma.con}, {cuantos === 1 ? 'un ejercicio' : `${cuantos} ejercicios`}.
        </p>
        <ul aria-hidden="true">
          {toma.fotos.map((f) => (
            <li key={f}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fotoDe(f)} width={384} height={384} alt="" decoding="async" />
            </li>
          ))}
        </ul>
        <Enlace className="be-boton be-boton--secundario" href="/nuevo/instituciones/gimnasio">Recorrer el gimnasio</Enlace>
      </div>
    </section>
  );
}
