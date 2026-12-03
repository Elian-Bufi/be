'use client';

/**
 * DL-222 (pedido de Dirección del 2026-12-03) · «Cuentas por área», en el inicio de la consola, encima de la lista de
 * profesionales: cuántas personas y cuántos profesionales hay en Nutrición, Entrenamiento y Antropometría (API-ADM-20).
 * - **La definición, en una línea, a la vista:** persona, con un vínculo activo en el área (ni en pausa ni terminado);
 *   profesional, con la habilitación vigente en el área. Una persona con dos áreas cuenta en las dos; abajo, sin repetir.
 * - **Solo cuentas** (D-5): nunca quiénes ni datos de salud. Se lee una vez al entrar, con la hora de la lectura.
 * - Si no se puede leer, se dice y se puede reintentar; la lista de profesionales sigue igual.
 */
import { ALCANCES, COPY_ADMINISTRACION, ETIQUETA_DE_ALCANCE, numero, type CuentasPorAreaResponse } from '@be/domain';
import { useEffect, useId, useState } from 'react';
import { BloqueDeEstado, Cargando } from '../../components/estados';
import { apiAdministrativa } from '../../lib/api-administrativa';
import { ICONO_DE_FALLA, motivoDeFalla, razonDeFalla, type MotivoDeFalla } from '../../lib/fallas';
import { horaDelDia } from '../../lib/formato';
import { useAdministracion } from '../../lib/sesion-administrativa';

const C = COPY_ADMINISTRACION.cuentasPorArea;

type Estado = { readonly tipo: 'cargando' } | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla } | { readonly tipo: 'listo'; readonly datos: CuentasPorAreaResponse['data'] };

export function CuentasPorArea() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    void apiAdministrativa.cuentasPorArea(token).then((r) => {
      if (!vigente) return;
      if (revisar(r)) return;
      if (!r.ok) return setEstado({ tipo: 'error', motivo: motivoDeFalla(r) });
      setEstado({ tipo: 'listo', datos: r.datos.data });
    });
    return () => {
      vigente = false;
    };
  }, [token, revisar, vuelta]);

  return (
    <section className="cuentas-por-area" aria-labelledby={`${id}-titulo`} aria-busy={estado.tipo === 'cargando'}>
      <h2 id={`${id}-titulo`}>{C.titulo}</h2>
      <p className="nota">{C.definicion}</p>
      {estado.tipo === 'cargando' ? <Cargando /> : null}
      {estado.tipo === 'error' ? (
        <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[estado.motivo]} titulo={`No pudimos cargar ${C.noLeida}`} onReintentar={() => setVuelta((n) => n + 1)} deQue={C.noLeida} rol="alert">
          {razonDeFalla(estado.motivo)}
        </BloqueDeEstado>
      ) : null}
      {estado.tipo === 'listo' ? (
        <>
          <table className="tabla cuentas-por-area__tabla">
            <caption className="visualmente-oculto">{C.titulo}</caption>
            <thead>
              <tr>
                <th scope="col">{C.area}</th>
                <th scope="col">{C.personas}</th>
                <th scope="col">{C.profesionales}</th>
              </tr>
            </thead>
            <tbody>
              {ALCANCES.map((alcance) => {
                const fila = estado.datos.scopes.find((s) => s.scope === alcance);
                return (
                  <tr key={alcance}>
                    <th scope="row">{ETIQUETA_DE_ALCANCE[alcance]}</th>
                    {/* La API cuenta todas las áreas: una que falta en la respuesta no es un cero, es «—». */}
                    <td data-etiqueta={C.personas}>{fila ? numero(fila.people, 0) : '—'}</td>
                    <td data-etiqueta={C.profesionales}>{fila ? numero(fila.professionals, 0) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="nota">
            {C.sinRepetir(estado.datos.distinct.people, estado.datos.distinct.professionals)} {C.alMomento(horaDelDia(new Date(estado.datos.asOf)))}
          </p>
        </>
      ) : null}
    </section>
  );
}
