'use client';

/**
 * La tapa de una plantilla de comidas: cuánto da un día con ella, sin abrirla. A la izquierda, las calorías; a la derecha,
 * los tres macronutrientes; abajo, el nombre, cuántos días distintos tiene y cómo se reparten.
 *
 * Una guardada sin cantidades no tiene calorías que dibujar, y no es una falla: muestra sus comidas y con qué se arman.
 */
import type { ResumenDePlantillaNutricional } from '@be/domain';
import { useId, useMemo, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { useALaVista } from '../../../../lib/medios';
import { useDetalleDeComidas, useLosAlimentos } from '../../datos/comidas';
import type { SesionPerdida } from '../../datos/usar-estante';
import { FallaEnLaTapa } from '../../piezas/falla';
import { BotonDeFavorita } from '../../piezas/favorita';
import { sinAbrirConElPunto } from '../../piezas/nombre-largo';
import { hrefDeUnaDeComidas } from '../rutas';
import { BarraDeMacros, DibujoDelPlato, HacesDeLaTapa } from './instrumentos';
import { alimentosDe, diaDeLaTapa, diaEnPalabras, enComidas, leerPlantillaDeComidas, porQueNoSuma, renglonesDeComidas, repartoDelDia, type ComidasLeidas, type DiaLeido } from './lectura';

export function TapaDeComidas({ token, sesionPerdida, plantilla, favorita, alAlternar }: { token: string; sesionPerdida: SesionPerdida; plantilla: ResumenDePlantillaNutricional; favorita: boolean; alAlternar: () => void }) {
  const id = useId();
  // El detalle se pide recién cuando la tapa está por verse.
  const { ref, aLaVista } = useALaVista<HTMLLIElement>(true);
  const { lectura, releer } = useDetalleDeComidas(token, aLaVista ? plantilla : null, sesionPerdida);
  const detalle = lectura.tipo === 'lista' ? lectura.valor : null;
  const alimentos = useLosAlimentos(token, useMemo(() => (detalle ? alimentosDe(detalle) : []), [detalle]), sesionPerdida);
  const leida = useMemo(() => (detalle ? leerPlantillaDeComidas(detalle, alimentos.delCatalogo) : null), [detalle, alimentos]);
  const dia = leida ? diaDeLaTapa(leida) : null;
  const deVarios = (leida?.dias.filter((d) => d.comidas.length > 0).length ?? 0) > 1;
  const reparto = dia ? repartoDelDia(dia.promedio) : null;
  const retirada = plantilla.state === 'ARCHIVED';
  const falla = lectura.tipo === 'falla' ? releer : alimentos.estado === 'falla' ? alimentos.releer : null;
  return (
    <li ref={ref} className={`be-tapa be-tapa--comidas${retirada ? ' be-tapa--retirada' : ''}`} data-tapa>
      <div className="be-tapa__dibujo">
        {retirada ? <span className="be-sello">Retirada</span> : null}
        {falla ? <FallaEnLaTapa reintentar={falla} /> : dia ? <QueDaElDia dia={dia} nombre={deVarios ? dia.nombre : null} /> : leida ? <p className="be-nota">Todavía sin comidas.</p> : <EsperaDeLosHaces />}
      </div>
      <h3 className="be-tapa__nombre">
        <Enlace href={hrefDeUnaDeComidas(plantilla.templateId)} className="be-tapa__enlace" aria-describedby={`${id}-renglon ${id}-dia`}>
          {sinAbrirConElPunto(plantilla.name)}
        </Enlace>
      </h3>
      <p id={`${id}-renglon`} className="be-tapa__renglon">
        {(leida ? renglonesDeComidas(leida) : [enComidas(plantilla.mealCount)]).map((r) => (
          <span key={r}>{r}</span>
        ))}
      </p>
      <BotonDeFavorita nombre={plantilla.name} favorita={favorita} alAlternar={alAlternar} />
      {reparto ? <BarraDeMacros partes={reparto} /> : null}
      <p id={`${id}-dia`} className="visualmente-oculto">
        {retirada ? 'Retirada. ' : ''}
        {leida ? enPalabras(leida) : ''}
      </p>
    </li>
  );
}

const enPalabras = (c: ComidasLeidas): string => c.dias.map(diaEnPalabras).join(' ');

function QueDaElDia({ dia, nombre }: { dia: DiaLeido; /** Cuál es, si la plantilla tiene varios. */ nombre: string | null }) {
  const falta = porQueNoSuma(dia);
  if (!falta) return <HacesDeLaTapa dia={dia} nombre={nombre} />;
  if (falta.tipo === 'leyendo') return <EsperaDeLosHaces />;
  return (
    <SusComidas dia={dia} nombre={nombre}>
      {falta.tipo === 'sin-cantidades' ? 'Sin cantidades: las ponés al usarla.' : 'Le falta un dato para sumar las calorías.'}
    </SusComidas>
  );
}

/** Las comidas del día con los dibujos de su primera opción: lo que se puede ver cuando no hay qué sumar. */
function SusComidas({ dia, nombre, children }: { dia: DiaLeido; nombre: string | null; children: ReactNode }) {
  return (
    <div className="be-tapa__comidas">
      {nombre ? <small className="be-tapa__que-dia">{nombre}</small> : null}
      <ul>
        {dia.comidas.slice(0, 6).map((c) => (
          <li key={c.clave}>
            <DibujoDelPlato opcion={c.opciones[0] ?? { grupos: [] }} />
            <span>{c.nombre}</span>
          </li>
        ))}
      </ul>
      <p className="be-nota">{children}</p>
    </div>
  );
}

/** El lugar del dibujo mientras se lee: las dos partes, sin un solo valor. */
export function EsperaDeLosHaces() {
  return (
    <div className="be-haces" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i}>
          <i className="be-espera be-haces__espera" />
          <i className="be-espera" />
        </div>
      ))}
    </div>
  );
}
