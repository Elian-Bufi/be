'use client';

/**
 * Registrar una serie que se vio hacer (API-FZA-01): lo escrito, lo que daría y el envío. Las cuentas y los textos son los de siempre
 * (`fuerza/fuerza.ts`, `fuerza/serie-observada.tsx`). Una serie observada no se borra: un corte no puede dejar dos (`datos/altas.ts`).
 */
import type { NotacionDelEsfuerzo } from '@be/domain';
import { useState } from 'react';
import { api, type Resultado } from '../../../../../lib/api';
import { esLaFechaFutura, serieObservadaEnVivo } from '../../../../pro/advisees/fuerza/fuerza';
import { COPY_SERIE_OBSERVADA, type FormularioDeSerieObservada } from '../../../../pro/advisees/fuerza/serie-observada';
import { altasDeCadaPersona, useAlta } from '../../../datos/altas';
import { useLoQueNoSePudo } from '../../../datos/guardar';

type Cuerpo = Parameters<typeof api.registrarSerieObservada>[2];
const observadas = altasDeCadaPersona<Cuerpo>();

export interface DondeSeObserva {
  readonly token: string;
  readonly id: string;
  readonly exerciseId: string;
  readonly hoy: string;
  readonly zona: string;
  readonly unidad: 'kg' | 'lb';
  readonly notacion: NotacionDelEsfuerzo;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** `sigue`: quedó la de antes de un corte, y lo que está escrito es otra. */
  readonly alGuardar: (sigue: boolean) => void;
}

export function useObservarUnaSerie({ token, id, exerciseId, hoy, zona, unidad, notacion, sesionPerdida, alGuardar }: DondeSeObserva) {
  const [f, setF] = useState<FormularioDeSerieObservada>({ fecha: hoy, carga: '', unidad, repeticiones: '', rir: null, nota: '' });
  const [enviando, setEnviando] = useState(false);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  const [quedo, setQuedo] = useState<string | null>(null);
  const registrar = useAlta(observadas, `${id}|${exerciseId}`);
  const enVivo = serieObservadaEnVivo({ exerciseId, fecha: f.fecha, carga: f.carga, unidad: f.unidad, repeticiones: f.repeticiones, rir: f.rir }, notacion);
  const apagado = f.fecha > hoy ? COPY_SERIE_OBSERVADA.fechaFutura : enVivo.tipo === 'estima' ? null : enVivo.texto;
  const cambiar = (c: Partial<FormularioDeSerieObservada>) => {
    setF((x) => ({ ...x, ...c }));
    ocultar();
  };
  const guardar = async () => {
    if (enviando || apagado || enVivo.tipo !== 'estima') return;
    const cuerpo: Cuerpo = { exerciseId, localDate: f.fecha, timeZone: zona, load: { value: enVivo.carga, unit: f.unidad }, completedRepetitions: enVivo.repeticiones, rir: enVivo.rir, note: f.nota.trim() || null };
    setEnviando(true);
    ocultar();
    setQuedo(null);
    const { r, conLoDeAntes, enDuda: sinSaber, noSePudo } = await registrar(JSON.stringify(cuerpo), cuerpo, (lo, clave) => api.registrarSerieObservada(token, id, lo, clave));
    if (sesionPerdida(r)) return;
    setEnviando(false);
    if (!r.ok) return anotar({ noSePudo: esLaFechaFutura(r) ? COPY_SERIE_OBSERVADA.fechaFutura : noSePudo, enDuda: sinSaber });
    aclarar();
    if (conLoDeAntes) setQuedo('Quedó guardada la que habías mandado antes del corte. Lo que cambiaste después sigue acá: si lo guardás, es otra serie. Para corregir la que quedó, cerrá y tocá «Corregir o anular».');
    alGuardar(conLoDeAntes);
  };
  return { f, cambiar, enVivo, apagado, enviando, falla, enDuda, quedo, guardar, conCambios: f.carga !== '' || f.repeticiones !== '' || f.rir !== null || f.nota !== '' };
}
