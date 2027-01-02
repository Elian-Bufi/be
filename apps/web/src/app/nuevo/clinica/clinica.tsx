'use client';

/**
 * BE Clínica: la historia de una persona en una sola hoja, cómo explicarle un resultado y qué ve cada uno de su equipo.
 * - **En la dirección va solo qué pantalla se mira** (`?ver=…`). Ni el valor elegido ni nada de la persona: eso queda en la memoria
 *   de la pestaña, y tampoco se guarda en el navegador.
 * - **BE ordena y explica.** No diagnostica, no receta y no dice por qué pasó algo.
 */
import { edadEn } from '@be/domain/dist/clinica';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { Segmento } from '../piezas/segmento';
import { Areas } from './areas/areas';
import { HOY, PERSONA } from './caso';
import { ERNESTO } from './caso-seguimiento';
import './clinica.css';
import { Equipo } from './equipo';
import { Explicar } from './explicar';
import { Historia } from './historia';
import { cuando } from './lectura';
import { esDe } from './rutas';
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

export function Clinica() {
  const { token } = useSesionRequerida(RUTA);
  const ver = esDe(SECCIONES, useSearchParams().get('ver')) ?? 'historia';
  const [sigue, setSigue] = useState<ParteDelSeguimiento>('presion');
  if (!token) return <EsperandoSesion />;
  // La glucosa se muestra con otra persona: la de la historia no tiene diabetes.
  const otra = ver === 'seguimiento' && sigue === 'glucosa' ? ERNESTO : null;
  const quien = otra ?? PERSONA;
  const ir = (s: Seccion) => cambiarLaDireccion(s === 'historia' ? RUTA : `${RUTA}?ver=${s}`, { agregarAlHistorial: true });
  return (
    <div className="be-clinica">
      <header className="be-cabeza">
        <h1>
          {quien.nombre} <em>{quien.apellido}</em>
        </h1>
        <p className="be-nota">
          {edadEn(quien.nacimiento, HOY)} años. {otra ? otra.presenta : `${PERSONA.mano}. ${PERSONA.hace}.`} Al {cuando(HOY)}.
        </p>
        <Segmento etiqueta="Qué se mira" valor={ver} opciones={SECCIONES} alElegir={ir} />
      </header>
      {ver === 'historia' ? <Historia /> : ver === 'seguimiento' ? <Seguimiento parte={sigue} alElegir={setSigue} /> : ver === 'explicar' ? <Explicar /> : ver === 'areas' ? <Areas /> : <Equipo />}
    </div>
  );
}
