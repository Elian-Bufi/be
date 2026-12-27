'use client';

/** Tus repartos de macros: tantos gramos de cada uno, para poner de un toque al fijar un objetivo. */
import type { RepartoHabitual } from '@be/domain';
import type { LoGuardado } from '../../datos/habituales';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { elDia } from '../../piezas/fecha';
import { BarraDeMacros, ConLetras, TresMacros } from '../comidas/instrumentos';
import { conSuUnidad } from '../comidas/lectura';
import { Guardados } from './guardados';
import { leerReparto } from './lectura';

export function RepartosHabituales({ guardado, avisar }: { guardado: LoGuardado<RepartoHabitual>; avisar: (a: AvisoDeLaPagina) => void }) {
  return (
    <Guardados
      guardado={guardado}
      avisar={avisar}
      cuales={{
        clave: 'repartos',
        titulo: 'Repartos de macros',
        bajada: 'Se guardan y se usan al fijar el objetivo de alguien.',
        que: 'tus repartos de macros',
        siNoHay: 'Todavía no guardaste ninguno. Se guardan al fijar un objetivo, con «Guardar este reparto».',
        tieneVuelta: () => true,
        renglon: (r) => <Renglon reparto={r} />,
        abierta: (r) => ({ resumen: `Guardado el ${elDia(r.updatedAt)}`, adentro: <LoQueLleva reparto={r} /> }),
        ancho: 'media',
        alRenombrar: 'Los gramos no cambian, ni los objetivos donde ya lo usaste.',
      }}
    />
  );
}

function Renglon({ reparto }: { reparto: RepartoHabitual }) {
  const { total, partes } = leerReparto(reparto);
  return (
    <span className="be-guardado__dice be-guardado__dice--sin-dibujo">
      <strong>{reparto.name}</strong>
      <span className="be-guardado__aporta">
        <b>{conSuUnidad(total.energyKcal, 'energyKcal')}</b>
        <ConLetras de={(n) => total[n]} />
      </span>
      {partes ? <BarraDeMacros partes={partes} /> : null}
    </span>
  );
}

function LoQueLleva({ reparto }: { reparto: RepartoHabitual }) {
  const { total, partes } = leerReparto(reparto);
  return (
    <div className="be-habitual__aporta">
      <p className="be-frase">
        <strong>{conSuUnidad(total.energyKcal, 'energyKcal')}</strong> suman los tres
      </p>
      <p className="be-habitual__macros">
        <TresMacros total={total} />
      </p>
      {partes ? <BarraDeMacros partes={partes} /> : null}
    </div>
  );
}
