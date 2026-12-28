'use client';

/** Un plato para elegir: qué es, de dónde sale, qué trae y qué cuidar. La misma tarjeta para sumarlo y para cambiarlo por otro. */
import { COPY_LO_QUE_EVITA, numero } from '@be/domain';
import type { ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { FotoDeLaReceta, type FotoDelPlato } from '../../piezas/foto';
import { ConLetras, DibujoDelPlato } from '../../plantillas/comidas/instrumentos';
import type { Candidato } from './candidatos';
import type { Cuidado } from './cuidado';
import type { LoSuyo } from './lo-que-contesto';

const enTexto = (v: number | null): string | null => (v === null ? null : String(v));

/** Lo que la persona no puede o no come, y ese plato lleva. */
export const Cuidar = ({ ojo }: { ojo: Cuidado }) => (
  <span className="be-mesacom-cuidado" data-serio={ojo.serio ? '' : undefined}>
    <Icono nombre={ojo.serio ? 'aviso' : 'info'} tamano={15} />
    {ojo.texto}
  </span>
);

/** Lo que no se sabe de la persona, donde se elige un plato: sin eso, que una tarjeta no avise no quiere decir nada. */
export function LoQueFaltaSaber({ suyo: { lectura, releer, cuidar } }: { suyo: LoSuyo }) {
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'lo que contestó: fijate si tiene alergias antes de elegir')} reintentar={() => releer()} />;
  const falta = lectura.tipo !== 'lista' ? 'Leyendo qué no puede o no come…' : cuidar.evita === null ? 'No contestó si tiene alergias o intolerancias.' : cuidar.evita.some((e) => e.sinGrupo) ? COPY_LO_QUE_EVITA.sinGrupo : null;
  return falta ? (
    <p className="be-mesacom-cuidado">
      <Icono nombre="info" tamano={15} />
      {falta}
    </p>
  ) : null;
}

export function TarjetaDelPlato({
  plato: p,
  foto,
  ojo,
  duda = null,
  gusta = null,
  yaEsta = false,
  cambia = null,
  alElegir,
}: {
  plato: Pick<Candidato, 'nombre' | 'de' | 'trae' | 'grupos' | 'recipeId'>;
  foto: FotoDelPlato | null;
  ojo: Cuidado | null;
  /** Qué no deja saber si lleva algo que no come. */
  duda?: string | null;
  /** «Le gusta: lentejas»: lo que lleva de lo que dijo que le gusta. */
  gusta?: string | null;
  /** La comida ya lo tiene. */
  yaEsta?: boolean;
  /** «35 kcal más»: en qué cambia si se lo pone en lugar de otro. */
  cambia?: ReactNode;
  alElegir: () => void;
}) {
  const sinFoto =
    p.recipeId === null ? (
      <DibujoDelPlato opcion={{ grupos: [...p.grupos] }} grande />
    ) : (
      <span className="be-foto" aria-hidden="true" data-falta="">
        <Icono nombre="receta" tamano={24} />
      </span>
    );
  return (
    <li>
      <button type="button" disabled={yaEsta} onClick={alElegir}>
        {foto ? <FotoDeLaReceta foto={foto} siFalta={sinFoto} /> : sinFoto}
        <span>
          <strong>{p.nombre}</strong>
          <span className="be-mesacom-recetas__trae">
            <b>{p.trae.energyKcal === null ? 'calorías sin dato' : `${numero(Math.round(p.trae.energyKcal), 0)} kcal`}</b>
            <ConLetras de={(n) => enTexto(p.trae[n])} />
          </span>
          {cambia ? <span className="be-mesacom-recetas__cambia">{cambia}</span> : null}
          {yaEsta ? <small>Ya está en esta comida</small> : p.de ? <small>{p.de}</small> : null}
          {ojo ? <Cuidar ojo={ojo} /> : null}
          {duda ? <small>{duda}</small> : null}
          {gusta ? <small>{gusta}</small> : null}
        </span>
      </button>
    </li>
  );
}

/** El lugar de las tarjetas mientras se leen. */
export const TarjetasQueVienen = () => (
  <ul className="be-mesacom-recetas" aria-hidden="true">
    {[0, 1, 2, 3].map((n) => (
      <li key={n} className="be-espera" />
    ))}
  </ul>
);
