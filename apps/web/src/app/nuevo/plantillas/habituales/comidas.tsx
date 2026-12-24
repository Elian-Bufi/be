'use client';

/**
 * Tus comidas habituales: con los grupos de alimentos que más pesan, sus calorías y sus tres macronutrientes, según el catálogo
 * de hoy. Las que se guardaron sin cantidades no tienen calorías que mostrar, y se dice.
 */
import { COPY_HABITUALES, type ComidaHabitual } from '@be/domain';
import { useMemo } from 'react';
import { sinDatoEnPalabras } from '../../../pro/advisees/nutrition/rangos';
import type { LosAlimentos } from '../../datos/comidas';
import type { LoGuardado } from '../../datos/habituales';
import { textoDelPorQue } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { elDia } from '../../piezas/fecha';
import { Alimento } from '../comidas/abierta';
import { BarraDeMacros, ConLetras, DibujoDelPlato, TresMacros } from '../comidas/instrumentos';
import { enOpciones, porQueNoSuma, rangoCortito, repartoDelDia, type ComidaLeida, type DiaLeido } from '../comidas/lectura';
import { Guardados } from './guardados';
import { comidaEntera, leerComidaHabitual } from './lectura';

export function ComidasHabituales({ guardado, alimentos, avisar }: { guardado: LoGuardado<ComidaHabitual>; alimentos: LosAlimentos; avisar: (a: AvisoDeLaPagina) => void }) {
  return (
    <Guardados
      guardado={guardado}
      avisar={avisar}
      cuales={{
        clave: 'comidas',
        titulo: 'Comidas',
        bajada: 'Se guardan y se suman enteras desde el editor de un plan de comidas.',
        que: 'tus comidas habituales',
        falla: alimentos.estado === 'falla' ? <Falla texto={textoDelPorQue(alimentos.motivo ?? 'OTRO', 'lo que trae cada alimento')} reintentar={alimentos.releer} /> : null,
        siNoHay: 'Todavía no guardaste ninguna. Se guardan desde una comida del editor de un plan, con «Guardar como habitual».',
        tieneVuelta: comidaEntera,
        renglon: (h) => <Renglon habitual={h} alimentos={alimentos} />,
        abierta: (h) => ({
          resumen: [COPY_HABITUALES.alimentos(h.itemCount), ...(h.structure.prescriptionMode === 'EXCHANGE_PORTIONS' ? ['en porciones de intercambio'] : []), `guardada el ${elDia(h.updatedAt)}`].join(' · '),
          adentro: <LoQueLleva habitual={h} alimentos={alimentos} />,
        }),
        ancho: 'media',
      }}
    />
  );
}

/** Una comida sola es un día con esa comida: así la cuenta es la misma que la de una plantilla. */
function useLaComida(h: ComidaHabitual, alimentos: LosAlimentos): { readonly dia: DiaLeido; readonly comida: ComidaLeida } {
  const dia = useMemo(() => leerComidaHabitual(h, alimentos.delCatalogo), [h, alimentos]);
  return { dia, comida: dia.comidas[0] };
}

function Renglon({ habitual: h, alimentos }: { habitual: ComidaHabitual; alimentos: LosAlimentos }) {
  const { dia, comida } = useLaComida(h, alimentos);
  const falta = porQueNoSuma(dia);
  const reparto = repartoDelDia(comida.promedio);
  const varias = comida.opciones.length > 1;
  return (
    <>
      <span className="be-guardado__dibujo">
        <DibujoDelPlato opcion={{ grupos: comida.opciones[0]?.grupos ?? [] }} grande />
      </span>
      <span className="be-guardado__dice">
        <strong>{h.name}</strong>
        {falta ? (
          <span>{falta.tipo === 'leyendo' ? COPY_HABITUALES.alimentos(h.itemCount) : falta.tipo === 'sin-cantidades' ? `${COPY_HABITUALES.alimentos(h.itemCount)} · sin cantidades` : sinDatoEnPalabras(falta.rango.faltan)}</span>
        ) : (
          <span className="be-guardado__aporta">
            <b>{rangoCortito(dia.rango.energyKcal)}&nbsp;kcal</b>
            <ConLetras de={(n) => comida.promedio[n]} />
            {varias ? <small>en promedio, {enOpciones(comida.opciones.length)}</small> : null}
          </span>
        )}
        {reparto ? <BarraDeMacros partes={reparto} /> : null}
        {comidaEntera(h) ? null : <small className="be-guardado__ojo">Lleva un alimento que ya no está en el catálogo.</small>}
      </span>
    </>
  );
}

function LoQueLleva({ habitual: h, alimentos }: { habitual: ComidaHabitual; alimentos: LosAlimentos }) {
  const { dia, comida } = useLaComida(h, alimentos);
  const falta = porQueNoSuma(dia);
  const reparto = repartoDelDia(comida.promedio);
  const varias = comida.opciones.length > 1;
  return (
    <>
      {alimentos.estado === 'falla' ? <Falla texto={textoDelPorQue(alimentos.motivo ?? 'OTRO', 'lo que trae cada alimento')} reintentar={alimentos.releer} /> : null}
      {falta?.tipo === 'sin-cantidades' ? <p className="be-aparte">Se guardó sin cantidades: las ponés en el plan, y ahí aparecen las calorías y los macros.</p> : null}
      {falta?.tipo === 'falta' ? <p className="be-aparte">{sinDatoEnPalabras(falta.rango.faltan)}.</p> : null}
      {falta ? null : (
        <div className="be-habitual__aporta">
          <p className="be-frase">
            <strong>{rangoCortito(dia.rango.energyKcal)}&nbsp;kcal</strong>
            {varias ? ', según la opción' : null}
          </p>
          <p className="be-habitual__macros">
            {varias ? <span>En promedio</span> : null}
            <TresMacros total={comida.promedio} />
          </p>
          {reparto ? <BarraDeMacros partes={reparto} /> : null}
        </div>
      )}
      <div className="be-comidas be-comidas--alimentos be-comidas--con-dibujo">
        {comida.opciones.map((o) => (
          <section key={o.clave} aria-label={o.nombre}>
            {varias ? (
              <h3>
                <small>
                  <ConLetras de={(n) => o.total[n].exacto} />
                </small>
                {o.nombre}
              </h3>
            ) : null}
            <ul>
              {o.alimentos.map((a) => (
                <Alimento key={a.clave} alimento={a} siFalta={falta?.tipo === 'sin-cantidades' ? null : 'sin cantidad'} conDibujo />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="be-nota be-habitual__donde">
        La sumás a un plan desde «Agregar comida», como «Una comida habitual»{comida.nombre === h.name ? '' : `: ahí se llama «${comida.nombre}»`}. Después la cambiás en ese plan sin tocar esta.
      </p>
    </>
  );
}
