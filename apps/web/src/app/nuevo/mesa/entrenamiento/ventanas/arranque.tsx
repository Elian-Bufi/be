'use client';

/** Con qué arrancó este ejercicio en su primera sesión, para poner esos kilos en las series de trabajo. Si no lo hizo ahí, nada. */
import { useMemo } from 'react';
import { hoyEnBuenosAires } from '../../../../../lib/fecha-en-palabras';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useEvaluacionesDeEntrenamiento } from '../../../datos/para-entrenar';
import { arranquesGuardados, susKilos } from '../../../personas/ficha/entrenamiento/primera/guardado';
import type { PrescripcionE } from '../borrador';
import { useMesa, type DeQuien } from '../contexto';
import { llevanEsaCarga } from '../porcentaje';
import { conEsosKilos } from '../series';

export function SuArranque({ persona, p, poner }: { persona: DeQuien; p: PrescripcionE; poner: (f: (x: PrescripcionE) => PrescripcionE) => void }) {
  const { token, sesionPerdida, hoy, nombreDe } = useMesa();
  const { lectura } = useEvaluacionesDeEntrenamiento({ token, id: persona.id, sesionPerdida }, true);
  const guardados = useMemo(() => arranquesGuardados(lectura.tipo === 'lista' ? lectura.valor : []), [lectura]);
  const suyo = guardados.get(nombreDe(p.exerciseVersionId));
  const kilos = suyo ? susKilos(suyo) : null;
  if (!suyo || !kilos) return null;
  const carga = { value: kilos.value, unit: 'kg' as const };
  const dia = diaDelAnioEnCurso(hoyEnBuenosAires(new Date(suyo.ocurrio)), hoy);
  return (
    <section className="be-mesaent-aprox" aria-label="Con qué arrancó">
      <p>
        En su primera sesión, el {dia}, quedó en arrancar con <strong>{suyo.con} kg</strong>
        {kilos.deCadaUna ? ' en cada mancuerna' : ''}.
      </p>
      {llevanEsaCarga(p, carga) && (!kilos.deCadaUna || p.loadBasis === 'PER_IMPLEMENT') ? (
        <p className="be-nota">Las series ya van con esos kilos.</p>
      ) : (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner((x) => conEsosKilos(x, carga, kilos.deCadaUna))}>
          Poner esos kilos
        </button>
      )}
    </section>
  );
}
