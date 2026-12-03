'use client';

/**
 * DL-211, la parte que faltó: los ejemplos de los vacíos de la ficha del profesional, dibujados con las clases de cada
 * pantalla dentro de `VistaDeEjemplo` (rotulados, atenuados e inertes). Los datos salen del dominio
 * (`ejemplos-de-la-ficha.ts`). Cada pantalla los pone **solo ante un vacío confirmado**: la lectura llegó bien y no trajo
 * nada; nunca mientras carga, ante una falla ni sin acceso. «Analizar» y «Patrones» no llevan ejemplo.
 */
import {
  CUANDO_EN_LA_FICHA,
  diaCortoDelEjemplo,
  estadoDelAreaDeEjemplo,
  planDeEntrenamientoDeEjemplo,
  planDeNutricionDeEjemplo,
  registrosDeNutricionDeEjemplo,
  revisionDeEjemplo,
  sesionesDeEntrenamientoDeEjemplo,
  type AreaDelEjemplo,
} from '@be/domain';
import { VistaDeEjemplo } from '../../../components/ejemplo';
import { hoyEn } from './seguimiento/estado';

/** El Resumen de un área que todavía no empezó: cómo se ve «Estado del seguimiento» con el área en marcha. */
export function EjemploDelResumenDelArea({ area }: { area: AreaDelEjemplo }) {
  const renglones = estadoDelAreaDeEjemplo(area, hoyEn());
  return (
    <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.resumenDelArea} resumen={`El estado del seguimiento de ejemplo: ${renglones.map((r) => `${r.rotulo}, ${r.valor}`).join('; ')}.`} clase="ejemplo-de-la-ficha">
      <dl className="datos datos--alineados" data-ejemplo-de-la-ficha="resumen">
        {renglones.map((r) => (
          <div key={r.rotulo}>
            <dt>{r.rotulo}</dt>
            <dd>{r.valor}</dd>
          </div>
        ))}
      </dl>
    </VistaDeEjemplo>
  );
}

/** El Plan sin ningún plan: un plan de ejemplo del área. */
export function EjemploDelPlan({ area }: { area: AreaDelEjemplo }) {
  if (area === 'NUTRICION') {
    const plan = planDeNutricionDeEjemplo(hoyEn());
    return (
      <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.plan} resumen={`Un plan de ejemplo: ${plan.encabezado}, con ${plan.comidas.map((c) => c.comida.toLowerCase()).join(', ')}.`} clase="ejemplo-de-la-ficha">
        <p className="ejemplo-de-la-ficha__titulo">{plan.encabezado}</p>
        <dl className="datos datos--alineados" data-ejemplo-de-la-ficha="plan">
          {plan.comidas.map((c) => (
            <div key={c.comida}>
              <dt>{c.comida}</dt>
              <dd>{c.indicado}</dd>
            </div>
          ))}
        </dl>
      </VistaDeEjemplo>
    );
  }
  const plan = planDeEntrenamientoDeEjemplo();
  return (
    <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.plan} resumen={`Un plan de ejemplo: la sesión ${plan.sesion}, con ${plan.ejercicios.map((e) => e.ejercicio).join(', ')}${plan.duracion ? `; ${plan.duracion}` : ''}.`} clase="ejemplo-de-la-ficha">
      <p className="ejemplo-de-la-ficha__titulo">{plan.sesion}</p>
      {plan.duracion ? <p className="nota ejemplo-de-la-ficha__nota">{plan.duracion}</p> : null}
      <dl className="datos datos--alineados" data-ejemplo-de-la-ficha="plan">
        {plan.ejercicios.map((e) => (
          <div key={e.ejercicio}>
            <dt>{e.ejercicio}</dt>
            <dd>{e.renglon}</dd>
          </div>
        ))}
      </dl>
    </VistaDeEjemplo>
  );
}

/** Los Registros de Nutrición sin ningún día: dos días de ejemplo, con cada comida y cómo se informó. */
export function EjemploDeRegistros() {
  const dias = registrosDeNutricionDeEjemplo(hoyEn());
  return (
    <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.registros} resumen={`Dos días de registros de ejemplo: ${dias.map((d) => `${diaCortoDelEjemplo(d.fecha)}, ${d.comidas.length} comidas`).join('; ')}.`} clase="ejemplo-de-la-ficha">
      {dias.map((d) => (
        <div key={d.fecha} className="ejemplo-de-la-ficha__bloque" data-ejemplo-de-la-ficha="registros">
          <p className="ejemplo-de-la-ficha__titulo">{diaCortoDelEjemplo(d.fecha)}</p>
          <dl className="datos datos--alineados">
            {d.comidas.map((c) => (
              <div key={c.comida}>
                <dt>{c.comida}</dt>
                <dd>
                  {c.registrado} <span className="nota">· {c.como}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </VistaDeEjemplo>
  );
}

/** Las Sesiones de Entrenamiento sin ninguna: tres sesiones registradas de ejemplo. */
export function EjemploDeSesiones() {
  const sesiones = sesionesDeEntrenamientoDeEjemplo(hoyEn());
  return (
    <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.sesiones} resumen={`Tres sesiones registradas de ejemplo: ${sesiones.map((s) => `${diaCortoDelEjemplo(s.fecha)}, ${s.sesion}, ${s.condicion}, ${s.series}`).join('; ')}.`} clase="ejemplo-de-la-ficha">
      <dl className="datos datos--alineados" data-ejemplo-de-la-ficha="sesiones">
        {sesiones.map((s) => (
          <div key={`${s.fecha}-${s.sesion}`}>
            <dt>{diaCortoDelEjemplo(s.fecha)}</dt>
            <dd>
              {s.sesion} · {s.condicion} <span className="nota">· {s.series}</span>
            </dd>
          </div>
        ))}
      </dl>
    </VistaDeEjemplo>
  );
}

/** Las Revisiones sin ninguna: una revisión registrada de ejemplo, con su próxima acción. */
export function EjemploDeRevisiones({ area }: { area: AreaDelEjemplo }) {
  const r = revisionDeEjemplo(area, hoyEn());
  return (
    <VistaDeEjemplo cuando={CUANDO_EN_LA_FICHA.revisiones} resumen={`Una revisión de ejemplo: ${r.encabezado}. ${r.fundamento}. Próxima acción: ${r.proximaAccion}`} clase="ejemplo-de-la-ficha">
      <div className="ejemplo-de-la-ficha__bloque" data-ejemplo-de-la-ficha="revisiones">
        <p className="ejemplo-de-la-ficha__titulo">{r.encabezado}</p>
        <p className="ejemplo-de-la-ficha__nota">{r.fundamento}.</p>
        <p className="nota ejemplo-de-la-ficha__nota">Próxima acción: {r.proximaAccion}</p>
      </div>
    </VistaDeEjemplo>
  );
}
