'use client';

/**
 * La mitad izquierda de la mesa: qué se mira (el área, las comidas, el ejercicio y cuánto tiempo) y las bandas. Elegir qué se mira no
 * toca lo que se escribe: es la dirección de la página, y queda al recargar.
 */
import { diasEntreFechas, type GraficoDelEnfoque } from '@be/domain';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useLosEjercicios } from '../../../../datos/plantillas';
import { useElContexto } from '../../../../datos/revisiones';
import { Desplegable } from '../../../../piezas/desplegable';
import { FotoDelEjercicio } from '../../../../piezas/foto';
import { Segmento } from '../../../../piezas/segmento';
import { AREA } from '../../../lectura';
import { IconoDelArea } from '../../../pulso';
import type { AreaConRevision } from '../lectura';
import type { Tramo } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { BANDAS_DEL_EJERCICIO, CUANTO, cuantoDeEntrada, graficoDeLaBanda, lasBandas, QUE_COMIDAS, type Banda, type QueAreas } from './bandas';
import type { MirandoLaMesa } from './direccion';
import { ejeDeLaMesa, franjasDeLoIndicado, loQueSeVe, type Franja } from './dibujos';
import { LasBandas, type Senalado } from './las-bandas';
import type { Marcado } from './reglas';

const SEMANAS: Readonly<Record<(typeof CUANTO)[number], string>> = { '4': '4 semanas', '8': '8', '12': '12', anio: 'Año' };

export function LoQueSeMira({
  leido,
  area,
  periodo,
  mirando,
  alMirar,
  marcado,
  activo,
  alContar,
  alActivar,
  children,
}: {
  leido: LoLeido;
  /** La que se revisa. */
  area: AreaConRevision;
  periodo: Tramo;
  mirando: MirandoLaMesa;
  alMirar: (cambio: (m: MirandoLaMesa) => MirandoLaMesa) => void;
  marcado: readonly Marcado[];
  activo: string | null;
  /** Suma algo que se vio. */
  alContar: (grafico: GraficoDelEnfoque, dias: Tramo) => void;
  alActivar: (visto: string) => void;
  /** Lo que va debajo de las bandas. */
  children?: ReactNode;
}) {
  const { quien, hoy, areas, tramos, ejercicios, ejercicio } = leido;
  const ve: QueAreas = areas.length > 1 ? (mirando.ve ?? area) : area;
  const [conComidas, conEjercicios] = [ve !== 'entrenamiento', ve !== 'nutricion'];
  const todo = tramos[0] as Tramo;
  const cuanto = mirando.cuanto ?? cuantoDeEntrada(diasEntreFechas(periodo.desde, hoy) + 1);
  const eje = useMemo(() => ejeDeLaMesa(loQueSeVe(cuanto, hoy, todo), hoy), [cuanto, hoy, todo]);
  const fotos = useLosEjercicios(quien.token, useMemo(() => (conEjercicios && ejercicio?.exerciseId ? [ejercicio.exerciseId] : []), [conEjercicios, ejercicio?.exerciseId]), quien.sesionPerdida);
  // Lo que tenía indicado sale de sus sesiones del período, que se leen igual para revisarlo.
  const contexto = useElContexto(quien, 'entrenamiento', area === 'entrenamiento' ? periodo : null);
  const indicado = useMemo<Partial<Record<Banda, readonly Franja[]>>>(() => {
    if (contexto.lectura.tipo !== 'lista' || contexto.lectura.valor.area !== 'entrenamiento' || !ejercicio?.exerciseId) return {};
    const { registeredExecutions } = contexto.lectura.valor.es;
    return Object.fromEntries(BANDAS_DEL_EJERCICIO.map((b) => [b, franjasDeLoIndicado(registeredExecutions, ejercicio.exerciseId as string, b, ejercicio.unidad)]));
  }, [contexto.lectura, ejercicio]);
  const bandas = lasBandas(ve, mirando.comidas, { conPeso: leido.verAntropometria, conEjercicio: ejercicio !== null });
  const [senalado, setSenalado] = useState<Senalado | null>(null);
  const alMarcar = useCallback(
    (banda: Banda, dias: Tramo) => {
      const grafico = graficoDeLaBanda(banda, ejercicio);
      if (grafico) alContar(grafico, dias);
    },
    [ejercicio, alContar],
  );
  return (
    <>
      <div className="be-revisar__controles">
        {areas.length > 1 ? (
          <Segmento
            etiqueta="Qué área se mira"
            valor={ve}
            opciones={[...areas.map((a) => ({ valor: a as QueAreas, texto: AREA[a].nombre, icono: <IconoDelArea area={a} /> })), { valor: 'las-dos' as const, texto: 'Las dos' }]}
            alElegir={(v: QueAreas) => alMirar((m) => ({ ...m, ve: v === area ? null : v }))}
          />
        ) : null}
        {conComidas ? <Desplegable etiqueta="Qué se mira de las comidas" valor={mirando.comidas} opciones={QUE_COMIDAS} alElegir={(comidas) => alMirar((m) => ({ ...m, comidas }))} /> : null}
        {conEjercicios && ejercicio ? (
          <span className="be-revisar__ejercicio">
            <FotoDelEjercicio token={quien.token} sesionPerdida={quien.sesionPerdida} ficha={ejercicio.exerciseId ? fotos.ficha(ejercicio.exerciseId) : null} />
            <Desplegable
              etiqueta="Con qué ejercicio se mira"
              valor={ejercicio.clave}
              opciones={ejercicios.map((e) => ({ valor: e.clave, texto: e.nombre, detalle: `${e.sesiones} ${e.sesiones === 1 ? 'sesión' : 'sesiones'}` }))}
              alElegir={(v) => alMirar((m) => ({ ...m, pagina: { ...m.pagina, ejercicio: v === ejercicios[0]?.clave ? null : v } }))}
            />
          </span>
        ) : null}
      </div>
      <div className="be-revisar__lee" data-elegido={senalado?.como === 'elegido' ? '' : undefined}>
        <p className="be-nota" aria-live="polite">
          {senalado ? senalado.dice : 'Arrastrá sobre un tramo para contar lo que viste ahí.'}
        </p>
        {senalado?.como === 'elegido' ? (
          <button
            type="button"
            className="be-boton be-boton--compacto"
            onClick={() => {
              setSenalado(null);
              alMarcar(senalado.banda, senalado.dias);
            }}
          >
            Contar lo que viste
          </button>
        ) : null}
        <Segmento etiqueta="Cuánto tiempo se ve" valor={cuanto} opciones={CUANTO.map((c) => ({ valor: c, texto: SEMANAS[c] }))} alElegir={(c) => alMirar((m) => ({ ...m, cuanto: c }))} className="be-revisar__cuanto" />
      </div>
      {bandas.length > 0 ? (
        <LasBandas leido={leido} bandas={bandas} ejercicio={ejercicio} eje={eje} periodo={periodo} indicado={indicado} marcado={marcado} activo={activo} senalado={senalado} alSenalar={setSenalado} alMarcar={alMarcar} alActivar={alActivar} />
      ) : (
        <p className="be-vacio">{leido.ejerciciosLeidos ? 'Ningún ejercicio tiene carga anotada en este tiempo.' : 'Leyendo sus sesiones…'}</p>
      )}
      {children}
    </>
  );
}
