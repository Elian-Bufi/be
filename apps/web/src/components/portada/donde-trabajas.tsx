'use client';

/**
 * Dónde trabaja el profesional: las cuatro pantallas de la web, como son. Se elige una y abajo dice qué resuelve.
 * En el teléfono la pantalla no se achica hasta no leerse: se corre de costado, adentro de su marco.
 */
import { useState, type ReactNode } from 'react';
import { Segmento } from '../../app/nuevo/piezas/segmento';

type Cual = 'rutina' | 'comidas' | 'ficha' | 'revision';

const PANTALLAS: Readonly<Record<Cual, { readonly nombre: string; readonly area: string; readonly imagen: ReactNode; readonly puntos: readonly (readonly [string, string])[] }>> = {
  rutina: {
    nombre: 'La rutina',
    area: 'entrenamiento',
    imagen: (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/portada/mesa-rutina.webp"
        width={2040}
        height={1275}
        alt="La mesa de Entrenamiento: nueve semanas en dos fases, hipertrofia y fuerza, con los kilos de cada semana y la última más liviana; la sesión de empuje con sus ejercicios, y al costado las series por semana de cada músculo."
        loading="lazy"
        decoding="async"
      />
    ),
    puntos: [
      ['Las fases, en una línea', 'Cuántos kilos se mueven cada semana, dónde está la descarga y cuándo cambia el objetivo.'],
      ['La última vez, al lado', 'Escribís la serie de hoy mirando lo que hizo: carga, repeticiones y RIR.'],
      ['Los músculos, mientras armás', 'Las series por semana de cada uno, y cómo se reparten entre los días.'],
    ],
  },
  comidas: {
    nombre: 'Las comidas',
    area: 'nutricion',
    imagen: (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/portada/mesa-comidas.webp"
        width={2040}
        height={1275}
        alt="La mesa de Nutrición: arriba lo que la persona no come; en el medio, entre cuántas calorías puede quedar el día según lo que elija; abajo, las opciones de desayuno, almuerzo, merienda y cena, con su foto, sus calorías y sus tres macros."
        loading="lazy"
        decoding="async"
      />
    ),
    puntos: [
      ['El día, elija lo que elija', 'Entre cuántas calorías puede quedar, y cada macro contra el objetivo.'],
      ['Lo que no come, a la vista', 'Lo que contestó al empezar queda arriba mientras elegís los platos.'],
      ['Cada plato, con su foto', 'Sumás una receta tuya o del Recetario y ajustás la porción ahí mismo.'],
    ],
  },
  ficha: {
    nombre: 'La ficha',
    area: 'antropometria',
    imagen: (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/portada/mesa-ficha.webp"
        width={2040}
        height={1275}
        alt="La ficha de una persona: una frase con lo que pasó desde la última revisión y lo que falta hacer; las bandas de Nutrición, Entrenamiento y Antropometría sobre las mismas doce semanas, y al costado el cuerpo con los músculos que trabaja y sus medidas."
        loading="lazy"
        decoding="async"
      />
    ),
    puntos: [
      ['Primero, lo que cambió', 'Qué registró desde la última revisión y qué te queda por hacer.'],
      ['Las áreas, sobre las mismas fechas', 'Elegís qué se ve en cada banda y guardás tu manera de mirar.'],
      ['El cuerpo, en el tiempo', 'Los músculos que trabaja y sus medidas, recorriendo las semanas.'],
    ],
  },
  revision: {
    nombre: 'La revisión',
    area: 'nutricion',
    imagen: (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/portada/mesa-revision.webp"
        width={2040}
        height={1275}
        alt="La mesa de revisiones: a la izquierda los gráficos, con un tramo marcado con la letra A, y los números contra la revisión anterior; a la derecha lo que vio el profesional, lo que decide y el porqué."
        loading="lazy"
        decoding="async"
      />
    ),
    puntos: [
      ['Marcás y contás', 'Arrastrás sobre el gráfico y escribís lo que viste ahí. También en dos tomas o en dos fotos.'],
      ['Contra la anterior', 'Los mismos números de las dos revisiones, uno al lado del otro.'],
      ['De la decisión al plan', 'Elegís qué hacer y BE te abre el borrador del plan nuevo para ajustarlo.'],
    ],
  },
};
const OPCIONES = (Object.keys(PANTALLAS) as Cual[]).map((valor) => ({ valor, texto: PANTALLAS[valor].nombre }));

export function DondeTrabajas({ children }: { children: ReactNode }) {
  const [cual, setCual] = useState<Cual>('rutina');
  const { nombre, area, imagen, puntos } = PANTALLAS[cual];
  return (
    <>
      <div className="po-cabeza">{children}</div>
      <Segmento className="po-mesas__cual" etiqueta="Qué pantalla se mira" valor={cual} opciones={OPCIONES} alElegir={setCual} />
      <div className={`po-mesas po-de-${area}`}>
        <div key={cual} className="po-mesas__pantalla" role="region" aria-label={`La pantalla: ${nombre}`} tabIndex={0}>
          {imagen}
        </div>
        <dl aria-live="polite">
          {puntos.map(([que, dice]) => (
            <div key={que}>
              <dt>{que}</dt>
              <dd>{dice}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
