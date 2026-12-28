'use client';

/**
 * El objetivo nuevo, donde se decide cambiarlo: en Nutrición, las calorías y los tres macros con el de hoy debajo de cada uno y cuánto
 * suman; en Entrenamiento, una frase. El porqué es el de la revisión, que viene justo después.
 */
import { leerNumero, numero } from '@be/domain';
import { useId } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { useMisRepartos, type useSusEvaluaciones } from '../../../../datos/objetivos-de-revisiones';
import type { ContextoDelPeriodo, DeQuien } from '../../../../datos/revisiones';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { conVariables } from '../../../../piezas/variables';
import type { AreaConRevision } from '../lectura';
import { elDiaLargo } from '../tiempo';
import { conElReparto, elDeHoy, laCuenta, laEvaluacion, LUGAR_DEL_OBJETIVO, MAXIMO_DEL_OBJETIVO, NUMEROS, type ObjetivoEscrito } from './objetivo';
import type { LoQueFalta } from './reglas';

export function ObjetivoNuevo({
  quien,
  area,
  objetivo: o,
  contexto,
  evaluaciones,
  hoy,
  falta,
  quieto,
  alCambiar,
}: {
  quien: DeQuien;
  area: AreaConRevision;
  objetivo: ObjetivoEscrito;
  /** Trae el objetivo de hoy. `null`: todavía no se leyó. */
  contexto: ContextoDelPeriodo | null;
  evaluaciones: ReturnType<typeof useSusEvaluaciones>;
  hoy: string;
  falta: readonly LoQueFalta[];
  quieto: boolean;
  alCambiar: (cambio: (o: ObjetivoEscrito) => ObjetivoEscrito) => void;
}) {
  const id = useId();
  const queFalta = (lugar: string): string | null => falta.find((f) => f.lugar === lugar)?.texto ?? null;
  const pone = (cambio: Partial<ObjetivoEscrito>) => alCambiar((x) => ({ ...x, ...cambio }));
  const deHoy = contexto && elDeHoy(contexto);
  const cuenta = area === 'nutricion' ? laCuenta(o) : null;
  const repartos = useMisRepartos(quien, area === 'nutricion');
  const { lectura } = evaluaciones;
  const todas = lectura.tipo === 'lista' ? lectura.valor : [];
  const seApoya = laEvaluacion(o, todas);
  const esElDeHoy = deHoy !== null && Object.entries(deHoy).every(([campo, valor]) => o[campo as keyof ObjetivoEscrito] === valor);
  return (
    <section className="be-revisar-objetivo" aria-labelledby={LUGAR_DEL_OBJETIVO.titulo}>
      <div className="be-revisar__titulo">
        <h4 id={LUGAR_DEL_OBJETIVO.titulo} tabIndex={-1}>
          El objetivo nuevo
        </h4>
        {deHoy && !esElDeHoy ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => pone(deHoy))}>
            Partir del de hoy
          </button>
        ) : null}
      </div>
      {area === 'entrenamiento' ? (
        <Campo id={LUGAR_DEL_OBJETIVO.enunciado} etiqueta="Qué busca ahora" renglones={2} valor={o.enunciado} maximo={MAXIMO_DEL_OBJETIVO.enunciado} deshabilitado={quieto} error={queFalta(LUGAR_DEL_OBJETIVO.enunciado)} alCambiar={(enunciado) => pone({ enunciado })} />
      ) : (
        <>
          <div className="be-revisar-objetivo__numeros">
            {NUMEROS.map(({ campo, nombre, unidad, tono }) => (
              <div key={campo} data-tono={tono}>
                <Campo
                  id={LUGAR_DEL_OBJETIVO[campo]}
                  etiqueta={<span className="be-revisar-objetivo__cual">{nombre}</span>}
                  unidad={unidad}
                  valor={o[campo]}
                  maximo={MAXIMO_DEL_OBJETIVO.cantidad}
                  deshabilitado={quieto}
                  error={queFalta(LUGAR_DEL_OBJETIVO[campo])}
                  ayuda={deHoy?.[campo] ? `Hoy, ${numero(leerNumero(deHoy[campo]) ?? 0)}` : null}
                  alCambiar={(v) => pone({ [campo]: v })}
                />
              </div>
            ))}
          </div>
          {repartos.length > 0 ? (
            <div className="be-revisar-objetivo__repartos" role="group" aria-label="Tus repartos habituales">
              {repartos.map((r) => (
                <button key={r.presetId} type="button" className="be-pastilla" {...siNoEspera(quieto, () => alCambiar((x) => conElReparto(x, r)))}>
                  {r.name}
                </button>
              ))}
            </div>
          ) : null}
          {cuenta ? (
            <div className="be-revisar-objetivo__cuenta" aria-live="polite">
              {cuenta.partes.length > 0 ? (
                <span className="be-revisar-objetivo__barra" aria-hidden="true">
                  {cuenta.partes.map((p) => (
                    <i key={p.campo} data-tono={p.campo} style={conVariables({ '--parte': p.parte })} />
                  ))}
                </span>
              ) : null}
              <p className="be-nota">
                {cuenta.texto} {cuenta.partesEnTexto}
              </p>
            </div>
          ) : null}
        </>
      )}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'en qué evaluación se apoya')} reintentar={evaluaciones.releer} /> : null}
      <div className="be-revisar-objetivo__mas">
        <CampoDeFecha id={`${id}-desde`} etiqueta="Rige desde" value={o.desde ?? hoy} hoy={hoy} max={hoy} onChange={(desde) => pone({ desde: desde === hoy ? null : desde })} />
        {todas.length > 1 ? (
          <div className="be-campo">
            <span aria-hidden="true">Se apoya en</span>
            <Desplegable etiqueta="En qué evaluación se apoya" valor={seApoya?.id ?? null} opciones={todas.map((e) => ({ valor: e.id, texto: `La del ${elDiaLargo(e.dia, hoy)}` }))} deshabilitado={quieto} alElegir={(evaluacion) => pone({ evaluacion })} />
          </div>
        ) : null}
      </div>
      {todas.length === 1 && seApoya ? <p className="be-nota">Se apoya en la evaluación del {elDiaLargo(seApoya.dia, hoy)}.</p> : null}
      {area === 'nutricion' ? (
        <Campo
          etiqueta="Cómo se reparte entre las comidas"
          opcional
          renglones={2}
          valor={o.porComida}
          maximo={MAXIMO_DEL_OBJETIVO.porComida}
          deshabilitado={quieto}
          ayuda={deHoy?.porComida && o.porComida !== deHoy.porComida ? `El de hoy dice: «${deHoy.porComida}»${o.porComida.trim() === '' ? '. Vacío, el nuevo no lo lleva.' : ''}` : null}
          alCambiar={(porComida) => pone({ porComida })}
        />
      ) : null}
      {area === 'nutricion' ? <Campo etiqueta="Método o referencia" opcional valor={o.metodo} maximo={MAXIMO_DEL_OBJETIVO.metodo} deshabilitado={quieto} alCambiar={(metodo) => pone({ metodo })} /> : null}
      <p className="be-nota">Se emite al aplicar la revisión. Hasta registrarla queda en esta pestaña: el borrador no lo guarda.</p>
      {queFalta(LUGAR_DEL_OBJETIVO.titulo) ? (
        <p className="be-campo__error" role="alert">
          {queFalta(LUGAR_DEL_OBJETIVO.titulo)}
        </p>
      ) : null}
    </section>
  );
}
