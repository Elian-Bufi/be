'use client';

/** Explicar un resultado: primero dónde queda, sobre el cuerpo, y después qué pasa por dentro. Las palabras son para decírselas a ella. */
import { historiaDesde } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { HECHOS, PERSONA } from './caso';
import { Fecha, Fuentes } from './comunes';
import { Cuerpo } from './cuerpo';
import { PorDentro } from './dibujos';
import { lasEscenas, type Escena, type IdDeEscena } from './escenas';
import { cuando } from './lectura';

export function Explicar() {
  const escenas = useMemo(() => {
    const h = historiaDesde(HECHOS);
    return h.ok ? lasEscenas(h.historia) : [];
  }, []);
  const [cual, setCual] = useState<IdDeEscena>('filtro');
  const [donde, setDonde] = useState<'cuerpo' | 'dentro'>('cuerpo');
  const escena = escenas.find((e) => e.id === cual);
  if (!escena?.veces.length) return <Falla texto="No pudimos armar la explicación." />;
  return <UnaEscena escena={escena} escenas={escenas} donde={donde} alMirar={setDonde} alElegir={setCual} />;
}

function UnaEscena({ escena: e, escenas, donde, alMirar, alElegir }: { escena: Escena; escenas: readonly Escena[]; donde: 'cuerpo' | 'dentro'; alMirar: (d: 'cuerpo' | 'dentro') => void; alElegir: (id: IdDeEscena) => void }) {
  const primera = e.veces[0];
  const [id, setId] = useState<string | null>(null);
  const esta = e.veces.find((v) => v.id === id) ?? e.veces.at(-1)!;
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__elige">
        <Segmento etiqueta="Qué se explica" valor={e.id} opciones={escenas.map((x) => ({ valor: x.id, texto: x.id === 'tendon' ? 'Tendón del hombro' : x.que }))} alElegir={alElegir} />
      </div>
      <div className="be-clinica__queda">
        {donde === 'cuerpo' ? (
          <Cuerpo mira={e.cuerpo}>
            <p className="be-clinica__donde">{e.cuerpo.dicho}</p>
          </Cuerpo>
        ) : (
          <PorDentro id={e.id} nombre={e.nombre} esta={esta} primera={primera} />
        )}
        <Segmento
          etiqueta="Dónde se mira"
          valor={donde}
          opciones={[
            { valor: 'cuerpo', texto: 'En el cuerpo' },
            { valor: 'dentro', texto: 'Por dentro' },
          ]}
          alElegir={alMirar}
        />
      </div>
      <div className="be-clinica__lee">
        <section aria-labelledby="clinica-escena">
          <h2 id="clinica-escena">{e.nombre}</h2>
          <p className="be-clinica__numero">
            <strong>{esta.escrito}</strong> {e.unidad}
            <Fecha fecha={esta.fecha} />
          </p>
          <Segmento etiqueta={`${e.que}, qué fecha`} valor={esta.id} opciones={e.veces.map((v) => ({ valor: v.id, texto: cuando(v.fecha), detalle: v.escrito }))} alElegir={setId} />
          <h3>Lo que le contás a {PERSONA.nombre}</h3>
          <ol className="be-clinica__pasos">
            {e.cuenta(esta, primera).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <p className="be-clinica__encasa">{e.enCasa}</p>
          <h3>Para que te lo cuente ella</h3>
          <p>{e.preguntale}</p>
          <h3>Mejor no decirle</h3>
          <p>
            «{e.noDecir}» {e.porQueNo}
          </p>
          <h3>Lo que el dibujo no muestra</h3>
          <p>{e.elDibujo}</p>
          <h3>De dónde sale</h3>
          <Fuentes fuentes={e.fuentes} />
        </section>
      </div>
    </div>
  );
}
