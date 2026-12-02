'use client';

/**
 * Lo que comparten las secciones «Plan» de Nutrición y de Entrenamiento (WP-ESCRITORIO-AREAS, partes 5 y 6): el selector
 * de versión, el historial y el menú de las plantillas.
 * - **El selector** aparece cuando hay una versión en preparación y una activa (C-39): se mira una u otra. La que está
 *   en preparación lleva el número que va a tener al activarse, el de las activadas más uno (DJ-6): «9 · en
 *   preparación», al lado de «8 · activa».
 * - **El historial** lista las versiones activadas, de la más nueva a la más vieja, con su día y su hora, y cuál rige
 *   (lo dice la API, no la fecha). Al pie, plegada, la huella de la instantánea que se está leyendo: es una constancia
 *   técnica, que no hace falta para leer el plan (crítica de diseño del 2026-10-15). Desde RR-20, cada versión con una
 *   anterior tiene «Comparar con la anterior», que abre las dos en el panel y dice todo lo que cambió.
 * - **Las plantillas,** en un menú del encabezado del plan activo: se usan de vez en cuando, y con sus dos botones el
 *   encabezado quedaba apretado contra la acción principal (crítica de diseño del 2026-10-15).
 */
import { COPY_DE_VERSIONES, COPY_PLANTILLAS, type VersionDelHistorial } from '@be/domain';
import { useId, useState, type ReactNode } from 'react';
import { EnPartes } from '../../../components/en-partes';
import { Icono } from '../../../components/icono';
import { MenuDeAcciones } from '../../../components/menu-de-acciones';
import { Panel } from '../../../components/panel';
import { diaSinElAnioEnCurso, horaDelDia } from '../../../lib/formato';
import { COPY_COMPARAR_CON_LA_ANTERIOR } from './comparar-con-la-anterior';

/** La versión que se mira: la que está en preparación o la activa. */
export type VersionMostrada = 'preparacion' | 'activa';

export function SelectorDeVersion({
  mostrada,
  numeroDeLaActiva,
  numeroDelBorrador,
  onElegir,
}: {
  mostrada: VersionMostrada;
  numeroDeLaActiva: number;
  /** El número de la versión en preparación: el de las activadas más uno (DJ-6). */
  numeroDelBorrador: number;
  onElegir: (cual: VersionMostrada) => void;
}) {
  const nombre = useId();
  return (
    <div className="plan__selector">
      <fieldset className="segmentos" data-selector-de-version>
        <legend>{COPY_DE_VERSIONES.version}</legend>
        <div className="segmentos__fila">
          <label className="segmento">
            <input type="radio" name={nombre} value="preparacion" checked={mostrada === 'preparacion'} onChange={() => onElegir('preparacion')} />
            {COPY_DE_VERSIONES.enPreparacionConNumero(numeroDelBorrador)}
          </label>
          <label className="segmento">
            <input type="radio" name={nombre} value="activa" checked={mostrada === 'activa'} onChange={() => onElegir('activa')} />
            {COPY_DE_VERSIONES.activaConNumero(numeroDeLaActiva)}
          </label>
        </div>
      </fieldset>
      {mostrada === 'preparacion' ? <p className="nota">{COPY_DE_VERSIONES.elAsesoradoNoLaVe}</p> : null}
    </div>
  );
}

export function HistorialDelPlan({
  historial,
  huella,
  comparar,
}: {
  historial: readonly VersionDelHistorial[];
  huella: string | null;
  /**
   * RR-20: lo que muestra el panel de «Comparar con la anterior» (la pieza de cada área). Sin esto, el historial no
   * ofrece comparar.
   */
  comparar?: (actual: VersionDelHistorial, anterior: VersionDelHistorial) => ReactNode;
}) {
  const id = useId();
  const [comparando, setComparando] = useState<{ readonly actual: VersionDelHistorial; readonly anterior: VersionDelHistorial } | null>(null);
  return (
    <aside className="historial-del-plan" aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>{COPY_DE_VERSIONES.historial}</h3>
      {/* Una sección vacía no dice nada: la ausencia se dice (B10-10 §16). */}
      {historial.length === 0 ? (
        <p className="nota">{COPY_DE_VERSIONES.sinVersionesActivadas}</p>
      ) : (
        <ol className="historial-del-plan__lista">
          {historial.map((v, n) => {
            // El historial va de la más nueva a la más vieja: la anterior es la que sigue.
            const anterior = historial[n + 1] ?? null;
            return (
              // Dos renglones: la versión con su estado, y cuándo se activó. En uno solo, el «· activada…» podía quedar al
              // principio de la línea siguiente (recorrido del tutor, 29/11).
              <li key={v.planId} data-version={v.numero} data-vigente={v.vigente ? '' : undefined}>
                <span className="historial-del-plan__version">
                  <strong>
                    {COPY_DE_VERSIONES.version} {v.numero}
                  </strong>
                  <span className={v.vigente ? 'etiqueta-de-dato historial-del-plan__estado' : 'nota historial-del-plan__estado'}>{v.vigente ? COPY_DE_VERSIONES.vigente : COPY_DE_VERSIONES.anterior}</span>
                </span>
                <span className="nota historial-del-plan__cuando">
                  <EnPartes texto={`activada el ${diaSinElAnioEnCurso(v.activadaEl)}, ${horaDelDia(new Date(v.activadaEl))}`} />
                </span>
                {comparar && anterior ? (
                  <button type="button" className="boton boton--discreto boton--compacto historial-del-plan__comparar" data-comparar-con-la-anterior={v.numero} onClick={() => setComparando({ actual: v, anterior })}>
                    {COPY_COMPARAR_CON_LA_ANTERIOR.comparar}
                    <span className="visualmente-oculto">
                      : la versión {v.numero} con la {anterior.numero}
                    </span>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
      {comparar ? (
        <Panel abierto={comparando !== null} titulo={comparando ? COPY_COMPARAR_CON_LA_ANTERIOR.titulo(comparando.actual.numero, comparando.anterior.numero) : ''} onCerrar={() => setComparando(null)}>
          {comparando ? comparar(comparando.actual, comparando.anterior) : null}
        </Panel>
      ) : null}
      {huella ? (
        <details className="historial-del-plan__constancia">
          <summary>Constancia técnica</summary>
          <p className="nota historial-del-plan__huella">
            {COPY_DE_VERSIONES.huella}: <span className="huella">{huella.slice(0, 16)}…</span>
          </p>
        </details>
      ) : null}
    </aside>
  );
}

/**
 * «Plantillas», en el encabezado del plan activo: guardar la versión activa como plantilla y, si se puede crear una
 * versión, empezarla desde una plantilla. Lo que no se puede hacer no se ofrece, como antes con sus botones.
 */
export function MenuDePlantillas({ alGuardar, alEmpezar }: { alGuardar: () => void; alEmpezar: (() => void) | null }) {
  return (
    <MenuDeAcciones
      rotulo={alEmpezar ? 'guardar esta versión o empezar desde una plantilla' : 'guardar esta versión como plantilla'}
      texto="Plantillas"
      icono="plantillas"
      conFlecha
      acciones={[
        { clave: 'guardar', texto: COPY_PLANTILLAS.guardarComoPlantilla, icono: <Icono nombre="plantillas" tamano={18} />, alElegir: alGuardar },
        ...(alEmpezar ? [{ clave: 'empezar', texto: COPY_PLANTILLAS.empezarDesdePlantilla, icono: <Icono nombre="plantillas" tamano={18} />, alElegir: alEmpezar }] : []),
      ]}
    />
  );
}
