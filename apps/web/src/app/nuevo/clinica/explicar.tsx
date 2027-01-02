'use client';

/** Explicar un resultado: primero dónde queda, sobre el cuerpo, y después qué pasa por dentro. Las palabras son para decírselas a ella. */
import { historiaDesde } from '@be/domain/dist/clinica';
import { useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { HECHOS, PERSONA } from './caso';
import { Fecha, Fuentes } from './comunes';
import { Contar } from './contar';
import { Cuerpo } from './cuerpo';
import { PorDentro } from './dibujos';
import { elConjunto, lasEscenas, type Escena, type EscenaDelCuerpo, type IdDeEscena, type Paso, type Vez } from './escenas';
import { cuando } from './lectura';
import { usePermisosDeNora } from './permisos-de-nora';

type Cual = IdDeEscena | 'conjunto';

export function Explicar() {
  const permisos = usePermisosDeNora();
  const todo = useMemo(() => {
    const h = historiaDesde(HECHOS, PERSONA.nacimiento);
    return h.ok ? { escenas: lasEscenas(h.historia), conjunto: elConjunto(h.historia, permisos) } : null;
  }, [permisos]);
  const [cual, setCual] = useState<Cual>('filtro');
  const [donde, setDonde] = useState<'cuerpo' | 'dentro'>('cuerpo');
  const escena = todo?.escenas.find((e) => e.id === cual);
  if (!todo || (cual !== 'conjunto' && !escena?.veces.length)) return <Falla texto="No pudimos armar la explicación." />;
  const opciones = [...todo.escenas.map((x) => ({ valor: x.id as Cual, texto: x.id === 'tendon' ? 'Tendón' : x.que, dicho: x.id === 'tendon' ? x.nombre : undefined })), { valor: 'conjunto' as const, texto: 'Riñón y presión', dicho: todo.conjunto.nombre }];
  const elegir = <Segmento etiqueta="Qué se explica" valor={cual} opciones={opciones} alElegir={setCual} />;
  return escena ? <UnaEscena escena={escena} donde={donde} alMirar={setDonde} elegir={elegir} /> : <ElConjunto escena={todo.conjunto} elegir={elegir} />;
}

/** Debajo de lo que se mira, a la vista al entrar: cómo se lo mira, y contárselo a pantalla completa. */
function Manejo({ escena, pasos, veces, children }: { escena: Escena | EscenaDelCuerpo; pasos: () => readonly Paso[]; veces: readonly Vez[]; children: ReactNode }) {
  const [contando, setContando] = useState(false);
  return (
    <div className="be-clinica__mirar">
      {children}
      <button type="button" className="be-boton be-clinica__contar" onClick={() => setContando(true)}>
        <Icono nombre="ver" /> Contárselo
      </button>
      {contando ? <Contar escena={escena} pasos={pasos()} veces={veces} alCerrar={() => setContando(false)} /> : null}
    </div>
  );
}

function UnaEscena({ escena: e, donde, alMirar, elegir }: { escena: Escena; donde: 'cuerpo' | 'dentro'; alMirar: (d: 'cuerpo' | 'dentro') => void; elegir: ReactNode }) {
  const primera = e.veces[0];
  const [id, setId] = useState<string | null>(null);
  const esta = e.veces.find((v) => v.id === id) ?? e.veces.at(-1)!;
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__elige">{elegir}</div>
      <div className="be-clinica__queda">
        {donde === 'cuerpo' ? (
          <Cuerpo mira={e.cuerpo}>
            <p className="be-clinica__donde">{e.cuerpo.dicho}</p>
          </Cuerpo>
        ) : (
          <PorDentro escena={e} esta={esta} primera={primera} />
        )}
        <Manejo escena={e} pasos={() => e.pasos(esta, primera)} veces={[esta, primera]}>
          <Segmento
            etiqueta="Dónde se mira"
            valor={donde}
            opciones={[
              { valor: 'cuerpo', texto: 'En el cuerpo' },
              { valor: 'dentro', texto: 'Por dentro' },
            ]}
            alElegir={alMirar}
          />
        </Manejo>
      </div>
      <LoQueSeDice escena={e} cuenta={e.cuenta(esta, primera)}>
        <p className="be-clinica__numero">
          <strong>{esta.escrito}</strong> {e.unidad}
          <Fecha fecha={esta.fecha} />
        </p>
        <Segmento etiqueta={`${e.que}, qué fecha`} valor={esta.id} opciones={e.veces.map((v) => ({ valor: v.id, texto: cuando(v.fecha), detalle: v.escrito }))} alElegir={setId} />
      </LoQueSeDice>
    </div>
  );
}

export function ElConjunto({ escena: e, elegir }: { escena: EscenaDelCuerpo; elegir: ReactNode }) {
  const [id, setId] = useState(e.partes[0].id);
  const parte = e.partes.find((p) => p.id === id) ?? e.partes[0];
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__elige">{elegir}</div>
      <div className="be-clinica__queda">
        <Cuerpo mira={parte.cuerpo}>
          <p className="be-clinica__donde">{parte.cuerpo.dicho}</p>
        </Cuerpo>
        <Manejo escena={e} pasos={() => e.pasos} veces={[]}>
          <Segmento etiqueta="Qué se enciende" valor={parte.id} opciones={e.partes.map((p) => ({ valor: p.id, texto: p.texto }))} alElegir={setId} />
        </Manejo>
      </div>
      <LoQueSeDice escena={e} cuenta={e.cuenta} />
    </div>
  );
}

function LoQueSeDice({ escena: e, cuenta, children }: { escena: Escena | EscenaDelCuerpo; cuenta: readonly string[]; children?: ReactNode }) {
  return (
    <div className="be-clinica__lee">
      <section aria-labelledby="clinica-escena">
        <h2 id="clinica-escena">{e.nombre}</h2>
        {children}
        <h3>Lo que le contás a {PERSONA.nombre}</h3>
        <ol className="be-clinica__pasos">
          {cuenta.map((p) => (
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
  );
}
