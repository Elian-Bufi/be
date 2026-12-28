'use client';

/**
 * La barra de Administración. Se maneja y se ve como la del espacio profesional (`marco/barra.tsx`), con otras secciones: qué hay en
 * cada una está en `secciones.ts`, y al lado de cada nombre, cuántas cosas esperan ahí.
 */
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import isotipo from '../../../marca/isotipo-96.png';
import { cuantasHay, useLoQueEspera, type LoQueEsperaLeido } from '../datos/administracion';
import type { ComoEstaLaBarra } from '../marco/marco';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { BarraLateral } from '../piezas/dibujos';
import { enCifra, enLaBarra, juntas } from './cola';
import { TuCuentaDeAdministracion } from './cuenta';
import { GRUPOS, HOY, seMira, type SeccionDeAdministracion } from './secciones';

export function BarraDeAdministracion({ conSecciones, chica, alAlternar }: { conSecciones: boolean } & ComoEstaLaBarra) {
  const id = useId();
  const ruta = usePathname();
  const [abiertas, setAbiertas] = useState(false);
  // En un teléfono, al llegar a otra página las secciones se vuelven a guardar.
  useEffect(() => setAbiertas(false), [ruta]);
  return (
    <header className="be-lado" data-abierto={abiertas ? '' : undefined}>
      <div className="be-lado__marca">
        <Enlace href={HOY} className="be-marca" aria-label="Administración de BE, ir a Hoy">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={isotipo.src} width={30} height={30} alt="" />
          <span aria-hidden="true">Administración</span>
        </Enlace>
        {conSecciones ? (
          <>
            <button type="button" className="be-lado__achicar" onClick={alAlternar} aria-keyshortcuts="Control+B">
              <BarraLateral />
              <span className="be-lado__nombre">{chica ? 'Agrandar la barra' : 'Achicar la barra'}</span>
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
          <Secciones ruta={ruta} />
          <div className="be-lado__pie">
            <TuCuentaDeAdministracion ruta={ruta} />
          </div>
        </div>
      ) : null}
    </header>
  );
}

function Secciones({ ruta }: { ruta: string }) {
  const espera = useLoQueEspera();
  return (
    <nav aria-label="Secciones de Administración">
      {GRUPOS.map((g) => (
        <div key={g.titulo ?? ''}>
          {g.titulo ? (
            <h2 className="be-lado__titulo">
              <span>{g.titulo}</span>
            </h2>
          ) : null}
          <ul>
            {g.secciones.map((s) => (
              <Fila key={s.href} seccion={s} ruta={ruta} espera={espera} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Fila({ seccion: s, ruta, espera }: { seccion: SeccionDeAdministracion; ruta: string; espera: LoQueEsperaLeido }) {
  const cuantas = juntas((s.cuenta ?? []).map((t) => cuantasHay(espera[t])));
  return (
    <li>
      <Enlace href={s.href} className="be-lado__fila" aria-current={!s.enLaAnterior && seMira(ruta, s.href) ? 'page' : undefined}>
        <Icono nombre={s.icono} />
        <span className="be-lado__nombre">
          {s.texto}
          <span className="visualmente-oculto">
            {cuantas ? `, ${enCifra(cuantas)} por resolver` : ''}
            {s.enLaAnterior ? `. ${SE_ABRE_EN_LA_ANTERIOR}` : ''}
          </span>
        </span>
        {s.enLaAnterior ? (
          <span className="be-admin-afuera">
            <Icono nombre="abrir" tamano={15} />
          </span>
        ) : null}
        {cuantas ? (
          <span className="be-lado__cuantas be-admin-cuantas" aria-hidden="true">
            {enLaBarra(cuantas)}
          </span>
        ) : null}
      </Enlace>
    </li>
  );
}
