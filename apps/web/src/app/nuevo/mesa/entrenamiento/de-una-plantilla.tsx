'use client';

/**
 * La mesa con una plantilla: la misma que la de un plan, sin lo que depende de una persona (sus días, su objetivo, su 1RM). Lo que se
 * arma se guarda solo como preparación; la plantilla cambia recién con «Revisar y guardar».
 */
import { COPY_PREPARACION_DE_PLANTILLA as P } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useAntesDeSalir } from '../../../../components/salida-segura';
import { hoyEnBuenosAires } from '../../../../lib/fecha-en-palabras';
import { EsperandoSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import type { SesionPerdida } from '../../datos/usar-estante';
import { hrefDeUnaPropia, RUTA_DE_PLANTILLAS } from '../../plantillas/rutas';
import { hrefDeLaMesaDePlantilla } from '../rutas';
import { depositoDeLaPreparacion, type Guardado } from './deposito';
import { LaMesa, type CabezaDeLaHoja } from './la-mesa';
import type { Estado } from './borrador';

export function DeUnaPlantilla({ id }: { id: string }) {
  const { token, sesionPerdida } = useSesionRequerida(hrefDeLaMesaDePlantilla('entrenamiento', id));
  if (!token) {
    return (
      <div className="be-mesaent">
        <EsperandoSesion />
      </div>
    );
  }
  return <LaPlantilla id={id} token={token} sesionPerdida={sesionPerdida} />;
}

/** El nombre es el que se está escribiendo; se vuelve a la plantilla que se cambia o, si es nueva, a la lista. */
function cabezaDe({ preparacion: p }: Guardado, { plantilla }: Estado): CabezaDeLaHoja | null {
  if (!p) return null;
  const nombre = plantilla?.nombre.trim();
  return {
    titulo: nombre ? `Plantilla «${nombre}»` : 'Plantilla sin título',
    bajada: p.templateId === null || p.baseVersionNumber === null ? 'Plantilla nueva, en preparación.' : `${P.cambiosSobre(p.baseVersionNumber)}. Sigue en uso como estaba hasta que guardes la nueva.`,
    salida: p.templateId === null ? RUTA_DE_PLANTILLAS : hrefDeUnaPropia(p.templateId),
  };
}

function LaPlantilla({ id, token, sesionPerdida }: { id: string; token: string; sesionPerdida: SesionPerdida }) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const [hoy] = useState(hoyEnBuenosAires);
  const deposito = useMemo(() => depositoDeLaPreparacion(token, id), [token, id]);
  return (
    <LaMesa
      {...{ token, sesionPerdida, hoy, deposito, cabezaDe }}
      titulo={P.queEs}
      bajada={null}
      salida={RUTA_DE_PLANTILLAS}
      persona={null}
      alCambiarDeBorrador={() => antesDeSalir(() => router.push(RUTA_DE_PLANTILLAS))}
    />
  );
}
