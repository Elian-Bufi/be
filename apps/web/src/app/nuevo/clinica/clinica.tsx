'use client';

/**
 * BE Clínica: la historia de una persona en una sola hoja, cómo explicarle un resultado y qué ve cada uno de su equipo.
 * - **En la dirección va solo qué pantalla se mira** (`?ver=…`). Ni el valor elegido ni nada de la persona: eso queda en la memoria
 *   de la pestaña, y tampoco se guarda en el navegador.
 * - **Se cambia de persona solo con un botón que lo dice.** Ninguna pestaña, sección ni valor elegido abre la ficha de otro: la otra
 *   persona tiene su propia pantalla, con su encabezado, y desde ahí se vuelve.
 * - **BE ordena y explica.** No diagnostica, no receta y no dice por qué pasó algo.
 */
import { edadEn } from '@be/domain/dist/clinica';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { Segmento } from '../piezas/segmento';
import { Areas } from './areas/areas';
import { LoMuyAltoDeHoy } from './areas/mesa';
import { HOY, PERSONA } from './caso';
import { ERNESTO } from './caso-seguimiento';
import './clinica.css';
import { Equipo } from './equipo';
import { Explicar } from './explicar';
import { Historia } from './historia';
import { cuando } from './lectura';
import { esDe } from './rutas';
import { SeguirGlucosa } from './seguir-glucosa';
import { Seguimiento, type ParteDelSeguimiento } from './seguimiento';

const RUTA = '/nuevo/clinica';
const SECCIONES = [
  { valor: 'historia', texto: 'La historia' },
  { valor: 'seguimiento', texto: 'El seguimiento' },
  { valor: 'explicar', texto: 'Explicar' },
  { valor: 'equipo', texto: 'El equipo' },
  { valor: 'areas', texto: 'Las áreas' },
] as const;
type Seccion = (typeof SECCIONES)[number]['valor'];
/** La pantalla de la otra persona. Dice qué se mira, no de quién es. */
const SENSOR = 'sensor';

export function Clinica() {
  const { token } = useSesionRequerida(RUTA);
  const dice = useSearchParams().get('ver');
  const ver = esDe(SECCIONES, dice) ?? 'historia';
  const deOtro = dice === SENSOR;
  const [sigue, setSigue] = useState<ParteDelSeguimiento>('presion');
  // Al cambiar de persona, lo primero que se lee es de quién es lo que sigue.
  const nombre = useRef<HTMLHeadingElement>(null);
  const eraDeOtro = useRef(deOtro);
  useEffect(() => {
    if (eraDeOtro.current === deOtro) return;
    eraDeOtro.current = deOtro;
    window.scrollTo(0, 0);
    nombre.current?.focus({ preventScroll: true });
  }, [deOtro]);
  if (!token) return <EsperandoSesion />;
  const ir = (s: Seccion | typeof SENSOR) => cambiarLaDireccion(s === 'historia' ? RUTA : `${RUTA}?ver=${s}`, { agregarAlHistorial: true });
  if (deOtro)
    return (
      <div className="be-clinica">
        <header className="be-cabeza be-clinica__otra">
          <span aria-hidden="true">
            {ERNESTO.nombre[0]}
            {ERNESTO.apellido[0]}
          </span>
          <div>
            <h1 ref={nombre} tabIndex={-1}>
              {ERNESTO.nombre} <em>{ERNESTO.apellido}</em>
            </h1>
            <p className="be-nota">
              {edadEn(ERNESTO.nacimiento, HOY)} años. {ERNESTO.presenta} Al {cuando(HOY)}.
            </p>
          </div>
          <button
            type="button"
            className="be-boton be-boton--secundario"
            onClick={() => {
              setSigue('glucosa');
              ir('seguimiento');
            }}
          >
            <Icono nombre="izquierda" tamano={18} />
            Volver a {PERSONA.nombre} {PERSONA.apellido}
          </button>
        </header>
        <div className="be-seguir">
          <SeguirGlucosa />
        </div>
      </div>
    );
  return (
    <div className="be-clinica">
      <header className="be-cabeza">
        <h1 ref={nombre} tabIndex={-1}>
          {PERSONA.nombre} <em>{PERSONA.apellido}</em>
        </h1>
        <p className="be-nota">
          {edadEn(PERSONA.nacimiento, HOY)} años. {PERSONA.mano}. {PERSONA.hace}. Al {cuando(HOY)}.
        </p>
        <Segmento etiqueta="Qué se mira" valor={ver} opciones={SECCIONES} alElegir={ir} />
      </header>
      {ver === 'areas' ? null : <LoMuyAltoDeHoy />}
      {ver === 'historia' ? <Historia /> : ver === 'seguimiento' ? <Seguimiento parte={sigue} alElegir={setSigue} alAbrirAlOtro={() => ir(SENSOR)} /> : ver === 'explicar' ? <Explicar /> : ver === 'areas' ? <Areas /> : <Equipo />}
    </div>
  );
}
