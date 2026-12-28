'use client';

/**
 * Qué días va cada sesión de la fase. Con días, la app le dice qué toca hoy; sin días, elige la persona. Debajo, los que contestó que
 * puede (si se lo preguntaron) y cuándo caen las primeras, para ver el resultado antes de aplicarlo.
 */
import { DIAS_DE_LA_SEMANA, fechasDeLasFases, fechasPrevistas, sumarDias, ventanasDeLasSesiones, type DiaDeLaSemana } from '@be/domain';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { DIAS_LARGOS, fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { useDiasQuePuede } from '../../../datos/para-la-mesa';
import { Casilla } from '../../../piezas/campo';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { agendaALaVista, conLosDias, nombreDeFase, nombreDeSesion, type DiasDeCadaSesion } from '../cambios';
import { useMesa } from '../contexto';
import { diaCorto, diasConDos, diasDe, diasEnPalabras, unDiaPorSesion } from '../dias';
import type { PropsDeUnaVentana } from './index';

const CUANTAS_PRIMERAS = 4;
const largo = (d: DiaDeLaSemana): string => DIAS_LARGOS[DIAS_DE_LA_SEMANA.indexOf(d)]!;

export function VentanaDeLosDias({ alCerrar }: PropsDeUnaVentana) {
  const { token, sesionPerdida, hoy, persona, borrador, lugar, fase, sesiones, cambiar } = useMesa();
  const { estado } = borrador;
  const { bloques } = estado;
  const puede = useDiasQuePuede(token, persona?.id ?? null, sesionPerdida);
  const deAntes = useMemo(() => {
    const agenda = agendaALaVista(estado);
    return sesiones.map((s) => diasDe(agenda, s.sessionId));
  }, [estado, sesiones]);
  const [filas, setFilas] = useState(deAntes);
  const hayOtras = lugar.micro === null && bloques.length > 1;
  const [enTodas, setEnTodas] = useState(false);
  const cambio = enTodas || filas.some((f, n) => diasEnPalabras(f) !== diasEnPalabras(deAntes[n] ?? []));

  const alternar = (n: number, d: DiaDeLaSemana) => setFilas((x) => x.map((f, k) => (k !== n ? f : f.includes(d) ? f.filter((y) => y !== d) : [...f, d])));
  /** Lo elegido, sesión por sesión. En las otras fases va por el lugar que ocupa: la primera, como la primera. */
  const elegidos: DiasDeCadaSesion = useMemo(() => {
    const de = (lista: readonly { readonly sessionId?: string | null }[]) => lista.flatMap((s, n) => (s.sessionId && filas[n] ? [{ sessionId: s.sessionId, dias: filas[n] }] : []));
    return enTodas ? bloques.flatMap((b) => de(b.sessions ?? [])) : de(sesiones);
  }, [enTodas, filas, bloques, sesiones]);

  const primeras = useMemo(() => {
    const agenda = agendaALaVista(conLosDias(estado, elegidos, hoy));
    const desde = fechasDeLasFases(estado.planificacion, bloques)[lugar.fase]?.desde ?? null;
    if (!agenda || !desde || !estado.planificacion.startDate) return [];
    const nombres = new Map(sesiones.map((s, n) => [s.sessionId, nombreDeSesion(s, n)]));
    return fechasPrevistas(agenda, desde, sumarDias(desde, 13), ventanasDeLasSesiones(estado.planificacion, bloques))
      .filter((f) => nombres.has(f.sessionId))
      .slice(0, CUANTAS_PRIMERAS)
      .map((f) => `${nombres.get(f.sessionId)} el ${fechaCompleta(f.date).replace(/ de \d{4}$/, '')}`);
  }, [estado, elegidos, hoy, bloques, lugar.fase, sesiones]);
  const suyos = puede.lectura.tipo === 'lista' ? puede.lectura.valor : [];
  const conDos = diasConDos(filas);

  return (
    <Ventana
      titulo="Los días de cada sesión"
      bajada={`En la fase «${fase ? nombreDeFase(fase, lugar.fase) : ''}». Con días, la app dice qué toca hoy; sin días, elige la persona.`}
      ancho="grande"
      sinGuardar={cambio ? 'los días de las sesiones' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button
            type="button"
            className="be-boton"
            onClick={() => {
              if (cambio) cambiar((e) => conLosDias(e, elegidos, hoy), { que: 'Cambiaste los días de las sesiones.' });
              alCerrar();
            }}
          >
            Aplicar
          </button>
        </>
      }
    >
      <div className="be-mesaent-dias">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="visualmente-oculto">Sesión</span>
              </th>
              {DIAS_DE_LA_SEMANA.map((d) => (
                <th key={d} scope="col">
                  <span aria-hidden="true">{diaCorto(d)}</span>
                  <span className="visualmente-oculto">{largo(d)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sesiones.map((s, n) => (
              <tr key={s.sessionId ?? n}>
                <th scope="row">{nombreDeSesion(s, n)}</th>
                {DIAS_DE_LA_SEMANA.map((d) => {
                  const va = filas[n]?.includes(d) ?? false;
                  return (
                    <td key={d}>
                      <button type="button" aria-pressed={va} aria-label={`${nombreDeSesion(s, n)}, ${largo(d)}`} onClick={() => alternar(n, d)}>
                        {va ? n + 1 : ''}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
            {suyos.length > 0 ? (
              <tr className="be-mesaent-dias__puede">
                <th scope="row">Contestó que puede</th>
                {DIAS_DE_LA_SEMANA.map((d) => (
                  <td key={d}>
                    {suyos.includes(d) ? (
                      <>
                        <Icono nombre="tilde" tamano={15} />
                        <span className="visualmente-oculto">{largo(d)}, sí</span>
                      </>
                    ) : (
                      <span className="visualmente-oculto">{largo(d)}, no</span>
                    )}
                  </td>
                ))}
              </tr>
            ) : null}
          </tbody>
        </table>
        {puede.lectura.tipo === 'falla' && puede.lectura.motivo !== 'SIN_AREA' ? <p className="be-nota">No se pudo leer qué días contestó que puede.</p> : null}
        <p role="status">
          {primeras.length > 0 ? `Las primeras: ${primeras.join(', ')}.` : filas.every((f) => f.length === 0) ? 'Sin días: la persona elige cuándo hace cada una.' : 'Las fechas salen cuando el plan tiene inicio, y las fases, sus semanas.'}
          {conDos.length > 0 ? ` Con dos sesiones: ${diasEnPalabras(conDos)}.` : ''}
        </p>
        <div className="be-mesaent-acciones">
          {suyos.length > 0 ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setFilas(unDiaPorSesion(sesiones.length, suyos))}>
              Usar los que puede
            </button>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={filas.every((f) => f.length === 0)} onClick={() => setFilas(sesiones.map(() => []))}>
            Sin días fijos
          </button>
        </div>
        {hayOtras ? (
          <Casilla marcada={enTodas} alCambiar={setEnTodas} detalle="La primera sesión de cada fase va como la primera de esta, y así con las demás.">
            En todas las fases
          </Casilla>
        ) : null}
      </div>
    </Ventana>
  );
}
