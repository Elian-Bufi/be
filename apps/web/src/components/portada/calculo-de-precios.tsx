'use client';

/**
 * «Hacé la cuenta», en el tarifario de la portada: el profesional marca las áreas en que trabaja y cuántas personas
 * acompaña, y ve lo que paga por mes. Todo sale del dominio (`precios-publicos.ts`): los bloques de 10 personas, el
 * precio de cada área y el de un pack cuando las áreas elegidas son justo las de un pack con precio (hoy, Nutrición y
 * Entrenamiento). Antropometría va incluida en cualquier suscripción: se ve marcada y no se puede sacar.
 * Pedido de Elián (21/12): además, cuánto cobra el profesional por persona, para ver lo que cobra en el mes y lo que le
 * queda después de pagar BE (precio final: BE no suma IVA). Vacío, no muestra nada inventado:
 * invita a ponerlo. Mientras se escribe quedan solo los dígitos; los puntos de miles se ponen al salir del campo.
 * El resultado se anuncia con cortesía. No envía nada: es una cuenta.
 */
import {
  AREA_INCLUIDA,
  AREAS_QUE_SE_CONTRATAN,
  COBRO_MAXIMO_POR_PERSONA,
  ETIQUETA_DE_ALCANCE,
  importeEnPesos,
  PERSONAS_POR_BLOQUE,
  pesosEscritos,
  PRECIO_POR_AREA,
  PRECIOS_DE_LOS_PACKS,
  type AreaQueSeContrata,
} from '@be/domain';
import { useId, useState } from 'react';
import { Casilla } from '../../app/nuevo/piezas/campo';
import { conVariables } from '../../app/nuevo/piezas/variables';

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
  const costo = porBloque * bloques;
  const cobrado = cobro === null ? null : cobro * personas;
  return (
    <form className="po-cuenta" aria-labelledby={`${id}-titulo`} onSubmit={(e) => e.preventDefault()}>
      <p className="po-cuenta__titulo" id={`${id}-titulo`}>
        Hacé la cuenta
      </p>
      <fieldset className="po-cuenta__areas">
        <legend>Áreas en que trabajás</legend>
        {AREAS_QUE_SE_CONTRATAN.map((a) => (
          <Casilla key={a} marcada={areas.includes(a)} alCambiar={(si) => setAreas(si ? AREAS_QUE_SE_CONTRATAN.filter((x) => x === a || areas.includes(x)) : areas.filter((x) => x !== a))}>
            {ETIQUETA_DE_ALCANCE[a]}
          </Casilla>
        ))}
        <Casilla marcada deshabilitada alCambiar={() => undefined}>
          {ETIQUETA_DE_ALCANCE[AREA_INCLUIDA]}, incluida
        </Casilla>
      </fieldset>
      <div className="po-cuenta__personas">
        <label htmlFor={`${id}-personas`}>Personas</label>
        <input id={`${id}-personas`} type="range" min={1} max={60} value={personas} style={conVariables({ '--lleno': `${((personas - 1) / 59) * 100}%` })} onChange={(e) => setPersonas(Number(e.target.value))} />
        <output htmlFor={`${id}-personas`}>{personas}</output>
      </div>
      <p className="po-cuenta__resultado" aria-live="polite">
        {areas.length === 0 ? (
          'Elegí Nutrición, Entrenamiento o las dos.'
        ) : (
          <>
            {personas} {personas === 1 ? 'persona' : 'personas'} = {bloques} {bloques === 1 ? 'bloque' : 'bloques'} de {PERSONAS_POR_BLOQUE} ·{' '}
            <b>{importeEnPesos(costo)}</b> pesos por mes, con {ETIQUETA_DE_ALCANCE[AREA_INCLUIDA]}
          </>
        )}
      </p>
      <div className="po-cuenta__cobro">
        <label htmlFor={`${id}-cobro`}>Cobrás por persona, por mes</label>
        <span className="po-cuenta__pesos">
          <input
            id={`${id}-cobro`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="tu precio"
            value={escrito}
            onFocus={() => setEscrito(escrito.replace(/\D/g, ''))}
            onChange={(e) => setEscrito(e.target.value.replace(/\D/g, '').slice(0, String(COBRO_MAXIMO_POR_PERSONA).length))}
            onBlur={() => setEscrito(cobro === null ? '' : importeEnPesos(cobro))}
          />
          pesos
        </span>
      </div>
      <p className="po-cuenta__retorno" aria-live="polite">
        {areas.length === 0 ? null : cobrado === null ? (
          'Poné cuánto cobrás por persona y ves lo que te queda en el mes.'
        ) : cobrado < costo ? (
          <>Con ese precio, lo que cobrás no cubre BE: probá con más personas o con otro precio.</>
        ) : (
          <>
            Cobrás <b>{importeEnPesos(cobrado)}</b> pesos por mes ({personas} × {importeEnPesos(cobro ?? 0)}). Después de pagar BE, te quedan{' '}
            <b>{importeEnPesos(cobrado - costo)}</b> pesos.
          </>
        )}
      </p>
    </form>
  );
}
