'use client';

/** Entrenamiento en la portada: lo planificado y lo registrado, músculo por músculo, y el cuerpo que se toca. */
import { nombreDeZona } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { CuerpoQueSeToca } from '../../app/nuevo/piezas/cuerpo-que-se-toca';
import type { Nivel } from '../../app/nuevo/piezas/cuerpo';
import { ConLaFigura } from '../../app/nuevo/piezas/figura-del-cuerpo';
import { conVariables } from '../../app/nuevo/piezas/variables';
import { nn } from './cuentas';
import { MUSCULOS } from './muestra';

const VISTOS = MUSCULOS.filter((m) => m.visible).sort((a, b) => b.planificadas - a.planificadas);
const LOS_DEMAS = MUSCULOS.filter((m) => !m.visible);
const TOPE = Math.max(...VISTOS.map((m) => m.planificadas));
const MAS = Math.max(...MUSCULOS.map((m) => m.registradas));
const NIVELES = new Map(MUSCULOS.map((m) => [m.zona, (m.registradas === 0 ? 0 : Math.max(1, Math.ceil((m.registradas / MAS) * 4))) as Nivel]));
/** Cuántos ejercicios se muestran; los demás se cuentan. */
const CUANTOS = 4;

export function MusculoPorMusculo() {
  const [elegido, setElegido] = useState('isquios');
  const [senalada, setSenalada] = useState<string | null>(null);
  // El cuerpo son 36 imágenes: se piden cuando la persona se acerca, no al abrir la página.
  const lugarDelCuerpo = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    const n = lugarDelCuerpo.current;
    if (!n) return;
    const mira = new IntersectionObserver((l) => l.some((x) => x.isIntersecting) && setCerca(true), { rootMargin: '900px 0px' });
    mira.observe(n);
    return () => mira.disconnect();
  }, []);
  const m = MUSCULOS.find((x) => x.zona === elegido) ?? MUSCULOS[0];
  if (!m) return null;
  const uno = m.ejercicios.length === 1;
  return (
    <>
      <div className="po-musculos">
        <ul>
          {VISTOS.map((x) => (
            <li key={x.zona}>
              <button type="button" aria-pressed={x.zona === elegido} onClick={() => setElegido(x.zona)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSenalada(x.zona)} onPointerLeave={() => setSenalada(null)}>
                <span>{nombreDeZona(x.zona)}</span>
                <span className="po-barra-de" aria-hidden="true" style={conVariables({ '--pide': `${(x.planificadas / TOPE) * 100}%`, '--hizo': `${(x.registradas / x.planificadas) * 100}%` })}>
                  <i>
                    <i />
                  </i>
                </span>
                <span className="po-musculos__n">
                  <b>{nn(x.registradas)}</b> de {nn(x.planificadas)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="po-clave">
          <span>
            <i className="po-clave__pide" />
            planificadas
          </span>
          <span>
            <i className="po-clave__hizo" />
            registradas
          </span>
          <span>por semana</span>
        </p>
        <div className="po-musculos__otros" role="group" aria-label="Los demás músculos">
          {LOS_DEMAS.map((x) => (
            <button key={x.zona} type="button" aria-pressed={x.zona === elegido} onClick={() => setElegido(x.zona)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSenalada(x.zona)} onPointerLeave={() => setSenalada(null)}>
              {nombreDeZona(x.zona)}
            </button>
          ))}
        </div>
      </div>
      <div className="po-cuerpo" ref={lugarDelCuerpo}>
        {cerca ? (
          <ConLaFigura sexo="MUJER">
            <CuerpoQueSeToca
              niveles={NIVELES}
              elegidas={new Set([elegido])}
              senalada={senalada}
              alSenalar={setSenalada}
              alTocar={(z) => {
                if (MUSCULOS.some((x) => x.zona === z)) setElegido(z);
              }}
              seToca={(z) => MUSCULOS.some((x) => x.zona === z)}
              dice={(z) => nombreDeZona(z) ?? ''}
            />
          </ConLaFigura>
        ) : (
          <span aria-hidden="true" />
        )}
        <p className="po-clave po-clave--centro">
          <span>pocas series</span>
          <i className="po-clave__calor" />
          <span>más series</span>
        </p>
      </div>
      <div className="po-trabajan" aria-live="polite">
        <h3>{nombreDeZona(m.zona)}</h3>
        <p>
          {nn(m.registradas)} de {nn(m.planificadas)} series por semana{uno ? ', con un solo ejercicio' : ''}.
        </p>
        <ul data-uno={uno ? '' : undefined}>
          {m.ejercicios.slice(0, CUANTOS).map((x) => (
            <li key={x.nombre}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/portada/${x.foto}`} width={560} height={560} alt="" loading="lazy" decoding="async" />
              <span>
                <b>{x.nombre}</b>
                <small>
                  {x.registradas} de {x.planificadas} series en cinco semanas{x.acompana ? '; acompaña' : ''}
                </small>
                <span className="po-puntos" aria-hidden="true">
                  {Array.from({ length: x.planificadas }, (_, i) => (
                    <i key={i} data-hecha={i < x.registradas ? '' : undefined} />
                  ))}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {m.ejercicios.length > CUANTOS ? <p>y {m.ejercicios.length - CUANTOS} más</p> : null}
      </div>
    </>
  );
}
