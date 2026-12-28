'use client';

/** Un ejercicio de cardio: cuánto dura, la distancia si importa y la intensidad, en lugar de las series. */
import {
  cardioDe,
  conElCardio,
  COPY_CARDIO,
  leerNumero,
  LIMITES_DE_LA_DISTANCIA,
  LIMITES_DE_LA_DURACION,
  numero,
  type CardioDeLaPrescripcion,
  type IntensidadDelCardio,
  type UnidadDeDistancia,
} from '@be/domain';
import { useState } from 'react';
import { Campo } from '../../../piezas/campo';
import { Segmento } from '../../../piezas/segmento';
import type { PrescripcionE } from '../borrador';

type Tipo = 'NINGUNA' | IntensidadDelCardio['tipo'];
const TIPOS: readonly { readonly valor: Tipo; readonly texto: string }[] = [
  { valor: 'NINGUNA', texto: 'No se indica' },
  { valor: 'ZONA', texto: 'Por zona' },
  { valor: 'ESFUERZO', texto: 'Por esfuerzo' },
  { valor: 'TEXTO', texto: 'En palabras' },
];
const ZONAS = (['1', '2', '3', '4', '5'] as const).map((z) => ({ valor: z, texto: z, dicho: `Zona ${z}` }));
const DISTANCIAS: readonly { readonly valor: UnidadDeDistancia; readonly texto: string }[] = [
  { valor: 'km', texto: 'Kilómetros' },
  { valor: 'm', texto: 'Metros' },
];

/** Lo escrito en un número: `null`, vacío; `undefined`, no sirve y queda lo de antes. */
function leido(t: string, sirve: (n: number) => boolean): number | null | undefined {
  if (t.trim() === '') return null;
  const n = leerNumero(t);
  return n !== null && sirve(n) ? n : undefined;
}
const enCampo = (n: number | null | undefined): string => (typeof n === 'number' ? numero(n).replace(/\./g, '') : '');

export function Cardio({ p, poner }: { p: PrescripcionE; poner: (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => void }) {
  const cardio = cardioDe(p)!;
  const { distancia, intensidad } = cardio;
  const [duracion, setDuracion] = useState(enCampo(cardio.duracionMinutos));
  const [cuanta, setCuanta] = useState(enCampo(distancia?.valor));
  const [unidad, setUnidad] = useState<UnidadDeDistancia>(distancia?.unidad ?? 'km');
  const [tipo, setTipo] = useState<Tipo>(intensidad?.tipo ?? 'NINGUNA');
  const [esfuerzo, setEsfuerzo] = useState(intensidad?.tipo === 'ESFUERZO' ? enCampo(intensidad.valor) : '');
  const [texto, setTexto] = useState(intensidad?.tipo === 'TEXTO' ? intensidad.texto : '');
  const con = (cambio: Partial<CardioDeLaPrescripcion>, junta?: string) => poner((x) => conElCardio(x, { ...(cardioDe(x) ?? cardio), ...cambio }), junta);

  const { min, max } = LIMITES_DE_LA_DURACION;
  const dura = (t: string) => leido(t, (n) => n >= min && n <= max);
  const mide = (t: string, u = unidad) => leido(t, (n) => n > 0 && n <= LIMITES_DE_LA_DISTANCIA[u]);
  const cuesta = (t: string) => leido(t, (n) => n >= 0 && n <= 10);
  const ponerDistancia = (t: string, u: UnidadDeDistancia) => {
    const valor = mide(t, u);
    if (valor !== undefined) con({ distancia: valor === null ? null : { valor, unidad: u } }, 'distancia');
  };
  return (
    <div className="be-mesaent-cardio">
      <Campo
        etiqueta="Duración"
        unidad="min"
        maximo={5}
        valor={duracion}
        error={dura(duracion) === undefined ? `Va de ${numero(min)} a ${max} minutos. Mientras tanto queda lo de antes.` : null}
        alCambiar={(v) => {
          setDuracion(v);
          const duracionMinutos = dura(v);
          if (duracionMinutos !== undefined) con({ duracionMinutos }, 'duracion');
        }}
      />
      <Campo
        etiqueta="Distancia"
        opcional
        unidad={unidad}
        maximo={7}
        valor={cuanta}
        error={mide(cuanta) === undefined ? `Hasta ${numero(LIMITES_DE_LA_DISTANCIA[unidad])} ${unidad}. Mientras tanto queda lo de antes.` : null}
        alCambiar={(v) => {
          setCuanta(v);
          ponerDistancia(v, unidad);
        }}
      />
      <Segmento
        etiqueta="La distancia va en"
        valor={unidad}
        opciones={DISTANCIAS}
        alElegir={(u) => {
          setUnidad(u);
          ponerDistancia(cuanta, u);
        }}
      />
      <div>
        <p className="be-mesaent-rotulo" aria-hidden="true">
          Intensidad
        </p>
        <Segmento
          etiqueta="Intensidad"
          valor={tipo}
          opciones={TIPOS}
          alElegir={(t) => {
            setTipo(t);
            // Lo que ya estaba escrito para esa forma vuelve; una zona siempre tiene una.
            const valor = cuesta(esfuerzo);
            con({ intensidad: t === 'ZONA' ? { tipo: 'ZONA', zona: 2 } : t === 'ESFUERZO' && typeof valor === 'number' ? { tipo: 'ESFUERZO', valor } : t === 'TEXTO' && texto.trim() ? { tipo: 'TEXTO', texto } : null });
          }}
        />
      </div>
      {tipo === 'ZONA' ? (
        <Segmento etiqueta="Zona de frecuencia cardíaca" valor={String(intensidad?.tipo === 'ZONA' ? intensidad.zona : 2) as (typeof ZONAS)[number]['valor']} opciones={ZONAS} alElegir={(z) => con({ intensidad: { tipo: 'ZONA', zona: Number(z) as 1 | 2 | 3 | 4 | 5 } })} />
      ) : null}
      {tipo === 'ESFUERZO' ? (
        <Campo
          etiqueta="Esfuerzo, de 0 a 10"
          soloCifras
          maximo={4}
          valor={esfuerzo}
          error={cuesta(esfuerzo) === undefined ? COPY_CARDIO.problema.ESFUERZO_FUERA_DE_RANGO : null}
          alCambiar={(v) => {
            setEsfuerzo(v);
            const valor = cuesta(v);
            if (valor !== undefined) con({ intensidad: valor === null ? null : { tipo: 'ESFUERZO', valor } }, 'intensidad');
          }}
        />
      ) : null}
      {tipo === 'TEXTO' ? (
        <Campo
          etiqueta="Cómo tiene que sentirse"
          maximo={60}
          valor={texto}
          ayuda="Por ejemplo: a un ritmo en el que se pueda hablar."
          alCambiar={(v) => {
            setTexto(v);
            con({ intensidad: v.trim() ? { tipo: 'TEXTO', texto: v } : null }, 'intensidad');
          }}
        />
      ) : null}
    </div>
  );
}
