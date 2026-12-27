'use client';

/**
 * Lo que se vio entre dos fotos de chequeo: las dos, chicas, con su día. En grande se miran con el comparador de Antropometría, y ahí
 * mismo se cambian la pose, los días y cómo salen en el informe.
 * - **Con su permiso.** Una que se retiró se dice en su lugar, nunca otra, y hasta elegir otras no se puede registrar.
 */
import { NOMBRE_DE_LA_POSE } from '@be/domain';
import { useState } from 'react';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Ventana } from '../../../../piezas/ventana';
import { useLasFotos } from '../../../../datos/fotos-de-chequeo';
import '../../antropometria/antropometria.css';
import { DosFotos, useManejo } from '../../antropometria/comparar-fotos';
import { alCambiarUna, lasPoses, loQueSeCompara } from '../../antropometria/lectura-de-las-fotos';
import { LaFiguraSabida, UnaFoto } from '../../antropometria/una-foto';
import { useFigura } from '../../antropometria/usar-lo-leido';
import { elDiaCorto } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { conManera, conOtrasFotos, lasFotosDe, losLados, posesDeADos } from './dos-tomas-y-dos-fotos';
import { lugarDelVisto, type Visto } from './reglas';
import type { TomasYFotos } from './usar-tomas-y-fotos';

export function EnDosFotos({ id, visto: v, leido, hay, quieto, alCambiar }: { id: string; visto: Visto; leido: LoLeido; hay: TomasYFotos; quieto: boolean; alCambiar: (cambio: (v: Visto) => Visto) => void }) {
  const { quien, hoy } = leido;
  const e = lasFotosDe(v);
  const chequeos = hay.chequeos ?? [];
  const lados = e ? losLados(e, chequeos) : [];
  const { foto, reintentar } = useLasFotos(quien.token, quien.id, lados.flatMap((l) => l.foto ?? []), quien.sesionPerdida);
  const [entera, setEntera] = useState(false);
  const manejo = useManejo();
  const { sabida } = useFigura(hay.evolucion);
  if (!e || !hay.chequeos) return <span className="be-espera be-revisar__espera-chica" aria-hidden="true" />;
  const pose = NOMBRE_DE_LA_POSE[e.pose];
  const estan = lados.every((l) => l.foto !== null);
  const poses = posesDeADos(chequeos, lasPoses(chequeos));
  const como = e.mode === 'CURTAIN' ? 'cortina' : 'lado';
  const comparo = loQueSeCompara(chequeos, { como, pose: e.pose, antes: e.checkAId, despues: e.checkBId });
  return (
    <LaFiguraSabida.Provider value={sabida}>
      <div className="be-revisar-fotos">
        {lados.map((l, i) => (
          <figure key={i}>
            <div>
              <UnaFoto foto={l.foto ? foto(l.foto) : { estado: 'retirada' }} pose={e.pose} que={l.dia ? `${pose}, ${elDiaCorto(l.dia, hoy)}` : pose} reintentar={reintentar} />
            </div>
            <figcaption>{l.dia ? elDiaCorto(l.dia, hoy) : 'Sin fecha'}</figcaption>
          </figure>
        ))}
      </div>
      {poses.length > 0 ? (
        <button
          type="button"
          id={lugarDelVisto(id, 'evidencia')}
          className="be-boton be-boton--secundario be-boton--compacto"
          aria-haspopup="dialog"
          {...siNoEspera(quieto, () => {
            // Con una retirada, se empieza por las que hay: es quien toca el que las cambia.
            if (!estan) alCambiar((x) => conOtrasFotos(x, chequeos, poses.includes(e.pose) ? {} : { pose: poses[0] }));
            setEntera(true);
          })}
        >
          {estan ? 'Verlas en grande o cambiarlas' : 'Elegir otras fotos'}
        </button>
      ) : null}
      {entera ? (
        <div className="be-antropo-entera">
          <Ventana titulo="Las dos fotos" ancho="grande" alCerrar={() => setEntera(false)}>
            <div className="be-antropo-fotos" data-como={como}>
              <div className="be-antropo__barra">
                <Segmento
                  etiqueta="Cómo salen en el informe"
                  valor={e.mode}
                  opciones={[
                    { valor: 'SIDE_BY_SIDE' as const, texto: 'Lado a lado' },
                    { valor: 'CURTAIN' as const, texto: 'Cortina' },
                  ]}
                  alElegir={(mode) => alCambiar((x) => conManera(x, mode))}
                />
                {poses.length > 1 ? <Segmento etiqueta="Qué pose" valor={e.pose} opciones={poses.map((p) => ({ valor: p, texto: NOMBRE_DE_LA_POSE[p] }))} alElegir={(p) => alCambiar((x) => conOtrasFotos(x, chequeos, { pose: p }))} /> : null}
              </div>
              <DosFotos entera como={como} comparo={comparo} foto={foto} reintentar={reintentar} manejo={manejo} alCambiar={(cual, c) => alCambiar((x) => conOtrasFotos(x, chequeos, alCambiarUna(comparo, cual, c)))} />
            </div>
          </Ventana>
        </div>
      ) : null}
    </LaFiguraSabida.Provider>
  );
}
