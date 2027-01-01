'use client';

/**
 * Dónde está la máquina en el salón, si el gimnasio lo armó y la ubicó: dicho, en un plano liviano, y en 3D si se lo pide. El plano es
 * público y no dice cuáles son las demás máquinas (API-MAQ-11).
 */
import { EQUIPOS_DEL_SALON, type MaquinaEnElSalon } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { Gimnasio3D, type MandarAlGimnasio } from '../../../components/gimnasio-3d';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { contornoDelPiso, dondeQueda, laEntrada, marcoDelPlano } from './donde';

type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly donde: MaquinaEnElSalon } | { readonly tipo: 'falla' } | { readonly tipo: 'no-esta' };

export function DondeEsta({ codigo, nombre }: { codigo: string; nombre: string }) {
  const [vez, setVez] = useState(0);
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const [en3D, setEn3D] = useState(false);
  const mandar = useRef<MandarAlGimnasio | null>(null);
  useEffect(() => {
    let vigente = true;
    void api.consultarDondeEsta(codigo).then((r) => {
      if (vigente) setLectura(r.ok ? { tipo: 'lista', donde: r.datos.data } : { tipo: r.tipo === 'API' && r.status === 404 ? 'no-esta' : 'falla' });
    });
    return () => {
      vigente = false;
    };
  }, [codigo, vez]);
  // La sacaron del salón mientras se la miraba: no hay nada que mostrar.
  if (lectura.tipo === 'no-esta') return null;
  const donde = lectura.tipo === 'lista' ? lectura.donde : null;
  return (
    <section className="maq-lugar" aria-labelledby="titulo-lugar" aria-busy={lectura.tipo === 'cargando' || undefined}>
      <h2 id="titulo-lugar">Dónde está</h2>
      {lectura.tipo === 'cargando' ? <span className="be-espera maq-espera-plano" aria-hidden="true" /> : null}
      {lectura.tipo === 'falla' ? (
        <div className="maq-lugar__falla" role="alert">
          <p>No pudimos traer el plano del salón.</p>
          <button
            type="button"
            className="be-boton be-boton--secundario"
            onClick={() => {
              setLectura({ tipo: 'cargando' });
              setVez((v) => v + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      ) : null}
      {donde ? (
        <>
          <p className="maq-lugar__dicho">{dondeQueda(donde.plan, donde.equipmentId) ?? 'Está marcada en el plano.'}</p>
          {en3D ? (
            <Gimnasio3D
              para="maquina"
              titulo={`«${nombre}» en el salón, en 3D`}
              mandar={mandar}
              className="maq-lugar__3d"
              alDecir={(d) => {
                if (d.que === 'pide') mandar.current?.('abrir', { salon: donde.plan, equipo: donde.equipmentId, nombre, maquinas: [], noche: true });
              }}
            />
          ) : (
            <Plano donde={donde} />
          )}
          <button type="button" className="be-boton be-boton--secundario" onClick={() => setEn3D(!en3D)}>
            <Icono nombre={en3D ? 'volver' : 'ver'} tamano={18} />
            {en3D ? 'Volver al plano' : 'Ver el salón en 3D'}
          </button>
        </>
      ) : null}
    </section>
  );
}

const puntos = (P: readonly (readonly [number, number])[]): string => P.map((p) => p.join()).join(' ');

function Plano({ donde: { plan, equipmentId } }: { donde: MaquinaEnElSalon }) {
  const suya = plan.eq.find((q) => q.id === equipmentId);
  if (!suya) return null;
  const P = contornoDelPiso(plan, suya.p);
  const m = marcoDelPlano(P);
  const entrada = suya.p === 0 ? laEntrada(plan) : null;
  const unidad = Math.max(m.ancho, m.alto);
  const aca = { w: EQUIPOS_DEL_SALON[suya.k].w, d: EQUIPOS_DEL_SALON[suya.k].d };
  const punta = unidad * 0.028;
  return (
    <figure className="maq-plano">
      <svg viewBox={`${m.x} ${m.z} ${m.ancho} ${m.alto}`} aria-hidden="true">
        <polygon className="maq-plano__piso" points={puntos(P)} strokeWidth={unidad * 0.008} />
        {plan.zonas.filter((q) => q.p === suya.p).map((q) => (q.Q ? <polygon key={q.id} className="maq-plano__zona" points={puntos(q.Q)} /> : <rect key={q.id} className="maq-plano__zona" x={q.x - q.w / 2} y={q.z - q.d / 2} width={q.w} height={q.d} />))}
        {plan.muros.filter((q) => q.p === suya.p).map((q) => <line key={q.id} className="maq-plano__muro" x1={q.a[0]} y1={q.a[1]} x2={q.b[0]} y2={q.b[1]} strokeWidth={Math.max(q.g, unidad * 0.005)} />)}
        {plan.columnas.filter((q) => q.p === suya.p).map((q) => <circle key={q.id} className="maq-plano__columna" cx={q.x} cy={q.z} r={q.g / 2} />)}
        {plan.eq.filter((q) => q.p === suya.p && q.id !== suya.id).map((q) => {
          const { w, d } = EQUIPOS_DEL_SALON[q.k];
          return <rect key={q.id} className="maq-plano__equipo" x={-w / 2} y={-d / 2} width={w} height={d} rx={0.12} transform={`translate(${q.x} ${q.z}) rotate(${-q.r})`} />;
        })}
        {entrada ? <path className="maq-plano__entrada" d={`M${-punta} ${punta * 1.7}L0 0L${punta} ${punta * 1.7}Z`} transform={`translate(${entrada.en[0]} ${entrada.en[1]}) rotate(${(Math.atan2(entrada.haciaAdentro[0], -entrada.haciaAdentro[1]) * 180) / Math.PI}) translate(0 ${unidad * 0.008})`} /> : null}
        <rect className="maq-plano__esta" x={-aca.w / 2} y={-aca.d / 2} width={aca.w} height={aca.d} rx={0.12} transform={`translate(${suya.x} ${suya.z}) rotate(${-suya.r})`} />
        <circle className="maq-plano__aro" cx={suya.x} cy={suya.z} r={Math.max(Math.hypot(aca.w, aca.d) / 2 + unidad * 0.012, unidad * 0.045)} strokeWidth={unidad * 0.006} />
      </svg>
      <figcaption>
        <span data-que="esta">Esta máquina</span>
        {entrada ? <span data-que="entrada">Entrada</span> : null}
      </figcaption>
    </figure>
  );
}
