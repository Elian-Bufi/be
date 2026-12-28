'use client';

/** Al costado: cuántas series por semana le tocan a cada músculo mientras se arma. Ubica; qué hacer con eso lo decide el profesional. */
import { COPY_DISTRIBUCION, nivelDeCalor, numero } from '@be/domain';
import { useMemo, type CSSProperties } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { Cuerpo, type Nivel } from '../../piezas/cuerpo';
import { Falla } from '../../piezas/falla';
import { agendaALaVista } from './cambios';
import { useMesa } from './contexto';
import { repartoDe } from './reparto';

const parte = (series: number, maximo: number) => ({ '--parte': maximo > 0 ? series / maximo : 0 }) as CSSProperties;
const enDias = (n: number): string => (n === 1 ? '1 día' : `${n} días`);

export function Musculos() {
  const { sesiones, borrador, ejercicios } = useMesa();
  const { estado, citados } = borrador;
  const r = useMemo(() => repartoDe(sesiones, agendaALaVista(estado), citados, ejercicios.zonas), [sesiones, estado, citados, ejercicios.zonas]);
  const niveles = useMemo(() => new Map(r.zonas.map((z) => [z.zoneId as string, nivelDeCalor(z.series, r.maximo) as Nivel])), [r]);
  if (ejercicios.estado === 'falla') return <Falla texto="No se pudo leer qué músculos trabaja cada ejercicio." reintentar={ejercicios.releer} />;
  const mayorDeLosPares = Math.max(0, ...r.pares.flatMap((p) => [p.izquierda.series, p.derecha.series]));
  return (
    <div className="be-mesaent__musculos">
      <div>
        <h2>Series por semana</h2>
        <ExplicacionAPedido nombre="Cómo se cuentan las series por semana" como="div" lugar="esquina" conCartel={false}>
          <p className="nota">{COPY_DISTRIBUCION.queMuestra}</p>
        </ExplicacionAPedido>
      </div>
      {ejercicios.estado === 'cargando' && r.zonas.length === 0 ? (
        <p className="be-nota">Leyendo los músculos…</p>
      ) : r.zonas.length === 0 ? (
        <p className="be-nota">Con ejercicios en las sesiones, acá se ve cuánto trabaja cada músculo.</p>
      ) : (
        <>
          <Cuerpo niveles={niveles} />
          <ul aria-label="Por músculo">
            {r.zonas.map((z) => (
              <li key={z.zoneId} style={parte(z.series, r.maximo)}>
                <span>{z.nombre}</span>
                <strong>{numero(z.series)}</strong>
                <small>{enDias(z.dias)}</small>
              </li>
            ))}
          </ul>
          {r.pares.length > 0 ? (
            <>
              <h3>De a pares</h3>
              <ul className="be-mesaent__pares">
                {r.pares.map((p) => (
                  <li key={p.clave}>
                    {[p.izquierda, p.derecha].map((l) => (
                      <span key={l.nombre} style={parte(l.series, mayorDeLosPares)}>
                        {l.nombre} <strong>{numero(l.series)}</strong>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
      {r.zonas.length > 0 && r.sesionesSinDias > 0 ? <p className="be-nota">{COPY_DISTRIBUCION.sesionesSinDias(r.sesionesSinDias)}</p> : null}
      {ejercicios.estado === 'lista' && r.sinMusculos > 0 ? <p className="be-nota">{COPY_DISTRIBUCION.ejerciciosSinZonas(r.sinMusculos)}</p> : null}
    </div>
  );
}
