'use client';

/**
 * «Hacé la cuenta», en el tarifario de la portada: el profesional marca las áreas en que trabaja y cuántas personas
 * acompaña, y ve lo que paga por mes. Todo sale del dominio (`precios-publicos.ts`): los bloques de 10 personas, el
 * precio de cada área y el de un pack cuando las áreas elegidas son justo las de un pack con precio (hoy, Nutrición y
 * Entrenamiento). Antropometría va incluida en cualquier suscripción: se ve marcada y no se puede sacar.
 * Pedido de Elián (21/12): además, cuánto cobra el profesional por persona, para ver lo que cobra en el mes y lo que le
 * queda después de pagar BE con su IVA (para un monotributista, el IVA es un costo). Vacío, no muestra nada inventado:
 * invita a ponerlo. Mientras se escribe quedan solo los dígitos; los puntos de miles se ponen al salir del campo.
 * El resultado se anuncia con cortesía. No envía nada: es una cuenta.
 */
import {
  AREA_INCLUIDA,
  AREAS_QUE_SE_CONTRATAN,
  conIvaDeBe,
  ETIQUETA_DE_ALCANCE,
  importeEnPesos,
  IVA_DE_BE,
  PERSONAS_POR_BLOQUE,
  pesosEscritos,
  PRECIO_POR_AREA,
  PRECIOS_DE_LOS_PACKS,
  type AreaQueSeContrata,
} from '@be/domain';
import { useId, useState } from 'react';

const PERSONAS_DE_PARTIDA = 18;

/** El pack con precio que lleva exactamente esas áreas, si hay. */
function packDe(areas: readonly AreaQueSeContrata[]) {
  return PRECIOS_DE_LOS_PACKS.find((p) => p.areas.length === areas.length && p.areas.every((a) => areas.includes(a))) ?? null;
}

export function CalculoDePrecios() {
  const id = useId();
  const [areas, setAreas] = useState<readonly AreaQueSeContrata[]>(AREAS_QUE_SE_CONTRATAN);
  const [personas, setPersonas] = useState(PERSONAS_DE_PARTIDA);
  const [escrito, setEscrito] = useState('');

  const bloques = Math.ceil(personas / PERSONAS_POR_BLOQUE);
  const pack = packDe(areas);
  const porBloque = pack ? pack.pesosPorMes : areas.reduce((s, a) => s + PRECIO_POR_AREA[a], 0);
  const cobro = pesosEscritos(escrito);
  const costoConIva = conIvaDeBe(porBloque * bloques);
  const cobrado = cobro === null ? null : cobro * personas;
  return (
    <form className="pt-calculo" aria-labelledby={`${id}-titulo`} onSubmit={(e) => e.preventDefault()}>
      <p className="pt-calculo__titulo" id={`${id}-titulo`}>
        Hacé la cuenta
      </p>
      <fieldset className="pt-calculo__areas">
        <legend>Áreas en que trabajás</legend>
        {AREAS_QUE_SE_CONTRATAN.map((a) => (
          <label key={a} className="pt-opcion">
            <input
              type="checkbox"
              checked={areas.includes(a)}
              onChange={(e) => setAreas(e.target.checked ? AREAS_QUE_SE_CONTRATAN.filter((x) => x === a || areas.includes(x)) : areas.filter((x) => x !== a))}
            />{' '}
            {ETIQUETA_DE_ALCANCE[a]}
          </label>
        ))}
        <label className="pt-opcion">
          <input type="checkbox" checked disabled /> {ETIQUETA_DE_ALCANCE[AREA_INCLUIDA]}, incluida
        </label>
      </fieldset>
      <div className="pt-calculo__personas">
        <label htmlFor={`${id}-personas`}>Personas</label>
        <input id={`${id}-personas`} type="range" min={1} max={60} value={personas} onChange={(e) => setPersonas(Number(e.target.value))} />
        <output htmlFor={`${id}-personas`}>{personas}</output>
      </div>
      <p className="pt-calculo__resultado" aria-live="polite">
        {areas.length === 0 ? (
          'Elegí Nutrición, Entrenamiento o las dos.'
        ) : (
          <>
            {personas} {personas === 1 ? 'persona' : 'personas'} = {bloques} {bloques === 1 ? 'bloque' : 'bloques'} de {PERSONAS_POR_BLOQUE} ·{' '}
            <b>{importeEnPesos(porBloque * bloques)}</b> pesos + IVA por mes, con {ETIQUETA_DE_ALCANCE[AREA_INCLUIDA]}
          </>
        )}
      </p>
      <div className="pt-calculo__cobro">
        <label htmlFor={`${id}-cobro`}>Cobrás por persona, por mes</label>
        <span className="pt-calculo__pesos">
          <input
            id={`${id}-cobro`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="tu precio"
            value={escrito}
            onFocus={() => setEscrito(escrito.replace(/\D/g, ''))}
            onChange={(e) => setEscrito(e.target.value.replace(/\D/g, ''))}
            onBlur={() => setEscrito(cobro === null ? '' : importeEnPesos(cobro))}
          />
          pesos
        </span>
      </div>
      <p className="pt-calculo__retorno" aria-live="polite">
        {areas.length === 0 ? null : cobrado === null ? (
          'Poné cuánto cobrás por persona y ves lo que te queda en el mes.'
        ) : cobrado <= costoConIva ? (
          <>Con ese precio, lo que cobrás no cubre BE: probá con más personas o con otro precio.</>
        ) : (
          <>
            Cobrás <b>{importeEnPesos(cobrado)}</b> pesos por mes ({personas} × {importeEnPesos(cobro ?? 0)}). Después de pagar BE, con su IVA ({Math.round(IVA_DE_BE * 100)} %), te quedan{' '}
            <b>{importeEnPesos(cobrado - costoConIva)}</b> pesos.
          </>
        )}
      </p>
    </form>
  );
}
