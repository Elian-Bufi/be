'use client';

/**
 * Calcular de cuántas calorías partir: con una toma o con datos a mano, el método, la actividad y el ajuste. Se ve cada paso, la ecuación
 * con sus números y de dónde sale. No escribe nada en el objetivo hasta que se toca «Usar».
 */
import { CITA_DEL_FACTOR_DE_ACTIVIDAD, FACTORES_DE_ACTIVIDAD, FICHA_DEL_METODO_DE_REPOSO, leerNumero, METODOS_DE_REPOSO, notaDeLaPoblacion, numero, type TomaDeReferencia } from '@be/domain';
import { useId } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import {
  actividadDeLaEvaluacion,
  calculadorInicial,
  calculoEnVivo,
  COPY_CALCULADOR,
  loQueTomoDeLaEvaluacion,
  PROBLEMA_DEL_CALCULO,
  problemasDelCalculador,
  reposoEnPalabras,
  reposoEnVivo,
  type ValoresDelCalculador,
} from '../../../../../pro/advisees/nutrition/calculador-del-objetivo';
import { Campo, Casilla } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Segmento } from '../../../../piezas/segmento';

const A_MANO = 'a-mano';
const conComa = (x: number): string => String(x).replace('.', ',');
const FACTORES = FACTORES_DE_ACTIVIDAD.map((f) => ({ valor: conComa(f.valor), texto: f.texto, enElBoton: `× ${numero(f.valor, 2)}` }));
const OTRO = 'otro';

