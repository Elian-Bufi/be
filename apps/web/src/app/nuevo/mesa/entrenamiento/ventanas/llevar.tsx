'use client';

/** Un ejercicio, a otra sesión: una copia al final o, si se elige, sacándolo de esta. */
import { COPY_PROGRESIONES } from '@be/domain';
import { useState } from 'react';
import { sesionesDelPlan } from '../../../../pro/advisees/training/copiar-a';
import { Casilla } from '../../../piezas/campo';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { cabeOtroEjercicio, copiarEjercicioA, dejaSuProgresion, llevarEjercicioA, nombreDeFase, sesionEn } from '../cambios';
import { useMesa } from '../contexto';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();

export function VentanaDeLlevar({ ejercicio: n, alCerrar }: PropsDeUnaVentana & { ejercicio: number }) {
  const { borrador, lugar, sesion, nombreDe, cambiar } = useMesa();
  const { bloques } = borrador.estado;
  const [sacarlo, setSacarlo] = useState(false);
  const nombre = nombreDe(sesion?.prescriptions[n]?.exerciseVersionId ?? '');
  const destinos = sesionesDelPlan(bloques).filter((s) => !(s.i === lugar.fase && s.j === lugar.micro && s.k === lugar.sesion));
  return (
    <Ventana titulo={`Llevar «${nombre}» a otra sesión`} bajada="Va al final, con sus series, sus cargas y su descanso." alCerrar={alCerrar} pie={<Cancelar />}>
      <div className="be-formulario">
        <Casilla marcada={sacarlo} alCambiar={setSacarlo} detalle="Sin marcar, queda en las dos.">
          Sacarlo de esta
        </Casilla>
        <ul className="be-mesaent-destinos">
          {destinos.map((d) => {
            const suya = sesionEn(bloques, { fase: d.i, micro: d.j, sesion: d.k })!;
            const llena = !cabeOtroEjercicio(suya);
            return (
              <li key={`${d.i}|${d.j}|${d.k}`}>
                <button
                  type="button"
                  className="be-opcion"
                  disabled={llena}
                  onClick={() => {
                    const [vieja, nueva] = [nombreDeFase(bloques[lugar.fase]!, lugar.fase), nombreDeFase(bloques[d.i]!, d.i)];
                    const deLaProgresion = !dejaSuProgresion(borrador.estado, lugar, n, d) ? '' : sacarlo ? ` ${COPY_PROGRESIONES.propiaQuitadaAlMover(nombre, vieja, nueva)}` : ` Su progresión propia no se copió: es de «${vieja}».`;
                    cambiar((e) => (sacarlo ? llevarEjercicioA(e, lugar, n, d) : copiarEjercicioA(e, lugar, n, d, nuevoId)) ?? e, { que: `${sacarlo ? 'Pasaste' : 'Copiaste'} «${nombre}» a «${d.nombre}».${deLaProgresion}` });
                    alCerrar();
                  }}
                >
                  <span>
                    <strong>{d.nombre}</strong>
                    <small>{llena ? 'Ya tiene 40 ejercicios, el máximo.' : suya.prescriptions.length === 0 ? 'Vacía' : suya.prescriptions.length === 1 ? '1 ejercicio' : `${suya.prescriptions.length} ejercicios`}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Ventana>
  );
}
