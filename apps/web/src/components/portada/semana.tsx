/** La semana del profesional en la portada: diez personas de muestra, con sus revisiones y el último registro, sobre los mismos días. */
import { ETIQUETA_DE_ALCANCE } from '@be/domain';
import { conVariables } from '../../app/nuevo/piezas/variables';
import { GENTE } from './muestra';

/** Dos semanas para cada lado de hoy. */
const LADO = 14;
const lugar = (d: number): string => `${(((d + LADO) / (LADO * 2)) * 100).toFixed(1)}%`;
const cuando = (en: number): string => (en === 0 ? 'es hoy' : en === 1 ? 'es mañana' : en > 0 ? `es en ${en} días` : `venció hace ${-en} ${en === -1 ? 'día' : 'días'}`);

export function LaSemana() {
  return (
    <div className="po-semana">
      <div className="po-semana__eje" aria-hidden="true">
        {[
          [-14, 'hace 2 semanas'],
          [-7, 'hace 1'],
          [0, 'hoy'],
          [7, 'en 1'],
          [14, 'en 2 semanas'],
        ].map(([d, texto]) => (
          <span key={d} style={conVariables({ '--x': lugar(Number(d)) })}>
            {texto}
          </span>
        ))}
      </div>
      <ul>
        {GENTE.map((g) => {
          const primera = g.revisiones[0];
          if (!primera) return null;
          return (
            <li key={g.nombre} data-ella={g.nombre.startsWith('Carolina') ? '' : undefined}>
              <b>{g.nombre}</b>
              <span className="po-semana__dias" aria-hidden="true">
                <i className="po-semana__hoy" />
                <i className="po-semana__registro" style={conVariables({ '--x': lugar(g.ultimo) })} />
                {g.revisiones.map((r) => (
                  <i key={r.area} className={`po-semana__revision po-de-${r.area.toLowerCase()}`} data-vencida={r.en < 0 ? '' : undefined} style={conVariables({ '--x': lugar(r.en) })} />
                ))}
              </span>
              <span className="po-semana__dice" data-vencida={primera.en < 0 ? '' : undefined}>
                <b>{ETIQUETA_DE_ALCANCE[primera.area]}</b>, {cuando(primera.en)}
                {g.revisiones.slice(1).map((r) => (
                  <span key={r.area} className="visualmente-oculto">
                    {' '}
                    También {ETIQUETA_DE_ALCANCE[r.area]}, {cuando(r.en)}.
                  </span>
                ))}
                <small>último registro, hace {-g.ultimo} días</small>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="po-clave">
        <span>
          <i className="po-clave__registro" />
          último registro
        </span>
        <span>
          <i className="po-clave__revision" data-vencida="" />
          revisión vencida
        </span>
        <span>
          <i className="po-clave__revision" />
          la que viene
        </span>
        <span>Personas de muestra</span>
      </p>
    </div>
  );
}