export function ElCalculo({
  v,
  tomas,
  compartida,
  conMagra,
  hoy,
  quieto,
  alCambiar,
  alUsar,
}: {
  v: ValoresDelCalculador;
  tomas: readonly TomaDeReferencia[];
  compartida: boolean;
  /** Se escribe por kilo de masa libre de grasa: importa de qué cuenta sale. */
  conMagra: boolean;
  hoy: string;
  quieto: boolean;
  alCambiar: (v: ValoresDelCalculador) => void;
  alUsar: (v: ValoresDelCalculador, kcal: number) => void;
}) {
  const id = useId();
  const pone = (cambio: Partial<ValoresDelCalculador>) => alCambiar({ ...v, ...cambio });
  const problemas = problemasDelCalculador(v, hoy);
  // Lo que todavía no se escribió no se marca como error: abajo dice qué falta para calcular.
  const error = (clave: string, escrito: string): string | null => (escrito.trim() === '' ? null : (problemas[clave] ?? null));
  const toma = v.fuente === 'toma' ? tomas.find((t) => t.evaluationId === v.evaluationId) : undefined;
  const { datos, resting } = reposoEnVivo(v, tomas);
  const cuenta = calculoEnVivo(v, tomas, hoy);
  const r = cuenta?.resultado ?? null;
  const ficha = FICHA_DEL_METODO_DE_REPOSO[v.metodo];
  const necesita = (dato: (typeof ficha.necesita)[number]): boolean => ficha.necesita.includes(dato);
  const nota = notaDeLaPoblacion(v.metodo, { ageYears: datos.ageYears?.value ?? null });

  const elegirLaFuente = (cual: string) => {
    if (cual === A_MANO) return pone({ fuente: 'a-mano', evaluationId: '', corridaId: '' });
    const { fuente, evaluationId, corridaId, tallaAgregada, edadAgregada } = calculadorInicial(tomas.filter((t) => t.evaluationId === cual), hoy);
    pone({ fuente, evaluationId, corridaId, tallaAgregada: tallaAgregada || v.tallaAgregada, edadAgregada: edadAgregada || v.edadAgregada });
  };
  const conMasa = toma?.composition.filter((c) => c.leanMassKg !== null) ?? [];

  const queFalta =
    resting.state !== 'CALCULATED'
      ? reposoEnPalabras(resting)
      : problemas.factor || problemas.factorDeDescanso
        ? 'Elegí la actividad para seguir.'
        : problemas.valorDelAjuste
          ? 'Escribí de cuánto es el ajuste.'
          : r?.issues.includes('ENERGY_NOT_POSITIVE')
            ? PROBLEMA_DEL_CALCULO.ENERGY_NOT_POSITIVE
            : null;
  const kcal = queFalta ? null : (r?.energy?.day ?? null);

  return (
    <section className="be-objetivo-calculo" aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>Calcularlo</h3>
      <p className="be-nota">{COPY_CALCULADOR.estimacion}</p>

      <div className="be-objetivo-calculo__dos">
        {tomas.length > 0 ? (
          <div className="be-campo">
            <span aria-hidden="true">Con qué datos</span>
            <Desplegable
              etiqueta="Con qué datos"
              valor={v.fuente === 'toma' ? v.evaluationId : A_MANO}
              opciones={[
                ...tomas.map((t) => ({ valor: t.evaluationId, texto: `Toma del ${diaDelAnioEnCurso(t.measuredOn, hoy)}`, ...(t.weightKg === null ? {} : { detalle: `${numero(t.weightKg, 1)} kg` }) })),
                { valor: A_MANO, texto: 'Datos a mano' },
              ]}
              deshabilitado={quieto}
              alElegir={elegirLaFuente}
            />
          </div>
        ) : null}
        <div className="be-campo">
          <span aria-hidden="true">Método</span>
          <Desplegable
            etiqueta="Con qué método"
            valor={v.metodo}
            opciones={METODOS_DE_REPOSO.map((m) => ({ valor: m, texto: FICHA_DEL_METODO_DE_REPOSO[m].nombre, detalle: FICHA_DEL_METODO_DE_REPOSO[m].paraQuien }))}
            deshabilitado={quieto}
            alElegir={(metodo) => pone({ metodo })}
          />
        </div>
      </div>
      {tomas.length === 0 ? <p className="be-nota">{compartida ? 'Todavía no tiene una toma: van los datos a mano.' : 'No comparte Antropometría con vos: van los datos a mano.'}</p> : null}

      {toma ? (
        <>
          <dl className="be-objetivo-calculo__datos">
            <Dato que="Peso" valor={toma.weightKg} unidad="kg" />
            {toma.heightCm === null ? null : <Dato que="Talla" valor={toma.heightCm} unidad="cm" />}
            {toma.ageYears === null ? null : <Dato que="Edad" valor={toma.ageYears} unidad="años" />}
            {datos.leanMassKg ? <Dato que="Masa libre de grasa" valor={datos.leanMassKg.value} unidad="kg" /> : null}
          </dl>
          <div className="be-objetivo-calculo__dos">
            {toma.heightCm === null ? <Campo etiqueta="Talla" unidad="cm" valor={v.tallaAgregada} maximo={6} deshabilitado={quieto} error={error('tallaAgregada', v.tallaAgregada)} ayuda="La toma no la tiene." alCambiar={(tallaAgregada) => pone({ tallaAgregada })} /> : null}
            {toma.ageYears === null ? <Campo etiqueta="Edad" unidad="años" valor={v.edadAgregada} maximo={3} deshabilitado={quieto} error={error('edadAgregada', v.edadAgregada)} ayuda="La toma no la tiene." alCambiar={(edadAgregada) => pone({ edadAgregada })} /> : null}
          </div>
          {conMasa.length > 1 && (conMagra || necesita('leanMassKg')) ? (
            <div className="be-campo">
              <span aria-hidden="true">De dónde sale la masa libre de grasa</span>
              <Desplegable etiqueta="De dónde sale la masa libre de grasa" valor={v.corridaId || null} opciones={conMasa.map((c) => ({ valor: c.calculationId, texto: c.label, enElBoton: `${numero(c.leanMassKg ?? 0, 1)} kg`, detalle: `${numero(c.leanMassKg ?? 0, 1)} kg` }))} deshabilitado={quieto} alElegir={(corridaId) => pone({ corridaId })} />
            </div>
          ) : null}
        </>
      ) : (
        <div className="be-objetivo-calculo__dos">
          <Campo etiqueta="Peso" unidad="kg" valor={v.peso} maximo={6} deshabilitado={quieto} error={error('peso', v.peso)} alCambiar={(peso) => pone({ peso })} />
          <Campo etiqueta="Talla" unidad="cm" valor={v.talla} maximo={6} deshabilitado={quieto} error={error('talla', v.talla)} alCambiar={(talla) => pone({ talla })} />
          <Campo etiqueta="Edad" unidad="años" valor={v.edad} maximo={3} deshabilitado={quieto} error={error('edad', v.edad)} alCambiar={(edad) => pone({ edad })} />
          <Campo etiqueta="Masa libre de grasa" opcional={!necesita('leanMassKg')} unidad="kg" valor={v.masaLibre} maximo={6} deshabilitado={quieto} error={error('masaLibre', v.masaLibre)} alCambiar={(masaLibre) => pone({ masaLibre })} />
          <CampoDeFecha id={`${id}-fecha`} etiqueta="De qué día son" value={v.fecha} hoy={hoy} max={hoy} error={error('fecha', v.fecha)} onChange={(fecha) => pone({ fecha })} />
        </div>
      )}
      {v.deLaEvaluacion && loQueTomoDeLaEvaluacion(v.deLaEvaluacion) ? <p className="be-nota">{loQueTomoDeLaEvaluacion(v.deLaEvaluacion)}</p> : null}

      {necesita('sex') ? (
        <div className="be-objetivo-calculo__elige">
          <span aria-hidden="true">Sexo de la ecuación</span>
          <Segmento
            etiqueta="Sexo de la ecuación"
            valor={v.sexo || null}
            opciones={[
              { valor: 'FEMALE', texto: 'Femenino' },
              { valor: 'MALE', texto: 'Masculino' },
            ]}
            alElegir={(sexo) => pone({ sexo })}
          />
        </div>
      ) : null}

      <LaActividad etiqueta="Actividad" valor={v.factor} error={error('factor', v.factor)} quieto={quieto} alCambiar={(factor) => pone({ factor })} />
      {v.deLaEvaluacion && actividadDeLaEvaluacion(v.deLaEvaluacion) ? <p className="be-nota">{actividadDeLaEvaluacion(v.deLaEvaluacion)}</p> : null}
      <Casilla marcada={v.conFactorDeDescanso} deshabilitada={quieto} alCambiar={(conFactorDeDescanso) => pone({ conFactorDeDescanso })}>
        Otra para los días de descanso
      </Casilla>
      {v.conFactorDeDescanso ? <LaActividad etiqueta="Actividad en descanso" valor={v.factorDeDescanso} error={error('factorDeDescanso', v.factorDeDescanso)} quieto={quieto} alCambiar={(factorDeDescanso) => pone({ factorDeDescanso })} /> : null}

      <div className="be-objetivo-calculo__elige">
        <span aria-hidden="true">Ajuste</span>
        <Segmento
          etiqueta="Ajuste"
          valor={v.ajuste}
          opciones={[
            { valor: 'mantener', texto: 'Mantener' },
            { valor: 'deficit', texto: 'Déficit' },
            { valor: 'superavit', texto: 'Superávit' },
          ]}
          alElegir={(ajuste) => pone({ ajuste })}
        />
      </div>
      {v.ajuste !== 'mantener' ? (
        <div className="be-objetivo-calculo__dos">
          <Campo etiqueta="De cuánto" unidad={v.unidadDelAjuste === 'KCAL' ? 'kcal' : null} ayuda={v.unidadDelAjuste === 'PERCENT' && r?.totals ? `${numero(leerNumero(v.valorDelAjuste) ?? 0, 1)} % de las ${numero(r.totals.day, 0)} kcal que gasta` : null} valor={v.valorDelAjuste} maximo={6} deshabilitado={quieto} error={error('valorDelAjuste', v.valorDelAjuste)} alCambiar={(valorDelAjuste) => pone({ valorDelAjuste })} />
          <div className="be-objetivo-calculo__elige">
            <span aria-hidden="true">En</span>
            <Segmento
              etiqueta="En qué se escribe el ajuste"
              valor={v.unidadDelAjuste}
              opciones={[
                { valor: 'KCAL', texto: 'kcal' },
                { valor: 'PERCENT', texto: 'Por ciento' },
              ]}
              alElegir={(unidadDelAjuste) => pone({ unidadDelAjuste, valorDelAjuste: '' })}
            />
          </div>
        </div>
      ) : null}

      <div className="be-objetivo-calculo__cuenta" aria-live="polite">
        {resting.state === 'CALCULATED' ? (
          <ol>
            <Paso que="En reposo" kcal={resting.kcal} />
            {r?.totals ? <Paso que={`Con la actividad, × ${numero(leerNumero(v.factor) ?? 0, 2)}`} kcal={r.totals.day} /> : null}
            {r?.energy && v.ajuste !== 'mantener' ? <Paso que={v.ajuste === 'deficit' ? 'Con el déficit' : 'Con el superávit'} kcal={r.energy.day} /> : null}
            {r?.energy && r.energy.restDay !== null ? <Paso que="El día de descanso" kcal={r.energy.restDay} /> : null}
          </ol>
        ) : null}
        {queFalta ? <p className="be-nota">{queFalta}</p> : null}
        {nota ? <p className="be-nota">{nota}</p> : null}
      </div>
      {kcal !== null ? (
        <div className="be-objetivo-calculo__usar">
          <button type="button" className="be-boton be-boton--secundario" disabled={quieto} onClick={() => alUsar(v, kcal)}>
            Usar {numero(kcal, 0)} kcal
          </button>
        </div>
      ) : null}
      <details className="be-objetivo-calculo__fuente">
        <summary>La ecuación y de dónde sale</summary>
        {resting.state === 'CALCULATED' ? (
          <>
            <p className="be-nota">{resting.equation}</p>
            <p className="be-nota">{resting.applied}</p>
          </>
        ) : null}
        <p className="be-nota">{ficha.poblacion}</p>
        <p className="be-nota">{ficha.cita}</p>
        <p className="be-nota">{CITA_DEL_FACTOR_DE_ACTIVIDAD}</p>
      </details>
    </section>
  );
}

