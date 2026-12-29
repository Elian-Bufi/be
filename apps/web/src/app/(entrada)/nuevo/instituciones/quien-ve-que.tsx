'use client';

/** La misma persona, mirada por cada uno: quien administra no ve la salud. */
import { useState } from 'react';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { pesos } from './cuentas';
import { caraDe, PRECIO } from './muestra';

const OJOS = [
  { valor: 'cargo', texto: 'A cargo', dice: 'lo que ve quien está a cargo del gimnasio' },
  { valor: 'recepcion', texto: 'Recepción', dice: 'lo que ve quien atiende en la recepción' },
  { valor: 'profesionales', texto: 'Profesionales', dice: 'lo que ve cada profesional, en su área' },
  { valor: 'persona', texto: 'Carolina', dice: 've lo suyo, menos las notas privadas, y decide quién más' },
] as const;
type Ojos = (typeof OJOS)[number]['valor'];

interface Dato {
  readonly nombre: string;
  readonly valor: string;
  /** Quién lo ve. Un texto: además, quién de ellos. */
  readonly ve: Partial<Record<Ojos, true | string>>;
}
const DATOS: readonly Dato[] = [
  { nombre: 'Con quién va', valor: 'Tomás y Paula', ve: { cargo: true, recepcion: true, profesionales: true, persona: true } },
  { nombre: 'Su cuota', valor: `${pesos(PRECIO.NE)}, al día`, ve: { cargo: true, recepcion: true, persona: true } },
  { nombre: 'El reparto del mes', valor: 'la parte de cada profesional', ve: { cargo: true, profesionales: 'solo la suya' } },
  { nombre: 'Su plan de comidas', valor: '1.950 kcal por día', ve: { profesionales: 'Paula', persona: true } },
  { nombre: 'Sus sesiones', valor: 'Sentadilla, 50 kg', ve: { profesionales: 'Tomás', persona: true } },
  { nombre: 'Sus medidas', valor: 'Cintura, 74,7 cm', ve: { profesionales: 'Paula', persona: true } },
  { nombre: 'Sus fotos de chequeo', valor: 'con un permiso aparte', ve: { profesionales: 'Paula', persona: true } },
  { nombre: 'Las notas del profesional', valor: 'privadas', ve: { profesionales: 'cada uno, las suyas' } },
];

export function QuienVeQue() {
  const [ojos, setOjos] = useState<Ojos>('cargo');
  const ven = DATOS.filter((d) => d.ve[ojos]).length;
  return (
    <section className="be-inst__banda" aria-labelledby="ve-titulo">
      <div className="be-inst__dos">
        <div className="be-inst__texto">
          <h2 id="ve-titulo">Administrar no es <em>ver la salud</em></h2>
          <p className="be-inst__bajada">La misma persona, mirada por cada uno. Lo que alguien no puede ver no le va a llegar, ni siquiera tapado.</p>
          <Segmento className="be-inst-opciones" etiqueta="Con los ojos de" valor={ojos} opciones={OJOS} alElegir={setOjos} />
        </div>
        <div className="be-inst-vista">
          <header aria-live="polite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={caraDe('carolina')} width={224} height={224} alt="" loading="lazy" decoding="async" />
            <p>
              <b>Carolina R.</b>
              {OJOS.find((o) => o.valor === ojos)?.dice}
            </p>
            <small>ve {ven} de {DATOS.length}</small>
          </header>
          <dl>
            {DATOS.map((d) => {
              const ve = d.ve[ojos];
              return (
                <div key={d.nombre} data-no={ve ? undefined : ''}>
                  <dt>{d.nombre}</dt>
                  <dd>
                    {ve ? d.valor : 'no le llega'}
                    {typeof ve === 'string' ? <small>{ve}</small> : null}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>
    </section>
  );
}
