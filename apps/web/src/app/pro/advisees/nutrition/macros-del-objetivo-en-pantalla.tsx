'use client';

/**
 * C09 (pedido de Elián del 2/12): en el Objetivo del Resumen de Nutrición, los macros dibujados. «Al gráfico se lo
 * entiende a simple vista, el texto hay que leerlo».
 * - Un anillo fino con la parte de las kcal de cada macro y las kcal del día en el centro (la base de cada «%»); al lado,
 *   la leyenda con el ícono de cada macro (los de la tira «Objetivo del día» de la ficha), su nombre, sus gramos y su parte
 *   de las kcal. La cuenta sale de `macros-del-objetivo.ts`.
 * - La cuenta de los gramos («Los gramos suman… · Coinciden con…») queda en un renglón chico que se abre, con la suma y la
 *   parte de cada macro con sus kcal: no se pierde nada. Si no coinciden, el aviso sigue a la vista.
 * - Un objetivo con macros en proporción de las kcal también se dibuja: sin gramos y diciendo que es una proporción.
 */
import { MACROS_DEL_RANGO, numero } from '@be/domain';
import { Icono } from '../../../../components/icono';
import { ICONO_DEL_MACRO } from './abreviaturas-de-macros';
import { repartoDelObjetivo, type ObjetivoConMacros } from './macros-del-objetivo';
import { COPY_PLANIFICACION as C, gramosDelObjetivo, kcalDeLosGramos, macrosEnProporcion, porcentajeDeLasKcal, sinLasKcalDeLosGramos } from './planificacion';
import { NOMBRE_DEL_MACRO } from './rangos-indicados';
import './resumen-de-nutricion.css';

const CENTRO = 38;
const RADIO = 31;
const VUELTA = 2 * Math.PI * RADIO;
/** El aire entre dos arcos, en la medida del dibujo: deja ver dónde termina uno y empieza el otro. */
const AIRE = 2.5;

export function MacrosDelObjetivo({ objetivo }: { objetivo: ObjetivoConMacros }) {
  const r = repartoDelObjetivo(objetivo);
  const kcal = objetivo.estimatedEnergyRequirement.value;
  const gramos = gramosDelObjetivo(objetivo);
  const k = kcalDeLosGramos(gramos, kcal);
  const noCoinciden = !!k?.frente && !k.frente.coinciden;
  const porcentajes = MACROS_DEL_RANGO.flatMap((m) => {
    const p = porcentajeDeLasKcal(m, gramos[m], kcal);
    return p ? [[m, p] as const] : [];
  });
  return (
    <div className="macros-del-objetivo" data-macros-del-objetivo>
      <div className="macros-del-objetivo__fila">
        <div className="macros-del-objetivo__anillo" aria-hidden="true">
          <svg width={CENTRO * 2} height={CENTRO * 2} viewBox={`0 0 ${CENTRO * 2} ${CENTRO * 2}`} focusable="false">
            <circle className="macros-del-objetivo__pista" cx={CENTRO} cy={CENTRO} r={RADIO} />
            {r.arcos.map((a) => (
              <circle
                key={a.macro}
                className="macros-del-objetivo__arco"
                data-macro={a.macro}
                cx={CENTRO}
                cy={CENTRO}
                r={RADIO}
                strokeDasharray={`${Math.max(a.largo * VUELTA - (r.arcos.length > 1 ? AIRE : 0), 0.75)} ${VUELTA}`}
                strokeDashoffset={-a.desde * VUELTA}
                transform={`rotate(-90 ${CENTRO} ${CENTRO})`}
              />
            ))}
          </svg>
          <span className="macros-del-objetivo__centro">
            <strong className="cifra">{r.kcal}</strong>
            <span>kcal</span>
          </span>
        </div>
        <ul className="macros-del-objetivo__leyenda" aria-label={`La parte de cada macro en las ${r.kcal} kcal por día`}>
          {r.partes.map((p) => (
            <li key={p.macro} data-macro={p.macro}>
              <span className="macros-del-objetivo__icono">
                <Icono nombre={ICONO_DEL_MACRO[p.macro]} tamano={18} />
              </span>
              <span className="macros-del-objetivo__nombre">
                {p.nombre}
                <span className="visualmente-oculto">: </span>
              </span>
              {p.gramos ? (
                <strong className="macros-del-objetivo__gramos cifra">
                  {p.gramos}
                  <span className="visualmente-oculto">, </span>
                </strong>
              ) : (
                <span className="macros-del-objetivo__gramos" />
              )}
              <span className="macros-del-objetivo__parte">{p.porcentaje}</span>
            </li>
          ))}
        </ul>
      </div>
      {noCoinciden && k ? (
        <p className="kcal-del-objetivo__aviso macros-del-objetivo__aviso" data-no-coinciden>
          <Icono nombre="aviso" tamano={18} />
          <span>{C.noCoincidenCorto(k, kcal)}</span>
        </p>
      ) : null}
      {k ? (
        <details className="macros-del-objetivo__cuenta" data-kcal-del-objetivo>
          <summary>{noCoinciden ? C.cuentaDeLosGramos : `Los gramos suman ${numero(k.kcal, 0)} kcal: ${C.coinciden(kcal).charAt(0).toLowerCase()}${C.coinciden(kcal).slice(1)}`}</summary>
          <p>{C.kcalDeLosGramos(k)}</p>
          {porcentajes.length > 0 ? (
            <ul className="lista-compacta" data-porcentajes-del-objetivo>
              {porcentajes.map(([m, p]) => (
                <li key={m}>
                  {NOMBRE_DEL_MACRO[m]}: {p}
                </li>
              ))}
            </ul>
          ) : null}
        </details>
      ) : (
        <p className="nota macros-del-objetivo__sin-gramos" data-kcal-del-objetivo data-en-proporcion>
          {sinLasKcalDeLosGramos(macrosEnProporcion(objetivo))}
        </p>
      )}
    </div>
  );
}
