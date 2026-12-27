'use client';

/** Arriba de las bandas: qué fechas se miran y, con un día fijo, lo que se puede abrir de ese día. */
import { useState, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { Segmento } from '../../../piezas/segmento';
import { useFicha } from '../usar-ficha';
import { VentanaDeFechas } from './fechas';
import type { Etapa } from './hechos';
import { elPrimerDia, SEMANAS, type Periodo, type Rango } from './mirada';

export function Mando({ periodo, rango, etapas, dia, alElegir, soltar, vista, tramo, verElDia, hastaOtroDia }: { /** Con un día fijo o un tramo, en su lugar va lo de esos días. */ vista: ReactNode; tramo: ReactNode; verElDia: () => void; hastaOtroDia: () => void; periodo: Periodo; rango: Rango; etapas: readonly Etapa[]; dia: string | null; alElegir: (p: Periodo) => void; soltar: () => void }) {
  const { hoy } = useFicha();
  return (
    <div className="be-general__mando">
      {/* Sigue estando: con una ventana abierta, o con lo que se había elegido, al soltar el día queda igual. */}
      <div hidden={Boolean(tramo || dia)}>{vista}</div>
      {tramo ??
        (dia ? (
        <div className="be-general__del-dia" role="group" aria-label={`Lo del ${fechaCorta(dia, hoy)}`}>
          <strong>{fechaCorta(dia, hoy)}</strong>
          <button type="button" className="be-redondo" aria-label="Soltar el día" onClick={soltar}>
            <Icono nombre="cerrar" tamano={18} />
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={verElDia}>
            Ver el día
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={hastaOtroDia}>
            Hasta otro día
          </button>
        </div>
        ) : null)}
      <LasFechas periodo={periodo} rango={rango} etapas={etapas} alElegir={alElegir} />
    </div>
  );
}

/** Qué fechas se miran: cuatro, ocho o doce semanas, un año, o las que se elijan en el calendario. */
export function LasFechas({ periodo, rango, etapas, alElegir }: { periodo: Periodo; rango: Rango; etapas: readonly Etapa[]; alElegir: (p: Periodo) => void }) {
  const { hoy } = useFicha();
  const [eligiendo, setEligiendo] = useState(false);
  const valor = periodo.tipo === 'semanas' ? `${periodo.semanas}` : periodo.tipo;
  return (
    <>
      <div className="be-general__fechas">
        <Segmento
          etiqueta="Cuánto tiempo se mira"
          valor={valor}
          opciones={[...SEMANAS.map((n, i) => ({ valor: String(n), texto: i === 0 ? `${n} semanas` : String(n) })), { valor: 'anio', texto: 'Un año' }]}
          alElegir={(v) => alElegir(v === 'anio' ? { tipo: 'anio' } : { tipo: 'semanas', semanas: SEMANAS.find((n) => String(n) === v) ?? 12 })}
        />
        <button type="button" className="be-redondo" aria-label="Elegir las fechas" aria-haspopup="dialog" data-puesto={periodo.tipo === 'fechas' ? '' : undefined} onClick={() => setEligiendo(true)}>
          <Icono nombre="calendario" />
        </button>
      </div>
      {eligiendo ? (
        <VentanaDeFechas
          rango={rango}
          hoy={hoy}
          primerDia={elPrimerDia(hoy)}
          etapas={etapas}
          alCerrar={() => setEligiendo(false)}
          alElegir={(r) => {
            setEligiendo(false);
            alElegir({ tipo: 'fechas', ...r });
          }}
        />
      ) : null}
    </>
  );
}
