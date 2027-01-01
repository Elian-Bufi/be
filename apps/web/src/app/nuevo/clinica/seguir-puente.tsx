'use client';

/**
 * La conexión con BE: a la izquierda lo que la persona elige en su teléfono, a la derecha lo que le llega a la clínica, y abajo lo que
 * vuelve al gimnasio y a la mesa. Qué pasa y qué no lo deciden `losQueCruzan` y `queVe`: esta pantalla no filtra nada.
 */
import { LO_QUE_CRUZA, LOS_QUE_CRUZAN, losQueCruzan, presionEnCasa, queVe, type DatoQueCruza, type PermisoDeCruce } from '@be/domain/dist/clinica';
import { useState } from 'react';
import { DATOS, HOY, PERSONA } from './caso';
import { COMIO_EN_BE, DURMIO_EN_BE, ENTRENO_EN_BE, PERMISOS_DE_NORA, PESOS_EN_BE, PRESION_EN_CASA } from './caso-seguimiento';
import { cuando } from './lectura';
import { conUnidad } from './seguir';

const DE_BE: Readonly<Record<DatoQueCruza, readonly { readonly fecha: string }[]>> = { presion: PRESION_EN_CASA, glucosa: [], peso: PESOS_EN_BE, entrenamiento: ENTRENO_EN_BE, comidas: COMIO_EN_BE, descanso: DURMIO_EN_BE };
const CUENTA: Readonly<Record<DatoQueCruza, (n: number) => string>> = {
  presion: (n) => (n === 1 ? '1 toma' : `${n} tomas`),
  glucosa: (n) => (n === 1 ? '1 vez' : `${n} veces`),
  peso: (n) => (n === 1 ? '1 vez' : `${n} veces`),
  entrenamiento: (n) => (n === 1 ? '1 día' : `${n} días`),
  comidas: (n) => (n === 1 ? '1 día' : `${n} días`),
  descanso: (n) => (n === 1 ? '1 noche' : `${n} noches`),
};
/** Lo que se lee de un vistazo, hecho solo con lo que pasó. */
function enDosPalabras(dato: DatoQueCruza, permisos: readonly PermisoDeCruce[]): string {
  if (dato === 'presion') {
    const c = presionEnCasa(losQueCruzan(permisos, 'presion', PRESION_EN_CASA, HOY));
    return c.ok ? `${c.promedio.alta}/${c.promedio.baja} en la última semana medida` : c.motivo;
  }
  if (dato === 'peso') {
    const u = losQueCruzan(permisos, 'peso', PESOS_EN_BE, HOY).at(-1);
    return u ? `${conUnidad(u.kg, 'kg')}, el ${cuando(u.fecha)}` : '';
  }
  const u = losQueCruzan(permisos, dato, DE_BE[dato], HOY).at(-1);
  return u ? `La última vez, el ${cuando(u.fecha)}` : '';
}

export function SeguirPuente() {
  const [permisos, setPermisos] = useState<readonly PermisoDeCruce[]>(PERMISOS_DE_NORA);
  const [ultimo, setUltimo] = useState<DatoQueCruza | null>(null);
  const prendido = (d: DatoQueCruza) => permisos.some((p) => p.dato === d && p.retirado === null);
  const tocar = (d: DatoQueCruza) => {
    setUltimo(d);
    setPermisos((van) => {
      if (van.some((p) => p.dato === d && p.retirado === null)) return van.map((p) => (p.dato === d && p.retirado === null ? { ...p, retirado: HOY } : p));
      // Lo retiró recién y se arrepintió: vuelve el que estaba.
      if (van.some((p) => p.dato === d && p.retirado === HOY)) return van.map((p) => (p.dato === d && p.retirado === HOY ? { ...p, retirado: null } : p));
      return [...van, { dato: d, desde: HOY, hasta: null, retirado: null }];
    });
  };
  const operacion = DATOS.find((d) => d.indicacion);
  const vuelve = (['entrenador', 'nutricion'] as const).map((rol) => ({ rol, ve: operacion ? queVe({ rol, laAtiende: true }, operacion, HOY) : { nivel: 'nada' as const } }));
  return (
    <div className="be-seguir__puente">
      <section className="be-seguir__telefono" aria-labelledby="puente-elige">
        <h2 id="puente-elige">
          <small>En el teléfono de {PERSONA.nombre}</small>
          Qué le mostrás a tu equipo médico
        </h2>
        <ul>
          {LOS_QUE_CRUZAN.map((d) => (
            <li key={d}>
              <button type="button" role="switch" aria-checked={prendido(d)} onClick={() => tocar(d)}>
                <span>{LO_QUE_CRUZA[d].nombre}</span>
                <i aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <p>Lo elegís vos, uno por uno. Lo podés apagar cuando quieras.</p>
      </section>
      <svg className="be-seguir__hilos" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
        {LOS_QUE_CRUZAN.map((d, i) => (
          <path key={d} data-va={prendido(d) ? '' : undefined} d={`M0 ${25 + i * 50}H100`} />
        ))}
      </svg>
      <section className="be-seguir__llega" aria-labelledby="puente-llega" aria-live="polite">
        <h2 id="puente-llega">
          <small>En la clínica</small>
          Lo que llega de BE
        </h2>
        <ul>
          {LOS_QUE_CRUZAN.map((d) => {
            const van = losQueCruzan(permisos, d, DE_BE[d], HOY).length;
            const p = permisos.findLast((x) => x.dato === d);
            return (
              <li key={d} data-va={prendido(d) ? '' : undefined} data-recien={ultimo === d ? '' : undefined}>
                <strong>{LO_QUE_CRUZA[d].nombre}</strong>
                {!p ? (
                  <span>No lo comparte</span>
                ) : (
                  <span>
                    {p.retirado ? `Lo apagó el ${cuando(p.retirado)}. ` : ''}
                    {van ? `${CUENTA[d](van)}. ${enDosPalabras(d, permisos)}` : `Desde el ${cuando(p.desde)}. Todavía no hay nada nuevo`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="be-nota">Llega solo lo anotado desde el día que dijo que sí. Si lo apaga, lo que ya llegó queda en la historia y no llega nada más.</p>
      </section>
      <section className="be-seguir__vuelve" aria-labelledby="puente-vuelve">
        <h2 id="puente-vuelve">
          <small>De la clínica a BE</small>
          Lo que reciben el gimnasio y la mesa
        </h2>
        <div>
          {vuelve.map(({ rol, ve }) => (
            <article key={rol}>
              <h3>{rol === 'entrenador' ? 'Su entrenador' : 'Su nutricionista'}</h3>
              {ve.nivel === 'indicaciones' ? (
                <>
                  {[
                    ['Puede', ve.puede],
                    ['Todavía no', ve.todaviaNo],
                    ['Cuándo avisar', ve.avisar],
                  ].map(([titulo, frases]) =>
                    frases!.length ? (
                      <div key={titulo as string}>
                        <h4>{titulo}</h4>
                        <ul>
                          {(frases as readonly string[]).map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null,
                  )}
                  <p className="be-nota">
                    Lo firmó {ve.firma}. Vale hasta el {cuando(ve.hasta)}.
                  </p>
                </>
              ) : (
                <p>Hoy no hay ninguna indicación.</p>
              )}
            </article>
          ))}
        </div>
        <p>Nunca les llega qué tiene, qué dio un análisis ni qué toma: solo estas frases, firmadas y con fecha de vencimiento.</p>
      </section>
    </div>
  );
}
