'use client';

/**
 * El peso de las tomas al lado del que la persona anota en su casa: dos fuentes, dos carriles con la misma escala. Nunca una sola
 * línea: no se unen, no se promedian y ninguna corrige a la otra (`peso-de-dos-fuentes.ts`, el mismo de la versión anterior).
 *
 * Se lee cuando se pide: son días de su registro, y leerlos queda anotado.
 */
import { cantidad, SIN_HABITOS_COMPARTIDOS } from '@be/domain';
import { useState } from 'react';
import { textoDeFalla } from '../../../../../lib/fallas';
import { leerElRegistroDiario, type LecturaDelRegistroDiario } from '../../../../pro/advisees/graficos/lecturas';
import { DOS_INSTRUMENTOS, lecturaDelPeso, losMismosDias, pesoDeDosFuentes, type PesoDelDia } from '../../../../pro/advisees/graficos/registro-diario/peso-de-dos-fuentes';
import { useSigueAca } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Parte } from '../../../piezas/parte';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useMedida } from '../../../piezas/usar-medida';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { elEje, laEscala, lugarDelDia, type Eje, type Medida, type Toma } from './lectura';
import { enPixeles } from './linea';

export function SuBalanza({ medida, tomas }: { medida: Medida; tomas: readonly Toma[] }) {
  const { token, sesionPerdida, id, hoy } = useFicha();
  const sigue = useSigueAca();
  const [lectura, setLectura] = useState<LecturaDelRegistroDiario | 'leyendo' | null>(null);
  const eje: Eje = { ...elEje(tomas), hasta: hoy };
  const leer = () => {
    setLectura('leyendo');
    void leerElRegistroDiario({ token, asesoradoId: id, periodo: { desde: eje.desde, hasta: hoy, hoy, desdeElVinculo: null }, sesionPerdida }).then((r) => {
      if (r !== null && sigue()) setLectura(r);
    });
  };
  if (lectura === null || lectura === 'leyendo') {
    return (
      <Parte titulo="En su balanza">
        <button type="button" className="be-boton be-boton--secundario be-toma-balanza__ver" {...siNoEspera(lectura === 'leyendo', leer)}>
          {lectura === 'leyendo' ? 'Leyendo…' : 'Comparar con lo que anota en su casa'}
        </button>
      </Parte>
    );
  }
  return (
    <Parte titulo="En su balanza">
      {lectura.tipo === 'error' ? <Falla texto={textoDeFalla(lectura.motivo, 'el peso de su balanza')} reintentar={leer} /> : null}
      {lectura.tipo === 'sin-acceso' ? <p className="be-nota">{SIN_HABITOS_COMPARTIDOS}</p> : null}
      {lectura.tipo === 'lista' ? <LasDos dias={lectura.dias} toma={medida.puntos.map((p) => ({ fecha: p.dia, valor: p.valor }))} eje={eje} /> : null}
    </Parte>
  );
}

function LasDos({ dias, toma, eje }: { dias: Extract<LecturaDelRegistroDiario, { tipo: 'lista' }>['dias']; toma: readonly PesoDelDia[]; eje: Eje }) {
  const { hoy } = useFicha();
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const peso = pesoDeDosFuentes(dias, toma, eje);
  const dia = (f: string): string => elDiaCivil(f, hoy);
  if (!peso || peso.balanza.length === 0) return <p className="be-nota">Te comparte sus hábitos, y en este tiempo no anotó su peso.</p>;
  const ultimo = peso.balanza[peso.balanza.length - 1]!;
  const { abajo, arriba } = laEscala([...peso.balanza, ...peso.toma].map((p) => p.valor));
  const alto = 3.5 * rem;
  const [x, y] = [(p: PesoDelDia) => enPixeles(lugarDelDia(eje, p.fecha), ancho), (p: PesoDelDia) => alto - 8 - ((p.valor - abajo) / (arriba - abajo || 1)) * (alto - 16)];
  const mismos = losMismosDias(peso, dia);
  return (
    <>
      <p>
        Lo último que anotó: <strong>{cantidad(ultimo.valor, 'kg')}</strong>, el {dia(ultimo.fecha)}.
      </p>
      <div ref={ref} className="be-toma-balanza">
        <span className="visualmente-oculto">{lecturaDelPeso(peso, dia)}</span>
        {(['toma', 'balanza'] as const).map((cual) => (
          <div key={cual} aria-hidden="true">
            <span>{cual === 'toma' ? 'En las tomas' : 'En su balanza'}</span>
            <svg className="be-antropo-linea" width={ancho} height={alto}>
              {peso[cual].map((p) => (cual === 'toma' ? <path key={p.fecha} className="be-antropo-linea__punto" d={`M${x(p)} ${y(p) - 4}l4 4-4 4-4-4Z`} /> : <circle key={p.fecha} className="be-antropo-linea__otra" cx={x(p)} cy={y(p)} r={2.5} />))}
            </svg>
          </div>
        ))}
      </div>
      {mismos.map((m) => (
        <p key={m}>{m}</p>
      ))}
      <p className="be-nota">Los dos van en la misma escala. {DOS_INSTRUMENTOS}</p>
    </>
  );
}
