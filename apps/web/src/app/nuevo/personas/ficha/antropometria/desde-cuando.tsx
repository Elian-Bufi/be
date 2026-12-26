'use client';

/**
 * De cuándo a cuándo se mira: los plazos que dicen algo distinto y, al lado, otras fechas elegidas en dos calendarios. Lo usan «Cómo
 * viene» y los cálculos, y va en la dirección: es el mismo tiempo en las dos.
 */
import { useState } from 'react';
import { Segmento } from '../../../piezas/segmento';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { ElegirDia } from './elegir-dia';
import { alDerecho, DESDE, desdesQueHay, elRangoDicho, elTiempo, enElTiempo, lasQueCaen, type Desde, type Rango, type Toma } from './lectura';
import type { QueSeMira } from './usar-lo-leido';

export function DesdeCuando({ tomas, mira }: { tomas: readonly Toma[]; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const { filtros, filtrar } = mira;
  const [abierto, setAbierto] = useState(false);
  const plazos = desdesQueHay(tomas);
  const tiempo = elTiempo(tomas, filtros);
  const propio = tiempo.plazo === null ? filtros.rango : null;
  if (tomas.length < 2) return null;
  const adentro = tomas.filter((t) => enElTiempo(tiempo, t.dia));
  return (
    <div className="be-antropo-cuando">
      {filtros.rango && !propio ? <p className="be-nota">{lasQueCaen(0, filtros.rango, hoy)}</p> : null}
      {plazos.length > 1 || propio ? <Segmento<Desde | ''> etiqueta="Desde cuándo" valor={tiempo.plazo ?? ''} opciones={plazos.map((d) => ({ valor: d, texto: DESDE[d] }))} alElegir={(d) => (d === '' ? undefined : filtrar((f) => ({ ...f, desde: d, rango: null })))} /> : null}
      <button type="button" className="be-boton be-boton--secundario" data-elegido={propio ? '' : undefined} aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        {propio ? (
          <>
            <span className="visualmente-oculto">Otras fechas: </span>
            {elRangoDicho(propio, hoy)}
          </>
        ) : (
          'Otras fechas'
        )}
      </button>
      {abierto ? (
        <ElegirFechas
          tomas={tomas}
          rango={propio ?? { desde: adentro[0]!.dia, hasta: adentro[adentro.length - 1]!.dia }}
          alCerrar={() => setAbierto(false)}
          alElegir={(rango) => {
            setAbierto(false);
            filtrar((f) => ({ ...f, desde: null, rango }));
          }}
        />
      ) : null}
    </div>
  );
}

/** Los días con una toma llevan su punto, y antes de usarlas se dice cuántas caen. Si se eligen al revés, se dan vuelta. */
function ElegirFechas({ tomas, rango, alElegir, alCerrar }: { tomas: readonly Toma[]; /** Con cuáles se abre. */ rango: Rango; alElegir: (r: Rango) => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const [elegido, setElegido] = useState(rango);
  const conToma = new Set(tomas.map((t) => t.dia));
  const suyo = alDerecho(elegido);
  const cuantas = tomas.filter((t) => enElTiempo(suyo, t.dia)).length;
  return (
    <Ventana
      titulo="Otras fechas"
      ancho="media"
      alCerrar={alCerrar}
      pie={
        <>
          <p className="be-antropo-fechas__cuantas" role="status">
            {lasQueCaen(cuantas, suyo, hoy)}
          </p>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(cuantas === 0, () => alElegir(suyo))}>
            Ver esas fechas
          </button>
        </>
      }
    >
      <div className="be-antropo-fechas">
        {(['desde', 'hasta'] as const).map((cual) => (
          <section key={cual}>
            <h3>
              {cual === 'desde' ? 'Desde el' : 'Hasta el'} {elDiaCivil(elegido[cual], hoy)}
            </h3>
            <ElegirDia etiqueta={cual === 'desde' ? 'Desde qué día' : 'Hasta qué día'} valor={elegido[cual]} hasta={hoy} conAlgo={conToma} queTienen="hay una toma" alElegir={(dia) => setElegido((r) => ({ ...r, [cual]: dia }))} />
          </section>
        ))}
      </div>
    </Ventana>
  );
}