function Dato({ que, valor, unidad }: { que: string; valor: number | null; unidad: string }) {
  return (
    <div>
      <dt>{que}</dt>
      <dd>{valor === null ? 'No está' : `${numero(valor, 1)} ${unidad}`}</dd>
    </div>
  );
}
function Paso({ que, kcal }: { que: string; kcal: number }) {
  return (
    <li>
      <span>{que}</span> <b>{numero(kcal, 0)} kcal</b>
    </li>
  );
}

/** Uno de los factores publicados, u otro escrito. */
function LaActividad({ etiqueta, valor, error, quieto, alCambiar }: { etiqueta: string; valor: string; error: string | null; quieto: boolean; alCambiar: (v: string) => void }) {
  const cual = FACTORES.find((f) => leerNumero(f.valor) === leerNumero(valor));
  const esOtro = !cual && valor !== '';
  return (
    <div className="be-objetivo-calculo__dos">
      <div className="be-campo">
        <span aria-hidden="true">{etiqueta}</span>
        <Desplegable etiqueta={etiqueta} valor={cual?.valor ?? (esOtro ? OTRO : null)} opciones={[...FACTORES, { valor: OTRO, texto: 'Otro factor' }]} deshabilitado={quieto} alElegir={(f) => alCambiar(f === OTRO ? '1' : f)} />
      </div>
      {esOtro ? <Campo etiqueta="Factor" valor={valor} maximo={5} deshabilitado={quieto} error={error} alCambiar={alCambiar} /> : null}
    </div>
  );
}
