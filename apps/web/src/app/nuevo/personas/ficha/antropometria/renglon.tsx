'use client';

/** Un renglón de la toma abierta: una medida o algo calculado, con su línea chica, cuánto cambió y cuánto dio. Tocarlo muestra lo suyo. */
import { elEje, elValor, enLaToma, type Medida, type Toma } from './lectura';
import { losCambios, type Renglon } from './lectura-de-la-toma';
import { Chispa, ElCambio } from './linea';

/** Contra cuál se compara la toma. */
export type Contra = 'anterior' | 'primera';

export function UnRenglon({ renglon: r, tomas, toma, contra, elegida, alTocar }: { renglon: Renglon; tomas: readonly Toma[]; toma: Toma; contra: Contra | null; elegida: boolean; alTocar: () => void }) {
  const c = contra === 'primera' ? r.desdeLaPrimera : r.desdeLaAnterior;
  return (
    <button type="button" className="be-toma-renglon" aria-pressed={elegida} data-anulada={r.anulada ? '' : undefined} onClick={alTocar}>
      <span className="be-toma-renglon__nombre">
        <span>{r.nombre}</span>
        {r.marcas.map((m) => (
          <small key={m.clase} data-clase={m.clase}>
            {m.texto}
          </small>
        ))}
      </span>
      {r.medida && !r.anulada ? <Chispa medida={r.medida} tomas={tomas} eje={elEje(tomas)} mirada={toma.id} /> : <span className="be-antropo-chispa" />}
      <span className="be-toma-renglon__cambio">{r.deOtraManera ? <small>de otra manera</small> : r.medida && contra ? <ElCambio medida={r.medida} cambio={c} /> : null}</span>
      <span className="be-toma-renglon__valor">
        {r.valor === null ? <small>sin valor</small> : <strong>{r.valor}</strong>}
        <small>{r.valor === null ? '' : r.unidad}</small>
      </span>
    </button>
  );
}

/** El valor de algo calculado, con su método. */
export function UnCalculo({ medida: m, tomas, toma, contra, alTocar }: { medida: Medida; tomas: readonly Toma[]; toma: Toma; contra: Contra; alTocar: () => void }) {
  const hay = enLaToma(m, toma.id);
  if (hay.tipo === 'falta') return null;
  const c = losCambios(m, toma.id);
  return (
    <button type="button" className="be-toma-renglon" onClick={alTocar}>
      <span className="be-toma-renglon__nombre">
        <span>{m.nombre}</span>
        {m.metodo ? <small>{m.metodo}</small> : null}
      </span>
      <Chispa medida={m} tomas={tomas} eje={elEje(tomas)} mirada={toma.id} />
      <span className="be-toma-renglon__cambio">{c.deOtraManera ? <small>de otra manera</small> : <ElCambio medida={m} cambio={contra === 'primera' ? c.desdeLaPrimera : c.desdeLaAnterior} />}</span>
      <span className="be-toma-renglon__valor">
        <strong>{elValor(m, hay.punto.valor)}</strong>
        <small>{m.unidad}</small>
      </span>
    </button>
  );
}
