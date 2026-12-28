'use client';

/**
 * Empezar desde otro punto, con un borrador abierto.
 * - **El plan de hoy, en blanco o una estructura** se ponen en esta misma pantalla, y se pueden deshacer.
 * - **Una plantilla** la arma BE, con las cargas que salen del 1RM de la persona: hay que descartar este borrador y empezar otro. Eso no
 *   se deshace, así que primero lo dice. Si lo segundo falla, queda dicho y se vuelve a elegir.
 */
import { COPY_DESCARTAR_LA_VERSION as D } from '@be/domain';
import { useState } from 'react';
import { api } from '../../../../../lib/api';
import { mensajeDeFallo } from '../../../../../lib/intento';
import { COPY_DESHACER } from '../../../../pro/advisees/training/deshacer-del-editor';
import { useSigueAca } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { citadosDe, estadoDe } from '../borrador';
import { enBlanco, nombreDeFase } from '../cambios';
import { useMesa } from '../contexto';
import { useCrear, type Punto } from '../crear';
import { ponerLaEstructura } from '../puntos';
import { PuntosDePartida } from '../puntos-de-partida';
import { useDescartar } from '../usar-descartar';
import type { PropsDeUnaVentana } from './index';

type UnaPlantilla = Extract<Punto, { tipo: 'tuya' | 'be' }>;
const nuevoId = () => crypto.randomUUID();

export function VentanaDesdeOtroPunto({ alCambiarDeBorrador, alCerrar }: PropsDeUnaVentana & { alCambiarDeBorrador: (planId: string | null, aviso: string | null) => void }) {
  const { token, sesionPerdida, hoy, persona, borrador, lugar, fase, cambiar } = useMesa();
  const sigueAca = useSigueAca();
  const { descartando, descartar } = useDescartar();
  const { creando, crear } = useCrear(token, persona?.id ?? '', sesionPerdida);
  const [plantilla, setPlantilla] = useState<UnaPlantilla | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cambiando = descartando || creando;

  const elPlanDeHoy = async (planId: string, numero: number) => {
    setLeyendo(true);
    const r = await api.planConObjetivos(token, planId);
    if (!sigueAca() || sesionPerdida(r)) return;
    setLeyendo(false);
    if (!r.ok) return setError(mensajeDeFallo(r));
    borrador.citar(citadosDe(r.datos.data));
    cambiar((e) => ({ estado: { ...estadoDe(r.datos.data), proximaRevision: e.proximaRevision }, lugar: { fase: 0, micro: null, sesion: 0 } }), { que: `Copiaste la versión ${numero}.` });
    alCerrar();
  };
  const elegir = (p: Punto) => {
    setError(null);
    switch (p.tipo) {
      case 'hoy':
        return persona?.vigente ? void elPlanDeHoy(persona.vigente.planId, persona.vigente.numero) : undefined;
      case 'blanco':
        cambiar((e) => enBlanco(e, nuevoId), { que: 'Empezaste en blanco.' });
        return alCerrar();
      case 'estructura':
        cambiar(ponerLaEstructura(p.preset, lugar, hoy), { que: COPY_DESHACER.aplicasteElPreset(p.preset.nombre) });
        return alCerrar();
      default:
        return setPlantilla(p);
    }
  };
  const cambiarlo = async (p: UnaPlantilla) => {
    if (!persona?.objetivo) return;
    setError(null);
    const d = await descartar();
    if (!d) return;
    if ('noSePudo' in d) return setError(d.noSePudo);
    const r = await crear(p, persona.objetivo.versionId, null);
    if (!r || r.tipo === 'sesion-perdida') return;
    if (r.tipo === 'nacio') return alCambiarDeBorrador(r.planId, r.aviso);
    // El borrador de antes ya no está: se sigue desde «Desde dónde empezar», con lo que pasó.
    alCambiarDeBorrador(null, `El borrador anterior se descartó, y con la plantilla no se pudo: ${r.texto}`);
  };

  if (plantilla) {
    const nombre = plantilla.plantilla.name;
    return (
      <Ventana
        key="confirmar"
        titulo={`¿Cambiar el borrador por «${nombre}»?`}
        ancho="chica"
        enviando={cambiando}
        alCerrar={alCerrar}
        pie={
          <>
            <button type="button" className="be-boton be-boton--secundario" disabled={cambiando} onClick={() => setPlantilla(null)}>
              Volver
            </button>
            <button type="button" className="be-boton" {...siNoEspera(cambiando || borrador.guardando, () => void cambiarlo(plantilla))}>
              {cambiando ? 'Cambiándolo…' : 'Cambiarlo'}
            </button>
          </>
        }
      >
        <div className="be-formulario">
          <p>Lo que armaste en este borrador se borra, y empieza otro con la plantilla. {persona?.vigente ? `Lo que ve hoy, la versión ${persona.vigente.numero}, no cambia.` : 'No lo ve hasta que lo actives.'}</p>
          <p>
            <strong>{D.noSeDeshace}</strong> {D.paraConservar}
          </p>
          {error ? <Falla texto={error} /> : null}
        </div>
      </Ventana>
    );
  }
  return (
    <Ventana titulo="Empezar desde otro punto" bajada={persona ? 'Lo que ve hoy no cambia: es solo este borrador.' : 'Cambia solo lo que estás armando.'} ancho="grande" enviando={leyendo} alCerrar={alCerrar} pie={<Cancelar />}>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <PuntosDePartida
        {...{ token, sesionPerdida }}
        planDeHoy={persona?.vigente ?? null}
        conPlantillas={persona?.objetivo != null}
        conDias={persona !== null}
        deshabilitados={leyendo}
        notaDeLasEstructuras={`${persona ? 'Los nombres y los días' : 'Los nombres de las sesiones'}. Se suma a ${fase ? `«${nombreDeFase(fase, lugar.fase)}»` : 'una fase nueva'} y no toca las sesiones que ya tienen ejercicios.`}
        alElegir={elegir}
      />
    </Ventana>
  );
}
