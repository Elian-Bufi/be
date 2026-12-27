'use client';

/**
 * La barra lateral de la versión nueva: adónde se puede ir, siempre a la vista y sin ocupar el alto de la pantalla, que en
 * una computadora es lo que falta. Reemplaza a la barra de arriba, sus migas y su menú.
 * - Una sección que todavía no se pasó lleva a la de la versión anterior, con una flecha chica que lo dice.
 * - Achicada, quedan los dibujos: el nombre aparece al pasar el mouse o al llegar con el teclado, y el lector de pantalla lo
 *   lee siempre (el texto no se saca: se corre).
 * - «Buscar» está arriba de todo, y también con Ctrl K.
 * - En un teléfono, las secciones van detrás de un botón, y «Buscar» queda al lado.
 */
import { useEffect, useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Enlace } from '../../../components/enlace';
import { useNovedadesSinLeer } from '../../../components/campana-de-novedades';
import { Icono } from '../../../components/icono';
import isotipo from '../../../marca/isotipo-96.png';
import { BarraLateral } from '../piezas/dibujos';
import { useAbrir } from './abrir';
import { BIBLIOTECA, esLaActual, SE_ABRE_EN_LA_ANTERIOR, TU_TRABAJO, type Seccion } from './secciones';
import { TuCuenta } from './tu-cuenta';

export function BarraLateralDelMarco({ conSecciones, chica, alAlternar }: { conSecciones: boolean; chica: boolean; alAlternar: () => void }) {
  const id = useId();
  const ruta = usePathname();
  const [abiertas, setAbiertas] = useState(false);
  const { abrir } = useAbrir();
  const buscar = () => abrir({ que: 'buscar' });
  // En un teléfono, al llegar a otra página las secciones se vuelven a guardar.
  useEffect(() => setAbiertas(false), [ruta]);

  return (
    <header className="be-lado" data-abierto={abiertas ? '' : undefined}>
      <div className="be-lado__marca">
        <Enlace href="/nuevo" className="be-marca" aria-label="BE, ir al comienzo">
          {/* El isotipo es decorativo: el nombre del enlace ya dice «BE». */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={isotipo.src} width={30} height={30} alt="" />
          <span aria-hidden="true">BE</span>
        </Enlace>
        {conSecciones ? (
          <>
            <button type="button" className="be-lado__achicar" onClick={alAlternar} aria-keyshortcuts="Control+B">
              <BarraLateral />
              <span className="be-lado__nombre">{chica ? 'Agrandar la barra' : 'Achicar la barra'}</span>
            </button>
            <button type="button" className="be-lado__secciones be-lado__buscar" aria-haspopup="dialog" onClick={buscar}>
              <Icono nombre="buscar" tamano={18} />
              Buscar
            </button>
            <button type="button" className="be-lado__secciones" onClick={() => setAbiertas((a) => !a)} aria-expanded={abiertas} aria-controls={`${id}-secciones`}>
              Secciones
              <Icono nombre={abiertas ? 'arriba' : 'abajo'} tamano={18} />
            </button>
          </>
        ) : null}
      </div>
      {conSecciones ? (
        <div id={`${id}-secciones`} className="be-lado__cuerpo">
          <button type="button" className="be-lado__fila be-lado__fila--buscar" aria-haspopup="dialog" aria-keyshortcuts="Control+K" onClick={buscar}>
            <Icono nombre="buscar" />
            <span className="be-lado__nombre">Buscar</span>
            <kbd aria-hidden="true">Ctrl K</kbd>
          </button>
          <nav aria-label="Secciones">
            <ul>
              {TU_TRABAJO.map((s) => (
                <Fila key={s.href} seccion={s} ruta={ruta} />
              ))}
            </ul>
            <h2 className="be-lado__titulo">
              <span>Biblioteca</span>
            </h2>
            <ul>
              {BIBLIOTECA.map((s) => (
                <Fila key={s.href} seccion={s} ruta={ruta} />
              ))}
            </ul>
          </nav>
          <div className="be-lado__pie">
            <Novedades ruta={ruta} />
            <TuCuenta />
          </div>
        </div>
      ) : null}
    </header>
  );
}

function Fila({ seccion, ruta }: { seccion: Seccion; ruta: string }) {
  return (
    <li>
      <Enlace href={seccion.href} className="be-lado__fila" aria-current={!seccion.enLaAnterior && esLaActual(ruta, seccion.href) ? 'page' : undefined}>
        <Icono nombre={seccion.icono} />
        <span className="be-lado__nombre">
          {seccion.texto}
          {seccion.enLaAnterior ? <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span> : null}
        </span>
        {seccion.enLaAnterior ? (
          <span className="be-lado__afuera">
            <Icono nombre="abrir" tamano={15} />
          </span>
        ) : null}
      </Enlace>
    </li>
  );
}

function Novedades({ ruta }: { ruta: string }) {
  const sinLeer = useNovedadesSinLeer();
  const hay = sinLeer !== null && sinLeer > 0;
  return (
    <Enlace href="/pro/news" className="be-lado__fila" aria-current={esLaActual(ruta, '/pro/news') ? 'page' : undefined}>
      <Icono nombre="novedades" />
      <span className="be-lado__nombre">
        Novedades
        <span className="visualmente-oculto">
          {hay ? `, ${sinLeer} sin leer` : ''}. {SE_ABRE_EN_LA_ANTERIOR}
        </span>
      </span>
      {hay ? (
        <span className="be-lado__cuantas" aria-hidden="true">
          {sinLeer > 99 ? '99+' : sinLeer}
        </span>
      ) : null}
    </Enlace>
  );
}
