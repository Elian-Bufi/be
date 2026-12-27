'use client';

/** Una sola fecha de una sesión, a otro día. Las demás siguen en el suyo. */
import { ventanasDeLasSesiones } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDia } from '../../../piezas/fecha';
import { agendaALaVista } from '../cambios';
import { useMesa } from '../contexto';
import { moverUnaFecha, sesionesParaLaAgenda } from '../dias';
import type { PropsDeUnaVentana } from './index';

export function VentanaDeFecha({ sesion, fecha, alCerrar }: PropsDeUnaVentana & { sesion: string; fecha: string }) {
  const id = useId();
  const { borrador, cambiar } = useMesa();
  const { estado } = borrador;
  const [hacia, setHacia] = useState(fecha);
  const [error, setError] = useState<string | null>(null);
  const sesiones = sesionesParaLaAgenda(estado.bloques);
  const nombre = sesiones.find((s) => s.sessionId === sesion)?.corto ?? 'Sesión';
  const ventanas = ventanasDeLasSesiones(estado.planificacion, estado.bloques);
  const suya = ventanas.get(sesion);
  const mover = (e: FormEvent) => {
    e.preventDefault();
    if (hacia === fecha) return setError('Elegí un día distinto.');
    const agenda = agendaALaVista(estado);
    if (!agenda) return alCerrar();
    const r = moverUnaFecha(agenda, sesion, fecha, hacia, new Set(sesiones.flatMap((s) => s.sessionId ?? [])), ventanas);
    if (r.tipo === 'no-se-puede') return setError(`No se puede: ${r.porque}`);
    cambiar((x) => ({ ...x, agenda: r.agenda }), { que: `«${nombre}» pasó del ${elDia(fecha)} al ${elDia(hacia)}.` });
    alCerrar();
  };
  return (
    <Ventana
      titulo={`Pasar «${nombre}» a otro día`}
      bajada={`Solo la del ${fechaCompleta(fecha)}. Las demás siguen igual.`}
      ancho="chica"
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton">
            Pasarla
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario be-mesaent-con-calendario" onSubmit={mover} noValidate>
        <CampoDeFecha
          id={`${id}-hacia`}
          etiqueta="Pasa al"
          value={hacia}
          min={suya?.desde}
          max={suya?.hasta}
          error={error}
          onChange={(f) => {
            setHacia(f);
            setError(null);
          }}
        />
      </form>
    </Ventana>
  );
}
