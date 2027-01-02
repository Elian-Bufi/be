/** Un piso del salón dibujado en plano: lo mismo para quien escanea y para quien administra sin 3D. Va adentro de un `<svg>`, en metros. */
import type { PisoDibujado } from './donde';
import './piso.css';

export const puntos = (P: readonly (readonly [number, number])[]): string => P.map((p) => p.map((v) => Number(v.toFixed(3))).join()).join(' ');

/** `unidad`: el lado más largo del dibujo. Los trazos salen de ahí, así un salón chico y uno grande se ven igual de finos. */
export function PisoDelPlano({ piso: q, unidad }: { piso: PisoDibujado; unidad: number }) {
  return (
    <>
      {q.abajo ? <polygon className="maq-plano__abajo" points={puntos(q.abajo)} strokeWidth={unidad * 0.004} strokeDasharray={unidad * 0.015} /> : null}
      <polygon className="maq-plano__piso" points={puntos(q.contorno)} strokeWidth={unidad * 0.008} />
      {q.zonas.map((z) => <polygon key={z.id} className="maq-plano__zona" points={puntos(z.puntas)} />)}
      {q.muros.map((w) => <polyline key={w.id} className="maq-plano__muro" points={puntos(w.puntas)} strokeWidth={Math.max(w.grosor, unidad * 0.005)} />)}
      {q.columnas.map((c) => <circle key={c.id} className="maq-plano__columna" cx={c.en[0]} cy={c.en[1]} r={c.radio} />)}
      {q.escaleras.map((e) => (
        <g key={e.id} className="maq-plano__escalera" strokeWidth={unidad * 0.004}>
          <polygon points={puntos(e.puntas)} />
          <path d={e.rayas.map(([a, b]) => `M${puntos([a])}L${puntos([b])}`).join('')} />
        </g>
      ))}
      {q.equipos.map((e) => <polygon key={e.id} className={e.sePisa ? 'maq-plano__equipo maq-plano__equipo--chato' : 'maq-plano__equipo'} points={puntos(e.puntas)} strokeWidth={unidad * 0.006} />)}
    </>
  );
}

/** La flecha de la puerta, del lado de afuera. */
export function LaEntrada({ en, unidad }: { en: readonly [number, number]; unidad: number }) {
  const punta = unidad * 0.028;
  return <path className="maq-plano__entrada" d={`M${-punta} ${punta * 1.7}L0 0L${punta} ${punta * 1.7}Z`} transform={`translate(${en[0]} ${en[1] + unidad * 0.008})`} />;
}
